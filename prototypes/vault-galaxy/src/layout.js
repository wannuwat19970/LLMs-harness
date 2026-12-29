/**
 * Deterministic seeded organic galaxy layout & color synthesis for Vault Galaxy.
 * Every node's 3D position depends solely on its own immutable identity/metadata
 * (id, folder, project, first tag, date), guaranteeing zero position jumps during
 * live data polling diffs while eliminating rigid geometric patterns.
 */

import * as THREE from 'three';

export const FOLDERS = ['Core', 'Atlas', 'Notes', 'Projects', 'Daily'];

export const FOLDER_META = {
  Core: {
    label: 'Core',
    description: 'Galactic nucleus (Shogun & Home)',
    swatch: '#fde6b4'
  },
  Atlas: {
    label: 'Atlas',
    description: 'Inner spiral Maps of Content',
    swatch: '#fbbf24'
  },
  Notes: {
    label: 'Notes',
    description: 'Main asymmetric spiral disc (clustered by tag)',
    swatch: '#60a5fa'
  },
  Projects: {
    label: 'Projects',
    description: 'Crab-nebula satellite mini-galaxies',
    swatch: '#38bdf8'
  },
  Daily: {
    label: 'Daily',
    description: 'Outer chronological halo stream',
    swatch: '#818cf8'
  }
};

// Asymmetric orbital anchors for project satellite mini-galaxies (varied angles, radii, and elevations; clear of HUD edges)
const KNOWN_PROJECT_SLOTS = {
  'llms-harness': { angle: 0.24, radius: 118, elevation: 28, tiltX: 0.42, tiltZ: -0.28 },
  'cuda-kv-router': { angle: 2.38, radius: 146, elevation: 10, tiltX: -0.35, tiltZ: 0.34 },
  'vault-engine': { angle: 3.34, radius: 124, elevation: 18, tiltX: 0.28, tiltZ: 0.41 },
  'webgl-starfield': { angle: 4.84, radius: 158, elevation: -14, tiltX: -0.44, tiltZ: -0.21 }
};

// Asymmetric spiral arm parameters (2 sweeping irregular arms + 1 broken outer spur)
export const SPIRAL_ARMS = [
  { baseAngle: 0.12, minR: 15, maxR: 104, wind: 0.039, warpAmp: 13.5, phase: 0.4 },
  { baseAngle: 2.48, minR: 16, maxR: 88, wind: 0.046, warpAmp: 15.0, phase: 2.1 },
  { baseAngle: 4.22, minR: 19, maxR: 78, wind: 0.036, warpAmp: 12.0, phase: 4.2 }
];

