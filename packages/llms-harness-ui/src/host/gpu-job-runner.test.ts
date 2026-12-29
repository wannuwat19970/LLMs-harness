import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { GpuCoordinator } from './gpu-coordinator.ts'
import {
  ensureGpuJobToolOnAgent,
  executeGpuJob,
  parseMetricsFromLine,
  resolvePathInsideWorkspace,
  slugifyJobTitle,
} from './gpu-job-runner.ts'
import type { EngineState, TelemetrySnapshot } from '../shared/types.ts'

function isPidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

function makeGpuRunnerFixture(initialModelId: '1' | '3' = '1') {
  const ws = mkdtempSync(join(tmpdir(), 'lh-gpujob-ws-'))
  const gpuCoordinator = new GpuCoordinator()
  const events: string[] = []
  let engState: EngineState = {
    status: 'ready',
    modelId: initialModelId,
    routerName: initialModelId === '1' ? 'qwen4-35b-a3b' : 'qwen3.8-27b',
    budgetSupported: true,
    logTail: [],
  }

  const engine = {
    getState: () => ({ ...engState }),
    getWorkerPids: () => [],
    unload: async () => {
      events.push('engine.unload')
      engState = { ...engState, status: 'idle', modelId: undefined, routerName: undefined }
      return { ok: true }
    },
    load: async (modelId: string) => {
      events.push(`engine.load:${modelId}`)
      engState = { ...engState, status: 'ready', modelId, routerName: 'qwen4-35b-a3b' }
      return { ok: true }
    },
  }

  const keepAwake = {
    acquire: (id: string) => {
      events.push(`keepAwake.acquire:${id}`)
      return { active: true, reasons: [id], supported: true, pid: 1 }
    },
    release: (id: string) => {
      events.push(`keepAwake.release:${id}`)
      return { active: false, reasons: [], supported: true, pid: null }
    },
  }

  const telemetrySnap: TelemetrySnapshot = {
    latestRequest: null,
    recentRequests: [],
    system: {
      vramUsedMiB: 500,
      vramTotalMiB: 8192,
      gpuUtilPct: 5,
      gpuTempC: 48,
      llamaRssMiB: 0,
      peakVramMiB: 500,
      peakRamMiB: 0,
      updatedAt: Date.now(),
    },
    rollingPrefillTps: {},
  }

  const discord = {
    getState: () => ({
      version: 1 as const,
      remindersToDiscord: true,
      contextWarnPct: [80, 95, 100] as [number, number, number],
      gemmaIdleUnloadMin: 20,
      gpuHeartbeatMin: 10,
      autoGoalCompletionCard: true,
      gemmaSessionId: null,
      activeLiveWorkspaceSessionId: null,
      lastRemoteModeActive: false,
      cleanShutdown: true,
    }),
    onGpuJobStarted: async (job: any) => {
      events.push(`discord.started:${job.title}`)
    },
    onGpuJobHeartbeat: async () => {
      events.push('discord.heartbeat')
    },
    onGpuJobFinished: async (_job: any, res: any) => {
      events.push(`discord.finished:${res.status}`)
    },
  }

  const configStore = {
    getHarnessConfig: () => ({
      routerPort: 8181,
      proxyPort: 1234,
      llamaServerBin: '/usr/bin/true',
      debugBodies: false,
      autoKeepAwakeOnWork: true,
    }),
  }

  const telemetry = { getSnapshot: () => telemetrySnap }

  return {
    ws,
    gpuCoordinator,
    events,
    deps: {
      workspaceRoot: ws,
      sessionId: 'sess-gpu-1',
      defaultModelId: initialModelId,
      configStore,
      engine,
      telemetry,
      keepAwake,
      gpuCoordinator,
      discord,
      testOverrides: {
        vramPollMs: 10,
        vramWaitMaxMs: 50,
        graceKillMs: 600,
        reloadRetryDelayMs: 20,
        probeVramMiB: async () => 500,
      },
    },
    cleanup: () => rmSync(ws, { recursive: true, force: true }),
  }
}

describe('GpuCoordinator FIFO mutex (§3 & §7.1)', () => {
  it('serializes concurrent GPU-mutating operations strictly in FIFO order', async () => {
    const coord = new GpuCoordinator()
    const order: string[] = []

    const p1 = coord.runExclusive('op1', async () => {
      order.push('start-1')
      await new Promise((r) => setTimeout(r, 35))
      order.push('end-1')
      return 1
    })
    const p2 = coord.runExclusive('op2', async () => {
      order.push('start-2')
      await new Promise((r) => setTimeout(r, 10))
      order.push('end-2')
      return 2
    })
    const p3 = coord.runExclusive('op3', async () => {
      order.push('start-3')
      order.push('end-3')
      return 3
    })

    const results = await Promise.all([p1, p2, p3])
    assert.deepEqual(results, [1, 2, 3])
    assert.deepEqual(order, ['start-1', 'end-1', 'start-2', 'end-2', 'start-3', 'end-3'])
  })

  it('recovers mutex cleanly after an operation throws', async () => {
    const coord = new GpuCoordinator()
    await assert.rejects(
      () => coord.runExclusive('fail', async () => { throw new Error('boom') }),
      /boom/,
    )
    const ok = await coord.runExclusive('next', async () => 'recovered')
    assert.equal(ok, 'recovered')
  })
})

