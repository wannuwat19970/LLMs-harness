// packages/llms-harness-ui/src/reminder/tick.ts
import { execFile } from "node:child_process";
import { existsSync as existsSync2, readFileSync as readFileSync2 } from "node:fs";
import { homedir as homedir2 } from "node:os";
import { dirname as dirname2, join as join2, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// packages/llms-harness-ui/src/shared/schedule-core.ts
import { randomUUID } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
var SCHEDULE_SCHEMA_VERSION = "1";
function formatScheduleIso(date) {
  const tzOffsetMin = -date.getTimezoneOffset();
  const sign = tzOffsetMin >= 0 ? "+" : "-";
  const absMin = Math.abs(tzOffsetMin);
  const hhOffset = String(Math.floor(absMin / 60)).padStart(2, "0");
  const mmOffset = String(absMin % 60).padStart(2, "0");
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const min = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}T${hh}:${min}:${ss}${sign}${hhOffset}:${mmOffset}`;
}
function parseScheduleWhenInput(raw) {
  if (typeof raw !== "string" || !raw.trim()) {
    throw new Error(
      `Invalid date/time: empty value. Expected ISO local time 'YYYY-MM-DDTHH:MM' (e.g. '2026-11-29T18:00') or 'YYYY-MM-DD' for all-day.`
    );
  }
  const trimmed = raw.trim();
  const dayOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dayOnly) {
    const y2 = Number(dayOnly[1]);
    const m2 = Number(dayOnly[2]);
    const d2 = Number(dayOnly[3]);
    const dt2 = new Date(y2, m2 - 1, d2, 9, 0, 0, 0);
    if (dt2.getFullYear() !== y2 || dt2.getMonth() !== m2 - 1 || dt2.getDate() !== d2) {
      throw new Error(`Invalid calendar date "${trimmed}".`);
    }
    return { dueAt: formatScheduleIso(dt2), allDay: true, dateObj: dt2 };
  }
  const dtMatch = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:Z|[+-]\d{2}:\d{2})?$/.exec(trimmed);
  if (!dtMatch) {
    throw new Error(
      `Invalid date/time format "${trimmed}". Expected ISO local time 'YYYY-MM-DDTHH:MM' (e.g. '2026-11-29T18:00') or 'YYYY-MM-DD' for all-day.`
    );
  }
  const y = Number(dtMatch[1]);
  const m = Number(dtMatch[2]);
  const d = Number(dtMatch[3]);
  const hh = Number(dtMatch[4]);
  const mm = Number(dtMatch[5]);
  const ss = dtMatch[6] ? Number(dtMatch[6]) : 0;
  if (hh > 23 || mm > 59 || ss > 59) {
    throw new Error(`Invalid time in "${trimmed}". Hours must be 00-23 and minutes 00-59.`);
  }
  const dt = new Date(y, m - 1, d, hh, mm, ss, 0);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) {
    throw new Error(`Invalid calendar date "${trimmed}".`);
  }
  return { dueAt: formatScheduleIso(dt), allDay: false, dateObj: dt };
}
function computeNextFireAt(dueAtIso, remindBeforeMin) {
  const dueMs = Date.parse(dueAtIso);
  const fireMs = dueMs - Math.max(0, remindBeforeMin) * 6e4;
  return formatScheduleIso(new Date(fireMs));
}
function advanceRecurringDueAt(dueAtIso, repeat, originalTargetDay) {
  const cur = new Date(Date.parse(dueAtIso));
  const y = cur.getFullYear();
  const m = cur.getMonth();
  const d = cur.getDate();
  const hh = cur.getHours();
  const min = cur.getMinutes();
  const ss = cur.getSeconds();
  if (repeat === "daily") {
    return formatScheduleIso(new Date(y, m, d + 1, hh, min, ss, 0));
  }
  if (repeat === "weekdays") {
    const next = new Date(y, m, d + 1, hh, min, ss, 0);
    while (next.getDay() === 0 || next.getDay() === 6) {
      next.setDate(next.getDate() + 1);
    }
    return formatScheduleIso(next);
  }
  if (repeat === "weekly") {
    return formatScheduleIso(new Date(y, m, d + 7, hh, min, ss, 0));
  }
  if (repeat === "monthly") {
    const desiredDay = originalTargetDay ?? d;
    const targetMonthDate = new Date(y, m + 1, 1, hh, min, ss, 0);
    const targetYear = targetMonthDate.getFullYear();
    const targetMonth = targetMonthDate.getMonth();
    const lastDayOfTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
    const clampedDay = Math.min(desiredDay, lastDayOfTargetMonth);
    return formatScheduleIso(new Date(targetYear, targetMonth, clampedDay, hh, min, ss, 0));
  }
  return dueAtIso;
}
function loadNotifyConfig(runtimeDir = join(homedir(), ".dsh", "llms-harness")) {
  const filePath = join(runtimeDir, "notify.json");
  const defaults = {
    version: 1,
    desktop: true,
    discordWebhookUrl: null,
    defaultChannels: ["desktop", "discord"],
    quietHours: null
  };
  if (!existsSync(filePath)) {
    saveNotifyConfig(defaults, runtimeDir);
    return defaults;
  }
  try {
    const parsed = JSON.parse(readFileSync(filePath, "utf8"));
    return {
      version: 1,
      desktop: typeof parsed.desktop === "boolean" ? parsed.desktop : true,
      discordWebhookUrl: typeof parsed.discordWebhookUrl === "string" && parsed.discordWebhookUrl.trim() ? parsed.discordWebhookUrl.trim() : null,
      defaultChannels: Array.isArray(parsed.defaultChannels) ? parsed.defaultChannels.filter((c) => c === "desktop" || c === "discord") : ["desktop", "discord"],
      quietHours: parsed.quietHours && typeof parsed.quietHours.from === "string" && typeof parsed.quietHours.to === "string" ? { from: parsed.quietHours.from, to: parsed.quietHours.to } : null
    };
  } catch {
    return defaults;
  }
}
function saveNotifyConfig(config, runtimeDir = join(homedir(), ".dsh", "llms-harness")) {
  mkdirSync(runtimeDir, { recursive: true });
  const filePath = join(runtimeDir, "notify.json");
  writeFileSync(filePath, JSON.stringify(config, null, 2) + "\n", {
    encoding: "utf8",
    mode: 384
  });
  try {
    chmodSync(filePath, 384);
  } catch {
  }
}
var ScheduleService = class {
  dbPath;
  runtimeDir;
  db = null;
  changeVersion = 1;
  onEvent;
  constructor(opts) {
    this.runtimeDir = opts?.runtimeDir ?? join(homedir(), ".dsh", "llms-harness");
    this.dbPath = opts?.dbPath ?? join(this.runtimeDir, "schedule.sqlite");
    this.onEvent = opts?.onEvent;
  }
  init() {
    mkdirSync(dirname(this.dbPath), { recursive: true });
    if (this.db && this.db.isOpen) return;
    this.db = new DatabaseSync(this.dbPath);
    this.db.exec("PRAGMA journal_mode = WAL;");
    this.db.exec("PRAGMA busy_timeout = 3000;");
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
    `);
  }
  dispose() {
    if (this.db && this.db.isOpen) {
      try {
        this.db.close();
      } catch {
      }
    }
    this.db = null;
  }
  getChangeVersion() {
    return this.changeVersion;
  }
  bumpChange() {
    this.changeVersion += 1;
    this.onEvent?.("schedule", { type: "changed", version: this.changeVersion });
  }
  mapRowToItem(r) {
    let channels = ["desktop", "discord"];
    try {
      const parsed = JSON.parse(r.channels || '["desktop","discord"]');
      if (Array.isArray(parsed)) {
        channels = parsed.filter((c) => c === "desktop" || c === "discord");
      }
    } catch {
    }
    return {
      id: r.id,
      title: r.title,
      notes: r.notes ?? null,
      category: r.category || "reminder",
      allDay: Boolean(r.all_day),
      dueAt: r.due_at,
      repeat: r.repeat || "none",
      remindBeforeMin: Number(r.remind_before_min ?? 0),
      channels,
      nextFireAt: r.next_fire_at ?? null,
      status: r.status || "open",
      createdBy: r.created_by || "user",
      sourceSession: r.source_session ?? null,
      createdAt: r.created_at,
      updatedAt: r.updated_at
    };
  }
  addItem(opts) {
    this.init();
    const title = (opts.title ?? "").trim();
    if (!title) {
      throw new Error("title is required to add a schedule item");
    }
    const parsedWhen = parseScheduleWhenInput(opts.when);
    const category = opts.category ?? "reminder";
    const repeat = opts.repeat ?? "none";
    const remindBeforeMin = Math.max(0, Math.min(10080, Math.floor(opts.remindBeforeMin ?? 0)));
    const channels = opts.channels && opts.channels.length > 0 ? opts.channels : ["desktop", "discord"];
    const nextFireAt = computeNextFireAt(parsedWhen.dueAt, remindBeforeMin);
    const nowIso = formatScheduleIso(/* @__PURE__ */ new Date());
    const id = randomUUID();
    this.db.prepare(
      `INSERT INTO items (
        id, title, notes, category, all_day, due_at, repeat,
        remind_before_min, channels, next_fire_at, status,
        created_by, source_session, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?, ?, ?)`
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
      opts.createdBy ?? "user",
      opts.sourceSession ?? null,
      nowIso,
      nowIso
    );
    this.bumpChange();
    return this.getItemByIdOrPrefix(id);
  }
  getItemByIdOrPrefix(idOrPrefix) {
    this.init();
    const clean = (idOrPrefix ?? "").trim().replace(/^\[|\]$/g, "");
    if (!clean) {
      throw new Error("Schedule item id is required");
    }
    const exact = this.db.prepare("SELECT * FROM items WHERE id = ?").get(clean);
    if (exact) return this.mapRowToItem(exact);
    const rows = this.db.prepare("SELECT * FROM items WHERE id LIKE ?").all(`${clean}%`);
    if (rows.length === 0) {
      throw new Error(`Schedule item "${clean}" not found`);
    }
    if (rows.length > 1) {
      throw new Error(`Ambiguous schedule item id prefix "${clean}" (${rows.length} matches)`);
    }
    return this.mapRowToItem(rows[0]);
  }
  updateItem(idOrPrefix, patch) {
    this.init();
    const existing = this.getItemByIdOrPrefix(idOrPrefix);
    const nextTitle = patch.title !== void 0 ? patch.title.trim() : existing.title;
    if (!nextTitle) throw new Error("title cannot be empty");
    let nextDueAt = existing.dueAt;
    let nextAllDay = existing.allDay;
    if (patch.when !== void 0) {
      const parsed = parseScheduleWhenInput(patch.when);
      nextDueAt = parsed.dueAt;
      nextAllDay = parsed.allDay;
    }
    const nextCategory = patch.category ?? existing.category;
    const nextRepeat = patch.repeat ?? existing.repeat;
    const nextRemind = patch.remindBeforeMin !== void 0 ? Math.max(0, Math.min(10080, Math.floor(patch.remindBeforeMin))) : existing.remindBeforeMin;
    const nextChannels = patch.channels ?? existing.channels;
    const nextStatus = patch.status ?? existing.status;
    const nextFireAt = nextStatus === "open" ? computeNextFireAt(nextDueAt, nextRemind) : null;
    const nowIso = formatScheduleIso(/* @__PURE__ */ new Date());
    this.db.prepare(
      `UPDATE items
       SET title = ?, notes = ?, category = ?, all_day = ?, due_at = ?,
           repeat = ?, remind_before_min = ?, channels = ?, next_fire_at = ?,
           status = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      nextTitle,
      patch.notes !== void 0 ? patch.notes : existing.notes,
      nextCategory,
      nextAllDay ? 1 : 0,
      nextDueAt,
      nextRepeat,
      nextRemind,
      JSON.stringify(nextChannels),
      nextFireAt,
      nextStatus,
      nowIso,
      existing.id
    );
    this.bumpChange();
    return this.getItemByIdOrPrefix(existing.id);
  }
  /**
   * Marks an item done. If `repeat !== 'none'`, completes this occurrence and advances
   * `due_at` and `next_fire_at` to the next occurrence (§5.2).
   */
  completeItem(idOrPrefix) {
    this.init();
    const existing = this.getItemByIdOrPrefix(idOrPrefix);
    const nowIso = formatScheduleIso(/* @__PURE__ */ new Date());
    if (existing.repeat !== "none") {
      const nextDueAt = advanceRecurringDueAt(existing.dueAt, existing.repeat);
      const nextFireAt = computeNextFireAt(nextDueAt, existing.remindBeforeMin);
      this.db.prepare(
        `UPDATE items
         SET due_at = ?, next_fire_at = ?, status = 'open', updated_at = ?
         WHERE id = ?`
      ).run(nextDueAt, nextFireAt, nowIso, existing.id);
      this.bumpChange();
      return {
        item: this.getItemByIdOrPrefix(existing.id),
        advancedToNextOccurrence: true
      };
    }
    this.db.prepare(
      `UPDATE items
       SET status = 'done', next_fire_at = NULL, updated_at = ?
       WHERE id = ?`
    ).run(nowIso, existing.id);
    this.bumpChange();
    return {
      item: this.getItemByIdOrPrefix(existing.id),
      advancedToNextOccurrence: false
    };
  }
  /**
   * Soft-deletes an item (`status = 'cancelled'`, §5.2).
   */
  cancelItem(idOrPrefix) {
    this.init();
    const existing = this.getItemByIdOrPrefix(idOrPrefix);
    const nowIso = formatScheduleIso(/* @__PURE__ */ new Date());
    this.db.prepare(
      `UPDATE items
       SET status = 'cancelled', next_fire_at = NULL, updated_at = ?
       WHERE id = ?`
    ).run(nowIso, existing.id);
    this.bumpChange();
    return this.getItemByIdOrPrefix(existing.id);
  }
  listItems(range = "today", now = /* @__PURE__ */ new Date()) {
    this.init();
    const rows = this.db.prepare(
      `SELECT * FROM items WHERE status != 'cancelled' ORDER BY due_at ASC`
    ).all();
    const items = rows.map((r) => this.mapRowToItem(r));
    if (range === "all") return items;
    const openItems = items.filter((it) => it.status === "open");
    if (range === "all_open") return openItems;
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).getTime();
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999).getTime();
    const endOfWeek = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 7,
      23,
      59,
      59,
      999
    ).getTime();
    const nowMs = now.getTime();
    if (range === "overdue") {
      return openItems.filter((it) => Date.parse(it.dueAt) < nowMs);
    }
    if (range === "today") {
      return items.filter((it) => {
        const dueMs = Date.parse(it.dueAt);
        if (it.status === "open" && dueMs < startOfToday) return true;
        return dueMs >= startOfToday && dueMs <= endOfToday;
      });
    }
    if (range === "week") {
      return openItems.filter((it) => {
        const dueMs = Date.parse(it.dueAt);
        return dueMs <= endOfWeek;
      });
    }
    return openItems;
  }
  /**
   * Claims all due reminders atomically (`INSERT OR IGNORE` on `(item_id, occurrence_at)`)
   * and advances `next_fire_at` / `due_at` (§6.2).
   */
  claimDueReminders(now = /* @__PURE__ */ new Date()) {
    this.init();
    const nowMs = now.getTime();
    const nowIso = formatScheduleIso(now);
    const fiveMinMs = 5 * 60 * 1e3;
    const dueRows = this.db.prepare(
      `SELECT * FROM items
       WHERE status = 'open'
         AND next_fire_at IS NOT NULL
         AND next_fire_at <= ?
       ORDER BY next_fire_at ASC`
    ).all(nowIso);
    const claimed = [];
    const insertEvent = this.db.prepare(
      `INSERT OR IGNORE INTO reminder_events (
        id, item_id, occurrence_at, fired_at, missed,
        desktop_sent_at, discord_sent_at, discord_attempts, acknowledged_at
      ) VALUES (?, ?, ?, ?, ?, NULL, NULL, 0, NULL)`
    );
    for (const row of dueRows) {
      const item = this.mapRowToItem(row);
      const fireMs = item.nextFireAt ? Date.parse(item.nextFireAt) : nowMs;
      const missed = nowMs - fireMs > fiveMinMs;
      const eventId = randomUUID();
      const res = insertEvent.run(eventId, item.id, item.dueAt, nowIso, missed ? 1 : 0);
      if (item.repeat !== "none") {
        let nextDueAt = advanceRecurringDueAt(item.dueAt, item.repeat);
        let nextFireAt = computeNextFireAt(nextDueAt, item.remindBeforeMin);
        let safety = 0;
        while (Date.parse(nextFireAt) <= nowMs && safety++ < 400) {
          nextDueAt = advanceRecurringDueAt(nextDueAt, item.repeat);
          nextFireAt = computeNextFireAt(nextDueAt, item.remindBeforeMin);
        }
        this.db.prepare(
          `UPDATE items SET due_at = ?, next_fire_at = ?, updated_at = ? WHERE id = ?`
        ).run(nextDueAt, nextFireAt, nowIso, item.id);
      } else {
        this.db.prepare(
          `UPDATE items SET next_fire_at = NULL, updated_at = ? WHERE id = ?`
        ).run(nowIso, item.id);
      }
      if (Number(res.changes) > 0) {
        claimed.push({
          eventId,
          item,
          occurrenceAt: item.dueAt,
          firedAt: nowIso,
          missed
        });
      }
    }
    if (claimed.length > 0) {
      this.bumpChange();
    }
    return claimed;
  }
  markEventDesktopSent(eventId, sentAt = formatScheduleIso(/* @__PURE__ */ new Date())) {
    this.init();
    this.db.prepare("UPDATE reminder_events SET desktop_sent_at = ? WHERE id = ?").run(
      sentAt,
      eventId
    );
  }
  markEventDiscordResult(eventId, ok, sentAt = formatScheduleIso(/* @__PURE__ */ new Date())) {
    this.init();
    if (ok) {
      this.db.prepare(
        "UPDATE reminder_events SET discord_sent_at = ?, discord_attempts = discord_attempts + 1 WHERE id = ?"
      ).run(sentAt, eventId);
    } else {
      this.db.prepare(
        "UPDATE reminder_events SET discord_attempts = discord_attempts + 1 WHERE id = ?"
      ).run(eventId);
    }
  }
  listPendingDiscordRetries(now = /* @__PURE__ */ new Date()) {
    this.init();
    const cutoffIso = formatScheduleIso(new Date(now.getTime() - 24 * 60 * 60 * 1e3));
    const rows = this.db.prepare(
      `SELECT e.id AS event_id, e.occurrence_at, e.fired_at, e.missed, e.discord_attempts,
              i.*
       FROM reminder_events e
       JOIN items i ON i.id = e.item_id
       WHERE e.discord_sent_at IS NULL
         AND e.discord_attempts < 30
         AND e.fired_at >= ?
       ORDER BY e.fired_at ASC`
    ).all(cutoffIso);
    return rows.map((r) => ({
      eventId: r.event_id,
      item: this.mapRowToItem(r),
      occurrenceAt: r.occurrence_at,
      firedAt: r.fired_at,
      missed: Boolean(r.missed),
      attempts: Number(r.discord_attempts ?? 0)
    }));
  }
  listMissedEvents(unacknowledgedOnly = true) {
    this.init();
    const sql = unacknowledgedOnly ? `SELECT e.*, i.title, i.category
         FROM reminder_events e
         JOIN items i ON i.id = e.item_id
         WHERE e.missed = 1 AND e.acknowledged_at IS NULL
         ORDER BY e.occurrence_at DESC` : `SELECT e.*, i.title, i.category
         FROM reminder_events e
         JOIN items i ON i.id = e.item_id
         WHERE e.missed = 1
         ORDER BY e.occurrence_at DESC
         LIMIT 50`;
    const rows = this.db.prepare(sql).all();
    return rows.map((r) => ({
      id: r.id,
      itemId: r.item_id,
      title: r.title,
      category: r.category || "reminder",
      occurrenceAt: r.occurrence_at,
      firedAt: r.fired_at,
      missed: Boolean(r.missed),
      desktopSentAt: r.desktop_sent_at ?? null,
      discordSentAt: r.discord_sent_at ?? null,
      discordAttempts: Number(r.discord_attempts ?? 0),
      acknowledgedAt: r.acknowledged_at ?? null
    }));
  }
  acknowledgeMissedEvents(eventIds) {
    this.init();
    const nowIso = formatScheduleIso(/* @__PURE__ */ new Date());
    if (!eventIds || eventIds.length === 0) {
      const res = this.db.prepare(
        "UPDATE reminder_events SET acknowledged_at = ? WHERE missed = 1 AND acknowledged_at IS NULL"
      ).run(nowIso);
      this.bumpChange();
      return Number(res.changes);
    }
    const stmt = this.db.prepare(
      "UPDATE reminder_events SET acknowledged_at = ? WHERE id = ? AND acknowledged_at IS NULL"
    );
    let count = 0;
    for (const id of eventIds) {
      const res = stmt.run(nowIso, id);
      count += Number(res.changes);
    }
    if (count > 0) this.bumpChange();
    return count;
  }
  /**
   * Formats a compact tool output line per §5.2:
   * `[id6] 18:00 Call mom (personal, repeats weekly, remind 15m before)`
   */
  formatItemCompactLine(item) {
    const id6 = item.id.slice(0, 6);
    const datePart = item.dueAt.slice(0, 10);
    const timePart = item.allDay ? "All-day" : item.dueAt.slice(11, 16);
    const meta = [item.category];
    if (item.repeat !== "none") meta.push(`repeats ${item.repeat}`);
    if (item.remindBeforeMin > 0) meta.push(`remind ${item.remindBeforeMin}m before`);
    if (item.status === "done") meta.push("done");
    return `[${id6}] ${datePart} ${timePart} ${item.title} (${meta.join(", ")})`;
  }
  /**
   * Formats Gemma4's hidden `agenda` snapshot message (< 400 tokens, §5.7).
   */
  formatAgendaSnapshot(now = /* @__PURE__ */ new Date(), acknowledgeMissedOnRead = false) {
    this.init();
    const missed = this.listMissedEvents(true);
    const openItems = this.listItems("all_open", now);
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).getTime();
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999).getTime();
    const endOfNext3Days = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 3,
      23,
      59,
      59,
      999
    ).getTime();
    const nowMs = now.getTime();
    const overdue = openItems.filter((it) => Date.parse(it.dueAt) < nowMs);
    const today = openItems.filter((it) => {
      const ms = Date.parse(it.dueAt);
      return ms >= startOfToday && ms <= endOfToday;
    });
    const next3Days = openItems.filter((it) => {
      const ms = Date.parse(it.dueAt);
      return ms > endOfToday && ms <= endOfNext3Days;
    });
    const fmtBrief = (items, max = 6) => {
      if (items.length === 0) return "none";
      return items.slice(0, max).map((it) => {
        const id6 = it.id.slice(0, 6);
        const t = it.allDay ? it.dueAt.slice(5, 10) : `${it.dueAt.slice(5, 10)} ${it.dueAt.slice(11, 16)}`;
        return `[${id6}] ${t} ${it.title}`;
      }).join("; ");
    };
    const missedStr = missed.length === 0 ? "none" : missed.slice(0, 5).map((m) => `${m.title} (was due ${m.occurrenceAt.slice(0, 16).replace("T", " ")})`).join("; ");
    if (acknowledgeMissedOnRead && missed.length > 0) {
      this.acknowledgeMissedEvents(missed.map((m) => m.id));
    }
    const parts = [
      `Agenda snapshot:`,
      `- Missed while Shogun was away: ${missedStr}`,
      `- Overdue: ${fmtBrief(overdue, 5)}`,
      `- Today: ${fmtBrief(today, 8)}`,
      `- Next 3 days: ${fmtBrief(next3Days, 6)}`
    ];
    return parts.join("\n").slice(0, 1400);
  }
};

// packages/llms-harness-ui/src/reminder/tick.ts
var DISCORD_API_BASE = "https://discord.com/api/v10";
function defaultExecFile(file, args) {
  return new Promise((resolvePromise, rejectPromise) => {
    execFile(file, args, { timeout: 1e4, maxBuffer: 512 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        rejectPromise(err);
        return;
      }
      resolvePromise({ stdout, stderr });
    });
  });
}
function resolveNotificationIconPath() {
  try {
    const thisDir = dirname2(fileURLToPath(import.meta.url));
    const candidates = [
      resolve(thisDir, "..", "..", "..", "icons", "Gemma_logo_vector.svg"),
      resolve(thisDir, "..", "..", "icons", "Gemma_logo_vector.svg"),
      join2(homedir2(), "Desktop", "dsh_plugins", "icons", "Gemma_logo_vector.svg")
    ];
    for (const c of candidates) {
      if (existsSync2(c)) return c;
    }
  } catch {
  }
  return "dialog-information";
}
function formatReminderTimeLabel(occurrenceAt) {
  const hhmm = occurrenceAt.slice(11, 16) || "09:00";
  const dt = new Date(Date.parse(occurrenceAt));
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const dayShort = Number.isNaN(dt.getTime()) ? occurrenceAt.slice(0, 10) : `${weekdays[dt.getDay()]} ${dt.getDate()} ${months[dt.getMonth()]}`;
  return { hhmm, dayShort };
}
function formatDesktopNotification(rem) {
  const { hhmm } = formatReminderTimeLabel(rem.occurrenceAt);
  if (rem.missed) {
    return {
      urgency: "normal",
      title: rem.item.title,
      body: `Missed: was due ${hhmm}`
    };
  }
  return {
    urgency: "critical",
    title: rem.item.title,
    body: `Due ${hhmm}`
  };
}
function formatDiscordMessage(rem) {
  const { hhmm, dayShort } = formatReminderTimeLabel(rem.occurrenceAt);
  const mention = rem.ownerUserId ? `<@${rem.ownerUserId}> ` : "";
  if (rem.missed) {
    return `${mention}**Missed reminder:** ${rem.title} \u2014 was due ${hhmm} (${dayShort})`;
  }
  return `${mention}**Reminder:** ${rem.title} \u2014 ${hhmm}`;
}
function loadHarnessDiscordTickConfig(runtimeDir) {
  const discordPath = join2(runtimeDir, "discord.json");
  const statePath = join2(runtimeDir, "discord-state.json");
  let remindersToDiscord = true;
  if (existsSync2(statePath)) {
    try {
      const st = JSON.parse(readFileSync2(statePath, "utf8"));
      remindersToDiscord = st?.remindersToDiscord !== false;
    } catch {
    }
  }
  if (!remindersToDiscord || !existsSync2(discordPath)) {
    return {
      enabled: false,
      harnessToken: null,
      announcementsChannelId: null,
      ownerUserId: null
    };
  }
  try {
    const raw = JSON.parse(readFileSync2(discordPath, "utf8"));
    const harnessToken = raw?.bots?.harness?.token?.trim() || null;
    const announcementsChannelId = raw?.channels?.announcements?.trim() || null;
    const ownerUserId = raw?.ownerUserId?.trim() || null;
    return {
      enabled: Boolean(harnessToken && announcementsChannelId),
      harnessToken,
      announcementsChannelId,
      ownerUserId
    };
  } catch {
    return {
      enabled: false,
      harnessToken: null,
      announcementsChannelId: null,
      ownerUserId: null
    };
  }
}
async function postHarnessAnnouncement(cfg, content, fetchFn, sleepFn) {
  if (!cfg.enabled || !cfg.harnessToken || !cfg.announcementsChannelId) return false;
  const url = `${DISCORD_API_BASE}/channels/${cfg.announcementsChannelId}/messages`;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetchFn(url, {
        method: "POST",
        headers: {
          Authorization: `Bot ${cfg.harnessToken}`,
          "User-Agent": "LLMsHarness (local-dsh, 1.0)",
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ content })
      });
      if (res.ok || res.status === 204) {
        return true;
      }
      if (res.status === 429 && attempt === 0) {
        let retryMs = 1500;
        try {
          const parsed = JSON.parse(await res.text());
          if (typeof parsed.retry_after === "number" && parsed.retry_after > 0) {
            retryMs = Math.min(5e3, Math.ceil(parsed.retry_after * 1e3));
          }
        } catch {
        }
        await sleepFn(retryMs);
        continue;
      }
      return false;
    } catch {
      return false;
    }
  }
  return false;
}
async function runReminderTick(opts) {
  const runtimeDir = opts?.runtimeDir ?? join2(homedir2(), ".dsh", "llms-harness");
  const now = opts?.now ?? /* @__PURE__ */ new Date();
  const execFn = opts?.execFileFn ?? defaultExecFile;
  const fetchFn = opts?.fetchFn ?? ((url, init) => fetch(url, init));
  const sleepFn = opts?.sleepFn ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  const iconPath = opts?.iconPath ?? resolveNotificationIconPath();
  const notifyCfg = opts?.notifyConfigOverride ?? loadNotifyConfig(runtimeDir);
  const discordCfg = opts?.discordTickConfigOverride ?? loadHarnessDiscordTickConfig(runtimeDir);
  const schedule = new ScheduleService({ runtimeDir });
  schedule.init();
  try {
    const claimed = schedule.claimDueReminders(now);
    const onTime = claimed.filter((c) => !c.missed);
    const missed = claimed.filter((c) => c.missed);
    let desktopSentCount = 0;
    let discordSentCount = 0;
    const batchedMissed = missed.length > 3;
    const sendDesktop = async (urgency, title, body) => {
      if (!notifyCfg.desktop) return false;
      try {
        await execFn("notify-send", [
          "-a",
          "LLMs Harness",
          "-u",
          urgency,
          "-i",
          iconPath,
          title,
          body
        ]);
        return true;
      } catch {
        return false;
      }
    };
    for (const rem of onTime) {
      const wantsDesktop = rem.item.channels.includes("desktop") && notifyCfg.desktop;
      const wantsDiscord = rem.item.channels.includes("discord") && discordCfg.enabled;
      if (wantsDesktop) {
        const d = formatDesktopNotification(rem);
        const ok = await sendDesktop(d.urgency, d.title, d.body);
        if (ok) {
          schedule.markEventDesktopSent(rem.eventId);
          desktopSentCount += 1;
        }
      }
      if (wantsDiscord) {
        const msg = formatDiscordMessage({
          title: rem.item.title,
          occurrenceAt: rem.occurrenceAt,
          missed: false,
          ownerUserId: discordCfg.ownerUserId
        });
        const ok = await postHarnessAnnouncement(discordCfg, msg, fetchFn, sleepFn);
        schedule.markEventDiscordResult(rem.eventId, ok);
        if (ok) discordSentCount += 1;
      } else if (!rem.item.channels.includes("discord")) {
        schedule.markEventDiscordResult(rem.eventId, true);
      }
    }
    if (batchedMissed) {
      const anyWantsDesktop = notifyCfg.desktop && missed.some((m) => m.item.channels.includes("desktop"));
      const anyWantsDiscord = discordCfg.enabled && missed.some((m) => m.item.channels.includes("discord"));
      if (anyWantsDesktop) {
        const lines = missed.map((m) => {
          const { hhmm } = formatReminderTimeLabel(m.occurrenceAt);
          return `\u2022 ${m.item.title} (was due ${hhmm})`;
        });
        const ok = await sendDesktop(
          "normal",
          `${missed.length} Missed Reminders`,
          lines.join("\n")
        );
        if (ok) {
          for (const m of missed) {
            schedule.markEventDesktopSent(m.eventId);
          }
          desktopSentCount += 1;
        }
      }
      if (anyWantsDiscord) {
        const mention = discordCfg.ownerUserId ? `<@${discordCfg.ownerUserId}> ` : "";
        const lines = missed.map((m) => {
          const { hhmm, dayShort } = formatReminderTimeLabel(m.occurrenceAt);
          return `\u2022 **${m.item.title}** \u2014 was due ${hhmm} (${dayShort})`;
        });
        const content = `${mention}**Missed reminders (${missed.length}):**
${lines.join("\n")}`;
        const ok = await postHarnessAnnouncement(discordCfg, content, fetchFn, sleepFn);
        for (const m of missed) {
          schedule.markEventDiscordResult(m.eventId, ok);
        }
        if (ok) discordSentCount += 1;
      }
    } else {
      for (const rem of missed) {
        const wantsDesktop = rem.item.channels.includes("desktop") && notifyCfg.desktop;
        const wantsDiscord = rem.item.channels.includes("discord") && discordCfg.enabled;
        if (wantsDesktop) {
          const d = formatDesktopNotification(rem);
          const ok = await sendDesktop(d.urgency, d.title, d.body);
          if (ok) {
            schedule.markEventDesktopSent(rem.eventId);
            desktopSentCount += 1;
          }
        }
        if (wantsDiscord) {
          const msg = formatDiscordMessage({
            title: rem.item.title,
            occurrenceAt: rem.occurrenceAt,
            missed: true,
            ownerUserId: discordCfg.ownerUserId
          });
          const ok = await postHarnessAnnouncement(discordCfg, msg, fetchFn, sleepFn);
          schedule.markEventDiscordResult(rem.eventId, ok);
          if (ok) discordSentCount += 1;
        } else if (!rem.item.channels.includes("discord")) {
          schedule.markEventDiscordResult(rem.eventId, true);
        }
      }
    }
    if (discordCfg.enabled) {
      const claimedIds = new Set(claimed.map((c) => c.eventId));
      const pending = schedule.listPendingDiscordRetries(now).filter((p) => !claimedIds.has(p.eventId) && p.item.channels.includes("discord"));
      for (const pend of pending) {
        const msg = formatDiscordMessage({
          title: pend.item.title,
          occurrenceAt: pend.occurrenceAt,
          missed: pend.missed,
          ownerUserId: discordCfg.ownerUserId
        });
        const ok = await postHarnessAnnouncement(discordCfg, msg, fetchFn, sleepFn);
        schedule.markEventDiscordResult(pend.eventId, ok);
        if (ok) discordSentCount += 1;
      }
    }
    return {
      claimedCount: claimed.length,
      desktopSentCount,
      discordSentCount,
      batchedMissed
    };
  } finally {
    schedule.dispose();
  }
}
var isMain = (() => {
  try {
    const entry = process.argv[1];
    return Boolean(entry && entry.endsWith("reminder-tick.mjs"));
  } catch {
    return false;
  }
})();
if (isMain) {
  runReminderTick().catch(() => {
    process.exit(1);
  });
}
export {
  formatDesktopNotification,
  formatDiscordMessage,
  formatReminderTimeLabel,
  loadHarnessDiscordTickConfig,
  resolveNotificationIconPath,
  runReminderTick
};
