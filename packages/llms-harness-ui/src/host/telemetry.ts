/**
 * Real telemetry hub (E5):
 * - Keeps the last 50 per-request timing/usage records in memory
 * - Computes rolling median prefill speed per model (last 10 requests with promptTokens - cachedTokens >= 2000)
 * - Polls nvidia-smi (VRAM used/total, GPU util) + /proc/<pid>/status (VmRSS of llama-server & child workers)
 *   every 2s while loading/ready and every 15s otherwise
 * - Tracks per-load VRAM & RAM peaks and saves measured stats back to ConfigStore (models.json)
 */
import { execFile } from 'node:child_process'
import { readFileSync } from 'node:fs'
import type {
  DshModelId,
  EngineState,
  RequestTelemetry,
  SystemTelemetry,
  TelemetrySnapshot,
} from '../shared/types.ts'
import type { ConfigStore } from './config-store.ts'
import type { EngineManager } from './engine.ts'

const MAX_RECENT_REQUESTS = 50
const ROLLING_PREFILL_WINDOW = 10
const MIN_PREFILL_TOKENS_FOR_ROLLING = 2000

function median(values: number[]): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  if (sorted.length % 2 === 1) return sorted[mid]
  return (sorted[mid - 1] + sorted[mid]) / 2
}

function readLlamaRssMiB(pids: number[]): number | null {
  if (pids.length === 0) return null
  let totalKb = 0
  let readAny = false
  for (const pid of pids) {
    try {
      const status = readFileSync(`/proc/${pid}/status`, 'utf8')
      const m = status.match(/^VmRSS:\s+(\d+)\s+kB$/m)
      if (m) {
        totalKb += Number(m[1])
        readAny = true
      }
    } catch {
      // Process may have exited between PID lookup and read
    }
  }
  return readAny ? Math.round((totalKb / 1024) * 10) / 10 : null
}

function queryNvidiaSmi(): Promise<{
  vramUsedMiB: number | null
  vramTotalMiB: number | null
  gpuUtilPct: number | null
  gpuTempC: number | null
}> {
  return new Promise(resolve => {
    execFile(
      'nvidia-smi',
      ['--query-gpu=memory.used,memory.total,utilization.gpu,temperature.gpu', '--format=csv,noheader,nounits'],
      { timeout: 3000, maxBuffer: 64 * 1024 },
      (err, stdout) => {
        if (err || !stdout) {
          resolve({ vramUsedMiB: null, vramTotalMiB: null, gpuUtilPct: null, gpuTempC: null })
          return
        }
        const firstLine = stdout.trim().split(/\r?\n/)[0] ?? ''
        const parts = firstLine.split(',').map(s => Number(s.trim()))
        if (parts.length >= 3 && parts.slice(0, 3).every(n => Number.isFinite(n))) {
          resolve({
            vramUsedMiB: parts[0],
            vramTotalMiB: parts[1],
            gpuUtilPct: parts[2],
            gpuTempC: parts.length >= 4 && Number.isFinite(parts[3]) ? parts[3] : null,
          })
        } else {
          resolve({ vramUsedMiB: null, vramTotalMiB: null, gpuUtilPct: null, gpuTempC: null })
        }
      },
    )
  })
}

export class TelemetryHub {
  private readonly configStore: ConfigStore
  private readonly engine: EngineManager
  private recentRequests: RequestTelemetry[] = []
  private prefillSamplesByModel = new Map<string, number[]>()
  private system: SystemTelemetry = {
    vramUsedMiB: null,
    vramTotalMiB: null,
    gpuUtilPct: null,
    gpuTempC: null,
    llamaRssMiB: null,
    peakVramMiB: null,
    peakRamMiB: null,
    updatedAt: Date.now(),
  }

  private listeners = new Set<(snap: TelemetrySnapshot) => void>()
  private pollTimer: ReturnType<typeof setTimeout> | null = null
  private unsubEngine: (() => void) | null = null
  private running = false
  private currentLoadModelId: string | undefined
  private peakPersistTimer: ReturnType<typeof setTimeout> | null = null

