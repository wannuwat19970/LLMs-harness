/**
 * LM-Studio-exact Model Configuration Pop-up Modal (Phase 2 wired, E6 + §5.4 + §5.5 + B3.4).
 *
 * - Fetches authoritative config from host `~/.dsh/llms-harness/models.json` on open
 * - Shows live GPU/Total estimate AND measured VRAM/RAM peaks when available (§5.5)
 * - Warns on Load button if estimated VRAM > 7.6 GB (never blocks)
 * - Maps every active control to a real llama-server flag; visibly disables unsupported controls
 *   with tooltip "Not supported by llama-server" (§5.4)
 * - Load Model / Save & Reload (Ctrl+Enter) really saves, regenerates INI, and loads/reloads
 * - Inline footer progress, error + "Show log" tail toggle, "Remember settings", and
 *   "Reset all to tested defaults" with confirm
 */
import { useEffect, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import {
  IconChevronLeftOutlineRegular,
  IconChevronRightOutlineRegular,
  IconQuestionOutlineRegular,
  IconTrashOutlineRegular,
} from '@deepseek-ai/dsh-client-ui-primitives'
import { getAllowedToolsForModel } from '../shared/tool-policy.ts'
import type { DshModelId, KvCacheQuant, LocalModelConfig, OnDemandTensorMode, SpeculativeMode } from '../shared/types.ts'
import { ModelPixelIcon } from './PixelIcons.tsx'
import {
  closeModelConfigModal,
  defaultConfigForModel,
  estimateModelMemoryGb,
  getModelConfig,
  saveModelConfig,
  useModelConfigState,
} from './model-config-store.ts'
import { fetchHarnessJson, harnessBridge, useEngineState } from './engine-client.ts'

const UNSUPPORTED_TIP = 'Not supported by llama-server'

function sliderFillStyle(value: number, min: number, max: number): CSSProperties {
  const clamped = Math.max(min, Math.min(max, value))
  const pct = max > min ? ((clamped - min) / (max - min)) * 100 : 0
  return { '--lh-slider-pct': `${pct.toFixed(2)}%` } as CSSProperties
}

function HelpDot({ tip }: { tip: string }) {
  return (
    <span className="lh-help-icon" title={tip} aria-label={tip}>
      <IconQuestionOutlineRegular size={14} />
    </span>
  )
}

function Switch({
  checked,
  onChange,
  label,
  disabled = false,
  title,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
  disabled?: boolean
  title?: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      title={title}
      className={`lh-switch ${checked ? 'lh-switch-on' : ''} ${disabled ? 'lh-ctrl-disabled' : ''}`}
      onClick={() => { if (!disabled) onChange(!checked) }}
    >
      <span className="lh-switch-thumb" />
    </button>
  )
}

export function ModelConfigModalHost() {
  const { activeModalTarget } = useModelConfigState()
  const engine = useEngineState()

  const [draft, setDraft] = useState<LocalModelConfig | null>(null)
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [editPathOpen, setEditPathOpen] = useState(true)
  const [chatTplOpen, setChatTplOpen] = useState(false)
  const [scanningGguf, setScanningGguf] = useState(false)
  const [scanToast, setScanToast] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [statusNote, setStatusNote] = useState<string | null>(null)
  const [errorNote, setErrorNote] = useState<string | null>(null)
  const [showLog, setShowLog] = useState(false)
  const [logLines, setLogLines] = useState<string[]>([])
  const [confirmReset, setConfirmReset] = useState(false)

  // Render instantly from cache, then replace with authoritative host config (E6.1)
  useEffect(() => {
    if (!activeModalTarget) {
      setDraft(null)
      setEditPathOpen(true)
      setChatTplOpen(false)
      setScanningGguf(false)
      setScanToast(null)
      setStatusNote(null)
      setErrorNote(null)
      setShowLog(false)
      setLogLines([])
      setConfirmReset(false)
      setSubmitting(false)
      return
    }
    const cached = getModelConfig(activeModalTarget.modelKey, activeModalTarget.displayName)
    setDraft(cached)
    setEditPathOpen(true)
    setScanToast(null)
    setStatusNote(null)
    setErrorNote(null)
    setConfirmReset(false)

    let cancelled = false
    void harnessBridge.getConfigs().then(cfgs => {
      if (cancelled) return
      const hostCfg = cfgs[cached.modelKey]
      if (hostCfg) setDraft(hostCfg)
    }).catch(() => {
      // Fall back to cache silently if host bridge temporarily unavailable
    })
    return () => { cancelled = true }
  }, [activeModalTarget])

  const isTargetLoaded = Boolean(
    draft && engine.status === 'ready' && engine.modelId === draft.dshModelId,
  )
  const isTargetLoading = Boolean(
    draft && engine.status === 'loading' && engine.modelId === draft.dshModelId,
  )

  const handleScanGguf = async () => {
    if (!draft || scanningGguf) return
    setScanningGguf(true)
    setErrorNote(null)
    setScanToast(null)
    try {
      const res = await fetchHarnessJson<{
        ok: boolean
        scan: {
          ggufPath: string
          mmprojPath: string
          architecture: string
          displayName: string
          shortName: string
          quantLabel: string
          sizeLabel: string
          maxLayers: number
          maxContextLength: number
          isMoe: boolean
          maxExperts: number
          defaultUsedExperts: number
          baseWeightsGb: number
          shardCount: number
          onDemandTensorLoading: OnDemandTensorMode
          scanMs: number
        }
      }>('/model/scan-gguf', {
        method: 'POST',
        body: JSON.stringify({ ggufPath: draft.ggufPath }),
      })
      const s = res.scan
      setDraft((prev) => {
        if (!prev) return prev
        return {
          ...prev,
          ggufPath: s.ggufPath,
          mmprojPath: s.mmprojPath || prev.mmprojPath,
          displayName: s.displayName || prev.displayName,
          shortName: s.shortName || prev.shortName,
          architecture: s.architecture,
          quantLabel: s.quantLabel || prev.quantLabel,
          sizeLabel: s.sizeLabel || prev.sizeLabel,
          maxLayers: s.maxLayers,
          gpuOffloadLayers: Math.min(prev.gpuOffloadLayers, s.maxLayers),
          maxContextLength: s.maxContextLength,
          contextLength: Math.min(prev.contextLength, s.maxContextLength),
          isMoe: s.isMoe,
          maxExperts: s.maxExperts,
          defaultUsedExperts: s.defaultUsedExperts,
          numExperts: s.isMoe ? (s.defaultUsedExperts || prev.numExperts) : 0,
          baseWeightsGb: s.baseWeightsGb,
          onDemandTensorLoading: s.onDemandTensorLoading,
        }
      })
      const ctxLabel =
        s.maxContextLength >= 1_000_000
          ? `${Math.round(s.maxContextLength / 1048576)}M`
          : `${Math.round(s.maxContextLength / 1024)}K`
      setScanToast(
        `Scanned ${s.architecture} · ${s.maxLayers}L · ${ctxLabel} ctx · ${s.baseWeightsGb.toFixed(2)} GB (${s.shardCount} ${s.shardCount === 1 ? 'shard' : 'shards'}) in ${s.scanMs}ms`,
      )
    } catch (err) {
      setErrorNote(err instanceof Error ? err.message : String(err))
    } finally {
      setScanningGguf(false)
    }
  }

  const handleSaveOnly = async () => {
    if (!draft || submitting) return
    setSubmitting(true)
    setErrorNote(null)
    setStatusNote('Saving config…')
    saveModelConfig(draft)
    try {
      const res = await harnessBridge.saveConfig(draft, {
        remember: draft.rememberSettings,
        reload: false,
      })
      if (!res.ok) {
        setErrorNote(res.error ?? 'Failed to save model config')
        setStatusNote(null)
      } else {
        if (res.config) setDraft(res.config)
        setStatusNote('Saved (name & metadata applied live)')
      }
    } catch (err) {
      setErrorNote(err instanceof Error ? err.message : String(err))
      setStatusNote(null)
    } finally {
      setSubmitting(false)
    }
  }

  const handleLoadOrReload = async () => {
    if (!draft || submitting) return
    setSubmitting(true)
    setErrorNote(null)
    setShowLog(false)
    setStatusNote('Saving config…')
    saveModelConfig(draft)
    try {
      const res = await harnessBridge.saveConfig(draft, {
        remember: draft.rememberSettings,
        reload: true,
      })
      if (!res.ok) {
        setErrorNote(res.error ?? 'Failed to load model')
        setStatusNote(null)
        const lines = await harnessBridge.getLogTail(30).catch(() => [])
        setLogLines(lines)
      } else {
        if (res.config) setDraft(res.config)
        const vram = res.config?.measured?.vramPeakGb
        setStatusNote(vram && vram > 0 ? `Loaded · ${vram.toFixed(1)} GB VRAM` : 'Loaded')
      }
    } catch (err) {
      setErrorNote(err instanceof Error ? err.message : String(err))
      setStatusNote(null)
      const lines = await harnessBridge.getLogTail(30).catch(() => [])
      setLogLines(lines)
    } finally {
      setSubmitting(false)
    }
  }

  useEffect(() => {
    if (!activeModalTarget || !draft) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeModelConfigModal()
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault()
        void handleLoadOrReload()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  if (!activeModalTarget || !draft) return null

  const defaults = defaultConfigForModel(draft.modelKey, draft.displayName)
  const mem = estimateModelMemoryGb(draft)
  const exceedsVramWarn = mem.gpuGb > 7.6
  const measured = draft.measured && draft.measured.vramPeakGb > 0 ? draft.measured : undefined
  const loadingSecs = Math.max(0, Math.round((engine.elapsedMs ?? 0) / 1000))

  const patch = <K extends keyof LocalModelConfig>(key: K, value: LocalModelConfig[K]) => {
    setDraft(prev => (prev ? { ...prev, [key]: value } : prev))
    setStatusNote(null)
    setErrorNote(null)
  }

  const handleResetAll = async () => {
    setConfirmReset(false)
    setErrorNote(null)
    try {
      const fresh = await harnessBridge.resetConfig(draft.dshModelId as DshModelId)
      setDraft(fresh)
      setStatusNote('Reset to tested defaults')
    } catch {
      const fresh = defaultConfigForModel(draft.modelKey, draft.displayName)
      setDraft(fresh)
      saveModelConfig(fresh)
      setStatusNote('Reset to tested defaults')
    }
  }

  return createPortal(
    <div
      className="lh-modal-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) closeModelConfigModal()
      }}
    >
      <div
        className="lh-lm-modal"
        data-lh-modal-theme={draft.role === 'assistant' ? 'blue' : 'purple'}
        role="dialog"
        aria-modal="true"
        aria-label={`Configure ${draft.displayName}`}
      >
        {/* Top bar: < back button + centered title */}
        <div className="lh-lm-topbar">
          <button
            type="button"
            className="lh-lm-back"
            aria-label="Close"
            title="Close (Esc)"
            onClick={closeModelConfigModal}
          >
            <IconChevronLeftOutlineRegular size={16} />
          </button>
          <div className="lh-lm-title-wrap">
            <ModelPixelIcon name={draft.displayName} size={26} className="lh-model-pixel-icon" />
            <span className="lh-lm-title">{draft.displayName}</span>
          </div>
          <span className="lh-lm-topbar-spacer" aria-hidden="true" />
        </div>

        {/* Scrollable LM Studio settings body */}
        <div className="lh-lm-body scrollable">
          {/* Estimated Memory Usage bar + Measured peak (§5.5) */}
          <div className="lh-lm-membar">
            <div className="lh-lm-membar-top">
              <div className="lh-lm-mem-left">
                <span className="lh-lm-mem-title">Estimated Memory Usage</span>
                <span className="lh-lm-tag">Beta</span>
              </div>
              <div className="lh-lm-mem-right lh-mono">
                <span className="lh-muted">GPU</span>
                <span className={`lh-lm-mem-pill ${exceedsVramWarn ? 'lh-lm-mem-warn' : ''}`}>
                  {mem.gpuGb.toFixed(2)} GB
                </span>
                <span className="lh-muted">Total</span>
                <span className="lh-lm-mem-pill">{mem.totalGb.toFixed(2)} GB</span>
              </div>
            </div>
            {measured && (
              <div className="lh-lm-measured-row">
                <span className="lh-lm-measured-label">Last Measured Peak</span>
                <div className="lh-lm-measured-vals lh-mono">
                  <span className="lh-lm-measured-item">
                    <span className="lh-muted">VRAM</span> {measured.vramPeakGb.toFixed(2)} GB
                  </span>
                  {measured.ramPeakGb > 0 && (
                    <span className="lh-lm-measured-item">
                      <span className="lh-muted">RAM</span> {measured.ramPeakGb.toFixed(1)} GB
                    </span>
                  )}
                  {measured.loadSeconds > 0 && (
                    <span className="lh-lm-measured-item">
                      <span className="lh-muted">Load</span> {measured.loadSeconds.toFixed(1)}s
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Model Identity, GGUF File & Auto-Scan (Phase 3B-2) */}
          <div className="lh-lm-section">
            <div className="lh-lm-field-heading-row">
              <span className="lh-lm-field-heading">Model identity &amp; file</span>
              <button
                type="button"
                className="lh-btn-secondary lh-btn-sm"
                disabled={scanningGguf || !draft.ggufPath.trim()}
                onClick={() => { void handleScanGguf() }}
              >
                {scanningGguf ? 'Scanning…' : 'Scan GGUF'}
              </button>
            </div>
            <button
              type="button"
              className="lh-lm-file-card"
              title="Click to toggle identity & GGUF path editor"
              onClick={() => setEditPathOpen(v => !v)}
            >
              <span className="lh-lm-file-name">{draft.displayName}</span>
              <span className="lh-lm-chip lh-mono">{draft.architecture}</span>
              <span className="lh-lm-chip lh-mono">{draft.quantLabel}</span>
              <span className="lh-lm-chip lh-mono">{draft.sizeLabel}</span>
              {draft.mmprojPath && <span className="lh-lm-chip lh-mono">Vision</span>}
              <span className="lh-lm-gguf-badge lh-mono">GGUF</span>
            </button>
            {scanToast && <div className="lh-scan-toast lh-mono">{scanToast}</div>}
            {editPathOpen && (
              <div className="lh-lm-path-fields">
                <div className="lh-lm-identity-grid">
                  <label className="lh-lm-mini-field">
                    <span className="lh-meta-label">Display Name</span>
                    <input
                      className="lh-lm-text-input"
                      type="text"
                      value={draft.displayName}
                      placeholder="Qwen4-35B-A3B"
                      onChange={e => patch('displayName', e.target.value)}
                    />
                  </label>
                  <label className="lh-lm-mini-field">
                    <span className="lh-meta-label">Short Name</span>
                    <input
                      className="lh-lm-text-input"
                      type="text"
                      value={draft.shortName}
                      placeholder="Qwen4"
                      onChange={e => patch('shortName', e.target.value)}
                    />
                  </label>
                </div>
                <label className="lh-lm-mini-field">
                  <span className="lh-meta-label">GGUF Path</span>
                  <input
                    className="lh-lm-text-input lh-mono"
                    type="text"
                    value={draft.ggufPath}
                    placeholder="/path/to/model.gguf"
                    onChange={e => patch('ggufPath', e.target.value)}
                  />
                </label>
                <label className="lh-lm-mini-field">
                  <span className="lh-meta-label">mmproj Path (optional vision projector)</span>
                  <input
                    className="lh-lm-text-input lh-mono"
                    type="text"
                    value={draft.mmprojPath}
                    placeholder="Optional mmproj-*.gguf path (blank = none)"
                    onChange={e => patch('mmprojPath', e.target.value)}
                  />
                </label>
                {draft.mmprojPath.trim() && (
                  <div className="lh-lm-row" style={{ marginTop: 4 }}>
                    <div className="lh-lm-label-wrap">
                      <span className="lh-lm-label">Offload Vision Projector to GPU</span>
                      <HelpDot tip="Off = --no-mmproj-offload (recommended on 8 GB VRAM)" />
                    </div>
                    <Switch
                      checked={draft.mmprojOffload}
                      onChange={v => patch('mmprojOffload', v)}
                      label="Offload Vision Projector to GPU"
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 1. Context Length */}
          <div className="lh-lm-block">
            <div className="lh-lm-row">
              <div className="lh-lm-label-wrap">
                <span className="lh-lm-label">Context Length</span>
                <HelpDot tip="Max context tokens (-c)" />
              </div>
              <div className="lh-lm-ctrl">
                <button
                  type="button"
                  className="lh-lm-reset"
                  title="Reset to tested default"
                  onClick={() => patch('contextLength', defaults.contextLength)}
                >
                  <IconTrashOutlineRegular size={14} />
                </button>
                <input
                  className="lh-lm-num lh-mono"
                  type="number"
                  min={2048}
                  max={draft.maxContextLength}
                  step={1024}
                  value={draft.contextLength}
                  onChange={e => patch('contextLength', Math.max(2048, Number(e.target.value) || 4096))}
                />
              </div>
            </div>
            <div className="lh-lm-subrow">
              Model supports up to <span className="lh-lm-chip lh-mono">{draft.maxContextLength}</span> tokens
            </div>
            <input
              className="lh-lm-slider"
              type="range"
              min={4096}
              max={draft.maxContextLength}
              step={1024}
              value={Math.min(draft.maxContextLength, draft.contextLength)}
              style={sliderFillStyle(Math.min(draft.maxContextLength, draft.contextLength), 4096, draft.maxContextLength)}
              onChange={e => patch('contextLength', Number(e.target.value))}
            />
          </div>

          {/* 2. Auto Fit GPU/CPU Split (--fit on) */}
          <div className="lh-lm-row">
            <div className="lh-lm-label-wrap">
              <span className="lh-lm-label">Auto Fit GPU / CPU Split</span>
              <HelpDot tip="Let llama-server automatically fit layers & MoE experts to free VRAM (--fit on)" />
            </div>
            <div className="lh-lm-ctrl">
              <button
                type="button"
                className="lh-lm-reset"
                title="Reset to tested default"
                onClick={() => patch('autoFit', defaults.autoFit)}
              >
                <IconTrashOutlineRegular size={14} />
              </button>
              <Switch
                checked={draft.autoFit}
                onChange={v => patch('autoFit', v)}
                label="Auto Fit GPU / CPU Split"
              />
            </div>
          </div>

          {/* 3. GPU Offload */}
          <div
            className={`lh-lm-block${draft.autoFit ? ' lh-row-disabled' : ''}`}
            title={draft.autoFit ? 'Managed automatically by Auto Fit (--fit on)' : undefined}
          >
            <div className="lh-lm-row">
              <div className="lh-lm-label-wrap">
                <span className="lh-lm-label">GPU Offload</span>
                <HelpDot tip={draft.autoFit ? 'Disabled while Auto Fit (--fit on) is enabled' : 'Layers offloaded to RTX 5060 (-ngl)'} />
              </div>
              <div className="lh-lm-ctrl">
                <button
                  type="button"
                  className="lh-lm-reset"
                  disabled={draft.autoFit}
                  title="Reset to tested default"
                  onClick={() => patch('gpuOffloadLayers', defaults.gpuOffloadLayers)}
                >
                  <IconTrashOutlineRegular size={14} />
                </button>
                <input
                  className={`lh-lm-num lh-mono${draft.autoFit ? ' lh-ctrl-disabled' : ''}`}
                  type="number"
                  disabled={draft.autoFit}
                  min={0}
                  max={draft.maxLayers}
                  value={Math.min(draft.maxLayers, draft.gpuOffloadLayers)}
                  onChange={e => patch('gpuOffloadLayers', Math.max(0, Math.min(draft.maxLayers, Number(e.target.value) || 0)))}
                />
              </div>
            </div>
            <input
              className="lh-lm-slider"
              type="range"
              disabled={draft.autoFit}
              min={0}
              max={draft.maxLayers}
              step={1}
              value={Math.min(draft.maxLayers, draft.gpuOffloadLayers)}
              style={sliderFillStyle(Math.min(draft.maxLayers, draft.gpuOffloadLayers), 0, draft.maxLayers)}
              onChange={e => patch('gpuOffloadLayers', Number(e.target.value))}
            />
          </div>

          {/* 3. CPU Thread Pool Size (-t) & Batch Threads (-tb) */}
          <div className="lh-lm-block">
            <div className="lh-lm-row">
              <div className="lh-lm-label-wrap">
                <span className="lh-lm-label">CPU Thread Pool Size</span>
                <HelpDot tip="Generation threads (-t)" />
              </div>
              <div className="lh-lm-ctrl">
                <button
                  type="button"
                  className="lh-lm-reset"
                  title="Reset to tested default"
                  onClick={() => patch('cpuThreads', defaults.cpuThreads)}
                >
                  <IconTrashOutlineRegular size={14} />
                </button>
                <input
                  className="lh-lm-num lh-mono"
                  type="number"
                  min={1}
                  max={32}
                  value={draft.cpuThreads}
                  onChange={e => patch('cpuThreads', Math.max(1, Math.min(32, Number(e.target.value) || 8)))}
                />
              </div>
            </div>
            <input
              className="lh-lm-slider"
              type="range"
              min={1}
              max={16}
              step={1}
              value={Math.min(16, draft.cpuThreads)}
              style={sliderFillStyle(Math.min(16, draft.cpuThreads), 1, 16)}
              onChange={e => patch('cpuThreads', Number(e.target.value))}
            />
          </div>

          <div className="lh-lm-row">
            <div className="lh-lm-label-wrap">
              <span className="lh-lm-label">Batch Thread Pool Size</span>
              <HelpDot tip="Prompt processing / batch threads (-tb)" />
            </div>
            <div className="lh-lm-ctrl">
              <button
                type="button"
                className="lh-lm-reset"
                title="Reset to tested default"
                onClick={() => patch('cpuThreadsBatch', defaults.cpuThreadsBatch)}
              >
                <IconTrashOutlineRegular size={14} />
              </button>
              <input
                className="lh-lm-num lh-mono"
                type="number"
                min={1}
                max={32}
                value={draft.cpuThreadsBatch}
                onChange={e => patch('cpuThreadsBatch', Math.max(1, Math.min(32, Number(e.target.value) || 10)))}
              />
            </div>
          </div>

          {/* 4. Evaluation Batch Size (-b) */}
          <div className="lh-lm-row">
            <div className="lh-lm-label-wrap">
              <span className="lh-lm-label">Evaluation Batch Size</span>
              <HelpDot tip="Logical batch size (-b)" />
            </div>
            <div className="lh-lm-ctrl">
              <button
                type="button"
                className="lh-lm-reset"
                title="Reset to tested default"
                onClick={() => patch('evalBatchSize', defaults.evalBatchSize)}
              >
                <IconTrashOutlineRegular size={14} />
              </button>
              <input
                className="lh-lm-num lh-mono"
                type="number"
                min={64}
                max={8192}
                step={64}
                value={draft.evalBatchSize}
                onChange={e => patch('evalBatchSize', Math.max(64, Number(e.target.value) || 512))}
              />
            </div>
          </div>

          {/* 5. Physical Batch Size (-ub) */}
          <div className="lh-lm-row">
            <div className="lh-lm-label-wrap">
              <span className="lh-lm-label">Physical Batch Size</span>
              <HelpDot tip="Micro-batch size (-ub)" />
            </div>
            <div className="lh-lm-ctrl">
              <button
                type="button"
                className="lh-lm-reset"
                title="Reset to tested default"
                onClick={() => patch('physicalBatchSize', defaults.physicalBatchSize)}
              >
                <IconTrashOutlineRegular size={14} />
              </button>
              <input
                className="lh-lm-num lh-mono"
                type="number"
                min={32}
                max={4096}
                step={32}
                value={draft.physicalBatchSize}
                onChange={e => patch('physicalBatchSize', Math.max(32, Number(e.target.value) || 256))}
              />
            </div>
          </div>

          {/* 6. Max Concurrent Predictions (-np) */}
          <div className="lh-lm-block">
            <div className="lh-lm-row">
              <div className="lh-lm-label-wrap">
                <span className="lh-lm-label">Max Concurrent Predictions</span>
                <HelpDot tip="Parallel slots (-np)" />
                <span className="lh-lm-tag">Experimental</span>
              </div>
              <div className="lh-lm-ctrl">
                <button
                  type="button"
                  className="lh-lm-reset"
                  title="Reset to tested default"
                  onClick={() => patch('maxConcurrentPredictions', defaults.maxConcurrentPredictions)}
                >
                  <IconTrashOutlineRegular size={14} />
                </button>
                <input
                  className="lh-lm-num lh-mono"
                  type="number"
                  min={1}
                  max={16}
                  value={draft.maxConcurrentPredictions}
                  onChange={e => patch('maxConcurrentPredictions', Math.max(1, Number(e.target.value) || 1))}
                />
              </div>
            </div>
            {draft.maxConcurrentPredictions > 1 && (
              <div className="lh-lm-warn-note">
                Warning: KV cache memory multiplies by {draft.maxConcurrentPredictions} slots.
              </div>
            )}
          </div>

          {/* 7. Unified KV Cache (--kv-unified) */}
          <div className="lh-lm-row">
            <div className="lh-lm-label-wrap">
              <span className="lh-lm-label">Unified KV Cache</span>
              <HelpDot tip="Share one KV pool across slots (--kv-unified)" />
              <span className="lh-lm-tag">Experimental</span>
            </div>
            <Switch
              checked={draft.unifiedKvCache}
              onChange={v => patch('unifiedKvCache', v)}
              label="Unified KV Cache"
            />
          </div>

          {/* 8. Context Checkpoints (--ctx-checkpoints) */}
          <div className="lh-lm-row">
            <div className="lh-lm-label-wrap">
              <span className="lh-lm-label">Context Checkpoints</span>
              <HelpDot tip="KV prompt checkpoints (--ctx-checkpoints)" />
            </div>
            <input
              className="lh-lm-num lh-mono"
              type="number"
              min={0}
              max={128}
              value={draft.contextCheckpoints}
              onChange={e => patch('contextCheckpoints', Math.max(0, Number(e.target.value) || 0))}
            />
          </div>

          {/* 9. Reasoning Budget Message */}
          <div className="lh-lm-block">
            <div className="lh-lm-label-wrap" style={{ marginBottom: 6 }}>
              <span className="lh-lm-label">Reasoning Budget Message</span>
              <HelpDot tip="Optional suffix injected when thinking budget cap hits" />
            </div>
            <input
              className="lh-lm-text-input"
              type="text"
              placeholder="Enter text here"
              value={draft.reasoningBudgetMessage}
              onChange={e => patch('reasoningBudgetMessage', e.target.value)}
            />
          </div>

          {/* 10. RoPE Frequency Base */}
          <div className="lh-lm-row">
            <div className="lh-lm-label-wrap">
              <span className="lh-lm-label">RoPE Frequency Base</span>
              <HelpDot tip="Custom RoPE base (--rope-freq-base)" />
              <input
                type="checkbox"
                className="lh-checkbox"
                checked={draft.ropeFreqBaseEnabled}
                onChange={e => patch('ropeFreqBaseEnabled', e.target.checked)}
              />
            </div>
            {draft.ropeFreqBaseEnabled ? (
              <input
                className="lh-lm-num lh-mono"
                type="number"
                value={draft.ropeFreqBase}
                onChange={e => patch('ropeFreqBase', Number(e.target.value) || 1000000)}
              />
            ) : (
              <span className="lh-lm-auto">Auto</span>
            )}
          </div>

          {/* 11. RoPE Frequency Scale */}
          <div className="lh-lm-row">
            <div className="lh-lm-label-wrap">
              <span className="lh-lm-label">RoPE Frequency Scale</span>
              <HelpDot tip="Custom RoPE scale (--rope-freq-scale)" />
              <input
                type="checkbox"
                className="lh-checkbox"
                checked={draft.ropeFreqScaleEnabled}
                onChange={e => patch('ropeFreqScaleEnabled', e.target.checked)}
              />
            </div>
            {draft.ropeFreqScaleEnabled ? (
              <input
                className="lh-lm-num lh-mono"
                type="number"
                step={0.1}
                value={draft.ropeFreqScale}
                onChange={e => patch('ropeFreqScale', Number(e.target.value) || 1)}
              />
            ) : (
              <span className="lh-lm-auto">Auto</span>
            )}
          </div>

          {/* 12. Offload KV Cache to GPU Memory */}
          <div className="lh-lm-row">
            <div className="lh-lm-label-wrap">
              <span className="lh-lm-label">Offload KV Cache to GPU Memory</span>
              <HelpDot tip="Off = --no-kv-offload (keeps KV cache in system RAM)" />
            </div>
            <div className="lh-lm-ctrl">
              <button
                type="button"
                className="lh-lm-reset"
                title="Reset to tested default"
                onClick={() => patch('offloadKvCacheToGpu', defaults.offloadKvCacheToGpu)}
              >
                <IconTrashOutlineRegular size={14} />
              </button>
              <Switch
                checked={draft.offloadKvCacheToGpu}
                onChange={v => patch('offloadKvCacheToGpu', v)}
                label="Offload KV Cache to GPU Memory"
              />
            </div>
          </div>

          {/* 13. Keep Model in Memory — disabled per §5.4 */}
          <div className="lh-lm-row lh-row-disabled" title={UNSUPPORTED_TIP}>
            <div className="lh-lm-label-wrap">
              <span className="lh-lm-label">Keep Model in Memory</span>
              <HelpDot tip={UNSUPPORTED_TIP} />
            </div>
            <Switch
              checked={false}
              onChange={() => {}}
              disabled
              title={UNSUPPORTED_TIP}
              label="Keep Model in Memory"
            />
          </div>

          {/* Effective per-model tool policy chips (B3.4 + Phase 2 context pruning) */}
          {(() => {
            const effectiveTools = getAllowedToolsForModel(draft.dshModelId)
            const policyTitle =
              draft.role === 'assistant'
                ? 'Effective Tools (Read-Only Assistant Policy)'
                : draft.role === 'planner'
                  ? `Effective Tools (Planner Policy · ${effectiveTools.length} tools)`
                  : `Effective Tools (Builder Policy · ${effectiveTools.length} tools)`
            const policyTip =
              draft.role === 'assistant'
                ? 'Gemma is restricted to read-only / non-mutating tools regardless of mode'
                : 'Prunes DSH subagent/workflow/scheduler/plugin_manager bloat to save ~5.5K context tokens'
            return (
              <div className="lh-lm-block">
                <div className="lh-lm-label-wrap" style={{ marginBottom: 6 }}>
                  <span className="lh-lm-label">{policyTitle}</span>
                  <HelpDot tip={policyTip} />
                </div>
                <div className="lh-model-tool-tags">
                  {effectiveTools.slice(0, 18).map(t => (
                    <span key={t} className="lh-lm-chip lh-mono">{t}</span>
                  ))}
                  {effectiveTools.length > 18 && (
                    <span className="lh-lm-chip lh-mono">+{effectiveTools.length - 18} more</span>
                  )}
                </div>
              </div>
            )
          })()}

          {/* ── Advanced Settings Section ──────────────────────────────────── */}
          {showAdvanced && (
            <div className="lh-lm-advanced">
              {/* Try mmap() */}
              <div className="lh-lm-row">
                <div className="lh-lm-label-wrap">
                  <span className="lh-lm-label">Try mmap()</span>
                  <HelpDot tip="Off = --load-mode none" />
                </div>
                <Switch
                  checked={draft.tryMmap}
                  onChange={v => patch('tryMmap', v)}
                  label="Try mmap()"
                />
              </div>

              {/* On-Demand Tensor Loading (--lazy-mode, e.g. Qwen4 SSD Engram) */}
              <div className="lh-lm-row">
                <div className="lh-lm-label-wrap">
                  <span className="lh-lm-label">On-Demand Tensor Loading</span>
                  <HelpDot tip="Reads per-layer embeddings (e.g. Qwen4 Engram) lazily from SSD (--lazy-mode on, requires mmap)" />
                </div>
                <select
                  className="lh-lm-select"
                  disabled={!draft.tryMmap}
                  value={draft.onDemandTensorLoading}
                  onChange={e => patch('onDemandTensorLoading', e.target.value as OnDemandTensorMode)}
                >
                  <option value="Auto">Auto</option>
                  <option value="Enabled">Enabled</option>
                  <option value="Disabled">Disabled</option>
                </select>
              </div>

              {/* Seed */}
              <div className="lh-lm-row">
                <div className="lh-lm-label-wrap">
                  <span className="lh-lm-label">Seed</span>
                  <HelpDot tip="Fixed RNG seed (--seed)" />
                  <input
                    type="checkbox"
                    className="lh-checkbox"
                    checked={draft.seedEnabled}
                    onChange={e => patch('seedEnabled', e.target.checked)}
                  />
                </div>
                {draft.seedEnabled ? (
                  <input
                    className="lh-lm-num lh-mono"
                    type="number"
                    value={draft.seed}
                    onChange={e => patch('seed', Number(e.target.value) || 0)}
                  />
                ) : (
                  <span className="lh-lm-auto">Random Seed</span>
                )}
              </div>

              {/* Number of Experts (MoE only) */}
              {draft.isMoe && (
                <div className="lh-lm-block">
                  <div className="lh-lm-row">
                    <div className="lh-lm-label-wrap">
                      <span className="lh-lm-label">Number of Experts</span>
                      <HelpDot tip={`Active experts per token (GGUF default: ${draft.defaultUsedExperts})`} />
                    </div>
                    <div className="lh-lm-ctrl">
                      <button
                        type="button"
                        className="lh-lm-reset"
                        title="Reset to GGUF default"
                        onClick={() => patch('numExperts', defaults.numExperts)}
                      >
                        <IconTrashOutlineRegular size={14} />
                      </button>
                      <input
                        className="lh-lm-num lh-mono"
                        type="number"
                        min={1}
                        max={Math.max(16, draft.maxExperts)}
                        value={draft.numExperts}
                        onChange={e => patch('numExperts', Math.max(1, Number(e.target.value) || draft.defaultUsedExperts))}
                      />
                    </div>
                  </div>
                  <input
                    className="lh-lm-slider"
                    type="range"
                    min={1}
                    max={Math.min(32, Math.max(16, draft.maxExperts || 16))}
                    step={1}
                    value={Math.min(32, draft.numExperts)}
                    style={sliderFillStyle(Math.min(32, draft.numExperts), 1, Math.min(32, Math.max(16, draft.maxExperts || 16)))}
                    onChange={e => patch('numExperts', Number(e.target.value))}
                  />
                </div>
              )}

              {/* Force MoE weights onto CPU layers (MoE only) */}
              {draft.isMoe && (
                <div
                  className={`lh-lm-block${draft.autoFit ? ' lh-row-disabled' : ''}`}
                  title={draft.autoFit ? 'Managed automatically by Auto Fit (--fit on)' : undefined}
                >
                  <div className="lh-lm-row">
                    <div className="lh-lm-label-wrap">
                      <span className="lh-lm-label">Number of layers for which to force MoE weights onto CPU</span>
                      <HelpDot tip={draft.autoFit ? 'Disabled while Auto Fit (--fit on) is enabled' : 'Keep MoE expert layers in system RAM (--n-cpu-moe)'} />
                      <span className="lh-lm-tag">Experimental</span>
                    </div>
                    <div className="lh-lm-ctrl">
                      <button
                        type="button"
                        className="lh-lm-reset"
                        disabled={draft.autoFit}
                        title="Reset to tested default"
                        onClick={() => patch('moeCpuLayers', defaults.moeCpuLayers)}
                      >
                        <IconTrashOutlineRegular size={14} />
                      </button>
                      <input
                        className={`lh-lm-num lh-mono${draft.autoFit ? ' lh-ctrl-disabled' : ''}`}
                        type="number"
                        disabled={draft.autoFit}
                        min={0}
                        max={draft.maxLayers}
                        value={draft.moeCpuLayers}
                        onChange={e => patch('moeCpuLayers', Math.max(0, Math.min(draft.maxLayers, Number(e.target.value) || 0)))}
                      />
                    </div>
                  </div>
                  <input
                    className="lh-lm-slider"
                    type="range"
                    disabled={draft.autoFit}
                    min={0}
                    max={draft.maxLayers}
                    step={1}
                    value={Math.min(draft.maxLayers, draft.moeCpuLayers)}
                    style={sliderFillStyle(Math.min(draft.maxLayers, draft.moeCpuLayers), 0, draft.maxLayers)}
                    onChange={e => patch('moeCpuLayers', Number(e.target.value))}
                  />
                </div>
              )}

              {/* MoE Expert Cache (MiB) — disabled per §5.4 */}
              <div className="lh-lm-row lh-row-disabled" title={UNSUPPORTED_TIP}>
                <div className="lh-lm-label-wrap">
                  <span className="lh-lm-label">MoE Expert Cache (MiB)</span>
                  <HelpDot tip={UNSUPPORTED_TIP} />
                  <span className="lh-lm-tag">Experimental</span>
                </div>
                <input
                  className="lh-lm-num lh-mono lh-ctrl-disabled"
                  type="number"
                  disabled
                  title={UNSUPPORTED_TIP}
                  value={0}
                  readOnly
                />
              </div>

              {/* Speculative Decoding — Draft Model disabled per §5.4 */}
              <div className="lh-lm-row">
                <div className="lh-lm-label-wrap">
                  <span className="lh-lm-label">Speculative Decoding</span>
                  <HelpDot tip="Draft model speculative decoding is out of scope in Phase 2" />
                </div>
                <select
                  className="lh-lm-select"
                  value="Off"
                  onChange={e => patch('speculativeDecoding', e.target.value as SpeculativeMode)}
                >
                  <option value="Off">Off</option>
                  <option value="Draft Model" disabled title={UNSUPPORTED_TIP}>
                    Draft Model (unsupported)
                  </option>
                </select>
              </div>

              {/* Chat Template */}
              <div className="lh-lm-block">
                <button
                  type="button"
                  className="lh-lm-row lh-lm-row-btn"
                  onClick={() => setChatTplOpen(v => !v)}
                >
                  <div className="lh-lm-label-wrap">
                    <span className="lh-lm-label">Chat Template</span>
                    <HelpDot tip="Custom Jinja template (--chat-template-file + --jinja)" />
                  </div>
                  <span className="lh-lm-chevron">
                    <IconChevronRightOutlineRegular
                      size={14}
                      className={chatTplOpen ? 'lh-model-chevron-open' : ''}
                    />
                  </span>
                </button>
                {chatTplOpen && (
                  <textarea
                    className="lh-lm-text-input lh-mono"
                    style={{ marginTop: 6 }}
                    rows={3}
                    placeholder="Leave blank to use GGUF embedded template"
                    value={draft.chatTemplate}
                    onChange={e => patch('chatTemplate', e.target.value)}
                  />
                )}
              </div>

              {/* Flash Attention (-fa) */}
              <div className="lh-lm-row">
                <div className="lh-lm-label-wrap">
                  <span className="lh-lm-label">Flash Attention</span>
                  <HelpDot tip="Enable Flash Attention (-fa on / -fa off)" />
                </div>
                <Switch
                  checked={draft.flashAttention}
                  onChange={v => patch('flashAttention', v)}
                  label="Flash Attention"
                />
              </div>

              {/* K Cache Quantization Type (-ctk) */}
              <div className="lh-lm-row">
                <div className="lh-lm-label-wrap">
                  <span className="lh-lm-label">K Cache Quantization Type</span>
                  <HelpDot tip="Key cache quant (-ctk)" />
                  <input
                    type="checkbox"
                    className="lh-checkbox"
                    checked={draft.kCacheQuantEnabled}
                    onChange={e => patch('kCacheQuantEnabled', e.target.checked)}
                  />
                  <span className="lh-lm-tag">Experimental</span>
                </div>
                <div className="lh-lm-ctrl">
                  <button
                    type="button"
                    className="lh-lm-reset"
                    title="Reset to tested default"
                    onClick={() => {
                      patch('kCacheQuantEnabled', defaults.kCacheQuantEnabled)
                      patch('kCacheQuant', defaults.kCacheQuant)
                    }}
                  >
                    <IconTrashOutlineRegular size={14} />
                  </button>
                  <select
                    className="lh-lm-select lh-mono"
                    disabled={!draft.kCacheQuantEnabled}
                    value={draft.kCacheQuant}
                    onChange={e => patch('kCacheQuant', e.target.value as KvCacheQuant)}
                  >
                    <option value="F16">F16</option>
                    <option value="Q8_0">Q8_0</option>
                    <option value="Q4_0">Q4_0</option>
                  </select>
                </div>
              </div>

              {/* V Cache Quantization Type (-ctv) */}
              <div className="lh-lm-row">
                <div className="lh-lm-label-wrap">
                  <span className="lh-lm-label">V Cache Quantization Type</span>
                  <HelpDot tip="Value cache quant (-ctv)" />
                  <input
                    type="checkbox"
                    className="lh-checkbox"
                    checked={draft.vCacheQuantEnabled}
                    onChange={e => patch('vCacheQuantEnabled', e.target.checked)}
                  />
                  <span className="lh-lm-tag">Experimental</span>
                </div>
                <div className="lh-lm-ctrl">
                  <button
                    type="button"
                    className="lh-lm-reset"
                    title="Reset to tested default"
                    onClick={() => {
                      patch('vCacheQuantEnabled', defaults.vCacheQuantEnabled)
                      patch('vCacheQuant', defaults.vCacheQuant)
                    }}
                  >
                    <IconTrashOutlineRegular size={14} />
                  </button>
                  <select
                    className="lh-lm-select lh-mono"
                    disabled={!draft.vCacheQuantEnabled}
                    value={draft.vCacheQuant}
                    onChange={e => patch('vCacheQuant', e.target.value as KvCacheQuant)}
                  >
                    <option value="F16">F16</option>
                    <option value="Q8_0">Q8_0</option>
                    <option value="Q4_0">Q4_0</option>
                  </select>
                </div>
              </div>

              <div className="lh-lm-kv-note">
                KV Cache Quantization is experimental. Flash Attention must be enabled for V cache quant. Reset to &quot;F16&quot; if unstable.
              </div>

              {/* llama.cpp Arguments Override */}
              <div className="lh-lm-block">
                <div className="lh-lm-row">
                  <div className="lh-lm-label-wrap">
                    <span className="lh-lm-label">llama.cpp Arguments Override</span>
                    <HelpDot tip="Appended last; --host, --port, and --models-* are rejected" />
                  </div>
                  <Switch
                    checked={draft.llamaArgsOverrideEnabled}
                    onChange={v => patch('llamaArgsOverrideEnabled', v)}
                    label="llama.cpp Arguments Override"
                  />
                </div>
                {draft.llamaArgsOverrideEnabled && (
                  <input
                    className="lh-lm-text-input lh-mono"
                    style={{ marginTop: 6 }}
                    type="text"
                    placeholder="Extra llama-server flags"
                    value={draft.llamaArgsOverride}
                    onChange={e => patch('llamaArgsOverride', e.target.value)}
                  />
                )}
              </div>
            </div>
          )}

          {/* Error log viewer inside modal when requested */}
          {showLog && logLines.length > 0 && (
            <pre className="lh-log-pre" style={{ marginTop: 10 }}>
              {logLines.join('\n')}
            </pre>
          )}
        </div>

        {/* Sticky Footer matching LM Studio (E6.2 - E6.5) */}
        <div className="lh-lm-footer">
          <div className="lh-lm-footer-left">
            <label className="lh-lm-remember">
              <input
                type="checkbox"
                className="lh-checkbox"
                checked={draft.rememberSettings}
                onChange={e => patch('rememberSettings', e.target.checked)}
              />
              <span>Remember settings for</span>
              <code className="lh-lm-slug lh-mono">{draft.slug}</code>
            </label>
            <div className="lh-lm-adv-toggle">
              <Switch
                checked={showAdvanced}
                onChange={setShowAdvanced}
                label="Show advanced settings"
              />
              <span>Show advanced settings</span>
              {!confirmReset ? (
                <button
                  type="button"
                  className="lh-link-btn"
                  onClick={() => setConfirmReset(true)}
                >
                  Reset all to tested defaults
                </button>
              ) : (
                <span className="lh-reset-confirm">
                  <span>Reset all?</span>
                  <button type="button" className="lh-mini-chip" onClick={() => { void handleResetAll() }}>
                    Confirm
                  </button>
                  <button type="button" className="lh-mini-chip" onClick={() => setConfirmReset(false)}>
                    Cancel
                  </button>
                </span>
              )}
            </div>
            {(submitting || isTargetLoading || statusNote || errorNote) && (
              <div className="lh-lm-status-line">
                {(submitting || isTargetLoading) && (
                  <span className="lh-save-notice">
                    Loading… {loadingSecs}s{engine.progress ? ` (${engine.progress})` : ''}
                  </span>
                )}
                {!submitting && !isTargetLoading && statusNote && (
                  <span className="lh-save-notice">{statusNote}</span>
                )}
                {errorNote && (
                  <span className="lh-err-notice">
                    {errorNote}{' '}
                    <button
                      type="button"
                      className="lh-link-btn"
                      onClick={() => {
                        if (!showLog && logLines.length === 0) {
                          void harnessBridge.getLogTail(30).then(setLogLines).catch(() => {})
                        }
                        setShowLog(v => !v)
                      }}
                    >
                      {showLog ? 'Hide log' : 'Show log'}
                    </button>
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="lh-lm-footer-right">
            <button
              type="button"
              className="lh-lm-btn-cancel"
              onClick={closeModelConfigModal}
            >
              Cancel
            </button>
            <button
              type="button"
              className="lh-btn-secondary"
              disabled={submitting || isTargetLoading}
              onClick={() => { void handleSaveOnly() }}
            >
              Save
            </button>
            <button
              type="button"
              className={`lh-lm-btn-load ${exceedsVramWarn ? 'lh-lm-btn-load-warn' : ''}`}
              disabled={submitting || isTargetLoading}
              title={exceedsVramWarn ? `Estimated VRAM (${mem.gpuGb.toFixed(2)} GB) exceeds 7.6 GB` : undefined}
              onClick={() => { void handleLoadOrReload() }}
            >
              <span>
                {submitting || isTargetLoading
                  ? `Loading… ${loadingSecs}s`
                  : isTargetLoaded
                    ? 'Save & Reload'
                    : 'Load Model'}
              </span>
              {exceedsVramWarn && !submitting && !isTargetLoading && (
                <span className="lh-lm-warn-tag">VRAM &gt; 7.6 GB</span>
              )}
              <span className="lh-lm-kbd">Ctrl + Enter</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
