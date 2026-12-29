/**
 * Dynamic Tool Policy & Safe Description Override Store (Phase 3B-2, §5.2, Locked D7).
 *
 * Persists `~/.dsh/llms-harness/tool-policy.json` and `~/.dsh/llms-harness/tool-overrides.json`.
 * Unconditionally enforces Gemma4 (`assistant`) and `No Workspace` (`casual`) read-only hard locks.
 */
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { atomicWriteFile } from './config-store.ts'
import {
  BUILDER_ALLOWED_TOOLS,
  CASUAL_ALLOWED_TOOLS,
  GEMMA_READONLY_TOOLS,
  PLANNER_ALLOWED_TOOLS,
  extractOpenAiToolName,
} from '../shared/tool-policy.ts'

export type ToolPolicyRoleScope = 'planner' | 'assistant' | 'coder' | 'casual'

export interface ToolPolicyFileV1 {
  version: 1
  updatedAt: string
  overrides: Record<ToolPolicyRoleScope, Record<string, boolean>>
}

export interface ToolDescriptionOverride {
  description?: string
  paramDescriptions?: Record<string, string>
}

export interface ToolOverridesFileV1 {
  version: 1
  updatedAt: string
  tools: Record<string, ToolDescriptionOverride>
}

/**
 * HARD-LOCKED tools that can NEVER be enabled for Gemma4 (`assistant`) or `No Workspace` (`casual`).
 * Enforced unconditionally at store, Settings UI, DSH `tools.restrict`, and `HarnessProxy` layers.
 */
export const GEMMA_FORBIDDEN_TOOLS = new Set<string>([
  'write', 'edit', 'apply_patch', 'str_replace_editor',
  'bash', 'pwsh',
  'terminal_open', 'terminal_send', 'terminal_read', 'terminal_signal', 'terminal_close', 'terminal_list',
  'job_output', 'job_list', 'job_kill',
  'run_gpu_job', 'visual_check', 'record_rollout', 'render_plot_preview', 'discord_send',
  'create_goal', 'update_goal', 'get_goal',
  'team_task_create', 'team_task_update', 'send_message', 'interrupt_agent', 'ralph',
  'office_render', 'office_convert', 'office_recalculate',
])

const EMPTY_OVERRIDES = (): Record<ToolPolicyRoleScope, Record<string, boolean>> => ({
  planner: {},
  assistant: {},
  coder: {},
  casual: {},
})

export class ToolConfigStore {
  readonly policyPath: string
  readonly overridesPath: string
  private policy: ToolPolicyFileV1
  private overrides: ToolOverridesFileV1
  private readonly listeners = new Set<() => void>()

  constructor(runtimeDir: string) {
    mkdirSync(runtimeDir, { recursive: true })
    this.policyPath = join(runtimeDir, 'tool-policy.json')
    this.overridesPath = join(runtimeDir, 'tool-overrides.json')
    this.policy = this.loadPolicy()
    this.overrides = this.loadOverrides()
  }

  private loadPolicy(): ToolPolicyFileV1 {
    if (existsSync(this.policyPath)) {
      try {
        const parsed = JSON.parse(readFileSync(this.policyPath, 'utf8')) as Partial<ToolPolicyFileV1>
        if (parsed && typeof parsed.overrides === 'object' && parsed.overrides !== null) {
          const out: ToolPolicyFileV1 = {
            version: 1,
            updatedAt: parsed.updatedAt ?? new Date().toISOString(),
            overrides: {
              planner: { ...(parsed.overrides.planner ?? {}) },
              assistant: { ...(parsed.overrides.assistant ?? {}) },
              coder: { ...(parsed.overrides.coder ?? {}) },
              casual: { ...(parsed.overrides.casual ?? {}) },
            },
          }
          // Sanitize hard-locked tools on load
          for (const scope of ['assistant', 'casual'] as const) {
            for (const name of Object.keys(out.overrides[scope])) {
              if (GEMMA_FORBIDDEN_TOOLS.has(name)) delete out.overrides[scope][name]
            }
          }
          return out
        }
      } catch {}
    }
    return { version: 1, updatedAt: new Date().toISOString(), overrides: EMPTY_OVERRIDES() }
  }

