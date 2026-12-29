/**
 * Standalone CUDA llama-server router lifecycle manager (E1, E2, E3).
 *
 * - Spawns `llama-server --host 127.0.0.1 --port 8181 --models-preset ... --models-max 1 --no-models-autoload --metrics`
 * - Cold start = 0 VRAM (never auto-restores last model)
 * - Adopts existing harness router on 8181 if PID or preset matches; errors cleanly if foreign process owns port
 * - Serialized last-wins load() with 1-token warm-up readiness check and 180s timeout
 * - Crash supervision with exponential backoff (1s, 3s, 10s; max 3 attempts in 2 min)
 * - Clean shutdown (unload -> SIGTERM -> 5s -> SIGKILL, PID file cleanup)
 */
import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { createConnection } from 'node:net'
import { join } from 'node:path'
import type { DshModelId, EngineState, EngineStatus } from '../shared/types.ts'
import { MODEL_REGISTRY, resolveModelEntry } from '../shared/model-registry.ts'
import type { ConfigStore } from './config-store.ts'
import { RotatingLog } from './logger.ts'

const LOAD_TIMEOUT_MS = 180_000
const RESTART_BACKOFF_MS = [1000, 3000, 10_000] as const
const RESTART_WINDOW_MS = 120_000

interface RouterModelEntry {
  id: string
  status?: {
    value?: string
    args?: string[]
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

function isPidAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

function readProcCmdline(pid: number): string {
  try {
    return readFileSync(`/proc/${pid}/cmdline`, 'utf8').replace(/\0/g, ' ')
  } catch {
    return ''
  }
}

function isPortOpen(host: string, port: number, timeoutMs = 400): Promise<boolean> {
  return new Promise(resolve => {
    const sock = createConnection({ host, port })
    const done = (open: boolean) => {
      clearTimeout(timer)
      try { sock.destroy() } catch {}
      resolve(open)
    }
    const timer = setTimeout(() => done(false), timeoutMs)
    sock.on('connect', () => done(true))
    sock.on('error', () => done(false))
  })
}

export interface EngineManagerHooks {
  onModelLoaded?: (modelId: DshModelId, loadSeconds: number) => void
  onModelUnloaded?: () => void
  getActiveGpuJob?: () => { title: string } | null
}

export class EngineManager {
  readonly configStore: ConfigStore
  readonly log: RotatingLog
  readonly pidFile: string
  private readonly hooks: EngineManagerHooks

  private proc: ChildProcess | null = null
  private adoptedPid: number | null = null
  private state: EngineState = {
    status: 'starting',
    budgetSupported: true,
    logTail: [],
  }

  private listeners = new Set<(state: EngineState) => void>()
  private disposing = false
  private intentionalRestart = false
  private restartTimestamps: number[] = []
  private restartTimer: ReturnType<typeof setTimeout> | null = null
  private loadTickTimer: ReturnType<typeof setInterval> | null = null

  // Serialized last-wins load queue (E3.2)
  private loadLoopActive = false
  private pendingLoadRequest: {
    modelId: DshModelId
    forceReload: boolean
    waiters: Array<(res: { ok: boolean; error?: string }) => void>
  } | null = null
  private activeLoadWaiters: Array<(res: { ok: boolean; error?: string }) => void> = []

  constructor(configStore: ConfigStore, hooks: EngineManagerHooks = {}) {
    this.configStore = configStore
    this.hooks = hooks
    this.pidFile = join(configStore.runtimeDir, 'engine.pid')
    this.log = new RotatingLog(join(configStore.logsDir, 'llama-server.log'))
  }

  get routerPort(): number {
    return this.configStore.getHarnessConfig().routerPort
  }

  get routerBaseUrl(): string {
    return `http://127.0.0.1:${this.routerPort}`
  }

  getState(): EngineState {
    return {
      ...this.state,
      ...(this.state.status === 'loading' && this.state.startedAt
        ? { elapsedMs: Date.now() - this.state.startedAt }
        : {}),
      logTail: this.log.tail(20),
    }
  }

  getLogTail(lines = 20): string[] {
    return this.log.tail(lines)
  }

  getProcessPid(): number | null {
    return this.proc?.pid ?? this.adoptedPid
  }

  /**
   * Collect the router PID plus any child llama-server instance PIDs it spawned
   * so telemetry measures true total RSS of the active model.
   */
  getAllLlamaPids(): number[] {
    const rootPid = this.getProcessPid()
    if (!rootPid || !isPidAlive(rootPid)) return []
    const pids = new Set<number>([rootPid])
    try {
      // Scan ALL threads of the router process because HTTP worker threads spawn model child instances
      const tasks = readdirSync(`/proc/${rootPid}/task`)
      for (const tid of tasks) {
        try {
          const childrenRaw = readFileSync(`/proc/${rootPid}/task/${tid}/children`, 'utf8').trim()
          if (!childrenRaw) continue
          for (const tok of childrenRaw.split(/\s+/)) {
            const child = Number(tok)
            if (Number.isInteger(child) && child > 0 && isPidAlive(child)) {
              pids.add(child)
            }
          }
        } catch {}
      }
    } catch {
      // Ignore if /proc task dir not readable
    }
    return [...pids]
  }

  /**
   * Return only child model worker PIDs (excluding the lightweight router process itself)
   * so `run_gpu_job` can confirm zero VRAM-holding llama-server workers remain.
   */
  getWorkerPids(): number[] {
    const rootPid = this.getProcessPid()
    return this.getAllLlamaPids().filter((pid) => pid !== rootPid)
  }

  setPort1234Error(message: string | undefined): void {
    if (this.state.port1234Error === message) return
    this.updateState({ port1234Error: message })
  }

  subscribe(fn: (state: EngineState) => void): () => void {
    this.listeners.add(fn)
    return () => { this.listeners.delete(fn) }
  }

  private emit(): void {
    const snap = this.getState()
    for (const fn of this.listeners) {
      try { fn(snap) } catch {}
    }
  }

  private updateState(patch: Partial<EngineState>): void {
    this.state = { ...this.state, ...patch }
    if (this.state.status === 'loading') {
      this.startLoadTicker()
    } else {
      this.stopLoadTicker()
    }
    this.emit()
  }

  private startLoadTicker(): void {
    if (this.loadTickTimer) return
    this.loadTickTimer = setInterval(() => {
      if (this.state.status !== 'loading') {
        this.stopLoadTicker()
        return
      }
      this.emit()
    }, 1000)
  }

  private stopLoadTicker(): void {
    if (!this.loadTickTimer) return
    clearInterval(this.loadTickTimer)
    this.loadTickTimer = null
  }

  async start(): Promise<void> {
    this.disposing = false
    this.updateState({
      status: 'starting',
      error: undefined,
      progress: 'Starting llama-server router…',
    })

    // Generate preset INI atomically before spawning
    this.configStore.writePresetFile()

    // E1.3: Probe port 8181 before spawning
    const portBusy = await isPortOpen('127.0.0.1', this.routerPort)
    if (portBusy) {
      const adopted = await this.tryAdoptExistingRouter()
      if (adopted) return
      const errMsg = `Port ${this.routerPort} in use by another process`
      this.log.appendLine(`[harness] ERROR: ${errMsg}`)
      this.updateState({ status: 'error', error: errMsg, progress: undefined })
      return
    }

    await this.spawnRouter()
  }

  private async tryAdoptExistingRouter(): Promise<boolean> {
    try {
      const res = await fetch(`${this.routerBaseUrl}/models`, {
        signal: AbortSignal.timeout(2000),
      })
      if (!res.ok) return false
      const body = (await res.json()) as { data?: RouterModelEntry[] }
      const items = Array.isArray(body.data) ? body.data : []

      const knownSlugs = new Set<string>(MODEL_REGISTRY.map(m => m.routerName))
      const matchesSlugs = items.some(item => knownSlugs.has(item.id))

      let pidFromFile: number | null = null
      if (existsSync(this.pidFile)) {
        const parsed = Number(readFileSync(this.pidFile, 'utf8').trim())
        if (isPidAlive(parsed) && readProcCmdline(parsed).includes('llama-server')) {
          pidFromFile = parsed
        }
      }

      if (!matchesSlugs && !pidFromFile) return false

      this.adoptedPid = pidFromFile
      this.log.appendLine(`[harness] Adopted existing llama-server router on 127.0.0.1:${this.routerPort}${pidFromFile ? ` (pid ${pidFromFile})` : ''}`)

      const loaded = items.find(i => i.status?.value === 'loaded')
      if (loaded) {
        const entry = resolveModelEntry(loaded.id)
        this.updateState({
          status: 'ready',
          modelId: entry?.dshModelId,
          routerName: loaded.id,
          loadedAt: Date.now(),
          error: undefined,
          progress: undefined,
        })
      } else {
        this.updateState({
          status: 'idle',
          modelId: undefined,
          routerName: undefined,
          error: undefined,
          progress: undefined,
        })
      }
      return true
    } catch {
      return false
    }
  }

  private async spawnRouter(): Promise<void> {
    const cfg = this.configStore.getHarnessConfig()
    const args = [
      '--host', '127.0.0.1',
      '--port', String(cfg.routerPort),
      '--models-preset', this.configStore.presetPath,
      '--models-max', '1',
      '--no-models-autoload',
      '--metrics',
    ]

    this.log.appendLine(`[harness] Spawning: ${cfg.llamaServerBin} ${args.join(' ')}`)

    let child: ChildProcess
    try {
      child = spawn(cfg.llamaServerBin, args, {
        stdio: ['ignore', 'pipe', 'pipe'],
        env: { ...process.env },
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      this.log.appendLine(`[harness] Spawn failed: ${msg}`)
      this.updateState({ status: 'error', error: `Failed to spawn llama-server: ${msg}`, progress: undefined })
      return
    }

    this.proc = child
    this.adoptedPid = null
    if (child.pid) {
      try {
        writeFileSync(this.pidFile, `${child.pid}\n`, 'utf8')
      } catch {}
    }

    const handleOutput = (chunk: Uint8Array | string) => {
      const text = typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8')
      this.log.appendChunk(text)
      this.parseProgressFromOutput(text)
    }

    child.stdout?.on('data', handleOutput)
    child.stderr?.on('data', handleOutput)

    child.on('error', (err: Error) => {
      this.log.appendLine(`[harness] Process error: ${err.message}`)
    })

    child.on('exit', (code: number | null, signal: string | null) => {
      const wasActiveProc = this.proc === child
      if (wasActiveProc) {
        this.proc = null
        this.cleanupPidFile()
      }
      this.log.appendLine(`[harness] llama-server exited (code=${String(code)}, signal=${String(signal)})`)

      if (!wasActiveProc || this.disposing || this.intentionalRestart) {
        return
      }
      this.handleUnexpectedExit(code, signal)
    })

    // Wait until router answers GET /models
    const ready = await this.waitForRouterReady(child, 15_000)
    if (!ready) {
      if (this.proc === child) {
        this.log.appendLine('[harness] Router did not become ready in time')
        this.updateState({
          status: 'error',
          error: 'llama-server router failed to start. Check logs for details.',
          progress: undefined,
        })
      }
      return
    }

    // Cold start = 0 VRAM (idle)
    this.updateState({
      status: 'idle',
      modelId: undefined,
      routerName: undefined,
      startedAt: undefined,
      loadedAt: undefined,
      elapsedMs: undefined,
      error: undefined,
      progress: undefined,
      pendingRestart: false,
    })
  }

  private parseProgressFromOutput(text: string): void {
    if (this.state.status !== 'loading') return
    for (const line of text.split(/\r?\n/)) {
      const lower = line.toLowerCase()
      if (lower.includes('loading model')) {
        this.updateState({ progress: 'Loading GGUF weights…' })
      } else if (lower.includes('loaded multimodal')) {
        this.updateState({ progress: 'Loaded vision projector…' })
      } else if (lower.includes('initializing, n_slots')) {
        this.updateState({ progress: 'Allocating KV cache…' })
      } else if (lower.includes('model loaded')) {
        this.updateState({ progress: 'Warming up…' })
      }
    }
  }

  private async waitForRouterReady(child: ChildProcess, timeoutMs: number): Promise<boolean> {
    const deadline = Date.now() + timeoutMs
    while (Date.now() < deadline) {
      if (this.proc !== child || child.exitCode !== null || this.disposing) {
        return false
      }
      try {
        const res = await fetch(`${this.routerBaseUrl}/models`, {
          signal: AbortSignal.timeout(1000),
        })
        if (res.ok) return true
      } catch {
        // Still booting
      }
      await sleep(200)
    }
    return false
  }

  private handleUnexpectedExit(code: number | null, signal: string | null): void {
    const now = Date.now()
    this.restartTimestamps = this.restartTimestamps.filter(ts => now - ts < RESTART_WINDOW_MS)
    const attempt = this.restartTimestamps.length

    this.updateState({
      status: 'engine_down',
      modelId: undefined,
      routerName: undefined,
      loadedAt: undefined,
      startedAt: undefined,
      progress: undefined,
      error: `llama-server exited unexpectedly (code=${String(code)}, signal=${String(signal)})`,
    })

    if (attempt >= RESTART_BACKOFF_MS.length) {
      this.log.appendLine('[harness] Max auto-restart attempts (3 in 2 min) reached; staying in error state')
      this.updateState({
        status: 'error',
        error: 'llama-server crashed repeatedly. Click Retry to restart.',
      })
      return
    }

    const delayMs = RESTART_BACKOFF_MS[attempt]
    this.restartTimestamps.push(now)
    this.log.appendLine(`[harness] Scheduling auto-restart #${attempt + 1} in ${delayMs}ms`)

    if (this.restartTimer) clearTimeout(this.restartTimer)
    this.restartTimer = setTimeout(() => {
      this.restartTimer = null
      if (this.disposing) return
      void this.start()
    }, delayMs)
  }

  async retryEngine(): Promise<{ ok: boolean; error?: string }> {
    if (this.restartTimer) {
      clearTimeout(this.restartTimer)
      this.restartTimer = null
    }
    this.restartTimestamps = []
    await this.restartRouter()
    const st = this.getState()
    return st.status === 'idle' || st.status === 'ready'
      ? { ok: true }
      : { ok: false, error: st.error ?? 'Engine failed to start' }
  }

  /**
   * Restart the router process cleanly so an updated router-preset.ini takes effect.
   */
  async restartRouter(): Promise<void> {
    this.intentionalRestart = true
    try {
      await this.stopRouterProcess()
      await this.start()
    } finally {
      this.intentionalRestart = false
    }
  }

  /**
   * Called after ConfigStore saves/resets a model config (E2.3).
   */
  async onConfigSaved(
    editedModelId: DshModelId,
    opts: { reload: boolean },
  ): Promise<{ ok: boolean; error?: string }> {
    const st = this.state.status
    const activeId = this.state.modelId

    if (st === 'idle' || st === 'error' || st === 'engine_down') {
      await this.restartRouter()
      if (opts.reload) {
        return this.load(editedModelId, { forceReload: true })
      }
      return { ok: true }
    }

    if (opts.reload) {
      // User clicked "Load Model" or "Save & Reload" -> restart router with new INI and load target
      await this.restartRouter()
      return this.load(editedModelId, { forceReload: true })
    }

    // Saving without immediate reload while a model is loaded -> defer restart until next load
    if (activeId && activeId !== editedModelId) {
      this.updateState({ pendingRestart: true })
    } else if (activeId === editedModelId) {
      this.updateState({ pendingRestart: true })
    }
    return { ok: true }
  }

  /**
   * Serialized, last-wins model loader (E3).
   */
  load(
    modelId: DshModelId,
    opts: { forceReload?: boolean; allowDuringGpuJobReload?: boolean } = {},
  ): Promise<{ ok: boolean; error?: string; statusCode?: number }> {
    const activeJob = this.hooks.getActiveGpuJob?.()
    if (activeJob && !opts.allowDuringGpuJobReload) {
      return Promise.resolve({
        ok: false,
        statusCode: 409,
        error: `GPU is busy running "${activeJob.title}". Wait for it to finish or stop it before loading a model.`,
      })
    }
    const entry = resolveModelEntry(modelId)
    if (!entry) {
      return Promise.resolve({ ok: false, error: `Unknown model id: ${modelId}` })
    }

    // No-op if already ready with the exact same model and no restart/reload needed
    if (
      !opts.forceReload &&
      !this.state.pendingRestart &&
      this.state.status === 'ready' &&
      this.state.modelId === entry.dshModelId &&
      !this.loadLoopActive
    ) {
      return Promise.resolve({ ok: true })
    }

    return new Promise(resolve => {
      if (this.pendingLoadRequest && this.pendingLoadRequest.modelId === entry.dshModelId) {
        this.pendingLoadRequest.forceReload = this.pendingLoadRequest.forceReload || Boolean(opts.forceReload)
        this.pendingLoadRequest.waiters.push(resolve)
      } else {
        // Supersede any queued earlier load request (last-wins)
        if (this.pendingLoadRequest) {
          for (const w of this.pendingLoadRequest.waiters) {
            w({ ok: false, error: 'Superseded by newer model selection' })
          }
        }
        this.pendingLoadRequest = {
          modelId: entry.dshModelId,
          forceReload: Boolean(opts.forceReload),
          waiters: [resolve],
        }
      }
      if (!this.loadLoopActive) {
        void this.drainLoadQueue()
      }
    })
  }

  private async drainLoadQueue(): Promise<void> {
    this.loadLoopActive = true
    try {
      while (this.pendingLoadRequest && !this.disposing) {
        const req = this.pendingLoadRequest
        this.pendingLoadRequest = null
        this.activeLoadWaiters = req.waiters

        const result = await this.performSingleLoad(req.modelId, req.forceReload)
        for (const w of this.activeLoadWaiters) {
          w(result)
        }
        this.activeLoadWaiters = []
      }
    } finally {
      this.loadLoopActive = false
    }
  }

  private async performSingleLoad(
    modelId: DshModelId,
    forceReload: boolean,
  ): Promise<{ ok: boolean; error?: string }> {
    const entry = resolveModelEntry(modelId)
    if (!entry) return { ok: false, error: `Unknown model id: ${modelId}` }

    const cfg = this.configStore.getByIdOrName(modelId)
    if (!cfg || !cfg.ggufPath || !existsSync(cfg.ggufPath)) {
      const msg = `Model file not found: ${cfg?.ggufPath ?? '(unset)'}`
      this.updateState({ status: 'error', modelId, routerName: entry.routerName, error: msg, progress: undefined })
      return { ok: false, error: msg }
    }

    // Ensure router is up and has the latest preset INI
    if (
      this.state.pendingRestart ||
      this.state.status === 'error' ||
      this.state.status === 'engine_down' ||
      (!this.proc && !this.adoptedPid)
    ) {
      await this.restartRouter()
      if (this.state.status !== 'idle' && this.state.status !== 'ready') {
        return { ok: false, error: this.state.error ?? 'Engine is not running' }
      }
    }

    if (
      !forceReload &&
      this.state.status === 'ready' &&
      this.state.modelId === modelId
    ) {
      return { ok: true }
    }

    const startedAt = Date.now()
    this.updateState({
      status: 'loading',
      modelId: entry.dshModelId,
      routerName: entry.routerName,
      startedAt,
      loadedAt: undefined,
      elapsedMs: 0,
      progress: `Loading ${entry.displayName}…`,
      error: undefined,
    })

    try {
      // If another model is loaded (or force reloading same model), explicitly unload first to guarantee 0 overlap in VRAM
      if (forceReload) {
        await this.postRouterJson('/models/unload', { model: entry.routerName }).catch(() => {})
      }

      const loadRes = await this.postRouterJson('/models/load', { model: entry.routerName })
      if (!loadRes.ok) {
        throw new Error(`POST /models/load failed (${loadRes.status}): ${loadRes.text}`)
      }

      const deadline = startedAt + LOAD_TIMEOUT_MS
      let loaded = false
      while (Date.now() < deadline) {
        if (this.disposing) return { ok: false, error: 'Engine shutting down' }
        // Check if router process died mid-load
        const curState = this.getState()
        if (curState.status === 'engine_down' || curState.status === 'error') {
          throw new Error(curState.error ?? 'Engine stopped while loading model')
        }

        const modelsRes = await fetch(`${this.routerBaseUrl}/models`, {
          signal: AbortSignal.timeout(5000),
        })
        if (modelsRes.ok) {
          const data = (await modelsRes.json()) as { data?: RouterModelEntry[] }
          const match = data.data?.find(m => m.id === entry.routerName)
          const val = match?.status?.value
          if (val === 'loaded') {
            loaded = true
            break
          }
          if (val === 'failed') {
            throw new Error(`${entry.displayName} failed to load (check llama-server log)`)
          }
        }
        await sleep(500)
      }

      if (!loaded) {
        throw new Error(`Timed out after 180s loading ${entry.displayName}`)
      }

      // If superseded by a newer load request while we were loading, skip warm-up and move on immediately
      if (this.pendingLoadRequest && this.pendingLoadRequest.modelId !== entry.dshModelId) {
        return { ok: false, error: 'Superseded by newer model selection' }
      }

      // E3.3: 1-token warm-up completion (direct to router; not logged to telemetry)
      this.updateState({ progress: 'Warming up…' })
      const warmupRes = await fetch(`${this.routerBaseUrl}/v1/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          model: entry.routerName,
          messages: [{ role: 'user', content: 'hi' }],
          max_tokens: 1,
          stream: false,
          cache_prompt: false,
          chat_template_kwargs: { [entry.thinkingToggleVar]: false },
          reasoning_budget_tokens: 0,
        }),
        signal: AbortSignal.timeout(30_000),
      })
      if (!warmupRes.ok) {
        const errBody = await warmupRes.text().catch(() => '')
        throw new Error(`Warm-up completion failed (${warmupRes.status}): ${errBody.slice(0, 200)}`)
      }

      const loadSeconds = Math.round(((Date.now() - startedAt) / 1000) * 10) / 10
      this.configStore.updateMeasured(entry.dshModelId, { loadSeconds })
      this.updateState({
        status: 'ready',
        modelId: entry.dshModelId,
        routerName: entry.routerName,
        loadedAt: Date.now(),
        elapsedMs: Date.now() - startedAt,
        progress: undefined,
        error: undefined,
      })
      this.log.appendLine(`[harness] ${entry.displayName} ready in ${loadSeconds}s`)
      this.hooks.onModelLoaded?.(entry.dshModelId, loadSeconds)
      return { ok: true }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      this.log.appendLine(`[harness] Load failed for ${entry.displayName}: ${msg}`)
      this.updateState({
        status: 'error',
        modelId: entry.dshModelId,
        routerName: entry.routerName,
        elapsedMs: Date.now() - startedAt,
        progress: undefined,
        error: msg,
      })
      return { ok: false, error: msg }
    }
  }

  async unload(): Promise<{ ok: boolean; error?: string }> {
    const activeRouter = this.state.routerName
    if (!activeRouter && this.state.status === 'idle') {
      return { ok: true }
    }
    this.updateState({
      status: 'unloading',
      progress: 'Unloading model…',
      error: undefined,
    })
    try {
      if (activeRouter) {
        await this.postRouterJson('/models/unload', { model: activeRouter })
      }
      this.updateState({
        status: 'idle',
        modelId: undefined,
        routerName: undefined,
        startedAt: undefined,
        loadedAt: undefined,
        elapsedMs: undefined,
        progress: undefined,
        error: undefined,
      })
      this.hooks.onModelUnloaded?.()
      this.log.appendLine(`[harness] Unloaded ${activeRouter ?? 'model'}`)
      return { ok: true }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      this.updateState({ status: 'error', error: msg, progress: undefined })
      return { ok: false, error: msg }
    }
  }

  private async postRouterJson(
    path: string,
    payload: unknown,
  ): Promise<{ ok: boolean; status: number; text: string }> {
    const res = await fetch(`${this.routerBaseUrl}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15_000),
    })
    const text = await res.text().catch(() => '')
    return { ok: res.ok, status: res.status, text }
  }

  private async stopRouterProcess(): Promise<void> {
    this.stopLoadTicker()
    if (this.restartTimer) {
      clearTimeout(this.restartTimer)
      this.restartTimer = null
    }

    // Best-effort unload first so VRAM drops cleanly
    const activeRouter = this.state.routerName
    if (activeRouter) {
      try {
        await fetch(`${this.routerBaseUrl}/models/unload`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ model: activeRouter }),
          signal: AbortSignal.timeout(2000),
        })
      } catch {}
    }

    const child = this.proc
    const pid = child?.pid ?? this.adoptedPid
    this.proc = null
    this.adoptedPid = null

    if (child && child.exitCode === null) {
      await new Promise<void>(resolve => {
        let settled = false
        const finish = () => {
          if (settled) return
          settled = true
          clearTimeout(killTimer)
          resolve()
        }
        child.once('exit', finish)
        try { child.kill('SIGTERM') } catch { finish() }
        const killTimer = setTimeout(() => {
          try { child.kill('SIGKILL') } catch {}
          finish()
        }, 5000)
      })
    } else if (pid && isPidAlive(pid) && readProcCmdline(pid).includes('llama-server')) {
      try { process.kill(pid, 'SIGTERM') } catch {}
      const deadline = Date.now() + 5000
      while (Date.now() < deadline && isPidAlive(pid)) {
        await sleep(150)
      }
      if (isPidAlive(pid)) {
        try { process.kill(pid, 'SIGKILL') } catch {}
      }
    }

    this.cleanupPidFile()
  }

  async shutdown(): Promise<void> {
    if (this.disposing) return
    this.disposing = true
    await this.stopRouterProcess()
  }

  /**
   * Synchronous emergency cleanup for process `exit` handler (cannot await).
   */
  shutdownSync(): void {
    this.disposing = true
    this.stopLoadTicker()
    if (this.restartTimer) {
      clearTimeout(this.restartTimer)
      this.restartTimer = null
    }
    const pid = this.proc?.pid ?? this.adoptedPid
    if (pid && isPidAlive(pid)) {
      try { process.kill(pid, 'SIGTERM') } catch {}
    }
    this.cleanupPidFile()
  }

  private cleanupPidFile(): void {
    try {
      if (existsSync(this.pidFile)) unlinkSync(this.pidFile)
    } catch {}
  }
}
