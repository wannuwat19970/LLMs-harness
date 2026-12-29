/**
 * Latest-turn-only Retry UI actions (B6):
 *
 * 1. `AssistantRetryAction` (`conversation.chat.assistant-actions`):
 *    Renders a Retry icon button ONLY on the latest turn's closing assistant message
 *    when the session is idle (hidden on older turns and while streaming).
 * 2. `FailedTurnRetryAction` (`conversation.chat.turnTail`):
 *    Renders a Retry button ONLY on the latest turn if it failed before producing
 *    any assistant output (e.g. after a 409 no-model error).
 */
import { useEffect, useState, useSyncExternalStore } from 'react'
import type { RetryInspection } from '../shared/types.ts'
import { harnessBridge } from './engine-client.ts'
import { SimpleStore } from './model-config-store.ts'

interface SessionRetryCacheEntry {
  inspection: RetryInspection | null
  inflight: boolean
}

const retryCacheStore = new SimpleStore<Record<string, SessionRetryCacheEntry>>({})

export function refreshRetryInspection(sessionId: string): void {
  if (!sessionId) return
  const current = retryCacheStore.getSnapshot()[sessionId]
  if (current?.inflight) return

  retryCacheStore.set(prev => ({
    ...prev,
    [sessionId]: { inspection: prev[sessionId]?.inspection ?? null, inflight: true },
  }))

  void harnessBridge.inspectRetry(sessionId).then(inspection => {
    retryCacheStore.set(prev => ({
      ...prev,
      [sessionId]: { inspection, inflight: false },
    }))
  }).catch(() => {
    retryCacheStore.set(prev => ({
      ...prev,
      [sessionId]: { inspection: prev[sessionId]?.inspection ?? null, inflight: false },
    }))
  })
}

function useSessionRetryInspection(sessionId: string, isRunning: boolean): RetryInspection | null {
  const map = useSyncExternalStore(retryCacheStore.subscribe, retryCacheStore.getSnapshot)

  useEffect(() => {
    if (!sessionId || isRunning) return
    refreshRetryInspection(sessionId)
    // Refresh once more shortly after turn settles so persisted/committed events are visible
    const t = setTimeout(() => refreshRetryInspection(sessionId), 450)
    return () => clearTimeout(t)
  }, [sessionId, isRunning])

  return map[sessionId]?.inspection ?? null
}

function RetryGlyph({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M13.2 8A5.2 5.2 0 1 1 11.4 4.1M11.6 1.8v2.7H8.9"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export interface AssistantRetryActionProps {
  messageId?: string
  sessionId: string
  runningState: {
    subscribe: (fn: () => void) => () => void
    getSnapshot: () => boolean
  }
  onRetry: () => Promise<void>
}

export function AssistantRetryAction({
  messageId,
  sessionId,
  runningState,
  onRetry,
}: AssistantRetryActionProps) {
  const isRunning = useSyncExternalStore(runningState.subscribe, runningState.getSnapshot)
  const inspection = useSessionRetryInspection(sessionId, isRunning)
  const [busy, setBusy] = useState(false)

  if (isRunning || !messageId || !inspection?.canRetry) return null
  if (inspection.lastAssistantMessageId !== messageId) return null

  const handleClick = async () => {
    if (busy) return
    setBusy(true)
    try {
      await onRetry()
    } finally {
      setBusy(false)
    }
  }

  return (
    <button
      type="button"
      className="lh-retry-icon-btn"
      aria-label="Retry latest turn"
      title="Retry (replaces this attempt)"
      disabled={busy}
      onClick={() => { void handleClick() }}
    >
      <RetryGlyph size={14} />
      <span>{busy ? 'Retrying…' : 'Retry'}</span>
    </button>
  )
}

export interface FailedTurnRetryActionProps {
  turn?: number | { turn?: number }
  seq?: number
  sessionId: string
  runningState: {
    subscribe: (fn: () => void) => () => void
    getSnapshot: () => boolean
  }
  onRetry: () => Promise<void>
}

export function FailedTurnRetryAction({
  turn,
  sessionId,
  runningState,
  onRetry,
}: FailedTurnRetryActionProps) {
  const turnNum = typeof turn === 'number' ? turn : turn?.turn
  const isRunning = useSyncExternalStore(runningState.subscribe, runningState.getSnapshot)
  const inspection = useSessionRetryInspection(sessionId, isRunning)
  const [busy, setBusy] = useState(false)

  if (isRunning || turnNum === undefined || !inspection?.canRetry) return null
  if (!inspection.failedWithoutAssistant || inspection.latestTurn !== turnNum) return null

  const handleClick = async () => {
    if (busy) return
    setBusy(true)
    try {
      await onRetry()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="lh-retry-tail-wrap">
      <button
        type="button"
        className="lh-retry-tail-btn"
        aria-label="Retry failed turn"
        title="Retry this prompt"
        disabled={busy}
        onClick={() => { void handleClick() }}
      >
        <RetryGlyph size={13} />
        <span>{busy ? 'Retrying…' : 'Retry'}</span>
      </button>
    </div>
  )
}
