/**
 * KV-cache-safe local date & time awareness for modes that omit `@deepseek-ai/dsh-time-context`
 * (specifically `Lite` / `minimal` / `No Workspace` / Gemma4).
 *
 * Mirrors DSH's native `dsh-time-context` pattern:
 * - Hooks `agent/pre-step` AFTER `next()` so `Build`/`Batch` (which already mount `dsh-time-context`)
 *   never double-inject.
 * - Appends a durable `source: { kind: 'time-context', form: 'snapshot' }` user message into the
 *   message history (hidden from chat bubbles) at Turn 1 and at most once every `refreshIntervalMs`
 *   (default 10 minutes), keeping the system prompt byte-identical and preserving ~99% KV prefix cache.
 */
import { randomUUID } from 'node:crypto'
import { resolveModelEntry } from '../shared/model-registry.ts'
import { rewriteModelChangedText, rewriteModelSwitchSummary } from './overlays.ts'

export const TIME_CONTEXT_REFRESH_MS = 10 * 60 * 1000 // 10 minutes (matches dsh-time-context)
export const MAX_VAULT_STATUS_SNAPSHOT_CHARS = 6_000 // ~1,500 tokens (§5.7)

export interface PreStepMessageLike {
  id?: string
  role?: string
  content?: unknown
  source?: {
    kind?: string
    clientTimeZone?: string
    form?: string
    summary?: string
    sections?: Array<{ name: string; text: string }>
    [k: string]: unknown
  }
  [k: string]: unknown
}

export interface PreStepDecisionLike {
  kind?: string
  messages?: PreStepMessageLike[]
  [k: string]: unknown
}

export interface PreStepPayloadLike {
  agent?: {
    id?: string
    session?: { id?: string; header?: { cwd?: string | null } }
  }
  messages?: PreStepMessageLike[]
  modelSelection?: {
    provider?: string
    model?: string
    reasoningEffort?: string
  }
  turn?: number
  step?: number
  signal?: AbortSignal
}

export function resolveHostTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}

export function formatLocalTimeContext(nowMs: number, timeZone?: string): string {
  const tz = timeZone && timeZone.trim() ? timeZone.trim() : resolveHostTimeZone()
  let formatter: Intl.DateTimeFormat
  let resolvedTz = tz
  try {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      weekday: 'long',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZoneName: 'longOffset',
    })
    resolvedTz = formatter.resolvedOptions().timeZone || tz
  } catch {
    resolvedTz = resolveHostTimeZone()
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: resolvedTz,
      weekday: 'long',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZoneName: 'longOffset',
    })
  }

  const parts = Object.fromEntries(
    formatter.formatToParts(nowMs).map((p) => [p.type, p.value]),
  )
  const rawOffset = parts.timeZoneName ?? 'GMT+00:00'
  const offset = rawOffset === 'GMT' ? '+00:00' : rawOffset.replace(/^GMT/, '')
  const weekday = parts.weekday ?? ''
  const dateStr = `${parts.year}-${parts.month}-${parts.day}`
  const timeStr = `${parts.hour}:${parts.minute}`

  return `Current local date and time: ${weekday}, ${dateStr} ${timeStr}${offset} [${resolvedTz}]. Interpret unqualified dates and times in this timezone.`
}

function extractClientTimeZone(
  messages: readonly PreStepMessageLike[] | undefined,
  fallbackMessages?: readonly PreStepMessageLike[] | undefined,
): string | undefined {
  for (const list of [messages, fallbackMessages]) {
    if (!Array.isArray(list)) continue
    for (let i = list.length - 1; i >= 0; i--) {
      const tz = list[i]?.source?.clientTimeZone
      if (typeof tz === 'string' && tz.trim()) return tz.trim()
    }
  }
  return undefined
}

/**
 * Rewrites a DSH `model-selection` notice message in place-free immutable style so both
 * the DSH UI pill (`source.summary`) and the model-visible text show real display names
 * (`Gemma4-26B-A4B → Qwen3.6-35B-A3B`) instead of raw IDs (`2 → 1`).
 */
