/**
 * Host HTTP Routes for Vault, Schedule, Reminders, Distill, and Constellation Assets (Phase 3 M2-E, §9.5).
 *
 * Called by `HarnessBridgeRouter` on both DSH `ctx.webServer` (`:3080/harness/*`)
 * and `HarnessProxy` (`:1234/harness/*`).
 */
import { existsSync, readFileSync, statSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { computeSha1, type VaultFolder, type VaultService } from './vault-core.ts'
import type {
  NotifyChannel,
  ScheduleCategory,
  ScheduleRange,
  ScheduleRepeat,
  ScheduleService,
  ScheduleStatus,
} from '../shared/schedule-core.ts'
import type { ReminderManager } from './reminder-manager.ts'
import type { DistillRunResult } from './distill-service.ts'

export interface VaultRoutesDeps {
  vault: VaultService
  schedule: ScheduleService
  reminders: ReminderManager
  runDistill: (sessionId: string, signal?: AbortSignal) => Promise<DistillRunResult>
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body, 'utf8'),
  })
  res.end(body)
}

function resolveConstellationAssetPath(): string {
  try {
    const thisDir = dirname(fileURLToPath(import.meta.url))
    const candidates = [
      resolve(thisDir, 'constellation.js'),
      resolve(thisDir, '..', 'lib', 'constellation.js'),
      resolve(thisDir, '..', '..', 'lib', 'constellation.js'),
      join(
        homedir(),
        'Desktop',
        'dsh_plugins',
        'packages',
        'llms-harness-ui',
        'lib',
        'constellation.js',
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
      'constellation.js',
    )
  }
}

export async function handleVaultAndScheduleRoutes(
  method: string,
  pathname: string,
  parsedUrl: URL,
  req: IncomingMessage,
  res: ServerResponse,
  readJsonBody: (req: IncomingMessage) => Promise<Record<string, unknown>>,
  deps: VaultRoutesDeps,
): Promise<boolean> {
  // ── 0. Lazy Constellation Bundle (`GET /harness/assets/constellation.js`) ──
  if (method === 'GET' && pathname === '/harness/assets/constellation.js') {
    const assetPath = resolveConstellationAssetPath()
    if (!existsSync(assetPath)) {
      sendJson(res, 404, { ok: false, error: 'Constellation asset bundle not built yet' })
      return true
    }
    const content = readFileSync(assetPath, 'utf8')
    const etag = `"${computeSha1(content).slice(0, 16)}"`
    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304)
      res.end()
      return true
    }
    res.writeHead(200, {
      'content-type': 'text/javascript; charset=utf-8',
      'cache-control': 'public, max-age=60',
      'etag': etag,
      'content-length': Buffer.byteLength(content, 'utf8'),
    })
    res.end(content)
    return true
  }

  // ── 1. Vault Tree & Note CRUD ──────────────────────────────────────────────
  if (method === 'GET' && pathname === '/harness/vault/tree') {
    sendJson(res, 200, deps.vault.getVaultTree())
    return true
  }

  if (method === 'GET' && pathname === '/harness/vault/note') {
    const pathParam = parsedUrl.searchParams.get('path') ?? ''
    const section = parsedUrl.searchParams.get('section') ?? undefined
    const detail = deps.vault.readNote({ pathOrTitle: pathParam, section })
    sendJson(res, 200, detail)
    return true
  }

  if (method === 'PUT' && pathname === '/harness/vault/note') {
    sendJson(res, 403, { ok: false, error: 'Vault notes are agent-managed (read-only UI)' })
    return true
  }

  if (method === 'POST' && pathname === '/harness/vault/note/move') {
    sendJson(res, 403, { ok: false, error: 'Vault notes are agent-managed (read-only UI)' })
    return true
  }

  if (method === 'DELETE' && pathname === '/harness/vault/note') {
    sendJson(res, 403, { ok: false, error: 'Vault notes are agent-managed (read-only UI)' })
    return true
  }

  // ── 2. Vault Search & Graph ────────────────────────────────────────────────
  if (method === 'GET' && pathname === '/harness/vault/search') {
    const q = parsedUrl.searchParams.get('q') ?? ''
    const folderRaw = parsedUrl.searchParams.get('folder') ?? undefined
    const limitRaw = Number(parsedUrl.searchParams.get('limit') ?? '12')
    const resSearch = deps.vault.searchVault({
      query: q,
      folder: (folderRaw || undefined) as VaultFolder | undefined,
      limit: Number.isFinite(limitRaw) ? limitRaw : 12,
      modelRole: 'user',
    })
    sendJson(res, 200, resSearch)
    return true
  }

  if (method === 'GET' && pathname === '/harness/vault/graph') {
    sendJson(res, 200, deps.vault.getGraphData())
    return true
  }

  // ── 3. Git Activity, Diff, & Undo ──────────────────────────────────────────
  if (method === 'GET' && pathname === '/harness/vault/activity') {
    const limitRaw = Number(parsedUrl.searchParams.get('limit') ?? '100')
    const author = parsedUrl.searchParams.get('author') ?? undefined
    const folder = parsedUrl.searchParams.get('folder') ?? undefined
    const items = await deps.vault.git.listActivity({
      limit: Number.isFinite(limitRaw) ? limitRaw : 100,
      author,
      folder,
    })
    sendJson(res, 200, { items })
    return true
  }

  if (method === 'GET' && pathname === '/harness/vault/diff') {
    const commit = parsedUrl.searchParams.get('commit') ?? ''
    const diff = await deps.vault.git.getDiff(commit)
    sendJson(res, 200, { commit, diff })
    return true
  }

  if (method === 'POST' && pathname === '/harness/vault/undo') {
    const body = await readJsonBody(req)
    const commit = typeof body.commit === 'string' ? body.commit : ''
    const result = await deps.vault.undoCommit(commit)
    sendJson(res, result.ok ? 200 : 400, result)
    return true
  }

  // ── 4. Core Profile (CAG), Mini Library TOC & Proposals ────────────────────
  if (method === 'GET' && pathname === '/harness/vault/toc') {
    sendJson(res, 200, deps.vault.buildLibraryToc())
    return true
  }

  if (method === 'GET' && pathname === '/harness/vault/profile') {
    sendJson(res, 200, deps.vault.getCoreProfile())
    return true
  }

  if (method === 'PUT' && pathname === '/harness/vault/profile') {
    sendJson(res, 403, { ok: false, error: 'Vault notes are agent-managed (read-only UI)' })
    return true
  }

  if (method === 'GET' && pathname === '/harness/vault/proposals') {
    sendJson(res, 200, { items: deps.vault.listProposals() })
    return true
  }

  if (method === 'POST' && pathname === '/harness/vault/proposals/approve') {
    const body = await readJsonBody(req)
    const id = typeof body.id === 'string' ? body.id : ''
    const resApprove = await deps.vault.approveProposal(id)
    sendJson(res, resApprove.ok ? 200 : 400, resApprove)
    return true
  }

  if (method === 'POST' && pathname === '/harness/vault/proposals/reject') {
    const body = await readJsonBody(req)
    const id = typeof body.id === 'string' ? body.id : ''
    const resReject = await deps.vault.rejectProposal(id)
    sendJson(res, resReject.ok ? 200 : 400, resReject)
    return true
  }

  // ── 5. Distill & Project Status ────────────────────────────────────────────
  if (method === 'POST' && pathname === '/harness/vault/distill') {
    const body = await readJsonBody(req)
    const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : ''
    if (!sessionId) {
      sendJson(res, 400, { ok: false, error: 'Missing sessionId' })
      return true
    }
    const abortCtrl = new AbortController()
    const onClose = () => {
      if (!res.writableEnded) abortCtrl.abort()
    }
    req.on('close', onClose)
    try {
      const result = await deps.runDistill(sessionId, abortCtrl.signal)
      sendJson(res, 200, result)
    } finally {
      req.off('close', onClose)
    }
    return true
  }

  if (method === 'GET' && pathname === '/harness/vault/project-status') {
    const workspacePath = parsedUrl.searchParams.get('workspacePath') ?? ''
    const found = deps.vault.findProjectStatusForWorkspace(workspacePath)
    sendJson(res, 200, { exists: Boolean(found), status: found })
    return true
  }

  if (method === 'POST' && pathname === '/harness/vault/project-status') {
    const body = await readJsonBody(req)
    const workspacePath = typeof body.workspacePath === 'string' ? body.workspacePath : ''
    const created = await deps.vault.createProjectStatusForWorkspace(workspacePath)
    sendJson(res, 200, { ok: true, ...created })
    return true
  }

  // ── 6. Schedule CRUD & Missed Events ───────────────────────────────────────
  if (method === 'GET' && pathname === '/harness/schedule') {
    const rangeRaw = parsedUrl.searchParams.get('range') ?? 'all'
    const range: ScheduleRange =
      rangeRaw === 'today' ||
      rangeRaw === 'week' ||
      rangeRaw === 'overdue' ||
      rangeRaw === 'all_open' ||
      rangeRaw === 'all'
        ? rangeRaw
        : 'all'
    sendJson(res, 200, {
      items: deps.schedule.listItems(range),
      missed: deps.schedule.listMissedEvents(true),
    })
    return true
  }

  if (method === 'POST' && pathname === '/harness/schedule') {
    const body = await readJsonBody(req)
    const item = deps.schedule.addItem({
      title: typeof body.title === 'string' ? body.title : '',
      when: typeof body.when === 'string' ? body.when : '',
      notes: typeof body.notes === 'string' ? body.notes : null,
      category: (body.category as ScheduleCategory) ?? 'reminder',
      repeat: (body.repeat as ScheduleRepeat) ?? 'none',
      remindBeforeMin:
        typeof body.remindBeforeMin === 'number' ? body.remindBeforeMin : 0,
      channels: Array.isArray(body.channels)
        ? (body.channels.filter((c) => c === 'desktop' || c === 'discord') as NotifyChannel[])
        : undefined,
      createdBy: 'user',
    })
    sendJson(res, 200, { ok: true, item })
    return true
  }

  if (method === 'PATCH' && pathname === '/harness/schedule') {
    const body = await readJsonBody(req)
    const id = typeof body.id === 'string' ? body.id : ''
    if (body.action === 'done') {
      const doneRes = deps.schedule.completeItem(id)
      sendJson(res, 200, { ok: true, ...doneRes })
      return true
    }
    const updated = deps.schedule.updateItem(id, {
      ...(typeof body.title === 'string' ? { title: body.title } : {}),
      ...(typeof body.when === 'string' ? { when: body.when } : {}),
      ...(body.notes !== undefined
        ? { notes: typeof body.notes === 'string' ? body.notes : null }
        : {}),
      ...(typeof body.category === 'string'
        ? { category: body.category as ScheduleCategory }
        : {}),
      ...(typeof body.repeat === 'string' ? { repeat: body.repeat as ScheduleRepeat } : {}),
      ...(typeof body.remindBeforeMin === 'number'
        ? { remindBeforeMin: body.remindBeforeMin }
        : {}),
      ...(Array.isArray(body.channels)
        ? {
            channels: body.channels.filter(
              (c) => c === 'desktop' || c === 'discord',
            ) as NotifyChannel[],
          }
        : {}),
      ...(typeof body.status === 'string' ? { status: body.status as ScheduleStatus } : {}),
    })
    sendJson(res, 200, { ok: true, item: updated })
    return true
  }

  if (method === 'DELETE' && pathname === '/harness/schedule') {
    const queryId = parsedUrl.searchParams.get('id')
    const id =
      queryId && queryId.trim()
        ? queryId.trim()
        : await readJsonBody(req).then((b) => (typeof b.id === 'string' ? b.id : ''))
    const item = deps.schedule.cancelItem(id)
    sendJson(res, 200, { ok: true, item })
    return true
  }

  if (method === 'GET' && pathname === '/harness/schedule/missed') {
    sendJson(res, 200, { items: deps.schedule.listMissedEvents(true) })
    return true
  }

  if (method === 'POST' && pathname === '/harness/schedule/ack') {
    const body = await readJsonBody(req)
    const eventIds = Array.isArray(body.eventIds)
      ? body.eventIds.filter((x): x is string => typeof x === 'string')
      : undefined
    const count = deps.schedule.acknowledgeMissedEvents(eventIds)
    sendJson(res, 200, { ok: true, acknowledged: count })
    return true
  }

  // ── 7. Notify Config, Test & systemd User Timer ────────────────────────────
  if (method === 'GET' && pathname === '/harness/notify/config') {
    sendJson(res, 200, deps.reminders.getMaskedNotifyConfig())
    return true
  }

  if (method === 'PUT' && pathname === '/harness/notify/config') {
    const body = await readJsonBody(req)
    const updated = deps.reminders.updateNotifyConfig({
      ...(typeof body.desktop === 'boolean' ? { desktop: body.desktop } : {}),
      ...(body.discordWebhookUrl !== undefined
        ? {
            discordWebhookUrl:
              typeof body.discordWebhookUrl === 'string' ? body.discordWebhookUrl : null,
          }
        : {}),
      ...(Array.isArray(body.defaultChannels)
        ? {
            defaultChannels: body.defaultChannels.filter(
              (c) => c === 'desktop' || c === 'discord',
            ) as NotifyChannel[],
          }
        : {}),
    })
    sendJson(res, 200, { ok: true, config: updated })
    return true
  }

  if (method === 'POST' && pathname === '/harness/notify/test') {
    const resTest = await deps.reminders.sendTestNotification()
    sendJson(res, resTest.ok ? 200 : 400, resTest)
    return true
  }

  if (method === 'GET' && pathname === '/harness/notify/timer') {
    const st = await deps.reminders.getTimerStatus()
    sendJson(res, 200, st)
    return true
  }

  if (method === 'POST' && pathname === '/harness/notify/install-timer') {
    const resInstall = await deps.reminders.installTimer()
    sendJson(res, resInstall.ok ? 200 : 500, resInstall)
    return true
  }

  if (method === 'POST' && pathname === '/harness/notify/uninstall-timer') {
    const resUninstall = await deps.reminders.uninstallTimer()
    sendJson(res, resUninstall.ok ? 200 : 500, resUninstall)
    return true
  }

  return false
}