describe('run_gpu_job metric parser, slugify & workspace containment (§7.2)', () => {
  it('parses scientific notation, negative rewards, percentages, and steps from log lines', () => {
    const acc: Record<string, string> = {}
    parseMetricsFromLine('epoch=3 step: 1500 loss=1.42e-3 mean_reward=-12.5 fps=420 progress=75%', acc)
    assert.equal(acc.epoch, '3')
    assert.equal(acc.step, '1500')
    assert.equal(acc.loss, '1.42e-3')
    assert.equal(acc.mean_reward, '-12.5')
    assert.equal(acc.fps, '420')
    assert.equal(acc.progress, '75%')
    assert.equal(slugifyJobTitle('PPO 3-DOF Arm (500k)!'), 'ppo-3-dof-arm-500k')
  })

  it('blocks cwd and log_file paths escaping workspace root including via symlinks', () => {
    const root = mkdtempSync(join(tmpdir(), 'lh-gpu-scope-'))
    const ws = join(root, 'ws')
    const outside = join(root, 'outside')
    mkdirSync(ws, { recursive: true })
    mkdirSync(outside, { recursive: true })
    symlinkSync(outside, join(ws, 'escape-link'))

    try {
      const ok = resolvePathInsideWorkspace('logs/train.log', ws)
      assert.ok(ok.startsWith(ws))

      assert.throws(() => resolvePathInsideWorkspace('../outside/x.log', ws), /escapes the active workspace/)
      assert.throws(() => resolvePathInsideWorkspace('/etc/passwd', ws), /escapes the active workspace/)
      assert.throws(() => resolvePathInsideWorkspace('escape-link/evil.log', ws), /escapes the active workspace/)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
})

describe('run_gpu_job atomic execution, reload policy & process-group abort (§7.2)', () => {
  it('unloads LLM, holds keep-awake, streams logs & metrics, and reloads previous model on exit 0', async () => {
    const fx = makeGpuRunnerFixture('1')
    try {
      const res = await executeGpuJob(
        {
          title: 'Smoke train',
          command: 'echo "step=10 loss=0.512"; echo "step=20 loss=0.104 reward=9.8"',
          yield_gpu: true,
        },
        fx.deps,
      )
      assert.equal(res.status, 'succeeded')
      assert.equal(res.exitCode, 0)
      assert.equal(res.parsedMetrics.step, '20')
      assert.equal(res.parsedMetrics.loss, '0.104')
      assert.equal(res.parsedMetrics.reward, '9.8')
      assert.equal(res.reloadedModel, 'm/1')
      assert.ok(existsSync(res.logFile))
      assert.match(readFileSync(res.logFile, 'utf8'), /loss=0\.104/)
      assert.ok(fx.events.includes('keepAwake.acquire:gpu-job'))
      assert.ok(fx.events.includes('keepAwake.release:gpu-job'))
      assert.ok(fx.events.includes('engine.unload'))
      assert.ok(fx.events.includes('engine.load:1'))
      assert.ok(fx.events.includes('discord.finished:succeeded'))
      assert.equal(fx.gpuCoordinator.getActiveGpuJob(), null)
    } finally {
      fx.cleanup()
    }
  })

  it('reloads previous model cleanly on non-zero exit (crash) and timeout', async () => {
    const fxCrash = makeGpuRunnerFixture('3')
    try {
      const res = await executeGpuJob(
        { title: 'Crash test', command: 'echo "loss=nan" >&2; exit 2', yield_gpu: true },
        fxCrash.deps,
      )
      assert.equal(res.status, 'failed')
      assert.equal(res.exitCode, 2)
      assert.equal(res.reloadedModel, 'm/3')
      assert.ok(fxCrash.events.includes('engine.load:3'))
    } finally {
      fxCrash.cleanup()
    }

    const fxTimeout = makeGpuRunnerFixture('1')
    try {
      const res = await executeGpuJob(
        { title: 'Timeout test', command: 'sleep 30', yield_gpu: true },
        {
          ...fxTimeout.deps,
          testOverrides: { ...fxTimeout.deps.testOverrides, timeoutMs: 120 },
        },
      )
      assert.equal(res.status, 'timeout')
      assert.equal(res.reloadedModel, 'm/1')
      assert.ok(fxTimeout.events.includes('engine.load:1'))
    } finally {
      fxTimeout.cleanup()
    }
  })

  it('/stop abort kills ENTIRE detached child process group (parent + nested sleep) and SKIPS LLM reload (stays 0 MiB)', async () => {
    const fx = makeGpuRunnerFixture('1')
    try {
      const childPidFile = join(fx.ws, 'nested.pid')
      const jobPromise = executeGpuJob(
        {
          title: 'Long CUDA run',
          command: `sleep 60 & echo $! > "${childPidFile}"; wait`,
          yield_gpu: true,
        },
        fx.deps,
      )

      // Wait for nested child PID file to be written
      const deadline = Date.now() + 3000
      let nestedPid = 0
      while (Date.now() < deadline) {
        if (existsSync(childPidFile)) {
          const raw = readFileSync(childPidFile, 'utf8').trim()
          const n = Number(raw)
          if (Number.isInteger(n) && n > 0) {
            nestedPid = n
            break
          }
        }
        await new Promise((r) => setTimeout(r, 30))
      }
      assert.ok(nestedPid > 0, 'Expected nested sleep child PID')
      assert.equal(isPidAlive(nestedPid), true, 'Nested child should be alive before /stop')

      const parentPid = fx.gpuCoordinator.getActiveGpuJob()?.pid ?? 0
      assert.ok(parentPid > 0)

      // Trigger Discord /stop abort
      const abortRes = await fx.gpuCoordinator.abortActiveGpuJob('Discord /stop')
      assert.equal(abortRes.aborted, true)

      const res = await jobPromise
      assert.equal(res.status, 'aborted')
      assert.equal(res.reloadedModel, null)
      assert.equal(fx.events.includes('engine.load:1'), false, 'MUST NOT reload LLM after /stop')
      assert.equal(fx.gpuCoordinator.getPhase(), 'idle')

      // Verify BOTH parent AND nested child PID are completely dead
      await new Promise((r) => setTimeout(r, 100))
      assert.equal(isPidAlive(parentPid), false, 'Parent bash PID must be dead')
      assert.equal(isPidAlive(nestedPid), false, 'Nested sleep child PID must be dead')
    } finally {
      fx.cleanup()
    }
  })

  it('registers run_gpu_job with ZERO timeoutMs and blocks Gemma / No Workspace at runtime', async () => {
    const fx = makeGpuRunnerFixture('1')
    try {
      let registered: Record<string, unknown> | null = null
      const res = ensureGpuJobToolOnAgent(
        {
          definitions: () => [],
          register: (def) => {
            registered = def
            return () => {}
          },
        },
        {
          configStore: fx.deps.configStore as any,
          engine: fx.deps.engine as any,
          telemetry: fx.deps.telemetry as any,
          keepAwake: fx.deps.keepAwake as any,
          gpuCoordinator: fx.gpuCoordinator,
          getModelRole: () => 'gemma4',
          isCasualSession: () => false,
          getWorkspaceCwd: () => fx.ws,
          getSessionId: () => 's1',
        },
      )
      assert.equal(res.added, true)
      assert.ok(registered)
      assert.equal((registered as any).name, 'run_gpu_job')
      assert.equal('timeoutMs' in (registered as any), false, 'run_gpu_job MUST omit timeoutMs')

      await assert.rejects(
        () => (registered as any).execute({ title: 'nope', command: 'echo hi' }),
        /disabled for Assistant/,
      )
    } finally {
      fx.cleanup()
    }
  })
})

describe('run_gpu_job additional edge cases (§7.2)', () => {
  it('rejects a second concurrent run_gpu_job while one is already active', async () => {
    const fx = makeGpuRunnerFixture('1')
    try {
      const first = executeGpuJob(
        { title: 'Job A', command: 'sleep 5', yield_gpu: false },
        fx.deps,
      )
      await new Promise((r) => setTimeout(r, 60))
      await assert.rejects(
        () => executeGpuJob({ title: 'Job B', command: 'echo hi', yield_gpu: false }, fx.deps),
        /already running/,
      )
      await fx.gpuCoordinator.abortActiveGpuJob('cleanup')
      await first
    } finally {
      fx.cleanup()
    }
  })

  it('supports yield_gpu=false without unloading or reloading the model', async () => {
    const fx = makeGpuRunnerFixture('1')
    try {
      const res = await executeGpuJob(
        { title: 'CPU prep', command: 'echo "progress=100%"', yield_gpu: false },
        fx.deps,
      )
      assert.equal(res.status, 'succeeded')
      assert.equal(res.parsedMetrics.progress, '100%')
      assert.equal(res.reloadedModel, null)
      assert.equal(fx.events.includes('engine.unload'), false)
      assert.equal(fx.events.includes('engine.load:1'), false)
    } finally {
      fx.cleanup()
    }
  })

  it('honors UI Stop exec.signal abort cleanly and skips LLM reload', async () => {
    const fx = makeGpuRunnerFixture('1')
    try {
      const ctrl = new AbortController()
      const jobPromise = executeGpuJob(
        { title: 'UI abort test', command: 'sleep 20', yield_gpu: true },
        fx.deps,
        ctrl.signal,
      )
      await new Promise((r) => setTimeout(r, 80))
      ctrl.abort()
      const res = await jobPromise
      assert.equal(res.status, 'aborted')
      assert.equal(res.reloadedModel, null)
      assert.equal(fx.events.includes('engine.load:1'), false)
    } finally {
      fx.cleanup()
    }
  })
})
