/**
 * Overlay Dialog Hosts (`shell.overlay`):
 * 1. ModelSwitchDialogHost (B5): Mid-chat model switch with fit check & re-read time estimate
 * 2. UnloadConfirmDialogHost (User addition): 2-step verification before unloading model from VRAM
 * 3. RetryConfirmDialogHost (B6.4): Side-effect warning when previous attempt ran mutating tools
 */
import { useEffect, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import {
  IconTrashOutlineRegular,
  IconWarningOutlineRegular,
} from '@deepseek-ai/dsh-client-ui-primitives'
import { evaluateSwitchFit } from '../shared/fit.ts'
import { BrainOutlineIcon } from './BrainIcon.tsx'
import { ModelPixelIcon } from './PixelIcons.tsx'
import { getModelConfig } from './model-config-store.ts'
import {
  closeDeleteSessionConfirm,
  closeRetryConfirm,
  closeSwitchDialog,
  closeUnloadConfirm,
  deleteSessionConfirmStore,
  distillDialogStore,
  navigateVaultPanel,
  retryConfirmStore,
  switchDialogStore,
  unloadConfirmStore,
  useEngineState,
  useHostConfigs,
  useTelemetry,
} from './engine-client.ts'

/* ── 1. Mid-chat Model Switch Dialog (B5) ─────────────────────────────────── */

export function ModelSwitchDialogHost() {
  const req = useSyncExternalStore(switchDialogStore.subscribe, switchDialogStore.getSnapshot)
  const engine = useEngineState()
  const telemetry = useTelemetry()
  useHostConfigs()
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!req) {
      setBusy(false)
      return
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) closeSwitchDialog()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [req, busy])

  if (!req) return null

  const targetCfg = getModelConfig(`m/${req.targetModelId}`, req.targetDisplayName)
  const liveDisplayName = targetCfg.displayName || req.targetDisplayName
  const liveShortName = targetCfg.shortName || req.targetShortName
  const measuredPrefill =
    telemetry.rollingPrefillTps[req.targetModelId] ??
    (targetCfg.measured?.prefillTps && targetCfg.measured.prefillTps > 0
      ? targetCfg.measured.prefillTps
      : undefined)
  const measuredLoad =
    targetCfg.measured?.loadSeconds && targetCfg.measured.loadSeconds > 0
      ? targetCfg.measured.loadSeconds
      : undefined
  const isTargetLoaded = engine.status === 'ready' && engine.modelId === req.targetModelId

  const fit = evaluateSwitchFit({
    tokens: req.tokens,
    targetModel: req.targetModelId,
    targetCtx: targetCfg.contextLength,
    measuredPrefillTps: measuredPrefill,
    measuredLoadSeconds: measuredLoad,
    isTargetLoaded,
  })

  const handleContinue = async () => {
    if (busy || !fit.fits) return
    setBusy(true)
    try {
      await req.onContinue()
      closeSwitchDialog()
    } finally {
      setBusy(false)
    }
  }

  const handleStartNew = async () => {
    if (busy) return
    setBusy(true)
    try {
      await req.onStartNewChat()
      closeSwitchDialog()
    } finally {
      setBusy(false)
    }
  }

  return createPortal(
    <div
      className="lh-modal-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) closeSwitchDialog()
      }}
    >
      <div
        className="lh-dialog-card"
        role="dialog"
        aria-modal="true"
        aria-label={`Switch to ${liveDisplayName}?`}
      >
        <div className="lh-dialog-head">
          <ModelPixelIcon name={liveDisplayName} size={24} className="lh-model-pixel-icon" />
          <h3 className="lh-dialog-title">Switch to {liveDisplayName}?</h3>
        </div>

        <p className="lh-dialog-body">
          This chat is <strong>{fit.formattedTokens}</strong> tokens. {liveShortName} will need to re-read it (≈<strong>{fit.formattedTime}</strong>).
        </p>

        {!fit.fits && fit.fitFailMessage && (
          <div className="lh-dialog-warn">
            <IconWarningOutlineRegular size={14} />
            <span>{fit.fitFailMessage}</span>
          </div>
        )}

        <div className="lh-dialog-actions">
          <button
            type="button"
            className="lh-btn-primary"
            disabled={busy || !fit.fits}
            title={!fit.fits ? fit.fitFailMessage : undefined}
            onClick={() => { void handleContinue() }}
          >
            Continue this chat with {liveShortName}
          </button>
          <button
            type="button"
            className="lh-btn-secondary"
            disabled={busy}
            onClick={() => { void handleStartNew() }}
          >
            Start new chat with {liveShortName}
          </button>
          <button
            type="button"
            className="lh-btn-ghost"
            disabled={busy}
            onClick={closeSwitchDialog}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

