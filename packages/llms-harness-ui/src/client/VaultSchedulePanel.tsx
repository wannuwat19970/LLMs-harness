/**
 * Self-Contained Local Vault, 3D Constellation View, Read-Only Library Browser,
 * Today / Schedule, Auto-Approved Memory (CAG), and Git Activity Panel (Phase 3 M2.1).
 *
 * Tabs (in order):
 * 1. Constellation — Default full-bleed 100% 3D star-web view with floating HUD & slide-over preview
 * 2. Notes         — Strictly read-only Shared Library ("Markdown = Book") browser + local 3D graph
 * 3. Today         — Missed reminders banner, Overdue, Today timeline, Next 7 days, Quick add,
 *                    systemd background timer & Discord webhook controls (untouched in M2.1)
 * 4. Memory        — Read-only Core Profile (`profile/core.md`) viewer + 300-token meter,
 *                    Auto-Approved governance banner, and Shared Memory books
 * 5. Activity      — Git commit feed with author/folder filters, expandable diffs, and 1-click Undo
 */
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { BrainOutlineIcon } from './BrainIcon.tsx'
import { ModelPixelIcon } from './PixelIcons.tsx'
import { activeThemeStore } from './model-config-store.ts'
import {
  constellationModalOpenStore,
  fetchHarnessJson,
  getHarnessBasePrefix,
  keepAwakeStore,
  useEngineState,
  useGpuJob,
  useHostConfigs,
  useKeepAwake,
  useTelemetry,
  vaultChangedPathsStore,
  vaultNavigationStore,
  vaultSyncVersionStore,
  type VaultNavTab,
} from './engine-client.ts'
import type {
  ConstellationController,
  ConstellationGraphData,
  ConstellationMountOptions,
  ConstellationNode,
} from '../constellation/index.ts'

type VaultPanelTab = VaultNavTab

type VaultFolderName = 'Core' | 'Atlas' | 'Notes' | 'Projects' | 'Daily'

const ALL_VAULT_FOLDERS: readonly VaultFolderName[] = [
  'Core',
  'Atlas',
  'Notes',
  'Projects',
  'Daily',
]

const FOLDER_STAR_COLORS: Record<string, string> = {
  Core: '#fde6b4',
  Atlas: '#fbbf24',
  Notes: '#60a5fa',
  Projects: '#38bdf8',
  Daily: '#818cf8',
}

interface ClientScheduleItem {
  id: string
  title: string
  notes: string | null
  category: 'work' | 'coding' | 'personal' | 'reminder'
  allDay: boolean
  dueAt: string
  repeat: 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly'
  remindBeforeMin: number
  channels: Array<'desktop' | 'discord'>
  nextFireAt: string | null
  status: 'open' | 'done' | 'cancelled'
  createdBy: string
  updatedAt: string
}

interface ClientMissedEvent {
  id: string
  itemId: string
  title: string
  category: string
  occurrenceAt: string
  firedAt: string
}

interface ClientTimerStatus {
  installed: boolean
  active: boolean
  enabled: boolean
  statusText: 'Active' | 'Not installed' | 'Inactive' | 'Error'
  detail?: string
}

interface ClientNotifyConfig {
  version: 1
  desktop: boolean
  discordConfigured: boolean
  remindersToDiscord?: boolean
  channelLabel?: string
  discordWebhookMasked: string | null
  defaultChannels: Array<'desktop' | 'discord'>
}

interface ClientVaultNoteMeta {
  path: string
  id: string
  title: string
  folder: VaultFolderName
  type: string
  tags: string[]
  aliases: string[]
  author: string
  trust: 'user' | 'model' | 'external'
  created: string
  updated: string
  wordCount: number
}

interface ClientVaultNoteDetail extends ClientVaultNoteMeta {
  body: string
  links: Array<{ raw: string; resolvedPath: string | null; title: string }>
  backlinks: Array<{ path: string; title: string; folder: VaultFolderName }>
}

interface ClientVaultTree {
  folders: Array<{ folder: VaultFolderName; count: number }>
  notes: ClientVaultNoteMeta[]
  proposalsCount: number
  ftsDegraded: boolean
}

interface ClientSearchHit {
  path: string
  title: string
  folder: VaultFolderName
  type: string
  tags: string[]
  aliases: string[]
  updated: string
  author: string
  trust: 'user' | 'model' | 'external'
  snippet: string
}

interface ClientProposalItem {
  id: string
  path: string
  target: string
  op: 'add' | 'replace' | 'remove'
  author: string
  sourceSession?: string
  created: string
  title: string
  proposedLine: string
  replacesLine?: string
  reason: string
}

interface ClientLibraryToc {
  text: string
  count: number
  totalEligible: number
  tokens: number
}

interface ClientActivityItem {
  hash: string
  shortHash: string
  date: string
  subject: string
  author: string
  op: string
  paths: string[]
  sessionId: string | null
}

/* ── Lazy script loader for `/harness/assets/constellation.js` (§10.7) ─────── */

interface ConstellationGlobal {
  mount: (
    container: HTMLElement,
    data: ConstellationGraphData,
    opts: ConstellationMountOptions,
  ) => ConstellationController
}

let constellationLoadPromise: Promise<ConstellationGlobal> | null = null

function loadConstellationBundle(): Promise<ConstellationGlobal> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Window unavailable'))
  }
  const existing = (window as unknown as { __LH_CONSTELLATION__?: ConstellationGlobal })
    .__LH_CONSTELLATION__
  if (existing && typeof existing.mount === 'function') {
    return Promise.resolve(existing)
  }
  if (constellationLoadPromise) return constellationLoadPromise

  constellationLoadPromise = new Promise<ConstellationGlobal>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = `${getHarnessBasePrefix()}/assets/constellation.js`
    script.async = true
    script.onload = () => {
      const loaded = (window as unknown as { __LH_CONSTELLATION__?: ConstellationGlobal })
        .__LH_CONSTELLATION__
      if (loaded && typeof loaded.mount === 'function') {
        resolve(loaded)
      } else {
        constellationLoadPromise = null
        reject(new Error('Constellation bundle loaded without __LH_CONSTELLATION__.mount'))
      }
    }
    script.onerror = () => {
      constellationLoadPromise = null
      script.remove()
      reject(new Error('Failed to load /harness/assets/constellation.js'))
    }
    document.head.appendChild(script)
  })
  return constellationLoadPromise
}

function estimateTokensClient(body: string): number {
  const withoutH1 = body.replace(/^\s*#\s+[^\n]+\n*/, '').trim()
  if (!withoutH1) return 0
  return Math.ceil(withoutH1.length / 3.6)
}

function openDiscordSettingsDialog() {
  if (typeof document === 'undefined') return
  const trigger =
    document.querySelector<HTMLButtonElement>('button[aria-label*="Settings" i], button[title*="Settings" i]') ??
    Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim().toLowerCase() === 'settings',
    )
  trigger?.click()
  const clickDiscordTab = (attempt: number) => {
    const tabBtn = Array.from(
      document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button, [role="tablist"] button, nav button'),
    ).find((b) => b.textContent?.trim() === 'Discord')
    if (tabBtn) {
      tabBtn.click()
      return
    }
    if (attempt < 10) {
      setTimeout(() => clickDiscordTab(attempt + 1), 60)
    }
  }
  setTimeout(() => clickDiscordTab(0), 80)
}

function AuthorBadge({ author }: { author: string }) {
  const hostConfigs = useHostConfigs()
  const lower = (author || 'user').toLowerCase()
  const isGemma = lower.includes('gemma')
  const isQwen4 = lower.includes('qwen4') || lower.includes('qwen3.6')
  const isQwen38 = lower.includes('qwen3.8')
  const modelName = isGemma
    ? hostConfigs.configs['m/2']?.displayName || 'Gemma4-26B-A4B'
    : isQwen4
      ? hostConfigs.configs['m/1']?.displayName || 'Qwen4-35B-A3B'
      : isQwen38
        ? hostConfigs.configs['m/3']?.displayName || 'Qwen3.8-27B'
        : null

  return (
    <span className="lh-vault-author-badge">
      {modelName && <ModelPixelIcon name={modelName} size={14} />}
      <span>{author || 'user'}</span>
    </span>
  )
}

/**
 * Read-Only Markdown + `[[Wiki-Link]]` Renderer for Notes, Memory, and Constellation preview.
 * Resolved links navigate cleanly; unresolved links render dimmed with a tooltip (never clickable to create).
 */
function VaultMarkdownRenderer({
  markdown,
  links,
  onOpenNote,
}: {
  markdown: string
  links?: Array<{ raw: string; resolvedPath: string | null; title: string }>
  onOpenNote?: (path: string) => void
}) {
  const linkLookup = useMemo(() => {
    const map = new Map<string, string | null>()
    for (const l of links ?? []) {
      map.set(l.raw.trim().toLowerCase(), l.resolvedPath)
    }
    return map
  }, [links])

  const renderInline = (text: string, keyPrefix: string) => {
    const tokenRe = /(\[\[[^\[\]\n]+\]\]|`[^`\n]+`|\*\*[^*\n]+\*\*)/g
    const parts: React.ReactNode[] = []
    let lastIdx = 0
    let m: RegExpExecArray | null
    let subIdx = 0

    while ((m = tokenRe.exec(text)) !== null) {
      if (m.index > lastIdx) {
        parts.push(text.slice(lastIdx, m.index))
      }
      const tok = m[0]
      if (tok.startsWith('[[') && tok.endsWith(']]')) {
        const inner = tok.slice(2, -2).trim()
        const [beforePipe, alias] = inner.split('|').map((s) => s.trim())
        const targetRaw = (beforePipe || '').split('#')[0].trim()
        const display = alias || beforePipe || inner
        const resolved = linkLookup.get(targetRaw.toLowerCase()) ?? null

        if (resolved && onOpenNote) {
          parts.push(
            <button
              key={`${keyPrefix}-wl-${subIdx++}`}
              type="button"
              className="lh-wikilink lh-wikilink-resolved"
              onClick={() => onOpenNote(resolved)}
              title={`Open ${resolved}`}
            >
              [[{display}]]
            </button>,
          )
        } else {
          parts.push(
            <span
              key={`${keyPrefix}-wl-${subIdx++}`}
              className="lh-wikilink lh-wikilink-unresolved"
              title="Not created yet (unresolved link)"
            >
              [[{display}]]
            </span>,
          )
        }
      } else if (tok.startsWith('`') && tok.endsWith('`')) {
        parts.push(
          <code key={`${keyPrefix}-code-${subIdx++}`} className="lh-md-inline-code">
            {tok.slice(1, -1)}
          </code>,
        )
      } else if (tok.startsWith('**') && tok.endsWith('**')) {
        parts.push(<strong key={`${keyPrefix}-b-${subIdx++}`}>{tok.slice(2, -2)}</strong>)
      }
      lastIdx = m.index + tok.length
    }
    if (lastIdx < text.length) {
      parts.push(text.slice(lastIdx))
    }
    return parts
  }

  const blocks = useMemo(() => {
    const lines = markdown.replace(/\r\n/g, '\n').split('\n')
    const out: React.ReactNode[] = []
    let i = 0
    while (i < lines.length) {
      const line = lines[i]
      if (line.trim().startsWith('```')) {
        const codeLines: string[] = []
        i += 1
        while (i < lines.length && !lines[i].trim().startsWith('```')) {
          codeLines.push(lines[i])
          i += 1
        }
        i += 1
        out.push(
          <pre key={`pre-${i}`} className="lh-md-pre">
            <code>{codeLines.join('\n')}</code>
          </pre>,
        )
        continue
      }

      const hMatch = /^(#{1,4})\s+(.+?)\s*$/.exec(line)
      if (hMatch) {
        const level = hMatch[1].length
        const content = renderInline(hMatch[2], `h-${i}`)
        if (level === 1) out.push(<h2 key={`h1-${i}`} className="lh-md-h1">{content}</h2>)
        else if (level === 2) out.push(<h3 key={`h2-${i}`} className="lh-md-h2">{content}</h3>)
        else out.push(<h4 key={`h3-${i}`} className="lh-md-h3">{content}</h4>)
        i += 1
        continue
      }

      if (/^\s*[-*]\s+/.test(line)) {
        const items: React.ReactNode[] = []
        while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
          const itemText = lines[i].replace(/^\s*[-*]\s+/, '')
          items.push(<li key={`li-${i}`}>{renderInline(itemText, `li-${i}`)}</li>)
          i += 1
        }
        out.push(
          <ul key={`ul-${i}`} className="lh-md-ul">
            {items}
          </ul>,
        )
        continue
      }

      if (!line.trim()) {
        i += 1
        continue
      }

      out.push(
        <p key={`p-${i}`} className="lh-md-p">
          {renderInline(line, `p-${i}`)}
        </p>,
      )
      i += 1
    }
    return out
  }, [markdown, linkLookup])

  return <div className="lh-md-body">{blocks}</div>
}

