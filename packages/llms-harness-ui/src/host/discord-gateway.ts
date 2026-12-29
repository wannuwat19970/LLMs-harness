/**
 * Zero-dependency Native Node 26 WebSocket Discord Gateway v10 Client (Phase 3B-3, §6.2).
 *
 * Supports:
 * - Op 10 HELLO + jittered heartbeat + Op 11 HEARTBEAT_ACK zombie watchdog
 * - Op 2 IDENTIFY vs Op 6 RESUME
 * - Op 0 DISPATCH (`READY`, `INTERACTION_CREATE`, `MESSAGE_CREATE`, ...)
 * - Op 7 RECONNECT & Op 9 INVALID_SESSION
 * - Non-recoverable close code detection (4004, 4010-4014) -> `'error'` without infinite retries
 * - Throttled Op 3 Presence updates (at most once per 15s)
 * - Clean `disconnect()` leaving zero live timers
 *
 * SECURITY INVARIANT: Never log or expose tokens in errors or status messages.
 */

export type DiscordBotConnectionStatus = 'offline' | 'connecting' | 'online' | 'error'

export interface DiscordPresence {
  status: 'online' | 'idle' | 'dnd'
  activityName: string
  activityType?: number // 3 = Watching, 0 = Playing, 2 = Listening
}

export interface GatewayWebSocketLike {
  readyState: number
  send(data: string): void
  close(code?: number, reason?: string): void
  addEventListener(type: string, listener: (ev: any) => void): void
  removeEventListener?: (type: string, listener: (ev: any) => void) => void
}

export type GatewayWebSocketFactory = (url: string) => GatewayWebSocketLike

export interface DiscordGatewayReadyData {
  sessionId: string
  resumeGatewayUrl?: string
  botUserId: string
  applicationId: string
  username?: string
}

export interface DiscordGatewayOptions {
  label: string
  token: string
  intents: number
  gatewayUrl?: string
  initialPresence?: DiscordPresence
  onReady?: (info: DiscordGatewayReadyData) => void
  onDispatch?: (eventName: string, data: any) => void
  onStatusChange?: (status: DiscordBotConnectionStatus, error?: string) => void
  onLog?: (msg: string) => void
  webSocketFactory?: GatewayWebSocketFactory
}

const DEFAULT_GATEWAY_URL = 'wss://gateway.discord.gg'
const BACKOFF_MS = [1000, 2000, 5000, 15_000, 30_000] as const
const NON_RECOVERABLE_CLOSE_CODES = new Set([4004, 4010, 4011, 4012, 4013, 4014])
const PRESENCE_THROTTLE_MS = 15_000
const WS_OPEN = 1

function buildWsUrl(baseUrl: string): string {
  const clean = baseUrl.replace(/\/+$/, '')
  return clean.includes('?') ? clean : `${clean}/?v=10&encoding=json`
}

function buildPresencePayload(p: DiscordPresence) {
  return {
    since: null,
    activities: p.activityName
      ? [{ name: p.activityName.slice(0, 128), type: p.activityType ?? 3 }]
      : [],
    status: p.status,
    afk: false,
  }
}

export class DiscordGatewayClient {
  private readonly opts: DiscordGatewayOptions
  private readonly wsFactory: GatewayWebSocketFactory
  private ws: GatewayWebSocketLike | null = null
  private status: DiscordBotConnectionStatus = 'offline'
  private lastError: string | undefined

  private intentionallyDisconnected = true
  private sessionId: string | null = null
  private resumeGatewayUrl: string | null = null
  private lastSeq: number | null = null
  private botUserId: string | null = null
  private applicationId: string | null = null

  private heartbeatIntervalMs = 0
  private jitterTimer: ReturnType<typeof setTimeout> | null = null
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private presenceTimer: ReturnType<typeof setTimeout> | null = null
  private heartbeatAckReceived = true
  private reconnectAttempt = 0

