/**
 * Pure LocalModelConfig -> llama-server CLI args & router-preset.ini generator (E2, §5.4).
 *
 * Also validates shell-parsed `llamaArgsOverride`, rejecting forbidden router/bind flags
 * (`--host`, `--port`, `--models-*`).
 */
import type { LocalModelConfig } from '../shared/types.ts'

export interface BuildArgsOptions {
  /** Absolute path to generated custom Jinja template file, if cfg.chatTemplate is non-empty */
  chatTemplateFile?: string
}

const FORBIDDEN_FLAGS = new Set([
  '--host',
  '--port',
  '-h', // help / avoid ambiguity
])

function isForbiddenFlag(token: string): boolean {
  const flag = token.includes('=') ? token.slice(0, token.indexOf('=')) : token
  if (FORBIDDEN_FLAGS.has(flag)) return true
  if (flag.startsWith('--models-') || flag === '--no-models-autoload') return true
  return false
}

/**
 * Shell-style tokenizer supporting single quotes, double quotes, and backslash escapes.
 * Throws if quotes are unclosed or if any forbidden router/bind flag is present.
 */
export function parseAndValidateOverrideArgs(raw: string): string[] {
  const tokens: string[] = []
  let current = ''
  let quote: "'" | '"' | null = null
  let escaped = false
  let hasToken = false

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]
    if (escaped) {
      current += ch
      escaped = false
      hasToken = true
      continue
    }
    if (ch === '\\' && quote !== "'") {
      escaped = true
      hasToken = true
      continue
    }
    if (quote !== null) {
      if (ch === quote) {
        quote = null
      } else {
        current += ch
      }
      continue
    }
    if (ch === "'" || ch === '"') {
      quote = ch
      hasToken = true
      continue
    }
    if (/\s/.test(ch)) {
      if (hasToken) {
        tokens.push(current)
        current = ''
        hasToken = false
      }
      continue
    }
    current += ch
    hasToken = true
  }

  if (escaped) current += '\\'
  if (quote !== null) {
    throw new Error('Unclosed quote in llama.cpp arguments override')
  }
  if (hasToken) tokens.push(current)

  for (const tok of tokens) {
    if (isForbiddenFlag(tok)) {
      throw new Error(`Flag "${tok}" is not allowed in llama.cpp arguments override`)
    }
  }

  return tokens
}

/**
 * Pure LocalModelConfig -> llama-server CLI argument list (§5.2 & §5.4).
 *
 * For default §5.2 configs, emits the exact hardware-tested flag set.
 */
export function buildArgs(cfg: LocalModelConfig, opts: BuildArgsOptions = {}): string[] {
  const args: string[] = []

  if (cfg.ggufPath.trim()) {
    args.push('-m', cfg.ggufPath.trim())
  }

  args.push('-c', String(cfg.contextLength))
  if (cfg.autoFit) {
    // llama.cpp --fit aborts if -ngl, --n-cpu-moe, or -ot are explicitly set
    args.push('--fit', 'on')
  } else {
    const ngl = cfg.maxLayers > 0 && cfg.gpuOffloadLayers >= cfg.maxLayers ? 99 : cfg.gpuOffloadLayers
    args.push('-ngl', String(ngl))

    if (cfg.isMoe && cfg.moeCpuLayers > 0) {
      args.push('--n-cpu-moe', String(cfg.moeCpuLayers))
    }
  }

  if (!cfg.offloadKvCacheToGpu) {
    args.push('--no-kv-offload')
  }

  args.push('-fa', cfg.flashAttention ? 'on' : 'off')

  if (cfg.kCacheQuantEnabled) {
    args.push('-ctk', cfg.kCacheQuant.toLowerCase())
  }
  if (cfg.vCacheQuantEnabled) {
    args.push('-ctv', cfg.vCacheQuant.toLowerCase())
  }

  args.push('-t', String(cfg.cpuThreads))
  args.push('-tb', String(cfg.cpuThreadsBatch))
  args.push('-b', String(cfg.evalBatchSize))
  args.push('-ub', String(cfg.physicalBatchSize))
  args.push('-np', String(cfg.maxConcurrentPredictions))

  if (cfg.unifiedKvCache) {
    args.push('--kv-unified')
  }

  // 32 is llama-server build 12359's built-in default; emit explicitly only when customized
  if (cfg.contextCheckpoints !== 32) {
    args.push('--ctx-checkpoints', String(cfg.contextCheckpoints))
  }

  if (cfg.ropeFreqBaseEnabled) {
    args.push('--rope-freq-base', String(cfg.ropeFreqBase))
  }
  if (cfg.ropeFreqScaleEnabled) {
    args.push('--rope-freq-scale', String(cfg.ropeFreqScale))
  }

  // Build 12359 replaced --no-mmap with --load-mode none (D3) and added --lazy-mode for PLE/Engram SSD reads
  if (!cfg.tryMmap) {
    args.push('--load-mode', 'none')
  } else if (cfg.onDemandTensorLoading === 'Enabled') {
    args.push('--load-mode', 'mmap', '--lazy-mode', 'on')
    if (cfg.architecture === 'qwen4exp' && !cfg.autoFit) {
      args.push('-ot', 'per_layer_token_embd=CPU')
    }
  } else if (cfg.onDemandTensorLoading === 'Disabled') {
    args.push('--lazy-mode', 'off')
  }

  if (cfg.seedEnabled) {
    args.push('--seed', String(cfg.seed))
  }

  // Only override active expert count when changed from GGUF default (§5.4)
  if (
    cfg.isMoe &&
    cfg.architecture &&
    cfg.numExperts > 0 &&
    cfg.defaultUsedExperts > 0 &&
    cfg.numExperts !== cfg.defaultUsedExperts
  ) {
    args.push('--override-kv', `${cfg.architecture}.expert_used_count=int:${cfg.numExperts}`)
  }

  if (cfg.reasoningBudgetMessage.trim()) {
    args.push('--reasoning-budget-message', cfg.reasoningBudgetMessage.trim())
  }

  if (cfg.mmprojPath.trim()) {
    args.push('--mmproj', cfg.mmprojPath.trim())
    if (!cfg.mmprojOffload) {
      args.push('--no-mmproj-offload')
    }
  }

  if (cfg.chatTemplate.trim() && opts.chatTemplateFile) {
    args.push('--jinja', '--chat-template-file', opts.chatTemplateFile)
  }

  if (cfg.llamaArgsOverrideEnabled && cfg.llamaArgsOverride.trim()) {
    const extra = parseAndValidateOverrideArgs(cfg.llamaArgsOverride)
    args.push(...extra)
  }

  return args
}

