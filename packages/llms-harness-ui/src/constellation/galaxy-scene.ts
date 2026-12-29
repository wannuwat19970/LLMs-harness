/**
 * Three.js 3D Vault Galaxy renderer for LLMs Harness:
 * - Obsidian deep space (#050508) with distant deep-field galaxies & soft cosmic haze
 * - 3-layer parallax background starfield (fixed steady brightness — zero blinking — while
 *   still rotating and shifting smoothly with camera orbit/movement)
 * - Organic asymmetric spiral arms & globular-cluster core micro-stars
 * - Distinct multi-hue satellite project nebulae positioned closely along the spiral disc
 * - Custom GLSL star shader with diffraction spikes, smooth flare/search highlight, and zero flicker
 * - Curved quadratic-Bezier wikilink arcs + toned UnrealBloomPass + full WebGL disposal
 */
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import {
  FOLDERS,
  SPIRAL_ARMS,
  createSeededRng,
  evalAsymmetricArmPoint,
  getProjectCenter,
  getProjectPalette,
  getProjectSlot,
  hashString,
  randGaussian,
  type GalaxyFolder,
  type GalaxyLayoutResult,
  type GalaxyLinkItem,
  type GalaxyTagLinkItem,
  type LaidOutGalaxyNode,
} from './galaxy-layout.ts'

const CURVE_SEGMENTS = 16

function makeValueNoise2D(seed: number) {
  const rng = createSeededRng(seed)
  const size = 64
  const grid = new Float32Array(size * size)
  for (let i = 0; i < grid.length; i++) grid[i] = rng()

  function sample(x: number, y: number): number {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    const xf = x - xi
    const yf = y - yi
    const u = xf * xf * (3 - 2 * xf)
    const v = yf * yf * (3 - 2 * yf)
    const x0 = ((xi % size) + size) % size
    const y0 = ((yi % size) + size) % size
    const x1 = (x0 + 1) % size
    const y1 = (y0 + 1) % size

    const a = grid[y0 * size + x0]!
    const b = grid[y0 * size + x1]!
    const c = grid[y1 * size + x0]!
    const d = grid[y1 * size + x1]!
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
  }

  return function fbm(x: number, y: number, octaves = 4): number {
    let val = 0
    let amp = 0.5
    let freq = 1
    let norm = 0
    for (let i = 0; i < octaves; i++) {
      val += amp * sample(x * freq, y * freq)
      norm += amp
      amp *= 0.5
      freq *= 2.03
    }
    return val / norm
  }
}

interface ProceduralTextures {
  coreGlow: THREE.CanvasTexture
  crabPlasmas: THREE.CanvasTexture[]
  crabFilaments: THREE.CanvasTexture[]
  spiralWisp: THREE.CanvasTexture
  skyHaze: THREE.CanvasTexture[]
  distantGalaxies: THREE.CanvasTexture[]
  all: THREE.CanvasTexture[]
}

function createProceduralTextures(): ProceduralTextures {
  const all: THREE.CanvasTexture[] = []
  const makeCanvasTex = (
    size: number,
    drawFn: (ctx: CanvasRenderingContext2D, s: number) => void,
  ): THREE.CanvasTexture => {
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')!
    drawFn(ctx, size)
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.needsUpdate = true
    all.push(tex)
    return tex
  }

  // 1. Soft radial core bulge glow
  const coreGlow = makeCanvasTex(256, (ctx, size) => {
    const half = size / 2
    const grad = ctx.createRadialGradient(half, half, 0, half, half, half)
    grad.addColorStop(0.0, 'rgba(255, 248, 226, 0.88)')
    grad.addColorStop(0.2, 'rgba(255, 214, 146, 0.45)')
    grad.addColorStop(0.48, 'rgba(245, 168, 86, 0.14)')
    grad.addColorStop(0.8, 'rgba(180, 108, 48, 0.03)')
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, size, size)
  })

  // 2. Neutral-white tintable interior plasma (allows distinct vivid colors per project satellite)
  const makeNeutralPlasma = (seed: number) =>
    makeCanvasTex(256, (ctx, size) => {
      const img = ctx.createImageData(size, size)
      const data = img.data
      const fbm = makeValueNoise2D(seed)
      const fbmWarp = makeValueNoise2D(seed + 1933)

      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const nx = (x / size) * 2 - 1
          const ny = (y / size) * 2 - 1
          const rawR = Math.sqrt(nx * nx + ny * ny)
          if (rawR >= 1.0) continue

          const ang = Math.atan2(ny, nx)
          const wobble = 0.14 * Math.sin(ang * 3 + seed * 0.1) + 0.09 * Math.cos(ang * 5 - 1.2)
          const r = rawR * (1.0 + wobble)
          const rawFade = Math.pow(Math.max(0, 1.0 - rawR), 1.65)

          const wx = (fbmWarp(nx * 2.5 + 3.1, ny * 2.5 + 1.7, 3) - 0.5) * 0.95
          const wy = (fbmWarp(nx * 2.5 + 8.4, ny * 2.5 + 4.9, 3) - 0.5) * 0.95
          const n = fbm((nx + wx) * 3.5 + 7, (ny + wy) * 3.5 + 7, 4)
          const ridge = Math.pow(1.0 - Math.abs(n * 2 - 1), 2.4)
          const radial = Math.pow(Math.max(0, 1 - r), 1.65) * rawFade
          const density = radial * (0.2 + 0.45 * Math.pow(n, 1.6) + 0.9 * ridge)
          const alpha = Math.min(1, density * 1.12)
          const lum = Math.round(215 + 40 * ridge)

          const idx = (y * size + x) * 4
          data[idx] = lum
          data[idx + 1] = lum
          data[idx + 2] = 255
          data[idx + 3] = Math.round(alpha * 255)
        }
      }
      ctx.putImageData(img, 0, 0)
    })

  // 3. Neutral-white tintable outer filamentary nebula shell
  const makeNeutralFilament = (seed: number) =>
    makeCanvasTex(256, (ctx, size) => {
      const img = ctx.createImageData(size, size)
      const data = img.data
      const fbmA = makeValueNoise2D(seed)
      const fbmB = makeValueNoise2D(seed + 4217)
      const phaseA = (seed % 31) * 0.2

      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const nx = (x / size) * 2 - 1
          const ny = (y / size) * 2 - 1
          const rawR = Math.sqrt(nx * nx + ny * ny)
          if (rawR >= 1.0) continue

          const ang = Math.atan2(ny, nx)
          const lobing =
            0.18 * Math.sin(ang * 2 + phaseA) +
            0.12 * Math.cos(ang * 3 - phaseA * 1.7) +
            0.07 * Math.sin(ang * 5 + 1.1)
          const r = rawR * (1.0 + lobing)
          const rawEdgeFade = Math.pow(Math.max(0, 1.0 - rawR), 1.9)

          const wx = (fbmB(nx * 2.7 + 2.1, ny * 2.7 + 7.3, 3) - 0.5) * 1.15
          const wy = (fbmB(nx * 2.7 + 8.9, ny * 2.7 + 3.5, 3) - 0.5) * 1.15
          const n1 = fbmA((nx + wx) * 5.2 + 4, (ny + wy) * 5.2 + 4, 4)
          const n2 = fbmB((nx - wy) * 8.6 + 12, (ny + wx) * 8.6 + 12, 3)

          const filament = Math.pow(1.0 - Math.abs(n1 * 2 - 1), 3.4)
          const web = Math.pow(1.0 - Math.abs(n2 * 2 - 1), 4.0)
          const asym = 0.58 + 0.42 * Math.sin(ang + phaseA + n1 * 2.0)
          const shellMask = Math.exp(-Math.pow((r - 0.44) / 0.3, 2)) * rawEdgeFade * asym
          const intensity = shellMask * (1.72 * filament + 1.12 * web)
          const alpha = Math.min(1, intensity)
          const lum = Math.round(205 + 50 * Math.max(filament, web))

          const idx = (y * size + x) * 4
          data[idx] = lum
          data[idx + 1] = lum
          data[idx + 2] = lum
          data[idx + 3] = Math.round(alpha * 255)
        }
      }
      ctx.putImageData(img, 0, 0)
    })

  // 4. Soft cosmic wisp texture
  const makeCosmicWisp = (seed: number, power = 1.9) =>
    makeCanvasTex(256, (ctx, size) => {
      const img = ctx.createImageData(size, size)
      const data = img.data
      const fbm = makeValueNoise2D(seed)
      const warp = makeValueNoise2D(seed + 701)

      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const nx = (x / size) * 2 - 1
          const ny = (y / size) * 2 - 1
          const r = Math.sqrt(nx * nx + ny * ny)
          if (r >= 1.0) continue

          const wx = (warp(nx * 1.9 + 1.4, ny * 1.9 + 3.8, 3) - 0.5) * 0.8
          const wy = (warp(nx * 1.9 + 6.2, ny * 1.9 + 2.1, 3) - 0.5) * 0.8
          const n = fbm((nx + wx) * 2.3 + 3.0, (ny + wy) * 2.3 + 6.0, 4)
          const falloff = Math.pow(Math.max(0, 1 - r), power)
          const cloud = 0.3 + 0.7 * Math.pow(Math.max(0, n * 1.1 - 0.05), 1.2)
          const alpha = Math.min(1, falloff * cloud * 1.15)

          const idx = (y * size + x) * 4
          data[idx] = 246
          data[idx + 1] = 248
          data[idx + 2] = 255
          data[idx + 3] = Math.round(alpha * 255)
        }
      }
      ctx.putImageData(img, 0, 0)
    })

  // 5. Distant deep-field galaxies
  const makeDistantSpiral = (seed: number, tiltY = 0.52, arms = 2.0) =>
    makeCanvasTex(256, (ctx, size) => {
      const img = ctx.createImageData(size, size)
      const data = img.data
      const fbm = makeValueNoise2D(seed)

      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const nx = (x / size) * 2 - 1
          const ny = ((y / size) * 2 - 1) / tiltY
          const rawR = Math.sqrt(nx * nx + ny * ny)
          if (rawR >= 1.0) continue

          const ang = Math.atan2(ny, nx)
          const n = fbm(nx * 2.2 + 3.0, ny * 2.2 + 5.0, 3)
          const spiral = 0.5 + 0.5 * Math.cos(ang * arms - rawR * 8.2 + n * 1.9)
          const core = Math.exp(-rawR * rawR * 9.5)
          const disc = Math.pow(Math.max(0, 1 - rawR), 1.75) * (0.36 + 0.64 * Math.pow(spiral, 1.3))
          const edgeFade = Math.pow(Math.max(0, 1 - Math.hypot(nx, (y / size) * 2 - 1)), 1.35)
          const intensity = (core * 0.92 + disc * 0.78) * edgeFade

          const idx = (y * size + x) * 4
          data[idx] = Math.round(255 * Math.min(1, 0.86 + core * 0.14))
          data[idx + 1] = Math.round(255 * Math.min(1, 0.9 + core * 0.1))
          data[idx + 2] = 255
          data[idx + 3] = Math.round(Math.min(1, intensity) * 255)
        }
      }
      ctx.putImageData(img, 0, 0)
    })

  const makeDistantElliptical = (seed = 7319, tiltY = 0.64) =>
    makeCanvasTex(256, (ctx, size) => {
      const img = ctx.createImageData(size, size)
      const data = img.data
      const fbm = makeValueNoise2D(seed)
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const nx = (x / size) * 2 - 1
          const ny = ((y / size) * 2 - 1) / tiltY
          const r = Math.sqrt(nx * nx + ny * ny)
          if (r >= 1.0) continue
          const rawFade = Math.pow(Math.max(0, 1 - Math.hypot(nx, (y / size) * 2 - 1)), 1.5)
          const grain = 0.86 + 0.28 * fbm(nx * 4.5 + 2.0, ny * 4.5 + 3.0, 3)
          const profile =
            (Math.exp(-r * r * 11.0) * 0.85 + Math.exp(-r * 3.4) * 0.4) * rawFade * grain
          const idx = (y * size + x) * 4
          data[idx] = 255
          data[idx + 1] = 242
          data[idx + 2] = 218
          data[idx + 3] = Math.round(Math.min(1, profile) * 255)
        }
      }
      ctx.putImageData(img, 0, 0)
    })

  return {
    coreGlow,
    crabPlasmas: [makeNeutralPlasma(104729), makeNeutralPlasma(209173)],
    crabFilaments: [
      makeNeutralFilament(88171),
      makeNeutralFilament(55213),
      makeNeutralFilament(71933),
    ],
    spiralWisp: makeCosmicWisp(19283, 2.1),
    skyHaze: [makeCosmicWisp(41897, 1.85), makeCosmicWisp(67421, 1.75)],
    distantGalaxies: [
      makeDistantSpiral(31337, 0.56, 2.0),
      makeDistantSpiral(91811, 0.26, 2.0),
      makeDistantSpiral(54721, 0.82, 3.0),
      makeDistantElliptical(7319, 0.64),
    ],
    all,
  }
}