/**
 * Mini Local 3D Constellation Graph for the Notes tab footer (§10.6).
 * Shows the current note + neighbors up to depth 2 in a 260px canvas,
 * without bloom/dust/nebula, and disposes WebGL when hidden or unmounted.
 */
function MiniLocalConstellationGraph({
  centerPath,
  fullGraph,
  onSelectNote,
}: {
  centerPath: string
  fullGraph: ConstellationGraphData | null
  onSelectNote: (path: string) => void
}) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const controllerRef = useRef<ConstellationController | null>(null)
  const theme = useSyncExternalStore(activeThemeStore.subscribe, activeThemeStore.getSnapshot)
  const accentHex = theme === 'blue' ? '#3B82F6' : '#8B5CF6'

  const localData = useMemo<ConstellationGraphData | null>(() => {
    if (!fullGraph || fullGraph.nodes.length === 0) return null
    const adj = new Map<string, Set<string>>()
    for (const l of fullGraph.links) {
      const s = typeof l.source === 'object' ? l.source.id : l.source
      const t = typeof l.target === 'object' ? l.target.id : l.target
      if (!adj.has(s)) adj.set(s, new Set())
      if (!adj.has(t)) adj.set(t, new Set())
      adj.get(s)!.add(t)
      adj.get(t)!.add(s)
    }

    const keep = new Set<string>([centerPath])
    const depth1 = adj.get(centerPath) ?? new Set<string>()
    for (const d1 of depth1) {
      if (d1.startsWith('ghost:')) continue
      keep.add(d1)
      const depth2 = adj.get(d1) ?? new Set<string>()
      for (const d2 of depth2) {
        if (!d2.startsWith('ghost:')) keep.add(d2)
      }
    }

    const nodes = fullGraph.nodes
      .filter((n) => keep.has(n.id))
      .map((n) => ({
        ...n,
        isCore: n.id === centerPath,
      }))
    const links = fullGraph.links
      .filter((l) => {
        const s = typeof l.source === 'object' ? l.source.id : l.source
        const t = typeof l.target === 'object' ? l.target.id : l.target
        return keep.has(s) && keep.has(t)
      })
      .map((l) => ({
        source: typeof l.source === 'object' ? l.source.id : l.source,
        target: typeof l.target === 'object' ? l.target.id : l.target,
      }))

    return { nodes, links }
  }, [centerPath, fullGraph])

  useEffect(() => {
    const el = containerRef.current
    if (!el || !localData) return
    let cancelled = false

    loadConstellationBundle()
      .then((mod) => {
        if (cancelled || !containerRef.current) return
        if (controllerRef.current) {
          controllerRef.current.update(localData)
          return
        }
        controllerRef.current = mod.mount(containerRef.current, localData, {
          mode: 'mini',
          accentHex,
          showAllLabels: true,
          reducedMotion: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
          onNodeSelect: (node) => {
            if (node && !node.ghost && node.id !== centerPath) {
              onSelectNote(node.id)
            }
          },
          onNodeOpen: (node) => {
            if (node && !node.ghost) {
              onSelectNote(node.id)
            }
          },
        })
      })
      .catch(() => {})

    return () => {
      cancelled = true
    }
  }, [localData, centerPath])

  useEffect(() => {
    controllerRef.current?.setAccent(accentHex)
  }, [accentHex])

  useEffect(() => {
    return () => {
      controllerRef.current?.dispose()
      controllerRef.current = null
    }
  }, [])

  return (
    <div className="lh-mini-graph-wrap">
      <div className="lh-mini-graph-label">
        Local Constellation ({localData?.nodes.length ?? 1}{' '}
        {(localData?.nodes.length ?? 1) === 1 ? 'star' : 'stars'}, depth ≤ 2)
      </div>
      <div ref={containerRef} className="lh-mini-graph-canvas" />
    </div>
  )
}

function formatClockHm(date = new Date()): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

const SCREENSAVER_CORNER_CLASSES = [
  'lh-ss-corner-bl',
  'lh-ss-corner-br',
  'lh-ss-corner-tr',
  'lh-ss-corner-tl',
] as const

interface WakeLockSentinelLike {
  released?: boolean
  release: () => Promise<void>
}

/**
 * Full-Bleed 2D Interactive Canvas Constellation Tab + Full-Screen Screensaver Mode (Phase 3B-1).
 */
