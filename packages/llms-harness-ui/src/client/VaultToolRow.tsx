/**
 * Native DSH chat tool-call rows (`tool.call.toolview`) for Vault & Schedule tools:
 * - `vault_search`
 * - `vault_read`
 * - `vault_write`
 * - `schedule`
 *
 * Uses DSH's native `DisclosureRow` and `TextShimmer` primitives with `BrainOutlineIcon`
 * (`PHASE3_M2_REPORT1.md` §1.3).
 */
import { memo, useMemo, useState } from 'react'
import {
  DisclosureRow,
  IconClockOutlineRegular,
  IconEyeOutlineRegular,
  IconInspectOutlineRegular,
  TextShimmer,
} from '@deepseek-ai/dsh-client-ui-primitives'
import { BrainOutlineIcon } from './BrainIcon.tsx'
import { DiscordOutlineIcon } from './DiscordToggle.tsx'

/** Crisp 16×16 1px stroke outline GPU chip icon matching BrainOutlineIcon optical weight (§7.5). */
export function GpuChipOutlineIcon({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect x="4" y="4" width="8" height="8" rx="1.4" stroke="currentColor" strokeWidth="1" />
      <rect x="6.2" y="6.2" width="3.6" height="3.6" rx="0.6" stroke="currentColor" strokeWidth="1" />
      <path
        d="M6 1.8V4M10 1.8V4M6 12V14.2M10 12V14.2M1.8 6H4M1.8 10H4M12 6H14.2M12 10H14.2"
        stroke="currentColor"
        strokeWidth="1"
        strokeLinecap="round"
      />
    </svg>
  )
}

type VaultToolRowState = 'preparing' | 'running' | 'ok' | 'error' | 'stopped'

interface ToolContentBlockLike {
  type: string
  text?: string
}

interface ToolBlockLike {
  callId: string
  name?: string
  phase?: 'preparing' | 'start'
  argsRaw?: string
  kind?: string
  call?: { name?: string; argsRaw?: string }
  content?: readonly ToolContentBlockLike[]
  isError?: boolean
  error?: { name?: string; code?: string; reason?: string }
  meta?: unknown
}

export interface VaultToolViewProps {
  callId: string
  toolName: string
  phase: 'preparing' | 'start' | 'result'
  block: ToolBlockLike
  useDisclosure?: () => { expanded: boolean; toggle: () => void }
  inspect?: () => void
}

function renderToolIcon(toolName: string) {
  if (toolName === 'schedule') {
    return <IconClockOutlineRegular size={14} />
  }
  if (toolName === 'discord_send') {
    return <DiscordOutlineIcon size={14} />
  }
  if (toolName === 'run_gpu_job') {
    return <GpuChipOutlineIcon size={14} />
  }
  if (
    toolName === 'visual_check' ||
    toolName === 'record_rollout' ||
    toolName === 'render_plot_preview'
  ) {
    return <IconEyeOutlineRegular size={14} />
  }
  return <BrainOutlineIcon size={14} />
}

const TOOL_TITLES: Record<string, string> = {
  vault_search: 'Searched vault',
  vault_read: 'Read memory',
  vault_write: 'Added memory',
  schedule: 'Schedule',
  discord_send: 'Discord Send',
  run_gpu_job: 'GPU Job',
  visual_check: 'Visual Check',
  record_rollout: 'Record Rollout',
  render_plot_preview: 'Plot Preview',
}

function deriveVaultToolTitle(toolName: string, argsRaw: string, running: boolean): string {
  if (toolName === 'vault_write') {
    const args = parseArgsObject(argsRaw)
    const mode = typeof args?.mode === 'string' ? args.mode.trim() : ''
    if (running) {
      if (mode === 'replace_section') return 'Fixing memory'
      if (mode === 'append') return 'Updating memory'
      return 'Adding memory'
    }
    if (mode === 'replace_section') return 'Fixed memory'
    if (mode === 'append') return 'Updated memory'
    return 'Added memory'
  }
  if (toolName === 'vault_search') {
    return running ? 'Searching vault' : 'Searched vault'
  }
  if (toolName === 'vault_read') {
    return running ? 'Reading memory' : 'Read memory'
  }
  return TOOL_TITLES[toolName] ?? toolName
}

function firstLine(text: string): string {
  const nl = text.indexOf('\n')
  return nl === -1 ? text : text.slice(0, nl)
}

function parseArgsObject(argsRaw: string): Record<string, unknown> | null {
  if (!argsRaw.trim()) return null
  try {
    const parsed: unknown = JSON.parse(argsRaw)
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>
    }
  } catch {
    // Partial/streaming JSON falls back cleanly
  }
  return null
}

