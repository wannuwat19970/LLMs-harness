/**
 * No-Model Guard (`conversation.input.overlay`, E8).
 *
 * - Attaches capture-phase Enter & Send-button click interceptors on the enclosing
 *   `[data-composer-card]` when the engine is not ready with the session's model.
 * - Blocks sending BEFORE any network request leaves DSH while keeping the typed
 *   prompt intact in the Lexical editor.
 * - Shows exact §8 inline notice strings above the composer, including Port 1234
 *   conflict Retry and Engine Down Details + log tail.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { IconWarningOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives'
import { resolveModelEntry } from '../shared/model-registry.ts'
import {
  harnessBridge,
  noModelNoticePulseStore,
  useEngineState,
} from './engine-client.ts'

export interface NoModelGuardProps {
  sessionId: string
  directory?: {
    subscribe: (listener: () => void) => () => void
    getSnapshot: () => {
      current: { provider: string; model: string } | null
    }
  }
}

export function NoModelGuard({ sessionId, directory }: NoModelGuardProps) {
  const engine = useEngineState()
  const pulse = useSyncExternalStore(
    noModelNoticePulseStore.subscribe,
    noModelNoticePulseStore.getSnapshot,
  )
  const dirSnap = useSyncExternalStore(
    fn => (directory ? directory.subscribe(fn) : () => {}),
    () => (directory ? directory.getSnapshot() : { current: null }),
  )

  const anchorRef = useRef<HTMLDivElement | null>(null)
  const [triggered, setTriggered] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [retrying, setRetrying] = useState(false)

  const selectedEntry = resolveModelEntry(dirSnap.current?.model)
  const loadedEntry = resolveModelEntry(engine.modelId ?? engine.routerName)

  const isEngineReadyForSession =
    !engine.port1234Error &&
    engine.status === 'ready' &&
    Boolean(engine.routerName) &&
    (!selectedEntry || engine.routerName === selectedEntry.routerName)

  // Clear notice automatically as soon as a model starts loading or becomes ready
  useEffect(() => {
    if (isEngineReadyForSession || engine.status === 'loading') {
      setTriggered(false)
      setDetailsOpen(false)
    }
  }, [isEngineReadyForSession, engine.status])

  // Respond to external pulse (e.g. Retry clicked while no model loaded)
  useEffect(() => {
    if (pulse && pulse.sessionId === sessionId && !isEngineReadyForSession) {
      setTriggered(true)
    }
  }, [pulse, sessionId, isEngineReadyForSession])

  // Capture-phase Enter and Send button interception on the enclosing composer card
  useEffect(() => {
    if (isEngineReadyForSession) return
    const card = anchorRef.current?.closest<HTMLElement>('[data-composer-card]')
    if (!card) return

    const getEditorText = (): string => {
      const editor = card.querySelector<HTMLElement>('[contenteditable="true"]')
      return (editor?.textContent ?? '').trim()
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.shiftKey || e.altKey || e.isComposing) return
      // Don't intercept if a dropdown/command menu is currently open
      if (document.querySelector('[role="listbox"], [role="menu"]')) return
      const target = e.target as HTMLElement | null
      if (!target || !target.closest('[contenteditable="true"]')) return
      if (!getEditorText()) return
      // Block send while keeping typed text untouched in Lexical
      e.preventDefault()
      e.stopPropagation()
      e.stopImmediatePropagation()
      setTriggered(true)
    }

    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null
      const btn = target?.closest<HTMLButtonElement>('button')
      if (!btn || btn.disabled) return
      // Ignore our own overlay buttons and mode/model/unload triggers
      if (btn.closest('[data-lh-guard-banner]') || btn.closest('.lh-composer-right-cluster')) return
      const aria = (btn.getAttribute('aria-label') ?? btn.getAttribute('title') ?? '').toLowerCase()
      const isSendBtn =
        aria.includes('send') ||
        aria.includes('queue') ||
        aria.includes('steer') ||
        aria.includes('submit') ||
        aria.includes('发送') ||
        btn.matches('[data-send-button], [class*="sendButton"], [class*="primaryAction"]')
      if (!isSendBtn) return
      // Never block Stop button
      if (aria.includes('stop') || aria.includes('cancel') || aria.includes('停止')) return
      if (!getEditorText()) return

      e.preventDefault()
      e.stopPropagation()
      e.stopImmediatePropagation()
      setTriggered(true)
    }

    card.addEventListener('keydown', onKeyDown, true)
    card.addEventListener('click', onClick, true)
    return () => {
      card.removeEventListener('keydown', onKeyDown, true)
      card.removeEventListener('click', onClick, true)
    }
  }, [isEngineReadyForSession])

  // Never show the banner while a model is loading (the Model Selector pill shows the spinner instead).
  // Always show immediately for port-1234 conflict; show on explicit send attempt (triggered) for idle/error.
  const shouldShow =
    !isEngineReadyForSession &&
    engine.status !== 'loading' &&
    (Boolean(engine.port1234Error) || triggered)

  if (!shouldShow) {
    return <div ref={anchorRef} style={{ display: 'none' }} />
  }

  let message = 'No model loaded. Pick one from the model selector.'
  let tone: 'info' | 'warn' | 'error' = 'warn'
  let showDetailsBtn = false
  let showPortRetry = false

  if (engine.port1234Error) {
    message = engine.port1234Error
    tone = 'error'
    showPortRetry = true
  } else if (engine.status === 'loading') {
    const secs = Math.max(0, Math.round((engine.elapsedMs ?? 0) / 1000))
    const name = loadedEntry?.displayName ?? engine.routerName ?? 'Model'
    message = `${name} is loading… ${secs}s`
    tone = 'info'
  } else if (engine.status === 'engine_down' || engine.status === 'error') {
    message = "Engine isn't running."
    tone = 'error'
    showDetailsBtn = true
  } else if (engine.status === 'ready' && selectedEntry && loadedEntry && selectedEntry.routerName !== loadedEntry.routerName) {
    message = `${selectedEntry.displayName} isn't loaded (${loadedEntry.displayName} is). Pick it from the model selector.`
    tone = 'warn'
  }

  const handleRetryProxy = async () => {
    setRetrying(true)
    try {
      await harnessBridge.retryProxy()
    } finally {
      setRetrying(false)
    }
  }

  const handleRetryEngine = async () => {
    setRetrying(true)
    try {
      await harnessBridge.retryEngine()
    } finally {
      setRetrying(false)
    }
  }

  return (
    <div
      ref={anchorRef}
      className={`lh-guard-banner lh-guard-${tone}`}
      data-lh-guard-banner=""
      role="status"
    >
      <div className="lh-guard-row">
        <span className="lh-guard-icon">
          {engine.status === 'loading' ? (
            <span className="lh-state-spinner" aria-hidden="true" />
          ) : (
            <IconWarningOutlineRegular size={14} />
          )}
        </span>
        <span className="lh-guard-text">{message}</span>
        <div className="lh-guard-actions">
          {showPortRetry && (
            <button
              type="button"
              className="lh-mini-chip"
              disabled={retrying}
              onClick={() => { void handleRetryProxy() }}
            >
              {retrying ? 'Retrying…' : 'Retry'}
            </button>
          )}
          {showDetailsBtn && (
            <>
              <button
                type="button"
                className="lh-mini-chip"
                onClick={() => setDetailsOpen(v => !v)}
              >
                {detailsOpen ? 'Hide' : 'Details'}
              </button>
              <button
                type="button"
                className="lh-mini-chip"
                disabled={retrying}
                onClick={() => { void handleRetryEngine() }}
              >
                {retrying ? 'Starting…' : 'Retry'}
              </button>
            </>
          )}
          {triggered && !engine.port1234Error && (
            <button
              type="button"
              className="lh-chip-x"
              aria-label="Dismiss"
              onClick={() => setTriggered(false)}
            >
              ×
            </button>
          )}
        </div>
      </div>

      {detailsOpen && (
        <div className="lh-guard-details lh-mono">
          {engine.error && <div className="lh-guard-err-line">{engine.error}</div>}
          {engine.logTail && engine.logTail.length > 0 && (
            <pre className="lh-log-pre">{engine.logTail.slice(-12).join('\n')}</pre>
          )}
        </div>
      )}
    </div>
  )
}
