/**
 * Standalone Background Reminder Tick Runner (Phase 3 M2-C + Phase 3B-3 §6.6).
 *
 * Bundled to `packages/llms-harness-ui/lib/reminder-tick.mjs` and invoked once per minute
 * by `llms-harness-reminders.timer` (`systemd --user`).
 * Runs with zero DSH / model / GPU dependency, fires desktop (`notify-send`) and direct
 * Discord Harness Bot REST notifications (`#announcements` with `<@ownerUserId>` ping),
 * updates `schedule.sqlite`, and exits immediately.
 */
import { execFile } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  ScheduleService,
  loadNotifyConfig,
  type ClaimedDueReminder,
  type NotifyConfig,
} from '../shared/schedule-core.ts'

const DISCORD_API_BASE = 'https://discord.com/api/v10'

export type ExecFileFn = (
  file: string,
  args: readonly string[],
) => Promise<{ stdout: string; stderr: string }>

export type FetchLikeFn = (
  url: string,
  init: {
    method: string
    headers: Record<string, string>
    body: string
  },
) => Promise<{
  ok: boolean
  status: number
  text: () => Promise<string>
}>

function defaultExecFile(
  file: string,
  args: readonly string[],
): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolvePromise, rejectPromise) => {
    execFile(file, args, { timeout: 10_000, maxBuffer: 512 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        rejectPromise(err)
        return
      }
      resolvePromise({ stdout, stderr })
    })
  })
}

export function resolveNotificationIconPath(): string {
  try {
    const thisDir = dirname(fileURLToPath(import.meta.url))
    const candidates = [
      resolve(thisDir, '..', '..', '..', 'icons', 'Gemma_logo_vector.svg'),
      resolve(thisDir, '..', '..', 'icons', 'Gemma_logo_vector.svg'),
      join(homedir(), 'Desktop', 'dsh_plugins', 'icons', 'Gemma_logo_vector.svg'),
    ]
    for (const c of candidates) {
      if (existsSync(c)) return c
    }
  } catch {}
  return 'dialog-information'
}

export function formatReminderTimeLabel(occurrenceAt: string): {
  hhmm: string
  dayShort: string
} {
  const hhmm = occurrenceAt.slice(11, 16) || '09:00'
  const dt = new Date(Date.parse(occurrenceAt))
  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const dayShort = Number.isNaN(dt.getTime())
    ? occurrenceAt.slice(0, 10)
    : `${weekdays[dt.getDay()]} ${dt.getDate()} ${months[dt.getMonth()]}`
  return { hhmm, dayShort }
}

export function formatDesktopNotification(rem: ClaimedDueReminder): {
  urgency: 'normal' | 'critical'
  title: string
  body: string
} {
  const { hhmm } = formatReminderTimeLabel(rem.occurrenceAt)
  if (rem.missed) {
    return {
      urgency: 'normal',
      title: rem.item.title,
      body: `Missed: was due ${hhmm}`,
    }
  }
  return {
    urgency: 'critical',
    title: rem.item.title,
    body: `Due ${hhmm}`,
  }
}

export function formatDiscordMessage(rem: {
  title: string
  occurrenceAt: string
  missed: boolean
  ownerUserId?: string | null
}): string {
  const { hhmm, dayShort } = formatReminderTimeLabel(rem.occurrenceAt)
  const mention = rem.ownerUserId ? `<@${rem.ownerUserId}> ` : ''
  if (rem.missed) {
    return `${mention}**Missed reminder:** ${rem.title} — was due ${hhmm} (${dayShort})`
  }
  return `${mention}**Reminder:** ${rem.title} — ${hhmm}`
}

export interface HarnessDiscordTickConfig {
  enabled: boolean
  harnessToken: string | null
  announcementsChannelId: string | null
  ownerUserId: string | null
}

/**
 * Reads `~/.dsh/llms-harness/discord.json` + `discord-state.json` directly so background
 * reminders work independently even when DSH is closed and Remote Mode is OFF (§6.6).
 */
