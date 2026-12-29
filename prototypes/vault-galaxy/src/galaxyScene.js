/**
 * Three.js galaxy renderer:
 * - Near-black deep space (#060608) with Hubble deep-field distant blurry galaxies
 *   and large soft multi-hue cosmic nebula clouds
 * - High-density 3-layer parallax starfield (~42,000 multicolor stars)
 * - Organic asymmetric spiral arms & globular-cluster core micro-stars with distance-scaled glow
 * - Irregular seed-varied Crab-style filamentary shells per project satellite
 * - Custom GLSL star shader with sizeAttenuation, diffraction spikes, twinkle, and life transitions
 * - Curved quadratic-Bezier wikilink & tag-constellation meshes with varied opacity & focus boost
 * - Toned photographic UnrealBloomPass + OutputPass HDR pipeline
 */

import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  FOLDERS,
  SPIRAL_ARMS,
  createSeededRng,
  evalAsymmetricArmPoint,
  getProjectCenter,
  getProjectSlot,
  hashString,
  randGaussian
} from './layout.js';

const CURVE_SEGMENTS = 16;

// ---------------------------------------------------------------------------
// Procedural 2D Noise, Nebulae & Deep-Field Galaxy Textures
// ---------------------------------------------------------------------------

function makeValueNoise2D(seed) {
  const rng = createSeededRng(seed);
  const size = 64;
  const grid = new Float32Array(size * size);
  for (let i = 0; i < grid.length; i++) grid[i] = rng();

  function sample(x, y) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const x0 = ((xi % size) + size) % size;
    const y0 = ((yi % size) + size) % size;
    const x1 = (x0 + 1) % size;
    const y1 = (y0 + 1) % size;

    const a = grid[y0 * size + x0];
    const b = grid[y0 * size + x1];
    const c = grid[y1 * size + x0];
    const d = grid[y1 * size + x1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }

  return function fbm(x, y, octaves = 4) {
    let val = 0;
    let amp = 0.5;
    let freq = 1;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      val += amp * sample(x * freq, y * freq);
      norm += amp;
      amp *= 0.5;
      freq *= 2.03;
    }
    return val / norm;
  };
}

function createProceduralTextures() {
  const makeCanvasTex = (size, drawFn) => {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    drawFn(ctx, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  // 1. Soft radial core bulge glow (warm amber-gold halo)
  const coreGlow = makeCanvasTex(256, (ctx, size) => {
    const half = size / 2;
    const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0.0, 'rgba(255, 248, 226, 0.88)');
    grad.addColorStop(0.20, 'rgba(255, 214, 146, 0.45)');
    grad.addColorStop(0.48, 'rgba(245, 168, 86, 0.14)');
    grad.addColorStop(0.80, 'rgba(180, 108, 48, 0.03)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  });

  // 2. Irregular Crab-style glowing interior plasma variants (cyan/teal gas)
  const makeCrabPlasma = (seed) =>
    makeCanvasTex(256, (ctx, size) => {
      const img = ctx.createImageData(size, size);
      const data = img.data;
      const fbm = makeValueNoise2D(seed);
      const fbmWarp = makeValueNoise2D(seed + 1933);

      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const nx = (x / size) * 2 - 1;
          const ny = (y / size) * 2 - 1;
          const rawR = Math.sqrt(nx * nx + ny * ny);
          if (rawR >= 1.0) continue;

          const ang = Math.atan2(ny, nx);
          const wobble = 0.14 * Math.sin(ang * 3 + seed * 0.1) + 0.09 * Math.cos(ang * 5 - 1.2);
          const r = rawR * (1.0 + wobble);
          const rawFade = Math.pow(Math.max(0, 1.0 - rawR), 1.65);

          const wx = (fbmWarp(nx * 2.5 + 3.1, ny * 2.5 + 1.7, 3) - 0.5) * 0.95;
          const wy = (fbmWarp(nx * 2.5 + 8.4, ny * 2.5 + 4.9, 3) - 0.5) * 0.95;
          const n = fbm((nx + wx) * 3.5 + 7, (ny + wy) * 3.5 + 7, 4);
          const ridge = Math.pow(1.0 - Math.abs(n * 2 - 1), 2.4);
          const radial = Math.pow(Math.max(0, 1 - r), 1.65) * rawFade;
          const density = radial * (0.20 + 0.45 * Math.pow(n, 1.6) + 0.90 * ridge);
          const alpha = Math.min(1, density * 1.12);

          const idx = (y * size + x) * 4;
          data[idx] = Math.round(130 + 120 * ridge);
          data[idx + 1] = Math.round(220 + 35 * Math.max(n, ridge));
          data[idx + 2] = 255;
          data[idx + 3] = Math.round(alpha * 255);
        }
      }
      ctx.putImageData(img, 0, 0);
    });

  // 3. Irregular Crab-style outer filamentary shell variants (zero edge clipping)
  const makeCrabFilament = (seed) =>
    makeCanvasTex(256, (ctx, size) => {
      const img = ctx.createImageData(size, size);
      const data = img.data;
      const fbmA = makeValueNoise2D(seed);
      const fbmB = makeValueNoise2D(seed + 4217);
      const phaseA = (seed % 31) * 0.2;

      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const nx = (x / size) * 2 - 1;
          const ny = (y / size) * 2 - 1;
          const rawR = Math.sqrt(nx * nx + ny * ny);
          if (rawR >= 1.0) continue;

          const ang = Math.atan2(ny, nx);
          const lobing =
            0.18 * Math.sin(ang * 2 + phaseA) +
            0.12 * Math.cos(ang * 3 - phaseA * 1.7) +
            0.07 * Math.sin(ang * 5 + 1.1);
          const r = rawR * (1.0 + lobing);
          const rawEdgeFade = Math.pow(Math.max(0, 1.0 - rawR), 1.9);

          const wx = (fbmB(nx * 2.7 + 2.1, ny * 2.7 + 7.3, 3) - 0.5) * 1.15;
          const wy = (fbmB(nx * 2.7 + 8.9, ny * 2.7 + 3.5, 3) - 0.5) * 1.15;
          const n1 = fbmA((nx + wx) * 5.2 + 4, (ny + wy) * 5.2 + 4, 4);
          const n2 = fbmB((nx - wy) * 8.6 + 12, (ny + wx) * 8.6 + 12, 3);

          const filament = Math.pow(1.0 - Math.abs(n1 * 2 - 1), 3.4);
          const web = Math.pow(1.0 - Math.abs(n2 * 2 - 1), 4.0);
          const asym = 0.58 + 0.42 * Math.sin(ang + phaseA + n1 * 2.0);
          const shellMask = Math.exp(-Math.pow((r - 0.44) / 0.30, 2)) * rawEdgeFade * asym;
          const intensity = shellMask * (1.72 * filament + 1.12 * web);
          const alpha = Math.min(1, intensity);

          const idx = (y * size + x) * 4;
          data[idx] = 255;
          data[idx + 1] = Math.round(94 + 145 * filament);
          data[idx + 2] = Math.round(34 + 75 * web);
          data[idx + 3] = Math.round(alpha * 255);
        }
      }
      ctx.putImageData(img, 0, 0);
    });

  // 4. Soft cosmic wisp texture for spiral arms, HII knots, and sky haze
  const makeCosmicWisp = (seed, power = 1.9) =>
    makeCanvasTex(256, (ctx, size) => {
      const img = ctx.createImageData(size, size);
      const data = img.data;
      const fbm = makeValueNoise2D(seed);
      const warp = makeValueNoise2D(seed + 701);

      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const nx = (x / size) * 2 - 1;
          const ny = (y / size) * 2 - 1;
          const r = Math.sqrt(nx * nx + ny * ny);
          if (r >= 1.0) continue;

          const wx = (warp(nx * 1.9 + 1.4, ny * 1.9 + 3.8, 3) - 0.5) * 0.8;
          const wy = (warp(nx * 1.9 + 6.2, ny * 1.9 + 2.1, 3) - 0.5) * 0.8;
          const n = fbm((nx + wx) * 2.3 + 3.0, (ny + wy) * 2.3 + 6.0, 4);
          const falloff = Math.pow(Math.max(0, 1 - r), power);
          const cloud = 0.30 + 0.70 * Math.pow(Math.max(0, n * 1.1 - 0.05), 1.2);
          const alpha = Math.min(1, falloff * cloud * 1.15);

          const idx = (y * size + x) * 4;
          data[idx] = 246;
          data[idx + 1] = 248;
          data[idx + 2] = 255;
          data[idx + 3] = Math.round(alpha * 255);
        }
      }
      ctx.putImageData(img, 0, 0);
    });

  // 5. Hubble Deep-Field blurry distant spiral, edge-on, & elliptical background galaxies
  const makeDistantSpiral = (seed, tiltY = 0.52, arms = 2.0) =>
    makeCanvasTex(256, (ctx, size) => {
      const img = ctx.createImageData(size, size);
      const data = img.data;
      const fbm = makeValueNoise2D(seed);

      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const nx = (x / size) * 2 - 1;
          const ny = ((y / size) * 2 - 1) / tiltY;
          const rawR = Math.sqrt(nx * nx + ny * ny);
          if (rawR >= 1.0) continue;

          const ang = Math.atan2(ny, nx);
          const n = fbm(nx * 2.2 + 3.0, ny * 2.2 + 5.0, 3);
          const spiral = 0.5 + 0.5 * Math.cos(ang * arms - rawR * 8.2 + n * 1.9);
          const core = Math.exp(-rawR * rawR * 9.5);
          const disc = Math.pow(Math.max(0, 1 - rawR), 1.75) * (0.36 + 0.64 * Math.pow(spiral, 1.3));
          const edgeFade = Math.pow(Math.max(0, 1 - Math.hypot(nx, (y / size) * 2 - 1)), 1.35);
          const intensity = (core * 0.92 + disc * 0.78) * edgeFade;

          const idx = (y * size + x) * 4;
          data[idx] = Math.round(255 * Math.min(1, 0.86 + core * 0.14));
          data[idx + 1] = Math.round(255 * Math.min(1, 0.90 + core * 0.10));
          data[idx + 2] = 255;
          data[idx + 3] = Math.round(Math.min(1, intensity) * 255);
        }
      }
      ctx.putImageData(img, 0, 0);
    });

  const makeDistantElliptical = (seed = 7319, tiltY = 0.64) =>
    makeCanvasTex(256, (ctx, size) => {
      const img = ctx.createImageData(size, size);
      const data = img.data;
      const fbm = makeValueNoise2D(seed);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const nx = (x / size) * 2 - 1;
          const ny = ((y / size) * 2 - 1) / tiltY;
          const r = Math.sqrt(nx * nx + ny * ny);
          if (r >= 1.0) continue;
          const rawFade = Math.pow(Math.max(0, 1 - Math.hypot(nx, (y / size) * 2 - 1)), 1.5);
          const grain = 0.86 + 0.28 * fbm(nx * 4.5 + 2.0, ny * 4.5 + 3.0, 3);
          const profile = (Math.exp(-r * r * 11.0) * 0.85 + Math.exp(-r * 3.4) * 0.40) * rawFade * grain;
          const idx = (y * size + x) * 4;
          data[idx] = 255;
          data[idx + 1] = 242;
          data[idx + 2] = 218;
          data[idx + 3] = Math.round(Math.min(1, profile) * 255);
        }
      }
      ctx.putImageData(img, 0, 0);
    });

  return {
    coreGlow,
    crabPlasmas: [makeCrabPlasma(104729), makeCrabPlasma(209173)],
    crabFilaments: [
      makeCrabFilament(88171),
      makeCrabFilament(55213),
      makeCrabFilament(71933)
    ],
    spiralWisp: makeCosmicWisp(19283, 2.1),
    skyHaze: [makeCosmicWisp(41897, 1.85), makeCosmicWisp(67421, 1.75)],
    distantGalaxies: [
      makeDistantSpiral(31337, 0.56, 2.0),
      makeDistantSpiral(91811, 0.26, 2.0),
      makeDistantSpiral(54721, 0.82, 3.0),
      makeDistantElliptical(7319, 0.64)
    ]
  };
}

