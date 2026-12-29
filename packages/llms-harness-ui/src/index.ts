/**
 * LLMs harness UI plugin — Node host half (Phase 2A + 2B).
 *
 * Wires:
 * 1. ConfigStore (`~/.dsh/llms-harness/models.json` + `router-preset.ini`)
 * 2. EngineManager (spawns/supervises CUDA `llama-server` router on 127.0.0.1:8181, cold start = 0 VRAM)
 * 3. TelemetryHub (`nvidia-smi` + `/proc` RSS + per-request timings/usage + rolling prefill t/s)
 * 4. HarnessBridgeRouter (`/harness/*` HTTP+SSE mounted on BOTH DSH `ctx.webServer` and proxy `:1234`)
 * 5. HarnessProxy (`127.0.0.1:1234`, effort budgets, Gemma tool allowlist, 409 guard, unbuffered SSE, abort propagation)
 * 6. DSH native hooks:
 *    - `ctx.systemPrompt.section` (`order: 10150`) for stable Planner / Builder / Assistant role overlays (B2)
 *    - `agent.ctx.tools.restrict` for DSH-level Gemma read-only tool policy (B3)
 *    - `ctx.sessionQuery` / `ctx.sessions` for latest-turn Retry inspection (B6)
 */
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { resolveModelEntry } from './shared/model-registry.ts'
import { getCasualDshDenyList, getModelDshDenyList } from './shared/tool-policy.ts'
import { ConfigStore } from './host/config-store.ts'
import { EngineManager } from './host/engine.ts'
import { TelemetryHub } from './host/telemetry.ts'
import { HarnessBridgeRouter } from './host/bridge.ts'
import { HarnessProxy, type ActiveStepContext } from './host/proxy.ts'
import { RotatingLog } from './host/logger.ts'
import {
  WEB_TOOLS_HINT_TEXT,
  getComputeSectionForModel,
  getHarnessOverviewForModel,
  getRoleOverlayForModel,
  getVaultSectionForModel,
  setDynamicModelNamesProvider,
} from './host/overlays.ts'
import { ToolConfigStore } from './host/tool-config-store.ts'
import {
  inspectSessionForRetry,
  inspectSessionTurnMemories,
  type LiveSessionStoreLike,
  type SessionObserverLike,
} from './host/retry-inspector.ts'
import {
  deletePersistedSessionFiles,
  getDefaultSessionsRoot,
} from './host/session-deleter.ts'
import { createLocalWebSearchProvider } from './host/web-search-provider.ts'
import {
  ensureWebToolsOnAgent,
  type DshWebServiceLike,
  type ScopedToolRegistryLike,
} from './host/web-tools.ts'
import {
  ensureAskUserToolOnAgent,
  type DshUserQuestionsServiceLike,
} from './host/ask-user-tool.ts'
import { createFallbackTimeContextHandler } from './host/time-context.ts'
import { VaultService } from './host/vault-core.ts'
import { ScheduleService } from './shared/schedule-core.ts'
import { ReminderManager } from './host/reminder-manager.ts'
import { distillSessionToVault } from './host/distill-service.ts'
import { ensureVaultToolsOnAgent, type AgentModelRole } from './host/vault-tools.ts'
import { KeepAwakeManager } from './host/keep-awake.ts'
import { GpuCoordinator } from './host/gpu-coordinator.ts'
import { DiscordService, type SessionControllerLike } from './host/discord-service.ts'
import { ensureDiscordToolOnAgent } from './host/discord-tools.ts'
import { ensureGpuJobToolOnAgent } from './host/gpu-job-runner.ts'
import { ensureVisualToolsOnAgent } from './host/visual-tools.ts'
import type { IncomingMessage, ServerResponse } from 'node:http'

export const name = 'llms-harness-ui'

interface AnySessionLike {
  id?: string
  header?: { cwd?: string | null }
}

interface AnyAgentLike {
  id: string
  session?: AnySessionLike
  ctx?: {
    on?: (event: string, listener: (...args: any[]) => any, options?: { prepend?: boolean }) => () => void
    systemPrompt?: {
      context?: (context: {
        name: string
        order: number
        required?: boolean
        interpolate?: boolean
        text: string | ((context: unknown) => string)
      }) => () => void
      getContextOrder?: (name: string) => number
    }
    tools?: ScopedToolRegistryLike & {
      restrict?: (filter: { allow?: string[]; deny?: string[] }) => () => void
    }
  }
  model?: {
    current?: () => { provider?: string; model?: string } | undefined
  }
}

interface AnyHostContext {
  effect?: (fn: () => (() => void | Promise<void>) | void, label?: string) => void
  on?: (event: string, listener: (...args: any[]) => any, options?: { prepend?: boolean }) => () => void
  inject?: (deps: string[], fn: (scope: AnyHostContext) => void) => void
  logger?: {
    info?: (msg: string) => void
    warn?: (msg: string) => void
    error?: (msg: string) => void
  }
  webServer?: {
    getOrigin?: () => string
    register?: (route: {
      kind: 'exact' | 'prefix'
      path: string
      handler: (req: IncomingMessage, res: ServerResponse) => void | Promise<void>
    }) => () => void
  }
  systemPrompt?: {
    section?: (section: {
      name: string
      order: number
      interpolate?: boolean
      text: string | ((context: { modelSelection?: { model?: string }; agent?: AnyAgentLike }) => string)
    }) => () => void
  }
  workingDirectory?: {
    get?: (session: AnySessionLike) => string | undefined
  }
  workspaceRegistry?: {
    list?: () => Array<{ id?: string; workspaceId?: string; path?: string; title?: string }>
    create?: (path: string, title?: string) => Promise<{ id?: string; workspaceId?: string }>
    insertBefore?: (id: string, beforeId?: string) => Promise<unknown>
  }
  tools?: {
    definitions?: (scope?: unknown) => Array<{
      name: string
      description?: string
      parameters?: Record<string, unknown>
    }>
  }
  agents?: {
    get?: (id: string) => AnyAgentLike | undefined
    list?: () => AnyAgentLike[]
  }
  sessions?: LiveSessionStoreLike
  sessionQuery?: SessionObserverLike
  sessionController?: SessionControllerLike
  sessionPersistence?: {
    root?: string
  }
  web?: DshWebServiceLike
  userQuestions?: DshUserQuestionsServiceLike
}

