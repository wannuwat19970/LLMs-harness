/**
 * 3D Vault Galaxy & Local Mini-Graph Engine for LLMs Harness (`lib/constellation.js`).
 *
 * - `mode: 'fullscreen'` -> Full Three.js 3D Spiral Vault Galaxy with:
 *   - Closer satellite project dwarf galaxies with distinct cosmic color palettes per slug
 *   - Fixed non-blinking background starfield (still rotates & parallax-shifts smoothly)
 *   - Real markdown stars + curved quadratic-Bezier wiki-links (zero mock nodes)
 *   - Crisp HTML LOD region & note title overlay + hover tooltip + strict WebGL disposal
 * - `mode: 'mini'` -> Lightweight 2D local neighborhood `<canvas>` graph for the Notes tab
 */
import {
  buildGalaxyLayout,
  FOLDER_META,
  normalizeGalaxyFolder,
  type LaidOutGalaxyNode,
} from './galaxy-layout.ts'
import { GalaxyInteraction } from './galaxy-interaction.ts'
import { GalaxyScene } from './galaxy-scene.ts'

export interface ConstellationNode {
  id: string
  title: string
  folder: string
  project?: string | null
  type?: string
  tags?: string[]
  created?: string
  updated: string
  trust: string
  degree: number
  isCore?: boolean
  isHub?: boolean
  ghost?: boolean
  x?: number
  y?: number
}

export interface ConstellationLink {
  source: string | ConstellationNode
  target: string | ConstellationNode
  resolved?: boolean
  crossFolder?: boolean
}

export interface ConstellationGraphData {
  nodes: ConstellationNode[]
  links: ConstellationLink[]
}

export interface ConstellationMountOptions {
  mode: 'fullscreen' | 'mini'
  accentHex?: string
  reducedMotion?: boolean
  showAllLabels?: boolean
  screensaver?: boolean
  onSelectNode?: (node: ConstellationNode | null) => void
  onDoubleClickNode?: (node: ConstellationNode) => void
  onHoverNode?: (node: ConstellationNode | null) => void
  /** Backwards-compatible aliases */
  onNodeSelect?: (node: ConstellationNode | null) => void
  onNodeOpen?: (node: ConstellationNode) => void
}

export interface ConstellationController {
  updateData: (data: ConstellationGraphData) => void
  update: (data: ConstellationGraphData) => void
  setAccent: (hex: string) => void
  setOptions: (patch: { reducedMotion?: boolean; showAllLabels?: boolean; screensaver?: boolean }) => void
  focus: (nodeId: string) => void
  resetCamera: () => void
  highlightSearch: (matchedIds: readonly string[]) => void
  flareNode: (nodeId: string) => void
  resize: () => void
  pause: () => void
  resume: () => void
  dispose: () => void
}

function toConstellationNode(n: LaidOutGalaxyNode): ConstellationNode {
  return {
    id: n.id,
    title: n.title,
    folder: n.rawFolder || n.folder,
    project: n.project,
    type: n.type,
    tags: n.tags,
    updated: n.updated,
    trust: n.trust,
    degree: n.degree,
    isCore: n.isCore,
    isHub: n.isHub,
    ghost: n.ghost,
  }
}

/* ── Fullscreen Three.js 3D Vault Galaxy ─────────────────────────────────── */