// ---------------------------------------------------------------------------
// Custom GLSL Shaders
// ---------------------------------------------------------------------------

const STAR_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aAlpha;
  attribute float aPhase;
  attribute float aTwinkleSpeed;
  attribute float aSpike;
  attribute float aFocus;

  uniform float uTime;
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

    float twinkle = 0.88 + 0.12 * sin(uTime * aTwinkleSpeed + aPhase);
    vAlpha = aAlpha * twinkle;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float dist = max(8.0, -mvPosition.z);
    float ptSize = aSize * uPixelRatio * (uSizeScale / dist);
    gl_PointSize = clamp(ptSize, 1.5, 130.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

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

    // Photographic crisp core + saturated spectral halo + delicate corona
    float core = exp(-d * d * 32.0) * 0.96;
    float halo = exp(-d * d * 5.2) * 0.78;
    float corona = exp(-d * 3.3) * 0.16 * smoothstep(1.0, 0.22, d);

    float spikes = 0.0;
    if (vSpike > 0.01) {
      float sx = exp(-abs(uv.y) * 32.0) * exp(-abs(uv.x) * 5.2);
      float sy = exp(-abs(uv.x) * 32.0) * exp(-abs(uv.y) * 5.2);
      spikes = (sx + sy) * 0.36 * vSpike * smoothstep(1.0, 0.15, d);
    }

    vec3 coreTint = mix(vColor, vec3(1.0), 0.28);
    vec3 col = coreTint * (core + spikes * 0.8) + vColor * (halo + corona);
    col *= max(0.2, vFocus);

    float alpha = clamp((core * 0.8 + halo + corona + spikes) * vAlpha, 0.0, 1.0);
    gl_FragColor = vec4(col, alpha);
  }
`;

const BG_STAR_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aAlpha;
  attribute float aPhase;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uSizeScale;
  uniform float uRegionAlpha;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vGlow;

  void main() {
    vColor = aColor;
    float twinkle = 0.82 + 0.18 * sin(uTime * 1.15 + aPhase);
    vAlpha = aAlpha * twinkle * uRegionAlpha;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float dist = max(12.0, -mvPosition.z);
    float ptSize = aSize * uPixelRatio * (uSizeScale / dist);
    vGlow = smoothstep(2.4, 5.5, ptSize);
    gl_PointSize = clamp(ptSize, 1.0, 16.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const BG_STAR_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vGlow;

  void main() {
    if (vAlpha <= 0.003) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv) * 2.0;
    if (d > 1.0) discard;

    float core = exp(-d * d * 10.5) * 1.35;
    float halo = exp(-d * 2.6) * (0.22 + 0.28 * vGlow);
    vec3 col = mix(vColor, vec3(1.0), core * 0.28) * (core + halo);
    gl_FragColor = vec4(col, clamp((core + halo) * vAlpha, 0.0, 1.0));
  }
`;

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
    float distFade = mix(clamp(160.0 / camDist, 0.42, 1.0), clamp(160.0 / camDist, 0.50, 1.0), aFocusBoost);
    vAlpha = aAlpha * uOpacity * distFade;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const LINK_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.0015) discard;
    gl_FragColor = vec4(vColor, vAlpha);
  }
