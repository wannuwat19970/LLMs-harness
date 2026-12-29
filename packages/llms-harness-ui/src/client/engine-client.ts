/**
 * Client-side Host <-> Client bridge wrapper (§9) + reactive stores.
 *
 * Uses same-origin `/harness/*` on DSH's web server (zero CORS issues, survives port-1234 conflicts!)
 * with automatic fallback to `http://127.0.0.1:1234/harness/*`.
 */
import { useSyncExternalStore } from 'react'
import type {
  DshModelId,
  EngineState,
  HarnessBridge,
  KeepAwakeStatus,
  LocalModelConfig,
  RetryInspection,
  SessionTurnMemoriesResponse,
  TelemetrySnapshot,
} from '../shared/types.ts'
import {
  SimpleStore,
  hydrateHostConfigs,
  modelConfigStore,
  resolveModelEntry,
  setActiveModelTheme,
  type ModelConfigMapState,
} from './model-config-store.ts'

const INITIAL_ENGINE_STATE: EngineState = {
  status: 'starting',
  budgetSupported: true,
  logTail: [],
}

const INITIAL_TELEMETRY: TelemetrySnapshot = {
  latestRequest: null,
  recentRequests: [],
  system: {
    vramUsedMiB: null,
    vramTotalMiB: null,
    gpuUtilPct: null,
    gpuTempC: null,
    llamaRssMiB: null,
    peakVramMiB: null,
    peakRamMiB: null,
    updatedAt: 0,
  },
  rollingPrefillTps: {},
}

const INITIAL_KEEP_AWAKE: KeepAwakeStatus = {
  active: false,
  reasons: [],
  supported: false,
  pid: null,
}

export interface DiscordStatusClient {
  configured: boolean
  remoteMode: 'off' | 'connecting' | 'on' | 'error'
  error?: string
  bots: {
    harness: { name: string; status: string; error?: string }
    assistant: { name: string; status: string; error?: string }
    planner: { name: string; status: string; error?: string }
    builder: { name: string; status: string; error?: string }
  }
  channels: {
    general: string
    announcements: string
    liveSession: string
    gemmaChat: string
    completed: string
  }
  state: {
    remindersToDiscord: boolean
    contextWarnPct: [number, number, number]
    gemmaIdleUnloadMin: number
    gpuHeartbeatMin: number
    autoGoalCompletionCard: boolean
  }
}

const INITIAL_DISCORD_STATUS: DiscordStatusClient = {
  configured: false,
  remoteMode: 'off',
  bots: {
    harness: { name: 'Harness', status: 'offline' },
    assistant: { name: 'Gemma', status: 'offline' },
    planner: { name: 'Qwen4', status: 'offline' },
    builder: { name: 'Qwen3.8', status: 'offline' },
  },
  channels: {
    general: '',
    announcements: '',
    liveSession: '',
    gemmaChat: '',
    completed: '',
  },
  state: {
    remindersToDiscord: true,
    contextWarnPct: [80, 95, 100],
    gemmaIdleUnloadMin: 20,
    gpuHeartbeatMin: 10,
    autoGoalCompletionCard: true,
  },
}

export interface ActiveGpuJobClient {
  id: string
  title: string
  command: string
  cwd: string
  logFile: string
  startedAt: number
  timeoutMin: number
  pid: number | null
  lastMetrics: Record<string, string>
  lastLogTail: string[]
}

export interface GpuJobStatusClient {
  phase: string
  activeGpuJob: ActiveGpuJobClient | null
  abortedByUser: boolean
  updatedAt: number
}

const INITIAL_GPU_JOB_STATUS: GpuJobStatusClient = {
  phase: 'idle',
  activeGpuJob: null,
  abortedByUser: false,
  updatedAt: 0,
}

export const engineStateStore = new SimpleStore<EngineState>(INITIAL_ENGINE_STATE)
export const telemetryStore = new SimpleStore<TelemetrySnapshot>(INITIAL_TELEMETRY)
export const keepAwakeStore = new SimpleStore<KeepAwakeStatus>(INITIAL_KEEP_AWAKE)
export const discordStatusStore = new SimpleStore<DiscordStatusClient>(INITIAL_DISCORD_STATUS)
export const gpuJobStore = new SimpleStore<GpuJobStatusClient>(INITIAL_GPU_JOB_STATUS)
export const vaultChangedPathsStore = new SimpleStore<{ paths: string[]; seq: number } | null>(null)