  private lastPresenceSentAt = 0
  private pendingPresence: DiscordPresence | null = null
  private currentPresence: DiscordPresence | undefined

  constructor(opts: DiscordGatewayOptions) {
    this.opts = opts
    this.currentPresence = opts.initialPresence
    this.wsFactory =
      opts.webSocketFactory ??
      ((url: string) => new WebSocket(url) as unknown as GatewayWebSocketLike)
  }

  getStatus(): DiscordBotConnectionStatus {
    return this.status
  }

  getLastError(): string | undefined {
    return this.lastError
  }

  getBotUserId(): string | null {
    return this.botUserId
  }

  getApplicationId(): string | null {
    return this.applicationId
  }

  connect(): void {
    if (!this.intentionallyDisconnected && (this.status === 'connecting' || this.status === 'online')) {
      return
    }
    this.intentionallyDisconnected = false
    this.reconnectAttempt = 0
    this.lastError = undefined
    this.openSocket()
  }

  disconnect(): void {
    this.intentionallyDisconnected = true
    this.clearAllTimers()
    this.pendingPresence = null
    const sock = this.ws
    this.ws = null
    if (sock) {
      try {
        sock.close(1000, 'Remote Mode OFF')
      } catch {}
    }
    this.sessionId = null
    this.resumeGatewayUrl = null
    this.lastSeq = null
    this.setStatus('offline')
  }

  updatePresence(
    status: 'online' | 'idle' | 'dnd',
    activityName: string,
    activityType = 3,
  ): void {
    const next: DiscordPresence = {
      status,
      activityName: activityName.slice(0, 128),
      activityType,
    }
    this.currentPresence = next
    if (this.intentionallyDisconnected || this.status !== 'online' || !this.ws || this.ws.readyState !== WS_OPEN) {
      return
    }

    const now = Date.now()
    const elapsed = now - this.lastPresenceSentAt
    if (elapsed >= PRESENCE_THROTTLE_MS) {
      this.sendPresenceNow(next)
      return
    }

    this.pendingPresence = next
    if (!this.presenceTimer) {
      const waitMs = Math.max(50, PRESENCE_THROTTLE_MS - elapsed)
      this.presenceTimer = setTimeout(() => {
        this.presenceTimer = null
        if (this.pendingPresence && !this.intentionallyDisconnected && this.status === 'online') {
          const p = this.pendingPresence
          this.pendingPresence = null
          this.sendPresenceNow(p)
        }
      }, waitMs)
    }
  }

  private sendPresenceNow(p: DiscordPresence): void {
    if (!this.ws || this.ws.readyState !== WS_OPEN) return
    this.lastPresenceSentAt = Date.now()
    this.sendJson({
      op: 3,
      d: buildPresencePayload(p),
    })
  }

  private setStatus(next: DiscordBotConnectionStatus, error?: string): void {
    if (this.status === next && this.lastError === error) return
    this.status = next
    this.lastError = error
    this.opts.onStatusChange?.(next, error)
  }

