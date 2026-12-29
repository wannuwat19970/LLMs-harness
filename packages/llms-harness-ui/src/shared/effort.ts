/**
 * Per-request Effort -> llama-server reasoning parameters (B1).
 * Shared module (no Node built-ins, no React).
 */
import type { EffortLevel } from './types.ts'
import { resolveModelEntry, type ModelRegistryEntry } from './model-registry.ts'

export const EFFORT_BUDGETS: {
  moe: Record<EffortLevel, number>
  dense: Record<EffortLevel, number>
} = {
  moe: {
    off: 0,
    low: 1024,
    medium: 4096,
    high: 16384,
  },
  dense: {
    off: 0,
    low: 1024,
    medium: 2560,
    high: 6144,
  },
}

/**
 * Normalize incoming DSH/OpenAI reasoning_effort string or null/undefined to EffortLevel.
 * Per B1.3, absent / null / "none" / "off" map to 'off'.
 */
export function normalizeEffort(raw: unknown): EffortLevel {
  if (raw === null || raw === undefined) return 'off'
  if (typeof raw !== 'string') return 'off'
  const v = raw.trim().toLowerCase()
  if (v === '' || v === 'off' || v === 'none' || v === 'disabled' || v === '0') return 'off'
  if (v === 'low' || v === 'minimal') return 'low'
  if (v === 'medium' || v === 'mid' || v === 'normal') return 'medium'
  if (v === 'high' || v === 'xhigh' || v === 'max') return 'high'
  return 'off'
}

export function budgetForEffort(entry: Pick<ModelRegistryEntry, 'isMoe'> | undefined, effort: EffortLevel): number {
  const table = entry?.isMoe === false ? EFFORT_BUDGETS.dense : EFFORT_BUDGETS.moe
  return table[effort]
}

export interface EffortPatchResult {
  effort: EffortLevel
  budget: number | null
  chatTemplateKwargs: Record<string, unknown>
  /** Set on request body when budgetSupported=true; undefined when omitted */
  reasoningBudgetTokens?: number
  reasoningBudgetMessage?: string
  /** Set only for templates that accept it (e.g. Qwen4: low | high | xhigh; Qwen3.8: low | medium | xhigh); undefined -> delete field */
  reasoningEffortWire?: 'low' | 'medium' | 'high' | 'xhigh'
}

/**
 * Compute per-request llama-server reasoning fields for a given model + effort level.
 *
 * - Build 12359 honors `reasoning_budget_tokens` + `chat_template_kwargs: { enable_thinking }`.
 * - Qwen4's Jinja template accepts `'low' | 'high' | 'xhigh' | 'off'` (rejects `'medium'`),
 *   so we map `low -> 'low'`, `medium -> 'high'`, `high -> 'xhigh'`.
 * - Qwen3.8's Jinja template rejects `'high'` (only accepts `'low' | 'medium' | 'xhigh'`),
 *   so we translate `'high' -> 'xhigh'` for Qwen3.8 and strip `reasoning_effort` for Gemma4.
 */
export function mapEffortToRequestPatch(
  modelIdOrName: string,
  rawEffort: unknown,
  opts: {
    budgetSupported?: boolean
    reasoningBudgetMessage?: string
    existingChatTemplateKwargs?: Record<string, unknown>
    architecture?: string
    isMoe?: boolean
  } = {},
): EffortPatchResult {
  const entry = resolveModelEntry(modelIdOrName)
  const effort = normalizeEffort(rawEffort)
  const budgetSupported = opts.budgetSupported ?? true
  const toggleVar = entry?.thinkingToggleVar ?? 'enable_thinking'
  const baseKwargs = { ...(opts.existingChatTemplateKwargs ?? {}) }

  if (effort === 'off') {
    return {
      effort,
      budget: 0,
      chatTemplateKwargs: {
        ...baseKwargs,
        [toggleVar]: false,
      },
      ...(budgetSupported ? { reasoningBudgetTokens: 0 } : {}),
    }
  }

  const resolvedIsMoe = typeof opts.isMoe === 'boolean' ? opts.isMoe : entry?.isMoe
  const budget = budgetForEffort(
    resolvedIsMoe !== undefined ? { isMoe: resolvedIsMoe } : entry,
    effort,
  )

  // Drive Jinja reasoning_effort mapping from live GGUF architecture first, fallback to MODEL_REGISTRY
  const arch = (opts.architecture ?? entry?.architecture ?? '').trim().toLowerCase()
  let reasoningEffortWire: 'low' | 'medium' | 'high' | 'xhigh' | undefined
  if (arch === 'qwen4exp') {
    const qwen4Map: Record<'low' | 'medium' | 'high', 'low' | 'high' | 'xhigh'> = {
      low: 'low',
      medium: 'high',
      high: 'xhigh',
    }
    reasoningEffortWire = qwen4Map[effort]
  } else if (arch === 'qwen35' || arch === 'qwen3') {
    const qwen35Map: Record<'low' | 'medium' | 'high', 'low' | 'medium' | 'xhigh'> = {
      low: 'low',
      medium: 'medium',
      high: 'xhigh',
    }
    reasoningEffortWire = qwen35Map[effort]
  } else if (arch === 'gemma4') {
    reasoningEffortWire = undefined
  } else if (entry?.templateSupportsReasoningEffort) {
    reasoningEffortWire = entry.templateReasoningEffortMap?.[effort] ?? (effort === 'high' ? 'xhigh' : effort)
  }

  return {
    effort,
    budget: budgetSupported ? budget : null,
    chatTemplateKwargs: {
      ...baseKwargs,
      [toggleVar]: true,
    },
    ...(budgetSupported ? { reasoningBudgetTokens: budget } : {}),
    ...(budgetSupported && opts.reasoningBudgetMessage?.trim()
      ? { reasoningBudgetMessage: opts.reasoningBudgetMessage.trim() }
      : {}),
    ...(reasoningEffortWire ? { reasoningEffortWire } : {}),
  }
}

/**
 * Apply the mapped effort patch onto a mutable OpenAI chat/completions request body.
 */
export function applyEffortToRequestBody(
  body: Record<string, unknown>,
  modelIdOrName: string,
  opts: {
    budgetSupported?: boolean
    reasoningBudgetMessage?: string
    architecture?: string
    isMoe?: boolean
  } = {},
): EffortPatchResult {
  const existingKwargs =
    typeof body.chat_template_kwargs === 'object' &&
    body.chat_template_kwargs !== null &&
    !Array.isArray(body.chat_template_kwargs)
      ? (body.chat_template_kwargs as Record<string, unknown>)
      : undefined

  const patch = mapEffortToRequestPatch(modelIdOrName, body.reasoning_effort, {
    budgetSupported: opts.budgetSupported,
    reasoningBudgetMessage: opts.reasoningBudgetMessage,
    existingChatTemplateKwargs: existingKwargs,
    architecture: opts.architecture,
    isMoe: opts.isMoe,
  })

  body.chat_template_kwargs = patch.chatTemplateKwargs

  if (patch.reasoningBudgetTokens !== undefined) {
    body.reasoning_budget_tokens = patch.reasoningBudgetTokens
  } else {
    delete body.reasoning_budget_tokens
  }

  if (patch.reasoningBudgetMessage !== undefined) {
    body.reasoning_budget_message = patch.reasoningBudgetMessage
  } else {
    delete body.reasoning_budget_message
  }

  if (patch.reasoningEffortWire !== undefined) {
    body.reasoning_effort = patch.reasoningEffortWire
  } else {
    delete body.reasoning_effort
  }

  return patch
}