/* ── Shared overlay dialog stores (Switch, Unload 2-step, Retry confirm) ── */

export interface SwitchDialogRequest {
  sessionId: string
  currentModelId: string
  targetProvider: string
  targetModelId: DshModelId
  targetDisplayName: string
  targetShortName: string
  targetDefaultEffort?: string
  tokens: number
  onContinue: () => Promise<void>
  onStartNewChat: () => Promise<void>
}

export interface UnloadConfirmRequest {
  modelId: string
  displayName: string
  onConfirm: () => Promise<void>
}

export interface RetryConfirmRequest {
  sessionId: string
  inspection: RetryInspection
  onConfirm: () => Promise<void>
}

export interface DeleteSessionConfirmRequest {
  sessionId: string
  displayTitle: string
  onConfirm: (opts?: { distillFirst?: boolean }) => Promise<void>
}

export interface DistillResultSummary {
  ok: boolean
  sessionId: string
  author: string
  summaryNotePath: string
  memoryPaths: string[]
  proposalIds: string[]
  projectStatusPath: string | null
  commitHash: string | null
  allSavedPaths: string[]
}

export interface DistillDialogState {
  phase: 'confirm-slow' | 'running' | 'done' | 'error'
  sessionId: string
  displayTitle: string
  stage?: string
  result?: DistillResultSummary
  error?: string
  onProceedSlow?: () => void
  onCancel?: () => void
  onArchiveAnyway?: () => Promise<void>
}

export const switchDialogStore = new SimpleStore<SwitchDialogRequest | null>(null)
export const unloadConfirmStore = new SimpleStore<UnloadConfirmRequest | null>(null)
export const retryConfirmStore = new SimpleStore<RetryConfirmRequest | null>(null)
export const deleteSessionConfirmStore = new SimpleStore<DeleteSessionConfirmRequest | null>(null)
export const distillDialogStore = new SimpleStore<DistillDialogState | null>(null)
export const vaultSyncVersionStore = new SimpleStore<number>(0)
export const constellationModalOpenStore = new SimpleStore<boolean>(false)
export type VaultNavTab = 'constellation' | 'notes' | 'today' | 'memory' | 'activity'

export const vaultNavigationStore = new SimpleStore<{
  tab: VaultNavTab
  notePath?: string
  seq: number
} | null>(null)

export function navigateVaultPanel(
  tab: VaultNavTab,
  notePath?: string,
): void {
  vaultNavigationStore.set((prev) => ({
    tab,
    notePath,
    seq: (prev?.seq ?? 0) + 1,
  }))
}

/** Triggered by E8 / Retry when user attempts to send without a ready model */
export const noModelNoticePulseStore = new SimpleStore<{ seq: number; sessionId: string } | null>(null)

export function pulseNoModelNotice(sessionId: string): void {
  noModelNoticePulseStore.set(prev => ({ seq: (prev?.seq ?? 0) + 1, sessionId }))
}

export function openSwitchDialog(req: SwitchDialogRequest): void {
  switchDialogStore.set(req)
}
export function closeSwitchDialog(): void {
  switchDialogStore.set(null)
}

export function openUnloadConfirm(req: UnloadConfirmRequest): void {
  unloadConfirmStore.set(req)
}
export function closeUnloadConfirm(): void {
  unloadConfirmStore.set(null)
}

export function openRetryConfirm(req: RetryConfirmRequest): void {
  retryConfirmStore.set(req)
}
export function closeRetryConfirm(): void {
  retryConfirmStore.set(null)
}

export function openDeleteSessionConfirm(req: DeleteSessionConfirmRequest): void {
  deleteSessionConfirmStore.set(req)
}
export function closeDeleteSessionConfirm(): void {
  deleteSessionConfirmStore.set(null)
}

/* ── Bridge base URL resolution & SSE lifecycle ──────────────────────────── */

