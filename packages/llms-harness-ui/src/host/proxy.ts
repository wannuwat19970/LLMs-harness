/**
 * Local OpenAI-compatible HTTP proxy on 127.0.0.1:1234 (E4, B1, B2, B3, E5).
 *
 * - Keeps DSH's baseURL (`http://127.0.0.1:1234/v1`) unchanged
 * - Never auto-loads models; returns structured 409 OpenAI error JSON when model isn't ready
 * - Maps DSH model ids ("1" | "2" | "3" | display name) -> router slugs
 * - Injects per-request effort/reasoning budget fields (B1)
 * - Ensures role prompt overlay fallback if absent (B2)
 * - Enforces Gemma read-only tool allowlist unconditionally (B3)
 * - Always sets cache_prompt: true and stream_options.include_usage: true (when streaming)
 * - Streams SSE chunks unbuffered (setNoDelay) while parsing timings/usage on the side
 * - Normalizes usage.prompt_tokens_details.cached_tokens from timings.cache_n if absent
 * - Propagates client disconnect / Stop immediately to abort upstream llama-server generation
 */
import {
  createServer,
  request as httpRequest,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from 'node:http'
import { randomUUID } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import type { EngineState, RequestTelemetry } from '../shared/types.ts'
import { MODEL_REGISTRY, isGemmaModel, resolveModelEntry } from '../shared/model-registry.ts'
import { applyEffortToRequestBody } from '../shared/effort.ts'
import { extractOpenAiToolName, filterRequestToolsForModel, isToolAllowedForGemma } from '../shared/tool-policy.ts'
import { CASUAL_MODE_OVERLAY_LINE, ensureOverlayInMessages } from './overlays.ts'
import type { RotatingLog } from './logger.ts'
import type { ToolConfigStore } from './tool-config-store.ts'

export interface AssembledPromptSnapshot {
  modelId: string
  systemText: string
  tokenEstimate: number
  capturedAt: number
  sessionId?: string
  casual: boolean
  toolCount: number
}

export interface ActiveStepContext {
  casual: boolean
  sessionId?: string
  cagBlock?: string
  agentsBlock?: string
  includeVaultSection?: boolean
  updatedAt: number
}

export interface ProxyEngineView {
  getState(): EngineState
  getRouterPort(): number
  getModelConfig(idOrName: string): {
    displayName?: string
    architecture?: string
    isMoe?: boolean
    contextLength: number
    reasoningBudgetMessage: string
  } | undefined
  isDebugBodiesEnabled(): boolean
  setPort1234Error(msg: string | undefined): void
  getActiveStepContext?: (modelId: string) => ActiveStepContext | undefined
}

export interface ProxyDeps {
  port: number
  engine: ProxyEngineView
  toolConfigStore?: ToolConfigStore
  onTelemetry: (record: RequestTelemetry) => void
  onHarnessRoute?: (req: IncomingMessage, res: ServerResponse) => Promise<void>
  proxyLog?: RotatingLog
}

export const PORT_1234_BUSY_MESSAGE =
  "Port 1234 is in use (is LM Studio's server running?). Close it and click Retry."

const MAX_REQUEST_BYTES = 64 * 1024 * 1024 // 64 MB (allows base64 images)

async function readBodyBuffer(req: IncomingMessage): Promise<Uint8Array> {
  const chunks: Uint8Array[] = []
  let total = 0
  for await (const chunk of req) {
    const buf = typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk
    total += buf.byteLength
    if (total > MAX_REQUEST_BYTES) {
      throw new Error('Request payload exceeds 64 MB limit')
    }
    chunks.push(buf)
  }
  return Buffer.concat(chunks)
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const text = JSON.stringify(body)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(text, 'utf8'),
  })
  res.end(text)
}

function openAiError(message: string, type = 'model_not_loaded', code = 'model_not_loaded') {
  return { error: { message, type, code } }
}

interface ParsedSseStats {
  promptTokens?: number
  cachedTokens?: number
  outputTokens?: number
  prefillTps?: number | null
  decodeTps?: number | null
  hallucinatedGemmaTools: string[]
}