/* ── 2. 2-Step Unload Confirmation Dialog (User Request) ──────────────────── */

export function UnloadConfirmDialogHost() {
  const req = useSyncExternalStore(unloadConfirmStore.subscribe, unloadConfirmStore.getSnapshot)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!req) {
      setBusy(false)
      return
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) closeUnloadConfirm()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [req, busy])

  if (!req) return null

  const handleConfirm = async () => {
    if (busy) return
    setBusy(true)
    try {
      await req.onConfirm()
      closeUnloadConfirm()
    } finally {
      setBusy(false)
    }
  }

  return createPortal(
    <div
      className="lh-modal-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) closeUnloadConfirm()
      }}
    >
      <div
        className="lh-dialog-card"
        role="dialog"
        aria-modal="true"
        aria-label={`Unload ${req.displayName}?`}
      >
        <div className="lh-dialog-head">
          <ModelPixelIcon name={req.displayName} size={24} className="lh-model-pixel-icon" />
          <h3 className="lh-dialog-title">Unload {req.displayName}?</h3>
        </div>

        <p className="lh-dialog-body">
          Are you sure you want to unload <strong>{req.displayName}</strong>? This will free GPU memory (VRAM) until you load a model again.
        </p>

        <div className="lh-dialog-actions">
          <button
            type="button"
            className="lh-btn-danger"
            disabled={busy}
            onClick={() => { void handleConfirm() }}
          >
            {busy ? 'Unloading…' : 'Unload Model'}
          </button>
          <button
            type="button"
            className="lh-btn-secondary"
            disabled={busy}
            onClick={closeUnloadConfirm}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

/* ── 3. Mutating-Tool Retry Confirmation Dialog (B6.4) ────────────────────── */

export function RetryConfirmDialogHost() {
  const req = useSyncExternalStore(retryConfirmStore.subscribe, retryConfirmStore.getSnapshot)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!req) {
      setBusy(false)
      return
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) closeRetryConfirm()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [req, busy])

  if (!req) return null

  const handleConfirm = async () => {
    if (busy) return
    setBusy(true)
    try {
      await req.onConfirm()
      closeRetryConfirm()
    } finally {
      setBusy(false)
    }
  }

  return createPortal(
    <div
      className="lh-modal-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) closeRetryConfirm()
      }}
    >
      <div
        className="lh-dialog-card"
        role="dialog"
        aria-modal="true"
        aria-label="Retry this turn?"
      >
        <div className="lh-dialog-head">
          <IconWarningOutlineRegular size={18} className="lh-dialog-warn-icon" />
          <h3 className="lh-dialog-title">Retry this turn?</h3>
        </div>

        <p className="lh-dialog-body">
          The previous attempt already ran:
        </p>

        <div className="lh-retry-tool-list">
          {req.inspection.mutatingToolCalls.map((call, idx) => (
            <code key={`${call.name}-${idx}`} className="lh-lm-chip lh-mono">
              {call.summary}
            </code>
          ))}
        </div>

        <p className="lh-dialog-body">
          Retrying removes it from the conversation but <strong>won&apos;t undo these changes</strong> on disk.
        </p>

        <div className="lh-dialog-actions">
          <button
            type="button"
            className="lh-btn-primary"
            disabled={busy}
            onClick={() => { void handleConfirm() }}
          >
            {busy ? 'Retrying…' : 'Retry anyway'}
          </button>
          <button
            type="button"
            className="lh-btn-secondary"
            disabled={busy}
            onClick={closeRetryConfirm}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

/* ── 4. Permanent Delete Session Confirmation Dialog ──────────────────────── */

