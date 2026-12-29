/**
 * M3 Atomic GPU Yield Runner (`run_gpu_job`, Phase 3B-4 §7.2).
 *
 * Atomically unloads the local LLM to yield the full 8 GB RTX 5060 VRAM, runs a
 * heavy CUDA / PyTorch / RL training or compute command in a detached process group
 * (streaming logs to disk & parsing structured metrics), guarantees zero-orphan
 * process-group cleanup (`killProcessGroup(-pid)`), and reloads the previous LLM
 * automatically on normal exit/crash/timeout — OR leaves VRAM at `0 MiB` if aborted
 * by Shogun via Discord `/stop` or UI Stop (`exec.signal`, Locked D9).
 *
 * CRITICAL: `defineTool` MUST OMIT `timeoutMs` so DSH imposes zero timeout on multi-hour runs!
 */
import { execFile, spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { createWriteStream, existsSync, mkdirSync, realpathSync } from 'node:fs'
import { dirname, join, resolve, sep } from 'node:path'
import type { DshModelId } from '../shared/types.ts'
import type { ConfigStore } from './config-store.ts'
import type { EngineManager } from './engine.ts'
import type { TelemetryHub } from './telemetry.ts'
import type { KeepAwakeManager } from './keep-awake.ts'
import type { ActiveGpuJobSnapshot, GpuCoordinator } from './gpu-coordinator.ts'
import type { DiscordService } from './discord-service.ts'
import type { ScopedToolRegistryLike } from './web-tools.ts'
import type { AgentModelRole } from './vault-tools.ts'

export const METRIC_RE =
  /\b(step|steps|iter|iteration|epoch|epochs|loss|reward|mean_reward|return|fps|sps|eval|acc|accuracy|progress)\s*[:=]\s*([-+]?\d+(?:\.\d+)?(?:e[-+]?\d+)?%?)/gi

const RING_BUFFER_MAX = 80

export function parseMetricsFromLine(line: string, acc: Record<string, string>): void {
  METRIC_RE.lastIndex = 0
  let m: RegExpExecArray | null
  while ((m = METRIC_RE.exec(line)) !== null) {
    const key = m[1].toLowerCase()
    const val = m[2]
    acc[key] = val
  }
}

export function slugifyJobTitle(title: string): string {
  const clean = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
  return clean || 'gpu-job'
}

/**
 * Resolves `targetPath` relative to `workspaceRoot` and verifies it stays strictly inside
 * `workspaceRoot` (using `realpathSync` on the nearest existing ancestor to defeat symlinks).
 */
export function resolvePathInsideWorkspace(rawPath: string, workspaceRoot: string): string {
  if (!workspaceRoot || !existsSync(workspaceRoot)) {
    throw new Error('Active workspace root does not exist.')
  }
  const realRoot = realpathSync(workspaceRoot)
  const cleanRoot = realRoot.endsWith(sep) ? realRoot.slice(0, -1) : realRoot
  const candidate = resolve(realRoot, rawPath)

  // Walk upward to find the nearest existing ancestor and resolve its realpath
  let probe = candidate
  const tailSegments: string[] = []
  while (!existsSync(probe)) {
    const parent = dirname(probe)
    if (parent === probe) break
    tailSegments.unshift(probe.slice(parent.length + (parent.endsWith(sep) ? 0 : 1)))
    probe = parent
  }

  const resolvedAncestor = existsSync(probe) ? realpathSync(probe) : probe
  const finalResolved =
    tailSegments.length > 0 ? join(resolvedAncestor, ...tailSegments) : resolvedAncestor

  const inside =
    finalResolved === cleanRoot || finalResolved.startsWith(`${cleanRoot}${sep}`)
  if (!inside) {
    throw new Error(`Security block: path "${rawPath}" escapes the active workspace root.`)
  }
  return finalResolved
}

export async function killProcessGroup(pid: number, graceMs = 5000): Promise<void> {
  if (!Number.isInteger(pid) || pid <= 0) return
  try {
    process.kill(-pid, 'SIGTERM')
  } catch {
    return
  }
  const deadline = Date.now() + graceMs
  while (Date.now() < deadline) {
    try {
      process.kill(-pid, 0)
    } catch {
      return // process group gone
    }
    await new Promise((r) => setTimeout(r, 200))
  }
  try {
    process.kill(-pid, 'SIGKILL')
  } catch {}
  await new Promise((r) => setTimeout(r, 300))
}

function probeNvidiaVramMiB(): Promise<number | null> {
  return new Promise((resolvePromise) => {
    execFile(
      'nvidia-smi',
      ['--query-gpu=memory.used', '--format=csv,noheader,nounits'],
      { timeout: 3000, maxBuffer: 64 * 1024 },
      (err, stdout) => {
        if (err) {
          resolvePromise(null)
          return
        }
        const first = (stdout ?? '').trim().split(/\r?\n/)[0]?.trim()
        const num = Number(first)
        resolvePromise(Number.isFinite(num) ? num : null)
      },
    )
  })
}

export interface RunGpuJobArgs {
  title: string
  command: string
  cwd?: string
  log_file?: string
  timeout_min?: number
  yield_gpu?: boolean
}

export interface RunGpuJobDeps {
  workspaceRoot: string
  sessionId?: string
  defaultModelId?: DshModelId
  configStore: Pick<ConfigStore, 'getHarnessConfig'>
  engine: Pick<EngineManager, 'getState' | 'unload' | 'load' | 'getWorkerPids'>
  telemetry: Pick<TelemetryHub, 'getSnapshot'>
  keepAwake: Pick<KeepAwakeManager, 'acquire' | 'release'>
  gpuCoordinator: GpuCoordinator
  discord?: Pick<DiscordService, 'getState' | 'onGpuJobStarted' | 'onGpuJobHeartbeat' | 'onGpuJobFinished'>
  /** Optional overrides for fast deterministic unit testing */
  testOverrides?: {
    timeoutMs?: number
    vramPollMs?: number
    vramWaitMaxMs?: number
    graceKillMs?: number
    reloadRetryDelayMs?: number
    probeVramMiB?: () => Promise<number | null>
  }
}

export interface RunGpuJobResult {
  status: 'succeeded' | 'failed' | 'timeout' | 'aborted'
  exitCode: number | null
  durationSec: number
  parsedMetrics: Record<string, string>
  logFile: string
  logTail: string[]
  reloadedModel: string | null
  summaryText: string
}

export async function executeGpuJob(
  args: RunGpuJobArgs,
  deps: RunGpuJobDeps,
  execSignal?: AbortSignal,
): Promise<RunGpuJobResult> {
  const title = typeof args.title === 'string' ? args.title.trim() : ''
  const command = typeof args.command === 'string' ? args.command.trim() : ''
  if (!title) throw new Error('title is required.')
  if (!command) throw new Error('command is required.')

  if (deps.gpuCoordinator.getActiveGpuJob() !== null) {
    throw new Error('Another GPU job is already running. Wait for it to finish or stop it first.')
  }

  const timeoutMinRaw = typeof args.timeout_min === 'number' ? args.timeout_min : 60
  const timeoutMin = Math.max(1, Math.min(480, Math.round(timeoutMinRaw)))
  const yieldGpu = args.yield_gpu !== false

  const jobCwd = args.cwd?.trim()
    ? resolvePathInsideWorkspace(args.cwd.trim(), deps.workspaceRoot)
    : resolvePathInsideWorkspace('.', deps.workspaceRoot)
  if (!existsSync(jobCwd)) {
    throw new Error(`Working directory does not exist: ${jobCwd}`)
  }

  const tsSlug = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
  const defaultRelLog = join('.harness-jobs', `${tsSlug}-${slugifyJobTitle(title)}.log`)
  const logFile = resolvePathInsideWorkspace(
    args.log_file?.trim() ? args.log_file.trim() : defaultRelLog,
    deps.workspaceRoot,
  )

  const engBefore = deps.engine.getState()
  const previousModelId =
    (engBefore.modelId === '1' || engBefore.modelId === '2' || engBefore.modelId === '3'
      ? engBefore.modelId
      : deps.defaultModelId) as DshModelId | undefined

  const startedAt = Date.now()
  const jobId = randomUUID().slice(0, 12)
  const ringBuffer: string[] = []
  const parsedMetrics: Record<string, string> = {}

  const snapshot: ActiveGpuJobSnapshot = {
    id: jobId,
    title,
    command,
    cwd: jobCwd,
    logFile,
    startedAt,
    timeoutMin,
    pid: null,
    lastMetrics: {},
    lastLogTail: [],
    sessionId: deps.sessionId,
    previousModelId,
  }

  let childPid: number | null = null
  let triggerAbort: (() => void) | null = null
  const graceMs = deps.testOverrides?.graceKillMs ?? 5000
  const vramPollMs = deps.testOverrides?.vramPollMs ?? 500
  const vramWaitMaxMs = deps.testOverrides?.vramWaitMaxMs ?? 15_000
  const probeVram = deps.testOverrides?.probeVramMiB ?? probeNvidiaVramMiB

  deps.gpuCoordinator.beginGpuJob(snapshot, async () => {
    triggerAbort?.()
    if (childPid) {
      await killProcessGroup(childPid, graceMs)
    }
  })

  const holdKeepAwake = deps.configStore.getHarnessConfig().autoKeepAwakeOnWork !== false
  if (holdKeepAwake) {
    deps.keepAwake.acquire('gpu-job', `GPU job: ${title}`)
  }

  void deps.discord?.onGpuJobStarted(snapshot)

  let timedOut = false
  let exitCode: number | null = null
  let spawnError: string | null = null
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null
  let timeoutTimer: ReturnType<typeof setTimeout> | null = null

  const onExecAbort = () => {
    void deps.gpuCoordinator.abortActiveGpuJob('UI Stop')
  }
  if (execSignal) {
    if (execSignal.aborted) {
      onExecAbort()
    } else {
      execSignal.addEventListener('abort', onExecAbort, { once: true })
    }
  }

  try {
    // 1. Atomic VRAM yield (unload LLM + wait for model worker PIDs to exit)
    if (yieldGpu && !deps.gpuCoordinator.wasAbortedByUser()) {
      deps.gpuCoordinator.setPhase('gpu_job_yielding')
      await deps.gpuCoordinator.runExclusive('gpu-job-yield', async () => {
        await deps.engine.unload()
      })
      const yieldDeadline = Date.now() + vramWaitMaxMs
      while (Date.now() < yieldDeadline && !deps.gpuCoordinator.wasAbortedByUser()) {
        const workers = deps.engine.getWorkerPids()
        if (workers.length === 0) break
        await new Promise((r) => setTimeout(r, vramPollMs))
      }
    }

    // 2. Spawn detached process group if not already aborted during yield
    if (!deps.gpuCoordinator.wasAbortedByUser()) {
      deps.gpuCoordinator.setPhase('gpu_job_running')
      mkdirSync(dirname(logFile), { recursive: true })
      const logStream = createWriteStream(logFile, { flags: 'a', encoding: 'utf8' })

      const pushLines = (chunk: string) => {
        for (const rawLine of chunk.split(/\r?\n/)) {
          const line = rawLine.trimEnd()
          if (!line.trim()) continue
          ringBuffer.push(line)
          if (ringBuffer.length > RING_BUFFER_MAX) ringBuffer.shift()
          parseMetricsFromLine(line, parsedMetrics)
        }
        deps.gpuCoordinator.updateActiveGpuJob({
          pid: childPid,
          lastMetrics: parsedMetrics,
          lastLogTail: ringBuffer,
        })
      }

      try {
        await new Promise<void>((resolveRun) => {
          let settled = false
          const finishRun = () => {
            if (settled) return
            settled = true
            resolveRun()
          }
          triggerAbort = finishRun

          let child: ReturnType<typeof spawn>
          try {
            child = spawn('bash', ['-lc', command], {
              cwd: jobCwd,
              detached: true,
              stdio: ['ignore', 'pipe', 'pipe'],
              env: { ...process.env, PYTHONUNBUFFERED: '1' },
            })
          } catch (err) {
            spawnError = err instanceof Error ? err.message : String(err)
            finishRun()
            return
          }

          childPid = child.pid ?? null
          deps.gpuCoordinator.updateActiveGpuJob({ pid: childPid })

          const onData = (buf: Uint8Array | string) => {
            const text = typeof buf === 'string' ? buf : Buffer.from(buf).toString('utf8')
            try {
              logStream.write(text)
            } catch {}
            pushLines(text)
          }

          child.stdout?.on('data', onData)
          child.stderr?.on('data', onData)

          child.on('error', (err: Error) => {
            spawnError = err.message
            pushLines(`[harness] spawn error: ${err.message}`)
            finishRun()
          })

          child.on('exit', (code: number | null) => {
            exitCode = code
            finishRun()
          })

          const timeoutMs = deps.testOverrides?.timeoutMs ?? timeoutMin * 60_000
          timeoutTimer = setTimeout(() => {
            timedOut = true
            pushLines(`[harness] GPU job timed out after ${timeoutMin} minute(s)`)
            finishRun()
          }, timeoutMs)

          const hbMin = deps.discord?.getState?.().gpuHeartbeatMin ?? 10
          heartbeatTimer = setInterval(() => {
            const liveSnap = deps.gpuCoordinator.getActiveGpuJob()
            if (liveSnap && deps.discord) {
              void deps.discord.onGpuJobHeartbeat(liveSnap, deps.telemetry.getSnapshot())
            }
          }, Math.max(1, hbMin) * 60_000)
        })
      } finally {
        if (timeoutTimer) {
          clearTimeout(timeoutTimer)
          timeoutTimer = null
        }
        if (heartbeatTimer) {
          clearInterval(heartbeatTimer)
          heartbeatTimer = null
        }
        await new Promise<void>((r) => logStream.end(() => r()))
      }
    }

    // 3. Guaranteed Zero-Orphan Process-Group Teardown
    deps.gpuCoordinator.setPhase('gpu_job_cleanup')
    if (childPid) {
      await killProcessGroup(childPid, graceMs)
    }

    // Brief VRAM settle poll before reloading LLM (up to 10s, skipped if aborted)
    if (!deps.gpuCoordinator.wasAbortedByUser() && yieldGpu) {
      const settleDeadline = Date.now() + Math.min(10_000, vramWaitMaxMs)
      while (Date.now() < settleDeadline) {
        const used = await probeVram()
        if (used === null || used < 1800) break
        await new Promise((r) => setTimeout(r, vramPollMs))
      }
    }
  } finally {
    if (execSignal) {
      execSignal.removeEventListener('abort', onExecAbort)
    }
    if (holdKeepAwake) {
      deps.keepAwake.release('gpu-job')
    }
  }

  const durationSec = Math.max(0, Math.round(((Date.now() - startedAt) / 1000) * 10) / 10)
  const logTail35 = ringBuffer.slice(-35)
  const aborted = deps.gpuCoordinator.wasAbortedByUser()

  // Branch A: Aborted via Discord `/stop` or UI Stop -> DO NOT reload LLM, stay 0 MiB!
  if (aborted) {
    deps.gpuCoordinator.clearGpuJob('idle')
    const abortResult = {
      status: 'aborted' as const,
      exitCode,
      durationSec,
      parsedMetrics,
      logTail: logTail35,
    }
    await deps.discord?.onGpuJobFinished(snapshot, abortResult)
    const payload = {
      status: 'aborted',
      exitCode,
      durationSec,
      parsedMetrics,
      logFile,
      logTail: logTail35,
      reloadedModel: null,
    }
    return {
      ...payload,
      status: 'aborted',
      summaryText: `GPU job "${title}" aborted (${deps.gpuCoordinator.getAbortReason() ?? 'stopped'}). Process group terminated; local LLM was NOT reloaded (VRAM left idle at 0 MiB).\n\n${JSON.stringify(payload, null, 2)}`,
    }
  }

  // Branch B: Normal finish, crash, or timeout -> notify + reload previous LLM
  const status: 'succeeded' | 'failed' | 'timeout' = timedOut
    ? 'timeout'
    : !spawnError && exitCode === 0
      ? 'succeeded'
      : 'failed'

  await deps.discord?.onGpuJobFinished(snapshot, {
    status,
    exitCode,
    durationSec,
    parsedMetrics,
    logTail: logTail35,
  })

  let reloadedModel: string | null = null
  if (yieldGpu && previousModelId) {
    deps.gpuCoordinator.setPhase('model_reloading')
    const retryDelay = deps.testOverrides?.reloadRetryDelayMs ?? 2000
    let loadRes = await deps.engine.load(previousModelId, { allowDuringGpuJobReload: true })
    if (!loadRes.ok) {
      await new Promise((r) => setTimeout(r, retryDelay))
      loadRes = await deps.engine.load(previousModelId, { allowDuringGpuJobReload: true })
    }
    if (loadRes.ok) {
      reloadedModel = `m/${previousModelId}`
    }
  }

  deps.gpuCoordinator.clearGpuJob(reloadedModel ? 'model_ready' : 'idle')

  const payload = {
    status,
    exitCode,
    durationSec,
    parsedMetrics,
    logFile,
    logTail: logTail35,
    reloadedModel,
  }
  const metricsStr =
    Object.keys(parsedMetrics).length > 0
      ? `Metrics: ${Object.entries(parsedMetrics)
          .map(([k, v]) => `${k}=${v}`)
          .join(', ')}`
      : 'Metrics: (none parsed)'

  const summaryText = [
    `GPU job "${title}" ${status} (exit=${String(exitCode)}, ${durationSec}s).`,
    metricsStr,
    `Log: ${logFile}`,
    `Reloaded model: ${reloadedModel ?? 'none'}`,
    '',
    JSON.stringify(payload, null, 2),
  ].join('\n')

  return {
    ...payload,
    summaryText,
  }
}

export interface EnsureGpuJobToolOptions {
  configStore: ConfigStore
  engine: EngineManager
  telemetry: TelemetryHub
  keepAwake: KeepAwakeManager
  gpuCoordinator: GpuCoordinator
  discord?: DiscordService
  getModelRole: () => AgentModelRole
  isCasualSession: () => boolean
  getWorkspaceCwd: () => string | undefined
  getSessionId: () => string | undefined
}

export function ensureGpuJobToolOnAgent(
  tools: ScopedToolRegistryLike | undefined,
  opts: EnsureGpuJobToolOptions,
): { added: boolean; dispose: () => void } {
  if (!tools?.register) return { added: false, dispose: () => {} }
  const existingNames = new Set((tools.definitions?.() ?? []).map((t) => t.name))
  if (existingNames.has('run_gpu_job')) {
    return { added: false, dispose: () => {} }
  }

  // CRITICAL (§7.2): Deliberately OMIT `timeoutMs` so DSH imposes zero timeout on multi-hour runs!
  const dispose = tools.register({
    name: 'run_gpu_job',
    description:
      'Atomically unloads the local LLM to free the full 8 GB RTX 5060 VRAM, runs a heavy GPU/CUDA/RL training or compute command in a monitored detached process group (streaming logs & parsing metrics), cleans up all child processes on finish/timeout/error, and automatically reloads the LLM to return results into this turn.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['title', 'command'],
      properties: {
        title: {
          type: 'string',
          description: 'Short descriptive job title (e.g. "PPO 3-DOF arm 500k smoke test").',
        },
        command: {
          type: 'string',
          description: 'Shell command executed via bash -lc inside cwd.',
        },
        cwd: {
          type: 'string',
          description: 'Working directory (defaults to current workspace root; must stay inside workspace).',
        },
        log_file: {
          type: 'string',
          description: 'Optional log file path inside workspace (defaults to .harness-jobs/<timestamp>-<slug>.log).',
        },
        timeout_min: {
          type: 'integer',
          minimum: 1,
          maximum: 480,
          description: 'Max runtime in minutes (default 60, min 1, max 480).',
        },
        yield_gpu: {
          type: 'boolean',
          description: 'Unload the local LLM before running to yield all 8 GB VRAM (default true).',
        },
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['text'],
        properties: { text: { type: 'string' } },
      },
      render: (_args: unknown, value: { text: string }) => [{ type: 'text', text: value.text }],
    },
    async execute(args: RunGpuJobArgs, exec?: { signal?: AbortSignal }) {
      const role = opts.getModelRole()
      if (role === 'gemma4' || opts.isCasualSession()) {
        throw new Error('run_gpu_job is disabled for Assistant (Gemma) and No Workspace sessions.')
      }
      const workspaceRoot = opts.getWorkspaceCwd()
      if (!workspaceRoot) {
        throw new Error('run_gpu_job requires an active project workspace.')
      }
      const defaultModelId: DshModelId = role === 'qwen4' || role === 'qwen3.6' ? '1' : '3'
      const result = await executeGpuJob(
        args,
        {
          workspaceRoot,
          sessionId: opts.getSessionId(),
          defaultModelId,
          configStore: opts.configStore,
          engine: opts.engine,
          telemetry: opts.telemetry,
          keepAwake: opts.keepAwake,
          gpuCoordinator: opts.gpuCoordinator,
          discord: opts.discord,
        },
        exec?.signal,
      )
      return { text: result.summaryText }
    },
  })

  return { added: true, dispose }
}
