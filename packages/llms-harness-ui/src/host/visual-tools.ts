/**
 * Zero-New-Dependency Visual Self-Check Suite (Phase 3B-4, §7.4).
 *
 * Registers 3 visual inspection tools for `m/1` & `m/3` (hard-locked OFF for Gemma & No Workspace):
 * 1. `visual_check`        — Headless Chrome CDP screenshot of localhost URLs or workspace HTML files.
 * 2. `record_rollout`      — Runs sim/rollout script, probes `.mp4` with `ffprobe`, builds a timestamped
 *                            2×3 contact sheet purely via `/usr/bin/ffmpeg` `drawtext` + `tile`, parses stdout telemetry.
 * 3. `render_plot_preview` — Mode A: auto-discovers `.venv` / `venv` / `uv` / `python3` with `MPLBACKEND=Agg`;
 *                            Mode B: zero-Python CSV/JSON -> dark-theme SVG -> 2× PNG via Chrome CDP!
 */
import { execFile, spawn } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { basename, extname, join } from 'node:path'
import { captureWithChromeCdp } from './cdp-screenshot.ts'
import { killProcessGroup, resolvePathInsideWorkspace } from './gpu-job-runner.ts'
import type { ScopedToolRegistryLike } from './web-tools.ts'
import type { AgentModelRole } from './vault-tools.ts'

const FFMPEG_BIN = '/usr/bin/ffmpeg'
const FFPROBE_BIN = '/usr/bin/ffprobe'
const UV_BIN = '/home/wannuwat_s/.local/bin/uv'
const NOTO_MONO_FONT = '/usr/share/fonts/noto/NotoSansMono-Regular.ttf'
const NOTO_SANS_FONT = '/usr/share/fonts/noto/NotoSans-Regular.ttf'

const SERIES_COLORS = ['#8B5CF6', '#3B82F6', '#22C55E', '#F59E0B', '#EF4444', '#EC4899']

function execFilePromise(
  file: string,
  args: readonly string[],
  opts?: { cwd?: string; env?: Record<string, string | undefined>; timeout?: number },
): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolvePromise, rejectPromise) => {
    execFile(
      file,
      args,
      {
        cwd: opts?.cwd,
        env: opts?.env,
        timeout: opts?.timeout ?? 60_000,
        maxBuffer: 4 * 1024 * 1024,
      },
      (err, stdout, stderr) => {
        if (err) {
          rejectPromise(new Error(`${basename(file)} failed: ${(stderr || err.message).slice(0, 400)}`))
          return
        }
        resolvePromise({ stdout: stdout ?? '', stderr: stderr ?? '' })
      },
    )
  })
}

function makeTimestamp(): string {
  return new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
}

/**
 * Security Guard for `visual_check` (§7.4):
 * Only allows `http://127.0.0.1:*` or `http://localhost:*` URLs (prevents headless browser SSRF).
 */
export function validateLocalhostUrl(rawUrl: string): string {
  let parsed: URL
  try {
    parsed = new URL(rawUrl.trim())
  } catch {
    throw new Error(`Invalid URL: "${rawUrl}"`)
  }
  if (parsed.protocol !== 'http:') {
    throw new Error(`Security block: visual_check only allows http://localhost or http://127.0.0.1 URLs (got ${parsed.protocol}).`)
  }
  const host = parsed.hostname.toLowerCase()
  if (host !== '127.0.0.1' && host !== 'localhost') {
    throw new Error(`Security block: visual_check blocks external host "${parsed.hostname}". Only 127.0.0.1 and localhost are allowed.`)
  }
  return parsed.toString()
}

export interface VisualCheckArgs {
  url?: string
  file_path?: string
  viewport_width?: number
  viewport_height?: number
  wait_selector?: string
  wait_ms?: number
  full_page?: boolean
  output_path?: string
}

