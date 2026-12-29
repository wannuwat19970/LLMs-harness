/**
 * Deterministic seeded organic 3D galaxy layout & color synthesis for LLMs Harness Vault Galaxy.
 *
 * Adapted from `prototypes/vault-galaxy/src/layout.js` for the real 5-zone Obsidian Vault
 * (`Core`, `Atlas`, `Notes`, `Projects/<slug>`, `Daily`) with:
 * - Closer satellite project mini-galaxies orbiting tightly along the main spiral disc
 * - Distinct multi-hue astronomical palettes per project slug (no two satellites look identical)
 * - Prominent real-note sizing when the vault is young/compact (zero fake/mock notes)
 */
import * as THREE from 'three'

export type GalaxyFolder = 'Core' | 'Atlas' | 'Notes' | 'Projects' | 'Daily' | 'ghost'

export const FOLDERS: readonly Exclude<GalaxyFolder, 'ghost'>[] = [
  'Core',
  'Atlas',
  'Notes',
  'Projects',
  'Daily',
]

export interface FolderMetaEntry {
  label: string
  description: string
  swatch: string
}

export const FOLDER_META: Record<Exclude<GalaxyFolder, 'ghost'>, FolderMetaEntry> = {
  Core: {
    label: 'Core',
    description: 'Galactic nucleus (Shogun & Home)',
    swatch: '#fde6b4',
  },
  Atlas: {
    label: 'Atlas',
    description: 'Inner spiral Maps of Content',
    swatch: '#fbbf24',
  },
  Notes: {
    label: 'Notes',
    description: 'Main asymmetric spiral disc (clustered by tag)',
    swatch: '#60a5fa',
  },
  Projects: {
    label: 'Projects',
    description: 'Satellite nebula mini-galaxies',
    swatch: '#38bdf8',
  },
  Daily: {
    label: 'Daily',
    description: 'Outer chronological halo stream',
    swatch: '#818cf8',
  },
}

export interface ProjectNebulaPalette {
  name: string
  swatch: string
  starCore: string
  innerColors: readonly [string, string, string]
  filamentColors: readonly [string, string, string, string]
  microCore: string
  microWarm: string
  microAccent: string
}

/** 6 distinct cosmic palettes so each satellite project galaxy has its own visual identity. */
export const PROJECT_PALETTES: readonly ProjectNebulaPalette[] = [
  {
    name: 'Crab Lagoon',
    swatch: '#38bdf8',
    starCore: '#7be9ff',
    innerColors: ['#38bdf8', '#22d3ee', '#7dd3fc'],
    filamentColors: ['#ff6424', '#ffa438', '#e04222', '#ffc252'],
    microCore: '#67e8f9',
    microWarm: '#ff9147',
    microAccent: '#ffd37d',
  },
  {
    name: 'Carina Amethyst',
    swatch: '#c084fc',
    starCore: '#e9d5ff',
    innerColors: ['#a78bfa', '#c084fc', '#e879f9'],
    filamentColors: ['#ec4899', '#9333ea', '#f472b6', '#8b5cf6'],
    microCore: '#d8b4fe',
    microWarm: '#f472b6',
    microAccent: '#c084fc',
  },
  {
    name: 'Emerald Veil',
    swatch: '#34d399',
    starCore: '#a7f3d0',
    innerColors: ['#34d399', '#2dd4bf', '#6ee7b7'],
    filamentColors: ['#10b981', '#0ea5e9', '#14b8a6', '#38bdf8'],
    microCore: '#6ee7b7',
    microWarm: '#2dd4bf',
    microAccent: '#7dd3fc',
  },
  {
    name: 'Solar Rosette',
    swatch: '#fbbf24',
    starCore: '#fef08a',
    innerColors: ['#fbbf24', '#f59e0b', '#fde68a'],
    filamentColors: ['#f43f5e', '#fb7185', '#ea580c', '#fbbf24'],
    microCore: '#fde68a',
    microWarm: '#fb7185',
    microAccent: '#fb923c',
  },
  {
    name: 'Sapphire Ring',
    swatch: '#60a5fa',
    starCore: '#bfdbfe',
    innerColors: ['#60a5fa', '#3b82f6', '#93c5fd'],
    filamentColors: ['#6366f1', '#2563eb', '#38bdf8', '#818cf8'],
    microCore: '#93c5fd',
    microWarm: '#818cf8',
    microAccent: '#67e8f9',
  },
  {
    name: 'Helix Sunset',
    swatch: '#fb923c',
    starCore: '#fed7aa',
    innerColors: ['#fb923c', '#f472b6', '#fdba74'],
    filamentColors: ['#8b5cf6', '#ec4899', '#f97316', '#a855f7'],
    microCore: '#fdba74',
    microWarm: '#f472b6',
    microAccent: '#c084fc',
  },
]