export function DeleteSessionConfirmDialogHost() {
  const req = useSyncExternalStore(
    deleteSessionConfirmStore.subscribe,
    deleteSessionConfirmStore.getSnapshot,
  )
  const engine = useEngineState()
  const [busy, setBusy] = useState(false)
  const [distillFirst, setDistillFirst] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!req) {
      setBusy(false)
      setDistillFirst(false)
      setError(null)
      return
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) closeDeleteSessionConfirm()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [req, busy])

  if (!req) return null

  const title = req.displayTitle.trim() || 'Untitled session'
  const isModelReady = engine.status === 'ready' && Boolean(engine.routerName)

  const handleConfirm = async () => {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await req.onConfirm({ distillFirst: distillFirst && isModelReady })
      closeDeleteSessionConfirm()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return createPortal(
    <div
      className="lh-modal-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) closeDeleteSessionConfirm()
      }}
    >
      <div
        className="lh-dialog-card"
        role="dialog"
        aria-modal="true"
        aria-label={`Delete session ${title}?`}
      >
        <div className="lh-dialog-head">
          <IconTrashOutlineRegular size={18} className="lh-dialog-danger-icon" />
          <h3 className="lh-dialog-title">Delete session?</h3>
        </div>

        <p className="lh-dialog-body">
          Permanently delete <strong>{title}</strong>? This removes only this chat session from disk. Your workspace folder and project files will not be touched.
        </p>

        <label
          className="lh-distill-checkbox-row"
          title={isModelReady ? 'Summarize this session to your vault before deleting' : 'Load a model to distill'}
        >
          <input
            type="checkbox"
            checked={distillFirst && isModelReady}
            disabled={!isModelReady || busy}
            onChange={(e) => setDistillFirst(e.target.checked)}
          />
          <span>
            Distill to vault before deleting
            {!isModelReady ? ' (load a model first)' : ''}
          </span>
        </label>

        {error && (
          <div className="lh-dialog-warn">
            <IconWarningOutlineRegular size={14} />
            <span>{error}</span>
          </div>
        )}

        <div className="lh-dialog-actions">
          <button
            type="button"
            className="lh-btn-danger"
            disabled={busy}
            onClick={() => { void handleConfirm() }}
          >
            {busy ? (distillFirst ? 'Distilling & Deleting…' : 'Deleting…') : 'Delete Session'}
          </button>
          <button
            type="button"
            className="lh-btn-secondary"
            disabled={busy}
            onClick={closeDeleteSessionConfirm}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

/* ── 5. Distill & Archive Progress Toast + Result / Slow-Model Dialog (§8) ── */