let resolvedBasePrefix: string | null = null
let sseInstance: EventSource | null = null
let sseReconnectTimer: ReturnType<typeof setTimeout> | null = null
let sseStarted = false

const engineListeners = new Set<(s: EngineState) => void>()
const telemetryListeners = new Set<(t: TelemetrySnapshot) => void>()
const configListeners = new Set<(c: Record<string, LocalModelConfig>) => void>()

function candidateBases(): string[] {
  if (resolvedBasePrefix) return [resolvedBasePrefix]
  return ['/harness', 'http://127.0.0.1:1234/harness']
}

export function getHarnessBasePrefix(): string {
  return resolvedBasePrefix ?? '/harness'
}

export async function fetchHarnessJson<T>(
  subpath: string,
  init?: RequestInit,
): Promise<T> {
  return fetchBridge<T>(subpath, init)
}

async function fetchBridge<T>(
  subpath: string,
  init?: RequestInit,
): Promise<T> {
  let lastError: unknown = new Error('Harness bridge unreachable')
  for (const base of candidateBases()) {
    try {
      const res = await fetch(`${base}${subpath}`, {
        ...init,
        headers: {
          ...(init?.body ? { 'content-type': 'application/json' } : {}),
          ...(init?.headers ?? {}),
        },
      })
      if (res.status === 404 && !resolvedBasePrefix) {
        continue
      }
      resolvedBasePrefix = base
      const text = await res.text()
      const parsed = text ? (JSON.parse(text) as T) : ({} as T)
      if (!res.ok) {
        const errMsg =
          typeof parsed === 'object' && parsed !== null && 'error' in parsed
            ? String((parsed as { error: unknown }).error)
            : `HTTP ${res.status}`
        throw new Error(errMsg)
      }
      return parsed
    } catch (err) {
      lastError = err
      if (resolvedBasePrefix) break
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError))
}

function applyEngineUpdate(next: EngineState): void {
  engineStateStore.set(next)
  if (next.status === 'loading' || next.status === 'ready') {
    const entry = resolveModelEntry(next.modelId ?? next.routerName)
    if (entry) {
      setActiveModelTheme(entry.displayName)
    }
  }
  for (const cb of engineListeners) {
    try { cb(next) } catch {}
  }
}

function applyTelemetryUpdate(next: TelemetrySnapshot): void {
  telemetryStore.set(next)
  for (const cb of telemetryListeners) {
    try { cb(next) } catch {}
  }
}

function applyConfigsUpdate(next: Record<string, LocalModelConfig>): void {
  hydrateHostConfigs(next)
  for (const cb of configListeners) {
    try { cb(next) } catch {}
  }
}

function connectSse(): void {
  if (typeof EventSource === 'undefined' || !sseStarted) return
  if (sseInstance) {
    try { sseInstance.close() } catch {}
    sseInstance = null
  }

  const base = resolvedBasePrefix ?? '/harness'
  const es = new EventSource(`${base}/events`)
  sseInstance = es

  es.addEventListener('engine', (ev: MessageEvent) => {
    try {
      applyEngineUpdate(JSON.parse(String(ev.data)) as EngineState)
    } catch {}
  })
  es.addEventListener('telemetry', (ev: MessageEvent) => {
    try {
      applyTelemetryUpdate(JSON.parse(String(ev.data)) as TelemetrySnapshot)
    } catch {}
  })
  es.addEventListener('config', (ev: MessageEvent) => {
    try {
      applyConfigsUpdate(JSON.parse(String(ev.data)) as Record<string, LocalModelConfig>)
    } catch {}
  })
  es.addEventListener('keep-awake', (ev: MessageEvent) => {
    try {
      keepAwakeStore.set(JSON.parse(String(ev.data)) as KeepAwakeStatus)
    } catch {}
  })
  es.addEventListener('discord', (ev: MessageEvent) => {
    try {
      discordStatusStore.set(JSON.parse(String(ev.data)) as DiscordStatusClient)
    } catch {}
  })
  es.addEventListener('gpu-job', (ev: MessageEvent) => {
    try {
      gpuJobStore.set(JSON.parse(String(ev.data)) as GpuJobStatusClient)
    } catch {}
  })
  const bumpVaultSync = () => {
    vaultSyncVersionStore.set((v) => v + 1)
  }
  es.addEventListener('vault', (ev: MessageEvent) => {
    try {
      const payload = JSON.parse(String(ev.data)) as {
        type?: string
        sessionId?: string
        stage?: string
        paths?: string[]
      }
      if (payload?.type === 'distill-progress') {
        const cur = distillDialogStore.getSnapshot()
        if (cur && cur.phase === 'running' && cur.sessionId === payload.sessionId) {
          distillDialogStore.set({ ...cur, stage: payload.stage })
        }
        return
      }
      if (Array.isArray(payload?.paths) && payload.paths.length > 0) {
        vaultChangedPathsStore.set((prev) => ({
          paths: payload.paths!,
          seq: (prev?.seq ?? 0) + 1,
        }))
      }
    } catch {}
    bumpVaultSync()
  })
  es.addEventListener('proposal', bumpVaultSync)
  es.addEventListener('schedule', bumpVaultSync)
  es.addEventListener('reminder', bumpVaultSync)

  es.onerror = () => {
    try { es.close() } catch {}
    if (sseInstance === es) sseInstance = null
    if (!sseStarted) return
    if (sseReconnectTimer) clearTimeout(sseReconnectTimer)
    sseReconnectTimer = setTimeout(() => {
      sseReconnectTimer = null
      void hydrateInitialAndConnect()
    }, 2500)
  }
}