export interface ProjectSlot {
  angle: number
  radius: number
  elevation: number
  tiltX: number
  tiltZ: number
}

export const SPIRAL_ARMS = [
  { baseAngle: 0.12, minR: 15, maxR: 96, wind: 0.04, warpAmp: 12.5, phase: 0.4 },
  { baseAngle: 2.48, minR: 16, maxR: 84, wind: 0.046, warpAmp: 14.0, phase: 2.1 },
  { baseAngle: 4.22, minR: 19, maxR: 74, wind: 0.036, warpAmp: 11.5, phase: 4.2 },
] as const

export function hashString(str: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0
  return function rng() {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function randGaussian(rng: () => number): number {
  const u1 = Math.max(1e-6, rng())
  const u2 = rng()
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2)
}

export function normalizeGalaxyFolder(folder: string | undefined, ghost?: boolean): GalaxyFolder {
  if (ghost || folder === 'ghost') return 'ghost'
  const lower = (folder || '').toLowerCase()
  if (lower === 'core' || lower === 'profile') return 'Core'
  if (lower === 'atlas') return 'Atlas'
  if (lower === 'projects') return 'Projects'
  if (lower === 'daily' || lower === 'journal') return 'Daily'
  return 'Notes'
}

export function getProjectPalette(slug: string, indexOverride?: number): ProjectNebulaPalette {
  const idx =
    typeof indexOverride === 'number'
      ? indexOverride % PROJECT_PALETTES.length
      : hashString(`palette:${slug}`) % PROJECT_PALETTES.length
  return PROJECT_PALETTES[idx]!
}

export function evalAsymmetricArmPoint(
  armIdx: number,
  radialT: number,
  angularOffset = 0,
  radialOffset = 0,
  yOffset = 0,
): THREE.Vector3 {
  const arm = SPIRAL_ARMS[armIdx % SPIRAL_ARMS.length]!
  const clampedT = Math.max(0.0, Math.min(1.15, radialT))
  const rawR = arm.minR + clampedT * (arm.maxR - arm.minR) + radialOffset
  const wobbleR =
    Math.sin(clampedT * 5.2 + arm.phase) * (arm.warpAmp * 0.45) +
    Math.cos(clampedT * 9.5 + arm.phase * 1.7) * (arm.warpAmp * 0.22)
  const r = Math.max(12, rawR + wobbleR)

  const wobbleTheta =
    Math.sin(r * 0.065 + arm.phase) * 0.21 +
    Math.cos(r * 0.13 - arm.phase * 0.8) * 0.11
  const theta = arm.baseAngle + arm.wind * r + wobbleTheta + angularOffset

  const discWarp = Math.sin(theta * 1.5 + 0.6) * (clampedT * 2.2)
  return new THREE.Vector3(Math.cos(theta) * r, yOffset + discWarp, Math.sin(theta) * r)
}

export function getProjectSlot(slug: string): ProjectSlot {
  const rng = createSeededRng(hashString(`project:${slug}`))
  return {
    angle: rng() * Math.PI * 2,
    radius: 76 + rng() * 24,
    elevation: (rng() - 0.5) * 28,
    tiltX: (rng() - 0.5) * 0.8,
    tiltZ: (rng() - 0.5) * 0.8,
  }
}

export function getProjectCenter(slug: string): THREE.Vector3 {
  const slot = getProjectSlot(slug)
  return new THREE.Vector3(
    Math.cos(slot.angle) * slot.radius,
    slot.elevation,
    Math.sin(slot.angle) * slot.radius,
  )
}

function parseTimestamp(iso: string | undefined, fallbackMs: number): number {
  if (!iso) return fallbackMs
  const ms = Date.parse(iso)
  return Number.isFinite(ms) ? ms : fallbackMs
}

export interface RawVaultGraphNode {
  id: string
  title: string
  folder: string
  project?: string | null
  type?: string
  tags?: string[]
  degree?: number
  created?: string
  updated?: string
  modified?: string
  trust?: string
  isCore?: boolean
  isHub?: boolean
  ghost?: boolean
}

export interface RawVaultGraphLink {
  source: string | { id: string }
  target: string | { id: string }
}

export interface RawVaultGraphPayload {
  nodes: RawVaultGraphNode[]
  links: RawVaultGraphLink[]
}

export interface LaidOutGalaxyNode {
  id: string
  title: string
  folder: GalaxyFolder
  rawFolder: string
  project: string | null
  type: string
  tags: string[]
  updated: string
  trust: string
  isCore: boolean
  isHub: boolean
  ghost: boolean
  degree: number
  ageNorm: number
  position: THREE.Vector3
  color: THREE.Color
  size: number
  brightness: number
  hasSpikes: boolean
  phase: number
  neighbors: string[]
}

export interface GalaxyLinkItem {
  source: string
  target: string
  isBridge: boolean
  ghost: boolean
}

export interface GalaxyTagLinkItem {
  source: string
  target: string
  tag: string
}

export interface GalaxyRegionAnchor {
  id: string
  label: string
  folder: Exclude<GalaxyFolder, 'ghost'>
  position: THREE.Vector3
  swatch: string
}

export interface GalaxyLayoutResult {
  nodes: LaidOutGalaxyNode[]
  nodeById: Map<string, LaidOutGalaxyNode>
  links: GalaxyLinkItem[]
  tagLinks: GalaxyTagLinkItem[]
  projectSlugs: string[]
  projectPaletteIndex: Map<string, number>
  regionAnchors: GalaxyRegionAnchor[]
  isCompactVault: boolean
}

export function computeNodePosition(node: RawVaultGraphNode): THREE.Vector3 {
  const rng = createSeededRng(hashString(node.id))
  const folder = normalizeGalaxyFolder(node.folder, node.ghost)

  if (folder === 'Core') {
    if (node.id === 'Core/Shogun.md' || node.isCore || node.title === 'Shogun') {
      return new THREE.Vector3(0, 0, 0)
    }
    if (node.id === 'Core/Home.md' || node.title === 'Vault Home' || node.title === 'Home') {
      return new THREE.Vector3(7.4, 1.8, -3.6)
    }
    const r = 5.0 + rng() * 7.0
    const theta = rng() * Math.PI * 2
    const phi = Math.acos(2 * rng() - 1)
    return new THREE.Vector3(
      r * Math.sin(phi) * Math.cos(theta),
      r * Math.cos(phi) * 0.72,
      r * Math.sin(phi) * Math.sin(theta),
    )
  }

  if (folder === 'Atlas') {
    const tag = (node.tags && node.tags[0]) || node.title || node.id
    const tagHash = hashString(`atlas:${tag}`)
    const armIdx = tagHash % SPIRAL_ARMS.length
    const radialT = 0.08 + ((tagHash % 100) / 100) * 0.24
    const angJitter = (rng() - 0.5) * 0.45
    const radJitter = (rng() - 0.5) * 4.5
    const y = (rng() - 0.5) * 4.5
    return evalAsymmetricArmPoint(armIdx, radialT, angJitter, radJitter, y)
  }

  if (folder === 'Projects') {
    const slug = node.project || node.id.split('/')[1] || 'default'
    const slot = getProjectSlot(slug)
    const center = getProjectCenter(slug)
    const isStatus = node.id.endsWith('/STATUS.md') || node.title.endsWith('STATUS')
    if (isStatus) {
      return center
    }

    const projRng = createSeededRng(hashString(`proj-shape:${slug}`))
    const eccX = 0.76 + projRng() * 0.55
    const eccZ = 0.76 + projRng() * 0.55
    const r = 3.6 + Math.pow(rng(), 0.74) * 11.5
    const theta = rng() * Math.PI * 2
    const local = new THREE.Vector3(
      Math.cos(theta) * r * eccX,
      randGaussian(rng) * 2.5,
      Math.sin(theta) * r * eccZ,
    )
    local.applyEuler(new THREE.Euler(slot.tiltX, projRng() * Math.PI, slot.tiltZ))
    return center.add(local)
  }

  if (folder === 'Daily') {
    const anchorMs = Date.UTC(2026, 9, 24, 0, 0, 0)
    const match = node.id.match(/(\d{4}-\d{2}-\d{2})/)
    const dayMs = match
      ? Date.parse(`${match[1]}T00:00:00Z`)
      : parseTimestamp(node.created || node.updated, anchorMs)
    const dayOffset = (dayMs - anchorMs) / 86400_000

    const streamBreaks = Math.floor(dayOffset / 14) * 0.28
    const baseAngle = (dayOffset / 50) * Math.PI * 1.72 - Math.PI * 0.72 + streamBreaks
    const angle = baseAngle + Math.sin(dayOffset * 0.45) * 0.09 + (rng() - 0.5) * 0.16

    const streamWave = Math.sin(angle * 2.3 + 0.7) * 12.0 + Math.cos(angle * 3.7 - 0.5) * 7.5
    const r = 92 + streamWave + randGaussian(rng) * 6.5
    const waveY = Math.sin(angle * 1.8 + 0.9) * 8.0 + randGaussian(rng) * 2.6

    const pos = new THREE.Vector3(
      Math.cos(angle) * r * 1.1,
      waveY,
      Math.sin(angle) * r * 0.84,
    )
    pos.applyEuler(new THREE.Euler(0.14, 0.22, -0.11))
    return pos
  }

  if (folder === 'ghost') {
    const armIdx = hashString(node.id) % SPIRAL_ARMS.length
    const radialT = 0.52 + rng() * 0.45
    return evalAsymmetricArmPoint(armIdx, radialT, (rng() - 0.5) * 0.65, (rng() - 0.5) * 9, (rng() - 0.5) * 6)
  }

  // Notes: asymmetric spiral disc sub-clustered by first tag + ~22% inter-arm scatter
  const firstTag = (node.tags && node.tags[0]) || 'general'
  const tagSeed = hashString(`tag:${firstTag}`)
  const tagRng = createSeededRng(tagSeed)
  const armIdx = tagSeed % SPIRAL_ARMS.length
  const clusterRadialBias = 0.16 + tagRng() * 0.64
  const clusterAngularJitter = (tagRng() - 0.5) * 0.26

  const isOffArm = rng() < 0.2
  const radialT = Math.min(1.04, Math.max(0.06, clusterRadialBias + randGaussian(rng) * 0.14))
  const angScatter = randGaussian(rng) * (isOffArm ? 0.72 : 0.22 + 0.12 * (1 - radialT))
  const radScatter = randGaussian(rng) * (isOffArm ? 9.5 : 4.2)
  const thickness = 3.2 - radialT * 1.0
  const y = randGaussian(rng) * thickness

  return evalAsymmetricArmPoint(armIdx, radialT, clusterAngularJitter + angScatter, radScatter, y)
}

export function computeNodeColor(
  node: RawVaultGraphNode,
  ageNorm: number,
  projectPaletteIndex?: Map<string, number>,
): THREE.Color {
  const folder = normalizeGalaxyFolder(node.folder, node.ghost)

  if (folder === 'ghost') {
    return new THREE.Color('#64748b')
  }

  const deepOrange = new THREE.Color('#ff7526')
  const warmAmber = new THREE.Color('#ffb54f')
  const ivoryWhite = new THREE.Color('#fff0d2')
  const blueWhite = new THREE.Color('#78b8ff')

  let ageColor: THREE.Color
  if (ageNorm < 0.38) {
    ageColor = deepOrange.clone().lerp(warmAmber, ageNorm / 0.38)
  } else if (ageNorm < 0.72) {
    ageColor = warmAmber.clone().lerp(ivoryWhite, (ageNorm - 0.38) / 0.34)
  } else {
    ageColor = ivoryWhite.clone().lerp(blueWhite, (ageNorm - 0.72) / 0.28)
  }

  if (folder === 'Core') {
    if (node.id === 'Core/Shogun.md' || node.isCore || node.title === 'Shogun') {
      return new THREE.Color('#fff5de')
    }
    return new THREE.Color('#ffdca3')
  }

  if (folder === 'Atlas') {
    return new THREE.Color('#ffbe47').lerp(ageColor, 0.3)
  }

  if (folder === 'Projects') {
    const slug = node.project || node.id.split('/')[1] || 'default'
    const pal = getProjectPalette(slug, projectPaletteIndex?.get(slug))
    const isStatus = node.id.endsWith('/STATUS.md') || node.title.endsWith('STATUS')
    if (isStatus) {
      return new THREE.Color(pal.starCore)
    }
    return new THREE.Color(pal.microWarm).lerp(new THREE.Color(pal.swatch), 0.25 + 0.65 * ageNorm)
  }

  if (folder === 'Daily') {
    return new THREE.Color('#60a5fa').lerp(new THREE.Color('#a5b4fc'), ageNorm * 0.55)
  }

  return ageColor.clone().lerp(new THREE.Color('#93c5fd'), 0.16)
}

export function computeRegionAnchors(
  nodes: readonly LaidOutGalaxyNode[],
  projectSlugs: readonly string[],
  projectPaletteIndex: Map<string, number>,
): GalaxyRegionAnchor[] {
  const buckets: Record<'Core' | 'Atlas' | 'Notes' | 'Daily', THREE.Vector3[]> = {
    Core: [],
    Atlas: [],
    Notes: [],
    Daily: [],
  }
  for (const n of nodes) {
    if (n.folder === 'Core' || n.folder === 'Atlas' || n.folder === 'Notes' || n.folder === 'Daily') {
      buckets[n.folder].push(n.position)
    }
  }

  const avgPos = (pts: readonly THREE.Vector3[], fallback: THREE.Vector3): THREE.Vector3 => {
    if (!pts.length) return fallback
    const sum = new THREE.Vector3()
    for (const p of pts) sum.add(p)
    return sum.divideScalar(pts.length)
  }

  const anchors: GalaxyRegionAnchor[] = []

  if (buckets.Core.length > 0) {
    anchors.push({
      id: 'region:Core',
      label: 'Core',
      folder: 'Core',
      position: new THREE.Vector3(0, 12, 0),
      swatch: FOLDER_META.Core.swatch,
    })
  }

  if (buckets.Atlas.length > 0) {
    let bestAtlas = buckets.Atlas[0]!
    let bestRadial = -Infinity
    for (const p of buckets.Atlas) {
      const d = Math.hypot(p.x, p.z)
      if (d > bestRadial) {
        bestRadial = d
        bestAtlas = p
      }
    }
    anchors.push({
      id: 'region:Atlas',
      label: 'Atlas',
      folder: 'Atlas',
      position: new THREE.Vector3(bestAtlas.x, bestAtlas.y + 8, bestAtlas.z),
      swatch: FOLDER_META.Atlas.swatch,
    })
  }

  if (buckets.Notes.length > 0) {
    const notesPos =
      buckets.Notes.length <= 16
        ? avgPos(buckets.Notes, evalAsymmetricArmPoint(0, 0.56, 0, 0, 8)).add(new THREE.Vector3(0, 9, 0))
        : evalAsymmetricArmPoint(0, 0.58, 0, 0, 8)
    anchors.push({
      id: 'region:Notes',
      label: 'Notes',
      folder: 'Notes',
      position: notesPos,
      swatch: FOLDER_META.Notes.swatch,
    })
  }

  if (buckets.Daily.length > 0) {
    let bestDaily = buckets.Daily[0]!
    let bestScore = -Infinity
    for (const p of buckets.Daily) {
      const score = p.z * 0.8 + p.x * 0.5
      if (score > bestScore) {
        bestScore = score
        bestDaily = p
      }
    }
    anchors.push({
      id: 'region:Daily',
      label: 'Daily',
      folder: 'Daily',
      position: new THREE.Vector3(bestDaily.x, bestDaily.y + 9, bestDaily.z),
      swatch: FOLDER_META.Daily.swatch,
    })
  }

  for (const slug of projectSlugs) {
    const c = getProjectCenter(slug)
    const pal = getProjectPalette(slug, projectPaletteIndex.get(slug))
    anchors.push({
      id: `region:Projects:${slug}`,
      label: slug,
      folder: 'Projects',
      position: new THREE.Vector3(c.x, c.y + 12, c.z),
      swatch: pal.swatch,
    })
  }

  return anchors
}

export function buildGalaxyLayout(data: RawVaultGraphPayload | null | undefined): GalaxyLayoutResult {
  const rawNodes = Array.isArray(data?.nodes) ? data.nodes : []
  const rawLinks = Array.isArray(data?.links) ? data.links : []

  const nodeMap = new Map<string, RawVaultGraphNode>()
  const degreeMap = new Map<string, number>()

  let minMs = Infinity
  let maxMs = -Infinity
  const nowMs = Date.now()

  for (const n of rawNodes) {
    if (!n || !n.id) continue
    nodeMap.set(n.id, n)
    degreeMap.set(n.id, 0)
    const ms = parseTimestamp(n.modified || n.updated || n.created, nowMs)
    if (ms < minMs) minMs = ms
    if (ms > maxMs) maxMs = ms
  }

  const timeSpan = Math.max(86400_000, maxMs - minMs)

  const validLinks: GalaxyLinkItem[] = []
  const seenEdge = new Set<string>()
  const adjacency = new Map<string, Set<string>>()
  for (const id of nodeMap.keys()) adjacency.set(id, new Set())

  for (const link of rawLinks) {
    const src = typeof link.source === 'string' ? link.source : link.source?.id
    const tgt = typeof link.target === 'string' ? link.target : link.target?.id
    if (!src || !tgt || src === tgt) continue
    if (!nodeMap.has(src) || !nodeMap.has(tgt)) continue
    const key = src < tgt ? `${src}=>${tgt}` : `${tgt}=>${src}`
    if (seenEdge.has(key)) continue
    seenEdge.add(key)

    degreeMap.set(src, (degreeMap.get(src) || 0) + 1)
    degreeMap.set(tgt, (degreeMap.get(tgt) || 0) + 1)
    adjacency.get(src)!.add(tgt)
    adjacency.get(tgt)!.add(src)

    const a = nodeMap.get(src)!
    const b = nodeMap.get(tgt)!
    const fa = normalizeGalaxyFolder(a.folder, a.ghost)
    const fb = normalizeGalaxyFolder(b.folder, b.ghost)
    const isBridge = fa !== fb || (fa === 'Projects' && a.project !== b.project)
    validLinks.push({
      source: src,
      target: tgt,
      isBridge,
      ghost: fa === 'ghost' || fb === 'ghost',
    })
  }

  // Assign distinct deterministic palette indices to every project slug present so satellites never repeat back-to-back
  const projectSlugsSet = new Set<string>()
  for (const raw of rawNodes) {
    const folder = normalizeGalaxyFolder(raw.folder, raw.ghost)
    if (folder === 'Projects') {
      const slug = raw.project || raw.id.split('/')[1]
      if (slug) projectSlugsSet.add(slug)
    }
  }
  const projectSlugList = Array.from(projectSlugsSet).sort()
  const projectPaletteIndex = new Map<string, number>()
  projectSlugList.forEach((slug, i) => {
    projectPaletteIndex.set(slug, i % PROJECT_PALETTES.length)
  })

  const realCount = rawNodes.filter((n) => !n.ghost && n.folder !== 'ghost').length
  const isCompactVault = realCount <= 40

  const laidOutNodes: LaidOutGalaxyNode[] = []

  for (const raw of rawNodes) {
    if (!raw || !raw.id) continue
    const folder = normalizeGalaxyFolder(raw.folder, raw.ghost)
    const degree = degreeMap.get(raw.id) ?? raw.degree ?? 0
    const ms = parseTimestamp(raw.modified || raw.updated || raw.created, maxMs)
    const ageNorm = Math.min(1, Math.max(0, (ms - minMs) / timeSpan))
    const position = computeNodePosition(raw)
    const color = computeNodeColor(raw, ageNorm, projectPaletteIndex)

    let roleBoost = 1.0
    if (raw.id === 'Core/Shogun.md' || raw.isCore || raw.title === 'Shogun') roleBoost = 1.85
    else if (raw.id === 'Core/Home.md' || raw.title === 'Vault Home' || raw.title === 'Home') roleBoost = 1.48
    else if (folder === 'Atlas') roleBoost = 1.4
    else if (folder === 'Projects' && raw.id.endsWith('/STATUS.md')) roleBoost = 1.4
    else if (folder === 'Daily') roleBoost = 1.15
    else if (folder === 'ghost') roleBoost = 0.72

    const compactScale = isCompactVault && folder !== 'ghost' ? 1.38 : 1.0
    const logDeg = Math.log(1 + degree)
    const size = (2.4 + logDeg * 1.3) * roleBoost * compactScale
    const brightness =
      (folder === 'ghost' ? 0.55 : 0.88 + Math.min(0.95, logDeg * 0.24)) *
      (roleBoost > 1.25 ? 1.12 : 1.0)
    const hasSpikes =
      folder === 'Core' ||
      folder === 'Atlas' ||
      (folder === 'Projects' && raw.id.endsWith('/STATUS.md')) ||
      degree >= (isCompactVault ? 2 : 12)

    const rng = createSeededRng(hashString(`star:${raw.id}`))
    laidOutNodes.push({
      id: raw.id,
      title: raw.title || raw.id,
      folder,
      rawFolder: raw.folder,
      project: folder === 'Projects' ? raw.project || raw.id.split('/')[1] || null : null,
      type: raw.type || (folder === 'ghost' ? 'ghost' : 'note'),
      tags: Array.isArray(raw.tags) ? raw.tags : [],
      updated: raw.updated || raw.modified || '',
      trust: raw.trust || 'user',
      isCore: Boolean(raw.isCore || raw.id === 'Core/Shogun.md'),
      isHub: Boolean(raw.isHub || folder === 'Atlas' || raw.id === 'Core/Home.md'),
      ghost: folder === 'ghost',
      degree,
      ageNorm,
      position,
      color,
      size,
      brightness,
      hasSpikes,
      phase: rng() * Math.PI * 2,
      neighbors: Array.from(adjacency.get(raw.id) || []),
    })
  }

  // Concise tag-constellation edges
  const tagBuckets = new Map<string, LaidOutGalaxyNode[]>()
  const nodeById = new Map(laidOutNodes.map((n) => [n.id, n]))
  const META_TAGS = new Set(['status', 'moc', 'index', 'core', 'daily', 'log'])

  for (const node of laidOutNodes) {
    if (node.ghost || !Array.isArray(node.tags)) continue
    for (const tag of node.tags) {
      if (!tag || META_TAGS.has(tag)) continue
      let list = tagBuckets.get(tag)
      if (!list) {
        list = []
        tagBuckets.set(tag, list)
      }
      list.push(node)
    }
  }

  const tagLinkSet = new Set<string>()
  const tagLinks: GalaxyTagLinkItem[] = []
  for (const [tag, group] of tagBuckets.entries()) {
    if (group.length < 2) continue
    for (let i = 0; i < group.length; i++) {
      const a = group[i]!
      const dists: Array<{ b: LaidOutGalaxyNode; d2: number }> = []
      for (let j = 0; j < group.length; j++) {
        if (i === j) continue
        const b = group[j]!
        dists.push({ b, d2: a.position.distanceToSquared(b.position) })
      }
      dists.sort((x, y) => x.d2 - y.d2)
      for (let nIdx = 0; nIdx < Math.min(2, dists.length); nIdx++) {
        const b = dists[nIdx]!.b
        const key = a.id < b.id ? `${a.id}=>${b.id}` : `${b.id}=>${a.id}`
        if (seenEdge.has(key) || tagLinkSet.has(key)) continue
        tagLinkSet.add(key)
        tagLinks.push({ source: a.id, target: b.id, tag })
      }
    }
  }

  const regionAnchors = computeRegionAnchors(laidOutNodes, projectSlugList, projectPaletteIndex)

  return {
    nodes: laidOutNodes,
    nodeById,
    links: validLinks,
    tagLinks,
    projectSlugs: projectSlugList,
    projectPaletteIndex,
    regionAnchors,
    isCompactVault,
  }
}
