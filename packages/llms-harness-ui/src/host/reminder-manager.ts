/**
 * Host Reminder & systemd User Timer Manager (Phase 3 M2-C, §6.2 & §6.3).
 *
 * - Manages user-consented installation/removal of `llms-harness-reminders.service`
 *   and `llms-harness-reminders.timer` under `~/.config/systemd/user/`.
 * - Provides `sendTestNotification()` to verify desktop `notify-send` and Discord webhook.
 * - Never fires scheduled reminders inside the host process (single-owner rule: only
 *   the standalone `reminder-tick.mjs` sends scheduled notifications).
 */
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  loadNotifyConfig,
  saveNotifyConfig,
  type NotifyChannel,
  type NotifyConfig,
} from '../shared/schedule-core.ts'
import { resolveNotificationIconPath } from '../reminder/tick.ts'

const SERVICE_UNIT_NAME = 'llms-harness-reminders.service'
const TIMER_UNIT_NAME = 'llms-harness-reminders.timer'

function runCmd(
  file: string,
  args: readonly string[],
): Promise<{ ok: boolean; stdout: string; stderr: string }> {
  return new Promise((resolvePromise) => {
    execFile(file, args, { timeout: 10_000, maxBuffer: 512 * 1024 }, (err, stdout, stderr) => {
      resolvePromise({
        ok: !err,
        stdout: (stdout ?? '').trim(),
        stderr: (stderr ?? '').trim(),
      })
    })
  })
}

export function resolveTickScriptPath(): string {
  try {
    const thisDir = dirname(fileURLToPath(import.meta.url))
    const candidates = [
      resolve(thisDir, 'reminder-tick.mjs'),
      resolve(thisDir, '..', 'lib', 'reminder-tick.mjs'),
      resolve(thisDir, '..', '..', 'lib', 'reminder-tick.mjs'),
      join(
        homedir(),
        'Desktop',
        'dsh_plugins',
        'packages',
        'llms-harness-ui',
        'lib',
        'reminder-tick.mjs',
      ),
    ]
    for (const c of candidates) {
      if (existsSync(c)) return c
    }
    return candidates[0]
  } catch {
    return join(
      homedir(),
      'Desktop',
      'dsh_plugins',
      'packages',
      'llms-harness-ui',
      'lib',
      'reminder-tick.mjs',
    )
  }
}

export function buildSystemdUnits(nodeBin = process.execPath, tickScript = resolveTickScriptPath()): {
  serviceContent: string
  timerContent: string
} {
  const serviceContent = `[Unit]
Description=LLMs Harness reminder tick

[Service]
Type=oneshot
ExecStart=${nodeBin} ${tickScript}
Environment=DBUS_SESSION_BUS_ADDRESS=unix:path=%t/bus
Nice=10
`

  const timerContent = `[Unit]
Description=LLMs Harness reminder tick (every minute)

[Timer]
OnCalendar=minutely
AccuracySec=5s
Persistent=true

[Install]
WantedBy=timers.target
`
  return { serviceContent, timerContent }
}

export interface TimerStatusInfo {
  installed: boolean
  active: boolean
  enabled: boolean
  statusText: 'Active' | 'Not installed' | 'Inactive' | 'Error'
  servicePath: string
  timerPath: string
  detail?: string
}

export class ReminderManager {
  readonly runtimeDir: string
  readonly systemdUserDir: string

  constructor(opts?: { runtimeDir?: string; systemdUserDir?: string }) {
    this.runtimeDir = opts?.runtimeDir ?? join(homedir(), '.dsh', 'llms-harness')
    this.systemdUserDir = opts?.systemdUserDir ?? join(homedir(), '.config', 'systemd', 'user')
  }

  getServiceUnitPath(): string {
    return join(this.systemdUserDir, SERVICE_UNIT_NAME)
  }

  getTimerUnitPath(): string {
    return join(this.systemdUserDir, TIMER_UNIT_NAME)
  }

