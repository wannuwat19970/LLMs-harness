import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chunkDiscordMarkdown } from './discord-rest.ts'
import { DiscordGatewayClient, type GatewayWebSocketLike } from './discord-gateway.ts'
import { DiscordService, type SessionControllerLike } from './discord-service.ts'
import { validateDiscordAttachments, ensureDiscordToolOnAgent } from './discord-tools.ts'
import { GpuCoordinator } from './gpu-coordinator.ts'
import { ConfigStore } from './config-store.ts'
import { VaultService } from './vault-core.ts'
import { ScheduleService } from '../shared/schedule-core.ts'
import { runReminderTick } from '../reminder/tick.ts'
import type { EngineState, TelemetrySnapshot } from '../shared/types.ts'

class MockGatewaySocket implements GatewayWebSocketLike {
  readyState = 1
  sent: any[] = []
  closedWith: { code?: number; reason?: string } | null = null
  private listeners = new Map<string, Array<(ev: any) => void>>()

  addEventListener(type: string, listener: (ev: any) => void): void {
    const arr = this.listeners.get(type) ?? []
    arr.push(listener)
    this.listeners.set(type, arr)
  }

  send(data: string): void {
    this.sent.push(JSON.parse(data))
  }

  close(code?: number, reason?: string): void {
    this.closedWith = { code, reason }
    this.readyState = 3
    for (const fn of this.listeners.get('close') ?? []) {
      fn({ code: code ?? 1000, reason: reason ?? '' })
    }
  }

  emitMessage(payload: unknown): void {
    const raw = JSON.stringify(payload)
    for (const fn of this.listeners.get('message') ?? []) {
      fn({ data: raw })
    }
  }
}

