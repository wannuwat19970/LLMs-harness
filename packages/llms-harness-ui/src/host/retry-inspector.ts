/**
 * Inspects a DSH session's event log to power latest-turn Retry (B6).
 *
 * Extracts:
 * - Latest turn boundaries (`prevTurnEndSeq` right before the latest user message, or -1 for Turn 1)
 * - Exact latest user message content blocks (preserving text + image/file attachment refs)
 * - Latest assistant message id (so the UI shows Retry ONLY on the latest turn)
 * - Any mutating tool calls executed during that attempt (for the B6.4 confirm dialog)
 */
import type {
  RetryInspection,
  RetryMutatingToolCall,
  SessionTurnMemoriesResponse,
  TurnMemoryEntry,
  TurnSourceEntry,
} from '../shared/types.ts'
import { formatToolCallSummary, isMutatingTool } from '../shared/tool-policy.ts'

export interface DshSessionEventLike {
  seq: number
  type: string
  surfaceOp?: unknown
  data?: Record<string, unknown>
}

export interface DshObservedSessionLike {
  header?: {
    id?: string
    cwd?: string
    agentPreset?: string
  }
  events: readonly DshSessionEventLike[]
  [key: symbol]: unknown
}

export interface SessionObserverLike {
  observeSession?: (sessionId: string) => Promise<DshObservedSessionLike>
}

export interface LiveSessionStoreLike {
  get?: (sessionId: string) => {
    header?: { id?: string; cwd?: string; agentPreset?: string }
    snapshotEvents?: () => readonly DshSessionEventLike[]
  } | undefined
}

/**
 * Pure inspection over a contiguous event array (easily unit-tested).
 */