  async getTimerStatus(): Promise<TimerStatusInfo> {
    const servicePath = this.getServiceUnitPath()
    const timerPath = this.getTimerUnitPath()
    const installed = existsSync(servicePath) && existsSync(timerPath)

    if (!installed) {
      return {
        installed: false,
        active: false,
        enabled: false,
        statusText: 'Not installed',
        servicePath,
        timerPath,
      }
    }

    const activeRes = await runCmd('systemctl', ['--user', 'is-active', TIMER_UNIT_NAME])
    const enabledRes = await runCmd('systemctl', ['--user', 'is-enabled', TIMER_UNIT_NAME])
    const active = activeRes.stdout === 'active'
    const enabled = enabledRes.stdout === 'enabled'

    return {
      installed: true,
      active,
      enabled,
      statusText: active ? 'Active' : 'Inactive',
      servicePath,
      timerPath,
      detail: active ? undefined : activeRes.stderr || activeRes.stdout,
    }
  }

  async installTimer(): Promise<{ ok: boolean; status: TimerStatusInfo; error?: string }> {
    try {
      mkdirSync(this.systemdUserDir, { recursive: true })
      const { serviceContent, timerContent } = buildSystemdUnits()
      writeFileSync(this.getServiceUnitPath(), serviceContent, 'utf8')
      writeFileSync(this.getTimerUnitPath(), timerContent, 'utf8')

      const reload = await runCmd('systemctl', ['--user', 'daemon-reload'])
      if (!reload.ok) {
        const st = await this.getTimerStatus()
        return {
          ok: false,
          status: st,
          error: reload.stderr || 'systemctl --user daemon-reload failed',
        }
      }

      const enable = await runCmd('systemctl', [
        '--user',
        'enable',
        '--now',
        TIMER_UNIT_NAME,
      ])
      const st = await this.getTimerStatus()
      if (!enable.ok) {
        return {
          ok: false,
          status: st,
          error: enable.stderr || 'systemctl --user enable --now failed',
        }
      }
      return { ok: true, status: st }
    } catch (err) {
      const st = await this.getTimerStatus()
      return {
        ok: false,
        status: st,
        error: err instanceof Error ? err.message : String(err),
      }
    }
  }

  async uninstallTimer(): Promise<{ ok: boolean; status: TimerStatusInfo; error?: string }> {
    try {
      await runCmd('systemctl', ['--user', 'disable', '--now', TIMER_UNIT_NAME])
      if (existsSync(this.getTimerUnitPath())) {
        unlinkSync(this.getTimerUnitPath())
      }
      if (existsSync(this.getServiceUnitPath())) {
        unlinkSync(this.getServiceUnitPath())
      }
      await runCmd('systemctl', ['--user', 'daemon-reload'])
      const st = await this.getTimerStatus()
      return { ok: true, status: st }
    } catch (err) {
      const st = await this.getTimerStatus()
      return {
        ok: false,
        status: st,
        error: err instanceof Error ? err.message : String(err),
      }
    }
  }

  private readDiscordBotMeta(): { configured: boolean; harnessToken: string | null; announcementsId: string | null; ownerUserId: string | null } {
    const discordPath = join(this.runtimeDir, 'discord.json')
    if (!existsSync(discordPath)) {
      return { configured: false, harnessToken: null, announcementsId: null, ownerUserId: null }
    }
    try {
      const raw = JSON.parse(readFileSync(discordPath, 'utf8')) as {
        ownerUserId?: string
        bots?: { harness?: { token?: string } }
        channels?: { announcements?: string }
      }
      const token = raw?.bots?.harness?.token?.trim() || null
      const announcementsId = raw?.channels?.announcements?.trim() || null
      const ownerUserId = raw?.ownerUserId?.trim() || null
      return {
        configured: Boolean(token && announcementsId),
        harnessToken: token,
        announcementsId,
        ownerUserId,
      }
    } catch {
      return { configured: false, harnessToken: null, announcementsId: null, ownerUserId: null }
    }
  }

