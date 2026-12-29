/**
 * Compact Real Token & Speed companion pill (`conversation.composer.dock`, E5.4).
 *
 * Prefers real telemetry from `llama-server` / `nvidia-smi` via `useTelemetry()` when available,
 * falling back to DSH projections. (Kept unmounted on the main dock bar to avoid duplicate dock
 * clutter per Phase 1 & E5.4.)
 */
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { getModelConfig, useModelConfigState } from './model-config-store.ts'
import { useTelemetry } from './engine-client.ts'

interface ContextPressureProjection {
  pressureTokens?: number
  projectedTokens?: number
  contextWindow?: number
}

interface ContextBreakdownProjection {
  systemTokens: number
  toolsTokens: number
  messageTokens: number
}

interface TokenUsageProjection {
  uncachedInputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
  outputTokens: number
}

interface SessionStatsProjection {
  decodeMs: number
  decodeTokens: number
}

type UseProjectionFn = (key: string) => unknown

export interface ContextMeterPillProps {
  useProjection?: UseProjectionFn
  directory?: {
    subscribe: (fn: () => void) => () => void
    getSnapshot: () => {
      current: { provider: string; model: string } | null
      groups: readonly { id: string; models: readonly { id: string; name: string }[] }[]
    }
  }
}

function fmtCompact(n: number): string {
  if (n < 1000) return String(Math.round(n))
  if (n < 1_000_000) {
    const k = n / 1000
    return k >= 100 ? `${Math.round(k)}k` : `${(Math.round(k * 10) / 10).toFixed(1)}k`
  }
  return `${(n / 1_000_000).toFixed(2)}M`
}