export function inspectEventsForRetry(
  sessionId: string,
  events: readonly DshSessionEventLike[],
  header?: { cwd?: string; agentPreset?: string },
): RetryInspection {
  // Find latest user-authored message event (surfaceOp === 'append' and source.kind === 'user' with non-empty content)
  let lastUserIdx = -1
  let title: string | undefined

  for (let i = 0; i < events.length; i++) {
    const ev = events[i]
    if (ev.type === 'session/title' && typeof ev.data?.title === 'string') {
      title = ev.data.title
    }
    if (ev.type === 'user/message' && ev.surfaceOp === 'append') {
      const source = ev.data?.source as { kind?: string } | undefined
      const content = ev.data?.content
      if (source?.kind === 'user' && Array.isArray(content) && content.length > 0) {
        lastUserIdx = i
      }
    }
  }

  if (lastUserIdx < 0) {
    return {
      canRetry: false,
      reason: 'No user turn found in session',
      sessionId,
      latestTurn: 0,
      prevTurnEndSeq: -1,
      userContent: [],
      failedWithoutAssistant: false,
      mutatingToolCalls: [],
      cwd: header?.cwd,
      agentPreset: header?.agentPreset,
      title,
    }
  }

  const lastUserEv = events[lastUserIdx]
  const userContent = Array.isArray(lastUserEv.data?.content)
    ? (lastUserEv.data.content as unknown[])
    : []

  // Find the boundary right before this user turn:
  // Scan backward from lastUserIdx - 1 for the nearest `turn/end`.
  let prevTurnEndSeq = -1
  let latestTurn = 1
  for (let i = lastUserIdx - 1; i >= 0; i--) {
    const ev = events[i]
    if (ev.type === 'turn/end') {
      prevTurnEndSeq = ev.seq
      const turnNum = typeof ev.data?.turn === 'number' ? ev.data.turn : undefined
      if (turnNum !== undefined) latestTurn = turnNum + 1
      break
    }
  }

  // Scan forward from lastUserIdx to collect assistant message id, turn error, and mutating tool calls
  let lastAssistantMessageId: string | undefined
  let sawAssistantOutput = false
  let sawFailure = false
  const mutatingToolCalls: RetryMutatingToolCall[] = []

  const addMutatingToolCall = (name: string, summary: string) => {
    if (mutatingToolCalls.some(c => c.summary === summary)) return
    // Avoid adding bare tool name (e.g. "write") if a richer summary (e.g. "write /path") already exists
    if (summary === name && mutatingToolCalls.some(c => c.name === name)) return
    // Upgrade an existing bare entry if a richer summary arrives
    const bareIdx = mutatingToolCalls.findIndex(c => c.name === name && c.summary === name)
    if (bareIdx >= 0 && summary !== name) {
      mutatingToolCalls[bareIdx] = { name, summary }
      return
    }
    mutatingToolCalls.push({ name, summary })
  }

  for (let i = lastUserIdx; i < events.length; i++) {
    const ev = events[i]
    if (ev.type === 'turn/start' && typeof ev.data?.turn === 'number') {
      latestTurn = ev.data.turn
    }
    if (ev.type === 'assistant/message') {
      const msgObj = (
        typeof ev.data?.message === 'object' && ev.data?.message !== null
          ? ev.data.message
          : ev.data
      ) as Record<string, unknown> | undefined
      const msgId =
        typeof msgObj?.id === 'string'
          ? msgObj.id
          : typeof ev.data?.id === 'string'
            ? ev.data.id
            : typeof ev.data?.messageId === 'string'
              ? ev.data.messageId
              : undefined
      if (msgId) lastAssistantMessageId = msgId
      const content = msgObj?.content ?? ev.data?.content
      if (Array.isArray(content) && content.length > 0) {
        sawAssistantOutput = true
        // Also extract tool-call blocks inside assistant/message in case tool/call wasn't separate
        for (const block of content) {
          if (typeof block !== 'object' || block === null) continue
          const b = block as { type?: string; name?: string; arguments?: unknown }
          if (b.type === 'tool-call' && typeof b.name === 'string' && isMutatingTool(b.name)) {
            let parsedArgs: unknown = b.arguments
            if (typeof b.arguments === 'string') {
              try { parsedArgs = JSON.parse(b.arguments) } catch {}
            }
            addMutatingToolCall(b.name, formatToolCallSummary(b.name, parsedArgs))
          }
        }
      }
    }
    if (ev.type === 'tool/call') {
      const name = typeof ev.data?.name === 'string' ? ev.data.name : undefined
      if (name && isMutatingTool(name)) {
        addMutatingToolCall(name, formatToolCallSummary(name, ev.data?.arguments ?? ev.data?.args ?? ev.data?.input))
      }
    }
    if (ev.type === 'assistant/attempt') {
      const outcome = ev.data?.outcome ?? ev.data?.status
      if (outcome === 'error' || outcome === 'failed' || ev.data?.error !== undefined) {
        sawFailure = true
      }
    }
    if (ev.type === 'turn/end') {
      const outcome = ev.data?.outcome ?? ev.data?.reason
      if (outcome === 'error' || outcome === 'failed') {
        sawFailure = true
      }
    }
  }

  return {
    canRetry: true,
    sessionId,
    latestTurn,
    prevTurnEndSeq,
    userContent,
    lastAssistantMessageId,
    failedWithoutAssistant: sawFailure && !sawAssistantOutput,
    mutatingToolCalls,
    cwd: header?.cwd,
    agentPreset: header?.agentPreset,
    title,
  }
}

export async function inspectSessionForRetry(
  sessionId: string,
  opts: {
    sessionQuery?: SessionObserverLike
    sessions?: LiveSessionStoreLike
  },
): Promise<RetryInspection> {
  // Prefer live in-memory session first
  const live = opts.sessions?.get?.(sessionId)
  if (live?.snapshotEvents) {
    return inspectEventsForRetry(sessionId, live.snapshotEvents(), live.header)
  }

  if (opts.sessionQuery?.observeSession) {
    let observed: DshObservedSessionLike | undefined
    try {
      observed = await opts.sessionQuery.observeSession(sessionId)
      return inspectEventsForRetry(sessionId, observed.events, observed.header)
    } catch (err) {
      return {
        canRetry: false,
        reason: err instanceof Error ? err.message : String(err),
        sessionId,
        latestTurn: 0,
        prevTurnEndSeq: -1,
        userContent: [],
        failedWithoutAssistant: false,
        mutatingToolCalls: [],
      }
    } finally {
      try {
        const sym = (Symbol as unknown as { dispose?: symbol }).dispose
        const disposer = sym && observed ? observed[sym] : undefined
        if (typeof disposer === 'function') (disposer as () => void).call(observed)
      } catch {}
    }
  }

  return {
    canRetry: false,
    reason: 'Session query service unavailable',
    sessionId,
    latestTurn: 0,
    prevTurnEndSeq: -1,
    userContent: [],
    failedWithoutAssistant: false,
    mutatingToolCalls: [],
  }
}

