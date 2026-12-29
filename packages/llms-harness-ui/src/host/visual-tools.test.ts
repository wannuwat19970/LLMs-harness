import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  buildDarkThemeChartSvg,
  ensureVisualToolsOnAgent,
  parseRolloutTelemetry,
  runRecordRollout,
  runRenderPlotPreview,
  runVisualCheck,
  validateLocalhostUrl,
} from './visual-tools.ts'

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

function assertIsRealPng(filePath: string): void {
  assert.ok(existsSync(filePath), `Expected PNG file to exist: ${filePath}`)
  const bytes = readFileSync(filePath)
  assert.ok(bytes.byteLength > 200, `PNG unexpectedly small (${bytes.byteLength} bytes)`)
  assert.deepEqual(bytes.subarray(0, 8), PNG_MAGIC, 'File does not start with PNG magic header')
}

describe('visual_check localhost allowlist & real Chrome CDP capture (§7.3 & §7.4)', () => {
  it('allows http://localhost and http://127.0.0.1 and blocks external SSRF URLs', () => {
    assert.equal(validateLocalhostUrl('http://127.0.0.1:3080/dashboard'), 'http://127.0.0.1:3080/dashboard')
    assert.equal(validateLocalhostUrl('http://localhost:5173/'), 'http://localhost:5173/')

    assert.throws(() => validateLocalhostUrl('https://example.com'), /only allows http:\/\/localhost/)
    assert.throws(() => validateLocalhostUrl('http://example.com:8080'), /blocks external host/)
    assert.throws(() => validateLocalhostUrl('http://192.168.1.5:3000'), /blocks external host/)
    assert.throws(() => validateLocalhostUrl('file:///etc/passwd'), /only allows http:\/\/localhost/)
  })

  it('captures a real PNG screenshot and collects console errors via headless Chrome CDP', async () => {
    const ws = mkdtempSync(join(tmpdir(), 'lh-vis-cdp-'))
    try {
      const htmlPath = join(ws, 'page.html')
      writeFileSync(
        htmlPath,
        `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><style>body{background:#060608;color:#8b5cf6;font-family:sans-serif;padding:40px;}</style></head>
<body>
  <h1 id="ready">LLMs Harness Visual Check</h1>
  <script>console.error('synthetic-check-error');</script>
</body>
</html>`,
        'utf8',
      )

      const res = await runVisualCheck(
        {
          file_path: 'page.html',
          viewport_width: 640,
          viewport_height: 400,
          wait_selector: '#ready',
          wait_ms: 150,
          output_path: '.harness-visual/out.png',
        },
        ws,
      )
      assertIsRealPng(res.path)
      assert.equal(res.width, 640)
      assert.equal(res.height, 400)
      assert.ok(
        res.consoleErrors.some((e) => e.includes('synthetic-check-error')),
        `Expected captured console error, got: ${JSON.stringify(res.consoleErrors)}`,
      )
    } finally {
      rmSync(ws, { recursive: true, force: true })
    }
  })

  it('rejects file_path escaping workspace root', async () => {
    const ws = mkdtempSync(join(tmpdir(), 'lh-vis-esc-'))
    try {
      await assert.rejects(
        () => runVisualCheck({ file_path: '../outside.html' }, ws),
        /escapes the active workspace/,
      )
    } finally {
      rmSync(ws, { recursive: true, force: true })
    }
  })
})

describe('record_rollout synthetic ffmpeg mp4 -> 2x3 contact sheet & telemetry (§7.4)', () => {
  it('parses key=value and JSON telemetry lines cleanly', () => {
    const parsed = parseRolloutTelemetry(
      'step=500 reward=128.4 collisions=0\n{"success":true,"distance":4.25}\n',
    )
    assert.equal(parsed.reward, 128.4)
    assert.equal(parsed.collisions, 0)
    assert.equal(parsed.success, true)
    assert.equal(parsed.distance, 4.25)
  })

  it('runs a synthetic ffmpeg testsrc rollout, probes duration, and builds a real 2x3 contact sheet PNG', async () => {
    const ws = mkdtempSync(join(tmpdir(), 'lh-rollout-'))
    try {
      const cmd =
        '/usr/bin/ffmpeg -y -f lavfi -i testsrc=duration=2:size=320x240:rate=15 -pix_fmt yuv420p "$HARNESS_ROLLOUT_MP4" -loglevel error && echo "reward=87.5 collisions=1 height=1.2"'
      const res = await runRecordRollout(
        {
          command: cmd,
          frames: 6,
          label_prefix: 'EP1',
        },
        ws,
      )
      assert.ok(existsSync(res.mp4Path))
      assertIsRealPng(res.contactSheetPath)
      assert.ok(res.durationSec >= 1.5 && res.durationSec <= 3.0)
      assert.equal(res.telemetry.reward, 87.5)
      assert.equal(res.telemetry.collisions, 1)
      assert.equal(res.telemetry.height, 1.2)
    } finally {
      rmSync(ws, { recursive: true, force: true })
    }
  })
})