  private loadOverrides(): ToolOverridesFileV1 {
    if (existsSync(this.overridesPath)) {
      try {
        const parsed = JSON.parse(readFileSync(this.overridesPath, 'utf8')) as Partial<ToolOverridesFileV1>
        if (parsed && typeof parsed.tools === 'object' && parsed.tools !== null) {
          return {
            version: 1,
            updatedAt: parsed.updatedAt ?? new Date().toISOString(),
            tools: { ...parsed.tools },
          }
        }
      } catch {}
    }
    return { version: 1, updatedAt: new Date().toISOString(), tools: {} }
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn)
    return () => { this.listeners.delete(fn) }
  }

  private notify(): void {
    for (const fn of this.listeners) {
      try { fn() } catch {}
    }
  }

  getDefaultAllowedSet(scope: ToolPolicyRoleScope): ReadonlySet<string> {
    if (scope === 'assistant') return new Set(GEMMA_READONLY_TOOLS)
    if (scope === 'casual') return new Set(CASUAL_ALLOWED_TOOLS)
    if (scope === 'planner') return new Set(PLANNER_ALLOWED_TOOLS)
    return new Set(BUILDER_ALLOWED_TOOLS)
  }

  isHardLockedOff(scope: ToolPolicyRoleScope, toolName: string): boolean {
    if (scope === 'assistant' || scope === 'casual') {
      return GEMMA_FORBIDDEN_TOOLS.has(toolName)
    }
    return false
  }

  isToolEnabled(scope: ToolPolicyRoleScope, toolName: string): boolean {
    if (this.isHardLockedOff(scope, toolName)) return false
    const override = this.policy.overrides[scope]?.[toolName]
    if (typeof override === 'boolean') return override
    return this.getDefaultAllowedSet(scope).has(toolName)
  }

  isToolEnabledForAgent(
    role: 'planner' | 'assistant' | 'coder',
    toolName: string,
    opts?: { casual?: boolean },
  ): boolean {
    if (opts?.casual) {
      if (this.isHardLockedOff('casual', toolName)) return false
      if (!this.isToolEnabled('casual', toolName)) return false
      return this.isToolEnabled(role, toolName)
    }
    if (toolName === 'run_code' && role !== 'assistant') return true
    return this.isToolEnabled(role, toolName)
  }

  getDenyListForAgent(
    role: 'planner' | 'assistant' | 'coder',
    registeredTools: Iterable<string>,
    opts?: { casual?: boolean },
  ): string[] {
    const deny: string[] = []
    for (const name of registeredTools) {
      if (name === 'run_code') continue
      if (!this.isToolEnabledForAgent(role, name, opts)) {
        deny.push(name)
      }
    }
    return deny
  }

  getPolicy(): ToolPolicyFileV1 {
    return JSON.parse(JSON.stringify(this.policy)) as ToolPolicyFileV1
  }

  setToolEnabled(scope: ToolPolicyRoleScope, toolName: string, enabled: boolean): ToolPolicyFileV1 {
    if (enabled && this.isHardLockedOff(scope, toolName)) {
      throw new Error(`Tool "${toolName}" is hard-locked read-only for ${scope} and cannot be enabled.`)
    }
    const defaultOn = this.getDefaultAllowedSet(scope).has(toolName)
    if (enabled === defaultOn) {
      delete this.policy.overrides[scope][toolName]
    } else {
      this.policy.overrides[scope][toolName] = enabled
    }
    this.policy.updatedAt = new Date().toISOString()
    atomicWriteFile(this.policyPath, JSON.stringify(this.policy, null, 2) + '\n')
    this.notify()
    return this.getPolicy()
  }

  resetRolePolicy(scope: ToolPolicyRoleScope): ToolPolicyFileV1 {
    this.policy.overrides[scope] = {}
    this.policy.updatedAt = new Date().toISOString()
    atomicWriteFile(this.policyPath, JSON.stringify(this.policy, null, 2) + '\n')
    this.notify()
    return this.getPolicy()
  }

  getOverrides(): ToolOverridesFileV1 {
    return JSON.parse(JSON.stringify(this.overrides)) as ToolOverridesFileV1
  }

  setToolDescriptionOverride(toolName: string, override: ToolDescriptionOverride | null): ToolOverridesFileV1 {
    if (!override || (!override.description?.trim() && !override.paramDescriptions)) {
      delete this.overrides.tools[toolName]
    } else {
      const cleanParams: Record<string, string> = {}
      for (const [k, v] of Object.entries(override.paramDescriptions ?? {})) {
        if (typeof v === 'string' && v.trim()) cleanParams[k] = v.trim()
      }
      if (!override.description?.trim() && Object.keys(cleanParams).length === 0) {
        delete this.overrides.tools[toolName]
      } else {
        this.overrides.tools[toolName] = {
          ...(override.description?.trim() ? { description: override.description.trim() } : {}),
          ...(Object.keys(cleanParams).length > 0 ? { paramDescriptions: cleanParams } : {}),
        }
      }
    }
    this.overrides.updatedAt = new Date().toISOString()
    atomicWriteFile(this.overridesPath, JSON.stringify(this.overrides, null, 2) + '\n')
    this.notify()
    return this.getOverrides()
  }

  /**
   * Safely applies description-only overrides onto an OpenAI `tools` array in `HarnessProxy`.
   * Locks parameter names, types, enums, and `required` arrays so DSH executors can NEVER break.
   */
  applyDescriptionOverridesToOpenAiTools(tools: unknown): unknown {
    if (!Array.isArray(tools)) return tools
    const map = this.overrides.tools
    if (Object.keys(map).length === 0) return tools

    return tools.map((raw) => {
      const name = extractOpenAiToolName(raw)
      if (!name || !map[name]) return raw
      const ov = map[name]
      const cloned = JSON.parse(JSON.stringify(raw)) as Record<string, unknown>
      const fn = (cloned.function ?? cloned) as Record<string, unknown>
      if (ov.description && typeof fn === 'object' && fn !== null) {
        fn.description = ov.description
      }
      if (ov.paramDescriptions && typeof fn?.parameters === 'object' && fn.parameters !== null) {
        const params = fn.parameters as { properties?: Record<string, Record<string, unknown>> }
        if (params.properties && typeof params.properties === 'object') {
          for (const [pKey, pDesc] of Object.entries(ov.paramDescriptions)) {
            if (Object.prototype.hasOwnProperty.call(params.properties, pKey) && params.properties[pKey]) {
              params.properties[pKey].description = pDesc
            }
          }
        }
      }
      return cloned
    })
  }
}
