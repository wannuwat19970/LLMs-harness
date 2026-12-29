/**
 * Schedule & Reminder Core Service (Phase 3 M2-C, §§5.2, 5.7, 6).
 *
 * Shared between the Node host plugin and the standalone systemd reminder tick script
 * (`lib/reminder-tick.mjs`). Zero DSH or React imports.
 */
import { randomUUID } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export type ScheduleCategory = 'work' | 'coding' | 'personal' | 'reminder'
export type ScheduleRepeat = 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly'
export type ScheduleStatus = 'open' | 'done' | 'cancelled'
export type ScheduleRange = 'today' | 'week' | 'overdue' | 'all_open' | 'all'
export type NotifyChannel = 'desktop' | 'discord'

export interface ScheduleRecord {
  id: string
  title: string
  notes: string | null
  category: ScheduleCategory
  allDay: boolean
  dueAt: string
  repeat: ScheduleRepeat
  remindBeforeMin: number
  channels: NotifyChannel[]
  nextFireAt: string | null
  status: ScheduleStatus
  createdBy: string
  sourceSession: string | null
  createdAt: string
  updatedAt: string
}

export interface ReminderEventRecord {
  id: string
  itemId: string
  title: string
  category: ScheduleCategory
  occurrenceAt: string
  firedAt: string
  missed: boolean
  desktopSentAt: string | null
  discordSentAt: string | null
  discordAttempts: number
  acknowledgedAt: string | null
}

export interface NotifyConfig {
  version: 1
  desktop: boolean
  discordWebhookUrl: string | null
  defaultChannels: NotifyChannel[]
  quietHours: { from: string; to: string } | null
}

const SCHEDULE_SCHEMA_VERSION = '1'

