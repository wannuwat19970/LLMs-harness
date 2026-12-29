/**
 * Local reactive stores for LLMs harness UI (v4):
 * - Re-exports shared types, model registry, and §5.2 tested defaults from ../shared/
 * - localStorage key bumped to `llms-harness:model-configs:v4` (cache only; host models.json is source of truth)
 * - Dynamic Purple (Qwen) / Blue (Gemma) theme & active role store
 * - Vault & Schedule store (untouched in Phase 2A+2B)
 */
import { useSyncExternalStore } from 'react'
import {
  ALL_HARNESS_TOOLS,
  HARNESS_MODES,
  MODEL_REGISTRY,
  buildDefaultConfigsMap,
  cleanModelName,
  defaultConfigForModel,
  estimateModelMemoryGb,
  getHarnessMode,
  isGemmaModel,
  modelOrderRank,
  resolveModelEntry,
  roleForModelName,
  roleLabel,
  slugifyModel,
  themeForModelName,
  toDshModelId,
  toRouterName,
} from '../shared/model-registry.ts'
import type {
  DshModelId,
  EffortLevel,
  HarnessModeDefinition,
  HarnessModeId,
  HarnessThemeTone,
  KvCacheQuant,
  LocalModelConfig,
  MeasuredModelStats,
  ModelRole,
  OnDemandTensorMode,
  SpeculativeMode,
} from '../shared/types.ts'

export {
  ALL_HARNESS_TOOLS,
  HARNESS_MODES,
  MODEL_REGISTRY,
  buildDefaultConfigsMap,
  cleanModelName,
  defaultConfigForModel,
  estimateModelMemoryGb,
  getHarnessMode,
  isGemmaModel,
  modelOrderRank,
  resolveModelEntry,
  roleForModelName,
  roleLabel,
  slugifyModel,
  themeForModelName,
  toDshModelId,
  toRouterName,
}

export type {
  DshModelId,
  EffortLevel,
  HarnessModeDefinition,
  HarnessModeId,
  HarnessThemeTone,
  KvCacheQuant,
  LocalModelConfig,
  MeasuredModelStats,
  ModelRole,
  OnDemandTensorMode,
  SpeculativeMode,
}

/* ── Generic tiny external store ─────────────────────────────────────────── */

export class SimpleStore<T> {
  private state: T
  private listeners = new Set<() => void>()

  constructor(initial: T) {
    this.state = initial
  }

  getSnapshot = (): T => this.state

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  set(updater: T | ((prev: T) => T)): void {
    const next = typeof updater === 'function' ? (updater as (p: T) => T)(this.state) : updater
    if (Object.is(next, this.state)) return
    this.state = next
    for (const l of this.listeners) l()
  }
}

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function saveJson(key: string, value: unknown): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Ignore storage quota errors
  }
}

/* ── Dynamic Theme & Active Role Store (Purple for Qwen, Blue for Gemma) ── */

export const activeThemeStore = new SimpleStore<HarnessThemeTone>('purple')
export const activeRoleStore = new SimpleStore<ModelRole>('planner')

export function setActiveModelTheme(modelName: string | undefined | null): void {
  const tone = themeForModelName(modelName)
  const role = roleForModelName(modelName)
  activeThemeStore.set(tone)
  activeRoleStore.set(role)
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.lhTheme = tone
    document.documentElement.dataset.lhRole = role
  }
}

export function useActiveTheme(): HarnessThemeTone {
  return useSyncExternalStore(activeThemeStore.subscribe, activeThemeStore.getSnapshot)
}

export function useActiveModelRole(): ModelRole {
  return useSyncExternalStore(activeRoleStore.subscribe, activeRoleStore.getSnapshot)
}

/* ── Model Config Store (v4 cache backed by host ~/.dsh/llms-harness/models.json) ── */

export const MODEL_CFG_STORAGE_KEY = 'llms-harness:model-configs:v4'

export interface ModelConfigMapState {
  configs: Record<string, LocalModelConfig>
  hostSynced: boolean
  activeModalTarget: { modelKey: string; displayName: string } | null
}

const DEFAULT_CONFIG_MAP: Record<string, LocalModelConfig> = buildDefaultConfigsMap()

// v4 cache: never import outdated v3 localStorage values (§5.3)
const initialConfigs = loadJson<Record<string, LocalModelConfig>>(MODEL_CFG_STORAGE_KEY, DEFAULT_CONFIG_MAP)

export const modelConfigStore = new SimpleStore<ModelConfigMapState>({
  configs: initialConfigs,
  hostSynced: false,
  activeModalTarget: null,
})

/**
 * Replace the client config cache with authoritative configs received from the host bridge.
 */
export function hydrateHostConfigs(hostConfigs: Record<string, LocalModelConfig>): void {
  const merged: Record<string, LocalModelConfig> = { ...DEFAULT_CONFIG_MAP }
  for (const [key, cfg] of Object.entries(hostConfigs)) {
    const base = defaultConfigForModel(key, cfg.displayName)
    const clampedGpuLayers = typeof cfg.gpuOffloadLayers === 'number'
      ? Math.max(0, Math.min(base.maxLayers, cfg.gpuOffloadLayers))
      : base.gpuOffloadLayers
    merged[base.modelKey] = {
      ...base,
      ...cfg,
      maxLayers: base.maxLayers,
      gpuOffloadLayers: clampedGpuLayers,
      displayName: cleanModelName(cfg.displayName || base.displayName),
    }
  }
  saveJson(MODEL_CFG_STORAGE_KEY, merged)
  modelConfigStore.set(prev => ({
    ...prev,
    configs: merged,
    hostSynced: true,
  }))
}

export function getModelConfig(modelKey: string, displayName: string): LocalModelConfig {
  const cleaned = cleanModelName(displayName)
  const entry = resolveModelEntry(modelKey) ?? resolveModelEntry(cleaned)
  const lookupKey = entry?.modelKey ?? modelKey
  const existing = modelConfigStore.getSnapshot().configs[lookupKey]
  const base = defaultConfigForModel(lookupKey, cleaned)
  if (existing && cleanModelName(existing.displayName) === base.displayName) {
    const clampedGpuLayers = typeof existing.gpuOffloadLayers === 'number'
      ? Math.max(0, Math.min(base.maxLayers, existing.gpuOffloadLayers))
      : base.gpuOffloadLayers
    return {
      ...base,
      ...existing,
      maxLayers: base.maxLayers,
      gpuOffloadLayers: clampedGpuLayers,
      displayName: base.displayName,
    }
  }
  return base
}

export function saveModelConfig(cfg: LocalModelConfig): void {
  const normalized = { ...cfg, displayName: cleanModelName(cfg.displayName) }
  modelConfigStore.set(prev => {
    const configs = { ...prev.configs, [normalized.modelKey]: normalized }
    if (normalized.rememberSettings) saveJson(MODEL_CFG_STORAGE_KEY, configs)
    return { ...prev, configs }
  })
}

export function openModelConfigModal(modelKey: string, displayName: string): void {
  modelConfigStore.set(prev => ({
    ...prev,
    activeModalTarget: { modelKey, displayName: cleanModelName(displayName) },
  }))
}

export function closeModelConfigModal(): void {
  modelConfigStore.set(prev => ({
    ...prev,
    activeModalTarget: null,
  }))
}

export function useModelConfigState(): ModelConfigMapState {
  return useSyncExternalStore(modelConfigStore.subscribe, modelConfigStore.getSnapshot)
}
