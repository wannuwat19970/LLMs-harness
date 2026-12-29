/**
 * 4-Bot Private Discord Integration & On-Demand Remote Mode (Phase 3B-3, §6.3).
 *
 * Orchestrates:
 * 1. `Harness` bot (`intents: 1`): Control slash commands (11 commands), ephemeral 30s Confirm/Cancel
 *    button state machine, `#live-session` auto-clear, `ask_user_question` alerts, context-limit
 *    thresholds (80/95/100%), crash alerts, Goal completion cards, GPU job heartbeats, live presence.
 * 2. `Gemma` bot (`intents: GUILDS | GUILD_MESSAGES | MESSAGE_CONTENT`): 2-way `#gemma-chat`
 *    mirrored `No Workspace` DSH session with STRICT NEVER-EVICT (Locked D5) + 20m idle auto-unload.
 * 3. `Qwen4` (`planner`) & `Qwen3.8` (`builder`) bots (`intents: 0`): Presence-only Gateway
 *    connected ONLY while that slot is loaded in VRAM, plus 1-way `discord_send` reporting.
 *
 * SECURITY INVARIANTS:
 * - Tokens read strictly from `~/.dsh/llms-harness/discord.json` (never logged or returned to client).
 * - Owner + guild allowlist checked on EVERY interaction and message.
 * - Strict agent isolation: Harness slash commands NEVER invoke `sessionController.prompt`.
 */
import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import type { DshModelId, RequestTelemetry, TelemetrySnapshot } from '../shared/types.ts'
import { resolveModelEntry } from '../shared/model-registry.ts'
import type { ScheduleService } from '../shared/schedule-core.ts'
import { atomicWriteFile, type ConfigStore } from './config-store.ts'
import type { EngineManager } from './engine.ts'
import type { TelemetryHub } from './telemetry.ts'
import type { VaultService } from './vault-core.ts'
import type { ActiveGpuJobSnapshot, GpuCoordinator } from './gpu-coordinator.ts'
import {
  DiscordRestClient,
  chunkDiscordMarkdown,
  type DiscordActionRow,
  type DiscordEmbed,
  type DiscordMessagePayload,
  type RestFetchFn,
} from './discord-rest.ts'
import {
  DiscordGatewayClient,
  type DiscordBotConnectionStatus,
  type GatewayWebSocketFactory,
} from './discord-gateway.ts'

export interface DiscordSecretsFile {
  guildId: string
  ownerUserId: string
  bots: {
    harness: { token: string }
    assistant: { token: string }
    planner: { token: string }
    builder: { token: string }
  }
  channels: {
    general: string
    announcements: string
    liveSession: string
    gemmaChat: string
    completed: string
  }
  alerts?: {
    contextWarnPct?: number[]
  }
}

export interface DiscordStateFileV1 {
  version: 1
  remindersToDiscord: boolean
  contextWarnPct: [number, number, number]
  gemmaIdleUnloadMin: number
  gpuHeartbeatMin: number
  autoGoalCompletionCard: boolean
  gemmaSessionId: string | null
  activeLiveWorkspaceSessionId: string | null
  lastRemoteModeActive: boolean
  cleanShutdown: boolean
}

export type RemoteModeStatus = 'off' | 'connecting' | 'on' | 'error'

export interface DiscordPublicStatus {
  configured: boolean
  remoteMode: RemoteModeStatus
  error?: string
  bots: {
    harness: { name: string; status: DiscordBotConnectionStatus; error?: string }
    assistant: { name: string; status: DiscordBotConnectionStatus; error?: string }
    planner: { name: string; status: DiscordBotConnectionStatus; error?: string }
    builder: { name: string; status: DiscordBotConnectionStatus; error?: string }
  }
  channels: {
    general: string
    announcements: string
    liveSession: string
    gemmaChat: string
    completed: string
  }
  state: DiscordStateFileV1
}

export interface SessionControllerLike {
  list?: (req: Record<string, unknown>, signal: AbortSignal) => Promise<{
    items: ReadonlyArray<{
      sessionId: string
      running: boolean
      cwd?: string
      updatedAt?: number
    }>
  }>
  create: (req: { cwd?: string; agentPreset?: string }) => Promise<{ sessionId: string }>
  selectModel: (req: { sessionId: string; provider: string; model: string }) => Promise<unknown>
  state: (
    req: { sessionId: string },
    signal: AbortSignal,
  ) => Promise<{ cursor: number; active: boolean; running: boolean; pendingInput?: readonly string[] }>
  prompt: (
    req: {
      requestId: string
      sessionId: string
      mode: 'queue' | 'steer'
      content: ReadonlyArray<{ type: 'text'; text: string }>
      clientTimeZone?: string
    },
    signal: AbortSignal,
  ) => Promise<unknown>
  wait: (
    req: { sessionId: string; afterSeq?: number; timeoutMs?: number; maxMessages?: number },
    signal: AbortSignal,
  ) => Promise<{
    reason: 'idle' | 'input-required' | 'timeout'
    state: { cursor: number; running: boolean }
    output: { records: ReadonlyArray<{ type?: string; event?: { type?: string; seq?: number; data?: any } }> }
  }>
  cancel: (req: { sessionId: string }) => unknown
}

export interface TrackedSessionInfo {
  sessionId: string
  cwd?: string
  modelId?: string
  running: boolean
  waitingForUser: boolean
  turnCount: number
  updatedAt: number
}

export interface DiscordServiceDeps {
  runtimeDir: string
  casualWorkspacePath: string
  configStore: ConfigStore
  engine: EngineManager
  telemetry: TelemetryHub
  gpuCoordinator: GpuCoordinator
  vault: VaultService
  schedule: ScheduleService
  getSessionController: () => SessionControllerLike | undefined
  getInFlightProxyCount: () => number
  onStatusChange?: (status: DiscordPublicStatus) => void
  onLog?: (msg: string) => void
  fetchFn?: RestFetchFn
  webSocketFactory?: GatewayWebSocketFactory
  confirmTimeoutMs?: number
}

interface PendingConfirmation {
  nonce: string
  action: 'load' | 'unload' | 'stop' | 'clear'
  params: Record<string, unknown>
  interactionToken: string
  appId: string
  expiresAt: number
  timer: ReturnType<typeof setTimeout>
}

const EPHEMERAL_FLAG = 64
const COLOR_PURPLE = 0x8b5cf6
const COLOR_BLUE = 0x3b82f6
const COLOR_GREEN = 0x22c55e
const COLOR_AMBER = 0xf59e0b
const COLOR_RED = 0xef4444

const INTENT_GUILDS = 1
const INTENT_GEMMA = 1 | (1 << 9) | (1 << 15) // GUILDS | GUILD_MESSAGES | MESSAGE_CONTENT

function defaultState(alertsPct?: number[]): DiscordStateFileV1 {
  const pct: [number, number, number] =
    Array.isArray(alertsPct) && alertsPct.length === 3
      ? [
          clampInt(alertsPct[0], 10, 100, 80),
          clampInt(alertsPct[1], 10, 100, 95),
          clampInt(alertsPct[2], 10, 100, 100),
        ]
      : [80, 95, 100]
  return {
    version: 1,
    remindersToDiscord: true,
    contextWarnPct: pct,
    gemmaIdleUnloadMin: 20,
    gpuHeartbeatMin: 10,
    autoGoalCompletionCard: true,
    gemmaSessionId: null,
    activeLiveWorkspaceSessionId: null,
    lastRemoteModeActive: false,
    cleanShutdown: true,
  }
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' ? val : Number(val)
  if (!Number.isFinite(n)) return fallback
  return Math.max(min, Math.min(max, Math.round(n)))
}

function normalizePath(p: string | undefined | null): string {
  return p ? p.replace(/[\\/]+$/, '') : ''
}

function formatVramGb(usedMiB: number | null, totalMiB: number | null): string {
  if (usedMiB === null) return 'n/a'
  const u = (usedMiB / 1024).toFixed(1)
  if (totalMiB === null) return `${u} GB`
  return `${u} / ${(totalMiB / 1024).toFixed(1)} GB`
}

function extractTextFromAssistantRecords(
  records: ReadonlyArray<{ type?: string; event?: { type?: string; seq?: number; data?: any } }>,
): string {
  const sorted = [...records].sort((a, b) => (a.event?.seq ?? 0) - (b.event?.seq ?? 0))
  const parts: string[] = []
  for (const rec of sorted) {
    const ev = rec?.event
    if (!ev) continue
    if (ev.type && !ev.type.includes('assistant')) continue
    const data = ev.data
    const content = Array.isArray(data?.content)
      ? data.content
      : Array.isArray(data?.message?.content)
        ? data.message.content
        : []
    const textBlocks: string[] = []
    for (const block of content) {
      if (block && typeof block === 'object' && block.type === 'text' && typeof block.text === 'string') {
        const t = block.text.trim()
        if (t) textBlocks.push(t)
      }
    }
    if (textBlocks.length > 0) {
      parts.push(textBlocks.join('\n'))
    } else if (typeof data?.text === 'string' && data.text.trim()) {
      parts.push(data.text.trim())
    }
  }
  return parts.join('\n\n').trim()
}

export class DiscordService {
  private readonly deps: DiscordServiceDeps
  private readonly secretsPath: string
  private readonly statePath: string
  private readonly confirmTimeoutMs: number

  private secrets: DiscordSecretsFile | null = null
  private state: DiscordStateFileV1
  private remoteMode: RemoteModeStatus = 'off'
  private lastError: string | undefined

  private rest: {
    harness: DiscordRestClient | null
    assistant: DiscordRestClient | null
    planner: DiscordRestClient | null
    builder: DiscordRestClient | null
  } = { harness: null, assistant: null, planner: null, builder: null }