export async function runVisualCheck(
  args: VisualCheckArgs,
  workspaceRoot: string,
): Promise<{ path: string; width: number; height: number; consoleErrors: string[]; tip: string }> {
  let targetUrl: string
  if (args.url?.trim()) {
    targetUrl = validateLocalhostUrl(args.url)
  } else if (args.file_path?.trim()) {
    const safeFile = resolvePathInsideWorkspace(args.file_path.trim(), workspaceRoot)
    if (!existsSync(safeFile)) {
      throw new Error(`HTML file not found: ${args.file_path}`)
    }
    targetUrl = `file://${encodeURI(safeFile)}`
  } else {
    throw new Error('Either url (http://127.0.0.1:... or http://localhost:...) or file_path (inside workspace) is required.')
  }

  const outPath = resolvePathInsideWorkspace(
    args.output_path?.trim()
      ? args.output_path.trim()
      : join('.harness-visual', `check-${makeTimestamp()}.png`),
    workspaceRoot,
  )

  const shot = await captureWithChromeCdp({
    url: targetUrl,
    outputPath: outPath,
    width: args.viewport_width ?? 1280,
    height: args.viewport_height ?? 800,
    waitSelector: args.wait_selector,
    waitMs: args.wait_ms ?? 600,
    fullPage: Boolean(args.full_page),
  })

  return {
    ...shot,
    tip: 'Call read_image on path to inspect visually.',
  }
}

/* ── 2. `record_rollout` (ffmpeg 2×3 Contact Sheet + Telemetry Parser) ────── */

const ROLLOUT_TELEMETRY_RE =
  /\b(reward|mean_reward|return|collisions|collision_count|distance|height|success|success_rate|steps|episodes|fps)\s*[:=]\s*([-+]?\d+(?:\.\d+)?(?:e[-+]?\d+)?%?)/gi

export function parseRolloutTelemetry(stdoutText: string): Record<string, number | string | boolean> {
  const out: Record<string, number | string | boolean> = {}
  for (const rawLine of stdoutText.split(/\r?\n/)) {
    const trimmed = rawLine.trim()
    if (!trimmed) continue
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      try {
        const obj = JSON.parse(trimmed) as Record<string, unknown>
        if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
          for (const [k, v] of Object.entries(obj)) {
            if (typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') {
              out[k] = v
            }
          }
          continue
        }
      } catch {}
    }
    ROLLOUT_TELEMETRY_RE.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = ROLLOUT_TELEMETRY_RE.exec(trimmed)) !== null) {
      const key = m[1].toLowerCase()
      const num = Number(m[2].replace(/%$/, ''))
      out[key] = Number.isFinite(num) && !m[2].endsWith('%') ? num : m[2]
    }
  }
  return out
}

function findNewestMp4Since(dirs: string[], sinceMs: number): string | null {
  let bestPath: string | null = null
  let bestMtime = sinceMs - 1000
  for (const dir of dirs) {
    if (!existsSync(dir)) continue
    try {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.mp4')) continue
        const full = join(dir, entry.name)
        const st = statSync(full)
        if (st.mtimeMs >= bestMtime && st.size > 0) {
          bestMtime = st.mtimeMs
          bestPath = full
        }
      }
    } catch {}
  }
  return bestPath
}