/** FNV-1a 32-bit string hash */
export function hashString(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Deterministic PRNG seeded by integer */
export function createSeededRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Approximate Gaussian from seeded rng */
export function randGaussian(rng) {
  const u1 = Math.max(1e-6, rng());
  const u2 = rng();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

/**
 * Shared organic asymmetric spiral arm evaluator used by Notes, Atlas, and disc micro-stars
 * so the visible spiral arms warp naturally with clumps, spurs, and gaps.
 */
export function evalAsymmetricArmPoint(armIdx, radialT, angularOffset = 0, radialOffset = 0, yOffset = 0) {
  const arm = SPIRAL_ARMS[armIdx % SPIRAL_ARMS.length];
  const clampedT = Math.max(0.0, Math.min(1.15, radialT));
  const rawR = arm.minR + clampedT * (arm.maxR - arm.minR) + radialOffset;
  const wobbleR =
    Math.sin(clampedT * 5.2 + arm.phase) * (arm.warpAmp * 0.45) +
    Math.cos(clampedT * 9.5 + arm.phase * 1.7) * (arm.warpAmp * 0.22);
  const r = Math.max(12, rawR + wobbleR);

  const wobbleTheta =
    Math.sin(r * 0.065 + arm.phase) * 0.21 +
    Math.cos(r * 0.13 - arm.phase * 0.8) * 0.11;
  const theta = arm.baseAngle + arm.wind * r + wobbleTheta + angularOffset;

  // Mild galaxy disc warp at outer radii
  const discWarp = Math.sin(theta * 1.5 + 0.6) * (clampedT * 2.4);
  return new THREE.Vector3(Math.cos(theta) * r, yOffset + discWarp, Math.sin(theta) * r);
}

export function getProjectSlot(slug) {
  if (KNOWN_PROJECT_SLOTS[slug]) {
    return KNOWN_PROJECT_SLOTS[slug];
  }
  const rng = createSeededRng(hashString(`project:${slug}`));
  return {
    angle: rng() * Math.PI * 2,
    radius: 115 + rng() * 56,
    elevation: (rng() - 0.5) * 60,
    tiltX: (rng() - 0.5) * 0.9,
    tiltZ: (rng() - 0.5) * 0.9
  };
}

export function getProjectCenter(slug) {
  const slot = getProjectSlot(slug);
  return new THREE.Vector3(
    Math.cos(slot.angle) * slot.radius,
    slot.elevation,
    Math.sin(slot.angle) * slot.radius
  );
}

function parseTimestamp(iso, fallbackMs) {
  if (!iso) return fallbackMs;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : fallbackMs;
}

/**
 * Compute deterministic 3D coordinates for a single vault node.
 */
export function computeNodePosition(node) {
  const rng = createSeededRng(hashString(node.id));
  const folder = node.folder || 'Notes';

  if (folder === 'Core') {
    if (node.id === 'Core/Shogun.md' || node.title === 'Shogun') {
      return new THREE.Vector3(0, 0, 0);
    }
    if (node.id === 'Core/Home.md' || node.title === 'Home') {
      return new THREE.Vector3(6.2, 1.5, -2.9);
    }
    const r = 4.5 + rng() * 7.5;
    const theta = rng() * Math.PI * 2;
    const phi = Math.acos(2 * rng() - 1);
    return new THREE.Vector3(
      r * Math.sin(phi) * Math.cos(theta),
      r * Math.cos(phi) * 0.72,
      r * Math.sin(phi) * Math.sin(theta)
    );
  }

  if (folder === 'Atlas') {
    const tag = (node.tags && node.tags[0]) || node.title || node.id;
    const tagHash = hashString(`atlas:${tag}`);
    const armIdx = tagHash % SPIRAL_ARMS.length;
    const radialT = 0.04 + ((tagHash % 100) / 100) * 0.22;
    const angJitter = (rng() - 0.5) * 0.45;
    const radJitter = (rng() - 0.5) * 5.0;
    const y = (rng() - 0.5) * 4.5;
    return evalAsymmetricArmPoint(armIdx, radialT, angJitter, radJitter, y);
  }

  if (folder === 'Projects') {
    const slug = node.project || node.id.split('/')[1] || 'default';
    const slot = getProjectSlot(slug);
    const center = getProjectCenter(slug);
    const isStatus = node.id.endsWith('/STATUS.md') || node.title.endsWith('STATUS');
    if (isStatus) {
      return center;
    }

    const projRng = createSeededRng(hashString(`proj-shape:${slug}`));
    const eccX = 0.74 + projRng() * 0.62;
    const eccZ = 0.74 + projRng() * 0.62;
    const r = 4.8 + Math.pow(rng(), 0.74) * 15.5;
    const theta = rng() * Math.PI * 2;
    const local = new THREE.Vector3(
      Math.cos(theta) * r * eccX,
      randGaussian(rng) * 3.0,
      Math.sin(theta) * r * eccZ
    );
    local.applyEuler(new THREE.Euler(slot.tiltX, projRng() * Math.PI, slot.tiltZ));
    return center.add(local);
  }

  if (folder === 'Daily') {
    // Loose, noisy, partially broken chronological halo stream (NOT a regular circle)
    const anchorMs = Date.UTC(2026, 9, 24, 0, 0, 0);
    const match = node.id.match(/(\d{4}-\d{2}-\d{2})/);
    const dayMs = match
      ? Date.parse(`${match[1]}T00:00:00Z`)
      : parseTimestamp(node.created, anchorMs);
    const dayOffset = (dayMs - anchorMs) / 86400_000;

    // Gentle broken stream gaps every ~14 days + irregular angular pacing
    const streamBreaks = Math.floor(dayOffset / 14) * 0.28;
    const baseAngle = (dayOffset / 50) * Math.PI * 1.72 - Math.PI * 0.72 + streamBreaks;
    const angle = baseAngle + Math.sin(dayOffset * 0.45) * 0.09 + (rng() - 0.5) * 0.16;

    // Variable radius & asymmetric meandering ribbon
    const streamWave = Math.sin(angle * 2.3 + 0.7) * 14.0 + Math.cos(angle * 3.7 - 0.5) * 8.5;
    const r = 104 + streamWave + randGaussian(rng) * 7.2;
    const waveY = Math.sin(angle * 1.8 + 0.9) * 9.5 + randGaussian(rng) * 3.0;

    const pos = new THREE.Vector3(
      Math.cos(angle) * r * 1.12,
      waveY,
      Math.sin(angle) * r * 0.84
    );
    pos.applyEuler(new THREE.Euler(0.14, 0.22, -0.11));
    return pos;
  }

  // Notes: asymmetric spiral disc sub-clustered by first tag + ~22% inter-arm scatter
  const firstTag = (node.tags && node.tags[0]) || 'general';
  const tagSeed = hashString(`tag:${firstTag}`);
  const tagRng = createSeededRng(tagSeed);
  const armIdx = tagSeed % SPIRAL_ARMS.length;
  const clusterRadialBias = 0.12 + tagRng() * 0.76;
  const clusterAngularJitter = (tagRng() - 0.5) * 0.28;

  const isOffArm = rng() < 0.22;
  const radialT = Math.min(1.08, Math.max(0.03, clusterRadialBias + randGaussian(rng) * 0.16));
  const angScatter = randGaussian(rng) * (isOffArm ? 0.85 : 0.24 + 0.14 * (1 - radialT));
  const radScatter = randGaussian(rng) * (isOffArm ? 11.0 : 4.5);
  const thickness = 3.4 - radialT * 1.1;
  const y = randGaussian(rng) * thickness;

  return evalAsymmetricArmPoint(armIdx, radialT, clusterAngularJitter + angScatter, radScatter, y);
}

/**
 * Compute stellar color blending region tint with stellar age
 * (old = warm orange/amber giants, mid = golden cream, new = DeepSeek blue-white).
 */
export function computeNodeColor(node, ageNorm) {
  const folder = node.folder || 'Notes';
  const deepOrange = new THREE.Color('#ff7526');
  const warmAmber = new THREE.Color('#ffb54f');
  const ivoryWhite = new THREE.Color('#fff0d2');
  const blueWhite = new THREE.Color('#78b8ff');

  let ageColor;
  if (ageNorm < 0.38) {
    ageColor = deepOrange.clone().lerp(warmAmber, ageNorm / 0.38);
  } else if (ageNorm < 0.72) {
    ageColor = warmAmber.clone().lerp(ivoryWhite, (ageNorm - 0.38) / 0.34);
  } else {
    ageColor = ivoryWhite.clone().lerp(blueWhite, (ageNorm - 0.72) / 0.28);
  }

  if (folder === 'Core') {
    if (node.id === 'Core/Shogun.md' || node.title === 'Shogun') {
      return new THREE.Color('#fff5de');
    }
    return new THREE.Color('#ffdca3');
  }

  if (folder === 'Atlas') {
    const goldTint = new THREE.Color('#ffbe47');
    return goldTint.lerp(ageColor, 0.35);
  }

  if (folder === 'Projects') {
    const isStatus = node.id.endsWith('/STATUS.md') || node.title.endsWith('STATUS');
    if (isStatus) {
      return new THREE.Color('#7be9ff');
    }
    const crabTeal = new THREE.Color('#38bdf8');
    const crabOrange = new THREE.Color('#ff7936');
    return crabOrange.clone().lerp(crabTeal, 0.18 + 0.72 * ageNorm);
  }

  if (folder === 'Daily') {
    const dailyIndigo = new THREE.Color('#60a5fa');
    return dailyIndigo.lerp(new THREE.Color('#a5b4fc'), ageNorm * 0.55);
  }

  // Notes: preserve warm orange + golden + blue-white stellar age variety
  const deepseekHint = new THREE.Color('#93c5fd');
  return ageColor.clone().lerp(deepseekHint, 0.12);
}

/**
 * Compute world-space anchors for zoomed-out LOD region labels.
 */
export function computeRegionAnchors(nodes, projectSlugs) {
  const buckets = {
    Core: [],
    Atlas: [],
    Notes: [],
    Daily: []
  };
  for (const n of nodes) {
    if (buckets[n.folder]) buckets[n.folder].push(n.position);
  }

  const avgPos = (pts, fallback) => {
    if (!pts.length) return fallback;
    const sum = new THREE.Vector3();
    for (const p of pts) sum.add(p);
    return sum.divideScalar(pts.length);
  };

  // Pick expressive anchor positions for each region so labels sit right over their stars without colliding
  const notesArmPt = evalAsymmetricArmPoint(0, 0.62, 0, 0, 8);
  let atlasAnchor = new THREE.Vector3(-28, 7, 16);
  if (buckets.Atlas.length) {
    // Pick an outer Atlas star well clear of Core's center label
    let bestAtlas = buckets.Atlas[0];
    let bestRadial = -Infinity;
    for (const p of buckets.Atlas) {
      const d = Math.hypot(p.x, p.z);
      if (d > bestRadial) {
        bestRadial = d;
        bestAtlas = p;
      }
    }
    atlasAnchor = new THREE.Vector3(bestAtlas.x, bestAtlas.y + 8, bestAtlas.z);
  }
  const anchors = [
    { id: 'region:Core', label: 'Core', folder: 'Core', position: new THREE.Vector3(0, 12, 0), swatch: FOLDER_META.Core.swatch },
    { id: 'region:Atlas', label: 'Atlas', folder: 'Atlas', position: atlasAnchor, swatch: FOLDER_META.Atlas.swatch },
    { id: 'region:Notes', label: 'Notes', folder: 'Notes', position: notesArmPt, swatch: FOLDER_META.Notes.swatch },
    { id: 'region:Daily', label: 'Daily', folder: 'Daily', position: avgPos(buckets.Daily, new THREE.Vector3(48, 8, 92)).setY(10), swatch: FOLDER_META.Daily.swatch }
  ];

  // Anchor Daily label directly beside a visible front-right arc of actual Daily stars (clear of bottom HUD)
  if (buckets.Daily.length) {
    let bestDaily = buckets.Daily[0];
    let bestScore = -Infinity;
    for (const p of buckets.Daily) {
      const score = p.z * 0.8 + p.x * 0.5;
      if (score > bestScore) {
        bestScore = score;
        bestDaily = p;
      }
    }
    anchors[3].position.set(bestDaily.x, bestDaily.y + 9, bestDaily.z);
  }

  for (const slug of projectSlugs) {
    const c = getProjectCenter(slug);
    anchors.push({
      id: `region:Projects:${slug}`,
      label: slug,
      folder: 'Projects',
      position: new THREE.Vector3(c.x, c.y + 14, c.z),
      swatch: FOLDER_META.Projects.swatch
    });
  }

  return anchors;
}

/**
 * Given raw VAULT_DATA payload, compute node degrees, normalized age,
 * deterministic positions, colors, sizes, and link classification.
 */
export function buildGalaxyLayout(data) {
  const rawNodes = Array.isArray(data?.nodes) ? data.nodes : [];
  const rawLinks = Array.isArray(data?.links) ? data.links : [];

  const nodeMap = new Map();
  const degreeMap = new Map();

  let minMs = Infinity;
  let maxMs = -Infinity;
  const nowMs = Date.now();

  for (const n of rawNodes) {
    if (!n || !n.id) continue;
    nodeMap.set(n.id, n);
    degreeMap.set(n.id, 0);
    const ms = parseTimestamp(n.modified || n.created, nowMs);
    if (ms < minMs) minMs = ms;
    if (ms > maxMs) maxMs = ms;
  }

  const timeSpan = Math.max(86400_000, maxMs - minMs);

  const validLinks = [];
  const seenEdge = new Set();
  const adjacency = new Map();
  for (const id of nodeMap.keys()) adjacency.set(id, new Set());

  for (const link of rawLinks) {
    const src = typeof link.source === 'string' ? link.source : link.source?.id;
    const tgt = typeof link.target === 'string' ? link.target : link.target?.id;
    if (!src || !tgt || src === tgt) continue;
    if (!nodeMap.has(src) || !nodeMap.has(tgt)) continue;
    const key = src < tgt ? `${src}=>${tgt}` : `${tgt}=>${src}`;
    if (seenEdge.has(key)) continue;
    seenEdge.add(key);

    degreeMap.set(src, (degreeMap.get(src) || 0) + 1);
    degreeMap.set(tgt, (degreeMap.get(tgt) || 0) + 1);
    adjacency.get(src).add(tgt);
    adjacency.get(tgt).add(src);

    const a = nodeMap.get(src);
    const b = nodeMap.get(tgt);
    const isBridge =
      a.folder !== b.folder || (a.folder === 'Projects' && a.project !== b.project);
    validLinks.push({ source: src, target: tgt, isBridge });
  }

  const projectSlugs = new Set();
  const laidOutNodes = [];

  for (const raw of rawNodes) {
    if (!raw || !raw.id) continue;
    const degree = degreeMap.get(raw.id) || 0;
    const ms = parseTimestamp(raw.modified || raw.created, maxMs);
    const ageNorm = Math.min(1, Math.max(0, (ms - minMs) / timeSpan));
    const position = computeNodePosition(raw);
    const color = computeNodeColor(raw, ageNorm);

    // Subtle photographic scaling by log(1 + degree)
    let roleBoost = 1.0;
    if (raw.id === 'Core/Shogun.md' || raw.title === 'Shogun') roleBoost = 1.72;
    else if (raw.id === 'Core/Home.md' || raw.title === 'Home') roleBoost = 1.38;
    else if (raw.folder === 'Atlas') roleBoost = 1.32;
    else if (raw.folder === 'Projects' && raw.id.endsWith('/STATUS.md')) roleBoost = 1.32;
    else if (raw.folder === 'Daily') roleBoost = 1.12;

    const logDeg = Math.log(1 + degree);
    const size = (2.25 + logDeg * 1.28) * roleBoost;
    const brightness = (0.78 + Math.min(0.95, logDeg * 0.22)) * (roleBoost > 1.25 ? 1.08 : 1.0);
    const hasSpikes =
      raw.folder === 'Core' ||
      raw.folder === 'Atlas' ||
      (raw.folder === 'Projects' && raw.id.endsWith('/STATUS.md')) ||
      degree >= 12;

    if (raw.folder === 'Projects') {
      const slug = raw.project || raw.id.split('/')[1];
      if (slug) projectSlugs.add(slug);
    }

    const rng = createSeededRng(hashString(`twinkle:${raw.id}`));
    laidOutNodes.push({
      ...raw,
      degree,
      ageNorm,
      position,
      color,
      size,
      brightness,
      hasSpikes,
      phase: rng() * Math.PI * 2,
      twinkleSpeed: 0.9 + rng() * 1.8,
      neighbors: Array.from(adjacency.get(raw.id) || [])
    });
  }

  // Concise tag-constellation edges (2 nearest neighbors per shared tag)
  const tagBuckets = new Map();
  const nodeById = new Map(laidOutNodes.map((n) => [n.id, n]));
  const META_TAGS = new Set(['status', 'moc', 'index', 'core', 'daily', 'log']);

  for (const node of laidOutNodes) {
    if (!Array.isArray(node.tags)) continue;
    for (const tag of node.tags) {
      if (!tag || META_TAGS.has(tag)) continue;
      if (!tagBuckets.has(tag)) tagBuckets.set(tag, []);
      tagBuckets.get(tag).push(node);
    }
  }

  const tagLinkSet = new Set();
  const tagLinks = [];
  for (const [tag, group] of tagBuckets.entries()) {
    if (group.length < 2) continue;
    for (let i = 0; i < group.length; i++) {
      const a = group[i];
      const dists = [];
      for (let j = 0; j < group.length; j++) {
        if (i === j) continue;
        const b = group[j];
        dists.push({ b, d2: a.position.distanceToSquared(b.position) });
      }
      dists.sort((x, y) => x.d2 - y.d2);
      for (let nIdx = 0; nIdx < Math.min(2, dists.length); nIdx++) {
        const b = dists[nIdx].b;
        const key = a.id < b.id ? `${a.id}=>${b.id}` : `${b.id}=>${a.id}`;
        if (seenEdge.has(key) || tagLinkSet.has(key)) continue;
        tagLinkSet.add(key);
        tagLinks.push({ source: a.id, target: b.id, tag });
      }
    }
  }

  const projectSlugList = Array.from(projectSlugs);
  const regionAnchors = computeRegionAnchors(laidOutNodes, projectSlugList);

  return {
    nodes: laidOutNodes,
    nodeById,
    links: validLinks,
    tagLinks,
    projectSlugs: projectSlugList,
    regionAnchors
  };
}
