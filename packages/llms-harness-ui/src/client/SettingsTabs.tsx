/**
 * 3 Native DSH `⚙` Settings Tabs (Phase 3B-2, §5.5):
 * 1. `llms-system-prompts`   (order: 25) — Role Persona, Vault Rules, Compute Rules & Live Full-Prompt Inspector
 * 2. `llms-tool-definitions` (order: 26) — Per-Role Tool Policy Toggles (Gemma Hard-Locked Read-Only), Schema & Safe Description Editor
 * 3. `llms-discord`          (order: 27) — Remote Mode & 4-Bot Status, Channel Mapping & Alerts, Engine Binary & Keep-Awake
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  discordStatusStore,
  fetchHarnessJson,
  toggleDiscordRemoteMode,
  useDiscordStatus,
  useHostConfigs,
  type DiscordStatusClient,
} from './engine-client.ts'
import { DiscordOutlineIcon } from './DiscordToggle.tsx'

export { DiscordOutlineIcon }

/* ── Crisp 16×16 1px Stroke Outline Icons matching DSH native settings icons ── */

export function PromptTabIcon({ size = 16 }: { size?: number; active?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect x="2.2" y="1.8" width="11.6" height="12.4" rx="2" stroke="currentColor" strokeWidth="1" />
      <path d="M5 5.4H11M5 8.1H11M5 10.8H8.6" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
    </svg>
  )
}

export function ToolsTabIcon({ size = 16 }: { size?: number; active?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M2.5 4.5H13.5M2.5 8H13.5M2.5 11.5H13.5" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
      <circle cx="5.5" cy="4.5" r="1.4" fill="#060608" stroke="currentColor" strokeWidth="1" />
      <circle cx="10.5" cy="8" r="1.4" fill="#060608" stroke="currentColor" strokeWidth="1" />
      <circle cx="6.5" cy="11.5" r="1.4" fill="#060608" stroke="currentColor" strokeWidth="1" />
    </svg>
  )
}

export function DiscordTabIcon({ size = 16 }: { size?: number; active?: boolean }) {
  return <DiscordOutlineIcon size={size} />
}

function LockSmallIcon({ size = 12 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect x="3.2" y="7.2" width="9.6" height="6.8" rx="1.6" stroke="currentColor" strokeWidth="1.2" />
      <path d="M5.4 7.2V5.1C5.4 3.6 6.5 2.4 8 2.4C9.5 2.4 10.6 3.6 10.6 5.1V7.2" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  )
}

function estimateTokens(text: string): number {
  const trimmed = text.trim()
  if (!trimmed) return 0
  return Math.ceil(trimmed.length / 3.6)
}

function SettingsSwitch({
  checked,
  disabled,
  onChange,
  label,
  title,
}: {
  checked: boolean
  disabled?: boolean
  onChange: (next: boolean) => void
  label: string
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
      onClick={() => {
        if (!disabled) onChange(!checked)
      }}
    >
      <span className="lh-switch-thumb" />
    </button>
  )
}

/* ── Shared Role Scope Selector Hook ──────────────────────────────────────── */

type PromptScope = 'planner' | 'assistant' | 'coder' | 'casual'

