/**
 * Mid-chat model switch fit check and re-read time estimator (B5).
 * Shared module (no Node built-ins, no React).
 */
import type { DshModelId } from './types.ts'
import { resolveModelEntry } from './model-registry.ts'

/**
 * Default prefill speeds (tokens/sec), measured on RTX 5060 8GB + i5-14400F:
 * - Qwen3.6-35B-A3B: 374 t/s (measured at ~42K in M8)
 * - Gemma4-26B-A4B: 945 t/s (PROJECT_CONTEXT §6; 898 t/s measured at ~42K in M8)
 * - Qwen3.8-27B: 182 t/s (measured at ~42K in M8)
 */
export const DEFAULT_PREFILL_TPS: Record<DshModelId, number> = {
  '1': 374,
  '2': 945,
  '3': 182,
}

export interface SwitchFitInput {
  /** Current chat tokens (from DSH contextPressure/projectedTokens or last telemetry) */
  tokens: number
  /** Target DSH model id ("1" | "2" | "3") or slug/name */
  targetModel: string
  /** Target model's active context window (from config) */
  targetCtx?: number
  /** Target model's maxTokens (defaults to registry §5.6) */
  targetMaxTokens?: number
  /** Rolling measured prefill t/s, if available */
  measuredPrefillTps?: number
  /** Measured model load time in seconds, if known */
  measuredLoadSeconds?: number
  /** True if the target model is already loaded in llama-server */
  isTargetLoaded: boolean
}

export interface SwitchFitResult {
  fits: boolean
  tokens: number
  outputReserve: number
  targetCtx: number
  targetShortName: string
  prefillTps: number
  rereadSeconds: number
  totalSeconds: number
  includesUnknownLoadTime: boolean
  /** Exact §8 formatted strings */
  formattedTokens: string
  formattedTime: string
  fitFailMessage?: string
}

export function formatTokenCountK(tokens: number): string {
  const safe = Math.max(0, Math.round(tokens))
  if (safe < 1000) return String(safe)
  const k = safe / 1000
  return k >= 10 ? `${Math.round(k)}K` : `${(Math.round(k * 10) / 10).toFixed(1)}K`
}

export function formatCtxK(ctx: number): string {
  return `${Math.round(ctx / 1024)}K`
}

export function formatFriendlyDuration(seconds: number, plusUnknownLoadTime = false): string {
  const s = Math.max(0, Math.round(seconds))
  let base: string
  if (s < 5) {
    base = '<5s'
  } else if (s < 90) {
    base = `${s}s`
  } else {
    const mins = Math.round(s / 60)
    base = `${Math.max(1, mins)} min`
  }
  return plusUnknownLoadTime ? `${base} + load time` : base
}

/**
 * Evaluate whether a chat of `tokens` fits into the target model and estimate re-read + load time.
 * Per B5.4: `tokens + outputReserve > targetCtx` -> disable Continue (`outputReserve = min(maxTokens, 16384)`).
 */
export function evaluateSwitchFit(input: SwitchFitInput): SwitchFitResult {
  const entry = resolveModelEntry(input.targetModel)
  const targetShortName = entry?.shortName ?? input.targetModel
  const targetCtx = input.targetCtx ?? entry?.contextWindow ?? 65536
  const rawMaxTokens = input.targetMaxTokens ?? entry?.maxTokens ?? 16384
  const outputReserve = Math.min(rawMaxTokens, 16384)
  const tokens = Math.max(0, Math.round(input.tokens))

  const fits = tokens + outputReserve <= targetCtx

  const fallbackTps = entry ? DEFAULT_PREFILL_TPS[entry.dshModelId] : 200
  const prefillTps =
    typeof input.measuredPrefillTps === 'number' &&
    Number.isFinite(input.measuredPrefillTps) &&
    input.measuredPrefillTps > 0
      ? input.measuredPrefillTps
      : fallbackTps

  const rereadSeconds = tokens / prefillTps
  const hasKnownLoadTime =
    !input.isTargetLoaded &&
    typeof input.measuredLoadSeconds === 'number' &&
    Number.isFinite(input.measuredLoadSeconds) &&
    input.measuredLoadSeconds > 0
  const includesUnknownLoadTime = !input.isTargetLoaded && !hasKnownLoadTime
  const totalSeconds = rereadSeconds + (hasKnownLoadTime ? (input.measuredLoadSeconds ?? 0) : 0)

  const formattedTokens = formatTokenCountK(tokens)
  const formattedTime = formatFriendlyDuration(totalSeconds, includesUnknownLoadTime)
  const fitFailMessage = fits
    ? undefined
    : `Too large for ${targetShortName} (${formatCtxK(targetCtx)})`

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
    fitFailMessage,
  }
}