export function DistillSessionDialogHost() {
  const state = useSyncExternalStore(
    distillDialogStore.subscribe,
    distillDialogStore.getSnapshot,
  )
  const [archivingFallback, setArchivingFallback] = useState(false)

  if (!state) return null

  const close = () => {
    distillDialogStore.set(null)
    setArchivingFallback(false)
  }

  // Non-blocking floating toast while running (§8.2)
  if (state.phase === 'running') {
    const stageText =
      state.stage === 'reading-transcript'
        ? 'Reading transcript…'
        : state.stage === 'distilling-json'
          ? 'Extracting notes, memories & proposals…'
          : state.stage === 'writing-vault'
            ? 'Saving to vault & committing…'
            : state.stage?.startsWith('summarizing-chunk')
              ? `Summarizing (${state.stage.replace('summarizing-', '')})…`
              : 'Distilling session…'

    return createPortal(
      <div className="lh-distill-toast" role="status" aria-live="polite">
        <div className="lh-distill-toast-main">
          <BrainOutlineIcon size={16} />
          <div className="lh-distill-toast-text">
            <div className="lh-distill-toast-title">
              Distilling {state.displayTitle || 'session'}
            </div>
            <div className="lh-distill-toast-sub">{stageText}</div>
          </div>
        </div>
        {state.onCancel && (
          <button
            type="button"
            className="lh-btn-secondary lh-btn-compact"
            onClick={() => {
              state.onCancel?.()
              close()
            }}
          >
            Cancel
          </button>
        )}
      </div>,
      document.body,
    )
  }

  if (state.phase === 'confirm-slow') {
    return createPortal(
      <div
        className="lh-modal-backdrop"
        role="presentation"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) close()
        }}
      >
        <div className="lh-dialog-card" role="dialog" aria-modal="true">
          <div className="lh-dialog-head">
            <IconWarningOutlineRegular size={18} />
            <h3 className="lh-dialog-title">Slow model loaded (Qwen3.8-27B)</h3>
          </div>
          <p className="lh-dialog-body">
            Qwen3.8 decodes at ~4 tok/s. Distilling may take 3-5 minutes. Continue?
          </p>
          <div className="lh-dialog-actions">
            <button
              type="button"
              className="lh-btn-primary"
              onClick={() => {
                state.onProceedSlow?.()
              }}
            >
              Continue
            </button>
            <button type="button" className="lh-btn-secondary" onClick={close}>
              Cancel
            </button>
          </div>
        </div>
      </div>,
      document.body,
    )
  }

  if (state.phase === 'error') {
    return createPortal(
      <div
        className="lh-modal-backdrop"
        role="presentation"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget && !archivingFallback) close()
        }}
      >
        <div className="lh-dialog-card" role="dialog" aria-modal="true">
          <div className="lh-dialog-head">
            <IconWarningOutlineRegular size={18} className="lh-dialog-danger-icon" />
            <h3 className="lh-dialog-title">Distillation failed</h3>
          </div>
          <p className="lh-dialog-body">
            Session <strong>{state.displayTitle || 'Untitled'}</strong> was not archived because distillation encountered an error:
          </p>
          <div className="lh-dialog-warn">
            <IconWarningOutlineRegular size={14} />
            <span>{state.error || 'Unknown error'}</span>
          </div>
          <div className="lh-dialog-actions">
            {state.onArchiveAnyway && (
              <button
                type="button"
                className="lh-btn-primary"
                disabled={archivingFallback}
                onClick={async () => {
                  setArchivingFallback(true)
                  try {
                    await state.onArchiveAnyway?.()
                  } finally {
                    close()
                  }
                }}
              >
                {archivingFallback ? 'Archiving…' : 'Archive anyway'}
              </button>
            )}
            <button
              type="button"
              className="lh-btn-secondary"
              disabled={archivingFallback}
              onClick={close}
            >
              Close
            </button>
          </div>
        </div>
      </div>,
      document.body,
    )
  }

  const res = state.result
  return createPortal(
    <div
      className="lh-modal-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="lh-dialog-card" role="dialog" aria-modal="true">
        <div className="lh-dialog-head">
          <BrainOutlineIcon size={18} />
          <h3 className="lh-dialog-title">Session distilled to Vault</h3>
        </div>
        <div className="lh-dialog-body">
          <p style={{ marginTop: 0 }}>
            Saved summary and archived <strong>{state.displayTitle || 'session'}</strong>
            {res?.commitHash ? ` (commit ${res.commitHash})` : ''}:
          </p>
          {res && (
            <ul className="lh-distill-result-list">
              <li>
                Summary note:{' '}
                <button
                  type="button"
                  className="lh-link-btn"
                  onClick={() => {
                    navigateVaultPanel('notes', res.summaryNotePath)
                    close()
                  }}
                >
                  {res.summaryNotePath}
                </button>
              </li>
              <li>
                Memory facts: <strong>{res.memoryPaths.length}</strong>
                {res.memoryPaths.length > 0 && (
                  <span>
                    {' ('}
                    {res.memoryPaths.map((mp, idx) => (
                      <span key={mp}>
                        {idx > 0 ? ', ' : ''}
                        <button
                          type="button"
                          className="lh-link-btn"
                          onClick={() => {
                            navigateVaultPanel('notes', mp)
                            close()
                          }}
                        >
                          {mp}
                        </button>
                      </span>
                    ))}
                    {')'}
                  </span>
                )}
              </li>
              <li>
                Profile proposals: <strong>{res.proposalIds.length}</strong>
                {res.proposalIds.length > 0 && (
                  <span>
                    {' — '}
                    <button
                      type="button"
                      className="lh-link-btn"
                      onClick={() => {
                        navigateVaultPanel('memory')
                        close()
                      }}
                    >
                      review in Memory tab
                    </button>
                  </span>
                )}
              </li>
              {res.projectStatusPath && (
                <li>
                  Updated project status:{' '}
                  <button
                    type="button"
                    className="lh-link-btn"
                    onClick={() => {
                      navigateVaultPanel('notes', res.projectStatusPath!)
                      close()
                    }}
                  >
                    {res.projectStatusPath}
                  </button>
                </li>
              )}
            </ul>
          )}
        </div>
        <div className="lh-dialog-actions">
          <button type="button" className="lh-btn-primary" onClick={close}>
            Done
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