function normalizeFsPath(p: string | undefined | null): string {
  if (!p) return ''
  return p.replace(/[\\/]+$/, '')
}

function unwrapAgentEventPayload(
  payload: AnyAgentLike | { agent?: AnyAgentLike } | undefined,
): AnyAgentLike | undefined {
  if (!payload || typeof payload !== 'object') return undefined
  if ('agent' in payload && payload.agent && typeof payload.agent === 'object') {
    return payload.agent
  }
  return 'id' in payload && typeof payload.id === 'string' ? (payload as AnyAgentLike) : undefined
}

export function apply(ctx?: AnyHostContext): void {
  const configStore = new ConfigStore()
  setDynamicModelNamesProvider(() => {
    const all = configStore.getAll()
    return {
      '1': {
        displayName: all['m/1']?.displayName || 'Qwen4-35B-A3B',
        shortName: all['m/1']?.shortName || 'Qwen4',
      },
      '2': {
        displayName: all['m/2']?.displayName || 'Gemma4-26B-A4B',
        shortName: all['m/2']?.shortName || 'Gemma',
      },
      '3': {
        displayName: all['m/3']?.displayName || 'Qwen3.8-27B',
        shortName: all['m/3']?.shortName || 'Qwen3.8',
      },
    }
  })
  const toolConfigStore = new ToolConfigStore(configStore.runtimeDir)
  let getRegisteredToolDefinitionsRef: () => Array<{
    name: string
    description?: string
    parameters?: Record<string, unknown>
  }> = () => []
  const casualWorkspacePath = join(configStore.runtimeDir, 'No Workspace')
  const normalizedCasualPath = normalizeFsPath(casualWorkspacePath)
  try {
    mkdirSync(casualWorkspacePath, { recursive: true })
  } catch (err) {
    ctx?.logger?.warn?.(`llms-harness-ui: failed to create No Workspace dir: ${String(err)}`)
  }
  const proxyLog = new RotatingLog(join(configStore.logsDir, 'proxy.log'))

  let workingDirSvc: AnyHostContext['workingDirectory']
  ctx?.inject?.(['workingDirectory'], (scope) => {
    workingDirSvc = scope.workingDirectory
  })

  const isCasualSession = (session: AnySessionLike | undefined): boolean => {
    if (!session) return false
    try {
      const wd = workingDirSvc?.get?.(session) ?? session.header?.cwd
      if (wd && normalizeFsPath(wd) === normalizedCasualPath) return true
    } catch {
      const fallbackCwd = session.header?.cwd
      if (fallbackCwd && normalizeFsPath(fallbackCwd) === normalizedCasualPath) return true
    }
    return false
  }

  let telemetry: TelemetryHub | null = null
  const gpuCoordinator = new GpuCoordinator()
  const engine = new EngineManager(configStore, {
    onModelLoaded: (modelId) => {
      telemetry?.onModelLoaded(modelId)
    },
    getActiveGpuJob: () => gpuCoordinator.getActiveGpuJob(),
  })
  telemetry = new TelemetryHub(configStore, engine)

  let allowedOrigin = 'http://127.0.0.1:3080'
  let sessionQuerySvc: SessionObserverLike | undefined
  let sessionsSvc: LiveSessionStoreLike | undefined
  let sessionControllerSvc: SessionControllerLike | undefined
  let sessionsRootDir = getDefaultSessionsRoot()

  const activeStepByModel = new Map<string, ActiveStepContext>()
  let bridgeRef: HarnessBridgeRouter | null = null

  const vault = new VaultService({
    runtimeDir: configStore.runtimeDir,
    onEvent: (event, data) => bridgeRef?.broadcastEvent(event, data),
  })
  void vault.init(true).catch((err) => {
    ctx?.logger?.warn?.(`llms-harness-ui: vault init warning: ${String(err)}`)
  })

  const schedule = new ScheduleService({
    runtimeDir: configStore.runtimeDir,
    onEvent: (event, data) => bridgeRef?.broadcastEvent(event, data),
  })
  try {
    schedule.init()
  } catch (err) {
    ctx?.logger?.warn?.(`llms-harness-ui: schedule init warning: ${String(err)}`)
  }

  const reminders = new ReminderManager({
    runtimeDir: configStore.runtimeDir,
  })

  const keepAwake = new KeepAwakeManager({
    onChange: (status) => bridgeRef?.broadcastEvent('keep-awake', status),
  })

  const unsubGpuJobBroadcast = gpuCoordinator.subscribe((status) => {
    bridgeRef?.broadcastEvent('gpu-job', status)
  })

  let proxy: HarnessProxy | null = null
  const discord = new DiscordService({
    runtimeDir: configStore.runtimeDir,
    casualWorkspacePath,
    configStore,
    engine,
    telemetry,
    gpuCoordinator,
    vault,
    schedule,
    getSessionController: () => sessionControllerSvc,
    getInFlightProxyCount: () => proxy?.getInFlightCount() ?? 0,
    onStatusChange: (status) => bridgeRef?.broadcastEvent('discord', status),
    onLog: (msg) => ctx?.logger?.info?.(msg),
  })

  // Poll missed reminder_events every 30s so SSE clients learn when the standalone systemd timer fires
  let lastMissedCount = -1
  const reminderPollTimer = setInterval(() => {
    try {
      const missedCount = schedule.listMissedEvents(true).length
      if (missedCount !== lastMissedCount) {
        lastMissedCount = missedCount
        bridgeRef?.broadcastEvent('reminder', { type: 'missed', count: missedCount })
      }
    } catch {}
  }, 30_000)

  const recordActiveStep = (
    modelRaw: string | undefined,
    casual: boolean,
    sessionId?: string,
    workspaceCwd?: string,
  ) => {
    const entry = resolveModelEntry(modelRaw)
    const cagBlock = vault.getOrFreezeSessionCagBlock(sessionId)
    const agentsBlock = casual ? '' : vault.getOrFreezeSessionAgentsBlock(sessionId, workspaceCwd)
    const snap: ActiveStepContext = {
      casual,
      sessionId,
      cagBlock,
      agentsBlock,
      includeVaultSection: true,
      updatedAt: Date.now(),
    }
    if (entry?.dshModelId) {
      activeStepByModel.set(entry.dshModelId, snap)
    } else if (modelRaw) {
      activeStepByModel.set(modelRaw, snap)
    }
    activeStepByModel.set('__latest__', snap)
  }

  const bridge = new HarnessBridgeRouter({
    configStore,
    engine,
    telemetry,
    keepAwake,
    toolConfigStore,
    getLastAssembledPrompt: (modelId) => proxy?.getLastAssembledPrompt(modelId) ?? null,
    getObservedToolSchemas: () => proxy?.getObservedToolSchemas() ?? {},
    getRegisteredToolDefinitions: () => getRegisteredToolDefinitionsRef(),
    getGpuJobStatus: () => gpuCoordinator.getStatus(),
    discord: {
      getStatus: () => discord.getPublicStatus(),
      setRemoteMode: (enabled) => discord.setRemoteMode(enabled),
      updateSettings: (patch) => discord.updateSettings(patch),
      sendTestAlert: () => discord.sendTestAlert(),
    },
    casualWorkspacePath,
    retryProxy: async () => (proxy ? proxy.start() : { ok: false, error: 'Proxy not initialized' }),
    inspectRetry: (sessionId) =>
      inspectSessionForRetry(sessionId, {
        sessionQuery: sessionQuerySvc,
        sessions: sessionsSvc,
      }),
    inspectTurnMemories: (sessionId) =>
      inspectSessionTurnMemories(sessionId, {
        sessionQuery: sessionQuerySvc,
        sessions: sessionsSvc,
      }),
    deleteSession: async (sessionId) => {
      vault.deleteSessionCagSnapshot(sessionId)
      return deletePersistedSessionFiles(sessionId, sessionsRootDir)
    },
    getAllowedOrigin: () => allowedOrigin,
    vaultRoutes: {
      vault,
      schedule,
      reminders,
      runDistill: async (sessionId, signal) => {
        const engState = engine.getState()
        if (engState.status !== 'ready' || !engState.routerName) {
          throw new Error('No model is loaded. Load a model before distilling.')
        }
        const modelCfg = configStore.getByIdOrName(engState.modelId ?? engState.routerName)
        return distillSessionToVault({
          sessionId,
          vault,
          loadedRouterName: engState.routerName,
          contextWindowTokens: modelCfg?.contextLength ?? 65536,
          casualWorkspacePath,
          sessions: sessionsSvc,
          sessionQuery: sessionQuerySvc,
          sessionsRoot: sessionsRootDir,
          routerPort: engine.routerPort,
          signal,
          onProgress: (stage) => {
            bridgeRef?.broadcastEvent('vault', {
              type: 'distill-progress',
              sessionId,
              stage,
            })
          },
        })
      },
    },
  })
  bridgeRef = bridge

  proxy = new HarnessProxy({
    port: configStore.getHarnessConfig().proxyPort,
    toolConfigStore,
    engine: {
      getState: () => engine.getState(),
      getRouterPort: () => engine.routerPort,
      getModelConfig: (idOrName) => configStore.getByIdOrName(idOrName),
      isDebugBodiesEnabled: () => configStore.getHarnessConfig().debugBodies,
      setPort1234Error: (msg) => engine.setPort1234Error(msg),
      getActiveStepContext: (modelId) => {
        const entry = resolveModelEntry(modelId)
        return (
          (entry?.dshModelId ? activeStepByModel.get(entry.dshModelId) : undefined) ??
          activeStepByModel.get(modelId) ??
          activeStepByModel.get('__latest__')
        )
      },
    },
    onTelemetry: (record) => {
      telemetry?.recordRequest(record)
      const stepSnap =
        activeStepByModel.get(record.modelId) ?? activeStepByModel.get('__latest__')
      void discord.onProxyTelemetry(record, stepSnap?.sessionId)
    },
    onHarnessRoute: (req, res) => bridge.handle(req, res),
    proxyLog,
  })

  // 1. Mount `/harness/*` directly on DSH's own webServer (same-origin, survives port-1234 conflicts!)
  ctx?.inject?.(['webServer'], (scope) => {
    const ws = scope.webServer
    if (!ws?.register) return
    try {
      const origin = ws.getOrigin?.()
      if (origin) allowedOrigin = origin
    } catch {
      // webServer may bind asynchronously; keep default 127.0.0.1:3080
    }
    const disposeRoute = ws.register({
      kind: 'prefix',
      path: '/harness',
      handler: (req, res) => {
        try {
          const origin = ws.getOrigin?.()
          if (origin) allowedOrigin = origin
        } catch {}
        return bridge.handle(req, res)
      },
    })
    scope.effect?.(() => disposeRoute, 'llms-harness-ui: webServer /harness bridge')
  })

  // 2. Register stable Zone-A sections via DSH native `systemPrompt.section`
  //    (10139 Harness Overview -> 10140 CAG -> 10141 Workspace Rules -> 10142 Vault -> 10145 Web -> 10148 Compute -> 10150 Role)
  ctx?.inject?.(['systemPrompt'], (scope) => {
    const sp = scope.systemPrompt
    if (!sp?.section) return
    const disposeHarnessOverview = sp.section({
      name: 'llms-harness/harness-overview',
      order: 10139,
      interpolate: false,
      text: (assembleCtx) => getHarnessOverviewForModel(assembleCtx?.modelSelection?.model),
    })
    const disposeCag = sp.section({
      name: 'llms-harness/cag-profile',
      order: 10140,
      interpolate: false,
      text: (assembleCtx) =>
        vault.getOrFreezeSessionCagBlock(assembleCtx?.agent?.session?.id ?? assembleCtx?.agent?.id),
    })
    const disposeWorkspaceAgents = sp.section({
      name: 'llms-harness/workspace-agents',
      order: 10141,
      interpolate: false,
      text: (assembleCtx) => {
        const sess = assembleCtx?.agent?.session
        if (isCasualSession(sess)) return ''
        let cwd: string | undefined
        try {
          cwd = (sess ? workingDirSvc?.get?.(sess) : undefined) ?? sess?.header?.cwd ?? undefined
        } catch {
          cwd = sess?.header?.cwd ?? undefined
        }
        return vault.getOrFreezeSessionAgentsBlock(
          sess?.id ?? assembleCtx?.agent?.id,
          cwd,
        )
      },
    })
    const disposeVaultSection = sp.section({
      name: 'llms-harness/vault-section',
      order: 10142,
      interpolate: false,
      text: (assembleCtx) => getVaultSectionForModel(assembleCtx?.modelSelection?.model),
    })
    const disposeSection = sp.section({
      name: 'llms-harness/role-overlay',
      order: 10150,
      interpolate: false,
      text: (assembleCtx) => getRoleOverlayForModel(assembleCtx?.modelSelection?.model, {
        casual: isCasualSession(assembleCtx?.agent?.session),
      }),
    })
    const disposeWebHint = sp.section({
      name: 'llms-harness/web-tools-hint',
      order: 10145,
      interpolate: false,
      text: (assembleCtx) => {
        const agent = assembleCtx?.agent
        if (!agent?.id || !webToolDisposersRef.has(agent.id)) return ''
        return WEB_TOOLS_HINT_TEXT
      },
    })
    const disposeComputeRules = sp.section({
      name: 'llms-harness/compute-rules',
      order: 10148,
      interpolate: false,
      text: (assembleCtx) =>
        getComputeSectionForModel(assembleCtx?.modelSelection?.model, {
          casual: isCasualSession(assembleCtx?.agent?.session),
        }),
    })
    scope.effect?.(() => () => {
      disposeHarnessOverview()
      disposeCag()
      disposeWorkspaceAgents()
      disposeVaultSection()
      disposeSection()
      disposeWebHint()
      disposeComputeRules()
    }, 'llms-harness-ui: harness-overview, cag-profile, workspace-agents, vault-section, compute-rules, role-overlay & web-tools-hint')
  })

  // 2a. Strip `working-directory:current` on No Workspace (casual) sessions AFTER `dsh-working-directory`
  //     runs its `{ prepend: true }` post-`next()` hook (injecting `workingDirectory` guarantees registration order).
  ctx?.inject?.(['systemPrompt', 'workingDirectory'], (scope) => {
    const disposeAssemble = scope.on?.(
      'system-prompt/assemble',
      async (_assembly: unknown, assembleCtx: { agent?: AnyAgentLike }, next: () => Promise<{ contexts?: Array<{ name?: string }> }>) => {
        const assembly = await next()
        if (isCasualSession(assembleCtx?.agent?.session) && Array.isArray(assembly?.contexts)) {
          assembly.contexts = assembly.contexts.filter(
            (entry) => entry?.name !== 'working-directory:current',
          )
        }
        return assembly
      },
      { prepend: true },
    )
    scope.effect?.(() => () => {
      disposeAssemble?.()
    }, 'llms-harness-ui: casual working-directory strip')
  })

  // 2b. Register local zero-config Web Search provider on DSH's `ctx.web` seam
  let webSvc: DshWebServiceLike | undefined
  let onWebServiceReady: (() => void) | undefined
  const webToolDisposersRef = new Map<string, () => void>()
  ctx?.inject?.(['web'], (scope) => {
    webSvc = scope.web
    onWebServiceReady?.()
    if (!scope.web?.registerSearchProvider) return
    try {
      const disposeSearchProvider = scope.web.registerSearchProvider(createLocalWebSearchProvider())
      scope.effect?.(() => disposeSearchProvider, 'llms-harness-ui: local web search provider')
    } catch (err) {
      ctx.logger?.warn?.(`llms-harness-ui: failed to register local search provider (${String(err)})`)
    }
  })

  // 2c. Capture DSH's `ctx.userQuestions` seam so `ask_user_question` works on Lite / No Workspace agents too
  let userQuestionsSvc: DshUserQuestionsServiceLike | undefined
  let onUserQuestionsReady: (() => void) | undefined
  const askUserToolDisposersRef = new Map<string, () => void>()
  ctx?.inject?.(['userQuestions'], (scope) => {
    userQuestionsSvc = scope.userQuestions
    onUserQuestionsReady?.()
  })

  // 3. Ensure `web_search` & `web_fetch` exist on EVERY agent (including Lite / No Workspace / Gemma4),
  //    shadow `working-directory:current` on No Workspace agents (defeating `refreshContext()` restoration),
  //    attach outermost per-agent `agent/pre-step` wrapper (time-context fallback + model-switch display names),
  //    and enforce DSH-level per-model & No Workspace tool policy via `agent.ctx.tools.restrict`.
  ctx?.inject?.(['agents', 'tools'], (scope) => {
    const restrictions = new Map<string, { policyKey: string; dispose: () => void }>()
    const casualCtxDisposers = new Map<string, () => void>()
    const preStepDisposers = new Map<string, () => void>()
    const vaultToolDisposers = new Map<string, () => void>()
    const discordToolDisposers = new Map<string, () => void>()
    const gpuAndVisualToolDisposers = new Map<string, () => void>()
    const agentStepTurnKeys = new Map<string, string>()

    const resolveAgentRole = (agent: AnyAgentLike | undefined, modelOverride?: string): AgentModelRole => {
      const modelRaw = modelOverride ?? agent?.model?.current?.()?.model
      const entry = resolveModelEntry(modelRaw)
      if (entry?.role === 'assistant') return 'gemma4'
      if (entry?.role === 'planner') return 'qwen4'
      if (entry?.role === 'coder') return 'qwen3.8'
      return isCasualSession(agent?.session) ? 'gemma4' : 'qwen3.8'
    }

    const fallbackTimeCtx = createFallbackTimeContextHandler({
      isCasualAgent: (payload) => isCasualSession(payload?.agent?.session),
      resolveWorkspaceCwd: (payload) => {
        const sess = payload?.agent?.session
        if (!sess) return undefined
        try {
          return workingDirSvc?.get?.(sess) ?? sess.header?.cwd ?? undefined
        } catch {
          return sess.header?.cwd ?? undefined
        }
      },
      getProjectStatusSnapshot: (cwd) => vault.findProjectStatusForWorkspace(cwd),
      getAgendaSnapshot: (nowMs) => ({
        version: schedule.getChangeVersion(),
        text: schedule.formatAgendaSnapshot(new Date(nowMs), true),
      }),
      onStepEnter: (payload) => {
        const sess = payload?.agent?.session
        const casual = isCasualSession(sess)
        const modelRaw = payload?.modelSelection?.model
        const sessionId = sess?.id ?? payload?.agent?.id
        let cwd: string | undefined
        if (!casual && sess) {
          try {
            cwd = workingDirSvc?.get?.(sess) ?? sess.header?.cwd ?? undefined
          } catch {
            cwd = sess.header?.cwd ?? undefined
          }
        }
        if (payload?.agent?.id) {
          const turnKey = `${sessionId ?? payload.agent.id}:t${payload.turn ?? 1}`
          if (agentStepTurnKeys.get(payload.agent.id) !== turnKey) {
            agentStepTurnKeys.set(payload.agent.id, turnKey)
            vault.resetTurnWriteCount(turnKey)
          }
        }
        recordActiveStep(modelRaw, casual, sessionId, cwd)
      },
    })

    const syncAgentCasualContextShadow = (agent: AnyAgentLike | undefined) => {
      if (!agent?.id || casualCtxDisposers.has(agent.id)) return
      if (!isCasualSession(agent.session)) return
      const sp = agent.ctx?.systemPrompt
      if (!sp?.context) return
      try {
        const order = sp.getContextOrder?.('WORKING_DIRECTORY') ?? 100
        const dispose = sp.context({
          name: 'working-directory:current',
          order,
          required: true,
          interpolate: false,
          text: () => '',
        })
        casualCtxDisposers.set(agent.id, dispose)
      } catch (err) {
        ctx.logger?.warn?.(`llms-harness-ui: scoped casual working-directory shadow skipped (${String(err)})`)
      }
    }

    const syncAgentPreStepHook = (agent: AnyAgentLike | undefined) => {
      if (!agent?.id || preStepDisposers.has(agent.id)) return
      if (!agent.ctx?.on) return
      try {
        // Prepend on `agent.ctx` AFTER preset setup completes so this runs OUTERMOST
        // (wrapping both `dsh-time-context` and `installModelSelection`):
        // - Zero duplicate time-context on Build/Batch
        // - Guaranteed Turn-1 time-context on Lite / No Workspace / Gemma4
        // - Rewrites `model-selection` notice raw IDs (`2 → 1`) into real display names
        const dispose = agent.ctx.on('agent/pre-step', fallbackTimeCtx.onPreStep, { prepend: true })
        preStepDisposers.set(agent.id, dispose)
      } catch (err) {
        ctx.logger?.warn?.(`llms-harness-ui: per-agent pre-step hook skipped (${String(err)})`)
      }
    }

    const syncAgentWebTools = (agent: AnyAgentLike | undefined) => {
      if (!agent?.id || !webSvc || webToolDisposersRef.has(agent.id)) return
      try {
        const res = ensureWebToolsOnAgent(agent.ctx?.tools, webSvc)
        if (res.added) {
          webToolDisposersRef.set(agent.id, res.dispose)
        }
      } catch (err) {
        ctx.logger?.warn?.(`llms-harness-ui: failed to attach web tools to agent ${agent.id} (${String(err)})`)
      }
    }

    const syncAgentAskUserTool = (agent: AnyAgentLike | undefined) => {
      if (!agent?.id || !userQuestionsSvc || askUserToolDisposersRef.has(agent.id)) return
      try {
        const res = ensureAskUserToolOnAgent(agent.ctx?.tools, userQuestionsSvc)
        if (res.added) {
          askUserToolDisposersRef.set(agent.id, res.dispose)
        }
      } catch (err) {
        ctx.logger?.warn?.(`llms-harness-ui: failed to attach ask_user_question to agent ${agent.id} (${String(err)})`)
      }
    }

    const syncAgentVaultTools = (agent: AnyAgentLike | undefined) => {
      if (!agent?.id || vaultToolDisposers.has(agent.id)) return
      try {
        const res = ensureVaultToolsOnAgent(agent.ctx?.tools, {
          vault,
          schedule,
          getModelRole: () => resolveAgentRole(agent),
          getSessionId: () => agent.session?.id ?? agent.id,
          getTurnKey: () =>
            agentStepTurnKeys.get(agent.id) ?? `${agent.session?.id ?? agent.id}:t1`,
        })
        if (res.added) {
          vaultToolDisposers.set(agent.id, res.dispose)
        }
      } catch (err) {
        ctx.logger?.warn?.(`llms-harness-ui: failed to attach vault tools to agent ${agent.id} (${String(err)})`)
      }
    }

    const syncAgentDiscordTools = (agent: AnyAgentLike | undefined) => {
      if (!agent?.id || discordToolDisposers.has(agent.id)) return
      try {
        const res = ensureDiscordToolOnAgent(agent.ctx?.tools, {
          discord,
          runtimeDir: configStore.runtimeDir,
          getModelRole: () => resolveAgentRole(agent),
          isCasualSession: () => isCasualSession(agent.session),
          getWorkspaceCwd: () => {
            const sess = agent.session
            if (!sess) return undefined
            try {
              return workingDirSvc?.get?.(sess) ?? sess.header?.cwd ?? undefined
            } catch {
              return sess.header?.cwd ?? undefined
            }
          },
        })
        if (res.added) {
          discordToolDisposers.set(agent.id, res.dispose)
        }
      } catch (err) {
        ctx.logger?.warn?.(`llms-harness-ui: failed to attach discord_send to agent ${agent.id} (${String(err)})`)
      }
    }

    const syncAgentGpuAndVisualTools = (agent: AnyAgentLike | undefined) => {
      if (!agent?.id || gpuAndVisualToolDisposers.has(agent.id)) return
      const resolveCwd = () => {
        const sess = agent.session
        if (!sess) return undefined
        try {
          return workingDirSvc?.get?.(sess) ?? sess.header?.cwd ?? undefined
        } catch {
          return sess.header?.cwd ?? undefined
        }
      }
      const cleanups: Array<() => void> = []
      try {
        const gpuRes = ensureGpuJobToolOnAgent(agent.ctx?.tools, {
          configStore,
          engine,
          telemetry: telemetry!,
          keepAwake,
          gpuCoordinator,
          discord,
          getModelRole: () => resolveAgentRole(agent),
          isCasualSession: () => isCasualSession(agent.session),
          getWorkspaceCwd: resolveCwd,
          getSessionId: () => agent.session?.id ?? agent.id,
        })
        if (gpuRes.added) cleanups.push(gpuRes.dispose)
      } catch (err) {
        ctx.logger?.warn?.(`llms-harness-ui: failed to attach run_gpu_job to agent ${agent.id} (${String(err)})`)
      }
      try {
        const visRes = ensureVisualToolsOnAgent(agent.ctx?.tools, {
          getModelRole: () => resolveAgentRole(agent),
          isCasualSession: () => isCasualSession(agent.session),
          getWorkspaceCwd: resolveCwd,
        })
        if (visRes.added) cleanups.push(visRes.dispose)
      } catch (err) {
        ctx.logger?.warn?.(`llms-harness-ui: failed to attach visual tools to agent ${agent.id} (${String(err)})`)
      }
      if (cleanups.length > 0) {
        gpuAndVisualToolDisposers.set(agent.id, () => {
          for (const d of cleanups) {
            try { d() } catch {}
          }
        })
      }
    }

    let toolPolicyRevision = 0

    getRegisteredToolDefinitionsRef = () => {
      const byName = new Map<
        string,
        { name: string; description?: string; parameters?: Record<string, unknown> }
      >()
      for (const def of scope.tools?.definitions?.() ?? []) {
        if (def?.name) byName.set(def.name, def)
      }
      for (const ag of scope.agents?.list?.() ?? []) {
        for (const def of (ag.ctx?.tools?.definitions?.() ?? []) as Array<{
          name: string
          description?: string
          parameters?: Record<string, unknown>
        }>) {
          if (def?.name && !byName.has(def.name)) byName.set(def.name, def)
        }
      }
      return Array.from(byName.values())
    }

    const syncAgentToolPolicy = (agent: AnyAgentLike | undefined, modelOverride?: string) => {
      if (!agent?.id) return
      syncAgentCasualContextShadow(agent)
      syncAgentPreStepHook(agent)
      syncAgentWebTools(agent)
      syncAgentAskUserTool(agent)
      syncAgentVaultTools(agent)
      syncAgentDiscordTools(agent)
      syncAgentGpuAndVisualTools(agent)
      const activeModel = modelOverride ?? agent.model?.current?.()?.model
      const entry = resolveModelEntry(activeModel)
      const casual = isCasualSession(agent.session)
      const existing = restrictions.get(agent.id)

      if (!entry && !casual) {
        if (existing) {
          restrictions.delete(agent.id)
          try { existing.dispose() } catch {}
        }
        return
      }

      const policyKey = `${casual ? 'casual' : 'ws'}:${entry?.dshModelId ?? 'any'}:r${toolPolicyRevision}`
      if (existing && existing.policyKey === policyKey) {
        return
      }

      if (existing) {
        restrictions.delete(agent.id)
        try { existing.dispose() } catch {}
      }

      try {
        const globalTools = (scope.tools?.definitions?.() ?? []).map(t => t.name)
        const scopedTools = (agent.ctx?.tools?.definitions?.() ?? []).map(t => t.name)
        const allKnownTools = new Set<string>([
          ...globalTools,
          ...scopedTools,
          'vault_search',
          'vault_read',
          'vault_write',
          'schedule',
          'discord_send',
          'run_gpu_job',
          'visual_check',
          'record_rollout',
          'render_plot_preview',
        ])
        const agentRole: 'planner' | 'assistant' | 'coder' =
          entry?.role === 'assistant'
            ? 'assistant'
            : entry?.role === 'planner'
              ? 'planner'
              : entry?.role === 'coder'
                ? 'coder'
                : casual
                  ? 'assistant'
                  : 'coder'
        const deny = toolConfigStore.getDenyListForAgent(agentRole, allKnownTools, { casual })
        if (deny.length > 0 && agent.ctx?.tools?.restrict) {
          const dispose = agent.ctx.tools.restrict({ deny })
          restrictions.set(agent.id, { policyKey, dispose })
        }
      } catch (err) {
        ctx.logger?.warn?.(`llms-harness-ui: DSH-level tool restrict skipped (${String(err)}); proxy allowlist remains active`)
      }
    }

    const unsubToolConfig = toolConfigStore.subscribe(() => {
      toolPolicyRevision += 1
      for (const existingAgent of scope.agents?.list?.() ?? []) {
        syncAgentToolPolicy(existingAgent)
      }
    })

    // Safety fallback for any agent that did not accept a scoped `agent.ctx.on('agent/pre-step')` listener
    const unsubGlobalPreStep = scope.on?.(
      'agent/pre-step',
      (payload: { agent?: { id?: string } }, next: () => Promise<any>) => {
        if (payload?.agent?.id && preStepDisposers.has(payload.agent.id)) {
          return next()
        }
        return fallbackTimeCtx.onPreStep(payload, next)
      },
      { prepend: true },
    )

    // Attach to any agents already live (e.g. after Cordis HMR hot-reload)
    for (const existingAgent of scope.agents?.list?.() ?? []) {
      syncAgentToolPolicy(existingAgent)
    }
    onWebServiceReady = () => {
      for (const existingAgent of scope.agents?.list?.() ?? []) {
        syncAgentWebTools(existingAgent)
      }
    }
    onUserQuestionsReady = () => {
      for (const existingAgent of scope.agents?.list?.() ?? []) {
        syncAgentAskUserTool(existingAgent)
      }
    }

    const unsubCreated = scope.on?.('agent/created', (payload: AnyAgentLike | { agent?: AnyAgentLike }) => {
      const agent = unwrapAgentEventPayload(payload)
      syncAgentToolPolicy(agent)
    })

    const unsubDisposed = scope.on?.('agent/disposed', (payload: AnyAgentLike | { agent?: AnyAgentLike }) => {
      const agent = unwrapAgentEventPayload(payload)
      if (!agent) return
      fallbackTimeCtx.clearSession(agent.session?.id ?? agent.id)
      const existing = restrictions.get(agent.id)
      if (existing) {
        restrictions.delete(agent.id)
        try { existing.dispose() } catch {}
      }
      const webDisp = webToolDisposersRef.get(agent.id)
      if (webDisp) {
        webToolDisposersRef.delete(agent.id)
        try { webDisp() } catch {}
      }
      const askDisp = askUserToolDisposersRef.get(agent.id)
      if (askDisp) {
        askUserToolDisposersRef.delete(agent.id)
        try { askDisp() } catch {}
      }
      const casualDisp = casualCtxDisposers.get(agent.id)
      if (casualDisp) {
        casualCtxDisposers.delete(agent.id)
        try { casualDisp() } catch {}
      }
      const preStepDisp = preStepDisposers.get(agent.id)
      if (preStepDisp) {
        preStepDisposers.delete(agent.id)
        try { preStepDisp() } catch {}
      }
      const vaultDisp = vaultToolDisposers.get(agent.id)
      if (vaultDisp) {
        vaultToolDisposers.delete(agent.id)
        try { vaultDisp() } catch {}
      }
      const discordDisp = discordToolDisposers.get(agent.id)
      if (discordDisp) {
        discordToolDisposers.delete(agent.id)
        try { discordDisp() } catch {}
      }
      const gpuVisDisp = gpuAndVisualToolDisposers.get(agent.id)
      if (gpuVisDisp) {
        gpuAndVisualToolDisposers.delete(agent.id)
        try { gpuVisDisp() } catch {}
      }
      agentStepTurnKeys.delete(agent.id)
    })

    const unsubEvent = scope.on?.('session/event', (session: AnySessionLike, event: { type?: string; data?: any }) => {
      discord.trackSessionEvent(session, event)
      if (event?.type === 'model/selection' && session?.id) {
        const agent = scope.agents?.get?.(session.id)
        syncAgentToolPolicy(agent, event.data?.model)
      }
    })

    const unsubGoalChanged = scope.on?.('goal/changed', (payload: { agent?: AnyAgentLike; change?: { operation?: string; goal?: { phase?: string; objective?: string; roundsStarted?: number } } }) => {
      if (payload?.change?.operation === 'complete' || payload?.change?.goal?.phase === 'complete') {
        const sess = payload.agent?.session
        let cwd: string | undefined
        try {
          cwd = (sess ? workingDirSvc?.get?.(sess) : undefined) ?? sess?.header?.cwd ?? undefined
        } catch {
          cwd = sess?.header?.cwd ?? undefined
        }
        void discord.onGoalCompleted({
          sessionId: sess?.id ?? payload.agent?.id ?? 'unknown',
          cwd,
          modelId: payload.agent?.model?.current?.()?.model,
          objective: payload.change?.goal?.objective || 'Goal completed',
          turnCount: payload.change?.goal?.roundsStarted,
        })
      }
    })

    const unsubUserQuestions = scope.on?.(
      'user-questions/request',
      async (
        request: {
          questions?: Array<{ header?: string; question?: string; options?: Array<{ label: string; description?: string }> }>
          agent?: AnyAgentLike
        },
        next: () => Promise<any>,
      ) => {
        const sess = request?.agent?.session
        let cwd: string | undefined
        try {
          cwd = (sess ? workingDirSvc?.get?.(sess) : undefined) ?? sess?.header?.cwd ?? undefined
        } catch {
          cwd = sess?.header?.cwd ?? undefined
        }
        void discord.onAskUserQuestion(request, cwd)
        return next()
      },
      { prepend: true },
    )

    scope.effect?.(() => () => {
      onWebServiceReady = undefined
      onUserQuestionsReady = undefined
      unsubToolConfig()
      unsubGlobalPreStep?.()
      unsubCreated?.()
      unsubDisposed?.()
      unsubEvent?.()
      unsubGoalChanged?.()
      unsubUserQuestions?.()
      fallbackTimeCtx.clearAll()
      for (const item of restrictions.values()) {
        try { item.dispose() } catch {}
      }
      restrictions.clear()
      for (const disp of webToolDisposersRef.values()) {
        try { disp() } catch {}
      }
      webToolDisposersRef.clear()
      for (const disp of askUserToolDisposersRef.values()) {
        try { disp() } catch {}
      }
      askUserToolDisposersRef.clear()
      for (const disp of vaultToolDisposers.values()) {
        try { disp() } catch {}
      }
      vaultToolDisposers.clear()
      for (const disp of discordToolDisposers.values()) {
        try { disp() } catch {}
      }
      discordToolDisposers.clear()
      for (const disp of gpuAndVisualToolDisposers.values()) {
        try { disp() } catch {}
      }
      gpuAndVisualToolDisposers.clear()
      agentStepTurnKeys.clear()
      for (const disp of casualCtxDisposers.values()) {
        try { disp() } catch {}
      }
      casualCtxDisposers.clear()
      for (const disp of preStepDisposers.values()) {
        try { disp() } catch {}
      }
      preStepDisposers.clear()
    }, 'llms-harness-ui: per-model DSH tool policy, universal web tools & time context')
  })

  // 4. Register "No Workspace" directly on Host `workspaceRegistry` service and pin it to the top
  ctx?.inject?.(['workspaceRegistry'], (scope) => {
    const ws = scope.workspaceRegistry
    if (!ws?.create) return
    void (async () => {
      try {
        const created = await ws.create!(casualWorkspacePath, 'No Workspace')
        const id = created?.id ?? created?.workspaceId
        if (!id) return
        const items = ws.list?.() ?? []
        const firstId = items[0]?.id ?? items[0]?.workspaceId
        if (firstId && firstId !== id && ws.insertBefore) {
          await ws.insertBefore(id, firstId).catch(() => {})
        }
      } catch (err) {
        ctx.logger?.warn?.(`llms-harness-ui: host No Workspace registration skipped (${String(err)})`)
      }
    })()
  })

  // 5. Bind sessionQuery, sessions, & sessionPersistence for Retry inspection and Delete Session
  ctx?.inject?.(['sessionQuery'], (scope) => {
    sessionQuerySvc = scope.sessionQuery
  })
  ctx?.inject?.(['sessions'], (scope) => {
    sessionsSvc = scope.sessions
  })
  ctx?.inject?.(['sessionController'], (scope) => {
    sessionControllerSvc = scope.sessionController
  })
  ctx?.inject?.(['sessionPersistence'], (scope) => {
    if (typeof scope.sessionPersistence?.root === 'string' && scope.sessionPersistence.root.trim()) {
      sessionsRootDir = scope.sessionPersistence.root
    }
  })

  // 5. Boot proxy, engine router (0 VRAM cold start), telemetry polling, and Discord crash-recovery check
  void proxy.start()
  void engine.start()
  telemetry.start()
  discord.init()

  // 6. Guaranteed zero-orphan cleanup on Node process exit/signals (E1.6).
  // On Cordis fiber hot-reload (when the Node process itself is NOT exiting), we stop only
  // telemetry/bridge/proxy so the reloaded fiber can seamlessly adopt the running llama-server
  // on port 8181 without interrupting any loaded model in VRAM!
  let cleanedUp = false
  const shutdownForFiberReload = async () => {
    if (cleanedUp) return
    cleanedUp = true
    clearInterval(reminderPollTimer)
    unsubGpuJobBroadcast()
    discord.shutdownClean()
    keepAwake.dispose()
    telemetry?.stop()
    bridge.dispose()
    vault.dispose()
    schedule.dispose()
    await proxy?.stop().catch(() => {})
  }

  const shutdownAllForProcessExit = async () => {
    keepAwake.dispose()
    await shutdownForFiberReload()
    await engine.shutdown().catch(() => {})
  }

  const onSignal = () => {
    void shutdownAllForProcessExit()
  }
  const onExit = () => {
    keepAwake.dispose()
    engine.shutdownSync()
  }

  process.on('SIGINT', onSignal)
  process.on('SIGTERM', onSignal)
  process.on('exit', onExit)

  ctx?.effect?.(() => () => {
    process.off('SIGINT', onSignal)
    process.off('SIGTERM', onSignal)
    process.off('exit', onExit)
    return shutdownForFiberReload()
  }, 'llms-harness-ui: engine & proxy lifecycle')
}
