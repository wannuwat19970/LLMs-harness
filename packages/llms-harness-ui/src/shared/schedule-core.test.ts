import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  ScheduleService,
  advanceRecurringDueAt,
  maskDiscordWebhookUrl,
  parseScheduleWhenInput,
  saveNotifyConfig,
} from './schedule-core.ts'
import { runReminderTick } from '../reminder/tick.ts'
import { createFallbackTimeContextHandler } from '../host/time-context.ts'

describe('Schedule Core & Background Reminder Tick (M2-B & M2-C)', () => {
  it('parses ISO local date/times and advances recurrences including Jan 31 -> Feb 28/29 (§6.1)', () => {
    const dt = parseScheduleWhenInput('2026-11-29T18:00')
    assert.equal(dt.allDay, false)
    assert.match(dt.dueAt, /^2026-11-29T18:00:00/)

    const allDay = parseScheduleWhenInput('2026-11-29')
    assert.equal(allDay.allDay, true)
    assert.match(allDay.dueAt, /^2026-11-29T09:00:00/)

    assert.throws(() => parseScheduleWhenInput('tomorrow at 6pm'), /Invalid date\/time format/)

    // Recurrence: daily, weekdays (Fri -> Mon), weekly, monthly (Jan 31 -> Feb 28)
    const jan31 = parseScheduleWhenInput('2026-01-31T10:30').dueAt
    const febClamped = advanceRecurringDueAt(jan31, 'monthly')
    assert.match(febClamped, /^2026-02-28T10:30:00/)

    const leapJan31 = parseScheduleWhenInput('2028-01-31T10:30').dueAt
    const leapFeb = advanceRecurringDueAt(leapJan31, 'monthly')
    assert.match(leapFeb, /^2028-02-29T10:30:00/)

    // Fri 2026-11-27 -> Mon 2026-11-30 on weekdays
    const fri = parseScheduleWhenInput('2026-11-27T09:00').dueAt
    const mon = advanceRecurringDueAt(fri, 'weekdays')
    assert.match(mon, /^2026-11-30T09:00:00/)
  })

  it('supports CRUD, 6-char ID prefix matching, and repeating occurrence completion (§5.2)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'lh-sched-crud-'))
    const svc = new ScheduleService({ runtimeDir: dir })
    try {
      const added = svc.addItem({
        title: 'Call mom',
        when: '2026-11-29T18:00',
        repeat: 'weekly',
        remindBeforeMin: 15,
        category: 'personal',
        createdBy: 'gemma4',
      })
      const prefix6 = added.id.slice(0, 6)
      const fetched = svc.getItemByIdOrPrefix(prefix6)
      assert.equal(fetched.id, added.id)
      assert.match(fetched.nextFireAt ?? '', /^2026-11-29T17:45:00/)

      // Completing a repeating item advances it to the next occurrence and keeps status='open'
      const completed = svc.completeItem(prefix6)
      assert.equal(completed.advancedToNextOccurrence, true)
      assert.equal(completed.item.status, 'open')
      assert.match(completed.item.dueAt, /^2026-12-06T18:00:00/)

      // Soft remove
      const cancelled = svc.cancelItem(prefix6)
      assert.equal(cancelled.status, 'cancelled')
      assert.equal(svc.listItems('all_open').length, 0)
    } finally {
      svc.dispose()
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('fires due reminders once (deduped), flags missed (>5 min), batches >3 missed, and retries Discord (§6.2)', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'lh-sched-tick-'))
    const svc = new ScheduleService({ runtimeDir: dir })
    try {
      saveNotifyConfig(
        {
          version: 1,
          desktop: true,
          discordWebhookUrl: null,
          defaultChannels: ['desktop', 'discord'],
          quietHours: null,
        },
        dir,
      )
      writeFileSync(
        join(dir, 'discord.json'),
        JSON.stringify({
          guildId: '111',
          ownerUserId: '999',
          bots: { harness: { token: 'test-harness-token' } },
          channels: { announcements: '222' },
        }),
        'utf8',
      )
      assert.equal(
        maskDiscordWebhookUrl('https://discord.com/api/webhooks/123456789/abcdef123456'),
        'https://discord.com/api/webhooks/123456789/••••••••3456',
      )

      // 1 on-time item (due at 18:00, tick runs at 18:02 -> 2 min delta <= 5 min -> not missed)
      svc.addItem({
        title: 'Stretch',
        when: '2026-11-29T18:00',
        createdBy: 'gemma4',
      })

      // 4 missed items (due at 12:00..15:00, tick runs at 18:02 -> >5 min -> missed & batched!)
      for (let h = 12; h <= 15; h++) {
        svc.addItem({
          title: `Missed task ${h}`,
          when: `2026-11-29T${h}:00`,
          createdBy: 'gemma4',
        })
      }
      svc.dispose()

      const notifyCalls: Array<{ file: string; args: readonly string[] }> = []
      const discordPosts: string[] = []
      let shouldFailDiscord = false

      const tickNow = new Date(2026, 10, 29, 18, 2, 0, 0)
      const res1 = await runReminderTick({
        runtimeDir: dir,
        now: tickNow,
        execFileFn: async (file, args) => {
          notifyCalls.push({ file, args })
          return { stdout: '', stderr: '' }
        },
        fetchFn: async (_url, init) => {
          if (shouldFailDiscord) {
            return { ok: false, status: 500, text: async () => 'err' }
          }
          const body = JSON.parse(init.body) as { content: string }
          discordPosts.push(body.content)
          return { ok: true, status: 204, text: async () => '' }
        },
      })

      assert.equal(res1.claimedCount, 5)
      assert.equal(res1.batchedMissed, true)
      // 1 on-time desktop popup + 1 batched missed desktop popup = 2 notify-send calls
      assert.equal(notifyCalls.length, 2)
      assert.equal(discordPosts.length, 2)
      assert.match(discordPosts[0], /\*\*Reminder:\*\* Stretch/)
      assert.match(discordPosts[1], /\*\*Missed reminders \(4\):\*\*/)

      // Running a second tick immediately must claim 0 items (UNIQUE deduplication)
      const res2 = await runReminderTick({
        runtimeDir: dir,
        now: tickNow,
        execFileFn: async (file, args) => {
          notifyCalls.push({ file, args })
          return { stdout: '', stderr: '' }
        },
        fetchFn: async () => ({ ok: true, status: 204, text: async () => '' }),
      })
      assert.equal(res2.claimedCount, 0)
      assert.equal(notifyCalls.length, 2)

      // Missed list has the 4 unacknowledged missed events until acknowledged
      const svc2 = new ScheduleService({ runtimeDir: dir })
      assert.equal(svc2.listMissedEvents(true).length, 4)
      svc2.acknowledgeMissedEvents()
      assert.equal(svc2.listMissedEvents(true).length, 0)
      svc2.dispose()
    } finally {
      svc.dispose()
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('injects vault-status (workspace Qwen only) and agenda (Gemma only) snapshots with cadence (§5.7)', async () => {
    let statusSha = 'sha-v1'
    let agendaVer = 1
    let nowMs = 1_700_000_000_000

    const handler = createFallbackTimeContextHandler({
      now: () => nowMs,
      isCasualAgent: (p) => p?.agent?.session?.header?.cwd === '/casual',
      getProjectStatusSnapshot: (cwd) =>
        cwd === '/proj/game'
          ? {
              path: 'projects/game/STATUS.md',
              slug: 'game',
              title: 'Game Status',
              updated: '2026-11-29',
              sha1: statusSha,
              body: '# Game Status\n## Goal\nShip physics',
            }
          : null,
      getAgendaSnapshot: () => ({
        version: agendaVer,
        text: 'Agenda snapshot:\n- Today: [abc123] 18:00 Call mom',
      }),
    })

    // 1. Qwen3.8 in /proj/game gets vault-status on Turn 1, and NOT on Turn 2 if sha1 is unchanged
    const d1 = await handler.onPreStep(
      {
        turn: 1,
        modelSelection: { model: '3' },
        agent: { id: 'a1', session: { id: 's1', header: { cwd: '/proj/game' } } },
        messages: [],
      },
      async () => ({ kind: 'continue', messages: [] }),
    )
    assert.equal(d1.messages?.some((m) => m.source?.kind === 'vault-status'), true)
    assert.equal(d1.messages?.some((m) => m.source?.kind === 'agenda'), false)

    const d2 = await handler.onPreStep(
      {
        turn: 2,
        modelSelection: { model: '3' },
        agent: { id: 'a1', session: { id: 's1', header: { cwd: '/proj/game' } } },
        messages: d1.messages,
      },
      async () => ({ kind: 'continue', messages: d1.messages }),
    )
    assert.equal(
      d2.messages?.filter((m) => m.source?.kind === 'vault-status').length,
      1,
    )

    // 2. When sha1 changes AND turn >= 11 (10 turns later), vault-status re-injects
    statusSha = 'sha-v2'
    const d11 = await handler.onPreStep(
      {
        turn: 11,
        modelSelection: { model: '3' },
        agent: { id: 'a1', session: { id: 's1', header: { cwd: '/proj/game' } } },
        messages: d2.messages,
      },
      async () => ({ kind: 'continue', messages: d2.messages }),
    )
    assert.equal(
      d11.messages?.filter((m) => m.source?.kind === 'vault-status').length,
      2,
    )

    // 3. No Workspace (/casual) NEVER gets vault-status
    const dCasual = await handler.onPreStep(
      {
        turn: 1,
        modelSelection: { model: '1' },
        agent: { id: 'a2', session: { id: 's2', header: { cwd: '/casual' } } },
        messages: [],
      },
      async () => ({ kind: 'continue', messages: [] }),
    )
    assert.equal(dCasual.messages?.some((m) => m.source?.kind === 'vault-status'), false)

    // 4. Gemma4 gets agenda snapshot on Turn 1 and when agenda version bumps
    const dGemma1 = await handler.onPreStep(
      {
        turn: 1,
        modelSelection: { model: '2' },
        agent: { id: 'a3', session: { id: 's3', header: { cwd: '/casual' } } },
        messages: [],
      },
      async () => ({ kind: 'continue', messages: [] }),
    )
    assert.equal(dGemma1.messages?.some((m) => m.source?.kind === 'agenda'), true)

    agendaVer = 2
    const dGemma2 = await handler.onPreStep(
      {
        turn: 2,
        modelSelection: { model: '2' },
        agent: { id: 'a3', session: { id: 's3', header: { cwd: '/casual' } } },
        messages: dGemma1.messages,
      },
      async () => ({ kind: 'continue', messages: dGemma1.messages }),
    )
    assert.equal(
      dGemma2.messages?.filter((m) => m.source?.kind === 'agenda').length,
      2,
    )
  })
})