export async function buildFfmpegContactSheet(opts: {
  mp4Path: string
  contactSheetPath: string
  frames?: number
  labelPrefix?: string
}): Promise<{ durationSec: number; contactSheetPath: string }> {
  const frames = Math.max(2, Math.min(12, Math.round(opts.frames ?? 6)))
  const probe = await execFilePromise(FFPROBE_BIN, [
    '-v',
    'error',
    '-show_entries',
    'format=duration',
    '-of',
    'default=noprint_wrappers=1:nokey=1',
    opts.mp4Path,
  ])
  const parsedDur = Number(probe.stdout.trim())
  const durationSec = Number.isFinite(parsedDur) && parsedDur > 0 ? Math.round(parsedDur * 100) / 100 : 1
  const fps = (frames / Math.max(durationSec, 0.5)).toFixed(4)

  const fontFile = existsSync(NOTO_MONO_FONT)
    ? NOTO_MONO_FONT
    : existsSync(NOTO_SANS_FONT)
      ? NOTO_SANS_FONT
      : ''

  const safePrefix = (opts.labelPrefix ?? '').replace(/[:'\\]/g, '').trim()
  const labelExpr = safePrefix ? `${safePrefix} #%{n}  %{pts\\:hms}` : '#%{n}  %{pts\\:hms}'

  const cols = frames <= 4 ? 2 : 3
  const rows = Math.max(1, Math.ceil(frames / cols))

  const drawText = fontFile
    ? `,drawtext=fontfile=${fontFile}:text='${labelExpr}':x=10:y=10:fontsize=18:fontcolor=white:box=1:boxcolor=black@0.72:boxborderw=5`
    : ''

  const filtergraph =
    `fps=${fps},scale=640:360:force_original_aspect_ratio=decrease,` +
    `pad=640:360:(ow-iw)/2:(oh-ih)/2:color=0x0b0b10` +
    drawText +
    `,tile=${cols}x${rows}:padding=8:margin=8:color=0x060608`

  mkdirSync(join(opts.contactSheetPath, '..'), { recursive: true })
  await execFilePromise(FFMPEG_BIN, [
    '-y',
    '-i',
    opts.mp4Path,
    '-frames:v',
    '1',
    '-vf',
    filtergraph,
    opts.contactSheetPath,
  ])

  if (!existsSync(opts.contactSheetPath) || statSync(opts.contactSheetPath).size === 0) {
    throw new Error('ffmpeg failed to produce contact sheet PNG.')
  }
  return { durationSec, contactSheetPath: opts.contactSheetPath }
}

export interface RecordRolloutArgs {
  command: string
  cwd?: string
  output_mp4?: string
  contact_sheet_path?: string
  timeout_min?: number
  frames?: number
  label_prefix?: string
}

export async function runRecordRollout(
  args: RecordRolloutArgs,
  workspaceRoot: string,
  execSignal?: AbortSignal,
): Promise<{
  mp4Path: string
  contactSheetPath: string
  durationSec: number
  telemetry: Record<string, number | string | boolean>
  logTail: string[]
  tip: string
}> {
  const command = typeof args.command === 'string' ? args.command.trim() : ''
  if (!command) throw new Error('command is required.')

  const runCwd = args.cwd?.trim()
    ? resolvePathInsideWorkspace(args.cwd.trim(), workspaceRoot)
    : resolvePathInsideWorkspace('.', workspaceRoot)
  const ts = makeTimestamp()
  const rolloutDir = resolvePathInsideWorkspace(
    join('.harness-visual', `rollout-${ts}`),
    workspaceRoot,
  )
  mkdirSync(rolloutDir, { recursive: true })

  const targetMp4 = args.output_mp4?.trim()
    ? resolvePathInsideWorkspace(args.output_mp4.trim(), workspaceRoot)
    : join(rolloutDir, 'rollout.mp4')
  const contactSheetPath = args.contact_sheet_path?.trim()
    ? resolvePathInsideWorkspace(args.contact_sheet_path.trim(), workspaceRoot)
    : join(rolloutDir, 'contact-sheet.png')

  const timeoutMin = Math.max(1, Math.min(60, Math.round(args.timeout_min ?? 10)))
  const startedAt = Date.now()
  let stdoutAll = ''
  const logLines: string[] = []

  await new Promise<void>((resolveRun, rejectRun) => {
    let settled = false
    const child = spawn('bash', ['-lc', command], {
      cwd: runCwd,
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        ...process.env,
        PYTHONUNBUFFERED: '1',
        HARNESS_ROLLOUT_DIR: rolloutDir,
        HARNESS_ROLLOUT_MP4: targetMp4,
      },
    })

    const finish = (err?: Error) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (execSignal) execSignal.removeEventListener('abort', onAbort)
      if (err) rejectRun(err)
      else resolveRun()
    }

    const onAbort = () => {
      if (child.pid) void killProcessGroup(child.pid, 2000)
      finish(new Error('record_rollout aborted.'))
    }
    if (execSignal) {
      if (execSignal.aborted) {
        onAbort()
        return
      }
      execSignal.addEventListener('abort', onAbort, { once: true })
    }

    const timer = setTimeout(() => {
      if (child.pid) void killProcessGroup(child.pid, 2000)
      finish(new Error(`record_rollout timed out after ${timeoutMin} minute(s).`))
    }, timeoutMin * 60_000)

    const handleChunk = (buf: Uint8Array | string, isStdout: boolean) => {
      const text = typeof buf === 'string' ? buf : Buffer.from(buf).toString('utf8')
      if (isStdout) stdoutAll += text
      for (const line of text.split(/\r?\n/)) {
        if (line.trim()) {
          logLines.push(line.trimEnd())
          if (logLines.length > 60) logLines.shift()
        }
      }
    }

    child.stdout?.on('data', (b) => handleChunk(b, true))
    child.stderr?.on('data', (b) => handleChunk(b, false))
    child.on('error', (err: Error) => finish(err))
    child.on('exit', (code: number | null) => {
      if (child.pid) void killProcessGroup(child.pid, 1000)
      if (code !== 0) {
        finish(new Error(`Rollout command exited with code ${String(code)}:\n${logLines.slice(-10).join('\n')}`))
      } else {
        finish()
      }
    })
  })

  let mp4Path: string | null = null
  if (existsSync(targetMp4) && statSync(targetMp4).size > 0) {
    mp4Path = targetMp4
  } else {
    mp4Path = findNewestMp4Since([rolloutDir, runCwd], startedAt)
  }
  if (!mp4Path) {
    throw new Error(`No .mp4 video produced in ${rolloutDir} or ${runCwd}.`)
  }

  const sheet = await buildFfmpegContactSheet({
    mp4Path,
    contactSheetPath,
    frames: args.frames ?? 6,
    labelPrefix: args.label_prefix,
  })

  return {
    mp4Path,
    contactSheetPath: sheet.contactSheetPath,
    durationSec: sheet.durationSec,
    telemetry: parseRolloutTelemetry(stdoutAll),
    logTail: logLines.slice(-25),
    tip: 'Call read_image on contactSheetPath to inspect frames, and discord_send with mp4Path for Shogun.',
  }
}

