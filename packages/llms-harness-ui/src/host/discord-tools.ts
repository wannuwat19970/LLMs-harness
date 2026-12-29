/**
 * `discord_send` Tool Registration for DSH Agents (Phase 3B-3, §6.4).
 *
 * 1-way reporting tool for `m/1` (planner) and `m/3` (builder / coder).
 * Hard-locked OFF for `m/2` (Gemma) & `No Workspace` at all 3 layers:
 *   1. DSH `agent.ctx.tools.restrict` (`tool-config-store.ts`)
 *   2. Proxy allowlist (`proxy.ts`)
 *   3. Runtime `execute()` permission guard + strict attachment path containment below
 */
import { existsSync, realpathSync, statSync } from 'node:fs'
import { extname, join, resolve, sep } from 'node:path'
import type { ScopedToolRegistryLike } from './web-tools.ts'
import type { AgentModelRole } from './vault-tools.ts'
import type { DiscordService } from './discord-service.ts'

export const DISCORD_ALLOWED_ATTACHMENT_EXTS = new Set<string>([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.mp4',
  '.txt',
  '.md',
  '.log',
  '.json',
  '.csv',
])

export const MAX_DISCORD_ATTACHMENT_BYTES = 25 * 1024 * 1024 // 25 MB
export const MAX_DISCORD_ATTACHMENTS = 4

function isPathInsideRoot(candidateReal: string, rootReal: string): boolean {
  const cleanRoot = rootReal.endsWith(sep) ? rootReal.slice(0, -1) : rootReal
  return candidateReal === cleanRoot || candidateReal.startsWith(`${cleanRoot}${sep}`)
}

/**
 * Strict Attachment Security Guard (§6.4):
 * Every attachment path must resolve via `realpathSync` strictly inside `workspaceCwd`
 * OR `<runtimeDir>/tmp/` (NEVER `discord.json`, `~/.ssh`, or outside workspace!),
 * carry an allowlisted extension, and be `<= 25 MB`.
 */
export function validateDiscordAttachments(
  rawPaths: readonly string[],
  opts: { workspaceCwd?: string; runtimeDir: string },
): string[] {
  if (rawPaths.length > MAX_DISCORD_ATTACHMENTS) {
    throw new Error(`At most ${MAX_DISCORD_ATTACHMENTS} attachments are allowed per message.`)
  }

  const allowedRoots: string[] = []
  if (opts.workspaceCwd && existsSync(opts.workspaceCwd)) {
    allowedRoots.push(realpathSync(opts.workspaceCwd))
  }
  const tmpDir = join(opts.runtimeDir, 'tmp')
  if (existsSync(tmpDir)) {
    allowedRoots.push(realpathSync(tmpDir))
  }

  const resolvedFiles: string[] = []
  for (const raw of rawPaths) {
    if (typeof raw !== 'string' || !raw.trim()) {
      throw new Error('Attachment path must be a non-empty string.')
    }
    const candidate = opts.workspaceCwd
      ? resolve(opts.workspaceCwd, raw.trim())
      : resolve(raw.trim())
    if (!existsSync(candidate)) {
      throw new Error(`Attachment file not found: ${raw}`)
    }
    const real = realpathSync(candidate)
    const st = statSync(real)
    if (!st.isFile()) {
      throw new Error(`Attachment path is not a regular file: ${raw}`)
    }
    const insideAllowed = allowedRoots.some((root) => isPathInsideRoot(real, root))
    if (!insideAllowed) {
      throw new Error(
        `Security block: attachment "${raw}" resolves outside the active workspace and ~/.dsh/llms-harness/tmp/.`,
      )
    }
    const ext = extname(real).toLowerCase()
    if (!DISCORD_ALLOWED_ATTACHMENT_EXTS.has(ext)) {
      throw new Error(`Disallowed attachment extension "${ext || '(none)'}" for "${raw}".`)
    }
    if (st.size > MAX_DISCORD_ATTACHMENT_BYTES) {
      throw new Error(`Attachment "${raw}" exceeds 25 MB Discord upload limit.`)
    }
    resolvedFiles.push(real)
  }

  return resolvedFiles
}