export function RealContextMeterPill({ useProjection, directory }: ContextMeterPillProps) {
  useModelConfigState()
  const telemetry = useTelemetry()
  const dirState = useSyncExternalStore(
    fn => (directory ? directory.subscribe(fn) : () => {}),
    () => (directory ? directory.getSnapshot() : null),
  )

  const pressure = useProjection?.('contextPressure') as ContextPressureProjection | undefined
  const breakdown = useProjection?.('contextBreakdown') as ContextBreakdownProjection | undefined
  const usage = useProjection?.('tokenUsage') as TokenUsageProjection | undefined
  const stats = useProjection?.('sessionStats') as SessionStatsProjection | undefined

  const [open, setOpen] = useState(false)
  const [handoffNote, setHandoffNote] = useState<string | null>(null)
  const rootRef = useRef<HTMLSpanElement | null>(null)
  const panelRef = useRef<HTMLDivElement | null>(null)
  const anchorName = `--lh-ctx-${useId().replaceAll(':', '')}`

  useEffect(() => {
    if (!open) return
    const onOutside = (e: MouseEvent) => {
      if (rootRef.current?.contains(e.target as Node)) return
      if (panelRef.current?.contains(e.target as Node)) return
      setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onOutside)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onOutside)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const activeModelMeta = (() => {
    if (!dirState?.current) return undefined
    for (const g of dirState.groups) {
      if (g.id !== dirState.current.provider) continue
      const m = g.models.find(item => item.id === dirState.current?.model)
      if (m) return { key: `${g.id}/${m.id}`, name: m.name }
    }
    return { key: `${dirState.current.provider}/${dirState.current.model}`, name: dirState.current.model }
  })()

  const cfg = activeModelMeta ? getModelConfig(activeModelMeta.key, activeModelMeta.name) : undefined
  const latestReq = telemetry.latestRequest

  // Prefer real llama-server telemetry when available, fallback to DSH projections (E5.4)
  const hasRealTelemetry = latestReq !== null
  const hasProviderPressure = hasRealTelemetry || pressure?.pressureTokens !== undefined
  const usedTokens = latestReq?.ctxUsed ?? pressure?.projectedTokens ?? pressure?.pressureTokens ?? 0
  const contextWindow = latestReq?.ctxSize ?? pressure?.contextWindow ?? cfg?.contextLength ?? 65536
  const percent = contextWindow > 0 ? Math.min(100, Math.round((usedTokens / contextWindow) * 100)) : 0
  const handoffPct = cfg?.handoffThresholdPct ?? 80

  const tone = percent >= handoffPct
    ? 'danger'
    : percent >= Math.max(60, handoffPct - 15)
      ? 'warn'
      : 'normal'

  const projTps = stats && stats.decodeMs > 0 && stats.decodeTokens > 0
    ? stats.decodeTokens / (stats.decodeMs / 1000)
    : null
  const tps = latestReq?.decodeTps ?? projTps

  const totalInput = latestReq?.promptTokens
    ?? (usage ? usage.uncachedInputTokens + usage.cacheReadTokens + usage.cacheWriteTokens : 0)
  const totalOutput = latestReq?.outputTokens ?? usage?.outputTokens ?? 0
  const cachedTokens = latestReq?.cachedTokens ?? usage?.cacheReadTokens ?? 0
  const vramGb = telemetry.system.vramUsedMiB !== null ? telemetry.system.vramUsedMiB / 1024 : null

  return (
    <span
      ref={rootRef}
      style={{ anchorName } as React.CSSProperties}
      className="lh-dock-anchor"
      data-llms-context-meter=""
    >
      <button
        type="button"
        className={`lh-dock-pill lh-dock-tone-${tone}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        title={`${usedTokens.toLocaleString()} / ${contextWindow.toLocaleString()} tok`}
        onClick={() => {
          setOpen(o => !o)
          setHandoffNote(null)
        }}
      >
        <span className="lh-mono lh-dock-text">
          {fmtCompact(usedTokens)}/{fmtCompact(contextWindow)}
        </span>
      </button>

      {open && createPortal(
        <div
          ref={panelRef}
          className="lh-dock-popover"
          style={{ positionAnchor: anchorName } as React.CSSProperties}
          role="dialog"
          aria-label="Context Usage"
        >
          <div className="lh-pop-header">
            <span className="lh-pop-title">Context</span>
            <span className={`lh-badge lh-badge-${hasProviderPressure ? 'live' : 'idle'}`}>
              {hasProviderPressure ? 'Live' : 'Idle'}
            </span>
          </div>

          <div className="lh-pop-big lh-mono">
            {usedTokens.toLocaleString()} <span className="lh-muted">/ {contextWindow.toLocaleString()}</span>
          </div>

          <div className="lh-progress-bar">
            <div
              className={`lh-progress-fill lh-ring-${tone}`}
              style={{ width: `${percent}%` }}
            />
            <div
              className="lh-handoff-marker"
              style={{ left: `${handoffPct}%` }}
              title={`Handoff at ${handoffPct}%`}
            />
          </div>

          <div className="lh-pop-kv">
            <span>Handoff</span>
            <span className="lh-mono">{handoffPct}%</span>
          </div>

          {breakdown && (
            <div className="lh-pop-section">
              <div className="lh-pop-kv">
                <span>System</span>
                <span className="lh-mono">{fmtCompact(breakdown.systemTokens)}</span>
              </div>
              <div className="lh-pop-kv">
                <span>Tools</span>
                <span className="lh-mono">{fmtCompact(breakdown.toolsTokens)}</span>
              </div>
              <div className="lh-pop-kv">
                <span>Messages</span>
                <span className="lh-mono">{fmtCompact(breakdown.messageTokens)}</span>
              </div>
            </div>
          )}

          {(totalInput > 0 || totalOutput > 0 || vramGb !== null) && (
            <div className="lh-pop-section">
              {totalInput > 0 && (
                <div className="lh-pop-kv">
                  <span>Prompt</span>
                  <span className="lh-mono">{totalInput.toLocaleString()}</span>
                </div>
              )}
              {totalOutput > 0 && (
                <div className="lh-pop-kv">
                  <span>Output</span>
                  <span className="lh-mono">{totalOutput.toLocaleString()}</span>
                </div>
              )}
              {cachedTokens > 0 && (
                <div className="lh-pop-kv">
                  <span>KV Cache</span>
                  <span className="lh-mono">{cachedTokens.toLocaleString()}</span>
                </div>
              )}
              {tps !== null && (
                <div className="lh-pop-kv">
                  <span>Decode</span>
                  <span className="lh-mono">{tps.toFixed(1)} t/s</span>
                </div>
              )}
              {latestReq?.prefillTps != null && (
                <div className="lh-pop-kv">
                  <span>Prefill</span>
                  <span className="lh-mono">{latestReq.prefillTps.toFixed(0)} t/s</span>
                </div>
              )}
              {vramGb !== null && (
                <div className="lh-pop-kv">
                  <span>VRAM</span>
                  <span className="lh-mono">{vramGb.toFixed(2)} GB</span>
                </div>
              )}
            </div>
          )}

          <div className="lh-pop-actions">
            <button
              type="button"
              className="lh-btn-secondary lh-btn-sm"
              onClick={() => setHandoffNote('Auto-handoff wires in Phase 2D')}
            >
              Handoff → Qwen 3.6
            </button>
          </div>
          {handoffNote && <div className="lh-pop-note">{handoffNote}</div>}
        </div>,
        document.body,
      )}
    </span>
  )
}