  private readRemindersToDiscordFlag(): boolean {
    const statePath = join(this.runtimeDir, 'discord-state.json')
    if (!existsSync(statePath)) return true
    try {
      const parsed = JSON.parse(readFileSync(statePath, 'utf8')) as { remindersToDiscord?: boolean }
      return parsed?.remindersToDiscord !== false
    } catch {
      return true
    }
  }

  getMaskedNotifyConfig(): {
    version: 1
    desktop: boolean
    discordConfigured: boolean
    remindersToDiscord: boolean
    channelLabel: string
    discordWebhookMasked: string | null
    defaultChannels: NotifyChannel[]
    quietHours: { from: string; to: string } | null
  } {
    const cfg = loadNotifyConfig(this.runtimeDir)
    const discordMeta = this.readDiscordBotMeta()
    const remindersToDiscord = this.readRemindersToDiscordFlag()
    return {
      version: 1,
      desktop: cfg.desktop,
      discordConfigured: discordMeta.configured,
      remindersToDiscord,
      channelLabel: '#announcements (Harness)',
      discordWebhookMasked: null,
      defaultChannels: cfg.defaultChannels,
      quietHours: cfg.quietHours,
    }
  }

  updateNotifyConfig(patch: {
    desktop?: boolean
    discordWebhookUrl?: string | null
    defaultChannels?: NotifyChannel[]
    quietHours?: { from: string; to: string } | null
  }): ReturnType<ReminderManager['getMaskedNotifyConfig']> {
    const cur = loadNotifyConfig(this.runtimeDir)
    const updated: NotifyConfig = {
      version: 1,
      desktop: typeof patch.desktop === 'boolean' ? patch.desktop : cur.desktop,
      discordWebhookUrl: null,
      defaultChannels: Array.isArray(patch.defaultChannels)
        ? patch.defaultChannels
        : cur.defaultChannels,
      quietHours: patch.quietHours !== undefined ? patch.quietHours : cur.quietHours,
    }
    saveNotifyConfig(updated, this.runtimeDir)
    return this.getMaskedNotifyConfig()
  }

  async sendTestNotification(): Promise<{
    ok: boolean
    desktopSent: boolean
    discordSent: boolean
    errors: string[]
  }> {
    const cfg = loadNotifyConfig(this.runtimeDir)
    const errors: string[] = []
    let desktopSent = false
    let discordSent = false

    if (cfg.desktop) {
      const iconPath = resolveNotificationIconPath()
      const res = await runCmd('notify-send', [
        '-a',
        'LLMs Harness',
        '-u',
        'normal',
        '-i',
        iconPath,
        'LLMs Harness Test Reminder',
        'Desktop reminders are active and ready.',
      ])
      if (res.ok) {
        desktopSent = true
      } else {
        errors.push(`Desktop notify-send failed: ${res.stderr || 'error'}`)
      }
    }

    const discordMeta = this.readDiscordBotMeta()
    const remindersEnabled = this.readRemindersToDiscordFlag()
    if (discordMeta.configured && remindersEnabled && discordMeta.harnessToken && discordMeta.announcementsId) {
      try {
        const mention = discordMeta.ownerUserId ? `<@${discordMeta.ownerUserId}> ` : ''
        const resp = await fetch(
          `https://discord.com/api/v10/channels/${discordMeta.announcementsId}/messages`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bot ${discordMeta.harnessToken}`,
              'Content-Type': 'application/json',
              'User-Agent': 'LLMsHarness (local-dsh, 1.0)',
            },
            body: JSON.stringify({
              content: `${mention}**Test reminder:** LLMs Harness → #announcements reminder delivery is active and working.`,
            }),
          },
        )
        if (resp.ok) {
          discordSent = true
        } else {
          errors.push(`Discord Harness bot HTTP ${resp.status}`)
        }
      } catch (err) {
        errors.push(`Discord Harness bot failed: ${err instanceof Error ? err.message : String(err)}`)
      }
    }

    return {
      ok: errors.length === 0 && (desktopSent || discordSent),
      desktopSent,
      discordSent,
      errors,
    }
  }
}
