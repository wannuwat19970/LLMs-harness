/**
 * Zero-dependency Headless Chrome DevTools Protocol Screenshot Client (Phase 3B-4, §7.3).
 *
 * Drives `/usr/bin/google-chrome-stable` directly over Node 26 native `WebSocket`
 * (zero Playwright / Puppeteer dependency). Always cleans up Chrome (`SIGKILL`) and
 * temporary `--user-data-dir` profile directories in `finally`.
 */
import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

const DEFAULT_CHROME_BIN = '/usr/bin/google-chrome-stable'

export interface CaptureCdpOptions {
  url: string
  outputPath: string
  width?: number
  height?: number
  waitSelector?: string
  waitMs?: number
  fullPage?: boolean
  timeoutMs?: number
  chromeBin?: string
}

export interface CaptureCdpResult {
  path: string
  width: number
  height: number
  consoleErrors: string[]
}

function waitForDebugPort(child: ChildProcess, timeoutMs: number): Promise<number> {
  return new Promise((resolvePromise, rejectPromise) => {
    let settled = false
    let buf = ''
    const finish = (err: Error | null, port?: number) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (err) rejectPromise(err)
      else resolvePromise(port!)
    }

    const timer = setTimeout(() => {
      finish(new Error(`Headless Chrome did not open DevTools port within ${timeoutMs}ms`))
    }, timeoutMs)

    const onChunk = (chunk: Uint8Array | string) => {
      buf += typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8')
      const m = buf.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//)
      if (m?.[1]) {
        finish(null, Number(m[1]))
      }
    }

    child.stderr?.on('data', onChunk)
    child.stdout?.on('data', onChunk)
    child.once('error', (err: Error) => finish(err))
    child.once('exit', (code: number | null) => {
      finish(new Error(`Headless Chrome exited early (code=${String(code)}): ${buf.slice(-240)}`))
    })
  })
}

async function resolvePageWsUrl(port: number): Promise<string> {
  const listRes = await fetch(`http://127.0.0.1:${port}/json/list`, {
    signal: AbortSignal.timeout(5000),
  })
  if (listRes.ok) {
    const targets = (await listRes.json()) as Array<{
      type?: string
      webSocketDebuggerUrl?: string
    }>
    const page = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl)
    if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl
  }
  const newRes = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, {
    method: 'PUT',
    signal: AbortSignal.timeout(5000),
  })
  if (newRes.ok) {
    const created = (await newRes.json()) as { webSocketDebuggerUrl?: string }
    if (created?.webSocketDebuggerUrl) return created.webSocketDebuggerUrl
  }
  throw new Error('Could not find a Chrome DevTools page target.')
}

