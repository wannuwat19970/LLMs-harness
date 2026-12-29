window.__ModuleLoader__.load({
  id: "llms-harness-ui",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });
"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name2 in all)
    __defProp(target, name2, { get: all[name2], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// packages/llms-harness-ui/src/client/index.ts
var index_exports = {};
__export(index_exports, {
  apply: () => apply,
  inject: () => inject,
  name: () => name
});
module.exports = __toCommonJS(index_exports);

// packages/llms-harness-ui/src/shared/tool-policy.ts
var PLANNER_ALLOWED_TOOLS = [
  "read",
  "read_image",
  "glob",
  "grep",
  "working_directory",
  "web_search",
  "web_fetch",
  "vault_search",
  "vault_read",
  "vault_write",
  "ask_user_question",
  "todo_write",
  "create_goal",
  "update_goal",
  "get_goal",
  "edit",
  "write",
  "bash",
  "discord_send",
  "run_gpu_job",
  "visual_check",
  "record_rollout",
  "render_plot_preview"
];
var BUILDER_ALLOWED_TOOLS = [
  "read",
  "read_image",
  "edit",
  "write",
  "glob",
  "grep",
  "working_directory",
  "web_search",
  "web_fetch",
  "vault_search",
  "bash",
  "job_output",
  "job_kill",
  "job_list",
  "ask_user_question",
  "todo_write",
  "create_goal",
  "update_goal",
  "get_goal",
  "discord_send",
  "run_gpu_job",
  "visual_check",
  "record_rollout",
  "render_plot_preview"
];
var GEMMA_READONLY_TOOLS = [
  "read",
  "read_image",
  "glob",
  "grep",
  "web_search",
  "web_fetch",
  "vault_search",
  "vault_read",
  "vault_write",
  "schedule",
  "ask_user_question",
  "working_directory",
  "present",
  "session_search",
  "session_event_search",
  "session_trace",
  "session_event_trace",
  "session_event_read",
  "get_goal",
  "team_task_list",
  "team_task_get",
  "job_list",
  "job_output",
  "terminal_list",
  "terminal_read",
  "list_agents",
  "list_subagent_models",
  "cordis_inspect_list",
  "cordis_inspect_query"
];
var CASUAL_ALLOWED_TOOLS = [
  "web_search",
  "web_fetch",
  "vault_search",
  "vault_read",
  "vault_write",
  "schedule",
  "ask_user_question"
];
var PLANNER_ALLOWLIST_SET = new Set(PLANNER_ALLOWED_TOOLS);
var BUILDER_ALLOWLIST_SET = new Set(BUILDER_ALLOWED_TOOLS);
var GEMMA_ALLOWLIST_SET = new Set(GEMMA_READONLY_TOOLS);
var CASUAL_ALLOWLIST_SET = new Set(CASUAL_ALLOWED_TOOLS);
function getAllowedToolsForModel(modelIdOrName) {
  const entry = resolveModelEntry(modelIdOrName);
  if (!entry) return BUILDER_ALLOWED_TOOLS;
  if (entry.dshModelId === "1" || entry.role === "planner") return PLANNER_ALLOWED_TOOLS;
  if (entry.dshModelId === "2" || entry.role === "assistant") return GEMMA_READONLY_TOOLS;
  return BUILDER_ALLOWED_TOOLS;
}

// packages/llms-harness-ui/src/shared/model-registry.ts
var MODEL_REGISTRY = [
  {
    dshModelId: "1",
    modelKey: "m/1",
    routerName: "qwen4-35b-a3b",
    displayName: "Qwen4-35B-A3B",
    shortName: "Qwen4",
    role: "planner",
    theme: "purple",
    isMoe: true,
    architecture: "qwen4exp",
    maxLayers: 40,
    maxContextLength: 1048576,
    contextWindow: 163840,
    maxTokens: 32768,
    defaultUsedExperts: 8,
    maxExperts: 256,
    quantLabel: "UD-IQ4_XS",
    sizeLabel: "35B-A3B",
    baseWeightsGb: 20.52,
    ggufPath: "/home/wannuwat_s/.lmstudio/models/unsloth/Qwen4-35B-A3B-GGUF/Qwen4-35B-A3B-UD-IQ4_XS-00001-of-00002.gguf",
    mmprojPath: "/home/wannuwat_s/.lmstudio/models/unsloth/Qwen4-35B-A3B-GGUF/mmproj-BF16.gguf",
    thinkingToggleVar: "enable_thinking",
    templateSupportsReasoningEffort: true,
    templateReasoningEffortMap: { low: "low", medium: "high", high: "xhigh" }
  },
  {
    dshModelId: "2",
    modelKey: "m/2",
    routerName: "gemma4-26b-a4b",
    displayName: "Gemma4-26B-A4B",
    shortName: "Gemma",
    role: "assistant",
    theme: "blue",
    isMoe: true,
    architecture: "gemma4",
    maxLayers: 30,
    maxContextLength: 262144,
    contextWindow: 163840,
    maxTokens: 32768,
    defaultUsedExperts: 8,
    maxExperts: 128,
    quantLabel: "Q4_0",
    sizeLabel: "26B-A4B",
    baseWeightsGb: 13.45,
    ggufPath: "/home/wannuwat_s/.lmstudio/models/lmstudio-community/gemma-4-26B-A4B-it-QAT-GGUF/gemma-4-26B-A4B-it-QAT-Q4_0.gguf",
    mmprojPath: "/home/wannuwat_s/.lmstudio/models/lmstudio-community/gemma-4-26B-A4B-it-QAT-GGUF/mmproj-gemma-4-26B-A4B-it-QAT-BF16.gguf",
    thinkingToggleVar: "enable_thinking",
    templateSupportsReasoningEffort: false
  },
  {
    dshModelId: "3",
    modelKey: "m/3",
    routerName: "qwen3.8-27b",
    displayName: "Qwen3.8-27B",
    shortName: "Qwen3.8",
    role: "coder",
    theme: "purple",
    isMoe: false,
    architecture: "qwen35",
    maxLayers: 65,
    maxContextLength: 262144,
    contextWindow: 65536,
    maxTokens: 16384,
    defaultUsedExperts: 0,
    maxExperts: 0,
    quantLabel: "Q4_K_M",
    sizeLabel: "27B",
    baseWeightsGb: 15.66,
    ggufPath: "/home/wannuwat_s/.lmstudio/models/lmstudio-community/Qwen3.8-27B-GGUF/Qwen3.8-27B-Q4_K_M.gguf",
    mmprojPath: "/home/wannuwat_s/.lmstudio/models/lmstudio-community/Qwen3.8-27B-GGUF/mmproj-Qwen3.8-27B-BF16.gguf",
    thinkingToggleVar: "enable_thinking",
    templateSupportsReasoningEffort: true,
    templateReasoningEffortMap: { low: "low", medium: "medium", high: "xhigh" }
  }
];
var HARNESS_MODES = [
  {
    id: "minimal",
    name: "Lite",
    description: "Fast daily tasks, emails, vision, and terminal with minimal context use."
  },
  {
    id: "standard",
    name: "Build",
    description: "Full coding, file editing, search, and terminal tools for building projects."
  },
  {
    id: "ptc",
    name: "Batch",
    description: "Runs tools in code batches to filter, search, and process multiple files in one turn."
  }
];
function getHarnessMode(presetId) {
  const found = HARNESS_MODES.find((m) => m.id === presetId);
  return found ?? HARNESS_MODES[1];
}
function cleanModelName(name2) {
  return name2.replace(/[-_](?:q[0-9][-_a-z0-9]*|qat|fp16|bf16|iq[0-9][-_a-z0-9]*)$/i, "").trim();
}
function slugifyModel(name2) {
  return cleanModelName(name2).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
function modelOrderRank(name2) {
  const entry = resolveModelEntry(name2);
  if (entry) {
    if (entry.dshModelId === "1") return 0;
    if (entry.dshModelId === "2") return 1;
    if (entry.dshModelId === "3") return 2;
  }
  const lower = name2.toLowerCase();
  if (lower.includes("qwen4") || lower.includes("3.6") || lower.includes("35b") || lower.includes("a3b")) return 0;
  if (lower.includes("gemma")) return 1;
  if (lower.includes("3.8") || lower.includes("27b")) return 2;
  return 3;
}
function resolveModelEntry(raw) {
  if (!raw) return void 0;
  const trimmed = raw.trim();
  if (!trimmed) return void 0;
  const bareId = trimmed.includes("/") ? trimmed.slice(trimmed.lastIndexOf("/") + 1) : trimmed;
  for (const entry of MODEL_REGISTRY) {
    if (entry.dshModelId === bareId || entry.modelKey === trimmed || entry.routerName === trimmed.toLowerCase() || entry.displayName.toLowerCase() === trimmed.toLowerCase() || entry.shortName.toLowerCase() === trimmed.toLowerCase()) {
      return entry;
    }
  }
  const cleaned = cleanModelName(trimmed).toLowerCase();
  for (const entry of MODEL_REGISTRY) {
    if (entry.routerName === cleaned || entry.displayName.toLowerCase() === cleaned || entry.shortName.toLowerCase() === cleaned) {
      return entry;
    }
  }
  if (cleaned.includes("qwen4") || cleaned.includes("3.6") || cleaned.includes("35b") || cleaned.includes("a3b")) return MODEL_REGISTRY[0];
  if (cleaned.includes("gemma") || cleaned.includes("26b") || cleaned.includes("a4b")) return MODEL_REGISTRY[1];
  if (cleaned.includes("3.8") || cleaned.includes("27b")) return MODEL_REGISTRY[2];
  return void 0;
}
function isGemmaModel(idOrName) {
  return resolveModelEntry(idOrName)?.dshModelId === "2";
}
function themeForModelName(name2) {
  const entry = resolveModelEntry(name2);
  if (entry) return entry.theme;
  if (!name2) return "purple";
  return name2.toLowerCase().includes("gemma") ? "blue" : "purple";
}
function roleForModelName(name2) {
  const entry = resolveModelEntry(name2);
  if (entry) return entry.role;
  if (!name2) return "planner";
  const lower = name2.toLowerCase();
  if (lower.includes("gemma")) return "assistant";
  if (lower.includes("3.8") || lower.includes("27b")) return "coder";
  return "planner";
}
function roleLabel(role) {
  switch (role) {
    case "planner":
      return "Planner";
    case "coder":
      return "Builder";
    case "assistant":
      return "Assistant";
    case "custom":
      return "Custom";
  }
}
var ALL_HARNESS_TOOLS = [
  "read",
  "read_image",
  "glob",
  "grep",
  "edit",
  "write",
  "apply_patch",
  "bash",
  "web_search",
  "web_fetch",
  "ask_user_question"
];
function defaultConfigForModel(modelKey, rawDisplayName) {
  const entry = resolveModelEntry(modelKey) ?? resolveModelEntry(rawDisplayName);
  if (entry?.dshModelId === "1") {
    return {
      modelKey: entry.modelKey,
      dshModelId: "1",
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
      role: "planner",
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
      reasoningBudgetMessage: "",
      ropeFreqBaseEnabled: false,
      ropeFreqBase: 1e7,
      ropeFreqScaleEnabled: false,
      ropeFreqScale: 1,
      offloadKvCacheToGpu: true,
      keepModelInMemory: false,
      tryMmap: true,
      onDemandTensorLoading: "Enabled",
      seedEnabled: false,
      seed: 42,
      numExperts: 8,
      defaultUsedExperts: 8,
      maxExperts: 256,
      moeCpuLayers: 36,
      moeExpertCacheMiB: 0,
      speculativeDecoding: "Off",
      chatTemplate: "",
      flashAttention: true,
      kCacheQuantEnabled: true,
      kCacheQuant: "Q4_0",
      vCacheQuantEnabled: true,
      vCacheQuant: "Q4_0",
      llamaArgsOverrideEnabled: false,
      llamaArgsOverride: "",
      rememberSettings: true,
      handoffThresholdPct: 85,
      allowedTools: [...ALL_HARNESS_TOOLS]
    };
  }
  if (entry?.dshModelId === "2") {
    return {
      modelKey: entry.modelKey,
      dshModelId: "2",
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
      role: "assistant",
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
      reasoningBudgetMessage: "",
      ropeFreqBaseEnabled: false,
      ropeFreqBase: 1e6,
      ropeFreqScaleEnabled: false,
      ropeFreqScale: 1,
      offloadKvCacheToGpu: true,
      keepModelInMemory: false,
      tryMmap: true,
      onDemandTensorLoading: "Auto",
      seedEnabled: false,
      seed: 42,
      numExperts: 8,
      defaultUsedExperts: 8,
      maxExperts: 128,
      moeCpuLayers: 26,
      moeExpertCacheMiB: 0,
      speculativeDecoding: "Off",
      chatTemplate: "",
      flashAttention: true,
      kCacheQuantEnabled: true,
      kCacheQuant: "Q4_0",
      vCacheQuantEnabled: true,
      vCacheQuant: "Q4_0",
      llamaArgsOverrideEnabled: false,
      llamaArgsOverride: "",
      rememberSettings: true,
      handoffThresholdPct: 85,
      allowedTools: [...GEMMA_READONLY_TOOLS]
    };
  }
  if (entry?.dshModelId === "3") {
    return {
      modelKey: entry.modelKey,
      dshModelId: "3",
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
      role: "coder",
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
      reasoningBudgetMessage: "",
      ropeFreqBaseEnabled: false,
      ropeFreqBase: 1e7,
      ropeFreqScaleEnabled: false,
      ropeFreqScale: 1,
      offloadKvCacheToGpu: false,
      keepModelInMemory: false,
      tryMmap: true,
      onDemandTensorLoading: "Auto",
      seedEnabled: false,
      seed: 42,
      numExperts: 0,
      defaultUsedExperts: 0,
      maxExperts: 0,
      moeCpuLayers: 0,
      moeExpertCacheMiB: 0,
      speculativeDecoding: "Off",
      chatTemplate: "",
      flashAttention: true,
      kCacheQuantEnabled: true,
      kCacheQuant: "Q8_0",
      vCacheQuantEnabled: true,
      vCacheQuant: "Q4_0",
      llamaArgsOverrideEnabled: false,
      llamaArgsOverride: "",
      rememberSettings: true,
      handoffThresholdPct: 80,
      allowedTools: [...ALL_HARNESS_TOOLS]
    };
  }
  const displayName = cleanModelName(rawDisplayName);
  const slug = slugifyModel(displayName);
  return {
    modelKey,
    dshModelId: modelKey.includes("/") ? modelKey.slice(modelKey.lastIndexOf("/") + 1) : modelKey,
    routerName: slug,
    slug,
    displayName,
    shortName: displayName,
    architecture: "llama",
    quantLabel: "Q4_K_M",
    sizeLabel: "Local",
    baseWeightsGb: 8,
    maxContextLength: 131072,
    maxLayers: 40,
    isMoe: false,
    role: "custom",
    ggufPath: "",
    mmprojPath: "",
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
    reasoningBudgetMessage: "",
    ropeFreqBaseEnabled: false,
    ropeFreqBase: 1e6,
    ropeFreqScaleEnabled: false,
    ropeFreqScale: 1,
    offloadKvCacheToGpu: true,
    keepModelInMemory: false,
    tryMmap: true,
    onDemandTensorLoading: "Auto",
    seedEnabled: false,
    seed: 42,
    numExperts: 0,
    defaultUsedExperts: 0,
    maxExperts: 0,
    moeCpuLayers: 0,
    moeExpertCacheMiB: 0,
    speculativeDecoding: "Off",
    chatTemplate: "",
    flashAttention: true,
    kCacheQuantEnabled: false,
    kCacheQuant: "F16",
    vCacheQuantEnabled: false,
    vCacheQuant: "F16",
    llamaArgsOverrideEnabled: false,
    llamaArgsOverride: "",
    rememberSettings: true,
    handoffThresholdPct: 80,
    allowedTools: ["read", "glob", "grep"]
  };
}
function buildDefaultConfigsMap() {
  const out = {};
  for (const entry of MODEL_REGISTRY) {
    out[entry.modelKey] = defaultConfigForModel(entry.modelKey, entry.displayName);
  }
  return out;
}
function estimateModelMemoryGb(cfg) {
  const quantScale = (enabled, q) => {
    if (!enabled || q === "F16") return 1;
    if (q === "Q8_0") return 0.55;
    return 0.32;
  };
  const kvScale = (quantScale(cfg.kCacheQuantEnabled, cfg.kCacheQuant) + quantScale(cfg.vCacheQuantEnabled, cfg.vCacheQuant)) / 2;
  const kvPer100k = cfg.isMoe ? 1.55 : 5.2;
  const slots = cfg.unifiedKvCache ? 1 : Math.max(1, cfg.maxConcurrentPredictions);
  const kvGb = cfg.contextLength / 1e5 * kvPer100k * kvScale * slots;
  const computeBufGb = Math.max(0.35, cfg.physicalBatchSize / 1024 * 0.45);
  const offloadRatio = cfg.maxLayers > 0 ? Math.min(1, cfg.gpuOffloadLayers / cfg.maxLayers) : 0;
  const moeCpuRatio = cfg.isMoe && cfg.maxLayers > 0 ? Math.min(1, cfg.moeCpuLayers / cfg.maxLayers) : 0;
  const activeGpuWeightsRatio = cfg.isMoe ? offloadRatio * (1 - 0.84 * moeCpuRatio) : offloadRatio;
  const gpuWeights = cfg.baseWeightsGb * activeGpuWeightsRatio;
  const gpuKv = cfg.offloadKvCacheToGpu ? kvGb : 0;
  const mmprojGb = cfg.mmprojPath ? 0.95 : 0;
  const gpuMmproj = cfg.mmprojPath && cfg.mmprojOffload ? mmprojGb : 0;
  const gpuGb = Math.max(0.2, gpuWeights + gpuKv + computeBufGb + gpuMmproj);
  const totalGb = Math.max(gpuGb, cfg.baseWeightsGb + kvGb + computeBufGb + mmprojGb);
  return {
    gpuGb: Math.round(gpuGb * 100) / 100,
    totalGb: Math.round(totalGb * 100) / 100
  };
}

// packages/llms-harness-ui/src/client/model-config-store.ts
var import_react = require("react");
var SimpleStore = class {
  state;
  listeners = /* @__PURE__ */ new Set();
  constructor(initial) {
    this.state = initial;
  }
  getSnapshot = () => this.state;
  subscribe = (listener) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  set(updater) {
    const next = typeof updater === "function" ? updater(this.state) : updater;
    if (Object.is(next, this.state)) return;
    this.state = next;
    for (const l of this.listeners) l();
  }
};
function loadJson(key, fallback) {
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(key) : null;
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}
function saveJson(key, value) {
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(key, JSON.stringify(value));
  } catch {
  }
}
var activeThemeStore = new SimpleStore("purple");
var activeRoleStore = new SimpleStore("planner");
function setActiveModelTheme(modelName) {
  const tone = themeForModelName(modelName);
  const role = roleForModelName(modelName);
  activeThemeStore.set(tone);
  activeRoleStore.set(role);
  if (typeof document !== "undefined") {
    document.documentElement.dataset.lhTheme = tone;
    document.documentElement.dataset.lhRole = role;
  }
}
function useActiveTheme() {
  return (0, import_react.useSyncExternalStore)(activeThemeStore.subscribe, activeThemeStore.getSnapshot);
}
var MODEL_CFG_STORAGE_KEY = "llms-harness:model-configs:v4";
var DEFAULT_CONFIG_MAP = buildDefaultConfigsMap();
var initialConfigs = loadJson(MODEL_CFG_STORAGE_KEY, DEFAULT_CONFIG_MAP);
var modelConfigStore = new SimpleStore({
  configs: initialConfigs,
  hostSynced: false,
  activeModalTarget: null
});
function hydrateHostConfigs(hostConfigs) {
  const merged = { ...DEFAULT_CONFIG_MAP };
  for (const [key, cfg] of Object.entries(hostConfigs)) {
    const base = defaultConfigForModel(key, cfg.displayName);
    const clampedGpuLayers = typeof cfg.gpuOffloadLayers === "number" ? Math.max(0, Math.min(base.maxLayers, cfg.gpuOffloadLayers)) : base.gpuOffloadLayers;
    merged[base.modelKey] = {
      ...base,
      ...cfg,
      maxLayers: base.maxLayers,
      gpuOffloadLayers: clampedGpuLayers,
      displayName: cleanModelName(cfg.displayName || base.displayName)
    };
  }
  saveJson(MODEL_CFG_STORAGE_KEY, merged);
  modelConfigStore.set((prev) => ({
    ...prev,
    configs: merged,
    hostSynced: true
  }));
}
function getModelConfig(modelKey, displayName) {
  const cleaned = cleanModelName(displayName);
  const entry = resolveModelEntry(modelKey) ?? resolveModelEntry(cleaned);
  const lookupKey = entry?.modelKey ?? modelKey;
  const existing = modelConfigStore.getSnapshot().configs[lookupKey];
  const base = defaultConfigForModel(lookupKey, cleaned);
  if (existing && cleanModelName(existing.displayName) === base.displayName) {
    const clampedGpuLayers = typeof existing.gpuOffloadLayers === "number" ? Math.max(0, Math.min(base.maxLayers, existing.gpuOffloadLayers)) : base.gpuOffloadLayers;
    return {
      ...base,
      ...existing,
      maxLayers: base.maxLayers,
      gpuOffloadLayers: clampedGpuLayers,
      displayName: base.displayName
    };
  }
  return base;
}
function saveModelConfig(cfg) {
  const normalized = { ...cfg, displayName: cleanModelName(cfg.displayName) };
  modelConfigStore.set((prev) => {
    const configs = { ...prev.configs, [normalized.modelKey]: normalized };
    if (normalized.rememberSettings) saveJson(MODEL_CFG_STORAGE_KEY, configs);
    return { ...prev, configs };
  });
}
function openModelConfigModal(modelKey, displayName) {
  modelConfigStore.set((prev) => ({
    ...prev,
    activeModalTarget: { modelKey, displayName: cleanModelName(displayName) }
  }));
}
function closeModelConfigModal() {
  modelConfigStore.set((prev) => ({
    ...prev,
    activeModalTarget: null
  }));
}
function useModelConfigState() {
  return (0, import_react.useSyncExternalStore)(modelConfigStore.subscribe, modelConfigStore.getSnapshot);
}

// packages/llms-harness-ui/src/client/PixelIcons.tsx
var import_react2 = require("react");
var import_jsx_runtime = require("react/jsx-runtime");
var QWEN_OUTER_PATH = "M28.30 5.66C29.78 5.45 31.48 5.57 32.90 6.17C34.33 6.76 35.65 8.23 36.84 9.21C38.04 10.19 38.80 11.56 40.05 12.07C41.30 12.57 42.81 12.12 44.35 12.24C45.89 12.36 47.86 12.23 49.30 12.79C50.73 13.35 52.04 14.44 52.96 15.62C53.88 16.80 54.62 18.33 54.82 19.86C55.02 21.39 54.42 23.28 54.16 24.80C53.90 26.32 53.10 27.67 53.29 29.01C53.48 30.34 54.62 31.42 55.29 32.81C55.95 34.21 57.06 35.85 57.29 37.37C57.51 38.90 57.22 40.58 56.66 41.96C56.10 43.35 55.15 44.76 53.92 45.70C52.70 46.64 50.76 47.05 49.32 47.59C47.87 48.13 46.30 48.11 45.24 48.94C44.17 49.77 43.81 51.30 42.94 52.57C42.06 53.85 41.19 55.62 39.99 56.58C38.78 57.55 37.18 58.13 35.70 58.34C34.22 58.55 32.52 58.43 31.10 57.83C29.67 57.24 28.35 55.77 27.16 54.79C25.96 53.81 25.20 52.44 23.95 51.93C22.70 51.43 21.19 51.88 19.65 51.76C18.11 51.64 16.14 51.77 14.70 51.21C13.27 50.65 11.96 49.56 11.04 48.38C10.12 47.20 9.38 45.67 9.18 44.14C8.98 42.61 9.58 40.72 9.84 39.20C10.10 37.68 10.90 36.33 10.71 34.99C10.52 33.66 9.38 32.58 8.71 31.19C8.05 29.79 6.94 28.15 6.71 26.63C6.49 25.10 6.78 23.42 7.34 22.04C7.90 20.65 8.85 19.24 10.08 18.30C11.30 17.36 13.24 16.95 14.68 16.41C16.13 15.87 17.70 15.89 18.76 15.06C19.83 14.23 20.19 12.70 21.06 11.43C21.94 10.15 22.81 8.38 24.01 7.42C25.22 6.45 26.82 5.87 28.30 5.66Z";
var QWEN_WHITE_PATH = "M12.77 20.90L51.23 20.90L47.65 27.10L16.35 27.10ZM18.80 41.20L39.01 41.20L35.58 47.13L15.38 47.13ZM51.23 20.90L32.00 54.20L28.42 48.00L44.07 20.90ZM30.63 15.97L20.53 33.47L17.10 27.53L27.21 10.04ZM32.00 54.20L12.77 20.90L19.93 20.90L35.58 48.00ZM46.57 38.83L36.46 21.33L43.31 21.33L53.42 38.83Z";
var GEMMA_STAR_PATH = "M32.00 7.20C32.00 23.07 40.93 32.00 56.80 32.00C40.93 32.00 32.00 40.93 32.00 56.80C32.00 40.93 23.07 32.00 7.20 32.00C23.07 32.00 32.00 23.07 32.00 7.20Z";
function QwenPixelIcon({ size = 24, className, style }) {
  const gradId = (0, import_react2.useId)();
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
    "svg",
    {
      xmlns: "http://www.w3.org/2000/svg",
      viewBox: "4 4 56 56",
      width: size,
      height: size,
      "aria-hidden": "true",
      className,
      style: { width: size, height: size, display: "inline-block", flexShrink: 0, ...style },
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("defs", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("linearGradient", { id: gradId, x1: "10", y1: "6", x2: "54", y2: "58", gradientUnits: "userSpaceOnUse", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("stop", { offset: "0%", stopColor: "#3f38ad" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("stop", { offset: "50%", stopColor: "#524ac6" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("stop", { offset: "100%", stopColor: "#625ae6" })
        ] }) }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: QWEN_OUTER_PATH, fill: `url(#${gradId})` }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: QWEN_WHITE_PATH, fill: "#ffffff" })
      ]
    }
  );
}
function GemmaPixelIcon({ size = 24, className, style }) {
  const gradId = (0, import_react2.useId)();
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
    "svg",
    {
      xmlns: "http://www.w3.org/2000/svg",
      viewBox: "5 5 54 54",
      width: size,
      height: size,
      "aria-hidden": "true",
      className,
      style: { width: size, height: size, display: "inline-block", flexShrink: 0, ...style },
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("defs", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("linearGradient", { id: gradId, x1: "8", y1: "26", x2: "56", y2: "38", gradientUnits: "userSpaceOnUse", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("stop", { offset: "0%", stopColor: "#9268c2" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("stop", { offset: "30%", stopColor: "#6a7bcd" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("stop", { offset: "65%", stopColor: "#438ed8" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("stop", { offset: "100%", stopColor: "#1ca2e4" })
        ] }) }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: GEMMA_STAR_PATH, fill: `url(#${gradId})` })
      ]
    }
  );
}
function ModelPixelIcon({
  name: name2,
  size = 24,
  className,
  style
}) {
  const lower = name2.toLowerCase();
  if (lower.includes("gemma")) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(GemmaPixelIcon, { size, className, style });
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(QwenPixelIcon, { size, className, style });
}

// packages/llms-harness-ui/src/client/svg-data.ts
var HARNESS_PURPLE_DATA_URI = "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA4MzggMTI4IiB3aWR0aD0iODM4IiBoZWlnaHQ9IjEyOCI+CiAgICA8ZGVmcz4KICAgIDxsaW5lYXJHcmFkaWVudCBpZD0ibGgtZ3JhZC1wdXJwbGUiIGdyYWRpZW50VW5pdHM9InVzZXJTcGFjZU9uVXNlIiB4MT0iMCIgeTE9IjAiIHgyPSI4MTAiIHkyPSIwIj4KICAgICAgPHN0b3Agb2Zmc2V0PSIwJSIgc3RvcC1jb2xvcj0iIzYyNWFlNiIvPgogICAgICA8c3RvcCBvZmZzZXQ9IjIwJSIgc3RvcC1jb2xvcj0iIzZiNjBlZCIvPgogICAgICA8c3RvcCBvZmZzZXQ9IjM1JSIgc3RvcC1jb2xvcj0iI2IzOWRkYiIvPgogICAgICA8c3RvcCBvZmZzZXQ9IjcwJSIgc3RvcC1jb2xvcj0iI2VkZTdmNiIvPgogICAgICA8c3RvcCBvZmZzZXQ9IjEwMCUiIHN0b3AtY29sb3I9IiNmZmZmZmYiLz4KICAgIDwvbGluZWFyR3JhZGllbnQ+CiAgPC9kZWZzPgogIDxnIHRyYW5zZm9ybT0idHJhbnNsYXRlKDE0IDE0KSIgc2hhcGUtcmVuZGVyaW5nPSJnZW9tZXRyaWNQcmVjaXNpb24iPgogICAgPHBhdGggZD0iTTAgMEwwIDEwTTAgMEwxMCAwTTAgMTBMMCAyME0wIDIwTDAgMzBNMCAzMEwwIDQwTTAgNDBMMCA1ME0wIDUwTDAgNjBNMCA2MEwwIDcwTTAgNzBMMCA4ME0wIDgwTDAgOTBNMCA5MEwwIDEwME0wIDEwMEwxMCAxMDBNMTAgMEwyMCAwTTEwIDEwMEwyMCAxMDBNMjAgMEwyMCAxME0yMCAxMEwyMCAyME0yMCAyMEwyMCAzME0yMCAzMEwyMCA0ME0yMCA0MEwyMCA1ME0yMCA1MEwyMCA2ME0yMCA2MEwyMCA3ME0yMCA3MEwyMCA4ME0yMCA4MEwzMCA4ME0yMCAxMDBMMzAgMTAwTTMwIDgwTDQwIDgwTTMwIDEwMEw0MCAxMDBNNDAgODBMNTAgODBNNDAgMTAwTDUwIDEwME01MCA4MEw2MCA4ME01MCAxMDBMNjAgMTAwTTYwIDgwTDYwIDkwTTYwIDkwTDYwIDEwME03MCAwTDcwIDEwTTcwIDBMODAgME03MCAxMEw3MCAyME03MCAyMEw3MCAzME03MCAzMEw3MCA0ME03MCA0MEw3MCA1ME03MCA1MEw3MCA2ME03MCA2MEw3MCA3ME03MCA3MEw3MCA4ME03MCA4MEw3MCA5ME03MCA5MEw3MCAxMDBNNzAgMTAwTDgwIDEwME04MCAwTDkwIDBNODAgMTAwTDkwIDEwME05MCAwTDkwIDEwTTkwIDEwTDkwIDIwTTkwIDIwTDkwIDMwTTkwIDMwTDkwIDQwTTkwIDQwTDkwIDUwTTkwIDUwTDkwIDYwTTkwIDYwTDkwIDcwTTkwIDcwTDkwIDgwTTkwIDgwTDEwMCA4ME05MCAxMDBMMTAwIDEwME0xMDAgODBMMTEwIDgwTTEwMCAxMDBMMTEwIDEwME0xMTAgODBMMTIwIDgwTTExMCAxMDBMMTIwIDEwME0xMjAgODBMMTMwIDgwTTEyMCAxMDBMMTMwIDEwME0xMzAgODBMMTMwIDkwTTEzMCA5MEwxMzAgMTAwTTE0MCAwTDE0MCAxME0xNDAgMEwxNTAgME0xNDAgMTBMMTQwIDIwTTE0MCAyMEwxNDAgMzBNMTQwIDMwTDE0MCA0ME0xNDAgNDBMMTQwIDUwTTE0MCA1MEwxNDAgNjBNMTQwIDYwTDE0MCA3ME0xNDAgNzBMMTQwIDgwTTE0MCA4MEwxNDAgOTBNMTQwIDkwTDE0MCAxMDBNMTQwIDEwMEwxNTAgMTAwTTE1MCAwTDE2MCAwTTE1MCAxMDBMMTYwIDEwME0xNjAgMEwxNjAgMTBNMTYwIDEwTDE2MCAyME0xNjAgMjBMMTcwIDIwTTE2MCA0MEwxNjAgNTBNMTYwIDQwTDE3MCA0ME0xNjAgNTBMMTYwIDYwTTE2MCA2MEwxNjAgNzBNMTYwIDcwTDE2MCA4ME0xNjAgODBMMTYwIDkwTTE2MCA5MEwxNjAgMTAwTTE3MCAyMEwxNzAgMzBNMTcwIDMwTDE3MCA0ME0xNzAgNDBMMTcwIDUwTTE3MCA0MEwxODAgNDBNMTcwIDUwTDE3MCA2ME0xNzAgNjBMMTgwIDYwTTE4MCA0MEwxOTAgNDBNMTgwIDYwTDE5MCA2ME0xOTAgMjBMMTkwIDMwTTE5MCAyMEwyMDAgMjBNMTkwIDMwTDE5MCA0ME0xOTAgNDBMMTkwIDUwTTE5MCA0MEwyMDAgNDBNMTkwIDUwTDE5MCA2ME0yMDAgMEwyMDAgMTBNMjAwIDBMMjEwIDBNMjAwIDEwTDIwMCAyME0yMDAgNDBMMjAwIDUwTTIwMCA1MEwyMDAgNjBNMjAwIDYwTDIwMCA3ME0yMDAgNzBMMjAwIDgwTTIwMCA4MEwyMDAgOTBNMjAwIDkwTDIwMCAxMDBNMjAwIDEwMEwyMTAgMTAwTTIxMCAwTDIyMCAwTTIxMCAxMDBMMjIwIDEwME0yMjAgMEwyMjAgMTBNMjIwIDEwTDIyMCAyME0yMjAgMjBMMjIwIDMwTTIyMCAzMEwyMjAgNDBNMjIwIDQwTDIyMCA1ME0yMjAgNTBMMjIwIDYwTTIyMCA2MEwyMjAgNzBNMjIwIDcwTDIyMCA4ME0yMjAgODBMMjIwIDkwTTIyMCA5MEwyMjAgMTAwTTIzMCAwTDIzMCAxME0yMzAgMEwyNDAgME0yMzAgMTBMMjMwIDIwTTIzMCAyMEwyMzAgMzBNMjMwIDMwTDIzMCA0ME0yMzAgNDBMMjMwIDUwTTIzMCA1MEwyMzAgNjBNMjMwIDYwTDI0MCA2ME0yMzAgODBMMjMwIDkwTTIzMCA4MEwyNDAgODBNMjMwIDkwTDIzMCAxMDBNMjMwIDEwMEwyNDAgMTAwTTI0MCAwTDI1MCAwTTI0MCA2MEwyNTAgNjBNMjQwIDgwTDI1MCA4ME0yNDAgMTAwTDI1MCAxMDBNMjUwIDBMMjYwIDBNMjUwIDIwTDI1MCAzME0yNTAgMjBMMjYwIDIwTTI1MCAzMEwyNTAgNDBNMjUwIDQwTDI2MCA0ME0yNTAgNjBMMjYwIDYwTTI1MCA4MEwyNjAgODBNMjUwIDEwMEwyNjAgMTAwTTI2MCAwTDI3MCAwTTI2MCAyMEwyNzAgMjBNMjYwIDQwTDI3MCA0ME0yNjAgNjBMMjcwIDYwTTI2MCA4MEwyNzAgODBNMjYwIDEwMEwyNzAgMTAwTTI3MCAwTDI4MCAwTTI3MCAyMEwyODAgMjBNMjcwIDQwTDI4MCA0ME0yNzAgNjBMMjcwIDcwTTI3MCA3MEwyNzAgODBNMjcwIDEwMEwyODAgMTAwTTI4MCAwTDI5MCAwTTI4MCAyMEwyOTAgMjBNMjgwIDQwTDI5MCA0ME0yODAgMTAwTDI5MCAxMDBNMjkwIDBMMjkwIDEwTTI5MCAxMEwyOTAgMjBNMjkwIDQwTDI5MCA1ME0yOTAgNTBMMjkwIDYwTTI5MCA2MEwyOTAgNzBNMjkwIDcwTDI5MCA4ME0yOTAgODBMMjkwIDkwTTI5MCA5MEwyOTAgMTAwTTMzMCAwTDMzMCAxME0zMzAgMEwzNDAgME0zMzAgMTBMMzMwIDIwTTMzMCAyMEwzMzAgMzBNMzMwIDMwTDMzMCA0ME0zMzAgNDBMMzMwIDUwTTMzMCA1MEwzMzAgNjBNMzMwIDYwTDMzMCA3ME0zMzAgNzBMMzMwIDgwTTMzMCA4MEwzMzAgOTBNMzMwIDkwTDMzMCAxMDBNMzMwIDEwMEwzNDAgMTAwTTM0MCAwTDM1MCAwTTM0MCAxMDBMMzUwIDEwME0zNTAgMEwzNTAgMTBNMzUwIDEwTDM1MCAyME0zNTAgMjBMMzUwIDMwTTM1MCAzMEwzNTAgNDBNMzUwIDQwTDM2MCA0ME0zNTAgNjBMMzUwIDcwTTM1MCA2MEwzNjAgNjBNMzUwIDcwTDM1MCA4ME0zNTAgODBMMzUwIDkwTTM1MCA5MEwzNTAgMTAwTTM2MCA0MEwzNzAgNDBNMzYwIDYwTDM3MCA2ME0zNzAgMEwzNzAgMTBNMzcwIDBMMzgwIDBNMzcwIDEwTDM3MCAyME0zNzAgMjBMMzcwIDMwTTM3MCAzMEwzNzAgNDBNMzcwIDYwTDM3MCA3ME0zNzAgNzBMMzcwIDgwTTM3MCA4MEwzNzAgOTBNMzcwIDkwTDM3MCAxMDBNMzcwIDEwMEwzODAgMTAwTTM4MCAwTDM5MCAwTTM4MCAxMDBMMzkwIDEwME0zOTAgMEwzOTAgMTBNMzkwIDEwTDM5MCAyME0zOTAgMjBMMzkwIDMwTTM5MCAzMEwzOTAgNDBNMzkwIDQwTDM5MCA1ME0zOTAgNTBMMzkwIDYwTTM5MCA2MEwzOTAgNzBNMzkwIDcwTDM5MCA4ME0zOTAgODBMMzkwIDkwTTM5MCA5MEwzOTAgMTAwTTQwMCAwTDQwMCAxME00MDAgMEw0MTAgME00MDAgMTBMNDAwIDIwTTQwMCAyMEw0MDAgMzBNNDAwIDMwTDQwMCA0ME00MDAgNDBMNDAwIDUwTTQwMCA1MEw0MDAgNjBNNDAwIDYwTDQwMCA3ME00MDAgNzBMNDAwIDgwTTQwMCA4MEw0MDAgOTBNNDAwIDkwTDQwMCAxMDBNNDAwIDEwMEw0MTAgMTAwTTQxMCAwTDQyMCAwTTQxMCAxMDBMNDIwIDEwME00MjAgMEw0MzAgME00MjAgMjBMNDIwIDMwTTQyMCAyMEw0MzAgMjBNNDIwIDMwTDQyMCA0ME00MjAgNDBMNDMwIDQwTTQyMCA2MEw0MjAgNzBNNDIwIDYwTDQzMCA2ME00MjAgNzBMNDIwIDgwTTQyMCA4MEw0MjAgOTBNNDIwIDkwTDQyMCAxMDBNNDMwIDBMNDQwIDBNNDMwIDIwTDQ0MCAyME00MzAgNDBMNDQwIDQwTTQzMCA2MEw0NDAgNjBNNDQwIDBMNDUwIDBNNDQwIDIwTDQ0MCAzME00NDAgMzBMNDQwIDQwTTQ0MCA2MEw0NDAgNzBNNDQwIDcwTDQ0MCA4ME00NDAgODBMNDQwIDkwTTQ0MCA5MEw0NDAgMTAwTTQ0MCAxMDBMNDUwIDEwME00NTAgMEw0NjAgME00NTAgMTAwTDQ2MCAxMDBNNDYwIDBMNDYwIDEwTTQ2MCAxMEw0NjAgMjBNNDYwIDIwTDQ2MCAzME00NjAgMzBMNDYwIDQwTTQ2MCA0MEw0NjAgNTBNNDYwIDUwTDQ2MCA2ME00NjAgNjBMNDYwIDcwTTQ2MCA3MEw0NjAgODBNNDYwIDgwTDQ2MCA5ME00NjAgOTBMNDYwIDEwME00NzAgMEw0NzAgMTBNNDcwIDBMNDgwIDBNNDcwIDEwTDQ3MCAyME00NzAgMjBMNDcwIDMwTTQ3MCAzMEw0NzAgNDBNNDcwIDQwTDQ3MCA1ME00NzAgNTBMNDcwIDYwTTQ3MCA2MEw0NzAgNzBNNDcwIDcwTDQ3MCA4ME00NzAgODBMNDcwIDkwTTQ3MCA5MEw0NzAgMTAwTTQ3MCAxMDBMNDgwIDEwME00ODAgMEw0OTAgME00ODAgMTAwTDQ5MCAxMDBNNDkwIDBMNTAwIDBNNDkwIDIwTDQ5MCAzME00OTAgMjBMNTAwIDIwTTQ5MCAzMEw0OTAgNDBNNDkwIDQwTDUwMCA0ME00OTAgNjBMNDkwIDcwTTQ5MCA2MEw1MDAgNjBNNDkwIDcwTDQ5MCA4ME00OTAgODBMNDkwIDkwTTQ5MCA5MEw0OTAgMTAwTTUwMCAwTDUxMCAwTTUwMCAyMEw1MTAgMjBNNTAwIDQwTDUxMCA0ME01MDAgNjBMNTEwIDYwTTUxMCAwTDUyMCAwTTUxMCAyMEw1MTAgMzBNNTEwIDMwTDUxMCA0ME01MTAgNjBMNTEwIDcwTTUxMCA3MEw1MTAgODBNNTEwIDgwTDUxMCA5ME01MTAgOTBMNTEwIDEwME01MTAgMTAwTDUyMCAxMDBNNTIwIDBMNTIwIDEwTTUyMCAxMEw1MjAgMjBNNTIwIDIwTDUzMCAyME01MjAgNDBMNTIwIDUwTTUyMCA0MEw1MzAgNDBNNTIwIDUwTDUyMCA2ME01MjAgNjBMNTMwIDYwTTUyMCAxMDBMNTMwIDEwME01MzAgMjBMNTMwIDMwTTUzMCAzMEw1MzAgNDBNNTMwIDYwTDUzMCA3ME01MzAgNzBMNTMwIDgwTTUzMCA4MEw1MzAgOTBNNTMwIDkwTDUzMCAxMDBNNTQwIDBMNTQwIDEwTTU0MCAwTDU1MCAwTTU0MCAxMEw1NDAgMjBNNTQwIDIwTDU0MCAzME01NDAgMzBMNTQwIDQwTTU0MCA0MEw1NDAgNTBNNTQwIDUwTDU0MCA2ME01NDAgNjBMNTQwIDcwTTU0MCA3MEw1NDAgODBNNTQwIDgwTDU0MCA5ME01NDAgOTBMNTQwIDEwME01NDAgMTAwTDU1MCAxMDBNNTUwIDBMNTYwIDBNNTUwIDEwMEw1NjAgMTAwTTU2MCAwTDU3MCAwTTU2MCAyMEw1NjAgMzBNNTYwIDIwTDU3MCAyME01NjAgMzBMNTYwIDQwTTU2MCA0MEw1NjAgNTBNNTYwIDUwTDU2MCA2ME01NjAgNjBMNTYwIDcwTTU2MCA3MEw1NjAgODBNNTYwIDgwTDU2MCA5ME01NjAgOTBMNTYwIDEwME01NzAgMEw1ODAgME01NzAgMjBMNTgwIDIwTTU4MCAwTDU5MCAwTTU4MCAyMEw1ODAgMzBNNTgwIDMwTDU4MCA0ME01ODAgNDBMNTgwIDUwTTU4MCA1MEw1ODAgNjBNNTgwIDYwTDU4MCA3ME01ODAgNzBMNTgwIDgwTTU4MCA4MEw1ODAgOTBNNTgwIDkwTDU4MCAxMDBNNTgwIDEwMEw1OTAgMTAwTTU5MCAwTDU5MCAxME01OTAgMTBMNTkwIDIwTTU5MCAyMEw2MDAgMjBNNTkwIDEwMEw2MDAgMTAwTTYwMCAyMEw2MDAgMzBNNjAwIDMwTDYwMCA0ME02MDAgNDBMNjAwIDUwTTYwMCA1MEw2MDAgNjBNNjAwIDYwTDYwMCA3ME02MDAgNzBMNjAwIDgwTTYwMCA4MEw2MDAgOTBNNjAwIDkwTDYwMCAxMDBNNjEwIDBMNjEwIDEwTTYxMCAwTDYyMCAwTTYxMCAxMEw2MTAgMjBNNjEwIDIwTDYxMCAzME02MTAgMzBMNjEwIDQwTTYxMCA0MEw2MTAgNTBNNjEwIDUwTDYxMCA2ME02MTAgNjBMNjEwIDcwTTYxMCA3MEw2MTAgODBNNjEwIDgwTDYxMCA5ME02MTAgOTBMNjEwIDEwME02MTAgMTAwTDYyMCAxMDBNNjIwIDBMNjMwIDBNNjIwIDEwMEw2MzAgMTAwTTYzMCAwTDY0MCAwTTYzMCAyMEw2MzAgMzBNNjMwIDIwTDY0MCAyME02MzAgMzBMNjMwIDQwTTYzMCA0MEw2NDAgNDBNNjMwIDYwTDYzMCA3ME02MzAgNjBMNjQwIDYwTTYzMCA3MEw2MzAgODBNNjMwIDgwTDY0MCA4ME02MzAgMTAwTDY0MCAxMDBNNjQwIDBMNjUwIDBNNjQwIDIwTDY1MCAyME02NDAgNDBMNjUwIDQwTTY0MCA2MEw2NTAgNjBNNjQwIDgwTDY1MCA4ME02NDAgMTAwTDY1MCAxMDBNNjUwIDBMNjYwIDBNNjUwIDIwTDY2MCAyME02NTAgNDBMNjYwIDQwTTY1MCA2MEw2NjAgNjBNNjUwIDgwTDY2MCA4ME02NTAgMTAwTDY2MCAxMDBNNjYwIDBMNjcwIDBNNjYwIDIwTDY3MCAyME02NjAgNDBMNjYwIDUwTTY2MCA1MEw2NjAgNjBNNjYwIDgwTDY3MCA4ME02NjAgMTAwTDY3MCAxMDBNNjcwIDBMNjcwIDEwTTY3MCAxMEw2NzAgMjBNNjcwIDgwTDY3MCA5ME02NzAgOTBMNjcwIDEwME02ODAgMEw2ODAgMTBNNjgwIDBMNjkwIDBNNjgwIDEwTDY4MCAyME02ODAgMjBMNjgwIDMwTTY4MCAzMEw2ODAgNDBNNjgwIDQwTDY4MCA1ME02ODAgNTBMNjgwIDYwTTY4MCA2MEw2OTAgNjBNNjgwIDgwTDY4MCA5ME02ODAgODBMNjkwIDgwTTY4MCA5MEw2ODAgMTAwTTY4MCAxMDBMNjkwIDEwME02OTAgMEw3MDAgME02OTAgNjBMNzAwIDYwTTY5MCA4MEw3MDAgODBNNjkwIDEwMEw3MDAgMTAwTTcwMCAwTDcxMCAwTTcwMCAyMEw3MDAgMzBNNzAwIDIwTDcxMCAyME03MDAgMzBMNzAwIDQwTTcwMCA0MEw3MTAgNDBNNzAwIDYwTDcxMCA2ME03MDAgODBMNzEwIDgwTTcwMCAxMDBMNzEwIDEwME03MTAgMEw3MjAgME03MTAgMjBMNzIwIDIwTTcxMCA0MEw3MjAgNDBNNzEwIDYwTDcyMCA2ME03MTAgODBMNzIwIDgwTTcxMCAxMDBMNzIwIDEwME03MjAgMEw3MzAgME03MjAgMjBMNzMwIDIwTTcyMCA0MEw3MzAgNDBNNzIwIDYwTDcyMCA3ME03MjAgNzBMNzIwIDgwTTcyMCAxMDBMNzMwIDEwME03MzAgMEw3NDAgME03MzAgMjBMNzQwIDIwTTczMCA0MEw3NDAgNDBNNzMwIDEwMEw3NDAgMTAwTTc0MCAwTDc0MCAxME03NDAgMTBMNzQwIDIwTTc0MCA0MEw3NDAgNTBNNzQwIDUwTDc0MCA2ME03NDAgNjBMNzQwIDcwTTc0MCA3MEw3NDAgODBNNzQwIDgwTDc0MCA5ME03NDAgOTBMNzQwIDEwME03NTAgMEw3NTAgMTBNNzUwIDBMNzYwIDBNNzUwIDEwTDc1MCAyME03NTAgMjBMNzUwIDMwTTc1MCAzMEw3NTAgNDBNNzUwIDQwTDc1MCA1ME03NTAgNTBMNzUwIDYwTTc1MCA2MEw3NjAgNjBNNzUwIDgwTDc1MCA5ME03NTAgODBMNzYwIDgwTTc1MCA5MEw3NTAgMTAwTTc1MCAxMDBMNzYwIDEwME03NjAgMEw3NzAgME03NjAgNjBMNzcwIDYwTTc2MCA4MEw3NzAgODBNNzYwIDEwMEw3NzAgMTAwTTc3MCAwTDc4MCAwTTc3MCAyMEw3NzAgMzBNNzcwIDIwTDc4MCAyME03NzAgMzBMNzcwIDQwTTc3MCA0MEw3ODAgNDBNNzcwIDYwTDc4MCA2ME03NzAgODBMNzgwIDgwTTc3MCAxMDBMNzgwIDEwME03ODAgMEw3OTAgME03ODAgMjBMNzkwIDIwTTc4MCA0MEw3OTAgNDBNNzgwIDYwTDc5MCA2ME03ODAgODBMNzkwIDgwTTc4MCAxMDBMNzkwIDEwME03OTAgMEw4MDAgME03OTAgMjBMODAwIDIwTTc5MCA0MEw4MDAgNDBNNzkwIDYwTDc5MCA3ME03OTAgNzBMNzkwIDgwTTc5MCAxMDBMODAwIDEwME04MDAgMEw4MTAgME04MDAgMjBMODEwIDIwTTgwMCA0MEw4MTAgNDBNODAwIDEwMEw4MTAgMTAwTTgxMCAwTDgxMCAxME04MTAgMTBMODEwIDIwTTgxMCA0MEw4MTAgNTBNODEwIDUwTDgxMCA2ME04MTAgNjBMODEwIDcwTTgxMCA3MEw4MTAgODBNODEwIDgwTDgxMCA5ME04MTAgOTBMODEwIDEwMCIgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoMTAgMTApIiBmaWxsPSJub25lIiBzdHJva2U9InVybCgjbGgtZ3JhZC1wdXJwbGUpIiBzdHJva2Utd2lkdGg9IjEuNSIgc3Ryb2tlLWxpbmVjYXA9InNxdWFyZSIgb3BhY2l0eT0iMC43Ii8+CiAgICA8cGF0aCBkPSJNMCAwTDAgMTBNMCAwTDEwIDBNMCAxMEwwIDIwTTAgMjBMMCAzME0wIDMwTDAgNDBNMCA0MEwwIDUwTTAgNTBMMCA2ME0wIDYwTDAgNzBNMCA3MEwwIDgwTTAgODBMMCA5ME0wIDkwTDAgMTAwTTAgMTAwTDEwIDEwME0xMCAwTDIwIDBNMTAgMTAwTDIwIDEwME0yMCAwTDIwIDEwTTIwIDEwTDIwIDIwTTIwIDIwTDIwIDMwTTIwIDMwTDIwIDQwTTIwIDQwTDIwIDUwTTIwIDUwTDIwIDYwTTIwIDYwTDIwIDcwTTIwIDcwTDIwIDgwTTIwIDgwTDMwIDgwTTIwIDEwMEwzMCAxMDBNMzAgODBMNDAgODBNMzAgMTAwTDQwIDEwME00MCA4MEw1MCA4ME00MCAxMDBMNTAgMTAwTTUwIDgwTDYwIDgwTTUwIDEwMEw2MCAxMDBNNjAgODBMNjAgOTBNNjAgOTBMNjAgMTAwTTcwIDBMNzAgMTBNNzAgMEw4MCAwTTcwIDEwTDcwIDIwTTcwIDIwTDcwIDMwTTcwIDMwTDcwIDQwTTcwIDQwTDcwIDUwTTcwIDUwTDcwIDYwTTcwIDYwTDcwIDcwTTcwIDcwTDcwIDgwTTcwIDgwTDcwIDkwTTcwIDkwTDcwIDEwME03MCAxMDBMODAgMTAwTTgwIDBMOTAgME04MCAxMDBMOTAgMTAwTTkwIDBMOTAgMTBNOTAgMTBMOTAgMjBNOTAgMjBMOTAgMzBNOTAgMzBMOTAgNDBNOTAgNDBMOTAgNTBNOTAgNTBMOTAgNjBNOTAgNjBMOTAgNzBNOTAgNzBMOTAgODBNOTAgODBMMTAwIDgwTTkwIDEwMEwxMDAgMTAwTTEwMCA4MEwxMTAgODBNMTAwIDEwMEwxMTAgMTAwTTExMCA4MEwxMjAgODBNMTEwIDEwMEwxMjAgMTAwTTEyMCA4MEwxMzAgODBNMTIwIDEwMEwxMzAgMTAwTTEzMCA4MEwxMzAgOTBNMTMwIDkwTDEzMCAxMDBNMTQwIDBMMTQwIDEwTTE0MCAwTDE1MCAwTTE0MCAxMEwxNDAgMjBNMTQwIDIwTDE0MCAzME0xNDAgMzBMMTQwIDQwTTE0MCA0MEwxNDAgNTBNMTQwIDUwTDE0MCA2ME0xNDAgNjBMMTQwIDcwTTE0MCA3MEwxNDAgODBNMTQwIDgwTDE0MCA5ME0xNDAgOTBMMTQwIDEwME0xNDAgMTAwTDE1MCAxMDBNMTUwIDBMMTYwIDBNMTUwIDEwMEwxNjAgMTAwTTE2MCAwTDE2MCAxME0xNjAgMTBMMTYwIDIwTTE2MCAyMEwxNzAgMjBNMTYwIDQwTDE2MCA1ME0xNjAgNDBMMTcwIDQwTTE2MCA1MEwxNjAgNjBNMTYwIDYwTDE2MCA3ME0xNjAgNzBMMTYwIDgwTTE2MCA4MEwxNjAgOTBNMTYwIDkwTDE2MCAxMDBNMTcwIDIwTDE3MCAzME0xNzAgMzBMMTcwIDQwTTE3MCA0MEwxNzAgNTBNMTcwIDQwTDE4MCA0ME0xNzAgNTBMMTcwIDYwTTE3MCA2MEwxODAgNjBNMTgwIDQwTDE5MCA0ME0xODAgNjBMMTkwIDYwTTE5MCAyMEwxOTAgMzBNMTkwIDIwTDIwMCAyME0xOTAgMzBMMTkwIDQwTTE5MCA0MEwxOTAgNTBNMTkwIDQwTDIwMCA0ME0xOTAgNTBMMTkwIDYwTTIwMCAwTDIwMCAxME0yMDAgMEwyMTAgME0yMDAgMTBMMjAwIDIwTTIwMCA0MEwyMDAgNTBNMjAwIDUwTDIwMCA2ME0yMDAgNjBMMjAwIDcwTTIwMCA3MEwyMDAgODBNMjAwIDgwTDIwMCA5ME0yMDAgOTBMMjAwIDEwME0yMDAgMTAwTDIxMCAxMDBNMjEwIDBMMjIwIDBNMjEwIDEwMEwyMjAgMTAwTTIyMCAwTDIyMCAxME0yMjAgMTBMMjIwIDIwTTIyMCAyMEwyMjAgMzBNMjIwIDMwTDIyMCA0ME0yMjAgNDBMMjIwIDUwTTIyMCA1MEwyMjAgNjBNMjIwIDYwTDIyMCA3ME0yMjAgNzBMMjIwIDgwTTIyMCA4MEwyMjAgOTBNMjIwIDkwTDIyMCAxMDBNMjMwIDBMMjMwIDEwTTIzMCAwTDI0MCAwTTIzMCAxMEwyMzAgMjBNMjMwIDIwTDIzMCAzME0yMzAgMzBMMjMwIDQwTTIzMCA0MEwyMzAgNTBNMjMwIDUwTDIzMCA2ME0yMzAgNjBMMjQwIDYwTTIzMCA4MEwyMzAgOTBNMjMwIDgwTDI0MCA4ME0yMzAgOTBMMjMwIDEwME0yMzAgMTAwTDI0MCAxMDBNMjQwIDBMMjUwIDBNMjQwIDYwTDI1MCA2ME0yNDAgODBMMjUwIDgwTTI0MCAxMDBMMjUwIDEwME0yNTAgMEwyNjAgME0yNTAgMjBMMjUwIDMwTTI1MCAyMEwyNjAgMjBNMjUwIDMwTDI1MCA0ME0yNTAgNDBMMjYwIDQwTTI1MCA2MEwyNjAgNjBNMjUwIDgwTDI2MCA4ME0yNTAgMTAwTDI2MCAxMDBNMjYwIDBMMjcwIDBNMjYwIDIwTDI3MCAyME0yNjAgNDBMMjcwIDQwTTI2MCA2MEwyNzAgNjBNMjYwIDgwTDI3MCA4ME0yNjAgMTAwTDI3MCAxMDBNMjcwIDBMMjgwIDBNMjcwIDIwTDI4MCAyME0yNzAgNDBMMjgwIDQwTTI3MCA2MEwyNzAgNzBNMjcwIDcwTDI3MCA4ME0yNzAgMTAwTDI4MCAxMDBNMjgwIDBMMjkwIDBNMjgwIDIwTDI5MCAyME0yODAgNDBMMjkwIDQwTTI4MCAxMDBMMjkwIDEwME0yOTAgMEwyOTAgMTBNMjkwIDEwTDI5MCAyME0yOTAgNDBMMjkwIDUwTTI5MCA1MEwyOTAgNjBNMjkwIDYwTDI5MCA3ME0yOTAgNzBMMjkwIDgwTTI5MCA4MEwyOTAgOTBNMjkwIDkwTDI5MCAxMDBNMzMwIDBMMzMwIDEwTTMzMCAwTDM0MCAwTTMzMCAxMEwzMzAgMjBNMzMwIDIwTDMzMCAzME0zMzAgMzBMMzMwIDQwTTMzMCA0MEwzMzAgNTBNMzMwIDUwTDMzMCA2ME0zMzAgNjBMMzMwIDcwTTMzMCA3MEwzMzAgODBNMzMwIDgwTDMzMCA5ME0zMzAgOTBMMzMwIDEwME0zMzAgMTAwTDM0MCAxMDBNMzQwIDBMMzUwIDBNMzQwIDEwMEwzNTAgMTAwTTM1MCAwTDM1MCAxME0zNTAgMTBMMzUwIDIwTTM1MCAyMEwzNTAgMzBNMzUwIDMwTDM1MCA0ME0zNTAgNDBMMzYwIDQwTTM1MCA2MEwzNTAgNzBNMzUwIDYwTDM2MCA2ME0zNTAgNzBMMzUwIDgwTTM1MCA4MEwzNTAgOTBNMzUwIDkwTDM1MCAxMDBNMzYwIDQwTDM3MCA0ME0zNjAgNjBMMzcwIDYwTTM3MCAwTDM3MCAxME0zNzAgMEwzODAgME0zNzAgMTBMMzcwIDIwTTM3MCAyMEwzNzAgMzBNMzcwIDMwTDM3MCA0ME0zNzAgNjBMMzcwIDcwTTM3MCA3MEwzNzAgODBNMzcwIDgwTDM3MCA5ME0zNzAgOTBMMzcwIDEwME0zNzAgMTAwTDM4MCAxMDBNMzgwIDBMMzkwIDBNMzgwIDEwMEwzOTAgMTAwTTM5MCAwTDM5MCAxME0zOTAgMTBMMzkwIDIwTTM5MCAyMEwzOTAgMzBNMzkwIDMwTDM5MCA0ME0zOTAgNDBMMzkwIDUwTTM5MCA1MEwzOTAgNjBNMzkwIDYwTDM5MCA3ME0zOTAgNzBMMzkwIDgwTTM5MCA4MEwzOTAgOTBNMzkwIDkwTDM5MCAxMDBNNDAwIDBMNDAwIDEwTTQwMCAwTDQxMCAwTTQwMCAxMEw0MDAgMjBNNDAwIDIwTDQwMCAzME00MDAgMzBMNDAwIDQwTTQwMCA0MEw0MDAgNTBNNDAwIDUwTDQwMCA2ME00MDAgNjBMNDAwIDcwTTQwMCA3MEw0MDAgODBNNDAwIDgwTDQwMCA5ME00MDAgOTBMNDAwIDEwME00MDAgMTAwTDQxMCAxMDBNNDEwIDBMNDIwIDBNNDEwIDEwMEw0MjAgMTAwTTQyMCAwTDQzMCAwTTQyMCAyMEw0MjAgMzBNNDIwIDIwTDQzMCAyME00MjAgMzBMNDIwIDQwTTQyMCA0MEw0MzAgNDBNNDIwIDYwTDQyMCA3ME00MjAgNjBMNDMwIDYwTTQyMCA3MEw0MjAgODBNNDIwIDgwTDQyMCA5ME00MjAgOTBMNDIwIDEwME00MzAgMEw0NDAgME00MzAgMjBMNDQwIDIwTTQzMCA0MEw0NDAgNDBNNDMwIDYwTDQ0MCA2ME00NDAgMEw0NTAgME00NDAgMjBMNDQwIDMwTTQ0MCAzMEw0NDAgNDBNNDQwIDYwTDQ0MCA3ME00NDAgNzBMNDQwIDgwTTQ0MCA4MEw0NDAgOTBNNDQwIDkwTDQ0MCAxMDBNNDQwIDEwMEw0NTAgMTAwTTQ1MCAwTDQ2MCAwTTQ1MCAxMDBMNDYwIDEwME00NjAgMEw0NjAgMTBNNDYwIDEwTDQ2MCAyME00NjAgMjBMNDYwIDMwTTQ2MCAzMEw0NjAgNDBNNDYwIDQwTDQ2MCA1ME00NjAgNTBMNDYwIDYwTTQ2MCA2MEw0NjAgNzBNNDYwIDcwTDQ2MCA4ME00NjAgODBMNDYwIDkwTTQ2MCA5MEw0NjAgMTAwTTQ3MCAwTDQ3MCAxME00NzAgMEw0ODAgME00NzAgMTBMNDcwIDIwTTQ3MCAyMEw0NzAgMzBNNDcwIDMwTDQ3MCA0ME00NzAgNDBMNDcwIDUwTTQ3MCA1MEw0NzAgNjBNNDcwIDYwTDQ3MCA3ME00NzAgNzBMNDcwIDgwTTQ3MCA4MEw0NzAgOTBNNDcwIDkwTDQ3MCAxMDBNNDcwIDEwMEw0ODAgMTAwTTQ4MCAwTDQ5MCAwTTQ4MCAxMDBMNDkwIDEwME00OTAgMEw1MDAgME00OTAgMjBMNDkwIDMwTTQ5MCAyMEw1MDAgMjBNNDkwIDMwTDQ5MCA0ME00OTAgNDBMNTAwIDQwTTQ5MCA2MEw0OTAgNzBNNDkwIDYwTDUwMCA2ME00OTAgNzBMNDkwIDgwTTQ5MCA4MEw0OTAgOTBNNDkwIDkwTDQ5MCAxMDBNNTAwIDBMNTEwIDBNNTAwIDIwTDUxMCAyME01MDAgNDBMNTEwIDQwTTUwMCA2MEw1MTAgNjBNNTEwIDBMNTIwIDBNNTEwIDIwTDUxMCAzME01MTAgMzBMNTEwIDQwTTUxMCA2MEw1MTAgNzBNNTEwIDcwTDUxMCA4ME01MTAgODBMNTEwIDkwTTUxMCA5MEw1MTAgMTAwTTUxMCAxMDBMNTIwIDEwME01MjAgMEw1MjAgMTBNNTIwIDEwTDUyMCAyME01MjAgMjBMNTMwIDIwTTUyMCA0MEw1MjAgNTBNNTIwIDQwTDUzMCA0ME01MjAgNTBMNTIwIDYwTTUyMCA2MEw1MzAgNjBNNTIwIDEwMEw1MzAgMTAwTTUzMCAyMEw1MzAgMzBNNTMwIDMwTDUzMCA0ME01MzAgNjBMNTMwIDcwTTUzMCA3MEw1MzAgODBNNTMwIDgwTDUzMCA5ME01MzAgOTBMNTMwIDEwME01NDAgMEw1NDAgMTBNNTQwIDBMNTUwIDBNNTQwIDEwTDU0MCAyME01NDAgMjBMNTQwIDMwTTU0MCAzMEw1NDAgNDBNNTQwIDQwTDU0MCA1ME01NDAgNTBMNTQwIDYwTTU0MCA2MEw1NDAgNzBNNTQwIDcwTDU0MCA4ME01NDAgODBMNTQwIDkwTTU0MCA5MEw1NDAgMTAwTTU0MCAxMDBMNTUwIDEwME01NTAgMEw1NjAgME01NTAgMTAwTDU2MCAxMDBNNTYwIDBMNTcwIDBNNTYwIDIwTDU2MCAzME01NjAgMjBMNTcwIDIwTTU2MCAzMEw1NjAgNDBNNTYwIDQwTDU2MCA1ME01NjAgNTBMNTYwIDYwTTU2MCA2MEw1NjAgNzBNNTYwIDcwTDU2MCA4ME01NjAgODBMNTYwIDkwTTU2MCA5MEw1NjAgMTAwTTU3MCAwTDU4MCAwTTU3MCAyMEw1ODAgMjBNNTgwIDBMNTkwIDBNNTgwIDIwTDU4MCAzME01ODAgMzBMNTgwIDQwTTU4MCA0MEw1ODAgNTBNNTgwIDUwTDU4MCA2ME01ODAgNjBMNTgwIDcwTTU4MCA3MEw1ODAgODBNNTgwIDgwTDU4MCA5ME01ODAgOTBMNTgwIDEwME01ODAgMTAwTDU5MCAxMDBNNTkwIDBMNTkwIDEwTTU5MCAxMEw1OTAgMjBNNTkwIDIwTDYwMCAyME01OTAgMTAwTDYwMCAxMDBNNjAwIDIwTDYwMCAzME02MDAgMzBMNjAwIDQwTTYwMCA0MEw2MDAgNTBNNjAwIDUwTDYwMCA2ME02MDAgNjBMNjAwIDcwTTYwMCA3MEw2MDAgODBNNjAwIDgwTDYwMCA5ME02MDAgOTBMNjAwIDEwME02MTAgMEw2MTAgMTBNNjEwIDBMNjIwIDBNNjEwIDEwTDYxMCAyME02MTAgMjBMNjEwIDMwTTYxMCAzMEw2MTAgNDBNNjEwIDQwTDYxMCA1ME02MTAgNTBMNjEwIDYwTTYxMCA2MEw2MTAgNzBNNjEwIDcwTDYxMCA4ME02MTAgODBMNjEwIDkwTTYxMCA5MEw2MTAgMTAwTTYxMCAxMDBMNjIwIDEwME02MjAgMEw2MzAgME02MjAgMTAwTDYzMCAxMDBNNjMwIDBMNjQwIDBNNjMwIDIwTDYzMCAzME02MzAgMjBMNjQwIDIwTTYzMCAzMEw2MzAgNDBNNjMwIDQwTDY0MCA0ME02MzAgNjBMNjMwIDcwTTYzMCA2MEw2NDAgNjBNNjMwIDcwTDYzMCA4ME02MzAgODBMNjQwIDgwTTYzMCAxMDBMNjQwIDEwME02NDAgMEw2NTAgME02NDAgMjBMNjUwIDIwTTY0MCA0MEw2NTAgNDBNNjQwIDYwTDY1MCA2ME02NDAgODBMNjUwIDgwTTY0MCAxMDBMNjUwIDEwME02NTAgMEw2NjAgME02NTAgMjBMNjYwIDIwTTY1MCA0MEw2NjAgNDBNNjUwIDYwTDY2MCA2ME02NTAgODBMNjYwIDgwTTY1MCAxMDBMNjYwIDEwME02NjAgMEw2NzAgME02NjAgMjBMNjcwIDIwTTY2MCA0MEw2NjAgNTBNNjYwIDUwTDY2MCA2ME02NjAgODBMNjcwIDgwTTY2MCAxMDBMNjcwIDEwME02NzAgMEw2NzAgMTBNNjcwIDEwTDY3MCAyME02NzAgODBMNjcwIDkwTTY3MCA5MEw2NzAgMTAwTTY4MCAwTDY4MCAxME02ODAgMEw2OTAgME02ODAgMTBMNjgwIDIwTTY4MCAyMEw2ODAgMzBNNjgwIDMwTDY4MCA0ME02ODAgNDBMNjgwIDUwTTY4MCA1MEw2ODAgNjBNNjgwIDYwTDY5MCA2ME02ODAgODBMNjgwIDkwTTY4MCA4MEw2OTAgODBNNjgwIDkwTDY4MCAxMDBNNjgwIDEwMEw2OTAgMTAwTTY5MCAwTDcwMCAwTTY5MCA2MEw3MDAgNjBNNjkwIDgwTDcwMCA4ME02OTAgMTAwTDcwMCAxMDBNNzAwIDBMNzEwIDBNNzAwIDIwTDcwMCAzME03MDAgMjBMNzEwIDIwTTcwMCAzMEw3MDAgNDBNNzAwIDQwTDcxMCA0ME03MDAgNjBMNzEwIDYwTTcwMCA4MEw3MTAgODBNNzAwIDEwMEw3MTAgMTAwTTcxMCAwTDcyMCAwTTcxMCAyMEw3MjAgMjBNNzEwIDQwTDcyMCA0ME03MTAgNjBMNzIwIDYwTTcxMCA4MEw3MjAgODBNNzEwIDEwMEw3MjAgMTAwTTcyMCAwTDczMCAwTTcyMCAyMEw3MzAgMjBNNzIwIDQwTDczMCA0ME03MjAgNjBMNzIwIDcwTTcyMCA3MEw3MjAgODBNNzIwIDEwMEw3MzAgMTAwTTczMCAwTDc0MCAwTTczMCAyMEw3NDAgMjBNNzMwIDQwTDc0MCA0ME03MzAgMTAwTDc0MCAxMDBNNzQwIDBMNzQwIDEwTTc0MCAxMEw3NDAgMjBNNzQwIDQwTDc0MCA1ME03NDAgNTBMNzQwIDYwTTc0MCA2MEw3NDAgNzBNNzQwIDcwTDc0MCA4ME03NDAgODBMNzQwIDkwTTc0MCA5MEw3NDAgMTAwTTc1MCAwTDc1MCAxME03NTAgMEw3NjAgME03NTAgMTBMNzUwIDIwTTc1MCAyMEw3NTAgMzBNNzUwIDMwTDc1MCA0ME03NTAgNDBMNzUwIDUwTTc1MCA1MEw3NTAgNjBNNzUwIDYwTDc2MCA2ME03NTAgODBMNzUwIDkwTTc1MCA4MEw3NjAgODBNNzUwIDkwTDc1MCAxMDBNNzUwIDEwMEw3NjAgMTAwTTc2MCAwTDc3MCAwTTc2MCA2MEw3NzAgNjBNNzYwIDgwTDc3MCA4ME03NjAgMTAwTDc3MCAxMDBNNzcwIDBMNzgwIDBNNzcwIDIwTDc3MCAzME03NzAgMjBMNzgwIDIwTTc3MCAzMEw3NzAgNDBNNzcwIDQwTDc4MCA0ME03NzAgNjBMNzgwIDYwTTc3MCA4MEw3ODAgODBNNzcwIDEwMEw3ODAgMTAwTTc4MCAwTDc5MCAwTTc4MCAyMEw3OTAgMjBNNzgwIDQwTDc5MCA0ME03ODAgNjBMNzkwIDYwTTc4MCA4MEw3OTAgODBNNzgwIDEwMEw3OTAgMTAwTTc5MCAwTDgwMCAwTTc5MCAyMEw4MDAgMjBNNzkwIDQwTDgwMCA0ME03OTAgNjBMNzkwIDcwTTc5MCA3MEw3OTAgODBNNzkwIDEwMEw4MDAgMTAwTTgwMCAwTDgxMCAwTTgwMCAyMEw4MTAgMjBNODAwIDQwTDgxMCA0ME04MDAgMTAwTDgxMCAxMDBNODEwIDBMODEwIDEwTTgxMCAxMEw4MTAgMjBNODEwIDQwTDgxMCA1ME04MTAgNTBMODEwIDYwTTgxMCA2MEw4MTAgNzBNODEwIDcwTDgxMCA4ME04MTAgODBMODEwIDkwTTgxMCA5MEw4MTAgMTAwIiB0cmFuc2Zvcm09InRyYW5zbGF0ZSg1IDUpIiBmaWxsPSJub25lIiBzdHJva2U9InVybCgjbGgtZ3JhZC1wdXJwbGUpIiBzdHJva2Utd2lkdGg9IjEuNSIgc3Ryb2tlLWxpbmVjYXA9InNxdWFyZSIvPgogICAgPHBhdGggZD0iTTAgMGgxMHYxMGgtMTB6TTAgMTBoMTB2MTBoLTEwek0wIDIwaDEwdjEwaC0xMHpNMCAzMGgxMHYxMGgtMTB6TTAgNDBoMTB2MTBoLTEwek0wIDUwaDEwdjEwaC0xMHpNMCA2MGgxMHYxMGgtMTB6TTAgNzBoMTB2MTBoLTEwek0wIDgwaDEwdjEwaC0xMHpNMCA5MGgxMHYxMGgtMTB6TTEwIDBoMTB2MTBoLTEwek0xMCAxMGgxMHYxMGgtMTB6TTEwIDIwaDEwdjEwaC0xMHpNMTAgMzBoMTB2MTBoLTEwek0xMCA0MGgxMHYxMGgtMTB6TTEwIDUwaDEwdjEwaC0xMHpNMTAgNjBoMTB2MTBoLTEwek0xMCA3MGgxMHYxMGgtMTB6TTEwIDgwaDEwdjEwaC0xMHpNMTAgOTBoMTB2MTBoLTEwek0yMCA4MGgxMHYxMGgtMTB6TTIwIDkwaDEwdjEwaC0xMHpNMzAgODBoMTB2MTBoLTEwek0zMCA5MGgxMHYxMGgtMTB6TTQwIDgwaDEwdjEwaC0xMHpNNDAgOTBoMTB2MTBoLTEwek01MCA4MGgxMHYxMGgtMTB6TTUwIDkwaDEwdjEwaC0xMHpNNzAgMGgxMHYxMGgtMTB6TTcwIDEwaDEwdjEwaC0xMHpNNzAgMjBoMTB2MTBoLTEwek03MCAzMGgxMHYxMGgtMTB6TTcwIDQwaDEwdjEwaC0xMHpNNzAgNTBoMTB2MTBoLTEwek03MCA2MGgxMHYxMGgtMTB6TTcwIDcwaDEwdjEwaC0xMHpNNzAgODBoMTB2MTBoLTEwek03MCA5MGgxMHYxMGgtMTB6TTgwIDBoMTB2MTBoLTEwek04MCAxMGgxMHYxMGgtMTB6TTgwIDIwaDEwdjEwaC0xMHpNODAgMzBoMTB2MTBoLTEwek04MCA0MGgxMHYxMGgtMTB6TTgwIDUwaDEwdjEwaC0xMHpNODAgNjBoMTB2MTBoLTEwek04MCA3MGgxMHYxMGgtMTB6TTgwIDgwaDEwdjEwaC0xMHpNODAgOTBoMTB2MTBoLTEwek05MCA4MGgxMHYxMGgtMTB6TTkwIDkwaDEwdjEwaC0xMHpNMTAwIDgwaDEwdjEwaC0xMHpNMTAwIDkwaDEwdjEwaC0xMHpNMTEwIDgwaDEwdjEwaC0xMHpNMTEwIDkwaDEwdjEwaC0xMHpNMTIwIDgwaDEwdjEwaC0xMHpNMTIwIDkwaDEwdjEwaC0xMHpNMTQwIDBoMTB2MTBoLTEwek0xNDAgMTBoMTB2MTBoLTEwek0xNDAgMjBoMTB2MTBoLTEwek0xNDAgMzBoMTB2MTBoLTEwek0xNDAgNDBoMTB2MTBoLTEwek0xNDAgNTBoMTB2MTBoLTEwek0xNDAgNjBoMTB2MTBoLTEwek0xNDAgNzBoMTB2MTBoLTEwek0xNDAgODBoMTB2MTBoLTEwek0xNDAgOTBoMTB2MTBoLTEwek0xNTAgMGgxMHYxMGgtMTB6TTE1MCAxMGgxMHYxMGgtMTB6TTE1MCAyMGgxMHYxMGgtMTB6TTE1MCAzMGgxMHYxMGgtMTB6TTE1MCA0MGgxMHYxMGgtMTB6TTE1MCA1MGgxMHYxMGgtMTB6TTE1MCA2MGgxMHYxMGgtMTB6TTE1MCA3MGgxMHYxMGgtMTB6TTE1MCA4MGgxMHYxMGgtMTB6TTE1MCA5MGgxMHYxMGgtMTB6TTE2MCAyMGgxMHYxMGgtMTB6TTE2MCAzMGgxMHYxMGgtMTB6TTE3MCA0MGgxMHYxMGgtMTB6TTE3MCA1MGgxMHYxMGgtMTB6TTE4MCA0MGgxMHYxMGgtMTB6TTE4MCA1MGgxMHYxMGgtMTB6TTE5MCAyMGgxMHYxMGgtMTB6TTE5MCAzMGgxMHYxMGgtMTB6TTIwMCAwaDEwdjEwaC0xMHpNMjAwIDEwaDEwdjEwaC0xMHpNMjAwIDIwaDEwdjEwaC0xMHpNMjAwIDMwaDEwdjEwaC0xMHpNMjAwIDQwaDEwdjEwaC0xMHpNMjAwIDUwaDEwdjEwaC0xMHpNMjAwIDYwaDEwdjEwaC0xMHpNMjAwIDcwaDEwdjEwaC0xMHpNMjAwIDgwaDEwdjEwaC0xMHpNMjAwIDkwaDEwdjEwaC0xMHpNMjEwIDBoMTB2MTBoLTEwek0yMTAgMTBoMTB2MTBoLTEwek0yMTAgMjBoMTB2MTBoLTEwek0yMTAgMzBoMTB2MTBoLTEwek0yMTAgNDBoMTB2MTBoLTEwek0yMTAgNTBoMTB2MTBoLTEwek0yMTAgNjBoMTB2MTBoLTEwek0yMTAgNzBoMTB2MTBoLTEwek0yMTAgODBoMTB2MTBoLTEwek0yMTAgOTBoMTB2MTBoLTEwek0yMzAgMGgxMHYxMGgtMTB6TTIzMCAxMGgxMHYxMGgtMTB6TTIzMCAyMGgxMHYxMGgtMTB6TTIzMCAzMGgxMHYxMGgtMTB6TTIzMCA0MGgxMHYxMGgtMTB6TTIzMCA1MGgxMHYxMGgtMTB6TTIzMCA4MGgxMHYxMGgtMTB6TTIzMCA5MGgxMHYxMGgtMTB6TTI0MCAwaDEwdjEwaC0xMHpNMjQwIDEwaDEwdjEwaC0xMHpNMjQwIDIwaDEwdjEwaC0xMHpNMjQwIDMwaDEwdjEwaC0xMHpNMjQwIDQwaDEwdjEwaC0xMHpNMjQwIDUwaDEwdjEwaC0xMHpNMjQwIDgwaDEwdjEwaC0xMHpNMjQwIDkwaDEwdjEwaC0xMHpNMjUwIDBoMTB2MTBoLTEwek0yNTAgMTBoMTB2MTBoLTEwek0yNTAgNDBoMTB2MTBoLTEwek0yNTAgNTBoMTB2MTBoLTEwek0yNTAgODBoMTB2MTBoLTEwek0yNTAgOTBoMTB2MTBoLTEwek0yNjAgMGgxMHYxMGgtMTB6TTI2MCAxMGgxMHYxMGgtMTB6TTI2MCA0MGgxMHYxMGgtMTB6TTI2MCA1MGgxMHYxMGgtMTB6TTI2MCA4MGgxMHYxMGgtMTB6TTI2MCA5MGgxMHYxMGgtMTB6TTI3MCAwaDEwdjEwaC0xMHpNMjcwIDEwaDEwdjEwaC0xMHpNMjcwIDQwaDEwdjEwaC0xMHpNMjcwIDUwaDEwdjEwaC0xMHpNMjcwIDYwaDEwdjEwaC0xMHpNMjcwIDcwaDEwdjEwaC0xMHpNMjcwIDgwaDEwdjEwaC0xMHpNMjcwIDkwaDEwdjEwaC0xMHpNMjgwIDBoMTB2MTBoLTEwek0yODAgMTBoMTB2MTBoLTEwek0yODAgNDBoMTB2MTBoLTEwek0yODAgNTBoMTB2MTBoLTEwek0yODAgNjBoMTB2MTBoLTEwek0yODAgNzBoMTB2MTBoLTEwek0yODAgODBoMTB2MTBoLTEwek0yODAgOTBoMTB2MTBoLTEwek0zMzAgMGgxMHYxMGgtMTB6TTMzMCAxMGgxMHYxMGgtMTB6TTMzMCAyMGgxMHYxMGgtMTB6TTMzMCAzMGgxMHYxMGgtMTB6TTMzMCA0MGgxMHYxMGgtMTB6TTMzMCA1MGgxMHYxMGgtMTB6TTMzMCA2MGgxMHYxMGgtMTB6TTMzMCA3MGgxMHYxMGgtMTB6TTMzMCA4MGgxMHYxMGgtMTB6TTMzMCA5MGgxMHYxMGgtMTB6TTM0MCAwaDEwdjEwaC0xMHpNMzQwIDEwaDEwdjEwaC0xMHpNMzQwIDIwaDEwdjEwaC0xMHpNMzQwIDMwaDEwdjEwaC0xMHpNMzQwIDQwaDEwdjEwaC0xMHpNMzQwIDUwaDEwdjEwaC0xMHpNMzQwIDYwaDEwdjEwaC0xMHpNMzQwIDcwaDEwdjEwaC0xMHpNMzQwIDgwaDEwdjEwaC0xMHpNMzQwIDkwaDEwdjEwaC0xMHpNMzUwIDQwaDEwdjEwaC0xMHpNMzUwIDUwaDEwdjEwaC0xMHpNMzYwIDQwaDEwdjEwaC0xMHpNMzYwIDUwaDEwdjEwaC0xMHpNMzcwIDBoMTB2MTBoLTEwek0zNzAgMTBoMTB2MTBoLTEwek0zNzAgMjBoMTB2MTBoLTEwek0zNzAgMzBoMTB2MTBoLTEwek0zNzAgNDBoMTB2MTBoLTEwek0zNzAgNTBoMTB2MTBoLTEwek0zNzAgNjBoMTB2MTBoLTEwek0zNzAgNzBoMTB2MTBoLTEwek0zNzAgODBoMTB2MTBoLTEwek0zNzAgOTBoMTB2MTBoLTEwek0zODAgMGgxMHYxMGgtMTB6TTM4MCAxMGgxMHYxMGgtMTB6TTM4MCAyMGgxMHYxMGgtMTB6TTM4MCAzMGgxMHYxMGgtMTB6TTM4MCA0MGgxMHYxMGgtMTB6TTM4MCA1MGgxMHYxMGgtMTB6TTM4MCA2MGgxMHYxMGgtMTB6TTM4MCA3MGgxMHYxMGgtMTB6TTM4MCA4MGgxMHYxMGgtMTB6TTM4MCA5MGgxMHYxMGgtMTB6TTQwMCAwaDEwdjEwaC0xMHpNNDAwIDEwaDEwdjEwaC0xMHpNNDAwIDIwaDEwdjEwaC0xMHpNNDAwIDMwaDEwdjEwaC0xMHpNNDAwIDQwaDEwdjEwaC0xMHpNNDAwIDUwaDEwdjEwaC0xMHpNNDAwIDYwaDEwdjEwaC0xMHpNNDAwIDcwaDEwdjEwaC0xMHpNNDAwIDgwaDEwdjEwaC0xMHpNNDAwIDkwaDEwdjEwaC0xMHpNNDEwIDBoMTB2MTBoLTEwek00MTAgMTBoMTB2MTBoLTEwek00MTAgMjBoMTB2MTBoLTEwek00MTAgMzBoMTB2MTBoLTEwek00MTAgNDBoMTB2MTBoLTEwek00MTAgNTBoMTB2MTBoLTEwek00MTAgNjBoMTB2MTBoLTEwek00MTAgNzBoMTB2MTBoLTEwek00MTAgODBoMTB2MTBoLTEwek00MTAgOTBoMTB2MTBoLTEwek00MjAgMGgxMHYxMGgtMTB6TTQyMCAxMGgxMHYxMGgtMTB6TTQyMCA0MGgxMHYxMGgtMTB6TTQyMCA1MGgxMHYxMGgtMTB6TTQzMCAwaDEwdjEwaC0xMHpNNDMwIDEwaDEwdjEwaC0xMHpNNDMwIDQwaDEwdjEwaC0xMHpNNDMwIDUwaDEwdjEwaC0xMHpNNDQwIDBoMTB2MTBoLTEwek00NDAgMTBoMTB2MTBoLTEwek00NDAgMjBoMTB2MTBoLTEwek00NDAgMzBoMTB2MTBoLTEwek00NDAgNDBoMTB2MTBoLTEwek00NDAgNTBoMTB2MTBoLTEwek00NDAgNjBoMTB2MTBoLTEwek00NDAgNzBoMTB2MTBoLTEwek00NDAgODBoMTB2MTBoLTEwek00NDAgOTBoMTB2MTBoLTEwek00NTAgMGgxMHYxMGgtMTB6TTQ1MCAxMGgxMHYxMGgtMTB6TTQ1MCAyMGgxMHYxMGgtMTB6TTQ1MCAzMGgxMHYxMGgtMTB6TTQ1MCA0MGgxMHYxMGgtMTB6TTQ1MCA1MGgxMHYxMGgtMTB6TTQ1MCA2MGgxMHYxMGgtMTB6TTQ1MCA3MGgxMHYxMGgtMTB6TTQ1MCA4MGgxMHYxMGgtMTB6TTQ1MCA5MGgxMHYxMGgtMTB6TTQ3MCAwaDEwdjEwaC0xMHpNNDcwIDEwaDEwdjEwaC0xMHpNNDcwIDIwaDEwdjEwaC0xMHpNNDcwIDMwaDEwdjEwaC0xMHpNNDcwIDQwaDEwdjEwaC0xMHpNNDcwIDUwaDEwdjEwaC0xMHpNNDcwIDYwaDEwdjEwaC0xMHpNNDcwIDcwaDEwdjEwaC0xMHpNNDcwIDgwaDEwdjEwaC0xMHpNNDcwIDkwaDEwdjEwaC0xMHpNNDgwIDBoMTB2MTBoLTEwek00ODAgMTBoMTB2MTBoLTEwek00ODAgMjBoMTB2MTBoLTEwek00ODAgMzBoMTB2MTBoLTEwek00ODAgNDBoMTB2MTBoLTEwek00ODAgNTBoMTB2MTBoLTEwek00ODAgNjBoMTB2MTBoLTEwek00ODAgNzBoMTB2MTBoLTEwek00ODAgODBoMTB2MTBoLTEwek00ODAgOTBoMTB2MTBoLTEwek00OTAgMGgxMHYxMGgtMTB6TTQ5MCAxMGgxMHYxMGgtMTB6TTQ5MCA0MGgxMHYxMGgtMTB6TTQ5MCA1MGgxMHYxMGgtMTB6TTUwMCAwaDEwdjEwaC0xMHpNNTAwIDEwaDEwdjEwaC0xMHpNNTAwIDQwaDEwdjEwaC0xMHpNNTAwIDUwaDEwdjEwaC0xMHpNNTEwIDBoMTB2MTBoLTEwek01MTAgMTBoMTB2MTBoLTEwek01MTAgMjBoMTB2MTBoLTEwek01MTAgMzBoMTB2MTBoLTEwek01MTAgNDBoMTB2MTBoLTEwek01MTAgNTBoMTB2MTBoLTEwek01MTAgNjBoMTB2MTBoLTEwek01MTAgNzBoMTB2MTBoLTEwek01MTAgODBoMTB2MTBoLTEwek01MTAgOTBoMTB2MTBoLTEwek01MjAgMjBoMTB2MTBoLTEwek01MjAgMzBoMTB2MTBoLTEwek01MjAgNjBoMTB2MTBoLTEwek01MjAgNzBoMTB2MTBoLTEwek01MjAgODBoMTB2MTBoLTEwek01MjAgOTBoMTB2MTBoLTEwek01NDAgMGgxMHYxMGgtMTB6TTU0MCAxMGgxMHYxMGgtMTB6TTU0MCAyMGgxMHYxMGgtMTB6TTU0MCAzMGgxMHYxMGgtMTB6TTU0MCA0MGgxMHYxMGgtMTB6TTU0MCA1MGgxMHYxMGgtMTB6TTU0MCA2MGgxMHYxMGgtMTB6TTU0MCA3MGgxMHYxMGgtMTB6TTU0MCA4MGgxMHYxMGgtMTB6TTU0MCA5MGgxMHYxMGgtMTB6TTU1MCAwaDEwdjEwaC0xMHpNNTUwIDEwaDEwdjEwaC0xMHpNNTUwIDIwaDEwdjEwaC0xMHpNNTUwIDMwaDEwdjEwaC0xMHpNNTUwIDQwaDEwdjEwaC0xMHpNNTUwIDUwaDEwdjEwaC0xMHpNNTUwIDYwaDEwdjEwaC0xMHpNNTUwIDcwaDEwdjEwaC0xMHpNNTUwIDgwaDEwdjEwaC0xMHpNNTUwIDkwaDEwdjEwaC0xMHpNNTYwIDBoMTB2MTBoLTEwek01NjAgMTBoMTB2MTBoLTEwek01NzAgMGgxMHYxMGgtMTB6TTU3MCAxMGgxMHYxMGgtMTB6TTU4MCAwaDEwdjEwaC0xMHpNNTgwIDEwaDEwdjEwaC0xMHpNNTgwIDIwaDEwdjEwaC0xMHpNNTgwIDMwaDEwdjEwaC0xMHpNNTgwIDQwaDEwdjEwaC0xMHpNNTgwIDUwaDEwdjEwaC0xMHpNNTgwIDYwaDEwdjEwaC0xMHpNNTgwIDcwaDEwdjEwaC0xMHpNNTgwIDgwaDEwdjEwaC0xMHpNNTgwIDkwaDEwdjEwaC0xMHpNNTkwIDIwaDEwdjEwaC0xMHpNNTkwIDMwaDEwdjEwaC0xMHpNNTkwIDQwaDEwdjEwaC0xMHpNNTkwIDUwaDEwdjEwaC0xMHpNNTkwIDYwaDEwdjEwaC0xMHpNNTkwIDcwaDEwdjEwaC0xMHpNNTkwIDgwaDEwdjEwaC0xMHpNNTkwIDkwaDEwdjEwaC0xMHpNNjEwIDBoMTB2MTBoLTEwek02MTAgMTBoMTB2MTBoLTEwek02MTAgMjBoMTB2MTBoLTEwek02MTAgMzBoMTB2MTBoLTEwek02MTAgNDBoMTB2MTBoLTEwek02MTAgNTBoMTB2MTBoLTEwek02MTAgNjBoMTB2MTBoLTEwek02MTAgNzBoMTB2MTBoLTEwek02MTAgODBoMTB2MTBoLTEwek02MTAgOTBoMTB2MTBoLTEwek02MjAgMGgxMHYxMGgtMTB6TTYyMCAxMGgxMHYxMGgtMTB6TTYyMCAyMGgxMHYxMGgtMTB6TTYyMCAzMGgxMHYxMGgtMTB6TTYyMCA0MGgxMHYxMGgtMTB6TTYyMCA1MGgxMHYxMGgtMTB6TTYyMCA2MGgxMHYxMGgtMTB6TTYyMCA3MGgxMHYxMGgtMTB6TTYyMCA4MGgxMHYxMGgtMTB6TTYyMCA5MGgxMHYxMGgtMTB6TTYzMCAwaDEwdjEwaC0xMHpNNjMwIDEwaDEwdjEwaC0xMHpNNjMwIDQwaDEwdjEwaC0xMHpNNjMwIDUwaDEwdjEwaC0xMHpNNjMwIDgwaDEwdjEwaC0xMHpNNjMwIDkwaDEwdjEwaC0xMHpNNjQwIDBoMTB2MTBoLTEwek02NDAgMTBoMTB2MTBoLTEwek02NDAgNDBoMTB2MTBoLTEwek02NDAgNTBoMTB2MTBoLTEwek02NDAgODBoMTB2MTBoLTEwek02NDAgOTBoMTB2MTBoLTEwek02NTAgMGgxMHYxMGgtMTB6TTY1MCAxMGgxMHYxMGgtMTB6TTY1MCA0MGgxMHYxMGgtMTB6TTY1MCA1MGgxMHYxMGgtMTB6TTY1MCA4MGgxMHYxMGgtMTB6TTY1MCA5MGgxMHYxMGgtMTB6TTY2MCAwaDEwdjEwaC0xMHpNNjYwIDEwaDEwdjEwaC0xMHpNNjYwIDgwaDEwdjEwaC0xMHpNNjYwIDkwaDEwdjEwaC0xMHpNNjgwIDBoMTB2MTBoLTEwek02ODAgMTBoMTB2MTBoLTEwek02ODAgMjBoMTB2MTBoLTEwek02ODAgMzBoMTB2MTBoLTEwek02ODAgNDBoMTB2MTBoLTEwek02ODAgNTBoMTB2MTBoLTEwek02ODAgODBoMTB2MTBoLTEwek02ODAgOTBoMTB2MTBoLTEwek02OTAgMGgxMHYxMGgtMTB6TTY5MCAxMGgxMHYxMGgtMTB6TTY5MCAyMGgxMHYxMGgtMTB6TTY5MCAzMGgxMHYxMGgtMTB6TTY5MCA0MGgxMHYxMGgtMTB6TTY5MCA1MGgxMHYxMGgtMTB6TTY5MCA4MGgxMHYxMGgtMTB6TTY5MCA5MGgxMHYxMGgtMTB6TTcwMCAwaDEwdjEwaC0xMHpNNzAwIDEwaDEwdjEwaC0xMHpNNzAwIDQwaDEwdjEwaC0xMHpNNzAwIDUwaDEwdjEwaC0xMHpNNzAwIDgwaDEwdjEwaC0xMHpNNzAwIDkwaDEwdjEwaC0xMHpNNzEwIDBoMTB2MTBoLTEwek03MTAgMTBoMTB2MTBoLTEwek03MTAgNDBoMTB2MTBoLTEwek03MTAgNTBoMTB2MTBoLTEwek03MTAgODBoMTB2MTBoLTEwek03MTAgOTBoMTB2MTBoLTEwek03MjAgMGgxMHYxMGgtMTB6TTcyMCAxMGgxMHYxMGgtMTB6TTcyMCA0MGgxMHYxMGgtMTB6TTcyMCA1MGgxMHYxMGgtMTB6TTcyMCA2MGgxMHYxMGgtMTB6TTcyMCA3MGgxMHYxMGgtMTB6TTcyMCA4MGgxMHYxMGgtMTB6TTcyMCA5MGgxMHYxMGgtMTB6TTczMCAwaDEwdjEwaC0xMHpNNzMwIDEwaDEwdjEwaC0xMHpNNzMwIDQwaDEwdjEwaC0xMHpNNzMwIDUwaDEwdjEwaC0xMHpNNzMwIDYwaDEwdjEwaC0xMHpNNzMwIDcwaDEwdjEwaC0xMHpNNzMwIDgwaDEwdjEwaC0xMHpNNzMwIDkwaDEwdjEwaC0xMHpNNzUwIDBoMTB2MTBoLTEwek03NTAgMTBoMTB2MTBoLTEwek03NTAgMjBoMTB2MTBoLTEwek03NTAgMzBoMTB2MTBoLTEwek03NTAgNDBoMTB2MTBoLTEwek03NTAgNTBoMTB2MTBoLTEwek03NTAgODBoMTB2MTBoLTEwek03NTAgOTBoMTB2MTBoLTEwek03NjAgMGgxMHYxMGgtMTB6TTc2MCAxMGgxMHYxMGgtMTB6TTc2MCAyMGgxMHYxMGgtMTB6TTc2MCAzMGgxMHYxMGgtMTB6TTc2MCA0MGgxMHYxMGgtMTB6TTc2MCA1MGgxMHYxMGgtMTB6TTc2MCA4MGgxMHYxMGgtMTB6TTc2MCA5MGgxMHYxMGgtMTB6TTc3MCAwaDEwdjEwaC0xMHpNNzcwIDEwaDEwdjEwaC0xMHpNNzcwIDQwaDEwdjEwaC0xMHpNNzcwIDUwaDEwdjEwaC0xMHpNNzcwIDgwaDEwdjEwaC0xMHpNNzcwIDkwaDEwdjEwaC0xMHpNNzgwIDBoMTB2MTBoLTEwek03ODAgMTBoMTB2MTBoLTEwek03ODAgNDBoMTB2MTBoLTEwek03ODAgNTBoMTB2MTBoLTEwek03ODAgODBoMTB2MTBoLTEwek03ODAgOTBoMTB2MTBoLTEwek03OTAgMGgxMHYxMGgtMTB6TTc5MCAxMGgxMHYxMGgtMTB6TTc5MCA0MGgxMHYxMGgtMTB6TTc5MCA1MGgxMHYxMGgtMTB6TTc5MCA2MGgxMHYxMGgtMTB6TTc5MCA3MGgxMHYxMGgtMTB6TTc5MCA4MGgxMHYxMGgtMTB6TTc5MCA5MGgxMHYxMGgtMTB6TTgwMCAwaDEwdjEwaC0xMHpNODAwIDEwaDEwdjEwaC0xMHpNODAwIDQwaDEwdjEwaC0xMHpNODAwIDUwaDEwdjEwaC0xMHpNODAwIDYwaDEwdjEwaC0xMHpNODAwIDcwaDEwdjEwaC0xMHpNODAwIDgwaDEwdjEwaC0xMHpNODAwIDkwaDEwdjEwaC0xMHoiIGZpbGw9InVybCgjbGgtZ3JhZC1wdXJwbGUpIi8+CiAgPC9nPgo8L3N2Zz4=";
var HARNESS_BLUE_DATA_URI = "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA4MzggMTI4IiB3aWR0aD0iODM4IiBoZWlnaHQ9IjEyOCI+CiAgICA8ZGVmcz4KICAgIDxsaW5lYXJHcmFkaWVudCBpZD0ibGgtZ3JhZC1ibHVlIiBncmFkaWVudFVuaXRzPSJ1c2VyU3BhY2VPblVzZSIgeDE9IjAiIHkxPSIwIiB4Mj0iODEwIiB5Mj0iMCI+CiAgICAgIDxzdG9wIG9mZnNldD0iMCUiIHN0b3AtY29sb3I9IiMyNTYzZWIiLz4KICAgICAgPHN0b3Agb2Zmc2V0PSIyMCUiIHN0b3AtY29sb3I9IiMyYTc1ZTgiLz4KICAgICAgPHN0b3Agb2Zmc2V0PSIzNSUiIHN0b3AtY29sb3I9IiM4YWI0ZjgiLz4KICAgICAgPHN0b3Agb2Zmc2V0PSI3MCUiIHN0b3AtY29sb3I9IiNkMmUzZmMiLz4KICAgICAgPHN0b3Agb2Zmc2V0PSIxMDAlIiBzdG9wLWNvbG9yPSIjZmZmZmZmIi8+CiAgICA8L2xpbmVhckdyYWRpZW50PgogIDwvZGVmcz4KICA8ZyB0cmFuc2Zvcm09InRyYW5zbGF0ZSgxNCAxNCkiIHNoYXBlLXJlbmRlcmluZz0iZ2VvbWV0cmljUHJlY2lzaW9uIj4KICAgIDxwYXRoIGQ9Ik0wIDBMMCAxME0wIDBMMTAgME0wIDEwTDAgMjBNMCAyMEwwIDMwTTAgMzBMMCA0ME0wIDQwTDAgNTBNMCA1MEwwIDYwTTAgNjBMMCA3ME0wIDcwTDAgODBNMCA4MEwwIDkwTTAgOTBMMCAxMDBNMCAxMDBMMTAgMTAwTTEwIDBMMjAgME0xMCAxMDBMMjAgMTAwTTIwIDBMMjAgMTBNMjAgMTBMMjAgMjBNMjAgMjBMMjAgMzBNMjAgMzBMMjAgNDBNMjAgNDBMMjAgNTBNMjAgNTBMMjAgNjBNMjAgNjBMMjAgNzBNMjAgNzBMMjAgODBNMjAgODBMMzAgODBNMjAgMTAwTDMwIDEwME0zMCA4MEw0MCA4ME0zMCAxMDBMNDAgMTAwTTQwIDgwTDUwIDgwTTQwIDEwMEw1MCAxMDBNNTAgODBMNjAgODBNNTAgMTAwTDYwIDEwME02MCA4MEw2MCA5ME02MCA5MEw2MCAxMDBNNzAgMEw3MCAxME03MCAwTDgwIDBNNzAgMTBMNzAgMjBNNzAgMjBMNzAgMzBNNzAgMzBMNzAgNDBNNzAgNDBMNzAgNTBNNzAgNTBMNzAgNjBNNzAgNjBMNzAgNzBNNzAgNzBMNzAgODBNNzAgODBMNzAgOTBNNzAgOTBMNzAgMTAwTTcwIDEwMEw4MCAxMDBNODAgMEw5MCAwTTgwIDEwMEw5MCAxMDBNOTAgMEw5MCAxME05MCAxMEw5MCAyME05MCAyMEw5MCAzME05MCAzMEw5MCA0ME05MCA0MEw5MCA1ME05MCA1MEw5MCA2ME05MCA2MEw5MCA3ME05MCA3MEw5MCA4ME05MCA4MEwxMDAgODBNOTAgMTAwTDEwMCAxMDBNMTAwIDgwTDExMCA4ME0xMDAgMTAwTDExMCAxMDBNMTEwIDgwTDEyMCA4ME0xMTAgMTAwTDEyMCAxMDBNMTIwIDgwTDEzMCA4ME0xMjAgMTAwTDEzMCAxMDBNMTMwIDgwTDEzMCA5ME0xMzAgOTBMMTMwIDEwME0xNDAgMEwxNDAgMTBNMTQwIDBMMTUwIDBNMTQwIDEwTDE0MCAyME0xNDAgMjBMMTQwIDMwTTE0MCAzMEwxNDAgNDBNMTQwIDQwTDE0MCA1ME0xNDAgNTBMMTQwIDYwTTE0MCA2MEwxNDAgNzBNMTQwIDcwTDE0MCA4ME0xNDAgODBMMTQwIDkwTTE0MCA5MEwxNDAgMTAwTTE0MCAxMDBMMTUwIDEwME0xNTAgMEwxNjAgME0xNTAgMTAwTDE2MCAxMDBNMTYwIDBMMTYwIDEwTTE2MCAxMEwxNjAgMjBNMTYwIDIwTDE3MCAyME0xNjAgNDBMMTYwIDUwTTE2MCA0MEwxNzAgNDBNMTYwIDUwTDE2MCA2ME0xNjAgNjBMMTYwIDcwTTE2MCA3MEwxNjAgODBNMTYwIDgwTDE2MCA5ME0xNjAgOTBMMTYwIDEwME0xNzAgMjBMMTcwIDMwTTE3MCAzMEwxNzAgNDBNMTcwIDQwTDE3MCA1ME0xNzAgNDBMMTgwIDQwTTE3MCA1MEwxNzAgNjBNMTcwIDYwTDE4MCA2ME0xODAgNDBMMTkwIDQwTTE4MCA2MEwxOTAgNjBNMTkwIDIwTDE5MCAzME0xOTAgMjBMMjAwIDIwTTE5MCAzMEwxOTAgNDBNMTkwIDQwTDE5MCA1ME0xOTAgNDBMMjAwIDQwTTE5MCA1MEwxOTAgNjBNMjAwIDBMMjAwIDEwTTIwMCAwTDIxMCAwTTIwMCAxMEwyMDAgMjBNMjAwIDQwTDIwMCA1ME0yMDAgNTBMMjAwIDYwTTIwMCA2MEwyMDAgNzBNMjAwIDcwTDIwMCA4ME0yMDAgODBMMjAwIDkwTTIwMCA5MEwyMDAgMTAwTTIwMCAxMDBMMjEwIDEwME0yMTAgMEwyMjAgME0yMTAgMTAwTDIyMCAxMDBNMjIwIDBMMjIwIDEwTTIyMCAxMEwyMjAgMjBNMjIwIDIwTDIyMCAzME0yMjAgMzBMMjIwIDQwTTIyMCA0MEwyMjAgNTBNMjIwIDUwTDIyMCA2ME0yMjAgNjBMMjIwIDcwTTIyMCA3MEwyMjAgODBNMjIwIDgwTDIyMCA5ME0yMjAgOTBMMjIwIDEwME0yMzAgMEwyMzAgMTBNMjMwIDBMMjQwIDBNMjMwIDEwTDIzMCAyME0yMzAgMjBMMjMwIDMwTTIzMCAzMEwyMzAgNDBNMjMwIDQwTDIzMCA1ME0yMzAgNTBMMjMwIDYwTTIzMCA2MEwyNDAgNjBNMjMwIDgwTDIzMCA5ME0yMzAgODBMMjQwIDgwTTIzMCA5MEwyMzAgMTAwTTIzMCAxMDBMMjQwIDEwME0yNDAgMEwyNTAgME0yNDAgNjBMMjUwIDYwTTI0MCA4MEwyNTAgODBNMjQwIDEwMEwyNTAgMTAwTTI1MCAwTDI2MCAwTTI1MCAyMEwyNTAgMzBNMjUwIDIwTDI2MCAyME0yNTAgMzBMMjUwIDQwTTI1MCA0MEwyNjAgNDBNMjUwIDYwTDI2MCA2ME0yNTAgODBMMjYwIDgwTTI1MCAxMDBMMjYwIDEwME0yNjAgMEwyNzAgME0yNjAgMjBMMjcwIDIwTTI2MCA0MEwyNzAgNDBNMjYwIDYwTDI3MCA2ME0yNjAgODBMMjcwIDgwTTI2MCAxMDBMMjcwIDEwME0yNzAgMEwyODAgME0yNzAgMjBMMjgwIDIwTTI3MCA0MEwyODAgNDBNMjcwIDYwTDI3MCA3ME0yNzAgNzBMMjcwIDgwTTI3MCAxMDBMMjgwIDEwME0yODAgMEwyOTAgME0yODAgMjBMMjkwIDIwTTI4MCA0MEwyOTAgNDBNMjgwIDEwMEwyOTAgMTAwTTI5MCAwTDI5MCAxME0yOTAgMTBMMjkwIDIwTTI5MCA0MEwyOTAgNTBNMjkwIDUwTDI5MCA2ME0yOTAgNjBMMjkwIDcwTTI5MCA3MEwyOTAgODBNMjkwIDgwTDI5MCA5ME0yOTAgOTBMMjkwIDEwME0zMzAgMEwzMzAgMTBNMzMwIDBMMzQwIDBNMzMwIDEwTDMzMCAyME0zMzAgMjBMMzMwIDMwTTMzMCAzMEwzMzAgNDBNMzMwIDQwTDMzMCA1ME0zMzAgNTBMMzMwIDYwTTMzMCA2MEwzMzAgNzBNMzMwIDcwTDMzMCA4ME0zMzAgODBMMzMwIDkwTTMzMCA5MEwzMzAgMTAwTTMzMCAxMDBMMzQwIDEwME0zNDAgMEwzNTAgME0zNDAgMTAwTDM1MCAxMDBNMzUwIDBMMzUwIDEwTTM1MCAxMEwzNTAgMjBNMzUwIDIwTDM1MCAzME0zNTAgMzBMMzUwIDQwTTM1MCA0MEwzNjAgNDBNMzUwIDYwTDM1MCA3ME0zNTAgNjBMMzYwIDYwTTM1MCA3MEwzNTAgODBNMzUwIDgwTDM1MCA5ME0zNTAgOTBMMzUwIDEwME0zNjAgNDBMMzcwIDQwTTM2MCA2MEwzNzAgNjBNMzcwIDBMMzcwIDEwTTM3MCAwTDM4MCAwTTM3MCAxMEwzNzAgMjBNMzcwIDIwTDM3MCAzME0zNzAgMzBMMzcwIDQwTTM3MCA2MEwzNzAgNzBNMzcwIDcwTDM3MCA4ME0zNzAgODBMMzcwIDkwTTM3MCA5MEwzNzAgMTAwTTM3MCAxMDBMMzgwIDEwME0zODAgMEwzOTAgME0zODAgMTAwTDM5MCAxMDBNMzkwIDBMMzkwIDEwTTM5MCAxMEwzOTAgMjBNMzkwIDIwTDM5MCAzME0zOTAgMzBMMzkwIDQwTTM5MCA0MEwzOTAgNTBNMzkwIDUwTDM5MCA2ME0zOTAgNjBMMzkwIDcwTTM5MCA3MEwzOTAgODBNMzkwIDgwTDM5MCA5ME0zOTAgOTBMMzkwIDEwME00MDAgMEw0MDAgMTBNNDAwIDBMNDEwIDBNNDAwIDEwTDQwMCAyME00MDAgMjBMNDAwIDMwTTQwMCAzMEw0MDAgNDBNNDAwIDQwTDQwMCA1ME00MDAgNTBMNDAwIDYwTTQwMCA2MEw0MDAgNzBNNDAwIDcwTDQwMCA4ME00MDAgODBMNDAwIDkwTTQwMCA5MEw0MDAgMTAwTTQwMCAxMDBMNDEwIDEwME00MTAgMEw0MjAgME00MTAgMTAwTDQyMCAxMDBNNDIwIDBMNDMwIDBNNDIwIDIwTDQyMCAzME00MjAgMjBMNDMwIDIwTTQyMCAzMEw0MjAgNDBNNDIwIDQwTDQzMCA0ME00MjAgNjBMNDIwIDcwTTQyMCA2MEw0MzAgNjBNNDIwIDcwTDQyMCA4ME00MjAgODBMNDIwIDkwTTQyMCA5MEw0MjAgMTAwTTQzMCAwTDQ0MCAwTTQzMCAyMEw0NDAgMjBNNDMwIDQwTDQ0MCA0ME00MzAgNjBMNDQwIDYwTTQ0MCAwTDQ1MCAwTTQ0MCAyMEw0NDAgMzBNNDQwIDMwTDQ0MCA0ME00NDAgNjBMNDQwIDcwTTQ0MCA3MEw0NDAgODBNNDQwIDgwTDQ0MCA5ME00NDAgOTBMNDQwIDEwME00NDAgMTAwTDQ1MCAxMDBNNDUwIDBMNDYwIDBNNDUwIDEwMEw0NjAgMTAwTTQ2MCAwTDQ2MCAxME00NjAgMTBMNDYwIDIwTTQ2MCAyMEw0NjAgMzBNNDYwIDMwTDQ2MCA0ME00NjAgNDBMNDYwIDUwTTQ2MCA1MEw0NjAgNjBNNDYwIDYwTDQ2MCA3ME00NjAgNzBMNDYwIDgwTTQ2MCA4MEw0NjAgOTBNNDYwIDkwTDQ2MCAxMDBNNDcwIDBMNDcwIDEwTTQ3MCAwTDQ4MCAwTTQ3MCAxMEw0NzAgMjBNNDcwIDIwTDQ3MCAzME00NzAgMzBMNDcwIDQwTTQ3MCA0MEw0NzAgNTBNNDcwIDUwTDQ3MCA2ME00NzAgNjBMNDcwIDcwTTQ3MCA3MEw0NzAgODBNNDcwIDgwTDQ3MCA5ME00NzAgOTBMNDcwIDEwME00NzAgMTAwTDQ4MCAxMDBNNDgwIDBMNDkwIDBNNDgwIDEwMEw0OTAgMTAwTTQ5MCAwTDUwMCAwTTQ5MCAyMEw0OTAgMzBNNDkwIDIwTDUwMCAyME00OTAgMzBMNDkwIDQwTTQ5MCA0MEw1MDAgNDBNNDkwIDYwTDQ5MCA3ME00OTAgNjBMNTAwIDYwTTQ5MCA3MEw0OTAgODBNNDkwIDgwTDQ5MCA5ME00OTAgOTBMNDkwIDEwME01MDAgMEw1MTAgME01MDAgMjBMNTEwIDIwTTUwMCA0MEw1MTAgNDBNNTAwIDYwTDUxMCA2ME01MTAgMEw1MjAgME01MTAgMjBMNTEwIDMwTTUxMCAzMEw1MTAgNDBNNTEwIDYwTDUxMCA3ME01MTAgNzBMNTEwIDgwTTUxMCA4MEw1MTAgOTBNNTEwIDkwTDUxMCAxMDBNNTEwIDEwMEw1MjAgMTAwTTUyMCAwTDUyMCAxME01MjAgMTBMNTIwIDIwTTUyMCAyMEw1MzAgMjBNNTIwIDQwTDUyMCA1ME01MjAgNDBMNTMwIDQwTTUyMCA1MEw1MjAgNjBNNTIwIDYwTDUzMCA2ME01MjAgMTAwTDUzMCAxMDBNNTMwIDIwTDUzMCAzME01MzAgMzBMNTMwIDQwTTUzMCA2MEw1MzAgNzBNNTMwIDcwTDUzMCA4ME01MzAgODBMNTMwIDkwTTUzMCA5MEw1MzAgMTAwTTU0MCAwTDU0MCAxME01NDAgMEw1NTAgME01NDAgMTBMNTQwIDIwTTU0MCAyMEw1NDAgMzBNNTQwIDMwTDU0MCA0ME01NDAgNDBMNTQwIDUwTTU0MCA1MEw1NDAgNjBNNTQwIDYwTDU0MCA3ME01NDAgNzBMNTQwIDgwTTU0MCA4MEw1NDAgOTBNNTQwIDkwTDU0MCAxMDBNNTQwIDEwMEw1NTAgMTAwTTU1MCAwTDU2MCAwTTU1MCAxMDBMNTYwIDEwME01NjAgMEw1NzAgME01NjAgMjBMNTYwIDMwTTU2MCAyMEw1NzAgMjBNNTYwIDMwTDU2MCA0ME01NjAgNDBMNTYwIDUwTTU2MCA1MEw1NjAgNjBNNTYwIDYwTDU2MCA3ME01NjAgNzBMNTYwIDgwTTU2MCA4MEw1NjAgOTBNNTYwIDkwTDU2MCAxMDBNNTcwIDBMNTgwIDBNNTcwIDIwTDU4MCAyME01ODAgMEw1OTAgME01ODAgMjBMNTgwIDMwTTU4MCAzMEw1ODAgNDBNNTgwIDQwTDU4MCA1ME01ODAgNTBMNTgwIDYwTTU4MCA2MEw1ODAgNzBNNTgwIDcwTDU4MCA4ME01ODAgODBMNTgwIDkwTTU4MCA5MEw1ODAgMTAwTTU4MCAxMDBMNTkwIDEwME01OTAgMEw1OTAgMTBNNTkwIDEwTDU5MCAyME01OTAgMjBMNjAwIDIwTTU5MCAxMDBMNjAwIDEwME02MDAgMjBMNjAwIDMwTTYwMCAzMEw2MDAgNDBNNjAwIDQwTDYwMCA1ME02MDAgNTBMNjAwIDYwTTYwMCA2MEw2MDAgNzBNNjAwIDcwTDYwMCA4ME02MDAgODBMNjAwIDkwTTYwMCA5MEw2MDAgMTAwTTYxMCAwTDYxMCAxME02MTAgMEw2MjAgME02MTAgMTBMNjEwIDIwTTYxMCAyMEw2MTAgMzBNNjEwIDMwTDYxMCA0ME02MTAgNDBMNjEwIDUwTTYxMCA1MEw2MTAgNjBNNjEwIDYwTDYxMCA3ME02MTAgNzBMNjEwIDgwTTYxMCA4MEw2MTAgOTBNNjEwIDkwTDYxMCAxMDBNNjEwIDEwMEw2MjAgMTAwTTYyMCAwTDYzMCAwTTYyMCAxMDBMNjMwIDEwME02MzAgMEw2NDAgME02MzAgMjBMNjMwIDMwTTYzMCAyMEw2NDAgMjBNNjMwIDMwTDYzMCA0ME02MzAgNDBMNjQwIDQwTTYzMCA2MEw2MzAgNzBNNjMwIDYwTDY0MCA2ME02MzAgNzBMNjMwIDgwTTYzMCA4MEw2NDAgODBNNjMwIDEwMEw2NDAgMTAwTTY0MCAwTDY1MCAwTTY0MCAyMEw2NTAgMjBNNjQwIDQwTDY1MCA0ME02NDAgNjBMNjUwIDYwTTY0MCA4MEw2NTAgODBNNjQwIDEwMEw2NTAgMTAwTTY1MCAwTDY2MCAwTTY1MCAyMEw2NjAgMjBNNjUwIDQwTDY2MCA0ME02NTAgNjBMNjYwIDYwTTY1MCA4MEw2NjAgODBNNjUwIDEwMEw2NjAgMTAwTTY2MCAwTDY3MCAwTTY2MCAyMEw2NzAgMjBNNjYwIDQwTDY2MCA1ME02NjAgNTBMNjYwIDYwTTY2MCA4MEw2NzAgODBNNjYwIDEwMEw2NzAgMTAwTTY3MCAwTDY3MCAxME02NzAgMTBMNjcwIDIwTTY3MCA4MEw2NzAgOTBNNjcwIDkwTDY3MCAxMDBNNjgwIDBMNjgwIDEwTTY4MCAwTDY5MCAwTTY4MCAxMEw2ODAgMjBNNjgwIDIwTDY4MCAzME02ODAgMzBMNjgwIDQwTTY4MCA0MEw2ODAgNTBNNjgwIDUwTDY4MCA2ME02ODAgNjBMNjkwIDYwTTY4MCA4MEw2ODAgOTBNNjgwIDgwTDY5MCA4ME02ODAgOTBMNjgwIDEwME02ODAgMTAwTDY5MCAxMDBNNjkwIDBMNzAwIDBNNjkwIDYwTDcwMCA2ME02OTAgODBMNzAwIDgwTTY5MCAxMDBMNzAwIDEwME03MDAgMEw3MTAgME03MDAgMjBMNzAwIDMwTTcwMCAyMEw3MTAgMjBNNzAwIDMwTDcwMCA0ME03MDAgNDBMNzEwIDQwTTcwMCA2MEw3MTAgNjBNNzAwIDgwTDcxMCA4ME03MDAgMTAwTDcxMCAxMDBNNzEwIDBMNzIwIDBNNzEwIDIwTDcyMCAyME03MTAgNDBMNzIwIDQwTTcxMCA2MEw3MjAgNjBNNzEwIDgwTDcyMCA4ME03MTAgMTAwTDcyMCAxMDBNNzIwIDBMNzMwIDBNNzIwIDIwTDczMCAyME03MjAgNDBMNzMwIDQwTTcyMCA2MEw3MjAgNzBNNzIwIDcwTDcyMCA4ME03MjAgMTAwTDczMCAxMDBNNzMwIDBMNzQwIDBNNzMwIDIwTDc0MCAyME03MzAgNDBMNzQwIDQwTTczMCAxMDBMNzQwIDEwME03NDAgMEw3NDAgMTBNNzQwIDEwTDc0MCAyME03NDAgNDBMNzQwIDUwTTc0MCA1MEw3NDAgNjBNNzQwIDYwTDc0MCA3ME03NDAgNzBMNzQwIDgwTTc0MCA4MEw3NDAgOTBNNzQwIDkwTDc0MCAxMDBNNzUwIDBMNzUwIDEwTTc1MCAwTDc2MCAwTTc1MCAxMEw3NTAgMjBNNzUwIDIwTDc1MCAzME03NTAgMzBMNzUwIDQwTTc1MCA0MEw3NTAgNTBNNzUwIDUwTDc1MCA2ME03NTAgNjBMNzYwIDYwTTc1MCA4MEw3NTAgOTBNNzUwIDgwTDc2MCA4ME03NTAgOTBMNzUwIDEwME03NTAgMTAwTDc2MCAxMDBNNzYwIDBMNzcwIDBNNzYwIDYwTDc3MCA2ME03NjAgODBMNzcwIDgwTTc2MCAxMDBMNzcwIDEwME03NzAgMEw3ODAgME03NzAgMjBMNzcwIDMwTTc3MCAyMEw3ODAgMjBNNzcwIDMwTDc3MCA0ME03NzAgNDBMNzgwIDQwTTc3MCA2MEw3ODAgNjBNNzcwIDgwTDc4MCA4ME03NzAgMTAwTDc4MCAxMDBNNzgwIDBMNzkwIDBNNzgwIDIwTDc5MCAyME03ODAgNDBMNzkwIDQwTTc4MCA2MEw3OTAgNjBNNzgwIDgwTDc5MCA4ME03ODAgMTAwTDc5MCAxMDBNNzkwIDBMODAwIDBNNzkwIDIwTDgwMCAyME03OTAgNDBMODAwIDQwTTc5MCA2MEw3OTAgNzBNNzkwIDcwTDc5MCA4ME03OTAgMTAwTDgwMCAxMDBNODAwIDBMODEwIDBNODAwIDIwTDgxMCAyME04MDAgNDBMODEwIDQwTTgwMCAxMDBMODEwIDEwME04MTAgMEw4MTAgMTBNODEwIDEwTDgxMCAyME04MTAgNDBMODEwIDUwTTgxMCA1MEw4MTAgNjBNODEwIDYwTDgxMCA3ME04MTAgNzBMODEwIDgwTTgxMCA4MEw4MTAgOTBNODEwIDkwTDgxMCAxMDAiIHRyYW5zZm9ybT0idHJhbnNsYXRlKDEwIDEwKSIgZmlsbD0ibm9uZSIgc3Ryb2tlPSJ1cmwoI2xoLWdyYWQtYmx1ZSkiIHN0cm9rZS13aWR0aD0iMS41IiBzdHJva2UtbGluZWNhcD0ic3F1YXJlIiBvcGFjaXR5PSIwLjciLz4KICAgIDxwYXRoIGQ9Ik0wIDBMMCAxME0wIDBMMTAgME0wIDEwTDAgMjBNMCAyMEwwIDMwTTAgMzBMMCA0ME0wIDQwTDAgNTBNMCA1MEwwIDYwTTAgNjBMMCA3ME0wIDcwTDAgODBNMCA4MEwwIDkwTTAgOTBMMCAxMDBNMCAxMDBMMTAgMTAwTTEwIDBMMjAgME0xMCAxMDBMMjAgMTAwTTIwIDBMMjAgMTBNMjAgMTBMMjAgMjBNMjAgMjBMMjAgMzBNMjAgMzBMMjAgNDBNMjAgNDBMMjAgNTBNMjAgNTBMMjAgNjBNMjAgNjBMMjAgNzBNMjAgNzBMMjAgODBNMjAgODBMMzAgODBNMjAgMTAwTDMwIDEwME0zMCA4MEw0MCA4ME0zMCAxMDBMNDAgMTAwTTQwIDgwTDUwIDgwTTQwIDEwMEw1MCAxMDBNNTAgODBMNjAgODBNNTAgMTAwTDYwIDEwME02MCA4MEw2MCA5ME02MCA5MEw2MCAxMDBNNzAgMEw3MCAxME03MCAwTDgwIDBNNzAgMTBMNzAgMjBNNzAgMjBMNzAgMzBNNzAgMzBMNzAgNDBNNzAgNDBMNzAgNTBNNzAgNTBMNzAgNjBNNzAgNjBMNzAgNzBNNzAgNzBMNzAgODBNNzAgODBMNzAgOTBNNzAgOTBMNzAgMTAwTTcwIDEwMEw4MCAxMDBNODAgMEw5MCAwTTgwIDEwMEw5MCAxMDBNOTAgMEw5MCAxME05MCAxMEw5MCAyME05MCAyMEw5MCAzME05MCAzMEw5MCA0ME05MCA0MEw5MCA1ME05MCA1MEw5MCA2ME05MCA2MEw5MCA3ME05MCA3MEw5MCA4ME05MCA4MEwxMDAgODBNOTAgMTAwTDEwMCAxMDBNMTAwIDgwTDExMCA4ME0xMDAgMTAwTDExMCAxMDBNMTEwIDgwTDEyMCA4ME0xMTAgMTAwTDEyMCAxMDBNMTIwIDgwTDEzMCA4ME0xMjAgMTAwTDEzMCAxMDBNMTMwIDgwTDEzMCA5ME0xMzAgOTBMMTMwIDEwME0xNDAgMEwxNDAgMTBNMTQwIDBMMTUwIDBNMTQwIDEwTDE0MCAyME0xNDAgMjBMMTQwIDMwTTE0MCAzMEwxNDAgNDBNMTQwIDQwTDE0MCA1ME0xNDAgNTBMMTQwIDYwTTE0MCA2MEwxNDAgNzBNMTQwIDcwTDE0MCA4ME0xNDAgODBMMTQwIDkwTTE0MCA5MEwxNDAgMTAwTTE0MCAxMDBMMTUwIDEwME0xNTAgMEwxNjAgME0xNTAgMTAwTDE2MCAxMDBNMTYwIDBMMTYwIDEwTTE2MCAxMEwxNjAgMjBNMTYwIDIwTDE3MCAyME0xNjAgNDBMMTYwIDUwTTE2MCA0MEwxNzAgNDBNMTYwIDUwTDE2MCA2ME0xNjAgNjBMMTYwIDcwTTE2MCA3MEwxNjAgODBNMTYwIDgwTDE2MCA5ME0xNjAgOTBMMTYwIDEwME0xNzAgMjBMMTcwIDMwTTE3MCAzMEwxNzAgNDBNMTcwIDQwTDE3MCA1ME0xNzAgNDBMMTgwIDQwTTE3MCA1MEwxNzAgNjBNMTcwIDYwTDE4MCA2ME0xODAgNDBMMTkwIDQwTTE4MCA2MEwxOTAgNjBNMTkwIDIwTDE5MCAzME0xOTAgMjBMMjAwIDIwTTE5MCAzMEwxOTAgNDBNMTkwIDQwTDE5MCA1ME0xOTAgNDBMMjAwIDQwTTE5MCA1MEwxOTAgNjBNMjAwIDBMMjAwIDEwTTIwMCAwTDIxMCAwTTIwMCAxMEwyMDAgMjBNMjAwIDQwTDIwMCA1ME0yMDAgNTBMMjAwIDYwTTIwMCA2MEwyMDAgNzBNMjAwIDcwTDIwMCA4ME0yMDAgODBMMjAwIDkwTTIwMCA5MEwyMDAgMTAwTTIwMCAxMDBMMjEwIDEwME0yMTAgMEwyMjAgME0yMTAgMTAwTDIyMCAxMDBNMjIwIDBMMjIwIDEwTTIyMCAxMEwyMjAgMjBNMjIwIDIwTDIyMCAzME0yMjAgMzBMMjIwIDQwTTIyMCA0MEwyMjAgNTBNMjIwIDUwTDIyMCA2ME0yMjAgNjBMMjIwIDcwTTIyMCA3MEwyMjAgODBNMjIwIDgwTDIyMCA5ME0yMjAgOTBMMjIwIDEwME0yMzAgMEwyMzAgMTBNMjMwIDBMMjQwIDBNMjMwIDEwTDIzMCAyME0yMzAgMjBMMjMwIDMwTTIzMCAzMEwyMzAgNDBNMjMwIDQwTDIzMCA1ME0yMzAgNTBMMjMwIDYwTTIzMCA2MEwyNDAgNjBNMjMwIDgwTDIzMCA5ME0yMzAgODBMMjQwIDgwTTIzMCA5MEwyMzAgMTAwTTIzMCAxMDBMMjQwIDEwME0yNDAgMEwyNTAgME0yNDAgNjBMMjUwIDYwTTI0MCA4MEwyNTAgODBNMjQwIDEwMEwyNTAgMTAwTTI1MCAwTDI2MCAwTTI1MCAyMEwyNTAgMzBNMjUwIDIwTDI2MCAyME0yNTAgMzBMMjUwIDQwTTI1MCA0MEwyNjAgNDBNMjUwIDYwTDI2MCA2ME0yNTAgODBMMjYwIDgwTTI1MCAxMDBMMjYwIDEwME0yNjAgMEwyNzAgME0yNjAgMjBMMjcwIDIwTTI2MCA0MEwyNzAgNDBNMjYwIDYwTDI3MCA2ME0yNjAgODBMMjcwIDgwTTI2MCAxMDBMMjcwIDEwME0yNzAgMEwyODAgME0yNzAgMjBMMjgwIDIwTTI3MCA0MEwyODAgNDBNMjcwIDYwTDI3MCA3ME0yNzAgNzBMMjcwIDgwTTI3MCAxMDBMMjgwIDEwME0yODAgMEwyOTAgME0yODAgMjBMMjkwIDIwTTI4MCA0MEwyOTAgNDBNMjgwIDEwMEwyOTAgMTAwTTI5MCAwTDI5MCAxME0yOTAgMTBMMjkwIDIwTTI5MCA0MEwyOTAgNTBNMjkwIDUwTDI5MCA2ME0yOTAgNjBMMjkwIDcwTTI5MCA3MEwyOTAgODBNMjkwIDgwTDI5MCA5ME0yOTAgOTBMMjkwIDEwME0zMzAgMEwzMzAgMTBNMzMwIDBMMzQwIDBNMzMwIDEwTDMzMCAyME0zMzAgMjBMMzMwIDMwTTMzMCAzMEwzMzAgNDBNMzMwIDQwTDMzMCA1ME0zMzAgNTBMMzMwIDYwTTMzMCA2MEwzMzAgNzBNMzMwIDcwTDMzMCA4ME0zMzAgODBMMzMwIDkwTTMzMCA5MEwzMzAgMTAwTTMzMCAxMDBMMzQwIDEwME0zNDAgMEwzNTAgME0zNDAgMTAwTDM1MCAxMDBNMzUwIDBMMzUwIDEwTTM1MCAxMEwzNTAgMjBNMzUwIDIwTDM1MCAzME0zNTAgMzBMMzUwIDQwTTM1MCA0MEwzNjAgNDBNMzUwIDYwTDM1MCA3ME0zNTAgNjBMMzYwIDYwTTM1MCA3MEwzNTAgODBNMzUwIDgwTDM1MCA5ME0zNTAgOTBMMzUwIDEwME0zNjAgNDBMMzcwIDQwTTM2MCA2MEwzNzAgNjBNMzcwIDBMMzcwIDEwTTM3MCAwTDM4MCAwTTM3MCAxMEwzNzAgMjBNMzcwIDIwTDM3MCAzME0zNzAgMzBMMzcwIDQwTTM3MCA2MEwzNzAgNzBNMzcwIDcwTDM3MCA4ME0zNzAgODBMMzcwIDkwTTM3MCA5MEwzNzAgMTAwTTM3MCAxMDBMMzgwIDEwME0zODAgMEwzOTAgME0zODAgMTAwTDM5MCAxMDBNMzkwIDBMMzkwIDEwTTM5MCAxMEwzOTAgMjBNMzkwIDIwTDM5MCAzME0zOTAgMzBMMzkwIDQwTTM5MCA0MEwzOTAgNTBNMzkwIDUwTDM5MCA2ME0zOTAgNjBMMzkwIDcwTTM5MCA3MEwzOTAgODBNMzkwIDgwTDM5MCA5ME0zOTAgOTBMMzkwIDEwME00MDAgMEw0MDAgMTBNNDAwIDBMNDEwIDBNNDAwIDEwTDQwMCAyME00MDAgMjBMNDAwIDMwTTQwMCAzMEw0MDAgNDBNNDAwIDQwTDQwMCA1ME00MDAgNTBMNDAwIDYwTTQwMCA2MEw0MDAgNzBNNDAwIDcwTDQwMCA4ME00MDAgODBMNDAwIDkwTTQwMCA5MEw0MDAgMTAwTTQwMCAxMDBMNDEwIDEwME00MTAgMEw0MjAgME00MTAgMTAwTDQyMCAxMDBNNDIwIDBMNDMwIDBNNDIwIDIwTDQyMCAzME00MjAgMjBMNDMwIDIwTTQyMCAzMEw0MjAgNDBNNDIwIDQwTDQzMCA0ME00MjAgNjBMNDIwIDcwTTQyMCA2MEw0MzAgNjBNNDIwIDcwTDQyMCA4ME00MjAgODBMNDIwIDkwTTQyMCA5MEw0MjAgMTAwTTQzMCAwTDQ0MCAwTTQzMCAyMEw0NDAgMjBNNDMwIDQwTDQ0MCA0ME00MzAgNjBMNDQwIDYwTTQ0MCAwTDQ1MCAwTTQ0MCAyMEw0NDAgMzBNNDQwIDMwTDQ0MCA0ME00NDAgNjBMNDQwIDcwTTQ0MCA3MEw0NDAgODBNNDQwIDgwTDQ0MCA5ME00NDAgOTBMNDQwIDEwME00NDAgMTAwTDQ1MCAxMDBNNDUwIDBMNDYwIDBNNDUwIDEwMEw0NjAgMTAwTTQ2MCAwTDQ2MCAxME00NjAgMTBMNDYwIDIwTTQ2MCAyMEw0NjAgMzBNNDYwIDMwTDQ2MCA0ME00NjAgNDBMNDYwIDUwTTQ2MCA1MEw0NjAgNjBNNDYwIDYwTDQ2MCA3ME00NjAgNzBMNDYwIDgwTTQ2MCA4MEw0NjAgOTBNNDYwIDkwTDQ2MCAxMDBNNDcwIDBMNDcwIDEwTTQ3MCAwTDQ4MCAwTTQ3MCAxMEw0NzAgMjBNNDcwIDIwTDQ3MCAzME00NzAgMzBMNDcwIDQwTTQ3MCA0MEw0NzAgNTBNNDcwIDUwTDQ3MCA2ME00NzAgNjBMNDcwIDcwTTQ3MCA3MEw0NzAgODBNNDcwIDgwTDQ3MCA5ME00NzAgOTBMNDcwIDEwME00NzAgMTAwTDQ4MCAxMDBNNDgwIDBMNDkwIDBNNDgwIDEwMEw0OTAgMTAwTTQ5MCAwTDUwMCAwTTQ5MCAyMEw0OTAgMzBNNDkwIDIwTDUwMCAyME00OTAgMzBMNDkwIDQwTTQ5MCA0MEw1MDAgNDBNNDkwIDYwTDQ5MCA3ME00OTAgNjBMNTAwIDYwTTQ5MCA3MEw0OTAgODBNNDkwIDgwTDQ5MCA5ME00OTAgOTBMNDkwIDEwME01MDAgMEw1MTAgME01MDAgMjBMNTEwIDIwTTUwMCA0MEw1MTAgNDBNNTAwIDYwTDUxMCA2ME01MTAgMEw1MjAgME01MTAgMjBMNTEwIDMwTTUxMCAzMEw1MTAgNDBNNTEwIDYwTDUxMCA3ME01MTAgNzBMNTEwIDgwTTUxMCA4MEw1MTAgOTBNNTEwIDkwTDUxMCAxMDBNNTEwIDEwMEw1MjAgMTAwTTUyMCAwTDUyMCAxME01MjAgMTBMNTIwIDIwTTUyMCAyMEw1MzAgMjBNNTIwIDQwTDUyMCA1ME01MjAgNDBMNTMwIDQwTTUyMCA1MEw1MjAgNjBNNTIwIDYwTDUzMCA2ME01MjAgMTAwTDUzMCAxMDBNNTMwIDIwTDUzMCAzME01MzAgMzBMNTMwIDQwTTUzMCA2MEw1MzAgNzBNNTMwIDcwTDUzMCA4ME01MzAgODBMNTMwIDkwTTUzMCA5MEw1MzAgMTAwTTU0MCAwTDU0MCAxME01NDAgMEw1NTAgME01NDAgMTBMNTQwIDIwTTU0MCAyMEw1NDAgMzBNNTQwIDMwTDU0MCA0ME01NDAgNDBMNTQwIDUwTTU0MCA1MEw1NDAgNjBNNTQwIDYwTDU0MCA3ME01NDAgNzBMNTQwIDgwTTU0MCA4MEw1NDAgOTBNNTQwIDkwTDU0MCAxMDBNNTQwIDEwMEw1NTAgMTAwTTU1MCAwTDU2MCAwTTU1MCAxMDBMNTYwIDEwME01NjAgMEw1NzAgME01NjAgMjBMNTYwIDMwTTU2MCAyMEw1NzAgMjBNNTYwIDMwTDU2MCA0ME01NjAgNDBMNTYwIDUwTTU2MCA1MEw1NjAgNjBNNTYwIDYwTDU2MCA3ME01NjAgNzBMNTYwIDgwTTU2MCA4MEw1NjAgOTBNNTYwIDkwTDU2MCAxMDBNNTcwIDBMNTgwIDBNNTcwIDIwTDU4MCAyME01ODAgMEw1OTAgME01ODAgMjBMNTgwIDMwTTU4MCAzMEw1ODAgNDBNNTgwIDQwTDU4MCA1ME01ODAgNTBMNTgwIDYwTTU4MCA2MEw1ODAgNzBNNTgwIDcwTDU4MCA4ME01ODAgODBMNTgwIDkwTTU4MCA5MEw1ODAgMTAwTTU4MCAxMDBMNTkwIDEwME01OTAgMEw1OTAgMTBNNTkwIDEwTDU5MCAyME01OTAgMjBMNjAwIDIwTTU5MCAxMDBMNjAwIDEwME02MDAgMjBMNjAwIDMwTTYwMCAzMEw2MDAgNDBNNjAwIDQwTDYwMCA1ME02MDAgNTBMNjAwIDYwTTYwMCA2MEw2MDAgNzBNNjAwIDcwTDYwMCA4ME02MDAgODBMNjAwIDkwTTYwMCA5MEw2MDAgMTAwTTYxMCAwTDYxMCAxME02MTAgMEw2MjAgME02MTAgMTBMNjEwIDIwTTYxMCAyMEw2MTAgMzBNNjEwIDMwTDYxMCA0ME02MTAgNDBMNjEwIDUwTTYxMCA1MEw2MTAgNjBNNjEwIDYwTDYxMCA3ME02MTAgNzBMNjEwIDgwTTYxMCA4MEw2MTAgOTBNNjEwIDkwTDYxMCAxMDBNNjEwIDEwMEw2MjAgMTAwTTYyMCAwTDYzMCAwTTYyMCAxMDBMNjMwIDEwME02MzAgMEw2NDAgME02MzAgMjBMNjMwIDMwTTYzMCAyMEw2NDAgMjBNNjMwIDMwTDYzMCA0ME02MzAgNDBMNjQwIDQwTTYzMCA2MEw2MzAgNzBNNjMwIDYwTDY0MCA2ME02MzAgNzBMNjMwIDgwTTYzMCA4MEw2NDAgODBNNjMwIDEwMEw2NDAgMTAwTTY0MCAwTDY1MCAwTTY0MCAyMEw2NTAgMjBNNjQwIDQwTDY1MCA0ME02NDAgNjBMNjUwIDYwTTY0MCA4MEw2NTAgODBNNjQwIDEwMEw2NTAgMTAwTTY1MCAwTDY2MCAwTTY1MCAyMEw2NjAgMjBNNjUwIDQwTDY2MCA0ME02NTAgNjBMNjYwIDYwTTY1MCA4MEw2NjAgODBNNjUwIDEwMEw2NjAgMTAwTTY2MCAwTDY3MCAwTTY2MCAyMEw2NzAgMjBNNjYwIDQwTDY2MCA1ME02NjAgNTBMNjYwIDYwTTY2MCA4MEw2NzAgODBNNjYwIDEwMEw2NzAgMTAwTTY3MCAwTDY3MCAxME02NzAgMTBMNjcwIDIwTTY3MCA4MEw2NzAgOTBNNjcwIDkwTDY3MCAxMDBNNjgwIDBMNjgwIDEwTTY4MCAwTDY5MCAwTTY4MCAxMEw2ODAgMjBNNjgwIDIwTDY4MCAzME02ODAgMzBMNjgwIDQwTTY4MCA0MEw2ODAgNTBNNjgwIDUwTDY4MCA2ME02ODAgNjBMNjkwIDYwTTY4MCA4MEw2ODAgOTBNNjgwIDgwTDY5MCA4ME02ODAgOTBMNjgwIDEwME02ODAgMTAwTDY5MCAxMDBNNjkwIDBMNzAwIDBNNjkwIDYwTDcwMCA2ME02OTAgODBMNzAwIDgwTTY5MCAxMDBMNzAwIDEwME03MDAgMEw3MTAgME03MDAgMjBMNzAwIDMwTTcwMCAyMEw3MTAgMjBNNzAwIDMwTDcwMCA0ME03MDAgNDBMNzEwIDQwTTcwMCA2MEw3MTAgNjBNNzAwIDgwTDcxMCA4ME03MDAgMTAwTDcxMCAxMDBNNzEwIDBMNzIwIDBNNzEwIDIwTDcyMCAyME03MTAgNDBMNzIwIDQwTTcxMCA2MEw3MjAgNjBNNzEwIDgwTDcyMCA4ME03MTAgMTAwTDcyMCAxMDBNNzIwIDBMNzMwIDBNNzIwIDIwTDczMCAyME03MjAgNDBMNzMwIDQwTTcyMCA2MEw3MjAgNzBNNzIwIDcwTDcyMCA4ME03MjAgMTAwTDczMCAxMDBNNzMwIDBMNzQwIDBNNzMwIDIwTDc0MCAyME03MzAgNDBMNzQwIDQwTTczMCAxMDBMNzQwIDEwME03NDAgMEw3NDAgMTBNNzQwIDEwTDc0MCAyME03NDAgNDBMNzQwIDUwTTc0MCA1MEw3NDAgNjBNNzQwIDYwTDc0MCA3ME03NDAgNzBMNzQwIDgwTTc0MCA4MEw3NDAgOTBNNzQwIDkwTDc0MCAxMDBNNzUwIDBMNzUwIDEwTTc1MCAwTDc2MCAwTTc1MCAxMEw3NTAgMjBNNzUwIDIwTDc1MCAzME03NTAgMzBMNzUwIDQwTTc1MCA0MEw3NTAgNTBNNzUwIDUwTDc1MCA2ME03NTAgNjBMNzYwIDYwTTc1MCA4MEw3NTAgOTBNNzUwIDgwTDc2MCA4ME03NTAgOTBMNzUwIDEwME03NTAgMTAwTDc2MCAxMDBNNzYwIDBMNzcwIDBNNzYwIDYwTDc3MCA2ME03NjAgODBMNzcwIDgwTTc2MCAxMDBMNzcwIDEwME03NzAgMEw3ODAgME03NzAgMjBMNzcwIDMwTTc3MCAyMEw3ODAgMjBNNzcwIDMwTDc3MCA0ME03NzAgNDBMNzgwIDQwTTc3MCA2MEw3ODAgNjBNNzcwIDgwTDc4MCA4ME03NzAgMTAwTDc4MCAxMDBNNzgwIDBMNzkwIDBNNzgwIDIwTDc5MCAyME03ODAgNDBMNzkwIDQwTTc4MCA2MEw3OTAgNjBNNzgwIDgwTDc5MCA4ME03ODAgMTAwTDc5MCAxMDBNNzkwIDBMODAwIDBNNzkwIDIwTDgwMCAyME03OTAgNDBMODAwIDQwTTc5MCA2MEw3OTAgNzBNNzkwIDcwTDc5MCA4ME03OTAgMTAwTDgwMCAxMDBNODAwIDBMODEwIDBNODAwIDIwTDgxMCAyME04MDAgNDBMODEwIDQwTTgwMCAxMDBMODEwIDEwME04MTAgMEw4MTAgMTBNODEwIDEwTDgxMCAyME04MTAgNDBMODEwIDUwTTgxMCA1MEw4MTAgNjBNODEwIDYwTDgxMCA3ME04MTAgNzBMODEwIDgwTTgxMCA4MEw4MTAgOTBNODEwIDkwTDgxMCAxMDAiIHRyYW5zZm9ybT0idHJhbnNsYXRlKDUgNSkiIGZpbGw9Im5vbmUiIHN0cm9rZT0idXJsKCNsaC1ncmFkLWJsdWUpIiBzdHJva2Utd2lkdGg9IjEuNSIgc3Ryb2tlLWxpbmVjYXA9InNxdWFyZSIvPgogICAgPHBhdGggZD0iTTAgMGgxMHYxMGgtMTB6TTAgMTBoMTB2MTBoLTEwek0wIDIwaDEwdjEwaC0xMHpNMCAzMGgxMHYxMGgtMTB6TTAgNDBoMTB2MTBoLTEwek0wIDUwaDEwdjEwaC0xMHpNMCA2MGgxMHYxMGgtMTB6TTAgNzBoMTB2MTBoLTEwek0wIDgwaDEwdjEwaC0xMHpNMCA5MGgxMHYxMGgtMTB6TTEwIDBoMTB2MTBoLTEwek0xMCAxMGgxMHYxMGgtMTB6TTEwIDIwaDEwdjEwaC0xMHpNMTAgMzBoMTB2MTBoLTEwek0xMCA0MGgxMHYxMGgtMTB6TTEwIDUwaDEwdjEwaC0xMHpNMTAgNjBoMTB2MTBoLTEwek0xMCA3MGgxMHYxMGgtMTB6TTEwIDgwaDEwdjEwaC0xMHpNMTAgOTBoMTB2MTBoLTEwek0yMCA4MGgxMHYxMGgtMTB6TTIwIDkwaDEwdjEwaC0xMHpNMzAgODBoMTB2MTBoLTEwek0zMCA5MGgxMHYxMGgtMTB6TTQwIDgwaDEwdjEwaC0xMHpNNDAgOTBoMTB2MTBoLTEwek01MCA4MGgxMHYxMGgtMTB6TTUwIDkwaDEwdjEwaC0xMHpNNzAgMGgxMHYxMGgtMTB6TTcwIDEwaDEwdjEwaC0xMHpNNzAgMjBoMTB2MTBoLTEwek03MCAzMGgxMHYxMGgtMTB6TTcwIDQwaDEwdjEwaC0xMHpNNzAgNTBoMTB2MTBoLTEwek03MCA2MGgxMHYxMGgtMTB6TTcwIDcwaDEwdjEwaC0xMHpNNzAgODBoMTB2MTBoLTEwek03MCA5MGgxMHYxMGgtMTB6TTgwIDBoMTB2MTBoLTEwek04MCAxMGgxMHYxMGgtMTB6TTgwIDIwaDEwdjEwaC0xMHpNODAgMzBoMTB2MTBoLTEwek04MCA0MGgxMHYxMGgtMTB6TTgwIDUwaDEwdjEwaC0xMHpNODAgNjBoMTB2MTBoLTEwek04MCA3MGgxMHYxMGgtMTB6TTgwIDgwaDEwdjEwaC0xMHpNODAgOTBoMTB2MTBoLTEwek05MCA4MGgxMHYxMGgtMTB6TTkwIDkwaDEwdjEwaC0xMHpNMTAwIDgwaDEwdjEwaC0xMHpNMTAwIDkwaDEwdjEwaC0xMHpNMTEwIDgwaDEwdjEwaC0xMHpNMTEwIDkwaDEwdjEwaC0xMHpNMTIwIDgwaDEwdjEwaC0xMHpNMTIwIDkwaDEwdjEwaC0xMHpNMTQwIDBoMTB2MTBoLTEwek0xNDAgMTBoMTB2MTBoLTEwek0xNDAgMjBoMTB2MTBoLTEwek0xNDAgMzBoMTB2MTBoLTEwek0xNDAgNDBoMTB2MTBoLTEwek0xNDAgNTBoMTB2MTBoLTEwek0xNDAgNjBoMTB2MTBoLTEwek0xNDAgNzBoMTB2MTBoLTEwek0xNDAgODBoMTB2MTBoLTEwek0xNDAgOTBoMTB2MTBoLTEwek0xNTAgMGgxMHYxMGgtMTB6TTE1MCAxMGgxMHYxMGgtMTB6TTE1MCAyMGgxMHYxMGgtMTB6TTE1MCAzMGgxMHYxMGgtMTB6TTE1MCA0MGgxMHYxMGgtMTB6TTE1MCA1MGgxMHYxMGgtMTB6TTE1MCA2MGgxMHYxMGgtMTB6TTE1MCA3MGgxMHYxMGgtMTB6TTE1MCA4MGgxMHYxMGgtMTB6TTE1MCA5MGgxMHYxMGgtMTB6TTE2MCAyMGgxMHYxMGgtMTB6TTE2MCAzMGgxMHYxMGgtMTB6TTE3MCA0MGgxMHYxMGgtMTB6TTE3MCA1MGgxMHYxMGgtMTB6TTE4MCA0MGgxMHYxMGgtMTB6TTE4MCA1MGgxMHYxMGgtMTB6TTE5MCAyMGgxMHYxMGgtMTB6TTE5MCAzMGgxMHYxMGgtMTB6TTIwMCAwaDEwdjEwaC0xMHpNMjAwIDEwaDEwdjEwaC0xMHpNMjAwIDIwaDEwdjEwaC0xMHpNMjAwIDMwaDEwdjEwaC0xMHpNMjAwIDQwaDEwdjEwaC0xMHpNMjAwIDUwaDEwdjEwaC0xMHpNMjAwIDYwaDEwdjEwaC0xMHpNMjAwIDcwaDEwdjEwaC0xMHpNMjAwIDgwaDEwdjEwaC0xMHpNMjAwIDkwaDEwdjEwaC0xMHpNMjEwIDBoMTB2MTBoLTEwek0yMTAgMTBoMTB2MTBoLTEwek0yMTAgMjBoMTB2MTBoLTEwek0yMTAgMzBoMTB2MTBoLTEwek0yMTAgNDBoMTB2MTBoLTEwek0yMTAgNTBoMTB2MTBoLTEwek0yMTAgNjBoMTB2MTBoLTEwek0yMTAgNzBoMTB2MTBoLTEwek0yMTAgODBoMTB2MTBoLTEwek0yMTAgOTBoMTB2MTBoLTEwek0yMzAgMGgxMHYxMGgtMTB6TTIzMCAxMGgxMHYxMGgtMTB6TTIzMCAyMGgxMHYxMGgtMTB6TTIzMCAzMGgxMHYxMGgtMTB6TTIzMCA0MGgxMHYxMGgtMTB6TTIzMCA1MGgxMHYxMGgtMTB6TTIzMCA4MGgxMHYxMGgtMTB6TTIzMCA5MGgxMHYxMGgtMTB6TTI0MCAwaDEwdjEwaC0xMHpNMjQwIDEwaDEwdjEwaC0xMHpNMjQwIDIwaDEwdjEwaC0xMHpNMjQwIDMwaDEwdjEwaC0xMHpNMjQwIDQwaDEwdjEwaC0xMHpNMjQwIDUwaDEwdjEwaC0xMHpNMjQwIDgwaDEwdjEwaC0xMHpNMjQwIDkwaDEwdjEwaC0xMHpNMjUwIDBoMTB2MTBoLTEwek0yNTAgMTBoMTB2MTBoLTEwek0yNTAgNDBoMTB2MTBoLTEwek0yNTAgNTBoMTB2MTBoLTEwek0yNTAgODBoMTB2MTBoLTEwek0yNTAgOTBoMTB2MTBoLTEwek0yNjAgMGgxMHYxMGgtMTB6TTI2MCAxMGgxMHYxMGgtMTB6TTI2MCA0MGgxMHYxMGgtMTB6TTI2MCA1MGgxMHYxMGgtMTB6TTI2MCA4MGgxMHYxMGgtMTB6TTI2MCA5MGgxMHYxMGgtMTB6TTI3MCAwaDEwdjEwaC0xMHpNMjcwIDEwaDEwdjEwaC0xMHpNMjcwIDQwaDEwdjEwaC0xMHpNMjcwIDUwaDEwdjEwaC0xMHpNMjcwIDYwaDEwdjEwaC0xMHpNMjcwIDcwaDEwdjEwaC0xMHpNMjcwIDgwaDEwdjEwaC0xMHpNMjcwIDkwaDEwdjEwaC0xMHpNMjgwIDBoMTB2MTBoLTEwek0yODAgMTBoMTB2MTBoLTEwek0yODAgNDBoMTB2MTBoLTEwek0yODAgNTBoMTB2MTBoLTEwek0yODAgNjBoMTB2MTBoLTEwek0yODAgNzBoMTB2MTBoLTEwek0yODAgODBoMTB2MTBoLTEwek0yODAgOTBoMTB2MTBoLTEwek0zMzAgMGgxMHYxMGgtMTB6TTMzMCAxMGgxMHYxMGgtMTB6TTMzMCAyMGgxMHYxMGgtMTB6TTMzMCAzMGgxMHYxMGgtMTB6TTMzMCA0MGgxMHYxMGgtMTB6TTMzMCA1MGgxMHYxMGgtMTB6TTMzMCA2MGgxMHYxMGgtMTB6TTMzMCA3MGgxMHYxMGgtMTB6TTMzMCA4MGgxMHYxMGgtMTB6TTMzMCA5MGgxMHYxMGgtMTB6TTM0MCAwaDEwdjEwaC0xMHpNMzQwIDEwaDEwdjEwaC0xMHpNMzQwIDIwaDEwdjEwaC0xMHpNMzQwIDMwaDEwdjEwaC0xMHpNMzQwIDQwaDEwdjEwaC0xMHpNMzQwIDUwaDEwdjEwaC0xMHpNMzQwIDYwaDEwdjEwaC0xMHpNMzQwIDcwaDEwdjEwaC0xMHpNMzQwIDgwaDEwdjEwaC0xMHpNMzQwIDkwaDEwdjEwaC0xMHpNMzUwIDQwaDEwdjEwaC0xMHpNMzUwIDUwaDEwdjEwaC0xMHpNMzYwIDQwaDEwdjEwaC0xMHpNMzYwIDUwaDEwdjEwaC0xMHpNMzcwIDBoMTB2MTBoLTEwek0zNzAgMTBoMTB2MTBoLTEwek0zNzAgMjBoMTB2MTBoLTEwek0zNzAgMzBoMTB2MTBoLTEwek0zNzAgNDBoMTB2MTBoLTEwek0zNzAgNTBoMTB2MTBoLTEwek0zNzAgNjBoMTB2MTBoLTEwek0zNzAgNzBoMTB2MTBoLTEwek0zNzAgODBoMTB2MTBoLTEwek0zNzAgOTBoMTB2MTBoLTEwek0zODAgMGgxMHYxMGgtMTB6TTM4MCAxMGgxMHYxMGgtMTB6TTM4MCAyMGgxMHYxMGgtMTB6TTM4MCAzMGgxMHYxMGgtMTB6TTM4MCA0MGgxMHYxMGgtMTB6TTM4MCA1MGgxMHYxMGgtMTB6TTM4MCA2MGgxMHYxMGgtMTB6TTM4MCA3MGgxMHYxMGgtMTB6TTM4MCA4MGgxMHYxMGgtMTB6TTM4MCA5MGgxMHYxMGgtMTB6TTQwMCAwaDEwdjEwaC0xMHpNNDAwIDEwaDEwdjEwaC0xMHpNNDAwIDIwaDEwdjEwaC0xMHpNNDAwIDMwaDEwdjEwaC0xMHpNNDAwIDQwaDEwdjEwaC0xMHpNNDAwIDUwaDEwdjEwaC0xMHpNNDAwIDYwaDEwdjEwaC0xMHpNNDAwIDcwaDEwdjEwaC0xMHpNNDAwIDgwaDEwdjEwaC0xMHpNNDAwIDkwaDEwdjEwaC0xMHpNNDEwIDBoMTB2MTBoLTEwek00MTAgMTBoMTB2MTBoLTEwek00MTAgMjBoMTB2MTBoLTEwek00MTAgMzBoMTB2MTBoLTEwek00MTAgNDBoMTB2MTBoLTEwek00MTAgNTBoMTB2MTBoLTEwek00MTAgNjBoMTB2MTBoLTEwek00MTAgNzBoMTB2MTBoLTEwek00MTAgODBoMTB2MTBoLTEwek00MTAgOTBoMTB2MTBoLTEwek00MjAgMGgxMHYxMGgtMTB6TTQyMCAxMGgxMHYxMGgtMTB6TTQyMCA0MGgxMHYxMGgtMTB6TTQyMCA1MGgxMHYxMGgtMTB6TTQzMCAwaDEwdjEwaC0xMHpNNDMwIDEwaDEwdjEwaC0xMHpNNDMwIDQwaDEwdjEwaC0xMHpNNDMwIDUwaDEwdjEwaC0xMHpNNDQwIDBoMTB2MTBoLTEwek00NDAgMTBoMTB2MTBoLTEwek00NDAgMjBoMTB2MTBoLTEwek00NDAgMzBoMTB2MTBoLTEwek00NDAgNDBoMTB2MTBoLTEwek00NDAgNTBoMTB2MTBoLTEwek00NDAgNjBoMTB2MTBoLTEwek00NDAgNzBoMTB2MTBoLTEwek00NDAgODBoMTB2MTBoLTEwek00NDAgOTBoMTB2MTBoLTEwek00NTAgMGgxMHYxMGgtMTB6TTQ1MCAxMGgxMHYxMGgtMTB6TTQ1MCAyMGgxMHYxMGgtMTB6TTQ1MCAzMGgxMHYxMGgtMTB6TTQ1MCA0MGgxMHYxMGgtMTB6TTQ1MCA1MGgxMHYxMGgtMTB6TTQ1MCA2MGgxMHYxMGgtMTB6TTQ1MCA3MGgxMHYxMGgtMTB6TTQ1MCA4MGgxMHYxMGgtMTB6TTQ1MCA5MGgxMHYxMGgtMTB6TTQ3MCAwaDEwdjEwaC0xMHpNNDcwIDEwaDEwdjEwaC0xMHpNNDcwIDIwaDEwdjEwaC0xMHpNNDcwIDMwaDEwdjEwaC0xMHpNNDcwIDQwaDEwdjEwaC0xMHpNNDcwIDUwaDEwdjEwaC0xMHpNNDcwIDYwaDEwdjEwaC0xMHpNNDcwIDcwaDEwdjEwaC0xMHpNNDcwIDgwaDEwdjEwaC0xMHpNNDcwIDkwaDEwdjEwaC0xMHpNNDgwIDBoMTB2MTBoLTEwek00ODAgMTBoMTB2MTBoLTEwek00ODAgMjBoMTB2MTBoLTEwek00ODAgMzBoMTB2MTBoLTEwek00ODAgNDBoMTB2MTBoLTEwek00ODAgNTBoMTB2MTBoLTEwek00ODAgNjBoMTB2MTBoLTEwek00ODAgNzBoMTB2MTBoLTEwek00ODAgODBoMTB2MTBoLTEwek00ODAgOTBoMTB2MTBoLTEwek00OTAgMGgxMHYxMGgtMTB6TTQ5MCAxMGgxMHYxMGgtMTB6TTQ5MCA0MGgxMHYxMGgtMTB6TTQ5MCA1MGgxMHYxMGgtMTB6TTUwMCAwaDEwdjEwaC0xMHpNNTAwIDEwaDEwdjEwaC0xMHpNNTAwIDQwaDEwdjEwaC0xMHpNNTAwIDUwaDEwdjEwaC0xMHpNNTEwIDBoMTB2MTBoLTEwek01MTAgMTBoMTB2MTBoLTEwek01MTAgMjBoMTB2MTBoLTEwek01MTAgMzBoMTB2MTBoLTEwek01MTAgNDBoMTB2MTBoLTEwek01MTAgNTBoMTB2MTBoLTEwek01MTAgNjBoMTB2MTBoLTEwek01MTAgNzBoMTB2MTBoLTEwek01MTAgODBoMTB2MTBoLTEwek01MTAgOTBoMTB2MTBoLTEwek01MjAgMjBoMTB2MTBoLTEwek01MjAgMzBoMTB2MTBoLTEwek01MjAgNjBoMTB2MTBoLTEwek01MjAgNzBoMTB2MTBoLTEwek01MjAgODBoMTB2MTBoLTEwek01MjAgOTBoMTB2MTBoLTEwek01NDAgMGgxMHYxMGgtMTB6TTU0MCAxMGgxMHYxMGgtMTB6TTU0MCAyMGgxMHYxMGgtMTB6TTU0MCAzMGgxMHYxMGgtMTB6TTU0MCA0MGgxMHYxMGgtMTB6TTU0MCA1MGgxMHYxMGgtMTB6TTU0MCA2MGgxMHYxMGgtMTB6TTU0MCA3MGgxMHYxMGgtMTB6TTU0MCA4MGgxMHYxMGgtMTB6TTU0MCA5MGgxMHYxMGgtMTB6TTU1MCAwaDEwdjEwaC0xMHpNNTUwIDEwaDEwdjEwaC0xMHpNNTUwIDIwaDEwdjEwaC0xMHpNNTUwIDMwaDEwdjEwaC0xMHpNNTUwIDQwaDEwdjEwaC0xMHpNNTUwIDUwaDEwdjEwaC0xMHpNNTUwIDYwaDEwdjEwaC0xMHpNNTUwIDcwaDEwdjEwaC0xMHpNNTUwIDgwaDEwdjEwaC0xMHpNNTUwIDkwaDEwdjEwaC0xMHpNNTYwIDBoMTB2MTBoLTEwek01NjAgMTBoMTB2MTBoLTEwek01NzAgMGgxMHYxMGgtMTB6TTU3MCAxMGgxMHYxMGgtMTB6TTU4MCAwaDEwdjEwaC0xMHpNNTgwIDEwaDEwdjEwaC0xMHpNNTgwIDIwaDEwdjEwaC0xMHpNNTgwIDMwaDEwdjEwaC0xMHpNNTgwIDQwaDEwdjEwaC0xMHpNNTgwIDUwaDEwdjEwaC0xMHpNNTgwIDYwaDEwdjEwaC0xMHpNNTgwIDcwaDEwdjEwaC0xMHpNNTgwIDgwaDEwdjEwaC0xMHpNNTgwIDkwaDEwdjEwaC0xMHpNNTkwIDIwaDEwdjEwaC0xMHpNNTkwIDMwaDEwdjEwaC0xMHpNNTkwIDQwaDEwdjEwaC0xMHpNNTkwIDUwaDEwdjEwaC0xMHpNNTkwIDYwaDEwdjEwaC0xMHpNNTkwIDcwaDEwdjEwaC0xMHpNNTkwIDgwaDEwdjEwaC0xMHpNNTkwIDkwaDEwdjEwaC0xMHpNNjEwIDBoMTB2MTBoLTEwek02MTAgMTBoMTB2MTBoLTEwek02MTAgMjBoMTB2MTBoLTEwek02MTAgMzBoMTB2MTBoLTEwek02MTAgNDBoMTB2MTBoLTEwek02MTAgNTBoMTB2MTBoLTEwek02MTAgNjBoMTB2MTBoLTEwek02MTAgNzBoMTB2MTBoLTEwek02MTAgODBoMTB2MTBoLTEwek02MTAgOTBoMTB2MTBoLTEwek02MjAgMGgxMHYxMGgtMTB6TTYyMCAxMGgxMHYxMGgtMTB6TTYyMCAyMGgxMHYxMGgtMTB6TTYyMCAzMGgxMHYxMGgtMTB6TTYyMCA0MGgxMHYxMGgtMTB6TTYyMCA1MGgxMHYxMGgtMTB6TTYyMCA2MGgxMHYxMGgtMTB6TTYyMCA3MGgxMHYxMGgtMTB6TTYyMCA4MGgxMHYxMGgtMTB6TTYyMCA5MGgxMHYxMGgtMTB6TTYzMCAwaDEwdjEwaC0xMHpNNjMwIDEwaDEwdjEwaC0xMHpNNjMwIDQwaDEwdjEwaC0xMHpNNjMwIDUwaDEwdjEwaC0xMHpNNjMwIDgwaDEwdjEwaC0xMHpNNjMwIDkwaDEwdjEwaC0xMHpNNjQwIDBoMTB2MTBoLTEwek02NDAgMTBoMTB2MTBoLTEwek02NDAgNDBoMTB2MTBoLTEwek02NDAgNTBoMTB2MTBoLTEwek02NDAgODBoMTB2MTBoLTEwek02NDAgOTBoMTB2MTBoLTEwek02NTAgMGgxMHYxMGgtMTB6TTY1MCAxMGgxMHYxMGgtMTB6TTY1MCA0MGgxMHYxMGgtMTB6TTY1MCA1MGgxMHYxMGgtMTB6TTY1MCA4MGgxMHYxMGgtMTB6TTY1MCA5MGgxMHYxMGgtMTB6TTY2MCAwaDEwdjEwaC0xMHpNNjYwIDEwaDEwdjEwaC0xMHpNNjYwIDgwaDEwdjEwaC0xMHpNNjYwIDkwaDEwdjEwaC0xMHpNNjgwIDBoMTB2MTBoLTEwek02ODAgMTBoMTB2MTBoLTEwek02ODAgMjBoMTB2MTBoLTEwek02ODAgMzBoMTB2MTBoLTEwek02ODAgNDBoMTB2MTBoLTEwek02ODAgNTBoMTB2MTBoLTEwek02ODAgODBoMTB2MTBoLTEwek02ODAgOTBoMTB2MTBoLTEwek02OTAgMGgxMHYxMGgtMTB6TTY5MCAxMGgxMHYxMGgtMTB6TTY5MCAyMGgxMHYxMGgtMTB6TTY5MCAzMGgxMHYxMGgtMTB6TTY5MCA0MGgxMHYxMGgtMTB6TTY5MCA1MGgxMHYxMGgtMTB6TTY5MCA4MGgxMHYxMGgtMTB6TTY5MCA5MGgxMHYxMGgtMTB6TTcwMCAwaDEwdjEwaC0xMHpNNzAwIDEwaDEwdjEwaC0xMHpNNzAwIDQwaDEwdjEwaC0xMHpNNzAwIDUwaDEwdjEwaC0xMHpNNzAwIDgwaDEwdjEwaC0xMHpNNzAwIDkwaDEwdjEwaC0xMHpNNzEwIDBoMTB2MTBoLTEwek03MTAgMTBoMTB2MTBoLTEwek03MTAgNDBoMTB2MTBoLTEwek03MTAgNTBoMTB2MTBoLTEwek03MTAgODBoMTB2MTBoLTEwek03MTAgOTBoMTB2MTBoLTEwek03MjAgMGgxMHYxMGgtMTB6TTcyMCAxMGgxMHYxMGgtMTB6TTcyMCA0MGgxMHYxMGgtMTB6TTcyMCA1MGgxMHYxMGgtMTB6TTcyMCA2MGgxMHYxMGgtMTB6TTcyMCA3MGgxMHYxMGgtMTB6TTcyMCA4MGgxMHYxMGgtMTB6TTcyMCA5MGgxMHYxMGgtMTB6TTczMCAwaDEwdjEwaC0xMHpNNzMwIDEwaDEwdjEwaC0xMHpNNzMwIDQwaDEwdjEwaC0xMHpNNzMwIDUwaDEwdjEwaC0xMHpNNzMwIDYwaDEwdjEwaC0xMHpNNzMwIDcwaDEwdjEwaC0xMHpNNzMwIDgwaDEwdjEwaC0xMHpNNzMwIDkwaDEwdjEwaC0xMHpNNzUwIDBoMTB2MTBoLTEwek03NTAgMTBoMTB2MTBoLTEwek03NTAgMjBoMTB2MTBoLTEwek03NTAgMzBoMTB2MTBoLTEwek03NTAgNDBoMTB2MTBoLTEwek03NTAgNTBoMTB2MTBoLTEwek03NTAgODBoMTB2MTBoLTEwek03NTAgOTBoMTB2MTBoLTEwek03NjAgMGgxMHYxMGgtMTB6TTc2MCAxMGgxMHYxMGgtMTB6TTc2MCAyMGgxMHYxMGgtMTB6TTc2MCAzMGgxMHYxMGgtMTB6TTc2MCA0MGgxMHYxMGgtMTB6TTc2MCA1MGgxMHYxMGgtMTB6TTc2MCA4MGgxMHYxMGgtMTB6TTc2MCA5MGgxMHYxMGgtMTB6TTc3MCAwaDEwdjEwaC0xMHpNNzcwIDEwaDEwdjEwaC0xMHpNNzcwIDQwaDEwdjEwaC0xMHpNNzcwIDUwaDEwdjEwaC0xMHpNNzcwIDgwaDEwdjEwaC0xMHpNNzcwIDkwaDEwdjEwaC0xMHpNNzgwIDBoMTB2MTBoLTEwek03ODAgMTBoMTB2MTBoLTEwek03ODAgNDBoMTB2MTBoLTEwek03ODAgNTBoMTB2MTBoLTEwek03ODAgODBoMTB2MTBoLTEwek03ODAgOTBoMTB2MTBoLTEwek03OTAgMGgxMHYxMGgtMTB6TTc5MCAxMGgxMHYxMGgtMTB6TTc5MCA0MGgxMHYxMGgtMTB6TTc5MCA1MGgxMHYxMGgtMTB6TTc5MCA2MGgxMHYxMGgtMTB6TTc5MCA3MGgxMHYxMGgtMTB6TTc5MCA4MGgxMHYxMGgtMTB6TTc5MCA5MGgxMHYxMGgtMTB6TTgwMCAwaDEwdjEwaC0xMHpNODAwIDEwaDEwdjEwaC0xMHpNODAwIDQwaDEwdjEwaC0xMHpNODAwIDUwaDEwdjEwaC0xMHpNODAwIDYwaDEwdjEwaC0xMHpNODAwIDcwaDEwdjEwaC0xMHpNODAwIDgwaDEwdjEwaC0xMHpNODAwIDkwaDEwdjEwaC0xMHoiIGZpbGw9InVybCgjbGgtZ3JhZC1ibHVlKSIvPgogIDwvZz4KPC9zdmc+";

// packages/llms-harness-ui/src/client/Brand.tsx
var import_jsx_runtime2 = require("react/jsx-runtime");
function HarnessLogoSvg({ variant }) {
  const theme = useActiveTheme();
  const isBlue = theme === "blue";
  const imgClass = variant === "sidebar" ? "lh-harness-svg-sidebar" : "lh-harness-svg-hero";
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: `lh-harness-logo-stack lh-harness-logo-stack-${variant}`, children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
      "img",
      {
        src: HARNESS_PURPLE_DATA_URI,
        alt: "LLMs harness",
        draggable: false,
        className: `${imgClass} lh-theme-fade-layer`,
        style: { opacity: isBlue ? 0 : 1 }
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
      "img",
      {
        src: HARNESS_BLUE_DATA_URI,
        alt: "",
        "aria-hidden": "true",
        draggable: false,
        className: `${imgClass} lh-harness-svg-overlay lh-theme-fade-layer`,
        style: { opacity: isBlue ? 1 : 0 }
      }
    )
  ] });
}
function LLMsHarnessMark({ className }) {
  const theme = useActiveTheme();
  const isBlue = theme === "blue";
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: `lh-brand-mark ${className ?? ""}`.trim(), "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: "lh-brand-icon-stack", children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "lh-brand-icon-layer lh-theme-fade-layer", style: { opacity: isBlue ? 0 : 1 }, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(QwenPixelIcon, { size: 30, className: "lh-model-pixel-icon" }) }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "lh-brand-icon-layer lh-brand-icon-overlay lh-theme-fade-layer", style: { opacity: isBlue ? 1 : 0 }, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(GemmaPixelIcon, { size: 30, className: "lh-model-pixel-icon" }) })
  ] }) });
}
function LLMsHarnessWordmark() {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(HarnessLogoSvg, { variant: "sidebar" });
}
function LLMsHarnessHeroMark(_props) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "lh-hero-lockup", "aria-label": "LLMs harness", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(HarnessLogoSvg, { variant: "hero" }) });
}

// packages/llms-harness-ui/src/client/ModelConfigModal.tsx
var import_react4 = require("react");
var import_react_dom = require("react-dom");
var import_dsh_client_ui_primitives = require("@deepseek-ai/dsh-client-ui-primitives");

// packages/llms-harness-ui/src/client/engine-client.ts
var import_react3 = require("react");
var INITIAL_ENGINE_STATE = {
  status: "starting",
  budgetSupported: true,
  logTail: []
};
var INITIAL_TELEMETRY = {
  latestRequest: null,
  recentRequests: [],
  system: {
    vramUsedMiB: null,
    vramTotalMiB: null,
    gpuUtilPct: null,
    gpuTempC: null,
    llamaRssMiB: null,
    peakVramMiB: null,
    peakRamMiB: null,
    updatedAt: 0
  },
  rollingPrefillTps: {}
};
var INITIAL_KEEP_AWAKE = {
  active: false,
  reasons: [],
  supported: false,
  pid: null
};
var INITIAL_DISCORD_STATUS = {
  configured: false,
  remoteMode: "off",
  bots: {
    harness: { name: "Harness", status: "offline" },
    assistant: { name: "Gemma", status: "offline" },
    planner: { name: "Qwen4", status: "offline" },
    builder: { name: "Qwen3.8", status: "offline" }
  },
  channels: {
    general: "",
    announcements: "",
    liveSession: "",
    gemmaChat: "",
    completed: ""
  },
  state: {
    remindersToDiscord: true,
    contextWarnPct: [80, 95, 100],
    gemmaIdleUnloadMin: 20,
    gpuHeartbeatMin: 10,
    autoGoalCompletionCard: true
  }
};
var INITIAL_GPU_JOB_STATUS = {
  phase: "idle",
  activeGpuJob: null,
  abortedByUser: false,
  updatedAt: 0
};
var engineStateStore = new SimpleStore(INITIAL_ENGINE_STATE);
var telemetryStore = new SimpleStore(INITIAL_TELEMETRY);
var keepAwakeStore = new SimpleStore(INITIAL_KEEP_AWAKE);
var discordStatusStore = new SimpleStore(INITIAL_DISCORD_STATUS);
var gpuJobStore = new SimpleStore(INITIAL_GPU_JOB_STATUS);
var vaultChangedPathsStore = new SimpleStore(null);
var switchDialogStore = new SimpleStore(null);
var unloadConfirmStore = new SimpleStore(null);
var retryConfirmStore = new SimpleStore(null);
var deleteSessionConfirmStore = new SimpleStore(null);
var distillDialogStore = new SimpleStore(null);
var vaultSyncVersionStore = new SimpleStore(0);
var constellationModalOpenStore = new SimpleStore(false);
var vaultNavigationStore = new SimpleStore(null);
function navigateVaultPanel(tab, notePath) {
  vaultNavigationStore.set((prev) => ({
    tab,
    notePath,
    seq: (prev?.seq ?? 0) + 1
  }));
}
var noModelNoticePulseStore = new SimpleStore(null);
function pulseNoModelNotice(sessionId) {
  noModelNoticePulseStore.set((prev) => ({ seq: (prev?.seq ?? 0) + 1, sessionId }));
}
function openSwitchDialog(req) {
  switchDialogStore.set(req);
}
function closeSwitchDialog() {
  switchDialogStore.set(null);
}
function openUnloadConfirm(req) {
  unloadConfirmStore.set(req);
}
function closeUnloadConfirm() {
  unloadConfirmStore.set(null);
}
function openRetryConfirm(req) {
  retryConfirmStore.set(req);
}
function closeRetryConfirm() {
  retryConfirmStore.set(null);
}
function openDeleteSessionConfirm(req) {
  deleteSessionConfirmStore.set(req);
}
function closeDeleteSessionConfirm() {
  deleteSessionConfirmStore.set(null);
}
var resolvedBasePrefix = null;
var sseInstance = null;
var sseReconnectTimer = null;
var sseStarted = false;
var engineListeners = /* @__PURE__ */ new Set();
var telemetryListeners = /* @__PURE__ */ new Set();
var configListeners = /* @__PURE__ */ new Set();
function candidateBases() {
  if (resolvedBasePrefix) return [resolvedBasePrefix];
  return ["/harness", "http://127.0.0.1:1234/harness"];
}
function getHarnessBasePrefix() {
  return resolvedBasePrefix ?? "/harness";
}
async function fetchHarnessJson(subpath, init) {
  return fetchBridge(subpath, init);
}
async function fetchBridge(subpath, init) {
  let lastError = new Error("Harness bridge unreachable");
  for (const base of candidateBases()) {
    try {
      const res = await fetch(`${base}${subpath}`, {
        ...init,
        headers: {
          ...init?.body ? { "content-type": "application/json" } : {},
          ...init?.headers ?? {}
        }
      });
      if (res.status === 404 && !resolvedBasePrefix) {
        continue;
      }
      resolvedBasePrefix = base;
      const text = await res.text();
      const parsed = text ? JSON.parse(text) : {};
      if (!res.ok) {
        const errMsg = typeof parsed === "object" && parsed !== null && "error" in parsed ? String(parsed.error) : `HTTP ${res.status}`;
        throw new Error(errMsg);
      }
      return parsed;
    } catch (err) {
      lastError = err;
      if (resolvedBasePrefix) break;
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}
function applyEngineUpdate(next) {
  engineStateStore.set(next);
  if (next.status === "loading" || next.status === "ready") {
    const entry = resolveModelEntry(next.modelId ?? next.routerName);
    if (entry) {
      setActiveModelTheme(entry.displayName);
    }
  }
  for (const cb of engineListeners) {
    try {
      cb(next);
    } catch {
    }
  }
}
function applyTelemetryUpdate(next) {
  telemetryStore.set(next);
  for (const cb of telemetryListeners) {
    try {
      cb(next);
    } catch {
    }
  }
}
function applyConfigsUpdate(next) {
  hydrateHostConfigs(next);
  for (const cb of configListeners) {
    try {
      cb(next);
    } catch {
    }
  }
}
function connectSse() {
  if (typeof EventSource === "undefined" || !sseStarted) return;
  if (sseInstance) {
    try {
      sseInstance.close();
    } catch {
    }
    sseInstance = null;
  }
  const base = resolvedBasePrefix ?? "/harness";
  const es = new EventSource(`${base}/events`);
  sseInstance = es;
  es.addEventListener("engine", (ev) => {
    try {
      applyEngineUpdate(JSON.parse(String(ev.data)));
    } catch {
    }
  });
  es.addEventListener("telemetry", (ev) => {
    try {
      applyTelemetryUpdate(JSON.parse(String(ev.data)));
    } catch {
    }
  });
  es.addEventListener("config", (ev) => {
    try {
      applyConfigsUpdate(JSON.parse(String(ev.data)));
    } catch {
    }
  });
  es.addEventListener("keep-awake", (ev) => {
    try {
      keepAwakeStore.set(JSON.parse(String(ev.data)));
    } catch {
    }
  });
  es.addEventListener("discord", (ev) => {
    try {
      discordStatusStore.set(JSON.parse(String(ev.data)));
    } catch {
    }
  });
  es.addEventListener("gpu-job", (ev) => {
    try {
      gpuJobStore.set(JSON.parse(String(ev.data)));
    } catch {
    }
  });
  const bumpVaultSync = () => {
    vaultSyncVersionStore.set((v) => v + 1);
  };
  es.addEventListener("vault", (ev) => {
    try {
      const payload = JSON.parse(String(ev.data));
      if (payload?.type === "distill-progress") {
        const cur = distillDialogStore.getSnapshot();
        if (cur && cur.phase === "running" && cur.sessionId === payload.sessionId) {
          distillDialogStore.set({ ...cur, stage: payload.stage });
        }
        return;
      }
      if (Array.isArray(payload?.paths) && payload.paths.length > 0) {
        vaultChangedPathsStore.set((prev) => ({
          paths: payload.paths,
          seq: (prev?.seq ?? 0) + 1
        }));
      }
    } catch {
    }
    bumpVaultSync();
  });
  es.addEventListener("proposal", bumpVaultSync);
  es.addEventListener("schedule", bumpVaultSync);
  es.addEventListener("reminder", bumpVaultSync);
  es.onerror = () => {
    try {
      es.close();
    } catch {
    }
    if (sseInstance === es) sseInstance = null;
    if (!sseStarted) return;
    if (sseReconnectTimer) clearTimeout(sseReconnectTimer);
    sseReconnectTimer = setTimeout(() => {
      sseReconnectTimer = null;
      void hydrateInitialAndConnect();
    }, 2500);
  };
}
async function hydrateInitialAndConnect() {
  if (!sseStarted) return;
  try {
    const [state, cfgs, tel, ka, disc, gj] = await Promise.all([
      fetchBridge("/state"),
      fetchBridge("/configs"),
      fetchBridge("/telemetry"),
      fetchBridge("/keep-awake").catch(() => INITIAL_KEEP_AWAKE),
      fetchBridge("/discord/status").catch(() => INITIAL_DISCORD_STATUS),
      fetchBridge("/gpu-job").catch(() => INITIAL_GPU_JOB_STATUS)
    ]);
    applyEngineUpdate(state);
    applyConfigsUpdate(cfgs);
    applyTelemetryUpdate(tel);
    keepAwakeStore.set(ka);
    discordStatusStore.set(disc);
    gpuJobStore.set(gj);
  } catch {
  }
  connectSse();
}
function startBridgeConnection() {
  if (sseStarted) return () => {
  };
  sseStarted = true;
  void hydrateInitialAndConnect();
  return () => {
    sseStarted = false;
    if (sseReconnectTimer) {
      clearTimeout(sseReconnectTimer);
      sseReconnectTimer = null;
    }
    if (sseInstance) {
      try {
        sseInstance.close();
      } catch {
      }
      sseInstance = null;
    }
  };
}
var harnessBridge = {
  async getEngineState() {
    const state = await fetchBridge("/state");
    applyEngineUpdate(state);
    return state;
  },
  async load(modelId) {
    try {
      return await fetchBridge("/load", {
        method: "POST",
        body: JSON.stringify({ modelId })
      });
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  },
  async unload() {
    try {
      return await fetchBridge("/unload", {
        method: "POST",
        body: JSON.stringify({})
      });
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  },
  async retryEngine() {
    try {
      return await fetchBridge("/retry-engine", {
        method: "POST",
        body: JSON.stringify({})
      });
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  },
  async retryProxy() {
    try {
      return await fetchBridge("/retry-proxy", {
        method: "POST",
        body: JSON.stringify({})
      });
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  },
  async getLogTail(lines = 40) {
    const res = await fetchBridge(`/logs?lines=${encodeURIComponent(String(lines))}`);
    return Array.isArray(res.lines) ? res.lines : [];
  },
  async getConfigs() {
    const cfgs = await fetchBridge("/configs");
    applyConfigsUpdate(cfgs);
    return cfgs;
  },
  async saveConfig(cfg, opts) {
    try {
      const res = await fetchBridge("/configs", {
        method: "PUT",
        body: JSON.stringify({ config: cfg, remember: opts.remember, reload: opts.reload })
      });
      if (res.config) {
        const all = { ...modelConfigStore.getSnapshot().configs, [res.config.modelKey]: res.config };
        applyConfigsUpdate(all);
      }
      return res;
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  },
  async resetConfig(modelId) {
    const reset = await fetchBridge("/configs/reset", {
      method: "POST",
      body: JSON.stringify({ modelId })
    });
    const all = { ...modelConfigStore.getSnapshot().configs, [reset.modelKey]: reset };
    applyConfigsUpdate(all);
    return reset;
  },
  async getTelemetry() {
    const tel = await fetchBridge("/telemetry");
    applyTelemetryUpdate(tel);
    return tel;
  },
  async inspectRetry(sessionId) {
    return fetchBridge(`/retry-inspect?sessionId=${encodeURIComponent(sessionId)}`);
  },
  async inspectTurnMemories(sessionId) {
    return fetchBridge(
      `/session/turn-memories?sessionId=${encodeURIComponent(sessionId)}`
    );
  },
  async undoVaultCommit(commit) {
    return fetchBridge(
      "/vault/undo",
      {
        method: "POST",
        body: JSON.stringify({ commit })
      }
    );
  },
  async deleteSession(sessionId) {
    try {
      return await fetchBridge("/session/delete", {
        method: "POST",
        body: JSON.stringify({ sessionId })
      });
    } catch (err) {
      return { ok: false, deletedDirs: 0, error: err instanceof Error ? err.message : String(err) };
    }
  },
  onEngineState(cb) {
    engineListeners.add(cb);
    return () => {
      engineListeners.delete(cb);
    };
  },
  onTelemetry(cb) {
    telemetryListeners.add(cb);
    return () => {
      telemetryListeners.delete(cb);
    };
  },
  onConfigChanged(cb) {
    configListeners.add(cb);
    return () => {
      configListeners.delete(cb);
    };
  }
};
function useEngineState() {
  return (0, import_react3.useSyncExternalStore)(engineStateStore.subscribe, engineStateStore.getSnapshot);
}
function useTelemetry() {
  return (0, import_react3.useSyncExternalStore)(telemetryStore.subscribe, telemetryStore.getSnapshot);
}
function useHostConfigs() {
  return (0, import_react3.useSyncExternalStore)(modelConfigStore.subscribe, modelConfigStore.getSnapshot);
}
async function toggleDiscordRemoteMode(enabled) {
  const res = await fetchBridge(
    "/discord/remote-mode",
    {
      method: "POST",
      body: JSON.stringify({ enabled })
    }
  );
  if (res.status) {
    discordStatusStore.set(res.status);
    return res.status;
  }
  return discordStatusStore.getSnapshot();
}
function useKeepAwake() {
  return (0, import_react3.useSyncExternalStore)(keepAwakeStore.subscribe, keepAwakeStore.getSnapshot);
}
function useDiscordStatus() {
  return (0, import_react3.useSyncExternalStore)(discordStatusStore.subscribe, discordStatusStore.getSnapshot);
}
function useGpuJob() {
  return (0, import_react3.useSyncExternalStore)(gpuJobStore.subscribe, gpuJobStore.getSnapshot);
}

// packages/llms-harness-ui/src/client/ModelConfigModal.tsx
var import_jsx_runtime3 = require("react/jsx-runtime");
var UNSUPPORTED_TIP = "Not supported by llama-server";
function sliderFillStyle(value, min, max) {
  const clamped = Math.max(min, Math.min(max, value));
  const pct = max > min ? (clamped - min) / (max - min) * 100 : 0;
  return { "--lh-slider-pct": `${pct.toFixed(2)}%` };
}
function HelpDot({ tip }) {
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-help-icon", title: tip, "aria-label": tip, children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_dsh_client_ui_primitives.IconQuestionOutlineRegular, { size: 14 }) });
}
function Switch({
  checked,
  onChange,
  label,
  disabled = false,
  title
}) {
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
    "button",
    {
      type: "button",
      role: "switch",
      "aria-checked": checked,
      "aria-label": label,
      disabled,
      title,
      className: `lh-switch ${checked ? "lh-switch-on" : ""} ${disabled ? "lh-ctrl-disabled" : ""}`,
      onClick: () => {
        if (!disabled) onChange(!checked);
      },
      children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-switch-thumb" })
    }
  );
}
function ModelConfigModalHost() {
  const { activeModalTarget } = useModelConfigState();
  const engine = useEngineState();
  const [draft, setDraft] = (0, import_react4.useState)(null);
  const [showAdvanced, setShowAdvanced] = (0, import_react4.useState)(false);
  const [editPathOpen, setEditPathOpen] = (0, import_react4.useState)(true);
  const [chatTplOpen, setChatTplOpen] = (0, import_react4.useState)(false);
  const [scanningGguf, setScanningGguf] = (0, import_react4.useState)(false);
  const [scanToast, setScanToast] = (0, import_react4.useState)(null);
  const [submitting, setSubmitting] = (0, import_react4.useState)(false);
  const [statusNote, setStatusNote] = (0, import_react4.useState)(null);
  const [errorNote, setErrorNote] = (0, import_react4.useState)(null);
  const [showLog, setShowLog] = (0, import_react4.useState)(false);
  const [logLines, setLogLines] = (0, import_react4.useState)([]);
  const [confirmReset, setConfirmReset] = (0, import_react4.useState)(false);
  (0, import_react4.useEffect)(() => {
    if (!activeModalTarget) {
      setDraft(null);
      setEditPathOpen(true);
      setChatTplOpen(false);
      setScanningGguf(false);
      setScanToast(null);
      setStatusNote(null);
      setErrorNote(null);
      setShowLog(false);
      setLogLines([]);
      setConfirmReset(false);
      setSubmitting(false);
      return;
    }
    const cached = getModelConfig(activeModalTarget.modelKey, activeModalTarget.displayName);
    setDraft(cached);
    setEditPathOpen(true);
    setScanToast(null);
    setStatusNote(null);
    setErrorNote(null);
    setConfirmReset(false);
    let cancelled = false;
    void harnessBridge.getConfigs().then((cfgs) => {
      if (cancelled) return;
      const hostCfg = cfgs[cached.modelKey];
      if (hostCfg) setDraft(hostCfg);
    }).catch(() => {
    });
    return () => {
      cancelled = true;
    };
  }, [activeModalTarget]);
  const isTargetLoaded = Boolean(
    draft && engine.status === "ready" && engine.modelId === draft.dshModelId
  );
  const isTargetLoading = Boolean(
    draft && engine.status === "loading" && engine.modelId === draft.dshModelId
  );
  const handleScanGguf = async () => {
    if (!draft || scanningGguf) return;
    setScanningGguf(true);
    setErrorNote(null);
    setScanToast(null);
    try {
      const res = await fetchHarnessJson("/model/scan-gguf", {
        method: "POST",
        body: JSON.stringify({ ggufPath: draft.ggufPath })
      });
      const s = res.scan;
      setDraft((prev) => {
        if (!prev) return prev;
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
          numExperts: s.isMoe ? s.defaultUsedExperts || prev.numExperts : 0,
          baseWeightsGb: s.baseWeightsGb,
          onDemandTensorLoading: s.onDemandTensorLoading
        };
      });
      const ctxLabel = s.maxContextLength >= 1e6 ? `${Math.round(s.maxContextLength / 1048576)}M` : `${Math.round(s.maxContextLength / 1024)}K`;
      setScanToast(
        `Scanned ${s.architecture} \xB7 ${s.maxLayers}L \xB7 ${ctxLabel} ctx \xB7 ${s.baseWeightsGb.toFixed(2)} GB (${s.shardCount} ${s.shardCount === 1 ? "shard" : "shards"}) in ${s.scanMs}ms`
      );
    } catch (err) {
      setErrorNote(err instanceof Error ? err.message : String(err));
    } finally {
      setScanningGguf(false);
    }
  };
  const handleSaveOnly = async () => {
    if (!draft || submitting) return;
    setSubmitting(true);
    setErrorNote(null);
    setStatusNote("Saving config\u2026");
    saveModelConfig(draft);
    try {
      const res = await harnessBridge.saveConfig(draft, {
        remember: draft.rememberSettings,
        reload: false
      });
      if (!res.ok) {
        setErrorNote(res.error ?? "Failed to save model config");
        setStatusNote(null);
      } else {
        if (res.config) setDraft(res.config);
        setStatusNote("Saved (name & metadata applied live)");
      }
    } catch (err) {
      setErrorNote(err instanceof Error ? err.message : String(err));
      setStatusNote(null);
    } finally {
      setSubmitting(false);
    }
  };
  const handleLoadOrReload = async () => {
    if (!draft || submitting) return;
    setSubmitting(true);
    setErrorNote(null);
    setShowLog(false);
    setStatusNote("Saving config\u2026");
    saveModelConfig(draft);
    try {
      const res = await harnessBridge.saveConfig(draft, {
        remember: draft.rememberSettings,
        reload: true
      });
      if (!res.ok) {
        setErrorNote(res.error ?? "Failed to load model");
        setStatusNote(null);
        const lines = await harnessBridge.getLogTail(30).catch(() => []);
        setLogLines(lines);
      } else {
        if (res.config) setDraft(res.config);
        const vram = res.config?.measured?.vramPeakGb;
        setStatusNote(vram && vram > 0 ? `Loaded \xB7 ${vram.toFixed(1)} GB VRAM` : "Loaded");
      }
    } catch (err) {
      setErrorNote(err instanceof Error ? err.message : String(err));
      setStatusNote(null);
      const lines = await harnessBridge.getLogTail(30).catch(() => []);
      setLogLines(lines);
    } finally {
      setSubmitting(false);
    }
  };
  (0, import_react4.useEffect)(() => {
    if (!activeModalTarget || !draft) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        closeModelConfigModal();
      } else if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        void handleLoadOrReload();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });
  if (!activeModalTarget || !draft) return null;
  const defaults = defaultConfigForModel(draft.modelKey, draft.displayName);
  const mem = estimateModelMemoryGb(draft);
  const exceedsVramWarn = mem.gpuGb > 7.6;
  const measured = draft.measured && draft.measured.vramPeakGb > 0 ? draft.measured : void 0;
  const loadingSecs = Math.max(0, Math.round((engine.elapsedMs ?? 0) / 1e3));
  const patch = (key, value) => {
    setDraft((prev) => prev ? { ...prev, [key]: value } : prev);
    setStatusNote(null);
    setErrorNote(null);
  };
  const handleResetAll = async () => {
    setConfirmReset(false);
    setErrorNote(null);
    try {
      const fresh = await harnessBridge.resetConfig(draft.dshModelId);
      setDraft(fresh);
      setStatusNote("Reset to tested defaults");
    } catch {
      const fresh = defaultConfigForModel(draft.modelKey, draft.displayName);
      setDraft(fresh);
      saveModelConfig(fresh);
      setStatusNote("Reset to tested defaults");
    }
  };
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
      "div",
      {
        className: "lh-modal-backdrop",
        role: "presentation",
        onMouseDown: (e) => {
          if (e.target === e.currentTarget) closeModelConfigModal();
        },
        children: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
          "div",
          {
            className: "lh-lm-modal",
            "data-lh-modal-theme": draft.role === "assistant" ? "blue" : "purple",
            role: "dialog",
            "aria-modal": "true",
            "aria-label": `Configure ${draft.displayName}`,
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-topbar", children: [
                /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                  "button",
                  {
                    type: "button",
                    className: "lh-lm-back",
                    "aria-label": "Close",
                    title: "Close (Esc)",
                    onClick: closeModelConfigModal,
                    children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_dsh_client_ui_primitives.IconChevronLeftOutlineRegular, { size: 16 })
                  }
                ),
                /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-title-wrap", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(ModelPixelIcon, { name: draft.displayName, size: 26, className: "lh-model-pixel-icon" }),
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-title", children: draft.displayName })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-topbar-spacer", "aria-hidden": "true" })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-body scrollable", children: [
                /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-membar", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-membar-top", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-mem-left", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-mem-title", children: "Estimated Memory Usage" }),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-tag", children: "Beta" })
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-mem-right lh-mono", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-muted", children: "GPU" }),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { className: `lh-lm-mem-pill ${exceedsVramWarn ? "lh-lm-mem-warn" : ""}`, children: [
                        mem.gpuGb.toFixed(2),
                        " GB"
                      ] }),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-muted", children: "Total" }),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { className: "lh-lm-mem-pill", children: [
                        mem.totalGb.toFixed(2),
                        " GB"
                      ] })
                    ] })
                  ] }),
                  measured && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-measured-row", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-measured-label", children: "Last Measured Peak" }),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-measured-vals lh-mono", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { className: "lh-lm-measured-item", children: [
                        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-muted", children: "VRAM" }),
                        " ",
                        measured.vramPeakGb.toFixed(2),
                        " GB"
                      ] }),
                      measured.ramPeakGb > 0 && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { className: "lh-lm-measured-item", children: [
                        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-muted", children: "RAM" }),
                        " ",
                        measured.ramPeakGb.toFixed(1),
                        " GB"
                      ] }),
                      measured.loadSeconds > 0 && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { className: "lh-lm-measured-item", children: [
                        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-muted", children: "Load" }),
                        " ",
                        measured.loadSeconds.toFixed(1),
                        "s"
                      ] })
                    ] })
                  ] })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-section", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-field-heading-row", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-field-heading", children: "Model identity & file" }),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                      "button",
                      {
                        type: "button",
                        className: "lh-btn-secondary lh-btn-sm",
                        disabled: scanningGguf || !draft.ggufPath.trim(),
                        onClick: () => {
                          void handleScanGguf();
                        },
                        children: scanningGguf ? "Scanning\u2026" : "Scan GGUF"
                      }
                    )
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
                    "button",
                    {
                      type: "button",
                      className: "lh-lm-file-card",
                      title: "Click to toggle identity & GGUF path editor",
                      onClick: () => setEditPathOpen((v) => !v),
                      children: [
                        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-file-name", children: draft.displayName }),
                        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-chip lh-mono", children: draft.architecture }),
                        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-chip lh-mono", children: draft.quantLabel }),
                        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-chip lh-mono", children: draft.sizeLabel }),
                        draft.mmprojPath && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-chip lh-mono", children: "Vision" }),
                        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-gguf-badge lh-mono", children: "GGUF" })
                      ]
                    }
                  ),
                  scanToast && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "lh-scan-toast lh-mono", children: scanToast }),
                  editPathOpen && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-path-fields", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-identity-grid", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("label", { className: "lh-lm-mini-field", children: [
                        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-meta-label", children: "Display Name" }),
                        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                          "input",
                          {
                            className: "lh-lm-text-input",
                            type: "text",
                            value: draft.displayName,
                            placeholder: "Qwen4-35B-A3B",
                            onChange: (e) => patch("displayName", e.target.value)
                          }
                        )
                      ] }),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("label", { className: "lh-lm-mini-field", children: [
                        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-meta-label", children: "Short Name" }),
                        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                          "input",
                          {
                            className: "lh-lm-text-input",
                            type: "text",
                            value: draft.shortName,
                            placeholder: "Qwen4",
                            onChange: (e) => patch("shortName", e.target.value)
                          }
                        )
                      ] })
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("label", { className: "lh-lm-mini-field", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-meta-label", children: "GGUF Path" }),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                        "input",
                        {
                          className: "lh-lm-text-input lh-mono",
                          type: "text",
                          value: draft.ggufPath,
                          placeholder: "/path/to/model.gguf",
                          onChange: (e) => patch("ggufPath", e.target.value)
                        }
                      )
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("label", { className: "lh-lm-mini-field", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-meta-label", children: "mmproj Path (optional vision projector)" }),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                        "input",
                        {
                          className: "lh-lm-text-input lh-mono",
                          type: "text",
                          value: draft.mmprojPath,
                          placeholder: "Optional mmproj-*.gguf path (blank = none)",
                          onChange: (e) => patch("mmprojPath", e.target.value)
                        }
                      )
                    ] }),
                    draft.mmprojPath.trim() && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-row", style: { marginTop: 4 }, children: [
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-label-wrap", children: [
                        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-label", children: "Offload Vision Projector to GPU" }),
                        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(HelpDot, { tip: "Off = --no-mmproj-offload (recommended on 8 GB VRAM)" })
                      ] }),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                        Switch,
                        {
                          checked: draft.mmprojOffload,
                          onChange: (v) => patch("mmprojOffload", v),
                          label: "Offload Vision Projector to GPU"
                        }
                      )
                    ] })
                  ] })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-block", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-row", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-label-wrap", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-label", children: "Context Length" }),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(HelpDot, { tip: "Max context tokens (-c)" })
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-ctrl", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                        "button",
                        {
                          type: "button",
                          className: "lh-lm-reset",
                          title: "Reset to tested default",
                          onClick: () => patch("contextLength", defaults.contextLength),
                          children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_dsh_client_ui_primitives.IconTrashOutlineRegular, { size: 14 })
                        }
                      ),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                        "input",
                        {
                          className: "lh-lm-num lh-mono",
                          type: "number",
                          min: 2048,
                          max: draft.maxContextLength,
                          step: 1024,
                          value: draft.contextLength,
                          onChange: (e) => patch("contextLength", Math.max(2048, Number(e.target.value) || 4096))
                        }
                      )
                    ] })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-subrow", children: [
                    "Model supports up to ",
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-chip lh-mono", children: draft.maxContextLength }),
                    " tokens"
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                    "input",
                    {
                      className: "lh-lm-slider",
                      type: "range",
                      min: 4096,
                      max: draft.maxContextLength,
                      step: 1024,
                      value: Math.min(draft.maxContextLength, draft.contextLength),
                      style: sliderFillStyle(Math.min(draft.maxContextLength, draft.contextLength), 4096, draft.maxContextLength),
                      onChange: (e) => patch("contextLength", Number(e.target.value))
                    }
                  )
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-row", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-label-wrap", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-label", children: "Auto Fit GPU / CPU Split" }),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(HelpDot, { tip: "Let llama-server automatically fit layers & MoE experts to free VRAM (--fit on)" })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-ctrl", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                      "button",
                      {
                        type: "button",
                        className: "lh-lm-reset",
                        title: "Reset to tested default",
                        onClick: () => patch("autoFit", defaults.autoFit),
                        children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_dsh_client_ui_primitives.IconTrashOutlineRegular, { size: 14 })
                      }
                    ),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                      Switch,
                      {
                        checked: draft.autoFit,
                        onChange: (v) => patch("autoFit", v),
                        label: "Auto Fit GPU / CPU Split"
                      }
                    )
                  ] })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
                  "div",
                  {
                    className: `lh-lm-block${draft.autoFit ? " lh-row-disabled" : ""}`,
                    title: draft.autoFit ? "Managed automatically by Auto Fit (--fit on)" : void 0,
                    children: [
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-row", children: [
                        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-label-wrap", children: [
                          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-label", children: "GPU Offload" }),
                          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(HelpDot, { tip: draft.autoFit ? "Disabled while Auto Fit (--fit on) is enabled" : "Layers offloaded to RTX 5060 (-ngl)" })
                        ] }),
                        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-ctrl", children: [
                          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                            "button",
                            {
                              type: "button",
                              className: "lh-lm-reset",
                              disabled: draft.autoFit,
                              title: "Reset to tested default",
                              onClick: () => patch("gpuOffloadLayers", defaults.gpuOffloadLayers),
                              children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_dsh_client_ui_primitives.IconTrashOutlineRegular, { size: 14 })
                            }
                          ),
                          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                            "input",
                            {
                              className: `lh-lm-num lh-mono${draft.autoFit ? " lh-ctrl-disabled" : ""}`,
                              type: "number",
                              disabled: draft.autoFit,
                              min: 0,
                              max: draft.maxLayers,
                              value: Math.min(draft.maxLayers, draft.gpuOffloadLayers),
                              onChange: (e) => patch("gpuOffloadLayers", Math.max(0, Math.min(draft.maxLayers, Number(e.target.value) || 0)))
                            }
                          )
                        ] })
                      ] }),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                        "input",
                        {
                          className: "lh-lm-slider",
                          type: "range",
                          disabled: draft.autoFit,
                          min: 0,
                          max: draft.maxLayers,
                          step: 1,
                          value: Math.min(draft.maxLayers, draft.gpuOffloadLayers),
                          style: sliderFillStyle(Math.min(draft.maxLayers, draft.gpuOffloadLayers), 0, draft.maxLayers),
                          onChange: (e) => patch("gpuOffloadLayers", Number(e.target.value))
                        }
                      )
                    ]
                  }
                ),
                /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-block", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-row", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-label-wrap", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-label", children: "CPU Thread Pool Size" }),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(HelpDot, { tip: "Generation threads (-t)" })
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-ctrl", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                        "button",
                        {
                          type: "button",
                          className: "lh-lm-reset",
                          title: "Reset to tested default",
                          onClick: () => patch("cpuThreads", defaults.cpuThreads),
                          children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_dsh_client_ui_primitives.IconTrashOutlineRegular, { size: 14 })
                        }
                      ),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                        "input",
                        {
                          className: "lh-lm-num lh-mono",
                          type: "number",
                          min: 1,
                          max: 32,
                          value: draft.cpuThreads,
                          onChange: (e) => patch("cpuThreads", Math.max(1, Math.min(32, Number(e.target.value) || 8)))
                        }
                      )
                    ] })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                    "input",
                    {
                      className: "lh-lm-slider",
                      type: "range",
                      min: 1,
                      max: 16,
                      step: 1,
                      value: Math.min(16, draft.cpuThreads),
                      style: sliderFillStyle(Math.min(16, draft.cpuThreads), 1, 16),
                      onChange: (e) => patch("cpuThreads", Number(e.target.value))
                    }
                  )
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-row", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-label-wrap", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-label", children: "Batch Thread Pool Size" }),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(HelpDot, { tip: "Prompt processing / batch threads (-tb)" })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-ctrl", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                      "button",
                      {
                        type: "button",
                        className: "lh-lm-reset",
                        title: "Reset to tested default",
                        onClick: () => patch("cpuThreadsBatch", defaults.cpuThreadsBatch),
                        children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_dsh_client_ui_primitives.IconTrashOutlineRegular, { size: 14 })
                      }
                    ),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                      "input",
                      {
                        className: "lh-lm-num lh-mono",
                        type: "number",
                        min: 1,
                        max: 32,
                        value: draft.cpuThreadsBatch,
                        onChange: (e) => patch("cpuThreadsBatch", Math.max(1, Math.min(32, Number(e.target.value) || 10)))
                      }
                    )
                  ] })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-row", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-label-wrap", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-label", children: "Evaluation Batch Size" }),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(HelpDot, { tip: "Logical batch size (-b)" })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-ctrl", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                      "button",
                      {
                        type: "button",
                        className: "lh-lm-reset",
                        title: "Reset to tested default",
                        onClick: () => patch("evalBatchSize", defaults.evalBatchSize),
                        children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_dsh_client_ui_primitives.IconTrashOutlineRegular, { size: 14 })
                      }
                    ),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                      "input",
                      {
                        className: "lh-lm-num lh-mono",
                        type: "number",
                        min: 64,
                        max: 8192,
                        step: 64,
                        value: draft.evalBatchSize,
                        onChange: (e) => patch("evalBatchSize", Math.max(64, Number(e.target.value) || 512))
                      }
                    )
                  ] })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-row", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-label-wrap", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-label", children: "Physical Batch Size" }),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(HelpDot, { tip: "Micro-batch size (-ub)" })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-ctrl", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                      "button",
                      {
                        type: "button",
                        className: "lh-lm-reset",
                        title: "Reset to tested default",
                        onClick: () => patch("physicalBatchSize", defaults.physicalBatchSize),
                        children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_dsh_client_ui_primitives.IconTrashOutlineRegular, { size: 14 })
                      }
                    ),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                      "input",
                      {
                        className: "lh-lm-num lh-mono",
                        type: "number",
                        min: 32,
                        max: 4096,
                        step: 32,
                        value: draft.physicalBatchSize,
                        onChange: (e) => patch("physicalBatchSize", Math.max(32, Number(e.target.value) || 256))
                      }
                    )
                  ] })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-block", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-row", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-label-wrap", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-label", children: "Max Concurrent Predictions" }),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(HelpDot, { tip: "Parallel slots (-np)" }),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-tag", children: "Experimental" })
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-ctrl", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                        "button",
                        {
                          type: "button",
                          className: "lh-lm-reset",
                          title: "Reset to tested default",
                          onClick: () => patch("maxConcurrentPredictions", defaults.maxConcurrentPredictions),
                          children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_dsh_client_ui_primitives.IconTrashOutlineRegular, { size: 14 })
                        }
                      ),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                        "input",
                        {
                          className: "lh-lm-num lh-mono",
                          type: "number",
                          min: 1,
                          max: 16,
                          value: draft.maxConcurrentPredictions,
                          onChange: (e) => patch("maxConcurrentPredictions", Math.max(1, Number(e.target.value) || 1))
                        }
                      )
                    ] })
                  ] }),
                  draft.maxConcurrentPredictions > 1 && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-warn-note", children: [
                    "Warning: KV cache memory multiplies by ",
                    draft.maxConcurrentPredictions,
                    " slots."
                  ] })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-row", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-label-wrap", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-label", children: "Unified KV Cache" }),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(HelpDot, { tip: "Share one KV pool across slots (--kv-unified)" }),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-tag", children: "Experimental" })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                    Switch,
                    {
                      checked: draft.unifiedKvCache,
                      onChange: (v) => patch("unifiedKvCache", v),
                      label: "Unified KV Cache"
                    }
                  )
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-row", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-label-wrap", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-label", children: "Context Checkpoints" }),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(HelpDot, { tip: "KV prompt checkpoints (--ctx-checkpoints)" })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                    "input",
                    {
                      className: "lh-lm-num lh-mono",
                      type: "number",
                      min: 0,
                      max: 128,
                      value: draft.contextCheckpoints,
                      onChange: (e) => patch("contextCheckpoints", Math.max(0, Number(e.target.value) || 0))
                    }
                  )
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-block", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-label-wrap", style: { marginBottom: 6 }, children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-label", children: "Reasoning Budget Message" }),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(HelpDot, { tip: "Optional suffix injected when thinking budget cap hits" })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                    "input",
                    {
                      className: "lh-lm-text-input",
                      type: "text",
                      placeholder: "Enter text here",
                      value: draft.reasoningBudgetMessage,
                      onChange: (e) => patch("reasoningBudgetMessage", e.target.value)
                    }
                  )
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-row", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-label-wrap", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-label", children: "RoPE Frequency Base" }),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(HelpDot, { tip: "Custom RoPE base (--rope-freq-base)" }),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                      "input",
                      {
                        type: "checkbox",
                        className: "lh-checkbox",
                        checked: draft.ropeFreqBaseEnabled,
                        onChange: (e) => patch("ropeFreqBaseEnabled", e.target.checked)
                      }
                    )
                  ] }),
                  draft.ropeFreqBaseEnabled ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                    "input",
                    {
                      className: "lh-lm-num lh-mono",
                      type: "number",
                      value: draft.ropeFreqBase,
                      onChange: (e) => patch("ropeFreqBase", Number(e.target.value) || 1e6)
                    }
                  ) : /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-auto", children: "Auto" })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-row", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-label-wrap", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-label", children: "RoPE Frequency Scale" }),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(HelpDot, { tip: "Custom RoPE scale (--rope-freq-scale)" }),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                      "input",
                      {
                        type: "checkbox",
                        className: "lh-checkbox",
                        checked: draft.ropeFreqScaleEnabled,
                        onChange: (e) => patch("ropeFreqScaleEnabled", e.target.checked)
                      }
                    )
                  ] }),
                  draft.ropeFreqScaleEnabled ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                    "input",
                    {
                      className: "lh-lm-num lh-mono",
                      type: "number",
                      step: 0.1,
                      value: draft.ropeFreqScale,
                      onChange: (e) => patch("ropeFreqScale", Number(e.target.value) || 1)
                    }
                  ) : /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-auto", children: "Auto" })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-row", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-label-wrap", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-label", children: "Offload KV Cache to GPU Memory" }),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(HelpDot, { tip: "Off = --no-kv-offload (keeps KV cache in system RAM)" })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-ctrl", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                      "button",
                      {
                        type: "button",
                        className: "lh-lm-reset",
                        title: "Reset to tested default",
                        onClick: () => patch("offloadKvCacheToGpu", defaults.offloadKvCacheToGpu),
                        children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_dsh_client_ui_primitives.IconTrashOutlineRegular, { size: 14 })
                      }
                    ),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                      Switch,
                      {
                        checked: draft.offloadKvCacheToGpu,
                        onChange: (v) => patch("offloadKvCacheToGpu", v),
                        label: "Offload KV Cache to GPU Memory"
                      }
                    )
                  ] })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-row lh-row-disabled", title: UNSUPPORTED_TIP, children: [
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-label-wrap", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-label", children: "Keep Model in Memory" }),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(HelpDot, { tip: UNSUPPORTED_TIP })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                    Switch,
                    {
                      checked: false,
                      onChange: () => {
                      },
                      disabled: true,
                      title: UNSUPPORTED_TIP,
                      label: "Keep Model in Memory"
                    }
                  )
                ] }),
                (() => {
                  const effectiveTools = getAllowedToolsForModel(draft.dshModelId);
                  const policyTitle = draft.role === "assistant" ? "Effective Tools (Read-Only Assistant Policy)" : draft.role === "planner" ? `Effective Tools (Planner Policy \xB7 ${effectiveTools.length} tools)` : `Effective Tools (Builder Policy \xB7 ${effectiveTools.length} tools)`;
                  const policyTip = draft.role === "assistant" ? "Gemma is restricted to read-only / non-mutating tools regardless of mode" : "Prunes DSH subagent/workflow/scheduler/plugin_manager bloat to save ~5.5K context tokens";
                  return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-block", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-label-wrap", style: { marginBottom: 6 }, children: [
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-label", children: policyTitle }),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(HelpDot, { tip: policyTip })
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-model-tool-tags", children: [
                      effectiveTools.slice(0, 18).map((t) => /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-chip lh-mono", children: t }, t)),
                      effectiveTools.length > 18 && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { className: "lh-lm-chip lh-mono", children: [
                        "+",
                        effectiveTools.length - 18,
                        " more"
                      ] })
                    ] })
                  ] });
                })(),
                showAdvanced && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-advanced", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-row", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-label-wrap", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-label", children: "Try mmap()" }),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(HelpDot, { tip: "Off = --load-mode none" })
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                      Switch,
                      {
                        checked: draft.tryMmap,
                        onChange: (v) => patch("tryMmap", v),
                        label: "Try mmap()"
                      }
                    )
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-row", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-label-wrap", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-label", children: "On-Demand Tensor Loading" }),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(HelpDot, { tip: "Reads per-layer embeddings (e.g. Qwen4 Engram) lazily from SSD (--lazy-mode on, requires mmap)" })
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
                      "select",
                      {
                        className: "lh-lm-select",
                        disabled: !draft.tryMmap,
                        value: draft.onDemandTensorLoading,
                        onChange: (e) => patch("onDemandTensorLoading", e.target.value),
                        children: [
                          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("option", { value: "Auto", children: "Auto" }),
                          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("option", { value: "Enabled", children: "Enabled" }),
                          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("option", { value: "Disabled", children: "Disabled" })
                        ]
                      }
                    )
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-row", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-label-wrap", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-label", children: "Seed" }),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(HelpDot, { tip: "Fixed RNG seed (--seed)" }),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                        "input",
                        {
                          type: "checkbox",
                          className: "lh-checkbox",
                          checked: draft.seedEnabled,
                          onChange: (e) => patch("seedEnabled", e.target.checked)
                        }
                      )
                    ] }),
                    draft.seedEnabled ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                      "input",
                      {
                        className: "lh-lm-num lh-mono",
                        type: "number",
                        value: draft.seed,
                        onChange: (e) => patch("seed", Number(e.target.value) || 0)
                      }
                    ) : /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-auto", children: "Random Seed" })
                  ] }),
                  draft.isMoe && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-block", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-row", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-label-wrap", children: [
                        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-label", children: "Number of Experts" }),
                        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(HelpDot, { tip: `Active experts per token (GGUF default: ${draft.defaultUsedExperts})` })
                      ] }),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-ctrl", children: [
                        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                          "button",
                          {
                            type: "button",
                            className: "lh-lm-reset",
                            title: "Reset to GGUF default",
                            onClick: () => patch("numExperts", defaults.numExperts),
                            children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_dsh_client_ui_primitives.IconTrashOutlineRegular, { size: 14 })
                          }
                        ),
                        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                          "input",
                          {
                            className: "lh-lm-num lh-mono",
                            type: "number",
                            min: 1,
                            max: Math.max(16, draft.maxExperts),
                            value: draft.numExperts,
                            onChange: (e) => patch("numExperts", Math.max(1, Number(e.target.value) || draft.defaultUsedExperts))
                          }
                        )
                      ] })
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                      "input",
                      {
                        className: "lh-lm-slider",
                        type: "range",
                        min: 1,
                        max: Math.min(32, Math.max(16, draft.maxExperts || 16)),
                        step: 1,
                        value: Math.min(32, draft.numExperts),
                        style: sliderFillStyle(Math.min(32, draft.numExperts), 1, Math.min(32, Math.max(16, draft.maxExperts || 16))),
                        onChange: (e) => patch("numExperts", Number(e.target.value))
                      }
                    )
                  ] }),
                  draft.isMoe && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
                    "div",
                    {
                      className: `lh-lm-block${draft.autoFit ? " lh-row-disabled" : ""}`,
                      title: draft.autoFit ? "Managed automatically by Auto Fit (--fit on)" : void 0,
                      children: [
                        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-row", children: [
                          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-label-wrap", children: [
                            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-label", children: "Number of layers for which to force MoE weights onto CPU" }),
                            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(HelpDot, { tip: draft.autoFit ? "Disabled while Auto Fit (--fit on) is enabled" : "Keep MoE expert layers in system RAM (--n-cpu-moe)" }),
                            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-tag", children: "Experimental" })
                          ] }),
                          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-ctrl", children: [
                            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                              "button",
                              {
                                type: "button",
                                className: "lh-lm-reset",
                                disabled: draft.autoFit,
                                title: "Reset to tested default",
                                onClick: () => patch("moeCpuLayers", defaults.moeCpuLayers),
                                children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_dsh_client_ui_primitives.IconTrashOutlineRegular, { size: 14 })
                              }
                            ),
                            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                              "input",
                              {
                                className: `lh-lm-num lh-mono${draft.autoFit ? " lh-ctrl-disabled" : ""}`,
                                type: "number",
                                disabled: draft.autoFit,
                                min: 0,
                                max: draft.maxLayers,
                                value: draft.moeCpuLayers,
                                onChange: (e) => patch("moeCpuLayers", Math.max(0, Math.min(draft.maxLayers, Number(e.target.value) || 0)))
                              }
                            )
                          ] })
                        ] }),
                        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                          "input",
                          {
                            className: "lh-lm-slider",
                            type: "range",
                            disabled: draft.autoFit,
                            min: 0,
                            max: draft.maxLayers,
                            step: 1,
                            value: Math.min(draft.maxLayers, draft.moeCpuLayers),
                            style: sliderFillStyle(Math.min(draft.maxLayers, draft.moeCpuLayers), 0, draft.maxLayers),
                            onChange: (e) => patch("moeCpuLayers", Number(e.target.value))
                          }
                        )
                      ]
                    }
                  ),
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-row lh-row-disabled", title: UNSUPPORTED_TIP, children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-label-wrap", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-label", children: "MoE Expert Cache (MiB)" }),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(HelpDot, { tip: UNSUPPORTED_TIP }),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-tag", children: "Experimental" })
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                      "input",
                      {
                        className: "lh-lm-num lh-mono lh-ctrl-disabled",
                        type: "number",
                        disabled: true,
                        title: UNSUPPORTED_TIP,
                        value: 0,
                        readOnly: true
                      }
                    )
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-row", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-label-wrap", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-label", children: "Speculative Decoding" }),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(HelpDot, { tip: "Draft model speculative decoding is out of scope in Phase 2" })
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
                      "select",
                      {
                        className: "lh-lm-select",
                        value: "Off",
                        onChange: (e) => patch("speculativeDecoding", e.target.value),
                        children: [
                          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("option", { value: "Off", children: "Off" }),
                          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("option", { value: "Draft Model", disabled: true, title: UNSUPPORTED_TIP, children: "Draft Model (unsupported)" })
                        ]
                      }
                    )
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-block", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
                      "button",
                      {
                        type: "button",
                        className: "lh-lm-row lh-lm-row-btn",
                        onClick: () => setChatTplOpen((v) => !v),
                        children: [
                          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-label-wrap", children: [
                            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-label", children: "Chat Template" }),
                            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(HelpDot, { tip: "Custom Jinja template (--chat-template-file + --jinja)" })
                          ] }),
                          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-chevron", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                            import_dsh_client_ui_primitives.IconChevronRightOutlineRegular,
                            {
                              size: 14,
                              className: chatTplOpen ? "lh-model-chevron-open" : ""
                            }
                          ) })
                        ]
                      }
                    ),
                    chatTplOpen && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                      "textarea",
                      {
                        className: "lh-lm-text-input lh-mono",
                        style: { marginTop: 6 },
                        rows: 3,
                        placeholder: "Leave blank to use GGUF embedded template",
                        value: draft.chatTemplate,
                        onChange: (e) => patch("chatTemplate", e.target.value)
                      }
                    )
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-row", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-label-wrap", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-label", children: "Flash Attention" }),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(HelpDot, { tip: "Enable Flash Attention (-fa on / -fa off)" })
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                      Switch,
                      {
                        checked: draft.flashAttention,
                        onChange: (v) => patch("flashAttention", v),
                        label: "Flash Attention"
                      }
                    )
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-row", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-label-wrap", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-label", children: "K Cache Quantization Type" }),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(HelpDot, { tip: "Key cache quant (-ctk)" }),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                        "input",
                        {
                          type: "checkbox",
                          className: "lh-checkbox",
                          checked: draft.kCacheQuantEnabled,
                          onChange: (e) => patch("kCacheQuantEnabled", e.target.checked)
                        }
                      ),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-tag", children: "Experimental" })
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-ctrl", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                        "button",
                        {
                          type: "button",
                          className: "lh-lm-reset",
                          title: "Reset to tested default",
                          onClick: () => {
                            patch("kCacheQuantEnabled", defaults.kCacheQuantEnabled);
                            patch("kCacheQuant", defaults.kCacheQuant);
                          },
                          children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_dsh_client_ui_primitives.IconTrashOutlineRegular, { size: 14 })
                        }
                      ),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
                        "select",
                        {
                          className: "lh-lm-select lh-mono",
                          disabled: !draft.kCacheQuantEnabled,
                          value: draft.kCacheQuant,
                          onChange: (e) => patch("kCacheQuant", e.target.value),
                          children: [
                            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("option", { value: "F16", children: "F16" }),
                            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("option", { value: "Q8_0", children: "Q8_0" }),
                            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("option", { value: "Q4_0", children: "Q4_0" })
                          ]
                        }
                      )
                    ] })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-row", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-label-wrap", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-label", children: "V Cache Quantization Type" }),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(HelpDot, { tip: "Value cache quant (-ctv)" }),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                        "input",
                        {
                          type: "checkbox",
                          className: "lh-checkbox",
                          checked: draft.vCacheQuantEnabled,
                          onChange: (e) => patch("vCacheQuantEnabled", e.target.checked)
                        }
                      ),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-tag", children: "Experimental" })
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-ctrl", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                        "button",
                        {
                          type: "button",
                          className: "lh-lm-reset",
                          title: "Reset to tested default",
                          onClick: () => {
                            patch("vCacheQuantEnabled", defaults.vCacheQuantEnabled);
                            patch("vCacheQuant", defaults.vCacheQuant);
                          },
                          children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_dsh_client_ui_primitives.IconTrashOutlineRegular, { size: 14 })
                        }
                      ),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
                        "select",
                        {
                          className: "lh-lm-select lh-mono",
                          disabled: !draft.vCacheQuantEnabled,
                          value: draft.vCacheQuant,
                          onChange: (e) => patch("vCacheQuant", e.target.value),
                          children: [
                            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("option", { value: "F16", children: "F16" }),
                            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("option", { value: "Q8_0", children: "Q8_0" }),
                            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("option", { value: "Q4_0", children: "Q4_0" })
                          ]
                        }
                      )
                    ] })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "lh-lm-kv-note", children: 'KV Cache Quantization is experimental. Flash Attention must be enabled for V cache quant. Reset to "F16" if unstable.' }),
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-block", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-row", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-label-wrap", children: [
                        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-label", children: "llama.cpp Arguments Override" }),
                        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(HelpDot, { tip: "Appended last; --host, --port, and --models-* are rejected" })
                      ] }),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                        Switch,
                        {
                          checked: draft.llamaArgsOverrideEnabled,
                          onChange: (v) => patch("llamaArgsOverrideEnabled", v),
                          label: "llama.cpp Arguments Override"
                        }
                      )
                    ] }),
                    draft.llamaArgsOverrideEnabled && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                      "input",
                      {
                        className: "lh-lm-text-input lh-mono",
                        style: { marginTop: 6 },
                        type: "text",
                        placeholder: "Extra llama-server flags",
                        value: draft.llamaArgsOverride,
                        onChange: (e) => patch("llamaArgsOverride", e.target.value)
                      }
                    )
                  ] })
                ] }),
                showLog && logLines.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("pre", { className: "lh-log-pre", style: { marginTop: 10 }, children: logLines.join("\n") })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-footer", children: [
                /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-footer-left", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("label", { className: "lh-lm-remember", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                      "input",
                      {
                        type: "checkbox",
                        className: "lh-checkbox",
                        checked: draft.rememberSettings,
                        onChange: (e) => patch("rememberSettings", e.target.checked)
                      }
                    ),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: "Remember settings for" }),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("code", { className: "lh-lm-slug lh-mono", children: draft.slug })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-adv-toggle", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                      Switch,
                      {
                        checked: showAdvanced,
                        onChange: setShowAdvanced,
                        label: "Show advanced settings"
                      }
                    ),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: "Show advanced settings" }),
                    !confirmReset ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                      "button",
                      {
                        type: "button",
                        className: "lh-link-btn",
                        onClick: () => setConfirmReset(true),
                        children: "Reset all to tested defaults"
                      }
                    ) : /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { className: "lh-reset-confirm", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: "Reset all?" }),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("button", { type: "button", className: "lh-mini-chip", onClick: () => {
                        void handleResetAll();
                      }, children: "Confirm" }),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("button", { type: "button", className: "lh-mini-chip", onClick: () => setConfirmReset(false), children: "Cancel" })
                    ] })
                  ] }),
                  (submitting || isTargetLoading || statusNote || errorNote) && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-status-line", children: [
                    (submitting || isTargetLoading) && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { className: "lh-save-notice", children: [
                      "Loading\u2026 ",
                      loadingSecs,
                      "s",
                      engine.progress ? ` (${engine.progress})` : ""
                    ] }),
                    !submitting && !isTargetLoading && statusNote && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-save-notice", children: statusNote }),
                    errorNote && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { className: "lh-err-notice", children: [
                      errorNote,
                      " ",
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                        "button",
                        {
                          type: "button",
                          className: "lh-link-btn",
                          onClick: () => {
                            if (!showLog && logLines.length === 0) {
                              void harnessBridge.getLogTail(30).then(setLogLines).catch(() => {
                              });
                            }
                            setShowLog((v) => !v);
                          },
                          children: showLog ? "Hide log" : "Show log"
                        }
                      )
                    ] })
                  ] })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "lh-lm-footer-right", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                    "button",
                    {
                      type: "button",
                      className: "lh-lm-btn-cancel",
                      onClick: closeModelConfigModal,
                      children: "Cancel"
                    }
                  ),
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                    "button",
                    {
                      type: "button",
                      className: "lh-btn-secondary",
                      disabled: submitting || isTargetLoading,
                      onClick: () => {
                        void handleSaveOnly();
                      },
                      children: "Save"
                    }
                  ),
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
                    "button",
                    {
                      type: "button",
                      className: `lh-lm-btn-load ${exceedsVramWarn ? "lh-lm-btn-load-warn" : ""}`,
                      disabled: submitting || isTargetLoading,
                      title: exceedsVramWarn ? `Estimated VRAM (${mem.gpuGb.toFixed(2)} GB) exceeds 7.6 GB` : void 0,
                      onClick: () => {
                        void handleLoadOrReload();
                      },
                      children: [
                        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: submitting || isTargetLoading ? `Loading\u2026 ${loadingSecs}s` : isTargetLoaded ? "Save & Reload" : "Load Model" }),
                        exceedsVramWarn && !submitting && !isTargetLoading && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-warn-tag", children: "VRAM > 7.6 GB" }),
                        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "lh-lm-kbd", children: "Ctrl + Enter" })
                      ]
                    }
                  )
                ] })
              ] })
            ]
          }
        )
      }
    ),
    document.body
  );
}

// packages/llms-harness-ui/src/client/ModelSelector.tsx
var import_react5 = require("react");
var import_react_dom2 = require("react-dom");
var import_dsh_client_ui_primitives2 = require("@deepseek-ai/dsh-client-ui-primitives");

// packages/llms-harness-ui/src/shared/effort.ts
var EFFORT_BUDGETS = {
  moe: {
    off: 0,
    low: 1024,
    medium: 4096,
    high: 16384
  },
  dense: {
    off: 0,
    low: 1024,
    medium: 2560,
    high: 6144
  }
};
function normalizeEffort(raw) {
  if (raw === null || raw === void 0) return "off";
  if (typeof raw !== "string") return "off";
  const v = raw.trim().toLowerCase();
  if (v === "" || v === "off" || v === "none" || v === "disabled" || v === "0") return "off";
  if (v === "low" || v === "minimal") return "low";
  if (v === "medium" || v === "mid" || v === "normal") return "medium";
  if (v === "high" || v === "xhigh" || v === "max") return "high";
  return "off";
}
function budgetForEffort(entry, effort) {
  const table = entry?.isMoe === false ? EFFORT_BUDGETS.dense : EFFORT_BUDGETS.moe;
  return table[effort];
}

// packages/llms-harness-ui/src/client/ModelSelector.tsx
var import_jsx_runtime4 = require("react/jsx-runtime");
function EjectIcon({ size = 16 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
    "svg",
    {
      width: size,
      height: size,
      viewBox: "0 0 16 16",
      fill: "none",
      "aria-hidden": "true",
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
          "path",
          {
            d: "M8 2.5L13.4 9.5H2.6L8 2.5Z",
            stroke: "currentColor",
            strokeWidth: "1.45",
            strokeLinecap: "round",
            strokeLinejoin: "round"
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
          "path",
          {
            d: "M2.6 12.8H13.4",
            stroke: "currentColor",
            strokeWidth: "1.5",
            strokeLinecap: "round"
          }
        )
      ]
    }
  );
}
function CompactModelSelector({
  sessionId = "",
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
  startNewChatWithModel
}) {
  const state = (0, import_react5.useSyncExternalStore)(
    (fn) => directory.subscribe(fn),
    () => directory.getSnapshot()
  );
  const modeSnap = (0, import_react5.useSyncExternalStore)(
    (fn) => presetState ? presetState.subscribe(fn) : () => {
    },
    () => presetState ? presetState.getSnapshot() : { current: "standard", locked: false }
  );
  const isCasualSession = (0, import_react5.useSyncExternalStore)(
    (fn) => casualState ? casualState.subscribe(fn) : () => {
    },
    () => casualState ? casualState.getSnapshot() : false
  );
  const modelCfgState = useModelConfigState();
  const engine = useEngineState();
  const telemetry = useTelemetry();
  const liveNameForSlot = (dshId, fallbackName) => {
    const cfg = dshId ? modelCfgState.configs[`m/${dshId}`] : void 0;
    return {
      displayName: cfg?.displayName || cleanModelName(fallbackName),
      shortName: cfg?.shortName || cleanModelName(fallbackName)
    };
  };
  const [open, setOpen] = (0, import_react5.useState)(false);
  const [modeOpen, setModeOpen] = (0, import_react5.useState)(false);
  const [openBelow, setOpenBelow] = (0, import_react5.useState)(true);
  const [modeBusy, setModeBusy] = (0, import_react5.useState)(false);
  const [toast, setToast] = (0, import_react5.useState)(null);
  const toastSeq = (0, import_react5.useRef)(0);
  const rootRef = (0, import_react5.useRef)(null);
  const triggerRef = (0, import_react5.useRef)(null);
  const menuRef = (0, import_react5.useRef)(null);
  const modeRootRef = (0, import_react5.useRef)(null);
  const modeTriggerRef = (0, import_react5.useRef)(null);
  const modeMenuRef = (0, import_react5.useRef)(null);
  const id = (0, import_react5.useId)();
  const anchorName = `--lh-model-${id.replaceAll(":", "")}`;
  const anchorStyle = { "--lh-model-anchor": anchorName };
  const modeAnchorName = `--lh-mode-${id.replaceAll(":", "")}`;
  const modeAnchorStyle = { "--lh-mode-anchor": modeAnchorName };
  const groups = (0, import_react5.useMemo)(
    () => state.groups.filter((g) => g.id !== "deepseek-account" && g.id !== "deepseek-official").map((g) => ({
      ...g,
      models: [...g.models].filter((m) => !isCasualSession || resolveModelEntry(m.id)?.dshModelId !== "3").map((m) => ({ ...m, name: cleanModelName(m.name) })).sort((a, b) => modelOrderRank(a.name) - modelOrderRank(b.name))
    })),
    [state.groups, isCasualSession]
  );
  (0, import_react5.useEffect)(() => {
    if (typeof document === "undefined") return;
    if (isCasualSession) {
      document.documentElement.dataset.lhCasual = "true";
    } else {
      delete document.documentElement.dataset.lhCasual;
    }
    return () => {
      delete document.documentElement.dataset.lhCasual;
    };
  }, [isCasualSession]);
  const currentChoice = (0, import_react5.useMemo)(() => {
    if (!state.current) return void 0;
    for (const group of groups) {
      for (const model of group.models) {
        if (group.id === state.current.provider && model.id === state.current.model) {
          return { group, model };
        }
      }
    }
    return void 0;
  }, [groups, state.current]);
  const activeEntry = resolveModelEntry(currentChoice?.model.id ?? state.current?.model ?? currentChoice?.model.name);
  const gemmaSelected = isGemmaModel(activeEntry?.dshModelId ?? currentChoice?.model.name);
  const triggerName = cleanModelName(currentChoice?.model.name ?? activeEntry?.displayName ?? state.current?.model ?? "Select model");
  const currentMode = getHarnessMode(modeSnap.current);
  const loadedEntry = resolveModelEntry(engine.modelId ?? engine.routerName);
  (0, import_react5.useEffect)(() => {
    if ((engine.status === "loading" || engine.status === "ready") && loadedEntry) {
      setActiveModelTheme(loadedEntry.displayName);
      return;
    }
    if (currentChoice?.model.name) {
      setActiveModelTheme(currentChoice.model.name);
    } else if (state.current?.model) {
      setActiveModelTheme(state.current.model);
    }
  }, [engine.status, loadedEntry, currentChoice?.model.name, state.current?.model]);
  const prevGemmaRef = (0, import_react5.useRef)(gemmaSelected);
  const switchingModelRef = (0, import_react5.useRef)(false);
  const busy = state.pending !== null;
  const syncedBlankSessionRef = (0, import_react5.useRef)("");
  (0, import_react5.useEffect)(() => {
    if (modeSnap.locked || busy || switchingModelRef.current) return;
    if (!state.current) return;
    const syncKey = `${sessionId}:${isCasualSession ? "casual" : "ws"}`;
    if (syncedBlankSessionRef.current === syncKey) return;
    syncedBlankSessionRef.current = syncKey;
    const engineWarm = (engine.status === "ready" || engine.status === "loading") && Boolean(loadedEntry);
    if (isCasualSession) {
      const targetModelId = engineWarm && loadedEntry && loadedEntry.dshModelId !== "3" ? loadedEntry.dshModelId : "2";
      if (state.current.model !== targetModelId) {
        void select({
          provider: state.current.provider,
          model: targetModelId,
          ...state.current.reasoningEffort ? { reasoningEffort: state.current.reasoningEffort } : {}
        });
      }
      return;
    }
    if (engineWarm && loadedEntry) {
      if (state.current.model !== loadedEntry.dshModelId) {
        void select({
          provider: state.current.provider,
          model: loadedEntry.dshModelId,
          ...state.current.reasoningEffort ? { reasoningEffort: state.current.reasoningEffort } : {}
        });
      }
    }
  }, [sessionId, isCasualSession, modeSnap.locked, busy, engine.status, loadedEntry, state.current, select]);
  (0, import_react5.useEffect)(() => {
    if (switchingModelRef.current || busy) return;
    const wasGemma = prevGemmaRef.current;
    prevGemmaRef.current = gemmaSelected;
    if (!selectPreset || modeSnap.locked) return;
    if ((gemmaSelected || isCasualSession) && modeSnap.current !== "minimal") {
      void selectPreset("minimal", { rememberNonGemma: false });
    } else if (!isCasualSession && wasGemma && !gemmaSelected && modeSnap.current === "minimal") {
      const restored = getLastNonGemmaMode?.() ?? "standard";
      if (restored !== "minimal") {
        void selectPreset(restored, { rememberNonGemma: false });
      }
    }
  }, [gemmaSelected, isCasualSession, busy, modeSnap.locked, modeSnap.current, selectPreset, getLastNonGemmaMode]);
  const reasoning = currentChoice?.model.reasoning;
  const effectiveEffort = state.current?.reasoningEffort ?? reasoning?.defaultEffort;
  const effortSteps = (0, import_react5.useMemo)(() => {
    if (!reasoning || reasoning.efforts.length === 0) return [];
    return reasoning.efforts;
  }, [reasoning]);
  const activeStepIdx = (0, import_react5.useMemo)(() => {
    if (effortSteps.length === 0) return 0;
    if (effectiveEffort === void 0) {
      const mid = effortSteps.findIndex((e) => e.id === "medium");
      return mid >= 0 ? mid : Math.floor(effortSteps.length / 2);
    }
    const idx = effortSteps.findIndex((e) => e.id === effectiveEffort);
    return idx >= 0 ? idx : 0;
  }, [effortSteps, effectiveEffort]);
  const effortLabel = (0, import_react5.useMemo)(() => {
    if (!currentChoice) return void 0;
    if (!reasoning) return state.retainedEffort;
    if (effectiveEffort === void 0) return "Default";
    return reasoning.efforts.find((e) => e.id === effectiveEffort)?.name ?? effectiveEffort;
  }, [currentChoice, reasoning, effectiveEffort, state.retainedEffort]);
  (0, import_react5.useEffect)(() => {
    if (!open) return;
    const onOutside = (event) => {
      if (rootRef.current?.contains(event.target)) return;
      if (menuRef.current?.contains(event.target)) return;
      setOpen(false);
    };
    const onKey = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  (0, import_react5.useEffect)(() => {
    if (!modeOpen) return;
    const onOutside = (event) => {
      if (modeRootRef.current?.contains(event.target)) return;
      if (modeMenuRef.current?.contains(event.target)) return;
      setModeOpen(false);
    };
    const onKey = (event) => {
      if (event.key === "Escape") {
        setModeOpen(false);
        modeTriggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [modeOpen]);
  if (!available) return null;
  const computeShouldOpenBelow = (el) => {
    if (modeSnap.locked) return false;
    if (!el || typeof window === "undefined") return true;
    if (el.closest('[class*="composerHero"]')) return true;
    const rect = el.getBoundingClientRect();
    return rect.bottom < window.innerHeight * 0.72;
  };
  const toggleOpen = () => {
    if (locked) return;
    const next = !open;
    setModeOpen(false);
    if (next) {
      setOpenBelow(computeShouldOpenBelow(triggerRef.current));
      load();
    }
    setOpen(next);
  };
  const toggleModeOpen = () => {
    const next = !modeOpen;
    setOpen(false);
    if (next) {
      setOpenBelow(computeShouldOpenBelow(modeTriggerRef.current));
    }
    setModeOpen(next);
  };
  const chooseMode = async (modeId) => {
    if (modeBusy) return;
    if (gemmaSelected && modeId !== "minimal") return;
    setModeOpen(false);
    if (!selectPreset) return;
    setModeBusy(true);
    try {
      const res = await selectPreset(modeId, { rememberNonGemma: !gemmaSelected });
      if (res && !res.ok && res.error) {
        setToast({
          seq: ++toastSeq.current,
          text: res.error
        });
      }
    } finally {
      setModeBusy(false);
      modeTriggerRef.current?.focus();
    }
  };
  const selectAndLoadModel = async (provider, model) => {
    const sameRoute = state.current?.provider === provider && state.current?.model === model.id;
    const desiredEffort = sameRoute ? state.current?.reasoningEffort ?? model.reasoning?.defaultEffort : model.reasoning?.defaultEffort;
    const wasGemma = gemmaSelected;
    const targetIsGemma = isGemmaModel(model.id) || isGemmaModel(model.name);
    const entry = resolveModelEntry(model.id) ?? resolveModelEntry(model.name);
    syncedBlankSessionRef.current = sessionId;
    setActiveModelTheme(model.name);
    switchingModelRef.current = true;
    if (entry) {
      void harnessBridge.load(entry.dshModelId).then((loadRes) => {
        if (!loadRes.ok && loadRes.error && !loadRes.error.includes("Superseded")) {
          setToast({
            seq: ++toastSeq.current,
            text: loadRes.error
          });
        }
      });
    }
    try {
      const res = await select({
        provider,
        model: model.id,
        ...desiredEffort !== void 0 ? { reasoningEffort: desiredEffort } : {}
      });
      if (res && !res.ok) {
        setToast({
          seq: ++toastSeq.current,
          text: res.error?.message ?? "Switch failed"
        });
        return;
      }
      prevGemmaRef.current = targetIsGemma;
      if (!modeSnap.locked && selectPreset) {
        if (targetIsGemma && modeSnap.current !== "minimal") {
          await selectPreset("minimal", { rememberNonGemma: false });
        } else if (!targetIsGemma && wasGemma) {
          const restored = getLastNonGemmaMode?.() ?? "standard";
          if (restored !== modeSnap.current) {
            await selectPreset(restored, { rememberNonGemma: false });
          }
        }
      }
    } finally {
      switchingModelRef.current = false;
    }
  };
  const chooseModel = async (provider, model) => {
    if (busy || locked) return;
    const targetEntry = resolveModelEntry(model.id) ?? resolveModelEntry(model.name);
    const sameModel = state.current?.provider === provider && state.current?.model === model.id;
    if (modeSnap.locked && !sameModel && targetEntry) {
      setOpen(false);
      const tokens = getSessionTokens?.() ?? (telemetry.latestRequest?.promptTokens ?? 0) + (telemetry.latestRequest?.outputTokens ?? 0);
      const liveTarget = liveNameForSlot(targetEntry.dshModelId, targetEntry.displayName);
      openSwitchDialog({
        sessionId,
        currentModelId: activeEntry?.dshModelId ?? state.current?.model ?? "1",
        targetProvider: provider,
        targetModelId: targetEntry.dshModelId,
        targetDisplayName: liveTarget.displayName,
        targetShortName: liveTarget.shortName,
        targetDefaultEffort: model.reasoning?.defaultEffort,
        tokens,
        onContinue: async () => {
          await selectAndLoadModel(provider, model);
        },
        onStartNewChat: async () => {
          if (startNewChatWithModel) {
            await startNewChatWithModel({
              provider,
              modelId: targetEntry.dshModelId,
              defaultEffort: model.reasoning?.defaultEffort,
              currentMode: modeSnap.current,
              leavingGemma: gemmaSelected
            });
          }
        }
      });
      return;
    }
    setOpen(false);
    await selectAndLoadModel(provider, model);
    triggerRef.current?.focus();
  };
  const chooseEffortStep = async (stepIndex) => {
    if (busy || locked || !state.current || effortSteps.length === 0) return;
    const clamped = Math.max(0, Math.min(effortSteps.length - 1, stepIndex));
    const chosen = effortSteps[clamped];
    if (!chosen) return;
    const res = await select({
      provider: state.current.provider,
      model: state.current.model,
      reasoningEffort: chosen.id
    });
    if (res && !res.ok) {
      setToast({
        seq: ++toastSeq.current,
        text: res.error?.message ?? "Effort update failed"
      });
    }
  };
  const handleRequestUnload = (target = loadedEntry) => {
    if (!target) return;
    setOpen(false);
    setModeOpen(false);
    const live = liveNameForSlot(target.dshModelId, target.displayName);
    openUnloadConfirm({
      modelId: target.dshModelId,
      displayName: live.displayName,
      onConfirm: async () => {
        const res = await harnessBridge.unload();
        if (!res.ok && res.error) {
          setToast({ seq: ++toastSeq.current, text: res.error });
        }
      }
    });
  };
  const hasActiveEngineModel = Boolean(
    loadedEntry && (engine.status === "ready" || engine.status === "loading")
  );
  const pillEntry = hasActiveEngineModel ? loadedEntry : void 0;
  const pillModelName = pillEntry ? liveNameForSlot(pillEntry.dshModelId, pillEntry.displayName).displayName : "No model loaded";
  const activeIsLoaded = Boolean(
    pillEntry && engine.status === "ready"
  );
  const activeIsLoading = Boolean(
    engine.status === "loading"
  );
  const hasEngineError = Boolean(
    engine.port1234Error || engine.status === "error" || engine.status === "engine_down"
  );
  const maxStep = Math.max(1, effortSteps.length - 1);
  const fillPercent = effortSteps.length <= 1 ? 100 : activeStepIdx / maxStep * 100;
  const currentEffortId = effortSteps[activeStepIdx]?.id;
  const currentEffortNorm = normalizeEffort(currentEffortId);
  const currentBudget = activeEntry ? budgetForEffort(activeEntry, currentEffortNorm) : 0;
  const budgetSupported = engine.budgetSupported !== false;
  const effortHeadLabel = !budgetSupported ? currentEffortNorm === "off" ? "Off" : "On" : currentEffortNorm === "off" ? "Off" : `${effortSteps[activeStepIdx]?.name ?? effortLabel ?? "Effort"} \xB7 ${currentBudget >= 1024 ? `${(currentBudget / 1024).toFixed(currentBudget % 1024 === 0 ? 0 : 1)}K` : currentBudget}`;
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "lh-composer-right-cluster", children: [
    !isCasualSession && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { ref: modeRootRef, className: "lh-mode-root", style: modeAnchorStyle, children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
        "button",
        {
          ref: modeTriggerRef,
          type: "button",
          className: "lh-mode-trigger",
          "aria-haspopup": "menu",
          "aria-expanded": modeOpen,
          "aria-controls": modeOpen ? `${id}-mode-menu` : void 0,
          title: `${currentMode.name} \u2014 ${currentMode.description}`,
          onClick: toggleModeOpen,
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_dsh_client_ui_primitives2.IconAgentPresetOutlineRegular, { size: 14, className: "lh-mode-icon" }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "lh-mode-trigger-name", children: currentMode.name }),
            modeBusy ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_dsh_client_ui_primitives2.StateDot, { state: "ongoing" }) : /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
              import_dsh_client_ui_primitives2.IconChevronDownOutlineRegular,
              {
                size: 12,
                className: `lh-model-chevron ${modeOpen ? "lh-model-chevron-open" : ""}`
              }
            )
          ]
        }
      ),
      modeOpen && (0, import_react_dom2.createPortal)(
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
          import_dsh_client_ui_primitives2.MenuSurface,
          {
            ref: modeMenuRef,
            id: `${id}-mode-menu`,
            className: `lh-mode-menu ${openBelow ? "lh-menu-below" : ""}`,
            style: modeAnchorStyle,
            role: "menu",
            "aria-label": "Agent Mode",
            children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "lh-mode-list", children: HARNESS_MODES.map((mode) => {
              const selected = currentMode.id === mode.id;
              const disabledForGemma = gemmaSelected && mode.id !== "minimal";
              return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
                "button",
                {
                  type: "button",
                  role: "menuitemradio",
                  "aria-checked": selected,
                  disabled: disabledForGemma || modeSnap.locked,
                  title: disabledForGemma ? "Gemma is the Assistant: no coding modes." : modeSnap.locked ? "Mode is locked for an active chat." : mode.description,
                  className: `lh-mode-item ${selected ? "lh-mode-item-selected" : ""} ${disabledForGemma || modeSnap.locked ? "lh-mode-item-disabled" : ""}`,
                  onClick: () => {
                    void chooseMode(mode.id);
                  },
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "lh-mode-item-body", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "lh-mode-item-name", children: mode.name }),
                      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "lh-mode-item-desc", children: mode.description })
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "lh-mode-item-check", children: selected ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_dsh_client_ui_primitives2.IconCheckOutlineRegular, { size: 14 }) : null })
                  ]
                },
                mode.id
              );
            }) })
          }
        ),
        document.body
      )
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { ref: rootRef, className: "lh-model-root", style: anchorStyle, children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
        "button",
        {
          ref: triggerRef,
          type: "button",
          className: `lh-model-trigger ${activeIsLoading ? "lh-model-trigger-loading" : ""} ${!hasActiveEngineModel ? "lh-model-trigger-unloaded" : ""}`,
          disabled: locked,
          "aria-haspopup": "menu",
          "aria-expanded": open,
          "aria-controls": open ? `${id}-menu` : void 0,
          title: activeIsLoading ? `${pillModelName} (Loading\u2026)` : activeIsLoaded ? `${pillModelName} (Loaded)` : hasEngineError ? engine.port1234Error ?? engine.error ?? "Engine isn't running." : "No model loaded. Pick one from the model selector.",
          onClick: toggleOpen,
          children: [
            hasActiveEngineModel && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(ModelPixelIcon, { name: pillModelName, size: 23, className: "lh-model-pixel-icon" }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "lh-model-trigger-name", children: pillModelName }),
            activeIsLoading && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "lh-state-spinner lh-trigger-spinner", "aria-hidden": "true" }),
            hasActiveEngineModel && effortLabel && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "lh-model-trigger-effort", children: effortLabel }),
            busy ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_dsh_client_ui_primitives2.StateDot, { state: "ongoing" }) : /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
              import_dsh_client_ui_primitives2.IconChevronDownOutlineRegular,
              {
                size: 12,
                className: `lh-model-chevron ${open ? "lh-model-chevron-open" : ""}`
              }
            )
          ]
        }
      ),
      open && (0, import_react_dom2.createPortal)(
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
          import_dsh_client_ui_primitives2.MenuSurface,
          {
            ref: menuRef,
            id: `${id}-menu`,
            className: `lh-model-menu ${openBelow ? "lh-menu-below" : ""}`,
            style: anchorStyle,
            role: "menu",
            "aria-label": "Models",
            children: [
              engine.port1234Error && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "lh-model-error", children: [
                /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: engine.port1234Error }),
                /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
                  "button",
                  {
                    type: "button",
                    className: "lh-mini-chip",
                    onClick: () => {
                      void harnessBridge.retryProxy();
                    },
                    children: "Retry"
                  }
                )
              ] }),
              !engine.port1234Error && (engine.status === "engine_down" || engine.status === "error" && !engine.modelId) && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "lh-model-error", children: [
                /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: engine.error ?? "Engine isn't running." }),
                /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
                  "button",
                  {
                    type: "button",
                    className: "lh-mini-chip",
                    onClick: () => {
                      void harnessBridge.retryEngine();
                    },
                    children: "Retry"
                  }
                )
              ] }),
              state.status === "loading" && groups.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "lh-model-status", children: "Loading\u2026" }),
              state.error && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "lh-model-error", children: [
                /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: state.error }),
                /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { type: "button", className: "lh-mini-chip", onClick: load, children: "Retry" })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "lh-model-list scrollable", children: [
                groups.map((group) => {
                  const groupLabel = /^local\s*models?$/i.test(group.name.trim()) ? "Available Models" : group.name;
                  return /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_dsh_client_ui_primitives2.MenuGroup, { label: groupLabel, children: group.models.map((model) => {
                    const key = `${group.id}/${model.id}`;
                    const selected = state.current?.provider === group.id && state.current?.model === model.id;
                    const isPending = state.pending?.provider === group.id && state.pending?.model === model.id;
                    const entry = resolveModelEntry(model.id) ?? resolveModelEntry(model.name);
                    const cfg = getModelConfig(key, model.name);
                    const rowDisplayName = cfg.displayName || model.name;
                    const ctxK = `${Math.round(cfg.contextLength / 1024)}K`;
                    const rowIsReady = Boolean(entry && engine.status === "ready" && engine.modelId === entry.dshModelId);
                    const rowIsLoading = Boolean(entry && engine.status === "loading" && engine.modelId === entry.dshModelId);
                    const rowIsError = Boolean(entry && engine.status === "error" && engine.modelId === entry.dshModelId);
                    const rowCanUnload = Boolean(entry && (rowIsReady || rowIsLoading));
                    const rowHighlighted = rowIsReady || rowIsLoading;
                    return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
                      "div",
                      {
                        className: `lh-model-row ${rowHighlighted ? "lh-model-row-selected" : ""}`,
                        children: [
                          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
                            "button",
                            {
                              type: "button",
                              role: "menuitemradio",
                              "aria-checked": rowHighlighted,
                              disabled: busy,
                              className: "lh-model-row-main",
                              title: rowIsError && engine.error ? engine.error : `${rowDisplayName} \xB7 ${ctxK}`,
                              onClick: () => {
                                void chooseModel(group.id, model);
                              },
                              children: [
                                /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(ModelPixelIcon, { name: rowDisplayName, size: 26, className: "lh-model-pixel-icon" }),
                                /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "lh-model-row-info", children: [
                                  /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "lh-model-row-name", children: rowDisplayName }),
                                  /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "lh-model-row-meta", children: [
                                    roleLabel(cfg.role),
                                    " \xB7 ",
                                    ctxK
                                  ] })
                                ] })
                              ]
                            }
                          ),
                          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "lh-model-row-right", children: [
                            /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
                              "button",
                              {
                                type: "button",
                                tabIndex: -1,
                                disabled: busy,
                                className: `lh-state-badge ${rowIsLoading || isPending ? "lh-state-badge-loading" : rowIsReady ? "lh-state-badge-ready" : rowIsError ? "lh-state-badge-error" : "lh-state-badge-idle"}`,
                                title: rowIsError && engine.error ? engine.error : void 0,
                                onClick: () => {
                                  void chooseModel(group.id, model);
                                },
                                children: [
                                  (rowIsLoading || isPending) && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "lh-state-lead-icon", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "lh-state-spinner" }) }),
                                  !rowIsLoading && !isPending && rowIsReady && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "lh-state-lead-icon", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_dsh_client_ui_primitives2.IconCheckOutlineRegular, { size: 14 }) }),
                                  !rowIsLoading && !isPending && !rowIsReady && rowIsError && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "lh-state-lead-icon", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_dsh_client_ui_primitives2.IconWarningOutlineRegular, { size: 14 }) }),
                                  /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "lh-state-text", children: rowIsLoading || isPending ? "Loading" : rowIsReady ? "Loaded" : rowIsError ? "Error" : "Unloaded" })
                                ]
                              }
                            ),
                            /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "lh-model-row-actions", children: [
                              rowCanUnload && entry && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
                                "button",
                                {
                                  type: "button",
                                  className: "lh-model-gear-btn lh-model-unload-btn",
                                  "aria-label": `Unload ${entry.displayName}`,
                                  title: `Unload ${entry.displayName}`,
                                  disabled: engine.status === "unloading",
                                  onClick: (e) => {
                                    e.stopPropagation();
                                    handleRequestUnload(entry);
                                  },
                                  children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(EjectIcon, { size: 16 })
                                }
                              ),
                              !rowCanUnload && rowIsError && entry && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
                                "button",
                                {
                                  type: "button",
                                  className: "lh-mini-chip",
                                  title: engine.error ?? "Retry loading model",
                                  onClick: (e) => {
                                    e.stopPropagation();
                                    void harnessBridge.load(entry.dshModelId);
                                  },
                                  children: "Retry"
                                }
                              ),
                              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
                                "button",
                                {
                                  type: "button",
                                  className: "lh-model-gear-btn",
                                  "aria-label": `Configure ${model.name}`,
                                  title: "Configure",
                                  onClick: (e) => {
                                    e.stopPropagation();
                                    setOpen(false);
                                    openModelConfigModal(key, model.name);
                                  },
                                  children: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_dsh_client_ui_primitives2.IconSettingsOutlineRegular, { size: 16 })
                                }
                              )
                            ] })
                          ] })
                        ]
                      },
                      key
                    );
                  }) }, group.id);
                }),
                state.status === "ready" && groups.every((g) => g.models.length === 0) && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "lh-model-status", children: "No models" })
              ] }),
              effortSteps.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
                "div",
                {
                  className: "lh-effort-box",
                  title: !budgetSupported ? "Budget not supported by this llama.cpp build" : void 0,
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "lh-effort-head", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "lh-effort-title", children: effortHeadLabel }),
                      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_dsh_client_ui_primitives2.IconChevronRightOutlineRegular, { size: 12, className: "lh-effort-arrow" })
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "lh-effort-slider-wrap", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "lh-effort-track", children: [
                        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
                          "div",
                          {
                            className: "lh-effort-fill",
                            style: { width: `calc(${fillPercent}% + ${12 - fillPercent / 100 * 24}px)` }
                          }
                        ),
                        effortSteps.map((step, idx) => {
                          const pos = effortSteps.length <= 1 ? 50 : idx / maxStep * 100;
                          return /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
                            "span",
                            {
                              className: `lh-effort-dot ${idx <= activeStepIdx ? "lh-effort-dot-active" : ""}`,
                              style: { left: `calc(12px + (100% - 24px) * ${pos / 100})` }
                            },
                            step.id
                          );
                        }),
                        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
                          "span",
                          {
                            className: "lh-effort-thumb",
                            style: { left: `calc(12px + (100% - 24px) * ${fillPercent / 100})` }
                          }
                        )
                      ] }),
                      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
                        "input",
                        {
                          type: "range",
                          className: "lh-effort-range-input",
                          min: 0,
                          max: maxStep,
                          step: 1,
                          disabled: busy,
                          value: activeStepIdx,
                          "aria-label": "Reasoning effort",
                          onChange: (e) => {
                            void chooseEffortStep(Number(e.target.value));
                          }
                        }
                      )
                    ] })
                  ]
                }
              )
            ]
          }
        ),
        document.body
      ),
      toast !== null && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
        import_dsh_client_ui_primitives2.Toast,
        {
          text: toast.text,
          icon: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_dsh_client_ui_primitives2.IconWarningOutlineRegular, {}),
          anchor: rootRef.current?.closest("[data-composer-card]") ?? null,
          onDone: () => setToast(null)
        },
        toast.seq
      )
    ] })
  ] });
}

// packages/llms-harness-ui/src/client/ModelSwitchDialog.tsx
var import_react6 = require("react");
var import_react_dom3 = require("react-dom");
var import_dsh_client_ui_primitives3 = require("@deepseek-ai/dsh-client-ui-primitives");

// packages/llms-harness-ui/src/shared/fit.ts
var DEFAULT_PREFILL_TPS = {
  "1": 374,
  "2": 945,
  "3": 182
};
function formatTokenCountK(tokens) {
  const safe = Math.max(0, Math.round(tokens));
  if (safe < 1e3) return String(safe);
  const k = safe / 1e3;
  return k >= 10 ? `${Math.round(k)}K` : `${(Math.round(k * 10) / 10).toFixed(1)}K`;
}
function formatCtxK(ctx) {
  return `${Math.round(ctx / 1024)}K`;
}
function formatFriendlyDuration(seconds, plusUnknownLoadTime = false) {
  const s = Math.max(0, Math.round(seconds));
  let base;
  if (s < 5) {
    base = "<5s";
  } else if (s < 90) {
    base = `${s}s`;
  } else {
    const mins = Math.round(s / 60);
    base = `${Math.max(1, mins)} min`;
  }
  return plusUnknownLoadTime ? `${base} + load time` : base;
}
function evaluateSwitchFit(input) {
  const entry = resolveModelEntry(input.targetModel);
  const targetShortName = entry?.shortName ?? input.targetModel;
  const targetCtx = input.targetCtx ?? entry?.contextWindow ?? 65536;
  const rawMaxTokens = input.targetMaxTokens ?? entry?.maxTokens ?? 16384;
  const outputReserve = Math.min(rawMaxTokens, 16384);
  const tokens = Math.max(0, Math.round(input.tokens));
  const fits = tokens + outputReserve <= targetCtx;
  const fallbackTps = entry ? DEFAULT_PREFILL_TPS[entry.dshModelId] : 200;
  const prefillTps = typeof input.measuredPrefillTps === "number" && Number.isFinite(input.measuredPrefillTps) && input.measuredPrefillTps > 0 ? input.measuredPrefillTps : fallbackTps;
  const rereadSeconds = tokens / prefillTps;
  const hasKnownLoadTime = !input.isTargetLoaded && typeof input.measuredLoadSeconds === "number" && Number.isFinite(input.measuredLoadSeconds) && input.measuredLoadSeconds > 0;
  const includesUnknownLoadTime = !input.isTargetLoaded && !hasKnownLoadTime;
  const totalSeconds = rereadSeconds + (hasKnownLoadTime ? input.measuredLoadSeconds ?? 0 : 0);
  const formattedTokens = formatTokenCountK(tokens);
  const formattedTime = formatFriendlyDuration(totalSeconds, includesUnknownLoadTime);
  const fitFailMessage = fits ? void 0 : `Too large for ${targetShortName} (${formatCtxK(targetCtx)})`;
  return {
    fits,
    tokens,
    outputReserve,
    targetCtx,
    targetShortName,
    prefillTps,
    rereadSeconds,
    totalSeconds,
    includesUnknownLoadTime,
    formattedTokens,
    formattedTime,
    fitFailMessage
  };
}

// packages/llms-harness-ui/src/client/BrainIcon.tsx
var import_jsx_runtime5 = require("react/jsx-runtime");
function BrainOutlineIcon({
  size = 16,
  className
}) {
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(
    "svg",
    {
      width: size,
      height: size,
      viewBox: "0 0 16 16",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "1.05",
      strokeLinecap: "round",
      strokeLinejoin: "round",
      className,
      "aria-hidden": "true",
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("path", { d: "M5.0 9.2C3.1 9.3 1.6 8.3 1.6 6.8C1.6 6.0 2.0 5.4 2.6 5.1C2.7 4.1 3.3 3.5 4.1 3.3C4.6 2.6 5.5 2.3 6.3 2.5C6.9 1.9 7.8 1.8 8.5 2.2C9.3 1.8 10.3 1.9 10.9 2.6C11.8 2.7 12.6 3.3 12.8 4.1C13.6 4.5 14.1 5.2 14.1 6.0C14.9 6.6 15.0 8.0 14.5 9.1C14.2 9.8 13.6 10.1 13.0 10.2" }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("path", { d: "M10.8 5.3C10.4 6.4 9.1 6.8 7.9 7.3C6.5 7.8 5.2 8.2 4.9 9.4C4.7 10.3 5.4 11.0 6.6 11.0C7.8 11.0 9.0 10.5 10.3 10.5C11.5 10.5 12.4 10.5 13.0 10.2" }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("path", { d: "M9.3 10.6C9.7 12.3 12.8 12.3 13.2 10.2" }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("path", { d: "M8.1 10.8C8.8 11.6 9.4 12.5 9.8 13.4C10.0 13.7 10.8 13.6 10.7 13.1L9.8 11.5" }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("path", { d: "M8.5 2.2C8.2 3.2 7.8 3.8 7.3 4.1" }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("path", { d: "M9.5 3.6C8.8 4.2 8.8 5.1 8.0 5.5C7.3 5.9 7.1 6.7 7.2 7.5" }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("path", { d: "M5.3 4.3C6.1 4.8 6.1 6.0 5.2 6.7C4.5 7.2 3.6 7.0 2.9 7.5" }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("path", { d: "M6.4 9.4C7.6 8.7 9.1 8.8 10.4 8.2C11.5 7.7 12.2 6.9 12.1 5.9" }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("path", { d: "M13.0 10.2C13.0 9.3 12.7 8.7 12.1 8.4" })
      ]
    }
  );
}

// packages/llms-harness-ui/src/client/ModelSwitchDialog.tsx
var import_jsx_runtime6 = require("react/jsx-runtime");
function ModelSwitchDialogHost() {
  const req = (0, import_react6.useSyncExternalStore)(switchDialogStore.subscribe, switchDialogStore.getSnapshot);
  const engine = useEngineState();
  const telemetry = useTelemetry();
  useHostConfigs();
  const [busy, setBusy] = (0, import_react6.useState)(false);
  (0, import_react6.useEffect)(() => {
    if (!req) {
      setBusy(false);
      return;
    }
    const onKey = (e) => {
      if (e.key === "Escape" && !busy) closeSwitchDialog();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [req, busy]);
  if (!req) return null;
  const targetCfg = getModelConfig(`m/${req.targetModelId}`, req.targetDisplayName);
  const liveDisplayName = targetCfg.displayName || req.targetDisplayName;
  const liveShortName = targetCfg.shortName || req.targetShortName;
  const measuredPrefill = telemetry.rollingPrefillTps[req.targetModelId] ?? (targetCfg.measured?.prefillTps && targetCfg.measured.prefillTps > 0 ? targetCfg.measured.prefillTps : void 0);
  const measuredLoad = targetCfg.measured?.loadSeconds && targetCfg.measured.loadSeconds > 0 ? targetCfg.measured.loadSeconds : void 0;
  const isTargetLoaded = engine.status === "ready" && engine.modelId === req.targetModelId;
  const fit = evaluateSwitchFit({
    tokens: req.tokens,
    targetModel: req.targetModelId,
    targetCtx: targetCfg.contextLength,
    measuredPrefillTps: measuredPrefill,
    measuredLoadSeconds: measuredLoad,
    isTargetLoaded
  });
  const handleContinue = async () => {
    if (busy || !fit.fits) return;
    setBusy(true);
    try {
      await req.onContinue();
      closeSwitchDialog();
    } finally {
      setBusy(false);
    }
  };
  const handleStartNew = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await req.onStartNewChat();
      closeSwitchDialog();
    } finally {
      setBusy(false);
    }
  };
  return (0, import_react_dom3.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
      "div",
      {
        className: "lh-modal-backdrop",
        role: "presentation",
        onMouseDown: (e) => {
          if (e.target === e.currentTarget && !busy) closeSwitchDialog();
        },
        children: /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
          "div",
          {
            className: "lh-dialog-card",
            role: "dialog",
            "aria-modal": "true",
            "aria-label": `Switch to ${liveDisplayName}?`,
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "lh-dialog-head", children: [
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(ModelPixelIcon, { name: liveDisplayName, size: 24, className: "lh-model-pixel-icon" }),
                /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("h3", { className: "lh-dialog-title", children: [
                  "Switch to ",
                  liveDisplayName,
                  "?"
                ] })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("p", { className: "lh-dialog-body", children: [
                "This chat is ",
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("strong", { children: fit.formattedTokens }),
                " tokens. ",
                liveShortName,
                " will need to re-read it (\u2248",
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("strong", { children: fit.formattedTime }),
                ")."
              ] }),
              !fit.fits && fit.fitFailMessage && /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "lh-dialog-warn", children: [
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(import_dsh_client_ui_primitives3.IconWarningOutlineRegular, { size: 14 }),
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { children: fit.fitFailMessage })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "lh-dialog-actions", children: [
                /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
                  "button",
                  {
                    type: "button",
                    className: "lh-btn-primary",
                    disabled: busy || !fit.fits,
                    title: !fit.fits ? fit.fitFailMessage : void 0,
                    onClick: () => {
                      void handleContinue();
                    },
                    children: [
                      "Continue this chat with ",
                      liveShortName
                    ]
                  }
                ),
                /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
                  "button",
                  {
                    type: "button",
                    className: "lh-btn-secondary",
                    disabled: busy,
                    onClick: () => {
                      void handleStartNew();
                    },
                    children: [
                      "Start new chat with ",
                      liveShortName
                    ]
                  }
                ),
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
                  "button",
                  {
                    type: "button",
                    className: "lh-btn-ghost",
                    disabled: busy,
                    onClick: closeSwitchDialog,
                    children: "Cancel"
                  }
                )
              ] })
            ]
          }
        )
      }
    ),
    document.body
  );
}
function UnloadConfirmDialogHost() {
  const req = (0, import_react6.useSyncExternalStore)(unloadConfirmStore.subscribe, unloadConfirmStore.getSnapshot);
  const [busy, setBusy] = (0, import_react6.useState)(false);
  (0, import_react6.useEffect)(() => {
    if (!req) {
      setBusy(false);
      return;
    }
    const onKey = (e) => {
      if (e.key === "Escape" && !busy) closeUnloadConfirm();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [req, busy]);
  if (!req) return null;
  const handleConfirm = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await req.onConfirm();
      closeUnloadConfirm();
    } finally {
      setBusy(false);
    }
  };
  return (0, import_react_dom3.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
      "div",
      {
        className: "lh-modal-backdrop",
        role: "presentation",
        onMouseDown: (e) => {
          if (e.target === e.currentTarget && !busy) closeUnloadConfirm();
        },
        children: /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
          "div",
          {
            className: "lh-dialog-card",
            role: "dialog",
            "aria-modal": "true",
            "aria-label": `Unload ${req.displayName}?`,
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "lh-dialog-head", children: [
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(ModelPixelIcon, { name: req.displayName, size: 24, className: "lh-model-pixel-icon" }),
                /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("h3", { className: "lh-dialog-title", children: [
                  "Unload ",
                  req.displayName,
                  "?"
                ] })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("p", { className: "lh-dialog-body", children: [
                "Are you sure you want to unload ",
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("strong", { children: req.displayName }),
                "? This will free GPU memory (VRAM) until you load a model again."
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "lh-dialog-actions", children: [
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
                  "button",
                  {
                    type: "button",
                    className: "lh-btn-danger",
                    disabled: busy,
                    onClick: () => {
                      void handleConfirm();
                    },
                    children: busy ? "Unloading\u2026" : "Unload Model"
                  }
                ),
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
                  "button",
                  {
                    type: "button",
                    className: "lh-btn-secondary",
                    disabled: busy,
                    onClick: closeUnloadConfirm,
                    children: "Cancel"
                  }
                )
              ] })
            ]
          }
        )
      }
    ),
    document.body
  );
}
function RetryConfirmDialogHost() {
  const req = (0, import_react6.useSyncExternalStore)(retryConfirmStore.subscribe, retryConfirmStore.getSnapshot);
  const [busy, setBusy] = (0, import_react6.useState)(false);
  (0, import_react6.useEffect)(() => {
    if (!req) {
      setBusy(false);
      return;
    }
    const onKey = (e) => {
      if (e.key === "Escape" && !busy) closeRetryConfirm();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [req, busy]);
  if (!req) return null;
  const handleConfirm = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await req.onConfirm();
      closeRetryConfirm();
    } finally {
      setBusy(false);
    }
  };
  return (0, import_react_dom3.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
      "div",
      {
        className: "lh-modal-backdrop",
        role: "presentation",
        onMouseDown: (e) => {
          if (e.target === e.currentTarget && !busy) closeRetryConfirm();
        },
        children: /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
          "div",
          {
            className: "lh-dialog-card",
            role: "dialog",
            "aria-modal": "true",
            "aria-label": "Retry this turn?",
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "lh-dialog-head", children: [
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(import_dsh_client_ui_primitives3.IconWarningOutlineRegular, { size: 18, className: "lh-dialog-warn-icon" }),
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("h3", { className: "lh-dialog-title", children: "Retry this turn?" })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { className: "lh-dialog-body", children: "The previous attempt already ran:" }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "lh-retry-tool-list", children: req.inspection.mutatingToolCalls.map((call, idx) => /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("code", { className: "lh-lm-chip lh-mono", children: call.summary }, `${call.name}-${idx}`)) }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("p", { className: "lh-dialog-body", children: [
                "Retrying removes it from the conversation but ",
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("strong", { children: "won't undo these changes" }),
                " on disk."
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "lh-dialog-actions", children: [
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
                  "button",
                  {
                    type: "button",
                    className: "lh-btn-primary",
                    disabled: busy,
                    onClick: () => {
                      void handleConfirm();
                    },
                    children: busy ? "Retrying\u2026" : "Retry anyway"
                  }
                ),
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
                  "button",
                  {
                    type: "button",
                    className: "lh-btn-secondary",
                    disabled: busy,
                    onClick: closeRetryConfirm,
                    children: "Cancel"
                  }
                )
              ] })
            ]
          }
        )
      }
    ),
    document.body
  );
}
function DeleteSessionConfirmDialogHost() {
  const req = (0, import_react6.useSyncExternalStore)(
    deleteSessionConfirmStore.subscribe,
    deleteSessionConfirmStore.getSnapshot
  );
  const engine = useEngineState();
  const [busy, setBusy] = (0, import_react6.useState)(false);
  const [distillFirst, setDistillFirst] = (0, import_react6.useState)(false);
  const [error, setError] = (0, import_react6.useState)(null);
  (0, import_react6.useEffect)(() => {
    if (!req) {
      setBusy(false);
      setDistillFirst(false);
      setError(null);
      return;
    }
    const onKey = (e) => {
      if (e.key === "Escape" && !busy) closeDeleteSessionConfirm();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [req, busy]);
  if (!req) return null;
  const title = req.displayTitle.trim() || "Untitled session";
  const isModelReady = engine.status === "ready" && Boolean(engine.routerName);
  const handleConfirm = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await req.onConfirm({ distillFirst: distillFirst && isModelReady });
      closeDeleteSessionConfirm();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };
  return (0, import_react_dom3.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
      "div",
      {
        className: "lh-modal-backdrop",
        role: "presentation",
        onMouseDown: (e) => {
          if (e.target === e.currentTarget && !busy) closeDeleteSessionConfirm();
        },
        children: /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
          "div",
          {
            className: "lh-dialog-card",
            role: "dialog",
            "aria-modal": "true",
            "aria-label": `Delete session ${title}?`,
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "lh-dialog-head", children: [
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(import_dsh_client_ui_primitives3.IconTrashOutlineRegular, { size: 18, className: "lh-dialog-danger-icon" }),
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("h3", { className: "lh-dialog-title", children: "Delete session?" })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("p", { className: "lh-dialog-body", children: [
                "Permanently delete ",
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("strong", { children: title }),
                "? This removes only this chat session from disk. Your workspace folder and project files will not be touched."
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
                "label",
                {
                  className: "lh-distill-checkbox-row",
                  title: isModelReady ? "Summarize this session to your vault before deleting" : "Load a model to distill",
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
                      "input",
                      {
                        type: "checkbox",
                        checked: distillFirst && isModelReady,
                        disabled: !isModelReady || busy,
                        onChange: (e) => setDistillFirst(e.target.checked)
                      }
                    ),
                    /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("span", { children: [
                      "Distill to vault before deleting",
                      !isModelReady ? " (load a model first)" : ""
                    ] })
                  ]
                }
              ),
              error && /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "lh-dialog-warn", children: [
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(import_dsh_client_ui_primitives3.IconWarningOutlineRegular, { size: 14 }),
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { children: error })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "lh-dialog-actions", children: [
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
                  "button",
                  {
                    type: "button",
                    className: "lh-btn-danger",
                    disabled: busy,
                    onClick: () => {
                      void handleConfirm();
                    },
                    children: busy ? distillFirst ? "Distilling & Deleting\u2026" : "Deleting\u2026" : "Delete Session"
                  }
                ),
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
                  "button",
                  {
                    type: "button",
                    className: "lh-btn-secondary",
                    disabled: busy,
                    onClick: closeDeleteSessionConfirm,
                    children: "Cancel"
                  }
                )
              ] })
            ]
          }
        )
      }
    ),
    document.body
  );
}
function DistillSessionDialogHost() {
  const state = (0, import_react6.useSyncExternalStore)(
    distillDialogStore.subscribe,
    distillDialogStore.getSnapshot
  );
  const [archivingFallback, setArchivingFallback] = (0, import_react6.useState)(false);
  if (!state) return null;
  const close = () => {
    distillDialogStore.set(null);
    setArchivingFallback(false);
  };
  if (state.phase === "running") {
    const stageText = state.stage === "reading-transcript" ? "Reading transcript\u2026" : state.stage === "distilling-json" ? "Extracting notes, memories & proposals\u2026" : state.stage === "writing-vault" ? "Saving to vault & committing\u2026" : state.stage?.startsWith("summarizing-chunk") ? `Summarizing (${state.stage.replace("summarizing-", "")})\u2026` : "Distilling session\u2026";
    return (0, import_react_dom3.createPortal)(
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "lh-distill-toast", role: "status", "aria-live": "polite", children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "lh-distill-toast-main", children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(BrainOutlineIcon, { size: 16 }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "lh-distill-toast-text", children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "lh-distill-toast-title", children: [
              "Distilling ",
              state.displayTitle || "session"
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "lh-distill-toast-sub", children: stageText })
          ] })
        ] }),
        state.onCancel && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
          "button",
          {
            type: "button",
            className: "lh-btn-secondary lh-btn-compact",
            onClick: () => {
              state.onCancel?.();
              close();
            },
            children: "Cancel"
          }
        )
      ] }),
      document.body
    );
  }
  if (state.phase === "confirm-slow") {
    return (0, import_react_dom3.createPortal)(
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
        "div",
        {
          className: "lh-modal-backdrop",
          role: "presentation",
          onMouseDown: (e) => {
            if (e.target === e.currentTarget) close();
          },
          children: /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "lh-dialog-card", role: "dialog", "aria-modal": "true", children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "lh-dialog-head", children: [
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(import_dsh_client_ui_primitives3.IconWarningOutlineRegular, { size: 18 }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("h3", { className: "lh-dialog-title", children: "Slow model loaded (Qwen3.8-27B)" })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("p", { className: "lh-dialog-body", children: "Qwen3.8 decodes at ~4 tok/s. Distilling may take 3-5 minutes. Continue?" }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "lh-dialog-actions", children: [
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
                "button",
                {
                  type: "button",
                  className: "lh-btn-primary",
                  onClick: () => {
                    state.onProceedSlow?.();
                  },
                  children: "Continue"
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { type: "button", className: "lh-btn-secondary", onClick: close, children: "Cancel" })
            ] })
          ] })
        }
      ),
      document.body
    );
  }
  if (state.phase === "error") {
    return (0, import_react_dom3.createPortal)(
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
        "div",
        {
          className: "lh-modal-backdrop",
          role: "presentation",
          onMouseDown: (e) => {
            if (e.target === e.currentTarget && !archivingFallback) close();
          },
          children: /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "lh-dialog-card", role: "dialog", "aria-modal": "true", children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "lh-dialog-head", children: [
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(import_dsh_client_ui_primitives3.IconWarningOutlineRegular, { size: 18, className: "lh-dialog-danger-icon" }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("h3", { className: "lh-dialog-title", children: "Distillation failed" })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("p", { className: "lh-dialog-body", children: [
              "Session ",
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("strong", { children: state.displayTitle || "Untitled" }),
              " was not archived because distillation encountered an error:"
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "lh-dialog-warn", children: [
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(import_dsh_client_ui_primitives3.IconWarningOutlineRegular, { size: 14 }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { children: state.error || "Unknown error" })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "lh-dialog-actions", children: [
              state.onArchiveAnyway && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
                "button",
                {
                  type: "button",
                  className: "lh-btn-primary",
                  disabled: archivingFallback,
                  onClick: async () => {
                    setArchivingFallback(true);
                    try {
                      await state.onArchiveAnyway?.();
                    } finally {
                      close();
                    }
                  },
                  children: archivingFallback ? "Archiving\u2026" : "Archive anyway"
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
                "button",
                {
                  type: "button",
                  className: "lh-btn-secondary",
                  disabled: archivingFallback,
                  onClick: close,
                  children: "Close"
                }
              )
            ] })
          ] })
        }
      ),
      document.body
    );
  }
  const res = state.result;
  return (0, import_react_dom3.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
      "div",
      {
        className: "lh-modal-backdrop",
        role: "presentation",
        onMouseDown: (e) => {
          if (e.target === e.currentTarget) close();
        },
        children: /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "lh-dialog-card", role: "dialog", "aria-modal": "true", children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "lh-dialog-head", children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(BrainOutlineIcon, { size: 18 }),
            /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("h3", { className: "lh-dialog-title", children: "Session distilled to Vault" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "lh-dialog-body", children: [
            /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("p", { style: { marginTop: 0 }, children: [
              "Saved summary and archived ",
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("strong", { children: state.displayTitle || "session" }),
              res?.commitHash ? ` (commit ${res.commitHash})` : "",
              ":"
            ] }),
            res && /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("ul", { className: "lh-distill-result-list", children: [
              /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("li", { children: [
                "Summary note:",
                " ",
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
                  "button",
                  {
                    type: "button",
                    className: "lh-link-btn",
                    onClick: () => {
                      navigateVaultPanel("notes", res.summaryNotePath);
                      close();
                    },
                    children: res.summaryNotePath
                  }
                )
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("li", { children: [
                "Memory facts: ",
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("strong", { children: res.memoryPaths.length }),
                res.memoryPaths.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("span", { children: [
                  " (",
                  res.memoryPaths.map((mp, idx) => /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("span", { children: [
                    idx > 0 ? ", " : "",
                    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
                      "button",
                      {
                        type: "button",
                        className: "lh-link-btn",
                        onClick: () => {
                          navigateVaultPanel("notes", mp);
                          close();
                        },
                        children: mp
                      }
                    )
                  ] }, mp)),
                  ")"
                ] })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("li", { children: [
                "Profile proposals: ",
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("strong", { children: res.proposalIds.length }),
                res.proposalIds.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("span", { children: [
                  " \u2014 ",
                  /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
                    "button",
                    {
                      type: "button",
                      className: "lh-link-btn",
                      onClick: () => {
                        navigateVaultPanel("memory");
                        close();
                      },
                      children: "review in Memory tab"
                    }
                  )
                ] })
              ] }),
              res.projectStatusPath && /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("li", { children: [
                "Updated project status:",
                " ",
                /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
                  "button",
                  {
                    type: "button",
                    className: "lh-link-btn",
                    onClick: () => {
                      navigateVaultPanel("notes", res.projectStatusPath);
                      close();
                    },
                    children: res.projectStatusPath
                  }
                )
              ] })
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "lh-dialog-actions", children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { type: "button", className: "lh-btn-primary", onClick: close, children: "Done" }) })
        ] })
      }
    ),
    document.body
  );
}

// packages/llms-harness-ui/src/client/NoModelGuard.tsx
var import_react7 = require("react");
var import_dsh_client_ui_primitives4 = require("@deepseek-ai/dsh-client-ui-primitives");
var import_jsx_runtime7 = require("react/jsx-runtime");
function NoModelGuard({ sessionId, directory }) {
  const engine = useEngineState();
  const pulse = (0, import_react7.useSyncExternalStore)(
    noModelNoticePulseStore.subscribe,
    noModelNoticePulseStore.getSnapshot
  );
  const dirSnap = (0, import_react7.useSyncExternalStore)(
    (fn) => directory ? directory.subscribe(fn) : () => {
    },
    () => directory ? directory.getSnapshot() : { current: null }
  );
  const anchorRef = (0, import_react7.useRef)(null);
  const [triggered, setTriggered] = (0, import_react7.useState)(false);
  const [detailsOpen, setDetailsOpen] = (0, import_react7.useState)(false);
  const [retrying, setRetrying] = (0, import_react7.useState)(false);
  const selectedEntry = resolveModelEntry(dirSnap.current?.model);
  const loadedEntry = resolveModelEntry(engine.modelId ?? engine.routerName);
  const isEngineReadyForSession = !engine.port1234Error && engine.status === "ready" && Boolean(engine.routerName) && (!selectedEntry || engine.routerName === selectedEntry.routerName);
  (0, import_react7.useEffect)(() => {
    if (isEngineReadyForSession || engine.status === "loading") {
      setTriggered(false);
      setDetailsOpen(false);
    }
  }, [isEngineReadyForSession, engine.status]);
  (0, import_react7.useEffect)(() => {
    if (pulse && pulse.sessionId === sessionId && !isEngineReadyForSession) {
      setTriggered(true);
    }
  }, [pulse, sessionId, isEngineReadyForSession]);
  (0, import_react7.useEffect)(() => {
    if (isEngineReadyForSession) return;
    const card = anchorRef.current?.closest("[data-composer-card]");
    if (!card) return;
    const getEditorText = () => {
      const editor = card.querySelector('[contenteditable="true"]');
      return (editor?.textContent ?? "").trim();
    };
    const onKeyDown = (e) => {
      if (e.key !== "Enter" || e.shiftKey || e.altKey || e.isComposing) return;
      if (document.querySelector('[role="listbox"], [role="menu"]')) return;
      const target = e.target;
      if (!target || !target.closest('[contenteditable="true"]')) return;
      if (!getEditorText()) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      setTriggered(true);
    };
    const onClick = (e) => {
      const target = e.target;
      const btn = target?.closest("button");
      if (!btn || btn.disabled) return;
      if (btn.closest("[data-lh-guard-banner]") || btn.closest(".lh-composer-right-cluster")) return;
      const aria = (btn.getAttribute("aria-label") ?? btn.getAttribute("title") ?? "").toLowerCase();
      const isSendBtn = aria.includes("send") || aria.includes("queue") || aria.includes("steer") || aria.includes("submit") || aria.includes("\u53D1\u9001") || btn.matches('[data-send-button], [class*="sendButton"], [class*="primaryAction"]');
      if (!isSendBtn) return;
      if (aria.includes("stop") || aria.includes("cancel") || aria.includes("\u505C\u6B62")) return;
      if (!getEditorText()) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      setTriggered(true);
    };
    card.addEventListener("keydown", onKeyDown, true);
    card.addEventListener("click", onClick, true);
    return () => {
      card.removeEventListener("keydown", onKeyDown, true);
      card.removeEventListener("click", onClick, true);
    };
  }, [isEngineReadyForSession]);
  const shouldShow = !isEngineReadyForSession && engine.status !== "loading" && (Boolean(engine.port1234Error) || triggered);
  if (!shouldShow) {
    return /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { ref: anchorRef, style: { display: "none" } });
  }
  let message = "No model loaded. Pick one from the model selector.";
  let tone = "warn";
  let showDetailsBtn = false;
  let showPortRetry = false;
  if (engine.port1234Error) {
    message = engine.port1234Error;
    tone = "error";
    showPortRetry = true;
  } else if (engine.status === "loading") {
    const secs = Math.max(0, Math.round((engine.elapsedMs ?? 0) / 1e3));
    const name2 = loadedEntry?.displayName ?? engine.routerName ?? "Model";
    message = `${name2} is loading\u2026 ${secs}s`;
    tone = "info";
  } else if (engine.status === "engine_down" || engine.status === "error") {
    message = "Engine isn't running.";
    tone = "error";
    showDetailsBtn = true;
  } else if (engine.status === "ready" && selectedEntry && loadedEntry && selectedEntry.routerName !== loadedEntry.routerName) {
    message = `${selectedEntry.displayName} isn't loaded (${loadedEntry.displayName} is). Pick it from the model selector.`;
    tone = "warn";
  }
  const handleRetryProxy = async () => {
    setRetrying(true);
    try {
      await harnessBridge.retryProxy();
    } finally {
      setRetrying(false);
    }
  };
  const handleRetryEngine = async () => {
    setRetrying(true);
    try {
      await harnessBridge.retryEngine();
    } finally {
      setRetrying(false);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
    "div",
    {
      ref: anchorRef,
      className: `lh-guard-banner lh-guard-${tone}`,
      "data-lh-guard-banner": "",
      role: "status",
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "lh-guard-row", children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: "lh-guard-icon", children: engine.status === "loading" ? /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: "lh-state-spinner", "aria-hidden": "true" }) : /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_dsh_client_ui_primitives4.IconWarningOutlineRegular, { size: 14 }) }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: "lh-guard-text", children: message }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "lh-guard-actions", children: [
            showPortRetry && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
              "button",
              {
                type: "button",
                className: "lh-mini-chip",
                disabled: retrying,
                onClick: () => {
                  void handleRetryProxy();
                },
                children: retrying ? "Retrying\u2026" : "Retry"
              }
            ),
            showDetailsBtn && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(import_jsx_runtime7.Fragment, { children: [
              /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
                "button",
                {
                  type: "button",
                  className: "lh-mini-chip",
                  onClick: () => setDetailsOpen((v) => !v),
                  children: detailsOpen ? "Hide" : "Details"
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
                "button",
                {
                  type: "button",
                  className: "lh-mini-chip",
                  disabled: retrying,
                  onClick: () => {
                    void handleRetryEngine();
                  },
                  children: retrying ? "Starting\u2026" : "Retry"
                }
              )
            ] }),
            triggered && !engine.port1234Error && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
              "button",
              {
                type: "button",
                className: "lh-chip-x",
                "aria-label": "Dismiss",
                onClick: () => setTriggered(false),
                children: "\xD7"
              }
            )
          ] })
        ] }),
        detailsOpen && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "lh-guard-details lh-mono", children: [
          engine.error && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "lh-guard-err-line", children: engine.error }),
          engine.logTail && engine.logTail.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("pre", { className: "lh-log-pre", children: engine.logTail.slice(-12).join("\n") })
        ] })
      ]
    }
  );
}

// packages/llms-harness-ui/src/client/RetryAction.tsx
var import_react8 = require("react");
var import_jsx_runtime8 = require("react/jsx-runtime");
var retryCacheStore = new SimpleStore({});
function refreshRetryInspection(sessionId) {
  if (!sessionId) return;
  const current = retryCacheStore.getSnapshot()[sessionId];
  if (current?.inflight) return;
  retryCacheStore.set((prev) => ({
    ...prev,
    [sessionId]: { inspection: prev[sessionId]?.inspection ?? null, inflight: true }
  }));
  void harnessBridge.inspectRetry(sessionId).then((inspection) => {
    retryCacheStore.set((prev) => ({
      ...prev,
      [sessionId]: { inspection, inflight: false }
    }));
  }).catch(() => {
    retryCacheStore.set((prev) => ({
      ...prev,
      [sessionId]: { inspection: prev[sessionId]?.inspection ?? null, inflight: false }
    }));
  });
}
function useSessionRetryInspection(sessionId, isRunning) {
  const map = (0, import_react8.useSyncExternalStore)(retryCacheStore.subscribe, retryCacheStore.getSnapshot);
  (0, import_react8.useEffect)(() => {
    if (!sessionId || isRunning) return;
    refreshRetryInspection(sessionId);
    const t = setTimeout(() => refreshRetryInspection(sessionId), 450);
    return () => clearTimeout(t);
  }, [sessionId, isRunning]);
  return map[sessionId]?.inspection ?? null;
}
function RetryGlyph({ size = 14 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("svg", { width: size, height: size, viewBox: "0 0 16 16", fill: "none", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
    "path",
    {
      d: "M13.2 8A5.2 5.2 0 1 1 11.4 4.1M11.6 1.8v2.7H8.9",
      stroke: "currentColor",
      strokeWidth: "1.5",
      strokeLinecap: "round",
      strokeLinejoin: "round"
    }
  ) });
}
function AssistantRetryAction({
  messageId,
  sessionId,
  runningState,
  onRetry
}) {
  const isRunning = (0, import_react8.useSyncExternalStore)(runningState.subscribe, runningState.getSnapshot);
  const inspection = useSessionRetryInspection(sessionId, isRunning);
  const [busy, setBusy] = (0, import_react8.useState)(false);
  if (isRunning || !messageId || !inspection?.canRetry) return null;
  if (inspection.lastAssistantMessageId !== messageId) return null;
  const handleClick = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onRetry();
    } finally {
      setBusy(false);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(
    "button",
    {
      type: "button",
      className: "lh-retry-icon-btn",
      "aria-label": "Retry latest turn",
      title: "Retry (replaces this attempt)",
      disabled: busy,
      onClick: () => {
        void handleClick();
      },
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(RetryGlyph, { size: 14 }),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { children: busy ? "Retrying\u2026" : "Retry" })
      ]
    }
  );
}
function FailedTurnRetryAction({
  turn,
  sessionId,
  runningState,
  onRetry
}) {
  const turnNum = typeof turn === "number" ? turn : turn?.turn;
  const isRunning = (0, import_react8.useSyncExternalStore)(runningState.subscribe, runningState.getSnapshot);
  const inspection = useSessionRetryInspection(sessionId, isRunning);
  const [busy, setBusy] = (0, import_react8.useState)(false);
  if (isRunning || turnNum === void 0 || !inspection?.canRetry) return null;
  if (!inspection.failedWithoutAssistant || inspection.latestTurn !== turnNum) return null;
  const handleClick = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onRetry();
    } finally {
      setBusy(false);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "lh-retry-tail-wrap", children: /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(
    "button",
    {
      type: "button",
      className: "lh-retry-tail-btn",
      "aria-label": "Retry failed turn",
      title: "Retry this prompt",
      disabled: busy,
      onClick: () => {
        void handleClick();
      },
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(RetryGlyph, { size: 13 }),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { children: busy ? "Retrying\u2026" : "Retry" })
      ]
    }
  ) });
}

// packages/llms-harness-ui/src/client/TurnMemoryBadge.tsx
var import_react9 = require("react");
var import_jsx_runtime9 = require("react/jsx-runtime");
function GlobeOutlineIcon({ size = 14 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)(
    "svg",
    {
      width: size,
      height: size,
      viewBox: "0 0 16 16",
      fill: "none",
      "aria-hidden": "true",
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("circle", { cx: "8", cy: "8", r: "6.25", stroke: "currentColor", strokeWidth: "1.15" }),
        /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("ellipse", { cx: "8", cy: "8", rx: "2.9", ry: "6.25", stroke: "currentColor", strokeWidth: "1.1" }),
        /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("path", { d: "M2.2 6h11.6M2.2 10h11.6", stroke: "currentColor", strokeWidth: "1.1" })
      ]
    }
  );
}
var turnMemoryCacheStore = new SimpleStore({});
function refreshTurnMemories(sessionId, force = false) {
  if (!sessionId) return;
  const current = turnMemoryCacheStore.getSnapshot()[sessionId];
  if (current?.inflight) return;
  if (!force && current && Date.now() - current.lastFetchedAt < 400) return;
  turnMemoryCacheStore.set((prev) => ({
    ...prev,
    [sessionId]: {
      turns: prev[sessionId]?.turns ?? {},
      sourcesByTurn: prev[sessionId]?.sourcesByTurn ?? {},
      inflight: true,
      lastFetchedAt: prev[sessionId]?.lastFetchedAt ?? 0
    }
  }));
  void harnessBridge.inspectTurnMemories(sessionId).then((res) => {
    turnMemoryCacheStore.set((prev) => ({
      ...prev,
      [sessionId]: {
        turns: res?.turns ?? {},
        sourcesByTurn: res?.sourcesByTurn ?? {},
        inflight: false,
        lastFetchedAt: Date.now()
      }
    }));
  }).catch(() => {
    turnMemoryCacheStore.set((prev) => ({
      ...prev,
      [sessionId]: {
        turns: prev[sessionId]?.turns ?? {},
        sourcesByTurn: prev[sessionId]?.sourcesByTurn ?? {},
        inflight: false,
        lastFetchedAt: Date.now()
      }
    }));
  });
}
function useTurnActivity(sessionId, turn, isRunning) {
  const cacheMap = (0, import_react9.useSyncExternalStore)(
    turnMemoryCacheStore.subscribe,
    turnMemoryCacheStore.getSnapshot
  );
  const vaultVersion = (0, import_react9.useSyncExternalStore)(
    vaultSyncVersionStore.subscribe,
    vaultSyncVersionStore.getSnapshot
  );
  (0, import_react9.useEffect)(() => {
    if (!sessionId) return;
    refreshTurnMemories(sessionId, true);
    if (!isRunning) {
      const t = setTimeout(() => refreshTurnMemories(sessionId, true), 450);
      return () => clearTimeout(t);
    }
  }, [sessionId, isRunning, vaultVersion]);
  if (turn === void 0) return { memories: [], sources: [] };
  const key = String(turn);
  return {
    memories: cacheMap[sessionId]?.turns?.[key] ?? [],
    sources: cacheMap[sessionId]?.sourcesByTurn?.[key] ?? []
  };
}
function buildMemoryHeadline(entries) {
  if (entries.length === 1) {
    const e = entries[0];
    if (e.mode === "create") return "Added 1 memory";
    if (e.mode === "replace_section") return "Fixed 1 memory";
    return "Updated 1 memory";
  }
  const allCreate = entries.every((e) => e.mode === "create");
  const allFix = entries.every((e) => e.mode === "replace_section");
  const allAppend = entries.every((e) => e.mode === "append");
  if (allCreate) return `Added ${entries.length} memories`;
  if (allFix) return `Fixed ${entries.length} memories`;
  if (allAppend) return `Updated ${entries.length} memories`;
  return `Saved ${entries.length} memories`;
}
function buildSourceHeadline(sources) {
  return sources.length === 1 ? "Explored 1 source" : `Explored ${sources.length} sources`;
}
function resolveTurnNumber(turn) {
  if (typeof turn === "number" && Number.isFinite(turn)) return turn;
  if (typeof turn === "object" && turn !== null && typeof turn.turn === "number" && Number.isFinite(turn.turn)) {
    return turn.turn;
  }
  return void 0;
}
function TurnMemoryBadge({
  turn,
  sessionId,
  runningState
}) {
  const turnNum = resolveTurnNumber(turn);
  const isRunning = (0, import_react9.useSyncExternalStore)(runningState.subscribe, runningState.getSnapshot);
  const { memories, sources } = useTurnActivity(sessionId, turnNum, isRunning);
  if (memories.length === 0 && sources.length === 0) return null;
  return /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("div", { className: "lh-turn-memory-wrap", "data-turn-memory": turnNum, children: /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "lh-turn-meta-row", children: [
    sources.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("span", { className: "lh-turn-meta-item", children: [
      /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: "lh-turn-meta-icon", children: /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(GlobeOutlineIcon, { size: 14 }) }),
      /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("span", { className: "lh-turn-meta-label", children: [
        buildSourceHeadline(sources),
        memories.length > 0 ? "," : ""
      ] })
    ] }),
    memories.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("span", { className: "lh-turn-meta-item", children: [
      /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: "lh-turn-meta-icon", children: /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(BrainOutlineIcon, { size: 14 }) }),
      /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: "lh-turn-meta-label", children: buildMemoryHeadline(memories) })
    ] })
  ] }) });
}

// packages/llms-harness-ui/src/client/favicon.ts
var FAVICON_DOT_LIGHT = "#a1a1aa";
var FAVICON_DOT_DARK = "#4b5058";
var BLINK_INTERVAL_MS = 850;
function buildFaviconSvg(dotColor) {
  if (!dotColor) {
    return [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" fill="none">',
      '<path d="M19 20 L7 32 L19 44" stroke="#ffffff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>',
      '<path d="M38 14 L26 50" stroke="#ffffff" stroke-width="7" stroke-linecap="round"/>',
      '<path d="M45 20 L57 32 L45 44" stroke="#ffffff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>',
      "</svg>"
    ].join("");
  }
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" fill="none">',
    "<defs>",
    '<mask id="lh-fav-cut">',
    '<rect width="64" height="64" fill="#ffffff"/>',
    '<circle cx="51" cy="51" r="14" fill="#000000"/>',
    "</mask>",
    "</defs>",
    '<g mask="url(#lh-fav-cut)">',
    '<path d="M19 20 L7 32 L19 44" stroke="#ffffff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>',
    '<path d="M38 14 L26 50" stroke="#ffffff" stroke-width="7" stroke-linecap="round"/>',
    '<path d="M45 20 L57 32 L45 44" stroke="#ffffff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>',
    "</g>",
    `<circle cx="51" cy="51" r="10.5" fill="${dotColor}"/>`,
    "</svg>"
  ].join("");
}
function buildFaviconSvgDataUri(dotColor) {
  return `data:image/svg+xml,${encodeURIComponent(buildFaviconSvg(dotColor))}`;
}
function rasterizeSvgToPng(svgDataUri) {
  if (typeof document === "undefined" || typeof Image === "undefined") {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 64;
        canvas.height = 64;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.clearRect(0, 0, 64, 64);
        ctx.drawImage(img, 0, 0, 64, 64);
        resolve(canvas.toDataURL("image/png"));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = svgDataUri;
  });
}
var NOOP_CONTROLLER = {
  setWorking: () => {
  },
  dispose: () => {
  }
};
var activeController = null;
function mountDynamicFavicon() {
  if (typeof document === "undefined") return NOOP_CONTROLLER;
  activeController?.dispose();
  const head = document.head;
  if (!head) return NOOP_CONTROLLER;
  const originalLinks = Array.from(
    head.querySelectorAll('link[rel~="icon"]:not([data-lh-favicon])')
  ).map((el) => ({
    el,
    parent: el.parentNode,
    nextSibling: el.nextSibling
  }));
  for (const item of originalLinks) {
    item.el.remove();
  }
  const idleSvgUri = buildFaviconSvgDataUri();
  const lightSvgUri = buildFaviconSvgDataUri(FAVICON_DOT_LIGHT);
  const darkSvgUri = buildFaviconSvgDataUri(FAVICON_DOT_DARK);
  let idleFrame = { href: idleSvgUri, type: "image/svg+xml" };
  let lightFrame = { href: lightSvgUri, type: "image/svg+xml" };
  let darkFrame = { href: darkSvgUri, type: "image/svg+xml" };
  const linkEl = document.createElement("link");
  linkEl.rel = "icon";
  linkEl.dataset.lhFavicon = "true";
  linkEl.type = idleFrame.type;
  linkEl.href = idleFrame.href;
  head.appendChild(linkEl);
  let disposed = false;
  let working = false;
  let blinkLight = true;
  let blinkTimer = null;
  const applyFrame = () => {
    if (disposed) return;
    const frame = working ? blinkLight ? lightFrame : darkFrame : idleFrame;
    if (linkEl.type !== frame.type) linkEl.type = frame.type;
    if (linkEl.href !== frame.href) linkEl.href = frame.href;
  };
  void Promise.all([
    rasterizeSvgToPng(idleSvgUri),
    rasterizeSvgToPng(lightSvgUri),
    rasterizeSvgToPng(darkSvgUri)
  ]).then(([idlePng, lightPng, darkPng]) => {
    if (disposed) return;
    if (idlePng) idleFrame = { href: idlePng, type: "image/png" };
    if (lightPng) lightFrame = { href: lightPng, type: "image/png" };
    if (darkPng) darkFrame = { href: darkPng, type: "image/png" };
    applyFrame();
  });
  const setWorking = (nextWorking) => {
    if (disposed || nextWorking === working) return;
    working = nextWorking;
    if (blinkTimer) {
      clearInterval(blinkTimer);
      blinkTimer = null;
    }
    if (working) {
      blinkLight = true;
      applyFrame();
      blinkTimer = setInterval(() => {
        blinkLight = !blinkLight;
        applyFrame();
      }, BLINK_INTERVAL_MS);
    } else {
      blinkLight = true;
      applyFrame();
    }
  };
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    if (blinkTimer) {
      clearInterval(blinkTimer);
      blinkTimer = null;
    }
    linkEl.remove();
    for (const item of originalLinks) {
      if (item.parent) {
        if (item.nextSibling && item.nextSibling.parentNode === item.parent) {
          item.parent.insertBefore(item.el, item.nextSibling);
        } else {
          item.parent.appendChild(item.el);
        }
      }
    }
    if (activeController === controller) {
      activeController = null;
    }
  };
  const controller = { setWorking, dispose };
  activeController = controller;
  return controller;
}

// packages/llms-harness-ui/src/client/styles.ts
var STYLE_ID = "llms-harness-ui/styles.css";
var CSS_TEXT = `
/* \u2500\u2500 Registered Animatable Color Properties for Smooth 0.5s Theme Swapping \u2500\u2500 */
@property --lh-accent { syntax: '<color>'; inherits: true; initial-value: #8b5cf6; }
@property --lh-accent-strong { syntax: '<color>'; inherits: true; initial-value: #7c3aed; }
@property --lh-accent-soft { syntax: '<color>'; inherits: true; initial-value: #a78bfa; }
@property --lh-accent-pale { syntax: '<color>'; inherits: true; initial-value: #ddd6fe; }
@property --lh-accent-tint { syntax: '<color>'; inherits: true; initial-value: rgba(139, 92, 246, 0.14); }
@property --lh-accent-border { syntax: '<color>'; inherits: true; initial-value: rgba(167, 139, 250, 0.34); }
@property --lh-eff-start { syntax: '<color>'; inherits: true; initial-value: #6d28d9; }
@property --lh-eff-mid { syntax: '<color>'; inherits: true; initial-value: #8b5cf6; }
@property --lh-eff-end { syntax: '<color>'; inherits: true; initial-value: #c084fc; }
@property --dsw-static-deepseek-400 { syntax: '<color>'; inherits: true; initial-value: rgb(167, 139, 250); }
@property --dsw-static-deepseek-450 { syntax: '<color>'; inherits: true; initial-value: rgb(147, 112, 248); }
@property --dsw-static-deepseek-500 { syntax: '<color>'; inherits: true; initial-value: rgb(139, 92, 246); }
@property --dsw-static-deepseek-600 { syntax: '<color>'; inherits: true; initial-value: rgb(124, 58, 237); }
@property --dsw-static-blue-400 { syntax: '<color>'; inherits: true; initial-value: rgb(167, 139, 250); }
@property --dsw-static-blue-450 { syntax: '<color>'; inherits: true; initial-value: rgb(147, 112, 248); }
@property --dsw-static-blue-500 { syntax: '<color>'; inherits: true; initial-value: rgb(139, 92, 246); }
@property --dsw-static-blue-600 { syntax: '<color>'; inherits: true; initial-value: rgb(124, 58, 237); }
@property --dsw-alias-state-business-primary { syntax: '<color>'; inherits: true; initial-value: #8b5cf6; }
@property --dsw-alias-link { syntax: '<color>'; inherits: true; initial-value: #a78bfa; }
@property --dsw-alias-trajectory-accent { syntax: '<color>'; inherits: true; initial-value: #8b5cf6; }
@property --dsw-focus-ring-color { syntax: '<color>'; inherits: true; initial-value: #8b5cf6; }

html[data-lh-theme],
html[data-lh-theme] body,
html[data-lh-theme] body[data-ds-dark-theme] {
  --lh-effort-gradient: linear-gradient(90deg, var(--lh-eff-start) 0%, var(--lh-eff-mid) 52%, var(--lh-eff-end) 100%);
  transition:
    --lh-accent 0.5s ease,
    --lh-accent-strong 0.5s ease,
    --lh-accent-soft 0.5s ease,
    --lh-accent-pale 0.5s ease,
    --lh-accent-tint 0.5s ease,
    --lh-accent-border 0.5s ease,
    --lh-eff-start 0.5s ease,
    --lh-eff-mid 0.5s ease,
    --lh-eff-end 0.5s ease,
    --dsw-static-deepseek-400 0.5s ease,
    --dsw-static-deepseek-450 0.5s ease,
    --dsw-static-deepseek-500 0.5s ease,
    --dsw-static-deepseek-600 0.5s ease,
    --dsw-static-blue-400 0.5s ease,
    --dsw-static-blue-450 0.5s ease,
    --dsw-static-blue-500 0.5s ease,
    --dsw-static-blue-600 0.5s ease,
    --dsw-alias-state-business-primary 0.5s ease,
    --dsw-alias-link 0.5s ease,
    --dsw-alias-trajectory-accent 0.5s ease,
    --dsw-focus-ring-color 0.5s ease;
}

/* \u2500\u2500 Dynamic App-Wide Accent Theme (Purple for Qwen, Blue for Gemma) \u2500\u2500\u2500\u2500\u2500\u2500 */
html[data-lh-theme="purple"],
html[data-lh-theme="purple"] body,
html[data-lh-theme="purple"] body[data-ds-dark-theme] {
  --lh-accent: #8b5cf6;
  --lh-accent-strong: #7c3aed;
  --lh-accent-soft: #a78bfa;
  --lh-accent-pale: #ddd6fe;
  --lh-accent-tint: rgba(139, 92, 246, 0.14);
  --lh-accent-border: rgba(167, 139, 250, 0.34);
  --lh-eff-start: #6d28d9;
  --lh-eff-mid: #8b5cf6;
  --lh-eff-end: #c084fc;

  --dsw-static-deepseek-50: rgb(245, 243, 255);
  --dsw-static-deepseek-100: rgb(237, 233, 254);
  --dsw-static-deepseek-200: rgb(221, 214, 254);
  --dsw-static-deepseek-300: rgb(196, 181, 253);
  --dsw-static-deepseek-400: rgb(167, 139, 250);
  --dsw-static-deepseek-450: rgb(147, 112, 248);
  --dsw-static-deepseek-500: rgb(139, 92, 246);
  --dsw-static-deepseek-600: rgb(124, 58, 237);
  --dsw-static-deepseek-800: rgb(76, 48, 128);
  --dsw-static-deepseek-900: rgb(52, 36, 84);

  --dsw-static-blue-100: rgb(237, 233, 254);
  --dsw-static-blue-300: rgb(196, 181, 253);
  --dsw-static-blue-400: rgb(167, 139, 250);
  --dsw-static-blue-450: rgb(147, 112, 248);
  --dsw-static-blue-500: rgb(139, 92, 246);
  --dsw-static-blue-600: rgb(124, 58, 237);

  --dsw-alias-state-business-primary: #8b5cf6;
  --dsw-alias-link: #a78bfa;
  --dsw-alias-trajectory-accent: #8b5cf6;
  --dsw-focus-ring-color: #8b5cf6;
}

html[data-lh-theme="blue"],
html[data-lh-theme="blue"] body,
html[data-lh-theme="blue"] body[data-ds-dark-theme] {
  --lh-accent: #3b82f6;
  --lh-accent-strong: #2563eb;
  --lh-accent-soft: #60a5fa;
  --lh-accent-pale: #bae6fd;
  --lh-accent-tint: rgba(59, 130, 246, 0.14);
  --lh-accent-border: rgba(96, 165, 250, 0.34);
  --lh-eff-start: #2563eb;
  --lh-eff-mid: #3b82f6;
  --lh-eff-end: #7cc4ff;

  --dsw-static-deepseek-50: rgb(239, 246, 255);
  --dsw-static-deepseek-100: rgb(219, 234, 254);
  --dsw-static-deepseek-200: rgb(191, 219, 254);
  --dsw-static-deepseek-300: rgb(147, 197, 253);
  --dsw-static-deepseek-400: rgb(96, 165, 250);
  --dsw-static-deepseek-450: rgb(77, 147, 248);
  --dsw-static-deepseek-500: rgb(59, 130, 246);
  --dsw-static-deepseek-600: rgb(37, 99, 235);
  --dsw-static-deepseek-800: rgb(30, 64, 175);
  --dsw-static-deepseek-900: rgb(30, 58, 138);

  --dsw-static-blue-100: rgb(219, 234, 254);
  --dsw-static-blue-300: rgb(147, 197, 253);
  --dsw-static-blue-400: rgb(96, 165, 250);
  --dsw-static-blue-450: rgb(77, 147, 248);
  --dsw-static-blue-500: rgb(59, 130, 246);
  --dsw-static-blue-600: rgb(37, 99, 235);

  --dsw-alias-state-business-primary: #3b82f6;
  --dsw-alias-link: #60a5fa;
  --dsw-alias-trajectory-accent: #3b82f6;
  --dsw-focus-ring-color: #3b82f6;
}

/* \u2500\u2500 Deeper Obsidian / Black Surface Theme (backgrounds only, highlights untouched) \u2500\u2500 */
body[data-ds-dark-theme],
html[data-lh-theme] body[data-ds-dark-theme],
body:not([data-ds-light-theme]) {
  --dsw-static-neutral-bluish-950: rgb(6, 6, 8) !important;
  --dsw-static-neutral-bluish-900: rgb(4, 4, 6) !important;
  --dsw-static-neutral-bluish-875: rgb(11, 11, 15) !important;
  --dsw-static-neutral-bluish-850: rgb(15, 15, 20) !important;
  --dsw-static-neutral-bluish-800: rgb(22, 22, 29) !important;
  --dsw-static-neutral-bluish-750: rgb(30, 30, 39) !important;

  --dsw-alias-bg-base: #060608 !important;
  --dsw-alias-bg-document-preview: #060608 !important;
  --dsw-specific-sidebar-fill: #030305 !important;
  --dsw-alias-bg-layer-1: #0b0b0f !important;
  --dsw-alias-bg-layer-2: #0f0f14 !important;
  --dsw-alias-bg-layer-3: #16161d !important;
  --dsw-alias-bg-l1: #0b0b0f !important;
  --dsw-alias-bg-l2: #0f0f14 !important;
  --dsw-alias-bg-module-platform: #121218 !important;
  --dsw-specific-input-major: #0f0f14 !important;
  --dsw-specific-bubble: #101016 !important;
  --dsw-specific-selector: #15151c !important;
  --dsw-specific-sidebar-nav-item-active-accent: #13131a !important;
  --dsw-specific-sidebar-nav-item-active: #171720 !important;
  --dsw-menu-surface-fill: rgba(12, 12, 17, 0.98) !important;
  --dsw-alias-menu-group-header-fill: rgba(12, 12, 17, 0.99) !important;
  --dsw-specific-menu: rgba(12, 12, 17, 0.98) !important;
  --dsw-alias-card-fill: #0d0d12 !important;
  --dsw-alias-card-fill-hover: #13131a !important;
  --dsw-alias-markdown-code-block: #09090c !important;
  --dsw-alias-markdown-code-block-banner: #0d0d12 !important;
}

/* \u2500\u2500 Static Bottom-Arc Gradient on New Session Page (0.5s Purple <-> Blue Fade) \u2500\u2500 */
[data-conversation-content]:has(.lh-hero-lockup) {
  position: relative;
  overflow: hidden;
  isolation: isolate;
}

[data-conversation-content]:has(.lh-hero-lockup) > * {
  position: relative;
  z-index: 1;
}

[data-conversation-content]:has(.lh-hero-lockup)::before,
[data-conversation-content]:has(.lh-hero-lockup)::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  transition: opacity 0.5s ease;
}

/* Purple (Qwen) static bottom-bowl gradient */
[data-conversation-content]:has(.lh-hero-lockup)::before {
  opacity: 1;
  background:
    radial-gradient(ellipse 68% 58% at 0% 102%, rgba(124, 58, 237, 0.36) 0%, rgba(109, 40, 217, 0.14) 45%, transparent 74%),
    radial-gradient(ellipse 68% 58% at 100% 102%, rgba(124, 58, 237, 0.36) 0%, rgba(109, 40, 217, 0.14) 45%, transparent 74%),
    linear-gradient(to top, rgba(98, 90, 230, 0.24) 0%, rgba(124, 58, 237, 0.08) 12%, transparent 28%);
}

/* Blue (Gemma) static bottom-bowl gradient */
[data-conversation-content]:has(.lh-hero-lockup)::after {
  opacity: 0;
  background:
    radial-gradient(ellipse 68% 58% at 0% 102%, rgba(37, 99, 235, 0.36) 0%, rgba(29, 78, 216, 0.14) 45%, transparent 74%),
    radial-gradient(ellipse 68% 58% at 100% 102%, rgba(37, 99, 235, 0.36) 0%, rgba(29, 78, 216, 0.14) 45%, transparent 74%),
    linear-gradient(to top, rgba(37, 99, 235, 0.24) 0%, rgba(59, 130, 246, 0.08) 12%, transparent 28%);
}

html[data-lh-theme="blue"] [data-conversation-content]:has(.lh-hero-lockup)::before {
  opacity: 0;
}

html[data-lh-theme="blue"] [data-conversation-content]:has(.lh-hero-lockup)::after {
  opacity: 1;
}

/* \u2500\u2500 Typography helpers \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 */
.lh-mono {
  font-family: var(--ds-font-family-code, 'JetBrains Mono', 'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace);
  font-variant-numeric: tabular-nums;
}

.lh-muted {
  color: var(--dsw-alias-label-tertiary);
}

/* \u2500\u2500 Exact LLMs Harness SVG Banner (Hero & Sidebar) \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 */
.lh-brand-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.lh-brand-icon-stack {
  position: relative;
  display: inline-flex;
  width: 30px;
  height: 30px;
}

.lh-brand-icon-layer {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
}

.lh-brand-icon-overlay {
  position: absolute;
  inset: 0;
}

.lh-harness-logo-stack {
  position: relative;
  display: inline-block;
  line-height: 0;
}

.lh-harness-svg-overlay {
  position: absolute;
  inset: 0;
}

.lh-theme-fade-layer {
  transition: opacity 0.5s ease !important;
}

.lh-harness-svg-hero {
  display: block;
  width: clamp(460px, 64vw, 680px);
  max-width: 94vw;
  height: auto;
  user-select: none;
  pointer-events: none;
}

.lh-harness-svg-sidebar {
  display: block;
  height: 27px;
  width: auto;
  max-width: 176px;
  user-select: none;
  pointer-events: none;
}

/* Unclamp DSH's 24px sidebar header brand height so the 30px icon + 27px wordmark fit cleanly */
[class*="brandIdentity"]:has(.lh-brand-mark),
[class*="brandName"]:has(.lh-harness-svg-sidebar) {
  height: 34px !important;
  gap: 7px !important;
}

.lh-hero-lockup {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  animation: none !important;
  transform: none !important;
}

/* Disable DSH's default whale hover-tilt animation on the hero & sidebar brand */
[class*="fishHitbox"],
[class*="fishHitbox"]:hover,
[class*="fishHitbox"] *,
[class*="fishHitbox"]:hover *,
.lh-hero-lockup,
.lh-hero-lockup:hover,
.lh-brand-mark,
.lh-brand-mark:hover {
  animation: none !important;
  transform: none !important;
}

/* Hide the generic fallback headline + "Preview" chip next to our SVG banner */
[class*="headline"]:has(.lh-hero-lockup) > [class*="titleGroup"],
:has(> .lh-hero-lockup) + span {
  display: none;
}

/* Hide old top-row Mode selector next to workspace chip */
[data-slot="conversation.hero.agentPreset"] {
  display: none !important;
}

/* \u2500\u2500 Bottom-Right Composer Cluster: Mode Selector + Model Selector \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 */
.lh-composer-right-cluster {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.lh-mode-root {
  position: relative;
  min-width: 0;
  display: inline-flex;
}

.lh-mode-trigger {
  anchor-name: var(--lh-mode-anchor);
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  height: 28px;
  padding: 0 6px 0 7px;
  border: none;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font-family: inherit;
  font-size: 13px;
  line-height: 20px;
  font-weight: 400;
  cursor: pointer;
  outline: none;
  transition: background 120ms ease, color 120ms ease;
}

.lh-mode-trigger:hover:not(:disabled),
.lh-mode-trigger[aria-expanded='true'] {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}

.lh-mode-icon {
  flex: 0 0 auto;
  color: currentColor;
}

.lh-mode-trigger-name {
  white-space: nowrap;
}

.lh-mode-menu {
  box-sizing: border-box;
  position: fixed;
  position-anchor: var(--lh-mode-anchor);
  top: max(12px, var(--dsh-frame-overlay-top, 12px));
  left: 12px;
  right: anchor(right);
  bottom: calc(anchor(top) + 8px);
  align-self: safe end;
  justify-self: safe end;
  margin: 0;
  z-index: 1150;
  display: flex;
  flex-direction: column;
  width: min(286px, calc(100vw - 24px));
  padding: 5px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(255, 255, 255, 0.08));
  --dsw-elevation-stroke-color: var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-lg, 12px);
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-2, #0f0f14));
  backdrop-filter: blur(18px);
  box-shadow: var(--dsw-elevation-prominent, 0 18px 44px rgba(0, 0, 0, 0.65));
  overflow: hidden;
}

.lh-mode-menu.lh-menu-below {
  top: calc(anchor(bottom) + 14px);
  bottom: 12px;
  align-self: safe start;
}

.lh-mode-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.lh-mode-item {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  padding: 8px 10px;
  border: none;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-primary);
  text-align: left;
  font-family: inherit;
  cursor: pointer;
  transition: background 100ms ease;
}

.lh-mode-item:hover,
.lh-mode-item-selected {
  background: var(--dsw-alias-interactive-bg-hover);
}

.lh-mode-item-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.lh-mode-item-name {
  font-size: 13px;
  font-weight: 600;
  line-height: 18px;
  color: var(--dsw-alias-label-primary);
}

.lh-mode-item-desc {
  font-size: 11.5px;
  line-height: 15px;
  color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary));
  white-space: normal;
}

.lh-mode-item-check {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-top: 2px;
  color: var(--lh-accent-soft);
}

/* \u2500\u2500 Compact Pixelated Model Selector (matching DSH MenuSurface) \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 */
.lh-model-root {
  position: relative;
  min-width: 0;
  display: inline-flex;
}

.lh-model-trigger {
  anchor-name: var(--lh-model-anchor);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  max-width: 350px;
  height: 28px;
  padding: 0 6px 0 7px;
  border: none;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font-family: inherit;
  font-size: 13px;
  line-height: 20px;
  font-weight: 400;
  cursor: pointer;
  outline: none;
  transition: background 120ms ease, color 120ms ease;
}

.lh-model-trigger:hover:not(:disabled),
.lh-model-trigger[aria-expanded='true'] {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}

.lh-model-trigger:disabled {
  opacity: 0.55;
  cursor: default;
}

.lh-model-pixel-icon {
  flex: 0 0 auto;
}

.lh-model-trigger-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lh-model-trigger-effort {
  flex-shrink: 1000;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary));
  font-size: 12px;
}

.lh-model-chevron {
  flex: 0 0 auto;
  color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary));
  transition: transform 120ms ease;
}

.lh-model-chevron-open {
  transform: rotate(180deg);
}

.lh-model-menu {
  box-sizing: border-box;
  position: fixed;
  position-anchor: var(--lh-model-anchor);
  top: max(12px, var(--dsh-frame-overlay-top, 12px));
  left: 12px;
  right: anchor(right);
  bottom: calc(anchor(top) + 8px);
  align-self: safe end;
  justify-self: safe end;
  margin: 0;
  z-index: 1150;
  display: flex;
  flex-direction: column;
  width: min(364px, calc(100vw - 24px));
  max-height: min(410px, calc(100dvh - 96px));
  padding: 5px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(255, 255, 255, 0.08));
  --dsw-elevation-stroke-color: var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-lg, 12px);
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-2, #0f0f14));
  backdrop-filter: blur(18px);
  box-shadow: var(--dsw-elevation-prominent, 0 18px 44px rgba(0, 0, 0, 0.65));
  overflow: hidden;
}

.lh-model-menu.lh-menu-below {
  top: calc(anchor(bottom) + 14px);
  bottom: 12px;
  align-self: safe start;
}

.lh-model-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  overflow-y: auto;
  min-height: 0;
}

.lh-model-row {
  display: flex;
  align-items: center;
  gap: 2px;
  border-radius: var(--dsw-radius-sm, 8px);
  padding-right: 4px;
  transition: background 100ms ease;
}

.lh-model-row:hover {
  background: var(--dsw-alias-interactive-bg-hover);
}

.lh-model-row-selected {
  background: var(--dsw-alias-interactive-bg-hover);
}

.lh-model-row-main {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 6px 4px 6px 8px;
  border: none;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  border-radius: var(--dsw-radius-sm, 8px);
}

.lh-model-row-main:disabled {
  opacity: 0.6;
  cursor: default;
}

.lh-model-row-info {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.lh-model-row-name {
  font-size: 13px;
  line-height: 18px;
  font-weight: 400;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lh-model-row-selected .lh-model-row-name {
  font-weight: 500;
}

.lh-model-row-meta {
  font-size: 11px;
  line-height: 14px;
  color: var(--dsw-alias-label-tertiary);
}

/* Fixed 106px right track: [status text (Loaded / Unloaded)] + [optional Unload] + [Gear]
   Keeps the first letter of "Loaded" and "Unloaded" aligned at the exact same vertical line
   while keeping full 28x28 [Unload] and [Gear] buttons on the right! */
.lh-model-row-right {
  flex: 0 0 106px;
  width: 106px;
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  position: relative;
}

.lh-model-row-actions {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 2px;
  margin-left: auto;
}

.lh-model-gear-btn {
  flex: 0 0 auto;
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  cursor: pointer;
  transition: background 100ms ease, color 100ms ease;
}

.lh-model-gear-btn:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}

.lh-model-unload-btn:hover:not(:disabled) {
  color: #f87171;
}

/* \u2500\u2500 Simple Gradient Pill Effort Slider (matching Screenshot 3) \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 */
.lh-effort-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 4px;
  padding: 8px 10px 8px;
  border-top: 1px solid var(--dsw-alias-border-l1);
}

.lh-effort-head {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--dsw-alias-label-secondary);
}

.lh-effort-title {
  font-size: 12px;
  font-weight: 500;
}

.lh-effort-arrow {
  color: var(--dsw-alias-label-tertiary);
}

.lh-effort-slider-wrap {
  position: relative;
  height: 22px;
  display: flex;
  align-items: center;
}

.lh-effort-track {
  position: relative;
  width: 100%;
  height: 18px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  overflow: visible;
}

.lh-effort-fill {
  position: absolute;
  top: 0;
  left: 0;
  bottom: 0;
  min-width: 18px;
  max-width: 100%;
  border-radius: 999px;
  background: var(--lh-effort-gradient);
  transition: width 120ms ease;
}

.lh-effort-dot {
  position: absolute;
  top: 50%;
  width: 4px;
  height: 4px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.35);
  transform: translate(-50%, -50%);
  pointer-events: none;
}

.lh-effort-dot-active {
  background: rgba(255, 255, 255, 0.72);
}

.lh-effort-thumb {
  position: absolute;
  top: 50%;
  width: 20px;
  height: 20px;
  border-radius: 999px;
  background: #ffffff;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);
  transform: translate(-50%, -50%);
  transition: left 120ms ease;
  pointer-events: none;
}

.lh-effort-range-input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: pointer;
}

.lh-model-status,
.lh-model-error {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--dsw-alias-label-tertiary);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.lh-model-error {
  color: #f87171;
}

/* \u2500\u2500 Composer Dock companion pill (keeps existing built-in ContextMeter!) \u2500 */
.lh-dock-anchor {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: none;
}

.lh-dock-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 22px;
  padding: 0 7px;
  border: 1px solid transparent;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font-family: inherit;
  font-size: 12px;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: background 120ms ease, color 120ms ease;
}

.lh-dock-pill:hover,
.lh-dock-pill[aria-expanded='true'] {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}

.lh-dock-tone-active {
  color: var(--dsw-alias-label-primary);
}

.lh-dock-tone-warn {
  color: #f59e0b;
}

.lh-dock-tone-danger {
  color: #ef4444;
}

.lh-dock-tps {
  color: var(--dsw-alias-label-tertiary);
}

.lh-ring-normal { background: var(--lh-accent, #8b5cf6); }
.lh-ring-warn   { background: #f59e0b; }
.lh-ring-danger { background: #ef4444; }

.lh-dock-popover {
  position: fixed;
  z-index: 1160;
  width: min(264px, calc(100vw - 24px));
  padding: 12px;
  border-radius: var(--dsw-radius-lg, 12px);
  border: 0;
  --dsw-elevation-stroke-color: var(--dsw-alias-border-l1);
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-l2, #202126));
  backdrop-filter: var(--dsw-menu-backdrop-filter);
  box-shadow: var(--dsw-elevation-prominent);
  color: var(--dsw-alias-label-secondary);
  font-family: inherit;
  font-size: 12px;
  bottom: max(12px, calc(anchor(top) + 8px));
  left: max(12px, anchor(left));
  align-self: end;
  justify-self: start;
}

/* \u2500\u2500 Sidebar Footer Task Timer (matches DSH Settings row 1:1) \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 */
.lh-sb-timer-wrap {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.lh-sb-timer-alert {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 4px 8px;
  border-radius: var(--dsw-radius-sm, 8px);
  border: 1px solid rgba(245, 158, 11, 0.45);
  background: rgba(245, 158, 11, 0.12);
  color: var(--dsw-alias-label-primary);
  font-size: 11px;
}

.lh-sb-timer-btn {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  height: 36px;
  padding: 0 10px;
  border: none;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font-family: inherit;
  font-size: 13px;
  line-height: 20px;
  font-weight: 400;
  cursor: pointer;
  transition: background 120ms ease, color 120ms ease;
}

.lh-sb-timer-btn:hover,
.lh-sb-timer-btn[aria-expanded='true'] {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}

.lh-sb-timer-collapsed {
  justify-content: center;
  padding: 0;
}

.lh-sb-timer-label {
  flex: 1 1 auto;
  text-align: left;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lh-sb-timer-popover {
  position: fixed;
  z-index: 1200;
  width: min(260px, calc(100vw - 24px));
  padding: 12px;
  border-radius: var(--dsw-radius-lg, 12px);
  border: 0;
  --dsw-elevation-stroke-color: var(--dsw-alias-border-l1);
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-l2, #202126));
  backdrop-filter: var(--dsw-menu-backdrop-filter);
  box-shadow: var(--dsw-elevation-prominent);
  color: var(--dsw-alias-label-secondary);
  font-family: inherit;
  font-size: 12px;
  left: max(12px, anchor(left));
  bottom: max(12px, calc(anchor(top) + 8px));
  align-self: end;
  justify-self: start;
}

.lh-pop-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}

.lh-pop-title {
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
}

.lh-pop-big {
  font-size: 14px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
  margin-bottom: 8px;
}

.lh-badge {
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 999px;
  font-weight: 600;
  text-transform: uppercase;
}

.lh-badge-live {
  background: var(--lh-accent-tint);
  color: var(--lh-accent-soft);
}

.lh-badge-idle {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-tertiary);
}

.lh-progress-bar {
  position: relative;
  height: 6px;
  border-radius: 999px;
  background: var(--dsw-alias-interactive-bg-hover);
  margin: 8px 0 10px;
}

.lh-progress-fill {
  height: 100%;
  border-radius: 999px;
  transition: width 150ms ease;
}

.lh-handoff-marker {
  position: absolute;
  top: -2px;
  bottom: -2px;
  width: 2px;
  background: #f59e0b;
  border-radius: 1px;
}

.lh-pop-section {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--dsw-alias-border-l1);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.lh-pop-kv {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.lh-pop-actions {
  margin-top: 10px;
  display: flex;
  gap: 6px;
  align-items: center;
}

.lh-pop-note {
  margin-top: 6px;
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary);
}

.lh-milestone-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.lh-milestone-tag {
  font-size: 10px;
  padding: 2px 6px;
  border-radius: var(--dsw-radius-xs, 4px);
  border: 1px solid var(--dsw-alias-border-l1);
  color: var(--dsw-alias-label-tertiary);
}

.lh-milestone-hit {
  border-color: var(--lh-accent-border);
  background: var(--lh-accent-tint);
  color: var(--lh-accent-pale, var(--dsw-alias-label-primary));
}

/* \u2500\u2500 LM-Studio-Exact Model Config Pop-up Modal (DSH native surface) \u2500\u2500\u2500\u2500\u2500\u2500\u2500 */
.lh-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1300;
  background: rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.lh-lm-modal {
  width: min(680px, 100%);
  max-height: min(90dvh, 780px);
  display: flex;
  flex-direction: column;
  border-radius: var(--dsw-radius-lg, 14px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1, #0b0b0f);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  box-shadow: var(--dsw-elevation-prominent, 0 24px 64px rgba(0, 0, 0, 0.65));
  overflow: hidden;
}

.lh-lm-modal[data-lh-modal-theme="purple"] {
  --lh-accent: #8b5cf6;
  --lh-accent-strong: #7c3aed;
  --lh-accent-soft: #a78bfa;
  --lh-accent-pale: #ddd6fe;
  --lh-accent-tint: rgba(139, 92, 246, 0.14);
  --lh-accent-border: rgba(167, 139, 250, 0.34);
}

.lh-lm-modal[data-lh-modal-theme="blue"] {
  --lh-accent: #3b82f6;
  --lh-accent-strong: #2563eb;
  --lh-accent-soft: #60a5fa;
  --lh-accent-pale: #bae6fd;
  --lh-accent-tint: rgba(59, 130, 246, 0.14);
  --lh-accent-border: rgba(96, 165, 250, 0.34);
}

.lh-lm-topbar {
  display: grid;
  grid-template-columns: 40px 1fr 40px;
  align-items: center;
  padding: 10px 14px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}

.lh-lm-back {
  width: 34px;
  height: 30px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--dsw-radius-sm, 8px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
  cursor: pointer;
}

.lh-lm-back:hover {
  border-color: var(--lh-accent-border);
  background: var(--lh-accent-tint);
}

.lh-lm-title-wrap {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-width: 0;
}

.lh-lm-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lh-lm-body {
  flex: 1 1 auto;
  overflow-y: auto;
  padding: 12px 16px 16px;
  display: flex;
  flex-direction: column;
  gap: 13px;
}

.lh-lm-membar {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border-radius: var(--dsw-radius-md, 10px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-interactive-bg-hover);
}

.lh-lm-membar-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.lh-lm-mem-left {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.lh-lm-mem-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
}

.lh-lm-mem-right {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}

.lh-lm-mem-pill {
  padding: 2px 8px;
  border-radius: var(--dsw-radius-sm, 6px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-2, rgba(0, 0, 0, 0.35));
  color: var(--dsw-alias-label-primary);
  font-weight: 500;
}

.lh-lm-mem-warn {
  border-color: rgba(245, 158, 11, 0.55);
  color: #fbbf24;
}

.lh-lm-section {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.lh-lm-field-heading {
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
}

.lh-lm-file-card {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 12px;
  border-radius: var(--dsw-radius-md, 10px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}

.lh-lm-file-card:hover {
  border-color: var(--lh-accent-border);
}

.lh-lm-file-name {
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lh-lm-chip {
  padding: 1px 6px;
  border-radius: var(--dsw-radius-xs, 4px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-l2, rgba(0, 0, 0, 0.22));
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
}

.lh-lm-gguf-badge {
  padding: 2px 7px;
  border-radius: var(--dsw-radius-xs, 5px);
  background: var(--lh-accent, #8b5cf6);
  color: #ffffff;
  font-size: 11px;
  font-weight: 700;
}

.lh-lm-tag {
  padding: 1px 7px;
  border-radius: 999px;
  border: 1px solid var(--dsw-alias-border-l1);
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
  line-height: 16px;
}

.lh-lm-block {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.lh-lm-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 28px;
}

.lh-lm-row-btn {
  width: 100%;
  padding: 0;
  border: none;
  background: transparent;
  color: inherit;
  font-family: inherit;
  cursor: pointer;
}

.lh-lm-label-wrap {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  flex-wrap: wrap;
}

.lh-lm-label {
  font-size: 13px;
  color: var(--dsw-alias-label-primary);
}

.lh-lm-subrow {
  font-size: 12px;
  color: var(--dsw-alias-label-tertiary);
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.lh-lm-ctrl {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.lh-lm-reset {
  width: 24px;
  height: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: var(--dsw-radius-xs, 5px);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  cursor: pointer;
}

.lh-lm-reset:hover {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}

.lh-lm-num {
  width: 88px;
  height: 28px;
  box-sizing: border-box;
  padding: 0 9px;
  border-radius: var(--dsw-radius-sm, 7px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  text-align: right;
  outline: none;
}

.lh-lm-num:focus,
.lh-lm-text-input:focus,
.lh-lm-select:focus {
  border-color: var(--lh-accent, #8b5cf6);
}

.lh-lm-text-input {
  width: 100%;
  box-sizing: border-box;
  padding: 7px 10px;
  border-radius: var(--dsw-radius-sm, 7px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 12px;
  outline: none;
}

.lh-lm-select {
  height: 28px;
  min-width: 96px;
  padding: 0 10px;
  border-radius: var(--dsw-radius-sm, 7px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 12px;
  outline: none;
  cursor: pointer;
}

.lh-lm-select:disabled {
  opacity: 0.45;
  cursor: default;
}

.lh-lm-auto {
  font-size: 13px;
  color: var(--dsw-alias-label-tertiary);
}

.lh-lm-chevron {
  display: inline-flex;
  align-items: center;
  color: var(--dsw-alias-label-tertiary);
}

.lh-lm-slider {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 6px;
  margin: 6px 0 3px;
  border-radius: 999px;
  background: linear-gradient(
    90deg,
    var(--lh-accent, #8b5cf6) 0%,
    var(--lh-accent-soft, #a78bfa) var(--lh-slider-pct, 50%),
    rgba(255, 255, 255, 0.12) var(--lh-slider-pct, 50%),
    rgba(255, 255, 255, 0.12) 100%
  );
  outline: none;
  cursor: pointer;
}

.lh-lm-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 14px;
  height: 14px;
  border-radius: 999px;
  background: var(--lh-accent, #8b5cf6);
  border: 2px solid #ffffff;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.45);
  cursor: pointer;
  transition: transform 120ms ease, background 120ms ease;
}

.lh-lm-slider::-webkit-slider-thumb:hover {
  transform: scale(1.08);
}

.lh-lm-slider::-moz-range-thumb {
  width: 14px;
  height: 14px;
  border-radius: 999px;
  background: var(--lh-accent, #8b5cf6);
  border: 2px solid #ffffff;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.45);
  cursor: pointer;
  transition: transform 120ms ease, background 120ms ease;
}

.lh-lm-slider-neutral::-webkit-slider-thumb {
  background: var(--dsw-alias-label-secondary, #a1a1aa);
}

.lh-lm-slider-neutral::-moz-range-thumb {
  background: var(--dsw-alias-label-secondary, #a1a1aa);
}

.lh-help-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--dsw-alias-label-tertiary);
  cursor: help;
  flex-shrink: 0;
}

.lh-checkbox {
  width: 15px;
  height: 15px;
  accent-color: var(--lh-accent, #8b5cf6);
  cursor: pointer;
  margin: 0;
}

.lh-switch {
  position: relative;
  width: 34px;
  height: 19px;
  padding: 0;
  border: none;
  border-radius: 999px;
  background: var(--dsw-alias-border-l3, rgba(140, 140, 150, 0.35));
  cursor: pointer;
  flex-shrink: 0;
  transition: background 140ms ease;
}

.lh-switch-on {
  background: var(--lh-accent, #8b5cf6);
}

.lh-switch-thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 15px;
  height: 15px;
  border-radius: 999px;
  background: #ffffff;
  transition: transform 140ms ease;
}

.lh-switch-on .lh-switch-thumb {
  transform: translateX(15px);
}

.lh-lm-advanced {
  margin-top: 4px;
  padding-top: 12px;
  border-top: 1px solid var(--dsw-alias-border-l1);
  display: flex;
  flex-direction: column;
  gap: 13px;
}

.lh-lm-kv-note {
  font-size: 11px;
  line-height: 1.45;
  color: var(--dsw-alias-label-tertiary);
}

.lh-lm-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 10px 16px;
  border-top: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1, #0f0f14));
}

.lh-lm-footer-left {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.lh-lm-remember {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  color: var(--dsw-alias-label-primary);
  cursor: pointer;
}

.lh-lm-slug {
  padding: 1px 6px;
  border-radius: var(--dsw-radius-xs, 4px);
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
}

.lh-lm-adv-toggle {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
}

.lh-lm-footer-right {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.lh-lm-btn-cancel {
  height: 34px;
  padding: 0 14px;
  border-radius: var(--dsw-radius-sm, 8px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 13px;
  cursor: pointer;
}

.lh-lm-btn-cancel:hover {
  border-color: var(--dsw-alias-label-tertiary);
}

.lh-lm-btn-load {
  height: 34px;
  padding: 0 14px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border-radius: var(--dsw-radius-sm, 8px);
  border: 1px solid var(--lh-accent, #8b5cf6);
  background: var(--lh-accent, #8b5cf6);
  color: #ffffff;
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
}

.lh-lm-btn-load:hover {
  background: var(--lh-accent-strong, #7c3aed);
}

.lh-lm-kbd {
  font-size: 11px;
  opacity: 0.85;
}

/* \u2500\u2500 Shared Inputs / Chips / Buttons \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 */
.lh-input,
.lh-select,
.lh-textarea,
.lh-num-input {
  box-sizing: border-box;
  width: 100%;
  padding: 6px 9px;
  border-radius: var(--dsw-radius-sm, 8px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 12px;
  outline: none;
}

.lh-num-input {
  width: 68px;
  padding: 4px 6px;
}

.lh-input:focus,
.lh-select:focus,
.lh-textarea:focus,
.lh-num-input:focus {
  border-color: var(--lh-accent, #8b5cf6);
}

.lh-preset-row {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}

.lh-mini-chip {
  padding: 2px 7px;
  border-radius: var(--dsw-radius-xs, 5px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font-family: inherit;
  font-size: 11px;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
}

.lh-mini-chip:hover {
  background: var(--lh-accent-tint);
  border-color: var(--lh-accent-border);
  color: var(--dsw-alias-label-primary);
}

.lh-mini-chip-active {
  background: var(--lh-accent, #8b5cf6);
  border-color: var(--lh-accent, #8b5cf6);
  color: #ffffff;
  font-weight: 600;
}

.lh-save-notice {
  font-size: 11px;
  color: var(--lh-accent-soft, #a78bfa);
}

.lh-btn-primary,
.lh-btn-secondary,
.lh-btn-ghost {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: var(--dsw-radius-sm, 8px);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
}

.lh-btn-sm {
  padding: 4px 10px;
  font-size: 11px;
}

.lh-btn-primary {
  border: 1px solid var(--lh-accent, #8b5cf6);
  background: var(--lh-accent, #8b5cf6);
  color: #ffffff;
}

.lh-btn-primary:hover {
  background: var(--lh-accent-strong, #7c3aed);
}

.lh-btn-secondary {
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}

.lh-btn-secondary:hover {
  border-color: var(--lh-accent-border);
  background: var(--lh-accent-tint);
}

.lh-btn-ghost {
  border: 1px solid transparent;
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
}

.lh-btn-ghost:hover {
  color: var(--dsw-alias-label-primary);
}

.lh-chip-x {
  border: none;
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  cursor: pointer;
  font-size: 14px;
  line-height: 1;
  padding: 0 2px;
}

.lh-chip-x:hover {
  color: var(--dsw-alias-label-primary);
}

/* \u2500\u2500 Vault, Schedule & Local Models Main Panel \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 */
.lh-panel-page {
  height: 100%;
  overflow-y: auto;
  padding: 24px;
  box-sizing: border-box;
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
}

.lh-panel-inner {
  max-width: 920px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.lh-panel-header {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.lh-panel-heading {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--dsw-alias-label-primary);
}

.lh-panel-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
}

.lh-panel-tabs {
  display: flex;
  gap: 4px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}

.lh-tab-btn {
  padding: 7px 12px;
  border: none;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  margin-bottom: -1px;
}

.lh-tab-btn:hover {
  color: var(--dsw-alias-label-primary);
}

.lh-tab-active {
  color: var(--dsw-alias-label-primary);
  border-bottom-color: var(--lh-accent, #8b5cf6);
}

.lh-card-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.lh-card {
  padding: 14px 16px;
  border-radius: var(--dsw-radius-lg, 12px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-interactive-bg-hover);
}

.lh-card-title {
  font-size: 13px;
  font-weight: 600;
}

.lh-card-head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}

.lh-inline-form {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.lh-inline-form > .lh-input:first-child {
  flex: 1 1 220px;
}

.lh-input-sm {
  width: 160px;
}

.lh-input-xs {
  width: 112px;
}

.lh-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.lh-list-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  border-radius: var(--dsw-radius-sm, 8px);
  border: 1px solid var(--dsw-alias-border-l1);
}

.lh-list-item-done .lh-list-title {
  text-decoration: line-through;
  color: var(--dsw-alias-label-tertiary);
}

.lh-list-check {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  cursor: pointer;
}

.lh-list-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  white-space: nowrap;
}

.lh-note-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 10px;
}

.lh-note-card {
  padding: 12px;
  border-radius: var(--dsw-radius-md, 10px);
  border: 1px solid var(--dsw-alias-border-l1);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.lh-note-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.lh-note-title {
  font-size: 13px;
  font-weight: 600;
}

.lh-note-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  white-space: nowrap;
  flex-shrink: 0;
}

.lh-note-body {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--dsw-alias-label-secondary);
}

.lh-empty-note {
  font-size: 12px;
  color: var(--dsw-alias-label-tertiary);
}

.lh-model-cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
  gap: 12px;
}

.lh-model-card {
  padding: 14px;
  border-radius: var(--dsw-radius-lg, 12px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-interactive-bg-hover);
  display: flex;
  flex-direction: column;
  gap: 10px;
  transition: border-color 120ms ease;
}

.lh-model-card:hover {
  border-color: var(--lh-accent-border);
}

.lh-model-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.lh-model-card-id {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.lh-model-card-name {
  font-size: 13px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lh-model-card-role {
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary);
}

.lh-model-specs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 10px;
  font-size: 11px;
  color: var(--dsw-alias-label-secondary);
}

.lh-model-tool-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

/* \u2500\u2500 Phase 2: Unload Button, Live Model State Badges, Guard, Dialogs & Retry \u2500 */
.lh-unload-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: none;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  cursor: pointer;
  outline: none;
  transition: background 120ms ease, color 120ms ease;
}

.lh-unload-btn:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}

.lh-unload-btn:disabled {
  opacity: 0.45;
  cursor: default;
}

.lh-mode-item-disabled {
  opacity: 0.45;
  cursor: not-allowed !important;
}

.lh-mode-item-disabled:hover {
  background: transparent !important;
}

@keyframes lh-spin {
  to { transform: rotate(360deg); }
}

@keyframes lh-pill-pulse {
  0%, 100% {
    background: rgba(139, 92, 246, 0.08);
    box-shadow: inset 0 0 0 1px rgba(167, 139, 250, 0.22);
  }
  50% {
    background: var(--lh-accent-tint, rgba(139, 92, 246, 0.16));
    box-shadow: inset 0 0 0 1px var(--lh-accent-border, rgba(167, 139, 250, 0.42));
  }
}

.lh-model-trigger-loading {
  animation: lh-pill-pulse 1.8s ease-in-out infinite;
  color: var(--dsw-alias-label-primary);
}

.lh-state-spinner {
  display: inline-block;
  width: 10px;
  height: 10px;
  border: 1.5px solid rgba(255, 255, 255, 0.22);
  border-top-color: var(--lh-accent-soft, #a78bfa);
  border-radius: 999px;
  animation: lh-spin 0.8s linear infinite;
  flex: 0 0 auto;
}

.lh-trigger-spinner {
  width: 9px;
  height: 9px;
  border-width: 1.4px;
}

.lh-model-trigger-unloaded {
  color: var(--dsw-alias-label-tertiary);
}

.lh-state-badge {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: flex-start;
  padding: 0;
  border: none;
  background: transparent;
  font-family: inherit;
  font-size: 11px;
  line-height: 14px;
  font-weight: 400;
  white-space: nowrap;
  cursor: pointer;
}

.lh-state-lead-icon {
  position: absolute;
  right: calc(100% + 5px);
  top: 50%;
  transform: translateY(-50%);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.lh-state-text {
  text-align: left;
}

.lh-state-badge-idle {
  color: var(--dsw-alias-label-tertiary);
}

.lh-state-badge-ready {
  color: var(--lh-accent-soft, #a78bfa);
}

.lh-state-badge-loading {
  color: var(--lh-accent-pale, #ddd6fe);
}

.lh-state-badge-error {
  color: #f87171;
}

/* \u2500\u2500 No-Model Guard Inline Banner (E8) \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 */
.lh-guard-banner {
  position: absolute;
  bottom: calc(100% + 8px);
  left: 0;
  right: 0;
  z-index: 30;
  margin: 0;
  padding: 8px 11px;
  border-radius: var(--dsw-radius-md, 10px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-specific-menu, #121218);
  backdrop-filter: var(--dsw-menu-backdrop-filter);
  box-shadow: var(--dsw-elevation-prominent);
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12.5px;
  line-height: 18px;
}

.lh-guard-warn {
  border-color: var(--lh-accent-border);
  background: var(--lh-accent-tint);
  color: var(--dsw-alias-label-primary);
}

.lh-guard-info {
  border-color: var(--lh-accent-border);
  background: rgba(139, 92, 246, 0.1);
  color: var(--dsw-alias-label-primary);
}

.lh-guard-error {
  border-color: rgba(248, 113, 113, 0.42);
  background: rgba(248, 113, 113, 0.1);
  color: #fecaca;
}

.lh-guard-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.lh-guard-icon {
  display: inline-flex;
  align-items: center;
  flex: 0 0 auto;
}

.lh-guard-text {
  flex: 1 1 auto;
  min-width: 0;
}

.lh-guard-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: 0 0 auto;
}

.lh-guard-details {
  padding-top: 4px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.lh-guard-err-line {
  font-size: 11px;
  color: #fca5a5;
}

.lh-log-pre {
  margin: 0;
  padding: 8px;
  max-height: 160px;
  overflow: auto;
  border-radius: var(--dsw-radius-sm, 8px);
  background: #050507;
  border: 1px solid var(--dsw-alias-border-l1);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 1.4;
  white-space: pre-wrap;
  word-break: break-all;
}

/* \u2500\u2500 Config Modal Phase 2 Additions \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 */
.lh-lm-measured-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding-top: 7px;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  font-size: 11.5px;
}

.lh-lm-measured-label {
  color: var(--dsw-alias-label-tertiary);
}

.lh-lm-measured-vals {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: var(--dsw-alias-label-secondary);
}

.lh-lm-measured-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.lh-lm-path-fields {
  margin-top: 6px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.lh-lm-warn-note {
  margin-top: 4px;
  font-size: 11px;
  color: #fbbf24;
}

.lh-row-disabled {
  opacity: 0.48;
  cursor: not-allowed;
}

.lh-ctrl-disabled {
  opacity: 0.55;
  cursor: not-allowed !important;
}

.lh-link-btn {
  border: none;
  background: transparent;
  padding: 0 2px;
  color: var(--lh-accent-soft, #a78bfa);
  font-family: inherit;
  font-size: 11.5px;
  text-decoration: underline;
  cursor: pointer;
}

.lh-link-btn:hover {
  color: var(--lh-accent-pale, #ddd6fe);
}

.lh-reset-confirm {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  color: var(--dsw-alias-label-primary);
}

.lh-lm-status-line {
  font-size: 11.5px;
  line-height: 1.4;
}

.lh-err-notice {
  color: #f87171;
  font-size: 11.5px;
}

.lh-lm-btn-load-warn {
  border-color: #f59e0b;
}

.lh-lm-warn-tag {
  font-size: 10px;
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(245, 158, 11, 0.25);
  color: #fde68a;
  font-weight: 600;
}

/* \u2500\u2500 Compact Confirmation / Switch Dialogs (B5, Unload, B6.4) \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 */
.lh-dialog-card {
  width: min(460px, calc(100vw - 32px));
  padding: 18px 20px;
  border-radius: var(--dsw-radius-lg, 14px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-specific-menu, #121218);
  backdrop-filter: var(--dsw-menu-backdrop-filter);
  box-shadow: var(--dsw-elevation-prominent);
  color: var(--dsw-alias-label-primary);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.lh-dialog-head {
  display: flex;
  align-items: center;
  gap: 9px;
}

.lh-dialog-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
}

.lh-dialog-warn-icon {
  color: #fbbf24;
  flex: 0 0 auto;
}

.lh-dialog-danger-icon {
  color: #ef4444;
  flex: 0 0 auto;
}

.lh-dialog-body {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  color: var(--dsw-alias-label-secondary);
}

.lh-dialog-warn {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 8px 10px;
  border-radius: var(--dsw-radius-sm, 8px);
  background: rgba(248, 113, 113, 0.12);
  border: 1px solid rgba(248, 113, 113, 0.35);
  color: #fca5a5;
  font-size: 12.5px;
}

.lh-dialog-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 4px;
}

.lh-btn-primary:disabled,
.lh-btn-secondary:disabled,
.lh-btn-danger:disabled,
.lh-btn-ghost:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.lh-btn-danger {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: var(--dsw-radius-sm, 8px);
  border: 1px solid #ef4444;
  background: #dc2626;
  color: #ffffff;
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}

.lh-btn-danger:hover:not(:disabled) {
  background: #b91c1c;
}

.lh-retry-tool-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

/* \u2500\u2500 Latest-Turn Retry Actions (B6) \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 */
.lh-retry-icon-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 26px;
  padding: 0 7px;
  border: none;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
  transition: background 120ms ease, color 120ms ease;
}

.lh-retry-icon-btn:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}

.lh-retry-tail-wrap {
  display: flex;
  align-items: center;
  margin-top: 6px;
}

.lh-retry-tail-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: var(--dsw-radius-sm, 8px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
}

.lh-retry-tail-btn:hover:not(:disabled) {
  border-color: var(--lh-accent-border);
  background: var(--lh-accent-tint);
}

/* \u2500\u2500 No Workspace (Casual Chat) composer cleanup \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 */
:root[data-lh-casual="true"] [data-composer-card] [class*="modes"] {
  display: none !important;
}

/* \u2500\u2500 Fixed centered chat reading column & comfortable typography (D14: \xD71.375 scale) \u2500\u2500 */
:root {
  --dsh-content-font-size: 21.3px;
  --dsh-content-font-delta: 7.3px;
  --dsh-content-font-size-secondary: 18.5px;
  --dsh-content-font-delta-secondary: 5.5px;
}

/* Keep bottom composer dock UI chrome (context meter pill) at standard chrome scale */
[data-composer-dock] {
  --dsh-content-font-size-secondary: 13.5px;
  --dsh-content-font-delta-secondary: 0.5px;
}

[class*="ConversationRoot"] [class*="body"],
[data-phase="active"] > div,
[data-phase="hero"] > div {
  --dsh-chat-user-width: min(calc(100% - 48px), 840px) !important;
  --dsh-chat-content-width: min(calc(100% - 48px), 840px) !important;
  --dsh-composer-card-max-width: min(calc(100% - 16px), 872px) !important;
}

[class*="widthHandle"] {
  display: none !important;
}

/* \u2500\u2500 Phase 3 M2: Local Vault, Schedule, Distill & 3D Constellation View \u2500\u2500\u2500\u2500 */
.lh-missed-banner {
  border-color: rgba(239, 68, 68, 0.35) !important;
  background: rgba(239, 68, 68, 0.06) !important;
}

.lh-inline-check {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
  user-select: none;
}

.lh-notify-footer-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12.5px;
}

.lh-notes-split {
  display: grid;
  grid-template-columns: 280px minmax(0, 1fr);
  gap: 12px;
  align-items: start;
}

@media (max-width: 900px) {
  .lh-notes-split {
    grid-template-columns: 1fr;
  }
}

.lh-notes-sidebar {
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: 74vh;
  overflow-y: auto;
}

.lh-folder-tree {
  display: flex;
  flex-direction: column;
  gap: 3px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  padding-bottom: 8px;
}

.lh-folder-tree-btn {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 8px;
  border-radius: 7px;
  border: none;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font-size: 12.5px;
  cursor: pointer;
  text-align: left;
}

.lh-folder-tree-btn:hover {
  background: rgba(255, 255, 255, 0.05);
  color: var(--dsw-alias-label-primary);
}

.lh-folder-tree-active {
  background: var(--lh-accent-tint) !important;
  color: var(--dsw-alias-label-primary) !important;
  font-weight: 600;
}

.lh-folder-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-right: 6px;
  box-shadow: 0 0 6px currentColor;
}

.lh-notes-file-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.lh-note-list-row {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 7px 9px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: rgba(255, 255, 255, 0.02);
  color: var(--dsw-alias-label-primary);
  text-align: left;
  cursor: pointer;
}

.lh-note-list-row:hover {
  background: rgba(255, 255, 255, 0.05);
}

.lh-note-list-row-active {
  border-color: var(--lh-accent-border);
  background: var(--lh-accent-tint);
}

.lh-note-list-title {
  font-size: 13px;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lh-note-list-sub {
  display: flex;
  justify-content: space-between;
  font-size: 10.5px;
  color: var(--dsw-alias-label-tertiary);
}

.lh-notes-main {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 460px;
}

.lh-note-viewer-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  padding-bottom: 10px;
}

.lh-note-viewer-title {
  margin: 0 0 4px;
  font-size: 18px;
  font-weight: 600;
}

.lh-note-viewer-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 11.5px;
}

.lh-note-viewer-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.lh-vault-author-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.06);
  font-size: 11px;
}

.lh-trust-external-badge {
  padding: 2px 7px;
  border-radius: 6px;
  background: rgba(245, 158, 11, 0.16);
  border: 1px solid rgba(245, 158, 11, 0.35);
  color: #fbbf24;
  font-size: 11px;
}

.lh-md-body {
  font-size: 14px;
  line-height: 1.65;
  color: var(--dsw-alias-label-primary);
}

.lh-md-h1 {
  font-size: 17px;
  margin: 12px 0 6px;
}

.lh-md-h2 {
  font-size: 15px;
  margin: 12px 0 6px;
  color: var(--dsw-alias-label-primary);
}

.lh-md-h3 {
  font-size: 13.5px;
  margin: 10px 0 4px;
  color: var(--dsw-alias-label-secondary);
}

.lh-md-p {
  margin: 6px 0;
}

.lh-md-ul {
  margin: 6px 0;
  padding-left: 20px;
}

.lh-md-pre {
  padding: 10px 12px;
  border-radius: 8px;
  background: #050508;
  border: 1px solid rgba(255, 255, 255, 0.08);
  overflow-x: auto;
  font-size: 12.5px;
}

.lh-md-inline-code {
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.08);
  font-size: 0.9em;
}

.lh-wikilink {
  display: inline;
  padding: 1px 5px;
  margin: 0 1px;
  border-radius: 5px;
  border: none;
  font-family: inherit;
  font-size: 0.95em;
  cursor: pointer;
}

.lh-wikilink-resolved {
  background: var(--lh-accent-tint);
  color: #c4b5fd;
}

:root[data-lh-theme="blue"] .lh-wikilink-resolved {
  color: #93c5fd;
}

.lh-wikilink-unresolved {
  background: rgba(255, 255, 255, 0.04);
  color: var(--dsw-alias-label-tertiary);
  border: 1px dashed rgba(255, 255, 255, 0.16);
  cursor: not-allowed;
}

.lh-note-viewer-footer {
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.lh-mini-graph-wrap {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.lh-mini-graph-label {
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary);
}

.lh-mini-graph-canvas {
  width: 100%;
  height: 260px;
  border-radius: 10px;
  background: #000000;
  border: 1px solid rgba(255, 255, 255, 0.09);
  overflow: hidden;
  position: relative;
}

.lh-proposal-card {
  padding: 10px 12px;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.025);
  border: 1px solid rgba(255, 255, 255, 0.09);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.lh-proposal-diff {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  border-radius: 7px;
  background: #050508;
  font-size: 12.5px;
}

.lh-diff-add {
  color: #4ade80;
}

.lh-diff-del {
  color: #f87171;
}

.lh-activity-entry {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.lh-git-diff-box {
  margin: 0;
  padding: 10px 12px;
  border-radius: 8px;
  background: #040407;
  border: 1px solid rgba(255, 255, 255, 0.08);
  font-size: 11.5px;
  line-height: 1.5;
  max-height: 300px;
  overflow: auto;
  color: #d1d5db;
}

.lh-link-btn {
  background: transparent;
  border: none;
  padding: 0;
  color: #c4b5fd;
  text-decoration: underline;
  cursor: pointer;
  font-family: inherit;
  font-size: inherit;
}

:root[data-lh-theme="blue"] .lh-link-btn {
  color: #93c5fd;
}

.lh-distill-checkbox-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 10px 0 4px;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.08);
  font-size: 12.5px;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
}

.lh-distill-toast {
  position: fixed;
  right: 20px;
  bottom: 20px;
  z-index: 2600;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 16px;
  border-radius: 12px;
  background: rgba(11, 11, 16, 0.96);
  border: 1px solid var(--lh-accent-border);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.72);
  color: var(--dsw-alias-label-primary);
}

.lh-distill-toast-main {
  display: flex;
  align-items: center;
  gap: 10px;
}

.lh-distill-toast-title {
  font-size: 13px;
  font-weight: 600;
}

.lh-distill-toast-sub {
  font-size: 11.5px;
  color: var(--dsw-alias-label-tertiary);
}

.lh-distill-result-list {
  margin: 8px 0 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
}

/* \u2500\u2500 Full-Bleed 3D Constellation View Tab & Shared Library Styles (M2.1) \u2500\u2500 */
.lh-panel-heading-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.lh-vault-accent-icon {
  color: var(--lh-accent, #8b5cf6);
  flex-shrink: 0;
}

.lh-readonly-pill {
  display: inline-flex;
  align-items: center;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 10.5px;
  color: #c4b5fd;
  background: var(--lh-accent-tint, rgba(139, 92, 246, 0.16));
  border: 1px solid var(--lh-accent-border, rgba(139, 92, 246, 0.42));
  white-space: nowrap;
}

:root[data-lh-theme="blue"] .lh-readonly-pill {
  color: #93c5fd;
}

.lh-constellation-page {
  position: relative;
  width: 100%;
  height: 100%;
  padding: 0;
  margin: 0;
  overflow: hidden;
  background: #000000;
  color: #f3f4f6;
}

.lh-constellation-canvas {
  width: 100%;
  height: 100%;
  cursor: grab;
}

.lh-constellation-canvas:active {
  cursor: grabbing;
}

.lh-constellation-floating-topbar {
  position: absolute;
  top: 12px;
  left: 14px;
  right: 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding: 8px 12px;
  border-radius: 13px;
  background: rgba(13, 15, 22, 0.84);
  border: 1px solid rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow: 0 12px 34px rgba(0, 0, 0, 0.55);
  z-index: 25;
}

.lh-constellation-hud-left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  min-width: 0;
}

.lh-constellation-hud-right {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.lh-constellation-brand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13.5px;
  color: #ffffff;
  white-space: nowrap;
}

.lh-constellation-tab-pills {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.09);
}

.lh-constellation-tab-pill {
  border: none;
  background: transparent;
  color: #a1a7b8;
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  padding: 4px 10px;
  border-radius: 7px;
  cursor: pointer;
  white-space: nowrap;
  transition: background 140ms ease, color 140ms ease;
}

.lh-constellation-tab-pill:hover {
  color: #ffffff;
}

.lh-constellation-tab-pill-active {
  background: var(--lh-accent-tint, rgba(139, 92, 246, 0.18));
  color: #ffffff;
  box-shadow: inset 0 0 0 1px var(--lh-accent-border, rgba(139, 92, 246, 0.45));
}

.lh-constellation-stat-pill {
  font-size: 11px;
  color: #a1a7b8;
  padding: 4px 9px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.09);
  white-space: nowrap;
}

.lh-constellation-search-box {
  position: relative;
  width: 170px;
}

.lh-constellation-search-dropdown {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  right: 0;
  background: rgba(14, 16, 24, 0.96);
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 10px;
  padding: 4px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.78);
  max-height: 280px;
  overflow-y: auto;
  z-index: 40;
}

.lh-constellation-search-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 8px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: #f3f4f6;
  font-size: 12px;
  cursor: pointer;
  text-align: left;
}

.lh-constellation-search-item-left {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lh-constellation-search-item:hover {
  background: var(--lh-accent-tint, rgba(139, 92, 246, 0.18));
}

.lh-constellation-bottom-hud {
  position: absolute;
  bottom: 14px;
  left: 14px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  max-width: calc(100% - 28px);
  padding: 8px 11px;
  border-radius: 12px;
  background: rgba(13, 15, 22, 0.84);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.55);
  z-index: 20;
}

.lh-hud-divider {
  width: 1px;
  height: 18px;
  background: rgba(255, 255, 255, 0.12);
  margin: 0 2px;
}

.lh-constellation-empty-hint {
  position: absolute;
  bottom: 72px;
  left: 50%;
  transform: translateX(-50%);
  padding: 8px 15px;
  border-radius: 999px;
  background: rgba(15, 17, 25, 0.88);
  border: 1px solid var(--lh-accent-border, rgba(139, 92, 246, 0.45));
  color: #a1a7b8;
  font-size: 12px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.6);
  z-index: 18;
  max-width: calc(100% - 32px);
}

.lh-constellation-empty-hint strong {
  color: #ffffff;
}

.lh-constellation-filters {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
}

.lh-folder-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  border-radius: 7px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.025);
  color: #9ca3af;
  font-size: 11.5px;
  cursor: pointer;
  opacity: 0.52;
}

.lh-folder-chip-on {
  opacity: 1;
  color: #f3f4f6;
  border-color: rgba(255, 255, 255, 0.22);
  background: rgba(255, 255, 255, 0.075);
}

.lh-folder-chip-count {
  font-size: 10px;
  color: #9ca3af;
  margin-left: 2px;
}

.lh-constellation-toggle {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  color: #d1d5db;
  cursor: pointer;
  user-select: none;
}

.lh-constellation-slideover {
  position: absolute;
  top: calc(var(--lh-topbar-h, 58px) + 22px);
  right: 14px;
  bottom: 72px;
  width: min(350px, calc(100% - 28px));
  display: flex;
  flex-direction: column;
  border-radius: 14px;
  background: rgba(14, 16, 24, 0.94);
  border: 1px solid rgba(255, 255, 255, 0.16);
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.78);
  backdrop-filter: blur(22px);
  -webkit-backdrop-filter: blur(22px);
  overflow: hidden;
  z-index: 26;
}

.lh-constellation-preview-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  padding: 14px 16px 12px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.09);
}

.lh-constellation-preview-title {
  font-size: 15px;
  font-weight: 650;
  color: #ffffff;
  line-height: 1.3;
}

.lh-constellation-slideover-body {
  flex: 1;
  overflow-y: auto;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.lh-constellation-slideover-foot {
  padding: 12px 16px;
  border-top: 1px solid rgba(255, 255, 255, 0.09);
}

.lh-slideover-md {
  font-size: 13px;
}

.lh-book-meta-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.09);
}

.lh-book-meta-grid-wide {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

@media (max-width: 900px) {
  .lh-book-meta-grid-wide {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.lh-meta-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.lh-meta-label {
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--dsw-alias-label-tertiary, #8c93a6);
  font-weight: 600;
}

.lh-meta-val {
  font-size: 12px;
  color: var(--dsw-alias-label-primary, #f3f4f8);
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lh-token-meter-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
}

.lh-token-bar {
  width: 112px;
  height: 6px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.09);
  overflow: hidden;
}

.lh-token-bar-fill {
  height: 100%;
  background: var(--lh-accent, #8b5cf6);
  border-radius: 999px;
  transition: width 160ms ease;
}

.lh-auto-approve-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding: 10px 13px;
  margin-bottom: 12px;
  border-radius: 10px;
  background: rgba(52, 211, 153, 0.08);
  border: 1px solid rgba(52, 211, 153, 0.25);
  color: #a7f3d0;
  font-size: 12px;
}

.lh-mem-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 10px;
}

.lh-mem-book-card {
  padding: 12px 14px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.025);
  border: 1px solid rgba(255, 255, 255, 0.09);
  cursor: pointer;
  text-align: left;
  color: inherit;
  font-family: inherit;
  display: flex;
  flex-direction: column;
  gap: 6px;
  transition: border-color 140ms ease, background 140ms ease;
}

.lh-mem-book-card:hover {
  border-color: var(--lh-accent-border, rgba(139, 92, 246, 0.45));
  background: var(--lh-accent-tint, rgba(139, 92, 246, 0.14));
}

.lh-mem-book-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.lh-mem-book-card-title {
  font-size: 13px;
  color: var(--dsw-alias-label-primary, #ffffff);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lh-mem-book-card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 2px;
}

.lh-tag-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

/* \u2500\u2500 Native Chat Vault Tool Rows (tool.call.toolview) \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 */
.lh-tool-row-root {
  display: flex;
  flex-direction: column;
}

.lh-tool-row-leading {
  flex-shrink: 0;
}

.lh-tool-row-title {
  font-weight: 400;
}

.lh-tool-row-sep {
  flex: none;
  width: 2px;
  height: 2px;
  border-radius: 1px;
  margin: 0 8px;
  background: var(--dsw-alias-label-caption);
}

.lh-tool-row-summary {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--dsh-content-font-size-secondary, 13px);
  line-height: calc(24px + var(--dsh-content-font-delta, 0px));
}

.lh-tool-row-error {
  color: var(--dsw-alias-state-error-primary, #f87171);
}

.lh-tool-row-stopped {
  color: var(--dsw-alias-state-warn-label, #fbbf24);
}

.lh-tool-row-body {
  display: flex;
  flex-direction: column;
}

.lh-tool-io-card {
  display: flex;
  flex-direction: column;
  margin: 4px 0 4px 4px;
  border: 0.5px solid var(--dsw-alias-border-l1, rgba(255, 255, 255, 0.1));
  border-radius: var(--dsw-radius-lg, 10px);
  background: var(--dsw-alias-markdown-code-block, #0b0c12);
  font: var(--dsw-font-markdown-code-block-small, 12px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace);
}

.lh-tool-io-section {
  display: grid;
  grid-template-columns: max-content 1fr;
  column-gap: 14px;
  align-items: baseline;
  padding: 10px 14px;
  max-height: 180px;
  overflow-y: auto;
}

.lh-tool-io-label {
  position: sticky;
  top: 0;
  align-self: start;
  color: var(--dsw-alias-label-caption, #71717a);
  font-size: 11px;
  letter-spacing: 0.04em;
}

.lh-tool-io-divider {
  flex: none;
  height: 0.5px;
  background: var(--dsw-alias-border-l2, rgba(255, 255, 255, 0.08));
}

.lh-tool-io-text {
  margin: 0;
  min-width: 0;
  white-space: pre-wrap;
  word-break: break-word;
  font: inherit;
  color: var(--dsw-alias-label-secondary, #d1d5db);
}

.lh-tool-io-text[data-error] {
  color: var(--dsw-alias-state-error-primary, #f87171);
}

.lh-tool-inspect-btn {
  display: inline-flex;
  align-self: flex-start;
  align-items: center;
  gap: 4px;
  margin: 4px 0 2px 4px;
  padding: 2px 8px;
  border: 0.5px solid var(--dsw-alias-border-l3, rgba(255, 255, 255, 0.14));
  border-radius: 999px;
  background: var(--dsw-alias-bg-base, transparent);
  color: var(--dsw-alias-label-secondary, #a1a7b8);
  font-size: 11px;
  line-height: 16px;
  cursor: pointer;
  opacity: 0;
  transition: opacity 100ms ease;
}

.lh-tool-row-root:hover .lh-tool-inspect-btn,
.lh-tool-inspect-btn:focus-visible {
  opacity: 1;
}

/* \u2500\u2500 Phase 3B-1: Full-Screen 2D Screensaver, OLED Status Corner & Tier-1 TOC \u2500\u2500 */
.lh-constellation-screensaver-fixed {
  position: fixed !important;
  inset: 0 !important;
  width: 100vw !important;
  height: 100vh !important;
  z-index: 9990 !important;
  background: #050509 !important;
}

.lh-constellation-page .lh-constellation-floating-topbar,
.lh-constellation-page .lh-constellation-bottom-hud,
.lh-constellation-page .lh-constellation-empty-hint {
  transition: opacity 280ms ease, transform 280ms ease;
}

.lh-screensaver-hud-hidden .lh-constellation-floating-topbar,
.lh-screensaver-hud-hidden .lh-constellation-bottom-hud,
.lh-screensaver-hud-hidden .lh-constellation-empty-hint {
  opacity: 0;
  pointer-events: none;
}

.lh-screensaver-hud-hidden .lh-constellation-canvas {
  cursor: none;
}

.lh-screensaver-status-pill {
  position: absolute;
  z-index: 35;
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  padding: 7px 13px;
  border-radius: 999px;
  background: rgba(8, 8, 14, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.12);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  color: #f4f4f8;
  font-size: 12px;
  line-height: 1.3;
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.55);
  pointer-events: none;
  max-width: calc(100% - 36px);
  transition: top 600ms ease, right 600ms ease, bottom 600ms ease, left 600ms ease;
}

.lh-ss-corner-bl {
  left: 18px;
  bottom: 18px;
}

.lh-constellation-page:not(.lh-screensaver-hud-hidden) .lh-ss-corner-bl {
  bottom: 74px;
}

.lh-ss-corner-br {
  right: 18px;
  bottom: 18px;
}

.lh-constellation-page:not(.lh-screensaver-hud-hidden) .lh-ss-corner-br {
  bottom: 74px;
}

.lh-ss-corner-tr {
  right: 18px;
  top: 18px;
}

.lh-constellation-page:not(.lh-screensaver-hud-hidden) .lh-ss-corner-tr {
  top: calc(var(--lh-topbar-h, 58px) + 22px);
}

.lh-ss-corner-tl {
  left: 18px;
  top: 18px;
}

.lh-constellation-page:not(.lh-screensaver-hud-hidden) .lh-ss-corner-tl {
  top: calc(var(--lh-topbar-h, 58px) + 22px);
}

.lh-ss-clock {
  font-weight: 600;
  color: #ffffff;
}

.lh-ss-model {
  color: #e4e6f0;
  font-weight: 500;
}

.lh-ss-sep {
  color: rgba(255, 255, 255, 0.32);
}

.lh-ss-wake {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: #86efac;
  font-size: 11.5px;
}

.lh-ss-wake-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #22c55e;
  box-shadow: 0 0 8px rgba(34, 197, 94, 0.8);
}

.lh-toc-preview-pre {
  margin: 0;
  padding: 10px 12px;
  border-radius: 8px;
  background: #050508;
  border: 1px solid rgba(255, 255, 255, 0.08);
  color: #d4d7e3;
  font-size: 12px;
  line-height: 1.55;
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 240px;
  overflow-y: auto;
}

/* \u2500\u2500 Phase 3B-2: Model Identity / GGUF Scan & Native Settings Tabs \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 */
.lh-lm-field-heading-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}

.lh-lm-identity-grid {
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  gap: 8px;
}

.lh-lm-mini-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.lh-scan-toast {
  margin-top: 6px;
  padding: 6px 10px;
  border-radius: 7px;
  background: rgba(52, 211, 153, 0.1);
  border: 1px solid rgba(52, 211, 153, 0.3);
  color: #a7f3d0;
  font-size: 11.5px;
  line-height: 1.4;
}

.lh-settings-section {
  max-width: 780px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  color: var(--dsw-alias-label-primary, #f3f4f8);
  padding-bottom: 24px;
}

.lh-settings-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.lh-settings-title {
  margin: 0 0 4px;
  font-size: 18px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary, #ffffff);
}

.lh-settings-desc {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--dsw-alias-label-tertiary, #9ca3af);
  max-width: 600px;
}

.lh-settings-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.lh-settings-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.lh-settings-pills {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  padding: 3px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.035);
  border: 1px solid rgba(255, 255, 255, 0.09);
}

.lh-settings-pill {
  border: none;
  background: transparent;
  color: #a1a7b8;
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  padding: 5px 11px;
  border-radius: 7px;
  cursor: pointer;
  transition: background 140ms ease, color 140ms ease;
}

.lh-settings-pill:hover {
  color: #ffffff;
}

.lh-settings-pill-active {
  background: var(--lh-accent-tint, rgba(139, 92, 246, 0.18));
  color: #ffffff;
  box-shadow: inset 0 0 0 1px var(--lh-accent-border, rgba(139, 92, 246, 0.45));
}

.lh-placeholder-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
}

.lh-settings-feedback {
  padding: 7px 11px;
  border-radius: 8px;
  background: var(--lh-accent-tint, rgba(139, 92, 246, 0.14));
  border: 1px solid var(--lh-accent-border, rgba(139, 92, 246, 0.35));
  color: #e9d5ff;
  font-size: 12px;
}

.lh-settings-card {
  padding: 14px 16px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.025);
  border: 1px solid rgba(255, 255, 255, 0.09);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.lh-settings-textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 9px 11px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: #06060a;
  color: #eceff8;
  font-size: 12px;
  line-height: 1.5;
  resize: vertical;
  outline: none;
}

.lh-settings-textarea:focus {
  border-color: var(--lh-accent-border, rgba(139, 92, 246, 0.6));
}

.lh-prompt-inspect-pre,
.lh-schema-pre {
  margin: 0;
  padding: 10px 12px;
  border-radius: 8px;
  background: #050508;
  border: 1px solid rgba(255, 255, 255, 0.09);
  color: #d6dae6;
  font-size: 11.5px;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 300px;
  overflow-y: auto;
}

.lh-tool-def-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.lh-tool-def-row {
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.025);
  border: 1px solid rgba(255, 255, 255, 0.085);
  overflow: hidden;
}

.lh-tool-def-row-locked {
  border-color: rgba(245, 158, 11, 0.22);
  background: rgba(245, 158, 11, 0.03);
}

.lh-tool-def-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 12px;
}

.lh-tool-def-expand {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex: 1 1 auto;
  min-width: 0;
  border: none;
  background: transparent;
  color: var(--dsw-alias-label-primary, #f3f4f8);
  font-family: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
  padding: 0;
}

.lh-tool-def-caret {
  color: #9ca3af;
  width: 12px;
  flex-shrink: 0;
}

.lh-tool-def-name {
  font-weight: 600;
  color: #ffffff;
}

.lh-lock-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(245, 158, 11, 0.14);
  border: 1px solid rgba(245, 158, 11, 0.35);
  color: #fcd34d;
  font-size: 10.5px;
  font-weight: 500;
  white-space: nowrap;
}

.lh-tool-def-body {
  padding: 10px 12px 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.07);
  background: rgba(0, 0, 0, 0.22);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.lh-tool-def-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.lh-tool-def-params {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.lh-tool-param-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.lh-tool-param-key {
  min-width: 145px;
  font-size: 11.5px;
  color: #e5e7eb;
}

.lh-bot-status-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

@media (max-width: 640px) {
  .lh-bot-status-grid {
    grid-template-columns: 1fr;
  }
}

.lh-bot-status-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.025);
  border: 1px solid rgba(255, 255, 255, 0.07);
  font-size: 12px;
}

.lh-bot-status-meta {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  flex: 1;
}

.lh-bot-status-name {
  color: #f3f4f8;
  font-weight: 500;
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lh-bot-status-sub {
  color: #9ca3af;
  font-size: 11px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lh-bot-pill {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  white-space: nowrap;
  flex-shrink: 0;
  background: rgba(255, 255, 255, 0.08);
  color: #9ca3af;
}

.lh-bot-on,
.lh-bot-online {
  background: rgba(34, 197, 94, 0.16);
  border: 1px solid rgba(34, 197, 94, 0.4);
  color: #86efac;
}

.lh-bot-connecting {
  background: rgba(245, 158, 11, 0.16);
  border: 1px solid rgba(245, 158, 11, 0.4);
  color: #fde68a;
}

.lh-bot-error {
  background: rgba(239, 68, 68, 0.16);
  border: 1px solid rgba(239, 68, 68, 0.4);
  color: #fca5a5;
}

.lh-channel-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 6px 12px;
  padding: 9px 11px;
  border-radius: 8px;
  background: #06060a;
  border: 1px solid rgba(255, 255, 255, 0.08);
  font-size: 11.5px;
}

.lh-settings-form-rows {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 6px;
}

.lh-settings-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 8px;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
}

.lh-settings-row-label {
  font-size: 12.5px;
  font-weight: 500;
  color: #f3f4f8;
}

.lh-verify-result {
  padding: 7px 10px;
  border-radius: 7px;
  font-size: 11.5px;
  line-height: 1.4;
}

.lh-verify-ok {
  background: rgba(34, 197, 94, 0.12);
  border: 1px solid rgba(34, 197, 94, 0.35);
  color: #86efac;
}

.lh-verify-err {
  background: rgba(239, 68, 68, 0.12);
  border: 1px solid rgba(239, 68, 68, 0.35);
  color: #fca5a5;
}

/* \u2500\u2500 On-Demand Discord Remote Mode Toggle (Sidebar Footer & Chat Header) \u2500\u2500 */
.lh-discord-sidebar-wrap {
  display: flex;
  align-items: center;
  flex: none;
}

.lh-discord-sidebar-wrap.lh-discord-wide {
  width: 100%;
  height: 42px;
  margin-top: 2px;
}

.lh-discord-sidebar-wrap.lh-discord-rail {
  width: 36px;
  height: 36px;
  justify-content: center;
}

.lh-discord-sidebar-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border: none;
  background: transparent;
  font-family: inherit;
  font-size: 14px;
  cursor: pointer;
  transition: background 140ms ease, color 140ms ease, opacity 140ms ease;
}

.lh-discord-wide .lh-discord-sidebar-btn {
  width: calc(100% + 4px);
  height: 42px;
  margin: 0 -2px;
  padding: 0 10px 0 8px;
  border-radius: 12px;
}

.lh-discord-rail .lh-discord-sidebar-btn {
  width: 36px;
  height: 36px;
  padding: 0;
  border-radius: 999px;
  justify-content: center;
}

.lh-discord-sidebar-btn:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover, rgba(255, 255, 255, 0.06));
}

.lh-discord-sidebar-label {
  flex: 1;
  min-width: 0;
  text-align: left;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--dsw-alias-label-primary, #e5e7eb);
}

.lh-discord-sidebar-badge {
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.04em;
  padding: 2px 6px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.07);
  color: var(--dsw-alias-label-tertiary, #9ca3af);
  flex-shrink: 0;
}

.lh-discord-sidebar-badge.lh-discord-on {
  background: rgba(88, 101, 242, 0.22);
  color: #a5b4fc;
  border: 1px solid rgba(88, 101, 242, 0.45);
}

.lh-discord-sidebar-badge.lh-discord-connecting {
  background: rgba(245, 158, 11, 0.2);
  color: #fde68a;
}

.lh-discord-header-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: none;
  border-radius: 8px;
  background: transparent;
  cursor: pointer;
  flex-shrink: 0;
  transition: background 140ms ease, color 140ms ease, opacity 140ms ease;
}

.lh-discord-header-btn:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover, rgba(255, 255, 255, 0.07));
}

.lh-discord-icon-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  flex-shrink: 0;
}

.lh-discord-off {
  color: var(--dsw-alias-text-tertiary, var(--dsw-alias-label-tertiary, rgba(255, 255, 255, 0.48)));
}

.lh-discord-unconfigured {
  color: var(--dsw-alias-text-tertiary, rgba(255, 255, 255, 0.3));
  opacity: 0.5;
  cursor: not-allowed;
}

.lh-discord-on {
  color: #5865f2;
}

.lh-discord-connecting {
  color: #f59e0b;
  animation: lh-discord-pulse 1.2s ease-in-out infinite;
}

.lh-discord-error {
  color: #ef4444;
}

.lh-discord-dot {
  position: absolute;
  top: -1px;
  right: -2px;
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: #22c55e;
  box-shadow: 0 0 0 1.5px var(--dsw-alias-bg-base, #0b0b0f);
}

@keyframes lh-discord-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.45; }
}

/* \u2500\u2500 4-Dot Wave Loading Icon (replaces DeepSeek whale tail) \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 */
[class*="runningIcon"] {
  position: relative !important;
  display: inline-flex !important;
  align-items: center !important;
  width: 24px !important;
  height: 16px !important;
  contain: none !important;
  overflow: visible !important;
}

[class*="runningWhaleStill"] {
  display: none !important;
}

[class*="runningWhaleAnimated"] {
  display: block !important;
  position: absolute !important;
  inset: 0 !important;
  background: none !important;
  mask: none !important;
  -webkit-mask: none !important;
  pointer-events: none !important;
}

[class*="runningIcon"]::before,
[class*="runningIcon"]::after,
[class*="runningWhaleAnimated"]::before,
[class*="runningWhaleAnimated"]::after {
  content: '' !important;
  position: absolute !important;
  top: 50% !important;
  width: 3.5px !important;
  height: 3.5px !important;
  margin-top: -1.75px !important;
  border-radius: 999px !important;
  background: currentColor !important;
  animation: lh-dot-wave 1.12s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite !important;
  will-change: transform, opacity !important;
}

[class*="runningIcon"]::before { left: 1px !important; animation-delay: 0ms !important; }
[class*="runningIcon"]::after { left: 7px !important; animation-delay: 130ms !important; }
[class*="runningWhaleAnimated"]::before { left: 13px !important; animation-delay: 260ms !important; }
[class*="runningWhaleAnimated"]::after { left: 19px !important; animation-delay: 390ms !important; }

@keyframes lh-dot-wave {
  0%, 58%, 100% {
    transform: translateY(0);
    opacity: 0.42;
  }
  28% {
    transform: translateY(-4px);
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  [class*="runningIcon"]::before,
  [class*="runningIcon"]::after,
  [class*="runningWhaleAnimated"]::before,
  [class*="runningWhaleAnimated"]::after {
    animation: none !important;
    opacity: 0.85 !important;
  }
}

/* \u2500\u2500 Turn-tail inline "Explored N sources" / "Added N memories" below action bar \u2500\u2500 */
[data-turn-tail] {
  display: flex !important;
  flex-direction: column !important;
  gap: 6px !important;
}

[data-turn-tail] > [data-clock],
[data-turn-tail] > [class*="actions"] {
  order: 1 !important;
}

[data-turn-tail] .lh-turn-memory-wrap,
[data-turn-tail] > :has(.lh-turn-memory-wrap) {
  order: 2 !important;
}

.lh-turn-memory-wrap {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  margin-top: 2px;
}

.lh-turn-meta-row {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.lh-turn-meta-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0;
  color: var(--dsw-alias-label-tertiary, #8c92a4);
  font-family: inherit;
  font-size: var(--dsh-content-font-size-secondary, 13px);
  font-weight: 400;
  line-height: calc(24px + var(--dsh-content-font-delta, 0px));
}

.lh-turn-meta-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: inherit;
  flex-shrink: 0;
}

.lh-turn-meta-label {
  max-width: 360px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* \u2500\u2500 Option 3: Minimalist Inline Dock Question Card (ask_user_question) \u2500\u2500 */
[data-question-key] {
  padding-top: 4px !important;
  padding-bottom: 12px !important;
}

[data-question-key] > section[class*="card"] {
  border: none !important;
  border-top: 2px solid var(--lh-accent, #8b5cf6) !important;
  border-radius: 0 0 10px 10px !important;
  background: linear-gradient(180deg, rgba(13, 14, 20, 0.94) 0%, rgba(8, 9, 13, 0.98) 100%) !important;
  box-shadow: none !important;
  padding: 0 0 8px !important;
}

[data-question-key] header[class*="header"] {
  padding: 12px 12px 0 16px !important;
  align-items: center !important;
}

[data-question-key] [class*="eyebrow"] {
  margin-bottom: 2px !important;
  font-size: 10.5px !important;
  font-weight: 600 !important;
  letter-spacing: 0.06em !important;
  text-transform: uppercase !important;
  color: var(--lh-accent-soft, #a78bfa) !important;
}

[data-question-key] [class*="questionTitle"] {
  margin: 4px 16px 2px !important;
}

[data-question-key] h2[class*="title"] {
  font-size: 14.5px !important;
  line-height: 21px !important;
  font-weight: 500 !important;
  color: #f4f5f8 !important;
}

[data-question-key] [class*="options"] {
  gap: 3px !important;
  margin-top: 6px !important;
  padding: 2px 10px !important;
}

[data-question-key] [data-option-row] {
  min-height: 36px !important;
  border-radius: 8px !important;
  border: 1px solid transparent !important;
  background: transparent !important;
}

[data-question-key] [data-option-row]:hover {
  background: rgba(255, 255, 255, 0.035) !important;
}

[data-question-key] [data-option-row][class*="optionSelected"],
[data-question-key] [data-option-row]:has(button[aria-checked="true"]) {
  background: var(--lh-accent-tint, rgba(139, 92, 246, 0.14)) !important;
  border-color: var(--lh-accent-border, rgba(167, 139, 250, 0.36)) !important;
}

[data-question-key] [data-option-row] button[class*="option"] {
  min-height: 36px !important;
  padding: 7px 10px !important;
  gap: 10px !important;
  align-items: center !important;
}

/* Single-select circular radio dot (Option 3) */
[data-question-key] [data-option-row] [class*="number"] {
  flex: 0 0 15px !important;
  width: 15px !important;
  height: 15px !important;
  margin-top: 0 !important;
  border-radius: 999px !important;
  border: 1.5px solid rgba(255, 255, 255, 0.28) !important;
  background: transparent !important;
  color: transparent !important;
  font-size: 0 !important;
  line-height: 0 !important;
  transition: border-color 120ms ease, background-color 120ms ease, box-shadow 120ms ease !important;
}

[data-question-key] [data-option-row] button[aria-checked="true"] [class*="number"] {
  border-color: var(--lh-accent, #8b5cf6) !important;
  background: var(--lh-accent, #8b5cf6) !important;
  box-shadow: inset 0 0 0 3px #0a0b10 !important;
}

/* Multi-select checkbox synced to accent */
[data-question-key] [class*="checkboxChecked"]::before {
  border-color: var(--lh-accent, #8b5cf6) !important;
  background: var(--lh-accent, #8b5cf6) !important;
}

[data-question-key] [class*="checkboxChecked"] {
  color: #ffffff !important;
}

[data-question-key] [class*="optionLabel"] {
  font-size: 13.5px !important;
  line-height: 20px !important;
  font-weight: 500 !important;
  color: #e6e8ef !important;
}

[data-question-key] [data-option-row] button[aria-checked="true"] [class*="optionLabel"] {
  color: #ffffff !important;
}

[data-question-key] [class*="description"] {
  font-size: 12.5px !important;
  line-height: 18px !important;
  color: #8b91a3 !important;
}

[data-question-key] [class*="badge"] {
  padding: 0 6px !important;
  border-radius: 999px !important;
  background: var(--lh-accent-tint, rgba(139, 92, 246, 0.16)) !important;
  color: var(--lh-accent-soft, #a78bfa) !important;
  border: 1px solid var(--lh-accent-border, rgba(167, 139, 250, 0.34)) !important;
  font-size: 10.5px !important;
  line-height: 17px !important;
  font-weight: 600 !important;
}

/* Custom inline reply row (Option 3 underline style) */
[data-question-key] [class*="customRow"] {
  min-height: 34px !important;
  padding: 6px 10px !important;
  gap: 10px !important;
  align-items: center !important;
  border: none !important;
  border-radius: 8px !important;
  background: transparent !important;
}

[data-question-key] [class*="customRow"]:hover {
  background: rgba(255, 255, 255, 0.025) !important;
}

[data-question-key] [class*="customRow"] [class*="number"] {
  flex: 0 0 15px !important;
  width: 15px !important;
  height: 15px !important;
  margin-top: 0 !important;
  border-radius: 999px !important;
  border: 1.5px solid rgba(255, 255, 255, 0.2) !important;
  background: transparent !important;
  color: transparent !important;
}

[data-question-key] [class*="customRow"] [class*="number"] svg {
  display: none !important;
}

[data-question-key] [class*="customRowActive"] [class*="number"],
[data-question-key] [class*="customRow"]:focus-within:not([class*="customRowYielded"]) [class*="number"] {
  border-color: var(--lh-accent, #8b5cf6) !important;
  background: var(--lh-accent, #8b5cf6) !important;
  box-shadow: inset 0 0 0 3px #0a0b10 !important;
}

[data-question-key] [class*="customInline"] {
  border-bottom: 1px solid rgba(255, 255, 255, 0.11) !important;
  padding-bottom: 2px !important;
  transition: border-color 140ms ease !important;
}

[data-question-key] [class*="customRow"]:focus-within [class*="customInline"] {
  border-bottom-color: var(--lh-accent-soft, #a78bfa) !important;
}

[data-question-key] [class*="fieldInput"] {
  font-size: 13px !important;
  line-height: 20px !important;
  color: #f4f5f8 !important;
  caret-color: var(--lh-accent, #8b5cf6) !important;
}

[data-question-key] [class*="fieldInput"]::placeholder {
  color: #6b7280 !important;
}

/* Footer: quiet pager + subtle Skip + crisp accent primary button */
[data-question-key] footer[class*="footer"] {
  margin-top: 8px !important;
  padding: 0 14px 0 16px !important;
}

[data-question-key] [class*="progress"] {
  font-size: 12px !important;
  color: #7c8294 !important;
}

[data-question-key] [class*="footerActions"] {
  gap: 8px !important;
}

[data-question-key] [class*="footerActions"] button {
  height: 30px !important;
  padding: 0 12px !important;
  border-radius: 7px !important;
  font-size: 12.5px !important;
  font-weight: 500 !important;
}

[data-question-key] [class*="footerActions"] button:first-child {
  border-color: transparent !important;
  background: transparent !important;
  color: #9ca3af !important;
}

[data-question-key] [class*="footerActions"] button:first-child:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.05) !important;
  color: #f3f4f6 !important;
}

[data-question-key] [class*="footerActions"] button:last-child {
  background: var(--lh-accent, #8b5cf6) !important;
  border-color: transparent !important;
  color: #ffffff !important;
}

[data-question-key] [class*="footerActions"] button:last-child:hover:not(:disabled) {
  background: var(--lh-accent-strong, #7c3aed) !important;
}

[data-question-key] [class*="footerActions"] button:last-child:disabled {
  opacity: 0.4 !important;
}

/* \u2500\u2500 3D Vault Galaxy Projected LOD Labels & Hover Tooltip \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 */
.lh-galaxy-region-badge {
  position: absolute;
  top: 0;
  left: 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 9px;
  border-radius: 999px;
  background: rgba(8, 10, 16, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.12);
  backdrop-filter: blur(8px);
  color: rgba(236, 240, 248, 0.88);
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  white-space: nowrap;
  user-select: none;
  will-change: transform, opacity;
}

.lh-galaxy-region-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  flex-shrink: 0;
}

.lh-galaxy-note-label {
  position: absolute;
  top: 0;
  left: 0;
  padding: 2px 7px;
  border-radius: 6px;
  background: rgba(6, 7, 11, 0.76);
  border: 1px solid rgba(255, 255, 255, 0.08);
  color: rgba(230, 235, 245, 0.9);
  font-size: 11.5px;
  font-weight: 500;
  line-height: 1.25;
  white-space: nowrap;
  user-select: none;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.9);
  will-change: transform, opacity;
}

.lh-galaxy-note-label-hub {
  color: #fff6de;
  border-color: rgba(251, 191, 36, 0.28);
  background: rgba(11, 11, 16, 0.84);
}

.lh-galaxy-note-label-active {
  color: #ffffff;
  border-color: var(--lh-accent-border, rgba(167, 139, 250, 0.55));
  background: rgba(14, 15, 24, 0.94);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.55);
}

.lh-galaxy-tooltip {
  position: absolute;
  z-index: 25;
  max-width: 240px;
  padding: 7px 10px;
  border-radius: 9px;
  background: rgba(9, 10, 15, 0.94);
  border: 1px solid rgba(255, 255, 255, 0.14);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(10px);
  pointer-events: none;
}

.lh-galaxy-tt-head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 2px;
}

.lh-galaxy-tt-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  flex-shrink: 0;
}

.lh-galaxy-tt-title {
  font-size: 12.5px;
  font-weight: 600;
  color: #f8fafc;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lh-galaxy-tt-meta {
  font-size: 11px;
  color: #94a3b8;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}
`;
function mountStyles() {
  if (typeof document === "undefined") return () => {
  };
  if (!document.documentElement.dataset.lhTheme) {
    document.documentElement.dataset.lhTheme = activeThemeStore.getSnapshot();
  }
  let tag = document.querySelector(`style[data-plugin-css="${STYLE_ID}"]`);
  if (!tag) {
    tag = document.createElement("style");
    tag.dataset.plugin = "llms-harness-ui";
    tag.dataset.pluginCss = STYLE_ID;
    tag.textContent = CSS_TEXT;
    document.head.appendChild(tag);
  }
  return () => {
    tag?.remove();
  };
}
function mountDocumentBranding() {
  if (typeof document === "undefined") return () => {
  };
  const applyTitle = () => {
    if (document.title !== "LLMs harness" && document.title.toLowerCase().includes("deepseek")) {
      document.title = "LLMs harness";
    } else if (!document.title || document.title === "DSH") {
      document.title = "LLMs harness";
    }
  };
  document.title = "LLMs harness";
  const titleEl = document.querySelector("title");
  const observer = titleEl ? new MutationObserver(() => applyTitle()) : null;
  if (titleEl && observer) {
    observer.observe(titleEl, { childList: true, characterData: true, subtree: true });
  }
  return () => {
    observer?.disconnect();
  };
}

// packages/llms-harness-ui/src/client/VaultSchedulePanel.tsx
var import_react10 = require("react");
var import_jsx_runtime10 = require("react/jsx-runtime");
var ALL_VAULT_FOLDERS = [
  "Core",
  "Atlas",
  "Notes",
  "Projects",
  "Daily"
];
var FOLDER_STAR_COLORS = {
  Core: "#fde6b4",
  Atlas: "#fbbf24",
  Notes: "#60a5fa",
  Projects: "#38bdf8",
  Daily: "#818cf8"
};
var constellationLoadPromise = null;
function loadConstellationBundle() {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Window unavailable"));
  }
  const existing = window.__LH_CONSTELLATION__;
  if (existing && typeof existing.mount === "function") {
    return Promise.resolve(existing);
  }
  if (constellationLoadPromise) return constellationLoadPromise;
  constellationLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `${getHarnessBasePrefix()}/assets/constellation.js`;
    script.async = true;
    script.onload = () => {
      const loaded = window.__LH_CONSTELLATION__;
      if (loaded && typeof loaded.mount === "function") {
        resolve(loaded);
      } else {
        constellationLoadPromise = null;
        reject(new Error("Constellation bundle loaded without __LH_CONSTELLATION__.mount"));
      }
    };
    script.onerror = () => {
      constellationLoadPromise = null;
      script.remove();
      reject(new Error("Failed to load /harness/assets/constellation.js"));
    };
    document.head.appendChild(script);
  });
  return constellationLoadPromise;
}
function estimateTokensClient(body) {
  const withoutH1 = body.replace(/^\s*#\s+[^\n]+\n*/, "").trim();
  if (!withoutH1) return 0;
  return Math.ceil(withoutH1.length / 3.6);
}
function openDiscordSettingsDialog() {
  if (typeof document === "undefined") return;
  const trigger = document.querySelector('button[aria-label*="Settings" i], button[title*="Settings" i]') ?? Array.from(document.querySelectorAll("button")).find(
    (b) => b.textContent?.trim().toLowerCase() === "settings"
  );
  trigger?.click();
  const clickDiscordTab = (attempt) => {
    const tabBtn = Array.from(
      document.querySelectorAll('[role="dialog"] button, [role="tablist"] button, nav button')
    ).find((b) => b.textContent?.trim() === "Discord");
    if (tabBtn) {
      tabBtn.click();
      return;
    }
    if (attempt < 10) {
      setTimeout(() => clickDiscordTab(attempt + 1), 60);
    }
  };
  setTimeout(() => clickDiscordTab(0), 80);
}
function AuthorBadge({ author }) {
  const hostConfigs = useHostConfigs();
  const lower = (author || "user").toLowerCase();
  const isGemma = lower.includes("gemma");
  const isQwen4 = lower.includes("qwen4") || lower.includes("qwen3.6");
  const isQwen38 = lower.includes("qwen3.8");
  const modelName = isGemma ? hostConfigs.configs["m/2"]?.displayName || "Gemma4-26B-A4B" : isQwen4 ? hostConfigs.configs["m/1"]?.displayName || "Qwen4-35B-A3B" : isQwen38 ? hostConfigs.configs["m/3"]?.displayName || "Qwen3.8-27B" : null;
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { className: "lh-vault-author-badge", children: [
    modelName && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(ModelPixelIcon, { name: modelName, size: 14 }),
    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { children: author || "user" })
  ] });
}
function VaultMarkdownRenderer({
  markdown,
  links,
  onOpenNote
}) {
  const linkLookup = (0, import_react10.useMemo)(() => {
    const map = /* @__PURE__ */ new Map();
    for (const l of links ?? []) {
      map.set(l.raw.trim().toLowerCase(), l.resolvedPath);
    }
    return map;
  }, [links]);
  const renderInline = (text, keyPrefix) => {
    const tokenRe = /(\[\[[^\[\]\n]+\]\]|`[^`\n]+`|\*\*[^*\n]+\*\*)/g;
    const parts = [];
    let lastIdx = 0;
    let m;
    let subIdx = 0;
    while ((m = tokenRe.exec(text)) !== null) {
      if (m.index > lastIdx) {
        parts.push(text.slice(lastIdx, m.index));
      }
      const tok = m[0];
      if (tok.startsWith("[[") && tok.endsWith("]]")) {
        const inner = tok.slice(2, -2).trim();
        const [beforePipe, alias] = inner.split("|").map((s) => s.trim());
        const targetRaw = (beforePipe || "").split("#")[0].trim();
        const display = alias || beforePipe || inner;
        const resolved = linkLookup.get(targetRaw.toLowerCase()) ?? null;
        if (resolved && onOpenNote) {
          parts.push(
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
              "button",
              {
                type: "button",
                className: "lh-wikilink lh-wikilink-resolved",
                onClick: () => onOpenNote(resolved),
                title: `Open ${resolved}`,
                children: [
                  "[[",
                  display,
                  "]]"
                ]
              },
              `${keyPrefix}-wl-${subIdx++}`
            )
          );
        } else {
          parts.push(
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
              "span",
              {
                className: "lh-wikilink lh-wikilink-unresolved",
                title: "Not created yet (unresolved link)",
                children: [
                  "[[",
                  display,
                  "]]"
                ]
              },
              `${keyPrefix}-wl-${subIdx++}`
            )
          );
        }
      } else if (tok.startsWith("`") && tok.endsWith("`")) {
        parts.push(
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("code", { className: "lh-md-inline-code", children: tok.slice(1, -1) }, `${keyPrefix}-code-${subIdx++}`)
        );
      } else if (tok.startsWith("**") && tok.endsWith("**")) {
        parts.push(/* @__PURE__ */ (0, import_jsx_runtime10.jsx)("strong", { children: tok.slice(2, -2) }, `${keyPrefix}-b-${subIdx++}`));
      }
      lastIdx = m.index + tok.length;
    }
    if (lastIdx < text.length) {
      parts.push(text.slice(lastIdx));
    }
    return parts;
  };
  const blocks = (0, import_react10.useMemo)(() => {
    const lines = markdown.replace(/\r\n/g, "\n").split("\n");
    const out = [];
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      if (line.trim().startsWith("```")) {
        const codeLines = [];
        i += 1;
        while (i < lines.length && !lines[i].trim().startsWith("```")) {
          codeLines.push(lines[i]);
          i += 1;
        }
        i += 1;
        out.push(
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("pre", { className: "lh-md-pre", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("code", { children: codeLines.join("\n") }) }, `pre-${i}`)
        );
        continue;
      }
      const hMatch = /^(#{1,4})\s+(.+?)\s*$/.exec(line);
      if (hMatch) {
        const level = hMatch[1].length;
        const content = renderInline(hMatch[2], `h-${i}`);
        if (level === 1) out.push(/* @__PURE__ */ (0, import_jsx_runtime10.jsx)("h2", { className: "lh-md-h1", children: content }, `h1-${i}`));
        else if (level === 2) out.push(/* @__PURE__ */ (0, import_jsx_runtime10.jsx)("h3", { className: "lh-md-h2", children: content }, `h2-${i}`));
        else out.push(/* @__PURE__ */ (0, import_jsx_runtime10.jsx)("h4", { className: "lh-md-h3", children: content }, `h3-${i}`));
        i += 1;
        continue;
      }
      if (/^\s*[-*]\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
          const itemText = lines[i].replace(/^\s*[-*]\s+/, "");
          items.push(/* @__PURE__ */ (0, import_jsx_runtime10.jsx)("li", { children: renderInline(itemText, `li-${i}`) }, `li-${i}`));
          i += 1;
        }
        out.push(
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("ul", { className: "lh-md-ul", children: items }, `ul-${i}`)
        );
        continue;
      }
      if (!line.trim()) {
        i += 1;
        continue;
      }
      out.push(
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("p", { className: "lh-md-p", children: renderInline(line, `p-${i}`) }, `p-${i}`)
      );
      i += 1;
    }
    return out;
  }, [markdown, linkLookup]);
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-md-body", children: blocks });
}
function MiniLocalConstellationGraph({
  centerPath,
  fullGraph,
  onSelectNote
}) {
  const containerRef = (0, import_react10.useRef)(null);
  const controllerRef = (0, import_react10.useRef)(null);
  const theme = (0, import_react10.useSyncExternalStore)(activeThemeStore.subscribe, activeThemeStore.getSnapshot);
  const accentHex = theme === "blue" ? "#3B82F6" : "#8B5CF6";
  const localData = (0, import_react10.useMemo)(() => {
    if (!fullGraph || fullGraph.nodes.length === 0) return null;
    const adj = /* @__PURE__ */ new Map();
    for (const l of fullGraph.links) {
      const s = typeof l.source === "object" ? l.source.id : l.source;
      const t = typeof l.target === "object" ? l.target.id : l.target;
      if (!adj.has(s)) adj.set(s, /* @__PURE__ */ new Set());
      if (!adj.has(t)) adj.set(t, /* @__PURE__ */ new Set());
      adj.get(s).add(t);
      adj.get(t).add(s);
    }
    const keep = /* @__PURE__ */ new Set([centerPath]);
    const depth1 = adj.get(centerPath) ?? /* @__PURE__ */ new Set();
    for (const d1 of depth1) {
      if (d1.startsWith("ghost:")) continue;
      keep.add(d1);
      const depth2 = adj.get(d1) ?? /* @__PURE__ */ new Set();
      for (const d2 of depth2) {
        if (!d2.startsWith("ghost:")) keep.add(d2);
      }
    }
    const nodes = fullGraph.nodes.filter((n) => keep.has(n.id)).map((n) => ({
      ...n,
      isCore: n.id === centerPath
    }));
    const links = fullGraph.links.filter((l) => {
      const s = typeof l.source === "object" ? l.source.id : l.source;
      const t = typeof l.target === "object" ? l.target.id : l.target;
      return keep.has(s) && keep.has(t);
    }).map((l) => ({
      source: typeof l.source === "object" ? l.source.id : l.source,
      target: typeof l.target === "object" ? l.target.id : l.target
    }));
    return { nodes, links };
  }, [centerPath, fullGraph]);
  (0, import_react10.useEffect)(() => {
    const el = containerRef.current;
    if (!el || !localData) return;
    let cancelled = false;
    loadConstellationBundle().then((mod) => {
      if (cancelled || !containerRef.current) return;
      if (controllerRef.current) {
        controllerRef.current.update(localData);
        return;
      }
      controllerRef.current = mod.mount(containerRef.current, localData, {
        mode: "mini",
        accentHex,
        showAllLabels: true,
        reducedMotion: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false,
        onNodeSelect: (node) => {
          if (node && !node.ghost && node.id !== centerPath) {
            onSelectNote(node.id);
          }
        },
        onNodeOpen: (node) => {
          if (node && !node.ghost) {
            onSelectNote(node.id);
          }
        }
      });
    }).catch(() => {
    });
    return () => {
      cancelled = true;
    };
  }, [localData, centerPath]);
  (0, import_react10.useEffect)(() => {
    controllerRef.current?.setAccent(accentHex);
  }, [accentHex]);
  (0, import_react10.useEffect)(() => {
    return () => {
      controllerRef.current?.dispose();
      controllerRef.current = null;
    };
  }, []);
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-mini-graph-wrap", children: [
    /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-mini-graph-label", children: [
      "Local Constellation (",
      localData?.nodes.length ?? 1,
      " ",
      (localData?.nodes.length ?? 1) === 1 ? "star" : "stars",
      ", depth \u2264 2)"
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { ref: containerRef, className: "lh-mini-graph-canvas" })
  ] });
}
function formatClockHm(date = /* @__PURE__ */ new Date()) {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}
var SCREENSAVER_CORNER_CLASSES = [
  "lh-ss-corner-bl",
  "lh-ss-corner-br",
  "lh-ss-corner-tr",
  "lh-ss-corner-tl"
];
function ConstellationTabView({
  tabItems,
  folderCounts,
  onSwitchTab,
  onOpenNoteInLibrary
}) {
  const pageRef = (0, import_react10.useRef)(null);
  const topbarRef = (0, import_react10.useRef)(null);
  const containerRef = (0, import_react10.useRef)(null);
  const controllerRef = (0, import_react10.useRef)(null);
  const theme = (0, import_react10.useSyncExternalStore)(activeThemeStore.subscribe, activeThemeStore.getSnapshot);
  const syncVer = (0, import_react10.useSyncExternalStore)(
    vaultSyncVersionStore.subscribe,
    vaultSyncVersionStore.getSnapshot
  );
  const vaultChanged = (0, import_react10.useSyncExternalStore)(
    vaultChangedPathsStore.subscribe,
    vaultChangedPathsStore.getSnapshot
  );
  const engineState = useEngineState();
  const telemetry = useTelemetry();
  const keepAwake = useKeepAwake();
  const gpuJob = useGpuJob();
  const hostConfigs = useHostConfigs();
  const accentHex = theme === "blue" ? "#3B82F6" : "#8B5CF6";
  const [rawGraph, setRawGraph] = (0, import_react10.useState)(null);
  const [selectedNode, setSelectedNode] = (0, import_react10.useState)(null);
  const [selectedDetail, setSelectedDetail] = (0, import_react10.useState)(null);
  const [searchQuery, setSearchQuery] = (0, import_react10.useState)("");
  const [enabledFolders, setEnabledFolders] = (0, import_react10.useState)(() => {
    const init = {};
    for (const f of ALL_VAULT_FOLDERS) init[f] = true;
    return init;
  });
  const [showAllLabels, setShowAllLabels] = (0, import_react10.useState)(true);
  const [showOrphans, setShowOrphans] = (0, import_react10.useState)(true);
  const [showGhosts, setShowGhosts] = (0, import_react10.useState)(true);
  const [reducedMotion, setReducedMotion] = (0, import_react10.useState)(() => {
    try {
      const saved = localStorage.getItem("llms-harness:constellation-reduced-motion");
      if (saved !== null) return saved === "true";
      return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    } catch {
      return false;
    }
  });
  const [screensaverActive, setScreensaverActive] = (0, import_react10.useState)(false);
  const [hudVisible, setHudVisible] = (0, import_react10.useState)(true);
  const [cornerIdx, setCornerIdx] = (0, import_react10.useState)(1);
  const [browserWakeLockActive, setBrowserWakeLockActive] = (0, import_react10.useState)(false);
  const [clockText, setClockText] = (0, import_react10.useState)(() => formatClockHm());
  const screensaverActiveRef = (0, import_react10.useRef)(false);
  const usedNativeFullscreenRef = (0, import_react10.useRef)(false);
  const wakeLockRef = (0, import_react10.useRef)(null);
  const hudIdleTimerRef = (0, import_react10.useRef)(null);
  (0, import_react10.useEffect)(() => {
    const bar = topbarRef.current;
    const page = pageRef.current;
    if (!bar || !page) return;
    const syncTopbarHeight = () => {
      page.style.setProperty("--lh-topbar-h", `${Math.ceil(bar.getBoundingClientRect().height)}px`);
    };
    syncTopbarHeight();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(syncTopbarHeight);
    ro.observe(bar);
    return () => ro.disconnect();
  }, []);
  const acquireBrowserWakeLock = (0, import_react10.useCallback)(async () => {
    try {
      const nav = navigator;
      if (!nav.wakeLock?.request) return;
      const sentinel = await nav.wakeLock.request("screen");
      wakeLockRef.current = sentinel;
      setBrowserWakeLockActive(true);
    } catch {
      setBrowserWakeLockActive(false);
    }
  }, []);
  const releaseBrowserWakeLock = (0, import_react10.useCallback)(async () => {
    const sentinel = wakeLockRef.current;
    wakeLockRef.current = null;
    setBrowserWakeLockActive(false);
    if (sentinel) {
      try {
        await sentinel.release();
      } catch {
      }
    }
  }, []);
  const armHudHideTimer = (0, import_react10.useCallback)(() => {
    if (hudIdleTimerRef.current) {
      clearTimeout(hudIdleTimerRef.current);
      hudIdleTimerRef.current = null;
    }
    if (!screensaverActiveRef.current) return;
    hudIdleTimerRef.current = setTimeout(() => {
      if (screensaverActiveRef.current) {
        setHudVisible(false);
      }
    }, 3e3);
  }, []);
  const exitScreensaver = (0, import_react10.useCallback)(() => {
    if (!screensaverActiveRef.current) return;
    screensaverActiveRef.current = false;
    usedNativeFullscreenRef.current = false;
    setScreensaverActive(false);
    setHudVisible(true);
    if (hudIdleTimerRef.current) {
      clearTimeout(hudIdleTimerRef.current);
      hudIdleTimerRef.current = null;
    }
    void releaseBrowserWakeLock();
    void fetchHarnessJson("/keep-awake", {
      method: "POST",
      body: JSON.stringify({ enabled: false, leaseId: "screensaver" })
    }).then((res) => {
      if (res?.status) keepAwakeStore.set(res.status);
    }).catch(() => {
    });
    if (typeof document !== "undefined" && document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => {
      });
    }
    controllerRef.current?.setOptions({ screensaver: false });
    setTimeout(() => controllerRef.current?.resize(), 60);
  }, [releaseBrowserWakeLock]);
  const enterScreensaver = (0, import_react10.useCallback)(() => {
    if (screensaverActiveRef.current) return;
    screensaverActiveRef.current = true;
    usedNativeFullscreenRef.current = false;
    setScreensaverActive(true);
    setHudVisible(true);
    setClockText(formatClockHm());
    try {
      ;
      document.activeElement?.blur?.();
    } catch {
    }
    void fetchHarnessJson("/keep-awake", {
      method: "POST",
      body: JSON.stringify({
        enabled: true,
        leaseId: "screensaver",
        reason: "Constellation Screensaver"
      })
    }).then((res) => {
      if (res?.status) keepAwakeStore.set(res.status);
    }).catch(() => {
    });
    void acquireBrowserWakeLock();
    try {
      const el = pageRef.current;
      if (el && typeof el.requestFullscreen === "function") {
        void Promise.resolve(el.requestFullscreen()).then(() => {
          if (screensaverActiveRef.current) usedNativeFullscreenRef.current = true;
        }).catch(() => {
          usedNativeFullscreenRef.current = false;
        });
      }
    } catch {
      usedNativeFullscreenRef.current = false;
    }
    controllerRef.current?.setOptions({ screensaver: true });
    setTimeout(() => controllerRef.current?.resize(), 60);
    armHudHideTimer();
  }, [acquireBrowserWakeLock, armHudHideTimer]);
  (0, import_react10.useEffect)(() => {
    if (!screensaverActive) return;
    armHudHideTimer();
    const clockTimer = setInterval(() => setClockText(formatClockHm()), 15e3);
    const cornerTimer = setInterval(() => setCornerIdx((i) => (i + 1) % 4), 5 * 6e4);
    const onUserActivity = () => {
      setHudVisible(true);
      armHudHideTimer();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible" && screensaverActiveRef.current) {
        void acquireBrowserWakeLock();
      }
    };
    const onFullscreenChange = () => {
      if (usedNativeFullscreenRef.current && !document.fullscreenElement && screensaverActiveRef.current) {
        exitScreensaver();
      }
    };
    window.addEventListener("pointermove", onUserActivity, { passive: true });
    window.addEventListener("keydown", onUserActivity);
    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => {
      clearInterval(clockTimer);
      clearInterval(cornerTimer);
      window.removeEventListener("pointermove", onUserActivity);
      window.removeEventListener("keydown", onUserActivity);
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
    };
  }, [screensaverActive, acquireBrowserWakeLock, armHudHideTimer, exitScreensaver]);
  (0, import_react10.useEffect)(() => {
    return () => {
      if (hudIdleTimerRef.current) clearTimeout(hudIdleTimerRef.current);
      if (screensaverActiveRef.current) {
        screensaverActiveRef.current = false;
        void releaseBrowserWakeLock();
        void fetchHarnessJson("/keep-awake", {
          method: "POST",
          body: JSON.stringify({ enabled: false, leaseId: "screensaver" })
        }).catch(() => {
        });
        if (typeof document !== "undefined" && document.fullscreenElement) {
          void document.exitFullscreen?.().catch(() => {
          });
        }
      }
    };
  }, [releaseBrowserWakeLock]);
  (0, import_react10.useEffect)(() => {
    fetchHarnessJson("/vault/graph").then((data) => setRawGraph(data)).catch(() => {
    });
  }, [syncVer]);
  (0, import_react10.useEffect)(() => {
    if (!vaultChanged || !controllerRef.current) return;
    for (const p of vaultChanged.paths) {
      controllerRef.current.flareNode(p);
    }
  }, [vaultChanged]);
  (0, import_react10.useEffect)(() => {
    const onKey = (e) => {
      if (e.key === "Escape") {
        if (screensaverActiveRef.current) {
          exitScreensaver();
        } else if (selectedNode) {
          setSelectedNode(null);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedNode, exitScreensaver]);
  (0, import_react10.useEffect)(() => {
    if (!selectedNode || selectedNode.ghost) {
      setSelectedDetail(null);
      return;
    }
    fetchHarnessJson(
      `/vault/note?path=${encodeURIComponent(selectedNode.id)}`
    ).then((res) => setSelectedDetail(res.note)).catch(() => setSelectedDetail(null));
  }, [selectedNode]);
  const filteredGraph = (0, import_react10.useMemo)(() => {
    if (!rawGraph) return null;
    const nodes = rawGraph.nodes.filter((n) => {
      if (n.isCore) return true;
      if (n.ghost) return showGhosts;
      if (!enabledFolders[n.folder]) return false;
      if (!showOrphans && (n.degree || 0) === 0) return false;
      return true;
    }).map((n) => ({ ...n }));
    const allowedIds = new Set(nodes.map((n) => n.id));
    const links = rawGraph.links.filter((l) => {
      const s = typeof l.source === "object" ? l.source.id : l.source;
      const t = typeof l.target === "object" ? l.target.id : l.target;
      return allowedIds.has(s) && allowedIds.has(t);
    }).map((l) => ({
      source: typeof l.source === "object" ? l.source.id : l.source,
      target: typeof l.target === "object" ? l.target.id : l.target
    }));
    return { nodes, links };
  }, [rawGraph, enabledFolders, showOrphans, showGhosts]);
  (0, import_react10.useEffect)(() => {
    if (!filteredGraph || !containerRef.current) return;
    let cancelled = false;
    loadConstellationBundle().then((mod) => {
      if (cancelled || !containerRef.current) return;
      if (controllerRef.current) {
        controllerRef.current.update(filteredGraph);
        return;
      }
      controllerRef.current = mod.mount(containerRef.current, filteredGraph, {
        mode: "fullscreen",
        accentHex,
        showAllLabels,
        reducedMotion,
        onNodeSelect: (node) => setSelectedNode(node),
        onNodeOpen: (node) => {
          if (!node.ghost) {
            onOpenNoteInLibrary(node.id);
          }
        }
      });
    }).catch(() => {
    });
    return () => {
      cancelled = true;
    };
  }, [filteredGraph]);
  (0, import_react10.useEffect)(() => {
    controllerRef.current?.setAccent(accentHex);
  }, [accentHex]);
  (0, import_react10.useEffect)(() => {
    controllerRef.current?.setOptions({ reducedMotion, showAllLabels });
    try {
      localStorage.setItem("llms-harness:constellation-reduced-motion", String(reducedMotion));
    } catch {
    }
  }, [reducedMotion, showAllLabels]);
  (0, import_react10.useEffect)(() => {
    return () => {
      if (controllerRef.current) {
        controllerRef.current.dispose();
        controllerRef.current = null;
      }
    };
  }, []);
  const searchMatches = (0, import_react10.useMemo)(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || !filteredGraph) return [];
    return filteredGraph.nodes.filter(
      (n) => !n.ghost && (n.title.toLowerCase().includes(q) || n.id.toLowerCase().includes(q))
    );
  }, [searchQuery, filteredGraph]);
  (0, import_react10.useEffect)(() => {
    controllerRef.current?.highlightSearch(searchMatches.map((m) => m.id));
  }, [searchMatches]);
  const totalRealStars = (0, import_react10.useMemo)(
    () => rawGraph ? rawGraph.nodes.filter((n) => !n.ghost).length : 0,
    [rawGraph]
  );
  const activeModelDisplayName = (0, import_react10.useMemo)(() => {
    if (engineState.status !== "ready" && engineState.status !== "loading") return null;
    const cfgs = Object.values(hostConfigs.configs);
    const found = cfgs.find(
      (c) => engineState.modelId && c.dshModelId === engineState.modelId || engineState.routerName && c.routerName === engineState.routerName
    );
    return found?.displayName ?? engineState.routerName ?? null;
  }, [engineState.status, engineState.modelId, engineState.routerName, hostConfigs.configs]);
  const latestReq = telemetry.latestRequest;
  const ctxPct = latestReq && latestReq.ctxSize > 0 ? Math.min(100, Math.round(latestReq.ctxUsed / latestReq.ctxSize * 100)) : null;
  const vramUsedGb = telemetry.system.vramUsedMiB !== null ? (telemetry.system.vramUsedMiB / 1024).toFixed(1) : null;
  const vramTotalGb = telemetry.system.vramTotalMiB !== null ? (telemetry.system.vramTotalMiB / 1024).toFixed(1) : null;
  const keepAwakeLive = keepAwake.active || browserWakeLockActive;
  const hideHud = screensaverActive && !hudVisible;
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
    "div",
    {
      ref: pageRef,
      className: `lh-constellation-page${screensaverActive ? " lh-constellation-screensaver-fixed" : ""}${hideHud ? " lh-screensaver-hud-hidden" : ""}`,
      "aria-label": "3D Vault Galaxy",
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { ref: containerRef, className: "lh-constellation-canvas" }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("header", { ref: topbarRef, className: "lh-constellation-floating-topbar", children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-constellation-hud-left", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-constellation-brand", children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(BrainOutlineIcon, { size: 16, className: "lh-vault-accent-icon" }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("strong", { children: "Constellation" })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("nav", { className: "lh-constellation-tab-pills", role: "tablist", "aria-label": "Vault Tabs", children: tabItems.map(([id, label]) => /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
              "button",
              {
                type: "button",
                role: "tab",
                "aria-selected": id === "constellation",
                className: `lh-constellation-tab-pill ${id === "constellation" ? "lh-constellation-tab-pill-active" : ""}`,
                onClick: () => {
                  if (screensaverActive) exitScreensaver();
                  onSwitchTab(id);
                },
                children: label
              },
              id
            )) })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-constellation-hud-right", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-constellation-search-box", children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
                "input",
                {
                  className: "lh-input lh-input-sm",
                  placeholder: "Flare & frame stars\u2026",
                  value: searchQuery,
                  onChange: (e) => setSearchQuery(e.target.value)
                }
              ),
              searchMatches.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-constellation-search-dropdown", children: searchMatches.slice(0, 8).map((m) => /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
                "button",
                {
                  type: "button",
                  className: "lh-constellation-search-item",
                  onClick: () => {
                    controllerRef.current?.focus(m.id);
                    setSearchQuery("");
                  },
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { className: "lh-constellation-search-item-left", children: [
                      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
                        "span",
                        {
                          className: "lh-folder-dot",
                          style: { background: FOLDER_STAR_COLORS[m.folder] || "#fff" }
                        }
                      ),
                      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { children: m.title })
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { className: "lh-muted lh-mono", children: [
                      m.folder,
                      "/"
                    ] })
                  ]
                },
                m.id
              )) })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { className: "lh-constellation-stat-pill lh-mono", children: [
              filteredGraph?.nodes.length ?? 0,
              " stars \xB7 ",
              filteredGraph?.links.length ?? 0,
              " links"
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
              "button",
              {
                type: "button",
                className: `lh-btn-sm ${screensaverActive ? "lh-btn-primary" : "lh-btn-secondary"}`,
                onClick: () => {
                  if (screensaverActive) {
                    exitScreensaver();
                  } else {
                    enterScreensaver();
                  }
                },
                title: screensaverActive ? "Exit Full-Screen Screensaver (Esc)" : "Enter Full-Screen Screensaver with Screen & OS Keep-Awake",
                children: screensaverActive ? "Exit Screensaver" : "Screensaver"
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
              "span",
              {
                className: "lh-readonly-pill lh-mono",
                title: "Vault files are created and edited exclusively by your AI agents",
                children: "Agent-Managed \xB7 Read-Only"
              }
            )
          ] })
        ] }),
        rawGraph && totalRealStars <= 1 && /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-constellation-empty-hint", children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-folder-dot", style: { background: "#FFF4D6", marginRight: 0 } }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("strong", { children: "Fresh Vault (1 star)" }),
            " \u2014 Only Core Profile exists. Ask Gemma or Qwen to save memories or project notes to grow the constellation."
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-constellation-bottom-hud", children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-constellation-filters", children: ALL_VAULT_FOLDERS.map((folder) => /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
            "button",
            {
              type: "button",
              className: `lh-folder-chip ${enabledFolders[folder] ? "lh-folder-chip-on" : ""}`,
              onClick: () => setEnabledFolders((prev) => ({ ...prev, [folder]: !prev[folder] })),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
                  "span",
                  {
                    className: "lh-folder-dot",
                    style: { background: FOLDER_STAR_COLORS[folder] }
                  }
                ),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { children: folder }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-folder-chip-count lh-mono", children: folderCounts[folder] ?? 0 })
              ]
            },
            folder
          )) }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-hud-divider", "aria-hidden": "true" }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("label", { className: "lh-constellation-toggle", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
              "input",
              {
                type: "checkbox",
                checked: showAllLabels,
                onChange: (e) => setShowAllLabels(e.target.checked)
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { children: "Labels" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("label", { className: "lh-constellation-toggle", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
              "input",
              {
                type: "checkbox",
                checked: showOrphans,
                onChange: (e) => setShowOrphans(e.target.checked)
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { children: "Unlinked" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("label", { className: "lh-constellation-toggle", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
              "input",
              {
                type: "checkbox",
                checked: showGhosts,
                onChange: (e) => setShowGhosts(e.target.checked)
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { children: "Ghost links" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("label", { className: "lh-constellation-toggle", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
              "input",
              {
                type: "checkbox",
                checked: reducedMotion,
                onChange: (e) => setReducedMotion(e.target.checked)
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { children: "Reduced motion" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
            "button",
            {
              type: "button",
              className: "lh-btn-secondary lh-btn-sm",
              onClick: () => controllerRef.current?.resetCamera(),
              children: "Reset view"
            }
          )
        ] }),
        selectedNode && /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("aside", { className: "lh-constellation-slideover", "aria-label": "Note Preview", children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-constellation-preview-head", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { style: { minWidth: 0 }, children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-constellation-preview-title", children: selectedNode.title }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-muted lh-mono", style: { fontSize: 11, wordBreak: "break-all" }, children: selectedNode.ghost ? "Unresolved wiki-link (ghost star)" : `${selectedNode.id} \xB7 ${selectedNode.degree} links` })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
              "button",
              {
                type: "button",
                className: "lh-chip-x",
                onClick: () => setSelectedNode(null),
                "aria-label": "Close preview",
                children: "\xD7"
              }
            )
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-constellation-slideover-body", children: selectedNode.ghost ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-muted", style: { fontSize: 12.5 }, children: "Not created yet (unresolved link). Agents create notes automatically when needed \u2014 this UI is read-only." }) : selectedDetail ? /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(import_jsx_runtime10.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-book-meta-grid", children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-meta-cell", children: [
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-meta-label", children: "Genre (Shelf)" }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { className: "lh-meta-val", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
                    "span",
                    {
                      className: "lh-folder-dot",
                      style: { background: FOLDER_STAR_COLORS[selectedDetail.folder] || "#CFE0FF", marginRight: 0 }
                    }
                  ),
                  selectedDetail.folder,
                  "/"
                ] })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-meta-cell", children: [
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-meta-label", children: "Type" }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-meta-val lh-mono", children: selectedDetail.type })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-meta-cell", children: [
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-meta-label", children: "Writer" }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-meta-val", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(AuthorBadge, { author: selectedDetail.author }) })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-meta-cell", children: [
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-meta-label", children: "Created \xB7 Edited" }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { className: "lh-meta-val lh-mono", children: [
                  (selectedDetail.created || "").slice(5, 10),
                  " \xB7",
                  " ",
                  (selectedDetail.updated || "").slice(5, 16).replace("T", " ")
                ] })
              ] })
            ] }),
            selectedDetail.tags.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-tag-row", children: selectedDetail.tags.map((t) => /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { className: "lh-mini-chip lh-mono", children: [
              "#",
              t
            ] }, t)) }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-slideover-md", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
              VaultMarkdownRenderer,
              {
                markdown: selectedDetail.body,
                links: selectedDetail.links,
                onOpenNote: (p) => controllerRef.current?.focus(p)
              }
            ) }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-muted lh-mono", style: { fontSize: 11 }, children: [
              selectedDetail.links.length,
              " outgoing links \xB7 ",
              selectedDetail.backlinks.length,
              " backlinks"
            ] })
          ] }) : /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-muted", style: { fontSize: 12 }, children: "Loading preview\u2026" }) }),
          selectedDetail && !selectedNode.ghost && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-constellation-slideover-foot", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
            "button",
            {
              type: "button",
              className: "lh-btn-primary",
              style: { width: "100%" },
              onClick: () => {
                if (screensaverActive) exitScreensaver();
                onOpenNoteInLibrary(selectedDetail.path);
              },
              children: "Open in Notes \u2192"
            }
          ) })
        ] }),
        screensaverActive && /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
          "div",
          {
            className: `lh-screensaver-status-pill ${SCREENSAVER_CORNER_CLASSES[cornerIdx]}`,
            role: "status",
            "aria-live": "polite",
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-ss-clock lh-mono", children: clockText }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-ss-sep", "aria-hidden": "true", children: "\xB7" }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-ss-model", children: gpuJob.activeGpuJob ? `GPU Job: ${gpuJob.activeGpuJob.title} \xB7 ${Math.max(0, Math.round((Date.now() - gpuJob.activeGpuJob.startedAt) / 6e4))}m` : activeModelDisplayName ? engineState.status === "loading" ? `Loading ${activeModelDisplayName}\u2026` : activeModelDisplayName : "Idle \xB7 0 MiB VRAM" }),
              gpuJob.activeGpuJob && Object.keys(gpuJob.activeGpuJob.lastMetrics).length > 0 && /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(import_jsx_runtime10.Fragment, { children: [
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-ss-sep", "aria-hidden": "true", children: "\xB7" }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-mono", children: Object.entries(gpuJob.activeGpuJob.lastMetrics).slice(0, 2).map(([k, v]) => `${k}=${v}`).join(" ") })
              ] }),
              !gpuJob.activeGpuJob && activeModelDisplayName && ctxPct !== null && /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(import_jsx_runtime10.Fragment, { children: [
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-ss-sep", "aria-hidden": "true", children: "\xB7" }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { className: "lh-mono", children: [
                  ctxPct,
                  "% ctx"
                ] })
              ] }),
              !gpuJob.activeGpuJob && activeModelDisplayName && latestReq?.decodeTps && /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(import_jsx_runtime10.Fragment, { children: [
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-ss-sep", "aria-hidden": "true", children: "\xB7" }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { className: "lh-mono", children: [
                  latestReq.decodeTps.toFixed(1),
                  " t/s"
                ] })
              ] }),
              vramUsedGb !== null && vramTotalGb !== null && /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(import_jsx_runtime10.Fragment, { children: [
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-ss-sep", "aria-hidden": "true", children: "\xB7" }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { className: "lh-mono", children: [
                  vramUsedGb,
                  "/",
                  vramTotalGb,
                  " GB VRAM",
                  telemetry.system.gpuTempC !== null ? ` \xB7 ${Math.round(telemetry.system.gpuTempC)}\xB0C` : ""
                ] })
              ] }),
              keepAwakeLive && /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(import_jsx_runtime10.Fragment, { children: [
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-ss-sep", "aria-hidden": "true", children: "\xB7" }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { className: "lh-ss-wake", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-ss-wake-dot", "aria-hidden": "true" }),
                  "Keep-Awake Active"
                ] })
              ] })
            ]
          }
        )
      ]
    }
  );
}
function VaultSidebarIcon({ size = 16 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(BrainOutlineIcon, { size });
}
function VaultScheduleMainPanel() {
  const [tab, setTab] = (0, import_react10.useState)("constellation");
  const syncVer = (0, import_react10.useSyncExternalStore)(
    vaultSyncVersionStore.subscribe,
    vaultSyncVersionStore.getSnapshot
  );
  const navReq = (0, import_react10.useSyncExternalStore)(
    vaultNavigationStore.subscribe,
    vaultNavigationStore.getSnapshot
  );
  const constellationOpen = (0, import_react10.useSyncExternalStore)(
    constellationModalOpenStore.subscribe,
    constellationModalOpenStore.getSnapshot
  );
  const [tree, setTree] = (0, import_react10.useState)({
    folders: ALL_VAULT_FOLDERS.map((f) => ({ folder: f, count: 0 })),
    notes: [],
    proposalsCount: 0,
    ftsDegraded: false
  });
  const [scheduleItems, setScheduleItems] = (0, import_react10.useState)([]);
  const [missedEvents, setMissedEvents] = (0, import_react10.useState)([]);
  const [timerStatus, setTimerStatus] = (0, import_react10.useState)(null);
  const [notifyCfg, setNotifyCfg] = (0, import_react10.useState)(null);
  const [fullGraph, setFullGraph] = (0, import_react10.useState)(null);
  const hostConfigs = useHostConfigs();
  const slotShortNames = (0, import_react10.useMemo)(
    () => ({
      planner: hostConfigs.configs["m/1"]?.shortName || "Qwen4",
      assistant: hostConfigs.configs["m/2"]?.shortName || "Gemma",
      coder: hostConfigs.configs["m/3"]?.shortName || "Qwen3.8"
    }),
    [hostConfigs.configs]
  );
  const [schedTitle, setSchedTitle] = (0, import_react10.useState)("");
  const [schedDate, setSchedDate] = (0, import_react10.useState)(() => (/* @__PURE__ */ new Date()).toISOString().slice(0, 10));
  const [schedTime, setSchedTime] = (0, import_react10.useState)("18:00");
  const [schedRepeat, setSchedRepeat] = (0, import_react10.useState)("none");
  const [schedRemindMin, setSchedRemindMin] = (0, import_react10.useState)(15);
  const [schedCat, setSchedCat] = (0, import_react10.useState)("reminder");
  const [schedDesktop, setSchedDesktop] = (0, import_react10.useState)(true);
  const [schedDiscord, setSchedDiscord] = (0, import_react10.useState)(true);
  const [notifyFeedback, setNotifyFeedback] = (0, import_react10.useState)(null);
  const [next7Expanded, setNext7Expanded] = (0, import_react10.useState)(true);
  const [selectedFolder, setSelectedFolder] = (0, import_react10.useState)("all");
  const [noteWriterFilter, setNoteWriterFilter] = (0, import_react10.useState)("all");
  const [noteSearch, setNoteSearch] = (0, import_react10.useState)("");
  const [searchResults, setSearchResults] = (0, import_react10.useState)(null);
  const [selectedNotePath, setSelectedNotePath] = (0, import_react10.useState)("Core/Shogun.md");
  const [activeNote, setActiveNote] = (0, import_react10.useState)(null);
  const [coreBody, setCoreBody] = (0, import_react10.useState)("");
  const [coreMaxTokens, setCoreMaxTokens] = (0, import_react10.useState)(800);
  const [coreUpdated, setCoreUpdated] = (0, import_react10.useState)("");
  const [coreDetail, setCoreDetail] = (0, import_react10.useState)(null);
  const [libraryToc, setLibraryToc] = (0, import_react10.useState)(null);
  const [tocExpanded, setTocExpanded] = (0, import_react10.useState)(true);
  const [proposals, setProposals] = (0, import_react10.useState)([]);
  const [proposalFeedback, setProposalFeedback] = (0, import_react10.useState)(null);
  const [activityItems, setActivityItems] = (0, import_react10.useState)([]);
  const [activityAuthor, setActivityAuthor] = (0, import_react10.useState)("all");
  const [activityFolder, setActivityFolder] = (0, import_react10.useState)("all");
  const [expandedDiffHash, setExpandedDiffHash] = (0, import_react10.useState)(null);
  const [diffTextByHash, setDiffTextByHash] = (0, import_react10.useState)({});
  const [undoConfirmHash, setUndoConfirmHash] = (0, import_react10.useState)(null);
  const refreshVaultAndSchedule = (0, import_react10.useCallback)(async () => {
    try {
      const [treeRes, schedRes, timerRes, notifyRes] = await Promise.all([
        fetchHarnessJson("/vault/tree"),
        fetchHarnessJson(
          "/schedule?range=all"
        ),
        fetchHarnessJson("/notify/timer"),
        fetchHarnessJson("/notify/config")
      ]);
      setTree(treeRes);
      setScheduleItems(schedRes.items);
      setMissedEvents(schedRes.missed);
      setTimerStatus(timerRes);
      setNotifyCfg(notifyRes);
    } catch {
    }
  }, []);
  (0, import_react10.useEffect)(() => {
    void refreshVaultAndSchedule();
  }, [refreshVaultAndSchedule, syncVer]);
  (0, import_react10.useEffect)(() => {
    if (!navReq) return;
    setTab(navReq.tab);
    if (navReq.notePath) {
      setSelectedNotePath(navReq.notePath);
    }
  }, [navReq]);
  (0, import_react10.useEffect)(() => {
    if (constellationOpen) {
      setTab("constellation");
      constellationModalOpenStore.set(false);
    }
  }, [constellationOpen]);
  (0, import_react10.useEffect)(() => {
    if (tab !== "notes") return;
    fetchHarnessJson("/vault/graph").then((g) => setFullGraph(g)).catch(() => {
    });
  }, [tab, syncVer]);
  (0, import_react10.useEffect)(() => {
    if (tab !== "notes" || !selectedNotePath) return;
    fetchHarnessJson(
      `/vault/note?path=${encodeURIComponent(selectedNotePath)}`
    ).then((res) => {
      setActiveNote(res.note);
    }).catch(() => setActiveNote(null));
  }, [tab, selectedNotePath, syncVer]);
  (0, import_react10.useEffect)(() => {
    const q = noteSearch.trim();
    if (!q) {
      setSearchResults(null);
      return;
    }
    const timer = setTimeout(() => {
      const folderParam = selectedFolder !== "all" ? `&folder=${encodeURIComponent(selectedFolder)}` : "";
      fetchHarnessJson(
        `/vault/search?q=${encodeURIComponent(q)}${folderParam}&limit=20`
      ).then((res) => setSearchResults(res.hits)).catch(() => setSearchResults([]));
    }, 200);
    return () => clearTimeout(timer);
  }, [noteSearch, selectedFolder, syncVer]);
  (0, import_react10.useEffect)(() => {
    if (tab !== "memory") return;
    Promise.all([
      fetchHarnessJson("/vault/profile"),
      fetchHarnessJson("/vault/proposals"),
      fetchHarnessJson(
        `/vault/note?path=${encodeURIComponent("Core/Shogun.md")}`
      ).catch(() => null),
      fetchHarnessJson("/vault/toc").catch(() => null)
    ]).then(([prof, props, noteRes, tocRes]) => {
      setCoreBody(prof.body);
      setCoreMaxTokens(typeof prof.maxTokens === "number" && prof.maxTokens > 0 ? prof.maxTokens : 800);
      setCoreUpdated(prof.updated);
      setProposals(props.items);
      setCoreDetail(noteRes?.note ?? null);
      setLibraryToc(tocRes);
    }).catch(() => {
    });
  }, [tab, syncVer]);
  (0, import_react10.useEffect)(() => {
    if (tab !== "activity") return;
    fetchHarnessJson(
      `/vault/activity?limit=100&author=${encodeURIComponent(activityAuthor)}&folder=${encodeURIComponent(activityFolder)}`
    ).then((res) => setActivityItems(res.items)).catch(() => {
    });
  }, [tab, activityAuthor, activityFolder, syncVer]);
  const { overdueList, todayList, next7ByDay } = (0, import_react10.useMemo)(() => {
    const now = /* @__PURE__ */ new Date();
    const nowMs = now.getTime();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const endOf7Days = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 7,
      23,
      59,
      59,
      999
    ).getTime();
    const overdue = [];
    const today = [];
    const byDay = /* @__PURE__ */ new Map();
    for (const item of scheduleItems) {
      const dayStr = item.dueAt.slice(0, 10);
      const dueMs = Date.parse(item.dueAt);
      if (item.status === "open" && dueMs < nowMs && dayStr < todayStr) {
        overdue.push(item);
      } else if (dayStr === todayStr) {
        today.push(item);
      } else if (item.status === "open" && dayStr > todayStr && dueMs <= endOf7Days) {
        const list = byDay.get(dayStr) ?? [];
        list.push(item);
        byDay.set(dayStr, list);
      }
    }
    return {
      overdueList: overdue,
      todayList: today,
      next7ByDay: Array.from(byDay.entries()).sort((a, b) => a[0].localeCompare(b[0]))
    };
  }, [scheduleItems]);
  const handleAddSchedule = async () => {
    if (!schedTitle.trim() || !schedDate.trim()) return;
    const when = schedTime.trim() ? `${schedDate.trim()}T${schedTime.trim()}` : schedDate.trim();
    const channels = [];
    if (schedDesktop) channels.push("desktop");
    if (schedDiscord) channels.push("discord");
    try {
      await fetchHarnessJson("/schedule", {
        method: "POST",
        body: JSON.stringify({
          title: schedTitle.trim(),
          when,
          repeat: schedRepeat,
          remindBeforeMin: schedRemindMin,
          category: schedCat,
          channels: channels.length > 0 ? channels : ["desktop"]
        })
      });
      setSchedTitle("");
      void refreshVaultAndSchedule();
    } catch (err) {
      setNotifyFeedback(err instanceof Error ? err.message : String(err));
    }
  };
  const handleCompleteSchedule = async (item) => {
    try {
      if (item.status === "done") {
        await fetchHarnessJson("/schedule", {
          method: "PATCH",
          body: JSON.stringify({ id: item.id, status: "open" })
        });
      } else {
        await fetchHarnessJson("/schedule", {
          method: "PATCH",
          body: JSON.stringify({ id: item.id, action: "done" })
        });
      }
      void refreshVaultAndSchedule();
    } catch {
    }
  };
  const handleDeleteSchedule = async (id) => {
    try {
      await fetchHarnessJson(`/schedule?id=${encodeURIComponent(id)}`, {
        method: "DELETE"
      });
      void refreshVaultAndSchedule();
    } catch {
    }
  };
  const handleAcknowledgeAllMissed = async () => {
    try {
      await fetchHarnessJson("/schedule/ack", {
        method: "POST",
        body: JSON.stringify({})
      });
      void refreshVaultAndSchedule();
    } catch {
    }
  };
  const visibleNotesList = (0, import_react10.useMemo)(() => {
    const base = searchResults !== null ? searchResults : tree.notes.filter(
      (n) => selectedFolder === "all" ? true : n.folder === selectedFolder
    );
    if (noteWriterFilter === "all") return base;
    const want = noteWriterFilter.toLowerCase();
    return base.filter((n) => {
      const a = (n.author || "").toLowerCase();
      if (want === "qwen4") return a.includes("qwen4") || a.includes("qwen3.6");
      if (want === "distill") return a.startsWith("distill:");
      return a.includes(want);
    });
  }, [searchResults, tree.notes, selectedFolder, noteWriterFilter]);
  const coreTokenEstimate = (0, import_react10.useMemo)(() => estimateTokensClient(coreBody), [coreBody]);
  const coreOverBudget = coreTokenEstimate > coreMaxTokens;
  const coreTokenPct = Math.min(100, Math.round(coreTokenEstimate / Math.max(1, coreMaxTokens) * 100));
  const handleApproveProposal = async (id) => {
    setProposalFeedback(null);
    try {
      await fetchHarnessJson("/vault/proposals/approve", {
        method: "POST",
        body: JSON.stringify({ id })
      });
      setProposalFeedback("Proposal approved \u2014 applies from your next session.");
      const [prof, props] = await Promise.all([
        fetchHarnessJson("/vault/profile"),
        fetchHarnessJson("/vault/proposals")
      ]);
      setCoreBody(prof.body);
      setCoreUpdated(prof.updated);
      setProposals(props.items);
      void refreshVaultAndSchedule();
    } catch (err) {
      setProposalFeedback(err instanceof Error ? err.message : String(err));
    }
  };
  const handleRejectProposal = async (id) => {
    setProposalFeedback(null);
    try {
      await fetchHarnessJson("/vault/proposals/reject", {
        method: "POST",
        body: JSON.stringify({ id })
      });
      setProposals((prev) => prev.filter((p) => p.id !== id));
      void refreshVaultAndSchedule();
    } catch (err) {
      setProposalFeedback(err instanceof Error ? err.message : String(err));
    }
  };
  const handleToggleDiff = async (hash) => {
    if (expandedDiffHash === hash) {
      setExpandedDiffHash(null);
      return;
    }
    setExpandedDiffHash(hash);
    if (!diffTextByHash[hash]) {
      try {
        const res = await fetchHarnessJson(
          `/vault/diff?commit=${encodeURIComponent(hash)}`
        );
        setDiffTextByHash((prev) => ({ ...prev, [hash]: res.diff || "(empty diff)" }));
      } catch (err) {
        setDiffTextByHash((prev) => ({
          ...prev,
          [hash]: err instanceof Error ? err.message : String(err)
        }));
      }
    }
  };
  const handleUndoCommit = async (hash) => {
    try {
      await fetchHarnessJson("/vault/undo", {
        method: "POST",
        body: JSON.stringify({ commit: hash })
      });
      setUndoConfirmHash(null);
      void refreshVaultAndSchedule();
      const res = await fetchHarnessJson(
        `/vault/activity?limit=100&author=${encodeURIComponent(activityAuthor)}&folder=${encodeURIComponent(activityFolder)}`
      );
      setActivityItems(res.items);
    } catch {
    }
  };
  const openScheduleCount = scheduleItems.filter((s) => s.status === "open").length;
  const recentMemoryNotes = (0, import_react10.useMemo)(
    () => tree.notes.filter((n) => n.folder === "Notes" || n.folder === "Atlas").slice(0, 20),
    [tree.notes]
  );
  const folderCounts = (0, import_react10.useMemo)(() => {
    const out = {};
    for (const f of tree.folders) out[f.folder] = f.count;
    return out;
  }, [tree.folders]);
  const tabItems = (0, import_react10.useMemo)(
    () => [
      ["constellation", "Constellation"],
      ["notes", `Notes (${tree.notes.length})`],
      [
        "today",
        `Today (${openScheduleCount}${missedEvents.length > 0 ? ` \xB7 ${missedEvents.length} missed` : ""})`
      ],
      [
        "memory",
        `Memory${tree.proposalsCount > 0 ? ` (${tree.proposalsCount} pending)` : ""}`
      ],
      ["activity", "Activity"]
    ],
    [tree.notes.length, tree.proposalsCount, openScheduleCount, missedEvents.length]
  );
  if (tab === "constellation") {
    return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
      ConstellationTabView,
      {
        tabItems,
        folderCounts,
        onSwitchTab: setTab,
        onOpenNoteInLibrary: (path) => {
          setSelectedNotePath(path);
          setSelectedFolder("all");
          setTab("notes");
        }
      }
    );
  }
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-panel-page scrollable", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-panel-inner", children: [
    /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("header", { className: "lh-panel-header", children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-panel-heading-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-panel-heading", children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(BrainOutlineIcon, { size: 20, className: "lh-vault-accent-icon" }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("h1", { className: "lh-panel-title", children: "Vault & Schedule" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
          "span",
          {
            className: "lh-readonly-pill lh-mono",
            title: "Vault notes are created and edited exclusively by your AI agents",
            children: "Agent-Managed \xB7 Read-Only"
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-panel-tabs", role: "tablist", children: tabItems.map(([id, label]) => /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
        "button",
        {
          type: "button",
          role: "tab",
          "aria-selected": tab === id,
          className: `lh-tab-btn ${tab === id ? "lh-tab-active" : ""}`,
          onClick: () => setTab(id),
          children: label
        },
        id
      )) })
    ] }),
    tab === "today" && /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("section", { className: "lh-card-stack", children: [
      missedEvents.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-card lh-missed-banner", children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-card-head-row", children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-card-title", style: { color: "#f87171" }, children: [
            "Missed while you were away (",
            missedEvents.length,
            ")"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
            "button",
            {
              type: "button",
              className: "lh-btn-secondary lh-btn-sm",
              onClick: () => {
                void handleAcknowledgeAllMissed();
              },
              children: "Acknowledge all"
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-list", children: missedEvents.map((ev) => /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-list-item", children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-list-title", children: ev.title }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { className: "lh-mono lh-muted", children: [
            "was due ",
            ev.occurrenceAt.slice(0, 16).replace("T", " ")
          ] })
        ] }, ev.id)) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-card", children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-card-title", style: { marginBottom: 8 }, children: "Quick Add Reminder / Schedule Item" }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-inline-form", style: { flexWrap: "wrap", gap: 8 }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
            "input",
            {
              className: "lh-input",
              style: { flex: "1 1 220px" },
              placeholder: "Title (e.g. Call mom, Review RL rollout)",
              value: schedTitle,
              onChange: (e) => setSchedTitle(e.target.value),
              onKeyDown: (e) => {
                if (e.key === "Enter") void handleAddSchedule();
              }
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
            "input",
            {
              type: "date",
              className: "lh-input lh-input-sm",
              value: schedDate,
              onChange: (e) => setSchedDate(e.target.value)
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
            "input",
            {
              type: "time",
              className: "lh-input lh-input-xs",
              value: schedTime,
              title: "Leave empty for all-day",
              onChange: (e) => setSchedTime(e.target.value)
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
            "select",
            {
              className: "lh-select lh-input-xs",
              value: schedRepeat,
              onChange: (e) => setSchedRepeat(e.target.value),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("option", { value: "none", children: "once" }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("option", { value: "daily", children: "daily" }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("option", { value: "weekdays", children: "weekdays" }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("option", { value: "weekly", children: "weekly" }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("option", { value: "monthly", children: "monthly" })
              ]
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
            "select",
            {
              className: "lh-select lh-input-xs",
              value: schedRemindMin,
              onChange: (e) => setSchedRemindMin(Number(e.target.value)),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("option", { value: 0, children: "at due time" }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("option", { value: 5, children: "5m before" }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("option", { value: 15, children: "15m before" }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("option", { value: 30, children: "30m before" }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("option", { value: 60, children: "1h before" })
              ]
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
            "select",
            {
              className: "lh-select lh-input-xs",
              value: schedCat,
              onChange: (e) => setSchedCat(e.target.value),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("option", { value: "reminder", children: "reminder" }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("option", { value: "personal", children: "personal" }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("option", { value: "work", children: "work" }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("option", { value: "coding", children: "coding" })
              ]
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("label", { className: "lh-inline-check", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
              "input",
              {
                type: "checkbox",
                checked: schedDesktop,
                onChange: (e) => setSchedDesktop(e.target.checked)
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { children: "Desktop" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("label", { className: "lh-inline-check", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
              "input",
              {
                type: "checkbox",
                checked: schedDiscord,
                onChange: (e) => setSchedDiscord(e.target.checked)
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { children: "Discord" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
            "button",
            {
              type: "button",
              className: "lh-btn-primary",
              onClick: () => {
                void handleAddSchedule();
              },
              children: "Add"
            }
          )
        ] })
      ] }),
      overdueList.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-card", children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-card-title", style: { color: "#fbbf24", marginBottom: 8 }, children: [
          "Overdue (",
          overdueList.length,
          ")"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-list", children: overdueList.map((item) => /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-list-item", children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("label", { className: "lh-list-check", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
              "input",
              {
                type: "checkbox",
                className: "lh-checkbox",
                checked: item.status === "done",
                onChange: () => {
                  void handleCompleteSchedule(item);
                }
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-list-title", children: item.title })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-list-meta", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-mini-chip lh-mono", children: item.category }),
            item.repeat !== "none" && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-mini-chip lh-mono", children: item.repeat }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-mono lh-muted", children: item.dueAt.slice(0, 16).replace("T", " ") }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
              "button",
              {
                type: "button",
                className: "lh-chip-x",
                onClick: () => {
                  void handleDeleteSchedule(item.id);
                },
                children: "\xD7"
              }
            )
          ] })
        ] }, item.id)) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-card", children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-card-title", style: { marginBottom: 8 }, children: [
          "Today (",
          todayList.length,
          ")"
        ] }),
        todayList.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-empty-note", children: "No items scheduled for today." }) : /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-list", children: todayList.map((item) => /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
          "div",
          {
            className: `lh-list-item ${item.status === "done" ? "lh-list-item-done" : ""}`,
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("label", { className: "lh-list-check", children: [
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
                  "input",
                  {
                    type: "checkbox",
                    className: "lh-checkbox",
                    checked: item.status === "done",
                    onChange: () => {
                      void handleCompleteSchedule(item);
                    }
                  }
                ),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-list-title", children: item.title })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-list-meta", children: [
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-mini-chip lh-mono", children: item.category }),
                item.repeat !== "none" && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-mini-chip lh-mono", children: item.repeat }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-mono lh-muted", children: item.allDay ? "All-day" : item.dueAt.slice(11, 16) }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
                  "button",
                  {
                    type: "button",
                    className: "lh-chip-x",
                    onClick: () => {
                      void handleDeleteSchedule(item.id);
                    },
                    children: "\xD7"
                  }
                )
              ] })
            ]
          },
          item.id
        )) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-card", children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-card-head-row", children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-card-title", children: [
            "Next 7 Days (",
            next7ByDay.reduce((acc, [, arr]) => acc + arr.length, 0),
            ")"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
            "button",
            {
              type: "button",
              className: "lh-btn-secondary lh-btn-sm",
              onClick: () => setNext7Expanded((v) => !v),
              children: next7Expanded ? "Collapse" : "Expand"
            }
          )
        ] }),
        next7Expanded && (next7ByDay.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-empty-note", children: "Nothing scheduled in the next 7 days." }) : /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-card-stack", style: { marginTop: 8 }, children: next7ByDay.map(([dayStr, dayItems]) => /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-mono lh-muted", style: { fontSize: 12, marginBottom: 4 }, children: dayStr }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-list", children: dayItems.map((item) => /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-list-item", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("label", { className: "lh-list-check", children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
                "input",
                {
                  type: "checkbox",
                  className: "lh-checkbox",
                  checked: item.status === "done",
                  onChange: () => {
                    void handleCompleteSchedule(item);
                  }
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-list-title", children: item.title })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-list-meta", children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-mini-chip lh-mono", children: item.category }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-mono lh-muted", children: item.allDay ? "All-day" : item.dueAt.slice(11, 16) }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
                "button",
                {
                  type: "button",
                  className: "lh-chip-x",
                  onClick: () => {
                    void handleDeleteSchedule(item.id);
                  },
                  children: "\xD7"
                }
              )
            ] })
          ] }, item.id)) })
        ] }, dayStr)) }))
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-card", children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-notify-footer-row", children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("strong", { children: "Background reminders:" }),
            " ",
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-mono", children: timerStatus?.statusText ?? "Checking\u2026" }),
            " ",
            timerStatus?.active ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
              "button",
              {
                type: "button",
                className: "lh-btn-secondary lh-btn-sm",
                onClick: async () => {
                  const res = await fetchHarnessJson(
                    "/notify/uninstall-timer",
                    { method: "POST", body: JSON.stringify({}) }
                  );
                  setTimerStatus(res.status);
                },
                children: "Disable"
              }
            ) : /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
              "button",
              {
                type: "button",
                className: "lh-btn-primary lh-btn-sm",
                onClick: async () => {
                  const res = await fetchHarnessJson("/notify/install-timer", {
                    method: "POST",
                    body: JSON.stringify({})
                  });
                  setTimerStatus(res.status);
                  if (!res.ok && res.error) setNotifyFeedback(res.error);
                },
                children: "Enable"
              }
            )
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("strong", { children: "Discord Reminders:" }),
            " ",
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-mono", children: notifyCfg?.discordConfigured ? `${notifyCfg.channelLabel || "#announcements (Harness)"} \xB7 ${notifyCfg.remindersToDiscord !== false ? "Enabled" : "Disabled"}` : "Not configured" }),
            " ",
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
              "button",
              {
                type: "button",
                className: "lh-btn-secondary lh-btn-sm",
                onClick: openDiscordSettingsDialog,
                children: "Open Settings \u2192 Discord"
              }
            ),
            " ",
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
              "button",
              {
                type: "button",
                className: "lh-btn-secondary lh-btn-sm",
                onClick: async () => {
                  setNotifyFeedback("Sending test notification\u2026");
                  try {
                    const res = await fetchHarnessJson("/notify/test", {
                      method: "POST",
                      body: JSON.stringify({})
                    });
                    setNotifyFeedback(
                      `Test sent (desktop: ${res.desktopSent ? "yes" : "no"}, discord: ${res.discordSent ? "yes" : "no"})`
                    );
                  } catch (err) {
                    setNotifyFeedback(err instanceof Error ? err.message : String(err));
                  }
                },
                children: "Send test"
              }
            )
          ] })
        ] }),
        notifyFeedback && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-muted lh-mono", style: { fontSize: 12, marginTop: 6 }, children: notifyFeedback })
      ] })
    ] }),
    tab === "notes" && /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("section", { className: "lh-card-stack", children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-card", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-inline-form", children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
          "input",
          {
            className: "lh-input",
            placeholder: "Search library notes (FTS5 BM25 + trigram)\u2026",
            value: noteSearch,
            onChange: (e) => setNoteSearch(e.target.value)
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
          "select",
          {
            className: "lh-select lh-input-xs",
            value: noteWriterFilter,
            onChange: (e) => setNoteWriterFilter(e.target.value),
            "aria-label": "Filter by writer",
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("option", { value: "all", children: "All writers" }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("option", { value: "gemma4", children: slotShortNames.assistant }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("option", { value: "qwen4", children: slotShortNames.planner }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("option", { value: "qwen3.8", children: slotShortNames.coder }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("option", { value: "distill", children: "Distill" }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("option", { value: "harness", children: "System" })
            ]
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
          "button",
          {
            type: "button",
            className: "lh-btn-secondary",
            title: "Switch to Full-Bleed Constellation View",
            onClick: () => setTab("constellation"),
            children: "View in Constellation"
          }
        )
      ] }) }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-notes-split", children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("aside", { className: "lh-card lh-notes-sidebar", children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-folder-tree", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
              "button",
              {
                type: "button",
                className: `lh-folder-tree-btn ${selectedFolder === "all" ? "lh-folder-tree-active" : ""}`,
                onClick: () => setSelectedFolder("all"),
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { children: "All Notes" }),
                  /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-mini-chip lh-mono", children: tree.notes.length })
                ]
              }
            ),
            tree.folders.map((f) => /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
              "button",
              {
                type: "button",
                className: `lh-folder-tree-btn ${selectedFolder === f.folder ? "lh-folder-tree-active" : ""}`,
                onClick: () => setSelectedFolder(f.folder),
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { children: [
                    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
                      "span",
                      {
                        className: "lh-folder-dot",
                        style: { background: FOLDER_STAR_COLORS[f.folder] }
                      }
                    ),
                    f.folder,
                    "/"
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-mini-chip lh-mono", children: f.count })
                ]
              },
              f.folder
            ))
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-notes-file-list", children: [
            visibleNotesList.map((n) => /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
              "button",
              {
                type: "button",
                className: `lh-note-list-row ${selectedNotePath === n.path ? "lh-note-list-row-active" : ""}`,
                onClick: () => setSelectedNotePath(n.path),
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-note-list-title", children: n.title }),
                  /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-note-list-sub lh-mono", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { children: n.path }),
                    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { children: (n.updated || "").slice(5, 10) })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-note-list-sub", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { className: "lh-mono", children: [
                      n.folder,
                      "/"
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { children: n.author || "system" })
                  ] })
                ]
              },
              n.path
            )),
            visibleNotesList.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-empty-note", children: "No notes match this filter." })
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("main", { className: "lh-card lh-notes-main", children: activeNote ? /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(import_jsx_runtime10.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-note-viewer-head", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { style: { minWidth: 0 }, children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("h2", { className: "lh-note-viewer-title", children: activeNote.title }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-muted lh-mono", style: { fontSize: 11.5 }, children: activeNote.path })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-note-viewer-actions", children: [
              activeNote.trust === "external" && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-trust-external-badge", children: "trust: external (untrusted source)" }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-readonly-pill lh-mono", children: "Read-Only" })
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-book-meta-grid lh-book-meta-grid-wide", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-meta-cell", children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-meta-label", children: "Genre (Shelf)" }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { className: "lh-meta-val", children: [
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
                  "span",
                  {
                    className: "lh-folder-dot",
                    style: {
                      background: FOLDER_STAR_COLORS[activeNote.folder] || "#CFE0FF",
                      marginRight: 0
                    }
                  }
                ),
                activeNote.folder,
                "/"
              ] })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-meta-cell", children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-meta-label", children: "Type" }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-meta-val lh-mono", children: activeNote.type })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-meta-cell", children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-meta-label", children: "Writer" }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-meta-val", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(AuthorBadge, { author: activeNote.author }) })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-meta-cell", children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-meta-label", children: "Created \xB7 Edited" }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { className: "lh-meta-val lh-mono", children: [
                (activeNote.created || "").slice(0, 10),
                " \xB7",
                " ",
                (activeNote.updated || "").slice(5, 16).replace("T", " ")
              ] })
            ] })
          ] }),
          (activeNote.tags.length > 0 || activeNote.aliases.length > 0) && /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-tag-row", children: [
            activeNote.tags.map((t) => /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { className: "lh-mini-chip lh-mono", children: [
              "#",
              t
            ] }, `t-${t}`)),
            activeNote.aliases.map((a) => /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
              "span",
              {
                className: "lh-mini-chip lh-mono",
                style: { opacity: 0.75 },
                children: [
                  "alias: ",
                  a
                ]
              },
              `a-${a}`
            ))
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
            VaultMarkdownRenderer,
            {
              markdown: activeNote.body,
              links: activeNote.links,
              onOpenNote: (p) => setSelectedNotePath(p)
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("footer", { className: "lh-note-viewer-footer", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-backlinks-row", children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { children: [
                /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("strong", { style: { fontSize: 12 }, children: [
                  "Referenced By (",
                  activeNote.backlinks.length,
                  "):"
                ] }),
                " ",
                activeNote.backlinks.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-muted", style: { fontSize: 12 }, children: "none" }) : activeNote.backlinks.map((b) => /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
                  "button",
                  {
                    type: "button",
                    className: "lh-wikilink lh-wikilink-resolved",
                    onClick: () => setSelectedNotePath(b.path),
                    children: [
                      "[[",
                      b.title,
                      "]]"
                    ]
                  },
                  b.path
                ))
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { style: { marginTop: 6 }, children: [
                /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("strong", { style: { fontSize: 12 }, children: [
                  "References (",
                  activeNote.links.length,
                  "):"
                ] }),
                " ",
                activeNote.links.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-muted", style: { fontSize: 12 }, children: "none" }) : activeNote.links.map(
                  (l) => l.resolvedPath ? /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
                    "button",
                    {
                      type: "button",
                      className: "lh-wikilink lh-wikilink-resolved",
                      onClick: () => setSelectedNotePath(l.resolvedPath),
                      children: [
                        "[[",
                        l.title,
                        "]]"
                      ]
                    },
                    `${l.raw}-${l.resolvedPath}`
                  ) : /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
                    "span",
                    {
                      className: "lh-wikilink lh-wikilink-unresolved",
                      title: "Not created yet (unresolved link)",
                      children: [
                        "[[",
                        l.raw,
                        "]]"
                      ]
                    },
                    l.raw
                  )
                )
              ] })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
              MiniLocalConstellationGraph,
              {
                centerPath: activeNote.path,
                fullGraph,
                onSelectNote: (p) => setSelectedNotePath(p)
              }
            )
          ] })
        ] }) : /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-empty-note", children: "Select a note from the left tree to view." }) })
      ] })
    ] }),
    tab === "memory" && /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("section", { className: "lh-card-stack", children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-card", children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-card-head-row", style: { marginBottom: 10 }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-card-title", children: [
              "Core Profile (",
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("code", { children: "Core/Shogun.md" }),
              ")"
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-muted", style: { fontSize: 12 }, children: "Pinned into every new session (CAG) for byte-identical KV prefix cache hits." })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-token-meter-wrap", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-token-bar", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
              "div",
              {
                className: "lh-token-bar-fill",
                style: {
                  width: `${coreTokenPct}%`,
                  background: coreOverBudget ? "#ef4444" : void 0
                }
              }
            ) }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
              "span",
              {
                className: "lh-mono",
                style: {
                  fontSize: 12,
                  fontWeight: 600,
                  color: coreOverBudget ? "#ef4444" : "#a78bfa"
                },
                children: [
                  coreTokenEstimate,
                  " / ",
                  coreMaxTokens,
                  " tokens"
                ]
              }
            )
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-auto-approve-banner", children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("strong", { children: "Auto-Approved Agent Memory:" }),
            " ",
            slotShortNames.assistant,
            ", ",
            slotShortNames.planner,
            ", and Distill update Core Profile and Vault notes directly. Saying ",
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("em", { children: "\u201Calways remember X\u201D" }),
            " writes directly into ",
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("code", { children: "Core/Shogun.md" }),
            ". Use ",
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("strong", { children: "Activity \u2192 Undo" }),
            " to roll back any edit."
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-readonly-pill lh-mono", children: "Read-Only UI" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-book-meta-grid lh-book-meta-grid-wide", style: { marginBottom: 12 }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-meta-cell", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-meta-label", children: "Genre (Shelf)" }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { className: "lh-meta-val", children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
                "span",
                {
                  className: "lh-folder-dot",
                  style: { background: "#FFF4D6", marginRight: 0 }
                }
              ),
              "Core/"
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-meta-cell", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-meta-label", children: "Writer" }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-meta-val", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(AuthorBadge, { author: coreDetail?.author ?? "harness" }) })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-meta-cell", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-meta-label", children: "Last Updated" }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-meta-val lh-mono", children: coreUpdated ? coreUpdated.slice(0, 16).replace("T", " ") : "\u2014" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-meta-cell", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-meta-label", children: "Budget" }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { className: "lh-meta-val lh-mono", children: [
              coreTokenEstimate,
              " / ",
              coreMaxTokens,
              " tok"
            ] })
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
          VaultMarkdownRenderer,
          {
            markdown: coreBody || "# Core Profile\n\n(empty)",
            links: coreDetail?.links,
            onOpenNote: (p) => {
              setSelectedNotePath(p);
              setTab("notes");
            }
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-card", children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-card-head-row", style: { marginBottom: tocExpanded ? 8 : 0 }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-card-title", children: "Pinned Library Index (Tier-1 TOC)" }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-muted", style: { fontSize: 12 }, children: [
              "Frozen per session beneath Core Profile so every model knows which ",
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("code", { children: "Atlas/" }),
              " hubs and ",
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("code", { children: "Notes/" }),
              " exist without spending search turns."
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-list-meta", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-mini-chip lh-mono", children: libraryToc ? `${libraryToc.count}/${libraryToc.totalEligible} notes \xB7 ~${libraryToc.tokens} / 240 tokens` : "0 notes \xB7 ~0 / 240 tokens" }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
              "button",
              {
                type: "button",
                className: "lh-btn-secondary lh-btn-sm",
                onClick: () => setTocExpanded((v) => !v),
                children: tocExpanded ? "Hide" : "Preview"
              }
            )
          ] })
        ] }),
        tocExpanded && (libraryToc?.text ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("pre", { className: "lh-toc-preview-pre lh-mono", children: libraryToc.text }) : /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-empty-note", children: [
          "No ",
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("code", { children: "Atlas/" }),
          " or ",
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("code", { children: "Notes/" }),
          " indexed yet. Once agents save notes, their titles will appear here automatically."
        ] }))
      ] }),
      proposals.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-card", children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-card-head-row", children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-card-title", children: [
            "Legacy Pending Profile Proposals (",
            proposals.length,
            ")"
          ] }),
          proposalFeedback && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-save-notice", children: proposalFeedback })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-card-stack", style: { marginTop: 8 }, children: proposals.map((prop) => /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-proposal-card", children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-card-head-row", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-list-meta", children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(AuthorBadge, { author: prop.author }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { className: "lh-mini-chip lh-mono", children: [
                "op: ",
                prop.op
              ] }),
              prop.sourceSession && /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { className: "lh-muted lh-mono", style: { fontSize: 11 }, children: [
                "session ",
                prop.sourceSession.slice(0, 8)
              ] })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-muted lh-mono", style: { fontSize: 11 }, children: prop.created.slice(0, 16).replace("T", " ") })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-proposal-diff", children: [
            prop.replacesLine && /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-diff-del lh-mono", children: [
              "- ",
              prop.replacesLine
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-diff-add lh-mono", children: [
              "+ ",
              prop.proposedLine
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-muted", style: { fontSize: 12, marginBottom: 8 }, children: [
            "Reason: ",
            prop.reason
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-list-meta", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
              "button",
              {
                type: "button",
                className: "lh-btn-primary lh-btn-sm",
                onClick: () => {
                  void handleApproveProposal(prop.id);
                },
                children: "Approve"
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
              "button",
              {
                type: "button",
                className: "lh-btn-danger lh-btn-sm",
                onClick: () => {
                  void handleRejectProposal(prop.id);
                },
                children: "Reject"
              }
            )
          ] })
        ] }, prop.id)) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-card", children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-card-head-row", style: { marginBottom: 10 }, children: /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-card-title", children: [
            "Shared Memory Notes (",
            recentMemoryNotes.length,
            ")"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-muted", style: { fontSize: 12 }, children: "Durable facts and preferences written by your agents and readable across sessions." })
        ] }) }),
        recentMemoryNotes.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-empty-note", children: "No memory notes saved yet." }) : /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-mem-grid", children: recentMemoryNotes.map((n) => /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
          "button",
          {
            type: "button",
            className: "lh-mem-book-card",
            onClick: () => {
              setSelectedNotePath(n.path);
              setTab("notes");
            },
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-mem-book-card-head", children: [
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("strong", { className: "lh-mem-book-card-title", children: n.title }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
                  "span",
                  {
                    className: "lh-folder-dot",
                    style: { background: "#F5C46B", marginRight: 0 }
                  }
                )
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-muted lh-mono", style: { fontSize: 11 }, children: n.path }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-mem-book-card-foot", children: [
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(AuthorBadge, { author: n.author }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-mono lh-muted", style: { fontSize: 11 }, children: n.updated.slice(0, 10) })
              ] })
            ]
          },
          n.path
        )) })
      ] })
    ] }),
    tab === "activity" && /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("section", { className: "lh-card-stack", children: [
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-card", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-inline-form", children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-card-title", children: "Git Vault Activity" }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
          "select",
          {
            className: "lh-select lh-input-xs",
            value: activityAuthor,
            onChange: (e) => setActivityAuthor(e.target.value),
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("option", { value: "all", children: "All authors" }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("option", { value: "gemma4", children: slotShortNames.assistant }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("option", { value: "qwen4", children: slotShortNames.planner }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("option", { value: "qwen3.8", children: slotShortNames.coder }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("option", { value: "distill", children: "Distill" }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("option", { value: "user", children: "User" })
            ]
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
          "select",
          {
            className: "lh-select lh-input-xs",
            value: activityFolder,
            onChange: (e) => setActivityFolder(e.target.value),
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("option", { value: "all", children: "All folders" }),
              ALL_VAULT_FOLDERS.map((f) => /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("option", { value: f, children: [
                f,
                "/"
              ] }, f))
            ]
          }
        )
      ] }) }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-card", children: activityItems.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-empty-note", children: "No matching commits in vault history." }) : /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "lh-list", children: activityItems.map((act) => /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-activity-entry", children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-list-item", children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-list-meta", style: { flexWrap: "wrap" }, children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-mono lh-muted", children: act.shortHash }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(AuthorBadge, { author: act.author }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-mini-chip lh-mono", children: act.op }),
            act.paths.map((p) => /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
              "button",
              {
                type: "button",
                className: "lh-link-btn lh-mono",
                onClick: () => {
                  if (p.endsWith(".md")) {
                    setSelectedNotePath(p);
                    setTab("notes");
                  }
                },
                children: p
              },
              p
            )),
            act.sessionId && /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { className: "lh-muted lh-mono", style: { fontSize: 11 }, children: [
              "(session ",
              act.sessionId,
              ")"
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "lh-list-meta", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "lh-mono lh-muted", style: { fontSize: 11 }, children: act.date.slice(0, 16).replace("T", " ") }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
              "button",
              {
                type: "button",
                className: "lh-btn-secondary lh-btn-sm",
                onClick: () => {
                  void handleToggleDiff(act.hash);
                },
                children: expandedDiffHash === act.hash ? "Hide Diff" : "Diff"
              }
            ),
            undoConfirmHash === act.hash ? /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(import_jsx_runtime10.Fragment, { children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
                "button",
                {
                  type: "button",
                  className: "lh-btn-danger lh-btn-sm",
                  onClick: () => {
                    void handleUndoCommit(act.hash);
                  },
                  children: "Confirm Undo"
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
                "button",
                {
                  type: "button",
                  className: "lh-btn-secondary lh-btn-sm",
                  onClick: () => setUndoConfirmHash(null),
                  children: "Cancel"
                }
              )
            ] }) : /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
              "button",
              {
                type: "button",
                className: "lh-btn-secondary lh-btn-sm",
                onClick: () => setUndoConfirmHash(act.hash),
                children: "Undo"
              }
            )
          ] })
        ] }),
        expandedDiffHash === act.hash && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("pre", { className: "lh-git-diff-box lh-mono", children: diffTextByHash[act.hash] ?? "Loading diff\u2026" })
      ] }, act.hash)) }) })
    ] })
  ] }) });
}

// packages/llms-harness-ui/src/client/VaultToolRow.tsx
var import_react12 = require("react");
var import_dsh_client_ui_primitives5 = require("@deepseek-ai/dsh-client-ui-primitives");

// packages/llms-harness-ui/src/client/DiscordToggle.tsx
var import_react11 = require("react");
var import_jsx_runtime11 = require("react/jsx-runtime");
function DiscordOutlineIcon({
  size = 16,
  className
}) {
  return /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)(
    "svg",
    {
      width: size,
      height: size,
      viewBox: "0 0 16 16",
      fill: "none",
      className,
      "aria-hidden": "true",
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(
          "path",
          {
            d: "M5.4 3.4C4.2 3.7 3.2 4.2 2.4 4.9C1.6 7 1.3 9.2 1.6 11.4C2.5 12.2 3.6 12.7 4.7 13L5.4 11.8M10.6 3.4C11.8 3.7 12.8 4.2 13.6 4.9C14.4 7 14.7 9.2 14.4 11.4C13.5 12.2 12.4 12.7 11.3 13L10.6 11.8",
            stroke: "currentColor",
            strokeWidth: "1",
            strokeLinecap: "round",
            strokeLinejoin: "round"
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(
          "path",
          {
            d: "M5.4 3.4C6.2 3.1 7.1 3 8 3C8.9 3 9.8 3.1 10.6 3.4",
            stroke: "currentColor",
            strokeWidth: "1",
            strokeLinecap: "round"
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(
          "path",
          {
            d: "M4.6 11.2C6.8 11.9 9.2 11.9 11.4 11.2",
            stroke: "currentColor",
            strokeWidth: "1",
            strokeLinecap: "round"
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("circle", { cx: "5.9", cy: "8.4", r: "1.05", stroke: "currentColor", strokeWidth: "1" }),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("circle", { cx: "10.1", cy: "8.4", r: "1.05", stroke: "currentColor", strokeWidth: "1" })
      ]
    }
  );
}
function useDiscordToggleControl() {
  const status = useDiscordStatus();
  const [busy, setBusy] = (0, import_react11.useState)(false);
  const configured = status.configured;
  const mode = !configured ? "not_configured" : status.remoteMode;
  const isOn = mode === "on";
  const isConnecting = mode === "connecting" || busy;
  const tooltip = !configured ? "Discord not configured (missing ~/.dsh/llms-harness/discord.json)" : isConnecting ? "Discord Remote: Connecting\u2026" : isOn ? "Discord Remote: LIVE \u2014 click to disconnect" : mode === "error" ? `Discord Remote: Error (${status.error || "connection failed"}) \u2014 click to retry` : "Discord Remote: OFF (Local mode \u2014 click to connect)";
  const handleClick = async () => {
    if (!configured || busy) return;
    setBusy(true);
    try {
      const targetEnabled = !(status.remoteMode === "on" || status.remoteMode === "connecting");
      await toggleDiscordRemoteMode(targetEnabled);
    } catch {
    } finally {
      setBusy(false);
    }
  };
  return {
    configured,
    mode,
    isOn,
    isConnecting,
    busy,
    tooltip,
    handleClick
  };
}
function SidebarDiscordToggle(props) {
  const wide = props.wide !== false;
  const { configured, mode, isOn, isConnecting, busy, tooltip, handleClick } = useDiscordToggleControl();
  const stateClass = !configured ? "lh-discord-unconfigured" : isConnecting ? "lh-discord-connecting" : isOn ? "lh-discord-on" : mode === "error" ? "lh-discord-error" : "lh-discord-off";
  return /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { className: `lh-discord-sidebar-wrap ${wide ? "lh-discord-wide" : "lh-discord-rail"}`, children: /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)(
    "button",
    {
      type: "button",
      className: `lh-discord-sidebar-btn ${stateClass}`,
      disabled: !configured || busy,
      title: tooltip,
      "aria-label": tooltip,
      "aria-pressed": isOn,
      "data-llms-discord-toggle": "sidebar",
      "data-discord-mode": mode,
      onClick: () => {
        void handleClick();
      },
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("span", { className: "lh-discord-icon-wrap", children: [
          /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(DiscordOutlineIcon, { size: 16 }),
          isOn && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: "lh-discord-dot", "aria-hidden": "true" })
        ] }),
        wide && /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)(import_jsx_runtime11.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: "lh-discord-sidebar-label", children: "Discord" }),
          /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: `lh-discord-sidebar-badge ${stateClass}`, children: !configured ? "N/A" : isConnecting ? "\u2026" : isOn ? "LIVE" : mode === "error" ? "ERR" : "OFF" })
        ] })
      ]
    }
  ) });
}
function HeaderDiscordToggle() {
  const { configured, mode, isOn, isConnecting, busy, tooltip, handleClick } = useDiscordToggleControl();
  const stateClass = !configured ? "lh-discord-unconfigured" : isConnecting ? "lh-discord-connecting" : isOn ? "lh-discord-on" : mode === "error" ? "lh-discord-error" : "lh-discord-off";
  return /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(
    "button",
    {
      type: "button",
      className: `lh-discord-header-btn ${stateClass}`,
      disabled: !configured || busy,
      title: tooltip,
      "aria-label": tooltip,
      "aria-pressed": isOn,
      "data-llms-discord-toggle": "header",
      "data-discord-mode": mode,
      onClick: () => {
        void handleClick();
      },
      children: /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("span", { className: "lh-discord-icon-wrap", children: [
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(DiscordOutlineIcon, { size: 16 }),
        isOn && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: "lh-discord-dot", "aria-hidden": "true" })
      ] })
    }
  );
}

// packages/llms-harness-ui/src/client/VaultToolRow.tsx
var import_jsx_runtime12 = require("react/jsx-runtime");
function GpuChipOutlineIcon({ size = 16, className }) {
  return /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)(
    "svg",
    {
      width: size,
      height: size,
      viewBox: "0 0 16 16",
      fill: "none",
      className,
      "aria-hidden": "true",
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("rect", { x: "4", y: "4", width: "8", height: "8", rx: "1.4", stroke: "currentColor", strokeWidth: "1" }),
        /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("rect", { x: "6.2", y: "6.2", width: "3.6", height: "3.6", rx: "0.6", stroke: "currentColor", strokeWidth: "1" }),
        /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
          "path",
          {
            d: "M6 1.8V4M10 1.8V4M6 12V14.2M10 12V14.2M1.8 6H4M1.8 10H4M12 6H14.2M12 10H14.2",
            stroke: "currentColor",
            strokeWidth: "1",
            strokeLinecap: "round"
          }
        )
      ]
    }
  );
}
function renderToolIcon(toolName) {
  if (toolName === "schedule") {
    return /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(import_dsh_client_ui_primitives5.IconClockOutlineRegular, { size: 14 });
  }
  if (toolName === "discord_send") {
    return /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(DiscordOutlineIcon, { size: 14 });
  }
  if (toolName === "run_gpu_job") {
    return /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(GpuChipOutlineIcon, { size: 14 });
  }
  if (toolName === "visual_check" || toolName === "record_rollout" || toolName === "render_plot_preview") {
    return /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(import_dsh_client_ui_primitives5.IconEyeOutlineRegular, { size: 14 });
  }
  return /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(BrainOutlineIcon, { size: 14 });
}
var TOOL_TITLES = {
  vault_search: "Searched vault",
  vault_read: "Read memory",
  vault_write: "Added memory",
  schedule: "Schedule",
  discord_send: "Discord Send",
  run_gpu_job: "GPU Job",
  visual_check: "Visual Check",
  record_rollout: "Record Rollout",
  render_plot_preview: "Plot Preview"
};
function deriveVaultToolTitle(toolName, argsRaw, running) {
  if (toolName === "vault_write") {
    const args = parseArgsObject(argsRaw);
    const mode = typeof args?.mode === "string" ? args.mode.trim() : "";
    if (running) {
      if (mode === "replace_section") return "Fixing memory";
      if (mode === "append") return "Updating memory";
      return "Adding memory";
    }
    if (mode === "replace_section") return "Fixed memory";
    if (mode === "append") return "Updated memory";
    return "Added memory";
  }
  if (toolName === "vault_search") {
    return running ? "Searching vault" : "Searched vault";
  }
  if (toolName === "vault_read") {
    return running ? "Reading memory" : "Read memory";
  }
  return TOOL_TITLES[toolName] ?? toolName;
}
function firstLine(text) {
  const nl = text.indexOf("\n");
  return nl === -1 ? text : text.slice(0, nl);
}
function parseArgsObject(argsRaw) {
  if (!argsRaw.trim()) return null;
  try {
    const parsed = JSON.parse(argsRaw);
    if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
      return parsed;
    }
  } catch {
  }
  return null;
}
function flattenResultOutput(block) {
  if (!("kind" in block)) return null;
  const parts = [];
  if (Array.isArray(block.content)) {
    for (const item of block.content) {
      if (item.type === "text" && typeof item.text === "string") {
        parts.push(item.text);
      } else {
        parts.push(JSON.stringify(item, null, 2));
      }
    }
  }
  if (parts.length === 0 && block.error !== void 0) {
    parts.push(`${block.error.name ?? "Error"}: ${block.error.code ?? "failed"}`);
  }
  const joined = parts.join("\n").trim();
  return joined || null;
}
function deriveVaultToolSummary(toolName, argsRaw) {
  const args = parseArgsObject(argsRaw);
  if (!args) {
    return argsRaw.trim() ? firstLine(argsRaw.trim()).slice(0, 120) : "";
  }
  if (toolName === "vault_search") {
    const q = typeof args.query === "string" ? args.query.trim() : "";
    const folder = typeof args.folder === "string" && args.folder.trim() ? `${args.folder.trim()}/` : "";
    if (q) return folder ? `"${firstLine(q)}" in ${folder}` : `"${firstLine(q)}"`;
    return folder ? `list ${folder}` : "list vault";
  }
  if (toolName === "vault_read") {
    const path = typeof args.path === "string" ? args.path.trim() : "";
    const section = typeof args.section === "string" && args.section.trim() ? `#${args.section.trim()}` : "";
    return path ? `${firstLine(path)}${section}` : "";
  }
  if (toolName === "vault_write") {
    const mode = typeof args.mode === "string" && args.mode.trim() ? args.mode.trim() : "write";
    const path = typeof args.path === "string" ? args.path.trim() : "";
    const section = typeof args.section === "string" && args.section.trim() ? ` (${args.section.trim()})` : "";
    return path ? `${mode} ${firstLine(path)}${section}` : mode;
  }
  if (toolName === "schedule") {
    const action = typeof args.action === "string" ? args.action.trim() : "";
    const title = typeof args.title === "string" ? args.title.trim() : "";
    const when = typeof args.when === "string" ? args.when.trim() : "";
    const range = typeof args.range === "string" ? args.range.trim() : "";
    const id = typeof args.id === "string" ? args.id.trim() : "";
    if (action === "add" && title) {
      return when ? `add "${firstLine(title)}" \xB7 ${when}` : `add "${firstLine(title)}"`;
    }
    if (action === "list") {
      return `list ${range || "today"}`;
    }
    if (action && id) {
      return title ? `${action} [${id.slice(0, 6)}] ${firstLine(title)}` : `${action} [${id.slice(0, 6)}]`;
    }
    return [action, title || range || id].filter(Boolean).join(" ");
  }
  if (toolName === "discord_send") {
    const ch = typeof args.channel === "string" && args.channel.trim() ? `#${args.channel.trim()}` : "#live-session";
    const title = typeof args.title === "string" ? args.title.trim() : "";
    const attCount = Array.isArray(args.attachments) ? args.attachments.length : 0;
    const attSuffix = attCount > 0 ? ` (${attCount} file${attCount === 1 ? "" : "s"})` : "";
    return title ? `${ch} \xB7 ${firstLine(title)}${attSuffix}` : `${ch}${attSuffix}`;
  }
  if (toolName === "run_gpu_job") {
    const title = typeof args.title === "string" ? args.title.trim() : "";
    const timeoutMin = typeof args.timeout_min === "number" ? `${args.timeout_min}m cap` : "";
    return [title ? firstLine(title) : "", timeoutMin].filter(Boolean).join(" \xB7 ") || "CUDA compute job";
  }
  if (toolName === "visual_check") {
    const target = typeof args.url === "string" && args.url.trim() || typeof args.file_path === "string" && args.file_path.trim() || "";
    return target ? firstLine(target) : "screenshot";
  }
  if (toolName === "record_rollout") {
    const cmd = typeof args.command === "string" ? args.command.trim() : "";
    return cmd ? firstLine(cmd).slice(0, 80) : "simulation rollout";
  }
  if (toolName === "render_plot_preview") {
    const title = typeof args.title === "string" ? args.title.trim() : "";
    const src = typeof args.data_path === "string" && args.data_path.trim() || typeof args.script_path === "string" && args.script_path.trim() || "";
    return title || src || "chart render";
  }
  return firstLine(argsRaw.trim()).slice(0, 120);
}
function formatArgsPretty(argsRaw) {
  if (!argsRaw.trim()) return null;
  const parsed = parseArgsObject(argsRaw);
  if (!parsed) return argsRaw;
  try {
    return JSON.stringify(parsed, null, 2);
  } catch {
    return argsRaw;
  }
}
function VaultToolRowInner({
  toolName,
  phase,
  block,
  expanded,
  toggle,
  inspect
}) {
  const settled = phase === "result" || "kind" in block;
  const argsRaw = settled ? block.call?.argsRaw ?? "" : phase === "start" ? block.argsRaw ?? "" : "";
  const stopped = settled && typeof block.meta === "object" && block.meta !== null && !Array.isArray(block.meta) && block.meta.stopped === true;
  const state = phase === "preparing" ? "preparing" : !settled ? "running" : block.error?.code === "interrupted" ? "stopped" : block.isError || stopped ? "error" : "ok";
  const outputText = (0, import_react12.useMemo)(() => flattenResultOutput(block), [block]);
  const baseSummary = (0, import_react12.useMemo)(() => deriveVaultToolSummary(toolName, argsRaw), [toolName, argsRaw]);
  const errorSummary = state === "error" && outputText ? firstLine(outputText) : null;
  const summaryText = errorSummary ?? baseSummary;
  const running = state === "preparing" || state === "running";
  const expandable = state !== "preparing" && (argsRaw.trim() !== "" || outputText !== null);
  const open = expanded && expandable;
  const formattedInput = (0, import_react12.useMemo)(
    () => open && argsRaw.trim() !== "" ? formatArgsPretty(argsRaw) : null,
    [open, argsRaw]
  );
  const title = (0, import_react12.useMemo)(
    () => deriveVaultToolTitle(toolName, argsRaw, running),
    [toolName, argsRaw, running]
  );
  const collapsedContent = (0, import_react12.useMemo)(
    () => summaryText !== "" ? /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)(import_jsx_runtime12.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: "lh-tool-row-sep", "data-shimmer-decoration": true, "aria-hidden": true }),
      /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
        "span",
        {
          className: `lh-tool-row-summary${state === "error" ? " lh-tool-row-error" : state === "stopped" ? " lh-tool-row-stopped" : ""}`,
          children: /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(import_dsh_client_ui_primitives5.TextShimmer, { children: summaryText })
        }
      )
    ] }) : null,
    [summaryText, state]
  );
  const expandedContent = (0, import_react12.useMemo)(
    () => open ? /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "lh-tool-row-body", children: [
      (formattedInput !== null || outputText !== null) && /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "lh-tool-io-card", children: [
        formattedInput !== null && /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "lh-tool-io-section", children: [
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: "lh-tool-io-label", children: "IN" }),
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("pre", { className: "lh-tool-io-text", children: formattedInput })
        ] }),
        formattedInput !== null && outputText !== null && /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: "lh-tool-io-divider", "aria-hidden": true }),
        outputText !== null && /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "lh-tool-io-section", children: [
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: "lh-tool-io-label", children: "OUT" }),
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
            "pre",
            {
              className: "lh-tool-io-text",
              "data-error": state === "error" || void 0,
              children: outputText
            }
          )
        ] })
      ] }),
      inspect !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("button", { type: "button", className: "lh-tool-inspect-btn", onClick: inspect, children: [
        /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(import_dsh_client_ui_primitives5.IconInspectOutlineRegular, { size: 12 }),
        /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { children: "Inspect" })
      ] })
    ] }) : void 0,
    [open, formattedInput, outputText, state, inspect]
  );
  return /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("div", { className: "lh-tool-row-root", "data-tool": toolName, "data-state": state, children: /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
    import_dsh_client_ui_primitives5.DisclosureRow,
    {
      rowClassName: "lh-tool-row-header",
      leadingClassName: "lh-tool-row-leading",
      titleClassName: "lh-tool-row-title",
      icon: renderToolIcon(toolName),
      title,
      running,
      open,
      expandable,
      expandOnRowClick: true,
      keepContentWhenOpen: true,
      onToggle: toggle,
      collapsedContent,
      children: expandedContent
    }
  ) });
}
function VaultToolRowSlotBound(props) {
  const { expanded, toggle } = props.useDisclosure();
  return /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(VaultToolRowInner, { ...props, expanded, toggle });
}
function VaultToolRowLocalFallback(props) {
  const [expanded, setExpanded] = (0, import_react12.useState)(false);
  return /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
    VaultToolRowInner,
    {
      ...props,
      expanded,
      toggle: () => setExpanded((v) => !v)
    }
  );
}
var VaultToolRow = (0, import_react12.memo)(function VaultToolRow2(props) {
  if (typeof props.useDisclosure === "function") {
    return /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(VaultToolRowSlotBound, { ...props });
  }
  return /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(VaultToolRowLocalFallback, { ...props });
});

// packages/llms-harness-ui/src/client/SettingsTabs.tsx
var import_react13 = require("react");
var import_jsx_runtime13 = require("react/jsx-runtime");
function PromptTabIcon({ size = 16 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("svg", { width: size, height: size, viewBox: "0 0 16 16", fill: "none", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("rect", { x: "2.2", y: "1.8", width: "11.6", height: "12.4", rx: "2", stroke: "currentColor", strokeWidth: "1" }),
    /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("path", { d: "M5 5.4H11M5 8.1H11M5 10.8H8.6", stroke: "currentColor", strokeWidth: "1", strokeLinecap: "round" })
  ] });
}
function ToolsTabIcon({ size = 16 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("svg", { width: size, height: size, viewBox: "0 0 16 16", fill: "none", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("path", { d: "M2.5 4.5H13.5M2.5 8H13.5M2.5 11.5H13.5", stroke: "currentColor", strokeWidth: "1", strokeLinecap: "round" }),
    /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("circle", { cx: "5.5", cy: "4.5", r: "1.4", fill: "#060608", stroke: "currentColor", strokeWidth: "1" }),
    /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("circle", { cx: "10.5", cy: "8", r: "1.4", fill: "#060608", stroke: "currentColor", strokeWidth: "1" }),
    /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("circle", { cx: "6.5", cy: "11.5", r: "1.4", fill: "#060608", stroke: "currentColor", strokeWidth: "1" })
  ] });
}
function DiscordTabIcon({ size = 16 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(DiscordOutlineIcon, { size });
}
function LockSmallIcon({ size = 12 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("svg", { width: size, height: size, viewBox: "0 0 16 16", fill: "none", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("rect", { x: "3.2", y: "7.2", width: "9.6", height: "6.8", rx: "1.6", stroke: "currentColor", strokeWidth: "1.2" }),
    /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("path", { d: "M5.4 7.2V5.1C5.4 3.6 6.5 2.4 8 2.4C9.5 2.4 10.6 3.6 10.6 5.1V7.2", stroke: "currentColor", strokeWidth: "1.2", strokeLinecap: "round" })
  ] });
}
function estimateTokens(text) {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return Math.ceil(trimmed.length / 3.6);
}
function SettingsSwitch({
  checked,
  disabled,
  onChange,
  label,
  title
}) {
  return /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
    "button",
    {
      type: "button",
      role: "switch",
      "aria-checked": checked,
      "aria-label": label,
      disabled,
      title,
      className: `lh-switch ${checked ? "lh-switch-on" : ""} ${disabled ? "lh-ctrl-disabled" : ""}`,
      onClick: () => {
        if (!disabled) onChange(!checked);
      },
      children: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "lh-switch-thumb" })
    }
  );
}
function useSlotLabels() {
  const hostConfigs = useHostConfigs();
  return (0, import_react13.useMemo)(() => {
    const c1 = hostConfigs.configs["m/1"];
    const c2 = hostConfigs.configs["m/2"];
    const c3 = hostConfigs.configs["m/3"];
    return {
      planner: c1?.displayName || "Qwen4-35B-A3B",
      plannerShort: c1?.shortName || "Qwen4",
      assistant: c2?.displayName || "Gemma4-26B-A4B",
      assistantShort: c2?.shortName || "Gemma",
      coder: c3?.displayName || "Qwen3.8-27B",
      coderShort: c3?.shortName || "Qwen3.8"
    };
  }, [hostConfigs.configs]);
}
function SystemPromptsSettingsTab(_props) {
  const labels = useSlotLabels();
  const [scope, setScope] = (0, import_react13.useState)("planner");
  const [data, setData] = (0, import_react13.useState)(null);
  const [placeholders, setPlaceholders] = (0, import_react13.useState)({});
  const [dirty, setDirty] = (0, import_react13.useState)(false);
  const [saving, setSaving] = (0, import_react13.useState)(false);
  const [feedback, setFeedback] = (0, import_react13.useState)(null);
  const [inspectModel, setInspectModel] = (0, import_react13.useState)("1");
  const [inspectSnap, setInspectSnap] = (0, import_react13.useState)(null);
  const [inspectLoading, setInspectLoading] = (0, import_react13.useState)(false);
  const [copiedInspect, setCopiedInspect] = (0, import_react13.useState)(false);
  const activeModelId = scope === "assistant" ? "2" : scope === "coder" ? "3" : "1";
  const loadPrompts = (0, import_react13.useCallback)(async () => {
    try {
      const res = await fetchHarnessJson(`/prompts?model=${activeModelId}`);
      setData(res.data);
      setPlaceholders(res.placeholders ?? {});
      setDirty(false);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : String(err));
    }
  }, [activeModelId]);
  const loadInspect = (0, import_react13.useCallback)(async (modelId) => {
    setInspectLoading(true);
    try {
      const res = await fetchHarnessJson(
        `/prompts/inspect?model=${modelId}`
      );
      setInspectSnap(res.snapshot ?? null);
    } catch {
      setInspectSnap(null);
    } finally {
      setInspectLoading(false);
    }
  }, []);
  (0, import_react13.useEffect)(() => {
    void loadPrompts();
  }, [loadPrompts]);
  (0, import_react13.useEffect)(() => {
    if (scope !== "casual") {
      setInspectModel(activeModelId);
    }
  }, [scope, activeModelId]);
  (0, import_react13.useEffect)(() => {
    void loadInspect(inspectModel);
  }, [inspectModel, loadInspect]);
  const handleSave = async () => {
    if (!data || saving) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetchHarnessJson("/prompts", {
        method: "PUT",
        body: JSON.stringify(data)
      });
      setData(res.data);
      setDirty(false);
      setFeedback("Saved \u2014 takes effect on the next request.");
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };
  const handleResetScope = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetchHarnessJson("/prompts/reset", {
        method: "POST",
        body: JSON.stringify({ role: scope })
      });
      setData(res.data);
      setDirty(false);
      setFeedback(`Reset ${scope === "casual" ? "No Workspace" : scope} prompts to defaults.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };
  const scopePills = [
    { id: "planner", label: `m/1 ${labels.planner}` },
    { id: "assistant", label: `m/2 ${labels.assistant}` },
    { id: "coder", label: `m/3 ${labels.coder}` },
    { id: "casual", label: "No Workspace" }
  ];
  const roleKey = scope === "casual" ? null : scope;
  return /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-settings-section", children: [
    /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-settings-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("h2", { className: "lh-settings-title", children: "System Prompts" }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("p", { className: "lh-settings-desc", children: [
          "Edit Zone-A role personas, vault rules, and compute rules stored in ",
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("code", { children: "~/.dsh/llms-harness/personas.json" }),
          ". Placeholders interpolate dynamically from your configured slot names."
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-settings-actions", children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
          "button",
          {
            type: "button",
            className: "lh-btn-secondary lh-btn-sm",
            disabled: saving,
            onClick: () => {
              void handleResetScope();
            },
            children: "Reset to Default"
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
          "button",
          {
            type: "button",
            className: "lh-btn-primary lh-btn-sm",
            disabled: !dirty || saving,
            onClick: () => {
              void handleSave();
            },
            children: saving ? "Saving\u2026" : "Save Changes"
          }
        )
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-settings-pills", role: "tablist", "aria-label": "Prompt Role Scope", children: scopePills.map((p) => /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
      "button",
      {
        type: "button",
        role: "tab",
        "aria-selected": scope === p.id,
        className: `lh-settings-pill ${scope === p.id ? "lh-settings-pill-active" : ""}`,
        onClick: () => {
          setScope(p.id);
          setFeedback(null);
        },
        children: p.label
      },
      p.id
    )) }),
    /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-placeholder-bar", children: [
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "lh-muted", style: { fontSize: 11.5 }, children: "Live placeholders:" }),
      Object.entries(placeholders).map(([k, v]) => /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(
        "span",
        {
          className: "lh-mini-chip lh-mono",
          title: `Resolves to "${v}"`,
          children: [
            `{{${k}}}`,
            " \u2192 ",
            v
          ]
        },
        k
      ))
    ] }),
    feedback && /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-settings-feedback", children: feedback }),
    !data ? /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-empty-note", children: "Loading prompts\u2026" }) : roleKey ? /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-card-stack", children: [
      /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-settings-card", children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-card-head-row", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-card-title", children: "Role Persona" }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-muted", style: { fontSize: 11.5 }, children: "Zone-A identity and behavioral guidelines (order 10150)." })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("span", { className: "lh-mini-chip lh-mono", children: [
            "~",
            estimateTokens(data.personas[roleKey]),
            " tok"
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
          "textarea",
          {
            className: "lh-settings-textarea lh-mono",
            rows: 8,
            value: data.personas[roleKey],
            onChange: (e) => {
              const v = e.target.value;
              setData(
                (prev) => prev ? { ...prev, personas: { ...prev.personas, [roleKey]: v } } : prev
              );
              setDirty(true);
            }
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-settings-card", children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-card-head-row", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-card-title", children: "Vault & Schedule Rules" }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-muted", style: { fontSize: 11.5 }, children: "Zone-A Vault library instructions, naming rules, and Always-Remember routing (order 10142)." })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("span", { className: "lh-mini-chip lh-mono", children: [
            "~",
            estimateTokens(data.vaultRules[roleKey]),
            " tok"
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
          "textarea",
          {
            className: "lh-settings-textarea lh-mono",
            rows: 6,
            value: data.vaultRules[roleKey],
            onChange: (e) => {
              const v = e.target.value;
              setData(
                (prev) => prev ? { ...prev, vaultRules: { ...prev.vaultRules, [roleKey]: v } } : prev
              );
              setDirty(true);
            }
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-settings-card", children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-card-head-row", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-card-title", children: "Compute / GPU Task Rules" }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-muted", style: { fontSize: 11.5 }, children: roleKey === "assistant" ? "Empty by default for Assistant (read-only; never runs GPU jobs or coding tools)." : "Zone-A rules for run_gpu_job, visual verification, and Discord reporting in workspace sessions (order 10148)." })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("span", { className: "lh-mini-chip lh-mono", children: [
            "~",
            estimateTokens(data.computeRules[roleKey]),
            " tok"
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
          "textarea",
          {
            className: "lh-settings-textarea lh-mono",
            rows: 4,
            value: data.computeRules[roleKey],
            placeholder: "(none)",
            onChange: (e) => {
              const v = e.target.value;
              setData(
                (prev) => prev ? { ...prev, computeRules: { ...prev.computeRules, [roleKey]: v } } : prev
              );
              setDirty(true);
            }
          }
        )
      ] })
    ] }) : /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-settings-card", children: [
      /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-card-head-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-card-title", children: "No Workspace Overlay Line" }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-muted", style: { fontSize: 11.5 }, children: "Appended to the role persona whenever chatting in workspace-free No Workspace mode." })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("span", { className: "lh-mini-chip lh-mono", children: [
          "~",
          estimateTokens(data.casualOverlay),
          " tok"
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
        "textarea",
        {
          className: "lh-settings-textarea lh-mono",
          rows: 4,
          value: data.casualOverlay,
          onChange: (e) => {
            const v = e.target.value;
            setData((prev) => prev ? { ...prev, casualOverlay: v } : prev);
            setDirty(true);
          }
        }
      )
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-settings-card", style: { marginTop: 14 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-card-head-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-card-title", children: "Live Full-Prompt Inspector" }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-muted", style: { fontSize: 11.5 }, children: [
            "Exact final system prompt bytes captured by ",
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("code", { children: "HarnessProxy" }),
            " on the most recent request."
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-list-meta", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(
            "select",
            {
              className: "lh-select lh-input-xs",
              value: inspectModel,
              onChange: (e) => setInspectModel(e.target.value),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("option", { value: "1", children: [
                  "m/1 ",
                  labels.plannerShort
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("option", { value: "2", children: [
                  "m/2 ",
                  labels.assistantShort
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("option", { value: "3", children: [
                  "m/3 ",
                  labels.coderShort
                ] })
              ]
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
            "button",
            {
              type: "button",
              className: "lh-btn-secondary lh-btn-sm",
              disabled: inspectLoading,
              onClick: () => {
                void loadInspect(inspectModel);
              },
              children: inspectLoading ? "Loading\u2026" : "Refresh"
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
            "button",
            {
              type: "button",
              className: "lh-btn-secondary lh-btn-sm",
              disabled: !inspectSnap?.systemText,
              onClick: () => {
                if (!inspectSnap?.systemText) return;
                void navigator.clipboard?.writeText(inspectSnap.systemText).then(() => {
                  setCopiedInspect(true);
                  setTimeout(() => setCopiedInspect(false), 1800);
                }).catch(() => {
                });
              },
              children: copiedInspect ? "Copied" : "Copy"
            }
          )
        ] })
      ] }),
      inspectSnap ? /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(import_jsx_runtime13.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-placeholder-bar", style: { marginBottom: 8 }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("span", { className: "lh-mini-chip lh-mono", children: [
            "~",
            inspectSnap.tokenEstimate,
            " tokens"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("span", { className: "lh-mini-chip lh-mono", children: [
            inspectSnap.toolCount,
            " tools attached"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "lh-mini-chip lh-mono", children: inspectSnap.casual ? "No Workspace" : "Workspace" }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("span", { className: "lh-muted lh-mono", style: { fontSize: 11 }, children: [
            "Captured ",
            new Date(inspectSnap.capturedAt).toLocaleTimeString()
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("pre", { className: "lh-prompt-inspect-pre lh-mono", children: inspectSnap.systemText })
      ] }) : /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-empty-note", children: [
        "No request captured yet for m/",
        inspectModel,
        " during this DSH run. Send a message with this model and click Refresh to inspect the exact Zone-A bytes."
      ] })
    ] })
  ] });
}
function ToolDefinitionsSettingsTab(_props) {
  const labels = useSlotLabels();
  const [scope, setScope] = (0, import_react13.useState)("planner");
  const [tools, setTools] = (0, import_react13.useState)([]);
  const [filter, setFilter] = (0, import_react13.useState)("");
  const [expandedTool, setExpandedTool] = (0, import_react13.useState)(null);
  const [draftDesc, setDraftDesc] = (0, import_react13.useState)("");
  const [draftParams, setDraftParams] = (0, import_react13.useState)({});
  const [busyTool, setBusyTool] = (0, import_react13.useState)(null);
  const [feedback, setFeedback] = (0, import_react13.useState)(null);
  const loadCatalog = (0, import_react13.useCallback)(async () => {
    try {
      const res = await fetchHarnessJson("/tools/catalog");
      setTools(res.tools ?? []);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : String(err));
    }
  }, []);
  (0, import_react13.useEffect)(() => {
    void loadCatalog();
  }, [loadCatalog]);
  const openEditorFor = (item) => {
    if (expandedTool === item.name) {
      setExpandedTool(null);
      return;
    }
    setExpandedTool(item.name);
    setDraftDesc(item.override?.description ?? item.description ?? "");
    const propsObj = item.parameters?.properties ?? {};
    const initParams = {};
    for (const [pk, pv] of Object.entries(propsObj)) {
      initParams[pk] = item.override?.paramDescriptions?.[pk] ?? (typeof pv?.description === "string" ? pv.description : "");
    }
    setDraftParams(initParams);
  };
  const handleToggleTool = async (item, nextEnabled) => {
    if (item.hardLockedOff[scope]) return;
    setBusyTool(item.name);
    setFeedback(null);
    try {
      await fetchHarnessJson("/tools/policy", {
        method: "PUT",
        body: JSON.stringify({ scope, toolName: item.name, enabled: nextEnabled })
      });
      await loadCatalog();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyTool(null);
    }
  };
  const handleResetScope = async () => {
    setFeedback(null);
    try {
      await fetchHarnessJson("/tools/policy/reset", {
        method: "POST",
        body: JSON.stringify({ scope })
      });
      await loadCatalog();
      setFeedback(`Reset ${scope === "casual" ? "No Workspace" : scope} tool policy to defaults.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : String(err));
    }
  };
  const handleSaveOverride = async (item) => {
    setBusyTool(item.name);
    setFeedback(null);
    try {
      const propsObj = item.parameters?.properties ?? {};
      const changedParams = {};
      for (const [pk, val] of Object.entries(draftParams)) {
        const orig = typeof propsObj[pk]?.description === "string" ? propsObj[pk].description : "";
        if (val.trim() && val.trim() !== orig.trim()) {
          changedParams[pk] = val.trim();
        }
      }
      const nextDesc = draftDesc.trim() && draftDesc.trim() !== item.description.trim() ? draftDesc.trim() : void 0;
      const overridePayload = nextDesc || Object.keys(changedParams).length > 0 ? {
        ...nextDesc ? { description: nextDesc } : {},
        ...Object.keys(changedParams).length > 0 ? { paramDescriptions: changedParams } : {}
      } : null;
      await fetchHarnessJson("/tools/override", {
        method: "PUT",
        body: JSON.stringify({ toolName: item.name, override: overridePayload })
      });
      await loadCatalog();
      setFeedback(`Saved description override for "${item.name}".`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyTool(null);
    }
  };
  const handleResetOverride = async (item) => {
    setBusyTool(item.name);
    setFeedback(null);
    try {
      await fetchHarnessJson("/tools/override", {
        method: "PUT",
        body: JSON.stringify({ toolName: item.name, override: null })
      });
      await loadCatalog();
      setDraftDesc(item.description);
      setFeedback(`Cleared custom description override for "${item.name}".`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyTool(null);
    }
  };
  const filteredTools = (0, import_react13.useMemo)(() => {
    const q = filter.trim().toLowerCase();
    const list = q ? tools.filter(
      (t) => t.name.toLowerCase().includes(q) || (t.description || "").toLowerCase().includes(q)
    ) : tools;
    return [...list].sort((a, b) => {
      const rank = (t) => t.enabledByScope[scope] ? 0 : t.hardLockedOff[scope] ? 2 : 1;
      return rank(a) - rank(b) || a.name.localeCompare(b.name);
    });
  }, [tools, filter, scope]);
  const activeStats = (0, import_react13.useMemo)(() => {
    let count = 0;
    let tok = 0;
    for (const t of tools) {
      if (t.enabledByScope[scope]) {
        count += 1;
        tok += t.tokenEstimate;
      }
    }
    return { count, tok };
  }, [tools, scope]);
  const scopePills = [
    { id: "planner", label: `m/1 ${labels.plannerShort}` },
    { id: "assistant", label: `m/2 ${labels.assistantShort}` },
    { id: "coder", label: `m/3 ${labels.coderShort}` },
    { id: "casual", label: "No Workspace" }
  ];
  return /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-settings-section", children: [
    /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-settings-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("h2", { className: "lh-settings-title", children: "Tool Definitions" }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("p", { className: "lh-settings-desc", children: "Control per-role tool exposure (synced immediately to DSH & proxy) and customize tool descriptions without breaking parameter schemas. Coding/shell/GPU tools are hard-locked OFF for Assistant and No Workspace." })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-settings-actions", children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("span", { className: "lh-mini-chip lh-mono", children: [
          activeStats.count,
          " active \xB7 ~",
          activeStats.tok,
          " tok"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
          "button",
          {
            type: "button",
            className: "lh-btn-secondary lh-btn-sm",
            onClick: () => {
              void handleResetScope();
            },
            children: "Reset to Role Defaults"
          }
        )
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-settings-toolbar", children: [
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-settings-pills", role: "tablist", "aria-label": "Tool Role Scope", children: scopePills.map((p) => /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
        "button",
        {
          type: "button",
          role: "tab",
          "aria-selected": scope === p.id,
          className: `lh-settings-pill ${scope === p.id ? "lh-settings-pill-active" : ""}`,
          onClick: () => setScope(p.id),
          children: p.label
        },
        p.id
      )) }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
        "input",
        {
          className: "lh-input lh-input-sm",
          style: { width: 210 },
          placeholder: "Filter tools\u2026",
          value: filter,
          onChange: (e) => setFilter(e.target.value)
        }
      )
    ] }),
    feedback && /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-settings-feedback", children: feedback }),
    /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-tool-def-list", children: filteredTools.map((item) => {
      const isEnabled = item.enabledByScope[scope];
      const isLocked = item.hardLockedOff[scope];
      const isOpen = expandedTool === item.name;
      const propsObj = item.parameters?.properties ?? {};
      const paramKeys = Object.keys(propsObj);
      return /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(
        "div",
        {
          className: `lh-tool-def-row ${isLocked ? "lh-tool-def-row-locked" : ""}`,
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-tool-def-head", children: [
              /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(
                "button",
                {
                  type: "button",
                  className: "lh-tool-def-expand",
                  onClick: () => openEditorFor(item),
                  "aria-expanded": isOpen,
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "lh-tool-def-caret", children: isOpen ? "\u25BE" : "\u25B8" }),
                    /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "lh-mono lh-tool-def-name", children: item.name }),
                    item.override && /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "lh-mini-chip", children: "Customized" }),
                    isLocked && /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(
                      "span",
                      {
                        className: "lh-lock-badge",
                        title: "Hard-locked read-only for Assistant / No Workspace",
                        children: [
                          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(LockSmallIcon, { size: 11 }),
                          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { children: "Read-Only Lock" })
                        ]
                      }
                    )
                  ]
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-list-meta", children: [
                /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("span", { className: "lh-muted lh-mono", style: { fontSize: 11 }, children: [
                  "~",
                  item.tokenEstimate,
                  " tok"
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
                  SettingsSwitch,
                  {
                    checked: isEnabled,
                    disabled: isLocked || busyTool === item.name,
                    title: isLocked ? "Hard-locked read-only for Assistant / No Workspace" : isEnabled ? `Disable ${item.name} for ${scope}` : `Enable ${item.name} for ${scope}`,
                    label: `Toggle ${item.name}`,
                    onChange: (next) => {
                      void handleToggleTool(item, next);
                    }
                  }
                )
              ] })
            ] }),
            isOpen && /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-tool-def-body", children: [
              /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-tool-def-field", children: [
                /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("label", { className: "lh-meta-label", children: "Description Override (Safe \u2014 Schema Locked)" }),
                /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
                  "textarea",
                  {
                    className: "lh-settings-textarea lh-mono",
                    rows: 3,
                    value: draftDesc,
                    placeholder: item.description || "No runtime description observed yet.",
                    onChange: (e) => setDraftDesc(e.target.value)
                  }
                )
              ] }),
              paramKeys.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-tool-def-params", children: [
                /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-meta-label", children: "Parameter Descriptions (Names & Types Locked)" }),
                paramKeys.map((pk) => /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-tool-param-row", children: [
                  /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("span", { className: "lh-mono lh-tool-param-key", children: [
                    pk,
                    /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "lh-muted", children: propsObj[pk]?.type ? `: ${propsObj[pk].type}` : "" })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
                    "input",
                    {
                      className: "lh-input",
                      style: { flex: 1 },
                      value: draftParams[pk] ?? "",
                      placeholder: "Parameter description\u2026",
                      onChange: (e) => setDraftParams((prev) => ({ ...prev, [pk]: e.target.value }))
                    }
                  )
                ] }, pk))
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-settings-actions", style: { justifyContent: "flex-start" }, children: [
                /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
                  "button",
                  {
                    type: "button",
                    className: "lh-btn-primary lh-btn-sm",
                    disabled: busyTool === item.name,
                    onClick: () => {
                      void handleSaveOverride(item);
                    },
                    children: "Save Override"
                  }
                ),
                item.override && /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
                  "button",
                  {
                    type: "button",
                    className: "lh-btn-secondary lh-btn-sm",
                    disabled: busyTool === item.name,
                    onClick: () => {
                      void handleResetOverride(item);
                    },
                    children: "Reset Override"
                  }
                )
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-tool-def-field", children: [
                /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-meta-label", children: "Read-Only Parameter JSON Schema" }),
                /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("pre", { className: "lh-schema-pre lh-mono", children: item.parameters ? JSON.stringify(item.parameters, null, 2) : "// Schema populates automatically once a session exposes this tool to HarnessProxy." })
              ] })
            ] })
          ]
        },
        item.name
      );
    }) })
  ] });
}
function DiscordSettingsTab(_props) {
  const labels = useSlotLabels();
  const liveDiscord = useDiscordStatus();
  const [discord, setDiscord] = (0, import_react13.useState)(liveDiscord);
  const [engineCfg, setEngineCfg] = (0, import_react13.useState)(null);
  const [binInput, setBinInput] = (0, import_react13.useState)("");
  const [verifyResult, setVerifyResult] = (0, import_react13.useState)(null);
  const [verifying, setVerifying] = (0, import_react13.useState)(false);
  const [remoteBusy, setRemoteBusy] = (0, import_react13.useState)(false);
  const [feedback, setFeedback] = (0, import_react13.useState)(null);
  const [alertFeedback, setAlertFeedback] = (0, import_react13.useState)(null);
  (0, import_react13.useEffect)(() => {
    setDiscord(liveDiscord);
  }, [liveDiscord]);
  const loadAll = (0, import_react13.useCallback)(async () => {
    try {
      const [dRes, eRes] = await Promise.all([
        fetchHarnessJson("/discord/status"),
        fetchHarnessJson("/engine-config")
      ]);
      discordStatusStore.set(dRes);
      setDiscord(dRes);
      setEngineCfg(eRes);
      setBinInput(eRes.llamaServerBin);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : String(err));
    }
  }, []);
  (0, import_react13.useEffect)(() => {
    void loadAll();
  }, [loadAll]);
  const handleToggleRemoteMode = async (enabled) => {
    setRemoteBusy(true);
    setFeedback(null);
    try {
      const updated = await toggleDiscordRemoteMode(enabled);
      setDiscord(updated);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : String(err));
    } finally {
      setRemoteBusy(false);
    }
  };
  const handleUpdateDiscordSettings = async (patch) => {
    setFeedback(null);
    try {
      const res = await fetchHarnessJson(
        "/discord/settings",
        { method: "PUT", body: JSON.stringify(patch) }
      );
      discordStatusStore.set(res.status);
      setDiscord(res.status);
      setFeedback("Discord settings saved.");
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : String(err));
    }
  };
  const handleSendTestAlert = async () => {
    setAlertFeedback("Sending test alert via Harness \u2192 #announcements\u2026");
    try {
      const res = await fetchHarnessJson("/discord/test-alert", {
        method: "POST",
        body: JSON.stringify({})
      });
      setAlertFeedback(res.ok ? "Test alert delivered to #announcements!" : res.error || "Failed");
    } catch (err) {
      setAlertFeedback(err instanceof Error ? err.message : String(err));
    }
  };
  const handleVerifyBin = async () => {
    setVerifying(true);
    setVerifyResult(null);
    try {
      const res = await fetchHarnessJson("/engine/verify-bin", {
        method: "POST",
        body: JSON.stringify({ binPath: binInput })
      });
      setVerifyResult(res);
    } catch (err) {
      setVerifyResult({
        ok: false,
        version: "",
        supportsQwen4Lazy: false,
        error: err instanceof Error ? err.message : String(err)
      });
    } finally {
      setVerifying(false);
    }
  };
  const handleSaveEngineConfig = async (patch) => {
    setFeedback(null);
    try {
      const res = await fetchHarnessJson(
        "/engine-config",
        { method: "PUT", body: JSON.stringify(patch) }
      );
      setEngineCfg(res.config);
      setBinInput(res.config.llamaServerBin);
      setFeedback("Engine settings saved.");
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : String(err));
    }
  };
  const botRows = [
    { key: "harness", name: "Harness", role: "Control & Alerts", status: discord?.bots.harness.status ?? "offline", error: discord?.bots.harness.error },
    { key: "assistant", name: labels.assistant, role: "#gemma-chat 2-way", status: discord?.bots.assistant.status ?? "offline", error: discord?.bots.assistant.error },
    { key: "planner", name: labels.planner, role: "Presence & 1-way", status: discord?.bots.planner.status ?? "offline", error: discord?.bots.planner.error },
    { key: "builder", name: labels.coder, role: "Presence & 1-way", status: discord?.bots.builder.status ?? "offline", error: discord?.bots.builder.error }
  ];
  const botErrors = botRows.filter((b) => Boolean(b.error));
  return /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-settings-section", children: [
    /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-settings-head", children: /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("h2", { className: "lh-settings-title", children: "Discord & Engine" }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("p", { className: "lh-settings-desc", children: [
        "Manage on-demand 4-bot Remote Mode, channel alert rules, ",
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("code", { children: "llama-server" }),
        " binary verification, and OS keep-awake behavior. Tokens remain strictly in host-side ",
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("code", { children: "~/.dsh/llms-harness/discord.json" }),
        " (chmod 600)."
      ] })
    ] }) }),
    feedback && /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-settings-feedback", children: feedback }),
    /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-card-stack", children: [
      /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-settings-card", children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-card-head-row", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-card-title", children: "Remote Mode & 4-Bot Status" }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-muted", style: { fontSize: 11.5 }, children: "Default OFF when you are at the PC (zero WebSocket traffic). Auto-restores ON after unexpected crashes." })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-list-meta", children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: `lh-bot-pill lh-bot-${discord?.remoteMode ?? "off"}`, children: discord?.remoteMode === "on" ? "LIVE" : discord?.remoteMode === "connecting" ? "Connecting\u2026" : discord?.configured ? "OFF (Local)" : "Not Configured" }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
              SettingsSwitch,
              {
                checked: discord?.remoteMode === "on" || discord?.remoteMode === "connecting",
                disabled: !discord?.configured || remoteBusy,
                label: "Toggle Discord Remote Mode",
                title: discord?.configured ? "Connect or disconnect Discord Remote Mode" : "Missing ~/.dsh/llms-harness/discord.json",
                onChange: (next) => {
                  void handleToggleRemoteMode(next);
                }
              }
            )
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-bot-status-grid", children: botRows.map((b) => /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-bot-status-item", title: b.error || void 0, children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-bot-status-meta", children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "lh-bot-status-name", children: b.name }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "lh-bot-status-sub", children: b.role })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: `lh-bot-pill lh-bot-${b.status}`, children: b.status })
        ] }, b.key)) }),
        botErrors.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-verify-result lh-verify-err", style: { marginTop: 8 }, children: botErrors.map((b) => /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("strong", { children: [
            b.name,
            ":"
          ] }),
          " ",
          b.error
        ] }, b.key)) })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-settings-card", children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-card-head-row", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-card-title", children: "Channel Mapping & Alerts" }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-muted", style: { fontSize: 11.5 }, children: [
              "Read-only channel IDs from ",
              /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("code", { children: "discord.json" }),
              " (zero bot tokens exposed to browser)."
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
            "button",
            {
              type: "button",
              className: "lh-btn-secondary lh-btn-sm",
              disabled: !discord?.configured,
              onClick: () => {
                void handleSendTestAlert();
              },
              children: "Send Test Alert"
            }
          )
        ] }),
        alertFeedback && /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-settings-feedback", style: { marginBottom: 8 }, children: alertFeedback }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-channel-grid lh-mono", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "lh-muted", children: "#general" }),
            " ",
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { children: discord?.channels.general || "\u2014" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "lh-muted", children: "#announcements" }),
            " ",
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { children: discord?.channels.announcements || "\u2014" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "lh-muted", children: "#live-session" }),
            " ",
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { children: discord?.channels.liveSession || "\u2014" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "lh-muted", children: "#gemma-chat" }),
            " ",
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { children: discord?.channels.gemmaChat || "\u2014" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "lh-muted", children: "#completed" }),
            " ",
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { children: discord?.channels.completed || "\u2014" })
          ] })
        ] }),
        discord && /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-settings-form-rows", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-settings-row", children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-settings-row-label", children: "Scheduled reminders \u2192 #announcements" }),
              /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-muted", style: { fontSize: 11.5 }, children: "Independent of Remote Mode \u2014 works even when DSH is closed via systemd timer." })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
              SettingsSwitch,
              {
                checked: discord.state.remindersToDiscord,
                label: "Scheduled reminders to Discord",
                onChange: (next) => {
                  void handleUpdateDiscordSettings({ remindersToDiscord: next });
                }
              }
            )
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-settings-row", children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-settings-row-label", children: "Auto-card in #completed on Goal finish" }),
              /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-muted", style: { fontSize: 11.5 }, children: "Post a compact summary card whenever a DSH Goal completes while Remote Mode is ON." })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
              SettingsSwitch,
              {
                checked: discord.state.autoGoalCompletionCard,
                label: "Auto-card in #completed",
                onChange: (next) => {
                  void handleUpdateDiscordSettings({ autoGoalCompletionCard: next });
                }
              }
            )
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-settings-row", children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-settings-row-label", children: "Context warning thresholds (%)" }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-list-meta", children: [0, 1, 2].map((idx) => /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
              "input",
              {
                type: "number",
                min: 10,
                max: 100,
                className: "lh-lm-num lh-mono",
                style: { width: 64 },
                value: discord.state.contextWarnPct[idx],
                onChange: (e) => {
                  const val = Math.max(10, Math.min(100, Number(e.target.value) || 80));
                  const nextArr = [...discord.state.contextWarnPct];
                  nextArr[idx] = val;
                  setDiscord(
                    (prev) => prev ? { ...prev, state: { ...prev.state, contextWarnPct: nextArr } } : prev
                  );
                },
                onBlur: () => {
                  void handleUpdateDiscordSettings({ contextWarnPct: discord.state.contextWarnPct });
                }
              },
              idx
            )) })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-settings-row", children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-settings-row-label", children: "#gemma-chat idle auto-unload (minutes)" }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
              "input",
              {
                type: "number",
                min: 1,
                max: 240,
                className: "lh-lm-num lh-mono",
                style: { width: 84 },
                value: discord.state.gemmaIdleUnloadMin,
                onChange: (e) => {
                  const val = Math.max(1, Math.min(240, Number(e.target.value) || 20));
                  setDiscord(
                    (prev) => prev ? { ...prev, state: { ...prev.state, gemmaIdleUnloadMin: val } } : prev
                  );
                },
                onBlur: () => {
                  void handleUpdateDiscordSettings({ gemmaIdleUnloadMin: discord.state.gemmaIdleUnloadMin });
                }
              }
            )
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-settings-row", children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-settings-row-label", children: "run_gpu_job heartbeat interval (minutes)" }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
              "input",
              {
                type: "number",
                min: 1,
                max: 60,
                className: "lh-lm-num lh-mono",
                style: { width: 84 },
                value: discord.state.gpuHeartbeatMin,
                onChange: (e) => {
                  const val = Math.max(1, Math.min(60, Number(e.target.value) || 10));
                  setDiscord(
                    (prev) => prev ? { ...prev, state: { ...prev.state, gpuHeartbeatMin: val } } : prev
                  );
                },
                onBlur: () => {
                  void handleUpdateDiscordSettings({ gpuHeartbeatMin: discord.state.gpuHeartbeatMin });
                }
              }
            )
          ] })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-settings-card", children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-card-title", style: { marginBottom: 8 }, children: "Engine Binary & Keep-Awake" }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-settings-form-rows", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-tool-def-field", children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("label", { className: "lh-meta-label", children: "llama-server Binary Path" }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-inline-form", children: [
              /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
                "input",
                {
                  className: "lh-input lh-mono",
                  value: binInput,
                  placeholder: "/home/wannuwat_s/.local/bin/llama-server",
                  onChange: (e) => setBinInput(e.target.value)
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
                "button",
                {
                  type: "button",
                  className: "lh-btn-secondary lh-btn-sm",
                  disabled: verifying,
                  onClick: () => {
                    void handleVerifyBin();
                  },
                  children: verifying ? "Verifying\u2026" : "Verify binary"
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
                "button",
                {
                  type: "button",
                  className: "lh-btn-primary lh-btn-sm",
                  disabled: !engineCfg || binInput.trim() === engineCfg.llamaServerBin,
                  onClick: () => {
                    void handleSaveEngineConfig({ llamaServerBin: binInput.trim() });
                  },
                  children: "Save Path"
                }
              )
            ] }),
            verifyResult && /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
              "div",
              {
                className: `lh-verify-result lh-mono ${verifyResult.ok ? "lh-verify-ok" : "lh-verify-err"}`,
                children: verifyResult.ok ? `OK \xB7 ${verifyResult.version} \xB7 Qwen4 --lazy-mode: ${verifyResult.supportsQwen4Lazy ? "Supported" : "Not detected"}` : `Error: ${verifyResult.error || "Verification failed"}`
              }
            )
          ] }),
          engineCfg && /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-settings-row", children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "lh-settings-row-label", children: "Auto-keep-awake while agent or GPU job runs" }),
              /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "lh-muted", style: { fontSize: 11.5 }, children: [
                "Holds Linux ",
                /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("code", { children: "systemd-inhibit --what=idle:sleep" }),
                " during long ",
                /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("code", { children: "run_gpu_job" }),
                " runs so overnight training never suspends."
              ] })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
              SettingsSwitch,
              {
                checked: engineCfg.autoKeepAwakeOnWork,
                label: "Auto-keep-awake on work",
                onChange: (next) => {
                  void handleSaveEngineConfig({ autoKeepAwakeOnWork: next });
                }
              }
            )
          ] })
        ] })
      ] })
    ] })
  ] });
}

// packages/llms-harness-ui/src/client/index.ts
var name = "llms-harness-ui";
var inject = ["slots"];
var BRAND_PRIORITY = -10;
var MODEL_SEAT_PRIORITY = -10;
var HERO_PRESET_HIDE_PRIORITY = -10;
var VAULT_PANEL_ID = "llms-vault";
var SAVED_MODE_KEY = "llms-harness:active-mode:v1";
var SAVED_NON_GEMMA_MODE_KEY = "llms-harness:non-gemma-mode:v1";
var NO_WORKSPACE_TITLE = "No Workspace";
var didSelectNoWorkspaceOnStartup = false;
function normalizePath(p) {
  if (!p) return "";
  return p.replace(/[\\/]+$/, "");
}
function inferCasualPathFallback(items) {
  for (const w of items) {
    const p = normalizePath(w.path ?? w.cwd);
    const m = p.match(/^(\/(?:home|Users)\/[^/]+)\//);
    if (m?.[1]) {
      return `${m[1]}/.dsh/llms-harness/${NO_WORKSPACE_TITLE}`;
    }
  }
  return void 0;
}
function EmptyHeroAgentPreset() {
  return null;
}
function normalizeModeId(val, fallback) {
  if (val === "minimal" || val === "standard" || val === "ptc") return val;
  return fallback;
}
function loadSavedMode(key, fallback) {
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(key) : null;
    return normalizeModeId(raw, fallback);
  } catch {
    return fallback;
  }
}
function saveMode(key, mode) {
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(key, mode);
  } catch {
  }
}
function extractSessionId(res) {
  if (typeof res === "string" && res.length > 0) return res;
  if (typeof res === "object" && res !== null) {
    const obj = res;
    if (obj.ok && typeof obj.value?.sessionId === "string") return obj.value.sessionId;
    if (typeof obj.sessionId === "string") return obj.sessionId;
  }
  return void 0;
}
function findWorkspaceIdForSession(workspaces, sessionId, cwd) {
  const snap = workspaces?.list?.getSnapshot?.() ?? workspaces?.getSnapshot?.() ?? workspaces?.store?.getSnapshot?.();
  if (!snap) return void 0;
  const items = "items" in snap && snap.items ? [...snap.items] : [];
  const byId = "byId" in snap && snap.byId ? Object.values(snap.byId).filter((w) => Boolean(w)) : [];
  const list = items.length > 0 ? items : byId;
  const wsIdOf = (ws) => ws.workspaceId ?? ws.id;
  const wsPathOf = (ws) => ws.path ?? ws.cwd;
  for (const ws of list) {
    if (ws.sessionIds?.includes(sessionId)) return wsIdOf(ws);
    if (ws.sessions?.some((s) => (s.sessionId ?? s.id) === sessionId)) return wsIdOf(ws);
  }
  if (cwd) {
    const byCwd = list.find((ws) => wsPathOf(ws) === cwd);
    if (byCwd) return wsIdOf(byCwd);
  }
  return list[0] ? wsIdOf(list[0]) : void 0;
}
function focusComposerInput() {
  setTimeout(() => {
    const editor = document.querySelector('[data-composer-card] [contenteditable="true"]');
    editor?.focus();
  }, 150);
}
function uint8ToBase64(bytes) {
  let binary = "";
  const chunk = 32768;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}
async function resolvePromptParts(parts, sourceSession) {
  const out = [];
  for (const part of parts) {
    if (typeof part !== "object" || part === null) continue;
    const p = part;
    if (p.type === "text" && typeof p.text === "string") {
      out.push({ type: "text", text: p.text });
    } else if (p.type === "image") {
      if (typeof p.data === "string" && typeof p.mediaType === "string") {
        out.push({
          type: "image",
          mediaType: p.mediaType,
          data: p.data,
          ...typeof p.name === "string" ? { name: p.name } : {}
        });
      } else if (sourceSession?.readAttachment) {
        try {
          const res = await sourceSession.readAttachment(p);
          if (res.ok && res.value?.data) {
            const att = res.value.attachment;
            const mediaType = typeof att.mediaType === "string" ? att.mediaType : typeof p.mediaType === "string" ? p.mediaType : "image/png";
            const name2 = typeof att.name === "string" ? att.name : typeof p.name === "string" ? p.name : void 0;
            out.push({
              type: "image",
              mediaType,
              data: uint8ToBase64(res.value.data),
              ...name2 ? { name: name2 } : {}
            });
          }
        } catch {
        }
      }
    } else if (p.type === "file" && typeof p.receiptId === "string") {
      out.push({ type: "file", receiptId: p.receiptId });
    } else if (typeof p.text === "string") {
      out.push({ type: "text", text: p.text });
    }
  }
  return out;
}
function resolveTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return void 0;
  }
}
function makeUuid() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
function apply(ctx) {
  ctx.effect(() => startBridgeConnection(), "llms-harness-ui: host bridge SSE");
  ctx.effect(() => mountStyles(), "llms-harness-ui: styles");
  ctx.effect(() => mountDocumentBranding(), "llms-harness-ui: document branding");
  let faviconCtrl = null;
  ctx.effect(() => {
    faviconCtrl = mountDynamicFavicon();
    return () => {
      faviconCtrl?.dispose();
      faviconCtrl = null;
    };
  }, "llms-harness-ui: dynamic favicon");
  ctx.slots.inject("sidebar.brand.mark", () => ctx.slots.register({ name: "sidebar.brand.mark", priority: BRAND_PRIORITY }, LLMsHarnessMark));
  ctx.slots.inject("sidebar.brand.name", () => ctx.slots.register({ name: "sidebar.brand.name", priority: BRAND_PRIORITY }, LLMsHarnessWordmark));
  ctx.slots.inject("conversation.hero.brand.mark", () => ctx.slots.register({ name: "conversation.hero.brand.mark", priority: BRAND_PRIORITY }, LLMsHarnessHeroMark));
  ctx.slots.inject("conversation.hero.agentPreset", () => ctx.slots.register({
    name: "conversation.hero.agentPreset",
    priority: HERO_PRESET_HIDE_PRIORITY
  }, EmptyHeroAgentPreset));
  ctx.slots.inject("shell.overlay", () => ctx.slots.register({ name: "shell.overlay", id: "llms-model-config-modal" }, ModelConfigModalHost));
  ctx.slots.inject("shell.overlay", () => ctx.slots.register({ name: "shell.overlay", id: "llms-model-switch-dialog" }, ModelSwitchDialogHost));
  ctx.slots.inject("shell.overlay", () => ctx.slots.register({ name: "shell.overlay", id: "llms-unload-confirm-dialog" }, UnloadConfirmDialogHost));
  ctx.slots.inject("shell.overlay", () => ctx.slots.register({ name: "shell.overlay", id: "llms-retry-confirm-dialog" }, RetryConfirmDialogHost));
  ctx.slots.inject("shell.overlay", () => ctx.slots.register({ name: "shell.overlay", id: "llms-delete-session-confirm-dialog" }, DeleteSessionConfirmDialogHost));
  ctx.slots.inject("shell.overlay", () => ctx.slots.register({ name: "shell.overlay", id: "llms-distill-session-dialog" }, DistillSessionDialogHost));
  const startDistillAndArchiveFlow = (sessionId, displayTitle) => {
    const eng = engineStateStore.getSnapshot();
    if (eng.status !== "ready" || !eng.routerName) {
      return;
    }
    const isSlowQwen38 = eng.modelId === "3" || eng.routerName.toLowerCase().includes("qwen3.8");
    const executeDistill = () => {
      const abortCtrl = new AbortController();
      distillDialogStore.set({
        phase: "running",
        sessionId,
        displayTitle,
        stage: "reading-transcript",
        onCancel: () => {
          abortCtrl.abort();
        }
      });
      void (async () => {
        try {
          const res = await fetchHarnessJson("/vault/distill", {
            method: "POST",
            body: JSON.stringify({ sessionId }),
            signal: abortCtrl.signal
          });
          await uiWorkspaceRef?.archiveSession(sessionId, { stopActivity: true }).catch(() => {
          });
          distillDialogStore.set({
            phase: "done",
            sessionId,
            displayTitle,
            result: res
          });
        } catch (err) {
          if (abortCtrl.signal.aborted) return;
          distillDialogStore.set({
            phase: "error",
            sessionId,
            displayTitle,
            error: err instanceof Error ? err.message : String(err),
            onArchiveAnyway: async () => {
              await uiWorkspaceRef?.archiveSession(sessionId, { stopActivity: true }).catch(() => {
              });
            }
          });
        }
      })();
    };
    if (isSlowQwen38) {
      distillDialogStore.set({
        phase: "confirm-slow",
        sessionId,
        displayTitle,
        onProceedSlow: () => {
          executeDistill();
        }
      });
    } else {
      executeDistill();
    }
  };
  ctx.inject(["contextMenus"], (s) => {
    const cm = s.contextMenus;
    if (!cm?.register) return;
    const disposeDistill = cm.register({
      id: "llms-harness.session.distill-archive",
      target: "session",
      order: 650,
      observe: () => [engineStateStore],
      resolve: (target) => {
        const archivedIds = workspacesRef?.list?.getSnapshot()?.archivedSessionIds ?? [];
        if (archivedIds.includes(target.sessionId)) return [];
        const eng = engineStateStore.getSnapshot();
        const isModelReady = eng.status === "ready" && Boolean(eng.routerName);
        return [
          {
            id: "distill-archive",
            label: isModelReady ? "Distill & Archive" : "Distill & Archive (Load a model to distill)",
            disabled: !isModelReady,
            icon: { key: "workspace.archive" },
            afterContent: true,
            run: () => {
              if (!isModelReady) return;
              startDistillAndArchiveFlow(target.sessionId, target.displayTitle ?? "");
            }
          }
        ];
      }
    });
    const disposeDelete = cm.register({
      id: "llms-harness.session.delete",
      target: "session",
      order: 700,
      resolve: (target) => [
        {
          id: "delete-session",
          label: "Delete session",
          icon: { key: "workspace.delete" },
          danger: true,
          afterContent: true,
          run: () => {
            openDeleteSessionConfirm({
              sessionId: target.sessionId,
              displayTitle: target.displayTitle ?? "",
              onConfirm: async (confirmOpts) => {
                if (confirmOpts?.distillFirst) {
                  await fetchHarnessJson("/vault/distill", {
                    method: "POST",
                    body: JSON.stringify({ sessionId: target.sessionId })
                  });
                }
                await uiWorkspaceRef?.archiveSession(target.sessionId, { stopActivity: true }).catch(() => {
                });
                await new Promise((r) => setTimeout(r, 150));
                const res = await harnessBridge.deleteSession(target.sessionId);
                if (!res.ok) {
                  throw new Error(res.error ?? "Failed to delete session files");
                }
              }
            });
          }
        }
      ]
    });
    s.effect(() => () => {
      disposeDistill();
      disposeDelete();
    }, "llms-harness-ui: session distill & delete context menus");
  });
  let uiWorkspaceRef;
  let workspacesRef;
  let remoteAgentPresetsRef;
  let remoteSessionRef;
  let casualWorkspaceId;
  let casualWorkspacePath;
  const casualListeners = /* @__PURE__ */ new Set();
  const notifyCasual = () => {
    for (const fn of casualListeners) fn();
  };
  ctx.inject(["sessions"], (s) => {
    const list = s.sessions?.list;
    if (!list) return;
    const syncFavicon = () => {
      const byId = list.getSnapshot().byId;
      const anyRunning = Object.values(byId).some((row) => Boolean(row?.running));
      faviconCtrl?.setWorking(anyRunning);
    };
    syncFavicon();
    const unsub = list.subscribe(syncFavicon);
    s.effect(() => () => {
      unsub();
      faviconCtrl?.setWorking(false);
    }, "llms-harness-ui: favicon running status");
  });
  ctx.inject(["layout", "sessions"], (s) => {
    const layout = s.layout;
    const list = s.sessions?.list;
    if (!layout?.toggleSidebar || !list) return;
    const prevRunning = /* @__PURE__ */ new Map();
    const seed = list.getSnapshot().byId;
    for (const [sid, row] of Object.entries(seed)) {
      if (row) prevRunning.set(sid, Boolean(row.running));
    }
    const collapseSidebarIfExpanded = () => {
      if (typeof window === "undefined") return;
      const sidebarEl = document.querySelector('aside, [class*="sidebarCol"]');
      const width = sidebarEl?.getBoundingClientRect().width ?? 0;
      if (window.innerWidth >= 1024) {
        if (width > 120) layout.toggleSidebar?.();
      } else {
        const mask = document.querySelector("[data-sidebar-mask]");
        if (mask && width > 120) layout.toggleSidebar?.();
      }
    };
    const unsub = list.subscribe(() => {
      const byId = list.getSnapshot().byId;
      let justStartedRunning = false;
      for (const [sid, row] of Object.entries(byId)) {
        const nowRunning = Boolean(row?.running);
        const wasRunning = prevRunning.get(sid) ?? false;
        if (nowRunning && !wasRunning) {
          justStartedRunning = true;
        }
        prevRunning.set(sid, nowRunning);
      }
      if (justStartedRunning) {
        collapseSidebarIfExpanded();
      }
    });
    s.effect(() => unsub, "llms-harness-ui: collapse sidebar on message send");
  });
  ctx.inject(["workspaces", "uiWorkspace", "sessions"], (s) => {
    workspacesRef = s.workspaces;
    uiWorkspaceRef = s.uiWorkspace;
    const wsSvc = s.workspaces;
    const uiWs = s.uiWorkspace;
    const sessList = s.sessions?.list;
    if (!wsSvc || !uiWs) return;
    const origStartSession = uiWs.startSession?.bind(uiWs);
    if (origStartSession) {
      uiWs.startSession = (workspaceId, options) => {
        if (workspaceId === void 0 && casualWorkspaceId) {
          return origStartSession(casualWorkspaceId, {
            agentPreset: "minimal",
            ...options ?? {}
          });
        }
        return origStartSession(workspaceId, options);
      };
    }
    let ensureInFlight = false;
    let startupTimer = null;
    const selectNoWorkspaceOnStartup = (wsId) => {
      if (didSelectNoWorkspaceOnStartup) return;
      const sessPhase = sessList?.getSnapshot().phase;
      if (sessPhase && sessPhase !== "ready") return;
      didSelectNoWorkspaceOnStartup = true;
      startupTimer = setTimeout(() => {
        startupTimer = null;
        if (uiWs.openWorkspace) {
          void uiWs.openWorkspace(wsId, void 0, { agentPreset: "minimal" }).catch(() => {
          });
        } else {
          origStartSession?.(wsId, { agentPreset: "minimal" });
        }
      }, 60);
    };
    const syncNoWorkspace = async () => {
      const snap = wsSvc.list?.getSnapshot();
      if (!snap || snap.phase && snap.phase !== "ready") return;
      const items = snap.items ?? [];
      const targetPath = engineStateStore.getSnapshot().casualWorkspacePath ?? inferCasualPathFallback(items);
      if (!targetPath) return;
      const normTarget = normalizePath(targetPath);
      if (casualWorkspacePath !== normTarget) {
        casualWorkspacePath = normTarget;
        notifyCasual();
      }
      const existing = items.find((w) => normalizePath(w.path ?? w.cwd) === normTarget);
      if (existing) {
        const id = existing.workspaceId ?? existing.id;
        if (id) {
          if (casualWorkspaceId !== id) {
            casualWorkspaceId = id;
            notifyCasual();
          }
          selectNoWorkspaceOnStartup(id);
        }
        if (ensureInFlight || !id) return;
        ensureInFlight = true;
        try {
          const title = existing.displayTitle ?? existing.title;
          if (title !== NO_WORKSPACE_TITLE && wsSvc.rename) {
            await wsSvc.rename(id, NO_WORKSPACE_TITLE).catch(() => {
            });
          }
          const firstId = items[0]?.workspaceId ?? items[0]?.id;
          if (firstId && firstId !== id && wsSvc.insertBefore) {
            await wsSvc.insertBefore(id, firstId).catch(() => {
            });
          }
        } finally {
          ensureInFlight = false;
        }
        return;
      }
      if (ensureInFlight || !wsSvc.create) return;
      ensureInFlight = true;
      try {
        const parentDir = normTarget.slice(0, normTarget.lastIndexOf("/"));
        if (parentDir && uiWs.createDirectory) {
          await uiWs.createDirectory(parentDir, NO_WORKSPACE_TITLE).catch(() => {
          });
        }
        const created = await wsSvc.create({ path: targetPath });
        const id = created.workspaceId ?? created.id;
        if (id) {
          casualWorkspaceId = id;
          notifyCasual();
          if ((created.displayTitle ?? created.title) !== NO_WORKSPACE_TITLE && wsSvc.rename) {
            await wsSvc.rename(id, NO_WORKSPACE_TITLE).catch(() => {
            });
          }
          const firstId = wsSvc.list?.getSnapshot().items?.[0]?.workspaceId;
          if (firstId && firstId !== id && wsSvc.insertBefore) {
            await wsSvc.insertBefore(id, firstId).catch(() => {
            });
          }
          selectNoWorkspaceOnStartup(id);
        }
      } catch (err) {
        console.warn("[llms-harness] Failed to register No Workspace:", err);
      } finally {
        ensureInFlight = false;
      }
    };
    const unsubEng = engineStateStore.subscribe(() => {
      void syncNoWorkspace();
    });
    const unsubWs = wsSvc.list?.subscribe?.(() => {
      void syncNoWorkspace();
    });
    const unsubSess = sessList?.subscribe?.(() => {
      if (casualWorkspaceId) selectNoWorkspaceOnStartup(casualWorkspaceId);
    });
    void syncNoWorkspace();
    s.effect(() => () => {
      if (startupTimer) clearTimeout(startupTimer);
      unsubEng();
      unsubWs?.();
      unsubSess?.();
      if (origStartSession) {
        uiWs.startSession = origStartSession;
      }
    }, "llms-harness-ui: No Workspace registration & startup default");
  });
  ctx.inject(["remote", "remote.agentPresets"], (s) => {
    remoteAgentPresetsRef = s.remote?.agentPresets;
  });
  ctx.inject(["remote", "remote.session"], (s) => {
    remoteSessionRef = s.remote?.session;
  });
  let preferredMode = loadSavedMode(SAVED_MODE_KEY, "standard");
  let lastNonGemmaMode = loadSavedMode(SAVED_NON_GEMMA_MODE_KEY, "standard");
  const sessionModeOverrides = /* @__PURE__ */ new Map();
  const modeListeners = /* @__PURE__ */ new Set();
  const notifyMode = () => {
    for (const fn of modeListeners) fn();
  };
  ctx.inject(["slots", "modelDirectories", "sessions"], (scope) => {
    const models = scope.modelDirectories;
    const sessions = scope.sessions;
    const startNewChatWithModel = async (currentSessionId, opts) => {
      try {
        const summary = sessions.list?.getSnapshot().byId[currentSessionId];
        const targetIsGemma = isGemmaModel(opts.modelId);
        const targetMode = targetIsGemma ? "minimal" : opts.leavingGemma ? lastNonGemmaMode : opts.currentMode;
        preferredMode = targetMode;
        saveMode(SAVED_MODE_KEY, targetMode);
        if (!targetIsGemma) {
          lastNonGemmaMode = targetMode;
          saveMode(SAVED_NON_GEMMA_MODE_KEY, targetMode);
        }
        notifyMode();
        const wsId = findWorkspaceIdForSession(
          workspacesRef,
          currentSessionId,
          summary?.cwd
        );
        let newSessionId;
        if (sessions.create) {
          const created = await sessions.create({
            ...wsId ? { workspaceId: wsId } : summary?.cwd ? { cwd: summary.cwd } : {},
            agentPreset: targetMode
          });
          newSessionId = extractSessionId(created);
        }
        if (!newSessionId && wsId && uiWorkspaceRef?.connectWorkspace) {
          newSessionId = await uiWorkspaceRef.connectWorkspace(wsId, { agentPreset: targetMode });
        }
        if (!newSessionId) {
          console.error("[llms-harness] Failed to create new session for model switch");
          return;
        }
        setActiveModelTheme(opts.modelId);
        uiWorkspaceRef?.openSession(newSessionId);
        void harnessBridge.load(opts.modelId);
        const selectionPayload = {
          provider: opts.provider,
          model: opts.modelId,
          ...opts.defaultEffort !== void 0 ? { reasoningEffort: opts.defaultEffort } : {}
        };
        const applySessionSetup = async () => {
          if (remoteAgentPresetsRef) {
            await remoteAgentPresetsRef.select(newSessionId, targetMode).catch(() => {
            });
          }
          const targetDir = models.directoryFor(newSessionId);
          await targetDir.load().catch(() => {
          });
          const selRes = await targetDir.select(selectionPayload);
          if (selRes && !selRes.ok) {
            throw new Error(selRes.error?.message ?? "Model selection failed");
          }
        };
        try {
          if (sessions.using) {
            await sessions.using(newSessionId, { source: "llmsSwitch" }, async (ref) => {
              await ref.ready;
              await applySessionSetup();
            });
          } else {
            await applySessionSetup();
          }
        } catch {
          setTimeout(() => {
            void applySessionSetup().catch(() => {
            });
          }, 250);
        }
        notifyMode();
        focusComposerInput();
      } catch (err) {
        console.error("[llms-harness] startNewChatWithModel failed:", err);
      }
    };
    const executeRetryForSession = async (sessionId) => {
      try {
        const dir = models.directoryFor(sessionId);
        const currentSel = dir.store.getSnapshot().current;
        const activeEntry = resolveModelEntry(currentSel?.model);
        const eng = engineStateStore.getSnapshot();
        const engineReady = !eng.port1234Error && eng.status === "ready" && Boolean(eng.routerName) && (!activeEntry || eng.routerName === activeEntry.routerName);
        if (!engineReady) {
          pulseNoModelNotice(sessionId);
          return;
        }
        const inspection = await harnessBridge.inspectRetry(sessionId);
        if (!inspection.canRetry || inspection.userContent.length === 0) return;
        const runRetry = async () => {
          const remoteSession = remoteSessionRef;
          const oldBinding = sessions.binding?.(sessionId);
          const parts = await resolvePromptParts(inspection.userContent, oldBinding?.session);
          if (parts.length === 0) return;
          await oldBinding?.session.cancel?.().catch(() => {
          });
          await remoteSession?.cancel({ sessionId }).catch(() => {
          });
          let nextSessionId;
          if (inspection.prevTurnEndSeq >= 0 && sessions.fork) {
            const forked = await sessions.fork({
              sessionId,
              atSeq: inspection.prevTurnEndSeq,
              allowMigration: true
            });
            nextSessionId = extractSessionId(forked);
          } else if (sessions.create) {
            const summary = sessions.list?.getSnapshot().byId[sessionId];
            const wsId = findWorkspaceIdForSession(
              workspacesRef,
              sessionId,
              inspection.cwd ?? summary?.cwd
            );
            const preset = inspection.agentPreset ?? (typeof summary?.projectionValues?.agentPreset === "string" ? summary.projectionValues.agentPreset : void 0);
            const created = await sessions.create({
              ...wsId ? { workspaceId: wsId } : inspection.cwd ?? summary?.cwd ? { cwd: inspection.cwd ?? summary?.cwd } : {},
              ...preset ? { agentPreset: preset } : {}
            });
            nextSessionId = extractSessionId(created);
          }
          if (!nextSessionId) {
            console.error("[llms-harness] Retry could not create replacement session");
            return;
          }
          uiWorkspaceRef?.openSession(nextSessionId);
          const finalizeAndPrompt = async (sessionFace) => {
            if (inspection.prevTurnEndSeq < 0 && inspection.title) {
              if (sessionFace?.rename) {
                await sessionFace.rename(inspection.title).catch(() => {
                });
              } else if (remoteSession?.rename) {
                await remoteSession.rename({ sessionId: nextSessionId, title: inspection.title }).catch(() => {
                });
              }
            }
            if (currentSel) {
              try {
                const nextDir = models.directoryFor(nextSessionId);
                await nextDir.load().catch(() => {
                });
                await nextDir.select(currentSel);
              } catch {
              }
            }
            await uiWorkspaceRef?.archiveSession(sessionId, { stopActivity: true }).catch(() => {
            });
            if (sessionFace?.prompt) {
              const res = await sessionFace.prompt(parts, "queue");
              if (!res.ok) {
                console.error("[llms-harness] Retry prompt rejected:", res.error);
              }
            } else if (remoteSession) {
              const res = await remoteSession.prompt({
                requestId: makeUuid(),
                sessionId: nextSessionId,
                mode: "queue",
                content: parts,
                clientTimeZone: resolveTimeZone()
              });
              if (!res.ok) {
                console.error("[llms-harness] Retry remote prompt rejected:", res.error);
              }
            }
          };
          if (sessions.using) {
            await sessions.using(nextSessionId, { source: "llmsRetry" }, async (ref) => {
              const binding = await ref.ready;
              await finalizeAndPrompt(binding?.session);
            });
          } else {
            await finalizeAndPrompt(sessions.binding?.(nextSessionId)?.session);
          }
        };
        if (inspection.mutatingToolCalls.length > 0) {
          openRetryConfirm({
            sessionId,
            inspection,
            onConfirm: runRetry
          });
          return;
        }
        await runRetry();
      } catch (err) {
        console.error("[llms-harness] Retry failed:", err);
      }
    };
    scope.slots.inject("conversation.input.overlay", () => scope.slots.register({
      name: "conversation.input.overlay",
      id: "llms-no-model-guard",
      inject: (sessionId) => ({
        sessionId,
        directory: models.directoryFor(sessionId).store
      })
    }, NoModelGuard));
    scope.slots.inject("conversation.input.model", () => scope.slots.register({
      name: "conversation.input.model",
      priority: MODEL_SEAT_PRIORITY,
      inject: (sessionId) => {
        const directory = models.directoryFor(sessionId);
        const available = sessions.subagentAddress(sessionId) === void 0;
        let cachedSnap = {
          current: preferredMode,
          locked: false
        };
        const computeModeSnapshot = () => {
          const summary = sessions.list?.getSnapshot().byId[sessionId];
          const sessionPreset = summary?.projectionValues?.agentPreset;
          const isBlank = summary?.blank !== false;
          const override = isBlank ? sessionModeOverrides.get(sessionId) : void 0;
          const current = override ?? normalizeModeId(sessionPreset, preferredMode);
          const locked = !isBlank;
          if (cachedSnap.current !== current || cachedSnap.locked !== locked) {
            cachedSnap = { current, locked };
          }
          return cachedSnap;
        };
        const presetState = {
          subscribe: (fn) => {
            modeListeners.add(fn);
            const unsubList = sessions.list ? sessions.list.subscribe(fn) : () => {
            };
            return () => {
              modeListeners.delete(fn);
              unsubList();
            };
          },
          getSnapshot: computeModeSnapshot
        };
        const selectPreset = async (presetId, opts) => {
          preferredMode = presetId;
          sessionModeOverrides.set(sessionId, presetId);
          saveMode(SAVED_MODE_KEY, presetId);
          if (opts?.rememberNonGemma !== false) {
            lastNonGemmaMode = presetId;
            saveMode(SAVED_NON_GEMMA_MODE_KEY, presetId);
          }
          notifyMode();
          const remotePresets = remoteAgentPresetsRef ?? scope.remote?.agentPresets ?? ctx.remote?.agentPresets;
          const summary = sessions.list?.getSnapshot().byId[sessionId];
          if (remotePresets && (!summary || summary.blank !== false)) {
            try {
              const res = await remotePresets.select(sessionId, presetId);
              if (!res.ok) {
                sessionModeOverrides.delete(sessionId);
                notifyMode();
                const reason = res.error?.details?.reason ?? res.error?.message ?? "Could not switch mode";
                return { ok: false, error: reason };
              }
            } catch (err) {
              sessionModeOverrides.delete(sessionId);
              notifyMode();
              return { ok: false, error: err instanceof Error ? err.message : String(err) };
            }
          }
          notifyMode();
          return { ok: true };
        };
        const computeIsCasual = () => {
          const summary = sessions.list?.getSnapshot().byId[sessionId];
          if (casualWorkspacePath && summary?.cwd && normalizePath(summary.cwd) === casualWorkspacePath) {
            return true;
          }
          if (casualWorkspaceId) {
            const wsItems = workspacesRef?.list?.getSnapshot().items ?? [];
            const casualWs = wsItems.find((w) => (w.workspaceId ?? w.id) === casualWorkspaceId);
            if (casualWs?.sessionIds?.includes(sessionId)) return true;
            if (casualWs?.sessions?.some((s) => (s.sessionId ?? s.id) === sessionId)) return true;
          }
          return false;
        };
        const casualState = {
          subscribe: (fn) => {
            casualListeners.add(fn);
            const unsubList = sessions.list ? sessions.list.subscribe(fn) : () => {
            };
            const unsubWs = workspacesRef?.list?.subscribe ? workspacesRef.list.subscribe(fn) : () => {
            };
            return () => {
              casualListeners.delete(fn);
              unsubList();
              unsubWs();
            };
          },
          getSnapshot: computeIsCasual
        };
        const getSessionTokens = () => {
          const proj = sessions.projectionValues?.(sessionId);
          const summary = sessions.list?.getSnapshot().byId[sessionId];
          const pressure = proj?.contextPressure ?? summary?.projectionValues?.contextPressure;
          return pressure?.projectedTokens ?? pressure?.pressureTokens ?? 0;
        };
        return {
          sessionId,
          available,
          directory: directory.store,
          load: () => {
            if (available) directory.load().catch(() => {
            });
          },
          select: (selection) => available ? directory.select(selection) : Promise.resolve(void 0),
          presetState,
          casualState,
          selectPreset,
          getLastNonGemmaMode: () => lastNonGemmaMode,
          getSessionTokens,
          startNewChatWithModel: (opts) => startNewChatWithModel(sessionId, opts)
        };
      }
    }, CompactModelSelector));
    const makeRunningStore = (sessionId) => ({
      subscribe: (fn) => sessions.list ? sessions.list.subscribe(fn) : () => {
      },
      getSnapshot: () => Boolean(sessions.list?.getSnapshot().byId[sessionId]?.running)
    });
    scope.slots.inject("conversation.chat.assistant-actions", () => scope.slots.register({
      name: "conversation.chat.assistant-actions",
      id: "llms-retry-assistant-action",
      inject: (sessionId) => ({
        sessionId,
        runningState: makeRunningStore(sessionId),
        onRetry: () => executeRetryForSession(sessionId)
      })
    }, AssistantRetryAction));
    scope.slots.inject("conversation.chat.turnTail", () => scope.slots.register({
      name: "conversation.chat.turnTail",
      id: "llms-retry-failed-turn-action",
      inject: (sessionId) => ({
        sessionId,
        runningState: makeRunningStore(sessionId),
        onRetry: () => executeRetryForSession(sessionId)
      })
    }, FailedTurnRetryAction));
    scope.slots.inject("conversation.chat.turnTail", () => scope.slots.register({
      name: "conversation.chat.turnTail",
      id: "llms-turn-memory-badge",
      inject: (sessionId) => ({
        sessionId,
        runningState: makeRunningStore(sessionId)
      })
    }, TurnMemoryBadge));
  });
  for (const toolKey of [
    "vault_search",
    "vault_read",
    "vault_write",
    "schedule",
    "discord_send",
    "run_gpu_job",
    "visual_check",
    "record_rollout",
    "render_plot_preview"
  ]) {
    ctx.slots.inject("tool.call.toolview", () => ctx.slots.register({
      name: "tool.call.toolview",
      key: toolKey
    }, VaultToolRow));
  }
  ctx.slots.inject("sidebar.footer.action", () => ctx.slots.register({
    name: "sidebar.footer.action",
    id: "llms-discord-toggle-sidebar",
    order: 10,
    label: () => "Discord"
  }, SidebarDiscordToggle));
  ctx.slots.inject("conversation.session.header.utilities", () => ctx.slots.register({
    name: "conversation.session.header.utilities",
    id: "llms-discord-toggle-header",
    order: 10,
    label: () => "Discord"
  }, HeaderDiscordToggle));
  ctx.slots.inject("main", () => ctx.slots.register({
    name: "main",
    key: VAULT_PANEL_ID
  }, VaultScheduleMainPanel));
  ctx.slots.inject("sidebar.panellist", () => ctx.slots.register({
    name: "sidebar.panellist",
    id: VAULT_PANEL_ID,
    order: 5,
    label: () => "Vault & Schedule"
  }, VaultSidebarIcon));
  ctx.slots.inject("settings.section", () => {
    const d1 = ctx.slots.register({
      name: "settings.section",
      id: "llms-system-prompts",
      order: 25,
      label: () => "System Prompts"
    }, SystemPromptsSettingsTab);
    const d2 = ctx.slots.register({
      name: "settings.section",
      id: "llms-tool-definitions",
      order: 26,
      label: () => "Tool Definitions"
    }, ToolDefinitionsSettingsTab);
    const d3 = ctx.slots.register({
      name: "settings.section",
      id: "llms-discord",
      order: 27,
      label: () => "Discord"
    }, DiscordSettingsTab);
    return () => {
      d1();
      d2();
      d3();
    };
  });
  ctx.slots.inject("settings.section.icon", () => {
    const i1 = ctx.slots.register({ name: "settings.section.icon", id: "llms-system-prompts" }, PromptTabIcon);
    const i2 = ctx.slots.register({ name: "settings.section.icon", id: "llms-tool-definitions" }, ToolsTabIcon);
    const i3 = ctx.slots.register({ name: "settings.section.icon", id: "llms-discord" }, DiscordTabIcon);
    return () => {
      i1();
      i2();
      i3();
    };
  });
}

    return module.exports;
  }
});