  private gateways: {
    harness: DiscordGatewayClient | null
    assistant: DiscordGatewayClient | null
    planner: DiscordGatewayClient | null
    builder: DiscordGatewayClient | null
  } = { harness: null, assistant: null, planner: null, builder: null }

  private harnessAppId: string | null = null
  private pendingConfirmations = new Map<string, PendingConfirmation>()
  private gemmaQueue: Promise<void> = Promise.resolve()
  private gemmaIdleTimer: ReturnType<typeof setTimeout> | null = null
  private gemmaTurnInFlight = false

  private trackedSessions = new Map<string, TrackedSessionInfo>()
  private latestWorkspaceSessionId: string | null = null
  private notifiedContextThresholdsBySession = new Map<string, Set<number>>()
  private unsubs: Array<() => void> = []

  constructor(deps: DiscordServiceDeps) {
    this.deps = deps
    this.secretsPath = join(deps.runtimeDir, 'discord.json')
    this.statePath = join(deps.runtimeDir, 'discord-state.json')
    this.confirmTimeoutMs = deps.confirmTimeoutMs ?? 30_000

    this.secrets = this.loadSecrets()
    this.state = this.loadState()
    this.initRestClients()

    // Subscribe to engine & telemetry & GPU coordinator updates for live presence + model bot lifecycle
    this.unsubs.push(
      deps.engine.subscribe((engState) => {
        if (this.isRemoteModeActive()) {
          this.syncModelGatewaysAndPresence()
          if (engState.status === 'engine_down' || (engState.status === 'error' && engState.error)) {
            void this.notifyEngineCrash(engState.error || 'llama-server exited unexpectedly')
          }
        }
      }),
      deps.telemetry.subscribe(() => {
        if (this.isRemoteModeActive()) {
          this.updateHarnessPresence()
        }
      }),
      deps.gpuCoordinator.subscribe(() => {
        if (this.isRemoteModeActive()) {
          this.updateHarnessPresence()
        }
      }),
      deps.configStore.subscribe(() => {
        if (this.isRemoteModeActive()) {
          void this.syncSlashCommands()
          this.emitStatus()
        }
      }),
    )
  }

  /**
   * Called once after host startup.
   * Implements crash-recovery invariant (Locked D4):
   * - Clean shutdown (`cleanShutdown: true`) -> always start OFF (zero sockets).
   * - Unexpected crash while ON (`cleanShutdown: false && lastRemoteModeActive: true`) -> auto-restore ON!
   */
  init(): void {
    if (this.secrets && !this.state.cleanShutdown && this.state.lastRemoteModeActive) {
      this.deps.onLog?.('[discord] Unexpected prior shutdown while Remote Mode was ON — auto-restoring Remote Mode')
      void this.setRemoteMode(true)
    } else {
      this.emitStatus()
    }
  }

  isConfigured(): boolean {
    return this.secrets !== null
  }

  isRemoteModeActive(): boolean {
    return this.remoteMode === 'on' || this.remoteMode === 'connecting'
  }

  isRemoteModeOn(): boolean {
    return this.remoteMode === 'on'
  }

  getState(): DiscordStateFileV1 {
    return { ...this.state, contextWarnPct: [...this.state.contextWarnPct] as [number, number, number] }
  }

  getPublicStatus(): DiscordPublicStatus {
    const cfgs = this.deps.configStore.getAll()
    return {
      configured: this.secrets !== null,
      remoteMode: this.remoteMode,
      ...(this.lastError ? { error: this.lastError } : {}),
      bots: {
        harness: {
          name: 'Harness',
          status: this.gateways.harness?.getStatus() ?? 'offline',
          ...(this.gateways.harness?.getLastError() ? { error: this.gateways.harness.getLastError() } : {}),
        },
        assistant: {
          name: cfgs['m/2']?.shortName || 'Gemma',
          status: this.gateways.assistant?.getStatus() ?? 'offline',
          ...(this.gateways.assistant?.getLastError() ? { error: this.gateways.assistant.getLastError() } : {}),
        },
        planner: {
          name: cfgs['m/1']?.shortName || 'Qwen4',
          status: this.gateways.planner?.getStatus() ?? 'offline',
          ...(this.gateways.planner?.getLastError() ? { error: this.gateways.planner.getLastError() } : {}),
        },
        builder: {
          name: cfgs['m/3']?.shortName || 'Qwen3.8',
          status: this.gateways.builder?.getStatus() ?? 'offline',
          ...(this.gateways.builder?.getLastError() ? { error: this.gateways.builder.getLastError() } : {}),
        },
      },
      channels: {
        general: this.secrets?.channels.general ?? '',
        announcements: this.secrets?.channels.announcements ?? '',
        liveSession: this.secrets?.channels.liveSession ?? '',
        gemmaChat: this.secrets?.channels.gemmaChat ?? '',
        completed: this.secrets?.channels.completed ?? '',
      },
      state: this.getState(),
    }
  }

  updateSettings(patch: Record<string, unknown>): DiscordPublicStatus {
    const next: DiscordStateFileV1 = { ...this.state }
    if (typeof patch.remindersToDiscord === 'boolean') {
      next.remindersToDiscord = patch.remindersToDiscord
    }
    if (Array.isArray(patch.contextWarnPct) && patch.contextWarnPct.length === 3) {
      next.contextWarnPct = [
        clampInt(patch.contextWarnPct[0], 10, 100, 80),
        clampInt(patch.contextWarnPct[1], 10, 100, 95),
        clampInt(patch.contextWarnPct[2], 10, 100, 100),
      ]
    }
    if (typeof patch.gemmaIdleUnloadMin === 'number') {
      next.gemmaIdleUnloadMin = clampInt(patch.gemmaIdleUnloadMin, 1, 240, 20)
    }
    if (typeof patch.gpuHeartbeatMin === 'number') {
      next.gpuHeartbeatMin = clampInt(patch.gpuHeartbeatMin, 1, 60, 10)
    }
    if (typeof patch.autoGoalCompletionCard === 'boolean') {
      next.autoGoalCompletionCard = patch.autoGoalCompletionCard
    }
    this.state = next
    this.saveState()
    this.emitStatus()
    return this.getPublicStatus()
  }

  async setRemoteMode(enabled: boolean): Promise<DiscordPublicStatus> {
    if (!this.secrets) {
      this.remoteMode = 'off'
      this.lastError = 'Missing ~/.dsh/llms-harness/discord.json'
      this.emitStatus()
      return this.getPublicStatus()
    }

    if (!enabled) {
      this.disconnectAllGateways()
      this.clearPendingConfirmations()
      this.clearGemmaIdleTimer()
      this.remoteMode = 'off'
      this.lastError = undefined
      this.state = {
        ...this.state,
        lastRemoteModeActive: false,
        cleanShutdown: true,
      }
      this.saveState()
      this.emitStatus()
      return this.getPublicStatus()
    }

    // Turning Remote Mode ON
    this.lastError = undefined
    this.remoteMode = 'connecting'
    this.state = {
      ...this.state,
      lastRemoteModeActive: true,
      cleanShutdown: false,
    }
    this.saveState()
    this.emitStatus()

    this.ensureGatewaysCreated()
    this.gateways.harness?.connect()
    this.gateways.assistant?.connect()
    this.syncModelGatewaysAndPresence()

    return this.getPublicStatus()
  }

  /**
   * Clean shutdown handler (process exit or Cordis fiber reload).
   * Sets `cleanShutdown = true` so the next normal boot starts cleanly in local OFF mode,
   * and closes all sockets & timers with zero leaks.
   */
  shutdownClean(): void {
    for (const unsub of this.unsubs) {
      try { unsub() } catch {}
    }
    this.unsubs = []
    this.clearPendingConfirmations()
    this.clearGemmaIdleTimer()
    this.disconnectAllGateways()
    this.remoteMode = 'off'
    this.state = {
      ...this.state,
      cleanShutdown: true,
    }
    this.saveState()
  }

  async sendTestAlert(): Promise<{ ok: boolean; error?: string }> {
    if (!this.secrets || !this.rest.harness) {
      return { ok: false, error: 'Discord is not configured (~/.dsh/llms-harness/discord.json missing).' }
    }
    const chId = this.secrets.channels.announcements
    if (!chId) {
      return { ok: false, error: 'Missing channels.announcements in discord.json.' }
    }
    try {
      const eng = this.deps.engine.getState()
      const tel = this.deps.telemetry.getSnapshot()
      await this.rest.harness.sendMessage(chId, {
        content: `<@${this.secrets.ownerUserId}>`,
        embeds: [
          {
            title: 'LLMs Harness — Test Alert',
            description: 'Harness bot → `#announcements` delivery is verified.',
            color: COLOR_PURPLE,
            fields: [
              {
                name: 'Remote Mode',
                value: this.remoteMode.toUpperCase(),
                inline: true,
              },
              {
                name: 'GPU / Model',
                value: eng.modelId
                  ? `${this.getSlotDisplayName(eng.modelId)} (${formatVramGb(tel.system.vramUsedMiB, tel.system.vramTotalMiB)})`
                  : 'Idle · 0 MiB VRAM',
                inline: true,
              },
            ],
            timestamp: new Date().toISOString(),
          },
        ],
      })
      return { ok: true }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }
  }

  /* ── Session & Event Hooks from Host (`src/index.ts`) ───────────────────── */

