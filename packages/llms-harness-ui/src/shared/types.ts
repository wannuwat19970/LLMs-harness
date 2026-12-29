/**
 * Shared types for LLMs Harness (Phase 2A + 2B).
 * Must remain free of Node built-ins and React so both host and client bundles can import it.
 */

export type HarnessThemeTone = 'purple' | 'blue'
export type ModelRole = 'planner' | 'coder' | 'assistant' | 'custom'
export type KvCacheQuant = 'F16' | 'Q8_0' | 'Q4_0'
export type OnDemandTensorMode = 'Auto' | 'Enabled' | 'Disabled'
export type SpeculativeMode = 'Off' | 'Draft Model'
export type HarnessModeId = 'minimal' | 'standard' | 'ptc'
export type DshModelId = '1' | '2' | '3'
export type EffortLevel = 'off' | 'low' | 'medium' | 'high'

export interface HarnessModeDefinition {
  id: HarnessModeId
  name: 'Lite' | 'Build' | 'Batch'
  description: string
}

export interface MeasuredModelStats {
  vramPeakGb: number
  ramPeakGb: number
  loadSeconds: number
  prefillTps: number
  decodeTps: number
  at: string
}

export interface LocalModelConfig {
  modelKey: string
  dshModelId: DshModelId | string
  routerName: string
  slug: string
  displayName: string
  shortName: string
  architecture: string
  quantLabel: string
  sizeLabel: string
  /** Base GGUF weights size in GB (used for live memory estimate) */
  baseWeightsGb: number
  maxContextLength: number
  maxLayers: number
  isMoe: boolean
  role: ModelRole
  ggufPath: string
  mmprojPath: string
  mmprojOffload: boolean
  /** Primary Load Settings (LM Studio parity) */
  contextLength: number
  autoFit: boolean
  gpuOffloadLayers: number
  cpuThreads: number
  cpuThreadsBatch: number
  evalBatchSize: number
  physicalBatchSize: number
  maxConcurrentPredictions: number
  unifiedKvCache: boolean
  contextCheckpoints: number
  reasoningBudgetMessage: string
  ropeFreqBaseEnabled: boolean
  ropeFreqBase: number
  ropeFreqScaleEnabled: boolean
  ropeFreqScale: number
  offloadKvCacheToGpu: boolean
  keepModelInMemory: boolean
  /** Advanced Settings (LM Studio parity) */
  tryMmap: boolean
  onDemandTensorLoading: OnDemandTensorMode
  seedEnabled: boolean
  seed: number
  numExperts: number
  defaultUsedExperts: number
  maxExperts: number
  moeCpuLayers: number
  moeExpertCacheMiB: number
  speculativeDecoding: SpeculativeMode
  chatTemplate: string
  flashAttention: boolean
  kCacheQuantEnabled: boolean
  kCacheQuant: KvCacheQuant
  vCacheQuantEnabled: boolean
  vCacheQuant: KvCacheQuant
  llamaArgsOverrideEnabled: boolean
  llamaArgsOverride: string
  /** Footer toggles & harness metadata */
  rememberSettings: boolean
  handoffThresholdPct: number
  allowedTools: string[]
  /** Real hardware telemetry populated after model load / requests */
  measured?: MeasuredModelStats
}

export type EngineStatus =
  | 'starting'
  | 'idle'
  | 'loading'
  | 'ready'
  | 'unloading'
  | 'engine_down'
  | 'error'

export interface EngineState {
  status: EngineStatus
  /** DSH model id ("1" | "2" | "3") currently loaded or loading */
  modelId?: string
  /** Router slug (e.g. "qwen3.6-35b-a3b") currently loaded or loading */
  routerName?: string
  startedAt?: number
  loadedAt?: number
  elapsedMs?: number
  progress?: string
  error?: string
  /** Set when proxy could not bind 127.0.0.1:1234 (e.g. LM Studio server running) */
  port1234Error?: string
  /** True when a config change for a non-active model waits for the next load */
  pendingRestart?: boolean
  /** Whether the active llama-server build supports per-request reasoning budgets */
  budgetSupported?: boolean
  /** Absolute path to the hidden workspace-free Casual Chat directory (`No Workspace`) */
  casualWorkspacePath?: string
  logTail?: string[]
}

