/**
 * Compact Mode Selector (`Lite`, `Build`, `Batch`) + LM-Studio-style Unload button
 * + Pixelated Model Selector with real engine state badges & Effort slider
 * (`conversation.input.model`, priority: -10).
 *
 * Phase 2 additions:
 * - E7: Live per-model `Not loaded / Loading Ns / Ready / Error (+ Retry)` badges & trigger dot/spinner
 * - User addition: Compact eject (`⏏`) Unload button on the left of the Model Selector (between Mode
 *   and Model selector) with a 2-step confirmation modal before unloading VRAM
 * - B4: Gemma auto-Lite on blank sessions; Build/Batch disabled with tooltip while Gemma is selected;
 *   restores previous preferred mode when switching away from Gemma
 * - B5: Picking a different model in a non-blank session opens the Mid-chat Switch Dialog
 * - B1: Effort slider switches per request with zero reload & displays budget tooltip/labels
 */
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from 'react'
import { createPortal } from 'react-dom'
import {
  IconAgentPresetOutlineRegular,
  IconCheckOutlineRegular,
  IconChevronDownOutlineRegular,
  IconChevronRightOutlineRegular,
  IconSettingsOutlineRegular,
  IconWarningOutlineRegular,
  MenuGroup,
  MenuSurface,
  StateDot,
  Toast,
} from '@deepseek-ai/dsh-client-ui-primitives'
import { budgetForEffort, normalizeEffort } from '../shared/effort.ts'
import type { DshModelId, HarnessModeId } from '../shared/types.ts'
import { ModelPixelIcon } from './PixelIcons.tsx'
import {
  HARNESS_MODES,
  cleanModelName,
  getHarnessMode,
  getModelConfig,
  isGemmaModel,
  modelOrderRank,
  openModelConfigModal,
  resolveModelEntry,
  roleLabel,
  setActiveModelTheme,
  useModelConfigState,
} from './model-config-store.ts'
import {
  harnessBridge,
  openSwitchDialog,
  openUnloadConfirm,
  useEngineState,
  useTelemetry,
} from './engine-client.ts'

interface CatalogReasoningEffort {
  id: string
  name: string
}

interface CatalogModel {
  id: string
  name: string
  reasoning?: {
    defaultEffort?: string
    efforts: readonly CatalogReasoningEffort[]
  }
}

interface CatalogGroup {
  id: string
  name: string
  models: readonly CatalogModel[]
}

interface ModelSelectionValue {
  provider: string
  model: string
  reasoningEffort?: string
}

interface DirectorySnapshot {
  current: ModelSelectionValue | null
  retainedEffort?: string
  routable: boolean | null
  groups: readonly CatalogGroup[]
  failures: readonly { id: string; name: string; message: string }[]
  status: 'idle' | 'loading' | 'ready' | 'selecting' | 'error'
  pending: ModelSelectionValue | null
  error: string | null
}

export interface CompactModelSelectorProps {
  sessionId?: string
  locked?: boolean
  available: boolean
  directory: {
    subscribe: (listener: () => void) => () => void
    getSnapshot: () => DirectorySnapshot
  }
  load: () => void
  select: (selection: ModelSelectionValue) => Promise<{ ok: boolean; error?: { code?: string; message?: string } } | undefined>
  presetState?: {
    subscribe: (listener: () => void) => () => void
    getSnapshot: () => { current: HarnessModeId; locked: boolean }
  }
  casualState?: {
    subscribe: (listener: () => void) => () => void
    getSnapshot: () => boolean
  }
  selectPreset?: (presetId: HarnessModeId, opts?: { rememberNonGemma?: boolean }) => Promise<{ ok: boolean; error?: string } | undefined>
  getLastNonGemmaMode?: () => HarnessModeId
  getSessionTokens?: () => number
  startNewChatWithModel?: (opts: {
    provider: string
    modelId: DshModelId
    defaultEffort?: string
    currentMode: HarnessModeId
    leavingGemma: boolean
  }) => Promise<void>
}