/* ── 3. `render_plot_preview` (Mode A Python + Mode B Zero-Python SVG->PNG) ─ */

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function parseCsvRows(raw: string): Array<Record<string, number | string>> {
  const lines = raw
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
  if (lines.length < 2) return []
  const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''))
  const rows: Array<Record<string, number | string>> = []
  for (let i = 1; i < lines.length; i++) {
    const cells = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''))
    const row: Record<string, number | string> = {}
    headers.forEach((h, idx) => {
      const val = cells[idx] ?? ''
      const num = Number(val)
      row[h] = val !== '' && Number.isFinite(num) ? num : val
    })
    rows.push(row)
  }
  return rows
}

function loadStructuredDataRows(dataPath: string): Array<Record<string, number | string>> {
  const raw = readFileSync(dataPath, 'utf8')
  const ext = extname(dataPath).toLowerCase()
  if (ext === '.json') {
    const parsed = JSON.parse(raw) as unknown
    if (Array.isArray(parsed)) {
      return parsed.filter((r): r is Record<string, number | string> => Boolean(r && typeof r === 'object'))
    }
    if (parsed && typeof parsed === 'object') {
      // Support column-oriented object: { step: [1,2,3], loss: [0.9,0.5,0.2] }
      const obj = parsed as Record<string, unknown>
      const arrayKeys = Object.keys(obj).filter((k) => Array.isArray(obj[k]))
      if (arrayKeys.length > 0) {
        const len = Math.max(...arrayKeys.map((k) => (obj[k] as unknown[]).length))
        const rows: Array<Record<string, number | string>> = []
        for (let i = 0; i < len; i++) {
          const row: Record<string, number | string> = {}
          for (const k of arrayKeys) {
            const v = (obj[k] as unknown[])[i]
            if (typeof v === 'number' || typeof v === 'string') row[k] = v
          }
          rows.push(row)
        }
        return rows
      }
    }
    return []
  }
  return parseCsvRows(raw)
}