/**
 * Inspect an OpenAI SSE `data: {...}` JSON object, extract timings/usage,
 * and normalize `usage.prompt_tokens_details.cached_tokens` from `timings.cache_n` if absent (E4.11).
 * Returns `{ modifiedLine?: string }` if the line should be rewritten before forwarding.
 */
export function inspectAndNormalizeSseData(
  jsonText: string,
  stats: ParsedSseStats,
  checkGemmaTools: boolean,
): { modifiedJson?: string } {
  let obj: Record<string, unknown>
  try {
    obj = JSON.parse(jsonText) as Record<string, unknown>
  } catch {
    return {}
  }

  let modified = false
  const timings = typeof obj.timings === 'object' && obj.timings !== null
    ? (obj.timings as Record<string, unknown>)
    : undefined
  const usage = typeof obj.usage === 'object' && obj.usage !== null
    ? (obj.usage as Record<string, unknown>)
    : undefined

  if (timings) {
    const cacheN = typeof timings.cache_n === 'number' ? timings.cache_n : undefined
    const promptN = typeof timings.prompt_n === 'number' ? timings.prompt_n : undefined
    const predictedN = typeof timings.predicted_n === 'number' ? timings.predicted_n : undefined
    const ppTps = typeof timings.prompt_per_second === 'number' ? timings.prompt_per_second : undefined
    const decTps = typeof timings.predicted_per_second === 'number' ? timings.predicted_per_second : undefined

    if (cacheN !== undefined) stats.cachedTokens = cacheN
    if (promptN !== undefined) stats.promptTokens = (cacheN ?? 0) + promptN
    if (predictedN !== undefined) stats.outputTokens = predictedN
    if (ppTps !== undefined && Number.isFinite(ppTps)) stats.prefillTps = ppTps
    if (decTps !== undefined && Number.isFinite(decTps)) stats.decodeTps = decTps
  }

  if (usage) {
    if (typeof usage.prompt_tokens === 'number') stats.promptTokens = usage.prompt_tokens
    if (typeof usage.completion_tokens === 'number') stats.outputTokens = usage.completion_tokens

    const details = typeof usage.prompt_tokens_details === 'object' && usage.prompt_tokens_details !== null
      ? (usage.prompt_tokens_details as Record<string, unknown>)
      : undefined

    if (details && typeof details.cached_tokens === 'number') {
      stats.cachedTokens = details.cached_tokens
    } else if (timings && typeof timings.cache_n === 'number') {
      // E4.11: normalize cached_tokens into usage.prompt_tokens_details so DSH shows cache hit %
      usage.prompt_tokens_details = {
        ...(details ?? {}),
        cached_tokens: timings.cache_n,
      }
      stats.cachedTokens = timings.cache_n
      modified = true
    }
  }

  // B3.2: log if Gemma ever hallucinates a disallowed tool call in output
  if (checkGemmaTools && Array.isArray(obj.choices)) {
    for (const c of obj.choices) {
      if (typeof c !== 'object' || c === null) continue
      const delta = (c as { delta?: { tool_calls?: unknown[] }; message?: { tool_calls?: unknown[] } }).delta
        ?? (c as { message?: { tool_calls?: unknown[] } }).message
      if (Array.isArray(delta?.tool_calls)) {
        for (const tc of delta.tool_calls) {
          const fnName = (tc as { function?: { name?: string } })?.function?.name
          if (typeof fnName === 'string' && fnName && !isToolAllowedForGemma(fnName)) {
            if (!stats.hallucinatedGemmaTools.includes(fnName)) {
              stats.hallucinatedGemmaTools.push(fnName)
            }
          }
        }
      }
    }
  }

  return modified ? { modifiedJson: JSON.stringify(obj) } : {}
}

export class HarnessProxy {
  private readonly deps: ProxyDeps
  private server: Server | null = null
  private listeningPort: number | null = null
  private readonly observedToolSchemas = new Map<string, Record<string, unknown>>()
  private readonly lastAssembledPromptByModel = new Map<string, AssembledPromptSnapshot>()
  private activeInFlightCount = 0