/** Short flag -> canonical long INI key used by llama-server --models-preset */
const SHORT_TO_INI_KEY: Record<string, string> = {
  '-m': 'model',
  '-c': 'ctx-size',
  '-ngl': 'n-gpu-layers',
  '-fa': 'flash-attn',
  '-ctk': 'cache-type-k',
  '-ctv': 'cache-type-v',
  '-t': 'threads',
  '-tb': 'threads-batch',
  '-b': 'batch-size',
  '-ub': 'ubatch-size',
  '-np': 'parallel',
  '-mm': 'mmproj',
  '-s': 'seed',
  '-kvu': 'kv-unified',
  '-nkvo': 'no-kv-offload',
  '-ncmoe': 'n-cpu-moe',
  '-lm': 'load-mode',
  '-lzm': 'lazy-mode',
  '-ot': 'override-tensor',
  '-ctxcp': 'ctx-checkpoints',
}

/** Boolean flags that take no value argument in CLI form */
const BOOLEAN_FLAGS = new Set([
  'no-kv-offload',
  'kv-unified',
  'no-mmproj-offload',
  'jinja',
  'cpu-moe',
  'no-mmap',
  'no-warmup',
  'metrics',
  'slots',
  'cache-prompt',
  'no-cache-prompt',
  'mlock',
  'no-repack',
  'no-op-offload',
  'swa-full',
])

function flagToIniKey(flag: string): string {
  if (flag in SHORT_TO_INI_KEY) return SHORT_TO_INI_KEY[flag]
  if (flag.startsWith('--')) return flag.slice(2)
  if (flag.startsWith('-')) return flag.slice(1)
  return flag
}

/**
 * Convert a single model's CLI args into `[routerName]` INI lines for `llama-server --models-preset`.
 */
export function buildPresetSection(cfg: LocalModelConfig, opts: BuildArgsOptions = {}): string {
  const args = buildArgs(cfg, opts)
  const lines: string[] = [`[${cfg.routerName}]`]

  // Always enable jinja + deepseek reasoning split so reasoning_content and enable_thinking work uniformly
  let hasJinja = false
  let hasReasoningFormat = false

  for (let i = 0; i < args.length; i++) {
    const token = args[i]
    if (!token.startsWith('-')) continue

    const eqIdx = token.indexOf('=')
    if (eqIdx > 0) {
      const key = flagToIniKey(token.slice(0, eqIdx))
      const val = token.slice(eqIdx + 1)
      if (key === 'jinja') hasJinja = true
      if (key === 'reasoning-format') hasReasoningFormat = true
      lines.push(`${key} = ${val}`)
      continue
    }

    const key = flagToIniKey(token)
    if (key === 'jinja') hasJinja = true
    if (key === 'reasoning-format') hasReasoningFormat = true

    if (BOOLEAN_FLAGS.has(key)) {
      lines.push(`${key} = true`)
      continue
    }

    const next = args[i + 1]
    if (next !== undefined && !next.startsWith('-')) {
      lines.push(`${key} = ${next}`)
      i++
    } else {
      lines.push(`${key} = true`)
    }
  }

  if (!hasJinja) lines.push('jinja = true')
  if (!hasReasoningFormat) lines.push('reasoning-format = deepseek')

  return lines.join('\n')
}

/**
 * Generate the full `router-preset.ini` file content for all configured models.
 */
export function buildPresetIni(
  configs: readonly LocalModelConfig[],
  resolveTemplateFile?: (cfg: LocalModelConfig) => string | undefined,
): string {
  const header = [
    '; GENERATED BY llms-harness-ui — DO NOT HAND-EDIT.',
    '; Regenerated automatically from ~/.dsh/llms-harness/models.json.',
    '',
  ].join('\n')

  const sections = configs
    .filter(cfg => cfg.ggufPath.trim().length > 0)
    .map(cfg => buildPresetSection(cfg, { chatTemplateFile: resolveTemplateFile?.(cfg) }))

  return `${header}${sections.join('\n\n')}\n`
}