export function rewriteModelSelectionPreStepMessage<T extends PreStepMessageLike>(msg: T): T {
  if (msg?.source?.kind !== 'model-selection') return msg

  let changed = false
  let nextContent = msg.content
  if (typeof msg.content === 'string') {
    const rewritten = rewriteModelChangedText(msg.content)
    if (rewritten !== msg.content) {
      nextContent = rewritten
      changed = true
    }
  } else if (Array.isArray(msg.content)) {
    const mapped = msg.content.map((part) => {
      if (typeof part === 'object' && part !== null && 'text' in part && typeof (part as { text: unknown }).text === 'string') {
        const orig = (part as { text: string }).text
        const rewritten = rewriteModelChangedText(orig)
        if (rewritten !== orig) {
          changed = true
          return { ...(part as Record<string, unknown>), text: rewritten }
        }
      }
      return part
    })
    if (changed) nextContent = mapped
  }

  let nextSource = msg.source
  if (typeof msg.source.summary === 'string') {
    const rewrittenSummary = rewriteModelSwitchSummary(msg.source.summary)
    if (rewrittenSummary !== msg.source.summary) {
      nextSource = { ...msg.source, summary: rewrittenSummary }
      changed = true
    }
  }

  if (!changed) return msg
  return {
    ...msg,
    content: nextContent,
    source: nextSource,
  }
}

export interface VaultStatusSnapshotSource {
  path: string
  slug: string
  title: string
  updated: string
  sha1: string
  body: string
}

export interface AgendaSnapshotSource {
  version: number
  text: string
}