export function buildDarkThemeChartSvg(opts: {
  rows: Array<Record<string, number | string>>
  title?: string
  xCol?: string
  yCols?: string[]
  plotType?: 'line' | 'scatter' | 'bar'
}): string {
  const W = 1200
  const H = 720
  const padL = 86
  const padR = 44
  const padT = 82
  const padB = 96
  const plotW = W - padL - padR
  const plotH = H - padT - padB

  if (opts.rows.length === 0) {
    throw new Error('Data file contains zero plottable rows.')
  }

  const allCols = Object.keys(opts.rows[0])
  const xCol =
    opts.xCol && allCols.includes(opts.xCol)
      ? opts.xCol
      : allCols.find((c) => typeof opts.rows[0][c] === 'number') ?? allCols[0]

  const yCols =
    opts.yCols && opts.yCols.length > 0
      ? opts.yCols.filter((c) => allCols.includes(c))
      : allCols.filter((c) => c !== xCol && opts.rows.some((r) => typeof r[c] === 'number'))

  if (yCols.length === 0) {
    throw new Error(`No numeric Y columns found in data (columns: ${allCols.join(', ')}).`)
  }

  const xs = opts.rows.map((r, i) => (typeof r[xCol] === 'number' ? (r[xCol] as number) : i))
  const xMin = Math.min(...xs)
  const xMax = Math.max(...xs) === xMin ? xMin + 1 : Math.max(...xs)

  let yMin = Infinity
  let yMax = -Infinity
  const seriesStats: Array<{ name: string; color: string; min: number; max: number; latest: number; pts: Array<{ x: number; y: number }> }> = []

  yCols.forEach((col, sIdx) => {
    const pts: Array<{ x: number; y: number }> = []
    let sMin = Infinity
    let sMax = -Infinity
    let latest = 0
    opts.rows.forEach((r, i) => {
      const yVal = r[col]
      if (typeof yVal !== 'number' || !Number.isFinite(yVal)) return
      const xVal = xs[i]
      pts.push({ x: xVal, y: yVal })
      if (yVal < sMin) sMin = yVal
      if (yVal > sMax) sMax = yVal
      if (yVal < yMin) yMin = yVal
      if (yVal > yMax) yMax = yVal
      latest = yVal
    })
    if (pts.length > 0) {
      seriesStats.push({
        name: col,
        color: SERIES_COLORS[sIdx % SERIES_COLORS.length],
        min: sMin,
        max: sMax,
        latest,
        pts,
      })
    }
  })

  if (!Number.isFinite(yMin) || !Number.isFinite(yMax)) {
    throw new Error('Selected Y columns contain no finite numeric values.')
  }
  if (yMin === yMax) {
    yMin -= 1
    yMax += 1
  } else {
    const padY = (yMax - yMin) * 0.08
    yMin -= padY
    yMax += padY
  }

  const mapX = (x: number) => padL + ((x - xMin) / (xMax - xMin)) * plotW
  const mapY = (y: number) => padT + plotH - ((y - yMin) / (yMax - yMin)) * plotH
  const fmtNum = (n: number) => (Math.abs(n) >= 1000 ? n.toFixed(0) : Math.abs(n) < 0.01 && n !== 0 ? n.toExponential(2) : Number(n.toFixed(3)).toString())

  const gridLines: string[] = []
  for (let i = 0; i <= 5; i++) {
    const frac = i / 5
    const yVal = yMin + (yMax - yMin) * frac
    const py = mapY(yVal)
    gridLines.push(
      `<line x1="${padL}" y1="${py.toFixed(1)}" x2="${W - padR}" y2="${py.toFixed(1)}" stroke="#1f2230" stroke-width="1"/>`,
      `<text x="${padL - 12}" y="${(py + 4).toFixed(1)}" fill="#9ca3af" font-size="12" text-anchor="end">${escapeXml(fmtNum(yVal))}</text>`,
    )
  }
  for (let i = 0; i <= 5; i++) {
    const frac = i / 5
    const xVal = xMin + (xMax - xMin) * frac
    const px = mapX(xVal)
    gridLines.push(
      `<line x1="${px.toFixed(1)}" y1="${padT}" x2="${px.toFixed(1)}" y2="${padT + plotH}" stroke="#161823" stroke-width="1"/>`,
      `<text x="${px.toFixed(1)}" y="${padT + plotH + 22}" fill="#9ca3af" font-size="12" text-anchor="middle">${escapeXml(fmtNum(xVal))}</text>`,
    )
  }

  const seriesMarkup: string[] = []
  const plotType = opts.plotType ?? 'line'
  for (const s of seriesStats) {
    if (plotType === 'bar') {
      const barW = Math.max(4, Math.min(28, (plotW / Math.max(1, s.pts.length * seriesStats.length)) * 0.72))
      const sOffset = (seriesStats.indexOf(s) - (seriesStats.length - 1) / 2) * (barW + 2)
      const baseY = mapY(Math.max(yMin, 0))
      for (const p of s.pts) {
        const px = mapX(p.x) + sOffset - barW / 2
        const py = mapY(p.y)
        const h = Math.max(2, Math.abs(baseY - py))
        const top = Math.min(py, baseY)
        seriesMarkup.push(
          `<rect x="${px.toFixed(1)}" y="${top.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="${s.color}" fill-opacity="0.86"/>`,
        )
      }
    } else {
      if (plotType === 'line') {
        const d = s.pts
          .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${mapX(p.x).toFixed(1)},${mapY(p.y).toFixed(1)}`)
          .join(' ')
        seriesMarkup.push(
          `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>`,
        )
      }
      if (plotType === 'scatter' || s.pts.length <= 45) {
        for (const p of s.pts) {
          seriesMarkup.push(
            `<circle cx="${mapX(p.x).toFixed(1)}" cy="${mapY(p.y).toFixed(1)}" r="${plotType === 'scatter' ? 4.2 : 3}" fill="${s.color}"/>`,
          )
        }
      }
    }
  }

  const legendItems = seriesStats.map((s, idx) => {
    const lx = padL + idx * 270
    const ly = H - 30
    const statText = `${s.name}  (min ${fmtNum(s.min)} · max ${fmtNum(s.max)} · last ${fmtNum(s.latest)})`
    return `<g><rect x="${lx}" y="${ly - 10}" width="12" height="12" rx="3" fill="${s.color}"/><text x="${lx + 18}" y="${ly}" fill="#e5e7eb" font-size="12.5">${escapeXml(statText)}</text></g>`
  })

  const title = opts.title?.trim() || `${yCols.join(', ')} vs ${xCol}`

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="#0b0b12"/>
  <text x="${padL}" y="44" fill="#f9fafb" font-size="22" font-weight="600" font-family="Inter, system-ui, sans-serif">${escapeXml(title)}</text>
  <text x="${padL + plotW / 2}" y="${padT + plotH + 48}" fill="#9ca3af" font-size="13" text-anchor="middle" font-family="Inter, system-ui, sans-serif">${escapeXml(xCol)}</text>
  <g font-family="JetBrains Mono, monospace">${gridLines.join('\n')}</g>
  <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="none" stroke="#2d3145" stroke-width="1.2"/>
  <g>${seriesMarkup.join('\n')}</g>
  <g font-family="Inter, system-ui, sans-serif">${legendItems.join('\n')}</g>
</svg>`
}

export interface RenderPlotPreviewArgs {
  script_path?: string
  data_path?: string
  plot_type?: 'line' | 'scatter' | 'bar'
  title?: string
  x_col?: string
  y_cols?: string[]
  output_path?: string
  cwd?: string
}

export async function runRenderPlotPreview(
  args: RenderPlotPreviewArgs,
  workspaceRoot: string,
): Promise<{ path: string; width: number; height: number; tip: string }> {
  const runCwd = args.cwd?.trim()
    ? resolvePathInsideWorkspace(args.cwd.trim(), workspaceRoot)
    : resolvePathInsideWorkspace('.', workspaceRoot)
  const outputPath = resolvePathInsideWorkspace(
    args.output_path?.trim()
      ? args.output_path.trim()
      : join('.harness-visual', `plot-${makeTimestamp()}.png`),
    workspaceRoot,
  )
  mkdirSync(join(outputPath, '..'), { recursive: true })

  // Mode A: Python script execution (auto-discover .venv -> venv -> uv -> python3)
  if (args.script_path?.trim()) {
    const scriptAbs = resolvePathInsideWorkspace(args.script_path.trim(), workspaceRoot)
    if (!existsSync(scriptAbs)) {
      throw new Error(`Plot script not found: ${args.script_path}`)
    }
    const env = {
      ...process.env,
      MPLBACKEND: 'Agg',
      HARNESS_PLOT_OUT: outputPath,
    }
    const venvPy = join(runCwd, '.venv', 'bin', 'python')
    const venv2Py = join(runCwd, 'venv', 'bin', 'python')

    if (existsSync(venvPy)) {
      await execFilePromise(venvPy, [scriptAbs], { cwd: runCwd, env, timeout: 120_000 })
    } else if (existsSync(venv2Py)) {
      await execFilePromise(venv2Py, [scriptAbs], { cwd: runCwd, env, timeout: 120_000 })
    } else if (existsSync(UV_BIN)) {
      await execFilePromise(
        UV_BIN,
        ['run', '--with', 'matplotlib', '--with', 'pillow', 'python', scriptAbs],
        { cwd: runCwd, env, timeout: 120_000 },
      )
    } else {
      await execFilePromise('/usr/bin/python3', [scriptAbs], { cwd: runCwd, env, timeout: 120_000 })
    }

    if (!existsSync(outputPath) || statSync(outputPath).size === 0) {
      throw new Error(`Plot script ran without writing PNG to HARNESS_PLOT_OUT (${outputPath}).`)
    }
    return {
      path: outputPath,
      width: 1200,
      height: 720,
      tip: 'Call read_image on path to inspect chart.',
    }
  }

  // Mode B: Zero-Python CSV / JSON -> dark-theme SVG -> 2x PNG via Chrome CDP!
  if (!args.data_path?.trim()) {
    throw new Error('Either script_path or data_path (CSV/JSON inside workspace) is required.')
  }
  const dataAbs = resolvePathInsideWorkspace(args.data_path.trim(), workspaceRoot)
  if (!existsSync(dataAbs)) {
    throw new Error(`Data file not found: ${args.data_path}`)
  }

  const rows = loadStructuredDataRows(dataAbs)
  const svg = buildDarkThemeChartSvg({
    rows,
    title: args.title,
    xCol: args.x_col,
    yCols: args.y_cols,
    plotType: args.plot_type ?? 'line',
  })

  const tempHtml = `${outputPath}.tmp.html`
  writeFileSync(
    tempHtml,
    `<!DOCTYPE html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:#0b0b12;overflow:hidden;}</style></head><body>${svg}</body></html>`,
    'utf8',
  )
  try {
    await captureWithChromeCdp({
      url: `file://${encodeURI(tempHtml)}`,
      outputPath,
      width: 1200,
      height: 720,
      waitMs: 150,
    })
  } finally {
    try { rmSync(tempHtml, { force: true }) } catch {}
  }

  return {
    path: outputPath,
    width: 1200,
    height: 720,
    tip: 'Call read_image on path to inspect chart.',
  }
}

/* ── Tool Registration for DSH Agents ────────────────────────────────────── */

export interface EnsureVisualToolsOptions {
  getModelRole: () => AgentModelRole
  isCasualSession: () => boolean
  getWorkspaceCwd: () => string | undefined
}

export function ensureVisualToolsOnAgent(
  tools: ScopedToolRegistryLike | undefined,
  opts: EnsureVisualToolsOptions,
): { added: boolean; dispose: () => void } {
  if (!tools?.register) return { added: false, dispose: () => {} }
  const existingNames = new Set((tools.definitions?.() ?? []).map((t) => t.name))
  const disposers: Array<() => void> = []

  const assertWorkspaceAccess = (toolName: string): string => {
    const role = opts.getModelRole()
    if (role === 'gemma4' || opts.isCasualSession()) {
      throw new Error(`${toolName} is disabled for Assistant (Gemma) and No Workspace sessions.`)
    }
    const cwd = opts.getWorkspaceCwd()
    if (!cwd) throw new Error(`${toolName} requires an active project workspace.`)
    return cwd
  }

  const textOutput = {
    schema: {
      type: 'object',
      additionalProperties: false,
      required: ['text'],
      properties: { text: { type: 'string' } },
    },
    render: (_args: unknown, value: { text: string }) => [{ type: 'text', text: value.text }],
  }

  if (!existingNames.has('visual_check')) {
    disposers.push(
      tools.register({
        name: 'visual_check',
        description:
          'Captures a high-DPI PNG screenshot of a local dev server URL (http://localhost or http://127.0.0.1 only) or workspace HTML file using headless Chrome CDP, collecting console errors. Call read_image on the returned path to visually inspect the render.',
        parameters: {
          type: 'object',
          additionalProperties: false,
          properties: {
            url: { type: 'string', description: 'Localhost URL (http://127.0.0.1:... or http://localhost:...).' },
            file_path: { type: 'string', description: 'Workspace-relative or absolute HTML file path inside workspace.' },
            viewport_width: { type: 'integer', description: 'Viewport width in pixels (default 1280).' },
            viewport_height: { type: 'integer', description: 'Viewport height in pixels (default 800).' },
            wait_selector: { type: 'string', description: 'Optional CSS selector to wait for before capture.' },
            wait_ms: { type: 'integer', description: 'Additional settle delay in ms (default 600, max 15000).' },
            full_page: { type: 'boolean', description: 'Capture full scrollable page (default false).' },
            output_path: { type: 'string', description: 'Optional PNG output path inside workspace.' },
          },
        },
        output: textOutput,
        async execute(args: VisualCheckArgs) {
          const ws = assertWorkspaceAccess('visual_check')
          const res = await runVisualCheck(args, ws)
          return { text: JSON.stringify(res, null, 2) }
        },
      }),
    )
  }

  if (!existingNames.has('record_rollout')) {
    disposers.push(
      tools.register({
        name: 'record_rollout',
        description:
          'Runs a simulation/RL rollout command (exporting HARNESS_ROLLOUT_DIR & HARNESS_ROLLOUT_MP4), probes the generated .mp4, builds a timestamped 2x3 PNG contact sheet via ffmpeg, and parses stdout numeric/JSON telemetry so you can inspect frames via read_image and send the .mp4 via discord_send.',
        parameters: {
          type: 'object',
          additionalProperties: false,
          required: ['command'],
          properties: {
            command: { type: 'string', description: 'Shell command (bash -lc) that records a rollout .mp4.' },
            cwd: { type: 'string', description: 'Working directory inside workspace.' },
            output_mp4: { type: 'string', description: 'Optional explicit .mp4 path inside workspace.' },
            contact_sheet_path: { type: 'string', description: 'Optional contact sheet PNG output path.' },
            timeout_min: { type: 'integer', minimum: 1, maximum: 60, description: 'Timeout in minutes (default 10).' },
            frames: { type: 'integer', minimum: 2, maximum: 12, description: 'Contact sheet frame count (default 6 -> 2x3).' },
            label_prefix: { type: 'string', description: 'Optional label prefix drawn on each frame.' },
          },
        },
        output: textOutput,
        async execute(args: RecordRolloutArgs, exec?: { signal?: AbortSignal }) {
          const ws = assertWorkspaceAccess('record_rollout')
          const res = await runRecordRollout(args, ws, exec?.signal)
          return { text: JSON.stringify(res, null, 2) }
        },
      }),
    )
  }

  if (!existingNames.has('render_plot_preview')) {
    disposers.push(
      tools.register({
        name: 'render_plot_preview',
        description:
          'Renders a crisp dark-theme chart PNG from either a CSV/JSON data file (zero Python needed) or a Python plotting script (using HARNESS_PLOT_OUT & MPLBACKEND=Agg). Call read_image on the returned PNG path to inspect curves visually.',
        parameters: {
          type: 'object',
          additionalProperties: false,
          properties: {
            script_path: { type: 'string', description: 'Mode A: Python plotting script inside workspace.' },
            data_path: { type: 'string', description: 'Mode B: CSV or JSON data file inside workspace.' },
            plot_type: { type: 'string', enum: ['line', 'scatter', 'bar'], description: 'Chart type for Mode B (default line).' },
            title: { type: 'string', description: 'Chart title.' },
            x_col: { type: 'string', description: 'X-axis column name (Mode B).' },
            y_cols: { type: 'array', items: { type: 'string' }, description: 'Y-axis column names (Mode B).' },
            output_path: { type: 'string', description: 'Optional PNG output path inside workspace.' },
            cwd: { type: 'string', description: 'Optional working directory inside workspace.' },
          },
        },
        output: textOutput,
        async execute(args: RenderPlotPreviewArgs) {
          const ws = assertWorkspaceAccess('render_plot_preview')
          const res = await runRenderPlotPreview(args, ws)
          return { text: JSON.stringify(res, null, 2) }
        },
      }),
    )
  }

  return {
    added: disposers.length > 0,
    dispose: () => {
      for (const d of disposers) {
        try { d() } catch {}
      }
    },
  }
}