function ConstellationTabView({
  tabItems,
  folderCounts,
  onSwitchTab,
  onOpenNoteInLibrary,
}: {
  tabItems: ReadonlyArray<readonly [VaultPanelTab, string]>
  folderCounts: Record<string, number>
  onSwitchTab: (next: VaultPanelTab) => void
  onOpenNoteInLibrary: (path: string) => void
}) {
  const pageRef = useRef<HTMLDivElement | null>(null)
  const topbarRef = useRef<HTMLElement | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const controllerRef = useRef<ConstellationController | null>(null)
  const theme = useSyncExternalStore(activeThemeStore.subscribe, activeThemeStore.getSnapshot)
  const syncVer = useSyncExternalStore(
    vaultSyncVersionStore.subscribe,
    vaultSyncVersionStore.getSnapshot,
  )
  const vaultChanged = useSyncExternalStore(
    vaultChangedPathsStore.subscribe,
    vaultChangedPathsStore.getSnapshot,
  )
  const engineState = useEngineState()
  const telemetry = useTelemetry()
  const keepAwake = useKeepAwake()
  const gpuJob = useGpuJob()
  const hostConfigs = useHostConfigs()
  const accentHex = theme === 'blue' ? '#3B82F6' : '#8B5CF6'

  const [rawGraph, setRawGraph] = useState<ConstellationGraphData | null>(null)
  const [selectedNode, setSelectedNode] = useState<ConstellationNode | null>(null)
  const [selectedDetail, setSelectedDetail] = useState<ClientVaultNoteDetail | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [enabledFolders, setEnabledFolders] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {}
    for (const f of ALL_VAULT_FOLDERS) init[f] = true
    return init
  })
  const [showAllLabels, setShowAllLabels] = useState(true)
  const [showOrphans, setShowOrphans] = useState(true)
  const [showGhosts, setShowGhosts] = useState(true)
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('llms-harness:constellation-reduced-motion')
      if (saved !== null) return saved === 'true'
      return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    } catch {
      return false
    }
  })

  // ── Full-Screen Screensaver & Dual Keep-Awake State ────────────────────────
  const [screensaverActive, setScreensaverActive] = useState(false)
  const [hudVisible, setHudVisible] = useState(true)
  const [cornerIdx, setCornerIdx] = useState(1) // start bottom-right so it never collides with bottom-left HUD
  const [browserWakeLockActive, setBrowserWakeLockActive] = useState(false)
  const [clockText, setClockText] = useState(() => formatClockHm())
  const screensaverActiveRef = useRef(false)
  const usedNativeFullscreenRef = useRef(false)
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null)
  const hudIdleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Keep slide-over top offset synchronized with actual topbar height (handles responsive wrapping cleanly)
  useEffect(() => {
    const bar = topbarRef.current
    const page = pageRef.current
    if (!bar || !page) return
    const syncTopbarHeight = () => {
      page.style.setProperty('--lh-topbar-h', `${Math.ceil(bar.getBoundingClientRect().height)}px`)
    }
    syncTopbarHeight()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(syncTopbarHeight)
    ro.observe(bar)
    return () => ro.disconnect()
  }, [])

  const acquireBrowserWakeLock = useCallback(async () => {
    try {
      const nav = navigator as Navigator & {
        wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> }
      }
      if (!nav.wakeLock?.request) return
      const sentinel = await nav.wakeLock.request('screen')
      wakeLockRef.current = sentinel
      setBrowserWakeLockActive(true)
    } catch {
      setBrowserWakeLockActive(false)
    }
  }, [])

  const releaseBrowserWakeLock = useCallback(async () => {
    const sentinel = wakeLockRef.current
    wakeLockRef.current = null
    setBrowserWakeLockActive(false)
    if (sentinel) {
      try {
        await sentinel.release()
      } catch {}
    }
  }, [])

  const armHudHideTimer = useCallback(() => {
    if (hudIdleTimerRef.current) {
      clearTimeout(hudIdleTimerRef.current)
      hudIdleTimerRef.current = null
    }
    if (!screensaverActiveRef.current) return
    hudIdleTimerRef.current = setTimeout(() => {
      if (screensaverActiveRef.current) {
        setHudVisible(false)
      }
    }, 3000)
  }, [])

  const exitScreensaver = useCallback(() => {
    if (!screensaverActiveRef.current) return
    screensaverActiveRef.current = false
    usedNativeFullscreenRef.current = false
    setScreensaverActive(false)
    setHudVisible(true)
    if (hudIdleTimerRef.current) {
      clearTimeout(hudIdleTimerRef.current)
      hudIdleTimerRef.current = null
    }
    void releaseBrowserWakeLock()
    void fetchHarnessJson<{ ok: boolean; status?: ReturnType<typeof keepAwakeStore.getSnapshot> }>('/keep-awake', {
      method: 'POST',
      body: JSON.stringify({ enabled: false, leaseId: 'screensaver' }),
    })
      .then((res) => {
        if (res?.status) keepAwakeStore.set(res.status)
      })
      .catch(() => {})
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => {})
    }
    controllerRef.current?.setOptions({ screensaver: false })
    setTimeout(() => controllerRef.current?.resize(), 60)
  }, [releaseBrowserWakeLock])

  const enterScreensaver = useCallback(() => {
    if (screensaverActiveRef.current) return
    screensaverActiveRef.current = true
    usedNativeFullscreenRef.current = false
    setScreensaverActive(true)
    setHudVisible(true)
    setClockText(formatClockHm())

    try {
      ;(document.activeElement as HTMLElement | null)?.blur?.()
    } catch {}

    // Fire OS keep-awake & browser Wake Lock immediately (never block behind requestFullscreen!)
    void fetchHarnessJson<{ ok: boolean; status?: ReturnType<typeof keepAwakeStore.getSnapshot> }>('/keep-awake', {
      method: 'POST',
      body: JSON.stringify({
        enabled: true,
        leaseId: 'screensaver',
        reason: 'Constellation Screensaver',
      }),
    })
      .then((res) => {
        if (res?.status) keepAwakeStore.set(res.status)
      })
      .catch(() => {})

    void acquireBrowserWakeLock()

    try {
      const el = pageRef.current
      if (el && typeof el.requestFullscreen === 'function') {
        void Promise.resolve(el.requestFullscreen())
          .then(() => {
            if (screensaverActiveRef.current) usedNativeFullscreenRef.current = true
          })
          .catch(() => {
            usedNativeFullscreenRef.current = false
          })
      }
    } catch {
      usedNativeFullscreenRef.current = false
    }

    controllerRef.current?.setOptions({ screensaver: true })
    setTimeout(() => controllerRef.current?.resize(), 60)
    armHudHideTimer()
  }, [acquireBrowserWakeLock, armHudHideTimer])

  // Screensaver clock (15s), OLED burn-in corner shift (5m), visibilitychange wake-lock, fullscreen exit
  useEffect(() => {
    if (!screensaverActive) return
    armHudHideTimer()
    const clockTimer = setInterval(() => setClockText(formatClockHm()), 15_000)
    const cornerTimer = setInterval(() => setCornerIdx((i) => (i + 1) % 4), 5 * 60_000)

    const onUserActivity = () => {
      setHudVisible(true)
      armHudHideTimer()
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && screensaverActiveRef.current) {
        void acquireBrowserWakeLock()
      }
    }
    const onFullscreenChange = () => {
      if (usedNativeFullscreenRef.current && !document.fullscreenElement && screensaverActiveRef.current) {
        exitScreensaver()
      }
    }

    window.addEventListener('pointermove', onUserActivity, { passive: true })
    window.addEventListener('keydown', onUserActivity)
    document.addEventListener('visibilitychange', onVisibility)
    document.addEventListener('fullscreenchange', onFullscreenChange)

    return () => {
      clearInterval(clockTimer)
      clearInterval(cornerTimer)
      window.removeEventListener('pointermove', onUserActivity)
      window.removeEventListener('keydown', onUserActivity)
      document.removeEventListener('visibilitychange', onVisibility)
      document.removeEventListener('fullscreenchange', onFullscreenChange)
    }
  }, [screensaverActive, acquireBrowserWakeLock, armHudHideTimer, exitScreensaver])

  // Ensure screensaver & keep-awake lease are cleanly released on unmount
  useEffect(() => {
    return () => {
      if (hudIdleTimerRef.current) clearTimeout(hudIdleTimerRef.current)
      if (screensaverActiveRef.current) {
        screensaverActiveRef.current = false
        void releaseBrowserWakeLock()
        void fetchHarnessJson('/keep-awake', {
          method: 'POST',
          body: JSON.stringify({ enabled: false, leaseId: 'screensaver' }),
        }).catch(() => {})
        if (typeof document !== 'undefined' && document.fullscreenElement) {
          void document.exitFullscreen?.().catch(() => {})
        }
      }
    }
  }, [releaseBrowserWakeLock])

  useEffect(() => {
    fetchHarnessJson<ConstellationGraphData>('/vault/graph')
      .then((data) => setRawGraph(data))
      .catch(() => {})
  }, [syncVer])

  // Real-time SSE flare when agents write or update vault notes
  useEffect(() => {
    if (!vaultChanged || !controllerRef.current) return
    for (const p of vaultChanged.paths) {
      controllerRef.current.flareNode(p)
    }
  }, [vaultChanged])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (screensaverActiveRef.current) {
          exitScreensaver()
        } else if (selectedNode) {
          setSelectedNode(null)
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedNode, exitScreensaver])

  useEffect(() => {
    if (!selectedNode || selectedNode.ghost) {
      setSelectedDetail(null)
      return
    }
    fetchHarnessJson<{ note: ClientVaultNoteDetail }>(
      `/vault/note?path=${encodeURIComponent(selectedNode.id)}`,
    )
      .then((res) => setSelectedDetail(res.note))
      .catch(() => setSelectedDetail(null))
  }, [selectedNode])

  const filteredGraph = useMemo<ConstellationGraphData | null>(() => {
    if (!rawGraph) return null
    const nodes = rawGraph.nodes
      .filter((n) => {
        if (n.isCore) return true
        if (n.ghost) return showGhosts
        if (!enabledFolders[n.folder]) return false
        if (!showOrphans && (n.degree || 0) === 0) return false
        return true
      })
      .map((n) => ({ ...n }))
    const allowedIds = new Set(nodes.map((n) => n.id))
    const links = rawGraph.links
      .filter((l) => {
        const s = typeof l.source === 'object' ? l.source.id : l.source
        const t = typeof l.target === 'object' ? l.target.id : l.target
        return allowedIds.has(s) && allowedIds.has(t)
      })
      .map((l) => ({
        source: typeof l.source === 'object' ? l.source.id : l.source,
        target: typeof l.target === 'object' ? l.target.id : l.target,
      }))
    return { nodes, links }
  }, [rawGraph, enabledFolders, showOrphans, showGhosts])

  useEffect(() => {
    if (!filteredGraph || !containerRef.current) return
    let cancelled = false

    loadConstellationBundle()
      .then((mod) => {
        if (cancelled || !containerRef.current) return
        if (controllerRef.current) {
          controllerRef.current.update(filteredGraph)
          return
        }
        controllerRef.current = mod.mount(containerRef.current, filteredGraph, {
          mode: 'fullscreen',
          accentHex,
          showAllLabels,
          reducedMotion,
          onNodeSelect: (node) => setSelectedNode(node),
          onNodeOpen: (node) => {
            if (!node.ghost) {
              onOpenNoteInLibrary(node.id)
            }
          },
        })
      })
      .catch(() => {})

    return () => {
      cancelled = true
    }
  }, [filteredGraph])

  useEffect(() => {
    controllerRef.current?.setAccent(accentHex)
  }, [accentHex])

  useEffect(() => {
    controllerRef.current?.setOptions({ reducedMotion, showAllLabels })
    try {
      localStorage.setItem('llms-harness:constellation-reduced-motion', String(reducedMotion))
    } catch {}
  }, [reducedMotion, showAllLabels])

  // Strict GPU / WebGL release whenever leaving the Constellation tab or unmounting Vault
  useEffect(() => {
    return () => {
      if (controllerRef.current) {
        controllerRef.current.dispose()
        controllerRef.current = null
      }
    }
  }, [])

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q || !filteredGraph) return []
    return filteredGraph.nodes.filter(
      (n) => !n.ghost && (n.title.toLowerCase().includes(q) || n.id.toLowerCase().includes(q)),
    )
  }, [searchQuery, filteredGraph])

  useEffect(() => {
    controllerRef.current?.highlightSearch(searchMatches.map((m) => m.id))
  }, [searchMatches])

  const totalRealStars = useMemo(
    () => (rawGraph ? rawGraph.nodes.filter((n) => !n.ghost).length : 0),
    [rawGraph],
  )

  const activeModelDisplayName = useMemo(() => {
    if (engineState.status !== 'ready' && engineState.status !== 'loading') return null
    const cfgs = Object.values(hostConfigs.configs)
    const found = cfgs.find(
      (c) =>
        (engineState.modelId && c.dshModelId === engineState.modelId) ||
        (engineState.routerName && c.routerName === engineState.routerName),
    )
    return found?.displayName ?? engineState.routerName ?? null
  }, [engineState.status, engineState.modelId, engineState.routerName, hostConfigs.configs])

  const latestReq = telemetry.latestRequest
  const ctxPct =
    latestReq && latestReq.ctxSize > 0
      ? Math.min(100, Math.round((latestReq.ctxUsed / latestReq.ctxSize) * 100))
      : null
  const vramUsedGb =
    telemetry.system.vramUsedMiB !== null ? (telemetry.system.vramUsedMiB / 1024).toFixed(1) : null
  const vramTotalGb =
    telemetry.system.vramTotalMiB !== null ? (telemetry.system.vramTotalMiB / 1024).toFixed(1) : null
  const keepAwakeLive = keepAwake.active || browserWakeLockActive
  const hideHud = screensaverActive && !hudVisible

  return (
    <div
      ref={pageRef}
      className={`lh-constellation-page${screensaverActive ? ' lh-constellation-screensaver-fixed' : ''}${hideHud ? ' lh-screensaver-hud-hidden' : ''}`}
      aria-label="3D Vault Galaxy"
    >
      <div ref={containerRef} className="lh-constellation-canvas" />

      {/* Floating Top HUD Bar */}
      <header ref={topbarRef} className="lh-constellation-floating-topbar">
        <div className="lh-constellation-hud-left">
          <div className="lh-constellation-brand">
            <BrainOutlineIcon size={16} className="lh-vault-accent-icon" />
            <strong>Constellation</strong>
          </div>

          <nav className="lh-constellation-tab-pills" role="tablist" aria-label="Vault Tabs">
            {tabItems.map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={id === 'constellation'}
                className={`lh-constellation-tab-pill ${id === 'constellation' ? 'lh-constellation-tab-pill-active' : ''}`}
                onClick={() => {
                  if (screensaverActive) exitScreensaver()
                  onSwitchTab(id)
                }}
              >
                {label}
              </button>
            ))}
          </nav>
        </div>

        <div className="lh-constellation-hud-right">
          <div className="lh-constellation-search-box">
            <input
              className="lh-input lh-input-sm"
              placeholder="Flare & frame stars…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchMatches.length > 0 && (
              <div className="lh-constellation-search-dropdown">
                {searchMatches.slice(0, 8).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className="lh-constellation-search-item"
                    onClick={() => {
                      controllerRef.current?.focus(m.id)
                      setSearchQuery('')
                    }}
                  >
                    <span className="lh-constellation-search-item-left">
                      <span
                        className="lh-folder-dot"
                        style={{ background: FOLDER_STAR_COLORS[m.folder] || '#fff' }}
                      />
                      <span>{m.title}</span>
                    </span>
                    <span className="lh-muted lh-mono">{m.folder}/</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <span className="lh-constellation-stat-pill lh-mono">
            {filteredGraph?.nodes.length ?? 0} stars · {filteredGraph?.links.length ?? 0} links
          </span>
          <button
            type="button"
            className={`lh-btn-sm ${screensaverActive ? 'lh-btn-primary' : 'lh-btn-secondary'}`}
            onClick={() => {
              if (screensaverActive) {
                exitScreensaver()
              } else {
                enterScreensaver()
              }
            }}
            title={
              screensaverActive
                ? 'Exit Full-Screen Screensaver (Esc)'
                : 'Enter Full-Screen Screensaver with Screen & OS Keep-Awake'
            }
          >
            {screensaverActive ? 'Exit Screensaver' : 'Screensaver'}
          </button>
          <span
            className="lh-readonly-pill lh-mono"
            title="Vault files are created and edited exclusively by your AI agents"
          >
            Agent-Managed · Read-Only
          </span>
        </div>
      </header>

      {/* Fresh-vault single-star hint */}
      {rawGraph && totalRealStars <= 1 && (
        <div className="lh-constellation-empty-hint">
          <span className="lh-folder-dot" style={{ background: '#FFF4D6', marginRight: 0 }} />
          <span>
            <strong>Fresh Vault (1 star)</strong> — Only Core Profile exists. Ask Gemma or Qwen to save memories or project notes to grow the constellation.
          </span>
        </div>
      )}

      {/* Bottom-Left Floating Folder Chips & Display Toggles */}
      <div className="lh-constellation-bottom-hud">
        <div className="lh-constellation-filters">
          {ALL_VAULT_FOLDERS.map((folder) => (
            <button
              key={folder}
              type="button"
              className={`lh-folder-chip ${enabledFolders[folder] ? 'lh-folder-chip-on' : ''}`}
              onClick={() =>
                setEnabledFolders((prev) => ({ ...prev, [folder]: !prev[folder] }))
              }
            >
              <span
                className="lh-folder-dot"
                style={{ background: FOLDER_STAR_COLORS[folder] }}
              />
              <span>{folder}</span>
              <span className="lh-folder-chip-count lh-mono">{folderCounts[folder] ?? 0}</span>
            </button>
          ))}
        </div>

        <span className="lh-hud-divider" aria-hidden="true" />

        <label className="lh-constellation-toggle">
          <input
            type="checkbox"
            checked={showAllLabels}
            onChange={(e) => setShowAllLabels(e.target.checked)}
          />
          <span>Labels</span>
        </label>

        <label className="lh-constellation-toggle">
          <input
            type="checkbox"
            checked={showOrphans}
            onChange={(e) => setShowOrphans(e.target.checked)}
          />
          <span>Unlinked</span>
        </label>

        <label className="lh-constellation-toggle">
          <input
            type="checkbox"
            checked={showGhosts}
            onChange={(e) => setShowGhosts(e.target.checked)}
          />
          <span>Ghost links</span>
        </label>

        <label className="lh-constellation-toggle">
          <input
            type="checkbox"
            checked={reducedMotion}
            onChange={(e) => setReducedMotion(e.target.checked)}
          />
          <span>Reduced motion</span>
        </label>

        <button
          type="button"
          className="lh-btn-secondary lh-btn-sm"
          onClick={() => controllerRef.current?.resetCamera()}
        >
          Reset view
        </button>
      </div>

      {/* Right Slide-Over Book Inspector */}
      {selectedNode && (
        <aside className="lh-constellation-slideover" aria-label="Note Preview">
          <div className="lh-constellation-preview-head">
            <div style={{ minWidth: 0 }}>
              <div className="lh-constellation-preview-title">{selectedNode.title}</div>
              <div className="lh-muted lh-mono" style={{ fontSize: 11, wordBreak: 'break-all' }}>
                {selectedNode.ghost
                  ? 'Unresolved wiki-link (ghost star)'
                  : `${selectedNode.id} · ${selectedNode.degree} links`}
              </div>
            </div>
            <button
              type="button"
              className="lh-chip-x"
              onClick={() => setSelectedNode(null)}
              aria-label="Close preview"
            >
              ×
            </button>
          </div>

          <div className="lh-constellation-slideover-body">
            {selectedNode.ghost ? (
              <div className="lh-muted" style={{ fontSize: 12.5 }}>
                Not created yet (unresolved link). Agents create notes automatically when needed — this UI is read-only.
              </div>
            ) : selectedDetail ? (
              <>
                <div className="lh-book-meta-grid">
                  <div className="lh-meta-cell">
                    <span className="lh-meta-label">Genre (Shelf)</span>
                    <span className="lh-meta-val">
                      <span
                        className="lh-folder-dot"
                        style={{ background: FOLDER_STAR_COLORS[selectedDetail.folder] || '#CFE0FF', marginRight: 0 }}
                      />
                      {selectedDetail.folder}/
                    </span>
                  </div>
                  <div className="lh-meta-cell">
                    <span className="lh-meta-label">Type</span>
                    <span className="lh-meta-val lh-mono">{selectedDetail.type}</span>
                  </div>
                  <div className="lh-meta-cell">
                    <span className="lh-meta-label">Writer</span>
                    <span className="lh-meta-val">
                      <AuthorBadge author={selectedDetail.author} />
                    </span>
                  </div>
                  <div className="lh-meta-cell">
                    <span className="lh-meta-label">Created · Edited</span>
                    <span className="lh-meta-val lh-mono">
                      {(selectedDetail.created || '').slice(5, 10)} ·{' '}
                      {(selectedDetail.updated || '').slice(5, 16).replace('T', ' ')}
                    </span>
                  </div>
                </div>

                {selectedDetail.tags.length > 0 && (
                  <div className="lh-tag-row">
                    {selectedDetail.tags.map((t) => (
                      <span key={t} className="lh-mini-chip lh-mono">
                        #{t}
                      </span>
                    ))}
                  </div>
                )}

                <div className="lh-slideover-md">
                  <VaultMarkdownRenderer
                    markdown={selectedDetail.body}
                    links={selectedDetail.links}
                    onOpenNote={(p) => controllerRef.current?.focus(p)}
                  />
                </div>

                <div className="lh-muted lh-mono" style={{ fontSize: 11 }}>
                  {selectedDetail.links.length} outgoing links · {selectedDetail.backlinks.length} backlinks
                </div>
              </>
            ) : (
              <div className="lh-muted" style={{ fontSize: 12 }}>
                Loading preview…
              </div>
            )}
          </div>

          {selectedDetail && !selectedNode.ghost && (
            <div className="lh-constellation-slideover-foot">
              <button
                type="button"
                className="lh-btn-primary"
                style={{ width: '100%' }}
                onClick={() => {
                  if (screensaverActive) exitScreensaver()
                  onOpenNoteInLibrary(selectedDetail.path)
                }}
              >
                Open in Notes →
              </button>
            </div>
          )}
        </aside>
      )}

      {/* OLED Burn-In-Safe Ambient Status Corner Overlay (visible during Screensaver) */}
      {screensaverActive && (
        <div
          className={`lh-screensaver-status-pill ${SCREENSAVER_CORNER_CLASSES[cornerIdx]}`}
          role="status"
          aria-live="polite"
        >
          <span className="lh-ss-clock lh-mono">{clockText}</span>
          <span className="lh-ss-sep" aria-hidden="true">·</span>
          <span className="lh-ss-model">
            {gpuJob.activeGpuJob
              ? `GPU Job: ${gpuJob.activeGpuJob.title} · ${Math.max(0, Math.round((Date.now() - gpuJob.activeGpuJob.startedAt) / 60_000))}m`
              : activeModelDisplayName
                ? engineState.status === 'loading'
                  ? `Loading ${activeModelDisplayName}…`
                  : activeModelDisplayName
                : 'Idle · 0 MiB VRAM'}
          </span>
          {gpuJob.activeGpuJob && Object.keys(gpuJob.activeGpuJob.lastMetrics).length > 0 && (
            <>
              <span className="lh-ss-sep" aria-hidden="true">·</span>
              <span className="lh-mono">
                {Object.entries(gpuJob.activeGpuJob.lastMetrics)
                  .slice(0, 2)
                  .map(([k, v]) => `${k}=${v}`)
                  .join(' ')}
              </span>
            </>
          )}
          {!gpuJob.activeGpuJob && activeModelDisplayName && ctxPct !== null && (
            <>
              <span className="lh-ss-sep" aria-hidden="true">·</span>
              <span className="lh-mono">{ctxPct}% ctx</span>
            </>
          )}
          {!gpuJob.activeGpuJob && activeModelDisplayName && latestReq?.decodeTps && (
            <>
              <span className="lh-ss-sep" aria-hidden="true">·</span>
              <span className="lh-mono">{latestReq.decodeTps.toFixed(1)} t/s</span>
            </>
          )}
          {vramUsedGb !== null && vramTotalGb !== null && (
            <>
              <span className="lh-ss-sep" aria-hidden="true">·</span>
              <span className="lh-mono">
                {vramUsedGb}/{vramTotalGb} GB VRAM
                {telemetry.system.gpuTempC !== null ? ` · ${Math.round(telemetry.system.gpuTempC)}°C` : ''}
              </span>
            </>
          )}
          {keepAwakeLive && (
            <>
              <span className="lh-ss-sep" aria-hidden="true">·</span>
              <span className="lh-ss-wake">
                <span className="lh-ss-wake-dot" aria-hidden="true" />
                Keep-Awake Active
              </span>
            </>
          )}
        </div>
      )}
    </div>
  )
}