  constructor(deps: ProxyDeps) {
    this.deps = deps
  }

  getBoundPort(): number | null {
    return this.listeningPort
  }

  getInFlightCount(): number {
    return this.activeInFlightCount
  }

  getObservedToolSchemas(): Record<string, Record<string, unknown>> {
    const out: Record<string, Record<string, unknown>> = {}
    for (const [k, v] of this.observedToolSchemas.entries()) {
      out[k] = v
    }
    return out
  }

  getLastAssembledPrompt(modelId: string): AssembledPromptSnapshot | null {
    return this.lastAssembledPromptByModel.get(modelId) ?? null
  }

  async start(): Promise<{ ok: boolean; error?: string }> {
    if (this.server && this.server.listening) {
      this.deps.engine.setPort1234Error(undefined)
      return { ok: true }
    }

    const server = createServer((req, res) => {
      void this.handleRequest(req, res)
    })

    return new Promise(resolve => {
      const onError = (err: Error & { code?: string }) => {
        server.off('listening', onListening)
        try { server.close() } catch {}
        if (err.code === 'EADDRINUSE') {
          const msg = this.deps.port === 1234
            ? PORT_1234_BUSY_MESSAGE
            : `Port ${this.deps.port} is in use. Close the process using it and click Retry.`
          this.deps.engine.setPort1234Error(msg)
          this.logLine(`[proxy] ERROR: ${msg}`)
          resolve({ ok: false, error: msg })
        } else {
          const msg = `Proxy failed to listen on 127.0.0.1:${this.deps.port}: ${err.message}`
          this.deps.engine.setPort1234Error(msg)
          this.logLine(`[proxy] ERROR: ${msg}`)
          resolve({ ok: false, error: msg })
        }
      }

      const onListening = () => {
        server.off('error', onError)
        this.server = server
        const addr = server.address() as AddressInfo | null
        this.listeningPort = addr?.port ?? this.deps.port
        this.deps.engine.setPort1234Error(undefined)
        this.logLine(`[proxy] Listening on http://127.0.0.1:${this.listeningPort}`)
        resolve({ ok: true })
      }

      server.once('error', onError)
      server.once('listening', onListening)
      // Ground Rule #7: bind strictly to 127.0.0.1
      server.listen(this.deps.port, '127.0.0.1')
    })
  }

  async stop(): Promise<void> {
    const srv = this.server
    this.server = null
    this.listeningPort = null
    if (!srv) return
    await new Promise<void>(resolve => {
      srv.close(() => resolve())
    })
  }

  private logLine(line: string): void {
    this.deps.proxyLog?.appendLine(`${new Date().toISOString()} ${line}`)
  }

  private async handleRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const method = (req.method ?? 'GET').toUpperCase()
    const rawUrl = req.url ?? '/'
    const pathname = new URL(rawUrl, 'http://127.0.0.1').pathname

    // Bridge fallback route `/harness/*`
    if (pathname === '/harness' || pathname.startsWith('/harness/')) {
      if (this.deps.onHarnessRoute) {
        await this.deps.onHarnessRoute(req, res)
        return
      }
      sendJson(res, 404, { error: 'Bridge unavailable' })
      return
    }

    // GET /v1/models -> OpenAI model list with loaded status (E4.1)
    if (method === 'GET' && (pathname === '/v1/models' || pathname === '/v1/models/')) {
      const state = this.deps.engine.getState()
      const data = MODEL_REGISTRY.map(entry => {
        const liveCfg = this.deps.engine.getModelConfig(entry.dshModelId)
        return {
          id: entry.dshModelId,
          object: 'model',
          created: 0,
          owned_by: 'llms-harness',
          router_name: entry.routerName,
          display_name: liveCfg?.displayName || entry.displayName,
          loaded: state.status === 'ready' && state.routerName === entry.routerName,
        }
      })
      sendJson(res, 200, { object: 'list', data })
      return
    }

    // POST /v1/chat/completions -> main rewritten path
    if (method === 'POST' && (pathname === '/v1/chat/completions' || pathname === '/v1/chat/completions/')) {
      await this.handleChatCompletions(req, res)
      return
    }