function mountGalaxy3D(
  container: HTMLElement,
  initialData: ConstellationGraphData,
  opts: ConstellationMountOptions,
): ConstellationController {
  const onSelect = opts.onSelectNode ?? opts.onNodeSelect
  const onDoubleClick = opts.onDoubleClickNode ?? opts.onNodeOpen
  const onHover = opts.onHoverNode

  container.style.position = 'relative'
  container.style.overflow = 'hidden'
  container.style.background = '#050508'

  const stageEl = document.createElement('div')
  stageEl.style.position = 'absolute'
  stageEl.style.inset = '0'
  container.appendChild(stageEl)

  const labelLayer = document.createElement('div')
  labelLayer.className = 'lh-galaxy-lod-layer'
  labelLayer.style.position = 'absolute'
  labelLayer.style.inset = '0'
  labelLayer.style.pointerEvents = 'none'
  labelLayer.style.overflow = 'hidden'
  labelLayer.style.zIndex = '4'
  container.appendChild(labelLayer)

  const tooltipEl = document.createElement('div')
  tooltipEl.className = 'lh-galaxy-tooltip'
  tooltipEl.style.display = 'none'
  container.appendChild(tooltipEl)

  const scene = new GalaxyScene(stageEl, opts.accentHex || '#8b5cf6')
  scene.setReducedMotion(Boolean(opts.reducedMotion))

  let showAllLabels = opts.showAllLabels ?? true
  let screensaver = Boolean(opts.screensaver)
  let paused = false
  let disposed = false
  let rafId = 0

  const interaction = new GalaxyInteraction(scene, {
    onHover: (node, clientX, clientY) => {
      onHover?.(node ? toConstellationNode(node) : null)
      if (!node || screensaver) {
        tooltipEl.style.display = 'none'
        return
      }
      const rect = container.getBoundingClientRect()
      const lx = Math.min(rect.width - 230, Math.max(12, clientX - rect.left + 14))
      const ly = Math.min(rect.height - 68, Math.max(12, clientY - rect.top + 14))
      const swatch =
        node.folder === 'ghost'
          ? '#64748b'
          : (FOLDER_META[node.folder]?.swatch ?? '#93c5fd')
      tooltipEl.innerHTML = ''
      const row = document.createElement('div')
      row.className = 'lh-galaxy-tt-head'
      const dot = document.createElement('span')
      dot.className = 'lh-galaxy-tt-dot'
      dot.style.background = swatch
      const title = document.createElement('span')
      title.className = 'lh-galaxy-tt-title'
      title.textContent = node.title
      row.append(dot, title)

      const meta = document.createElement('div')
      meta.className = 'lh-galaxy-tt-meta'
      meta.textContent = `${node.folder}${node.project ? `/${node.project}` : ''} · ${node.degree} link${node.degree === 1 ? '' : 's'}`

      tooltipEl.append(row, meta)
      tooltipEl.style.left = `${lx}px`
      tooltipEl.style.top = `${ly}px`
      tooltipEl.style.display = 'block'
    },
    onSelect: (node) => {
      onSelect?.(node ? toConstellationNode(node) : null)
    },
    onDoubleClick: (node) => {
      onDoubleClick?.(toConstellationNode(node))
    },
  })
  interaction.setScreensaver(screensaver)

  // Pooled DOM elements for projected LOD labels (zero GC churn per frame)
  const regionEls = new Map<string, HTMLDivElement>()
  const noteEls = new Map<string, HTMLDivElement>()

  function getOrCreateRegionEl(id: string, label: string, swatch: string): HTMLDivElement {
    let el = regionEls.get(id)
    if (!el) {
      el = document.createElement('div')
      el.className = 'lh-galaxy-region-badge'
      const dot = document.createElement('span')
      dot.className = 'lh-galaxy-region-dot'
      dot.style.background = swatch
      const txt = document.createElement('span')
      txt.textContent = label
      el.append(dot, txt)
      labelLayer.appendChild(el)
      regionEls.set(id, el)
    }
    return el
  }

  function getOrCreateNoteEl(id: string, title: string, isHub: boolean): HTMLDivElement {
    let el = noteEls.get(id)
    if (!el) {
      el = document.createElement('div')
      el.className = isHub ? 'lh-galaxy-note-label lh-galaxy-note-label-hub' : 'lh-galaxy-note-label'
      el.textContent = title
      labelLayer.appendChild(el)
      noteEls.set(id, el)
    } else if (el.textContent !== title) {
      el.textContent = title
    }
    return el
  }

  function updateLodLabels(): void {
    const lod = scene.getLodProjectionData(interaction.controls.target)
    const placedBoxes: Array<{ x1: number; y1: number; x2: number; y2: number }> = []
    const overlaps = (x1: number, y1: number, x2: number, y2: number) =>
      placedBoxes.some((b) => !(x2 < b.x1 || x1 > b.x2 || y2 < b.y1 || y1 > b.y2))

    const usedRegions = new Set<string>()
    const usedNotes = new Set<string>()

    if (!screensaver) {
      // Zoom-level LOD:
      // - Zoomed out (camOrbitDist >= 145): show ONLY folder/region names (no markdown note titles unless hovered/selected)
      // - Transition (108..145): smoothly cross-fade region pills out and markdown note titles in
      // - Zoomed in (camOrbitDist <= 108): show individual markdown note titles
      const regionOpacity = showAllLabels
        ? Math.max(0, Math.min(1, (lod.camOrbitDist - 108) / 37)) * 0.88
        : 0
      const noteLodOpacity = showAllLabels
        ? Math.max(0, Math.min(1, (145 - lod.camOrbitDist) / 42)) * 0.92
        : 0

      // 1. Region/folder pills take priority when zoomed out
      if (regionOpacity > 0.03) {
        for (const r of lod.regions) {
          if (r.sy < 58 || r.sy > scene.height - 60) continue
          const estW = r.label.length * 7.4 + 28
          const estH = 22
          const x1 = r.sx - estW / 2
          const y1 = r.sy - estH / 2
          if (overlaps(x1 - 4, y1 - 4, x1 + estW + 4, y1 + estH + 4)) continue
          const el = getOrCreateRegionEl(r.id, r.label, r.swatch)
          el.style.transform = `translate3d(${r.sx.toFixed(1)}px, ${r.sy.toFixed(1)}px, 0) translate(-50%, -50%)`
          el.style.opacity = regionOpacity.toFixed(2)
          el.style.display = 'inline-flex'
          placedBoxes.push({ x1, y1, x2: x1 + estW, y2: y1 + estH })
          usedRegions.add(r.id)
        }
      }

      // 2. Individual markdown note titles (only when zoomed in, or actively hovered/selected)
      const sortedNotes = [...lod.notes].sort((a, b) => {
        if (a.isSelected !== b.isSelected) return a.isSelected ? -1 : 1
        if (a.isHovered !== b.isHovered) return a.isHovered ? -1 : 1
        if (a.node.isCore !== b.node.isCore) return a.node.isCore ? -1 : 1
        if (a.node.degree !== b.node.degree) return b.node.degree - a.node.degree
        return a.camDist - b.camDist
      })

      const maxNotes = scene.layout?.isCompactVault ? 32 : 20
      let shownNotes = 0

      for (const item of sortedNotes) {
        const isFocus = item.isSelected || item.isHovered
        if (!isFocus && noteLodOpacity <= 0.03) continue
        if (!isFocus && shownNotes >= maxNotes) continue
        if (item.sy < 54 || item.sy > scene.height - 54) continue

        const labelText = item.node.title.length > 32 ? `${item.node.title.slice(0, 31)}…` : item.node.title
        const estW = Math.min(210, labelText.length * 6.5 + 18)
        const estH = 20
        const x1 = item.sx - estW / 2
        const y1 = item.sy + 10
        const x2 = x1 + estW
        const y2 = y1 + estH

        if (!isFocus && overlaps(x1 - 4, y1 - 3, x2 + 4, y2 + 3)) {
          continue
        }

        const el = getOrCreateNoteEl(item.node.id, labelText, item.node.isCore || item.node.isHub)
        el.style.transform = `translate3d(${item.sx.toFixed(1)}px, ${(item.sy + 12).toFixed(1)}px, 0) translateX(-50%)`
        el.style.opacity = isFocus ? '1' : noteLodOpacity.toFixed(2)
        el.style.display = 'block'
        el.classList.toggle('lh-galaxy-note-label-active', isFocus)
        placedBoxes.push({ x1, y1, x2, y2 })
        usedNotes.add(item.node.id)
        if (!isFocus) shownNotes++
      }
    }

    for (const [id, el] of regionEls.entries()) {
      if (!usedRegions.has(id)) el.style.display = 'none'
    }
    for (const [id, el] of noteEls.entries()) {
      if (!usedNotes.has(id)) el.style.display = 'none'
    }
  }

  function applyData(data: ConstellationGraphData, animateDiff: boolean): void {
    const layout = buildGalaxyLayout(data)
    scene.setLayout(layout, { animateDiff })
  }

  applyData(initialData, false)

  const handleResize = () => {
    if (disposed) return
    const w = container.clientWidth
    const h = container.clientHeight
    if (w > 0 && h > 0) {
      scene.resize(w, h)
    }
  }

  const ro = new ResizeObserver(handleResize)
  ro.observe(container)
  window.addEventListener('resize', handleResize)

  let prevMs = performance.now()
  function frame(nowMs: number): void {
    if (disposed) return
    rafId = requestAnimationFrame(frame)
    if (paused) {
      prevMs = nowMs
      return
    }
    const dt = (nowMs - prevMs) / 1000
    prevMs = nowMs

    interaction.update(dt)
    scene.update(dt, {
      screensaver,
      cameraTarget: interaction.controls.target,
    })
    updateLodLabels()
    scene.render()
  }
  rafId = requestAnimationFrame(frame)

  const controller: ConstellationController = {
    updateData(data) {
      applyData(data, true)
    },
    update(data) {
      applyData(data, true)
    },
    setAccent(hex) {
      scene.setAccent(hex)
    },
    setOptions(patch) {
      if (patch.reducedMotion !== undefined) {
        scene.setReducedMotion(patch.reducedMotion)
      }
      if (patch.showAllLabels !== undefined) {
        showAllLabels = patch.showAllLabels
      }
      if (patch.screensaver !== undefined) {
        screensaver = patch.screensaver
        interaction.setScreensaver(screensaver)
        if (screensaver) tooltipEl.style.display = 'none'
      }
    },
    focus(nodeId) {
      const rec = scene.starRecords.get(nodeId)
      if (!rec) return
      scene.setSelectedId(nodeId)
      scene.flareNode(nodeId)
      interaction.flyToNode(nodeId)
      onSelect?.(toConstellationNode(rec.node))
    },
    resetCamera() {
      scene.setSelectedId(null)
      interaction.resetView(false)
    },
    highlightSearch(matchedIds) {
      scene.setSearchHighlight(matchedIds)
    },
    flareNode(nodeId) {
      scene.flareNode(nodeId)
    },
    resize: handleResize,
    pause() {
      paused = true
    },
    resume() {
      paused = false
    },
    dispose() {
      if (disposed) return
      disposed = true
      cancelAnimationFrame(rafId)
      ro.disconnect()
      window.removeEventListener('resize', handleResize)
      interaction.dispose()
      scene.dispose()
      labelLayer.remove()
      tooltipEl.remove()
      stageEl.remove()
      regionEls.clear()
      noteEls.clear()
    },
  }

  return controller
}

