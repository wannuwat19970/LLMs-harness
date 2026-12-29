/**
 * Role tool policy (B3 + Phase 2 context pruning):
 * - Qwen3.6 (Planner, id "1"): 14 core planning/inspection/goal/coding tools (drops subagents, workflow, cron schedule, plugin_manager, present, skill, web_search, and background job_* tools).
 * - Gemma4 (Assistant, id "2"): strictly limited to read-only / non-mutating tools.
 * - Qwen3.8 (Builder, id "3"): 17 core coding/shell/job/goal tools (drops subagents, workflow, cron schedule, plugin_manager, present, skill, web_search).
 * Also classifies mutating tools for Retry confirmation (B6.4).
 * Shared module (no Node built-ins, no React).
 */
import { resolveModelEntry } from './model-registry.ts'

/**
 * Curated 14-tool allowlist for Qwen3.6-35B-A3B (Planner, id "1").
 * Cuts ~5,700 tokens of DSH orchestration/meta bloat while keeping codebase inspection,
 * clarifying questions, goals, todo lists, web_fetch, and light file/bash work.
 */
export const PLANNER_ALLOWED_TOOLS: readonly string[] = [
  'read',
  'read_image',
  'glob',
  'grep',
  'working_directory',
  'web_search',
  'web_fetch',
  'vault_search',
  'vault_read',
  'vault_write',
  'ask_user_question',
  'todo_write',
  'create_goal',
  'update_goal',
  'get_goal',
  'edit',
  'write',
  'bash',
  'discord_send',
  'run_gpu_job',
  'visual_check',
  'record_rollout',
  'render_plot_preview',
] as const

/**
 * Curated 19-tool allowlist for Qwen3.8-27B (Builder, id "3", 64K ctx).
 * Cuts ~5,400 tokens of DSH subagent/workflow/scheduler/plugin_manager bloat while
 * keeping full file read/edit/write, search, web search/fetch, vault_search, bash + background jobs, ask, todo, and goals.
 */
export const BUILDER_ALLOWED_TOOLS: readonly string[] = [
  'read',
  'read_image',
  'edit',
  'write',
  'glob',
  'grep',
  'working_directory',
  'web_search',
  'web_fetch',
  'vault_search',
  'bash',
  'job_output',
  'job_kill',
  'job_list',
  'ask_user_question',
  'todo_write',
  'create_goal',
  'update_goal',
  'get_goal',
  'discord_send',
  'run_gpu_job',
  'visual_check',
  'record_rollout',
  'render_plot_preview',
] as const

/**
 * Strict allowlist of DSH + Harness tools for Gemma4 (Assistant, id "2").
 * Read-only for project/system files, plus Local Vault (`vault_search`, `vault_read`, `vault_write`)
 * and `schedule` management (M2 §5.1). Native DSH `schedule_list`/`schedule_view` are removed.
 */
export const GEMMA_READONLY_TOOLS: readonly string[] = [
  'read',
  'read_image',
  'glob',
  'grep',
  'web_search',
  'web_fetch',
  'vault_search',
  'vault_read',
  'vault_write',
  'schedule',
  'ask_user_question',
  'working_directory',
  'present',
  'session_search',
  'session_event_search',
  'session_trace',
  'session_event_trace',
  'session_event_read',
  'get_goal',
  'team_task_list',
  'team_task_get',
  'job_list',
  'job_output',
  'terminal_list',
  'terminal_read',
  'list_agents',
  'list_subagent_models',
  'cordis_inspect_list',
  'cordis_inspect_query',
] as const

/**
 * Workspace-free ("No Workspace") casual chat allowlist.
 * Allows web search/fetch + Local Vault & Schedule tools (filtered per model in casual mode).
 */
export const CASUAL_ALLOWED_TOOLS: readonly string[] = [
  'web_search',
  'web_fetch',
  'vault_search',
  'vault_read',
  'vault_write',
  'schedule',
  'ask_user_question',
] as const

const PLANNER_ALLOWLIST_SET = new Set<string>(PLANNER_ALLOWED_TOOLS)
const BUILDER_ALLOWLIST_SET = new Set<string>(BUILDER_ALLOWED_TOOLS)
const GEMMA_ALLOWLIST_SET = new Set<string>(GEMMA_READONLY_TOOLS)
const CASUAL_ALLOWLIST_SET = new Set<string>(CASUAL_ALLOWED_TOOLS)