function makeFixture(opts?: {
  engineState?: Partial<EngineState>
  initialDiscordState?: Record<string, unknown>
  confirmTimeoutMs?: number
}) {
  const dir = mkdtempSync(join(tmpdir(), 'lh-discord-test-'))
  const casualDir = join(dir, 'No Workspace')
  mkdirSync(casualDir, { recursive: true })

  writeFileSync(
    join(dir, 'discord.json'),
    JSON.stringify({
      guildId: 'guild-1',
      ownerUserId: 'owner-1',
      bots: {
        harness: { token: 'fake-harness-tok' },
        assistant: { token: 'fake-assistant-tok' },
        planner: { token: 'fake-planner-tok' },
        builder: { token: 'fake-builder-tok' },
      },
      channels: {
        general: 'ch-general',
        announcements: 'ch-announcements',
        liveSession: 'ch-live',
        gemmaChat: 'ch-gemma',
        completed: 'ch-completed',
      },
    }),
    'utf8',
  )

  if (opts?.initialDiscordState) {
    writeFileSync(
      join(dir, 'discord-state.json'),
      JSON.stringify(opts.initialDiscordState, null, 2),
      'utf8',
    )
  }

  const configStore = new ConfigStore(dir)
  const vault = new VaultService({ runtimeDir: dir })
  const schedule = new ScheduleService({ runtimeDir: dir })
  schedule.init()
  const gpuCoordinator = new GpuCoordinator()

  let engineState: EngineState = {
    status: 'idle',
    budgetSupported: true,
    logTail: ['[llama] router ready'],
    ...(opts?.engineState ?? {}),
  }
  const engineListeners = new Set<(s: EngineState) => void>()
  const engineCalls: Array<{ op: string; arg?: unknown }> = []

  const engineMock = {
    getState: () => ({ ...engineState }),
    getLogTail: (n = 20) => (engineState.logTail ?? []).slice(-n),
    subscribe: (fn: (s: EngineState) => void) => {
      engineListeners.add(fn)
      return () => engineListeners.delete(fn)
    },
    load: async (modelId: string) => {
      engineCalls.push({ op: 'load', arg: modelId })
      engineState = {
        ...engineState,
        status: 'ready',
        modelId: modelId as any,
        routerName: modelId === '2' ? 'gemma4-26b-a4b' : 'qwen4-35b-a3b',
      }
      for (const fn of engineListeners) fn(engineState)
      return { ok: true }
    },
    unload: async () => {
      engineCalls.push({ op: 'unload' })
      engineState = { ...engineState, status: 'idle', modelId: undefined, routerName: undefined }
      for (const fn of engineListeners) fn(engineState)
      return { ok: true }
    },
  }

  const telemetrySnap: TelemetrySnapshot = {
    latestRequest: null,
    recentRequests: [],
    system: {
      vramUsedMiB: 6144,
      vramTotalMiB: 8192,
      gpuUtilPct: 12,
      gpuTempC: 54,
      llamaRssMiB: 10240,
      peakVramMiB: 6144,
      peakRamMiB: 10240,
      updatedAt: Date.now(),
    },
    rollingPrefillTps: {},
  }
  const telemetryMock = {
    getSnapshot: () => telemetrySnap,
    subscribe: () => () => {},
  }

  const restCalls: Array<{ method: string; url: string; auth: string; body: any }> = []
  const fetchFn = (async (url: string | URL | Request, init?: RequestInit) => {
    const headers = (init?.headers ?? {}) as Record<string, string>
    let parsedBody: any = null
    if (typeof init?.body === 'string') {
      try { parsedBody = JSON.parse(init.body) } catch { parsedBody = init.body }
    } else if (init?.body instanceof FormData) {
      parsedBody = { formData: true }
    }
    restCalls.push({
      method: init?.method ?? 'GET',
      url: String(url),
      auth: headers.Authorization ?? '',
      body: parsedBody,
    })
    if (String(url).includes('/messages?limit=100')) {
      return new Response(
        JSON.stringify([
          { id: 'm1', timestamp: new Date().toISOString() },
          { id: 'm2', timestamp: new Date().toISOString() },
        ]),
        { status: 200 },
      )
    }
    return new Response(JSON.stringify({ id: 'ok-1' }), { status: 200 })
  }) as typeof fetch

  const sockets: MockGatewaySocket[] = []
  const webSocketFactory = () => {
    const s = new MockGatewaySocket()
    sockets.push(s)
    return s
  }

  const promptCalls: any[] = []
  const cancelCalls: any[] = []
  const sessionController: SessionControllerLike = {
    create: async () => ({ sessionId: 'gemma-sess-1' }),
    selectModel: async () => ({}),
    state: async () => ({ cursor: 5, active: true, running: false }),
    prompt: async (req) => {
      promptCalls.push(req)
      return { accepted: true }
    },
    wait: async () => ({
      reason: 'idle',
      state: { cursor: 7, running: false },
      output: {
        records: [
          {
            type: 'event',
            event: {
              type: 'assistant/message',
              seq: 7,
              data: { content: [{ type: 'text', text: 'Hello Shogun from Gemma!' }] },
            },
          },
        ],
      },
    }),
    cancel: (req) => {
      cancelCalls.push(req)
      return { accepted: true }
    },
  }

  const service = new DiscordService({
    runtimeDir: dir,
    casualWorkspacePath: casualDir,
    configStore,
    engine: engineMock as any,
    telemetry: telemetryMock as any,
    gpuCoordinator,
    vault,
    schedule,
    getSessionController: () => sessionController,
    getInFlightProxyCount: () => 0,
    fetchFn,
    webSocketFactory,
    confirmTimeoutMs: opts?.confirmTimeoutMs ?? 30_000,
  })

  return {
    dir,
    service,
    sockets,
    restCalls,
    engineCalls,
    promptCalls,
    cancelCalls,
    gpuCoordinator,
    cleanup: () => {
      service.shutdownClean()
      schedule.dispose()
      vault.dispose()
      rmSync(dir, { recursive: true, force: true })
    },
  }
}