const VAULT_SAVED_LINE_RE =
  /^Saved\s+([^\s(]+)\s+\((create|append|replace_section)(?:,\s*commit\s+([0-9a-fA-F]{4,40}))?\)\./m

const FETCHED_URL_LINE_RE = /^Fetched\s+(https?:\/\/[^\s)]+)\s+\(HTTP\s+\d+\)/m
const SEARCH_SOURCE_LINE_RE = /^-\s+\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/gm

function extractDomain(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./i, '')
  } catch {
    return rawUrl
  }
}

function extractSourcesFromToolResult(
  data: Record<string, unknown> | undefined,
  text: string,
): TurnSourceEntry[] {
  const out: TurnSourceEntry[] = []
  const seen = new Set<string>()
  const push = (urlRaw: unknown, titleRaw: unknown, kind: 'search' | 'fetch') => {
    if (typeof urlRaw !== 'string') return
    const url = urlRaw.trim()
    if (!/^https?:\/\//i.test(url)) return
    const key = url.replace(/#.*$/, '')
    if (seen.has(key)) return
    seen.add(key)
    const domain = extractDomain(url)
    const title = typeof titleRaw === 'string' && titleRaw.trim() ? titleRaw.trim() : domain
    out.push({ url, title, domain, kind })
  }

  // 1. Structured presentationMeta / meta on DSH tool/result events
  const meta =
    (data?.meta && typeof data.meta === 'object' ? (data.meta as Record<string, unknown>) : undefined) ??
    (data?.value && typeof data.value === 'object' ? (data.value as Record<string, unknown>) : undefined)

  if (meta) {
    if (Array.isArray(meta.sources)) {
      for (const s of meta.sources) {
        if (s && typeof s === 'object') {
          const item = s as { url?: unknown; title?: unknown }
          push(item.url, item.title, 'search')
        }
      }
    }
    if (typeof meta.url === 'string') {
      push(meta.url, meta.title, 'fetch')
    }
  }

  // 2. Fallback: parse rendered `web_search` (`Sources:\n- [Title](https://...)`) & `web_fetch` (`Fetched https://...`)
  if (out.length === 0 && text) {
    const fetchMatch = FETCHED_URL_LINE_RE.exec(text)
    if (fetchMatch?.[1]) {
      push(fetchMatch[1], undefined, 'fetch')
    }
    if (text.includes('Sources:') || text.includes('External web content follows.')) {
      SEARCH_SOURCE_LINE_RE.lastIndex = 0
      let m: RegExpExecArray | null
      while ((m = SEARCH_SOURCE_LINE_RE.exec(text)) !== null) {
        push(m[2], m[1], 'search')
      }
    }
  }

  return out
}

function formatMemoryPillLabel(path: string): string {
  if (path === 'Core/Shogun.md' || path === 'Core/Home.md') return path
  const file = path.split('/').pop() ?? path
  const stem = file.replace(/\.md$/i, '')
  const stripped = stem
    .replace(/^\d{4}-\d{2}-\d{2}[_-]\d{2}-\d{2}[_-]+/, '')
    .replace(/^\d{4}-\d{2}-\d{2}[_-]+/, '')
    .trim()
  return stripped || stem || path
}

function extractToolResultText(data: Record<string, unknown> | undefined): string {
  if (!data) return ''
  if (typeof data.output === 'string') return data.output
  if (typeof data.output === 'object' && data.output !== null && typeof (data.output as { text?: unknown }).text === 'string') {
    return (data.output as { text: string }).text
  }
  if (typeof data.value === 'object' && data.value !== null && typeof (data.value as { text?: unknown }).text === 'string') {
    return (data.value as { text: string }).text
  }
  if (typeof data.result === 'string') return data.result
  if (typeof data.result === 'object' && data.result !== null && typeof (data.result as { text?: unknown }).text === 'string') {
    return (data.result as { text: string }).text
  }
  const content = data.content ?? (data.message as { content?: unknown } | undefined)?.content
  if (Array.isArray(content)) {
    const parts: string[] = []
    for (const block of content) {
      if (typeof block === 'object' && block !== null && typeof (block as { text?: unknown }).text === 'string') {
        parts.push((block as { text: string }).text)
      }
    }
    return parts.join('\n')
  }
  return ''
}

/**
 * Pure scanner extracting per-turn `vault_write` saves (`Saved <path> (<mode>, commit <hash>).`)
 * and per-turn web sources (`web_search` / `web_fetch`) across an entire session so the UI can
 * render persistent inline "Explored N sources" & "Added N memories" tags beneath each turn.
 */
export function inspectEventsForTurnMemories(
  sessionId: string,
  events: readonly DshSessionEventLike[],
): SessionTurnMemoriesResponse {
  const turns: Record<string, TurnMemoryEntry[]> = {}
  const sourcesByTurn: Record<string, TurnSourceEntry[]> = {}
  let currentTurn = 0

  for (const ev of events) {
    if (ev.type === 'turn/start' && typeof ev.data?.turn === 'number') {
      currentTurn = ev.data.turn
      continue
    }
    if (ev.type === 'user/message' && ev.surfaceOp === 'append') {
      const source = ev.data?.source as { kind?: string } | undefined
      if (source?.kind === 'user' && currentTurn === 0) {
        currentTurn = 1
      }
      continue
    }
    if (ev.type === 'tool/result') {
      if (ev.data?.isError === true || ev.data?.error !== undefined) continue
      const text = extractToolResultText(ev.data)
      const turnKey = String(Math.max(1, currentTurn))

      // 1. Vault memory writes
      if (text) {
        const m = VAULT_SAVED_LINE_RE.exec(text)
        if (m) {
          const entry: TurnMemoryEntry = {
            path: m[1],
            mode: m[2] as TurnMemoryEntry['mode'],
            commitHash: m[3] ?? null,
            label: formatMemoryPillLabel(m[1]),
          }
          const list = (turns[turnKey] ??= [])
          const dup = list.some(
            (existing) =>
              existing.path === entry.path &&
              (entry.commitHash ? existing.commitHash === entry.commitHash : existing.mode === entry.mode),
          )
          if (!dup) {
            list.push(entry)
          }
        }
      }

      // 2. Web search / fetch explored sources
      const extractedSources = extractSourcesFromToolResult(ev.data, text)
      if (extractedSources.length > 0) {
        const sList = (sourcesByTurn[turnKey] ??= [])
        for (const src of extractedSources) {
          const norm = src.url.replace(/#.*$/, '')
          const existingIdx = sList.findIndex((s) => s.url.replace(/#.*$/, '') === norm)
          if (existingIdx === -1) {
            sList.push(src)
          } else if (src.kind === 'fetch' && sList[existingIdx]!.kind === 'search') {
            // Upgrade kind to 'fetch' while keeping better title if search had one
            sList[existingIdx] = {
              ...sList[existingIdx]!,
              kind: 'fetch',
            }
          }
        }
      }
    }
  }

  return { sessionId, turns, sourcesByTurn }
}

export async function inspectSessionTurnMemories(
  sessionId: string,
  opts: {
    sessionQuery?: SessionObserverLike
    sessions?: LiveSessionStoreLike
  },
): Promise<SessionTurnMemoriesResponse> {
  const live = opts.sessions?.get?.(sessionId)
  if (live?.snapshotEvents) {
    return inspectEventsForTurnMemories(sessionId, live.snapshotEvents())
  }

  if (opts.sessionQuery?.observeSession) {
    let observed: DshObservedSessionLike | undefined
    try {
      observed = await opts.sessionQuery.observeSession(sessionId)
      return inspectEventsForTurnMemories(sessionId, observed.events)
    } catch {
      return { sessionId, turns: {} }
    } finally {
      try {
        const sym = (Symbol as unknown as { dispose?: symbol }).dispose
        const disposer = sym && observed ? observed[sym] : undefined
        if (typeof disposer === 'function') (disposer as () => void).call(observed)
      } catch {}
    }
  }

  return { sessionId, turns: {} }
}
