/**
 * Single source of truth for model registry, ID mappings, and hardware-tested defaults (§5).
 * Shared by host and client bundles (no Node built-ins, no React).
 */
import type {
  DshModelId,
  HarnessModeDefinition,
  HarnessModeId,
  HarnessThemeTone,
  KvCacheQuant,
  LocalModelConfig,
  ModelRole,
} from './types.ts'
import { GEMMA_READONLY_TOOLS } from './tool-policy.ts'

export interface ModelRegistryEntry {
  dshModelId: DshModelId
  modelKey: string
  routerName: string
  displayName: string
  shortName: string
  role: ModelRole
  theme: HarnessThemeTone
  isMoe: boolean
  architecture: string
  maxLayers: number
  maxContextLength: number
  contextWindow: number
  maxTokens: number
  defaultUsedExperts: number
  maxExperts: number
  quantLabel: string
  sizeLabel: string
  baseWeightsGb: number
  ggufPath: string
  mmprojPath: string
  /** Chat template thinking toggle variable name (D2) */
  thinkingToggleVar: string
  /** Whether the model's Jinja template accepts/restricts reasoning_effort */
  templateSupportsReasoningEffort: boolean
  /** Optional per-model mapping from harness effort -> template reasoning_effort string */
  templateReasoningEffortMap?: Partial<Record<'low' | 'medium' | 'high', 'low' | 'medium' | 'high' | 'xhigh'>>
}

export const MODEL_REGISTRY: readonly ModelRegistryEntry[] = [
  {
    dshModelId: '1',
    modelKey: 'm/1',
    routerName: 'qwen4-35b-a3b',
    displayName: 'Qwen4-35B-A3B',
    shortName: 'Qwen4',
    role: 'planner',
    theme: 'purple',
    isMoe: true,
    architecture: 'qwen4exp',
    maxLayers: 40,
    maxContextLength: 1048576,
    contextWindow: 163840,
    maxTokens: 32768,
    defaultUsedExperts: 8,
    maxExperts: 256,
    quantLabel: 'UD-IQ4_XS',
    sizeLabel: '35B-A3B',
    baseWeightsGb: 20.52,
    ggufPath: '/home/wannuwat_s/.lmstudio/models/unsloth/Qwen4-35B-A3B-GGUF/Qwen4-35B-A3B-UD-IQ4_XS-00001-of-00002.gguf',
    mmprojPath: '/home/wannuwat_s/.lmstudio/models/unsloth/Qwen4-35B-A3B-GGUF/mmproj-BF16.gguf',
    thinkingToggleVar: 'enable_thinking',
    templateSupportsReasoningEffort: true,
    templateReasoningEffortMap: { low: 'low', medium: 'high', high: 'xhigh' },
  },
  {
    dshModelId: '2',
    modelKey: 'm/2',
    routerName: 'gemma4-26b-a4b',
    displayName: 'Gemma4-26B-A4B',
    shortName: 'Gemma',
    role: 'assistant',
    theme: 'blue',
    isMoe: true,
    architecture: 'gemma4',
    maxLayers: 30,
    maxContextLength: 262144,
    contextWindow: 163840,
    maxTokens: 32768,
    defaultUsedExperts: 8,
    maxExperts: 128,
    quantLabel: 'Q4_0',
    sizeLabel: '26B-A4B',
    baseWeightsGb: 13.45,
    ggufPath: '/home/wannuwat_s/.lmstudio/models/lmstudio-community/gemma-4-26B-A4B-it-QAT-GGUF/gemma-4-26B-A4B-it-QAT-Q4_0.gguf',
    mmprojPath: '/home/wannuwat_s/.lmstudio/models/lmstudio-community/gemma-4-26B-A4B-it-QAT-GGUF/mmproj-gemma-4-26B-A4B-it-QAT-BF16.gguf',
    thinkingToggleVar: 'enable_thinking',
    templateSupportsReasoningEffort: false,
  },
  {
    dshModelId: '3',
    modelKey: 'm/3',
    routerName: 'qwen3.8-27b',
    displayName: 'Qwen3.8-27B',
    shortName: 'Qwen3.8',
    role: 'coder',
    theme: 'purple',
    isMoe: false,
    architecture: 'qwen35',
    maxLayers: 65,
    maxContextLength: 262144,
    contextWindow: 65536,
    maxTokens: 16384,
    defaultUsedExperts: 0,
    maxExperts: 0,
    quantLabel: 'Q4_K_M',
    sizeLabel: '27B',
    baseWeightsGb: 15.66,
    ggufPath: '/home/wannuwat_s/.lmstudio/models/lmstudio-community/Qwen3.8-27B-GGUF/Qwen3.8-27B-Q4_K_M.gguf',
    mmprojPath: '/home/wannuwat_s/.lmstudio/models/lmstudio-community/Qwen3.8-27B-GGUF/mmproj-Qwen3.8-27B-BF16.gguf',
    thinkingToggleVar: 'enable_thinking',
    templateSupportsReasoningEffort: true,
    templateReasoningEffortMap: { low: 'low', medium: 'medium', high: 'xhigh' },
  },
] as const