// ---------------------------------------------------------------------------
// Custom GLSL Shaders — Fixed Steady Brightness (Zero Blinking!)
// ---------------------------------------------------------------------------

const STAR_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aAlpha;
  attribute float aSpike;
  attribute float aFocus;

  uniform float uPixelRatio;
  uniform float uSizeScale;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vSpike;
  varying float vFocus;

  void main() {
    vColor = aColor;
    vSpike = aSpike;
    vFocus = aFocus;
    vAlpha = aAlpha;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float dist = max(8.0, -mvPosition.z);
    float ptSize = aSize * uPixelRatio * (uSizeScale / dist);
    gl_PointSize = clamp(ptSize, 2.2, 130.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`

const STAR_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSpike;
  varying float vFocus;

  void main() {
    if (vAlpha <= 0.004) discard;

    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv) * 2.0;
    if (d > 1.0) discard;

    float core = exp(-d * d * 32.0) * 0.98;
    float halo = exp(-d * d * 5.0) * 0.82;
    float corona = exp(-d * 3.3) * 0.18 * smoothstep(1.0, 0.22, d);

    float spikes = 0.0;
    if (vSpike > 0.01) {
      float sx = exp(-abs(uv.y) * 32.0) * exp(-abs(uv.x) * 5.2);
      float sy = exp(-abs(uv.x) * 32.0) * exp(-abs(uv.y) * 5.2);
      spikes = (sx + sy) * 0.38 * vSpike * smoothstep(1.0, 0.15, d);
    }

    vec3 coreTint = mix(vColor, vec3(1.0), 0.3);
    vec3 col = coreTint * (core + spikes * 0.8) + vColor * (halo + corona);
    col *= max(0.22, vFocus);

    float alpha = clamp((core * 0.82 + halo + corona + spikes) * vAlpha, 0.0, 1.0);
    gl_FragColor = vec4(col, alpha);
  }
`

/** Fixed non-blinking background & ambient micro-star shader */
const BG_STAR_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aAlpha;

  uniform float uPixelRatio;
  uniform float uSizeScale;
  uniform float uRegionAlpha;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vGlow;

  void main() {
    vColor = aColor;
    vAlpha = aAlpha * uRegionAlpha;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float dist = max(12.0, -mvPosition.z);
    float ptSize = aSize * uPixelRatio * (uSizeScale / dist);
    vGlow = smoothstep(2.4, 5.5, ptSize);
    gl_PointSize = clamp(ptSize, 1.0, 15.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`

const BG_STAR_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vGlow;

  void main() {
    if (vAlpha <= 0.003) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv) * 2.0;
    if (d > 1.0) discard;

    float core = exp(-d * d * 10.5) * 1.32;
    float halo = exp(-d * 2.6) * (0.20 + 0.26 * vGlow);
    vec3 col = mix(vColor, vec3(1.0), core * 0.26) * (core + halo);
    gl_FragColor = vec4(col, clamp((core + halo) * vAlpha, 0.0, 1.0));
  }
`

const LINK_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aColor;
  attribute float aAlpha;
  attribute float aFocusBoost;

  uniform float uOpacity;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float camDist = max(1.0, -mvPosition.z);
    float distFade = mix(clamp(170.0 / camDist, 0.45, 1.0), clamp(170.0 / camDist, 0.55, 1.0), aFocusBoost);
    vAlpha = aAlpha * uOpacity * distFade;
    gl_Position = projectionMatrix * mvPosition;
  }
`

const LINK_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.0015) discard;
    gl_FragColor = vec4(vColor, vAlpha);
  }
`

export interface StarRecord {
  node: LaidOutGalaxyNode
  position: THREE.Vector3
  currentColor: THREE.Color
  targetColor: THREE.Color
  currentSize: number
  targetSize: number
  currentBrightness: number
  targetBrightness: number
  hasSpikes: boolean
  life: number
  birthPulse: number
  removing: boolean
  folderAlpha: number
  focusVal: number
}

export interface LodRegionLabel {
  id: string
  label: string
  folder: string
  swatch: string
  sx: number
  sy: number
}

export interface LodNoteLabel {
  node: LaidOutGalaxyNode
  sx: number
  sy: number
  camDist: number
  isSelected: boolean
  isHovered: boolean
}

export interface LodProjectionData {
  camOrbitDist: number
  regions: LodRegionLabel[]
  notes: LodNoteLabel[]
}

interface NebulaSpriteEntry {
  sprite: THREE.Sprite
  mat: THREE.SpriteMaterial
  baseHsl: { h: number; s: number; l: number }
  baseOpacity: number
  rotSpeed: number
  huePhase: number
  folder: Exclude<GalaxyFolder, 'ghost'> | null
  isCoreGlow: boolean
}

export class GalaxyScene {
  container: HTMLElement
  width: number
  height: number
  pixelRatio: number
  renderer: THREE.WebGLRenderer
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  galaxyGroup: THREE.Group
  composer: EffectComposer
  renderPass: RenderPass
  bloomPass: UnrealBloomPass
  outputPass: OutputPass
  textures: ProceduralTextures

  time = 0
  reducedMotion = false
  visibleFolders: Record<string, boolean> = {
    Core: true,
    Atlas: true,
    Notes: true,
    Projects: true,
    Daily: true,
    ghost: true,
  }
  folderAlphas: Record<string, number> = {
    Core: 1,
    Atlas: 1,
    Notes: 1,
    Projects: 1,
    Daily: 1,
    ghost: 1,
  }
  showTagLinks = false
  tagLinksOpacity = 0

  hoveredId: string | null = null
  selectedId: string | null = null
  searchHighlightIds: Set<string> | null = null
  layout: GalaxyLayoutResult | null = null
  starRecords = new Map<string, StarRecord>()
  linksData: GalaxyLinkItem[] = []
  tagLinksData: GalaxyTagLinkItem[] = []
  linkEdgeSeeds: Float32Array = new Float32Array(0)
  tagEdgeSeeds: Float32Array = new Float32Array(0)

  bgLayers: Array<{ points: THREE.Points; geom: THREE.BufferGeometry; mat: THREE.ShaderMaterial; parallax: number }> = []
  projectNebulae = new Map<string, { group: THREE.Group; mat: THREE.ShaderMaterial; geom: THREE.BufferGeometry }>()
  nebulaSprites: NebulaSpriteEntry[] = []
  distantGalaxies: Array<{
    sprite: THREE.Sprite
    mat: THREE.SpriteMaterial
    baseOpacity: number
    rotSpeed: number
  }> = []
  microCloudGeoms: THREE.BufferGeometry[] = []
  coreMicroMat: THREE.ShaderMaterial | null = null
  discMicroMat: THREE.ShaderMaterial | null = null
  dailyMicroMat: THREE.ShaderMaterial | null = null

  starCapacity = 256
  starPosAttr!: THREE.BufferAttribute
  starColAttr!: THREE.BufferAttribute
  starSizeAttr!: THREE.BufferAttribute
  starAlphaAttr!: THREE.BufferAttribute
  starSpikeAttr!: THREE.BufferAttribute
  starFocusAttr!: THREE.BufferAttribute
  starMaterial!: THREE.ShaderMaterial
  starPoints!: THREE.Points

  wikilinkGeom!: THREE.BufferGeometry
  wikilinkMat!: THREE.ShaderMaterial
  wikilinkLines!: THREE.LineSegments
  taglinkGeom!: THREE.BufferGeometry
  taglinkMat!: THREE.ShaderMaterial
  taglinkLines!: THREE.LineSegments

  selectRing!: THREE.Mesh
  selectRingMat!: THREE.MeshBasicMaterial
  selectRingOuter!: THREE.Mesh
  hoverRing!: THREE.Mesh
  hoverRingMat!: THREE.MeshBasicMaterial

  constructor(container: HTMLElement, accentHex = '#8b5cf6') {
    this.container = container
    this.width = Math.max(1, container.clientWidth || window.innerWidth)
    this.height = Math.max(1, container.clientHeight || window.innerHeight)

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
    })
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
    this.renderer.setPixelRatio(this.pixelRatio)
    this.renderer.setSize(this.width, this.height)
    this.renderer.setClearColor(0x050508, 1)
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 0.98
    this.renderer.domElement.style.display = 'block'
    this.renderer.domElement.style.width = '100%'
    this.renderer.domElement.style.height = '100%'
    container.appendChild(this.renderer.domElement)

    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color(0x050508)
    this.camera = new THREE.PerspectiveCamera(48, this.width / this.height, 0.5, 3600)
    this.camera.position.set(10, 128, 198)

    this.galaxyGroup = new THREE.Group()
    this.scene.add(this.galaxyGroup)

    this.composer = new EffectComposer(this.renderer)
    this.renderPass = new RenderPass(this.scene, this.camera)
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(this.width, this.height),
      0.3,
      0.28,
      0.72,
    )
    this.outputPass = new OutputPass()
    this.composer.addPass(this.renderPass)
    this.composer.addPass(this.bloomPass)
    this.composer.addPass(this.outputPass)

    this.textures = createProceduralTextures()

    this._buildBackgroundStarfields()
    this._buildDistantDeepFieldGalaxies()
    this._buildDistantHaze()
    this._buildCoreAndSpiralNebulae()
    this._buildAmbientGalacticMicroStars()
    this._buildInteractiveStarBuffer(512)
    this._buildLinkMeshes()
    this._buildSelectionReticle(accentHex)
  }

  private _buildBackgroundStarfields(): void {
    const layerConfigs = [
      { count: 10000, minR: 460, maxR: 700, sizeMin: 0.62, sizeMax: 1.85, alphaMax: 0.74, parallax: 0.015, seed: 101 },
      { count: 11000, minR: 760, maxR: 1120, sizeMin: 0.58, sizeMax: 1.65, alphaMax: 0.54, parallax: 0.008, seed: 202 },
      { count: 9000, minR: 1180, maxR: 1680, sizeMin: 0.52, sizeMax: 1.45, alphaMax: 0.4, parallax: 0.003, seed: 303 },
    ]

    const palette = [
      '#ffffff', '#fffaf2', '#fff7eb', '#f5f8ff', '#eef4ff',
      '#ff9f4d', '#ffb866', '#ff8038', '#ffd584',
      '#93c5fd', '#bfdbfe', '#a5b4fc',
    ].map((hex) => new THREE.Color(hex))

    for (const cfg of layerConfigs) {
      const rng = createSeededRng(cfg.seed)
      const positions = new Float32Array(cfg.count * 3)
      const colors = new Float32Array(cfg.count * 3)
      const sizes = new Float32Array(cfg.count)
      const alphas = new Float32Array(cfg.count)

      for (let i = 0; i < cfg.count; i++) {
        const u = rng() * 2 - 1
        const theta = rng() * Math.PI * 2
        const s = Math.sqrt(1 - u * u)
        const r = cfg.minR + rng() * (cfg.maxR - cfg.minR)

        positions[i * 3] = r * s * Math.cos(theta)
        positions[i * 3 + 1] = r * u
        positions[i * 3 + 2] = r * s * Math.sin(theta)

        const col = palette[Math.floor(rng() * palette.length)]!
        colors[i * 3] = col.r
        colors[i * 3 + 1] = col.g
        colors[i * 3 + 2] = col.b

        const brightBoost = rng() < 0.018 ? 1.7 : 1.0
        sizes[i] = (cfg.sizeMin + Math.pow(rng(), 2.8) * (cfg.sizeMax - cfg.sizeMin)) * brightBoost
        alphas[i] = Math.min(1.0, (0.2 + rng() * 0.78) * cfg.alphaMax * (brightBoost > 1 ? 1.15 : 1.0))
      }

      const geom = new THREE.BufferGeometry()
      geom.setAttribute('position', new THREE.BufferAttribute(positions, 3))
      geom.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))
      geom.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
      geom.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1))

      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uPixelRatio: { value: this.pixelRatio },
          uSizeScale: { value: 640.0 },
          uRegionAlpha: { value: 1.0 },
        },
        vertexShader: BG_STAR_VERTEX_SHADER,
        fragmentShader: BG_STAR_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })

      const points = new THREE.Points(geom, mat)
      points.frustumCulled = false
      this.scene.add(points)
      this.bgLayers.push({ points, geom, mat, parallax: cfg.parallax })
    }
  }

  private _buildDistantDeepFieldGalaxies(): void {
    const rng = createSeededRng(314159)
    const tints = ['#c7d8ff', '#ffd6a5', '#d8b4fe', '#93c5fd', '#ffbe98', '#cbd5e1']

    for (let i = 0; i < 42; i++) {
      const tex = this.textures.distantGalaxies[i % this.textures.distantGalaxies.length]!
      const baseColor = new THREE.Color(tints[i % tints.length]!)

      const mat = new THREE.SpriteMaterial({
        map: tex,
        color: baseColor,
        transparent: true,
        opacity: 0.14 + rng() * 0.11,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        rotation: rng() * Math.PI * 2,
      })

      const sprite = new THREE.Sprite(mat)
      const u = rng() * 2 - 1
      const theta = rng() * Math.PI * 2
      const s = Math.sqrt(1 - u * u)
      const r = 640 + rng() * 480
      sprite.position.set(r * s * Math.cos(theta), r * u, r * s * Math.sin(theta))

      const scaleW = 48 + Math.pow(rng(), 1.35) * 64
      const scaleH = scaleW * (0.68 + rng() * 0.42)
      sprite.scale.set(scaleW, scaleH, 1)

      this.scene.add(sprite)
      this.distantGalaxies.push({
        sprite,
        mat,
        baseOpacity: mat.opacity,
        rotSpeed: (rng() - 0.5) * 0.004,
      })
    }
  }

  private _buildDistantHaze(): void {
    const rng = createSeededRng(7741)
    const hazeColors = ['#6d28d9', '#2563eb', '#0e7490', '#be185d', '#b45309', '#4338ca', '#9333ea']

    for (let i = 0; i < 28; i++) {
      const tex = this.textures.skyHaze[i % this.textures.skyHaze.length]!
      const baseColor = new THREE.Color(hazeColors[i % hazeColors.length]!)
      const hsl = { h: 0, s: 0, l: 0 }
      baseColor.getHSL(hsl)

      const mat = new THREE.SpriteMaterial({
        map: tex,
        color: baseColor.clone(),
        transparent: true,
        opacity: 0.075 + rng() * 0.055,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        rotation: rng() * Math.PI * 2,
      })

      const sprite = new THREE.Sprite(mat)
      const u = rng() * 2 - 1
      const theta = rng() * Math.PI * 2
      const s = Math.sqrt(1 - u * u)
      const r = 460 + rng() * 320
      sprite.position.set(r * s * Math.cos(theta), r * u, r * s * Math.sin(theta))
      const scaleW = 420 + rng() * 320
      const scaleH = scaleW * (0.68 + rng() * 0.42)
      sprite.scale.set(scaleW, scaleH, 1)

      this.scene.add(sprite)
      this.nebulaSprites.push({
        sprite,
        mat,
        baseHsl: hsl,
        baseOpacity: mat.opacity,
        rotSpeed: (rng() - 0.5) * 0.008,
        huePhase: rng() * Math.PI * 2,
        folder: null,
        isCoreGlow: false,
      })
    }
  }

  private _addNebulaSprite(opts: {
    tex: THREE.CanvasTexture
    colorHex: string
    position: THREE.Vector3
    scale: number | [number, number]
    opacity: number
    rotation?: number
    rotSpeed?: number
    folder?: Exclude<GalaxyFolder, 'ghost'> | null
    parent?: THREE.Object3D
    isCoreGlow?: boolean
  }): NebulaSpriteEntry {
    const baseColor = new THREE.Color(opts.colorHex)
    const hsl = { h: 0, s: 0, l: 0 }
    baseColor.getHSL(hsl)

    const mat = new THREE.SpriteMaterial({
      map: opts.tex,
      color: baseColor.clone(),
      transparent: true,
      opacity: opts.opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      rotation: opts.rotation ?? 0,
    })

    const sprite = new THREE.Sprite(mat)
    sprite.position.copy(opts.position)
    if (Array.isArray(opts.scale)) {
      sprite.scale.set(opts.scale[0], opts.scale[1], 1)
    } else {
      sprite.scale.set(opts.scale, opts.scale, 1)
    }
    ;(opts.parent ?? this.galaxyGroup).add(sprite)

    const entry: NebulaSpriteEntry = {
      sprite,
      mat,
      baseHsl: hsl,
      baseOpacity: opts.opacity,
      rotSpeed: opts.rotSpeed ?? 0.01,
      huePhase:
        (hashString(`${opts.colorHex}:${opts.position.x.toFixed(1)}:${(opts.rotation ?? 0).toFixed(2)}`) %
          100) *
        0.0628,
      folder: opts.folder === undefined ? 'Notes' : opts.folder,
      isCoreGlow: Boolean(opts.isCoreGlow),
    }
    this.nebulaSprites.push(entry)
    return entry
  }

  private _buildCoreAndSpiralNebulae(): void {
    this._addNebulaSprite({
      tex: this.textures.coreGlow,
      colorHex: '#f5b04c',
      position: new THREE.Vector3(0, 0, 0),
      scale: 28,
      opacity: 0.11,
      rotSpeed: 0.006,
      folder: 'Core',
      isCoreGlow: true,
    })
    this._addNebulaSprite({
      tex: this.textures.coreGlow,
      colorHex: '#fff0cf',
      position: new THREE.Vector3(0, 0, 0),
      scale: 13,
      opacity: 0.09,
      rotSpeed: -0.01,
      folder: 'Core',
      isCoreGlow: true,
    })

    const rng = createSeededRng(4242)
    for (let armIdx = 0; armIdx < SPIRAL_ARMS.length; armIdx++) {
      const steps = armIdx === 0 ? 7 : armIdx === 1 ? 6 : 5
      for (let step = 0; step < steps; step++) {
        const t = 0.08 + (step / steps) * 0.92
        if (armIdx === 2 && step === 2) continue

        const pos = evalAsymmetricArmPoint(
          armIdx,
          t,
          (rng() - 0.5) * 0.16,
          (rng() - 0.5) * 5.0,
          (rng() - 0.5) * 1.8,
        )

        this._addNebulaSprite({
          tex: this.textures.spiralWisp,
          colorHex: t < 0.4 ? '#60a5fa' : '#4f46e5',
          position: pos,
          scale: [28 + rng() * 14, 17 + rng() * 9],
          opacity: 0.07 + (1 - t) * 0.032,
          rotation: rng() * Math.PI * 2,
          rotSpeed: (rng() - 0.5) * 0.012,
          folder: 'Notes',
        })

        if ((step === 1 && armIdx !== 2) || step === 3 || (step === 5 && armIdx === 0)) {
          const knotPos = pos
            .clone()
            .add(new THREE.Vector3((rng() - 0.5) * 7, (rng() - 0.5) * 1.6, (rng() - 0.5) * 7))
          this._addNebulaSprite({
            tex: this.textures.crabPlasmas[step % 2]!,
            colorHex: step % 2 === 0 ? '#ec4899' : '#a855f7',
            position: knotPos,
            scale: [14 + rng() * 6, 10 + rng() * 5],
            opacity: 0.085,
            rotation: rng() * Math.PI * 2,
            rotSpeed: (rng() - 0.5) * 0.018,
            folder: 'Notes',
          })
        }
      }
    }
  }

  private _syncProjectNebulae(
    projectSlugs: readonly string[],
    projectPaletteIndex: Map<string, number>,
  ): void {
    for (const slug of projectSlugs) {
      if (this.projectNebulae.has(slug)) continue
      const center = getProjectCenter(slug)
      const pal = getProjectPalette(slug, projectPaletteIndex.get(slug))
      const rng = createSeededRng(hashString(`crab-shell:${slug}`))
      const group = new THREE.Group()
      group.position.copy(center)
      this.galaxyGroup.add(group)

      const baseAngle = rng() * Math.PI * 2
      const majorStretch = 1.02 + rng() * 0.28
      const minorStretch = 0.78 + rng() * 0.22

      // 1. Distinct palette inner glowing plasma
      for (let i = 0; i < 3; i++) {
        const ang = baseAngle + (rng() - 0.5) * 1.4
        const off = i === 0 ? 0 : 1.2 + rng() * 2.1
        const sx = (14 + rng() * 6) * (i % 2 === 0 ? majorStretch : minorStretch)
        const sy = (12 + rng() * 5) * (i % 2 === 0 ? minorStretch : majorStretch)
        this._addNebulaSprite({
          tex: this.textures.crabPlasmas[i % 2]!,
          colorHex: pal.innerColors[i % pal.innerColors.length]!,
          position: new THREE.Vector3(Math.cos(ang) * off, (rng() - 0.5) * 2.0, Math.sin(ang) * off),
          scale: [sx, sy],
          opacity: i === 0 ? 0.42 : 0.26,
          rotation: baseAngle + rng() * Math.PI,
          rotSpeed: (i % 2 === 0 ? 1 : -1) * (0.012 + rng() * 0.015),
          folder: 'Projects',
          parent: group,
        })
      }

      // 2. Distinct palette outer filamentary nebula shells
      const layerCount = 5
      for (let i = 0; i < layerCount; i++) {
        const ang = baseAngle + (i * Math.PI * 2) / layerCount + (rng() - 0.5) * 0.65
        const offsetR = 1.8 + rng() * 3.2
        const pos = new THREE.Vector3(
          Math.cos(ang) * offsetR,
          (rng() - 0.5) * 2.4,
          Math.sin(ang) * offsetR,
        )
        const w = (20 + rng() * 8) * majorStretch
        const h = (16 + rng() * 7) * minorStretch

        this._addNebulaSprite({
          tex: this.textures.crabFilaments[i % this.textures.crabFilaments.length]!,
          colorHex: pal.filamentColors[i % pal.filamentColors.length]!,
          position: pos,
          scale: [w, h],
          opacity: 0.14 + rng() * 0.06,
          rotation: ang + rng() * Math.PI,
          rotSpeed: (i % 2 === 0 ? 1 : -1) * (0.01 + rng() * 0.016),
          folder: 'Projects',
          parent: group,
        })
      }

      // 3. Project satellite micro-stars tinted to this satellite's unique palette
      const microCount = 340
      const posArr = new Float32Array(microCount * 3)
      const colArr = new Float32Array(microCount * 3)
      const sizeArr = new Float32Array(microCount)
      const alphaArr = new Float32Array(microCount)
      const slot = getProjectSlot(slug)
      const euler = new THREE.Euler(slot.tiltX, baseAngle, slot.tiltZ)
      const cCore = new THREE.Color(pal.microCore)
      const cWarm = new THREE.Color(pal.microWarm)
      const cAccent = new THREE.Color(pal.microAccent)
      const cWhite = new THREE.Color('#fff5e8')

      for (let i = 0; i < microCount; i++) {
        const r = Math.pow(rng(), 0.78) * 14.5
        const theta = rng() * Math.PI * 2
        const p = new THREE.Vector3(
          Math.cos(theta) * r * majorStretch,
          (rng() - 0.5) * 4.4,
          Math.sin(theta) * r * minorStretch,
        ).applyEuler(euler)

        posArr[i * 3] = p.x
        posArr[i * 3 + 1] = p.y
        posArr[i * 3 + 2] = p.z

        const roll = rng()
        const pickCol =
          r < 5.5
            ? roll < 0.55
              ? cCore
              : cWhite
            : roll < 0.48
              ? cWarm
              : roll < 0.76
                ? cAccent
                : cCore
        colArr[i * 3] = pickCol.r
        colArr[i * 3 + 1] = pickCol.g
        colArr[i * 3 + 2] = pickCol.b

        sizeArr[i] = 0.8 + Math.pow(rng(), 2.2) * 2.0
        alphaArr[i] = 0.22 + rng() * 0.44
      }

      const geom = new THREE.BufferGeometry()
      geom.setAttribute('position', new THREE.BufferAttribute(posArr, 3))
      geom.setAttribute('aColor', new THREE.BufferAttribute(colArr, 3))
      geom.setAttribute('aSize', new THREE.BufferAttribute(sizeArr, 1))
      geom.setAttribute('aAlpha', new THREE.BufferAttribute(alphaArr, 1))

      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uPixelRatio: { value: this.pixelRatio },
          uSizeScale: { value: 350.0 },
          uRegionAlpha: { value: 1.0 },
        },
        vertexShader: BG_STAR_VERTEX_SHADER,
        fragmentShader: BG_STAR_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })

      const pts = new THREE.Points(geom, mat)
      group.add(pts)
      this.projectNebulae.set(slug, { group, mat, geom })
    }
  }

  private _buildAmbientGalacticMicroStars(): void {
    // 1. Globular Cluster Core
    this.coreMicroMat = this._createMicroStarCloud({
      count: 6200,
      seed: 5511,
      sizeScale: 320.0,
      generator: (rng) => {
        let r = 8.0
        for (let attempt = 0; attempt < 10; attempt++) {
          const u = 0.015 + rng() * 0.976
          const candidate = 5.2 / Math.sqrt(Math.pow(u, -0.6667) - 1.0)
          if (candidate <= 38.0) {
            r = candidate
            break
          }
        }
        const theta = rng() * Math.PI * 2
        const phi = Math.acos(2 * rng() - 1)
        const x = r * Math.sin(phi) * Math.cos(theta)
        const y = r * Math.cos(phi) * 0.68
        const z = r * Math.sin(phi) * Math.sin(theta)

        const p = rng()
        let col: string
        if (r < 4.0 && p < 0.56) col = '#fff4df'
        else if (p < 0.36) col = '#ffd796'
        else if (p < 0.72) col = '#ff9847'
        else if (p < 0.88) col = '#f5f7ff'
        else col = '#93c5fd'

        const isGiant = r > 3.5 && rng() < 0.025
        const size = isGiant
          ? 2.0 + rng() * 1.0
          : r < 5
            ? 0.6 + rng() * 1.25
            : 0.6 + Math.pow(rng(), 2.2) * 1.75
        const radialDim = Math.max(0.26, 1.0 - Math.max(0, r - 12) / 34)
        const alpha = ((r < 5 ? 0.19 : 0.14) + rng() * 0.28) * radialDim * (isGiant ? 1.3 : 1.0)
        return { x, y, z, col, size, alpha }
      },
    })

    // 2. Asymmetric Spiral Disc Micro-Stars
    const hiiRng = createSeededRng(9187)
    const hiiKnots: THREE.Vector3[] = []
    for (let armIdx = 0; armIdx < SPIRAL_ARMS.length; armIdx++) {
      for (let k = 0; k < 4; k++) {
        const t = 0.16 + k * 0.22 + (hiiRng() - 0.5) * 0.08
        const kp = evalAsymmetricArmPoint(
          armIdx,
          t,
          (hiiRng() - 0.5) * 0.18,
          (hiiRng() - 0.5) * 5,
          (hiiRng() - 0.5) * 1.2,
        )
        hiiKnots.push(kp)
      }
    }

    this.discMicroMat = this._createMicroStarCloud({
      count: 10000,
      seed: 6622,
      sizeScale: 350.0,
      generator: (rng) => {
        if (rng() < 0.08) {
          const knot = hiiKnots[Math.floor(rng() * hiiKnots.length)]!
          return {
            x: knot.x + randGaussian(rng) * 2.4,
            y: knot.y + randGaussian(rng) * 0.9,
            z: knot.z + randGaussian(rng) * 2.4,
            col: rng() < 0.65 ? '#ec4899' : '#a855f7',
            size: 0.85 + Math.pow(rng(), 2.0) * 1.9,
            alpha: 0.24 + rng() * 0.38,
          }
        }

        const armRoll = rng()
        const armIdx = armRoll < 0.44 ? 0 : armRoll < 0.78 ? 1 : 2
        let t = Math.pow(rng(), 0.82)
        if (Math.sin(t * 14 + armIdx * 2.1) > 0.78) {
          t = Math.min(1.06, t + 0.07)
        }

        const isOffArm = rng() < 0.27
        const angSpread = randGaussian(rng) * (isOffArm ? 0.92 : 0.24 + 0.15 * (1 - t))
        const radSpread = randGaussian(rng) * (isOffArm ? 11.5 : 4.2)
        const y = randGaussian(rng) * (isOffArm ? 3.4 : 2.0 - t * 0.7)
        const pos = evalAsymmetricArmPoint(armIdx, t, angSpread, radSpread, y)

        const p = rng()
        let col: string
        if (!isOffArm && rng() < 0.64) {
          col = p < 0.45 ? '#bae6fd' : p < 0.78 ? '#60a5fa' : '#e0e7ff'
        } else {
          col = p < 0.44 ? '#ffa454' : p < 0.76 ? '#ffd899' : '#c7d2fe'
        }

        const size = 0.72 + Math.pow(rng(), 2.2) * 1.85
        const alpha = (isOffArm ? 0.13 : 0.21) + rng() * 0.32
        return { x: pos.x, y: pos.y, z: pos.z, col, size, alpha }
      },
    })

    // 3. Outer Daily halo stream micro-stars
    const dailyEuler = new THREE.Euler(0.14, 0.22, -0.11)
    this.dailyMicroMat = this._createMicroStarCloud({
      count: 480,
      seed: 8833,
      sizeScale: 340.0,
      generator: (rng) => {
        const dayOffset = rng() * 45
        const streamBreaks = Math.floor(dayOffset / 14) * 0.28
        const baseAngle = (dayOffset / 50) * Math.PI * 1.72 - Math.PI * 0.72 + streamBreaks
        const angle = baseAngle + Math.sin(dayOffset * 0.45) * 0.09 + (rng() - 0.5) * 0.2
        const streamWave = Math.sin(angle * 2.3 + 0.7) * 12.0 + Math.cos(angle * 3.7 - 0.5) * 7.5
        const r = 92 + streamWave + randGaussian(rng) * 7.2
        const waveY = Math.sin(angle * 1.8 + 0.9) * 8.0 + randGaussian(rng) * 2.8

        const pos = new THREE.Vector3(
          Math.cos(angle) * r * 1.1,
          waveY,
          Math.sin(angle) * r * 0.84,
        ).applyEuler(dailyEuler)

        const col = rng() < 0.55 ? '#60a5fa' : rng() < 0.82 ? '#818cf8' : '#a5b4fc'
        return {
          x: pos.x,
          y: pos.y,
          z: pos.z,
          col,
          size: 0.72 + Math.pow(rng(), 2.2) * 1.6,
          alpha: 0.16 + rng() * 0.26,
        }
      },
    })
  }

  private _createMicroStarCloud(opts: {
    count: number
    seed: number
    sizeScale: number
    generator: (rng: () => number) => {
      x: number
      y: number
      z: number
      col: string
      size: number
      alpha: number
    }
  }): THREE.ShaderMaterial {
    const rng = createSeededRng(opts.seed)
    const positions = new Float32Array(opts.count * 3)
    const colors = new Float32Array(opts.count * 3)
    const sizes = new Float32Array(opts.count)
    const alphas = new Float32Array(opts.count)
    const tmpCol = new THREE.Color()

    for (let i = 0; i < opts.count; i++) {
      const s = opts.generator(rng)
      positions[i * 3] = s.x
      positions[i * 3 + 1] = s.y
      positions[i * 3 + 2] = s.z
      tmpCol.set(s.col)
      colors[i * 3] = tmpCol.r
      colors[i * 3 + 1] = tmpCol.g
      colors[i * 3 + 2] = tmpCol.b
      sizes[i] = s.size
      alphas[i] = s.alpha
    }

    const geom = new THREE.BufferGeometry()
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geom.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))
    geom.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
    geom.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1))
    this.microCloudGeoms.push(geom)

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uPixelRatio: { value: this.pixelRatio },
        uSizeScale: { value: opts.sizeScale },
        uRegionAlpha: { value: 1.0 },
      },
      vertexShader: BG_STAR_VERTEX_SHADER,
      fragmentShader: BG_STAR_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })

    const pts = new THREE.Points(geom, mat)
    pts.frustumCulled = false
    this.galaxyGroup.add(pts)
    return mat
  }

  private _buildInteractiveStarBuffer(capacity: number): void {
    this.starCapacity = capacity
    this.starPosAttr = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3)
    this.starColAttr = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3)
    this.starSizeAttr = new THREE.BufferAttribute(new Float32Array(capacity), 1)
    this.starAlphaAttr = new THREE.BufferAttribute(new Float32Array(capacity), 1)
    this.starSpikeAttr = new THREE.BufferAttribute(new Float32Array(capacity), 1)
    this.starFocusAttr = new THREE.BufferAttribute(new Float32Array(capacity), 1)

    const geom = new THREE.BufferGeometry()
    geom.setAttribute('position', this.starPosAttr)
    geom.setAttribute('aColor', this.starColAttr)
    geom.setAttribute('aSize', this.starSizeAttr)
    geom.setAttribute('aAlpha', this.starAlphaAttr)
    geom.setAttribute('aSpike', this.starSpikeAttr)
    geom.setAttribute('aFocus', this.starFocusAttr)
    geom.setDrawRange(0, 0)

    this.starMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uPixelRatio: { value: this.pixelRatio },
        uSizeScale: { value: 350.0 },
      },
      vertexShader: STAR_VERTEX_SHADER,
      fragmentShader: STAR_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })

    this.starPoints = new THREE.Points(geom, this.starMaterial)
    this.starPoints.frustumCulled = false
    this.galaxyGroup.add(this.starPoints)
  }

  private _buildLinkMeshes(): void {
    this.wikilinkGeom = new THREE.BufferGeometry()
    this.wikilinkMat = new THREE.ShaderMaterial({
      uniforms: { uOpacity: { value: 1.0 } },
      vertexShader: LINK_VERTEX_SHADER,
      fragmentShader: LINK_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    this.wikilinkLines = new THREE.LineSegments(this.wikilinkGeom, this.wikilinkMat)
    this.wikilinkLines.frustumCulled = false
    this.galaxyGroup.add(this.wikilinkLines)

    this.taglinkGeom = new THREE.BufferGeometry()
    this.taglinkMat = new THREE.ShaderMaterial({
      uniforms: { uOpacity: { value: 0.0 } },
      vertexShader: LINK_VERTEX_SHADER,
      fragmentShader: LINK_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    this.taglinkLines = new THREE.LineSegments(this.taglinkGeom, this.taglinkMat)
    this.taglinkLines.frustumCulled = false
    this.taglinkLines.visible = false
    this.galaxyGroup.add(this.taglinkLines)
  }

  private _buildSelectionReticle(accentHex: string): void {
    const ringGeo = new THREE.RingGeometry(0.96, 1.02, 64)
    this.selectRingMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(accentHex),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    this.selectRing = new THREE.Mesh(ringGeo, this.selectRingMat)
    this.selectRing.visible = false
    this.galaxyGroup.add(this.selectRing)

    const outerGeo = new THREE.RingGeometry(1.36, 1.4, 64)
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    this.selectRingOuter = new THREE.Mesh(outerGeo, outerMat)
    this.selectRing.add(this.selectRingOuter)

    const hoverGeo = new THREE.RingGeometry(0.92, 0.97, 48)
    this.hoverRingMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(accentHex),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    this.hoverRing = new THREE.Mesh(hoverGeo, this.hoverRingMat)
    this.hoverRing.visible = false
    this.galaxyGroup.add(this.hoverRing)
  }

  setAccent(hex: string): void {
    try {
      this.selectRingMat.color.set(hex)
      this.hoverRingMat.color.set(hex)
    } catch {}
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced
  }

  setSearchHighlight(ids: readonly string[] | null): void {
    this.searchHighlightIds = ids && ids.length > 0 ? new Set(ids) : null
  }

  flareNode(nodeId: string): void {
    const rec = this.starRecords.get(nodeId)
    if (rec) {
      rec.birthPulse = 1.45
    }
  }

  setLayout(layout: GalaxyLayoutResult, { animateDiff = true } = {}): void {
    this.layout = layout
    this._syncProjectNebulae(layout.projectSlugs || [], layout.projectPaletteIndex)

    const incomingIds = new Set(layout.nodes.map((n) => n.id))
    const hasExisting = this.starRecords.size > 0

    for (const [id, rec] of this.starRecords.entries()) {
      if (!incomingIds.has(id)) {
        if (animateDiff && hasExisting) {
          rec.removing = true
        } else {
          this.starRecords.delete(id)
        }
      }
    }

    for (const node of layout.nodes) {
      const existing = this.starRecords.get(node.id)
      if (existing) {
        existing.node = node
        existing.removing = false
        existing.targetColor.copy(node.color)
        existing.targetSize = node.size
        existing.targetBrightness = node.brightness
        existing.hasSpikes = node.hasSpikes
      } else {
        const isEntering = animateDiff && hasExisting
        this.starRecords.set(node.id, {
          node,
          position: node.position.clone(),
          currentColor: node.color.clone(),
          targetColor: node.color.clone(),
          currentSize: node.size,
          targetSize: node.size,
          currentBrightness: node.brightness,
          targetBrightness: node.brightness,
          hasSpikes: node.hasSpikes,
          life: isEntering ? 0.01 : 1.0,
          birthPulse: isEntering ? 1.0 : 0.0,
          removing: false,
          folderAlpha: this.visibleFolders[node.folder] !== false ? 1.0 : 0.0,
          focusVal: 1.0,
        })
      }
    }

    if (this.starRecords.size > this.starCapacity) {
      const parent = this.starPoints.parent
      parent?.remove(this.starPoints)
      this.starPoints.geometry.dispose()
      this._buildInteractiveStarBuffer(Math.ceil(this.starRecords.size * 1.5))
    }

    this.linksData = layout.links
    this.tagLinksData = layout.tagLinks
    this.linkEdgeSeeds = this._rebuildLinkGeometry(this.wikilinkGeom, this.linksData, false)
    this.tagEdgeSeeds = this._rebuildLinkGeometry(this.taglinkGeom, this.tagLinksData, true)
  }

  private _rebuildLinkGeometry(
    geom: THREE.BufferGeometry,
    links: readonly (GalaxyLinkItem | GalaxyTagLinkItem)[],
    isTagLink: boolean,
  ): Float32Array {
    const count = links.length
    const vertsPerLink = CURVE_SEGMENTS * 2
    const positions = new Float32Array(count * vertsPerLink * 3)
    const colors = new Float32Array(count * vertsPerLink * 3)
    const alphas = new Float32Array(count * vertsPerLink)
    const boosts = new Float32Array(count * vertsPerLink)
    const edgeSeeds = new Float32Array(count)

    const p0 = new THREE.Vector3()
    const p1 = new THREE.Vector3()
    const ctrl = new THREE.Vector3()
    const dir = new THREE.Vector3()
    const up = new THREE.Vector3(0, 1, 0)
    const altUp = new THREE.Vector3(1, 0, 0)
    const uAxis = new THREE.Vector3()
    const vAxis = new THREE.Vector3()
    const pt = new THREE.Vector3()
    const compact = this.layout?.isCompactVault ?? true

    for (let i = 0; i < count; i++) {
      const link = links[i]!
      const recA = this.starRecords.get(link.source)
      const recB = this.starRecords.get(link.target)
      if (!recA || !recB) continue

      p0.copy(recA.position)
      p1.copy(recB.position)
      const dist = p0.distanceTo(p1)
      dir.subVectors(p1, p0).normalize()
      uAxis.crossVectors(dir, Math.abs(dir.y) > 0.9 ? altUp : up).normalize()
      vAxis.crossVectors(dir, uAxis).normalize()

      const rng = createSeededRng(hashString(`${link.source}=>${link.target}`))
      const roll = rng() * Math.PI * 2
      const bendAmp = Math.min(28.0, dist * (0.13 + rng() * 0.14))

      ctrl.addVectors(p0, p1).multiplyScalar(0.5)
      ctrl.addScaledVector(uAxis, Math.cos(roll) * bendAmp)
      ctrl.addScaledVector(vAxis, Math.sin(roll) * bendAmp)

      edgeSeeds[i] = compact ? 0.72 + rng() * 0.45 : 0.42 + rng() * 0.82

      const isBridge = 'isBridge' in link && link.isBridge
      const isGhost = 'ghost' in link && link.ghost
      const col = isTagLink
        ? new THREE.Color('#8b5cf6')
        : isGhost
          ? new THREE.Color('#64748b')
          : isBridge
            ? new THREE.Color('#7aa7ff')
            : new THREE.Color('#60a5fa')

      const baseAlpha =
        (isTagLink
          ? 0.14
          : isGhost
            ? 0.18
            : compact
              ? isBridge
                ? 0.34
                : 0.44
              : isBridge
                ? 0.075
                : 0.16) * edgeSeeds[i]!

      for (let s = 0; s < CURVE_SEGMENTS; s++) {
        const t0 = s / CURVE_SEGMENTS
        const t1 = (s + 1) / CURVE_SEGMENTS

        for (let end = 0; end < 2; end++) {
          const t = end === 0 ? t0 : t1
          const omt = 1 - t
          pt.set(
            omt * omt * p0.x + 2 * omt * t * ctrl.x + t * t * p1.x,
            omt * omt * p0.y + 2 * omt * t * ctrl.y + t * t * p1.y,
            omt * omt * p0.z + 2 * omt * t * ctrl.z + t * t * p1.z,
          )

          const vIdx = i * vertsPerLink + s * 2 + end
          positions[vIdx * 3] = pt.x
          positions[vIdx * 3 + 1] = pt.y
          positions[vIdx * 3 + 2] = pt.z

          colors[vIdx * 3] = col.r
          colors[vIdx * 3 + 1] = col.g
          colors[vIdx * 3 + 2] = col.b

          const arcWeight = 0.72 + 0.28 * Math.sin(t * Math.PI)
          alphas[vIdx] = baseAlpha * arcWeight
        }
      }
    }

    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geom.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))
    geom.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1))
    geom.setAttribute('aFocusBoost', new THREE.BufferAttribute(boosts, 1))
    return edgeSeeds
  }

  setHoveredId(id: string | null): void {
    this.hoveredId = id || null
  }

  setSelectedId(id: string | null): void {
    this.selectedId = id || null
  }

  getNodeWorldPosition(id: string, out = new THREE.Vector3()): THREE.Vector3 | null {
    const rec = this.starRecords.get(id)
    if (!rec) return null
    out.copy(rec.position)
    this.galaxyGroup.localToWorld(out)
    return out
  }

  getLodProjectionData(cameraTarget = new THREE.Vector3()): LodProjectionData {
    this.galaxyGroup.updateMatrixWorld()
    this.camera.updateMatrixWorld()

    const camOrbitDist = this.camera.position.distanceTo(cameraTarget)
    const regions: LodRegionLabel[] = []
    const worldPos = new THREE.Vector3()
    const viewPos = new THREE.Vector3()
    const ndc = new THREE.Vector3()

    for (const anchor of this.layout?.regionAnchors || []) {
      if (this.visibleFolders[anchor.folder] === false) continue
      worldPos.copy(anchor.position).applyMatrix4(this.galaxyGroup.matrixWorld)
      viewPos.copy(worldPos).applyMatrix4(this.camera.matrixWorldInverse)
      if (viewPos.z >= -1) continue
      ndc.copy(worldPos).project(this.camera)
      if (ndc.x < -1.04 || ndc.x > 1.04 || ndc.y < -1.04 || ndc.y > 1.04) continue

      regions.push({
        id: anchor.id,
        label: anchor.label,
        folder: anchor.folder,
        swatch: anchor.swatch,
        sx: (ndc.x * 0.5 + 0.5) * this.width,
        sy: (-ndc.y * 0.5 + 0.5) * this.height,
      })
    }

    const compact = this.layout?.isCompactVault ?? true
    const maxNoteCamDist = compact ? 650 : Math.max(150, camOrbitDist * 1.35)
    const notes: LodNoteLabel[] = []

    for (const rec of this.starRecords.values()) {
      if (rec.removing || rec.life < 0.6) continue
      if (this.visibleFolders[rec.node.folder] === false) continue

      const isSelected = rec.node.id === this.selectedId
      const isHovered = rec.node.id === this.hoveredId

      worldPos.copy(rec.position).applyMatrix4(this.galaxyGroup.matrixWorld)
      viewPos.copy(worldPos).applyMatrix4(this.camera.matrixWorldInverse)
      const camDist = -viewPos.z
      if (camDist < 4) continue
      if (!isSelected && !isHovered && camDist > maxNoteCamDist) continue

      ndc.copy(worldPos).project(this.camera)
      if (ndc.x < -0.95 || ndc.x > 0.95 || ndc.y < -0.92 || ndc.y > 0.92) continue

      notes.push({
        node: rec.node,
        sx: (ndc.x * 0.5 + 0.5) * this.width,
        sy: (-ndc.y * 0.5 + 0.5) * this.height,
        camDist,
        isSelected,
        isHovered,
      })
    }

    return { camOrbitDist, regions, notes }
  }

  pickStarAtClientPos(clientX: number, clientY: number): LaidOutGalaxyNode | null {
    const rect = this.renderer.domElement.getBoundingClientRect()
    const px = clientX - rect.left
    const py = clientY - rect.top

    this.galaxyGroup.updateMatrixWorld()
    const worldPos = new THREE.Vector3()
    const viewPos = new THREE.Vector3()
    const ndc = new THREE.Vector3()

    let bestNode: LaidOutGalaxyNode | null = null
    let bestScore = Infinity

    for (const rec of this.starRecords.values()) {
      if (rec.removing || rec.life < 0.2) continue
      if (this.visibleFolders[rec.node.folder] === false) continue

      worldPos.copy(rec.position).applyMatrix4(this.galaxyGroup.matrixWorld)
      viewPos.copy(worldPos).applyMatrix4(this.camera.matrixWorldInverse)
      if (viewPos.z >= -0.5) continue

      ndc.copy(worldPos).project(this.camera)
      if (ndc.x < -1.05 || ndc.x > 1.05 || ndc.y < -1.05 || ndc.y > 1.05) continue

      const sx = (ndc.x * 0.5 + 0.5) * rect.width
      const sy = (-ndc.y * 0.5 + 0.5) * rect.height
      const distPx = Math.hypot(sx - px, sy - py)

      const estRadius = Math.max(12, Math.min(36, (rec.currentSize * 125) / Math.max(8, -viewPos.z)))
      if (distPx <= estRadius) {
        const score = distPx + -viewPos.z * 0.015
        if (score < bestScore) {
          bestScore = score
          bestNode = rec.node
        }
      }
    }
    return bestNode
  }

  update(dt: number, { screensaver = false, cameraTarget = null }: { screensaver?: boolean; cameraTarget?: THREE.Vector3 | null } = {}): void {
    const clampedDt = Math.min(0.05, Math.max(0.001, dt))
    this.time += clampedDt

    for (const folder of FOLDERS) {
      const target = this.visibleFolders[folder] !== false ? 1 : 0
      this.folderAlphas[folder] =
        (this.folderAlphas[folder] ?? 1) + (target - (this.folderAlphas[folder] ?? 1)) * Math.min(1, clampedDt * 8)
    }

    const activeFocusId = this.hoveredId || this.selectedId
    const focusRec = activeFocusId ? this.starRecords.get(activeFocusId) : null
    const neighborSet = focusRec ? new Set(focusRec.node.neighbors || []) : null

    const camToCoreDist = this.camera.position.length()
    const coreZoomFade = Math.max(0.28, Math.min(1.0, (camToCoreDist - 22) / 155))

    let idx = 0
    const toDelete: string[] = []
    for (const [id, rec] of this.starRecords.entries()) {
      if (rec.removing) {
        rec.life -= clampedDt * 0.9
        if (rec.life <= 0) {
          toDelete.push(id)
          continue
        }
      } else if (rec.life < 1) {
        rec.life = Math.min(1, rec.life + clampedDt * 0.85)
      }
      if (rec.birthPulse > 0) {
        rec.birthPulse = Math.max(0, rec.birthPulse - clampedDt * 0.65)
      }

      const lerpRate = Math.min(1, clampedDt * 6)
      rec.currentColor.lerp(rec.targetColor, lerpRate)
      rec.currentSize += (rec.targetSize - rec.currentSize) * lerpRate
      rec.currentBrightness += (rec.targetBrightness - rec.currentBrightness) * lerpRate

      const folderTarget = this.visibleFolders[rec.node.folder] !== false ? 1 : 0
      rec.folderAlpha += (folderTarget - rec.folderAlpha) * Math.min(1, clampedDt * 9)

      let targetFocus = 1.0
      if (this.searchHighlightIds) {
        targetFocus = this.searchHighlightIds.has(id) ? 1.5 : 0.24
      } else if (focusRec) {
        if (id === activeFocusId) targetFocus = 1.48
        else if (neighborSet?.has(id)) targetFocus = 1.22
        else targetFocus = 0.3
      }
      rec.focusVal += (targetFocus - rec.focusVal) * Math.min(1, clampedDt * 8)

      const easeLife = rec.removing ? rec.life : 1 - Math.pow(1 - rec.life, 3)
      const pulseBoost = 1 + rec.birthPulse * 0.85

      this.starPosAttr.setXYZ(idx, rec.position.x, rec.position.y, rec.position.z)
      this.starColAttr.setXYZ(idx, rec.currentColor.r, rec.currentColor.g, rec.currentColor.b)
      this.starSizeAttr.setX(idx, rec.currentSize * (0.25 + 0.75 * easeLife) * pulseBoost)
      this.starAlphaAttr.setX(
        idx,
        Math.min(1.45, rec.currentBrightness * easeLife * rec.folderAlpha * (1 + rec.birthPulse * 0.45)),
      )
      this.starSpikeAttr.setX(idx, rec.hasSpikes ? 1.0 : 0.0)
      this.starFocusAttr.setX(idx, rec.focusVal)
      idx++
    }

    for (const id of toDelete) this.starRecords.delete(id)

    this.starPoints.geometry.setDrawRange(0, idx)
    this.starPosAttr.needsUpdate = true
    this.starColAttr.needsUpdate = true
    this.starSizeAttr.needsUpdate = true
    this.starAlphaAttr.needsUpdate = true
    this.starSpikeAttr.needsUpdate = true
    this.starFocusAttr.needsUpdate = true

    this._updateLinkAlphas(this.wikilinkGeom, this.linksData, this.linkEdgeSeeds, false, activeFocusId)

    const targetTagOpacity = this.showTagLinks ? 1 : 0
    this.tagLinksOpacity += (targetTagOpacity - this.tagLinksOpacity) * Math.min(1, clampedDt * 7)
    this.taglinkMat.uniforms.uOpacity!.value = this.tagLinksOpacity
    this.taglinkLines.visible = this.tagLinksOpacity > 0.01
    if (this.taglinkLines.visible) {
      this._updateLinkAlphas(this.taglinkGeom, this.tagLinksData, this.tagEdgeSeeds, true, activeFocusId)
    }

    const animSpeed = this.reducedMotion ? 0 : 1
    for (const n of this.nebulaSprites) {
      n.mat.rotation += n.rotSpeed * clampedDt * animSpeed
      const regionMult = n.folder ? (this.folderAlphas[n.folder] ?? 1) : 1
      const dimMult = focusRec ? 0.7 : 1.0
      const coreMult = n.isCoreGlow ? coreZoomFade : 1.0
      n.mat.opacity = n.baseOpacity * regionMult * dimMult * coreMult
    }

    for (const dg of this.distantGalaxies) {
      dg.mat.rotation += dg.rotSpeed * clampedDt * animSpeed
      dg.mat.opacity = dg.baseOpacity * (focusRec ? 0.8 : 1.0)
    }

    for (const { mat } of this.projectNebulae.values()) {
      mat.uniforms.uRegionAlpha!.value = (this.folderAlphas.Projects ?? 1) * (focusRec ? 0.52 : 1.0)
    }

    if (this.coreMicroMat) {
      this.coreMicroMat.uniforms.uRegionAlpha!.value =
        (this.folderAlphas.Core ?? 1) * coreZoomFade * (focusRec ? 0.52 : 1.0)
    }
    if (this.discMicroMat) {
      this.discMicroMat.uniforms.uRegionAlpha!.value =
        (this.folderAlphas.Notes ?? 1) * (focusRec ? 0.44 : 1.0)
    }
    if (this.dailyMicroMat) {
      this.dailyMicroMat.uniforms.uRegionAlpha!.value =
        (this.folderAlphas.Daily ?? 1) * (focusRec ? 0.44 : 1.0)
    }

    // Background stars: fixed non-blinking brightness, still smoothly rotating & parallax-shifting with camera
    const camOffset = cameraTarget || new THREE.Vector3()
    for (const bg of this.bgLayers) {
      bg.points.position.set(
        (this.camera.position.x - camOffset.x) * (1 - bg.parallax) * 0.08,
        (this.camera.position.y - camOffset.y) * (1 - bg.parallax) * 0.08,
        (this.camera.position.z - camOffset.z) * (1 - bg.parallax) * 0.08,
      )
      if (!this.reducedMotion) {
        const bgRate = screensaver ? 0.0012 : 0.0022
        bg.points.rotation.y += clampedDt * bgRate * (1 + bg.parallax * 10)
      }
    }

    const rotRate = this.reducedMotion ? 0 : screensaver ? 0.0055 : 0.0038
    this.galaxyGroup.rotation.y += rotRate * clampedDt

    this._updateReticle(this.selectRing, this.selectedId, true)
    this._updateReticle(
      this.hoverRing,
      this.hoveredId && this.hoveredId !== this.selectedId ? this.hoveredId : null,
      false,
    )
  }

  private _updateLinkAlphas(
    geom: THREE.BufferGeometry,
    links: readonly (GalaxyLinkItem | GalaxyTagLinkItem)[],
    edgeSeeds: Float32Array,
    isTagLink: boolean,
    activeFocusId: string | null,
  ): void {
    const alphaAttr = geom.getAttribute('aAlpha') as THREE.BufferAttribute | undefined
    const boostAttr = geom.getAttribute('aFocusBoost') as THREE.BufferAttribute | undefined
    if (!alphaAttr || !boostAttr || links.length === 0) return
    const arr = alphaAttr.array as Float32Array
    const boostArr = boostAttr.array as Float32Array
    const vertsPerLink = CURVE_SEGMENTS * 2
    const compact = this.layout?.isCompactVault ?? true

    for (let i = 0; i < links.length; i++) {
      const link = links[i]!
      const recA = this.starRecords.get(link.source)
      const recB = this.starRecords.get(link.target)
      const seedMul = edgeSeeds[i] ?? 1.0

      if (!recA || !recB) {
        for (let k = 0; k < vertsPerLink; k++) {
          arr[i * vertsPerLink + k] = 0
          boostArr[i * vertsPerLink + k] = 0
        }
        continue
      }

      const lifeAlpha = Math.min(recA.life, recB.life)
      const visAlpha = Math.min(recA.folderAlpha, recB.folderAlpha)
      const isBridge = 'isBridge' in link && link.isBridge
      const isGhost = 'ghost' in link && link.ghost
      let base =
        (isTagLink
          ? 0.14
          : isGhost
            ? 0.18
            : compact
              ? isBridge
                ? 0.34
                : 0.44
              : isBridge
                ? 0.075
                : 0.16) * seedMul
      let boost = 0.0

      if (activeFocusId) {
        const incident = link.source === activeFocusId || link.target === activeFocusId
        if (incident) {
          base = (isTagLink ? 0.5 : 0.72) * (0.55 + 0.45 * seedMul)
          boost = 1.0
        } else {
          base = (compact ? 0.08 : 0.012) * seedMul
        }
      }

      const finalAlpha = base * lifeAlpha * visAlpha
      for (let s = 0; s < CURVE_SEGMENTS; s++) {
        const t0 = s / CURVE_SEGMENTS
        const t1 = (s + 1) / CURVE_SEGMENTS
        const w0 = 0.72 + 0.28 * Math.sin(t0 * Math.PI)
        const w1 = 0.72 + 0.28 * Math.sin(t1 * Math.PI)
        const v0 = i * vertsPerLink + s * 2
        arr[v0] = finalAlpha * w0
        arr[v0 + 1] = finalAlpha * w1
        boostArr[v0] = boost
        boostArr[v0 + 1] = boost
      }
    }
    alphaAttr.needsUpdate = true
    boostAttr.needsUpdate = true
  }

  private _updateReticle(ring: THREE.Mesh, targetId: string | null, animateSpin: boolean): void {
    const rec = targetId ? this.starRecords.get(targetId) : null
    if (!rec || rec.removing || this.visibleFolders[rec.node.folder] === false) {
      ring.visible = false
      return
    }
    ring.visible = true
    ring.position.copy(rec.position)
    ring.quaternion.copy(this.galaxyGroup.quaternion).invert().multiply(this.camera.quaternion)
    const baseScale = Math.max(1.2, Math.min(2.4, 0.95 + rec.currentSize * 0.12))
    const pulse = animateSpin && !this.reducedMotion ? 1 + Math.sin(this.time * 2.6) * 0.045 : 1
    ring.scale.setScalar(baseScale * pulse)
    if (animateSpin && !this.reducedMotion) {
      this.selectRingOuter.rotation.z = this.time * 0.45
    }
  }

  render(): void {
    this.composer.render()
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, width)
    this.height = Math.max(1, height)
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2)

    this.camera.aspect = this.width / this.height
    this.camera.updateProjectionMatrix()

    this.renderer.setPixelRatio(this.pixelRatio)
    this.renderer.setSize(this.width, this.height)
    this.composer.setPixelRatio(this.pixelRatio)
    this.composer.setSize(this.width, this.height)
    this.bloomPass.resolution.set(this.width, this.height)

    this.starMaterial.uniforms.uPixelRatio!.value = this.pixelRatio
    if (this.coreMicroMat) this.coreMicroMat.uniforms.uPixelRatio!.value = this.pixelRatio
    if (this.discMicroMat) this.discMicroMat.uniforms.uPixelRatio!.value = this.pixelRatio
    if (this.dailyMicroMat) this.dailyMicroMat.uniforms.uPixelRatio!.value = this.pixelRatio
    for (const bg of this.bgLayers) bg.mat.uniforms.uPixelRatio!.value = this.pixelRatio
    for (const { mat } of this.projectNebulae.values()) {
      mat.uniforms.uPixelRatio!.value = this.pixelRatio
    }
  }

  dispose(): void {
    for (const bg of this.bgLayers) {
      bg.geom.dispose()
      bg.mat.dispose()
    }
    for (const geom of this.microCloudGeoms) {
      geom.dispose()
    }
    this.coreMicroMat?.dispose()
    this.discMicroMat?.dispose()
    this.dailyMicroMat?.dispose()
    for (const n of this.nebulaSprites) {
      n.mat.dispose()
    }
    for (const dg of this.distantGalaxies) {
      dg.mat.dispose()
    }
    for (const { mat, geom } of this.projectNebulae.values()) {
      geom.dispose()
      mat.dispose()
    }
    this.starPoints.geometry.dispose()
    this.starMaterial.dispose()
    this.wikilinkGeom.dispose()
    this.wikilinkMat.dispose()
    this.taglinkGeom.dispose()
    this.taglinkMat.dispose()
    this.selectRing.geometry.dispose()
    this.selectRingMat.dispose()
    this.selectRingOuter.geometry.dispose()
    ;(this.selectRingOuter.material as THREE.Material).dispose()
    this.hoverRing.geometry.dispose()
    this.hoverRingMat.dispose()
    for (const tex of this.textures.all) {
      tex.dispose()
    }
    this.bloomPass.dispose()
    this.composer.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