/* ── Lightweight 2D Mini-Graph for Notes Tab Sidebar ─────────────────────── */

function mountMiniGraph2D(
  container: HTMLElement,
  initialData: ConstellationGraphData,
  opts: ConstellationMountOptions,
): ConstellationController {
  const onSelect = opts.onSelectNode ?? opts.onNodeSelect
  const onDoubleClick = opts.onDoubleClickNode ?? opts.onNodeOpen

  const canvas = document.createElement('canvas')
  canvas.style.display = 'block'
  canvas.style.width = '100%'
  canvas.style.height = '100%'
  container.appendChild(canvas)
  const ctx = canvas.getContext('2d')!

  let accent = opts.accentHex || '#8b5cf6'
  let disposed = false
  let width = Math.max(120, container.clientWidth || 240)
  let height = Math.max(120, container.clientHeight || 190)

  interface MiniNode {
    raw: ConstellationNode
    x: number
    y: number
    color: string
    r: number
  }
  let nodes: MiniNode[] = []
  let links: Array<{ a: MiniNode; b: MiniNode }> = []
  let hovered: MiniNode | null = null
  let selectedId: string | null = null

  function layoutData(data: ConstellationGraphData): void {
    const rawNodes = data?.nodes ?? []
    const cx = width / 2
    const cy = height / 2
    const rad = Math.min(width, height) * 0.34
    const byId = new Map<string, MiniNode>()

    nodes = rawNodes.map((n, i) => {
      const f = normalizeGalaxyFolder(n.folder, n.ghost)
      const color = f === 'ghost' ? '#64748b' : (FOLDER_META[f]?.swatch ?? '#93c5fd')
      const isCenter = i === 0
      const angle = rawNodes.length > 1 ? ((i - 1) / Math.max(1, rawNodes.length - 1)) * Math.PI * 2 - Math.PI / 2 : 0
      const item: MiniNode = {
        raw: n,
        x: isCenter ? cx : cx + Math.cos(angle) * rad,
        y: isCenter ? cy : cy + Math.sin(angle) * rad,
        color,
        r: isCenter ? 5.5 : 3.8,
      }
      byId.set(n.id, item)
      return item
    })

    links = []
    for (const l of data?.links ?? []) {
      const s = typeof l.source === 'string' ? l.source : l.source.id
      const t = typeof l.target === 'string' ? l.target : l.target.id
      const a = byId.get(s)
      const b = byId.get(t)
      if (a && b) links.push({ a, b })
    }
    draw()
  }

  function draw(): void {
    if (disposed) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, width, height)
    ctx.fillStyle = '#07080d'
    ctx.fillRect(0, 0, width, height)

    ctx.lineWidth = 1
    for (const l of links) {
      ctx.strokeStyle = 'rgba(125, 165, 255, 0.34)'
      ctx.beginPath()
      ctx.moveTo(l.a.x, l.a.y)
      ctx.lineTo(l.b.x, l.b.y)
      ctx.stroke()
    }

    ctx.font = '11px system-ui, -apple-system, sans-serif'
    ctx.textAlign = 'center'
    for (const n of nodes) {
      const isActive = n === hovered || n.raw.id === selectedId
      ctx.beginPath()
      ctx.arc(n.x, n.y, isActive ? n.r + 2 : n.r, 0, Math.PI * 2)
      ctx.fillStyle = isActive ? accent : n.color
      ctx.fill()

      const lbl = n.raw.title.length > 18 ? `${n.raw.title.slice(0, 17)}…` : n.raw.title
      ctx.fillStyle = isActive ? '#ffffff' : 'rgba(218, 224, 240, 0.78)'
      ctx.fillText(lbl, n.x, n.y + n.r + 13)
    }
  }

  function hitTest(clientX: number, clientY: number): MiniNode | null {
    const rect = canvas.getBoundingClientRect()
    const x = clientX - rect.left
    const y = clientY - rect.top
    for (const n of nodes) {
      if (Math.hypot(n.x - x, n.y - y) <= 13) return n
    }
    return null
  }

  const onMove = (e: MouseEvent) => {
    const h = hitTest(e.clientX, e.clientY)
    if (h !== hovered) {
      hovered = h
      canvas.style.cursor = h ? 'pointer' : 'default'
      draw()
    }
  }
  const onClick = (e: MouseEvent) => {
    const h = hitTest(e.clientX, e.clientY)
    if (h) {
      selectedId = h.raw.id
      draw()
      onSelect?.(h.raw)
    }
  }
  const onDbl = (e: MouseEvent) => {
    const h = hitTest(e.clientX, e.clientY)
    if (h) onDoubleClick?.(h.raw)
  }

  canvas.addEventListener('mousemove', onMove)
  canvas.addEventListener('click', onClick)
  canvas.addEventListener('dblclick', onDbl)

  const handleResize = () => {
    width = Math.max(120, container.clientWidth || 240)
    height = Math.max(120, container.clientHeight || 190)
    layoutData(initialData)
  }
  const ro = new ResizeObserver(handleResize)
  ro.observe(container)

  layoutData(initialData)

  return {
    updateData: (data) => {
      initialData = data
      layoutData(data)
    },
    update: (data) => {
      initialData = data
      layoutData(data)
    },
    setAccent(hex) {
      accent = hex
      draw()
    },
    setOptions() {},
    focus(id) {
      selectedId = id
      draw()
    },
    resetCamera() {
      selectedId = null
      draw()
    },
    highlightSearch() {},
    flareNode() {},
    resize: handleResize,
    pause() {},
    resume() {},
    dispose() {
      disposed = true
      ro.disconnect()
      canvas.removeEventListener('mousemove', onMove)
      canvas.removeEventListener('click', onClick)
      canvas.removeEventListener('dblclick', onDbl)
      canvas.remove()
    },
  }
}

export function mount(
  container: HTMLElement,
  data: ConstellationGraphData,
  opts: ConstellationMountOptions,
): ConstellationController {
  if (opts.mode === 'mini') {
    return mountMiniGraph2D(container, data, opts)
  }
  return mountGalaxy3D(container, data, opts)
}