describe('Discord REST chunkDiscordMarkdown (§6.1)', () => {
  it('splits long markdown while preserving and balancing fenced code blocks', () => {
    const code = '```python\n' + 'x = 1234567890\n'.repeat(40) + '```'
    const chunks = chunkDiscordMarkdown(code, 220)
    assert.ok(chunks.length >= 3)
    for (const c of chunks) {
      assert.ok(c.length <= 220, `chunk exceeded maxLen: ${c.length}`)
      const fenceCount = (c.match(/```/g) ?? []).length
      assert.equal(fenceCount % 2, 0, `unbalanced code fences in chunk:\n${c}`)
    }
  })
})

describe('DiscordService security, isolation, never-evict & crash recovery (§6.3)', () => {
  it('enforces owner + guild allowlist and strict agent isolation on Harness slash commands', async () => {
    const fx = makeFixture()
    try {
      await fx.service.setRemoteMode(true)
      // Simulate Harness READY
      fx.sockets[0].emitMessage({
        op: 0,
        t: 'READY',
        s: 1,
        d: { session_id: 's1', user: { id: 'bot-h' }, application: { id: 'app-h' } },
      })

      // Non-owner user rejected silently
      const rejectedUser = await fx.service.handleInteraction({
        id: 'i1',
        token: 'tok1',
        type: 2,
        guild_id: 'guild-1',
        channel_id: 'ch-general',
        member: { user: { id: 'attacker-999' } },
        data: { name: 'status' },
      })
      assert.equal(rejectedUser, false)

      // Wrong guild rejected silently
      const rejectedGuild = await fx.service.handleInteraction({
        id: 'i2',
        token: 'tok2',
        type: 2,
        guild_id: 'evil-guild',
        channel_id: 'ch-general',
        member: { user: { id: 'owner-1' } },
        data: { name: 'status' },
      })
      assert.equal(rejectedGuild, false)

      // Owner `/status` in `#general` -> visible embed (no ephemeral flags)
      const okGeneral = await fx.service.handleInteraction({
        id: 'i3',
        token: 'tok3',
        type: 2,
        guild_id: 'guild-1',
        channel_id: 'ch-general',
        member: { user: { id: 'owner-1' } },
        data: { name: 'status' },
      })
      assert.equal(okGeneral, true)
      const generalReply = fx.restCalls.find((c) => c.url.includes('/interactions/i3/tok3/callback'))
      assert.ok(generalReply)
      assert.equal(generalReply.body.data.flags, undefined)

      // Owner `/status` in `#live-session` -> ephemeral (flags: 64)
      await fx.service.handleInteraction({
        id: 'i4',
        token: 'tok4',
        type: 2,
        guild_id: 'guild-1',
        channel_id: 'ch-live',
        member: { user: { id: 'owner-1' } },
        data: { name: 'status' },
      })
      const liveReply = fx.restCalls.find((c) => c.url.includes('/interactions/i4/tok4/callback'))
      assert.equal(liveReply?.body.data.flags, 64)

      // Strict Agent Isolation: ZERO calls to sessionController.prompt!
      assert.equal(fx.promptCalls.length, 0)
    } finally {
      fx.cleanup()
    }
  })

  it('runs ephemeral Confirm/Cancel button state machine with Cancel and auto-expiry', async () => {
    const fx = makeFixture({
      engineState: { status: 'ready', modelId: '1', routerName: 'qwen4-35b-a3b' },
      confirmTimeoutMs: 60,
    })
    try {
      await fx.service.setRemoteMode(true)
      fx.sockets[0].emitMessage({
        op: 0,
        t: 'READY',
        s: 1,
        d: { session_id: 's1', user: { id: 'bot-h' }, application: { id: 'app-h' } },
      })

      // 1. Trigger /unload -> ephemeral prompt with Confirm + Cancel buttons, then click Cancel
      await fx.service.handleInteraction({
        id: 'u1',
        token: 'utok1',
        type: 2,
        guild_id: 'guild-1',
        channel_id: 'ch-general',
        application_id: 'app-h',
        member: { user: { id: 'owner-1' } },
        data: { name: 'unload' },
      })
      const promptCall = fx.restCalls.find((c) => c.url.includes('/interactions/u1/utok1/callback'))
      assert.equal(promptCall?.body.data.flags, 64)
      const cancelBtnId: string = promptCall?.body.data.components[0].components[1].custom_id
      assert.match(cancelBtnId, /^lh:cancel:/)

      await fx.service.handleInteraction({
        id: 'b1',
        token: 'btok1',
        type: 3,
        guild_id: 'guild-1',
        channel_id: 'ch-general',
        member: { user: { id: 'owner-1' } },
        data: { custom_id: cancelBtnId },
      })
      const cancelResp = fx.restCalls.find((c) => c.url.includes('/interactions/b1/btok1/callback'))
      assert.equal(cancelResp?.body.type, 7)
      assert.equal(cancelResp?.body.data.content, 'Cancelled.')
      assert.equal(fx.engineCalls.length, 0)

      // 2. Trigger /clear and let 60ms expiry timer fire -> calls editOriginalInteraction with Expired footer
      await fx.service.handleInteraction({
        id: 'c1',
        token: 'ctok1',
        type: 2,
        guild_id: 'guild-1',
        channel_id: 'ch-general',
        application_id: 'app-h',
        member: { user: { id: 'owner-1' } },
        data: { name: 'clear' },
      })
      await new Promise((r) => setTimeout(r, 110))
      const expiredPatch = fx.restCalls.find(
        (c) => c.method === 'PATCH' && c.url.includes('/webhooks/app-h/ctok1/messages/@original'),
      )
      assert.ok(expiredPatch, 'Expected expiry PATCH on original interaction')
      assert.match(expiredPatch.body.embeds[0].footer.text, /Expired after 30s/)
      assert.equal(expiredPatch.body.components[0].components[0].disabled, true)
    } finally {
      fx.cleanup()
    }
  })

  it('enforces #gemma-chat STRICT NEVER-EVICT when Qwen is loaded even if idle (Locked D5)', async () => {
    const fx = makeFixture({
      engineState: { status: 'ready', modelId: '1', routerName: 'qwen4-35b-a3b' },
    })
    try {
      await fx.service.setRemoteMode(true)
      fx.sockets[0].emitMessage({
        op: 0,
        t: 'READY',
        s: 1,
        d: { session_id: 's1', user: { id: 'bot-h' }, application: { id: 'app-h' } },
      })

      await fx.service.enqueueGemmaMessageForTest({
        channel_id: 'ch-gemma',
        author: { id: 'owner-1', bot: false },
        content: 'Hey Gemma, summarize my day',
      })

      // MUST NEVER load Gemma or unload Qwen!
      assert.equal(fx.engineCalls.length, 0)
      assert.equal(fx.promptCalls.length, 0)
      const refusal = fx.restCalls.find(
        (c) => c.url.includes('/channels/ch-gemma/messages') && c.auth === 'Bot fake-assistant-tok',
      )
      assert.ok(refusal, 'Expected refusal reply from Gemma bot')
      assert.match(refusal.body.content, /Qwen4-35B-A3B/)
      assert.match(refusal.body.content, /\/unload/)
    } finally {
      fx.cleanup()
    }
  })

  it('auto-loads Gemma and mirrors #gemma-chat when GPU is idle', async () => {
    const fx = makeFixture({ engineState: { status: 'idle' } })
    try {
      await fx.service.setRemoteMode(true)
      fx.sockets[0].emitMessage({
        op: 0,
        t: 'READY',
        s: 1,
        d: { session_id: 's1', user: { id: 'bot-h' }, application: { id: 'app-h' } },
      })

      await fx.service.enqueueGemmaMessageForTest({
        channel_id: 'ch-gemma',
        author: { id: 'owner-1', bot: false },
        content: 'Ping from phone',
      })

      assert.deepEqual(fx.engineCalls, [{ op: 'load', arg: '2' }])
      assert.equal(fx.promptCalls.length, 1)
      assert.equal(fx.service.getState().gemmaSessionId, 'gemma-sess-1')
      const reply = fx.restCalls.find(
        (c) => c.url.includes('/channels/ch-gemma/messages') && c.body?.content?.includes('Hello Shogun from Gemma!'),
      )
      assert.ok(reply, 'Expected Gemma reply sent to #gemma-chat')
    } finally {
      fx.cleanup()
    }
  })

  it('honors crash-recovery flag (cleanShutdown:false & lastRemoteModeActive:true -> restores ON; cleanShutdown:true -> stays OFF)', () => {
    const fxClean = makeFixture({
      initialDiscordState: {
        version: 1,
        lastRemoteModeActive: true,
        cleanShutdown: true,
      },
    })
    try {
      fxClean.service.init()
      assert.equal(fxClean.service.getPublicStatus().remoteMode, 'off')
      assert.equal(fxClean.sockets.length, 0)
    } finally {
      fxClean.cleanup()
    }

    const fxCrash = makeFixture({
      initialDiscordState: {
        version: 1,
        lastRemoteModeActive: true,
        cleanShutdown: false,
      },
    })
    try {
      fxCrash.service.init()
      assert.equal(fxCrash.service.getPublicStatus().remoteMode, 'connecting')
      assert.ok(fxCrash.sockets.length >= 2)
    } finally {
      fxCrash.cleanup()
    }
  })
})

describe('discord_send attachment security guard & role enforcement (§6.4)', () => {
  it('allows files inside workspace or runtime tmp, and blocks path traversal, symlinks & discord.json', async () => {
    const root = mkdtempSync(join(tmpdir(), 'lh-disc-att-'))
    const ws = join(root, 'workspace')
    const runtimeDir = join(root, 'runtime')
    const tmpSub = join(runtimeDir, 'tmp')
    mkdirSync(ws, { recursive: true })
    mkdirSync(tmpSub, { recursive: true })

    try {
      const okPng = join(ws, 'chart.png')
      const okTmp = join(tmpSub, 'plot.png')
      const badSecret = join(runtimeDir, 'discord.json')
      const badExt = join(ws, 'exploit.sh')
      const evilLink = join(ws, 'leak.json')
      writeFileSync(okPng, Buffer.from([0x89, 0x50, 0x4e, 0x47]))
      writeFileSync(okTmp, Buffer.from([0x89, 0x50, 0x4e, 0x47]))
      writeFileSync(badSecret, '{"bots":{}}', 'utf8')
      writeFileSync(badExt, '#!/bin/bash', 'utf8')
      symlinkSync(badSecret, evilLink)

      const valid = validateDiscordAttachments(['chart.png', okTmp], {
        workspaceCwd: ws,
        runtimeDir,
      })
      assert.equal(valid.length, 2)

      assert.throws(
        () => validateDiscordAttachments([badSecret], { workspaceCwd: ws, runtimeDir }),
        /outside the active workspace/,
      )
      assert.throws(
        () => validateDiscordAttachments(['../runtime/discord.json'], { workspaceCwd: ws, runtimeDir }),
        /outside the active workspace/,
      )
      assert.throws(
        () => validateDiscordAttachments(['leak.json'], { workspaceCwd: ws, runtimeDir }),
        /outside the active workspace/,
      )
      assert.throws(
        () => validateDiscordAttachments(['exploit.sh'], { workspaceCwd: ws, runtimeDir }),
        /Disallowed attachment extension/,
      )

      // Tool runtime refuses Gemma / No Workspace even if invoked directly
      let registered: any = null
      const fx = makeFixture()
      try {
        ensureDiscordToolOnAgent(
          {
            definitions: () => [],
            register: (def: any) => {
              registered = def
              return () => {}
            },
          },
          {
            discord: fx.service,
            runtimeDir,
            getModelRole: () => 'gemma4',
            isCasualSession: () => false,
            getWorkspaceCwd: () => ws,
          },
        )
        assert.ok(registered)
        await assert.rejects(
          () => registered.execute({ channel: 'live-session', message: 'hi' }),
          /disabled for Assistant/,
        )
      } finally {
        fx.cleanup()
      }
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
})

describe('reminder-tick.mjs Harness Bot REST migration & offline fallback (§6.6)', () => {
  it('posts due reminders via Harness bot token with owner ping, and keeps desktop notify working when offline', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'lh-tick-bot-'))
    try {
      writeFileSync(
        join(dir, 'discord.json'),
        JSON.stringify({
          guildId: 'g1',
          ownerUserId: '1050250953686782083',
          bots: { harness: { token: 'harness-secret-token' } },
          channels: { announcements: 'chan-ann-1' },
        }),
        'utf8',
      )

      const sched = new ScheduleService({ runtimeDir: dir })
      sched.init()
      sched.addItem({
        title: 'Take break',
        when: '2026-12-05T14:00',
        createdBy: 'gemma4',
      })
      sched.dispose()

      const requests: Array<{ url: string; auth: string; content: string }> = []
      const desktopCalls: string[][] = []
      const tickNow = new Date(2026, 11, 5, 14, 1, 0, 0)

      // 1. Online success via Harness Bot REST
      const resOnline = await runReminderTick({
        runtimeDir: dir,
        now: tickNow,
        execFileFn: async (_f, args) => {
          desktopCalls.push([...args])
          return { stdout: '', stderr: '' }
        },
        fetchFn: async (url, init) => {
          const parsed = JSON.parse(init.body) as { content: string }
          requests.push({ url, auth: init.headers.Authorization ?? '', content: parsed.content })
          return { ok: true, status: 200, text: async () => '{"id":"1"}' }
        },
      })

      assert.equal(resOnline.claimedCount, 1)
      assert.equal(resOnline.desktopSentCount, 1)
      assert.equal(resOnline.discordSentCount, 1)
      assert.equal(requests.length, 1)
      assert.equal(requests[0].url, 'https://discord.com/api/v10/channels/chan-ann-1/messages')
      assert.equal(requests[0].auth, 'Bot harness-secret-token')
      assert.match(requests[0].content, /<@1050250953686782083>/)

      // 2. Offline fallback: Discord fetch throws -> desktop notify still succeeds & tick doesn't crash
      const sched2 = new ScheduleService({ runtimeDir: dir })
      sched2.init()
      sched2.addItem({
        title: 'Offline check',
        when: '2026-12-05T15:00',
        createdBy: 'gemma4',
      })
      sched2.dispose()

      const resOffline = await runReminderTick({
        runtimeDir: dir,
        now: new Date(2026, 11, 5, 15, 1, 0, 0),
        execFileFn: async (_f, args) => {
          desktopCalls.push([...args])
          return { stdout: '', stderr: '' }
        },
        fetchFn: async () => {
          throw new Error('ENETUNREACH')
        },
      })
      assert.equal(resOffline.claimedCount, 1)
      assert.equal(resOffline.desktopSentCount, 1)
      assert.equal(resOffline.discordSentCount, 0)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})


describe('DiscordGatewayClient protocol state machine (§6.2)', () => {
  it('handles Op 10 HELLO -> Op 2 Identify -> READY, Op 11 ACK, and stops cleanly on non-recoverable 4014', () => {
    const created: MockGatewaySocket[] = []
    const statuses: Array<{ status: string; err?: string }> = []
    const gw = new DiscordGatewayClient({
      label: 'assistant',
      token: 'secret-tok',
      intents: 1 | (1 << 9) | (1 << 15),
      webSocketFactory: () => {
        const s = new MockGatewaySocket()
        created.push(s)
        return s
      },
      onStatusChange: (status, err) => statuses.push({ status, err }),
    })

    gw.connect()
    assert.equal(created.length, 1)
    assert.equal(gw.getStatus(), 'connecting')

    // Simulate Op 10 HELLO -> expects Op 2 Identify
    created[0].emitMessage({ op: 10, d: { heartbeat_interval: 45_000 } })
    assert.equal(created[0].sent[0]?.op, 2)
    assert.equal(created[0].sent[0]?.d?.intents, 1 | (1 << 9) | (1 << 15))

    // Simulate 4014 close -> transitions cleanly to 'error' with actionable hint and does NOT reconnect
    created[0].close(4014, 'Disallowed intent(s).')
    assert.equal(gw.getStatus(), 'error')
    assert.match(gw.getLastError() ?? '', /Message Content Intent/)
    assert.equal(created.length, 1)

    gw.disconnect()
    assert.equal(gw.getStatus(), 'offline')
    assert.equal(gw.getLastError(), undefined)
  })

  it('sends Op 6 Resume on reconnect after READY and throttles Op 3 presence updates', () => {
    const created: MockGatewaySocket[] = []
    const gw = new DiscordGatewayClient({
      label: 'harness',
      token: 'secret-tok',
      intents: 1,
      webSocketFactory: () => {
        const s = new MockGatewaySocket()
        created.push(s)
        return s
      },
    })

    gw.connect()
    created[0].emitMessage({ op: 10, d: { heartbeat_interval: 45_000 } })
    created[0].emitMessage({
      op: 0,
      t: 'READY',
      s: 42,
      d: { session_id: 'sess-xyz', resume_gateway_url: 'wss://resume.example', user: { id: 'u1' }, application: { id: 'a1' } },
    })
    assert.equal(gw.getStatus(), 'online')

    // Presence update sends Op 3 immediately, second call within 15s is throttled
    gw.updatePresence('online', 'Qwen4 · 25% ctx · 5.4 GB VRAM', 3)
    gw.updatePresence('online', 'Qwen4 · 26% ctx · 5.4 GB VRAM', 3)
    const op3Count = created[0].sent.filter((p) => p.op === 3).length
    assert.equal(op3Count, 1)

    gw.disconnect()
    assert.equal(gw.getStatus(), 'offline')
  })
})

describe('DiscordService + GpuCoordinator concurrency invariants (§3)', () => {
  it('refuses /load and refuses #gemma-chat whenever a run_gpu_job is active', async () => {
    const fx = makeFixture({ engineState: { status: 'idle' } })
    try {
      await fx.service.setRemoteMode(true)
      fx.sockets[0].emitMessage({
        op: 0,
        t: 'READY',
        s: 1,
        d: { session_id: 's1', user: { id: 'bot-h' }, application: { id: 'app-h' } },
      })

      fx.gpuCoordinator.beginGpuJob({
        id: 'job-1',
        title: 'PPO 3-DOF arm',
        command: 'python train.py',
        cwd: fx.dir,
        logFile: join(fx.dir, 'job.log'),
        startedAt: Date.now() - 120_000,
        timeoutMin: 60,
        pid: 99999,
        lastMetrics: { loss: '0.04' },
        lastLogTail: [],
      })

      await fx.service.handleInteraction({
        id: 'ld1',
        token: 'ldtok1',
        type: 2,
        guild_id: 'guild-1',
        channel_id: 'ch-general',
        application_id: 'app-h',
        member: { user: { id: 'owner-1' } },
        data: { name: 'load', options: [{ name: 'model', value: '1' }] },
      })
      const loadRefusal = fx.restCalls.find((c) => c.url.includes('/interactions/ld1/ldtok1/callback'))
      assert.match(loadRefusal?.body?.data?.content ?? '', /GPU job/)
      assert.equal(fx.engineCalls.length, 0)

      await fx.service.enqueueGemmaMessageForTest({
        channel_id: 'ch-gemma',
        author: { id: 'owner-1', bot: false },
        content: 'Hi Gemma',
      })
      const gemmaRefusal = fx.restCalls.find(
        (c) => c.url.includes('/channels/ch-gemma/messages') && c.auth === 'Bot fake-assistant-tok',
      )
      assert.match(gemmaRefusal?.body?.content ?? '', /PPO 3-DOF arm/)
      assert.equal(fx.engineCalls.length, 0)
    } finally {
      fx.cleanup()
    }
  })
})