export function isToolAllowedInCasualMode(toolName: string, modelIdOrName?: string | null): boolean {
  if (!CASUAL_ALLOWLIST_SET.has(toolName)) return false
  if (modelIdOrName) {
    return isToolAllowedForModel(modelIdOrName, toolName)
  }
  return true
}

export function getCasualDshDenyList(
  registeredGlobalTools: Iterable<string>,
  modelIdOrName?: string | null,
): string[] {
  const deny: string[] = []
  for (const name of registeredGlobalTools) {
    if (name === 'run_code') continue
    if (!isToolAllowedInCasualMode(name, modelIdOrName)) {
      deny.push(name)
    }
  }
  return deny
}

export function getAllowedToolsForModel(modelIdOrName: string | undefined | null): readonly string[] {
  const entry = resolveModelEntry(modelIdOrName)
  if (!entry) return BUILDER_ALLOWED_TOOLS
  if (entry.dshModelId === '1' || entry.role === 'planner') return PLANNER_ALLOWED_TOOLS
  if (entry.dshModelId === '2' || entry.role === 'assistant') return GEMMA_READONLY_TOOLS
  return BUILDER_ALLOWED_TOOLS
}

export function isToolAllowedForModel(
  modelIdOrName: string | undefined | null,
  toolName: string,
): boolean {
  const entry = resolveModelEntry(modelIdOrName)
  if (!entry) return true
  if (entry.dshModelId === '2' || entry.role === 'assistant') {
    return GEMMA_ALLOWLIST_SET.has(toolName)
  }
  // Allow reserved PTC transport `run_code` on Qwen3.6 & Qwen3.8 when user selects Batch mode
  if (toolName === 'run_code') return true
  if (entry.dshModelId === '1' || entry.role === 'planner') {
    return PLANNER_ALLOWLIST_SET.has(toolName)
  }
  return BUILDER_ALLOWLIST_SET.has(toolName)
}

/**
 * Explicit set of mutating / execution tools (used both for DSH-level deny lists
 * and for the B6.4 Retry side-effect confirmation dialog).
 */
export const MUTATING_TOOL_NAMES = new Set<string>([
  'write',
  'write_file',
  'edit',
  'edit_file',
  'apply_patch',
  'str_replace_editor',
  'delete_file',
  'move_file',
  'bash',
  'pwsh',
  'shell',
  'exec',
  'run_code',
  'terminal_open',
  'terminal_send',
  'terminal_signal',
  'terminal_close',
  'job_kill',
  'office_render',
  'office_convert',
  'office_recalculate',
  'todo_write',
  'team_task_create',
  'team_task_update',
  'create_goal',
  'update_goal',
  'schedule_create',
  'schedule_edit',
  'vault_write',
  'schedule',
  'run_gpu_job',
  'send_message',
  'interrupt_agent',
  'ralph',
])

export function isToolAllowedForGemma(toolName: string): boolean {
  return GEMMA_ALLOWLIST_SET.has(toolName)
}

/**
 * Returns true if a tool call may have had side effects on disk or external state
 * (triggers B6.4 Retry confirm dialog).
 */
export function isMutatingTool(toolName: string): boolean {
  if (MUTATING_TOOL_NAMES.has(toolName)) return true
  if (GEMMA_ALLOWLIST_SET.has(toolName)) return false
  // Conservative fallback for unknown write/edit/delete/exec tool names
  return /(?:write|edit|patch|delete|remove|move|rename|bash|shell|exec|terminal|run_code|create|update|kill)/i.test(
    toolName,
  )
}

/**
 * Given the list of global tools registered in DSH, return the deny list to pass
 * to `agent.ctx.tools.restrict({ deny })` for the specified model (`"1"`, `"2"`, or `"3"`).
 *
 * Restricting tools at the DSH level also causes `ctx.systemPrompt.assemble({ toolSet })`
 * to automatically omit the system prompt instructions for every denied tool!
 * Excludes reserved PTC transport `"run_code"` because `tools.restrict` rejects it.
 */
export function getModelDshDenyList(
  modelIdOrName: string | undefined | null,
  registeredGlobalTools: Iterable<string>,
): string[] {
  const entry = resolveModelEntry(modelIdOrName)
  if (!entry) return []
  const deny: string[] = []
  for (const name of registeredGlobalTools) {
    if (name === 'run_code') continue
    if (!isToolAllowedForModel(entry.dshModelId, name)) {
      deny.push(name)
    }
  }
  return deny
}

export function getGemmaDshDenyList(registeredGlobalTools: Iterable<string>): string[] {
  return getModelDshDenyList('2', registeredGlobalTools)
}