function EjectIcon({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M8 2.5L13.4 9.5H2.6L8 2.5Z"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M2.6 12.8H13.4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function CompactModelSelector({
  sessionId = '',
  locked = false,
  available,
  directory,
  load,
  select,
  presetState,
  casualState,
  selectPreset,
  getLastNonGemmaMode,
  getSessionTokens,
  startNewChatWithModel,
}: CompactModelSelectorProps) {
  const state = useSyncExternalStore(
    fn => directory.subscribe(fn),
    () => directory.getSnapshot(),
  )
  const modeSnap = useSyncExternalStore(
    fn => (presetState ? presetState.subscribe(fn) : () => {}),
    () => (presetState ? presetState.getSnapshot() : { current: 'standard' as HarnessModeId, locked: false }),
  )
  const isCasualSession = useSyncExternalStore(
    fn => (casualState ? casualState.subscribe(fn) : () => {}),
    () => (casualState ? casualState.getSnapshot() : false),
  )
  const modelCfgState = useModelConfigState()
  const engine = useEngineState()
  const telemetry = useTelemetry()

  const liveNameForSlot = (dshId: string | undefined, fallbackName: string): { displayName: string; shortName: string } => {
    const cfg = dshId ? modelCfgState.configs[`m/${dshId}`] : undefined
    return {
      displayName: cfg?.displayName || cleanModelName(fallbackName),
      shortName: cfg?.shortName || cleanModelName(fallbackName),
    }
  }

  const [open, setOpen] = useState(false)
  const [modeOpen, setModeOpen] = useState(false)
  const [openBelow, setOpenBelow] = useState(true)
  const [modeBusy, setModeBusy] = useState(false)
  const [toast, setToast] = useState<{ seq: number; text: string } | null>(null)
  const toastSeq = useRef(0)

  const rootRef = useRef<HTMLDivElement | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const menuRef = useRef<HTMLDivElement | null>(null)

  const modeRootRef = useRef<HTMLDivElement | null>(null)
  const modeTriggerRef = useRef<HTMLButtonElement | null>(null)
  const modeMenuRef = useRef<HTMLDivElement | null>(null)

  const id = useId()
  const anchorName = `--lh-model-${id.replaceAll(':', '')}`
  const anchorStyle = { '--lh-model-anchor': anchorName } as CSSProperties

  const modeAnchorName = `--lh-mode-${id.replaceAll(':', '')}`
  const modeAnchorStyle = { '--lh-mode-anchor': modeAnchorName } as CSSProperties

  // Filter out DeepSeek cloud groups, strip quant suffixes, enforce Qwen 3.6 -> Gemma 4 -> Qwen 3.8 order.
  // In No Workspace (casual) sessions, hide Qwen3.8-27B (Builder) so only Gemma4 and Qwen3.6 are shown.
  const groups = useMemo(
    () => state.groups
      .filter(g => g.id !== 'deepseek-account' && g.id !== 'deepseek-official')
      .map(g => ({
        ...g,
        models: [...g.models]
          .filter(m => !isCasualSession || resolveModelEntry(m.id)?.dshModelId !== '3')
          .map(m => ({ ...m, name: cleanModelName(m.name) }))
          .sort((a, b) => modelOrderRank(a.name) - modelOrderRank(b.name)),
      })),
    [state.groups, isCasualSession],
  )

  // Sync `data-lh-casual` on documentElement so CSS cleanly hides Workspace Write / Plan controls in casual sessions
  useEffect(() => {
    if (typeof document === 'undefined') return
    if (isCasualSession) {
      document.documentElement.dataset.lhCasual = 'true'
    } else {
      delete document.documentElement.dataset.lhCasual
    }
    return () => {
      delete document.documentElement.dataset.lhCasual
    }
  }, [isCasualSession])

  const currentChoice = useMemo(() => {
    if (!state.current) return undefined
    for (const group of groups) {
      for (const model of group.models) {
        if (group.id === state.current.provider && model.id === state.current.model) {
          return { group, model }
        }
      }
    }
    return undefined
  }, [groups, state.current])

  const activeEntry = resolveModelEntry(currentChoice?.model.id ?? state.current?.model ?? currentChoice?.model.name)
  const gemmaSelected = isGemmaModel(activeEntry?.dshModelId ?? currentChoice?.model.name)
  const triggerName = cleanModelName(currentChoice?.model.name ?? activeEntry?.displayName ?? state.current?.model ?? 'Select model')
  const currentMode = getHarnessMode(modeSnap.current)

  const loadedEntry = resolveModelEntry(engine.modelId ?? engine.routerName)

  // Keep Purple / Blue theme synced to the currently loading/loaded model first,
  // falling back to the session selector choice only when no model is loaded/loading.
  useEffect(() => {
    if ((engine.status === 'loading' || engine.status === 'ready') && loadedEntry) {
      setActiveModelTheme(loadedEntry.displayName)
      return
    }
    if (currentChoice?.model.name) {
      setActiveModelTheme(currentChoice.model.name)
    } else if (state.current?.model) {
      setActiveModelTheme(state.current.model)
    }
  }, [engine.status, loadedEntry, currentChoice?.model.name, state.current?.model])

  const prevGemmaRef = useRef<boolean>(gemmaSelected)
  const switchingModelRef = useRef<boolean>(false)
  const busy = state.pending !== null

  // When a brand-new blank session first opens:
  // - In No Workspace (casual) sessions: default to Gemma4 ("2"), or keep Qwen3.6 ("1") if it's already warm in VRAM.
  //   Never leave Qwen3.8 ("3") selected in a casual session.
  // - In project workspace sessions: sync once to whichever model is already loaded/loading in VRAM.
  const syncedBlankSessionRef = useRef<string>('')
  useEffect(() => {
    if (modeSnap.locked || busy || switchingModelRef.current) return
    if (!state.current) return
    const syncKey = `${sessionId}:${isCasualSession ? 'casual' : 'ws'}`
    if (syncedBlankSessionRef.current === syncKey) return
    syncedBlankSessionRef.current = syncKey

    const engineWarm = (engine.status === 'ready' || engine.status === 'loading') && Boolean(loadedEntry)
    if (isCasualSession) {
      const targetModelId =
        engineWarm && loadedEntry && loadedEntry.dshModelId !== '3'
          ? loadedEntry.dshModelId
          : '2'
      if (state.current.model !== targetModelId) {
        void select({
          provider: state.current.provider,
          model: targetModelId,
          ...(state.current.reasoningEffort ? { reasoningEffort: state.current.reasoningEffort } : {}),
        })
      }
      return
    }

    if (engineWarm && loadedEntry) {
      if (state.current.model !== loadedEntry.dshModelId) {
        void select({
          provider: state.current.provider,
          model: loadedEntry.dshModelId,
          ...(state.current.reasoningEffort ? { reasoningEffort: state.current.reasoningEffort } : {}),
        })
      }
    }
  }, [sessionId, isCasualSession, modeSnap.locked, busy, engine.status, loadedEntry, state.current, select])

  // B4.1: If a blank session lands on Gemma or No Workspace while not in Lite, auto-enforce Lite.
  // Skip while an explicit model switch is in-flight so `selectPreset` never races `select(...)`.
  useEffect(() => {
    if (switchingModelRef.current || busy) return
    const wasGemma = prevGemmaRef.current
    prevGemmaRef.current = gemmaSelected
    if (!selectPreset || modeSnap.locked) return
    if ((gemmaSelected || isCasualSession) && modeSnap.current !== 'minimal') {
      void selectPreset('minimal', { rememberNonGemma: false })
    } else if (!isCasualSession && wasGemma && !gemmaSelected && modeSnap.current === 'minimal') {
      const restored = getLastNonGemmaMode?.() ?? 'standard'
      if (restored !== 'minimal') {
        void selectPreset(restored, { rememberNonGemma: false })
      }
    }
  }, [gemmaSelected, isCasualSession, busy, modeSnap.locked, modeSnap.current, selectPreset, getLastNonGemmaMode])

  const reasoning = currentChoice?.model.reasoning
  const effectiveEffort = state.current?.reasoningEffort ?? reasoning?.defaultEffort

  const effortSteps = useMemo(() => {
    if (!reasoning || reasoning.efforts.length === 0) return []
    return reasoning.efforts
  }, [reasoning])

  const activeStepIdx = useMemo(() => {
    if (effortSteps.length === 0) return 0
    if (effectiveEffort === undefined) {
      const mid = effortSteps.findIndex(e => e.id === 'medium')
      return mid >= 0 ? mid : Math.floor(effortSteps.length / 2)
    }
    const idx = effortSteps.findIndex(e => e.id === effectiveEffort)
    return idx >= 0 ? idx : 0
  }, [effortSteps, effectiveEffort])

  const effortLabel = useMemo(() => {
    if (!currentChoice) return undefined
    if (!reasoning) return state.retainedEffort
    if (effectiveEffort === undefined) return 'Default'
    return reasoning.efforts.find(e => e.id === effectiveEffort)?.name ?? effectiveEffort
  }, [currentChoice, reasoning, effectiveEffort, state.retainedEffort])

  useEffect(() => {
    if (!open) return
    const onOutside = (event: MouseEvent) => {
      if (rootRef.current?.contains(event.target as Node)) return
      if (menuRef.current?.contains(event.target as Node)) return
      setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', onOutside)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onOutside)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  useEffect(() => {
    if (!modeOpen) return
    const onOutside = (event: MouseEvent) => {
      if (modeRootRef.current?.contains(event.target as Node)) return
      if (modeMenuRef.current?.contains(event.target as Node)) return
      setModeOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setModeOpen(false)
        modeTriggerRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', onOutside)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onOutside)
      document.removeEventListener('keydown', onKey)
    }
  }, [modeOpen])

  if (!available) return null

  const computeShouldOpenBelow = (el: HTMLElement | null): boolean => {
    if (modeSnap.locked) return false
    if (!el || typeof window === 'undefined') return true
    if (el.closest('[class*="composerHero"]')) return true
    const rect = el.getBoundingClientRect()
    return rect.bottom < window.innerHeight * 0.72
  }

  const toggleOpen = () => {
    if (locked) return
    const next = !open
    setModeOpen(false)
    if (next) {
      setOpenBelow(computeShouldOpenBelow(triggerRef.current))
      load()
    }
    setOpen(next)
  }

  const toggleModeOpen = () => {
    const next = !modeOpen
    setOpen(false)
    if (next) {
      setOpenBelow(computeShouldOpenBelow(modeTriggerRef.current))
    }
    setModeOpen(next)
  }

  const chooseMode = async (modeId: HarnessModeId) => {
    if (modeBusy) return
    if (gemmaSelected && modeId !== 'minimal') return
    setModeOpen(false)
    if (!selectPreset) return
    setModeBusy(true)
    try {
      const res = await selectPreset(modeId, { rememberNonGemma: !gemmaSelected })
      if (res && !res.ok && res.error) {
        setToast({
          seq: ++toastSeq.current,
          text: res.error,
        })
      }
    } finally {
      setModeBusy(false)
      modeTriggerRef.current?.focus()
    }
  }

  const selectAndLoadModel = async (provider: string, model: CatalogModel) => {
    const sameRoute = state.current?.provider === provider && state.current?.model === model.id
    const desiredEffort = sameRoute
      ? state.current?.reasoningEffort ?? model.reasoning?.defaultEffort
      : model.reasoning?.defaultEffort

    const wasGemma = gemmaSelected
    const targetIsGemma = isGemmaModel(model.id) || isGemmaModel(model.name)
    const entry = resolveModelEntry(model.id) ?? resolveModelEntry(model.name)

    syncedBlankSessionRef.current = sessionId
    setActiveModelTheme(model.name)
    switchingModelRef.current = true

    // Start loading the model on the engine immediately so engineState transitions to 'loading' right away
    if (entry) {
      void harnessBridge.load(entry.dshModelId).then(loadRes => {
        if (!loadRes.ok && loadRes.error && !loadRes.error.includes('Superseded')) {
          setToast({
            seq: ++toastSeq.current,
            text: loadRes.error,
          })
        }
      })
    }

    try {
      const res = await select({
        provider,
        model: model.id,
        ...(desiredEffort !== undefined ? { reasoningEffort: desiredEffort } : {}),
      })
      if (res && !res.ok) {
        setToast({
          seq: ++toastSeq.current,
          text: res.error?.message ?? 'Switch failed',
        })
        return
      }

      // Update prevGemmaRef BEFORE mode sync so the passive useEffect never fights this transition.
      prevGemmaRef.current = targetIsGemma

      // B4: Apply Gemma auto-Lite / non-Gemma mode restore AFTER model selection settles
      if (!modeSnap.locked && selectPreset) {
        if (targetIsGemma && modeSnap.current !== 'minimal') {
          await selectPreset('minimal', { rememberNonGemma: false })
        } else if (!targetIsGemma && wasGemma) {
          const restored = getLastNonGemmaMode?.() ?? 'standard'
          if (restored !== modeSnap.current) {
            await selectPreset(restored, { rememberNonGemma: false })
          }
        }
      }
    } finally {
      switchingModelRef.current = false
    }
  }

  const chooseModel = async (provider: string, model: CatalogModel) => {
    if (busy || locked) return
    const targetEntry = resolveModelEntry(model.id) ?? resolveModelEntry(model.name)
    const sameModel =
      state.current?.provider === provider && state.current?.model === model.id

    // E7.4 + B5: Picking a DIFFERENT model in a non-blank session -> open Switch Dialog first (nothing loads yet)
    if (modeSnap.locked && !sameModel && targetEntry) {
      setOpen(false)
      const tokens = getSessionTokens?.()
        ?? ((telemetry.latestRequest?.promptTokens ?? 0) + (telemetry.latestRequest?.outputTokens ?? 0))
      const liveTarget = liveNameForSlot(targetEntry.dshModelId, targetEntry.displayName)

      openSwitchDialog({
        sessionId,
        currentModelId: activeEntry?.dshModelId ?? state.current?.model ?? '1',
        targetProvider: provider,
        targetModelId: targetEntry.dshModelId,
        targetDisplayName: liveTarget.displayName,
        targetShortName: liveTarget.shortName,
        targetDefaultEffort: model.reasoning?.defaultEffort,
        tokens,
        onContinue: async () => {
          await selectAndLoadModel(provider, model)
        },
        onStartNewChat: async () => {
          if (startNewChatWithModel) {
            await startNewChatWithModel({
              provider,
              modelId: targetEntry.dshModelId,
              defaultEffort: model.reasoning?.defaultEffort,
              currentMode: modeSnap.current,
              leavingGemma: gemmaSelected,
            })
          }
        },
      })
      return
    }

    // Blank session OR clicking same already-selected-but-not-loaded model (E7.3, E7.5)
    setOpen(false)
    await selectAndLoadModel(provider, model)
    triggerRef.current?.focus()
  }

  const chooseEffortStep = async (stepIndex: number) => {
    if (busy || locked || !state.current || effortSteps.length === 0) return
    const clamped = Math.max(0, Math.min(effortSteps.length - 1, stepIndex))
    const chosen = effortSteps[clamped]
    if (!chosen) return
    const res = await select({
      provider: state.current.provider,
      model: state.current.model,
      reasoningEffort: chosen.id,
    })
    if (res && !res.ok) {
      setToast({
        seq: ++toastSeq.current,
        text: res.error?.message ?? 'Effort update failed',
      })
    }
  }

  const handleRequestUnload = (target = loadedEntry) => {
    if (!target) return
    setOpen(false)
    setModeOpen(false)
    const live = liveNameForSlot(target.dshModelId, target.displayName)
    openUnloadConfirm({
      modelId: target.dshModelId,
      displayName: live.displayName,
      onConfirm: async () => {
        const res = await harnessBridge.unload()
        if (!res.ok && res.error) {
          setToast({ seq: ++toastSeq.current, text: res.error })
        }
      },
    })
  }

  // Trigger compact state indicator (E7.2)
  // When no model is loaded or loading in the engine, show "No model loaded" in the pill
  // instead of a model name that isn't active in VRAM.
  const hasActiveEngineModel = Boolean(
    loadedEntry && (engine.status === 'ready' || engine.status === 'loading'),
  )
  const pillEntry = hasActiveEngineModel ? loadedEntry : undefined
  const pillModelName = pillEntry
    ? liveNameForSlot(pillEntry.dshModelId, pillEntry.displayName).displayName
    : 'No model loaded'
  const activeIsLoaded = Boolean(
    pillEntry && engine.status === 'ready',
  )
  const activeIsLoading = Boolean(
    engine.status === 'loading',
  )
  const hasEngineError = Boolean(
    engine.port1234Error ||
    engine.status === 'error' ||
    engine.status === 'engine_down',
  )

  const maxStep = Math.max(1, effortSteps.length - 1)
  const fillPercent = effortSteps.length <= 1 ? 100 : (activeStepIdx / maxStep) * 100

  const currentEffortId = effortSteps[activeStepIdx]?.id
  const currentEffortNorm = normalizeEffort(currentEffortId)
  const currentBudget = activeEntry ? budgetForEffort(activeEntry, currentEffortNorm) : 0
  const budgetSupported = engine.budgetSupported !== false
  const effortHeadLabel = !budgetSupported
    ? (currentEffortNorm === 'off' ? 'Off' : 'On')
    : currentEffortNorm === 'off'
      ? 'Off'
      : `${effortSteps[activeStepIdx]?.name ?? effortLabel ?? 'Effort'} · ${currentBudget >= 1024 ? `${(currentBudget / 1024).toFixed(currentBudget % 1024 === 0 ? 0 : 1)}K` : currentBudget}`

  return (
    <div className="lh-composer-right-cluster">
      {/* 1. Mode Selector (Lite / Build / Batch) — hidden in No Workspace (casual) sessions */}
      {!isCasualSession && (
      <div ref={modeRootRef} className="lh-mode-root" style={modeAnchorStyle}>
        <button
          ref={modeTriggerRef}
          type="button"
          className="lh-mode-trigger"
          aria-haspopup="menu"
          aria-expanded={modeOpen}
          aria-controls={modeOpen ? `${id}-mode-menu` : undefined}
          title={`${currentMode.name} — ${currentMode.description}`}
          onClick={toggleModeOpen}
        >
          <IconAgentPresetOutlineRegular size={14} className="lh-mode-icon" />
          <span className="lh-mode-trigger-name">{currentMode.name}</span>
          {modeBusy ? (
            <StateDot state="ongoing" />
          ) : (
            <IconChevronDownOutlineRegular
              size={12}
              className={`lh-model-chevron ${modeOpen ? 'lh-model-chevron-open' : ''}`}
            />
          )}
        </button>

        {modeOpen && createPortal(
          <MenuSurface
            ref={modeMenuRef}
            id={`${id}-mode-menu`}
            className={`lh-mode-menu ${openBelow ? 'lh-menu-below' : ''}`}
            style={modeAnchorStyle}
            role="menu"
            aria-label="Agent Mode"
          >
            <div className="lh-mode-list">
              {HARNESS_MODES.map(mode => {
                const selected = currentMode.id === mode.id
                // B4.2: While Gemma is selected, Build and Batch are disabled with tooltip
                const disabledForGemma = gemmaSelected && mode.id !== 'minimal'
                return (
                  <button
                    key={mode.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={selected}
                    disabled={disabledForGemma || modeSnap.locked}
                    title={
                      disabledForGemma
                        ? 'Gemma is the Assistant: no coding modes.'
                        : modeSnap.locked
                          ? 'Mode is locked for an active chat.'
                          : mode.description
                    }
                    className={`lh-mode-item ${selected ? 'lh-mode-item-selected' : ''} ${disabledForGemma || modeSnap.locked ? 'lh-mode-item-disabled' : ''}`}
                    onClick={() => { void chooseMode(mode.id) }}
                  >
                    <div className="lh-mode-item-body">
                      <span className="lh-mode-item-name">{mode.name}</span>
                      <span className="lh-mode-item-desc">{mode.description}</span>
                    </div>
                    <span className="lh-mode-item-check">
                      {selected ? <IconCheckOutlineRegular size={14} /> : null}
                    </span>
                  </button>
                )
              })}
            </div>
          </MenuSurface>,
          document.body,
        )}
      </div>
      )}

      {/* 2. Model Selector (Qwen 3.6 -> Gemma 4 -> Qwen 3.8) with minimal pill loading state */}
      <div ref={rootRef} className="lh-model-root" style={anchorStyle}>
        <button
          ref={triggerRef}
          type="button"
          className={`lh-model-trigger ${activeIsLoading ? 'lh-model-trigger-loading' : ''} ${!hasActiveEngineModel ? 'lh-model-trigger-unloaded' : ''}`}
          disabled={locked}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={open ? `${id}-menu` : undefined}
          title={
            activeIsLoading
              ? `${pillModelName} (Loading…)`
              : activeIsLoaded
                ? `${pillModelName} (Loaded)`
                : hasEngineError
                  ? engine.port1234Error ?? engine.error ?? "Engine isn't running."
                  : 'No model loaded. Pick one from the model selector.'
          }
          onClick={toggleOpen}
        >
          {hasActiveEngineModel && (
            <ModelPixelIcon name={pillModelName} size={23} className="lh-model-pixel-icon" />
          )}
          <span className="lh-model-trigger-name">{pillModelName}</span>
          {activeIsLoading && (
            <span className="lh-state-spinner lh-trigger-spinner" aria-hidden="true" />
          )}
          {hasActiveEngineModel && effortLabel && (
            <span className="lh-model-trigger-effort">{effortLabel}</span>
          )}
          {busy ? (
            <StateDot state="ongoing" />
          ) : (
            <IconChevronDownOutlineRegular
              size={12}
              className={`lh-model-chevron ${open ? 'lh-model-chevron-open' : ''}`}
            />
          )}
        </button>

        {open && createPortal(
          <MenuSurface
            ref={menuRef}
            id={`${id}-menu`}
            className={`lh-model-menu ${openBelow ? 'lh-menu-below' : ''}`}
            style={anchorStyle}
            role="menu"
            aria-label="Models"
          >
            {engine.port1234Error && (
              <div className="lh-model-error">
                <span>{engine.port1234Error}</span>
                <button
                  type="button"
                  className="lh-mini-chip"
                  onClick={() => { void harnessBridge.retryProxy() }}
                >
                  Retry
                </button>
              </div>
            )}

            {!engine.port1234Error && (engine.status === 'engine_down' || (engine.status === 'error' && !engine.modelId)) && (
              <div className="lh-model-error">
                <span>{engine.error ?? "Engine isn't running."}</span>
                <button
                  type="button"
                  className="lh-mini-chip"
                  onClick={() => { void harnessBridge.retryEngine() }}
                >
                  Retry
                </button>
              </div>
            )}

            {state.status === 'loading' && groups.length === 0 && (
              <div className="lh-model-status">Loading…</div>
            )}

            {state.error && (
              <div className="lh-model-error">
                <span>{state.error}</span>
                <button type="button" className="lh-mini-chip" onClick={load}>Retry</button>
              </div>
            )}

            <div className="lh-model-list scrollable">
              {groups.map(group => {
                const groupLabel = /^local\s*models?$/i.test(group.name.trim())
                  ? 'Available Models'
                  : group.name
                return (
                  <MenuGroup key={group.id} label={groupLabel}>
                    {group.models.map(model => {
                      const key = `${group.id}/${model.id}`
                      const selected = state.current?.provider === group.id && state.current?.model === model.id
                      const isPending = state.pending?.provider === group.id && state.pending?.model === model.id
                      const entry = resolveModelEntry(model.id) ?? resolveModelEntry(model.name)
                      const cfg = getModelConfig(key, model.name)
                      const rowDisplayName = cfg.displayName || model.name
                      const ctxK = `${Math.round(cfg.contextLength / 1024)}K`

                      const rowIsReady = Boolean(entry && engine.status === 'ready' && engine.modelId === entry.dshModelId)
                      const rowIsLoading = Boolean(entry && engine.status === 'loading' && engine.modelId === entry.dshModelId)
                      const rowIsError = Boolean(entry && engine.status === 'error' && engine.modelId === entry.dshModelId)
                      const rowCanUnload = Boolean(entry && (rowIsReady || rowIsLoading))
                      const rowHighlighted = rowIsReady || rowIsLoading

                      return (
                        <div
                          key={key}
                          className={`lh-model-row ${rowHighlighted ? 'lh-model-row-selected' : ''}`}
                        >
                          <button
                            type="button"
                            role="menuitemradio"
                            aria-checked={rowHighlighted}
                            disabled={busy}
                            className="lh-model-row-main"
                            title={rowIsError && engine.error ? engine.error : `${rowDisplayName} · ${ctxK}`}
                            onClick={() => { void chooseModel(group.id, model) }}
                          >
                            <ModelPixelIcon name={rowDisplayName} size={26} className="lh-model-pixel-icon" />
                            <span className="lh-model-row-info">
                              <span className="lh-model-row-name">{rowDisplayName}</span>
                              <span className="lh-model-row-meta">
                                {roleLabel(cfg.role)} · {ctxK}
                              </span>
                            </span>
                          </button>

                          <div className="lh-model-row-right">
                            <button
                              type="button"
                              tabIndex={-1}
                              disabled={busy}
                              className={`lh-state-badge ${
                                rowIsLoading || isPending
                                  ? 'lh-state-badge-loading'
                                  : rowIsReady
                                    ? 'lh-state-badge-ready'
                                    : rowIsError
                                      ? 'lh-state-badge-error'
                                      : 'lh-state-badge-idle'
                              }`}
                              title={rowIsError && engine.error ? engine.error : undefined}
                              onClick={() => { void chooseModel(group.id, model) }}
                            >
                              {(rowIsLoading || isPending) && (
                                <span className="lh-state-lead-icon" aria-hidden="true">
                                  <span className="lh-state-spinner" />
                                </span>
                              )}
                              {!rowIsLoading && !isPending && rowIsReady && (
                                <span className="lh-state-lead-icon" aria-hidden="true">
                                  <IconCheckOutlineRegular size={14} />
                                </span>
                              )}
                              {!rowIsLoading && !isPending && !rowIsReady && rowIsError && (
                                <span className="lh-state-lead-icon" aria-hidden="true">
                                  <IconWarningOutlineRegular size={14} />
                                </span>
                              )}
                              <span className="lh-state-text">
                                {rowIsLoading || isPending
                                  ? 'Loading'
                                  : rowIsReady
                                    ? 'Loaded'
                                    : rowIsError
                                      ? 'Error'
                                      : 'Unloaded'}
                              </span>
                            </button>

                            <div className="lh-model-row-actions">
                              {rowCanUnload && entry && (
                                <button
                                  type="button"
                                  className="lh-model-gear-btn lh-model-unload-btn"
                                  aria-label={`Unload ${entry.displayName}`}
                                  title={`Unload ${entry.displayName}`}
                                  disabled={engine.status === 'unloading'}
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    handleRequestUnload(entry)
                                  }}
                                >
                                  <EjectIcon size={16} />
                                </button>
                              )}

                              {!rowCanUnload && rowIsError && entry && (
                                <button
                                  type="button"
                                  className="lh-mini-chip"
                                  title={engine.error ?? 'Retry loading model'}
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    void harnessBridge.load(entry.dshModelId)
                                  }}
                                >
                                  Retry
                                </button>
                              )}

                              <button
                                type="button"
                                className="lh-model-gear-btn"
                                aria-label={`Configure ${model.name}`}
                                title="Configure"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setOpen(false)
                                  openModelConfigModal(key, model.name)
                                }}
                              >
                                <IconSettingsOutlineRegular size={16} />
                              </button>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </MenuGroup>
                )
              })}

              {state.status === 'ready' && groups.every(g => g.models.length === 0) && (
                <div className="lh-model-status">No models</div>
              )}
            </div>

            {effortSteps.length > 0 && (
              <div
                className="lh-effort-box"
                title={!budgetSupported ? 'Budget not supported by this llama.cpp build' : undefined}
              >
                <div className="lh-effort-head">
                  <span className="lh-effort-title">{effortHeadLabel}</span>
                  <IconChevronRightOutlineRegular size={12} className="lh-effort-arrow" />
                </div>

                <div className="lh-effort-slider-wrap">
                  <div className="lh-effort-track">
                    <div
                      className="lh-effort-fill"
                      style={{ width: `calc(${fillPercent}% + ${12 - (fillPercent / 100) * 24}px)` }}
                    />
                    {effortSteps.map((step, idx) => {
                      const pos = effortSteps.length <= 1 ? 50 : (idx / maxStep) * 100
                      return (
                        <span
                          key={step.id}
                          className={`lh-effort-dot ${idx <= activeStepIdx ? 'lh-effort-dot-active' : ''}`}
                          style={{ left: `calc(12px + (100% - 24px) * ${pos / 100})` }}
                        />
                      )
                    })}
                    <span
                      className="lh-effort-thumb"
                      style={{ left: `calc(12px + (100% - 24px) * ${fillPercent / 100})` }}
                    />
                  </div>
                  <input
                    type="range"
                    className="lh-effort-range-input"
                    min={0}
                    max={maxStep}
                    step={1}
                    disabled={busy}
                    value={activeStepIdx}
                    aria-label="Reasoning effort"
                    onChange={e => { void chooseEffortStep(Number(e.target.value)) }}
                  />
                </div>
              </div>
            )}
          </MenuSurface>,
          document.body,
        )}

        {toast !== null && (
          <Toast
            key={toast.seq}
            text={toast.text}
            icon={<IconWarningOutlineRegular />}
            anchor={rootRef.current?.closest<HTMLElement>('[data-composer-card]') ?? null}
            onDone={() => setToast(null)}
          />
        )}
      </div>
    </div>
  )
}