export function VaultSidebarIcon({ size = 16 }: { size?: number; active?: boolean }) {
  return <BrainOutlineIcon size={size} />
}

export function VaultScheduleMainPanel() {
  const [tab, setTab] = useState<VaultPanelTab>('constellation')
  const syncVer = useSyncExternalStore(
    vaultSyncVersionStore.subscribe,
    vaultSyncVersionStore.getSnapshot,
  )
  const navReq = useSyncExternalStore(
    vaultNavigationStore.subscribe,
    vaultNavigationStore.getSnapshot,
  )
  const constellationOpen = useSyncExternalStore(
    constellationModalOpenStore.subscribe,
    constellationModalOpenStore.getSnapshot,
  )

  // ── Shared Data State ──────────────────────────────────────────────────────
  const [tree, setTree] = useState<ClientVaultTree>({
    folders: ALL_VAULT_FOLDERS.map((f) => ({ folder: f, count: 0 })),
    notes: [],
    proposalsCount: 0,
    ftsDegraded: false,
  })
  const [scheduleItems, setScheduleItems] = useState<ClientScheduleItem[]>([])
  const [missedEvents, setMissedEvents] = useState<ClientMissedEvent[]>([])
  const [timerStatus, setTimerStatus] = useState<ClientTimerStatus | null>(null)
  const [notifyCfg, setNotifyCfg] = useState<ClientNotifyConfig | null>(null)
  const [fullGraph, setFullGraph] = useState<ConstellationGraphData | null>(null)

  const hostConfigs = useHostConfigs()
  const slotShortNames = useMemo(
    () => ({
      planner: hostConfigs.configs['m/1']?.shortName || 'Qwen4',
      assistant: hostConfigs.configs['m/2']?.shortName || 'Gemma',
      coder: hostConfigs.configs['m/3']?.shortName || 'Qwen3.8',
    }),
    [hostConfigs.configs],
  )

  // ── Today Tab Form State ───────────────────────────────────────────────────
  const [schedTitle, setSchedTitle] = useState('')
  const [schedDate, setSchedDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [schedTime, setSchedTime] = useState('18:00')
  const [schedRepeat, setSchedRepeat] = useState<ClientScheduleItem['repeat']>('none')
  const [schedRemindMin, setSchedRemindMin] = useState(15)
  const [schedCat, setSchedCat] = useState<ClientScheduleItem['category']>('reminder')
  const [schedDesktop, setSchedDesktop] = useState(true)
  const [schedDiscord, setSchedDiscord] = useState(true)
  const [notifyFeedback, setNotifyFeedback] = useState<string | null>(null)
  const [next7Expanded, setNext7Expanded] = useState(true)

  // ── Notes Tab State (Strictly Read-Only Shared Library) ────────────────────
  const [selectedFolder, setSelectedFolder] = useState<VaultFolderName | 'all'>('all')
  const [noteWriterFilter, setNoteWriterFilter] = useState<string>('all')
  const [noteSearch, setNoteSearch] = useState('')
  const [searchResults, setSearchResults] = useState<ClientSearchHit[] | null>(null)
  const [selectedNotePath, setSelectedNotePath] = useState<string>('Core/Shogun.md')
  const [activeNote, setActiveNote] = useState<ClientVaultNoteDetail | null>(null)

  // ── Memory Tab State (Strictly Read-Only Core Profile + Tier-1 TOC) ────────
  const [coreBody, setCoreBody] = useState('')
  const [coreMaxTokens, setCoreMaxTokens] = useState(800)
  const [coreUpdated, setCoreUpdated] = useState('')
  const [coreDetail, setCoreDetail] = useState<ClientVaultNoteDetail | null>(null)
  const [libraryToc, setLibraryToc] = useState<ClientLibraryToc | null>(null)
  const [tocExpanded, setTocExpanded] = useState(true)
  const [proposals, setProposals] = useState<ClientProposalItem[]>([])
  const [proposalFeedback, setProposalFeedback] = useState<string | null>(null)

  // ── Activity Tab State ─────────────────────────────────────────────────────
  const [activityItems, setActivityItems] = useState<ClientActivityItem[]>([])
  const [activityAuthor, setActivityAuthor] = useState('all')
  const [activityFolder, setActivityFolder] = useState('all')
  const [expandedDiffHash, setExpandedDiffHash] = useState<string | null>(null)
  const [diffTextByHash, setDiffTextByHash] = useState<Record<string, string>>({})
  const [undoConfirmHash, setUndoConfirmHash] = useState<string | null>(null)

  // ── Data Loaders ───────────────────────────────────────────────────────────
  const refreshVaultAndSchedule = useCallback(async () => {
    try {
      const [treeRes, schedRes, timerRes, notifyRes] = await Promise.all([
        fetchHarnessJson<ClientVaultTree>('/vault/tree'),
        fetchHarnessJson<{ items: ClientScheduleItem[]; missed: ClientMissedEvent[] }>(
          '/schedule?range=all',
        ),
        fetchHarnessJson<ClientTimerStatus>('/notify/timer'),
        fetchHarnessJson<ClientNotifyConfig>('/notify/config'),
      ])
      setTree(treeRes)
      setScheduleItems(schedRes.items)
      setMissedEvents(schedRes.missed)
      setTimerStatus(timerRes)
      setNotifyCfg(notifyRes)
    } catch {}
  }, [])

  useEffect(() => {
    void refreshVaultAndSchedule()
  }, [refreshVaultAndSchedule, syncVer])

  useEffect(() => {
    if (!navReq) return
    setTab(navReq.tab)
    if (navReq.notePath) {
      setSelectedNotePath(navReq.notePath)
    }
  }, [navReq])

  // Redirect any external trigger of constellationModalOpenStore to the Constellation tab
  useEffect(() => {
    if (constellationOpen) {
      setTab('constellation')
      constellationModalOpenStore.set(false)
    }
  }, [constellationOpen])

  // Load selected note & graph when in Notes tab
  useEffect(() => {
    if (tab !== 'notes') return
    fetchHarnessJson<ConstellationGraphData>('/vault/graph')
      .then((g) => setFullGraph(g))
      .catch(() => {})
  }, [tab, syncVer])

  useEffect(() => {
    if (tab !== 'notes' || !selectedNotePath) return
    fetchHarnessJson<{ note: ClientVaultNoteDetail }>(
      `/vault/note?path=${encodeURIComponent(selectedNotePath)}`,
    )
      .then((res) => {
        setActiveNote(res.note)
      })
      .catch(() => setActiveNote(null))
  }, [tab, selectedNotePath, syncVer])

  // Debounced 200ms FTS5 search in Notes tab (§9.2)
  useEffect(() => {
    const q = noteSearch.trim()
    if (!q) {
      setSearchResults(null)
      return
    }
    const timer = setTimeout(() => {
      const folderParam =
        selectedFolder !== 'all' ? `&folder=${encodeURIComponent(selectedFolder)}` : ''
      fetchHarnessJson<{ hits: ClientSearchHit[] }>(
        `/vault/search?q=${encodeURIComponent(q)}${folderParam}&limit=20`,
      )
        .then((res) => setSearchResults(res.hits))
        .catch(() => setSearchResults([]))
    }, 200)
    return () => clearTimeout(timer)
  }, [noteSearch, selectedFolder, syncVer])

  // Load Core Profile, Tier-1 Library TOC & any legacy pending proposals when in Memory tab
  useEffect(() => {
    if (tab !== 'memory') return
    Promise.all([
      fetchHarnessJson<{ body: string; updated: string; maxTokens?: number }>('/vault/profile'),
      fetchHarnessJson<{ items: ClientProposalItem[] }>('/vault/proposals'),
      fetchHarnessJson<{ note: ClientVaultNoteDetail }>(
        `/vault/note?path=${encodeURIComponent('Core/Shogun.md')}`,
      ).catch(() => null),
      fetchHarnessJson<ClientLibraryToc>('/vault/toc').catch(() => null),
    ])
      .then(([prof, props, noteRes, tocRes]) => {
        setCoreBody(prof.body)
        setCoreMaxTokens(typeof prof.maxTokens === 'number' && prof.maxTokens > 0 ? prof.maxTokens : 800)
        setCoreUpdated(prof.updated)
        setProposals(props.items)
        setCoreDetail(noteRes?.note ?? null)
        setLibraryToc(tocRes)
      })
      .catch(() => {})
  }, [tab, syncVer])

  // Load Activity feed when in Activity tab
  useEffect(() => {
    if (tab !== 'activity') return
    fetchHarnessJson<{ items: ClientActivityItem[] }>(
      `/vault/activity?limit=100&author=${encodeURIComponent(activityAuthor)}&folder=${encodeURIComponent(activityFolder)}`,
    )
      .then((res) => setActivityItems(res.items))
      .catch(() => {})
  }, [tab, activityAuthor, activityFolder, syncVer])

  // ── Today Tab Categorized Schedule Lists (§9.1) ────────────────────────────
  const { overdueList, todayList, next7ByDay } = useMemo(() => {
    const now = new Date()
    const nowMs = now.getTime()
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
    const endOf7Days = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 7,
      23,
      59,
      59,
      999,
    ).getTime()

    const overdue: ClientScheduleItem[] = []
    const today: ClientScheduleItem[] = []
    const byDay = new Map<string, ClientScheduleItem[]>()

    for (const item of scheduleItems) {
      const dayStr = item.dueAt.slice(0, 10)
      const dueMs = Date.parse(item.dueAt)
      if (item.status === 'open' && dueMs < nowMs && dayStr < todayStr) {
        overdue.push(item)
      } else if (dayStr === todayStr) {
        today.push(item)
      } else if (item.status === 'open' && dayStr > todayStr && dueMs <= endOf7Days) {
        const list = byDay.get(dayStr) ?? []
        list.push(item)
        byDay.set(dayStr, list)
      }
    }

    return {
      overdueList: overdue,
      todayList: today,
      next7ByDay: Array.from(byDay.entries()).sort((a, b) => a[0].localeCompare(b[0])),
    }
  }, [scheduleItems])

  const handleAddSchedule = async () => {
    if (!schedTitle.trim() || !schedDate.trim()) return
    const when = schedTime.trim() ? `${schedDate.trim()}T${schedTime.trim()}` : schedDate.trim()
    const channels: Array<'desktop' | 'discord'> = []
    if (schedDesktop) channels.push('desktop')
    if (schedDiscord) channels.push('discord')

    try {
      await fetchHarnessJson('/schedule', {
        method: 'POST',
        body: JSON.stringify({
          title: schedTitle.trim(),
          when,
          repeat: schedRepeat,
          remindBeforeMin: schedRemindMin,
          category: schedCat,
          channels: channels.length > 0 ? channels : ['desktop'],
        }),
      })
      setSchedTitle('')
      void refreshVaultAndSchedule()
    } catch (err) {
      setNotifyFeedback(err instanceof Error ? err.message : String(err))
    }
  }

  const handleCompleteSchedule = async (item: ClientScheduleItem) => {
    try {
      if (item.status === 'done') {
        await fetchHarnessJson('/schedule', {
          method: 'PATCH',
          body: JSON.stringify({ id: item.id, status: 'open' }),
        })
      } else {
        await fetchHarnessJson('/schedule', {
          method: 'PATCH',
          body: JSON.stringify({ id: item.id, action: 'done' }),
        })
      }
      void refreshVaultAndSchedule()
    } catch {}
  }

  const handleDeleteSchedule = async (id: string) => {
    try {
      await fetchHarnessJson(`/schedule?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
      void refreshVaultAndSchedule()
    } catch {}
  }

  const handleAcknowledgeAllMissed = async () => {
    try {
      await fetchHarnessJson('/schedule/ack', {
        method: 'POST',
        body: JSON.stringify({}),
      })
      void refreshVaultAndSchedule()
    } catch {}
  }

  // ── Notes Tab Derived List (Strictly Read-Only Shared Library) ─────────────
  const visibleNotesList = useMemo(() => {
    const base =
      searchResults !== null
        ? searchResults
        : tree.notes.filter((n) =>
            selectedFolder === 'all' ? true : n.folder === selectedFolder,
          )
    if (noteWriterFilter === 'all') return base
    const want = noteWriterFilter.toLowerCase()
    return base.filter((n) => {
      const a = (n.author || '').toLowerCase()
      if (want === 'qwen4') return a.includes('qwen4') || a.includes('qwen3.6')
      if (want === 'distill') return a.startsWith('distill:')
      return a.includes(want)
    })
  }, [searchResults, tree.notes, selectedFolder, noteWriterFilter])

  // ── Memory Tab Derived State & Legacy Proposal Handlers ────────────────────
  const coreTokenEstimate = useMemo(() => estimateTokensClient(coreBody), [coreBody])
  const coreOverBudget = coreTokenEstimate > coreMaxTokens
  const coreTokenPct = Math.min(100, Math.round((coreTokenEstimate / Math.max(1, coreMaxTokens)) * 100))

  const handleApproveProposal = async (id: string) => {
    setProposalFeedback(null)
    try {
      await fetchHarnessJson('/vault/proposals/approve', {
        method: 'POST',
        body: JSON.stringify({ id }),
      })
      setProposalFeedback('Proposal approved — applies from your next session.')
      const [prof, props] = await Promise.all([
        fetchHarnessJson<{ body: string; updated: string }>('/vault/profile'),
        fetchHarnessJson<{ items: ClientProposalItem[] }>('/vault/proposals'),
      ])
      setCoreBody(prof.body)
      setCoreUpdated(prof.updated)
      setProposals(props.items)
      void refreshVaultAndSchedule()
    } catch (err) {
      setProposalFeedback(err instanceof Error ? err.message : String(err))
    }
  }

  const handleRejectProposal = async (id: string) => {
    setProposalFeedback(null)
    try {
      await fetchHarnessJson('/vault/proposals/reject', {
        method: 'POST',
        body: JSON.stringify({ id }),
      })
      setProposals((prev) => prev.filter((p) => p.id !== id))
      void refreshVaultAndSchedule()
    } catch (err) {
      setProposalFeedback(err instanceof Error ? err.message : String(err))
    }
  }

  // ── Activity Tab Handlers (§9.4) ───────────────────────────────────────────
  const handleToggleDiff = async (hash: string) => {
    if (expandedDiffHash === hash) {
      setExpandedDiffHash(null)
      return
    }
    setExpandedDiffHash(hash)
    if (!diffTextByHash[hash]) {
      try {
        const res = await fetchHarnessJson<{ diff: string }>(
          `/vault/diff?commit=${encodeURIComponent(hash)}`,
        )
        setDiffTextByHash((prev) => ({ ...prev, [hash]: res.diff || '(empty diff)' }))
      } catch (err) {
        setDiffTextByHash((prev) => ({
          ...prev,
          [hash]: err instanceof Error ? err.message : String(err),
        }))
      }
    }
  }

  const handleUndoCommit = async (hash: string) => {
    try {
      await fetchHarnessJson('/vault/undo', {
        method: 'POST',
        body: JSON.stringify({ commit: hash }),
      })
      setUndoConfirmHash(null)
      void refreshVaultAndSchedule()
      const res = await fetchHarnessJson<{ items: ClientActivityItem[] }>(
        `/vault/activity?limit=100&author=${encodeURIComponent(activityAuthor)}&folder=${encodeURIComponent(activityFolder)}`,
      )
      setActivityItems(res.items)
    } catch {}
  }

  const openScheduleCount = scheduleItems.filter((s) => s.status === 'open').length
  const recentMemoryNotes = useMemo(
    () => tree.notes.filter((n) => n.folder === 'Notes' || n.folder === 'Atlas').slice(0, 20),
    [tree.notes],
  )
  const folderCounts = useMemo(() => {
    const out: Record<string, number> = {}
    for (const f of tree.folders) out[f.folder] = f.count
    return out
  }, [tree.folders])

  const tabItems = useMemo<ReadonlyArray<readonly [VaultPanelTab, string]>>(
    () => [
      ['constellation', 'Constellation'],
      ['notes', `Notes (${tree.notes.length})`],
      [
        'today',
        `Today (${openScheduleCount}${missedEvents.length > 0 ? ` · ${missedEvents.length} missed` : ''})`,
      ],
      [
        'memory',
        `Memory${tree.proposalsCount > 0 ? ` (${tree.proposalsCount} pending)` : ''}`,
      ],
      ['activity', 'Activity'],
    ],
    [tree.notes.length, tree.proposalsCount, openScheduleCount, missedEvents.length],
  )

  // Default full-bleed Constellation View tab (100% width/height, zero padding)
  if (tab === 'constellation') {
    return (
      <ConstellationTabView
        tabItems={tabItems}
        folderCounts={folderCounts}
        onSwitchTab={setTab}
        onOpenNoteInLibrary={(path) => {
          setSelectedNotePath(path)
          setSelectedFolder('all')
          setTab('notes')
        }}
      />
    )
  }

  return (
    <div className="lh-panel-page scrollable">
      <div className="lh-panel-inner">
        <header className="lh-panel-header">
          <div className="lh-panel-heading-row">
            <div className="lh-panel-heading">
              <BrainOutlineIcon size={20} className="lh-vault-accent-icon" />
              <h1 className="lh-panel-title">Vault &amp; Schedule</h1>
            </div>
            <span
              className="lh-readonly-pill lh-mono"
              title="Vault notes are created and edited exclusively by your AI agents"
            >
              Agent-Managed · Read-Only
            </span>
          </div>

          <div className="lh-panel-tabs" role="tablist">
            {tabItems.map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                className={`lh-tab-btn ${tab === id ? 'lh-tab-active' : ''}`}
                onClick={() => setTab(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </header>

        {/* ── 1. TODAY TAB (§9.1) ─────────────────────────────────────────── */}
        {tab === 'today' && (
          <section className="lh-card-stack">
            {missedEvents.length > 0 && (
              <div className="lh-card lh-missed-banner">
                <div className="lh-card-head-row">
                  <div className="lh-card-title" style={{ color: '#f87171' }}>
                    Missed while you were away ({missedEvents.length})
                  </div>
                  <button
                    type="button"
                    className="lh-btn-secondary lh-btn-sm"
                    onClick={() => {
                      void handleAcknowledgeAllMissed()
                    }}
                  >
                    Acknowledge all
                  </button>
                </div>
                <div className="lh-list">
                  {missedEvents.map((ev) => (
                    <div key={ev.id} className="lh-list-item">
                      <span className="lh-list-title">{ev.title}</span>
                      <span className="lh-mono lh-muted">
                        was due {ev.occurrenceAt.slice(0, 16).replace('T', ' ')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Quick Add Form */}
            <div className="lh-card">
              <div className="lh-card-title" style={{ marginBottom: 8 }}>
                Quick Add Reminder / Schedule Item
              </div>
              <div className="lh-inline-form" style={{ flexWrap: 'wrap', gap: 8 }}>
                <input
                  className="lh-input"
                  style={{ flex: '1 1 220px' }}
                  placeholder="Title (e.g. Call mom, Review RL rollout)"
                  value={schedTitle}
                  onChange={(e) => setSchedTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleAddSchedule()
                  }}
                />
                <input
                  type="date"
                  className="lh-input lh-input-sm"
                  value={schedDate}
                  onChange={(e) => setSchedDate(e.target.value)}
                />
                <input
                  type="time"
                  className="lh-input lh-input-xs"
                  value={schedTime}
                  title="Leave empty for all-day"
                  onChange={(e) => setSchedTime(e.target.value)}
                />
                <select
                  className="lh-select lh-input-xs"
                  value={schedRepeat}
                  onChange={(e) =>
                    setSchedRepeat(e.target.value as ClientScheduleItem['repeat'])
                  }
                >
                  <option value="none">once</option>
                  <option value="daily">daily</option>
                  <option value="weekdays">weekdays</option>
                  <option value="weekly">weekly</option>
                  <option value="monthly">monthly</option>
                </select>
                <select
                  className="lh-select lh-input-xs"
                  value={schedRemindMin}
                  onChange={(e) => setSchedRemindMin(Number(e.target.value))}
                >
                  <option value={0}>at due time</option>
                  <option value={5}>5m before</option>
                  <option value={15}>15m before</option>
                  <option value={30}>30m before</option>
                  <option value={60}>1h before</option>
                </select>
                <select
                  className="lh-select lh-input-xs"
                  value={schedCat}
                  onChange={(e) =>
                    setSchedCat(e.target.value as ClientScheduleItem['category'])
                  }
                >
                  <option value="reminder">reminder</option>
                  <option value="personal">personal</option>
                  <option value="work">work</option>
                  <option value="coding">coding</option>
                </select>
                <label className="lh-inline-check">
                  <input
                    type="checkbox"
                    checked={schedDesktop}
                    onChange={(e) => setSchedDesktop(e.target.checked)}
                  />
                  <span>Desktop</span>
                </label>
                <label className="lh-inline-check">
                  <input
                    type="checkbox"
                    checked={schedDiscord}
                    onChange={(e) => setSchedDiscord(e.target.checked)}
                  />
                  <span>Discord</span>
                </label>
                <button
                  type="button"
                  className="lh-btn-primary"
                  onClick={() => {
                    void handleAddSchedule()
                  }}
                >
                  Add
                </button>
              </div>
            </div>

            {/* Overdue */}
            {overdueList.length > 0 && (
              <div className="lh-card">
                <div className="lh-card-title" style={{ color: '#fbbf24', marginBottom: 8 }}>
                  Overdue ({overdueList.length})
                </div>
                <div className="lh-list">
                  {overdueList.map((item) => (
                    <div key={item.id} className="lh-list-item">
                      <label className="lh-list-check">
                        <input
                          type="checkbox"
                          className="lh-checkbox"
                          checked={item.status === 'done'}
                          onChange={() => {
                            void handleCompleteSchedule(item)
                          }}
                        />
                        <span className="lh-list-title">{item.title}</span>
                      </label>
                      <div className="lh-list-meta">
                        <span className="lh-mini-chip lh-mono">{item.category}</span>
                        {item.repeat !== 'none' && (
                          <span className="lh-mini-chip lh-mono">{item.repeat}</span>
                        )}
                        <span className="lh-mono lh-muted">
                          {item.dueAt.slice(0, 16).replace('T', ' ')}
                        </span>
                        <button
                          type="button"
                          className="lh-chip-x"
                          onClick={() => {
                            void handleDeleteSchedule(item.id)
                          }}
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Today Timeline */}
            <div className="lh-card">
              <div className="lh-card-title" style={{ marginBottom: 8 }}>
                Today ({todayList.length})
              </div>
              {todayList.length === 0 ? (
                <div className="lh-empty-note">No items scheduled for today.</div>
              ) : (
                <div className="lh-list">
                  {todayList.map((item) => (
                    <div
                      key={item.id}
                      className={`lh-list-item ${item.status === 'done' ? 'lh-list-item-done' : ''}`}
                    >
                      <label className="lh-list-check">
                        <input
                          type="checkbox"
                          className="lh-checkbox"
                          checked={item.status === 'done'}
                          onChange={() => {
                            void handleCompleteSchedule(item)
                          }}
                        />
                        <span className="lh-list-title">{item.title}</span>
                      </label>
                      <div className="lh-list-meta">
                        <span className="lh-mini-chip lh-mono">{item.category}</span>
                        {item.repeat !== 'none' && (
                          <span className="lh-mini-chip lh-mono">{item.repeat}</span>
                        )}
                        <span className="lh-mono lh-muted">
                          {item.allDay ? 'All-day' : item.dueAt.slice(11, 16)}
                        </span>
                        <button
                          type="button"
                          className="lh-chip-x"
                          onClick={() => {
                            void handleDeleteSchedule(item.id)
                          }}
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Next 7 Days */}
            <div className="lh-card">
              <div className="lh-card-head-row">
                <div className="lh-card-title">
                  Next 7 Days ({next7ByDay.reduce((acc, [, arr]) => acc + arr.length, 0)})
                </div>
                <button
                  type="button"
                  className="lh-btn-secondary lh-btn-sm"
                  onClick={() => setNext7Expanded((v) => !v)}
                >
                  {next7Expanded ? 'Collapse' : 'Expand'}
                </button>
              </div>
              {next7Expanded &&
                (next7ByDay.length === 0 ? (
                  <div className="lh-empty-note">Nothing scheduled in the next 7 days.</div>
                ) : (
                  <div className="lh-card-stack" style={{ marginTop: 8 }}>
                    {next7ByDay.map(([dayStr, dayItems]) => (
                      <div key={dayStr}>
                        <div className="lh-mono lh-muted" style={{ fontSize: 12, marginBottom: 4 }}>
                          {dayStr}
                        </div>
                        <div className="lh-list">
                          {dayItems.map((item) => (
                            <div key={item.id} className="lh-list-item">
                              <label className="lh-list-check">
                                <input
                                  type="checkbox"
                                  className="lh-checkbox"
                                  checked={item.status === 'done'}
                                  onChange={() => {
                                    void handleCompleteSchedule(item)
                                  }}
                                />
                                <span className="lh-list-title">{item.title}</span>
                              </label>
                              <div className="lh-list-meta">
                                <span className="lh-mini-chip lh-mono">{item.category}</span>
                                <span className="lh-mono lh-muted">
                                  {item.allDay ? 'All-day' : item.dueAt.slice(11, 16)}
                                </span>
                                <button
                                  type="button"
                                  className="lh-chip-x"
                                  onClick={() => {
                                    void handleDeleteSchedule(item.id)
                                  }}
                                >
                                  ×
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
            </div>

            {/* Footer Status Bar: systemd User Timer & Discord Webhook (§9.1) */}
            <div className="lh-card">
              <div className="lh-notify-footer-row">
                <div>
                  <strong>Background reminders:</strong>{' '}
                  <span className="lh-mono">
                    {timerStatus?.statusText ?? 'Checking…'}
                  </span>{' '}
                  {timerStatus?.active ? (
                    <button
                      type="button"
                      className="lh-btn-secondary lh-btn-sm"
                      onClick={async () => {
                        const res = await fetchHarnessJson<{ status: ClientTimerStatus }>(
                          '/notify/uninstall-timer',
                          { method: 'POST', body: JSON.stringify({}) },
                        )
                        setTimerStatus(res.status)
                      }}
                    >
                      Disable
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="lh-btn-primary lh-btn-sm"
                      onClick={async () => {
                        const res = await fetchHarnessJson<{
                          ok: boolean
                          status: ClientTimerStatus
                          error?: string
                        }>('/notify/install-timer', {
                          method: 'POST',
                          body: JSON.stringify({}),
                        })
                        setTimerStatus(res.status)
                        if (!res.ok && res.error) setNotifyFeedback(res.error)
                      }}
                    >
                      Enable
                    </button>
                  )}
                </div>

                <div>
                  <strong>Discord Reminders:</strong>{' '}
                  <span className="lh-mono">
                    {notifyCfg?.discordConfigured
                      ? `${notifyCfg.channelLabel || '#announcements (Harness)'} · ${notifyCfg.remindersToDiscord !== false ? 'Enabled' : 'Disabled'}`
                      : 'Not configured'}
                  </span>{' '}
                  <button
                    type="button"
                    className="lh-btn-secondary lh-btn-sm"
                    onClick={openDiscordSettingsDialog}
                  >
                    Open Settings → Discord
                  </button>{' '}
                  <button
                    type="button"
                    className="lh-btn-secondary lh-btn-sm"
                    onClick={async () => {
                      setNotifyFeedback('Sending test notification…')
                      try {
                        const res = await fetchHarnessJson<{
                          ok: boolean
                          desktopSent: boolean
                          discordSent: boolean
                          errors: string[]
                        }>('/notify/test', {
                          method: 'POST',
                          body: JSON.stringify({}),
                        })
                        setNotifyFeedback(
                          `Test sent (desktop: ${res.desktopSent ? 'yes' : 'no'}, discord: ${res.discordSent ? 'yes' : 'no'})`,
                        )
                      } catch (err) {
                        setNotifyFeedback(err instanceof Error ? err.message : String(err))
                      }
                    }}
                  >
                    Send test
                  </button>
                </div>
              </div>

              {notifyFeedback && (
                <div className="lh-muted lh-mono" style={{ fontSize: 12, marginTop: 6 }}>
                  {notifyFeedback}
                </div>
              )}
            </div>
          </section>
        )}

        {/* ── 2. NOTES TAB (Strictly Read-Only Shared Library, M2.1) ─────── */}
        {tab === 'notes' && (
          <section className="lh-card-stack">
            <div className="lh-card">
              <div className="lh-inline-form">
                <input
                  className="lh-input"
                  placeholder="Search library notes (FTS5 BM25 + trigram)…"
                  value={noteSearch}
                  onChange={(e) => setNoteSearch(e.target.value)}
                />
                <select
                  className="lh-select lh-input-xs"
                  value={noteWriterFilter}
                  onChange={(e) => setNoteWriterFilter(e.target.value)}
                  aria-label="Filter by writer"
                >
                  <option value="all">All writers</option>
                  <option value="gemma4">{slotShortNames.assistant}</option>
                  <option value="qwen4">{slotShortNames.planner}</option>
                  <option value="qwen3.8">{slotShortNames.coder}</option>
                  <option value="distill">Distill</option>
                  <option value="harness">System</option>
                </select>
                <button
                  type="button"
                  className="lh-btn-secondary"
                  title="Switch to Full-Bleed Constellation View"
                  onClick={() => setTab('constellation')}
                >
                  View in Constellation
                </button>
              </div>
            </div>

            <div className="lh-notes-split">
              {/* Left Sidebar: Shelf / Folder Tree + Note List */}
              <aside className="lh-card lh-notes-sidebar">
                <div className="lh-folder-tree">
                  <button
                    type="button"
                    className={`lh-folder-tree-btn ${selectedFolder === 'all' ? 'lh-folder-tree-active' : ''}`}
                    onClick={() => setSelectedFolder('all')}
                  >
                    <span>All Notes</span>
                    <span className="lh-mini-chip lh-mono">{tree.notes.length}</span>
                  </button>
                  {tree.folders.map((f) => (
                    <button
                      key={f.folder}
                      type="button"
                      className={`lh-folder-tree-btn ${selectedFolder === f.folder ? 'lh-folder-tree-active' : ''}`}
                      onClick={() => setSelectedFolder(f.folder)}
                    >
                      <span>
                        <span
                          className="lh-folder-dot"
                          style={{ background: FOLDER_STAR_COLORS[f.folder] }}
                        />
                        {f.folder}/
                      </span>
                      <span className="lh-mini-chip lh-mono">{f.count}</span>
                    </button>
                  ))}
                </div>

                <div className="lh-notes-file-list">
                  {visibleNotesList.map((n) => (
                    <button
                      key={n.path}
                      type="button"
                      className={`lh-note-list-row ${selectedNotePath === n.path ? 'lh-note-list-row-active' : ''}`}
                      onClick={() => setSelectedNotePath(n.path)}
                    >
                      <div className="lh-note-list-title">{n.title}</div>
                      <div className="lh-note-list-sub lh-mono">
                        <span>{n.path}</span>
                        <span>{(n.updated || '').slice(5, 10)}</span>
                      </div>
                      <div className="lh-note-list-sub">
                        <span className="lh-mono">{n.folder}/</span>
                        <span>{n.author || 'system'}</span>
                      </div>
                    </button>
                  ))}
                  {visibleNotesList.length === 0 && (
                    <div className="lh-empty-note">No notes match this filter.</div>
                  )}
                </div>
              </aside>

              {/* Main Strictly Read-Only Book Viewer */}
              <main className="lh-card lh-notes-main">
                {activeNote ? (
                  <>
                    <div className="lh-note-viewer-head">
                      <div style={{ minWidth: 0 }}>
                        <h2 className="lh-note-viewer-title">{activeNote.title}</h2>
                        <div className="lh-muted lh-mono" style={{ fontSize: 11.5 }}>
                          {activeNote.path}
                        </div>
                      </div>

                      <div className="lh-note-viewer-actions">
                        {activeNote.trust === 'external' && (
                          <span className="lh-trust-external-badge">
                            trust: external (untrusted source)
                          </span>
                        )}
                        <span className="lh-readonly-pill lh-mono">Read-Only</span>
                      </div>
                    </div>

                    {/* Shared Library ("Markdown = Book") Colophon Metadata Grid */}
                    <div className="lh-book-meta-grid lh-book-meta-grid-wide">
                      <div className="lh-meta-cell">
                        <span className="lh-meta-label">Genre (Shelf)</span>
                        <span className="lh-meta-val">
                          <span
                            className="lh-folder-dot"
                            style={{
                              background: FOLDER_STAR_COLORS[activeNote.folder] || '#CFE0FF',
                              marginRight: 0,
                            }}
                          />
                          {activeNote.folder}/
                        </span>
                      </div>
                      <div className="lh-meta-cell">
                        <span className="lh-meta-label">Type</span>
                        <span className="lh-meta-val lh-mono">{activeNote.type}</span>
                      </div>
                      <div className="lh-meta-cell">
                        <span className="lh-meta-label">Writer</span>
                        <span className="lh-meta-val">
                          <AuthorBadge author={activeNote.author} />
                        </span>
                      </div>
                      <div className="lh-meta-cell">
                        <span className="lh-meta-label">Created · Edited</span>
                        <span className="lh-meta-val lh-mono">
                          {(activeNote.created || '').slice(0, 10)} ·{' '}
                          {(activeNote.updated || '').slice(5, 16).replace('T', ' ')}
                        </span>
                      </div>
                    </div>

                    {(activeNote.tags.length > 0 || activeNote.aliases.length > 0) && (
                      <div className="lh-tag-row">
                        {activeNote.tags.map((t) => (
                          <span key={`t-${t}`} className="lh-mini-chip lh-mono">
                            #{t}
                          </span>
                        ))}
                        {activeNote.aliases.map((a) => (
                          <span
                            key={`a-${a}`}
                            className="lh-mini-chip lh-mono"
                            style={{ opacity: 0.75 }}
                          >
                            alias: {a}
                          </span>
                        ))}
                      </div>
                    )}

                    <VaultMarkdownRenderer
                      markdown={activeNote.body}
                      links={activeNote.links}
                      onOpenNote={(p) => setSelectedNotePath(p)}
                    />

                    {/* Backlinks, Outgoing References & Local 3D Constellation Footer */}
                    <footer className="lh-note-viewer-footer">
                      <div className="lh-backlinks-row">
                        <div>
                          <strong style={{ fontSize: 12 }}>
                            Referenced By ({activeNote.backlinks.length}):
                          </strong>{' '}
                          {activeNote.backlinks.length === 0 ? (
                            <span className="lh-muted" style={{ fontSize: 12 }}>
                              none
                            </span>
                          ) : (
                            activeNote.backlinks.map((b) => (
                              <button
                                key={b.path}
                                type="button"
                                className="lh-wikilink lh-wikilink-resolved"
                                onClick={() => setSelectedNotePath(b.path)}
                              >
                                [[{b.title}]]
                              </button>
                            ))
                          )}
                        </div>
                        <div style={{ marginTop: 6 }}>
                          <strong style={{ fontSize: 12 }}>
                            References ({activeNote.links.length}):
                          </strong>{' '}
                          {activeNote.links.length === 0 ? (
                            <span className="lh-muted" style={{ fontSize: 12 }}>
                              none
                            </span>
                          ) : (
                            activeNote.links.map((l) =>
                              l.resolvedPath ? (
                                <button
                                  key={`${l.raw}-${l.resolvedPath}`}
                                  type="button"
                                  className="lh-wikilink lh-wikilink-resolved"
                                  onClick={() => setSelectedNotePath(l.resolvedPath!)}
                                >
                                  [[{l.title}]]
                                </button>
                              ) : (
                                <span
                                  key={l.raw}
                                  className="lh-wikilink lh-wikilink-unresolved"
                                  title="Not created yet (unresolved link)"
                                >
                                  [[{l.raw}]]
                                </span>
                              ),
                            )
                          )}
                        </div>
                      </div>

                      <MiniLocalConstellationGraph
                        centerPath={activeNote.path}
                        fullGraph={fullGraph}
                        onSelectNote={(p) => setSelectedNotePath(p)}
                      />
                    </footer>
                  </>
                ) : (
                  <div className="lh-empty-note">Select a note from the left tree to view.</div>
                )}
              </main>
            </div>
          </section>
        )}

        {/* ── 3. MEMORY TAB (Strictly Read-Only · Auto-Approved, M2.1) ────── */}
        {tab === 'memory' && (
          <section className="lh-card-stack">
            {/* Read-Only Core Profile Viewer */}
            <div className="lh-card">
              <div className="lh-card-head-row" style={{ marginBottom: 10 }}>
                <div>
                  <div className="lh-card-title">
                    Core Profile (<code>Core/Shogun.md</code>)
                  </div>
                  <div className="lh-muted" style={{ fontSize: 12 }}>
                    Pinned into every new session (CAG) for byte-identical KV prefix cache hits.
                  </div>
                </div>
                <div className="lh-token-meter-wrap">
                  <div className="lh-token-bar" aria-hidden="true">
                    <div
                      className="lh-token-bar-fill"
                      style={{
                        width: `${coreTokenPct}%`,
                        background: coreOverBudget ? '#ef4444' : undefined,
                      }}
                    />
                  </div>
                  <span
                    className="lh-mono"
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color: coreOverBudget ? '#ef4444' : '#a78bfa',
                    }}
                  >
                    {coreTokenEstimate} / {coreMaxTokens} tokens
                  </span>
                </div>
              </div>

              <div className="lh-auto-approve-banner">
                <span>
                  <strong>Auto-Approved Agent Memory:</strong> {slotShortNames.assistant}, {slotShortNames.planner}, and Distill update Core Profile and Vault notes directly. Saying <em>&ldquo;always remember X&rdquo;</em> writes directly into <code>Core/Shogun.md</code>. Use <strong>Activity → Undo</strong> to roll back any edit.
                </span>
                <span className="lh-readonly-pill lh-mono">Read-Only UI</span>
              </div>

              <div className="lh-book-meta-grid lh-book-meta-grid-wide" style={{ marginBottom: 12 }}>
                <div className="lh-meta-cell">
                  <span className="lh-meta-label">Genre (Shelf)</span>
                  <span className="lh-meta-val">
                    <span
                      className="lh-folder-dot"
                      style={{ background: '#FFF4D6', marginRight: 0 }}
                    />
                    Core/
                  </span>
                </div>
                <div className="lh-meta-cell">
                  <span className="lh-meta-label">Writer</span>
                  <span className="lh-meta-val">
                    <AuthorBadge author={coreDetail?.author ?? 'harness'} />
                  </span>
                </div>
                <div className="lh-meta-cell">
                  <span className="lh-meta-label">Last Updated</span>
                  <span className="lh-meta-val lh-mono">
                    {coreUpdated ? coreUpdated.slice(0, 16).replace('T', ' ') : '—'}
                  </span>
                </div>
                <div className="lh-meta-cell">
                  <span className="lh-meta-label">Budget</span>
                  <span className="lh-meta-val lh-mono">{coreTokenEstimate} / {coreMaxTokens} tok</span>
                </div>
              </div>

              <VaultMarkdownRenderer
                markdown={coreBody || '# Core Profile\n\n(empty)'}
                links={coreDetail?.links}
                onOpenNote={(p) => {
                  setSelectedNotePath(p)
                  setTab('notes')
                }}
              />
            </div>

            {/* Pinned Library Index (Tier-1 TOC) */}
            <div className="lh-card">
              <div className="lh-card-head-row" style={{ marginBottom: tocExpanded ? 8 : 0 }}>
                <div>
                  <div className="lh-card-title">
                    Pinned Library Index (Tier-1 TOC)
                  </div>
                  <div className="lh-muted" style={{ fontSize: 12 }}>
                    Frozen per session beneath Core Profile so every model knows which <code>Atlas/</code> hubs and <code>Notes/</code> exist without spending search turns.
                  </div>
                </div>
                <div className="lh-list-meta">
                  <span className="lh-mini-chip lh-mono">
                    {libraryToc
                      ? `${libraryToc.count}/${libraryToc.totalEligible} notes · ~${libraryToc.tokens} / 240 tokens`
                      : '0 notes · ~0 / 240 tokens'}
                  </span>
                  <button
                    type="button"
                    className="lh-btn-secondary lh-btn-sm"
                    onClick={() => setTocExpanded((v) => !v)}
                  >
                    {tocExpanded ? 'Hide' : 'Preview'}
                  </button>
                </div>
              </div>
              {tocExpanded && (
                libraryToc?.text ? (
                  <pre className="lh-toc-preview-pre lh-mono">{libraryToc.text}</pre>
                ) : (
                  <div className="lh-empty-note">
                    No <code>Atlas/</code> or <code>Notes/</code> indexed yet. Once agents save notes, their titles will appear here automatically.
                  </div>
                )
              )}
            </div>

            {/* Legacy Pending Proposals (only rendered if any legacy proposals exist) */}
            {proposals.length > 0 && (
              <div className="lh-card">
                <div className="lh-card-head-row">
                  <div className="lh-card-title">
                    Legacy Pending Profile Proposals ({proposals.length})
                  </div>
                  {proposalFeedback && (
                    <span className="lh-save-notice">{proposalFeedback}</span>
                  )}
                </div>
                <div className="lh-card-stack" style={{ marginTop: 8 }}>
                  {proposals.map((prop) => (
                    <div key={prop.id} className="lh-proposal-card">
                      <div className="lh-card-head-row">
                        <div className="lh-list-meta">
                          <AuthorBadge author={prop.author} />
                          <span className="lh-mini-chip lh-mono">op: {prop.op}</span>
                          {prop.sourceSession && (
                            <span className="lh-muted lh-mono" style={{ fontSize: 11 }}>
                              session {prop.sourceSession.slice(0, 8)}
                            </span>
                          )}
                        </div>
                        <span className="lh-muted lh-mono" style={{ fontSize: 11 }}>
                          {prop.created.slice(0, 16).replace('T', ' ')}
                        </span>
                      </div>

                      <div className="lh-proposal-diff">
                        {prop.replacesLine && (
                          <div className="lh-diff-del lh-mono">- {prop.replacesLine}</div>
                        )}
                        <div className="lh-diff-add lh-mono">+ {prop.proposedLine}</div>
                      </div>

                      <div className="lh-muted" style={{ fontSize: 12, marginBottom: 8 }}>
                        Reason: {prop.reason}
                      </div>

                      <div className="lh-list-meta">
                        <button
                          type="button"
                          className="lh-btn-primary lh-btn-sm"
                          onClick={() => {
                            void handleApproveProposal(prop.id)
                          }}
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          className="lh-btn-danger lh-btn-sm"
                          onClick={() => {
                            void handleRejectProposal(prop.id)
                          }}
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Shared Memory Books */}
            <div className="lh-card">
              <div className="lh-card-head-row" style={{ marginBottom: 10 }}>
                <div>
                  <div className="lh-card-title">
                    Shared Memory Notes ({recentMemoryNotes.length})
                  </div>
                  <div className="lh-muted" style={{ fontSize: 12 }}>
                    Durable facts and preferences written by your agents and readable across sessions.
                  </div>
                </div>
              </div>
              {recentMemoryNotes.length === 0 ? (
                <div className="lh-empty-note">No memory notes saved yet.</div>
              ) : (
                <div className="lh-mem-grid">
                  {recentMemoryNotes.map((n) => (
                    <button
                      key={n.path}
                      type="button"
                      className="lh-mem-book-card"
                      onClick={() => {
                        setSelectedNotePath(n.path)
                        setTab('notes')
                      }}
                    >
                      <div className="lh-mem-book-card-head">
                        <strong className="lh-mem-book-card-title">{n.title}</strong>
                        <span
                          className="lh-folder-dot"
                          style={{ background: '#F5C46B', marginRight: 0 }}
                        />
                      </div>
                      <div className="lh-muted lh-mono" style={{ fontSize: 11 }}>
                        {n.path}
                      </div>
                      <div className="lh-mem-book-card-foot">
                        <AuthorBadge author={n.author} />
                        <span className="lh-mono lh-muted" style={{ fontSize: 11 }}>
                          {n.updated.slice(0, 10)}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* ── 4. ACTIVITY TAB (§9.4) ──────────────────────────────────────── */}
        {tab === 'activity' && (
          <section className="lh-card-stack">
            <div className="lh-card">
              <div className="lh-inline-form">
                <span className="lh-card-title">Git Vault Activity</span>
                <select
                  className="lh-select lh-input-xs"
                  value={activityAuthor}
                  onChange={(e) => setActivityAuthor(e.target.value)}
                >
                  <option value="all">All authors</option>
                  <option value="gemma4">{slotShortNames.assistant}</option>
                  <option value="qwen4">{slotShortNames.planner}</option>
                  <option value="qwen3.8">{slotShortNames.coder}</option>
                  <option value="distill">Distill</option>
                  <option value="user">User</option>
                </select>
                <select
                  className="lh-select lh-input-xs"
                  value={activityFolder}
                  onChange={(e) => setActivityFolder(e.target.value)}
                >
                  <option value="all">All folders</option>
                  {ALL_VAULT_FOLDERS.map((f) => (
                    <option key={f} value={f}>
                      {f}/
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="lh-card">
              {activityItems.length === 0 ? (
                <div className="lh-empty-note">No matching commits in vault history.</div>
              ) : (
                <div className="lh-list">
                  {activityItems.map((act) => (
                    <div key={act.hash} className="lh-activity-entry">
                      <div className="lh-list-item">
                        <div className="lh-list-meta" style={{ flexWrap: 'wrap' }}>
                          <span className="lh-mono lh-muted">{act.shortHash}</span>
                          <AuthorBadge author={act.author} />
                          <span className="lh-mini-chip lh-mono">{act.op}</span>
                          {act.paths.map((p) => (
                            <button
                              key={p}
                              type="button"
                              className="lh-link-btn lh-mono"
                              onClick={() => {
                                if (p.endsWith('.md')) {
                                  setSelectedNotePath(p)
                                  setTab('notes')
                                }
                              }}
                            >
                              {p}
                            </button>
                          ))}
                          {act.sessionId && (
                            <span className="lh-muted lh-mono" style={{ fontSize: 11 }}>
                              (session {act.sessionId})
                            </span>
                          )}
                        </div>

                        <div className="lh-list-meta">
                          <span className="lh-mono lh-muted" style={{ fontSize: 11 }}>
                            {act.date.slice(0, 16).replace('T', ' ')}
                          </span>
                          <button
                            type="button"
                            className="lh-btn-secondary lh-btn-sm"
                            onClick={() => {
                              void handleToggleDiff(act.hash)
                            }}
                          >
                            {expandedDiffHash === act.hash ? 'Hide Diff' : 'Diff'}
                          </button>
                          {undoConfirmHash === act.hash ? (
                            <>
                              <button
                                type="button"
                                className="lh-btn-danger lh-btn-sm"
                                onClick={() => {
                                  void handleUndoCommit(act.hash)
                                }}
                              >
                                Confirm Undo
                              </button>
                              <button
                                type="button"
                                className="lh-btn-secondary lh-btn-sm"
                                onClick={() => setUndoConfirmHash(null)}
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="lh-btn-secondary lh-btn-sm"
                              onClick={() => setUndoConfirmHash(act.hash)}
                            >
                              Undo
                            </button>
                          )}
                        </div>
                      </div>

                      {expandedDiffHash === act.hash && (
                        <pre className="lh-git-diff-box lh-mono">
                          {diffTextByHash[act.hash] ?? 'Loading diff…'}
                        </pre>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