function flattenResultOutput(block: ToolBlockLike): string | null {
  if (!('kind' in block)) return null
  const parts: string[] = []
  if (Array.isArray(block.content)) {
    for (const item of block.content) {
      if (item.type === 'text' && typeof item.text === 'string') {
        parts.push(item.text)
      } else {
        parts.push(JSON.stringify(item, null, 2))
      }
    }
  }
  if (parts.length === 0 && block.error !== undefined) {
    parts.push(`${block.error.name ?? 'Error'}: ${block.error.code ?? 'failed'}`)
  }
  const joined = parts.join('\n').trim()
  return joined || null
}

function deriveVaultToolSummary(toolName: string, argsRaw: string): string {
  const args = parseArgsObject(argsRaw)
  if (!args) {
    return argsRaw.trim() ? firstLine(argsRaw.trim()).slice(0, 120) : ''
  }

  if (toolName === 'vault_search') {
    const q = typeof args.query === 'string' ? args.query.trim() : ''
    const folder = typeof args.folder === 'string' && args.folder.trim() ? `${args.folder.trim()}/` : ''
    if (q) return folder ? `"${firstLine(q)}" in ${folder}` : `"${firstLine(q)}"`
    return folder ? `list ${folder}` : 'list vault'
  }

  if (toolName === 'vault_read') {
    const path = typeof args.path === 'string' ? args.path.trim() : ''
    const section = typeof args.section === 'string' && args.section.trim() ? `#${args.section.trim()}` : ''
    return path ? `${firstLine(path)}${section}` : ''
  }

  if (toolName === 'vault_write') {
    const mode = typeof args.mode === 'string' && args.mode.trim() ? args.mode.trim() : 'write'
    const path = typeof args.path === 'string' ? args.path.trim() : ''
    const section = typeof args.section === 'string' && args.section.trim() ? ` (${args.section.trim()})` : ''
    return path ? `${mode} ${firstLine(path)}${section}` : mode
  }

  if (toolName === 'schedule') {
    const action = typeof args.action === 'string' ? args.action.trim() : ''
    const title = typeof args.title === 'string' ? args.title.trim() : ''
    const when = typeof args.when === 'string' ? args.when.trim() : ''
    const range = typeof args.range === 'string' ? args.range.trim() : ''
    const id = typeof args.id === 'string' ? args.id.trim() : ''
    if (action === 'add' && title) {
      return when ? `add "${firstLine(title)}" · ${when}` : `add "${firstLine(title)}"`
    }
    if (action === 'list') {
      return `list ${range || 'today'}`
    }
    if (action && id) {
      return title ? `${action} [${id.slice(0, 6)}] ${firstLine(title)}` : `${action} [${id.slice(0, 6)}]`
    }
    return [action, title || range || id].filter(Boolean).join(' ')
  }

  if (toolName === 'discord_send') {
    const ch = typeof args.channel === 'string' && args.channel.trim() ? `#${args.channel.trim()}` : '#live-session'
    const title = typeof args.title === 'string' ? args.title.trim() : ''
    const attCount = Array.isArray(args.attachments) ? args.attachments.length : 0
    const attSuffix = attCount > 0 ? ` (${attCount} file${attCount === 1 ? '' : 's'})` : ''
    return title ? `${ch} · ${firstLine(title)}${attSuffix}` : `${ch}${attSuffix}`
  }

  if (toolName === 'run_gpu_job') {
    const title = typeof args.title === 'string' ? args.title.trim() : ''
    const timeoutMin = typeof args.timeout_min === 'number' ? `${args.timeout_min}m cap` : ''
    return [title ? firstLine(title) : '', timeoutMin].filter(Boolean).join(' · ') || 'CUDA compute job'
  }

  if (toolName === 'visual_check') {
    const target =
      (typeof args.url === 'string' && args.url.trim()) ||
      (typeof args.file_path === 'string' && args.file_path.trim()) ||
      ''
    return target ? firstLine(target) : 'screenshot'
  }

  if (toolName === 'record_rollout') {
    const cmd = typeof args.command === 'string' ? args.command.trim() : ''
    return cmd ? firstLine(cmd).slice(0, 80) : 'simulation rollout'
  }

  if (toolName === 'render_plot_preview') {
    const title = typeof args.title === 'string' ? args.title.trim() : ''
    const src =
      (typeof args.data_path === 'string' && args.data_path.trim()) ||
      (typeof args.script_path === 'string' && args.script_path.trim()) ||
      ''
    return title || src || 'chart render'
  }

  return firstLine(argsRaw.trim()).slice(0, 120)
}

function formatArgsPretty(argsRaw: string): string | null {
  if (!argsRaw.trim()) return null
  const parsed = parseArgsObject(argsRaw)
  if (!parsed) return argsRaw
  try {
    return JSON.stringify(parsed, null, 2)
  } catch {
    return argsRaw
  }
}

