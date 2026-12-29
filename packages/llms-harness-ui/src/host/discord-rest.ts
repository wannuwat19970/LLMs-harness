/**
 * Zero-dependency Discord API v10 REST client (Phase 3B-3, §6.1).
 *
 * Uses native Node 26 `fetch`, `FormData`, and `Blob`.
 * Supports 429 retry-after backoff, markdown chunking preserving code fences,
 * multipart file attachments, instant bulk-delete with >14d fallback,
 * guild slash command sync, and interaction callbacks.
 *
 * SECURITY INVARIANT: Never log or include bot tokens in errors or return values.
 */
import { readFileSync } from 'node:fs'
import { basename, extname } from 'node:path'

const DISCORD_API_BASE = 'https://discord.com/api/v10'
const USER_AGENT = 'LLMsHarness (local-dsh, 1.0)'
const TWO_WEEKS_MS = 14 * 24 * 60 * 60 * 1000 - 60_000

export interface DiscordEmbed {
  title?: string
  description?: string
  color?: number
  fields?: Array<{ name: string; value: string; inline?: boolean }>
  footer?: { text: string }
  timestamp?: string
}

export interface DiscordActionRow {
  type: 1
  components: Array<{
    type: 2
    style: 1 | 2 | 3 | 4 // Primary | Secondary | Success | Danger
    label: string
    custom_id: string
    disabled?: boolean
  }>
}

export interface DiscordMessagePayload {
  content?: string
  embeds?: DiscordEmbed[]
  components?: DiscordActionRow[]
  flags?: number // 64 = EPHEMERAL
}

const MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.log': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
}

export function chunkDiscordMarkdown(text: string, maxLen = 1900): string[] {
  const trimmed = text.trim()
  if (!trimmed) return []
  if (trimmed.length <= maxLen) return [trimmed]

  const chunks: string[] = []
  let rest = trimmed

  while (rest.length > 0) {
    if (rest.length <= maxLen) {
      chunks.push(rest)
      break
    }
    // Always reserve 4 bytes for a potential closing "\n```" so every chunk stays strictly <= maxLen
    const effectiveLimit = Math.max(40, maxLen - 4)
    const slice = rest.slice(0, effectiveLimit)
    let cut = slice.lastIndexOf('\n\n')
    if (cut < effectiveLimit * 0.4) cut = slice.lastIndexOf('\n')
    if (cut < effectiveLimit * 0.4) cut = slice.lastIndexOf(' ')
    if (cut <= 0) cut = effectiveLimit

    let piece = rest.slice(0, cut).trimEnd()
    rest = rest.slice(cut).trimStart()

    // Balance markdown code fences cleanly across chunks (since `rest` already
    // carries any reopened fence from the previous chunk, scan each piece fresh).
    let openFence = ''
    const fences = piece.match(/```[a-zA-Z0-9_-]*/g) ?? []
    for (const f of fences) {
      openFence = openFence ? '' : f
    }
    if (openFence) {
      piece += '\n```'
      rest = `${openFence}\n${rest}`
    }
    chunks.push(piece)
  }
  return chunks
}

export type RestFetchFn = typeof fetch

export class DiscordRestClient {
  private readonly token: string
  private readonly fetchFn: RestFetchFn

  constructor(token: string, opts?: { fetchFn?: RestFetchFn }) {
    this.token = token
    this.fetchFn = opts?.fetchFn ?? globalThis.fetch
  }

  async request<T = unknown>(
    method: string,
    path: string,
    body?: unknown,
    opts?: { retries?: number; signal?: AbortSignal },
  ): Promise<T> {
    const retries = opts?.retries ?? 2
    for (let attempt = 0; attempt <= retries; attempt++) {
      const headers: Record<string, string> = {
        Authorization: `Bot ${this.token}`,
        'User-Agent': USER_AGENT,
      }
      let fetchBody: BodyInit | undefined
      if (body instanceof FormData) {
        fetchBody = body
      } else if (body !== undefined) {
        headers['Content-Type'] = 'application/json'
        fetchBody = JSON.stringify(body)
      }

      const res = await this.fetchFn(`${DISCORD_API_BASE}${path}`, {
        method,
        headers,
        body: fetchBody,
        signal: opts?.signal,
      })

      if (res.status === 429 && attempt < retries) {
        let waitMs = 1500
        try {
          const data = (await res.json()) as { retry_after?: number }
          if (typeof data.retry_after === 'number') {
            waitMs = Math.min(15_000, Math.ceil(data.retry_after * 1000) + 150)
          }
        } catch {}
        await new Promise((r) => setTimeout(r, waitMs))
        continue
      }

      if (res.status === 204) return undefined as T
      const text = await res.text()
      if (!res.ok) {
        // NEVER include auth header or token in error message
        throw new Error(`Discord REST ${method} ${path} failed (${res.status}): ${text.slice(0, 240)}`)
      }
      return (text ? JSON.parse(text) : undefined) as T
    }
    throw new Error(`Discord REST ${method} ${path} exhausted retries`)
  }

