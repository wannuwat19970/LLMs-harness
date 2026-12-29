#!/usr/bin/env node
/**
 * Deterministic placeholder generator for prototypes/vault-galaxy/vault-data.js.
 * Produces ~300 realistic markdown vault nodes and wikilink edges matching the
 * Vault Galaxy data contract without reading any external vault directory.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_PATH = path.resolve(__dirname, '..', 'vault-data.js');

// Deterministic Mulberry32 PRNG
function createRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = createRng(20261207);
const pick = (arr) => arr[Math.floor(rng() * arr.length)];
const randInt = (min, max) => Math.floor(rng() * (max - min + 1)) + min;

function pad2(n) {
  return String(n).padStart(2, '0');
}

function formatIsoOffset(date) {
  const y = date.getUTCFullYear();
  const m = pad2(date.getUTCMonth() + 1);
  const d = pad2(date.getUTCDate());
  const hh = pad2(date.getUTCHours());
  const mm = pad2(date.getUTCMinutes());
  return `${y}-${m}-${d}T${hh}:${mm}:00+07:00`;
}

function formatFileStamp(date) {
  const y = date.getUTCFullYear();
  const m = pad2(date.getUTCMonth() + 1);
  const d = pad2(date.getUTCDate());
  const hh = pad2(date.getUTCHours());
  const mm = pad2(date.getUTCMinutes());
  return `${y}-${m}-${d}_${hh}-${mm}`;
}

function formatDateOnly(date) {
  const y = date.getUTCFullYear();
  const m = pad2(date.getUTCMonth() + 1);
  const d = pad2(date.getUTCDate());
  return `${y}-${m}-${d}`;
}

const END_MS = Date.UTC(2026, 11, 7, 11, 30, 0); // 2026-12-07
const START_MS = Date.UTC(2026, 2, 10, 8, 0, 0); // 2026-03-10

function randomDateBetween(startMs, endMs) {
  const t = startMs + Math.floor(rng() * (endMs - startMs));
  return new Date(t);
}

const nodes = [];
const linkSet = new Set();
const links = [];

function addLink(source, target) {
  if (!source || !target || source === target) return;
  const key = source < target ? `${source}=>${target}` : `${target}=>${source}`;
  if (linkSet.has(key)) return;
  linkSet.add(key);
  links.push({ source, target });
}

// 1. Core (2 nodes)
nodes.push({
  id: 'Core/Shogun.md',
  folder: 'Core',
  project: null,
  title: 'Shogun',
  tags: ['core', 'constitution', 'agents'],
  created: '2026-03-01T09:00:00+07:00',
  modified: '2026-12-07T09:15:00+07:00',
  excerpt:
    '# Shogun — Operating Constitution\n\nPrimary command kernel for vault synthesis, long-horizon agent execution, and memory hygiene.\n\n- Entry map: [[Core/Home]]\n- Harness manual: [[Atlas/LLMs-Harness-Manual]]\n- Active invariants: verify outputs against primary sources before committing notes.'
});

nodes.push({
  id: 'Core/Home.md',
  folder: 'Core',
  project: null,
  title: 'Home',
  tags: ['core', 'moc', 'index'],
  created: '2026-03-01T09:05:00+07:00',
  modified: '2026-12-07T11:10:00+07:00',
  excerpt:
    '# Vault Home\n\nCentral constellation index connecting every Atlas map of content, active project status log, and daily cadence.\n\n## Maps of Content\n- [[Atlas/LLMs-Harness-Manual]]\n- [[Atlas/Inference-and-Kernels]]\n- [[Atlas/Agent-Orchestration]]\n- [[Atlas/Distributed-Systems]]'
});

addLink('Core/Shogun.md', 'Core/Home.md');

// 2. Atlas (8 MOCs)
const atlasDefs = [
  {
    slug: 'LLMs-Harness-Manual',
    title: 'LLMs-Harness-Manual',
    primaryTag: 'llm',
    extraTags: ['agents', 'evals'],
    excerpt:
      '# LLMs Harness Manual\n\nReference guide for tool-use loops, context compaction, subagent delegation, and deterministic eval harnesses.\n\n- Anchor: [[Core/Home]]\n- Key patterns: prompt caching, structured tool schemas, sandbox boundaries, regression suites.'
  },
  {
    slug: 'Inference-and-Kernels',
    title: 'Inference-and-Kernels',
    primaryTag: 'perf',
    extraTags: ['llm', 'memory'],
    excerpt:
      '# Inference & GPU Kernels\n\nNotes on paged KV-cache layouts, FlashAttention tiling, quantized GEMM epilogues, and speculative decoding latency budgets.\n\n- Linked manual: [[Atlas/LLMs-Harness-Manual]]\n- Focus: memory bandwidth saturation vs compute intensity.'
  },
  {
    slug: 'Agent-Orchestration',
    title: 'Agent-Orchestration',
    primaryTag: 'agents',
    extraTags: ['architecture', 'llm'],
    excerpt:
      '# Agent Orchestration\n\nPatterns for coordinator-worker graphs, DAG task scheduling, message-passing backpressure, and failure recovery.\n\n- Core anchor: [[Core/Shogun]]\n- Covers state isolation, workspace branching, and reactive wakeup queues.'
  },
  {
    slug: 'Distributed-Systems',
    title: 'Distributed-Systems',
    primaryTag: 'systems',
    extraTags: ['architecture', 'rust'],
    excerpt:
      '# Distributed Systems\n\nConsensus protocols, Raft log compaction, CRDT state convergence, tail-latency hedging, and deterministic simulation testing.\n\n- Related: [[Atlas/Linux-and-Tooling]]\n- Emphasis on linearizability proofs and partition recovery.'
  },
  {
    slug: 'Compilers-and-IR',
    title: 'Compilers-and-IR',
    primaryTag: 'compilers',
    extraTags: ['rust', 'wasm'],
    excerpt:
      '# Compilers & IR Design\n\nSSA construction, sea-of-nodes vs basic-block IRs, register allocation by linear scan, and MLIR dialect lowering.\n\n- Cross-link: [[Atlas/Inference-and-Kernels]]\n- Focus on clean pass pipelines and zero-copy AST spans.'
  },
  {
    slug: 'Graphics-and-Shaders',
    title: 'Graphics-and-Shaders',
    primaryTag: 'graphics',
    extraTags: ['webgl', 'math'],
    excerpt:
      '# Graphics & Shaders\n\nReal-time WebGL/GLSL pipelines, HDR bloom mip chains, volumetric sprite fields, and GPU-friendly spatial layouts.\n\n- Related math: [[Atlas/Knowledge-Architecture]]\n- Aesthetic target: physical starfield luminance and nebula scattering.'
  },
  {
    slug: 'Knowledge-Architecture',
    title: 'Knowledge-Architecture',
    primaryTag: 'pkm',
    extraTags: ['architecture', 'retrieval'],
    excerpt:
      '# Knowledge Architecture\n\nAtomic evergreen notes, backlink topology, hybrid BM25 + dense vector retrieval, and temporal decay in vault graphs.\n\n- Hub: [[Core/Home]]\n- Principle: structure emerges from dense wikilink neighborhoods.'
  },
  {
    slug: 'Linux-and-Tooling',
    title: 'Linux-and-Tooling',
    primaryTag: 'linux',
    extraTags: ['debugging', 'systems'],
    excerpt:
      '# Linux & Developer Tooling\n\neBPF tracing, perf flamegraphs, io_uring submission queues, cgroups isolation, and reproducible CLI environments.\n\n- Bridges to [[Atlas/Distributed-Systems]] and [[Atlas/Inference-and-Kernels]].'
  }
];

const atlasByTag = new Map();
for (const a of atlasDefs) {
  const id = `Atlas/${a.slug}.md`;
  const created = randomDateBetween(START_MS, START_MS + 40 * 86400_000);
  const modified = randomDateBetween(END_MS - 30 * 86400_000, END_MS);
  nodes.push({
    id,
    folder: 'Atlas',
    project: null,
    title: a.title,
    tags: [a.primaryTag, ...a.extraTags],
    created: formatIsoOffset(created),
    modified: formatIsoOffset(modified),
    excerpt: a.excerpt
  });
  atlasByTag.set(a.primaryTag, id);
  addLink('Core/Home.md', id);
}

// Shogun links to key Atlas docs for supermassive central gravity
addLink('Core/Shogun.md', 'Atlas/LLMs-Harness-Manual.md');
addLink('Core/Shogun.md', 'Atlas/Agent-Orchestration.md');
addLink('Core/Shogun.md', 'Atlas/Knowledge-Architecture.md');
addLink('Core/Shogun.md', 'Atlas/Inference-and-Kernels.md');

// Cross-links between Atlas MOCs
addLink('Atlas/LLMs-Harness-Manual.md', 'Atlas/Agent-Orchestration.md');
addLink('Atlas/LLMs-Harness-Manual.md', 'Atlas/Inference-and-Kernels.md');
addLink('Atlas/LLMs-Harness-Manual.md', 'Atlas/Knowledge-Architecture.md');
addLink('Atlas/Inference-and-Kernels.md', 'Atlas/Compilers-and-IR.md');
addLink('Atlas/Inference-and-Kernels.md', 'Atlas/Linux-and-Tooling.md');
addLink('Atlas/Distributed-Systems.md', 'Atlas/Linux-and-Tooling.md');
addLink('Atlas/Distributed-Systems.md', 'Atlas/Agent-Orchestration.md');
addLink('Atlas/Graphics-and-Shaders.md', 'Atlas/Inference-and-Kernels.md');
addLink('Atlas/Graphics-and-Shaders.md', 'Atlas/Knowledge-Architecture.md');

// 3. Notes (185 nodes) clustered across 8 primary tags
const topicCatalog = {
  llm: [
    'kv-cache-eviction', 'speculative-decoding', 'prompt-prefix-caching', 'structured-json-decoding',
    'tool-call-grammar', 'context-compaction-heuristics', 'long-context-needle-evals', 'rope-ntk-scaling',
    'grouped-query-attention', 'fp8-activation-calibration', 'reward-model-overoptimization', 'synthetic-eval-datasets',
    'token-budget-controller', 'system-prompt-invariants', 'streaming-tool-parser', 'function-calling-latency',
    'logit-bias-constraints', 'multi-turn-drift-audit', 'reasoning-trace-pruning', 'hallucination-citation-check',
    'model-routing-cascade', 'batch-prompt-deduplication', 'kv-quantization-int4', 'prefix-tree-radix-cache'
  ],
  perf: [
    'flash-attention-tiling', 'warp-occupancy-tuning', 'tensor-core-mma-shapes', 'shared-memory-bank-conflicts',
    'cuda-graph-capture', 'async-copy-cp-async', 'nccl-allreduce-ring', 'zero-copy-pinned-buffers',
    'cache-line-false-sharing', 'simd-avx512-dot-product', 'arena-allocator-bench', 'flamegraph-off-cpu',
    'tail-latency-p99-budget', 'lock-free-spsc-ring', 'prefetch-stride-tuning', 'branch-mispredict-audit',
    'hugepages-tlb-miss', 'nvlink-p2p-bandwidth', 'tensor-parallel-overlap', 'continuous-batching-scheduler',
    'gemm-epilogue-fusion', 'softmax-online-reduction', 'triton-autotune-configs'
  ],
  agents: [
    'subagent-context-isolation', 'reactive-wakeup-queue', 'swarm-coordinator-handoff', 'workspace-worktree-branching',
    'tool-permission-guardrails', 'checkpoint-resume-protocol', 'agent-loop-termination', 'deterministic-replay-log',
    'plan-execute-verify-cycle', 'human-in-the-loop-escalation', 'tool-output-truncation', 'parallel-fanout-aggregation',
    'memory-scratchpad-hygiene', 'critic-verifier-separation', 'error-recovery-backoff', 'subagent-budget-caps',
    'typed-event-bus', 'mcp-server-lifecycle', 'capability-scoped-tokens', 'goal-drift-detector',
    'task-dag-toposort', 'spec-first-workflow', 'tool-schema-conciseness'
  ],
  systems: [
    'raft-pre-vote-extension', 'paxos-multi-leader', 'crdt-lww-element-set', 'consistent-hashing-bounded-load',
    'wal-group-commit', 'lsm-compaction-leveled', 'mvcc-snapshot-isolation', 'bloom-filter-false-positives',
    'hedged-requests-tail', 'token-bucket-rate-limiter', 'circuit-breaker-hysteresis', 'gossip-membership-swim',
    'vector-clock-causality', 'deterministic-simulation-seed', 'backpressure-credit-flow', 'idempotency-key-store',
    'split-brain-fencing-tokens', 'merkle-tree-anti-entropy', 'zero-downtime-schema-migration', 'time-sync-clock-skew',
    'quorum-read-repair', 'object-store-multipart-gc', 'write-amplification-metrics'
  ],
  compilers: [
    'ssa-dominance-frontiers', 'sea-of-nodes-scheduling', 'linear-scan-regalloc', 'graph-coloring-spilling',
    'mlir-tensor-dialect', 'llvm-alias-analysis', 'egraph-equality-saturation', 'pratt-operator-precedence',
    'incremental-salsa-queries', 'monomorphization-code-bloat', 'escape-analysis-stack-alloc', 'tail-call-trampoline',
    'wasm-component-model', 'bytecode-superinstructions', 'inline-caching-polymorphic', 'gc-write-barrier-cards',
    'arena-interned-symbols', 'source-span-diagnostics', 'peephole-strength-reduction', 'loop-invariant-hoisting',
    'polyhedral-loop-tiling', 'dwarf-unwind-tables'
  ],
  graphics: [
    'unreal-bloom-mip-chain', 'aces-filmic-tonemapping', 'half-float-hdr-targets', 'additive-sprite-blending',
    'procedural-star-twinkle', 'curl-noise-nebula-advect', 'blackbody-kelvin-palette', 'frustum-culling-spheres',
    'instanced-billboard-quads', 'signed-distance-glow', 'webgl-vao-state-cache', 'logarithmic-depth-precision',
    'fibonacci-sphere-sampling', 'golden-angle-spiral-arms', 'cubic-bezier-camera-fly', 'quaternion-slerp-damping',
    'raycast-point-threshold', 'msaa-vs-fxaa-starfields', 'volumetric-fog-falloff', 'glsl-simplex-fbm',
    'gamma-srgb-linear-pipeline', 'gpu-particle-pingpong', 'hubble-palette-color-grading'
  ],
  pkm: [
    'atomic-note-granularity', 'evergreen-synthesis-loop', 'wikilink-graph-centrality', 'bm25-hybrid-reranking',
    'chunking-markdown-headings', 'temporal-decay-retrieval', 'moc-hub-maintenance', 'frontmatter-tag-taxonomy',
    'daily-note-triage-ritual', 'orphan-note-reconnection', 'bidirectional-link-indexing', 'semantic-neighborhood-drift',
    'spaced-repetition-prompts', 'literature-to-permanent', 'vault-watcher-debounce', 'markdown-ast-link-extractor',
    'incremental-graph-diff', 'provenance-source-citations', 'concept-clustering-leiden', 'archive-cold-storage',
    'note-naming-timestamps', 'search-fuzzy-scoring', 'excerpts-first-paragraph'
  ],
  linux: [
    'io-uring-sqpoll-mode', 'ebpf-uprobe-latency', 'perf-stat-ipc-counters', 'cgroups-v2-memory-high',
    'systemd-socket-activation', 'epoll-edge-triggered', 'seccomp-bpf-syscall-filter', 'overlayfs-copy-up',
    'tmpfs-build-caches', 'strace-futex-contention', 'ss-tcp-retransmits', 'numa-memory-pinning',
    'btrfs-snapshot-send', 'udev-hotplug-rules', 'journald-structured-logs', 'namespace-unshare-sandbox',
    'inotify-watch-limits', 'jemalloc-arena-tuning', 'core-dump-zstd-pipeline', 'ssh-multiplex-controlmaster',
    'tmux-session-automation', 'ripgrep-mmap-heuristics', 'ld-preload-alloc-tracer'
  ]
};

const secondaryPool = [
  'rust', 'typescript', 'webgl', 'memory', 'evals', 'retrieval',
  'wasm', 'architecture', 'debugging', 'math', 'llm', 'perf', 'systems'
];

const notePhrases = [
  'Benchmarked baseline throughput under contention and documented bottlenecks across the hot path.',
  'Captured design tradeoffs, failure modes, and concrete invariants before moving the prototype forward.',
  'Synthesized measurements from recent experiments and linked upstream reference specifications.',
  'Evaluated memory footprint vs latency curves across batch sizes and documented tuning thresholds.',
  'Outlined edge cases discovered during stress testing and added verification criteria for regressions.'
];

const notesByPrimaryTag = new Map(Object.keys(topicCatalog).map((k) => [k, []]));
const allNoteIds = [];
const usedNoteIds = new Set();

let noteCounter = 0;
const tagKeys = Object.keys(topicCatalog);
for (const tag of tagKeys) {
  for (const slug of topicCatalog[tag]) {
    const dt = randomDateBetween(START_MS, END_MS);
    const modDt = new Date(Math.min(END_MS, dt.getTime() + randInt(1, 25) * 86400_000));
    let id = `Notes/${formatFileStamp(dt)}_${slug}.md`;
    while (usedNoteIds.has(id)) {
      dt.setUTCMinutes(dt.getUTCMinutes() + 1);
      id = `Notes/${formatFileStamp(dt)}_${slug}.md`;
    }
    usedNoteIds.add(id);

    const sec1 = pick(secondaryPool.filter((t) => t !== tag));
    const sec2 = rng() > 0.45 ? pick(secondaryPool.filter((t) => t !== tag && t !== sec1)) : null;
    const tags = sec2 ? [tag, sec1, sec2] : [tag, sec1];
    const atlasTarget = atlasByTag.get(tag);
    const atlasTitle = atlasTarget.replace(/^Atlas\/|\.md$/g, '');

    const excerpt =
      `# ${slug.replace(/-/g, ' ')}\n\n` +
      `${pick(notePhrases)} Primary cluster: [[Atlas/${atlasTitle}]].\n\n` +
      `- Tags: ${tags.map((t) => `#${t}`).join(' ')}\n` +
      `- Key takeaway: keep state transitions deterministic and observable under load.`;

    nodes.push({
      id,
      folder: 'Notes',
      project: null,
      title: slug,
      tags,
      created: formatIsoOffset(dt),
      modified: formatIsoOffset(modDt),
      excerpt
    });
    notesByPrimaryTag.get(tag).push(id);
    allNoteIds.push({ id, tag });
    noteCounter++;
  }
}

// Top up to exactly 185 notes if catalog sum < 185
const extraTopics = [
  ['llm', 'context-window-packing'],
  ['perf', 'kernel-launch-overhead'],
  ['agents', 'handoff-state-schema'],
  ['systems', 'snapshot-stream-resume'],
  ['compilers', 'cfg-irreducible-loops'],
  ['graphics', 'bloom-threshold-knee']
];
for (const [tag, slug] of extraTopics) {
  if (noteCounter >= 185) break;
  const dt = randomDateBetween(START_MS, END_MS);
  const id = `Notes/${formatFileStamp(dt)}_${slug}.md`;
  if (usedNoteIds.has(id)) continue;
  usedNoteIds.add(id);
  const sec = pick(secondaryPool.filter((t) => t !== tag));
  const atlasTarget = atlasByTag.get(tag);
  const atlasTitle = atlasTarget.replace(/^Atlas\/|\.md$/g, '');
  nodes.push({
    id,
    folder: 'Notes',
    project: null,
    title: slug,
    tags: [tag, sec],
    created: formatIsoOffset(dt),
    modified: formatIsoOffset(dt),
    excerpt: `# ${slug.replace(/-/g, ' ')}\n\n${pick(notePhrases)} Connected to [[Atlas/${atlasTitle}]].\n\n- Verified invariants against recent run logs.`
  });
  notesByPrimaryTag.get(tag).push(id);
  allNoteIds.push({ id, tag });
  noteCounter++;
}

// Link Notes -> Atlas MOCs and Notes <-> Notes (same tag cluster + cross-cluster bridges)
for (const { id, tag } of allNoteIds) {
  const atlasId = atlasByTag.get(tag);
  if (rng() < 0.55) {
    addLink(id, atlasId);
  }
  const siblings = notesByPrimaryTag.get(tag);
  const intraLinks = randInt(1, 3);
  for (let i = 0; i < intraLinks; i++) {
    addLink(id, pick(siblings));
  }
  if (rng() < 0.25) {
    const other = pick(allNoteIds);
    addLink(id, other.id);
  }
}

// 4. Projects (4 slugs x 15 files = 60 nodes, each includes STATUS.md)
const projectDefs = [
  {
    slug: 'llms-harness',
    tags: ['agents', 'llm', 'architecture'],
    atlas: 'Atlas/LLMs-Harness-Manual.md',
    topics: [
      'architecture-overview', 'subagent-ipc-contract', 'tool-sandbox-policy', 'compaction-trigger-math',
      'streaming-parser-fsm', 'transcript-jsonl-schema', 'retry-backoff-jitter', 'token-telemetry-hooks',
      'workspace-branch-driver', 'mcp-transport-stdio', 'eval-golden-fixtures', 'prompt-cache-breakpoints',
      'error-classification', 'release-checklist'
    ]
  },
  {
    slug: 'cuda-kv-router',
    tags: ['perf', 'llm', 'memory'],
    atlas: 'Atlas/Inference-and-Kernels.md',
    topics: [
      'radix-prefix-index', 'paged-block-allocator', 'nvlink-transfer-Overlap', 'eviction-lru-weights',
      'warp-scheduler-trace', 'fp8-scale-packing', 'disaggregated-prefill', 'gRPC-health-probes',
      'batch-queue-fairness', 'zero-alloc-ring', 'nsight-compute-report', 'memory-pool-fragmentation',
      'load-shedding-thresholds', 'soak-test-metrics'
    ]
  },
  {
    slug: 'vault-engine',
    tags: ['pkm', 'rust', 'retrieval'],
    atlas: 'Atlas/Knowledge-Architecture.md',
    topics: [
      'markdown-link-scanner', 'incremental-ast-cache', 'bm25-inverted-index', 'hnsw-vector-quant',
      'watcher-inotify-bridge', 'graph-json-exporter', 'frontmatter-yaml-parser', 'orphan-detector-cli',
      'backlink-degree-rank', 'fuzzy-title-matcher', 'snapshot-diff-protocol', 'sqlite-fts5-schema',
      'dedup-content-hash', 'benchmark-10k-notes'
    ]
  },
  {
    slug: 'webgl-starfield',
    tags: ['graphics', 'webgl', 'math'],
    atlas: 'Atlas/Graphics-and-Shaders.md',
    topics: [
      'spiral-arm-math', 'crab-nebula-palette', 'unreal-bloom-tuning', 'star-twinkle-shader',
      'background-parallax-layers', 'orbit-damping-camera', 'raycast-star-picking', 'screensaver-tour-path',
      'live-diff-transitions', 'hud-glass-overlay', 'file-protocol-bundling', 'headless-chrome-verify',
      'dpr-pixel-budget', 'burn-in-hue-drift'
    ]
  }
];

const projectStatusIds = [];
for (const proj of projectDefs) {
  const statusId = `Projects/${proj.slug}/STATUS.md`;
  projectStatusIds.push(statusId);
  const pStart = END_MS - 75 * 86400_000;
  nodes.push({
    id: statusId,
    folder: 'Projects',
    project: proj.slug,
    title: `${proj.slug} STATUS`,
    tags: [...proj.tags, 'status'],
    created: formatIsoOffset(new Date(pStart)),
    modified: formatIsoOffset(new Date(END_MS - randInt(0, 3) * 86400_000)),
    excerpt:
      `# ${proj.slug} — Project Status\n\n` +
      `Active milestone tracking, architectural decisions, and verification gates for **${proj.slug}**.\n\n` +
      `- Anchor MOC: [[${proj.atlas.replace(/\.md$/, '')}]]\n` +
      `- Hub: [[Core/Home]]\n` +
      `- Status: green — core pipeline verified, polishing edge instrumentation.`
  });
  addLink('Core/Home.md', statusId);
  addLink('Core/Shogun.md', statusId);
  addLink(statusId, proj.atlas);

  const projNoteIds = [];
  for (let i = 0; i < proj.topics.length; i++) {
    const topic = proj.topics[i];
    const dt = new Date(pStart + Math.floor(((i + 1) / (proj.topics.length + 1)) * (END_MS - pStart)) + randInt(0, 12) * 3600_000);
    const id = `Projects/${proj.slug}/${formatFileStamp(dt)}_${topic}.md`;
    const tagSubset = [proj.tags[0], proj.tags[1], pick(secondaryPool.filter((t) => t !== proj.tags[0]))];
    nodes.push({
      id,
      folder: 'Projects',
      project: proj.slug,
      title: topic,
      tags: [...new Set(tagSubset)],
      created: formatIsoOffset(dt),
      modified: formatIsoOffset(new Date(Math.min(END_MS, dt.getTime() + randInt(1, 5) * 86400_000))),
      excerpt:
        `# ${proj.slug}: ${topic.replace(/-/g, ' ')}\n\n` +
        `Implementation log and measurements for \`${topic}\` in [[Projects/${proj.slug}/STATUS]].\n\n` +
        `- Next: cross-check constraints against [[${proj.atlas.replace(/\.md$/, '')}]].`
    });
    projNoteIds.push(id);
    addLink(id, statusId);
    if (rng() < 0.4) addLink(id, proj.atlas);
    // Link to 1-2 related Vault Notes
    const matchingNotes = notesByPrimaryTag.get(proj.tags[0]) || [];
    if (matchingNotes.length) addLink(id, pick(matchingNotes));
    if (rng() < 0.5) addLink(id, pick(allNoteIds).id);
  }
  // Link adjacent project logs
  for (let i = 1; i < projNoteIds.length; i++) {
    if (rng() < 0.6) addLink(projNoteIds[i - 1], projNoteIds[i]);
  }
}

// 5. Daily (45 nodes: 2026-10-24 .. 2026-12-07)
const dailyIds = [];
const DAILY_COUNT = 45;
for (let i = 0; i < DAILY_COUNT; i++) {
  const dt = new Date(Date.UTC(2026, 9, 24, 21, 0, 0) + i * 86400_000);
  const dateStr = formatDateOnly(dt);
  const id = `Daily/${dateStr}.md`;
  dailyIds.push(id);
  const linkedNote = pick(allNoteIds).id;
  const linkedProj = pick(projectStatusIds);
  const focusNoteName = linkedNote.replace(/^Notes\/|\.md$/g, '');
  nodes.push({
    id,
    folder: 'Daily',
    project: null,
    title: dateStr,
    tags: ['daily', 'log'],
    created: formatIsoOffset(new Date(dt.getTime() - 12 * 3600_000)),
    modified: formatIsoOffset(dt),
    excerpt:
      `# Daily Log — ${dateStr}\n\n` +
      `- Deep work: reviewed [[${linkedProj.replace(/\.md$/, '')}]] milestones and benchmarks.\n` +
      `- Captured note: [[Notes/${focusNoteName}]].\n` +
      `- Evening review: pruned stale tasks, queued tomorrow's verification run.`
  });
  addLink(id, linkedNote);
  if (rng() < 0.65) addLink(id, pick(allNoteIds).id);
  if (rng() < 0.55) addLink(id, linkedProj);
  if (i > 0 && rng() < 0.45) addLink(dailyIds[i - 1], id);
}

const payload = {
  generated: '2026-12-07T12:00:00+07:00',
  nodes,
  links
};

const banner =
  '// Auto-generated by scripts/gen-placeholder.mjs — do not edit by hand.\n' +
  '// Re-generate with: node scripts/gen-placeholder.mjs\n' +
  `window.VAULT_DATA = ${JSON.stringify(payload, null, 2)};\n`;

fs.writeFileSync(OUT_PATH, banner, 'utf8');

const counts = nodes.reduce((acc, n) => {
  acc[n.folder] = (acc[n.folder] || 0) + 1;
  return acc;
}, {});
console.log(`Generated ${OUT_PATH}`);
console.log(`Total nodes: ${nodes.length}, total links: ${links.length}`);
console.log('Folder breakdown:', counts);