  constructor(configStore: ConfigStore, engine: EngineManager) {
    this.configStore = configStore
    this.engine = engine
  }

  start(): void {
    if (this.running) return
    this.running = true

    this.unsubEngine = this.engine.subscribe((st: EngineState) => {
      if (st.status === 'loading' && st.modelId && st.modelId !== this.currentLoadModelId) {
        this.resetPeaksForModel(st.modelId)
        this.schedulePoll(200)
      } else if (st.status === 'ready' && st.modelId) {
        if (st.modelId !== this.currentLoadModelId) {
          this.resetPeaksForModel(st.modelId)
        }
        this.schedulePoll(200)
      } else if (st.status === 'idle') {
        this.currentLoadModelId = undefined
        this.system = {
          ...this.system,
          peakVramMiB: null,
          peakRamMiB: null,
        }
        this.emit()
      }
    })

    this.schedulePoll(100)
  }

  stop(): void {
    this.running = false
    if (this.pollTimer) {
      clearTimeout(this.pollTimer)
      this.pollTimer = null
    }
    if (this.peakPersistTimer) {
      clearTimeout(this.peakPersistTimer)
      this.peakPersistTimer = null
    }
    this.unsubEngine?.()
    this.unsubEngine = null
  }

  onModelLoaded(modelId: DshModelId): void {
    if (this.currentLoadModelId !== modelId) {
      this.resetPeaksForModel(modelId)
    }
    // Sample peak VRAM/RAM cleanly during the first 30s (E3.5)
    void this.pollOnce().then(() => this.persistPeaks(modelId))
    if (this.peakPersistTimer) clearTimeout(this.peakPersistTimer)
    this.peakPersistTimer = setTimeout(() => {
      this.peakPersistTimer = null
      if (this.currentLoadModelId === modelId) {
        this.persistPeaks(modelId)
      }
    }, 30_000)
  }

  private resetPeaksForModel(modelId: string): void {
    this.currentLoadModelId = modelId
    this.system = {
      ...this.system,
      peakVramMiB: null,
      peakRamMiB: null,
    }
  }

  recordRequest(req: RequestTelemetry): void {
    this.recentRequests.push(req)
    if (this.recentRequests.length > MAX_RECENT_REQUESTS) {
      this.recentRequests.splice(0, this.recentRequests.length - MAX_RECENT_REQUESTS)
    }

    const uncachedPrompt = Math.max(0, req.promptTokens - req.cachedTokens)
    if (uncachedPrompt >= MIN_PREFILL_TOKENS_FOR_ROLLING && req.prefillTps && req.prefillTps > 0) {
      const list = this.prefillSamplesByModel.get(req.modelId) ?? []
      list.push(req.prefillTps)
      if (list.length > ROLLING_PREFILL_WINDOW) {
        list.splice(0, list.length - ROLLING_PREFILL_WINDOW)
      }
      this.prefillSamplesByModel.set(req.modelId, list)
    }

    // Update measured decode/prefill on ConfigStore when meaningful
    const patch: { prefillTps?: number; decodeTps?: number } = {}
    if (req.decodeTps && req.decodeTps > 0 && req.outputTokens >= 8) {
      patch.decodeTps = Math.round(req.decodeTps * 10) / 10
    }
    const rollingPrefill = this.getRollingPrefillTps()[req.modelId]
    if (rollingPrefill && rollingPrefill > 0) {
      patch.prefillTps = Math.round(rollingPrefill * 10) / 10
    } else if (req.prefillTps && req.prefillTps > 0 && uncachedPrompt >= 128) {
      patch.prefillTps = Math.round(req.prefillTps * 10) / 10
    }
    if (patch.decodeTps !== undefined || patch.prefillTps !== undefined) {
      this.configStore.updateMeasured(req.modelId, patch)
    }

    this.emit()
  }