function useSlotLabels() {
  const hostConfigs = useHostConfigs()
  return useMemo(() => {
    const c1 = hostConfigs.configs['m/1']
    const c2 = hostConfigs.configs['m/2']
    const c3 = hostConfigs.configs['m/3']
    return {
      planner: c1?.displayName || 'Qwen4-35B-A3B',
      plannerShort: c1?.shortName || 'Qwen4',
      assistant: c2?.displayName || 'Gemma4-26B-A4B',
      assistantShort: c2?.shortName || 'Gemma',
      coder: c3?.displayName || 'Qwen3.8-27B',
      coderShort: c3?.shortName || 'Qwen3.8',
    }
  }, [hostConfigs.configs])
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 1. System Prompts Settings Tab (`llms-system-prompts`, order: 25)
 * ═══════════════════════════════════════════════════════════════════════════ */

interface PersonasFileClient {
  version: number
  note: string
  personas: Record<'planner' | 'coder' | 'assistant', string>
  vaultRules: Record<'planner' | 'coder' | 'assistant', string>
  computeRules: Record<'planner' | 'coder' | 'assistant', string>
  casualOverlay: string
}

interface PromptInspectSnapshot {
  modelId: string
  systemText: string
  tokenEstimate: number
  capturedAt: number
  sessionId?: string
  casual: boolean
  toolCount: number
}

export function SystemPromptsSettingsTab(_props: { close?: () => void }) {
  const labels = useSlotLabels()
  const [scope, setScope] = useState<PromptScope>('planner')
  const [data, setData] = useState<PersonasFileClient | null>(null)
  const [placeholders, setPlaceholders] = useState<Record<string, string>>({})
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)

  const [inspectModel, setInspectModel] = useState<'1' | '2' | '3'>('1')
  const [inspectSnap, setInspectSnap] = useState<PromptInspectSnapshot | null>(null)
  const [inspectLoading, setInspectLoading] = useState(false)
  const [copiedInspect, setCopiedInspect] = useState(false)

  const activeModelId: '1' | '2' | '3' =
    scope === 'assistant' ? '2' : scope === 'coder' ? '3' : '1'

  const loadPrompts = useCallback(async () => {
    try {
      const res = await fetchHarnessJson<{
        data: PersonasFileClient
        placeholders: Record<string, string>
      }>(`/prompts?model=${activeModelId}`)
      setData(res.data)
      setPlaceholders(res.placeholders ?? {})
      setDirty(false)
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : String(err))
    }
  }, [activeModelId])

  const loadInspect = useCallback(async (modelId: '1' | '2' | '3') => {
    setInspectLoading(true)
    try {
      const res = await fetchHarnessJson<{ snapshot: PromptInspectSnapshot | null }>(
        `/prompts/inspect?model=${modelId}`,
      )
      setInspectSnap(res.snapshot ?? null)
    } catch {
      setInspectSnap(null)
    } finally {
      setInspectLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadPrompts()
  }, [loadPrompts])

  useEffect(() => {
    if (scope !== 'casual') {
      setInspectModel(activeModelId)
    }
  }, [scope, activeModelId])

  useEffect(() => {
    void loadInspect(inspectModel)
  }, [inspectModel, loadInspect])

  const handleSave = async () => {
    if (!data || saving) return
    setSaving(true)
    setFeedback(null)
    try {
      const res = await fetchHarnessJson<{ ok: boolean; data: PersonasFileClient }>('/prompts', {
        method: 'PUT',
        body: JSON.stringify(data),
      })
      setData(res.data)
      setDirty(false)
      setFeedback('Saved — takes effect on the next request.')
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : String(err))
    } finally {
      setSaving(false)
    }
  }

  const handleResetScope = async () => {
    setSaving(true)
    setFeedback(null)
    try {
      const res = await fetchHarnessJson<{ ok: boolean; data: PersonasFileClient }>('/prompts/reset', {
        method: 'POST',
        body: JSON.stringify({ role: scope }),
      })
      setData(res.data)
      setDirty(false)
      setFeedback(`Reset ${scope === 'casual' ? 'No Workspace' : scope} prompts to defaults.`)
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : String(err))
    } finally {
      setSaving(false)
    }
  }

  const scopePills: Array<{ id: PromptScope; label: string }> = [
    { id: 'planner', label: `m/1 ${labels.planner}` },
    { id: 'assistant', label: `m/2 ${labels.assistant}` },
    { id: 'coder', label: `m/3 ${labels.coder}` },
    { id: 'casual', label: 'No Workspace' },
  ]

  const roleKey = scope === 'casual' ? null : scope

  return (
    <div className="lh-settings-section">
      <div className="lh-settings-head">
        <div>
          <h2 className="lh-settings-title">System Prompts</h2>
          <p className="lh-settings-desc">
            Edit Zone-A role personas, vault rules, and compute rules stored in <code>~/.dsh/llms-harness/personas.json</code>. Placeholders interpolate dynamically from your configured slot names.
          </p>
        </div>
        <div className="lh-settings-actions">
          <button
            type="button"
            className="lh-btn-secondary lh-btn-sm"
            disabled={saving}
            onClick={() => { void handleResetScope() }}
          >
            Reset to Default
          </button>
          <button
            type="button"
            className="lh-btn-primary lh-btn-sm"
            disabled={!dirty || saving}
            onClick={() => { void handleSave() }}
          >
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </div>

      {/* Role/Mode Selector Pills */}
      <div className="lh-settings-pills" role="tablist" aria-label="Prompt Role Scope">
        {scopePills.map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={scope === p.id}
            className={`lh-settings-pill ${scope === p.id ? 'lh-settings-pill-active' : ''}`}
            onClick={() => {
              setScope(p.id)
              setFeedback(null)
            }}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Live Placeholder Reference Chips */}
      <div className="lh-placeholder-bar">
        <span className="lh-muted" style={{ fontSize: 11.5 }}>Live placeholders:</span>
        {Object.entries(placeholders).map(([k, v]) => (
          <span
            key={k}
            className="lh-mini-chip lh-mono"
            title={`Resolves to "${v}"`}
          >
            {`{{${k}}}`} → {v}
          </span>
        ))}
      </div>

      {feedback && <div className="lh-settings-feedback">{feedback}</div>}

      {!data ? (
        <div className="lh-empty-note">Loading prompts…</div>
      ) : roleKey ? (
        <div className="lh-card-stack">
          {/* Card 1: Role Persona */}
          <div className="lh-settings-card">
            <div className="lh-card-head-row">
              <div>
                <div className="lh-card-title">Role Persona</div>
                <div className="lh-muted" style={{ fontSize: 11.5 }}>
                  Zone-A identity and behavioral guidelines (order 10150).
                </div>
              </div>
              <span className="lh-mini-chip lh-mono">
                ~{estimateTokens(data.personas[roleKey])} tok
              </span>
            </div>
            <textarea
              className="lh-settings-textarea lh-mono"
              rows={8}
              value={data.personas[roleKey]}
              onChange={(e) => {
                const v = e.target.value
                setData((prev) =>
                  prev ? { ...prev, personas: { ...prev.personas, [roleKey]: v } } : prev,
                )
                setDirty(true)
              }}
            />
          </div>

          {/* Card 2: Vault & Schedule Rules */}
          <div className="lh-settings-card">
            <div className="lh-card-head-row">
              <div>
                <div className="lh-card-title">Vault &amp; Schedule Rules</div>
                <div className="lh-muted" style={{ fontSize: 11.5 }}>
                  Zone-A Vault library instructions, naming rules, and Always-Remember routing (order 10142).
                </div>
              </div>
              <span className="lh-mini-chip lh-mono">
                ~{estimateTokens(data.vaultRules[roleKey])} tok
              </span>
            </div>
            <textarea
              className="lh-settings-textarea lh-mono"
              rows={6}
              value={data.vaultRules[roleKey]}
              onChange={(e) => {
                const v = e.target.value
                setData((prev) =>
                  prev ? { ...prev, vaultRules: { ...prev.vaultRules, [roleKey]: v } } : prev,
                )
                setDirty(true)
              }}
            />
          </div>

          {/* Card 3: Compute / GPU Task Rules */}
          <div className="lh-settings-card">
            <div className="lh-card-head-row">
              <div>
                <div className="lh-card-title">Compute / GPU Task Rules</div>
                <div className="lh-muted" style={{ fontSize: 11.5 }}>
                  {roleKey === 'assistant'
                    ? 'Empty by default for Assistant (read-only; never runs GPU jobs or coding tools).'
                    : 'Zone-A rules for run_gpu_job, visual verification, and Discord reporting in workspace sessions (order 10148).'}
                </div>
              </div>
              <span className="lh-mini-chip lh-mono">
                ~{estimateTokens(data.computeRules[roleKey])} tok
              </span>
            </div>
            <textarea
              className="lh-settings-textarea lh-mono"
              rows={4}
              value={data.computeRules[roleKey]}
              placeholder="(none)"
              onChange={(e) => {
                const v = e.target.value
                setData((prev) =>
                  prev ? { ...prev, computeRules: { ...prev.computeRules, [roleKey]: v } } : prev,
                )
                setDirty(true)
              }}
            />
          </div>
        </div>
      ) : (
        <div className="lh-settings-card">
          <div className="lh-card-head-row">
            <div>
              <div className="lh-card-title">No Workspace Overlay Line</div>
              <div className="lh-muted" style={{ fontSize: 11.5 }}>
                Appended to the role persona whenever chatting in workspace-free No Workspace mode.
              </div>
            </div>
            <span className="lh-mini-chip lh-mono">
              ~{estimateTokens(data.casualOverlay)} tok
            </span>
          </div>
          <textarea
            className="lh-settings-textarea lh-mono"
            rows={4}
            value={data.casualOverlay}
            onChange={(e) => {
              const v = e.target.value
              setData((prev) => (prev ? { ...prev, casualOverlay: v } : prev))
              setDirty(true)
            }}
          />
        </div>
      )}

      {/* Live Full-Prompt Inspector */}
      <div className="lh-settings-card" style={{ marginTop: 14 }}>
        <div className="lh-card-head-row">
          <div>
            <div className="lh-card-title">Live Full-Prompt Inspector</div>
            <div className="lh-muted" style={{ fontSize: 11.5 }}>
              Exact final system prompt bytes captured by <code>HarnessProxy</code> on the most recent request.
            </div>
          </div>
          <div className="lh-list-meta">
            <select
              className="lh-select lh-input-xs"
              value={inspectModel}
              onChange={(e) => setInspectModel(e.target.value as '1' | '2' | '3')}
            >
              <option value="1">m/1 {labels.plannerShort}</option>
              <option value="2">m/2 {labels.assistantShort}</option>
              <option value="3">m/3 {labels.coderShort}</option>
            </select>
            <button
              type="button"
              className="lh-btn-secondary lh-btn-sm"
              disabled={inspectLoading}
              onClick={() => { void loadInspect(inspectModel) }}
            >
              {inspectLoading ? 'Loading…' : 'Refresh'}
            </button>
            <button
              type="button"
              className="lh-btn-secondary lh-btn-sm"
              disabled={!inspectSnap?.systemText}
              onClick={() => {
                if (!inspectSnap?.systemText) return
                void navigator.clipboard?.writeText(inspectSnap.systemText).then(() => {
                  setCopiedInspect(true)
                  setTimeout(() => setCopiedInspect(false), 1800)
                }).catch(() => {})
              }}
            >
              {copiedInspect ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>

        {inspectSnap ? (
          <>
            <div className="lh-placeholder-bar" style={{ marginBottom: 8 }}>
              <span className="lh-mini-chip lh-mono">~{inspectSnap.tokenEstimate} tokens</span>
              <span className="lh-mini-chip lh-mono">{inspectSnap.toolCount} tools attached</span>
              <span className="lh-mini-chip lh-mono">{inspectSnap.casual ? 'No Workspace' : 'Workspace'}</span>
              <span className="lh-muted lh-mono" style={{ fontSize: 11 }}>
                Captured {new Date(inspectSnap.capturedAt).toLocaleTimeString()}
              </span>
            </div>
            <pre className="lh-prompt-inspect-pre lh-mono">{inspectSnap.systemText}</pre>
          </>
        ) : (
          <div className="lh-empty-note">
            No request captured yet for m/{inspectModel} during this DSH run. Send a message with this model and click Refresh to inspect the exact Zone-A bytes.
          </div>
        )}
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 2. Tool Definitions Settings Tab (`llms-tool-definitions`, order: 26)
 * ═══════════════════════════════════════════════════════════════════════════ */

interface ToolCatalogItem {
  name: string
  description: string
  parameters: Record<string, unknown> | null
  tokenEstimate: number
  enabledByScope: Record<PromptScope, boolean>
  defaultByScope: Record<PromptScope, boolean>
  hardLockedOff: Record<PromptScope, boolean>
  override: {
    description?: string
    paramDescriptions?: Record<string, string>
  } | null
}

export function ToolDefinitionsSettingsTab(_props: { close?: () => void }) {
  const labels = useSlotLabels()
  const [scope, setScope] = useState<PromptScope>('planner')
  const [tools, setTools] = useState<ToolCatalogItem[]>([])
  const [filter, setFilter] = useState('')
  const [expandedTool, setExpandedTool] = useState<string | null>(null)
  const [draftDesc, setDraftDesc] = useState('')
  const [draftParams, setDraftParams] = useState<Record<string, string>>({})
  const [busyTool, setBusyTool] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const loadCatalog = useCallback(async () => {
    try {
      const res = await fetchHarnessJson<{ tools: ToolCatalogItem[] }>('/tools/catalog')
      setTools(res.tools ?? [])
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : String(err))
    }
  }, [])

  useEffect(() => {
    void loadCatalog()
  }, [loadCatalog])

  const openEditorFor = (item: ToolCatalogItem) => {
    if (expandedTool === item.name) {
      setExpandedTool(null)
      return
    }
    setExpandedTool(item.name)
    setDraftDesc(item.override?.description ?? item.description ?? '')
    const propsObj = (item.parameters?.properties ?? {}) as Record<string, { description?: string }>
    const initParams: Record<string, string> = {}
    for (const [pk, pv] of Object.entries(propsObj)) {
      initParams[pk] = item.override?.paramDescriptions?.[pk] ?? (typeof pv?.description === 'string' ? pv.description : '')
    }
    setDraftParams(initParams)
  }

  const handleToggleTool = async (item: ToolCatalogItem, nextEnabled: boolean) => {
    if (item.hardLockedOff[scope]) return
    setBusyTool(item.name)
    setFeedback(null)
    try {
      await fetchHarnessJson('/tools/policy', {
        method: 'PUT',
        body: JSON.stringify({ scope, toolName: item.name, enabled: nextEnabled }),
      })
      await loadCatalog()
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : String(err))
    } finally {
      setBusyTool(null)
    }
  }

  const handleResetScope = async () => {
    setFeedback(null)
    try {
      await fetchHarnessJson('/tools/policy/reset', {
        method: 'POST',
        body: JSON.stringify({ scope }),
      })
      await loadCatalog()
      setFeedback(`Reset ${scope === 'casual' ? 'No Workspace' : scope} tool policy to defaults.`)
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : String(err))
    }
  }

  const handleSaveOverride = async (item: ToolCatalogItem) => {
    setBusyTool(item.name)
    setFeedback(null)
    try {
      const propsObj = (item.parameters?.properties ?? {}) as Record<string, { description?: string }>
      const changedParams: Record<string, string> = {}
      for (const [pk, val] of Object.entries(draftParams)) {
        const orig = typeof propsObj[pk]?.description === 'string' ? propsObj[pk].description : ''
        if (val.trim() && val.trim() !== orig.trim()) {
          changedParams[pk] = val.trim()
        }
      }
      const nextDesc =
        draftDesc.trim() && draftDesc.trim() !== item.description.trim()
          ? draftDesc.trim()
          : undefined
      const overridePayload =
        nextDesc || Object.keys(changedParams).length > 0
          ? {
              ...(nextDesc ? { description: nextDesc } : {}),
              ...(Object.keys(changedParams).length > 0 ? { paramDescriptions: changedParams } : {}),
            }
          : null

      await fetchHarnessJson('/tools/override', {
        method: 'PUT',
        body: JSON.stringify({ toolName: item.name, override: overridePayload }),
      })
      await loadCatalog()
      setFeedback(`Saved description override for "${item.name}".`)
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : String(err))
    } finally {
      setBusyTool(null)
    }
  }

  const handleResetOverride = async (item: ToolCatalogItem) => {
    setBusyTool(item.name)
    setFeedback(null)
    try {
      await fetchHarnessJson('/tools/override', {
        method: 'PUT',
        body: JSON.stringify({ toolName: item.name, override: null }),
      })
      await loadCatalog()
      setDraftDesc(item.description)
      setFeedback(`Cleared custom description override for "${item.name}".`)
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : String(err))
    } finally {
      setBusyTool(null)
    }
  }

  const filteredTools = useMemo(() => {
    const q = filter.trim().toLowerCase()
    const list = q
      ? tools.filter(
          (t) =>
            t.name.toLowerCase().includes(q) ||
            (t.description || '').toLowerCase().includes(q),
        )
      : tools
    // Show enabled tools first, then unlocked off, then hard-locked off
    return [...list].sort((a, b) => {
      const rank = (t: ToolCatalogItem) =>
        t.enabledByScope[scope] ? 0 : t.hardLockedOff[scope] ? 2 : 1
      return rank(a) - rank(b) || a.name.localeCompare(b.name)
    })
  }, [tools, filter, scope])

  const activeStats = useMemo(() => {
    let count = 0
    let tok = 0
    for (const t of tools) {
      if (t.enabledByScope[scope]) {
        count += 1
        tok += t.tokenEstimate
      }
    }
    return { count, tok }
  }, [tools, scope])

  const scopePills: Array<{ id: PromptScope; label: string }> = [
    { id: 'planner', label: `m/1 ${labels.plannerShort}` },
    { id: 'assistant', label: `m/2 ${labels.assistantShort}` },
    { id: 'coder', label: `m/3 ${labels.coderShort}` },
    { id: 'casual', label: 'No Workspace' },
  ]

  return (
    <div className="lh-settings-section">
      <div className="lh-settings-head">
        <div>
          <h2 className="lh-settings-title">Tool Definitions</h2>
          <p className="lh-settings-desc">
            Control per-role tool exposure (synced immediately to DSH &amp; proxy) and customize tool descriptions without breaking parameter schemas. Coding/shell/GPU tools are hard-locked OFF for Assistant and No Workspace.
          </p>
        </div>
        <div className="lh-settings-actions">
          <span className="lh-mini-chip lh-mono">
            {activeStats.count} active · ~{activeStats.tok} tok
          </span>
          <button
            type="button"
            className="lh-btn-secondary lh-btn-sm"
            onClick={() => { void handleResetScope() }}
          >
            Reset to Role Defaults
          </button>
        </div>
      </div>

      <div className="lh-settings-toolbar">
        <div className="lh-settings-pills" role="tablist" aria-label="Tool Role Scope">
          {scopePills.map((p) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={scope === p.id}
              className={`lh-settings-pill ${scope === p.id ? 'lh-settings-pill-active' : ''}`}
              onClick={() => setScope(p.id)}
            >
              {p.label}
            </button>
          ))}
        </div>

        <input
          className="lh-input lh-input-sm"
          style={{ width: 210 }}
          placeholder="Filter tools…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      </div>

      {feedback && <div className="lh-settings-feedback">{feedback}</div>}

      <div className="lh-tool-def-list">
        {filteredTools.map((item) => {
          const isEnabled = item.enabledByScope[scope]
          const isLocked = item.hardLockedOff[scope]
          const isOpen = expandedTool === item.name
          const propsObj = (item.parameters?.properties ?? {}) as Record<
            string,
            { type?: string; description?: string }
          >
          const paramKeys = Object.keys(propsObj)

          return (
            <div
              key={item.name}
              className={`lh-tool-def-row ${isLocked ? 'lh-tool-def-row-locked' : ''}`}
            >
              <div className="lh-tool-def-head">
                <button
                  type="button"
                  className="lh-tool-def-expand"
                  onClick={() => openEditorFor(item)}
                  aria-expanded={isOpen}
                >
                  <span className="lh-tool-def-caret">{isOpen ? '▾' : '▸'}</span>
                  <span className="lh-mono lh-tool-def-name">{item.name}</span>
                  {item.override && <span className="lh-mini-chip">Customized</span>}
                  {isLocked && (
                    <span
                      className="lh-lock-badge"
                      title="Hard-locked read-only for Assistant / No Workspace"
                    >
                      <LockSmallIcon size={11} />
                      <span>Read-Only Lock</span>
                    </span>
                  )}
                </button>

                <div className="lh-list-meta">
                  <span className="lh-muted lh-mono" style={{ fontSize: 11 }}>
                    ~{item.tokenEstimate} tok
                  </span>
                  <SettingsSwitch
                    checked={isEnabled}
                    disabled={isLocked || busyTool === item.name}
                    title={
                      isLocked
                        ? 'Hard-locked read-only for Assistant / No Workspace'
                        : isEnabled
                          ? `Disable ${item.name} for ${scope}`
                          : `Enable ${item.name} for ${scope}`
                    }
                    label={`Toggle ${item.name}`}
                    onChange={(next) => { void handleToggleTool(item, next) }}
                  />
                </div>
              </div>

              {isOpen && (
                <div className="lh-tool-def-body">
                  <div className="lh-tool-def-field">
                    <label className="lh-meta-label">Description Override (Safe — Schema Locked)</label>
                    <textarea
                      className="lh-settings-textarea lh-mono"
                      rows={3}
                      value={draftDesc}
                      placeholder={item.description || 'No runtime description observed yet.'}
                      onChange={(e) => setDraftDesc(e.target.value)}
                    />
                  </div>

                  {paramKeys.length > 0 && (
                    <div className="lh-tool-def-params">
                      <div className="lh-meta-label">Parameter Descriptions (Names &amp; Types Locked)</div>
                      {paramKeys.map((pk) => (
                        <div key={pk} className="lh-tool-param-row">
                          <span className="lh-mono lh-tool-param-key">
                            {pk}
                            <span className="lh-muted">
                              {propsObj[pk]?.type ? `: ${propsObj[pk].type}` : ''}
                            </span>
                          </span>
                          <input
                            className="lh-input"
                            style={{ flex: 1 }}
                            value={draftParams[pk] ?? ''}
                            placeholder="Parameter description…"
                            onChange={(e) =>
                              setDraftParams((prev) => ({ ...prev, [pk]: e.target.value }))
                            }
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="lh-settings-actions" style={{ justifyContent: 'flex-start' }}>
                    <button
                      type="button"
                      className="lh-btn-primary lh-btn-sm"
                      disabled={busyTool === item.name}
                      onClick={() => { void handleSaveOverride(item) }}
                    >
                      Save Override
                    </button>
                    {item.override && (
                      <button
                        type="button"
                        className="lh-btn-secondary lh-btn-sm"
                        disabled={busyTool === item.name}
                        onClick={() => { void handleResetOverride(item) }}
                      >
                        Reset Override
                      </button>
                    )}
                  </div>

                  <div className="lh-tool-def-field">
                    <div className="lh-meta-label">Read-Only Parameter JSON Schema</div>
                    <pre className="lh-schema-pre lh-mono">
                      {item.parameters
                        ? JSON.stringify(item.parameters, null, 2)
                        : '// Schema populates automatically once a session exposes this tool to HarnessProxy.'}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 3. Discord & Engine Settings Tab (`llms-discord`, order: 27)
 * ═══════════════════════════════════════════════════════════════════════════ */

interface EngineConfigClient {
  routerPort: number
  proxyPort: number
  llamaServerBin: string
  debugBodies: boolean
  autoKeepAwakeOnWork: boolean
}

export function DiscordSettingsTab(_props: { close?: () => void }) {
  const labels = useSlotLabels()
  const liveDiscord = useDiscordStatus()
  const [discord, setDiscord] = useState<DiscordStatusClient | null>(liveDiscord)
  const [engineCfg, setEngineCfg] = useState<EngineConfigClient | null>(null)
  const [binInput, setBinInput] = useState('')
  const [verifyResult, setVerifyResult] = useState<{
    ok: boolean
    version: string
    supportsQwen4Lazy: boolean
    error?: string
  } | null>(null)
  const [verifying, setVerifying] = useState(false)
  const [remoteBusy, setRemoteBusy] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [alertFeedback, setAlertFeedback] = useState<string | null>(null)

  useEffect(() => {
    setDiscord(liveDiscord)
  }, [liveDiscord])

  const loadAll = useCallback(async () => {
    try {
      const [dRes, eRes] = await Promise.all([
        fetchHarnessJson<DiscordStatusClient>('/discord/status'),
        fetchHarnessJson<EngineConfigClient>('/engine-config'),
      ])
      discordStatusStore.set(dRes)
      setDiscord(dRes)
      setEngineCfg(eRes)
      setBinInput(eRes.llamaServerBin)
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : String(err))
    }
  }, [])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  const handleToggleRemoteMode = async (enabled: boolean) => {
    setRemoteBusy(true)
    setFeedback(null)
    try {
      const updated = await toggleDiscordRemoteMode(enabled)
      setDiscord(updated)
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : String(err))
    } finally {
      setRemoteBusy(false)
    }
  }

  const handleUpdateDiscordSettings = async (patch: Record<string, unknown>) => {
    setFeedback(null)
    try {
      const res = await fetchHarnessJson<{ ok: boolean; status: DiscordStatusClient }>(
        '/discord/settings',
        { method: 'PUT', body: JSON.stringify(patch) },
      )
      discordStatusStore.set(res.status)
      setDiscord(res.status)
      setFeedback('Discord settings saved.')
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : String(err))
    }
  }

  const handleSendTestAlert = async () => {
    setAlertFeedback('Sending test alert via Harness → #announcements…')
    try {
      const res = await fetchHarnessJson<{ ok: boolean; error?: string }>('/discord/test-alert', {
        method: 'POST',
        body: JSON.stringify({}),
      })
      setAlertFeedback(res.ok ? 'Test alert delivered to #announcements!' : (res.error || 'Failed'))
    } catch (err) {
      setAlertFeedback(err instanceof Error ? err.message : String(err))
    }
  }

  const handleVerifyBin = async () => {
    setVerifying(true)
    setVerifyResult(null)
    try {
      const res = await fetchHarnessJson<{
        ok: boolean
        version: string
        supportsQwen4Lazy: boolean
        error?: string
      }>('/engine/verify-bin', {
        method: 'POST',
        body: JSON.stringify({ binPath: binInput }),
      })
      setVerifyResult(res)
    } catch (err) {
      setVerifyResult({
        ok: false,
        version: '',
        supportsQwen4Lazy: false,
        error: err instanceof Error ? err.message : String(err),
      })
    } finally {
      setVerifying(false)
    }
  }

  const handleSaveEngineConfig = async (patch: Partial<EngineConfigClient>) => {
    setFeedback(null)
    try {
      const res = await fetchHarnessJson<{ ok: boolean; config: EngineConfigClient }>(
        '/engine-config',
        { method: 'PUT', body: JSON.stringify(patch) },
      )
      setEngineCfg(res.config)
      setBinInput(res.config.llamaServerBin)
      setFeedback('Engine settings saved.')
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : String(err))
    }
  }

  const botRows = [
    { key: 'harness', name: 'Harness', role: 'Control & Alerts', status: discord?.bots.harness.status ?? 'offline', error: discord?.bots.harness.error },
    { key: 'assistant', name: labels.assistant, role: '#gemma-chat 2-way', status: discord?.bots.assistant.status ?? 'offline', error: discord?.bots.assistant.error },
    { key: 'planner', name: labels.planner, role: 'Presence & 1-way', status: discord?.bots.planner.status ?? 'offline', error: discord?.bots.planner.error },
    { key: 'builder', name: labels.coder, role: 'Presence & 1-way', status: discord?.bots.builder.status ?? 'offline', error: discord?.bots.builder.error },
  ]
  const botErrors = botRows.filter((b) => Boolean(b.error))

  return (
    <div className="lh-settings-section">
      <div className="lh-settings-head">
        <div>
          <h2 className="lh-settings-title">Discord &amp; Engine</h2>
          <p className="lh-settings-desc">
            Manage on-demand 4-bot Remote Mode, channel alert rules, <code>llama-server</code> binary verification, and OS keep-awake behavior. Tokens remain strictly in host-side <code>~/.dsh/llms-harness/discord.json</code> (chmod 600).
          </p>
        </div>
      </div>

      {feedback && <div className="lh-settings-feedback">{feedback}</div>}

      <div className="lh-card-stack">
        {/* Section 1: Remote Mode & 4-Bot Status */}
        <div className="lh-settings-card">
          <div className="lh-card-head-row">
            <div>
              <div className="lh-card-title">Remote Mode &amp; 4-Bot Status</div>
              <div className="lh-muted" style={{ fontSize: 11.5 }}>
                Default OFF when you are at the PC (zero WebSocket traffic). Auto-restores ON after unexpected crashes.
              </div>
            </div>
            <div className="lh-list-meta">
              <span className={`lh-bot-pill lh-bot-${discord?.remoteMode ?? 'off'}`}>
                {discord?.remoteMode === 'on'
                  ? 'LIVE'
                  : discord?.remoteMode === 'connecting'
                    ? 'Connecting…'
                    : discord?.configured
                      ? 'OFF (Local)'
                      : 'Not Configured'}
              </span>
              <SettingsSwitch
                checked={discord?.remoteMode === 'on' || discord?.remoteMode === 'connecting'}
                disabled={!discord?.configured || remoteBusy}
                label="Toggle Discord Remote Mode"
                title={
                  discord?.configured
                    ? 'Connect or disconnect Discord Remote Mode'
                    : 'Missing ~/.dsh/llms-harness/discord.json'
                }
                onChange={(next) => { void handleToggleRemoteMode(next) }}
              />
            </div>
          </div>

          <div className="lh-bot-status-grid">
            {botRows.map((b) => (
              <div key={b.key} className="lh-bot-status-item" title={b.error || undefined}>
                <div className="lh-bot-status-meta">
                  <span className="lh-bot-status-name">{b.name}</span>
                  <span className="lh-bot-status-sub">{b.role}</span>
                </div>
                <span className={`lh-bot-pill lh-bot-${b.status}`}>{b.status}</span>
              </div>
            ))}
          </div>
          {botErrors.length > 0 && (
            <div className="lh-verify-result lh-verify-err" style={{ marginTop: 8 }}>
              {botErrors.map((b) => (
                <div key={b.key}>
                  <strong>{b.name}:</strong> {b.error}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Section 2: Channel Mapping & Alerts */}
        <div className="lh-settings-card">
          <div className="lh-card-head-row">
            <div>
              <div className="lh-card-title">Channel Mapping &amp; Alerts</div>
              <div className="lh-muted" style={{ fontSize: 11.5 }}>
                Read-only channel IDs from <code>discord.json</code> (zero bot tokens exposed to browser).
              </div>
            </div>
            <button
              type="button"
              className="lh-btn-secondary lh-btn-sm"
              disabled={!discord?.configured}
              onClick={() => { void handleSendTestAlert() }}
            >
              Send Test Alert
            </button>
          </div>

          {alertFeedback && <div className="lh-settings-feedback" style={{ marginBottom: 8 }}>{alertFeedback}</div>}

          <div className="lh-channel-grid lh-mono">
            <div><span className="lh-muted">#general</span> <span>{discord?.channels.general || '—'}</span></div>
            <div><span className="lh-muted">#announcements</span> <span>{discord?.channels.announcements || '—'}</span></div>
            <div><span className="lh-muted">#live-session</span> <span>{discord?.channels.liveSession || '—'}</span></div>
            <div><span className="lh-muted">#gemma-chat</span> <span>{discord?.channels.gemmaChat || '—'}</span></div>
            <div><span className="lh-muted">#completed</span> <span>{discord?.channels.completed || '—'}</span></div>
          </div>

          {discord && (
            <div className="lh-settings-form-rows">
              <div className="lh-settings-row">
                <div>
                  <div className="lh-settings-row-label">Scheduled reminders → #announcements</div>
                  <div className="lh-muted" style={{ fontSize: 11.5 }}>
                    Independent of Remote Mode — works even when DSH is closed via systemd timer.
                  </div>
                </div>
                <SettingsSwitch
                  checked={discord.state.remindersToDiscord}
                  label="Scheduled reminders to Discord"
                  onChange={(next) => { void handleUpdateDiscordSettings({ remindersToDiscord: next }) }}
                />
              </div>

              <div className="lh-settings-row">
                <div>
                  <div className="lh-settings-row-label">Auto-card in #completed on Goal finish</div>
                  <div className="lh-muted" style={{ fontSize: 11.5 }}>
                    Post a compact summary card whenever a DSH Goal completes while Remote Mode is ON.
                  </div>
                </div>
                <SettingsSwitch
                  checked={discord.state.autoGoalCompletionCard}
                  label="Auto-card in #completed"
                  onChange={(next) => { void handleUpdateDiscordSettings({ autoGoalCompletionCard: next }) }}
                />
              </div>

              <div className="lh-settings-row">
                <div className="lh-settings-row-label">Context warning thresholds (%)</div>
                <div className="lh-list-meta">
                  {[0, 1, 2].map((idx) => (
                    <input
                      key={idx}
                      type="number"
                      min={10}
                      max={100}
                      className="lh-lm-num lh-mono"
                      style={{ width: 64 }}
                      value={discord.state.contextWarnPct[idx]}
                      onChange={(e) => {
                        const val = Math.max(10, Math.min(100, Number(e.target.value) || 80))
                        const nextArr = [...discord.state.contextWarnPct] as [number, number, number]
                        nextArr[idx] = val
                        setDiscord((prev) =>
                          prev ? { ...prev, state: { ...prev.state, contextWarnPct: nextArr } } : prev,
                        )
                      }}
                      onBlur={() => {
                        void handleUpdateDiscordSettings({ contextWarnPct: discord.state.contextWarnPct })
                      }}
                    />
                  ))}
                </div>
              </div>

              <div className="lh-settings-row">
                <div className="lh-settings-row-label">#gemma-chat idle auto-unload (minutes)</div>
                <input
                  type="number"
                  min={1}
                  max={240}
                  className="lh-lm-num lh-mono"
                  style={{ width: 84 }}
                  value={discord.state.gemmaIdleUnloadMin}
                  onChange={(e) => {
                    const val = Math.max(1, Math.min(240, Number(e.target.value) || 20))
                    setDiscord((prev) =>
                      prev ? { ...prev, state: { ...prev.state, gemmaIdleUnloadMin: val } } : prev,
                    )
                  }}
                  onBlur={() => {
                    void handleUpdateDiscordSettings({ gemmaIdleUnloadMin: discord.state.gemmaIdleUnloadMin })
                  }}
                />
              </div>

              <div className="lh-settings-row">
                <div className="lh-settings-row-label">run_gpu_job heartbeat interval (minutes)</div>
                <input
                  type="number"
                  min={1}
                  max={60}
                  className="lh-lm-num lh-mono"
                  style={{ width: 84 }}
                  value={discord.state.gpuHeartbeatMin}
                  onChange={(e) => {
                    const val = Math.max(1, Math.min(60, Number(e.target.value) || 10))
                    setDiscord((prev) =>
                      prev ? { ...prev, state: { ...prev.state, gpuHeartbeatMin: val } } : prev,
                    )
                  }}
                  onBlur={() => {
                    void handleUpdateDiscordSettings({ gpuHeartbeatMin: discord.state.gpuHeartbeatMin })
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Section 3: Engine Binary & Keep-Awake */}
        <div className="lh-settings-card">
          <div className="lh-card-title" style={{ marginBottom: 8 }}>
            Engine Binary &amp; Keep-Awake
          </div>

          <div className="lh-settings-form-rows">
            <div className="lh-tool-def-field">
              <label className="lh-meta-label">llama-server Binary Path</label>
              <div className="lh-inline-form">
                <input
                  className="lh-input lh-mono"
                  value={binInput}
                  placeholder="/home/wannuwat_s/.local/bin/llama-server"
                  onChange={(e) => setBinInput(e.target.value)}
                />
                <button
                  type="button"
                  className="lh-btn-secondary lh-btn-sm"
                  disabled={verifying}
                  onClick={() => { void handleVerifyBin() }}
                >
                  {verifying ? 'Verifying…' : 'Verify binary'}
                </button>
                <button
                  type="button"
                  className="lh-btn-primary lh-btn-sm"
                  disabled={!engineCfg || binInput.trim() === engineCfg.llamaServerBin}
                  onClick={() => { void handleSaveEngineConfig({ llamaServerBin: binInput.trim() }) }}
                >
                  Save Path
                </button>
              </div>
              {verifyResult && (
                <div
                  className={`lh-verify-result lh-mono ${verifyResult.ok ? 'lh-verify-ok' : 'lh-verify-err'}`}
                >
                  {verifyResult.ok
                    ? `OK · ${verifyResult.version} · Qwen4 --lazy-mode: ${verifyResult.supportsQwen4Lazy ? 'Supported' : 'Not detected'}`
                    : `Error: ${verifyResult.error || 'Verification failed'}`}
                </div>
              )}
            </div>

            {engineCfg && (
              <div className="lh-settings-row">
                <div>
                  <div className="lh-settings-row-label">Auto-keep-awake while agent or GPU job runs</div>
                  <div className="lh-muted" style={{ fontSize: 11.5 }}>
                    Holds Linux <code>systemd-inhibit --what=idle:sleep</code> during long <code>run_gpu_job</code> runs so overnight training never suspends.
                  </div>
                </div>
                <SettingsSwitch
                  checked={engineCfg.autoKeepAwakeOnWork}
                  label="Auto-keep-awake on work"
                  onChange={(next) => { void handleSaveEngineConfig({ autoKeepAwakeOnWork: next }) }}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