describe('render_plot_preview Mode B (CSV/JSON -> SVG -> Chrome CDP PNG) & role lock (§7.4)', () => {
  it('generates dark-theme SVG markup with series stats from structured rows', () => {
    const svg = buildDarkThemeChartSvg({
      title: 'PPO Learning Curve',
      rows: [
        { step: 0, reward: -10, loss: 0.9 },
        { step: 100, reward: 25, loss: 0.3 },
        { step: 200, reward: 64, loss: 0.1 },
      ],
    })
    assert.match(svg, /<svg /)
    assert.match(svg, /PPO Learning Curve/)
    assert.match(svg, /reward/)
    assert.match(svg, /loss/)
  })

  it('renders a CSV file end-to-end into a real PNG chart via Chrome CDP without Python', async () => {
    const ws = mkdtempSync(join(tmpdir(), 'lh-plot-'))
    try {
      const csvPath = join(ws, 'metrics.csv')
      writeFileSync(
        csvPath,
        'step,loss,reward\n0,1.25,-5.0\n100,0.62,12.5\n200,0.28,44.0\n300,0.11,78.2\n',
        'utf8',
      )
      const res = await runRenderPlotPreview(
        {
          data_path: 'metrics.csv',
          title: 'Training Metrics',
          output_path: '.harness-visual/curve.png',
        },
        ws,
      )
      assertIsRealPng(res.path)
      assert.equal(res.width, 1200)
      assert.equal(res.height, 720)
      assert.equal(existsSync(`${res.path}.tmp.html`), false, 'Temp HTML wrapper must be cleaned up')
    } finally {
      rmSync(ws, { recursive: true, force: true })
    }
  })

  it('blocks visual tools on Assistant (Gemma) and No Workspace sessions at runtime', async () => {
    const registered = new Map<string, any>()
    const res = ensureVisualToolsOnAgent(
      {
        definitions: () => [],
        register: (def) => {
          registered.set(String(def.name), def)
          return () => {}
        },
      },
      {
        getModelRole: () => 'gemma4',
        isCasualSession: () => false,
        getWorkspaceCwd: () => '/tmp',
      },
    )
    assert.equal(res.added, true)
    assert.deepEqual(
      Array.from(registered.keys()).sort(),
      ['record_rollout', 'render_plot_preview', 'visual_check'],
    )
    for (const tool of registered.values()) {
      await assert.rejects(() => tool.execute({}), /disabled for Assistant/)
    }
  })
})

describe('render_plot_preview JSON Mode B & Python Mode A (§7.4)', () => {
  it('renders column-oriented JSON bar chart via Mode B Chrome CDP', async () => {
    const ws = mkdtempSync(join(tmpdir(), 'lh-plot-json-'))
    try {
      writeFileSync(
        join(ws, 'bars.json'),
        JSON.stringify({ epoch: [1, 2, 3, 4], acc: [0.55, 0.72, 0.84, 0.91] }),
        'utf8',
      )
      const res = await runRenderPlotPreview(
        {
          data_path: 'bars.json',
          plot_type: 'bar',
          title: 'Accuracy per Epoch',
          output_path: '.harness-visual/bars.png',
        },
        ws,
      )
      assertIsRealPng(res.path)
    } finally {
      rmSync(ws, { recursive: true, force: true })
    }
  })

  it('runs Mode A script_path with MPLBACKEND=Agg and HARNESS_PLOT_OUT env vars', async () => {
    const ws = mkdtempSync(join(tmpdir(), 'lh-plot-py-'))
    try {
      writeFileSync(
        join(ws, 'make_png.py'),
        [
          'import os, struct, zlib',
          'assert os.environ.get("MPLBACKEND") == "Agg"',
          'out = os.environ["HARNESS_PLOT_OUT"]',
          'def chunk(t, d): return struct.pack("!I", len(d)) + t + d + struct.pack("!I", zlib.crc32(t + d) & 0xffffffff)',
          'ihdr = struct.pack("!IIBBBBB", 4, 4, 8, 2, 0, 0, 0)',
          'raw = b"".join(b"\\x00" + b"\\x8b\\x5c\\xf6" * 4 for _ in range(4))',
          'png = b"\\x89PNG\\r\\n\\x1a\\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b"") + b"0" * 200',
          'open(out, "wb").write(png)',
        ].join('\n'),
        'utf8',
      )
      // Exercise .venv/bin/python priority discovery deterministically offline
      mkdirSync(join(ws, '.venv', 'bin'), { recursive: true })
      symlinkSync('/usr/bin/python3', join(ws, '.venv', 'bin', 'python'))
      const res = await runRenderPlotPreview(
        {
          script_path: 'make_png.py',
          output_path: '.harness-visual/py-out.png',
        },
        ws,
      )
      assertIsRealPng(res.path)
    } finally {
      rmSync(ws, { recursive: true, force: true })
    }
  })
})