  private clearHeartbeatTimers(): void {
    if (this.jitterTimer) {
      clearTimeout(this.jitterTimer)
      this.jitterTimer = null
    }
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer)
      this.heartbeatTimer = null
    }
  }

  private clearAllTimers(): void {
    this.clearHeartbeatTimers()
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    if (this.presenceTimer) {
      clearTimeout(this.presenceTimer)
      this.presenceTimer = null
    }
  }

  private openSocket(): void {
    if (this.intentionallyDisconnected) return
    this.clearHeartbeatTimers()
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }

    const base = this.resumeGatewayUrl || this.opts.gatewayUrl || DEFAULT_GATEWAY_URL
    const wsUrl = buildWsUrl(base)
    this.setStatus('connecting')

    let sock: GatewayWebSocketLike
    try {
      sock = this.wsFactory(wsUrl)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      this.opts.onLog?.(`[discord:${this.opts.label}] WebSocket init failed: ${msg}`)
      this.scheduleReconnect()
      return
    }

    this.ws = sock

    sock.addEventListener('message', (ev: { data?: unknown }) => {
      if (this.ws !== sock) return
      this.handleRawMessage(ev?.data)
    })

    sock.addEventListener('error', () => {
      if (this.ws !== sock) return
      this.opts.onLog?.(`[discord:${this.opts.label}] WebSocket error`)
    })

    sock.addEventListener('close', (ev: { code?: number; reason?: string }) => {
      if (this.ws !== sock) return
      this.ws = null
      this.clearHeartbeatTimers()

      if (this.intentionallyDisconnected) {
        this.setStatus('offline')
        return
      }

      const code = typeof ev?.code === 'number' ? ev.code : 1006
      if (NON_RECOVERABLE_CLOSE_CODES.has(code)) {
        const msg =
          code === 4014
            ? 'Disallowed intent (4014): Enable Message Content Intent in Discord Developer Portal → Bot.'
            : code === 4004
              ? 'Authentication failed (4004): Check bot token in ~/.dsh/llms-harness/discord.json.'
              : `Gateway closed with non-recoverable code ${code}`
        this.opts.onLog?.(`[discord:${this.opts.label}] ${msg}`)
        this.setStatus('error', msg)
        return
      }

      if (code === 4007 || code === 4009) {
        // Invalid seq or session timed out -> force fresh Identify
        this.sessionId = null
        this.lastSeq = null
        this.resumeGatewayUrl = null
      }

      this.opts.onLog?.(`[discord:${this.opts.label}] Disconnected (code=${code}); scheduling reconnect`)
      this.scheduleReconnect()
    })
  }

  private scheduleReconnect(delayOverrideMs?: number): void {
    if (this.intentionallyDisconnected) return
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer)
    const idx = Math.min(this.reconnectAttempt, BACKOFF_MS.length - 1)
    const delayMs = delayOverrideMs ?? BACKOFF_MS[idx]
    this.reconnectAttempt += 1
    this.setStatus('connecting')
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null
      if (!this.intentionallyDisconnected) {
        this.openSocket()
      }
    }, delayMs)
  }

  private sendJson(payload: unknown): void {
    if (!this.ws || this.ws.readyState !== WS_OPEN) return
    try {
      this.ws.send(JSON.stringify(payload))
    } catch {}
  }

  private sendHeartbeat(): void {
    if (!this.ws || this.ws.readyState !== WS_OPEN) return
    if (!this.heartbeatAckReceived) {
      // Zombie connection detected -> force close 4000 to trigger Resume
      this.opts.onLog?.(`[discord:${this.opts.label}] Missed HEARTBEAT_ACK; forcing resume`)
      try {
        this.ws.close(4000, 'Heartbeat ACK timeout')
      } catch {}
      return
    }
    this.heartbeatAckReceived = false
    this.sendJson({ op: 1, d: this.lastSeq })
  }

  private startHeartbeat(intervalMs: number): void {
    this.clearHeartbeatTimers()
    this.heartbeatIntervalMs = Math.max(1000, intervalMs)
    this.heartbeatAckReceived = true

    const jitterMs = Math.max(50, Math.floor(Math.random() * this.heartbeatIntervalMs))
    this.jitterTimer = setTimeout(() => {
      this.jitterTimer = null
      if (this.intentionallyDisconnected) return
      this.sendHeartbeat()
      this.heartbeatTimer = setInterval(() => {
        if (this.intentionallyDisconnected) return
        this.sendHeartbeat()
      }, this.heartbeatIntervalMs)
    }, jitterMs)
  }

  private sendIdentifyOrResume(): void {
    if (this.sessionId && this.lastSeq !== null) {
      this.sendJson({
        op: 6,
        d: {
          token: this.opts.token,
          session_id: this.sessionId,
          seq: this.lastSeq,
        },
      })
      return
    }

    this.sendJson({
      op: 2,
      d: {
        token: this.opts.token,
        intents: this.opts.intents,
        properties: {
          os: 'linux',
          browser: 'llms-harness',
          device: 'llms-harness',
        },
        ...(this.currentPresence ? { presence: buildPresencePayload(this.currentPresence) } : {}),
      },
    })
  }

  private handleRawMessage(raw: unknown): void {
    let text = ''
    if (typeof raw === 'string') {
      text = raw
    } else if (raw instanceof Uint8Array) {
      text = Buffer.from(raw).toString('utf8')
    } else if (ArrayBuffer.isView(raw)) {
      text = Buffer.from(new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength)).toString('utf8')
    } else if (raw instanceof ArrayBuffer) {
      text = Buffer.from(raw).toString('utf8')
    } else {
      return
    }

    let msg: { op?: number; t?: string | null; s?: number | null; d?: any }
    try {
      msg = JSON.parse(text)
    } catch {
      return
    }

    if (typeof msg.s === 'number') {
      this.lastSeq = msg.s
    }

    switch (msg.op) {
      case 10: {
        // HELLO
        const interval = typeof msg.d?.heartbeat_interval === 'number' ? msg.d.heartbeat_interval : 41_250
        this.startHeartbeat(interval)
        this.sendIdentifyOrResume()
        break
      }
      case 11: {
        // HEARTBEAT_ACK
        this.heartbeatAckReceived = true
        break
      }
      case 1: {
        // Server-requested immediate heartbeat
        this.sendJson({ op: 1, d: this.lastSeq })
        break
      }
      case 7: {
        // RECONNECT (preserve sessionId & lastSeq for Resume)
        this.opts.onLog?.(`[discord:${this.opts.label}] Received Op 7 RECONNECT`)
        try {
          this.ws?.close(4001, 'Gateway requested reconnect')
        } catch {}
        break
      }
      case 9: {
        // INVALID_SESSION
        const resumable = msg.d === true
        if (!resumable) {
          this.sessionId = null
          this.lastSeq = null
          this.resumeGatewayUrl = null
        }
        this.opts.onLog?.(`[discord:${this.opts.label}] Received Op 9 INVALID_SESSION (resumable=${String(resumable)})`)
        const sock = this.ws
        this.ws = null
        this.clearHeartbeatTimers()
        try {
          sock?.close(4002, 'Invalid session')
        } catch {}
        this.scheduleReconnect(2000)
        break
      }
      case 0: {
        // DISPATCH
        const eventName = typeof msg.t === 'string' ? msg.t : ''
        if (eventName === 'READY') {
          this.reconnectAttempt = 0
          this.sessionId = typeof msg.d?.session_id === 'string' ? msg.d.session_id : null
          this.resumeGatewayUrl =
            typeof msg.d?.resume_gateway_url === 'string' ? msg.d.resume_gateway_url : null
          this.botUserId = typeof msg.d?.user?.id === 'string' ? msg.d.user.id : null
          this.applicationId =
            typeof msg.d?.application?.id === 'string'
              ? msg.d.application.id
              : this.botUserId
          this.setStatus('online')
          if (this.currentPresence) {
            this.lastPresenceSentAt = Date.now()
          }
          this.opts.onReady?.({
            sessionId: this.sessionId ?? '',
            resumeGatewayUrl: this.resumeGatewayUrl ?? undefined,
            botUserId: this.botUserId ?? '',
            applicationId: this.applicationId ?? '',
            username: typeof msg.d?.user?.username === 'string' ? msg.d.user.username : undefined,
          })
        } else if (eventName === 'RESUMED') {
          this.reconnectAttempt = 0
          this.setStatus('online')
        }
        if (eventName) {
          try {
            this.opts.onDispatch?.(eventName, msg.d)
          } catch {}
        }
        break
      }
    }
  }
}