export interface EnsureDiscordToolOptions {
  discord: DiscordService
  runtimeDir: string
  getModelRole: () => AgentModelRole
  isCasualSession: () => boolean
  getWorkspaceCwd: () => string | undefined
}

export function ensureDiscordToolOnAgent(
  tools: ScopedToolRegistryLike | undefined,
  opts: EnsureDiscordToolOptions,
): { added: boolean; dispose: () => void } {
  if (!tools?.register) return { added: false, dispose: () => {} }

  const existingNames = new Set((tools.definitions?.() ?? []).map((t) => t.name))
  if (existingNames.has('discord_send')) {
    return { added: false, dispose: () => {} }
  }

  const dispose = tools.register({
    name: 'discord_send',
    description:
      'Send a 1-way markdown progress update, final summary, or visual/log attachments (PNG, MP4, log, CSV, JSON; max 4 files, <= 25 MB each, strictly inside workspace) to Shogun on Discord (`#live-session` or `#completed`). No-ops cleanly if Discord Remote Mode is OFF.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['channel', 'message'],
      properties: {
        channel: {
          type: 'string',
          enum: ['live-session', 'completed'],
          description: 'Target channel: "live-session" for active updates/plots, or "completed" for milestone/final summaries.',
        },
        title: {
          type: 'string',
          description: 'Optional bold header title for the message.',
        },
        message: {
          type: 'string',
          description: 'Markdown report content to post (automatically chunked if > 1900 chars).',
        },
        attachments: {
          type: 'array',
          items: { type: 'string' },
          maxItems: MAX_DISCORD_ATTACHMENTS,
          description: 'Optional workspace-relative or absolute paths to PNG/JPG/MP4/log/CSV/JSON files inside the workspace or ~/.dsh/llms-harness/tmp/ (max 4).',
        },
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['text'],
        properties: { text: { type: 'string' } },
      },
      render: (_args: unknown, value: { text: string }) => [{ type: 'text', text: value.text }],
    },
    async execute(args: {
      channel?: string
      title?: string
      message?: string
      attachments?: string[]
    }) {
      const role = opts.getModelRole()
      if (role === 'gemma4' || opts.isCasualSession()) {
        throw new Error('discord_send is disabled for Assistant (Gemma) and No Workspace sessions.')
      }

      const channel = args.channel === 'completed' ? 'completed' : 'live-session'
      const message = typeof args.message === 'string' ? args.message.trim() : ''
      if (!message) {
        throw new Error('message must be a non-empty string.')
      }

      const rawAttachments = Array.isArray(args.attachments) ? args.attachments : []
      const safeFiles =
        rawAttachments.length > 0
          ? validateDiscordAttachments(rawAttachments, {
              workspaceCwd: opts.getWorkspaceCwd(),
              runtimeDir: opts.runtimeDir,
            })
          : []

      const senderRole: 'planner' | 'coder' =
        role === 'qwen4' || role === 'qwen3.6' ? 'planner' : 'coder'

      const res = await opts.discord.sendAgentReport({
        role: senderRole,
        channel,
        title: typeof args.title === 'string' ? args.title : undefined,
        message,
        attachments: safeFiles,
      })

      if (!res.sent) {
        return { text: res.reason || 'Discord message was not sent.' }
      }
      const attNote = safeFiles.length > 0 ? ` with ${safeFiles.length} attachment${safeFiles.length === 1 ? '' : 's'}` : ''
      return {
        text: `Posted to #${channel} (${res.chunks} message${res.chunks === 1 ? '' : 's'}${attNote}).`,
      }
    },
  })

  return { added: true, dispose }
}