function VaultToolRowInner({
  toolName,
  phase,
  block,
  expanded,
  toggle,
  inspect,
}: VaultToolViewProps & { expanded: boolean; toggle: () => void }) {
  const settled = phase === 'result' || 'kind' in block
  const argsRaw = settled
    ? block.call?.argsRaw ?? ''
    : phase === 'start'
      ? block.argsRaw ?? ''
      : ''

  const stopped =
    settled &&
    typeof block.meta === 'object' &&
    block.meta !== null &&
    !Array.isArray(block.meta) &&
    (block.meta as Record<string, unknown>).stopped === true

  const state: VaultToolRowState =
    phase === 'preparing'
      ? 'preparing'
      : !settled
        ? 'running'
        : block.error?.code === 'interrupted'
          ? 'stopped'
          : block.isError || stopped
            ? 'error'
            : 'ok'

  const outputText = useMemo(() => flattenResultOutput(block), [block])
  const baseSummary = useMemo(() => deriveVaultToolSummary(toolName, argsRaw), [toolName, argsRaw])
  const errorSummary = state === 'error' && outputText ? firstLine(outputText) : null
  const summaryText = errorSummary ?? baseSummary

  const running = state === 'preparing' || state === 'running'
  const expandable = state !== 'preparing' && (argsRaw.trim() !== '' || outputText !== null)
  const open = expanded && expandable

  const formattedInput = useMemo(
    () => (open && argsRaw.trim() !== '' ? formatArgsPretty(argsRaw) : null),
    [open, argsRaw],
  )

  const title = useMemo(
    () => deriveVaultToolTitle(toolName, argsRaw, running),
    [toolName, argsRaw, running],
  )

  const collapsedContent = useMemo(
    () =>
      summaryText !== '' ? (
        <>
          <span className="lh-tool-row-sep" data-shimmer-decoration aria-hidden />
          <span
            className={`lh-tool-row-summary${
              state === 'error'
                ? ' lh-tool-row-error'
                : state === 'stopped'
                  ? ' lh-tool-row-stopped'
                  : ''
            }`}
          >
            <TextShimmer>{summaryText}</TextShimmer>
          </span>
        </>
      ) : null,
    [summaryText, state],
  )

  const expandedContent = useMemo(
    () =>
      open ? (
        <div className="lh-tool-row-body">
          {(formattedInput !== null || outputText !== null) && (
            <div className="lh-tool-io-card">
              {formattedInput !== null && (
                <div className="lh-tool-io-section">
                  <span className="lh-tool-io-label">IN</span>
                  <pre className="lh-tool-io-text">{formattedInput}</pre>
                </div>
              )}
              {formattedInput !== null && outputText !== null && (
                <span className="lh-tool-io-divider" aria-hidden />
              )}
              {outputText !== null && (
                <div className="lh-tool-io-section">
                  <span className="lh-tool-io-label">OUT</span>
                  <pre
                    className="lh-tool-io-text"
                    data-error={state === 'error' || undefined}
                  >
                    {outputText}
                  </pre>
                </div>
              )}
            </div>
          )}
          {inspect !== undefined && (
            <button type="button" className="lh-tool-inspect-btn" onClick={inspect}>
              <IconInspectOutlineRegular size={12} />
              <span>Inspect</span>
            </button>
          )}
        </div>
      ) : undefined,
    [open, formattedInput, outputText, state, inspect],
  )

  return (
    <div className="lh-tool-row-root" data-tool={toolName} data-state={state}>
      <DisclosureRow
        rowClassName="lh-tool-row-header"
        leadingClassName="lh-tool-row-leading"
        titleClassName="lh-tool-row-title"
        icon={renderToolIcon(toolName)}
        title={title}
        running={running}
        open={open}
        expandable={expandable}
        expandOnRowClick
        keepContentWhenOpen
        onToggle={toggle}
        collapsedContent={collapsedContent}
      >
        {expandedContent}
      </DisclosureRow>
    </div>
  )
}

function VaultToolRowSlotBound(props: VaultToolViewProps) {
  const { expanded, toggle } = props.useDisclosure!()
  return <VaultToolRowInner {...props} expanded={expanded} toggle={toggle} />
}

function VaultToolRowLocalFallback(props: VaultToolViewProps) {
  const [expanded, setExpanded] = useState(false)
  return (
    <VaultToolRowInner
      {...props}
      expanded={expanded}
      toggle={() => setExpanded((v) => !v)}
    />
  )
}

export const VaultToolRow = memo(function VaultToolRow(props: VaultToolViewProps) {
  if (typeof props.useDisclosure === 'function') {
    return <VaultToolRowSlotBound {...props} />
  }
  return <VaultToolRowLocalFallback {...props} />
})