export interface RequestTelemetry {
  id: string
  timestamp: number
  modelId: string
  routerName: string
  promptTokens: number
  cachedTokens: number
  prefillTps: number | null
  outputTokens: number
  decodeTps: number | null
  ctxUsed: number
  ctxSize: number
  durationMs: number
  effort: EffortLevel
}

export interface SystemTelemetry {
  vramUsedMiB: number | null
  vramTotalMiB: number | null
  gpuUtilPct: number | null
  gpuTempC: number | null
  llamaRssMiB: number | null
  peakVramMiB: number | null
  peakRamMiB: number | null
  updatedAt: number
}

export interface KeepAwakeStatus {
  active: boolean
  reasons: string[]
  supported: boolean
  pid: number | null
}

export interface TelemetrySnapshot {
  latestRequest: RequestTelemetry | null
  recentRequests: RequestTelemetry[]
  system: SystemTelemetry
  /** Rolling median prefill tokens/sec per DSH model id ("1" | "2" | "3") */
  rollingPrefillTps: Record<string, number>
}

export interface TurnMemoryEntry {
  path: string
  mode: 'create' | 'append' | 'replace_section'
  commitHash: string | null
  label: string
}

export interface TurnSourceEntry {
  url: string
  title: string
  domain: string
  kind: 'search' | 'fetch'
}

export interface SessionTurnMemoriesResponse {
  sessionId: string
  turns: Record<string, TurnMemoryEntry[]>
  sourcesByTurn?: Record<string, TurnSourceEntry[]>
}

export interface RetryMutatingToolCall {
  name: string
  summary: string
}

export interface RetryInspection {
  canRetry: boolean
  reason?: string
  sessionId: string
  latestTurn: number
  /** Seq right before the latest turn started (-1 if Turn 1) */
  prevTurnEndSeq: number
  /** Latest user message content blocks (text, image, file refs) */
  userContent: unknown[]
  /** Assistant message id of the latest turn, if any */
  lastAssistantMessageId?: string
  /** Whether the latest turn ended in an error with no assistant text */
  failedWithoutAssistant: boolean
  /** Mutating tool calls run during the latest attempt */
  mutatingToolCalls: RetryMutatingToolCall[]
  /** Session title (if custom) and workspace/preset metadata */
  cwd?: string
  agentPreset?: string
  title?: string
}

export interface HarnessBridge {
  // engine
  getEngineState(): Promise<EngineState>
  load(modelId: DshModelId): Promise<{ ok: boolean; error?: string }>
  unload(): Promise<{ ok: boolean; error?: string }>
  retryEngine(): Promise<{ ok: boolean; error?: string }>
  retryProxy(): Promise<{ ok: boolean; error?: string }>
  getLogTail(lines?: number): Promise<string[]>
  // config
  getConfigs(): Promise<Record<string, LocalModelConfig>>
  saveConfig(
    cfg: LocalModelConfig,
    opts: { remember: boolean; reload: boolean },
  ): Promise<{ ok: boolean; error?: string; config?: LocalModelConfig }>
  resetConfig(modelId: string): Promise<LocalModelConfig>
  // telemetry
  getTelemetry(): Promise<TelemetrySnapshot>
  // retry inspection & session management
  inspectRetry(sessionId: string): Promise<RetryInspection>
  inspectTurnMemories(sessionId: string): Promise<SessionTurnMemoriesResponse>
  undoVaultCommit(commit: string): Promise<{ ok: boolean; hash?: string | null; paths?: string[]; error?: string }>
  deleteSession(sessionId: string): Promise<{ ok: boolean; deletedDirs: number; error?: string }>
  // events (subscribe)
  onEngineState(cb: (s: EngineState) => void): () => void
  onTelemetry(cb: (t: TelemetrySnapshot) => void): () => void
  onConfigChanged(cb: (cfgs: Record<string, LocalModelConfig>) => void): () => void
}