export const HARNESS_MODES: readonly HarnessModeDefinition[] = [
  {
    id: 'minimal',
    name: 'Lite',
    description: 'Fast daily tasks, emails, vision, and terminal with minimal context use.',
  },
  {
    id: 'standard',
    name: 'Build',
    description: 'Full coding, file editing, search, and terminal tools for building projects.',
  },
  {
    id: 'ptc',
    name: 'Batch',
    description: 'Runs tools in code batches to filter, search, and process multiple files in one turn.',
  },
] as const

export function getHarnessMode(presetId: string | undefined | null): HarnessModeDefinition {
  const found = HARNESS_MODES.find(m => m.id === presetId)
  return found ?? HARNESS_MODES[1]
}

export function cleanModelName(name: string): string {
  return name
    .replace(/[-_](?:q[0-9][-_a-z0-9]*|qat|fp16|bf16|iq[0-9][-_a-z0-9]*)$/i, '')
    .trim()
}

export function slugifyModel(name: string): string {
  return cleanModelName(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

/**
 * Canonical sort rank: Qwen3.6 (0) -> Gemma4 (1) -> Qwen3.8 (2) -> other (3).
 */
export function modelOrderRank(name: string): number {
  const entry = resolveModelEntry(name)
  if (entry) {
    if (entry.dshModelId === '1') return 0
    if (entry.dshModelId === '2') return 1
    if (entry.dshModelId === '3') return 2
  }
  const lower = name.toLowerCase()
  if (lower.includes('qwen4') || lower.includes('3.6') || lower.includes('35b') || lower.includes('a3b')) return 0
  if (lower.includes('gemma')) return 1
  if (lower.includes('3.8') || lower.includes('27b')) return 2
  return 3
}

/**
 * Resolve any identifier (DSH id `"1"`, modelKey `"m/1"`, router slug `"qwen4-35b-a3b"`,
 * display name `"Qwen4-35B-A3B"`, short name `"Qwen4"`, plus legacy `"qwen3.6"` aliases)
 * to its registry entry.
 */
export function resolveModelEntry(raw: string | undefined | null): ModelRegistryEntry | undefined {
  if (!raw) return undefined
  const trimmed = raw.trim()
  if (!trimmed) return undefined

  // Exact DSH id or provider-prefixed key (e.g. "m/1" -> "1")
  const bareId = trimmed.includes('/') ? trimmed.slice(trimmed.lastIndexOf('/') + 1) : trimmed
  for (const entry of MODEL_REGISTRY) {
    if (
      entry.dshModelId === bareId ||
      entry.modelKey === trimmed ||
      entry.routerName === trimmed.toLowerCase() ||
      entry.displayName.toLowerCase() === trimmed.toLowerCase() ||
      entry.shortName.toLowerCase() === trimmed.toLowerCase()
    ) {
      return entry
    }
  }

  const cleaned = cleanModelName(trimmed).toLowerCase()
  for (const entry of MODEL_REGISTRY) {
    if (
      entry.routerName === cleaned ||
      entry.displayName.toLowerCase() === cleaned ||
      entry.shortName.toLowerCase() === cleaned
    ) {
      return entry
    }
  }

  if (cleaned.includes('qwen4') || cleaned.includes('3.6') || cleaned.includes('35b') || cleaned.includes('a3b')) return MODEL_REGISTRY[0]
  if (cleaned.includes('gemma') || cleaned.includes('26b') || cleaned.includes('a4b')) return MODEL_REGISTRY[1]
  if (cleaned.includes('3.8') || cleaned.includes('27b')) return MODEL_REGISTRY[2]
  return undefined
}

export function toRouterName(idOrName: string): string {
  return resolveModelEntry(idOrName)?.routerName ?? slugifyModel(idOrName)
}

export function toDshModelId(idOrName: string): DshModelId | undefined {
  return resolveModelEntry(idOrName)?.dshModelId
}

export function isGemmaModel(idOrName: string | undefined | null): boolean {
  return resolveModelEntry(idOrName)?.dshModelId === '2'
}

export function themeForModelName(name: string | undefined | null): HarnessThemeTone {
  const entry = resolveModelEntry(name)
  if (entry) return entry.theme
  if (!name) return 'purple'
  return name.toLowerCase().includes('gemma') ? 'blue' : 'purple'
}

export function roleForModelName(name: string | undefined | null): ModelRole {
  const entry = resolveModelEntry(name)
  if (entry) return entry.role
  if (!name) return 'planner'
  const lower = name.toLowerCase()
  if (lower.includes('gemma')) return 'assistant'
  if (lower.includes('3.8') || lower.includes('27b')) return 'coder'
  return 'planner'
}

export function roleLabel(role: ModelRole): string {
  switch (role) {
    case 'planner': return 'Planner'
    case 'coder': return 'Builder'
    case 'assistant': return 'Assistant'
    case 'custom': return 'Custom'
  }
}

export const ALL_HARNESS_TOOLS = [
  'read',
  'read_image',
  'glob',
  'grep',
  'edit',
  'write',
  'apply_patch',
  'bash',
  'web_search',
  'web_fetch',
  'ask_user_question',
] as const

/**
 * Hardware-tested default LocalModelConfig (v4) per §5.2.
 */
export function defaultConfigForModel(modelKey: string, rawDisplayName: string): LocalModelConfig {
  const entry = resolveModelEntry(modelKey) ?? resolveModelEntry(rawDisplayName)

  if (entry?.dshModelId === '1') {
    return {
      modelKey: entry.modelKey,
      dshModelId: '1',
      routerName: entry.routerName,
      slug: entry.routerName,
      displayName: entry.displayName,
      shortName: entry.shortName,
      architecture: entry.architecture,
      quantLabel: entry.quantLabel,
      sizeLabel: entry.sizeLabel,
      baseWeightsGb: entry.baseWeightsGb,
      maxContextLength: entry.maxContextLength,
      maxLayers: entry.maxLayers,
      isMoe: true,
      role: 'planner',
      ggufPath: entry.ggufPath,
      mmprojPath: entry.mmprojPath,
      mmprojOffload: false,
      contextLength: 163840,
      autoFit: true,
      gpuOffloadLayers: 40,
      cpuThreads: 8,
      cpuThreadsBatch: 10,
      evalBatchSize: 1024,
      physicalBatchSize: 512,
      maxConcurrentPredictions: 1,
      unifiedKvCache: false,
      contextCheckpoints: 32,
      reasoningBudgetMessage: '',
      ropeFreqBaseEnabled: false,
      ropeFreqBase: 10000000,
      ropeFreqScaleEnabled: false,
      ropeFreqScale: 1,
      offloadKvCacheToGpu: true,
      keepModelInMemory: false,
      tryMmap: true,
      onDemandTensorLoading: 'Enabled',
      seedEnabled: false,
      seed: 42,
      numExperts: 8,
      defaultUsedExperts: 8,
      maxExperts: 256,
      moeCpuLayers: 36,
      moeExpertCacheMiB: 0,
      speculativeDecoding: 'Off',
      chatTemplate: '',
      flashAttention: true,
      kCacheQuantEnabled: true,
      kCacheQuant: 'Q4_0',
      vCacheQuantEnabled: true,
      vCacheQuant: 'Q4_0',
      llamaArgsOverrideEnabled: false,
      llamaArgsOverride: '',
      rememberSettings: true,
      handoffThresholdPct: 85,
      allowedTools: [...ALL_HARNESS_TOOLS],
    }
  }

  if (entry?.dshModelId === '2') {
    return {
      modelKey: entry.modelKey,
      dshModelId: '2',
      routerName: entry.routerName,
      slug: entry.routerName,
      displayName: entry.displayName,
      shortName: entry.shortName,
      architecture: entry.architecture,
      quantLabel: entry.quantLabel,
      sizeLabel: entry.sizeLabel,
      baseWeightsGb: entry.baseWeightsGb,
      maxContextLength: entry.maxContextLength,
      maxLayers: entry.maxLayers,
      isMoe: true,
      role: 'assistant',
      ggufPath: entry.ggufPath,
      mmprojPath: entry.mmprojPath,
      mmprojOffload: false,
      contextLength: 163840,
      autoFit: true,
      gpuOffloadLayers: 30,
      cpuThreads: 8,
      cpuThreadsBatch: 10,
      evalBatchSize: 1024,
      physicalBatchSize: 1024,
      maxConcurrentPredictions: 1,
      unifiedKvCache: false,
      contextCheckpoints: 32,
      reasoningBudgetMessage: '',
      ropeFreqBaseEnabled: false,
      ropeFreqBase: 1000000,
      ropeFreqScaleEnabled: false,
      ropeFreqScale: 1,
      offloadKvCacheToGpu: true,
      keepModelInMemory: false,
      tryMmap: true,
      onDemandTensorLoading: 'Auto',
      seedEnabled: false,
      seed: 42,
      numExperts: 8,
      defaultUsedExperts: 8,
      maxExperts: 128,
      moeCpuLayers: 26,
      moeExpertCacheMiB: 0,
      speculativeDecoding: 'Off',
      chatTemplate: '',
      flashAttention: true,
      kCacheQuantEnabled: true,
      kCacheQuant: 'Q4_0',
      vCacheQuantEnabled: true,
      vCacheQuant: 'Q4_0',
      llamaArgsOverrideEnabled: false,
      llamaArgsOverride: '',
      rememberSettings: true,
      handoffThresholdPct: 85,
      allowedTools: [...GEMMA_READONLY_TOOLS],
    }
  }

  if (entry?.dshModelId === '3') {
    return {
      modelKey: entry.modelKey,
      dshModelId: '3',
      routerName: entry.routerName,
      slug: entry.routerName,
      displayName: entry.displayName,
      shortName: entry.shortName,
      architecture: entry.architecture,
      quantLabel: entry.quantLabel,
      sizeLabel: entry.sizeLabel,
      baseWeightsGb: entry.baseWeightsGb,
      maxContextLength: entry.maxContextLength,
      maxLayers: entry.maxLayers,
      isMoe: false,
      role: 'coder',
      ggufPath: entry.ggufPath,
      mmprojPath: entry.mmprojPath,
      mmprojOffload: false,
      contextLength: 65536,
      autoFit: false,
      gpuOffloadLayers: 20,
      cpuThreads: 8,
      cpuThreadsBatch: 10,
      evalBatchSize: 512,
      physicalBatchSize: 256,
      maxConcurrentPredictions: 1,
      unifiedKvCache: false,
      contextCheckpoints: 32,
      reasoningBudgetMessage: '',
      ropeFreqBaseEnabled: false,
      ropeFreqBase: 10000000,
      ropeFreqScaleEnabled: false,
      ropeFreqScale: 1,
      offloadKvCacheToGpu: false,
      keepModelInMemory: false,
      tryMmap: true,
      onDemandTensorLoading: 'Auto',
      seedEnabled: false,
      seed: 42,
      numExperts: 0,
      defaultUsedExperts: 0,
      maxExperts: 0,
      moeCpuLayers: 0,
      moeExpertCacheMiB: 0,
      speculativeDecoding: 'Off',
      chatTemplate: '',
      flashAttention: true,
      kCacheQuantEnabled: true,
      kCacheQuant: 'Q8_0',
      vCacheQuantEnabled: true,
      vCacheQuant: 'Q4_0',
      llamaArgsOverrideEnabled: false,
      llamaArgsOverride: '',
      rememberSettings: true,
      handoffThresholdPct: 80,
      allowedTools: [...ALL_HARNESS_TOOLS],
    }
  }

  const displayName = cleanModelName(rawDisplayName)
  const slug = slugifyModel(displayName)
  return {
    modelKey,
    dshModelId: modelKey.includes('/') ? modelKey.slice(modelKey.lastIndexOf('/') + 1) : modelKey,
    routerName: slug,
    slug,
    displayName,
    shortName: displayName,
    architecture: 'llama',
    quantLabel: 'Q4_K_M',
    sizeLabel: 'Local',
    baseWeightsGb: 8.0,
    maxContextLength: 131072,
    maxLayers: 40,
    isMoe: false,
    role: 'custom',
    ggufPath: '',
    mmprojPath: '',
    mmprojOffload: false,
    contextLength: 32768,
    autoFit: false,
    gpuOffloadLayers: 32,
    cpuThreads: 8,
    cpuThreadsBatch: 10,
    evalBatchSize: 1024,
    physicalBatchSize: 512,
    maxConcurrentPredictions: 1,
    unifiedKvCache: false,
    contextCheckpoints: 32,
    reasoningBudgetMessage: '',
    ropeFreqBaseEnabled: false,
    ropeFreqBase: 1000000,
    ropeFreqScaleEnabled: false,
    ropeFreqScale: 1,
    offloadKvCacheToGpu: true,
    keepModelInMemory: false,
    tryMmap: true,
    onDemandTensorLoading: 'Auto',
    seedEnabled: false,
    seed: 42,
    numExperts: 0,
    defaultUsedExperts: 0,
    maxExperts: 0,
    moeCpuLayers: 0,
    moeExpertCacheMiB: 0,
    speculativeDecoding: 'Off',
    chatTemplate: '',
    flashAttention: true,
    kCacheQuantEnabled: false,
    kCacheQuant: 'F16',
    vCacheQuantEnabled: false,
    vCacheQuant: 'F16',
    llamaArgsOverrideEnabled: false,
    llamaArgsOverride: '',
    rememberSettings: true,
    handoffThresholdPct: 80,
    allowedTools: ['read', 'glob', 'grep'],
  }
}

export function buildDefaultConfigsMap(): Record<string, LocalModelConfig> {
  const out: Record<string, LocalModelConfig> = {}
  for (const entry of MODEL_REGISTRY) {
    out[entry.modelKey] = defaultConfigForModel(entry.modelKey, entry.displayName)
  }
  return out
}

/**
 * Calibrated approximate GPU VRAM and Total RAM+VRAM footprint in GB.
 * Calibrated against measured §5.2 peaks (Qwen3.6 ~5.89GB, Gemma4 ~6.36GB, Qwen3.8 ~6.34GB).
 */
export function estimateModelMemoryGb(cfg: LocalModelConfig): { gpuGb: number; totalGb: number } {
  const quantScale = (enabled: boolean, q: KvCacheQuant): number => {
    if (!enabled || q === 'F16') return 1.0
    if (q === 'Q8_0') return 0.55
    return 0.32
  }
  const kvScale = (
    quantScale(cfg.kCacheQuantEnabled, cfg.kCacheQuant) +
    quantScale(cfg.vCacheQuantEnabled, cfg.vCacheQuant)
  ) / 2
  const kvPer100k = cfg.isMoe ? 1.55 : 5.2
  const slots = cfg.unifiedKvCache ? 1 : Math.max(1, cfg.maxConcurrentPredictions)
  const kvGb = (cfg.contextLength / 100000) * kvPer100k * kvScale * slots
  const computeBufGb = Math.max(0.35, (cfg.physicalBatchSize / 1024) * 0.45)

  const offloadRatio = cfg.maxLayers > 0 ? Math.min(1, cfg.gpuOffloadLayers / cfg.maxLayers) : 0
  const moeCpuRatio = cfg.isMoe && cfg.maxLayers > 0 ? Math.min(1, cfg.moeCpuLayers / cfg.maxLayers) : 0

  // MoE routed experts kept on CPU reduce GPU weight footprint dramatically (~84% of MoE weights are experts)
  const activeGpuWeightsRatio = cfg.isMoe
    ? offloadRatio * (1 - 0.84 * moeCpuRatio)
    : offloadRatio

  const gpuWeights = cfg.baseWeightsGb * activeGpuWeightsRatio
  const gpuKv = cfg.offloadKvCacheToGpu ? kvGb : 0
  const mmprojGb = cfg.mmprojPath ? 0.95 : 0
  const gpuMmproj = cfg.mmprojPath && cfg.mmprojOffload ? mmprojGb : 0
  const gpuGb = Math.max(0.2, gpuWeights + gpuKv + computeBufGb + gpuMmproj)
  const totalGb = Math.max(gpuGb, cfg.baseWeightsGb + kvGb + computeBufGb + mmprojGb)

  return {
    gpuGb: Math.round(gpuGb * 100) / 100,
    totalGb: Math.round(totalGb * 100) / 100,
  }
}