async function hydrateInitialAndConnect(): Promise<void> {
  if (!sseStarted) return
  try {
    const [state, cfgs, tel, ka, disc, gj] = await Promise.all([
      fetchBridge<EngineState>('/state'),
      fetchBridge<Record<string, LocalModelConfig>>('/configs'),
      fetchBridge<TelemetrySnapshot>('/telemetry'),
      fetchBridge<KeepAwakeStatus>('/keep-awake').catch(() => INITIAL_KEEP_AWAKE),
      fetchBridge<DiscordStatusClient>('/discord/status').catch(() => INITIAL_DISCORD_STATUS),
      fetchBridge<GpuJobStatusClient>('/gpu-job').catch(() => INITIAL_GPU_JOB_STATUS),
    ])
    applyEngineUpdate(state)
    applyConfigsUpdate(cfgs)
    applyTelemetryUpdate(tel)
    keepAwakeStore.set(ka)
    discordStatusStore.set(disc)
    gpuJobStore.set(gj)
  } catch {
    // Host bridge might still be starting; retry on timer
  }
  connectSse()
}

export function startBridgeConnection(): () => void {
  if (sseStarted) return () => {}
  sseStarted = true
  void hydrateInitialAndConnect()
  return () => {
    sseStarted = false
    if (sseReconnectTimer) {
      clearTimeout(sseReconnectTimer)
      sseReconnectTimer = null
    }
    if (sseInstance) {
      try { sseInstance.close() } catch {}
      sseInstance = null
    }
  }
}