  trackSessionEvent(session: { id?: string; header?: { cwd?: string | null } } | undefined, event: { type?: string; data?: any }): void {
    const sid = session?.id
    if (!sid) return
    const cwd = session?.header?.cwd ?? undefined
    const isCasual = normalizePath(cwd) === normalizePath(this.deps.casualWorkspacePath)
    const cur = this.trackedSessions.get(sid) ?? {
      sessionId: sid,
      cwd,
      running: false,
      waitingForUser: false,
      turnCount: 0,
      updatedAt: Date.now(),
    }
    if (cwd) cur.cwd = cwd
    cur.updatedAt = Date.now()

    if (event.type === 'model/selection' && typeof event.data?.model === 'string') {
      cur.modelId = event.data.model
    } else if (event.type === 'turn/start') {
      cur.running = true
      cur.waitingForUser = false
      cur.turnCount += 1
      if (!isCasual) {
        this.latestWorkspaceSessionId = sid
        void this.handleWorkspaceTurnStart(sid, cwd, cur.modelId)
      }
    } else if (event.type === 'turn/end' || event.type === 'turn/error' || event.type === 'turn/cancel') {
      cur.running = false
      cur.waitingForUser = false
    } else if (event.type === 'goal/change') {
      const op = event.data?.operation
      const phase = event.data?.goal?.phase ?? event.data?.phase
      if (op === 'complete' || phase === 'complete') {
        const objective =
          typeof event.data?.goal?.objective === 'string'
            ? event.data.goal.objective
            : typeof event.data?.objective === 'string'
              ? event.data.objective
              : 'Goal completed'
        void this.onGoalCompleted({
          sessionId: sid,
          cwd,
          modelId: cur.modelId,
          objective,
          turnCount: cur.turnCount,
        })
      }
    }

    this.trackedSessions.set(sid, cur)
  }