export async function captureWithChromeCdp(opts: CaptureCdpOptions): Promise<CaptureCdpResult> {
  const chromeBin = opts.chromeBin ?? DEFAULT_CHROME_BIN
  if (!existsSync(chromeBin)) {
    throw new Error(`Headless Chrome binary not found at ${chromeBin}`)
  }

  const width = Math.max(320, Math.min(3840, Math.round(opts.width ?? 1280)))
  const height = Math.max(240, Math.min(2160, Math.round(opts.height ?? 800)))
  const waitMs = Math.max(0, Math.min(15_000, Math.round(opts.waitMs ?? 500)))
  const timeoutMs = Math.max(2000, Math.min(60_000, Math.round(opts.timeoutMs ?? 20_000)))
  const tmpProfileDir = mkdtempSync(join(tmpdir(), 'lh-cdp-profile-'))

  let child: ChildProcess | null = null
  let ws: WebSocket | null = null

  try {
    child = spawn(
      chromeBin,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--disable-dev-shm-usage',
        '--disable-extensions',
        '--disable-background-networking',
        '--remote-debugging-port=0',
        `--user-data-dir=${tmpProfileDir}`,
        'about:blank',
      ],
      { stdio: ['ignore', 'pipe', 'pipe'] },
    )

    const port = await waitForDebugPort(child, 10_000)
    const pageWsUrl = await resolvePageWsUrl(port)

    const consoleErrors: string[] = []
    let nextId = 1
    const pending = new Map<
      number,
      { resolve: (val: any) => void; reject: (err: Error) => void }
    >()
    const eventListeners = new Map<string, Array<(params: any) => void>>()

    ws = new WebSocket(pageWsUrl)
    await new Promise<void>((resolveOpen, rejectOpen) => {
      const openTimer = setTimeout(() => rejectOpen(new Error('CDP WebSocket open timeout')), 5000)
      ws!.addEventListener('open', () => {
        clearTimeout(openTimer)
        resolveOpen()
      })
      ws!.addEventListener('error', () => {
        clearTimeout(openTimer)
        rejectOpen(new Error('CDP WebSocket connection failed'))
      })
    })

    ws.addEventListener('message', (ev: MessageEvent) => {
      let msg: { id?: number; method?: string; params?: any; result?: any; error?: { message?: string } }
      try {
        msg = JSON.parse(String(ev.data))
      } catch {
        return
      }
      if (typeof msg.id === 'number') {
        const entry = pending.get(msg.id)
        if (entry) {
          pending.delete(msg.id)
          if (msg.error) {
            entry.reject(new Error(msg.error.message || 'CDP command error'))
          } else {
            entry.resolve(msg.result ?? {})
          }
        }
        return
      }
      if (typeof msg.method === 'string') {
        if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
          const text = Array.isArray(msg.params.args)
            ? msg.params.args
                .map((a: any) => a?.value ?? a?.description ?? '')
                .filter(Boolean)
                .join(' ')
            : 'console.error'
          if (text) consoleErrors.push(text.slice(0, 300))
        } else if (msg.method === 'Runtime.exceptionThrown') {
          const ex = msg.params?.exceptionDetails
          const desc =
            ex?.exception?.description ||
            ex?.text ||
            'Uncaught exception'
          consoleErrors.push(String(desc).slice(0, 300))
        }
        for (const fn of eventListeners.get(msg.method) ?? []) {
          try { fn(msg.params) } catch {}
        }
      }
    })

    const send = (method: string, params?: Record<string, unknown>): Promise<any> => {
      const id = nextId++
      return new Promise((resolveCmd, rejectCmd) => {
        const cmdTimer = setTimeout(() => {
          pending.delete(id)
          rejectCmd(new Error(`CDP ${method} timed out`))
        }, timeoutMs)
        pending.set(id, {
          resolve: (val) => {
            clearTimeout(cmdTimer)
            resolveCmd(val)
          },
          reject: (err) => {
            clearTimeout(cmdTimer)
            rejectCmd(err)
          },
        })
        ws!.send(JSON.stringify({ id, method, ...(params ? { params } : {}) }))
      })
    }

    const onceEvent = (method: string, maxWaitMs: number): Promise<void> =>
      new Promise((resolveEv) => {
        let done = false
        const finish = () => {
          if (done) return
          done = true
          clearTimeout(t)
          const arr = eventListeners.get(method)
          if (arr) {
            const idx = arr.indexOf(handler)
            if (idx >= 0) arr.splice(idx, 1)
          }
          resolveEv()
        }
        const handler = () => finish()
        const arr = eventListeners.get(method) ?? []
        arr.push(handler)
        eventListeners.set(method, arr)
        const t = setTimeout(finish, maxWaitMs)
      })

    await send('Page.enable')
    await send('Runtime.enable')
    await send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 2,
      mobile: false,
    })

    const loadFired = onceEvent('Page.loadEventFired', timeoutMs)
    await send('Page.navigate', { url: opts.url })
    await loadFired

    if (opts.waitSelector?.trim()) {
      const selExpr = `Boolean(document.querySelector(${JSON.stringify(opts.waitSelector.trim())}))`
      const selDeadline = Date.now() + Math.min(10_000, timeoutMs)
      while (Date.now() < selDeadline) {
        const evalRes = await send('Runtime.evaluate', {
          expression: selExpr,
          returnByValue: true,
        })
        if (evalRes?.result?.value === true) break
        await new Promise((r) => setTimeout(r, 150))
      }
    }

    if (waitMs > 0) {
      await new Promise((r) => setTimeout(r, waitMs))
    }

    const shot = await send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: Boolean(opts.fullPage),
    })
    if (typeof shot?.data !== 'string' || !shot.data) {
      throw new Error('Chrome CDP returned empty screenshot data.')
    }

    mkdirSync(dirname(opts.outputPath), { recursive: true })
    writeFileSync(opts.outputPath, Buffer.from(shot.data, 'base64'))

    return {
      path: opts.outputPath,
      width,
      height,
      consoleErrors,
    }
  } finally {
    if (ws) {
      try { ws.close() } catch {}
    }
    if (child && child.exitCode === null) {
      try { child.kill('SIGKILL') } catch {}
    }
    try {
      rmSync(tmpProfileDir, { recursive: true, force: true })
    } catch {}
  }
}