    // Any other /v1/* -> passthrough to router
    if (pathname.startsWith('/v1/')) {
      await this.passthrough(req, res, rawUrl)
      return
    }

    sendJson(res, 404, openAiError(`Route not found: ${method} ${pathname}`, 'not_found', 'not_found'))
  }

  private async handleChatCompletions(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const startedAt = Date.now()
    let rawBuf: Uint8Array
    try {
      rawBuf = await readBodyBuffer(req)
    } catch (err) {
      sendJson(res, 413, openAiError(err instanceof Error ? err.message : String(err), 'invalid_request_error', 'payload_too_large'))
      return
    }

    let body: Record<string, unknown>
    try {
      body = JSON.parse(Buffer.from(rawBuf).toString('utf8')) as Record<string, unknown>
    } catch {
      sendJson(res, 400, openAiError('Invalid JSON request body', 'invalid_request_error', 'invalid_json'))
      return
    }

    const requestedRaw = typeof body.model === 'string' ? body.model : ''
    const targetEntry = resolveModelEntry(requestedRaw)
    const targetRouterName = targetEntry?.routerName ?? requestedRaw
    const targetModelId = targetEntry?.dshModelId ?? requestedRaw
    const modelCfg = this.deps.engine.getModelConfig(targetModelId)
    const targetDisplayName = modelCfg?.displayName || targetEntry?.displayName || requestedRaw

    // E4.3: Strict not-loaded guard (never auto-load!)
    const state = this.deps.engine.getState()
    if (state.status === 'engine_down' || state.status === 'error' || state.status === 'starting') {
      sendJson(
        res,
        409,
        openAiError(
          "Engine isn't running. Check the model selector for details.",
          'model_not_loaded',
          'model_not_loaded',
        ),
      )
      return
    }

    if (state.status === 'loading') {
      const loadingEntry = resolveModelEntry(state.modelId ?? state.routerName)
      const loadingCfg = loadingEntry ? this.deps.engine.getModelConfig(loadingEntry.dshModelId) : undefined
      const loadingName = loadingCfg?.displayName ?? loadingEntry?.displayName ?? state.routerName ?? 'Model'
      sendJson(
        res,
        409,
        openAiError(
          `${loadingName} is still loading. Try again in a moment.`,
          'model_not_loaded',
          'model_not_loaded',
        ),
      )
      return
    }

    if (state.status !== 'ready' || !state.routerName) {
      sendJson(
        res,
        409,
        openAiError(
          'No model loaded. Pick one from the model selector.',
          'model_not_loaded',
          'model_not_loaded',
        ),
      )
      return
    }

    if (targetRouterName && state.routerName !== targetRouterName) {
      const loadedEntry = resolveModelEntry(state.routerName)
      const loadedCfg = loadedEntry ? this.deps.engine.getModelConfig(loadedEntry.dshModelId) : undefined
      const loadedName = loadedCfg?.displayName ?? loadedEntry?.displayName ?? state.routerName
      sendJson(
        res,
        409,
        openAiError(
          `${targetDisplayName} isn't loaded (${loadedName} is). Pick it from the model selector.`,
          'model_not_loaded',
          'model_not_loaded',
        ),
      )
      return
    }

    // Rewrite model id -> router slug (§5.1)
    body.model = targetRouterName

    // B1 + 3B-2: Architecture-aware effort & per-request reasoning budget injection
    const effortPatch = applyEffortToRequestBody(body, targetModelId, {
      budgetSupported: state.budgetSupported ?? true,
      reasoningBudgetMessage: modelCfg?.reasoningBudgetMessage,
      architecture: modelCfg?.architecture,
      isMoe: modelCfg?.isMoe,
    })

    // Detect No Workspace (casual) mode reliably across BOTH standard presets (CASUAL_MODE_OVERLAY_LINE)
    // and preset-minimal (where DSH's `complete: true` persona omits extra systemPrompt sections).
    const detectCasualFromRequest = (messages: unknown): boolean => {
      let sawCasualMarker = false
      let sawLeakedNoWorkspace = false
      let sawRealWorkspaceCwd = false

      const inspectText = (text: string, isSystem: boolean) => {
        if (isSystem && text.includes(CASUAL_MODE_OVERLAY_LINE)) {
          sawCasualMarker = true
        }
        if (text.includes('.dsh/llms-harness/No Workspace') || text.includes('llms-harness\\No Workspace')) {
          sawLeakedNoWorkspace = true
        }
        const cwdMatch = text.match(/Current working directory:\s*"([^"]+)"/)
        if (cwdMatch?.[1]) {
          const p = cwdMatch[1]
          if (!p.includes('.dsh/llms-harness/No Workspace') && !p.includes('llms-harness\\No Workspace')) {
            sawRealWorkspaceCwd = true
          }
        }
      }

      if (Array.isArray(messages)) {
        for (const m of messages) {
          if (typeof m !== 'object' || m === null) continue
          const msg = m as { role?: string; content?: unknown }
          const isSystem = msg.role === 'system' || msg.role === 'developer'
          if (typeof msg.content === 'string') {
            inspectText(msg.content, isSystem)
          } else if (Array.isArray(msg.content)) {
            for (const p of msg.content) {
              if (typeof p === 'object' && p !== null && 'text' in p && typeof (p as { text: unknown }).text === 'string') {
                inspectText((p as { text: string }).text, isSystem)
              }
            }
          }
        }
      }

      if (sawCasualMarker) return true
      if (sawRealWorkspaceCwd) return false
      const stepCtx = this.deps.engine.getActiveStepContext?.(targetModelId)
      if (stepCtx && Date.now() - stepCtx.updatedAt < 120_000) {
        return stepCtx.casual
      }
      return sawLeakedNoWorkspace
    }

    const isCasualReq = detectCasualFromRequest(body.messages)

    // Record full incoming tool schemas BEFORE filtering so Settings -> Tool Definitions
    // can inspect every DSH & Harness tool's exact parameter JSON schema and token cost.
    if (Array.isArray(body.tools)) {
      for (const rawTool of body.tools) {
        const name = extractOpenAiToolName(rawTool)
        if (name && typeof rawTool === 'object' && rawTool !== null) {
          this.observedToolSchemas.set(name, JSON.parse(JSON.stringify(rawTool)) as Record<string, unknown>)
        }
      }
    }

    // B3 + 3B-2: Dynamic per-model & No Workspace tool filtering (hard-locked Gemma read-only)
    const toolStore = this.deps.toolConfigStore
    let droppedToolNames: string[] = []
    if (toolStore && Array.isArray(body.tools)) {
      const role: 'planner' | 'assistant' | 'coder' =
        targetEntry?.role === 'assistant'
          ? 'assistant'
          : targetEntry?.role === 'planner'
            ? 'planner'
            : 'coder'
      const kept: unknown[] = []
      const dropped: string[] = []
      for (const t of body.tools) {
        const name = extractOpenAiToolName(t)
        if (name && toolStore.isToolEnabledForAgent(role, name, { casual: isCasualReq })) {
          kept.push(t)
        } else if (name) {
          dropped.push(name)
        } else {
          dropped.push('(unnamed)')
        }
      }
      droppedToolNames = dropped
      if (dropped.length > 0) {
        if (kept.length > 0) {
          body.tools = kept
        } else {
          delete body.tools
        }
        if (body.tool_choice !== undefined) {
          const droppedSet = new Set(dropped)
          if (typeof body.tool_choice === 'object' && body.tool_choice !== null) {
            const tc = body.tool_choice as { function?: { name?: string }; name?: string }
            const chosen = tc.function?.name ?? tc.name
            if (chosen && droppedSet.has(chosen)) delete body.tool_choice
          }
          if (kept.length === 0) delete body.tool_choice
        }
      }
    } else {
      const toolFilter = filterRequestToolsForModel(targetModelId, body.tools, body.tool_choice, {
        casual: isCasualReq,
      })
      droppedToolNames = toolFilter.droppedNames
      if (toolFilter.filtered) {
        if (toolFilter.tools) {
          body.tools = toolFilter.tools
        } else {
          delete body.tools
        }
        if (toolFilter.toolChoice !== undefined) {
          body.tool_choice = toolFilter.toolChoice
        } else {
          delete body.tool_choice
        }
      }
    }

    // 3B-2: Apply safe description-only overrides right after filtering
    if (toolStore && Array.isArray(body.tools)) {
      body.tools = toolStore.applyDescriptionOverridesToOpenAiTools(body.tools)
    }

    const includeWebToolsHint =
      Array.isArray(body.tools) &&
      body.tools.some((t) => {
        const name = extractOpenAiToolName(t)
        return name === 'web_search' || name === 'web_fetch'
      })

    const hasVaultTools =
      Array.isArray(body.tools) &&
      body.tools.some((t) => {
        const name = extractOpenAiToolName(t)
        return (
          name === 'vault_search' ||
          name === 'vault_read' ||
          name === 'vault_write' ||
          name === 'schedule'
        )
      })

    const activeStepCtx = this.deps.engine.getActiveStepContext?.(targetModelId)

    // B2 + 3B-2: Role prompt overlay + Zone-A CAG/AGENTS.md/vault/web/compute + casual-mode fallback
    body.messages = ensureOverlayInMessages(body.messages, targetModelId, {
      casual: isCasualReq,
      includeWebToolsHint,
      cagBlock: activeStepCtx?.cagBlock,
      agentsBlock: isCasualReq ? '' : activeStepCtx?.agentsBlock,
      includeVaultSection: Boolean(activeStepCtx?.includeVaultSection || hasVaultTools),
      includeComputeSection: !isCasualReq,
    })

    // Capture exact final Zone-A system prompt bytes for Settings -> System Prompts Live Full-Prompt Inspector
    if (Array.isArray(body.messages)) {
      const sysText = (body.messages as Array<{ role?: string; content?: unknown }>)
        .filter((m) => m && (m.role === 'system' || m.role === 'developer'))
        .map((m) => {
          if (typeof m.content === 'string') return m.content
          if (Array.isArray(m.content)) {
            return m.content
              .map((p) => (typeof p === 'object' && p !== null && 'text' in p ? String((p as { text: unknown }).text) : ''))
              .join('\n')
          }
          return ''
        })
        .join('\n\n')
      this.lastAssembledPromptByModel.set(targetModelId, {
        modelId: targetModelId,
        systemText: sysText,
        tokenEstimate: sysText.trim() ? Math.ceil(sysText.trim().length / 3.6) : 0,
        capturedAt: Date.now(),
        sessionId: activeStepCtx?.sessionId,
        casual: isCasualReq,
        toolCount: Array.isArray(body.tools) ? body.tools.length : 0,
      })
    }

    // E4.7: Always cache_prompt + include_usage when streaming
    body.cache_prompt = true
    const isStreaming = body.stream === true
    if (isStreaming) {
      const existingOpts =
        typeof body.stream_options === 'object' && body.stream_options !== null
          ? (body.stream_options as Record<string, unknown>)
          : {}
      body.stream_options = { ...existingOpts, include_usage: true }
    }

    const reqId = randomUUID().slice(0, 8)
    const serialized = JSON.stringify(body)
    const msgCount = Array.isArray(body.messages) ? body.messages.length : 0
    const toolCount = Array.isArray(body.tools) ? body.tools.length : 0
    this.logLine(
      `[proxy] req=${reqId} model=${targetRouterName} effort=${effortPatch.effort} budget=${String(effortPatch.budget)} stream=${isStreaming} msgs=${msgCount} tools=${toolCount}${droppedToolNames.length > 0 ? ` droppedTools=[${droppedToolNames.join(',')}]` : ''}`,
    )

    if (this.deps.engine.isDebugBodiesEnabled()) {
      this.logLine(`[proxy] req=${reqId} DEBUG_BODY=${serialized}`)
    }

    // Disable Nagle for low-latency token-by-token streaming (E4.8)
    req.socket?.setNoDelay(true)
    res.socket?.setNoDelay(true)

    const routerPort = this.deps.engine.getRouterPort()
    const payloadBuf = Buffer.from(serialized, 'utf8')
    const gemmaTarget = isGemmaModel(targetModelId)
    const stats: ParsedSseStats = { hallucinatedGemmaTools: [] }

    let upstreamAborted = false
    let inFlightReleased = false
    this.activeInFlightCount += 1
    const releaseInFlight = () => {
      if (inFlightReleased) return
      inFlightReleased = true
      this.activeInFlightCount = Math.max(0, this.activeInFlightCount - 1)
    }

    const upstreamReq = httpRequest(
      {
        hostname: '127.0.0.1',
        port: routerPort,
        path: '/v1/chat/completions',
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'content-length': payloadBuf.byteLength,
          'accept': isStreaming ? 'text/event-stream' : 'application/json',
        },
      },
      upstreamRes => {
        upstreamRes.socket?.setNoDelay(true)
        const statusCode = upstreamRes.statusCode ?? 502
        const contentType = String(upstreamRes.headers['content-type'] ?? '')

        if (isStreaming && statusCode === 200 && contentType.includes('text/event-stream')) {
          res.writeHead(200, {
            'content-type': 'text/event-stream; charset=utf-8',
            'cache-control': 'no-cache, no-transform',
            'connection': 'keep-alive',
            'x-accel-buffering': 'no',
          })
          res.flushHeaders()

          let lineBuf = ''
          upstreamRes.on('data', (chunk: Uint8Array | string) => {
            const text = typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8')
            lineBuf += text
            const lines = lineBuf.split('\n')
            lineBuf = lines.pop() ?? ''

            let outChunk = ''
            for (const line of lines) {
              if (line.startsWith('data: ')) {
                const payload = line.slice(6).trim()
                if (payload && payload !== '[DONE]') {
                  const resInspect = inspectAndNormalizeSseData(payload, stats, gemmaTarget)
                  if (resInspect.modifiedJson) {
                    outChunk += `data: ${resInspect.modifiedJson}\n`
                    continue
                  }
                }
              }
              outChunk += `${line}\n`
            }
            if (outChunk && !res.writableEnded && !res.destroyed) {
              res.write(outChunk)
            }
          })

          upstreamRes.on('end', () => {
            if (lineBuf && !res.writableEnded && !res.destroyed) {
              res.write(lineBuf)
            }
            if (!res.writableEnded && !res.destroyed) {
              res.end()
            }
            this.finalizeTelemetry(reqId, startedAt, targetModelId, targetRouterName, effortPatch.effort, modelCfg?.contextLength ?? 65536, stats, gemmaTarget)
          })

          upstreamRes.on('error', err => {
            this.logLine(`[proxy] req=${reqId} upstream stream error: ${err.message}`)
            if (!res.writableEnded && !res.destroyed) res.end()
          })
        } else {
          // Non-streaming JSON or error response
          const resChunks: Uint8Array[] = []
          upstreamRes.on('data', (chunk: Uint8Array | string) => {
            resChunks.push(typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk)
          })
          upstreamRes.on('end', () => {
            const rawText = Buffer.concat(resChunks).toString('utf8')
            let finalText = rawText
            if (statusCode === 200) {
              const resInspect = inspectAndNormalizeSseData(rawText, stats, gemmaTarget)
              if (resInspect.modifiedJson) finalText = resInspect.modifiedJson
              this.finalizeTelemetry(reqId, startedAt, targetModelId, targetRouterName, effortPatch.effort, modelCfg?.contextLength ?? 65536, stats, gemmaTarget)
            }
            if (!res.headersSent) {
              res.writeHead(statusCode, {
                'content-type': contentType || 'application/json; charset=utf-8',
                'content-length': Buffer.byteLength(finalText, 'utf8'),
              })
            }
            if (!res.writableEnded) res.end(finalText)
          })
          upstreamRes.on('error', err => {
            this.logLine(`[proxy] req=${reqId} upstream response error: ${err.message}`)
            if (!res.headersSent) {
              sendJson(res, 502, openAiError(`Upstream engine error: ${err.message}`, 'engine_error', 'engine_error'))
            } else if (!res.writableEnded) {
              res.end()
            }
          })
        }
      },
    )

    // E4.10: Abort propagation — immediately destroy upstream request if client disconnects/stops
    const abortUpstream = () => {
      releaseInFlight()
      if (upstreamAborted) return
      upstreamAborted = true
      this.logLine(`[proxy] req=${reqId} client aborted -> terminating upstream request`)
      upstreamReq.destroy()
    }
    req.on('aborted', abortUpstream)
    res.on('close', () => {
      releaseInFlight()
      if (!res.writableEnded) abortUpstream()
    })
    res.on('finish', releaseInFlight)

    upstreamReq.on('error', err => {
      releaseInFlight()
      if (upstreamAborted) return
      this.logLine(`[proxy] req=${reqId} upstream connect error: ${err.message}`)
      if (!res.headersSent) {
        sendJson(
          res,
          502,
          openAiError(
            "Engine isn't running. Check the model selector for details.",
            'engine_error',
            'engine_error',
          ),
        )
      } else if (!res.writableEnded) {
        res.end()
      }
    })

    upstreamReq.end(payloadBuf)
  }

  private finalizeTelemetry(
    reqId: string,
    startedAt: number,
    modelId: string,
    routerName: string,
    effort: RequestTelemetry['effort'],
    ctxSize: number,
    stats: ParsedSseStats,
    gemmaTarget: boolean,
  ): void {
    const durationMs = Math.max(1, Date.now() - startedAt)
    const promptTokens = stats.promptTokens ?? 0
    const cachedTokens = stats.cachedTokens ?? 0
    const outputTokens = stats.outputTokens ?? 0

    if (gemmaTarget && stats.hallucinatedGemmaTools.length > 0) {
      this.logLine(
        `[proxy] req=${reqId} WARN Gemma emitted disallowed tool call(s): ${stats.hallucinatedGemmaTools.join(', ')}`,
      )
    }

    const record: RequestTelemetry = {
      id: reqId,
      timestamp: Date.now(),
      modelId,
      routerName,
      promptTokens,
      cachedTokens,
      prefillTps: stats.prefillTps ?? null,
      outputTokens,
      decodeTps: stats.decodeTps ?? null,
      ctxUsed: promptTokens + outputTokens,
      ctxSize,
      durationMs,
      effort,
    }

    this.logLine(
      `[proxy] req=${reqId} done duration=${durationMs}ms prompt=${promptTokens} cached=${cachedTokens} out=${outputTokens} pp=${record.prefillTps?.toFixed(1) ?? '-'}t/s dec=${record.decodeTps?.toFixed(1) ?? '-'}t/s`,
    )
    this.deps.onTelemetry(record)
  }

  private async passthrough(
    req: IncomingMessage,
    res: ServerResponse,
    rawUrl: string,
  ): Promise<void> {
    const body = req.method === 'GET' || req.method === 'HEAD'
      ? undefined
      : await readBodyBuffer(req)
    const routerPort = this.deps.engine.getRouterPort()

    const upstreamReq = httpRequest(
      {
        hostname: '127.0.0.1',
        port: routerPort,
        path: rawUrl,
        method: req.method,
        headers: {
          ...(req.headers['content-type'] ? { 'content-type': req.headers['content-type'] } : {}),
          ...(body ? { 'content-length': body.byteLength } : {}),
        },
      },
      upstreamRes => {
        res.writeHead(upstreamRes.statusCode ?? 502, {
          ...(upstreamRes.headers['content-type']
            ? { 'content-type': String(upstreamRes.headers['content-type']) }
            : {}),
        })
        upstreamRes.pipe(res)
      },
    )

    req.on('aborted', () => upstreamReq.destroy())
    res.on('close', () => {
      if (!res.writableEnded) upstreamReq.destroy()
    })
    upstreamReq.on('error', err => {
      if (!res.headersSent) {
        sendJson(res, 502, openAiError(`Upstream error: ${err.message}`, 'engine_error', 'engine_error'))
      }
    })

    if (body) upstreamReq.end(body)
    else upstreamReq.end()
  }
}