  async onAskUserQuestion(
    request: {
      questions?: Array<{
        header?: string
        question?: string
        options?: Array<{ label: string; description?: string }>
      }>
      agent?: { id?: string; session?: { id?: string; header?: { cwd?: string | null } } }
    },
    workspaceCwd?: string,
  ): Promise<void> {
    const sid = request.agent?.session?.id ?? request.agent?.id
    if (sid) {
      const info = this.trackedSessions.get(sid)
      if (info) {
        info.waitingForUser = true
        info.updatedAt = Date.now()
      }
    }
    if (!this.isRemoteModeOn() || !this.secrets || !this.rest.harness) return
    const liveCh = this.secrets.channels.liveSession
    if (!liveCh) return

    const questions = Array.isArray(request.questions) ? request.questions : []
    const fields = questions.slice(0, 6).map((q, idx) => {
      const opts = Array.isArray(q.options) && q.options.length > 0
        ? `\nOptions: ${q.options.map((o) => `\`${o.label}\``).join(' · ')}`
        : ''
      return {
        name: q.header ? `${idx + 1}. ${q.header}` : `Question ${idx + 1}`,
        value: `${(q.question ?? '').slice(0, 800)}${opts}`.slice(0, 1024),
      }
    })

    const folder = workspaceCwd ? basename(workspaceCwd) : 'Workspace'
    await this.rest.harness
      .sendMessage(liveCh, {
        content: `<@${this.secrets.ownerUserId}> Waiting for your input in **${folder}**`,
        embeds: [
          {
            title: 'Agent Question — Input Required',
            color: COLOR_AMBER,
            fields: fields.length > 0 ? fields : [{ name: 'Prompt', value: 'Agent is waiting for user input in DSH.' }],
            footer: { text: 'Answer in DSH Web UI (alert-only in v1)' },
            timestamp: new Date().toISOString(),
          },
        ],
      })
      .catch(() => {})
  }

  async onProxyTelemetry(record: RequestTelemetry, sessionId?: string): Promise<void> {
    if (!this.isRemoteModeOn() || !this.secrets || !this.rest.harness) return
    this.updateHarnessPresence()

    if (!record.ctxSize || record.ctxSize <= 0 || !record.ctxUsed) return
    const pct = Math.round((record.ctxUsed / record.ctxSize) * 100)
    const key = sessionId || record.modelId || 'default'
    let notified = this.notifiedContextThresholdsBySession.get(key)
    if (!notified) {
      notified = new Set<number>()
      this.notifiedContextThresholdsBySession.set(key, notified)
    }

    const [t0, t1, t2] = this.state.contextWarnPct
    const thresholds = [
      { pct: t0, ping: false, color: COLOR_BLUE, label: 'Info' },
      { pct: t1, ping: true, color: COLOR_AMBER, label: 'High' },
      { pct: t2, ping: true, color: COLOR_RED, label: 'Critical' },
    ]

    for (const th of thresholds) {
      if (pct >= th.pct && !notified.has(th.pct)) {
        notified.add(th.pct)
        const modelName = this.getSlotDisplayName(record.modelId)
        const usedK = `${Math.round(record.ctxUsed / 1000)}K`
        const maxK = `${Math.round(record.ctxSize / 1000)}K`
        const embed: DiscordEmbed = {
          title: `Context ${th.label}: ${pct}% (${modelName})`,
          description: `Context reached **${pct}%** (${usedK} / ${maxK} tokens).`,
          color: th.color,
          timestamp: new Date().toISOString(),
        }
        if (this.secrets.channels.announcements) {
          await this.rest.harness
            .sendMessage(this.secrets.channels.announcements, {
              ...(th.ping ? { content: `<@${this.secrets.ownerUserId}>` } : {}),
              embeds: [embed],
            })
            .catch(() => {})
        }
        if (this.secrets.channels.liveSession) {
          await this.rest.harness
            .sendMessage(this.secrets.channels.liveSession, {
              content: `Context ${pct}% on **${modelName}** (${usedK} / ${maxK} tok)${th.ping ? ' — consider starting a fresh session soon.' : ''}`,
            })
            .catch(() => {})
        }
      }
    }
  }

  async onGoalCompleted(info: {
    sessionId: string
    cwd?: string
    modelId?: string
    objective: string
    turnCount?: number
  }): Promise<void> {
    if (!this.isRemoteModeOn() || !this.secrets || !this.rest.harness) return
    if (!this.state.autoGoalCompletionCard) return
    const ch = this.secrets.channels.completed
    if (!ch) return
    const folder = info.cwd ? basename(info.cwd) : 'Workspace'
    const modelName = info.modelId ? this.getSlotDisplayName(info.modelId) : this.getLoadedModelLabel()

    await this.rest.harness
      .sendMessage(ch, {
        embeds: [
          {
            title: `Goal Complete · ${folder}`,
            description: info.objective.slice(0, 1500),
            color: COLOR_GREEN,
            fields: [
              { name: 'Model', value: modelName, inline: true },
              { name: 'Turns', value: String(info.turnCount ?? 0), inline: true },
            ],
            timestamp: new Date().toISOString(),
          },
        ],
      })
      .catch(() => {})
  }

  /* ── GPU Job Lifecycle Hooks (called by Milestone 3B-4 `run_gpu_job`) ───── */

  async onGpuJobStarted(job: ActiveGpuJobSnapshot): Promise<void> {
    if (!this.isRemoteModeOn() || !this.secrets || !this.rest.harness) return
    this.updateHarnessPresence()
    if (!this.secrets.channels.liveSession) return
    await this.rest.harness
      .sendMessage(this.secrets.channels.liveSession, {
        embeds: [
          {
            title: `GPU Job Started · ${job.title}`,
            description: `Yielding local LLM VRAM to run:\n\`\`\`bash\n${job.command.slice(0, 600)}\n\`\`\``,
            color: COLOR_PURPLE,
            fields: [
              { name: 'Timeout', value: `${job.timeoutMin} min`, inline: true },
              { name: 'Workspace', value: basename(job.cwd), inline: true },
            ],
            timestamp: new Date().toISOString(),
          },
        ],
      })
      .catch(() => {})
  }

  async onGpuJobHeartbeat(job: ActiveGpuJobSnapshot, tel: TelemetrySnapshot): Promise<void> {
    if (!this.isRemoteModeOn() || !this.secrets || !this.rest.harness) return
    this.updateHarnessPresence()
    if (!this.secrets.channels.liveSession) return
    const elapsedMin = Math.max(1, Math.round((Date.now() - job.startedAt) / 60_000))
    const metricEntries = Object.entries(job.lastMetrics)
    const metricText =
      metricEntries.length > 0
        ? metricEntries.map(([k, v]) => `\`${k}=${v}\``).join(' · ')
        : 'No structured metrics parsed yet'
    const tail = job.lastLogTail.slice(-6).join('\n').slice(0, 900)
    await this.rest.harness
      .sendMessage(this.secrets.channels.liveSession, {
        embeds: [
          {
            title: `GPU Job Heartbeat · ${job.title} (${elapsedMin}m)`,
            color: COLOR_BLUE,
            fields: [
              {
                name: 'GPU',
                value: `${formatVramGb(tel.system.vramUsedMiB, tel.system.vramTotalMiB)} · ${tel.system.gpuUtilPct ?? '?'}% util · ${tel.system.gpuTempC !== null ? `${Math.round(tel.system.gpuTempC)}°C` : '?°C'}`,
                inline: false,
              },
              { name: 'Latest Metrics', value: metricText.slice(0, 1024), inline: false },
              ...(tail ? [{ name: 'Recent Log', value: `\`\`\`\n${tail}\n\`\`\``, inline: false }] : []),
            ],
            timestamp: new Date().toISOString(),
          },
        ],
      })
      .catch(() => {})
  }

  async onGpuJobFinished(
    job: ActiveGpuJobSnapshot,
    result: {
      status: 'succeeded' | 'failed' | 'timeout' | 'aborted'
      exitCode: number | null
      durationSec: number
      parsedMetrics: Record<string, string>
      logTail: string[]
    },
  ): Promise<void> {
    if (!this.isRemoteModeOn() || !this.secrets || !this.rest.harness) return
    this.updateHarnessPresence()

    const durMin = `${(result.durationSec / 60).toFixed(1)} min`
    const color =
      result.status === 'succeeded'
        ? COLOR_GREEN
        : result.status === 'aborted'
          ? COLOR_AMBER
          : COLOR_RED
    const metricEntries = Object.entries(result.parsedMetrics)
    const metricStr =
      metricEntries.length > 0
        ? metricEntries.map(([k, v]) => `\`${k}=${v}\``).join(' · ')
        : 'None'
    const embed: DiscordEmbed = {
      title: `GPU Job ${result.status.toUpperCase()} · ${job.title}`,
      description:
        result.status === 'aborted'
          ? 'Aborted by user. Process group terminated; VRAM left idle at **0 MiB**.'
          : `Finished with exit code \`${String(result.exitCode)}\` in **${durMin}**.`,
      color,
      fields: [
        { name: 'Parsed Metrics', value: metricStr.slice(0, 1024), inline: false },
      ],
      timestamp: new Date().toISOString(),
    }

    if (this.secrets.channels.announcements) {
      await this.rest.harness
        .sendMessage(this.secrets.channels.announcements, {
          content: `<@${this.secrets.ownerUserId}>`,
          embeds: [embed],
        })
        .catch(() => {})
    }
    if (this.secrets.channels.liveSession) {
      const tail = result.logTail.slice(-8).join('\n').slice(0, 900)
      await this.rest.harness
        .sendMessage(this.secrets.channels.liveSession, {
          embeds: [
            {
              ...embed,
              fields: [
                ...(embed.fields ?? []),
                ...(tail ? [{ name: 'Log Tail', value: `\`\`\`\n${tail}\n\`\`\``, inline: false }] : []),
              ],
            },
          ],
        })
        .catch(() => {})
    }
  }

  /* ── 1-Way Agent Reporting (`discord_send` tool) ────────────────────────── */

  async sendAgentReport(args: {
    role: 'planner' | 'coder'
    channel: 'live-session' | 'completed'
    title?: string
    message: string
    attachments?: string[]
  }): Promise<{ sent: boolean; chunks: number; channelId?: string; reason?: string }> {
    if (!this.isRemoteModeOn()) {
      return {
        sent: false,
        chunks: 0,
        reason: 'Discord Remote Mode is OFF (user is at the PC). Message was not sent.',
      }
    }
    if (!this.secrets) {
      return { sent: false, chunks: 0, reason: 'Discord is not configured.' }
    }
    const channelId =
      args.channel === 'completed'
        ? this.secrets.channels.completed
        : this.secrets.channels.liveSession
    if (!channelId) {
      return { sent: false, chunks: 0, reason: `Channel "${args.channel}" not configured in discord.json.` }
    }

    const client =
      args.role === 'planner'
        ? (this.rest.planner ?? this.rest.harness)
        : (this.rest.builder ?? this.rest.harness)
    if (!client) {
      return { sent: false, chunks: 0, reason: 'Bot REST client unavailable.' }
    }

    const header = args.title?.trim() ? `**${args.title.trim()}**\n\n` : ''
    const chunks = chunkDiscordMarkdown(`${header}${args.message}`, 1900)
    if (chunks.length === 0) {
      return { sent: false, chunks: 0, reason: 'Message body is empty.' }
    }

    for (let i = 0; i < chunks.length; i++) {
      const isLast = i === chunks.length - 1
      await client.sendMessage(
        channelId,
        { content: chunks[i] },
        isLast ? args.attachments : undefined,
      )
    }

    return { sent: true, chunks: chunks.length, channelId }
  }

  /* ── Internal Helpers: Persistence & Gateways ───────────────────────────── */

  private loadSecrets(): DiscordSecretsFile | null {
    if (!existsSync(this.secretsPath)) return null
    try {
      const parsed = JSON.parse(readFileSync(this.secretsPath, 'utf8')) as Partial<DiscordSecretsFile>
      if (
        !parsed?.guildId ||
        !parsed?.ownerUserId ||
        !parsed?.bots?.harness?.token ||
        !parsed?.channels?.announcements
      ) {
        return null
      }
      return {
        guildId: String(parsed.guildId),
        ownerUserId: String(parsed.ownerUserId),
        bots: {
          harness: { token: String(parsed.bots.harness.token) },
          assistant: { token: String(parsed.bots.assistant?.token ?? '') },
          planner: { token: String(parsed.bots.planner?.token ?? '') },
          builder: { token: String(parsed.bots.builder?.token ?? '') },
        },
        channels: {
          general: String(parsed.channels.general ?? ''),
          announcements: String(parsed.channels.announcements ?? ''),
          liveSession: String(parsed.channels.liveSession ?? ''),
          gemmaChat: String(parsed.channels.gemmaChat ?? ''),
          completed: String(parsed.channels.completed ?? ''),
        },
        alerts: parsed.alerts,
      }
    } catch {
      return null
    }
  }

  private loadState(): DiscordStateFileV1 {
    const base = defaultState(this.secrets?.alerts?.contextWarnPct)
    if (!existsSync(this.statePath)) return base
    try {
      const parsed = JSON.parse(readFileSync(this.statePath, 'utf8')) as Partial<DiscordStateFileV1>
      return {
        version: 1,
        remindersToDiscord: parsed.remindersToDiscord !== false,
        contextWarnPct:
          Array.isArray(parsed.contextWarnPct) && parsed.contextWarnPct.length === 3
            ? [
                clampInt(parsed.contextWarnPct[0], 10, 100, base.contextWarnPct[0]),
                clampInt(parsed.contextWarnPct[1], 10, 100, base.contextWarnPct[1]),
                clampInt(parsed.contextWarnPct[2], 10, 100, base.contextWarnPct[2]),
              ]
            : base.contextWarnPct,
        gemmaIdleUnloadMin: clampInt(parsed.gemmaIdleUnloadMin, 1, 240, base.gemmaIdleUnloadMin),
        gpuHeartbeatMin: clampInt(parsed.gpuHeartbeatMin, 1, 60, base.gpuHeartbeatMin),
        autoGoalCompletionCard: parsed.autoGoalCompletionCard !== false,
        gemmaSessionId: typeof parsed.gemmaSessionId === 'string' ? parsed.gemmaSessionId : null,
        activeLiveWorkspaceSessionId:
          typeof parsed.activeLiveWorkspaceSessionId === 'string'
            ? parsed.activeLiveWorkspaceSessionId
            : null,
        lastRemoteModeActive: Boolean(parsed.lastRemoteModeActive),
        cleanShutdown: parsed.cleanShutdown !== false,
      }
    } catch {
      return base
    }
  }

  private saveState(): void {
    try {
      atomicWriteFile(this.statePath, JSON.stringify(this.state, null, 2) + '\n')
    } catch {}
  }

  private initRestClients(): void {
    if (!this.secrets) return
    const opts = this.deps.fetchFn ? { fetchFn: this.deps.fetchFn } : undefined
    this.rest.harness = new DiscordRestClient(this.secrets.bots.harness.token, opts)
    this.rest.assistant = this.secrets.bots.assistant.token
      ? new DiscordRestClient(this.secrets.bots.assistant.token, opts)
      : null
    this.rest.planner = this.secrets.bots.planner.token
      ? new DiscordRestClient(this.secrets.bots.planner.token, opts)
      : null
    this.rest.builder = this.secrets.bots.builder.token
      ? new DiscordRestClient(this.secrets.bots.builder.token, opts)
      : null
  }

  private ensureGatewaysCreated(): void {
    if (!this.secrets) return
    const wsFactory = this.deps.webSocketFactory

    if (!this.gateways.harness) {
      this.gateways.harness = new DiscordGatewayClient({
        label: 'harness',
        token: this.secrets.bots.harness.token,
        intents: INTENT_GUILDS,
        initialPresence: this.computeHarnessPresence(),
        webSocketFactory: wsFactory,
        onLog: this.deps.onLog,
        onReady: (info) => {
          this.harnessAppId = info.applicationId || info.botUserId
          this.remoteMode = 'on'
          this.lastError = undefined
          this.emitStatus()
          void this.syncSlashCommands()
          this.updateHarnessPresence()
        },
        onDispatch: (eventName, data) => {
          if (eventName === 'INTERACTION_CREATE') {
            void this.handleInteraction(data)
          }
        },
        onStatusChange: (status, err) => {
          if (status === 'error') {
            this.remoteMode = 'error'
            this.lastError = err
          } else if (status === 'online' && this.isRemoteModeActive()) {
            this.remoteMode = 'on'
            this.lastError = undefined
          }
          this.emitStatus()
        },
      })
    }

    if (!this.gateways.assistant && this.secrets.bots.assistant.token) {
      this.gateways.assistant = new DiscordGatewayClient({
        label: 'assistant',
        token: this.secrets.bots.assistant.token,
        intents: INTENT_GEMMA,
        initialPresence: {
          status: this.deps.engine.getState().modelId === '2' ? 'online' : 'idle',
          activityName:
            this.deps.engine.getState().modelId === '2'
              ? 'Loaded in VRAM · #gemma-chat'
              : 'Standby · #gemma-chat',
          activityType: 3,
        },
        webSocketFactory: wsFactory,
        onLog: this.deps.onLog,
        onDispatch: (eventName, data) => {
          if (eventName === 'MESSAGE_CREATE') {
            this.handleAssistantMessageCreate(data)
          }
        },
        onStatusChange: () => this.emitStatus(),
      })
    }

    if (!this.gateways.planner && this.secrets.bots.planner.token) {
      this.gateways.planner = new DiscordGatewayClient({
        label: 'planner',
        token: this.secrets.bots.planner.token,
        intents: 0,
        initialPresence: {
          status: 'online',
          activityName: `${this.getSlotDisplayName('1')} · Active in VRAM`,
          activityType: 3,
        },
        webSocketFactory: wsFactory,
        onLog: this.deps.onLog,
        onStatusChange: () => this.emitStatus(),
      })
    }

    if (!this.gateways.builder && this.secrets.bots.builder.token) {
      this.gateways.builder = new DiscordGatewayClient({
        label: 'builder',
        token: this.secrets.bots.builder.token,
        intents: 0,
        initialPresence: {
          status: 'online',
          activityName: `${this.getSlotDisplayName('3')} · Active in VRAM`,
          activityType: 3,
        },
        webSocketFactory: wsFactory,
        onLog: this.deps.onLog,
        onStatusChange: () => this.emitStatus(),
      })
    }
  }

  private disconnectAllGateways(): void {
    this.gateways.harness?.disconnect()
    this.gateways.assistant?.disconnect()
    this.gateways.planner?.disconnect()
    this.gateways.builder?.disconnect()
  }

  private syncModelGatewaysAndPresence(): void {
    if (!this.isRemoteModeActive()) return
    const eng = this.deps.engine.getState()
    const loadedId = eng.status === 'ready' ? eng.modelId : undefined

    // Gemma (`assistant`) stays connected while Remote Mode ON: online when loaded, idle when unloaded
    this.gateways.assistant?.updatePresence(
      loadedId === '2' ? 'online' : 'idle',
      loadedId === '2' ? `${this.getSlotDisplayName('2')} · Loaded in VRAM` : 'Standby · #gemma-chat',
      3,
    )

    // Planner (`m/1`) presence-only bot connects ONLY while m/1 is loaded in VRAM
    if (loadedId === '1') {
      this.gateways.planner?.connect()
      this.gateways.planner?.updatePresence('online', `${this.getSlotDisplayName('1')} · In VRAM`, 3)
    } else if (this.gateways.planner && this.gateways.planner.getStatus() !== 'offline') {
      this.gateways.planner.disconnect()
    }

    // Builder (`m/3`) presence-only bot connects ONLY while m/3 is loaded in VRAM
    if (loadedId === '3') {
      this.gateways.builder?.connect()
      this.gateways.builder?.updatePresence('online', `${this.getSlotDisplayName('3')} · In VRAM`, 3)
    } else if (this.gateways.builder && this.gateways.builder.getStatus() !== 'offline') {
      this.gateways.builder.disconnect()
    }

    this.updateHarnessPresence()
  }

  private computeHarnessPresence(): { status: 'online' | 'idle' | 'dnd'; activityName: string; activityType: number } {
    const job = this.deps.gpuCoordinator.getActiveGpuJob()
    if (job) {
      const elapsedMin = Math.max(0, Math.round((Date.now() - job.startedAt) / 60_000))
      return {
        status: 'dnd',
        activityName: `GPU Job: ${job.title} · ${elapsedMin}m`,
        activityType: 3,
      }
    }
    const eng = this.deps.engine.getState()
    const tel = this.deps.telemetry.getSnapshot()
    if (eng.status === 'ready' && eng.modelId) {
      const shortName = this.getSlotShortName(eng.modelId)
      const latest = tel.latestRequest
      const ctxPct =
        latest && latest.ctxSize > 0 ? Math.round((latest.ctxUsed / latest.ctxSize) * 100) : 0
      const vramGb =
        tel.system.vramUsedMiB !== null ? (tel.system.vramUsedMiB / 1024).toFixed(1) : '0.0'
      return {
        status: 'online',
        activityName: `${shortName} · ${ctxPct}% ctx · ${vramGb} GB VRAM`,
        activityType: 3,
      }
    }
    return {
      status: 'idle',
      activityName: 'Idle · 0 MiB VRAM',
      activityType: 3,
    }
  }

  private updateHarnessPresence(): void {
    const p = this.computeHarnessPresence()
    this.gateways.harness?.updatePresence(p.status, p.activityName, p.activityType)
  }

  private emitStatus(): void {
    this.deps.onStatusChange?.(this.getPublicStatus())
  }

  private getSlotDisplayName(modelIdOrName: string): string {
    const cfg = this.deps.configStore.getByIdOrName(modelIdOrName)
    if (cfg?.displayName) return cfg.displayName
    return resolveModelEntry(modelIdOrName)?.displayName ?? modelIdOrName
  }

  private getSlotShortName(modelIdOrName: string): string {
    const cfg = this.deps.configStore.getByIdOrName(modelIdOrName)
    if (cfg?.shortName) return cfg.shortName
    return resolveModelEntry(modelIdOrName)?.shortName ?? modelIdOrName
  }

  private getLoadedModelLabel(): string {
    const eng = this.deps.engine.getState()
    if (eng.status === 'ready' && eng.modelId) {
      return this.getSlotDisplayName(eng.modelId)
    }
    return 'Idle · 0 MiB VRAM'
  }

  /* ── `#live-session` Auto-Clear & Crash Notifications ───────────────────── */

  private async handleWorkspaceTurnStart(
    sessionId: string,
    workspaceCwd: string | undefined,
    modelId: string | undefined,
  ): Promise<void> {
    if (!this.isRemoteModeOn() || !this.secrets || !this.rest.harness) return
    if (this.state.activeLiveWorkspaceSessionId === sessionId) return

    this.state = { ...this.state, activeLiveWorkspaceSessionId: sessionId }
    this.saveState()
    this.notifiedContextThresholdsBySession.delete(sessionId)

    const liveCh = this.secrets.channels.liveSession
    if (!liveCh) return

    await this.rest.harness.clearChannel(liveCh).catch(() => {})
    const folder = workspaceCwd ? basename(workspaceCwd) : 'Workspace'
    const modelName = modelId ? this.getSlotDisplayName(modelId) : this.getLoadedModelLabel()
    await this.rest.harness
      .sendMessage(liveCh, {
        embeds: [
          {
            title: `Session Started · ${folder} · ${modelName}`,
            description: `Workspace: \`${workspaceCwd || folder}\``,
            color: COLOR_PURPLE,
            timestamp: new Date().toISOString(),
          },
        ],
      })
      .catch(() => {})
  }

  private async notifyEngineCrash(errorMsg: string): Promise<void> {
    if (!this.isRemoteModeOn() || !this.secrets || !this.rest.harness) return
    const ch = this.secrets.channels.announcements
    if (!ch) return
    await this.rest.harness
      .sendMessage(ch, {
        content: `<@${this.secrets.ownerUserId}>`,
        embeds: [
          {
            title: 'Engine Alert — llama-server Error',
            description: errorMsg.slice(0, 1500),
            color: COLOR_RED,
            timestamp: new Date().toISOString(),
          },
        ],
      })
      .catch(() => {})
  }

  /* ── Slash Command Sync & Interaction Handling (`Harness` Bot) ──────────── */

  private buildSlashCommands(): unknown[] {
    const cfgs = this.deps.configStore.getAll()
    const choices = [
      { name: `m/1 ${cfgs['m/1']?.displayName || 'Qwen4-35B-A3B'}`, value: '1' },
      { name: `m/2 ${cfgs['m/2']?.displayName || 'Gemma4-26B-A4B'}`, value: '2' },
      { name: `m/3 ${cfgs['m/3']?.displayName || 'Qwen3.8-27B'}`, value: '3' },
    ]
    return [
      { name: 'status', description: 'Show GPU, VRAM, active model, session & telemetry status', type: 1 },
      { name: 'models', description: 'List configured local models & loaded status', type: 1 },
      { name: 'session', description: 'Show active workspace session state', type: 1 },
      {
        name: 'logs',
        description: 'Tail recent GPU job or llama-server log lines',
        type: 1,
        options: [
          {
            name: 'lines',
            description: 'Number of lines (1-60, default 20)',
            type: 4,
            required: false,
            min_value: 1,
            max_value: 60,
          },
        ],
      },
      { name: 'agenda', description: 'Show overdue, today & upcoming schedule items (zero VRAM)', type: 1 },
      {
        name: 'vault',
        description: 'Search the local Markdown knowledge vault (zero VRAM)',
        type: 1,
        options: [
          { name: 'query', description: 'Search keywords', type: 3, required: true },
        ],
      },
      { name: 'new', description: 'Reset the mirrored #gemma-chat No Workspace session', type: 1 },
      {
        name: 'load',
        description: 'Load a local LLM into VRAM (ephemeral confirmation)',
        type: 1,
        options: [
          { name: 'model', description: 'Target model slot', type: 3, required: true, choices },
        ],
      },
      {
        name: 'unload',
        description: 'Unload active LLM back to 0 MiB VRAM (ephemeral confirmation)',
        type: 1,
        options: [
          { name: 'force', description: 'Cancel any active turn before unloading', type: 5, required: false },
        ],
      },
      { name: 'stop', description: 'Abort active GPU job or running agent turn (ephemeral confirmation)', type: 1 },
      { name: 'clear', description: 'Bulk-clear #live-session messages (ephemeral confirmation)', type: 1 },
    ]
  }

  async syncSlashCommands(): Promise<void> {
    if (!this.secrets || !this.rest.harness || !this.harnessAppId) return
    try {
      await this.rest.harness.syncGuildCommands(
        this.harnessAppId,
        this.secrets.guildId,
        this.buildSlashCommands(),
      )
    } catch (err) {
      this.deps.onLog?.(`[discord] Failed to sync guild slash commands: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  /**
   * Public entry point (also exercised directly by unit tests) for `INTERACTION_CREATE`.
   * Enforces strict owner + guild allowlist AND strict agent isolation!
   */
  async handleInteraction(interaction: any): Promise<boolean> {
    if (!this.secrets || !this.rest.harness) return false
    const guildId = String(interaction?.guild_id ?? '')
    const userId = String(interaction?.member?.user?.id ?? interaction?.user?.id ?? '')

    // Strict owner + guild allowlist: drop everything else silently
    if (guildId !== this.secrets.guildId || userId !== this.secrets.ownerUserId) {
      return false
    }

    const interactionId = String(interaction.id ?? '')
    const interactionToken = String(interaction.token ?? '')
    const channelId = String(interaction.channel_id ?? '')
    const appId = String(interaction.application_id ?? this.harnessAppId ?? '')

    if (interaction.type === 2) {
      const cmdName = String(interaction.data?.name ?? '')
      const options = Array.isArray(interaction.data?.options)
        ? (interaction.data.options as Array<{ name: string; value: unknown }>)
        : []
      await this.handleSlashCommand({
        cmdName,
        options,
        interactionId,
        interactionToken,
        channelId,
        appId,
      })
      return true
    }

    if (interaction.type === 3) {
      const customId = String(interaction.data?.custom_id ?? '')
      await this.handleButtonInteraction({
        customId,
        interactionId,
        interactionToken,
      })
      return true
    }

    return false
  }

  private async handleSlashCommand(args: {
    cmdName: string
    options: Array<{ name: string; value: unknown }>
    interactionId: string
    interactionToken: string
    channelId: string
    appId: string
  }): Promise<void> {
    if (!this.secrets || !this.rest.harness) return
    const { cmdName, options, interactionId, interactionToken, channelId, appId } = args
    const inLiveSession = channelId === this.secrets.channels.liveSession
    const readOnlyFlags = inLiveSession ? EPHEMERAL_FLAG : undefined
    const getOpt = (name: string) => options.find((o) => o.name === name)?.value

    if (cmdName === 'status') {
      const eng = this.deps.engine.getState()
      const tel = this.deps.telemetry.getSnapshot()
      const job = this.deps.gpuCoordinator.getActiveGpuJob()
      const sess = this.getActiveSessionSummary()
      const latest = tel.latestRequest
      const ctxText =
        latest && latest.ctxSize > 0
          ? `${Math.round((latest.ctxUsed / latest.ctxSize) * 100)}% (${Math.round(latest.ctxUsed / 1000)}K / ${Math.round(latest.ctxSize / 1000)}K)`
          : '—'
      const speedText = latest
        ? `Prefill ${latest.prefillTps ? latest.prefillTps.toFixed(0) : '—'} t/s · Decode ${latest.decodeTps ? latest.decodeTps.toFixed(1) : '—'} t/s`
        : '—'
      const fields = [
        { name: 'Model', value: this.getLoadedModelLabel(), inline: true },
        { name: 'Engine', value: eng.status, inline: true },
        {
          name: 'Session',
          value: sess
            ? `${sess.waitingForUser ? 'waiting' : sess.running ? 'running' : 'idle'} · ${basename(sess.cwd || 'Workspace')}`
            : 'idle',
          inline: true,
        },
        { name: 'Context', value: ctxText, inline: true },
        { name: 'Speed', value: speedText, inline: true },
        {
          name: 'VRAM / GPU',
          value: `${formatVramGb(tel.system.vramUsedMiB, tel.system.vramTotalMiB)} · ${tel.system.gpuTempC !== null ? `${Math.round(tel.system.gpuTempC)}°C` : '—'} · ${tel.system.gpuUtilPct ?? '—'}%`,
          inline: true,
        },
        {
          name: 'System RAM (llama)',
          value: tel.system.llamaRssMiB !== null ? `${(tel.system.llamaRssMiB / 1024).toFixed(1)} GB` : '0.0 GB',
          inline: true,
        },
      ]
      if (job) {
        const elapsedMin = Math.max(0, Math.round((Date.now() - job.startedAt) / 60_000))
        fields.push({
          name: 'Active GPU Job',
          value: `**${job.title}** (${elapsedMin}m / ${job.timeoutMin}m)`,
          inline: false,
        })
      }
      await this.rest.harness.respondInteraction(interactionId, interactionToken, 4, {
        ...(readOnlyFlags ? { flags: readOnlyFlags } : {}),
        embeds: [{ title: 'LLMs Harness Status', color: COLOR_PURPLE, fields, timestamp: new Date().toISOString() }],
      })
      return
    }

    if (cmdName === 'models') {
      const eng = this.deps.engine.getState()
      const cfgs = this.deps.configStore.getAll()
      const lines = (['m/1', 'm/2', 'm/3'] as const).map((key) => {
        const c = cfgs[key]
        const loaded = eng.status === 'ready' && eng.modelId === c?.dshModelId
        const badge = loaded ? ' **[LOADED]**' : ''
        const peak = c?.measured?.vramPeakGb
          ? ` · peak ${c.measured.vramPeakGb.toFixed(1)} GB`
          : ''
        const ctxK = c ? `${Math.round(c.contextLength / 1024)}K ctx` : ''
        return `• \`${key}\` **${c?.displayName ?? key}**${badge} — ${c?.quantLabel || ''} · ${ctxK}${peak}`
      })
      await this.rest.harness.respondInteraction(interactionId, interactionToken, 4, {
        ...(readOnlyFlags ? { flags: readOnlyFlags } : {}),
        embeds: [{ title: 'Configured Models', description: lines.join('\n'), color: COLOR_BLUE }],
      })
      return
    }

    if (cmdName === 'session') {
      const sess = this.getActiveSessionSummary()
      const tel = this.deps.telemetry.getSnapshot()
      const latest = tel.latestRequest
      const ctxPct =
        latest && latest.ctxSize > 0 ? `${Math.round((latest.ctxUsed / latest.ctxSize) * 100)}%` : '—'
      await this.rest.harness.respondInteraction(interactionId, interactionToken, 4, {
        ...(readOnlyFlags ? { flags: readOnlyFlags } : {}),
        embeds: [
          {
            title: 'Active Workspace Session',
            color: COLOR_PURPLE,
            description: sess
              ? `**Folder:** ${basename(sess.cwd || 'Workspace')}\n**Model:** ${sess.modelId ? this.getSlotDisplayName(sess.modelId) : this.getLoadedModelLabel()}\n**State:** ${sess.waitingForUser ? 'Waiting for input' : sess.running ? 'Running' : 'Idle'}\n**Turns:** ${sess.turnCount}\n**Context:** ${ctxPct}`
              : 'No active workspace session observed in this DSH run.',
          },
        ],
      })
      return
    }

    if (cmdName === 'logs') {
      const lineCount = clampInt(getOpt('lines'), 1, 60, 20)
      const job = this.deps.gpuCoordinator.getActiveGpuJob()
      const rawLines = job
        ? job.lastLogTail.slice(-lineCount)
        : this.deps.engine.getLogTail(lineCount)
      const header = job ? `GPU Job log (${job.title})` : 'llama-server.log'
      const body = (rawLines.join('\n') || '(no log lines yet)').slice(-1800)
      await this.rest.harness.respondInteraction(interactionId, interactionToken, 4, {
        ...(readOnlyFlags ? { flags: readOnlyFlags } : {}),
        content: `**${header}**\n\`\`\`\n${body}\n\`\`\``,
      })
      return
    }

    if (cmdName === 'agenda') {
      const overdue = this.deps.schedule.listItems('overdue')
      const today = this.deps.schedule.listItems('today')
      const week = this.deps.schedule.listItems('week').filter((w) => !today.some((t) => t.id === w.id))
      const fmt = (items: typeof today) =>
        items.length === 0
          ? '_None_'
          : items
              .slice(0, 8)
              .map((it) => `• ${this.deps.schedule.formatItemCompactLine(it)}`)
              .join('\n')
      await this.rest.harness.respondInteraction(interactionId, interactionToken, 4, {
        ...(readOnlyFlags ? { flags: readOnlyFlags } : {}),
        embeds: [
          {
            title: 'Schedule & Agenda',
            color: COLOR_BLUE,
            fields: [
              { name: `Overdue (${overdue.length})`, value: fmt(overdue).slice(0, 1024) },
              { name: `Today (${today.length})`, value: fmt(today).slice(0, 1024) },
              { name: `Upcoming (${week.length})`, value: fmt(week).slice(0, 1024) },
            ],
          },
        ],
      })
      return
    }

    if (cmdName === 'vault') {
      const query = String(getOpt('query') ?? '').trim()
      const res = this.deps.vault.searchVault({ query, limit: 6 })
      const desc =
        res.hits.length === 0
          ? `No vault books matched \`${query}\`.`
          : res.hits
              .map(
                (h, i) =>
                  `${i + 1}. **${h.title}** (\`${h.path}\`)${h.snippet ? `\n> ${h.snippet.slice(0, 140)}` : ''}`,
              )
              .join('\n\n')
      await this.rest.harness.respondInteraction(interactionId, interactionToken, 4, {
        ...(readOnlyFlags ? { flags: readOnlyFlags } : {}),
        embeds: [{ title: `Vault Search · "${query}"`, description: desc.slice(0, 3800), color: COLOR_PURPLE }],
      })
      return
    }

    if (cmdName === 'new') {
      this.state = { ...this.state, gemmaSessionId: null }
      this.saveState()
      await this.rest.harness.respondInteraction(interactionId, interactionToken, 4, {
        flags: channelId === this.secrets.channels.gemmaChat ? undefined : EPHEMERAL_FLAG,
        content: 'Reset `#gemma-chat` mirrored session. Your next message in `#gemma-chat` will start a fresh `No Workspace` DSH session.',
      })
      return
    }

    // ── Control Commands (ALWAYS ephemeral + 30s Confirm/Cancel buttons) ────

    if (cmdName === 'load') {
      const targetModel = String(getOpt('model') ?? '') as DshModelId
      const job = this.deps.gpuCoordinator.getActiveGpuJob()
      if (job) {
        await this.rest.harness.respondInteraction(interactionId, interactionToken, 4, {
          flags: EPHEMERAL_FLAG,
          content: `Refused: GPU job **"${job.title}"** is currently active. Run \`/stop\` first before loading a model.`,
        })
        return
      }
      const eng = this.deps.engine.getState()
      const targetName = this.getSlotDisplayName(targetModel)
      const busy = this.hasRunningSession() || this.deps.getInFlightProxyCount() > 0
      const warning =
        eng.status === 'ready' && eng.modelId
          ? `Currently loaded: **${this.getSlotDisplayName(eng.modelId)}**${busy ? ' (**ACTIVE TURN RUNNING** — confirming will cancel active turn and swap!)' : ' (idle)'}.`
          : 'GPU is currently idle (`0 MiB`).'

      await this.sendConfirmationPrompt({
        interactionId,
        interactionToken,
        appId,
        action: 'load',
        params: { modelId: targetModel },
        title: `Confirm Load · ${targetName}`,
        description: `${warning}\n\nLoad **${targetName}** into VRAM?`,
        confirmLabel: 'Confirm Load',
        confirmStyle: 3,
      })
      return
    }

    if (cmdName === 'unload') {
      const job = this.deps.gpuCoordinator.getActiveGpuJob()
      if (job) {
        await this.rest.harness.respondInteraction(interactionId, interactionToken, 4, {
          flags: EPHEMERAL_FLAG,
          content: `GPU is running job **"${job.title}"**, not an LLM. Use \`/stop\` to abort it.`,
        })
        return
      }
      const eng = this.deps.engine.getState()
      if (eng.status === 'idle' || !eng.modelId) {
        await this.rest.harness.respondInteraction(interactionId, interactionToken, 4, {
          flags: EPHEMERAL_FLAG,
          content: 'Already idle (`0 MiB` VRAM).',
        })
        return
      }
      const force = Boolean(getOpt('force'))
      const tel = this.deps.telemetry.getSnapshot()
      const busy = this.hasRunningSession() || this.deps.getInFlightProxyCount() > 0
      const loadedName = this.getSlotDisplayName(eng.modelId)
      const warn = busy
        ? `\n\n⚠️ **An agent turn is currently running!** ${force ? 'Force mode will cancel it before unloading.' : 'Confirming will cancel the active turn and unload.'}`
        : ''

      await this.sendConfirmationPrompt({
        interactionId,
        interactionToken,
        appId,
        action: 'unload',
        params: { force: force || busy },
        title: `Confirm Unload · ${loadedName}`,
        description: `Unload **${loadedName}** (${formatVramGb(tel.system.vramUsedMiB, tel.system.vramTotalMiB)}) back to \`0 MiB\` VRAM?${warn}`,
        confirmLabel: 'Confirm Unload',
        confirmStyle: 4,
      })
      return
    }

    if (cmdName === 'stop') {
      const job = this.deps.gpuCoordinator.getActiveGpuJob()
      const runningSess = this.getRunningSessions()
      if (!job && runningSess.length === 0) {
        await this.rest.harness.respondInteraction(interactionId, interactionToken, 4, {
          flags: EPHEMERAL_FLAG,
          content: 'Nothing running (no active GPU job or running agent turn).',
        })
        return
      }
      const details: string[] = []
      if (job) {
        const elapsedMin = Math.max(0, Math.round((Date.now() - job.startedAt) / 60_000))
        details.push(`• **GPU Job:** ${job.title} (${elapsedMin}m elapsed) — will kill process group and leave VRAM at **0 MiB**`)
      }
      for (const s of runningSess) {
        details.push(`• **Agent Turn:** ${basename(s.cwd || 'Session')} (\`${s.sessionId.slice(0, 8)}\`)`)
      }
      await this.sendConfirmationPrompt({
        interactionId,
        interactionToken,
        appId,
        action: 'stop',
        params: {},
        title: 'Confirm Stop',
        description: `Stop active work?\n${details.join('\n')}`,
        confirmLabel: 'Confirm Stop',
        confirmStyle: 4,
      })
      return
    }

    if (cmdName === 'clear') {
      await this.sendConfirmationPrompt({
        interactionId,
        interactionToken,
        appId,
        action: 'clear',
        params: {},
        title: 'Confirm Clear `#live-session`',
        description: 'Run instant `bulk-delete` to clear all messages in `#live-session`?',
        confirmLabel: 'Confirm Clear',
        confirmStyle: 4,
      })
    }
  }

  private async sendConfirmationPrompt(opts: {
    interactionId: string
    interactionToken: string
    appId: string
    action: PendingConfirmation['action']
    params: Record<string, unknown>
    title: string
    description: string
    confirmLabel: string
    confirmStyle: 3 | 4
  }): Promise<void> {
    if (!this.rest.harness) return
    const nonce = randomUUID().replace(/-/g, '').slice(0, 16)
    const components: DiscordActionRow[] = [
      {
        type: 1,
        components: [
          { type: 2, style: opts.confirmStyle, label: opts.confirmLabel, custom_id: `lh:confirm:${nonce}` },
          { type: 2, style: 2, label: 'Cancel', custom_id: `lh:cancel:${nonce}` },
        ],
      },
    ]

    const timer = setTimeout(() => {
      const pending = this.pendingConfirmations.get(nonce)
      if (!pending) return
      this.pendingConfirmations.delete(nonce)
      const disabledRows: DiscordActionRow[] = [
        {
          type: 1,
          components: components[0].components.map((c) => ({ ...c, disabled: true })),
        },
      ]
      void this.rest.harness
        ?.editOriginalInteraction(pending.appId, pending.interactionToken, {
          embeds: [
            {
              title: opts.title,
              description: opts.description,
              color: COLOR_AMBER,
              footer: { text: 'Expired after 30s' },
            },
          ],
          components: disabledRows,
        })
        .catch(() => {})
    }, this.confirmTimeoutMs)

    this.pendingConfirmations.set(nonce, {
      nonce,
      action: opts.action,
      params: opts.params,
      interactionToken: opts.interactionToken,
      appId: opts.appId,
      expiresAt: Date.now() + this.confirmTimeoutMs,
      timer,
    })

    await this.rest.harness.respondInteraction(opts.interactionId, opts.interactionToken, 4, {
      flags: EPHEMERAL_FLAG,
      embeds: [
        {
          title: opts.title,
          description: opts.description,
          color: opts.confirmStyle === 4 ? COLOR_RED : COLOR_PURPLE,
          footer: { text: 'Expires in 30s' },
        },
      ],
      components,
    })
  }

  private async handleButtonInteraction(args: {
    customId: string
    interactionId: string
    interactionToken: string
  }): Promise<void> {
    if (!this.rest.harness) return
    const match = args.customId.match(/^lh:(confirm|cancel):([a-zA-Z0-9]+)$/)
    if (!match) return
    const decision = match[1] as 'confirm' | 'cancel'
    const nonce = match[2]
    const pending = this.pendingConfirmations.get(nonce)

    const disabledBtnRow: DiscordActionRow[] = [
      {
        type: 1,
        components: [
          { type: 2, style: 2, label: decision === 'confirm' ? 'Confirmed' : 'Cancelled', custom_id: args.customId, disabled: true },
        ],
      },
    ]

    if (!pending) {
      await this.rest.harness.respondInteraction(args.interactionId, args.interactionToken, 7, {
        content: 'This confirmation has already expired or been handled.',
        embeds: [],
        components: disabledBtnRow,
      })
      return
    }

    clearTimeout(pending.timer)
    this.pendingConfirmations.delete(nonce)

    if (decision === 'cancel') {
      await this.rest.harness.respondInteraction(args.interactionId, args.interactionToken, 7, {
        content: 'Cancelled.',
        embeds: [],
        components: disabledBtnRow,
      })
      return
    }

    // Confirm: immediately acknowledge update, execute action, then edit original message
    await this.rest.harness.respondInteraction(args.interactionId, args.interactionToken, 7, {
      content: 'Executing…',
      embeds: [],
      components: disabledBtnRow,
    })

    try {
      const resultMsg = await this.executeConfirmedAction(pending)
      await this.rest.harness.editOriginalInteraction(pending.appId, pending.interactionToken, {
        content: resultMsg,
        embeds: [],
        components: disabledBtnRow,
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      await this.rest.harness.editOriginalInteraction(pending.appId, pending.interactionToken, {
        content: `Error: ${msg}`,
        embeds: [],
        components: disabledBtnRow,
      })
    }
  }

  private async executeConfirmedAction(pending: PendingConfirmation): Promise<string> {
    if (pending.action === 'load') {
      const modelId = String(pending.params.modelId ?? '1') as DshModelId
      const targetName = this.getSlotDisplayName(modelId)
      const res = await this.deps.gpuCoordinator.runExclusive('discord-load', async () => {
        if (this.deps.gpuCoordinator.getActiveGpuJob()) {
          return { ok: false, error: 'GPU job became active; load aborted.' }
        }
        this.cancelRunningSessions()
        return this.deps.engine.load(modelId)
      })
      return res.ok ? `Loaded **${targetName}** cleanly.` : `Failed to load **${targetName}**: ${res.error || 'unknown error'}`
    }

    if (pending.action === 'unload') {
      const res = await this.deps.gpuCoordinator.runExclusive('discord-unload', async () => {
        if (pending.params.force) {
          this.cancelRunningSessions()
        }
        return this.deps.engine.unload()
      })
      return res.ok ? 'Unloaded model — GPU is now **Idle (`0 MiB` VRAM)**.' : `Failed to unload: ${res.error || 'unknown error'}`
    }

    if (pending.action === 'stop') {
      const notes: string[] = []
      const abortedJob = await this.deps.gpuCoordinator.abortActiveGpuJob('Discord /stop')
      if (abortedJob.aborted) {
        notes.push(`Aborted GPU job **"${abortedJob.title}"** (VRAM stays at \`0 MiB\`).`)
      }
      const cancelled = this.cancelRunningSessions()
      if (cancelled > 0) {
        notes.push(`Cancelled ${cancelled} active agent turn${cancelled === 1 ? '' : 's'}.`)
      }
      return notes.length > 0 ? notes.join('\n') : 'Nothing was running.'
    }

    if (pending.action === 'clear') {
      if (!this.secrets?.channels.liveSession || !this.rest.harness) {
        return 'Channel `#live-session` is not configured.'
      }
      const count = await this.rest.harness.clearChannel(this.secrets.channels.liveSession)
      return `Cleared **${count}** message${count === 1 ? '' : 's'} from \`#live-session\`.`
    }

    return 'Done.'
  }

  private clearPendingConfirmations(): void {
    for (const p of this.pendingConfirmations.values()) {
      clearTimeout(p.timer)
    }
    this.pendingConfirmations.clear()
  }

  /* ── `#gemma-chat` 2-Way Phone Bridge (Strict Never-Evict — Locked D5) ──── */

  handleAssistantMessageCreate(msg: any): void {
    if (!this.isRemoteModeOn() || !this.secrets) return
    if (String(msg?.channel_id ?? '') !== this.secrets.channels.gemmaChat) return
    if (String(msg?.author?.id ?? '') !== this.secrets.ownerUserId) return
    if (msg?.author?.bot) return
    const text = typeof msg?.content === 'string' ? msg.content.trim() : ''
    if (!text || text.startsWith('/')) return

    this.gemmaQueue = this.gemmaQueue
      .catch(() => {})
      .then(() => this.processGemmaPhoneMessage(text))
  }

  /** Exposed for deterministic tests awaiting the FIFO queue. */
  async enqueueGemmaMessageForTest(msg: any): Promise<void> {
    this.handleAssistantMessageCreate(msg)
    await this.gemmaQueue
  }

  private async processGemmaPhoneMessage(userText: string): Promise<void> {
    if (!this.secrets || !this.rest.assistant) return
    const chId = this.secrets.channels.gemmaChat

    // 1. Check active GPU job
    const job = this.deps.gpuCoordinator.getActiveGpuJob()
    if (job) {
      const elapsedMin = Math.max(0, Math.round((Date.now() - job.startedAt) / 60_000))
      await this.rest.assistant
        .sendMessage(chId, {
          content: `GPU is busy running "${job.title}" (${elapsedMin}m elapsed). Try again when it finishes or use /stop with Harness.`,
        })
        .catch(() => {})
      return
    }

    // 2. STRICT NEVER-EVICT CHECK (Locked D5): if ANY non-Gemma model is loaded, refuse!
    const eng = this.deps.engine.getState()
    if (eng.modelId && eng.modelId !== '2' && (eng.status === 'ready' || eng.status === 'loading')) {
      const loadedName = this.getSlotDisplayName(eng.modelId)
      const tel = this.deps.telemetry.getSnapshot()
      const vramText = formatVramGb(tel.system.vramUsedMiB, tel.system.vramTotalMiB)
      const busy = this.hasRunningSession() || this.deps.getInFlightProxyCount() > 0
      await this.rest.assistant
        .sendMessage(chId, {
          content: `GPU is holding ${loadedName} (${vramText}, ${busy ? 'working' : 'idle'}). Run /unload with Harness first before chatting with me.`,
        })
        .catch(() => {})
      return
    }

    const sc = this.deps.getSessionController()
    if (!sc) {
      await this.rest.assistant
        .sendMessage(chId, { content: 'DSH sessionController is not ready yet. Please try again in a moment.' })
        .catch(() => {})
      return
    }

    this.gemmaTurnInFlight = true
    this.clearGemmaIdleTimer()
    let typingTimer: ReturnType<typeof setInterval> | null = null

    try {
      await this.rest.assistant.triggerTyping(chId)
      typingTimer = setInterval(() => {
        void this.rest.assistant?.triggerTyping(chId)
      }, 8_000)

      // 3. Auto-load Gemma ONLY if GPU is idle
      const freshEng = this.deps.engine.getState()
      if (freshEng.status !== 'ready' || freshEng.modelId !== '2') {
        const loadRes = await this.deps.gpuCoordinator.runExclusive('gemma-discord-load', async () => {
          const cur = this.deps.engine.getState()
          if (this.deps.gpuCoordinator.getActiveGpuJob()) {
            return { ok: false, error: 'GPU job started while waiting to load Gemma.' }
          }
          if (cur.modelId && cur.modelId !== '2' && (cur.status === 'ready' || cur.status === 'loading')) {
            return {
              ok: false,
              error: `GPU is holding ${this.getSlotDisplayName(cur.modelId)}. Run /unload with Harness first.`,
            }
          }
          if (cur.status === 'ready' && cur.modelId === '2') return { ok: true }
          return this.deps.engine.load('2')
        })
        if (!loadRes.ok) {
          await this.rest.assistant.sendMessage(chId, {
            content: loadRes.error || 'Failed to load Gemma into VRAM.',
          })
          return
        }
      }

      // 4. Ensure persistent mirrored No Workspace DSH session
      const abortCtrl = new AbortController()
      let sessionId = this.state.gemmaSessionId
      let afterSeq = 0
      if (sessionId) {
        try {
          const st = await sc.state({ sessionId }, abortCtrl.signal)
          afterSeq = st.cursor
        } catch {
          sessionId = null
        }
      }
      if (!sessionId) {
        const created = await sc.create({
          cwd: this.deps.casualWorkspacePath,
          agentPreset: 'minimal',
        })
        sessionId = created.sessionId
        await sc.selectModel({ sessionId, provider: 'm', model: '2' })
        this.state = { ...this.state, gemmaSessionId: sessionId }
        this.saveState()
        const st = await sc.state({ sessionId }, abortCtrl.signal)
        afterSeq = st.cursor
      }

      // 5. Submit prompt & await assistant reply
      const tz = (() => {
        try {
          return Intl.DateTimeFormat().resolvedOptions().timeZone
        } catch {
          return undefined
        }
      })()
      await sc.prompt(
        {
          requestId: randomUUID(),
          sessionId,
          mode: 'queue',
          content: [{ type: 'text', text: userText }],
          ...(tz ? { clientTimeZone: tz } : {}),
        },
        abortCtrl.signal,
      )

      let replyText = ''
      for (let round = 0; round < 6; round++) {
        const waitRes = await sc.wait(
          { sessionId, afterSeq, timeoutMs: 300_000, maxMessages: 20 },
          abortCtrl.signal,
        )
        const extracted = extractTextFromAssistantRecords(waitRes.output?.records ?? [])
        if (extracted) {
          replyText = extracted
        }
        if (waitRes.reason !== 'timeout' || !waitRes.state?.running) {
          break
        }
      }

      const finalMsg = replyText || '_(No text response returned.)_'
      const chunks = chunkDiscordMarkdown(finalMsg, 1900)
      for (const chunk of chunks) {
        await this.rest.assistant.sendMessage(chId, { content: chunk })
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err)
      await this.rest.assistant
        .sendMessage(chId, { content: `Sorry, an error occurred: ${errMsg.slice(0, 300)}` })
        .catch(() => {})
    } finally {
      if (typingTimer) clearInterval(typingTimer)
      this.gemmaTurnInFlight = false
      this.armGemmaIdleUnloadTimer()
    }
  }

  private clearGemmaIdleTimer(): void {
    if (this.gemmaIdleTimer) {
      clearTimeout(this.gemmaIdleTimer)
      this.gemmaIdleTimer = null
    }
  }

  private armGemmaIdleUnloadTimer(): void {
    this.clearGemmaIdleTimer()
    const delayMs = Math.max(1, this.state.gemmaIdleUnloadMin) * 60_000
    this.gemmaIdleTimer = setTimeout(() => {
      this.gemmaIdleTimer = null
      void this.tryGemmaIdleUnload()
    }, delayMs)
  }

  private async tryGemmaIdleUnload(): Promise<void> {
    await this.deps.gpuCoordinator.runExclusive('gemma-idle-unload', async () => {
      const eng = this.deps.engine.getState()
      if (eng.status !== 'ready' || eng.modelId !== '2') return
      if (
        this.gemmaTurnInFlight ||
        this.hasRunningSession() ||
        this.deps.getInFlightProxyCount() > 0 ||
        this.deps.gpuCoordinator.getActiveGpuJob()
      ) {
        this.armGemmaIdleUnloadTimer()
        return
      }
      this.deps.onLog?.(`[discord] Gemma idle for ${this.state.gemmaIdleUnloadMin}m — unloading back to 0 MiB VRAM`)
      await this.deps.engine.unload()
    })
  }

  /* ── Session Inspection Helpers ─────────────────────────────────────────── */

  private getRunningSessions(): TrackedSessionInfo[] {
    return Array.from(this.trackedSessions.values()).filter((s) => s.running)
  }

  private hasRunningSession(): boolean {
    return this.getRunningSessions().length > 0
  }

  private getActiveSessionSummary(): TrackedSessionInfo | null {
    if (this.latestWorkspaceSessionId) {
      const hit = this.trackedSessions.get(this.latestWorkspaceSessionId)
      if (hit) return hit
    }
    const all = Array.from(this.trackedSessions.values()).sort((a, b) => b.updatedAt - a.updatedAt)
    return all[0] ?? null
  }

  private cancelRunningSessions(): number {
    const sc = this.deps.getSessionController()
    if (!sc) return 0
    let count = 0
    for (const sess of this.getRunningSessions()) {
      try {
        sc.cancel({ sessionId: sess.sessionId })
        sess.running = false
        count += 1
      } catch {}
    }
    return count
  }
}