export const harnessBridge: HarnessBridge = {
  async getEngineState() {
    const state = await fetchBridge<EngineState>('/state')
    applyEngineUpdate(state)
    return state
  },

  async load(modelId: DshModelId) {
    try {
      return await fetchBridge<{ ok: boolean; error?: string }>('/load', {
        method: 'POST',
        body: JSON.stringify({ modelId }),
      })
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }
  },

  async unload() {
    try {
      return await fetchBridge<{ ok: boolean; error?: string }>('/unload', {
        method: 'POST',
        body: JSON.stringify({}),
      })
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }
  },

  async retryEngine() {
    try {
      return await fetchBridge<{ ok: boolean; error?: string }>('/retry-engine', {
        method: 'POST',
        body: JSON.stringify({}),
      })
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }
  },

  async retryProxy() {
    try {
      return await fetchBridge<{ ok: boolean; error?: string }>('/retry-proxy', {
        method: 'POST',
        body: JSON.stringify({}),
      })
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }
  },

  async getLogTail(lines = 40) {
    const res = await fetchBridge<{ lines: string[] }>(`/logs?lines=${encodeURIComponent(String(lines))}`)
    return Array.isArray(res.lines) ? res.lines : []
  },

  async getConfigs() {
    const cfgs = await fetchBridge<Record<string, LocalModelConfig>>('/configs')
    applyConfigsUpdate(cfgs)
    return cfgs
  },

  async saveConfig(cfg, opts) {
    try {
      const res = await fetchBridge<{ ok: boolean; error?: string; config?: LocalModelConfig }>('/configs', {
        method: 'PUT',
        body: JSON.stringify({ config: cfg, remember: opts.remember, reload: opts.reload }),
      })
      if (res.config) {
        const all = { ...modelConfigStore.getSnapshot().configs, [res.config.modelKey]: res.config }
        applyConfigsUpdate(all)
      }
      return res
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }
  },

  async resetConfig(modelId: string) {
    const reset = await fetchBridge<LocalModelConfig>('/configs/reset', {
      method: 'POST',
      body: JSON.stringify({ modelId }),
    })
    const all = { ...modelConfigStore.getSnapshot().configs, [reset.modelKey]: reset }
    applyConfigsUpdate(all)
    return reset
  },

  async getTelemetry() {
    const tel = await fetchBridge<TelemetrySnapshot>('/telemetry')
    applyTelemetryUpdate(tel)
    return tel
  },

  async inspectRetry(sessionId: string) {
    return fetchBridge<RetryInspection>(`/retry-inspect?sessionId=${encodeURIComponent(sessionId)}`)
  },

  async inspectTurnMemories(sessionId: string) {
    return fetchBridge<SessionTurnMemoriesResponse>(
      `/session/turn-memories?sessionId=${encodeURIComponent(sessionId)}`,
    )
  },

  async undoVaultCommit(commit: string) {
    return fetchBridge<{ ok: boolean; hash?: string | null; paths?: string[]; error?: string }>(
      '/vault/undo',
      {
        method: 'POST',
        body: JSON.stringify({ commit }),
      },
    )
  },

  async deleteSession(sessionId: string) {
    try {
      return await fetchBridge<{ ok: boolean; deletedDirs: number; error?: string }>('/session/delete', {
        method: 'POST',
        body: JSON.stringify({ sessionId }),
      })
    } catch (err) {
      return { ok: false, deletedDirs: 0, error: err instanceof Error ? err.message : String(err) }
    }
  },

  onEngineState(cb) {
    engineListeners.add(cb)
    return () => { engineListeners.delete(cb) }
  },

  onTelemetry(cb) {
    telemetryListeners.add(cb)
    return () => { telemetryListeners.delete(cb) }
  },

  onConfigChanged(cb) {
    configListeners.add(cb)
    return () => { configListeners.delete(cb) }
  },
}

/* ── React hooks (useSyncExternalStore) ──────────────────────────────────── */

export function useEngineState(): EngineState {
  return useSyncExternalStore(engineStateStore.subscribe, engineStateStore.getSnapshot)
}

export function useTelemetry(): TelemetrySnapshot {
  return useSyncExternalStore(telemetryStore.subscribe, telemetryStore.getSnapshot)
}

export function useHostConfigs(): ModelConfigMapState {
  return useSyncExternalStore(modelConfigStore.subscribe, modelConfigStore.getSnapshot)
}

export async function toggleDiscordRemoteMode(enabled: boolean): Promise<DiscordStatusClient> {
  const res = await fetchBridge<{ ok: boolean; status?: DiscordStatusClient; error?: string }>(
    '/discord/remote-mode',
    {
      method: 'POST',
      body: JSON.stringify({ enabled }),
    },
  )
  if (res.status) {
    discordStatusStore.set(res.status)
    return res.status
  }
  return discordStatusStore.getSnapshot()
}

export function useKeepAwake(): KeepAwakeStatus {
  return useSyncExternalStore(keepAwakeStore.subscribe, keepAwakeStore.getSnapshot)
}

export function useDiscordStatus(): DiscordStatusClient {
  return useSyncExternalStore(discordStatusStore.subscribe, discordStatusStore.getSnapshot)
}

export function useGpuJob(): GpuJobStatusClient {
  return useSyncExternalStore(gpuJobStore.subscribe, gpuJobStore.getSnapshot)
}