export function createFallbackTimeContextHandler(opts?: {
  refreshIntervalMs?: number
  now?: () => number
  defaultTimeZone?: string
  isCasualAgent?: (payload: PreStepPayloadLike) => boolean
  onStepEnter?: (payload: PreStepPayloadLike) => void
  resolveWorkspaceCwd?: (payload: PreStepPayloadLike) => string | undefined
  getProjectStatusSnapshot?: (workspaceCwd: string) => VaultStatusSnapshotSource | null
  getAgendaSnapshot?: (nowMs: number) => AgendaSnapshotSource | null
}) {
  const refreshIntervalMs = opts?.refreshIntervalMs ?? TIME_CONTEXT_REFRESH_MS
  const nowFn = opts?.now ?? (() => Date.now())
  const lastInjectedBySession = new Map<string, number>()
  const lastStatusBySession = new Map<string, { sha1: string; turn: number }>()
  const lastAgendaBySession = new Map<string, { version: number; timestamp: number }>()

  const onPreStep = async (
    payload: PreStepPayloadLike,
    next: () => Promise<PreStepDecisionLike>,
  ): Promise<PreStepDecisionLike> => {
    const decision = await next()
    if (!decision || decision.kind === 'reject' || payload?.signal?.aborted) {
      return decision
    }

    opts?.onStepEnter?.(payload)

    const rawMessages = Array.isArray(decision.messages) ? decision.messages : []
    const isCasual = opts?.isCasualAgent?.(payload) ?? false

    // 1. Rewrite raw model IDs in any `model-selection` notices (e.g. `2 → 1` -> `Gemma4-26B-A4B → Qwen3.6-35B-A3B`)
    //    and drop any residual `runtime-context` snapshot containing only `working-directory:current` in `No Workspace`.
    let mutatedMessages = false
    const processedMessages: PreStepMessageLike[] = []
    for (const m of rawMessages) {
      if (isCasual && m?.source?.kind === 'runtime-context') {
        const secs = m.source.sections
        if (Array.isArray(secs)) {
          const remaining = secs.filter((s) => s?.name !== 'working-directory:current')
          if (remaining.length === 0) {
            mutatedMessages = true
            continue
          }
        }
      }
      const rewritten = rewriteModelSelectionPreStepMessage(m)
      if (rewritten !== m) mutatedMessages = true
      processedMessages.push(rewritten)
    }

    // 2. Time-context snapshot injection (if DSH's native `dsh-time-context` didn't already inject one)
    const alreadyHasTime = processedMessages.some((m) => m?.source?.kind === 'time-context')
    const sessionKey = payload?.agent?.session?.id ?? payload?.agent?.id ?? 'default'
    const now = nowFn()
    const appendedSnapshots: PreStepMessageLike[] = []

    if (alreadyHasTime) {
      lastInjectedBySession.set(sessionKey, now)
    } else {
      const lastInjected = lastInjectedBySession.get(sessionKey)
      const needsTime =
        lastInjected === undefined ||
        now < lastInjected ||
        now - lastInjected >= refreshIntervalMs
      if (needsTime) {
        const tz =
          extractClientTimeZone(processedMessages, payload?.messages) ??
          opts?.defaultTimeZone ??
          resolveHostTimeZone()
        const text = formatLocalTimeContext(now, tz)
        lastInjectedBySession.set(sessionKey, now)

        appendedSnapshots.push({
          id: randomUUID(),
          role: 'user',
          content: [{ type: 'text', text }],
          source: {
            kind: 'time-context',
            form: 'snapshot',
            sections: [{ name: 'time-context', text }],
          },
        })
      }
    }

    // 3. Vault Project Status snapshot (`vault-status`) for Qwen3.8 & Qwen3.6 in workspace sessions (§5.7)
    const modelEntry = resolveModelEntry(payload?.modelSelection?.model)
    const currentTurn = typeof payload?.turn === 'number' ? payload.turn : 1
    if (
      !isCasual &&
      opts?.getProjectStatusSnapshot &&
      (!modelEntry || modelEntry.role === 'coder' || modelEntry.role === 'planner')
    ) {
      const cwd =
        opts.resolveWorkspaceCwd?.(payload) ??
        payload?.agent?.session?.header?.cwd ??
        undefined
      if (cwd) {
        const statusSnap = opts.getProjectStatusSnapshot(cwd)
        if (statusSnap) {
          const prevStatus = lastStatusBySession.get(sessionKey)
          const shouldInjectStatus =
            !prevStatus ||
            (prevStatus.sha1 !== statusSnap.sha1 && currentTurn - prevStatus.turn >= 10)
          if (shouldInjectStatus) {
            lastStatusBySession.set(sessionKey, {
              sha1: statusSnap.sha1,
              turn: currentTurn,
            })
            const clampedBody =
              statusSnap.body.length > MAX_VAULT_STATUS_SNAPSHOT_CHARS
                ? `${statusSnap.body.slice(0, MAX_VAULT_STATUS_SNAPSHOT_CHARS)}\n(project status truncated at ~1,500 tokens)`
                : statusSnap.body
            const statusText = `Project status (${statusSnap.path}, updated ${statusSnap.updated}):\n${clampedBody}`
            appendedSnapshots.push({
              id: randomUUID(),
              role: 'user',
              content: [{ type: 'text', text: statusText }],
              source: {
                kind: 'vault-status',
                form: 'snapshot',
                summary: statusSnap.path,
                sections: [{ name: 'vault-status', text: statusText }],
              },
            })
          }
        }
      }
    }

    // 4. Gemma4 Agenda snapshot (`agenda`) across all sessions (§5.7)
    if (opts?.getAgendaSnapshot && modelEntry?.role === 'assistant') {
      const agendaSnap = opts.getAgendaSnapshot(now)
      if (agendaSnap && agendaSnap.text.trim()) {
        const prevAgenda = lastAgendaBySession.get(sessionKey)
        const shouldInjectAgenda =
          !prevAgenda ||
          prevAgenda.version !== agendaSnap.version ||
          now - prevAgenda.timestamp >= refreshIntervalMs
        if (shouldInjectAgenda) {
          lastAgendaBySession.set(sessionKey, {
            version: agendaSnap.version,
            timestamp: now,
          })
          appendedSnapshots.push({
            id: randomUUID(),
            role: 'user',
            content: [{ type: 'text', text: agendaSnap.text }],
            source: {
              kind: 'agenda',
              form: 'snapshot',
              summary: 'Agenda',
              sections: [{ name: 'agenda', text: agendaSnap.text }],
            },
          })
        }
      }
    }

    if (appendedSnapshots.length === 0) {
      return mutatedMessages ? { ...decision, messages: processedMessages } : decision
    }

    return {
      ...decision,
      messages: [...processedMessages, ...appendedSnapshots],
    }
  }

  const clearSession = (sessionKey: string | undefined) => {
    if (!sessionKey) return
    lastInjectedBySession.delete(sessionKey)
    lastStatusBySession.delete(sessionKey)
    lastAgendaBySession.delete(sessionKey)
  }

  const clearAll = () => {
    lastInjectedBySession.clear()
    lastStatusBySession.clear()
    lastAgendaBySession.clear()
  }

  return { onPreStep, clearSession, clearAll }
}