  getRollingPrefillTps(): Record<string, number> {
    const out: Record<string, number> = {}
    for (const [modelId, samples] of this.prefillSamplesByModel.entries()) {
      if (samples.length > 0) {
        out[modelId] = Math.round(median(samples) * 10) / 10
      }
    }
    return out
  }

  getSnapshot(): TelemetrySnapshot {
    return {
      latestRequest: this.recentRequests.length > 0 ? this.recentRequests[this.recentRequests.length - 1] : null,
      recentRequests: [...this.recentRequests],
      system: { ...this.system },
      rollingPrefillTps: this.getRollingPrefillTps(),
    }
  }

  subscribe(fn: (snap: TelemetrySnapshot) => void): () => void {
    this.listeners.add(fn)
    return () => { this.listeners.delete(fn) }
  }

  private emit(): void {
    const snap = this.getSnapshot()
    for (const fn of this.listeners) {
      try { fn(snap) } catch {}
    }
  }

  private schedulePoll(delayMs?: number): void {
    if (!this.running) return
    if (this.pollTimer) clearTimeout(this.pollTimer)
    const st = this.engine.getState().status
    const nextDelay = delayMs ?? (st === 'loading' || st === 'ready' ? 2000 : 15_000)
    this.pollTimer = setTimeout(() => {
      this.pollTimer = null
      void this.pollOnce().finally(() => {
        if (this.running) this.schedulePoll()
      })
    }, nextDelay)
  }

  private async pollOnce(): Promise<void> {
    const [gpu, rssMiB] = await Promise.all([
      queryNvidiaSmi(),
      Promise.resolve(readLlamaRssMiB(this.engine.getAllLlamaPids())),
    ])

    const st = this.engine.getState()
    const trackingActive = st.status === 'loading' || st.status === 'ready'

    let peakVramMiB = this.system.peakVramMiB
    let peakRamMiB = this.system.peakRamMiB
    if (trackingActive) {
      if (gpu.vramUsedMiB !== null) {
        peakVramMiB = peakVramMiB === null ? gpu.vramUsedMiB : Math.max(peakVramMiB, gpu.vramUsedMiB)
      }
      if (rssMiB !== null) {
        peakRamMiB = peakRamMiB === null ? rssMiB : Math.max(peakRamMiB, rssMiB)
      }
    }

    this.system = {
      vramUsedMiB: gpu.vramUsedMiB,
      vramTotalMiB: gpu.vramTotalMiB,
      gpuUtilPct: gpu.gpuUtilPct,
      gpuTempC: gpu.gpuTempC,
      llamaRssMiB: rssMiB,
      peakVramMiB,
      peakRamMiB,
      updatedAt: Date.now(),
    }

    if (st.status === 'ready' && st.modelId && peakVramMiB !== null) {
      const existing = this.configStore.getByIdOrName(st.modelId)?.measured
      const vramGb = Math.round((peakVramMiB / 1024) * 100) / 100
      const ramGb = peakRamMiB !== null ? Math.round((peakRamMiB / 1024) * 100) / 100 : undefined
      if (!existing || vramGb > (existing.vramPeakGb ?? 0) + 0.05 || (ramGb !== undefined && ramGb > (existing.ramPeakGb ?? 0) + 0.1)) {
        this.persistPeaks(st.modelId)
      }
    }

    this.emit()
  }

  private persistPeaks(modelId: string): void {
    const patch: { vramPeakGb?: number; ramPeakGb?: number } = {}
    if (this.system.peakVramMiB !== null) {
      patch.vramPeakGb = Math.round((this.system.peakVramMiB / 1024) * 100) / 100
    }
    if (this.system.peakRamMiB !== null) {
      patch.ramPeakGb = Math.round((this.system.peakRamMiB / 1024) * 100) / 100
    }
    if (patch.vramPeakGb !== undefined || patch.ramPeakGb !== undefined) {
      this.configStore.updateMeasured(modelId, patch)
    }
  }
}