export function formatScheduleIso(date: Date): string {
  const tzOffsetMin = -date.getTimezoneOffset()
  const sign = tzOffsetMin >= 0 ? '+' : '-'
  const absMin = Math.abs(tzOffsetMin)
  const hhOffset = String(Math.floor(absMin / 60)).padStart(2, '0')
  const mmOffset = String(absMin % 60).padStart(2, '0')

  const yyyy = date.getFullYear()
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  const hh = String(date.getHours()).padStart(2, '0')
  const min = String(date.getMinutes()).padStart(2, '0')
  const ss = String(date.getSeconds()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}T${hh}:${min}:${ss}${sign}${hhOffset}:${mmOffset}`
}

export function parseScheduleWhenInput(raw: string): {
  dueAt: string
  allDay: boolean
  dateObj: Date
} {
  if (typeof raw !== 'string' || !raw.trim()) {
    throw new Error(
      `Invalid date/time: empty value. Expected ISO local time 'YYYY-MM-DDTHH:MM' (e.g. '2026-11-29T18:00') or 'YYYY-MM-DD' for all-day.`,
    )
  }
  const trimmed = raw.trim()

  // All-day: YYYY-MM-DD
  const dayOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed)
  if (dayOnly) {
    const y = Number(dayOnly[1])
    const m = Number(dayOnly[2])
    const d = Number(dayOnly[3])
    const dt = new Date(y, m - 1, d, 9, 0, 0, 0)
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) {
      throw new Error(`Invalid calendar date "${trimmed}".`)
    }
    return { dueAt: formatScheduleIso(dt), allDay: true, dateObj: dt }
  }

  // Date + Time: YYYY-MM-DDTHH:MM or YYYY-MM-DD HH:MM (with optional :SS and optional offset)
  const dtMatch =
    /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:Z|[+-]\d{2}:\d{2})?$/.exec(trimmed)
  if (!dtMatch) {
    throw new Error(
      `Invalid date/time format "${trimmed}". Expected ISO local time 'YYYY-MM-DDTHH:MM' (e.g. '2026-11-29T18:00') or 'YYYY-MM-DD' for all-day.`,
    )
  }

  const y = Number(dtMatch[1])
  const m = Number(dtMatch[2])
  const d = Number(dtMatch[3])
  const hh = Number(dtMatch[4])
  const mm = Number(dtMatch[5])
  const ss = dtMatch[6] ? Number(dtMatch[6]) : 0

  if (hh > 23 || mm > 59 || ss > 59) {
    throw new Error(`Invalid time in "${trimmed}". Hours must be 00-23 and minutes 00-59.`)
  }
  const dt = new Date(y, m - 1, d, hh, mm, ss, 0)
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) {
    throw new Error(`Invalid calendar date "${trimmed}".`)
  }

  return { dueAt: formatScheduleIso(dt), allDay: false, dateObj: dt }
}

export function computeNextFireAt(dueAtIso: string, remindBeforeMin: number): string {
  const dueMs = Date.parse(dueAtIso)
  const fireMs = dueMs - Math.max(0, remindBeforeMin) * 60_000
  return formatScheduleIso(new Date(fireMs))
}

/**
 * Advances a recurring due_at timestamp to the next occurrence in local time (§6.1).
 * Handles monthly end-of-month clamping (e.g. Jan 31 -> Feb 28/29).
 */
export function advanceRecurringDueAt(
  dueAtIso: string,
  repeat: ScheduleRepeat,
  originalTargetDay?: number,
): string {
  const cur = new Date(Date.parse(dueAtIso))
  const y = cur.getFullYear()
  const m = cur.getMonth()
  const d = cur.getDate()
  const hh = cur.getHours()
  const min = cur.getMinutes()
  const ss = cur.getSeconds()

  if (repeat === 'daily') {
    return formatScheduleIso(new Date(y, m, d + 1, hh, min, ss, 0))
  }
  if (repeat === 'weekdays') {
    const next = new Date(y, m, d + 1, hh, min, ss, 0)
    while (next.getDay() === 0 || next.getDay() === 6) {
      next.setDate(next.getDate() + 1)
    }
    return formatScheduleIso(next)
  }
  if (repeat === 'weekly') {
    return formatScheduleIso(new Date(y, m, d + 7, hh, min, ss, 0))
  }
  if (repeat === 'monthly') {
    const desiredDay = originalTargetDay ?? d
    const targetMonthDate = new Date(y, m + 1, 1, hh, min, ss, 0)
    const targetYear = targetMonthDate.getFullYear()
    const targetMonth = targetMonthDate.getMonth()
    const lastDayOfTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate()
    const clampedDay = Math.min(desiredDay, lastDayOfTargetMonth)
    return formatScheduleIso(new Date(targetYear, targetMonth, clampedDay, hh, min, ss, 0))
  }
  return dueAtIso
}

export function loadNotifyConfig(runtimeDir = join(homedir(), '.dsh', 'llms-harness')): NotifyConfig {
  const filePath = join(runtimeDir, 'notify.json')
  const defaults: NotifyConfig = {
    version: 1,
    desktop: true,
    discordWebhookUrl: null,
    defaultChannels: ['desktop', 'discord'],
    quietHours: null,
  }
  if (!existsSync(filePath)) {
    saveNotifyConfig(defaults, runtimeDir)
    return defaults
  }
  try {
    const parsed = JSON.parse(readFileSync(filePath, 'utf8')) as Partial<NotifyConfig>
    return {
      version: 1,
      desktop: typeof parsed.desktop === 'boolean' ? parsed.desktop : true,
      discordWebhookUrl:
        typeof parsed.discordWebhookUrl === 'string' && parsed.discordWebhookUrl.trim()
          ? parsed.discordWebhookUrl.trim()
          : null,
      defaultChannels: Array.isArray(parsed.defaultChannels)
        ? (parsed.defaultChannels.filter((c) => c === 'desktop' || c === 'discord') as NotifyChannel[])
        : ['desktop', 'discord'],
      quietHours:
        parsed.quietHours &&
        typeof parsed.quietHours.from === 'string' &&
        typeof parsed.quietHours.to === 'string'
          ? { from: parsed.quietHours.from, to: parsed.quietHours.to }
          : null,
    }
  } catch {
    return defaults
  }
}

export function saveNotifyConfig(
  config: NotifyConfig,
  runtimeDir = join(homedir(), '.dsh', 'llms-harness'),
): void {
  mkdirSync(runtimeDir, { recursive: true })
  const filePath = join(runtimeDir, 'notify.json')
  writeFileSync(filePath, JSON.stringify(config, null, 2) + '\n', {
    encoding: 'utf8',
    mode: 0o600,
  })
  try {
    chmodSync(filePath, 0o600)
  } catch {}
}

export function maskDiscordWebhookUrl(url: string | null | undefined): string | null {
  if (!url || !url.trim()) return null
  const trimmed = url.trim()
  const m = /^(https:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/)([A-Za-z0-9_-]+)$/i.exec(
    trimmed,
  )
  if (m) {
    const token = m[2]
    const tail = token.slice(-4)
    return `${m[1]}••••••••${tail}`
  }
  return '••••••••'
}

export interface ClaimedDueReminder {
  eventId: string
  item: ScheduleRecord
  occurrenceAt: string
  firedAt: string
  missed: boolean
}

export class ScheduleService {
  readonly dbPath: string
  readonly runtimeDir: string
  private db: DatabaseSync | null = null
  private changeVersion = 1
  private onEvent?: (event: string, data: unknown) => void

  constructor(opts?: {
    runtimeDir?: string
    dbPath?: string
    onEvent?: (event: string, data: unknown) => void
  }) {
    this.runtimeDir = opts?.runtimeDir ?? join(homedir(), '.dsh', 'llms-harness')
    this.dbPath = opts?.dbPath ?? join(this.runtimeDir, 'schedule.sqlite')
    this.onEvent = opts?.onEvent
  }

  init(): void {
    mkdirSync(dirname(this.dbPath), { recursive: true })
    if (this.db && this.db.isOpen) return
    this.db = new DatabaseSync(this.dbPath)
    this.db.exec('PRAGMA journal_mode = WAL;')
    this.db.exec('PRAGMA busy_timeout = 3000;')

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
      INSERT OR IGNORE INTO meta (key, value) VALUES ('schema_version', '${SCHEDULE_SCHEMA_VERSION}');

      CREATE TABLE IF NOT EXISTS items (
        id                TEXT PRIMARY KEY,
        title             TEXT NOT NULL,
        notes             TEXT,
        category          TEXT NOT NULL CHECK (category IN ('work','coding','personal','reminder')),
        all_day           INTEGER NOT NULL DEFAULT 0,
        due_at            TEXT NOT NULL,
        repeat            TEXT NOT NULL DEFAULT 'none' CHECK (repeat IN ('none','daily','weekdays','weekly','monthly')),
        remind_before_min INTEGER NOT NULL DEFAULT 0,
        channels          TEXT NOT NULL DEFAULT '["desktop","discord"]',
        next_fire_at      TEXT,
        status            TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','done','cancelled')),
        created_by        TEXT NOT NULL,
        source_session    TEXT,
        created_at        TEXT NOT NULL,
        updated_at        TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS items_fire ON items(status, next_fire_at);

      CREATE TABLE IF NOT EXISTS reminder_events (
        id               TEXT PRIMARY KEY,
        item_id          TEXT NOT NULL REFERENCES items(id),
        occurrence_at    TEXT NOT NULL,
        fired_at         TEXT NOT NULL,
        missed           INTEGER NOT NULL DEFAULT 0,
        desktop_sent_at  TEXT,
        discord_sent_at  TEXT,
        discord_attempts INTEGER NOT NULL DEFAULT 0,
        acknowledged_at  TEXT,
        UNIQUE (item_id, occurrence_at)
      );
    `)
  }

  dispose(): void {
    if (this.db && this.db.isOpen) {
      try {
        this.db.close()
      } catch {}
    }
    this.db = null
  }

  getChangeVersion(): number {
    return this.changeVersion
  }

  private bumpChange(): void {
    this.changeVersion += 1
    this.onEvent?.('schedule', { type: 'changed', version: this.changeVersion })
  }

  private mapRowToItem(r: Record<string, any>): ScheduleRecord {
    let channels: NotifyChannel[] = ['desktop', 'discord']
    try {
      const parsed = JSON.parse(r.channels || '["desktop","discord"]')
      if (Array.isArray(parsed)) {
        channels = parsed.filter((c) => c === 'desktop' || c === 'discord')
      }
    } catch {}
    return {
      id: r.id,
      title: r.title,
      notes: r.notes ?? null,
      category: (r.category || 'reminder') as ScheduleCategory,
      allDay: Boolean(r.all_day),
      dueAt: r.due_at,
      repeat: (r.repeat || 'none') as ScheduleRepeat,
      remindBeforeMin: Number(r.remind_before_min ?? 0),
      channels,
      nextFireAt: r.next_fire_at ?? null,
      status: (r.status || 'open') as ScheduleStatus,
      createdBy: r.created_by || 'user',
      sourceSession: r.source_session ?? null,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }
  }

  addItem(opts: {
    title: string
    when: string
    notes?: string | null
    category?: ScheduleCategory
    repeat?: ScheduleRepeat
    remindBeforeMin?: number
    channels?: NotifyChannel[]
    createdBy?: string
    sourceSession?: string | null
  }): ScheduleRecord {
    this.init()
    const title = (opts.title ?? '').trim()
    if (!title) {
      throw new Error('title is required to add a schedule item')
    }
    const parsedWhen = parseScheduleWhenInput(opts.when)
    const category: ScheduleCategory = opts.category ?? 'reminder'
    const repeat: ScheduleRepeat = opts.repeat ?? 'none'
    const remindBeforeMin = Math.max(0, Math.min(10080, Math.floor(opts.remindBeforeMin ?? 0)))
    const channels: NotifyChannel[] =
      opts.channels && opts.channels.length > 0 ? opts.channels : ['desktop', 'discord']
    const nextFireAt = computeNextFireAt(parsedWhen.dueAt, remindBeforeMin)
    const nowIso = formatScheduleIso(new Date())
    const id = randomUUID()

    this.db!.prepare(
      `INSERT INTO items (
        id, title, notes, category, all_day, due_at, repeat,
        remind_before_min, channels, next_fire_at, status,
        created_by, source_session, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?, ?, ?)`,
    ).run(
      id,
      title,
      opts.notes ?? null,
      category,
      parsedWhen.allDay ? 1 : 0,
      parsedWhen.dueAt,
      repeat,
      remindBeforeMin,
      JSON.stringify(channels),
      nextFireAt,
      opts.createdBy ?? 'user',
      opts.sourceSession ?? null,
      nowIso,
      nowIso,
    )

    this.bumpChange()
    return this.getItemByIdOrPrefix(id)
  }

  getItemByIdOrPrefix(idOrPrefix: string): ScheduleRecord {
    this.init()
    const clean = (idOrPrefix ?? '').trim().replace(/^\[|\]$/g, '')
    if (!clean) {
      throw new Error('Schedule item id is required')
    }

    const exact = this.db!.prepare('SELECT * FROM items WHERE id = ?').get(clean)
    if (exact) return this.mapRowToItem(exact)

    const rows = this.db!.prepare('SELECT * FROM items WHERE id LIKE ?').all(`${clean}%`)
    if (rows.length === 0) {
      throw new Error(`Schedule item "${clean}" not found`)
    }
    if (rows.length > 1) {
      throw new Error(`Ambiguous schedule item id prefix "${clean}" (${rows.length} matches)`)
    }
    return this.mapRowToItem(rows[0])
  }

  updateItem(
    idOrPrefix: string,
    patch: {
      title?: string
      when?: string
      notes?: string | null
      category?: ScheduleCategory
      repeat?: ScheduleRepeat
      remindBeforeMin?: number
      channels?: NotifyChannel[]
      status?: ScheduleStatus
    },
  ): ScheduleRecord {
    this.init()
    const existing = this.getItemByIdOrPrefix(idOrPrefix)
    const nextTitle = patch.title !== undefined ? patch.title.trim() : existing.title
    if (!nextTitle) throw new Error('title cannot be empty')

    let nextDueAt = existing.dueAt
    let nextAllDay = existing.allDay
    if (patch.when !== undefined) {
      const parsed = parseScheduleWhenInput(patch.when)
      nextDueAt = parsed.dueAt
      nextAllDay = parsed.allDay
    }

    const nextCategory = patch.category ?? existing.category
    const nextRepeat = patch.repeat ?? existing.repeat
    const nextRemind =
      patch.remindBeforeMin !== undefined
        ? Math.max(0, Math.min(10080, Math.floor(patch.remindBeforeMin)))
        : existing.remindBeforeMin
    const nextChannels = patch.channels ?? existing.channels
    const nextStatus = patch.status ?? existing.status
    const nextFireAt =
      nextStatus === 'open' ? computeNextFireAt(nextDueAt, nextRemind) : null
    const nowIso = formatScheduleIso(new Date())

    this.db!.prepare(
      `UPDATE items
       SET title = ?, notes = ?, category = ?, all_day = ?, due_at = ?,
           repeat = ?, remind_before_min = ?, channels = ?, next_fire_at = ?,
           status = ?, updated_at = ?
       WHERE id = ?`,
    ).run(
      nextTitle,
      patch.notes !== undefined ? patch.notes : existing.notes,
      nextCategory,
      nextAllDay ? 1 : 0,
      nextDueAt,
      nextRepeat,
      nextRemind,
      JSON.stringify(nextChannels),
      nextFireAt,
      nextStatus,
      nowIso,
      existing.id,
    )

    this.bumpChange()
    return this.getItemByIdOrPrefix(existing.id)
  }

  /**
   * Marks an item done. If `repeat !== 'none'`, completes this occurrence and advances
   * `due_at` and `next_fire_at` to the next occurrence (§5.2).
   */
  completeItem(idOrPrefix: string): { item: ScheduleRecord; advancedToNextOccurrence: boolean } {
    this.init()
    const existing = this.getItemByIdOrPrefix(idOrPrefix)
    const nowIso = formatScheduleIso(new Date())

    if (existing.repeat !== 'none') {
      const nextDueAt = advanceRecurringDueAt(existing.dueAt, existing.repeat)
      const nextFireAt = computeNextFireAt(nextDueAt, existing.remindBeforeMin)
      this.db!.prepare(
        `UPDATE items
         SET due_at = ?, next_fire_at = ?, status = 'open', updated_at = ?
         WHERE id = ?`,
      ).run(nextDueAt, nextFireAt, nowIso, existing.id)
      this.bumpChange()
      return {
        item: this.getItemByIdOrPrefix(existing.id),
        advancedToNextOccurrence: true,
      }
    }

    this.db!.prepare(
      `UPDATE items
       SET status = 'done', next_fire_at = NULL, updated_at = ?
       WHERE id = ?`,
    ).run(nowIso, existing.id)
    this.bumpChange()
    return {
      item: this.getItemByIdOrPrefix(existing.id),
      advancedToNextOccurrence: false,
    }
  }

  /**
   * Soft-deletes an item (`status = 'cancelled'`, §5.2).
   */
  cancelItem(idOrPrefix: string): ScheduleRecord {
    this.init()
    const existing = this.getItemByIdOrPrefix(idOrPrefix)
    const nowIso = formatScheduleIso(new Date())
    this.db!.prepare(
      `UPDATE items
       SET status = 'cancelled', next_fire_at = NULL, updated_at = ?
       WHERE id = ?`,
    ).run(nowIso, existing.id)
    this.bumpChange()
    return this.getItemByIdOrPrefix(existing.id)
  }

  listItems(range: ScheduleRange = 'today', now = new Date()): ScheduleRecord[] {
    this.init()
    const rows = this.db!.prepare(
      `SELECT * FROM items WHERE status != 'cancelled' ORDER BY due_at ASC`,
    ).all()
    const items = rows.map((r) => this.mapRowToItem(r))

    if (range === 'all') return items
    const openItems = items.filter((it) => it.status === 'open')
    if (range === 'all_open') return openItems

    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).getTime()
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999).getTime()
    const endOfWeek = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 7,
      23,
      59,
      59,
      999,
    ).getTime()
    const nowMs = now.getTime()

    if (range === 'overdue') {
      return openItems.filter((it) => Date.parse(it.dueAt) < nowMs)
    }
    if (range === 'today') {
      // Include today's items (plus any open overdue items so nothing slips through)
      return items.filter((it) => {
        const dueMs = Date.parse(it.dueAt)
        if (it.status === 'open' && dueMs < startOfToday) return true
        return dueMs >= startOfToday && dueMs <= endOfToday
      })
    }
    if (range === 'week') {
      return openItems.filter((it) => {
        const dueMs = Date.parse(it.dueAt)
        return dueMs <= endOfWeek
      })
    }
    return openItems
  }

  /**
   * Claims all due reminders atomically (`INSERT OR IGNORE` on `(item_id, occurrence_at)`)
   * and advances `next_fire_at` / `due_at` (§6.2).
   */
  claimDueReminders(now = new Date()): ClaimedDueReminder[] {
    this.init()
    const nowMs = now.getTime()
    const nowIso = formatScheduleIso(now)
    const fiveMinMs = 5 * 60 * 1000

    const dueRows = this.db!.prepare(
      `SELECT * FROM items
       WHERE status = 'open'
         AND next_fire_at IS NOT NULL
         AND next_fire_at <= ?
       ORDER BY next_fire_at ASC`,
    ).all(nowIso)

    const claimed: ClaimedDueReminder[] = []
    const insertEvent = this.db!.prepare(
      `INSERT OR IGNORE INTO reminder_events (
        id, item_id, occurrence_at, fired_at, missed,
        desktop_sent_at, discord_sent_at, discord_attempts, acknowledged_at
      ) VALUES (?, ?, ?, ?, ?, NULL, NULL, 0, NULL)`,
    )

    for (const row of dueRows) {
      const item = this.mapRowToItem(row)
      const fireMs = item.nextFireAt ? Date.parse(item.nextFireAt) : nowMs
      const missed = nowMs - fireMs > fiveMinMs
      const eventId = randomUUID()
      const res = insertEvent.run(eventId, item.id, item.dueAt, nowIso, missed ? 1 : 0)

      // Advance item even if event already existed so it doesn't stay stuck in the query
      if (item.repeat !== 'none') {
        // Advance forward past `now` so a multi-day sleep doesn't re-fire every intermediate day
        let nextDueAt = advanceRecurringDueAt(item.dueAt, item.repeat)
        let nextFireAt = computeNextFireAt(nextDueAt, item.remindBeforeMin)
        let safety = 0
        while (Date.parse(nextFireAt) <= nowMs && safety++ < 400) {
          nextDueAt = advanceRecurringDueAt(nextDueAt, item.repeat)
          nextFireAt = computeNextFireAt(nextDueAt, item.remindBeforeMin)
        }
        this.db!.prepare(
          `UPDATE items SET due_at = ?, next_fire_at = ?, updated_at = ? WHERE id = ?`,
        ).run(nextDueAt, nextFireAt, nowIso, item.id)
      } else {
        this.db!.prepare(
          `UPDATE items SET next_fire_at = NULL, updated_at = ? WHERE id = ?`,
        ).run(nowIso, item.id)
      }

      if (Number(res.changes) > 0) {
        claimed.push({
          eventId,
          item,
          occurrenceAt: item.dueAt,
          firedAt: nowIso,
          missed,
        })
      }
    }

    if (claimed.length > 0) {
      this.bumpChange()
    }
    return claimed
  }

  markEventDesktopSent(eventId: string, sentAt = formatScheduleIso(new Date())): void {
    this.init()
    this.db!.prepare('UPDATE reminder_events SET desktop_sent_at = ? WHERE id = ?').run(
      sentAt,
      eventId,
    )
  }

  markEventDiscordResult(
    eventId: string,
    ok: boolean,
    sentAt = formatScheduleIso(new Date()),
  ): void {
    this.init()
    if (ok) {
      this.db!.prepare(
        'UPDATE reminder_events SET discord_sent_at = ?, discord_attempts = discord_attempts + 1 WHERE id = ?',
      ).run(sentAt, eventId)
    } else {
      this.db!.prepare(
        'UPDATE reminder_events SET discord_attempts = discord_attempts + 1 WHERE id = ?',
      ).run(eventId)
    }
  }

  listPendingDiscordRetries(now = new Date()): Array<{
    eventId: string
    item: ScheduleRecord
    occurrenceAt: string
    firedAt: string
    missed: boolean
    attempts: number
  }> {
    this.init()
    const cutoffIso = formatScheduleIso(new Date(now.getTime() - 24 * 60 * 60 * 1000))
    const rows = this.db!.prepare(
      `SELECT e.id AS event_id, e.occurrence_at, e.fired_at, e.missed, e.discord_attempts,
              i.*
       FROM reminder_events e
       JOIN items i ON i.id = e.item_id
       WHERE e.discord_sent_at IS NULL
         AND e.discord_attempts < 30
         AND e.fired_at >= ?
       ORDER BY e.fired_at ASC`,
    ).all(cutoffIso)

    return rows.map((r) => ({
      eventId: r.event_id,
      item: this.mapRowToItem(r),
      occurrenceAt: r.occurrence_at,
      firedAt: r.fired_at,
      missed: Boolean(r.missed),
      attempts: Number(r.discord_attempts ?? 0),
    }))
  }

  listMissedEvents(unacknowledgedOnly = true): ReminderEventRecord[] {
    this.init()
    const sql = unacknowledgedOnly
      ? `SELECT e.*, i.title, i.category
         FROM reminder_events e
         JOIN items i ON i.id = e.item_id
         WHERE e.missed = 1 AND e.acknowledged_at IS NULL
         ORDER BY e.occurrence_at DESC`
      : `SELECT e.*, i.title, i.category
         FROM reminder_events e
         JOIN items i ON i.id = e.item_id
         WHERE e.missed = 1
         ORDER BY e.occurrence_at DESC
         LIMIT 50`
    const rows = this.db!.prepare(sql).all()
    return rows.map((r) => ({
      id: r.id,
      itemId: r.item_id,
      title: r.title,
      category: (r.category || 'reminder') as ScheduleCategory,
      occurrenceAt: r.occurrence_at,
      firedAt: r.fired_at,
      missed: Boolean(r.missed),
      desktopSentAt: r.desktop_sent_at ?? null,
      discordSentAt: r.discord_sent_at ?? null,
      discordAttempts: Number(r.discord_attempts ?? 0),
      acknowledgedAt: r.acknowledged_at ?? null,
    }))
  }

  acknowledgeMissedEvents(eventIds?: readonly string[]): number {
    this.init()
    const nowIso = formatScheduleIso(new Date())
    if (!eventIds || eventIds.length === 0) {
      const res = this.db!.prepare(
        'UPDATE reminder_events SET acknowledged_at = ? WHERE missed = 1 AND acknowledged_at IS NULL',
      ).run(nowIso)
      this.bumpChange()
      return Number(res.changes)
    }
    const stmt = this.db!.prepare(
      'UPDATE reminder_events SET acknowledged_at = ? WHERE id = ? AND acknowledged_at IS NULL',
    )
    let count = 0
    for (const id of eventIds) {
      const res = stmt.run(nowIso, id)
      count += Number(res.changes)
    }
    if (count > 0) this.bumpChange()
    return count
  }

  /**
   * Formats a compact tool output line per §5.2:
   * `[id6] 18:00 Call mom (personal, repeats weekly, remind 15m before)`
   */
  formatItemCompactLine(item: ScheduleRecord): string {
    const id6 = item.id.slice(0, 6)
    const datePart = item.dueAt.slice(0, 10)
    const timePart = item.allDay ? 'All-day' : item.dueAt.slice(11, 16)
    const meta: string[] = [item.category]
    if (item.repeat !== 'none') meta.push(`repeats ${item.repeat}`)
    if (item.remindBeforeMin > 0) meta.push(`remind ${item.remindBeforeMin}m before`)
    if (item.status === 'done') meta.push('done')
    return `[${id6}] ${datePart} ${timePart} ${item.title} (${meta.join(', ')})`
  }

  /**
   * Formats Gemma4's hidden `agenda` snapshot message (< 400 tokens, §5.7).
   */
  formatAgendaSnapshot(now = new Date(), acknowledgeMissedOnRead = false): string {
    this.init()
    const missed = this.listMissedEvents(true)
    const openItems = this.listItems('all_open', now)

    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).getTime()
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999).getTime()
    const endOfNext3Days = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 3,
      23,
      59,
      59,
      999,
    ).getTime()
    const nowMs = now.getTime()

    const overdue = openItems.filter((it) => Date.parse(it.dueAt) < nowMs)
    const today = openItems.filter((it) => {
      const ms = Date.parse(it.dueAt)
      return ms >= startOfToday && ms <= endOfToday
    })
    const next3Days = openItems.filter((it) => {
      const ms = Date.parse(it.dueAt)
      return ms > endOfToday && ms <= endOfNext3Days
    })

    const fmtBrief = (items: ScheduleRecord[], max = 6): string => {
      if (items.length === 0) return 'none'
      return items
        .slice(0, max)
        .map((it) => {
          const id6 = it.id.slice(0, 6)
          const t = it.allDay ? it.dueAt.slice(5, 10) : `${it.dueAt.slice(5, 10)} ${it.dueAt.slice(11, 16)}`
          return `[${id6}] ${t} ${it.title}`
        })
        .join('; ')
    }

    const missedStr =
      missed.length === 0
        ? 'none'
        : missed
            .slice(0, 5)
            .map((m) => `${m.title} (was due ${m.occurrenceAt.slice(0, 16).replace('T', ' ')})`)
            .join('; ')

    if (acknowledgeMissedOnRead && missed.length > 0) {
      this.acknowledgeMissedEvents(missed.map((m) => m.id))
    }

    const parts = [
      `Agenda snapshot:`,
      `- Missed while Shogun was away: ${missedStr}`,
      `- Overdue: ${fmtBrief(overdue, 5)}`,
      `- Today: ${fmtBrief(today, 8)}`,
      `- Next 3 days: ${fmtBrief(next3Days, 6)}`,
    ]
    return parts.join('\n').slice(0, 1400)
  }
}