  async getCurrentUser(): Promise<{ id: string; username: string }> {
    return this.request('GET', '/users/@me')
  }

  async getGatewayBot(): Promise<{ url: string }> {
    return this.request('GET', '/gateway/bot')
  }

  async sendMessage(
    channelId: string,
    payload: DiscordMessagePayload,
    filePaths?: string[],
  ): Promise<{ id: string }> {
    if (!filePaths || filePaths.length === 0) {
      return this.request('POST', `/channels/${channelId}/messages`, payload)
    }
    const form = new FormData()
    form.append('payload_json', JSON.stringify(payload))
    filePaths.forEach((fp, idx) => {
      const bytes = readFileSync(fp)
      const mime = MIME_BY_EXT[extname(fp).toLowerCase()] ?? 'application/octet-stream'
      const copy = new Uint8Array(bytes.byteLength)
      copy.set(bytes)
      form.append(`files[${idx}]`, new Blob([copy], { type: mime }), basename(fp))
    })
    return this.request('POST', `/channels/${channelId}/messages`, form)
  }

  async triggerTyping(channelId: string): Promise<void> {
    await this.request('POST', `/channels/${channelId}/typing`).catch(() => {})
  }

  async syncGuildCommands(appId: string, guildId: string, commands: unknown[]): Promise<void> {
    await this.request('PUT', `/applications/${appId}/guilds/${guildId}/commands`, commands)
  }

  async respondInteraction(
    interactionId: string,
    interactionToken: string,
    type: 4 | 5 | 6 | 7, // 4=Msg, 5=Defer, 6=DeferUpdate, 7=UpdateMsg
    data?: DiscordMessagePayload,
  ): Promise<void> {
    await this.request('POST', `/interactions/${interactionId}/${interactionToken}/callback`, {
      type,
      ...(data ? { data } : {}),
    })
  }

  async editOriginalInteraction(
    appId: string,
    interactionToken: string,
    data: DiscordMessagePayload,
  ): Promise<void> {
    await this.request('PATCH', `/webhooks/${appId}/${interactionToken}/messages/@original`, data)
  }

  /**
   * Instant bulk-delete for `#live-session` (messages < 14 days old in batches of 100,
   * graceful single-delete fallback for older messages or 1-message case).
   */
  async clearChannel(channelId: string): Promise<number> {
    let deleted = 0
    for (let round = 0; round < 5; round++) {
      const msgs = await this.request<Array<{ id: string; timestamp: string }>>(
        'GET',
        `/channels/${channelId}/messages?limit=100`,
      )
      if (!Array.isArray(msgs) || msgs.length === 0) break
      const now = Date.now()
      const recent = msgs
        .filter((m) => now - Date.parse(m.timestamp) < TWO_WEEKS_MS)
        .map((m) => m.id)
      const old = msgs
        .filter((m) => now - Date.parse(m.timestamp) >= TWO_WEEKS_MS)
        .map((m) => m.id)

      if (recent.length >= 2) {
        await this.request('POST', `/channels/${channelId}/messages/bulk-delete`, {
          messages: recent,
        })
        deleted += recent.length
      } else if (recent.length === 1) {
        await this.request('DELETE', `/channels/${channelId}/messages/${recent[0]}`).catch(() => {})
        deleted += 1
      }
      for (const id of old) {
        await this.request('DELETE', `/channels/${channelId}/messages/${id}`).catch(() => {})
        deleted += 1
      }
      if (msgs.length < 100) break
    }
    return deleted
  }
}