export function loadHarnessDiscordTickConfig(runtimeDir: string): HarnessDiscordTickConfig {
  const discordPath = join(runtimeDir, 'discord.json')
  const statePath = join(runtimeDir, 'discord-state.json')

  let remindersToDiscord = true
  if (existsSync(statePath)) {
    try {
      const st = JSON.parse(readFileSync(statePath, 'utf8')) as { remindersToDiscord?: boolean }
      remindersToDiscord = st?.remindersToDiscord !== false
    } catch {}
  }

  if (!remindersToDiscord || !existsSync(discordPath)) {
    return {
      enabled: false,
      harnessToken: null,
      announcementsChannelId: null,
      ownerUserId: null,
    }
  }

  try {
    const raw = JSON.parse(readFileSync(discordPath, 'utf8')) as {
      ownerUserId?: string
      bots?: { harness?: { token?: string } }
      channels?: { announcements?: string }
    }
    const harnessToken = raw?.bots?.harness?.token?.trim() || null
    const announcementsChannelId = raw?.channels?.announcements?.trim() || null
    const ownerUserId = raw?.ownerUserId?.trim() || null
    return {
      enabled: Boolean(harnessToken && announcementsChannelId),
      harnessToken,
      announcementsChannelId,
      ownerUserId,
    }
  } catch {
    return {
      enabled: false,
      harnessToken: null,
      announcementsChannelId: null,
      ownerUserId: null,
    }
  }
}

async function postHarnessAnnouncement(
  cfg: HarnessDiscordTickConfig,
  content: string,
  fetchFn: FetchLikeFn,
  sleepFn: (ms: number) => Promise<void>,
): Promise<boolean> {
  if (!cfg.enabled || !cfg.harnessToken || !cfg.announcementsChannelId) return false
  const url = `${DISCORD_API_BASE}/channels/${cfg.announcementsChannelId}/messages`

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetchFn(url, {
        method: 'POST',
        headers: {
          Authorization: `Bot ${cfg.harnessToken}`,
          'User-Agent': 'LLMsHarness (local-dsh, 1.0)',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ content }),
      })
      if (res.ok || res.status === 204) {
        return true
      }
      if (res.status === 429 && attempt === 0) {
        let retryMs = 1500
        try {
          const parsed = JSON.parse(await res.text()) as { retry_after?: number }
          if (typeof parsed.retry_after === 'number' && parsed.retry_after > 0) {
            retryMs = Math.min(5000, Math.ceil(parsed.retry_after * 1000))
          }
        } catch {}
        await sleepFn(retryMs)
        continue
      }
      return false
    } catch {
      return false
    }
  }
  return false
}

export interface RunTickOptions {
  runtimeDir?: string
  now?: Date
  execFileFn?: ExecFileFn
  fetchFn?: FetchLikeFn
  sleepFn?: (ms: number) => Promise<void>
  iconPath?: string
  notifyConfigOverride?: NotifyConfig
  discordTickConfigOverride?: HarnessDiscordTickConfig
}

export interface RunTickResult {
  claimedCount: number
  desktopSentCount: number
  discordSentCount: number
  batchedMissed: boolean
}

