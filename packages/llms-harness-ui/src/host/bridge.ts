/**
 * Host <-> Client HTTP+SSE Bridge (`/harness/*`, §9).
 *
 * Mounted on BOTH:
 * 1. DSH's own WebServer (`ctx.webServer`, same-origin on http://127.0.0.1:3080) —
 *    zero CORS friction and stays reachable even when port 1234 is occupied by LM Studio!
 * 2. HarnessProxy (`127.0.0.1:1234/harness/*`) with strict CORS restricted to DSH's origin.
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type {
  DshModelId,
  LocalModelConfig,
  RetryInspection,
  SessionTurnMemoriesResponse,
} from '../shared/types.ts'
import { resolveModelEntry } from '../shared/model-registry.ts'
import {
  BUILDER_ALLOWED_TOOLS,
  CASUAL_ALLOWED_TOOLS,
  GEMMA_READONLY_TOOLS,
  PLANNER_ALLOWED_TOOLS,
} from '../shared/tool-policy.ts'
import { atomicWriteFile, type ConfigStore, type HarnessRuntimeConfig } from './config-store.ts'
import type { EngineManager } from './engine.ts'
import type { TelemetryHub } from './telemetry.ts'
import type { KeepAwakeManager } from './keep-awake.ts'
import { scanGgufFile } from './gguf-scanner.ts'
import {
  GEMMA_FORBIDDEN_TOOLS,
  type ToolConfigStore,
  type ToolDescriptionOverride,
  type ToolPolicyRoleScope,
} from './tool-config-store.ts'
import {
  getDefaultPersonasFile,
  getEditablePrompts,
  getPlaceholderMapForModel,
  resetEditablePrompts,
  saveEditablePrompts,
  type PersonaRoleKey,
} from './overlays.ts'
import type { AssembledPromptSnapshot } from './proxy.ts'
import { handleVaultAndScheduleRoutes, type VaultRoutesDeps } from './vault-routes.ts'

export interface RegisteredToolMeta {
  name: string
  description?: string
  parameters?: Record<string, unknown>
}

export interface DiscordBridgeHandlers {
  getStatus: () => unknown
  setRemoteMode: (enabled: boolean) => Promise<unknown>
  updateSettings: (patch: Record<string, unknown>) => unknown
  sendTestAlert: () => Promise<{ ok: boolean; error?: string }>
}

export interface BridgeDeps {
  configStore: ConfigStore
  engine: EngineManager
  telemetry: TelemetryHub
  keepAwake?: KeepAwakeManager
  toolConfigStore?: ToolConfigStore
  getLastAssembledPrompt?: (modelId: string) => AssembledPromptSnapshot | null
  getObservedToolSchemas?: () => Record<string, Record<string, unknown>>
  getRegisteredToolDefinitions?: () => RegisteredToolMeta[]
  getGpuJobStatus?: () => unknown
  discord?: DiscordBridgeHandlers
  casualWorkspacePath: string
  retryProxy: () => Promise<{ ok: boolean; error?: string }>
  inspectRetry: (sessionId: string) => Promise<RetryInspection>
  inspectTurnMemories?: (sessionId: string) => Promise<SessionTurnMemoriesResponse>
  deleteSession: (sessionId: string) => Promise<{ ok: boolean; deletedDirs: number; error?: string }>
  getAllowedOrigin: () => string
  vaultRoutes?: VaultRoutesDeps
}

const MAX_BODY_BYTES = 2 * 1024 * 1024

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Uint8Array[] = []
  let total = 0
  for await (const chunk of req) {
    const buf = typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk
    total += buf.byteLength
    if (total > MAX_BODY_BYTES) throw new Error('Request body too large')
    chunks.push(buf)
  }
  const text = Buffer.concat(chunks).toString('utf8').trim()
  if (!text) return {}
  return JSON.parse(text) as Record<string, unknown>
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body, 'utf8'),
  })
  res.end(body)
}

export class HarnessBridgeRouter {
  private readonly deps: BridgeDeps
  private sseClients = new Set<ServerResponse>()
  private unsubs: Array<() => void> = []
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null

  private getEngineStatePayload() {
    return {
      ...this.deps.engine.getState(),
      casualWorkspacePath: this.deps.casualWorkspacePath,
    }
  }

  constructor(deps: BridgeDeps) {
    this.deps = deps

    this.unsubs.push(
      deps.engine.subscribe(state =>
        this.broadcast('engine', { ...state, casualWorkspacePath: deps.casualWorkspacePath }),
      ),
      deps.telemetry.subscribe(snap => this.broadcast('telemetry', snap)),
      deps.configStore.subscribe(cfgs => this.broadcast('config', cfgs)),
    )

    this.heartbeatTimer = setInterval(() => {
      for (const client of this.sseClients) {
        if (client.writableEnded || client.destroyed) {
          this.sseClients.delete(client)
          continue
        }
        try {
          client.write(': ping\n\n')
        } catch {
          this.sseClients.delete(client)
        }
      }
    }, 20_000)
  }

  dispose(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer)
      this.heartbeatTimer = null
    }
    for (const unsub of this.unsubs) unsub()
    this.unsubs = []
    for (const client of this.sseClients) {
      try { client.end() } catch {}
    }
    this.sseClients.clear()
  }

  broadcastEvent(event: string, data: unknown): void {
    this.broadcast(event, data)
  }

  private broadcast(event: string, data: unknown): void {
    if (this.sseClients.size === 0) return
    const frame = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`
    for (const client of this.sseClients) {
      if (client.writableEnded || client.destroyed) {
        this.sseClients.delete(client)
        continue
      }
      try {
        client.write(frame)
      } catch {
        this.sseClients.delete(client)
      }
    }
  }

  private applyCors(req: IncomingMessage, res: ServerResponse): boolean {
    const reqOrigin = req.headers.origin
    if (!reqOrigin) return true
    const allowed = this.deps.getAllowedOrigin()
    if (reqOrigin === allowed) {
      res.setHeader('access-control-allow-origin', allowed)
      res.setHeader('vary', 'Origin')
      res.setHeader('access-control-allow-methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS')
      res.setHeader('access-control-allow-headers', 'content-type')
      return true
    }
    // Reject cross-origin requests from untrusted origins (loopback security)
    return false
  }

  private readFallbackDiscordStatus() {
    const runtimeDir = this.deps.configStore.runtimeDir
    const discordPath = join(runtimeDir, 'discord.json')
    const statePath = join(runtimeDir, 'discord-state.json')
    let configured = false
    let channels = {
      general: '',
      announcements: '',
      liveSession: '',
      gemmaChat: '',
      completed: '',
    }
    if (existsSync(discordPath)) {
      try {
        const raw = JSON.parse(readFileSync(discordPath, 'utf8')) as {
          guildId?: string
          ownerUserId?: string
          bots?: { harness?: { token?: string } }
          channels?: Partial<typeof channels>
        }
        configured = Boolean(raw?.guildId && raw?.ownerUserId && raw?.bots?.harness?.token)
        channels = {
          general: String(raw?.channels?.general ?? ''),
          announcements: String(raw?.channels?.announcements ?? ''),
          liveSession: String(raw?.channels?.liveSession ?? ''),
          gemmaChat: String(raw?.channels?.gemmaChat ?? ''),
          completed: String(raw?.channels?.completed ?? ''),
        }
      } catch {}
    }
    let state = {
      version: 1,
      remindersToDiscord: true,
      contextWarnPct: [80, 95, 100] as [number, number, number],
      gemmaIdleUnloadMin: 20,
      gpuHeartbeatMin: 10,
      autoGoalCompletionCard: true,
      gemmaSessionId: null as string | null,
      activeLiveWorkspaceSessionId: null as string | null,
      lastRemoteModeActive: false,
      cleanShutdown: true,
    }
    if (existsSync(statePath)) {
      try {
        const parsed = JSON.parse(readFileSync(statePath, 'utf8')) as Partial<typeof state>
        state = { ...state, ...parsed, version: 1 }
      } catch {}
    }
    const cfgs = this.deps.configStore.getAll()
    return {
      configured,
      remoteMode: 'off' as const,
      bots: {
        harness: { name: 'Harness', status: 'offline' },
        assistant: { name: cfgs['m/2']?.shortName || 'Gemma', status: 'offline' },
        planner: { name: cfgs['m/1']?.shortName || 'Qwen4', status: 'offline' },
        builder: { name: cfgs['m/3']?.shortName || 'Qwen3.8', status: 'offline' },
      },
      channels,
      state,
    }
  }

  private updateFallbackDiscordSettings(patch: Record<string, unknown>) {
    const cur = this.readFallbackDiscordStatus()
    const nextState = {
      ...cur.state,
      ...(typeof patch.remindersToDiscord === 'boolean'
        ? { remindersToDiscord: patch.remindersToDiscord }
        : {}),
      ...(Array.isArray(patch.contextWarnPct) && patch.contextWarnPct.length === 3
        ? {
            contextWarnPct: patch.contextWarnPct.map((n) => Math.max(10, Math.min(100, Number(n) || 80))) as [
              number,
              number,
              number,
            ],
          }
        : {}),
      ...(typeof patch.gemmaIdleUnloadMin === 'number'
        ? { gemmaIdleUnloadMin: Math.max(1, Math.min(240, Math.round(patch.gemmaIdleUnloadMin))) }
        : {}),
      ...(typeof patch.gpuHeartbeatMin === 'number'
        ? { gpuHeartbeatMin: Math.max(1, Math.min(60, Math.round(patch.gpuHeartbeatMin))) }
        : {}),
      ...(typeof patch.autoGoalCompletionCard === 'boolean'
        ? { autoGoalCompletionCard: patch.autoGoalCompletionCard }
        : {}),
    }
    const statePath = join(this.deps.configStore.runtimeDir, 'discord-state.json')
    atomicWriteFile(statePath, JSON.stringify(nextState, null, 2) + '\n')
    return { ...cur, state: nextState }
  }

  private buildToolsCatalog() {
    const store = this.deps.toolConfigStore
    const observed = this.deps.getObservedToolSchemas?.() ?? {}
    const registered = this.deps.getRegisteredToolDefinitions?.() ?? []
    const regByName = new Map<string, RegisteredToolMeta>()
    for (const r of registered) {
      if (r?.name) regByName.set(r.name, r)
    }

    const allNames = new Set<string>([
      ...PLANNER_ALLOWED_TOOLS,
      ...BUILDER_ALLOWED_TOOLS,
      ...GEMMA_READONLY_TOOLS,
      ...CASUAL_ALLOWED_TOOLS,
      ...GEMMA_FORBIDDEN_TOOLS,
      ...Object.keys(observed),
      ...regByName.keys(),
    ])
    allNames.delete('run_code')

    const overrides = store?.getOverrides().tools ?? {}
    const scopes: readonly ToolPolicyRoleScope[] = ['planner', 'assistant', 'coder', 'casual']

    const items = Array.from(allNames)
      .sort((a, b) => a.localeCompare(b))
      .map((name) => {
        const obs = observed[name]
        const obsFn = (obs && typeof obs.function === 'object' && obs.function !== null
          ? obs.function
          : obs) as { description?: string; parameters?: Record<string, unknown> } | undefined
        const reg = regByName.get(name)
        const baseDescription =
          (typeof obsFn?.description === 'string' && obsFn.description) ||
          (typeof reg?.description === 'string' && reg.description) ||
          ''
        const parameters =
          (obsFn?.parameters && typeof obsFn.parameters === 'object' ? obsFn.parameters : undefined) ??
          (reg?.parameters && typeof reg.parameters === 'object' ? reg.parameters : undefined) ??
          null
        const serializedForTokens = JSON.stringify({
          name,
          description: overrides[name]?.description ?? baseDescription,
          parameters,
        })
        const tokenEstimate = Math.max(12, Math.ceil(serializedForTokens.length / 3.6))

        const enabledByScope = {} as Record<ToolPolicyRoleScope, boolean>
        const defaultByScope = {} as Record<ToolPolicyRoleScope, boolean>
        const hardLockedOff = {} as Record<ToolPolicyRoleScope, boolean>

        for (const sc of scopes) {
          enabledByScope[sc] = store ? store.isToolEnabled(sc, name) : false
          defaultByScope[sc] = store ? store.getDefaultAllowedSet(sc).has(name) : false
          hardLockedOff[sc] = store ? store.isHardLockedOff(sc, name) : false
        }

        return {
          name,
          description: baseDescription,
          parameters,
          tokenEstimate,
          enabledByScope,
          defaultByScope,
          hardLockedOff,
          override: overrides[name] ?? null,
        }
      })

    return {
      tools: items,
      policy: store?.getPolicy() ?? null,
      overrides: store?.getOverrides() ?? null,
    }
  }

  async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    if (!this.applyCors(req, res)) {
      sendJson(res, 403, { error: 'Origin not allowed' })
      return
    }

    const method = (req.method ?? 'GET').toUpperCase()
    if (method === 'OPTIONS') {
      res.writeHead(204)
      res.end()
      return
    }

    const parsedUrl = new URL(req.url ?? '/', 'http://127.0.0.1')
    const pathname = parsedUrl.pathname.replace(/\/+$/, '')

    try {
      if (method === 'GET' && pathname === '/harness/state') {
        sendJson(res, 200, this.getEngineStatePayload())
        return
      }

      if (method === 'POST' && pathname === '/harness/load') {
        const body = await readJsonBody(req)
        const rawId = typeof body.modelId === 'string' ? body.modelId : ''
        const entry = resolveModelEntry(rawId)
        if (!entry) {
          sendJson(res, 400, { ok: false, error: `Unknown modelId: ${rawId}` })
          return
        }
        const forceReload = Boolean(body.forceReload)
        const result = await this.deps.engine.load(entry.dshModelId as DshModelId, { forceReload })
        const code = result.ok ? 200 : (result.statusCode ?? 500)
        sendJson(res, code, result)
        return
      }

      if (method === 'POST' && pathname === '/harness/unload') {
        const result = await this.deps.engine.unload()
        sendJson(res, result.ok ? 200 : 500, result)
        return
      }

      if (method === 'POST' && pathname === '/harness/retry-engine') {
        const result = await this.deps.engine.retryEngine()
        sendJson(res, result.ok ? 200 : 500, result)
        return
      }

      if (method === 'POST' && pathname === '/harness/retry-proxy') {
        const result = await this.deps.retryProxy()
        sendJson(res, result.ok ? 200 : 500, result)
        return
      }

      if (method === 'GET' && pathname === '/harness/logs') {
        const lines = Number(parsedUrl.searchParams.get('lines') ?? '40')
        sendJson(res, 200, {
          lines: this.deps.engine.getLogTail(Number.isFinite(lines) ? lines : 40),
        })
        return
      }

      if (method === 'GET' && pathname === '/harness/configs') {
        sendJson(res, 200, this.deps.configStore.getAll())
        return
      }

      if (method === 'PUT' && pathname === '/harness/configs') {
        const body = await readJsonBody(req)
        const cfg = body.config as LocalModelConfig | undefined
        if (!cfg || typeof cfg !== 'object') {
          sendJson(res, 400, { ok: false, error: 'Missing config payload' })
          return
        }
        const remember = body.remember !== false
        const reload = Boolean(body.reload)
        const saved = this.deps.configStore.save(cfg, { remember })
        const entry = resolveModelEntry(saved.dshModelId)
        if (entry) {
          const engRes = await this.deps.engine.onConfigSaved(entry.dshModelId, { reload })
          if (!engRes.ok) {
            sendJson(res, 500, { ok: false, error: engRes.error, config: saved })
            return
          }
        }
        sendJson(res, 200, { ok: true, config: saved })
        return
      }

      if (method === 'POST' && pathname === '/harness/configs/reset') {
        const body = await readJsonBody(req)
        const rawId = typeof body.modelId === 'string' ? body.modelId : ''
        const resetCfg = this.deps.configStore.reset(rawId)
        const entry = resolveModelEntry(resetCfg.dshModelId)
        if (entry) {
          await this.deps.engine.onConfigSaved(entry.dshModelId, { reload: false })
        }
        sendJson(res, 200, resetCfg)
        return
      }

      if (method === 'GET' && pathname === '/harness/telemetry') {
        sendJson(res, 200, this.deps.telemetry.getSnapshot())
        return
      }

      if (method === 'GET' && pathname === '/harness/retry-inspect') {
        const sessionId = parsedUrl.searchParams.get('sessionId') ?? ''
        if (!sessionId) {
          sendJson(res, 400, { canRetry: false, reason: 'Missing sessionId' })
          return
        }
        const inspection = await this.deps.inspectRetry(sessionId)
        sendJson(res, 200, inspection)
        return
      }

      if (method === 'GET' && pathname === '/harness/session/turn-memories') {
        const sessionId = parsedUrl.searchParams.get('sessionId') ?? ''
        if (!sessionId) {
          sendJson(res, 400, { sessionId: '', turns: {} })
          return
        }
        const result = this.deps.inspectTurnMemories
          ? await this.deps.inspectTurnMemories(sessionId)
          : { sessionId, turns: {} }
        sendJson(res, 200, result)
        return
      }

      if (method === 'POST' && pathname === '/harness/session/delete') {
        const body = await readJsonBody(req)
        const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : ''
        if (!sessionId) {
          sendJson(res, 400, { ok: false, deletedDirs: 0, error: 'Missing sessionId' })
          return
        }
        const result = await this.deps.deleteSession(sessionId)
        sendJson(res, result.ok ? 200 : 400, result)
        return
      }

      if (method === 'POST' && pathname === '/harness/model/scan-gguf') {
        const body = await readJsonBody(req)
        const ggufPath = typeof body.ggufPath === 'string' ? body.ggufPath : ''
        const scan = scanGgufFile(ggufPath)
        sendJson(res, 200, { ok: true, scan })
        return
      }

      if (method === 'GET' && pathname === '/harness/engine-config') {
        sendJson(res, 200, this.deps.configStore.getHarnessConfig())
        return
      }

      if (method === 'PUT' && pathname === '/harness/engine-config') {
        const body = await readJsonBody(req)
        const patch: Partial<HarnessRuntimeConfig> = {}
        if (typeof body.llamaServerBin === 'string') patch.llamaServerBin = body.llamaServerBin
        if (typeof body.autoKeepAwakeOnWork === 'boolean') patch.autoKeepAwakeOnWork = body.autoKeepAwakeOnWork
        if (typeof body.debugBodies === 'boolean') patch.debugBodies = body.debugBodies
        const updated = this.deps.configStore.updateHarnessConfig(patch)
        sendJson(res, 200, { ok: true, config: updated })
        return
      }

      if (method === 'POST' && pathname === '/harness/engine/verify-bin') {
        const body = await readJsonBody(req)
        const binPath = typeof body.binPath === 'string' ? body.binPath : undefined
        const result = await this.deps.configStore.verifyLlamaServerBin(binPath)
        sendJson(res, 200, result)
        return
      }

      if (method === 'GET' && pathname === '/harness/prompts') {
        const modelParam = parsedUrl.searchParams.get('model') ?? '1'
        sendJson(res, 200, {
          data: getEditablePrompts(),
          defaults: getDefaultPersonasFile(),
          placeholders: getPlaceholderMapForModel(modelParam),
        })
        return
      }

      if (method === 'PUT' && pathname === '/harness/prompts') {
        const body = await readJsonBody(req)
        const data = saveEditablePrompts({
          harnessOverview: typeof body.harnessOverview === 'string' ? body.harnessOverview : undefined,
          personas: body.personas as Partial<Record<PersonaRoleKey, string>> | undefined,
          vaultRules: body.vaultRules as Partial<Record<PersonaRoleKey, string>> | undefined,
          computeRules: body.computeRules as Partial<Record<PersonaRoleKey, string>> | undefined,
          casualOverlay: typeof body.casualOverlay === 'string' ? body.casualOverlay : undefined,
        })
        this.broadcast('prompts', data)
        sendJson(res, 200, { ok: true, data })
        return
      }

      if (method === 'POST' && pathname === '/harness/prompts/reset') {
        const body = await readJsonBody(req)
        const role =
          body.role === 'planner' ||
          body.role === 'coder' ||
          body.role === 'assistant' ||
          body.role === 'casual'
            ? body.role
            : undefined
        const data = resetEditablePrompts(role)
        this.broadcast('prompts', data)
        sendJson(res, 200, { ok: true, data })
        return
      }

      if (method === 'GET' && pathname === '/harness/prompts/inspect') {
        const model = parsedUrl.searchParams.get('model') ?? '1'
        const snapshot = this.deps.getLastAssembledPrompt?.(model) ?? null
        sendJson(res, 200, { model, snapshot })
        return
      }

      if (method === 'GET' && pathname === '/harness/tools/catalog') {
        sendJson(res, 200, this.buildToolsCatalog())
        return
      }

      if (method === 'PUT' && pathname === '/harness/tools/policy') {
        if (!this.deps.toolConfigStore) {
          sendJson(res, 503, { ok: false, error: 'Tool config store unavailable' })
          return
        }
        const body = await readJsonBody(req)
        const scope = body.scope as ToolPolicyRoleScope
        const toolName = typeof body.toolName === 'string' ? body.toolName.trim() : ''
        const enabled = Boolean(body.enabled)
        if (!['planner', 'assistant', 'coder', 'casual'].includes(scope) || !toolName) {
          sendJson(res, 400, { ok: false, error: 'Invalid scope or toolName' })
          return
        }
        const policy = this.deps.toolConfigStore.setToolEnabled(scope, toolName, enabled)
        this.broadcast('tools', { type: 'policy', policy })
        sendJson(res, 200, { ok: true, policy })
        return
      }

      if (method === 'POST' && pathname === '/harness/tools/policy/reset') {
        if (!this.deps.toolConfigStore) {
          sendJson(res, 503, { ok: false, error: 'Tool config store unavailable' })
          return
        }
        const body = await readJsonBody(req)
        const scope = body.scope as ToolPolicyRoleScope
        if (!['planner', 'assistant', 'coder', 'casual'].includes(scope)) {
          sendJson(res, 400, { ok: false, error: 'Invalid scope' })
          return
        }
        const policy = this.deps.toolConfigStore.resetRolePolicy(scope)
        this.broadcast('tools', { type: 'policy', policy })
        sendJson(res, 200, { ok: true, policy })
        return
      }

      if (method === 'PUT' && pathname === '/harness/tools/override') {
        if (!this.deps.toolConfigStore) {
          sendJson(res, 503, { ok: false, error: 'Tool config store unavailable' })
          return
        }
        const body = await readJsonBody(req)
        const toolName = typeof body.toolName === 'string' ? body.toolName.trim() : ''
        if (!toolName) {
          sendJson(res, 400, { ok: false, error: 'Missing toolName' })
          return
        }
        const override = (body.override ?? null) as ToolDescriptionOverride | null
        const overrides = this.deps.toolConfigStore.setToolDescriptionOverride(toolName, override)
        this.broadcast('tools', { type: 'override', overrides })
        sendJson(res, 200, { ok: true, overrides })
        return
      }

      if (method === 'GET' && pathname === '/harness/discord/status') {
        const status = this.deps.discord
          ? this.deps.discord.getStatus()
          : this.readFallbackDiscordStatus()
        sendJson(res, 200, status)
        return
      }

      if (method === 'POST' && pathname === '/harness/discord/remote-mode') {
        const body = await readJsonBody(req)
        const enabled = Boolean(body.enabled)
        if (!this.deps.discord) {
          sendJson(res, 503, { ok: false, error: 'Discord Remote Mode runtime is initialized in Milestone 3B-3.' })
          return
        }
        const status = await this.deps.discord.setRemoteMode(enabled)
        sendJson(res, 200, { ok: true, status })
        return
      }

      if (method === 'PUT' && pathname === '/harness/discord/settings') {
        const body = await readJsonBody(req)
        const status = this.deps.discord
          ? this.deps.discord.updateSettings(body)
          : this.updateFallbackDiscordSettings(body)
        this.broadcast('discord', status)
        sendJson(res, 200, { ok: true, status })
        return
      }

      if (method === 'POST' && pathname === '/harness/discord/test-alert') {
        if (this.deps.discord) {
          const result = await this.deps.discord.sendTestAlert()
          sendJson(res, result.ok ? 200 : 400, result)
          return
        }
        if (this.deps.vaultRoutes?.reminders) {
          const testRes = await this.deps.vaultRoutes.reminders.sendTestNotification()
          sendJson(res, testRes.discordSent ? 200 : 400, {
            ok: testRes.discordSent,
            error: testRes.errors.join('; ') || (testRes.discordSent ? undefined : 'Discord not configured or disabled'),
          })
          return
        }
        sendJson(res, 400, { ok: false, error: 'Discord test alert unavailable' })
        return
      }

      if (method === 'GET' && pathname === '/harness/gpu-job') {
        sendJson(
          res,
          200,
          this.deps.getGpuJobStatus?.() ?? {
            phase: 'idle',
            activeGpuJob: null,
            abortedByUser: false,
            updatedAt: Date.now(),
          },
        )
        return
      }

      if (method === 'GET' && pathname === '/harness/keep-awake') {
        sendJson(
          res,
          200,
          this.deps.keepAwake?.getStatus() ?? {
            active: false,
            reasons: [],
            supported: false,
            pid: null,
          },
        )
        return
      }

      if (method === 'POST' && pathname === '/harness/keep-awake') {
        const body = await readJsonBody(req)
        const enabled = Boolean(body.enabled)
        const leaseId = typeof body.leaseId === 'string' && body.leaseId.trim()
          ? body.leaseId.trim()
          : 'screensaver'
        const reason = typeof body.reason === 'string' && body.reason.trim()
          ? body.reason.trim()
          : 'Constellation Screensaver'
        const status = this.deps.keepAwake
          ? enabled
            ? this.deps.keepAwake.acquire(leaseId, reason)
            : this.deps.keepAwake.release(leaseId)
          : { active: false, reasons: [], supported: false, pid: null }
        sendJson(res, 200, { ok: true, status })
        return
      }

      if (method === 'GET' && pathname === '/harness/events') {
        req.socket?.setNoDelay(true)
        res.socket?.setNoDelay(true)
        res.writeHead(200, {
          'content-type': 'text/event-stream; charset=utf-8',
          'cache-control': 'no-cache, no-transform',
          'connection': 'keep-alive',
          'x-accel-buffering': 'no',
        })
        res.flushHeaders()
        this.sseClients.add(res)

        // Push immediate initial snapshot
        res.write(`event: engine\ndata: ${JSON.stringify(this.getEngineStatePayload())}\n\n`)
        res.write(`event: telemetry\ndata: ${JSON.stringify(this.deps.telemetry.getSnapshot())}\n\n`)
        res.write(`event: config\ndata: ${JSON.stringify(this.deps.configStore.getAll())}\n\n`)
        if (this.deps.keepAwake) {
          res.write(`event: keep-awake\ndata: ${JSON.stringify(this.deps.keepAwake.getStatus())}\n\n`)
        }
        const discordSnap = this.deps.discord
          ? this.deps.discord.getStatus()
          : this.readFallbackDiscordStatus()
        res.write(`event: discord\ndata: ${JSON.stringify(discordSnap)}\n\n`)
        if (this.deps.getGpuJobStatus) {
          res.write(`event: gpu-job\ndata: ${JSON.stringify(this.deps.getGpuJobStatus())}\n\n`)
        }

        const cleanup = () => {
          this.sseClients.delete(res)
        }
        req.on('close', cleanup)
        res.on('close', cleanup)
        return
      }

      if (this.deps.vaultRoutes) {
        const handled = await handleVaultAndScheduleRoutes(
          method,
          pathname,
          parsedUrl,
          req,
          res,
          readJsonBody,
          this.deps.vaultRoutes,
        )
        if (handled) return
      }

      sendJson(res, 404, { error: `Unknown harness endpoint: ${method} ${pathname}` })
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      sendJson(res, 400, { ok: false, error: msg })
    }
  }
}