export interface OpenAiToolEntry {
  type?: string
  name?: string
  function?: {
    name?: string
    [k: string]: unknown
  }
  [k: string]: unknown
}

export function extractOpenAiToolName(tool: unknown): string | undefined {
  if (typeof tool !== 'object' || tool === null) return undefined
  const t = tool as OpenAiToolEntry
  if (typeof t.function?.name === 'string') return t.function.name
  if (typeof t.name === 'string') return t.name
  return undefined
}

export interface ToolFilterResult {
  filtered: boolean
  tools: unknown[] | undefined
  toolChoice: unknown
  droppedNames: string[]
}

/**
 * Filter an OpenAI `/v1/chat/completions` request's `tools` and `tool_choice`
 * based on model role:
 * - Qwen3.6 (`planner`, id `"1"`): keeps `PLANNER_ALLOWED_TOOLS` (+ `run_code` in Batch mode)
 * - Gemma4 (`assistant`, id `"2"`): keeps ONLY `GEMMA_READONLY_TOOLS`
 * - Qwen3.8 (`coder`, id `"3"`): keeps `BUILDER_ALLOWED_TOOLS` (+ `run_code` in Batch mode)
 */
export function filterRequestToolsForModel(
  modelIdOrName: string,
  tools: unknown,
  toolChoice: unknown,
  opts?: { casual?: boolean },
): ToolFilterResult {
  const entry = resolveModelEntry(modelIdOrName)
  if (!entry && !opts?.casual) {
    return {
      filtered: false,
      tools: Array.isArray(tools) ? tools : undefined,
      toolChoice,
      droppedNames: [],
    }
  }

  if (!Array.isArray(tools)) {
    return {
      filtered: false,
      tools: undefined,
      toolChoice,
      droppedNames: [],
    }
  }

  const kept: unknown[] = []
  const droppedNames: string[] = []
  const isAllowed = (name: string) =>
    opts?.casual
      ? isToolAllowedInCasualMode(name, entry?.dshModelId)
      : isToolAllowedForModel(entry!.dshModelId, name)

  for (const tool of tools) {
    const name = extractOpenAiToolName(tool)
    if (name && isAllowed(name)) {
      kept.push(tool)
    } else if (name) {
      droppedNames.push(name)
    } else {
      // Drop malformed/unnamed tools for safety
      droppedNames.push('(unnamed)')
    }
  }

  let nextToolChoice = toolChoice
  if (droppedNames.length > 0 && toolChoice !== undefined) {
    const droppedSet = new Set(droppedNames)
    if (typeof toolChoice === 'object' && toolChoice !== null) {
      const tc = toolChoice as { type?: string; function?: { name?: string }; name?: string }
      const chosenName = tc.function?.name ?? tc.name
      if (chosenName && droppedSet.has(chosenName)) {
        nextToolChoice = undefined
      }
    }
    if (kept.length === 0) {
      nextToolChoice = undefined
    }
  }

  return {
    filtered: droppedNames.length > 0,
    tools: kept.length > 0 ? kept : undefined,
    toolChoice: nextToolChoice,
    droppedNames,
  }
}

/**
 * Format a compact human-readable summary of a mutating tool call for B6.4 Retry confirm.
 * E.g. `edit src/a.ts`, `bash: npm install`.
 */
export function formatToolCallSummary(name: string, args: unknown): string {
  const obj = typeof args === 'object' && args !== null ? (args as Record<string, unknown>) : {}
  const path =
    typeof obj.path === 'string' ? obj.path :
    typeof obj.file_path === 'string' ? obj.file_path :
    typeof obj.filePath === 'string' ? obj.filePath :
    typeof obj.filename === 'string' ? obj.filename :
    undefined
  const cmd =
    typeof obj.command === 'string' ? obj.command :
    typeof obj.cmd === 'string' ? obj.cmd :
    typeof obj.input === 'string' ? obj.input :
    undefined

  if (name === 'schedule' && typeof obj.action === 'string') {
    const title = typeof obj.title === 'string' ? ` ${obj.title}` : ''
    const id = typeof obj.id === 'string' ? ` ${obj.id}` : ''
    return `schedule: ${obj.action}${title || id}`
  }
  if (cmd) {
    const compact = cmd.replace(/\s+/g, ' ').trim()
    const clipped = compact.length > 60 ? `${compact.slice(0, 57)}…` : compact
    return `${name}: ${clipped}`
  }
  if (path) {
    return `${name} ${path}`
  }
  return name
}