export async function runReminderTick(opts?: RunTickOptions): Promise<RunTickResult> {
  const runtimeDir = opts?.runtimeDir ?? join(homedir(), '.dsh', 'llms-harness')
  const now = opts?.now ?? new Date()
  const execFn = opts?.execFileFn ?? defaultExecFile
  const fetchFn: FetchLikeFn =
    opts?.fetchFn ?? ((url, init) => fetch(url, init) as unknown as ReturnType<FetchLikeFn>)
  const sleepFn = opts?.sleepFn ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)))
  const iconPath = opts?.iconPath ?? resolveNotificationIconPath()
  const notifyCfg = opts?.notifyConfigOverride ?? loadNotifyConfig(runtimeDir)
  const discordCfg = opts?.discordTickConfigOverride ?? loadHarnessDiscordTickConfig(runtimeDir)

  const schedule = new ScheduleService({ runtimeDir })
  schedule.init()

  try {
    const claimed = schedule.claimDueReminders(now)
    const onTime = claimed.filter((c) => !c.missed)
    const missed = claimed.filter((c) => c.missed)

    let desktopSentCount = 0
    let discordSentCount = 0
    const batchedMissed = missed.length > 3

    const sendDesktop = async (
      urgency: 'normal' | 'critical',
      title: string,
      body: string,
    ): Promise<boolean> => {
      if (!notifyCfg.desktop) return false
      try {
        await execFn('notify-send', [
          '-a',
          'LLMs Harness',
          '-u',
          urgency,
          '-i',
          iconPath,
          title,
          body,
        ])
        return true
      } catch {
        return false
      }
    }

    // 1. Send on-time reminders individually
    for (const rem of onTime) {
      const wantsDesktop = rem.item.channels.includes('desktop') && notifyCfg.desktop
      const wantsDiscord = rem.item.channels.includes('discord') && discordCfg.enabled

      if (wantsDesktop) {
        const d = formatDesktopNotification(rem)
        const ok = await sendDesktop(d.urgency, d.title, d.body)
        if (ok) {
          schedule.markEventDesktopSent(rem.eventId)
          desktopSentCount += 1
        }
      }

      if (wantsDiscord) {
        const msg = formatDiscordMessage({
          title: rem.item.title,
          occurrenceAt: rem.occurrenceAt,
          missed: false,
          ownerUserId: discordCfg.ownerUserId,
        })
        const ok = await postHarnessAnnouncement(discordCfg, msg, fetchFn, sleepFn)
        schedule.markEventDiscordResult(rem.eventId, ok)
        if (ok) discordSentCount += 1
      } else if (!rem.item.channels.includes('discord')) {
        schedule.markEventDiscordResult(rem.eventId, true)
      }
    }

    // 2. Send missed reminders (batched if > 3 per §6.2 step 8)
    if (batchedMissed) {
      const anyWantsDesktop =
        notifyCfg.desktop && missed.some((m) => m.item.channels.includes('desktop'))
      const anyWantsDiscord =
        discordCfg.enabled && missed.some((m) => m.item.channels.includes('discord'))

      if (anyWantsDesktop) {
        const lines = missed.map((m) => {
          const { hhmm } = formatReminderTimeLabel(m.occurrenceAt)
          return `• ${m.item.title} (was due ${hhmm})`
        })
        const ok = await sendDesktop(
          'normal',
          `${missed.length} Missed Reminders`,
          lines.join('\n'),
        )
        if (ok) {
          for (const m of missed) {
            schedule.markEventDesktopSent(m.eventId)
          }
          desktopSentCount += 1
        }
      }

      if (anyWantsDiscord) {
        const mention = discordCfg.ownerUserId ? `<@${discordCfg.ownerUserId}> ` : ''
        const lines = missed.map((m) => {
          const { hhmm, dayShort } = formatReminderTimeLabel(m.occurrenceAt)
          return `• **${m.item.title}** — was due ${hhmm} (${dayShort})`
        })
        const content = `${mention}**Missed reminders (${missed.length}):**\n${lines.join('\n')}`
        const ok = await postHarnessAnnouncement(discordCfg, content, fetchFn, sleepFn)
        for (const m of missed) {
          schedule.markEventDiscordResult(m.eventId, ok)
        }
        if (ok) discordSentCount += 1
      }
    } else {
      for (const rem of missed) {
        const wantsDesktop = rem.item.channels.includes('desktop') && notifyCfg.desktop
        const wantsDiscord = rem.item.channels.includes('discord') && discordCfg.enabled

        if (wantsDesktop) {
          const d = formatDesktopNotification(rem)
          const ok = await sendDesktop(d.urgency, d.title, d.body)
          if (ok) {
            schedule.markEventDesktopSent(rem.eventId)
            desktopSentCount += 1
          }
        }

        if (wantsDiscord) {
          const msg = formatDiscordMessage({
            title: rem.item.title,
            occurrenceAt: rem.occurrenceAt,
            missed: true,
            ownerUserId: discordCfg.ownerUserId,
          })
          const ok = await postHarnessAnnouncement(discordCfg, msg, fetchFn, sleepFn)
          schedule.markEventDiscordResult(rem.eventId, ok)
          if (ok) discordSentCount += 1
        } else if (!rem.item.channels.includes('discord')) {
          schedule.markEventDiscordResult(rem.eventId, true)
        }
      }
    }

    // 3. Process pending Discord retries from prior failed ticks
    if (discordCfg.enabled) {
      const claimedIds = new Set(claimed.map((c) => c.eventId))
      const pending = schedule
        .listPendingDiscordRetries(now)
        .filter((p) => !claimedIds.has(p.eventId) && p.item.channels.includes('discord'))

      for (const pend of pending) {
        const msg = formatDiscordMessage({
          title: pend.item.title,
          occurrenceAt: pend.occurrenceAt,
          missed: pend.missed,
          ownerUserId: discordCfg.ownerUserId,
        })
        const ok = await postHarnessAnnouncement(discordCfg, msg, fetchFn, sleepFn)
        schedule.markEventDiscordResult(pend.eventId, ok)
        if (ok) discordSentCount += 1
      }
    }

    return {
      claimedCount: claimed.length,
      desktopSentCount,
      discordSentCount,
      batchedMissed,
    }
  } finally {
    schedule.dispose()
  }
}

// Execute when invoked directly as `node lib/reminder-tick.mjs`
const isMain = (() => {
  try {
    const entry = process.argv[1]
    return Boolean(entry && entry.endsWith('reminder-tick.mjs'))
  } catch {
    return false
  }
})()

if (isMain) {
  runReminderTick().catch(() => {
    process.exit(1)
  })
}