`;

// ---------------------------------------------------------------------------
// GalaxyScene Class
// ---------------------------------------------------------------------------

export class GalaxyScene {
  constructor(container) {
    this.container = container;
    this.width = container.clientWidth || window.innerWidth;
    this.height = container.clientHeight || window.innerHeight;

    // Renderer: DeepSeek obsidian-black backdrop (#060608)
    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance'
    });
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(this.width, this.height);
    this.renderer.setClearColor(0x040407, 1);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.98;
    container.appendChild(this.renderer.domElement);

    // Scene & Camera
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x040407);
    this.camera = new THREE.PerspectiveCamera(48, this.width / this.height, 0.5, 3600);
    this.camera.position.set(14, 174, 272);

    // Root galaxy group
    this.galaxyGroup = new THREE.Group();
    this.scene.add(this.galaxyGroup);

    this.bgLayers = [];

    // Post-processing: toned photographic bloom (no white-blob overexposure)
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(this.width, this.height),
      0.32,
      0.30,
      0.70
    );
    this.outputPass = new OutputPass();
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.outputPass);

    this.textures = createProceduralTextures();

    // State
    this.time = 0;
    this.visibleFolders = {
      Core: true,
      Atlas: true,
      Notes: true,
      Projects: true,
      Daily: true
    };
    this.folderAlphas = {
      Core: 1,
      Atlas: 1,
      Notes: 1,
      Projects: 1,
      Daily: 1
    };
    this.showTagLinks = false;
    this.tagLinksOpacity = 0;

    this.hoveredId = null;
    this.selectedId = null;
    this.starRecords = new Map();
    this.linksData = [];
    this.tagLinksData = [];
    this.linkEdgeSeeds = [];
    this.tagEdgeSeeds = [];
    this.projectNebulae = new Map();
    this.nebulaSprites = [];
    this.coreNebulaSprites = [];
    this.distantGalaxies = [];

    // Build static cosmic layers + dynamic containers
    this._buildBackgroundStarfields();
    this._buildDistantDeepFieldGalaxies();
    this._buildDistantHaze();
    this._buildCoreAndSpiralNebulae();
    this._buildAmbientGalacticMicroStars();
    this._buildInteractiveStarBuffer(1024);
    this._buildLinkMeshes();
    this._buildSelectionReticle();
  }

  _buildBackgroundStarfields() {
    const layerConfigs = [
      { count: 14000, minR: 460, maxR: 700, sizeMin: 0.65, sizeMax: 1.95, alphaMax: 0.78, parallax: 0.015, seed: 101 },
      { count: 15000, minR: 760, maxR: 1120, sizeMin: 0.60, sizeMax: 1.75, alphaMax: 0.58, parallax: 0.008, seed: 202 },
      { count: 13000, minR: 1180, maxR: 1680, sizeMin: 0.55, sizeMax: 1.50, alphaMax: 0.42, parallax: 0.003, seed: 303 }
    ];

    const palette = [
      '#ffffff', '#fffaf2', '#fff7eb', '#f5f8ff', '#eef4ff',
      '#ff9f4d', '#ffb866', '#ff8038', '#ffd584',
      '#93c5fd', '#bfdbfe', '#a5b4fc'
    ].map((hex) => new THREE.Color(hex));

    for (const cfg of layerConfigs) {
      const rng = createSeededRng(cfg.seed);
      const positions = new Float32Array(cfg.count * 3);
      const colors = new Float32Array(cfg.count * 3);
      const sizes = new Float32Array(cfg.count);
      const alphas = new Float32Array(cfg.count);
      const phases = new Float32Array(cfg.count);

      for (let i = 0; i < cfg.count; i++) {
        const u = rng() * 2 - 1;
        const theta = rng() * Math.PI * 2;
        const s = Math.sqrt(1 - u * u);
        const r = cfg.minR + rng() * (cfg.maxR - cfg.minR);

        positions[i * 3] = r * s * Math.cos(theta);
        positions[i * 3 + 1] = r * u;
        positions[i * 3 + 2] = r * s * Math.sin(theta);

        const col = palette[Math.floor(rng() * palette.length)];
        colors[i * 3] = col.r;
        colors[i * 3 + 1] = col.g;
        colors[i * 3 + 2] = col.b;

        const brightBoost = rng() < 0.018 ? 1.75 : 1.0;
        sizes[i] = (cfg.sizeMin + Math.pow(rng(), 2.8) * (cfg.sizeMax - cfg.sizeMin)) * brightBoost;
        alphas[i] = Math.min(1.0, (0.2 + rng() * 0.78) * cfg.alphaMax * (brightBoost > 1 ? 1.15 : 1.0));
        phases[i] = rng() * Math.PI * 2;
      }

      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geom.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
      geom.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
      geom.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
      geom.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: this.pixelRatio },
          uSizeScale: { value: 640.0 },
          uRegionAlpha: { value: 1.0 }
        },
        vertexShader: BG_STAR_VERTEX_SHADER,
        fragmentShader: BG_STAR_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });

      const points = new THREE.Points(geom, mat);
      points.frustumCulled = false;
      this.scene.add(points);
      this.bgLayers.push({ points, mat, parallax: cfg.parallax });
    }
  }

  _buildDistantDeepFieldGalaxies() {
    // Hubble Deep-Field distant faint out-of-focus spiral & elliptical galaxies
    const rng = createSeededRng(314159);
    const tints = ['#c7d8ff', '#ffd6a5', '#d8b4fe', '#93c5fd', '#ffbe98', '#cbd5e1'];

    for (let i = 0; i < 48; i++) {
      const tex = this.textures.distantGalaxies[i % this.textures.distantGalaxies.length];
      const baseColor = new THREE.Color(tints[i % tints.length]);
      const hsl = {};
      baseColor.getHSL(hsl);

      const mat = new THREE.SpriteMaterial({
        map: tex,
        color: baseColor,
        transparent: true,
        opacity: 0.14 + rng() * 0.12,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        rotation: rng() * Math.PI * 2
      });

      const sprite = new THREE.Sprite(mat);
      const u = rng() * 2 - 1;
      const theta = rng() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const r = 640 + rng() * 480;
      sprite.position.set(r * s * Math.cos(theta), r * u, r * s * Math.sin(theta));

      const scaleW = 48 + Math.pow(rng(), 1.35) * 66;
      const scaleH = scaleW * (0.68 + rng() * 0.42);
      sprite.scale.set(scaleW, scaleH, 1);

      this.scene.add(sprite);
      this.distantGalaxies.push({
        sprite,
        mat,
        baseHsl: hsl,
        baseOpacity: mat.opacity,
        rotSpeed: (rng() - 0.5) * 0.004,
        huePhase: rng() * Math.PI * 2
      });
    }
  }

  _buildDistantHaze() {
    // Large soft colorful deep-field nebula clouds across the sky sphere
    const rng = createSeededRng(7741);
    const hazeColors = [
      '#6d28d9', // DeepSeek violet
      '#2563eb', // DeepSeek sapphire
      '#0e7490', // deep teal
      '#be185d', // rose-magenta
      '#b45309', // dusty amber-copper
      '#4338ca', // deep indigo
      '#9333ea'  // cosmic orchid
    ];

    for (let i = 0; i < 32; i++) {
      const tex = this.textures.skyHaze[i % this.textures.skyHaze.length];
      const baseColor = new THREE.Color(hazeColors[i % hazeColors.length]);
      const hsl = {};
      baseColor.getHSL(hsl);

      const mat = new THREE.SpriteMaterial({
        map: tex,
        color: baseColor.clone(),
        transparent: true,
        opacity: 0.085 + rng() * 0.06,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        rotation: rng() * Math.PI * 2
      });

      const sprite = new THREE.Sprite(mat);
      const u = rng() * 2 - 1;
      const theta = rng() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const r = 460 + rng() * 320;
      sprite.position.set(r * s * Math.cos(theta), r * u, r * s * Math.sin(theta));
      const scaleW = 420 + rng() * 320;
      const scaleH = scaleW * (0.68 + rng() * 0.42);
      sprite.scale.set(scaleW, scaleH, 1);

      this.scene.add(sprite);
      this.nebulaSprites.push({
        sprite,
        mat,
        baseHsl: hsl,
        baseOpacity: mat.opacity,
        rotSpeed: (rng() - 0.5) * 0.008,
        huePhase: rng() * Math.PI * 2,
        folder: null
      });
    }
  }

  _addNebulaSprite({
    tex,
    colorHex,
    position,
    scale,
    opacity,
    rotation = 0,
    rotSpeed = 0.01,
    folder = 'Notes',
    parent = this.galaxyGroup,
    isCoreGlow = false
  }) {
    const baseColor = new THREE.Color(colorHex);
    const hsl = {};
    baseColor.getHSL(hsl);

    const mat = new THREE.SpriteMaterial({
      map: tex,
      color: baseColor.clone(),
      transparent: true,
      opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      rotation
    });

    const sprite = new THREE.Sprite(mat);
    sprite.position.copy(position);
    if (Array.isArray(scale)) {
      sprite.scale.set(scale[0], scale[1], 1);
    } else {
      sprite.scale.set(scale, scale, 1);
    }
    parent.add(sprite);

    const entry = {
      sprite,
      mat,
      baseHsl: hsl,
      baseOpacity: opacity,
      rotSpeed,
      huePhase: (hashString(`${colorHex}:${position.x.toFixed(1)}:${rotation.toFixed(2)}`) % 100) * 0.0628,
      folder,
      isCoreGlow
    };
    this.nebulaSprites.push(entry);
    if (isCoreGlow) this.coreNebulaSprites.push(entry);
    return entry;
  }

  _buildCoreAndSpiralNebulae() {
    // 1. Subtle warm golden galactic core bulge (scales down smoothly when zoomed in!)
    this._addNebulaSprite({
      tex: this.textures.coreGlow,
      colorHex: '#f5b04c',
      position: new THREE.Vector3(0, 0, 0),
      scale: 28,
      opacity: 0.11,
      rotSpeed: 0.006,
      folder: 'Core',
      isCoreGlow: true
    });
    this._addNebulaSprite({
      tex: this.textures.coreGlow,
      colorHex: '#fff0cf',
      position: new THREE.Vector3(0, 0, 0),
      scale: 13,
      opacity: 0.09,
      rotSpeed: -0.01,
      folder: 'Core',
      isCoreGlow: true
    });

    // 2. Asymmetric organic spiral arms (DeepSeek blue/indigo wisps + pink/magenta HII knots)
    const rng = createSeededRng(4242);
    for (let armIdx = 0; armIdx < SPIRAL_ARMS.length; armIdx++) {
      const steps = armIdx === 0 ? 7 : armIdx === 1 ? 6 : 5;
      for (let step = 0; step < steps; step++) {
        const t = 0.08 + (step / steps) * 0.92;
        // Occasional natural dark gap along the arm
        if (armIdx === 2 && step === 2) continue;

        const pos = evalAsymmetricArmPoint(
          armIdx,
          t,
          (rng() - 0.5) * 0.16,
          (rng() - 0.5) * 5.0,
          (rng() - 0.5) * 1.8
        );

        this._addNebulaSprite({
          tex: this.textures.spiralWisp,
          colorHex: t < 0.4 ? '#60a5fa' : '#4f46e5',
          position: pos,
          scale: [28 + rng() * 14, 17 + rng() * 9],
          opacity: 0.075 + (1 - t) * 0.035,
          rotation: rng() * Math.PI * 2,
          rotSpeed: (rng() - 0.5) * 0.012,
          folder: 'Notes'
        });

        // Scattered pink/magenta HII star-forming knots
        if ((step === 1 && armIdx !== 2) || step === 3 || (step === 5 && armIdx === 0)) {
          const knotPos = pos.clone().add(
            new THREE.Vector3((rng() - 0.5) * 7, (rng() - 0.5) * 1.6, (rng() - 0.5) * 7)
          );
          this._addNebulaSprite({
            tex: this.textures.crabPlasmas[step % 2],
            colorHex: step % 2 === 0 ? '#ec4899' : '#a855f7',
            position: knotPos,
            scale: [14 + rng() * 6, 10 + rng() * 5],
            opacity: 0.095,
            rotation: rng() * Math.PI * 2,
            rotSpeed: (rng() - 0.5) * 0.018,
            folder: 'Notes'
          });
        }
      }
    }
  }

  _syncProjectNebulae(projectSlugs) {
    for (const slug of projectSlugs) {
      if (this.projectNebulae.has(slug)) continue;
      const center = getProjectCenter(slug);
      const rng = createSeededRng(hashString(`crab-shell:${slug}`));
      const group = new THREE.Group();
      group.position.copy(center);
      this.galaxyGroup.add(group);

      const baseAngle = rng() * Math.PI * 2;
      const majorStretch = 1.05 + rng() * 0.30;
      const minorStretch = 0.78 + rng() * 0.22;

      // 1. Cyan/teal glowing inner gas
      const innerColors = ['#38bdf8', '#22d3ee', '#7dd3fc'];
      for (let i = 0; i < 3; i++) {
        const ang = baseAngle + (rng() - 0.5) * 1.4;
        const off = i === 0 ? 0 : 1.4 + rng() * 2.4;
        const sx = (16 + rng() * 7) * (i % 2 === 0 ? majorStretch : minorStretch);
        const sy = (14 + rng() * 6) * (i % 2 === 0 ? minorStretch : majorStretch);
        this._addNebulaSprite({
          tex: this.textures.crabPlasmas[i % 2],
          colorHex: innerColors[i],
          position: new THREE.Vector3(Math.cos(ang) * off, (rng() - 0.5) * 2.2, Math.sin(ang) * off),
          scale: [sx, sy],
          opacity: i === 0 ? 0.44 : 0.28,
          rotation: baseAngle + rng() * Math.PI,
          rotSpeed: (i % 2 === 0 ? 1 : -1) * (0.012 + rng() * 0.015),
          folder: 'Projects',
          parent: group
        });
      }

      // 2. Irregular filamentary Crab shells
      const filamentColors = ['#ff6424', '#ffa438', '#d93218', '#ff7b2e', '#ffc252', '#e04222'];
      const layerCount = 5 + Math.floor(rng() * 2);
      for (let i = 0; i < layerCount; i++) {
        const ang = baseAngle + (i * Math.PI * 2) / layerCount + (rng() - 0.5) * 0.65;
        const offsetR = 2.0 + rng() * 3.8;
        const pos = new THREE.Vector3(
          Math.cos(ang) * offsetR,
          (rng() - 0.5) * 2.8,
          Math.sin(ang) * offsetR
        );
        const w = (23 + rng() * 10) * majorStretch;
        const h = (18 + rng() * 8) * minorStretch;

        this._addNebulaSprite({
          tex: this.textures.crabFilaments[i % this.textures.crabFilaments.length],
          colorHex: filamentColors[i % filamentColors.length],
          position: pos,
          scale: [w, h],
          opacity: 0.13 + rng() * 0.06,
          rotation: ang + rng() * Math.PI,
          rotSpeed: (i % 2 === 0 ? 1 : -1) * (0.010 + rng() * 0.018),
          folder: 'Projects',
          parent: group
        });
      }

      // 3. Project Crab mini-galaxy micro-stars
      const microCount = 420;
      const posArr = new Float32Array(microCount * 3);
      const colArr = new Float32Array(microCount * 3);
      const sizeArr = new Float32Array(microCount);
      const alphaArr = new Float32Array(microCount);
      const phaseArr = new Float32Array(microCount);
      const slot = getProjectSlot(slug);
      const euler = new THREE.Euler(slot.tiltX, baseAngle, slot.tiltZ);
      const cCyan = new THREE.Color('#67e8f9');
      const cWarm = new THREE.Color('#ff9147');
      const cGold = new THREE.Color('#ffd37d');
      const cWhite = new THREE.Color('#fff5e8');

      for (let i = 0; i < microCount; i++) {
        const r = Math.pow(rng(), 0.78) * 18.0;
        const theta = rng() * Math.PI * 2;
        const p = new THREE.Vector3(
          Math.cos(theta) * r * majorStretch,
          (rng() - 0.5) * 5.2,
          Math.sin(theta) * r * minorStretch
        ).applyEuler(euler);

        posArr[i * 3] = p.x;
        posArr[i * 3 + 1] = p.y;
        posArr[i * 3 + 2] = p.z;

        const roll = rng();
        const pickCol =
          r < 6.5
            ? roll < 0.55 ? cCyan : cWhite
            : roll < 0.48 ? cWarm : roll < 0.75 ? cGold : cCyan;
        colArr[i * 3] = pickCol.r;
        colArr[i * 3 + 1] = pickCol.g;
        colArr[i * 3 + 2] = pickCol.b;

        sizeArr[i] = 0.85 + Math.pow(rng(), 2.2) * 2.1;
        alphaArr[i] = 0.22 + rng() * 0.46;
        phaseArr[i] = rng() * Math.PI * 2;
      }

      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      geom.setAttribute('aColor', new THREE.BufferAttribute(colArr, 3));
      geom.setAttribute('aSize', new THREE.BufferAttribute(sizeArr, 1));
      geom.setAttribute('aAlpha', new THREE.BufferAttribute(alphaArr, 1));
      geom.setAttribute('aPhase', new THREE.BufferAttribute(phaseArr, 1));

      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: this.pixelRatio },
          uSizeScale: { value: 350.0 },
          uRegionAlpha: { value: 1.0 }
        },
        vertexShader: BG_STAR_VERTEX_SHADER,
        fragmentShader: BG_STAR_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });

      const pts = new THREE.Points(geom, mat);
      group.add(pts);

      this.projectNebulae.set(slug, { group, mat });
    }
  }

  _buildAmbientGalacticMicroStars() {
    // 1. Globular Cluster Core (7,800 micro-stars — true Plummer falloff with smooth outer melt)
    this.coreMicroMat = this._createMicroStarCloud({
      count: 7800,
      seed: 5511,
      sizeScale: 320.0,
      generator: (rng) => {
        let r = 8.0;
        for (let attempt = 0; attempt < 10; attempt++) {
          const u = 0.015 + rng() * 0.976;
          const candidate = 5.4 / Math.sqrt(Math.pow(u, -0.6667) - 1.0);
          if (candidate <= 40.0) {
            r = candidate;
            break;
          }
        }
        const theta = rng() * Math.PI * 2;
        const phi = Math.acos(2 * rng() - 1);
        const x = r * Math.sin(phi) * Math.cos(theta);
        const y = r * Math.cos(phi) * 0.68;
        const z = r * Math.sin(phi) * Math.sin(theta);

        const p = rng();
        let col;
        if (r < 4.0 && p < 0.56) col = '#fff4df';
        else if (p < 0.36) col = '#ffd796';
        else if (p < 0.72) col = '#ff9847';
        else if (p < 0.88) col = '#f5f7ff';
        else col = '#93c5fd';

        const isGiant = r > 3.5 && rng() < 0.025;
        const size = isGiant ? 2.1 + rng() * 1.1 : r < 5 ? 0.65 + rng() * 1.35 : 0.65 + Math.pow(rng(), 2.2) * 1.85;
        const radialDim = Math.max(0.28, 1.0 - Math.max(0, r - 12) / 36);
        const alpha = ((r < 5 ? 0.21 : 0.16) + rng() * 0.31) * radialDim * (isGiant ? 1.35 : 1.0);
        return { x, y, z, col, size, alpha };
      }
    });

    // 2. Organic Asymmetric Spiral Disc Micro-Stars (12,500 stars matching perturbed arms + clumps + spurs)
    const hiiRng = createSeededRng(9187);
    const hiiKnots = [];
    for (let armIdx = 0; armIdx < SPIRAL_ARMS.length; armIdx++) {
      for (let k = 0; k < 4; k++) {
        const t = 0.16 + k * 0.22 + (hiiRng() - 0.5) * 0.08;
        const kp = evalAsymmetricArmPoint(armIdx, t, (hiiRng() - 0.5) * 0.18, (hiiRng() - 0.5) * 5, (hiiRng() - 0.5) * 1.2);
        hiiKnots.push(kp);
      }
    }

    this.discMicroMat = this._createMicroStarCloud({
      count: 12500,
      seed: 6622,
      sizeScale: 355.0,
      generator: (rng) => {
        // 8% localized pink/magenta HII knots
        if (rng() < 0.08) {
          const knot = hiiKnots[Math.floor(rng() * hiiKnots.length)];
          return {
            x: knot.x + randGaussian(rng) * 2.4,
            y: knot.y + randGaussian(rng) * 0.9,
            z: knot.z + randGaussian(rng) * 2.4,
            col: rng() < 0.65 ? '#ec4899' : '#a855f7',
            size: 0.9 + Math.pow(rng(), 2.0) * 2.0,
            alpha: 0.26 + rng() * 0.42
          };
        }

        // Weighted arm selection (Arm 0 longest, Arm 2 shortest spur)
        const armRoll = rng();
        const armIdx = armRoll < 0.44 ? 0 : armRoll < 0.78 ? 1 : 2;
        // Clumpy density modulation along radial coordinate
        let t = Math.pow(rng(), 0.82);
        if (Math.sin(t * 14 + armIdx * 2.1) > 0.78) {
          t = Math.min(1.06, t + 0.07); // organic density gap
        }

        const isOffArm = rng() < 0.27;
        const angSpread = randGaussian(rng) * (isOffArm ? 0.95 : 0.24 + 0.15 * (1 - t));
        const radSpread = randGaussian(rng) * (isOffArm ? 12.5 : 4.4);
        const y = randGaussian(rng) * (isOffArm ? 3.6 : 2.1 - t * 0.7);
        const pos = evalAsymmetricArmPoint(armIdx, t, angSpread, radSpread, y);

        const p = rng();
        let col;
        if (!isOffArm && rng() < 0.64) {
          col = p < 0.45 ? '#bae6fd' : p < 0.78 ? '#60a5fa' : '#e0e7ff';
        } else {
          col = p < 0.44 ? '#ffa454' : p < 0.76 ? '#ffd899' : '#c7d2fe';
        }

        const size = 0.75 + Math.pow(rng(), 2.2) * 2.0;
        const alpha = (isOffArm ? 0.14 : 0.23) + rng() * 0.36;
        return { x: pos.x, y: pos.y, z: pos.z, col, size, alpha };
      }
    });

    // 3. Loose, partially broken outer Daily chronological halo stream micro-stars (~560 cool-blue/indigo wisps)
    const dailyEuler = new THREE.Euler(0.14, 0.22, -0.11);
    this.dailyMicroMat = this._createMicroStarCloud({
      count: 560,
      seed: 8833,
      sizeScale: 340.0,
      generator: (rng) => {
        const dayOffset = rng() * 45;
        const streamBreaks = Math.floor(dayOffset / 14) * 0.28;
        const baseAngle = (dayOffset / 50) * Math.PI * 1.72 - Math.PI * 0.72 + streamBreaks;
        const angle = baseAngle + Math.sin(dayOffset * 0.45) * 0.09 + (rng() - 0.5) * 0.2;
        const streamWave = Math.sin(angle * 2.3 + 0.7) * 14.0 + Math.cos(angle * 3.7 - 0.5) * 8.5;
        const r = 104 + streamWave + randGaussian(rng) * 7.8;
        const waveY = Math.sin(angle * 1.8 + 0.9) * 9.5 + randGaussian(rng) * 3.2;

        const pos = new THREE.Vector3(
          Math.cos(angle) * r * 1.12,
          waveY,
          Math.sin(angle) * r * 0.84
        ).applyEuler(dailyEuler);

        const col = rng() < 0.55 ? '#60a5fa' : rng() < 0.82 ? '#818cf8' : '#a5b4fc';
        return {
          x: pos.x,
          y: pos.y,
          z: pos.z,
          col,
          size: 0.75 + Math.pow(rng(), 2.2) * 1.7,
          alpha: 0.18 + rng() * 0.30
        };
      }
    });
  }

  _createMicroStarCloud({ count, seed, sizeScale, generator }) {
    const rng = createSeededRng(seed);
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const alphas = new Float32Array(count);
    const phases = new Float32Array(count);
    const tmpCol = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const s = generator(rng);
      positions[i * 3] = s.x;
      positions[i * 3 + 1] = s.y;
      positions[i * 3 + 2] = s.z;
      tmpCol.set(s.col);
      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
      sizes[i] = s.size;
      alphas[i] = s.alpha;
      phases[i] = rng() * Math.PI * 2;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geom.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geom.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    geom.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: this.pixelRatio },
        uSizeScale: { value: sizeScale },
        uRegionAlpha: { value: 1.0 }
      },
      vertexShader: BG_STAR_VERTEX_SHADER,
      fragmentShader: BG_STAR_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    const pts = new THREE.Points(geom, mat);
    pts.frustumCulled = false;
    this.galaxyGroup.add(pts);
    return mat;
  }

  _buildInteractiveStarBuffer(capacity) {
    this.starCapacity = capacity;
    this.starPosAttr = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3);
    this.starColAttr = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3);
    this.starSizeAttr = new THREE.BufferAttribute(new Float32Array(capacity), 1);
    this.starAlphaAttr = new THREE.BufferAttribute(new Float32Array(capacity), 1);
    this.starPhaseAttr = new THREE.BufferAttribute(new Float32Array(capacity), 1);
    this.starSpeedAttr = new THREE.BufferAttribute(new Float32Array(capacity), 1);
    this.starSpikeAttr = new THREE.BufferAttribute(new Float32Array(capacity), 1);
    this.starFocusAttr = new THREE.BufferAttribute(new Float32Array(capacity), 1);

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', this.starPosAttr);
    geom.setAttribute('aColor', this.starColAttr);
    geom.setAttribute('aSize', this.starSizeAttr);
    geom.setAttribute('aAlpha', this.starAlphaAttr);
    geom.setAttribute('aPhase', this.starPhaseAttr);
    geom.setAttribute('aTwinkleSpeed', this.starSpeedAttr);
    geom.setAttribute('aSpike', this.starSpikeAttr);
    geom.setAttribute('aFocus', this.starFocusAttr);
    geom.setDrawRange(0, 0);

    this.starMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: this.pixelRatio },
        uSizeScale: { value: 340.0 }
      },
      vertexShader: STAR_VERTEX_SHADER,
      fragmentShader: STAR_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    this.starPoints = new THREE.Points(geom, this.starMaterial);
    this.starPoints.frustumCulled = false;
    this.galaxyGroup.add(this.starPoints);
  }

  _buildLinkMeshes() {
    this.wikilinkGeom = new THREE.BufferGeometry();
    this.wikilinkMat = new THREE.ShaderMaterial({
      uniforms: { uOpacity: { value: 1.0 } },
      vertexShader: LINK_VERTEX_SHADER,
      fragmentShader: LINK_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.wikilinkLines = new THREE.LineSegments(this.wikilinkGeom, this.wikilinkMat);
    this.wikilinkLines.frustumCulled = false;
    this.galaxyGroup.add(this.wikilinkLines);

    this.taglinkGeom = new THREE.BufferGeometry();
    this.taglinkMat = new THREE.ShaderMaterial({
      uniforms: { uOpacity: { value: 0.0 } },
      vertexShader: LINK_VERTEX_SHADER,
      fragmentShader: LINK_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.taglinkLines = new THREE.LineSegments(this.taglinkGeom, this.taglinkMat);
    this.taglinkLines.frustumCulled = false;
    this.taglinkLines.visible = false;
    this.galaxyGroup.add(this.taglinkLines);
  }

  _buildSelectionReticle() {
    const ringGeo = new THREE.RingGeometry(0.96, 1.0, 64);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x60a5fa,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.selectRing = new THREE.Mesh(ringGeo, ringMat);
    this.selectRing.visible = false;
    this.galaxyGroup.add(this.selectRing);

    const outerGeo = new THREE.RingGeometry(1.36, 1.39, 64);
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.selectRingOuter = new THREE.Mesh(outerGeo, outerMat);
    this.selectRing.add(this.selectRingOuter);

    const hoverGeo = new THREE.RingGeometry(0.92, 0.96, 48);
    const hoverMat = new THREE.MeshBasicMaterial({
      color: 0x93c5fd,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.hoverRing = new THREE.Mesh(hoverGeo, hoverMat);
    this.hoverRing.visible = false;
    this.galaxyGroup.add(this.hoverRing);
  }

  setLayout(layout, { animateDiff = true } = {}) {
    this.layout = layout;
    this._syncProjectNebulae(layout.projectSlugs || []);

    const incomingIds = new Set(layout.nodes.map((n) => n.id));
    const hasExisting = this.starRecords.size > 0;

    for (const [id, rec] of this.starRecords.entries()) {
      if (!incomingIds.has(id)) {
        if (animateDiff && hasExisting) {
          rec.removing = true;
        } else {
          this.starRecords.delete(id);
        }
      }
    }

    for (const node of layout.nodes) {
      const existing = this.starRecords.get(node.id);
      if (existing) {
        existing.node = node;
        existing.removing = false;
        existing.targetColor.copy(node.color);
        existing.targetSize = node.size;
        existing.targetBrightness = node.brightness;
        existing.hasSpikes = node.hasSpikes;
      } else {
        const isEntering = animateDiff && hasExisting;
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
          focusVal: 1.0
        });
      }
    }

    if (this.starRecords.size > this.starCapacity) {
      const parent = this.starPoints.parent;
      parent.remove(this.starPoints);
      this.starPoints.geometry.dispose();
      this._buildInteractiveStarBuffer(Math.ceil(this.starRecords.size * 1.5));
    }

    this.linksData = layout.links;
    this.tagLinksData = layout.tagLinks;
    this.linkEdgeSeeds = this._rebuildLinkGeometry(this.wikilinkGeom, this.linksData, false);
    this.tagEdgeSeeds = this._rebuildLinkGeometry(this.taglinkGeom, this.tagLinksData, true);
  }

  /**
   * Build organic quadratic-Bezier curved links with random 3D bend & varied opacity.
   */
  _rebuildLinkGeometry(geom, links, isTagLink) {
    const count = links.length;
    const vertsPerLink = CURVE_SEGMENTS * 2;
    const positions = new Float32Array(count * vertsPerLink * 3);
    const colors = new Float32Array(count * vertsPerLink * 3);
    const alphas = new Float32Array(count * vertsPerLink);
    const boosts = new Float32Array(count * vertsPerLink);
    const edgeSeeds = new Float32Array(count);

    const p0 = new THREE.Vector3();
    const p1 = new THREE.Vector3();
    const ctrl = new THREE.Vector3();
    const dir = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const altUp = new THREE.Vector3(1, 0, 0);
    const uAxis = new THREE.Vector3();
    const vAxis = new THREE.Vector3();
    const pt = new THREE.Vector3();

    for (let i = 0; i < count; i++) {
      const link = links[i];
      const recA = this.starRecords.get(link.source);
      const recB = this.starRecords.get(link.target);
      if (!recA || !recB) continue;

      p0.copy(recA.position);
      p1.copy(recB.position);
      const dist = p0.distanceTo(p1);
      dir.subVectors(p1, p0).normalize();
      uAxis.crossVectors(dir, Math.abs(dir.y) > 0.9 ? altUp : up).normalize();
      vAxis.crossVectors(dir, uAxis).normalize();

      const rng = createSeededRng(hashString(`${link.source}=>${link.target}`));
      const roll = rng() * Math.PI * 2;
      const bendAmp = Math.min(34.0, dist * (0.14 + rng() * 0.16));

      ctrl.addVectors(p0, p1).multiplyScalar(0.5);
      ctrl.addScaledVector(uAxis, Math.cos(roll) * bendAmp);
      ctrl.addScaledVector(vAxis, Math.sin(roll) * bendAmp);

      // Stochastic per-edge opacity multiplier so links feel varied and organic
      edgeSeeds[i] = 0.38 + rng() * 0.87;

      const col = isTagLink
        ? new THREE.Color('#8b5cf6')
        : link.isBridge
          ? new THREE.Color('#4f7fd6')
          : new THREE.Color('#60a5fa');

      const baseAlpha = (isTagLink ? 0.11 : link.isBridge ? 0.055 : 0.145) * edgeSeeds[i];

      for (let s = 0; s < CURVE_SEGMENTS; s++) {
        const t0 = s / CURVE_SEGMENTS;
        const t1 = (s + 1) / CURVE_SEGMENTS;

        for (let end = 0; end < 2; end++) {
          const t = end === 0 ? t0 : t1;
          const omt = 1 - t;
          pt.set(
            omt * omt * p0.x + 2 * omt * t * ctrl.x + t * t * p1.x,
            omt * omt * p0.y + 2 * omt * t * ctrl.y + t * t * p1.y,
            omt * omt * p0.z + 2 * omt * t * ctrl.z + t * t * p1.z
          );

          const vIdx = i * vertsPerLink + s * 2 + end;
          positions[vIdx * 3] = pt.x;
          positions[vIdx * 3 + 1] = pt.y;
          positions[vIdx * 3 + 2] = pt.z;

          colors[vIdx * 3] = col.r;
          colors[vIdx * 3 + 1] = col.g;
          colors[vIdx * 3 + 2] = col.b;

          // Subtle mid-arc falloff/variation along the curve
          const arcWeight = 0.72 + 0.28 * Math.sin(t * Math.PI);
          alphas[vIdx] = baseAlpha * arcWeight;
        }
      }
    }

    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geom.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    geom.setAttribute('aFocusBoost', new THREE.BufferAttribute(boosts, 1));
    return edgeSeeds;
  }

  setFolderVisible(folder, isVisible) {
    this.visibleFolders[folder] = isVisible;
  }

  setShowTagLinks(show) {
    this.showTagLinks = Boolean(show);
    if (this.showTagLinks) this.taglinkLines.visible = true;
  }

  setHoveredId(id) {
    this.hoveredId = id || null;
  }

  setSelectedId(id) {
    this.selectedId = id || null;
  }

  getNodeWorldPosition(id, out = new THREE.Vector3()) {
    const rec = this.starRecords.get(id);
    if (!rec) return null;
    out.copy(rec.position);
    this.galaxyGroup.localToWorld(out);
    return out;
  }

  /**
   * Compute projected screen coordinates for LOD region labels & nearby note titles.
   */
  getLodProjectionData(cameraTarget = new THREE.Vector3()) {
    this.galaxyGroup.updateMatrixWorld();
    this.camera.updateMatrixWorld();

    const camOrbitDist = this.camera.position.distanceTo(cameraTarget);
    const regions = [];
    const worldPos = new THREE.Vector3();
    const viewPos = new THREE.Vector3();
    const ndc = new THREE.Vector3();

    for (const anchor of this.layout?.regionAnchors || []) {
      if (this.visibleFolders[anchor.folder] === false) continue;
      worldPos.copy(anchor.position).applyMatrix4(this.galaxyGroup.matrixWorld);
      viewPos.copy(worldPos).applyMatrix4(this.camera.matrixWorldInverse);
      if (viewPos.z >= -1) continue;
      ndc.copy(worldPos).project(this.camera);
      if (ndc.x < -1.05 || ndc.x > 1.05 || ndc.y < -1.05 || ndc.y > 1.05) continue;

      regions.push({
        id: anchor.id,
        label: anchor.label,
        folder: anchor.folder,
        swatch: anchor.swatch,
        sx: (ndc.x * 0.5 + 0.5) * this.width,
        sy: (-ndc.y * 0.5 + 0.5) * this.height
      });
    }

    const maxNoteCamDist = Math.max(135, camOrbitDist * 1.35);
    const notes = [];
    for (const rec of this.starRecords.values()) {
      if (rec.removing || rec.life < 0.65) continue;
      if (this.visibleFolders[rec.node.folder] === false) continue;

      const isSelected = rec.node.id === this.selectedId;
      const isHovered = rec.node.id === this.hoveredId;

      worldPos.copy(rec.position).applyMatrix4(this.galaxyGroup.matrixWorld);
      viewPos.copy(worldPos).applyMatrix4(this.camera.matrixWorldInverse);
      const camDist = -viewPos.z;
      if (camDist < 4) continue;
      if (!isSelected && !isHovered && camDist > maxNoteCamDist) continue;

      ndc.copy(worldPos).project(this.camera);
      if (ndc.x < -0.94 || ndc.x > 0.94 || ndc.y < -0.92 || ndc.y > 0.92) continue;

      notes.push({
        node: rec.node,
        sx: (ndc.x * 0.5 + 0.5) * this.width,
        sy: (-ndc.y * 0.5 + 0.5) * this.height,
        camDist,
        isSelected,
        isHovered
      });
    }

    return { camOrbitDist, regions, notes };
  }

  pickStarAtClientPos(clientX, clientY) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;

    this.galaxyGroup.updateMatrixWorld();
    const worldPos = new THREE.Vector3();
    const viewPos = new THREE.Vector3();
    const ndc = new THREE.Vector3();

    let bestNode = null;
    let bestScore = Infinity;

    for (const rec of this.starRecords.values()) {
      if (rec.removing || rec.life < 0.2) continue;
      if (this.visibleFolders[rec.node.folder] === false) continue;

      worldPos.copy(rec.position).applyMatrix4(this.galaxyGroup.matrixWorld);
      viewPos.copy(worldPos).applyMatrix4(this.camera.matrixWorldInverse);
      if (viewPos.z >= -0.5) continue;

      ndc.copy(worldPos).project(this.camera);
      if (ndc.x < -1.05 || ndc.x > 1.05 || ndc.y < -1.05 || ndc.y > 1.05) continue;

      const sx = (ndc.x * 0.5 + 0.5) * rect.width;
      const sy = (-ndc.y * 0.5 + 0.5) * rect.height;
      const distPx = Math.hypot(sx - px, sy - py);

      const estRadius = Math.max(9, Math.min(34, (rec.currentSize * 115) / Math.max(8, -viewPos.z)));
      if (distPx <= estRadius) {
        const score = distPx + (-viewPos.z) * 0.015;
        if (score < bestScore) {
          bestScore = score;
          bestNode = rec.node;
        }
      }
    }
    return bestNode;
  }

  update(dt, { screensaver = false, cameraTarget = null } = {}) {
    const clampedDt = Math.min(0.05, Math.max(0.001, dt));
    this.time += clampedDt;

    for (const folder of FOLDERS) {
      const target = this.visibleFolders[folder] ? 1 : 0;
      this.folderAlphas[folder] += (target - this.folderAlphas[folder]) * Math.min(1, clampedDt * 8);
    }

    const activeFocusId = this.hoveredId || this.selectedId;
    const focusRec = activeFocusId ? this.starRecords.get(activeFocusId) : null;
    const neighborSet = focusRec ? new Set(focusRec.node.neighbors || []) : null;

    // Distance from camera to galactic core (scales core glow smoothly when zoomed in!)
    const camToCoreDist = this.camera.position.length();
    const coreZoomFade = Math.max(0.28, Math.min(1.0, (camToCoreDist - 22) / 155));

    let idx = 0;
    const toDelete = [];
    for (const [id, rec] of this.starRecords.entries()) {
      if (rec.removing) {
        rec.life -= clampedDt * 0.9;
        if (rec.life <= 0) {
          toDelete.push(id);
          continue;
        }
      } else if (rec.life < 1) {
        rec.life = Math.min(1, rec.life + clampedDt * 0.85);
      }
      if (rec.birthPulse > 0) {
        rec.birthPulse = Math.max(0, rec.birthPulse - clampedDt * 0.65);
      }

      const lerpRate = Math.min(1, clampedDt * 6);
      rec.currentColor.lerp(rec.targetColor, lerpRate);
      rec.currentSize += (rec.targetSize - rec.currentSize) * lerpRate;
      rec.currentBrightness += (rec.targetBrightness - rec.currentBrightness) * lerpRate;

      const folderTarget = this.visibleFolders[rec.node.folder] !== false ? 1 : 0;
      rec.folderAlpha += (folderTarget - rec.folderAlpha) * Math.min(1, clampedDt * 9);

      let targetFocus = 1.0;
      if (focusRec) {
        if (id === activeFocusId) targetFocus = 1.45;
        else if (neighborSet.has(id)) targetFocus = 1.2;
        else targetFocus = 0.25;
      }
      rec.focusVal += (targetFocus - rec.focusVal) * Math.min(1, clampedDt * 8);

      const easeLife = rec.removing ? rec.life : 1 - Math.pow(1 - rec.life, 3);
      const pulseBoost = 1 + rec.birthPulse * 0.85;

      this.starPosAttr.setXYZ(idx, rec.position.x, rec.position.y, rec.position.z);
      this.starColAttr.setXYZ(idx, rec.currentColor.r, rec.currentColor.g, rec.currentColor.b);
      this.starSizeAttr.setX(idx, rec.currentSize * (0.25 + 0.75 * easeLife) * pulseBoost);
      this.starAlphaAttr.setX(
        idx,
        Math.min(1.4, rec.currentBrightness * easeLife * rec.folderAlpha * (1 + rec.birthPulse * 0.45))
      );
      this.starPhaseAttr.setX(idx, rec.node.phase || 0);
      this.starSpeedAttr.setX(idx, rec.node.twinkleSpeed || 1.2);
      this.starSpikeAttr.setX(idx, rec.hasSpikes ? 1.0 : 0.0);
      this.starFocusAttr.setX(idx, rec.focusVal);
      idx++;
    }

    for (const id of toDelete) this.starRecords.delete(id);

    this.starPoints.geometry.setDrawRange(0, idx);
    this.starPosAttr.needsUpdate = true;
    this.starColAttr.needsUpdate = true;
    this.starSizeAttr.needsUpdate = true;
    this.starAlphaAttr.needsUpdate = true;
    this.starPhaseAttr.needsUpdate = true;
    this.starSpeedAttr.needsUpdate = true;
    this.starSpikeAttr.needsUpdate = true;
    this.starFocusAttr.needsUpdate = true;
    this.starMaterial.uniforms.uTime.value = this.time;

    this._updateLinkAlphas(this.wikilinkGeom, this.linksData, this.linkEdgeSeeds, false, activeFocusId);

    const targetTagOpacity = this.showTagLinks ? 1 : 0;
    this.tagLinksOpacity += (targetTagOpacity - this.tagLinksOpacity) * Math.min(1, clampedDt * 7);
    this.taglinkMat.uniforms.uOpacity.value = this.tagLinksOpacity;
    this.taglinkLines.visible = this.tagLinksOpacity > 0.01;
    if (this.taglinkLines.visible) {
      this._updateLinkAlphas(this.taglinkGeom, this.tagLinksData, this.tagEdgeSeeds, true, activeFocusId);
    }

    for (const n of this.nebulaSprites) {
      n.mat.rotation += n.rotSpeed * clampedDt;
      const hueDrift = Math.sin(this.time * 0.035 + n.huePhase) * 0.035;
      n.mat.color.setHSL(
        (n.baseHsl.h + hueDrift + 1) % 1,
        n.baseHsl.s,
        n.baseHsl.l
      );
      const regionMult = n.folder ? this.folderAlphas[n.folder] : 1;
      const dimMult = focusRec ? 0.68 : 1.0;
      const coreMult = n.isCoreGlow ? coreZoomFade : 1.0;
      n.mat.opacity = n.baseOpacity * regionMult * dimMult * coreMult;
    }

    for (const dg of this.distantGalaxies) {
      dg.mat.rotation += dg.rotSpeed * clampedDt;
      dg.mat.opacity = dg.baseOpacity * (focusRec ? 0.8 : 1.0);
    }

    for (const { mat } of this.projectNebulae.values()) {
      mat.uniforms.uTime.value = this.time;
      mat.uniforms.uRegionAlpha.value = this.folderAlphas.Projects * (focusRec ? 0.48 : 1.0);
    }

    if (this.coreMicroMat) {
      this.coreMicroMat.uniforms.uTime.value = this.time;
      this.coreMicroMat.uniforms.uRegionAlpha.value =
        this.folderAlphas.Core * coreZoomFade * (focusRec ? 0.5 : 1.0);
    }
    if (this.discMicroMat) {
      this.discMicroMat.uniforms.uTime.value = this.time;
      this.discMicroMat.uniforms.uRegionAlpha.value =
        this.folderAlphas.Notes * (focusRec ? 0.42 : 1.0);
    }
    if (this.dailyMicroMat) {
      this.dailyMicroMat.uniforms.uTime.value = this.time;
      this.dailyMicroMat.uniforms.uRegionAlpha.value =
        this.folderAlphas.Daily * (focusRec ? 0.42 : 1.0);
    }

    const camOffset = cameraTarget || new THREE.Vector3();
    for (const bg of this.bgLayers) {
      bg.mat.uniforms.uTime.value = this.time;
      bg.points.position.set(
        (this.camera.position.x - camOffset.x) * (1 - bg.parallax) * 0.08,
        (this.camera.position.y - camOffset.y) * (1 - bg.parallax) * 0.08,
        (this.camera.position.z - camOffset.z) * (1 - bg.parallax) * 0.08
      );
      bg.points.rotation.y = this.time * 0.0022 * (1 + bg.parallax * 10);
    }

    const rotRate = screensaver ? 0.032 : 0.0045;
    this.galaxyGroup.rotation.y += rotRate * clampedDt;

    this._updateReticle(this.selectRing, this.selectedId, true);
    this._updateReticle(
      this.hoverRing,
      this.hoveredId && this.hoveredId !== this.selectedId ? this.hoveredId : null,
      false
    );
  }

  _updateLinkAlphas(geom, links, edgeSeeds, isTagLink, activeFocusId) {
    const alphaAttr = geom.getAttribute('aAlpha');
    const boostAttr = geom.getAttribute('aFocusBoost');
    if (!alphaAttr || !boostAttr || links.length === 0) return;
    const arr = alphaAttr.array;
    const boostArr = boostAttr.array;
    const vertsPerLink = CURVE_SEGMENTS * 2;

    for (let i = 0; i < links.length; i++) {
      const link = links[i];
      const recA = this.starRecords.get(link.source);
      const recB = this.starRecords.get(link.target);
      const seedMul = edgeSeeds?.[i] ?? 1.0;

      if (!recA || !recB) {
        for (let k = 0; k < vertsPerLink; k++) {
          arr[i * vertsPerLink + k] = 0;
          boostArr[i * vertsPerLink + k] = 0;
        }
        continue;
      }

      const lifeAlpha = Math.min(recA.life, recB.life);
      const visAlpha = Math.min(recA.folderAlpha, recB.folderAlpha);
      let base = (isTagLink ? 0.11 : link.isBridge ? 0.055 : 0.145) * seedMul;
      let boost = 0.0;

      if (activeFocusId) {
        const incident = link.source === activeFocusId || link.target === activeFocusId;
        if (incident) {
          base = (isTagLink ? 0.46 : 0.52) * (0.48 + 0.52 * seedMul);
          boost = 1.0;
        } else {
          base = 0.008 * seedMul;
        }
      }

      const finalAlpha = base * lifeAlpha * visAlpha;
      for (let s = 0; s < CURVE_SEGMENTS; s++) {
        const t0 = s / CURVE_SEGMENTS;
        const t1 = (s + 1) / CURVE_SEGMENTS;
        const w0 = 0.72 + 0.28 * Math.sin(t0 * Math.PI);
        const w1 = 0.72 + 0.28 * Math.sin(t1 * Math.PI);
        const v0 = i * vertsPerLink + s * 2;
        arr[v0] = finalAlpha * w0;
        arr[v0 + 1] = finalAlpha * w1;
        boostArr[v0] = boost;
        boostArr[v0 + 1] = boost;
      }
    }
    alphaAttr.needsUpdate = true;
    boostAttr.needsUpdate = true;
  }

  _updateReticle(ring, targetId, animateSpin) {
    const rec = targetId ? this.starRecords.get(targetId) : null;
    if (!rec || rec.removing || this.visibleFolders[rec.node.folder] === false) {
      ring.visible = false;
      return;
    }
    ring.visible = true;
    ring.position.copy(rec.position);
    ring.quaternion.copy(this.galaxyGroup.quaternion).invert().multiply(this.camera.quaternion);
    const baseScale = Math.max(1.0, Math.min(2.1, 0.85 + rec.currentSize * 0.11));
    const pulse = animateSpin ? 1 + Math.sin(this.time * 2.8) * 0.05 : 1;
    ring.scale.setScalar(baseScale * pulse);
    if (animateSpin) {
      this.selectRingOuter.rotation.z = this.time * 0.5;
    }
  }

  render() {
    this.composer.render();
  }

  resize(width, height) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();

    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(this.width, this.height);
    this.composer.setPixelRatio(this.pixelRatio);
    this.composer.setSize(this.width, this.height);
    this.bloomPass.resolution.set(this.width, this.height);

    this.starMaterial.uniforms.uPixelRatio.value = this.pixelRatio;
    if (this.coreMicroMat) this.coreMicroMat.uniforms.uPixelRatio.value = this.pixelRatio;
    if (this.discMicroMat) this.discMicroMat.uniforms.uPixelRatio.value = this.pixelRatio;
    if (this.dailyMicroMat) this.dailyMicroMat.uniforms.uPixelRatio.value = this.pixelRatio;
    for (const bg of this.bgLayers) bg.mat.uniforms.uPixelRatio.value = this.pixelRatio;
    for (const { mat } of this.projectNebulae.values()) {
      mat.uniforms.uPixelRatio.value = this.pixelRatio;
    }
  }

  dispose() {
    this.renderer.dispose();
  }
}
