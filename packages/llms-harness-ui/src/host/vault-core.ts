/**
 * Self-Contained Local Vault Core (Phase 3 M2, §§2–5, 7, 10.1, 11).
 *
 * - Source of truth: Plain Markdown files under `~/.dsh/vault/` with deterministic frontmatter
 *   and Obsidian-compatible `[[wiki-links]]`.
 * - Derived index: `~/.dsh/llms-harness/vault-index.sqlite` (`node:sqlite` FTS5 `porter unicode61`
 *   + `trigram` fallback + `chunks` table ready for future CPU embeddings).
 * - Versioning: Local git repository via `VaultGitService`.
 * - Governance: Strict path containment, symlink rejection, secret detection, per-model folder/mode
 *   permission matrix, automatic `profile/` proposal creation, and per-session frozen CAG snapshots.
 */
import { createHash, randomUUID } from 'node:crypto'
import {
  closeSync,
  existsSync,
  fsyncSync,
  lstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  unlinkSync,
  watch,
  writeFileSync,
  type FSWatcher,
} from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, extname, join, resolve, sep } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { VaultGitService, type VaultActivityItem, type VaultCommitOp } from './vault-git.ts'

export const VAULT_FOLDERS = [
  'Core',
  'Atlas',
  'Notes',
  'Projects',
  'Daily',
] as const

export type VaultFolder = (typeof VAULT_FOLDERS)[number]

export const CORE_PROFILE_PATH = 'Core/Shogun.md'
export const HOME_MOC_PATH = 'Core/Home.md'
export const HARNESS_MANUAL_PATH = 'Atlas/LLMs-Harness-Manual.md'

export type VaultNoteType =
  | 'profile'
  | 'home'
  | 'atlas'
  | 'note'
  | 'project-status'
  | 'project'
  | 'daily'
  | 'proposal'

export type VaultTrustLevel = 'user' | 'model' | 'external'

export type VaultAuthorRole =
  | 'user'
  | 'gemma4'
  | 'qwen4'
  | 'qwen3.6'
  | 'qwen3.8'
  | 'distill:gemma4'
  | 'distill:qwen4'
  | 'distill:qwen3.6'
  | 'distill:qwen3.8'
  | 'harness'

export type VaultWriteMode = 'create' | 'append' | 'replace_section'

export interface VaultNoteFrontmatter {
  id: string
  title: string
  type: VaultNoteType
  tags: string[]
  aliases: string[]
  created: string
  updated: string
  author: string
  source_session?: string
  trust: VaultTrustLevel
  workspace?: string
  target?: string
  op?: 'add' | 'replace' | 'remove'
}

export interface ParsedVaultNote {
  frontmatter: VaultNoteFrontmatter
  body: string
}

export interface VaultNoteRecord {
  path: string
  id: string
  title: string
  folder: VaultFolder
  type: VaultNoteType
  tags: string[]
  aliases: string[]
  author: string
  trust: VaultTrustLevel
  created: string
  updated: string
  mtimeMs: number
  size: number
  sha1: string
  wordCount: number
  workspace?: string
}

export interface VaultNoteDetail extends VaultNoteRecord {
  body: string
  links: Array<{ raw: string; resolvedPath: string | null; title: string }>
  backlinks: Array<{ path: string; title: string; folder: VaultFolder }>
}

export interface VaultSearchHit {
  path: string
  title: string
  folder: VaultFolder
  type: VaultNoteType
  tags: string[]
  aliases: string[]
  updated: string
  author: string
  trust: VaultTrustLevel
  snippet: string
  score: number
}

export interface VaultSearchResult {
  query: string
  folder?: VaultFolder
  hits: VaultSearchHit[]
  exactMatch?: {
    path: string
    title: string
    body: string
    truncated: boolean
  }
  ftsDegraded?: boolean
}

export interface VaultProposalItem {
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

export interface VaultGraphNode {
  id: string
  title: string
  folder: VaultFolder | 'ghost'
  project?: string | null
  type?: VaultNoteType | 'ghost'
  tags?: string[]
  degree: number
  created?: string
  updated: string
  trust: VaultTrustLevel
  isCore: boolean
  isHub?: boolean
  ghost: boolean
}

export interface VaultGraphLink {
  source: string
  target: string
}

export interface VaultGraphData {
  nodes: VaultGraphNode[]
  links: VaultGraphLink[]
}

export const CAG_MAX_TOKENS = 800
export const LIBRARY_TOC_MAX_TOKENS = 240
export const AGENTS_MD_MAX_TOKENS = 2000
export const MAX_NOTE_BYTES = 256 * 1024
export const MAX_TOOL_WRITE_BYTES = 32 * 1024
export const MAX_WRITES_PER_TURN = 5

/**
 * Generic basenames rejected on `mode === 'create'` for non-user authors.
 */
export const GENERIC_VAULT_BASENAMES: ReadonlySet<string> = new Set([
  'notes',
  'note',
  'facts',
  'fact',
  'interesting-facts',
  'fun-facts',
  'info',
  'information',
  'misc',
  'general',
  'summary',
  'update',
  'untitled',
  'temp',
  'test',
  'stuff',
  'things',
  'data',
  'remember',
  'memory',
  'memories',
  'log',
  'entry',
])

const CANONICAL_FOLDER_MAP: Record<string, VaultFolder> = {
  core: 'Core',
  atlas: 'Atlas',
  notes: 'Notes',
  projects: 'Projects',
  daily: 'Daily',
}

const LEGACY_FOLDER_ALIAS_MAP: Record<string, VaultFolder> = {
  ...CANONICAL_FOLDER_MAP,
  profile: 'Core',
  memory: 'Notes',
  knowledge: 'Notes',
  skills: 'Notes',
  inbox: 'Notes',
  journal: 'Daily',
}

/**
 * Normalizes a folder filter (case-insensitive + legacy folder alias support).
 */
export function normalizeVaultFolderName(raw: string | undefined | null): VaultFolder | undefined {
  if (!raw || typeof raw !== 'string') return undefined
  return LEGACY_FOLDER_ALIAS_MAP[raw.trim().toLowerCase()]
}

/**
 * Normalizes canonical folder casing and maps legacy `profile/core.md` -> `Core/Shogun.md`.
 */
export function normalizeVaultPathAlias(rawPath: string): string {
  const trimmed = rawPath.trim()
  if (!trimmed) return trimmed
  const lower = trimmed.toLowerCase()
  if (lower === 'profile/core.md' || lower === 'core/shogun.md') {
    return CORE_PROFILE_PATH
  }
  if (lower === 'core/home.md') {
    return HOME_MOC_PATH
  }
  if (lower === 'atlas/llms-harness-manual.md') {
    return HARNESS_MANUAL_PATH
  }
  const slashIdx = trimmed.indexOf('/')
  if (slashIdx > 0) {
    const head = trimmed.slice(0, slashIdx)
    const rest = trimmed.slice(slashIdx + 1)
    const canonical = CANONICAL_FOLDER_MAP[head.toLowerCase()]
    if (canonical) {
      return `${canonical}/${rest}`
    }
  }
  return trimmed
}

/**
 * Formats the local year-first creation timestamp prefix: `YYYY-MM-DD_HH-MM`.
 */
export function formatVaultTimestampPrefix(date = new Date()): string {
  const yyyy = date.getFullYear()
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  const hh = String(date.getHours()).padStart(2, '0')
  const min = String(date.getMinutes()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}_${hh}-${min}`
}

/**
 * Strips any leading date/time stamp prefix (`YYYY-MM-DD_HH-MM_`, `DD-MM-YYYY_HH-MM_`,
 * `YYYY-MM-DD-`, `YYYYMMDDHHMM_`) from a filename stem.
 */
export function stripTimestampPrefix(stem: string): string {
  return stem
    .trim()
    .replace(/^\d{4}-\d{2}-\d{2}[_-]\d{2}-\d{2}[_-]+/, '')
    .replace(/^\d{2}-\d{2}-\d{4}[_-]\d{2}-\d{2}[_-]+/, '')
    .replace(/^\d{4}-\d{2}-\d{2}[_-]+/, '')
    .replace(/^\d{8}[_-]?\d{4}[_-]+/, '')
    .trim()
}

/**
 * Returns true if the note path lives in a timestamped atomic pool (`Notes/` or
 * `Projects/<slug>/<note>.md`, excluding living `STATUS.md`).
 */
export function isTimestampedVaultTarget(folder: VaultFolder, relPath: string): boolean {
  if (folder === 'Notes') return true
  if (folder === 'Projects' && basename(relPath) !== 'STATUS.md') return true
  return false
}

/**
 * Applies the deterministic host-stamped `YYYY-MM-DD_HH-MM_<brief-topic>.md` filename
 * for newly created notes in `Notes/` and `Projects/<slug>/` (non-`STATUS.md`).
 */
export function applyTimestampedCreatePath(relPath: string, now = new Date()): string {
  const segments = relPath.split('/')
  if (segments.length < 2) return relPath
  const folder = segments[0] as VaultFolder
  if (!isTimestampedVaultTarget(folder, relPath)) return relPath

  const file = segments[segments.length - 1]
  const rawStem = basename(file, extname(file))
  const stripped = stripTimestampPrefix(rawStem)
  const topicSlug = slugifyVaultName(stripped).slice(0, 64).replace(/-+$/g, '')
  const stamp = formatVaultTimestampPrefix(now)
  const finalFile = `${stamp}_${topicSlug || 'note'}.md`
  return [...segments.slice(0, -1), finalFile].join('/')
}

/**
 * Builds searchable filename tokens (preserving YYYY-MM-DD & splitting `_`/`-`/`/`)
 * for FTS5 and Trigram indexing.
 */
export function tokenizeVaultFilename(relPath: string): string {
  const withoutExt = relPath.replace(/\.md$/i, '')
  const base = basename(withoutExt)
  const dateMatch = /^(\d{4}-\d{2}-\d{2})[_-](\d{2}-\d{2})[_-]/.exec(base)
  const tokens: string[] = []
  if (dateMatch) {
    tokens.push(dateMatch[1], dateMatch[2])
  }
  const splitWords = withoutExt
    .replace(/[\/_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (splitWords) tokens.push(splitWords)
  return tokens.join(' ')
}

export function isGenericVaultFilename(relPath: string): boolean {
  const baseLower = basename(relPath, extname(relPath)).trim().toLowerCase()
  if (!baseLower) return true
  if (GENERIC_VAULT_BASENAMES.has(baseLower)) return true
  const withoutDatePrefix = stripTimestampPrefix(baseLower).toLowerCase()
  if (!withoutDatePrefix) return true
  if (GENERIC_VAULT_BASENAMES.has(withoutDatePrefix)) {
    return true
  }
  return false
}

const VAULT_SCHEMA_VERSION = '2'

const SEED_CORE_PROFILE_BODY = `# Shogun
- Name: Wannuwat. Prefers to be called Shogun.
- Location / timezone: Thailand, Asia/Bangkok (UTC+7).
- Gives tasks and prompts in English.
- Machine: CachyOS Linux laptop, RTX 5060 8GB, 32GB RAM. Runs local models via LLMs Harness.
`

const SEED_HOME_MOC_BODY = `# Vault Home

Master Map of Content for Shogun's local Obsidian-style AI memory vault.

## Core & System
- [[Shogun]] — Pinned Tier-1 personal profile, preferences, and standing rules (\`Core/Shogun.md\`).
- [[LLMs Harness Manual]] — Technical manual for the local harness, 3-model team, tools, GPU runner, and Discord integration (\`Atlas/LLMs-Harness-Manual.md\`).

## Atlas (Topic Hubs)
- Add links here as living topic MOCs are created under \`Atlas/\`.

## Active Projects
- Link \`Projects/<slug>/STATUS.md\` notes here as projects are tracked.
`

const SEED_HARNESS_MANUAL_BODY = `# LLMs Harness Manual

Canonical reference for the local AI workstation running [[Shogun]]'s agents. See also [[Vault Home]].

## Hardware & Single-GPU Rules
- OS: CachyOS / Arch Linux (x86_64), KDE Plasma Wayland + PowerDevil, timezone Asia/Bangkok (UTC+7).
- GPU: NVIDIA GeForce RTX 5060 Laptop (8 GB VRAM, CUDA sm_120).
- CPU / RAM: Intel Core i5-14400F with 32 GB DDR5 RAM.
- Hard Single-GPU Invariant: Only ONE heavy workload (one local LLM OR one \`run_gpu_job\` CUDA workload) may occupy VRAM at a time (\`--models-max 1\`, cold start = 0 MiB VRAM). All GPU-mutating operations serialize through \`GpuCoordinator\`.

## Active 3-Model Team
Immutable slot keys \`m/1\`, \`m/2\`, \`m/3\` (display names & GGUFs can be edited in the Model Config Modal via Scan GGUF):
- \`m/1\` — Fast Planner & Builder (default \`Qwen4-35B-A3B\`, \`qwen4exp\` MoE + Engram lazy mmap, 160K context, purple theme): architecture, planning, fast coding, tests, \`run_gpu_job\`, visual self-checks, 1-way \`discord_send\`.
- \`m/2\` — Daily Assistant & Personal Secretary (default \`Gemma4-26B-A4B\`, \`gemma4\` MoE multimodal, 160K context, royal blue theme): hard-locked read-only outside Vault & Schedule (no coding, shell, GPU, visual, or \`discord_send\` tools; auto-Lite), handles Vision, Web Search, Vault, Schedule, and 2-way \`#gemma-chat\` on Discord.
- \`m/3\` — Heavy Deep Builder (default \`Qwen3.8-27B\`, \`qwen35\` dense, 64K context, purple theme): deep multi-file refactors, heavy debugging/CUDA/RL, \`run_gpu_job\`, visual self-checks, 1-way \`discord_send\`, read-only \`vault_search\`.

## Vault & Artificial Memory Architecture
Plain Markdown Obsidian-compatible vault at \`~/.dsh/vault/\` with Git auto-versioning (1-click Undo in Activity) and SQLite FTS5 + Trigram search index (indexing title, filename, aliases, tags, and body):
- \`Core/Shogun.md\` — Pinned Tier-1 personal profile about [[Shogun]] (<= 800 tokens, frozen per session in Zone A for ~99% KV cache hit). Writes for "always remember / never forget / from now on always" go directly here.
- \`Core/Home.md\` — Master Map of Content (hub linking core anchors, Atlas MOCs, and projects).
- \`Atlas/\` — Permanent living manuals and topic Maps of Content (MOCs), un-timestamped and updated in place.
- \`Notes/\` — Atomic memories, facts, learnings, knowledge, and skills. Host automatically stamps year-first creation time \`YYYY-MM-DD_HH-MM_<brief-topic>.md\`. Categorized via tags and \`[[Wiki Links]]\`.
- \`Projects/<slug>/\` — Per-workspace project folder containing living \`STATUS.md\` (auto-injected on Turn 1 in that workspace) plus timestamped project notes.
- \`Daily/YYYY-MM-DD.md\` — Append-only daily logs.
- \`<workspace>/AGENTS.md\` (fallback \`CLAUDE.md\`, capped at 2,000 tokens) is frozen per session in Zone A for workspace chats.
- Distill & Archive in the session menu extracts summaries, durable memory facts, and project status updates into the vault in one Git commit.

## Tools & Capabilities
- Vault tools: \`vault_search\` (all 3 models), \`vault_read\` (m/1, m/2), \`vault_write\` (m/1, m/2).
- Schedule tool: \`schedule\` (m/2 Gemma only) backed by \`schedule.sqlite\` + standalone \`systemd --user\` timer (\`lib/reminder-tick.mjs\`) posting due/missed reminders to desktop \`notify-send\` and Discord \`#announcements\` even when DSH is closed.
- Web tools: local zero-config \`web_search\` and \`web_fetch\` across all models and modes (including \`No Workspace\`).
- Settings (gear icon): \`System Prompts\` (edit personas, harness overview, vault/compute rules + Live Full-Prompt Inspector), \`Tool Definitions\` (per-model tool toggles + description-only overrides; Gemma read-only hard-lock), \`Discord\` (4-bot status, alert thresholds, test alert, \`llama-server\` binary verifier).

## Autonomous GPU Jobs & Visual Verification
Available to \`m/1\` and \`m/3\` in project workspaces:
- \`run_gpu_job\`: Atomically unloads the local LLM to 0 MiB VRAM, acquires Linux \`systemd-inhibit\` keep-awake, runs heavy CUDA/PyTorch/RL commands (up to 8 hours, zero DSH timeout) in a detached process group, streams logs & metrics, sends Discord heartbeats, kills the entire process group (\`-pgid\`) on exit/timeout/abort, and automatically reloads the LLM (or stays idle at 0 MiB VRAM if aborted via Discord \`/stop\` or UI Stop).
- \`visual_check\`: Headless Chrome CDP 2x PNG screenshot for \`http://localhost\` / \`http://127.0.0.1\` or workspace HTML + console error capture.
- \`record_rollout\`: Executes RL/physics playback script, probes \`.mp4\` via \`ffprobe\`, builds a timestamped 2x3 PNG contact sheet via \`ffmpeg\`, and parses stdout telemetry.
- \`render_plot_preview\`: Renders high-DPI PNG charts via workspace Python (\`.venv\` / \`uv\` / \`python3\`, \`MPLBACKEND=Agg\`) or zero-Python CSV/JSON to dark-theme SVG via Chrome CDP.

## 4-Bot Discord Integration & Slash Commands
On-Demand Remote Mode (toggle in sidebar footer & chat header; defaults OFF on clean startup with zero outbound sockets; auto-restores ON after unexpected crash):
- 4 Bots: \`Harness\` (system control & alerts), \`Gemma\` (2-way \`#gemma-chat\` mirror with strict never-evict policy + 20-minute idle auto-unload), \`Qwen4\` & \`Qwen3.8\` (presence-only online while in VRAM + 1-way \`discord_send\`).
- 5 Channels: \`#general\`, \`#announcements\` (alerts, context 80/95/100% notices, systemd reminders), \`#live-session\` (single active workspace viewport, auto-cleared on next new workspace session), \`#gemma-chat\` (2-way personal chat), \`#completed\` (persistent archive of deliverables).
- 11 \`Harness\` Slash Commands (strict owner+guild allowlist, never leaked to LLM sessions): \`/status\`, \`/models\`, \`/session\`, \`/logs\`, \`/agenda\`, \`/vault\`, \`/new\`, plus 30-second Confirm/Cancel button flows for \`/load\`, \`/unload\`, \`/stop\`, \`/clear\`.

## Runtime Paths, Ports & Troubleshooting
- DSH Web UI & Bridge: \`http://127.0.0.1:3080\` (\`/harness/*\` HTTP + SSE).
- OpenAI Proxy: \`http://127.0.0.1:1234\` (also serves \`/harness/*\`).
- \`llama-server\` Router: \`http://127.0.0.1:8181\` (binary \`~/.local/bin/llama-server\`).
- Runtime configs: \`~/.dsh/llms-harness/\` (\`models.json\`, \`harness.json\`, \`personas.json\`, \`tool-policy.json\`, \`tool-overrides.json\`, \`discord.json\` chmod 600, \`discord-state.json\`, \`vault-index.sqlite\`, \`schedule.sqlite\`).
- Rotating logs: \`~/.dsh/llms-harness/logs/\` (\`llama-server.log\`, \`proxy.log\`, \`harness.log\`).
- Safe Build Rule: Never run \`npm run build\` while an agent turn or \`llama-server\` generation is actively running.
`

const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from',
  'has', 'he', 'in', 'is', 'it', 'its', 'of', 'on', 'or', 'that',
  'the', 'to', 'was', 'were', 'will', 'with', 'about', 'what', 'when',
  'where', 'who', 'how', 'my', 'me', 'shogun',
])

const SECRET_PATTERNS: Array<{ label: string; re: RegExp }> = [
  { label: 'Private key block', re: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/ },
  { label: 'GitHub classic personal access token', re: /\bghp_[A-Za-z0-9]{36}\b/ },
  { label: 'GitHub fine-grained personal access token', re: /\bgithub_pat_[A-Za-z0-9_]{30,}\b/ },
  { label: 'API secret key (sk-...)', re: /\bsk-[A-Za-z0-9_-]{20,}\b/ },
  { label: 'Slack token', re: /\bxox[bp]-[A-Za-z0-9-]{10,}\b/ },
  {
    label: 'Discord webhook URL',
    re: /https:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/api\/webhooks\/[0-9]+\/[A-Za-z0-9_-]+/i,
  },
]

export function detectSecretInContent(content: string): string | null {
  for (const pat of SECRET_PATTERNS) {
    if (pat.re.test(content)) {
      return pat.label
    }
  }
  return null
}

export function estimateTokenCount(text: string): number {
  const trimmed = text.trim()
  if (!trimmed) return 0
  return Math.ceil(trimmed.length / 3.6)
}

export function stripLeadingH1(body: string): string {
  return body.replace(/^\s*#\s+[^\n]+\n*/, '').trim()
}

export function estimateCoreProfileTokens(body: string): number {
  return estimateTokenCount(stripLeadingH1(body))
}

export function formatLocalIsoTimestamp(date = new Date()): string {
  const tzOffsetMin = -date.getTimezoneOffset()
  const sign = tzOffsetMin >= 0 ? '+' : '-'
  const absMin = Math.abs(tzOffsetMin)
  const hhOffset = String(Math.floor(absMin / 60)).padStart(2, '0')
  const mmOffset = String(absMin % 60).padStart(2, '0')

  const yyyy = date.getFullYear()
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  const hh = String(date.getHours()).padStart(2, '0')
  const min = String(date.getMinutes()).padStart(2, '0')
  const ss = String(date.getSeconds()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}T${hh}:${min}:${ss}${sign}${hhOffset}:${mmOffset}`
}

export function slugifyVaultName(input: string): string {
  const slug = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
  return slug || 'note'
}

export function computeSha1(content: string | Uint8Array): string {
  return createHash('sha1').update(content).digest('hex')
}

export function atomicWriteFileSync(absPath: string, content: string, mode?: number): void {
  const dir = dirname(absPath)
  mkdirSync(dir, { recursive: true })
  const tmpPath = join(dir, `.tmp-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`)
  const fd = openSync(tmpPath, 'w', mode ?? 0o644)
  try {
    writeFileSync(tmpPath, content, mode ? { encoding: 'utf8', mode } : 'utf8')
    fsyncSync(fd)
  } finally {
    closeSync(fd)
  }
  renameSync(tmpPath, absPath)
}

export interface ValidatedVaultPath {
  relPath: string
  absPath: string
  folder: VaultFolder
}

/**
 * Validates a vault-relative path against §11.1 path containment rules.
 */
export function validateVaultRelativePath(vaultRoot: string, rawPath: string): ValidatedVaultPath {
  if (typeof rawPath !== 'string') {
    throw new Error('Vault path must be a string')
  }
  const trimmed = normalizeVaultPathAlias(rawPath)
  if (!trimmed) {
    throw new Error('Vault path cannot be empty')
  }
  if (trimmed.length > 200) {
    throw new Error('Vault path exceeds maximum length of 200 characters')
  }
  if (trimmed.includes('\0') || trimmed.includes('\\')) {
    throw new Error('Vault path contains invalid characters')
  }
  if (trimmed.startsWith('/') || trimmed.startsWith('~') || /^[A-Za-z]:/.test(trimmed)) {
    throw new Error('Vault path must be relative to the vault root')
  }
  if (!trimmed.endsWith('.md')) {
    throw new Error('Vault path must end with .md')
  }

  const segments = trimmed.split('/')
  if (segments.length < 2 || segments.length > 3) {
    throw new Error(
      'Vault path must be <folder>/<note>.md or Projects/<slug>/<note>.md (2 to 3 segments)',
    )
  }

  for (const seg of segments) {
    if (!seg || seg === '.' || seg === '..' || seg.startsWith('.')) {
      throw new Error(`Invalid path segment "${seg}" in vault path`)
    }
    if (/[\x00-\x1f<>:"|?*]/.test(seg)) {
      throw new Error(`Unsupported characters in path segment "${seg}"`)
    }
  }

  const folder = segments[0] as VaultFolder
  if (!(VAULT_FOLDERS as readonly string[]).includes(folder)) {
    throw new Error(
      `Top-level folder "${segments[0]}" is not allowed. Must be one of: ${VAULT_FOLDERS.join(', ')}`,
    )
  }

  if (
    segments.length === 3 &&
    folder !== 'Projects' &&
    !(folder === 'Core' && segments[1] === 'proposals')
  ) {
    throw new Error(`Subfolders are only supported inside Projects/<slug>/ (got "${trimmed}")`)
  }

  const relPath = segments.join('/')
  mkdirSync(vaultRoot, { recursive: true })
  const realRoot = realpathSync(vaultRoot)
  const absPath = resolve(realRoot, ...segments)

  if (!absPath.startsWith(realRoot + sep)) {
    throw new Error('Vault path escapes vault root')
  }

  // Verify no existing ancestor or target is a symlink
  let cur = realRoot
  for (const seg of segments) {
    cur = join(cur, seg)
    if (existsSync(cur)) {
      const st = lstatSync(cur)
      if (st.isSymbolicLink()) {
        throw new Error('Symlinks are not permitted inside the vault')
      }
    }
  }

  // Also check realpath of highest existing parent directory
  const parentDir = dirname(absPath)
  const existingParent = existsSync(parentDir) ? parentDir : dirname(parentDir)
  if (existsSync(existingParent)) {
    const realParent = realpathSync(existingParent)
    if (realParent !== realRoot && !realParent.startsWith(realRoot + sep)) {
      throw new Error('Parent directory resolves outside vault root')
    }
  }

  return { relPath, absPath, folder }
}

export function deriveNoteType(relPath: string): VaultNoteType {
  if (relPath.startsWith('Core/proposals/')) return 'proposal'
  if (relPath === CORE_PROFILE_PATH) return 'profile'
  if (relPath === HOME_MOC_PATH) return 'home'
  if (relPath.startsWith('Core/')) return 'profile'
  if (relPath.startsWith('Atlas/')) return 'atlas'
  if (relPath.startsWith('Projects/')) {
    return basename(relPath) === 'STATUS.md' ? 'project-status' : 'project'
  }
  if (relPath.startsWith('Daily/')) return 'daily'
  return 'note'
}

export function deriveTitleFromBodyOrPath(body: string, relPath: string): string {
  const m = /^\s*#\s+(.+?)\s*$/m.exec(body)
  if (m && m[1].trim()) {
    return m[1].trim()
  }
  const base = basename(relPath, extname(relPath))
  if (base === 'STATUS' && relPath.startsWith('Projects/')) {
    const parts = relPath.split('/')
    return `${parts[1] || 'Project'} Status`
  }
  const cleanBase = relPath.startsWith('Daily/') ? base : stripTimestampPrefix(base) || base
  return cleanBase.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

function parseFrontmatterArray(raw: string): string[] {
  const trimmed = raw.trim()
  if (!trimmed || trimmed === '[]') return []
  const inner =
    trimmed.startsWith('[') && trimmed.endsWith(']') ? trimmed.slice(1, -1).trim() : trimmed
  if (!inner) return []
  return inner
    .split(',')
    .map((item) => item.trim().replace(/^['"]|['"]$/g, '').trim())
    .filter(Boolean)
}

function serializeFrontmatterArray(items: readonly string[]): string {
  const unique = Array.from(new Set(items.map((s) => s.trim()).filter(Boolean)))
  if (unique.length === 0) return '[]'
  const formatted = unique.map((item) =>
    /[,[\]"':#]/.test(item) ? JSON.stringify(item) : item,
  )
  return `[${formatted.join(', ')}]`
}

function parseScalarValue(raw: string): string {
  const t = raw.trim()
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
    return t.slice(1, -1)
  }
  return t
}

function serializeScalarValue(val: string): string {
  const clean = val.replace(/\r?\n/g, ' ').trim()
  if (/[:#[\]{}]|^['"]|\s$/.test(clean)) {
    return JSON.stringify(clean)
  }
  return clean
}

const FRONTMATTER_BLOCK_RE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/

/**
 * Strips any frontmatter block supplied by a model and recovers any `tags` field.
 */
export function stripModelSuppliedFrontmatter(rawContent: string): {
  body: string
  extraTags: string[]
} {
  const normalized = rawContent.replace(/\r\n/g, '\n')
  const match = FRONTMATTER_BLOCK_RE.exec(normalized)
  if (!match) {
    return { body: normalized.trim(), extraTags: [] }
  }
  const fmLines = match[1].split('\n')
  let extraTags: string[] = []
  for (const line of fmLines) {
    const idx = line.indexOf(':')
    if (idx <= 0) continue
    const key = line.slice(0, idx).trim().toLowerCase()
    const val = line.slice(idx + 1).trim()
    if (key === 'tags') {
      extraTags = parseFrontmatterArray(val)
    }
  }
  const body = normalized.slice(match[0].length).trim()
  return { body, extraTags }
}

/**
 * Parses a vault Markdown file into deterministic frontmatter + body.
 */
export function parseNoteDocument(rawText: string, relPath: string, nowIso = formatLocalIsoTimestamp()): ParsedVaultNote {
  const normalized = rawText.replace(/\r\n/g, '\n')
  const match = FRONTMATTER_BLOCK_RE.exec(normalized)
  const kv = new Map<string, string>()
  let body = normalized

  if (match) {
    body = normalized.slice(match[0].length)
    for (const line of match[1].split('\n')) {
      const idx = line.indexOf(':')
      if (idx <= 0) continue
      const key = line.slice(0, idx).trim()
      const val = line.slice(idx + 1).trim()
      kv.set(key, val)
    }
  }

  body = body.replace(/^\n+/, '').replace(/\s+$/, '')
  const derivedTitle = deriveTitleFromBodyOrPath(body, relPath)
  const fmTitle = kv.get('title') ? parseScalarValue(kv.get('title')!) : derivedTitle
  const title = derivedTitle || fmTitle
  const type = deriveNoteType(relPath)
  const trustRaw = kv.get('trust') ? parseScalarValue(kv.get('trust')!) : 'user'
  const trust: VaultTrustLevel =
    trustRaw === 'model' || trustRaw === 'external' || trustRaw === 'user' ? trustRaw : 'user'
  const opRaw = kv.get('op') ? parseScalarValue(kv.get('op')!) : undefined
  const op: 'add' | 'replace' | 'remove' | undefined =
    opRaw === 'add' || opRaw === 'replace' || opRaw === 'remove' ? opRaw : undefined

  const frontmatter: VaultNoteFrontmatter = {
    id: (kv.get('id') && parseScalarValue(kv.get('id')!)) || randomUUID(),
    title,
    type,
    tags: kv.has('tags') ? parseFrontmatterArray(kv.get('tags')!) : [],
    aliases: kv.has('aliases') ? parseFrontmatterArray(kv.get('aliases')!) : [],
    created: (kv.get('created') && parseScalarValue(kv.get('created')!)) || nowIso,
    updated: (kv.get('updated') && parseScalarValue(kv.get('updated')!)) || nowIso,
    author: (kv.get('author') && parseScalarValue(kv.get('author')!)) || 'user',
    source_session:
      kv.get('source_session') && parseScalarValue(kv.get('source_session')!)
        ? parseScalarValue(kv.get('source_session')!)
        : undefined,
    trust,
    workspace:
      kv.get('workspace') && parseScalarValue(kv.get('workspace')!)
        ? parseScalarValue(kv.get('workspace')!)
        : undefined,
    target:
      kv.get('target') && parseScalarValue(kv.get('target')!)
        ? parseScalarValue(kv.get('target')!)
        : undefined,
    op,
  }

  return { frontmatter, body }
}

/**
 * Extracts inline Obsidian `#tags` from explicit `Tags:` metadata lines in note bodies
 * (ignoring fenced code blocks and hex color codes) so frontmatter `tags` stays populated
 * even when a model writes `Tags: #cuda #pytorch` in Markdown instead of passing `tags: [...]`.
 */
export function extractInlineBodyTags(body: string): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  const withoutCode = body.replace(/```[\s\S]*?```/g, '')
  const lines = withoutCode.split('\n')
  for (const line of lines) {
    if (!/^\s*(?:\*{0,2})tags?(?:\*{0,2})\s*:/i.test(line)) continue
    const matches = line.matchAll(/(?:^|[\s,;])#([a-zA-Z][a-zA-Z0-9_-]{1,39})\b/g)
    for (const m of matches) {
      const tag = (m[1] ?? '').toLowerCase()
      if (!tag || seen.has(tag)) continue
      // Skip 3/6-digit hex color lookalikes just in case
      if (/^[0-9a-f]{3}([0-9a-f]{3})?$/.test(tag)) continue
      seen.add(tag)
      out.push(tag)
    }
  }
  return out
}

/**
 * Deterministically serializes frontmatter + body with fixed key order and LF line endings.
 */
export function serializeNoteDocument(meta: VaultNoteFrontmatter, body: string): string {
  const lines: string[] = ['---']
  lines.push(`id: ${serializeScalarValue(meta.id)}`)
  lines.push(`title: ${serializeScalarValue(meta.title)}`)
  lines.push(`type: ${meta.type}`)
  if (meta.target) {
    lines.push(`target: ${serializeScalarValue(meta.target)}`)
  }
  if (meta.op) {
    lines.push(`op: ${meta.op}`)
  }
  lines.push(`tags: ${serializeFrontmatterArray(meta.tags)}`)
  lines.push(`aliases: ${serializeFrontmatterArray(meta.aliases)}`)
  lines.push(`created: ${serializeScalarValue(meta.created)}`)
  lines.push(`updated: ${serializeScalarValue(meta.updated)}`)
  lines.push(`author: ${serializeScalarValue(meta.author)}`)
  if (meta.source_session) {
    lines.push(`source_session: ${serializeScalarValue(meta.source_session)}`)
  }
  lines.push(`trust: ${meta.trust}`)
  if (meta.workspace) {
    lines.push(`workspace: ${serializeScalarValue(meta.workspace)}`)
  }
  lines.push('---')

  const cleanBody = body.replace(/\r\n/g, '\n').replace(/^\n+/, '').replace(/\s+$/, '')
  return `${lines.join('\n')}\n${cleanBody}\n`
}

/**
 * Extracts Obsidian-compatible `[[Target]]`, `[[Target|Alias]]`, `[[Target#Heading]]` targets
 * outside of fenced and inline code spans.
 */
export function extractWikiLinks(markdownBody: string): string[] {
  // Strip fenced code blocks and inline code before matching wiki-links
  const stripped = markdownBody
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[^`\n]+`/g, '')

  const re = /\[\[([^\[\]\n]+)\]\]/g
  const targets = new Set<string>()
  let m: RegExpExecArray | null
  while ((m = re.exec(stripped)) !== null) {
    const rawInside = m[1].trim()
    if (!rawInside) continue
    const beforePipe = rawInside.split('|')[0].trim()
    const beforeHash = beforePipe.split('#')[0].trim()
    if (beforeHash) {
      targets.add(beforeHash)
    }
  }
  return Array.from(targets)
}

export interface MarkdownChunk {
  idx: number
  heading: string | null
  startLine: number
  endLine: number
  text: string
}

/**
 * Splits a Markdown body into heading-based chunks (<= 1,200 chars each) for `chunks` table (§4.1–4.2).
 */
export function chunkMarkdownBody(body: string, maxChars = 1200): MarkdownChunk[] {
  const lines = body.replace(/\r\n/g, '\n').split('\n')
  const sections: Array<{ heading: string | null; startLine: number; lines: string[] }> = []
  let current: { heading: string | null; startLine: number; lines: string[] } = {
    heading: null,
    startLine: 1,
    lines: [],
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const hMatch = /^(#{1,2})\s+(.+?)\s*$/.exec(line)
    if (hMatch && current.lines.length > 0) {
      sections.push(current)
      current = {
        heading: hMatch[2].trim(),
        startLine: i + 1,
        lines: [line],
      }
    } else {
      if (hMatch && current.heading === null) {
        current.heading = hMatch[2].trim()
      }
      current.lines.push(line)
    }
  }
  if (current.lines.length > 0) {
    sections.push(current)
  }

  const chunks: MarkdownChunk[] = []
  let idx = 0
  for (const sec of sections) {
    let acc: string[] = []
    let accLen = 0
    let chunkStart = sec.startLine

    for (let i = 0; i < sec.lines.length; i++) {
      const l = sec.lines[i]
      if (acc.length > 0 && accLen + l.length + 1 > maxChars) {
        chunks.push({
          idx: idx++,
          heading: sec.heading,
          startLine: chunkStart,
          endLine: sec.startLine + i - 1,
          text: acc.join('\n').trim(),
        })
        acc = []
        accLen = 0
        chunkStart = sec.startLine + i
      }
      acc.push(l)
      accLen += l.length + 1
    }
    if (acc.length > 0 && acc.join('\n').trim().length > 0) {
      chunks.push({
        idx: idx++,
        heading: sec.heading,
        startLine: chunkStart,
        endLine: sec.startLine + sec.lines.length - 1,
        text: acc.join('\n').trim(),
      })
    }
  }
  return chunks
}

/**
 * Checks the Obsidian 5-zone Write Permission Matrix.
 */
export function checkVaultWritePermission(opts: {
  author: string
  folder: VaultFolder
  mode: VaultWriteMode
  relPath: string
}): { allowed: boolean; isProposal?: boolean; reason?: string } {
  const author = opts.author.toLowerCase()

  if (author === 'user') {
    return { allowed: true }
  }

  if (author === 'qwen3.8') {
    return { allowed: false, reason: 'Qwen3.8 (Builder) has read-only vault access.' }
  }

  // Core/ governance: Core/Shogun.md (auto-approved direct writes) + Core/Home.md (append/replace_section)
  if (opts.folder === 'Core') {
    if (
      author === 'gemma4' ||
      author === 'qwen4' ||
      author === 'qwen3.6' ||
      author.startsWith('distill:')
    ) {
      if (opts.relPath === CORE_PROFILE_PATH) {
        return { allowed: true }
      }
      if (opts.relPath === HOME_MOC_PATH) {
        if (opts.mode === 'append' || opts.mode === 'replace_section') {
          return { allowed: true }
        }
        return {
          allowed: false,
          reason: `Core/Home.md can only be updated with mode="append" or mode="replace_section".`,
        }
      }
      return {
        allowed: false,
        reason: `Only ${CORE_PROFILE_PATH} and ${HOME_MOC_PATH} are permitted in Core/.`,
      }
    }
    return { allowed: false, reason: `Author "${opts.author}" is not permitted to write to Core/.` }
  }

  if (author === 'gemma4') {
    switch (opts.folder) {
      case 'Atlas':
        if (opts.relPath === HARNESS_MANUAL_PATH) {
          return {
            allowed: false,
            reason: `Gemma4 has read-only access to ${HARNESS_MANUAL_PATH}.`,
          }
        }
        return { allowed: true }
      case 'Notes':
        return { allowed: true }
      case 'Projects':
        if (opts.mode === 'create' || opts.mode === 'append') return { allowed: true }
        return {
          allowed: false,
          reason: `Gemma4 can only create or append in ${opts.folder}/ (mode=${opts.mode} is not allowed).`,
        }
      case 'Daily':
        if (opts.mode === 'append' || opts.mode === 'create') return { allowed: true }
        return { allowed: false, reason: 'Daily logs are append-only.' }
    }
  }

  if (author === 'qwen4' || author === 'qwen3.6') {
    switch (opts.folder) {
      case 'Atlas':
      case 'Notes':
      case 'Projects':
        return { allowed: true }
      case 'Daily':
        if (opts.mode === 'append' || opts.mode === 'create') return { allowed: true }
        return { allowed: false, reason: 'Daily logs are append-only.' }
    }
  }

  if (author.startsWith('distill:')) {
    switch (opts.folder) {
      case 'Notes':
        if (opts.mode === 'create' || opts.mode === 'append') return { allowed: true }
        return { allowed: false, reason: 'Distill can only create or append in Notes/.' }
      case 'Projects':
        if (opts.mode === 'replace_section' && basename(opts.relPath) !== 'STATUS.md') {
          return {
            allowed: false,
            reason: 'Distill can only replace_section inside Projects/<slug>/STATUS.md.',
          }
        }
        return { allowed: true }
      case 'Daily':
        if (opts.mode === 'append' || opts.mode === 'create') return { allowed: true }
        return { allowed: false, reason: 'Daily logs are append-only.' }
      case 'Atlas':
        return { allowed: false, reason: 'Distill cannot modify Atlas/ manuals or MOCs.' }
    }
  }

  return { allowed: false, reason: `Author "${opts.author}" is not permitted to write to ${opts.folder}/.` }
}

/**
 * Replaces a Markdown section under a matching heading (or appends if not found in STATUS.md).
 */
export function replaceMarkdownSection(
  body: string,
  sectionHeading: string,
  replacementContent: string,
  allowAppendIfMissing = false,
): { ok: boolean; body: string; error?: string } {
  const cleanTarget = sectionHeading.replace(/^#+\s*/, '').trim().toLowerCase()
  if (!cleanTarget) {
    return { ok: false, body, error: 'Section heading cannot be empty for replace_section' }
  }

  const lines = body.replace(/\r\n/g, '\n').split('\n')
  let startIdx = -1
  let targetLevel = 2

  for (let i = 0; i < lines.length; i++) {
    const m = /^(#{1,6})\s+(.+?)\s*$/.exec(lines[i])
    if (!m) continue
    if (m[2].trim().toLowerCase() === cleanTarget) {
      startIdx = i
      targetLevel = m[1].length
      break
    }
  }

  let cleanReplacement = replacementContent.replace(/\r\n/g, '\n').trim()
  // Guard against models passing an entire note body (with leading `# Title` preamble) into `replace_section`:
  // if `cleanReplacement` contains a matching heading for `sectionHeading`, slice from that heading downward.
  const repLines = cleanReplacement.split('\n')
  const embeddedHeadingIdx = repLines.findIndex((line) => {
    const hm = /^(#{1,6})\s+(.+?)\s*$/.exec(line)
    return Boolean(hm && hm[2].trim().toLowerCase() === cleanTarget)
  })
  if (embeddedHeadingIdx > 0) {
    cleanReplacement = repLines.slice(embeddedHeadingIdx).join('\n').trim()
  }
  const replacementHasHeading = /^#{1,6}\s+/.test(cleanReplacement)

  if (startIdx < 0) {
    if (!allowAppendIfMissing) {
      return {
        ok: false,
        body,
        error: `Section heading "${sectionHeading}" not found in note`,
      }
    }
    const headingPrefix = '#'.repeat(targetLevel)
    const block = replacementHasHeading
      ? cleanReplacement
      : `${headingPrefix} ${sectionHeading.replace(/^#+\s*/, '').trim()}\n${cleanReplacement}`
    const updated = `${body.trim()}\n\n${block}`
    return { ok: true, body: updated }
  }

  let endIdx = lines.length
  for (let i = startIdx + 1; i < lines.length; i++) {
    const m = /^(#{1,6})\s+/.exec(lines[i])
    if (m && m[1].length <= targetLevel) {
      endIdx = i
      break
    }
  }

  const originalHeadingLine = lines[startIdx]
  const newSectionLines = replacementHasHeading
    ? cleanReplacement.split('\n')
    : [originalHeadingLine, ...cleanReplacement.split('\n')]

  const updatedLines = [
    ...lines.slice(0, startIdx),
    ...newSectionLines,
    ...(endIdx < lines.length ? ['', ...lines.slice(endIdx)] : []),
  ]
  return { ok: true, body: updatedLines.join('\n').replace(/\n{3,}/g, '\n\n').trim() }
}

export interface VaultServiceOptions {
  vaultRoot?: string
  runtimeDir?: string
  onEvent?: (event: string, data: unknown) => void
  enableWatcher?: boolean
}

export class VaultService {
  readonly vaultRoot: string
  readonly runtimeDir: string
  readonly indexDbPath: string
  readonly cagSnapshotsDir: string
  readonly git: VaultGitService
  private db: DatabaseSync | null = null
  private ftsAvailable = true
  private trigramAvailable = true
  private watcher: FSWatcher | null = null
  private watchDebounceTimer: ReturnType<typeof setTimeout> | null = null
  private expectedWriteShas = new Map<string, string>()
  private turnWriteCounts = new Map<string, number>()
  private onEvent?: (event: string, data: unknown) => void

  constructor(opts?: VaultServiceOptions) {
    this.vaultRoot = opts?.vaultRoot ?? join(homedir(), '.dsh', 'vault')
    this.runtimeDir = opts?.runtimeDir ?? join(homedir(), '.dsh', 'llms-harness')
    this.indexDbPath = join(this.runtimeDir, 'vault-index.sqlite')
    this.cagSnapshotsDir = join(this.runtimeDir, 'cag-snapshots')
    this.git = new VaultGitService(this.vaultRoot)
    this.onEvent = opts?.onEvent
  }

  async init(enableWatcher = false): Promise<void> {
    mkdirSync(this.vaultRoot, { recursive: true })
    mkdirSync(this.runtimeDir, { recursive: true })
    mkdirSync(this.cagSnapshotsDir, { recursive: true })

    for (const folder of VAULT_FOLDERS) {
      mkdirSync(join(this.vaultRoot, folder), { recursive: true })
    }

    await this.git.ensureInitialized().catch(() => {})

    // One-time safe migration from legacy 7-folder vault layout (profile/memory/projects/knowledge/skills/journal/inbox)
    const migratedPaths = await this.migrateLegacyVaultLayout()

    const now = formatLocalIsoTimestamp()
    const seededPaths: string[] = []

    // 1. Seed Core/Shogun.md on first run
    const corePath = join(this.vaultRoot, CORE_PROFILE_PATH)
    if (!existsSync(corePath)) {
      const doc = serializeNoteDocument(
        {
          id: randomUUID(),
          title: 'Shogun',
          type: 'profile',
          tags: ['core', 'profile'],
          aliases: ['Core Profile', 'Shogun Profile'],
          created: now,
          updated: now,
          author: 'harness',
          trust: 'user',
        },
        SEED_CORE_PROFILE_BODY,
      )
      atomicWriteFileSync(corePath, doc)
      seededPaths.push(CORE_PROFILE_PATH)
    }

    // 2. Seed Core/Home.md (Master MOC)
    const homePath = join(this.vaultRoot, HOME_MOC_PATH)
    if (!existsSync(homePath)) {
      const doc = serializeNoteDocument(
        {
          id: randomUUID(),
          title: 'Vault Home',
          type: 'home',
          tags: ['core', 'moc', 'home'],
          aliases: ['Home', 'Vault Index'],
          created: now,
          updated: now,
          author: 'harness',
          trust: 'user',
        },
        SEED_HOME_MOC_BODY,
      )
      atomicWriteFileSync(homePath, doc)
      seededPaths.push(HOME_MOC_PATH)
    }

    // 3. Seed Atlas/LLMs-Harness-Manual.md (First canonical self-reference manual)
    const manualPath = join(this.vaultRoot, HARNESS_MANUAL_PATH)
    if (!existsSync(manualPath)) {
      const doc = serializeNoteDocument(
        {
          id: randomUUID(),
          title: 'LLMs Harness Manual',
          type: 'atlas',
          tags: ['atlas', 'manual', 'harness'],
          aliases: ['Harness Manual', 'LLMs Harness'],
          created: now,
          updated: now,
          author: 'harness',
          trust: 'user',
        },
        SEED_HARNESS_MANUAL_BODY,
      )
      atomicWriteFileSync(manualPath, doc)
      seededPaths.push(HARNESS_MANUAL_PATH)
    }

    if (migratedPaths.length > 0 || seededPaths.length > 0) {
      const allTouched = Array.from(new Set([...migratedPaths, ...seededPaths]))
      await this.git
        .commitPaths({
          author: 'harness',
          op: migratedPaths.length > 0 ? 'migrated' : 'initialize',
          paths: allTouched,
          subjectTarget:
            migratedPaths.length > 0
              ? 'vault to Obsidian 5-zone layout (Core/Atlas/Notes/Projects/Daily)'
              : 'Core/Shogun.md, Core/Home.md, Atlas/LLMs-Harness-Manual.md',
        })
        .catch(() => {})
    }

    this.openAndSyncIndex()
    this.gcOldCagSnapshots()

    if (enableWatcher) {
      this.startWatcher()
    }
  }

  /**
   * Migrates any legacy 7-folder vault files (`profile/`, `memory/`, `projects/`, `knowledge/`,
   * `skills/`, `journal/`, `inbox/`) into the clean 5-zone Obsidian layout (`Core/`, `Atlas/`,
   * `Notes/`, `Projects/`, `Daily/`) without losing content or tags.
   */
  private async migrateLegacyVaultLayout(): Promise<string[]> {
    const topEntries = readdirSync(this.vaultRoot, { withFileTypes: true })
    const exactDirNames = new Set(topEntries.filter((e) => e.isDirectory()).map((e) => e.name))
    const legacyDirs = ['profile', 'memory', 'projects', 'knowledge', 'skills', 'journal', 'inbox']
    const presentLegacy = legacyDirs.filter((d) => exactDirNames.has(d))
    if (presentLegacy.length === 0) return []

    const touched: string[] = []
    const nowIso = formatLocalIsoTimestamp()

    const pickNonCollidingRelPath = (dirRel: string, fileName: string): string => {
      const ext = extname(fileName)
      const stem = basename(fileName, ext)
      let candidate = `${dirRel}/${fileName}`
      let idx = 2
      while (existsSync(join(this.vaultRoot, candidate))) {
        candidate = `${dirRel}/${stem}-${idx++}${ext}`
      }
      return candidate
    }

    const moveMarkdownFile = (
      oldRel: string,
      newRel: string,
      opts?: { extraTag?: string; forceAliases?: string[]; forceTarget?: string },
    ) => {
      const oldAbs = join(this.vaultRoot, oldRel)
      const newAbs = join(this.vaultRoot, newRel)
      if (!existsSync(oldAbs)) return
      try {
        const raw = readFileSync(oldAbs, 'utf8')
        const parsed = parseNoteDocument(raw, newRel, nowIso)
        const nextTags = opts?.extraTag
          ? Array.from(new Set([...parsed.frontmatter.tags, opts.extraTag]))
          : parsed.frontmatter.tags
        const nextAliases = opts?.forceAliases
          ? Array.from(new Set([...parsed.frontmatter.aliases, ...opts.forceAliases]))
          : parsed.frontmatter.aliases
        const nextMeta: VaultNoteFrontmatter = {
          ...parsed.frontmatter,
          type: deriveNoteType(newRel),
          tags: nextTags,
          aliases: nextAliases,
          ...(opts?.forceTarget ? { target: opts.forceTarget } : {}),
        }
        atomicWriteFileSync(newAbs, serializeNoteDocument(nextMeta, parsed.body))
        unlinkSync(oldAbs)
        touched.push(oldRel, newRel)
      } catch {}
    }

    // 1. profile/core.md -> Core/Shogun.md
    if (exactDirNames.has('profile')) {
      const profileDir = join(this.vaultRoot, 'profile')
      for (const entry of readdirSync(profileDir, { withFileTypes: true })) {
        if (!entry.isFile() || !entry.name.endsWith('.md')) continue
        const oldRel = `profile/${entry.name}`
        if (entry.name.toLowerCase() === 'core.md' && !existsSync(join(this.vaultRoot, CORE_PROFILE_PATH))) {
          moveMarkdownFile(oldRel, CORE_PROFILE_PATH, {
            extraTag: 'profile',
            forceAliases: ['Core Profile', 'Shogun Profile'],
          })
        } else {
          const targetRel = pickNonCollidingRelPath('Notes', entry.name)
          moveMarkdownFile(oldRel, targetRel, { extraTag: 'profile' })
        }
      }
    }

    // 2. memory/, knowledge/, skills/, inbox/ -> Notes/ (preserving original folder as a tag)
    for (const oldFolder of ['memory', 'knowledge', 'skills', 'inbox'] as const) {
      if (!exactDirNames.has(oldFolder)) continue
      const dirAbs = join(this.vaultRoot, oldFolder)
      for (const entry of readdirSync(dirAbs, { withFileTypes: true })) {
        if (oldFolder === 'inbox' && entry.isDirectory() && entry.name === 'proposals') {
          const propDir = join(dirAbs, 'proposals')
          for (const pe of readdirSync(propDir, { withFileTypes: true })) {
            if (!pe.isFile() || !pe.name.endsWith('.md')) continue
            const oldRel = `inbox/proposals/${pe.name}`
            const newRel = pickNonCollidingRelPath('Core/proposals', pe.name)
            moveMarkdownFile(oldRel, newRel, { forceTarget: CORE_PROFILE_PATH })
          }
          continue
        }
        if (!entry.isFile() || !entry.name.endsWith('.md')) continue
        const oldRel = `${oldFolder}/${entry.name}`
        const targetRel = pickNonCollidingRelPath('Notes', entry.name)
        const tagName = oldFolder === 'skills' ? 'skill' : oldFolder
        moveMarkdownFile(oldRel, targetRel, { extraTag: tagName })
      }
    }

    // 3. journal/ -> Daily/
    if (exactDirNames.has('journal')) {
      const dirAbs = join(this.vaultRoot, 'journal')
      for (const entry of readdirSync(dirAbs, { withFileTypes: true })) {
        if (!entry.isFile() || !entry.name.endsWith('.md')) continue
        const oldRel = `journal/${entry.name}`
        const targetRel = pickNonCollidingRelPath('Daily', entry.name)
        moveMarkdownFile(oldRel, targetRel)
      }
    }

    // 4. lowercase projects/<slug>/*.md -> Projects/<slug>/*.md
    if (exactDirNames.has('projects')) {
      const oldProjDir = join(this.vaultRoot, 'projects')
      const walkLegacyProjects = (absDir: string, relDir: string) => {
        for (const entry of readdirSync(absDir, { withFileTypes: true })) {
          const childAbs = join(absDir, entry.name)
          const childOldRel = `${relDir}/${entry.name}`
          if (entry.isDirectory()) {
            walkLegacyProjects(childAbs, childOldRel)
          } else if (entry.isFile() && entry.name.endsWith('.md')) {
            const subPath = childOldRel.slice('projects/'.length)
            const targetDir = dirname(`Projects/${subPath}`)
            const targetRel =
              entry.name === 'STATUS.md' && !existsSync(join(this.vaultRoot, `Projects/${subPath}`))
                ? `Projects/${subPath}`
                : pickNonCollidingRelPath(targetDir, entry.name)
            moveMarkdownFile(childOldRel, targetRel)
          }
        }
      }
      walkLegacyProjects(oldProjDir, 'projects')
    }

    // Clean up empty legacy directories
    const removeDirIfEmpty = (absDir: string) => {
      if (!existsSync(absDir)) return
      try {
        for (const entry of readdirSync(absDir, { withFileTypes: true })) {
          if (entry.isDirectory()) {
            removeDirIfEmpty(join(absDir, entry.name))
          }
        }
        if (readdirSync(absDir).length === 0) {
          rmSync(absDir, { recursive: true, force: true })
        }
      } catch {}
    }
    for (const d of presentLegacy) {
      removeDirIfEmpty(join(this.vaultRoot, d))
    }

    return touched
  }

  dispose(): void {
    if (this.watchDebounceTimer) {
      clearTimeout(this.watchDebounceTimer)
      this.watchDebounceTimer = null
    }
    if (this.watcher) {
      try {
        this.watcher.close()
      } catch {}
      this.watcher = null
    }
    if (this.db && this.db.isOpen) {
      try {
        this.db.close()
      } catch {}
    }
    this.db = null
  }

  resetTurnWriteCount(turnKey: string): void {
    this.turnWriteCounts.delete(turnKey)
  }

  private checkAndIncrementTurnWriteCount(turnKey?: string): void {
    if (!turnKey) return
    const cur = this.turnWriteCounts.get(turnKey) ?? 0
    if (cur >= MAX_WRITES_PER_TURN) {
      throw new Error(
        `Vault write rate limit reached (${MAX_WRITES_PER_TURN} vault_write calls in this turn). Stop writing and summarize your work.`,
      )
    }
    this.turnWriteCounts.set(turnKey, cur + 1)
  }

  private openAndSyncIndex(): void {
    if (this.db && this.db.isOpen) {
      try {
        this.db.close()
      } catch {}
    }
    this.db = new DatabaseSync(this.indexDbPath)
    this.db.exec('PRAGMA journal_mode = WAL;')
    this.db.exec('PRAGMA busy_timeout = 3000;')

    // Startup capability check (§4)
    try {
      this.db.exec(
        "CREATE VIRTUAL TABLE temp._fts5_check USING fts5(x, tokenize='porter unicode61 remove_diacritics 2'); DROP TABLE temp._fts5_check;",
      )
      this.ftsAvailable = true
    } catch {
      this.ftsAvailable = false
    }

    try {
      this.db.exec(
        "CREATE VIRTUAL TABLE temp._tri_check USING fts5(x, tokenize='trigram'); DROP TABLE temp._tri_check;",
      )
      this.trigramAvailable = true
    } catch {
      this.trigramAvailable = false
    }

    let needsRebuild = false
    try {
      const row = this.db
        .prepare("SELECT value FROM meta WHERE key = 'schema_version'")
        .get() as { value?: string } | undefined
      if (row?.value !== VAULT_SCHEMA_VERSION) {
        needsRebuild = true
      }
    } catch {
      needsRebuild = true
    }

    if (needsRebuild) {
      this.recreateSchema()
    }

    this.syncVaultDiskToIndex(needsRebuild)
  }

  private recreateSchema(): void {
    if (!this.db) return
    this.db.exec(`
      DROP TABLE IF EXISTS meta;
      DROP TABLE IF EXISTS notes;
      DROP TABLE IF EXISTS links;
      DROP TABLE IF EXISTS notes_fts;
      DROP TABLE IF EXISTS notes_tri;
      DROP TABLE IF EXISTS chunks;

      CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);
      INSERT INTO meta (key, value) VALUES ('schema_version', '${VAULT_SCHEMA_VERSION}');

      CREATE TABLE notes (
        path        TEXT PRIMARY KEY,
        id          TEXT NOT NULL,
        title       TEXT NOT NULL,
        folder      TEXT NOT NULL,
        type        TEXT NOT NULL,
        tags        TEXT NOT NULL,
        aliases     TEXT NOT NULL,
        author      TEXT,
        trust       TEXT,
        created     TEXT,
        updated     TEXT,
        workspace   TEXT,
        mtime_ms    INTEGER NOT NULL,
        size        INTEGER NOT NULL,
        sha1        TEXT NOT NULL,
        word_count  INTEGER NOT NULL
      );

      CREATE TABLE links (
        src_path   TEXT NOT NULL,
        dst_raw    TEXT NOT NULL,
        dst_path   TEXT,
        PRIMARY KEY (src_path, dst_raw)
      );
      CREATE INDEX links_dst ON links(dst_path);

      CREATE TABLE chunks (
        path        TEXT NOT NULL,
        idx         INTEGER NOT NULL,
        heading     TEXT,
        start_line  INTEGER NOT NULL,
        end_line    INTEGER NOT NULL,
        text        TEXT NOT NULL,
        embedding   BLOB,
        PRIMARY KEY (path, idx)
      );
    `)

    if (this.ftsAvailable) {
      this.db.exec(`
        CREATE VIRTUAL TABLE notes_fts USING fts5(
          title, filename, aliases, tags, body,
          path UNINDEXED,
          tokenize = 'porter unicode61 remove_diacritics 2'
        );
      `)
    }

    if (this.trigramAvailable) {
      this.db.exec(`
        CREATE VIRTUAL TABLE notes_tri USING fts5(
          title, filename, body,
          path UNINDEXED,
          tokenize = 'trigram'
        );
      `)
    }
  }

  private walkMarkdownFiles(): string[] {
    const results: string[] = []
    const walkDir = (absDir: string, relPrefix: string) => {
      if (!existsSync(absDir)) return
      const entries = readdirSync(absDir, { withFileTypes: true })
      for (const entry of entries) {
        if (entry.name.startsWith('.')) continue
        const absChild = join(absDir, entry.name)
        try {
          const st = lstatSync(absChild)
          if (st.isSymbolicLink()) continue
          const relChild = relPrefix ? `${relPrefix}/${entry.name}` : entry.name
          if (st.isDirectory()) {
            walkDir(absChild, relChild)
          } else if (st.isFile() && entry.name.endsWith('.md')) {
            results.push(relChild)
          }
        } catch {}
      }
    }
    for (const folder of VAULT_FOLDERS) {
      walkDir(join(this.vaultRoot, folder), folder)
    }
    return results.sort()
  }

  syncVaultDiskToIndex(forceAll = false): { changedPaths: string[]; deletedPaths: string[] } {
    if (!this.db) return { changedPaths: [], deletedPaths: [] }
    const diskPaths = this.walkMarkdownFiles()
    const diskSet = new Set(diskPaths)

    const existingRows = this.db
      .prepare('SELECT path, mtime_ms, sha1 FROM notes')
      .all() as Array<{ path: string; mtime_ms: number; sha1: string }>
    const existingMap = new Map(existingRows.map((r) => [r.path, r]))

    const deletedPaths: string[] = []
    for (const row of existingRows) {
      if (!diskSet.has(row.path)) {
        this.removeNoteFromIndex(row.path)
        deletedPaths.push(row.path)
      }
    }

    const changedPaths: string[] = []
    for (const relPath of diskPaths) {
      const absPath = join(this.vaultRoot, relPath)
      let st
      try {
        st = statSync(absPath)
      } catch {
        continue
      }
      const mtimeMs = Math.floor(st.mtimeMs)
      const prev = existingMap.get(relPath)
      if (!forceAll && prev && prev.mtime_ms === mtimeMs) {
        continue
      }
      let rawText: string
      try {
        rawText = readFileSync(absPath, 'utf8')
      } catch {
        continue
      }
      const sha1 = computeSha1(rawText)
      if (!forceAll && prev && prev.sha1 === sha1) {
        this.db.prepare('UPDATE notes SET mtime_ms = ? WHERE path = ?').run(mtimeMs, relPath)
        continue
      }
      this.indexSingleNote(relPath, rawText, mtimeMs, st.size, sha1, false)
      changedPaths.push(relPath)
    }

    if (changedPaths.length > 0 || deletedPaths.length > 0 || forceAll) {
      this.resolveAllWikiLinks()
    }

    return { changedPaths, deletedPaths }
  }

  private removeNoteFromIndex(relPath: string): void {
    if (!this.db) return
    this.db.prepare('DELETE FROM notes WHERE path = ?').run(relPath)
    this.db.prepare('DELETE FROM links WHERE src_path = ?').run(relPath)
    this.db.prepare('DELETE FROM chunks WHERE path = ?').run(relPath)
    if (this.ftsAvailable) {
      this.db.prepare('DELETE FROM notes_fts WHERE path = ?').run(relPath)
    }
    if (this.trigramAvailable) {
      this.db.prepare('DELETE FROM notes_tri WHERE path = ?').run(relPath)
    }
  }

  private indexSingleNote(
    relPath: string,
    rawText: string,
    mtimeMs: number,
    size: number,
    sha1: string,
    resolveLinksNow = true,
  ): void {
    if (!this.db) return
    const parsed = parseNoteDocument(rawText, relPath)
    const folder = relPath.split('/')[0] as VaultFolder
    const wordCount = parsed.body.trim() ? parsed.body.trim().split(/\s+/).length : 0

    this.removeNoteFromIndex(relPath)

    this.db
      .prepare(
        `INSERT INTO notes (
          path, id, title, folder, type, tags, aliases, author, trust,
          created, updated, workspace, mtime_ms, size, sha1, word_count
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        relPath,
        parsed.frontmatter.id,
        parsed.frontmatter.title,
        folder,
        parsed.frontmatter.type,
        JSON.stringify(parsed.frontmatter.tags),
        JSON.stringify(parsed.frontmatter.aliases),
        parsed.frontmatter.author,
        parsed.frontmatter.trust,
        parsed.frontmatter.created,
        parsed.frontmatter.updated,
        parsed.frontmatter.workspace ?? null,
        mtimeMs,
        size,
        sha1,
        wordCount,
      )

    const filenameTokens = tokenizeVaultFilename(relPath)

    if (this.ftsAvailable) {
      this.db
        .prepare('INSERT INTO notes_fts (title, filename, aliases, tags, body, path) VALUES (?, ?, ?, ?, ?, ?)')
        .run(
          parsed.frontmatter.title,
          filenameTokens,
          parsed.frontmatter.aliases.join(' '),
          parsed.frontmatter.tags.join(' '),
          parsed.body,
          relPath,
        )
    }

    if (this.trigramAvailable) {
      this.db
        .prepare('INSERT INTO notes_tri (title, filename, body, path) VALUES (?, ?, ?, ?)')
        .run(parsed.frontmatter.title, filenameTokens, parsed.body, relPath)
    }

    const wikiTargets = extractWikiLinks(parsed.body)
    const insertLink = this.db.prepare(
      'INSERT OR REPLACE INTO links (src_path, dst_raw, dst_path) VALUES (?, ?, NULL)',
    )
    for (const dstRaw of wikiTargets) {
      insertLink.run(relPath, dstRaw)
    }

    const chunks = chunkMarkdownBody(parsed.body)
    const insertChunk = this.db.prepare(
      'INSERT INTO chunks (path, idx, heading, start_line, end_line, text, embedding) VALUES (?, ?, ?, ?, ?, ?, NULL)',
    )
    for (const ch of chunks) {
      insertChunk.run(relPath, ch.idx, ch.heading, ch.startLine, ch.endLine, ch.text)
    }

    if (resolveLinksNow) {
      this.resolveAllWikiLinks()
    }
  }

  /**
   * Resolves all `links.dst_raw` across the vault using the §3.2 order:
   * exact title -> aliases -> filename slug -> vault-relative path.
   */
  resolveAllWikiLinks(): void {
    if (!this.db) return
    const rows = this.db
      .prepare("SELECT path, title, aliases FROM notes WHERE type != 'proposal'")
      .all() as Array<{ path: string; title: string; aliases: string }>

    const byTitle = new Map<string, string>()
    const byAlias = new Map<string, string>()
    const bySlug = new Map<string, string>()
    const byPath = new Map<string, string>()

    for (const r of rows) {
      const titleKey = r.title.trim().toLowerCase()
      if (titleKey && !byTitle.has(titleKey)) byTitle.set(titleKey, r.path)

      let aliases: string[] = []
      try {
        aliases = JSON.parse(r.aliases)
      } catch {}
      for (const al of aliases) {
        const alKey = al.trim().toLowerCase()
        if (alKey && !byAlias.has(alKey)) byAlias.set(alKey, r.path)
      }

      const slugKey = basename(r.path, '.md').toLowerCase()
      if (slugKey && !bySlug.has(slugKey)) bySlug.set(slugKey, r.path)
      const strippedSlug = stripTimestampPrefix(slugKey).toLowerCase()
      if (strippedSlug && strippedSlug !== slugKey && !bySlug.has(strippedSlug)) {
        bySlug.set(strippedSlug, r.path)
      }

      const pathKey = r.path.toLowerCase()
      byPath.set(pathKey, r.path)
      byPath.set(pathKey.replace(/\.md$/, ''), r.path)
    }

    const allLinks = this.db
      .prepare('SELECT src_path, dst_raw FROM links')
      .all() as Array<{ src_path: string; dst_raw: string }>

    const updateStmt = this.db.prepare(
      'UPDATE links SET dst_path = ? WHERE src_path = ? AND dst_raw = ?',
    )

    for (const link of allLinks) {
      const key = link.dst_raw.trim().toLowerCase()
      const slugAttempt = slugifyVaultName(key)
      const resolved =
        byTitle.get(key) ??
        byAlias.get(key) ??
        bySlug.get(key) ??
        bySlug.get(slugAttempt) ??
        byPath.get(key) ??
        null
      updateStmt.run(resolved, link.src_path, link.dst_raw)
    }
  }

  private startWatcher(): void {
    if (this.watcher) return
    try {
      this.watcher = watch(this.vaultRoot, { recursive: true }, (_eventType, filename) => {
        if (!filename) return
        const norm = filename.replace(/\\/g, '/')
        if (norm.startsWith('.git/') || norm === '.git' || norm.includes('/.tmp-')) return
        if (!norm.endsWith('.md')) return
        if (this.watchDebounceTimer) clearTimeout(this.watchDebounceTimer)
        this.watchDebounceTimer = setTimeout(() => {
          void this.handleExternalFsChanges()
        }, 1500)
      })
    } catch {
      // fs.watch may not be available in all environments
    }
  }

  async handleExternalFsChanges(): Promise<void> {
    if (!this.db) return
    // Check if current disk files match expectedWriteShas from host writes
    const { changedPaths, deletedPaths } = this.syncVaultDiskToIndex(false)
    const externalPaths: string[] = []
    for (const p of [...changedPaths, ...deletedPaths]) {
      const abs = join(this.vaultRoot, p)
      if (existsSync(abs)) {
        try {
          const sha = computeSha1(readFileSync(abs, 'utf8'))
          if (this.expectedWriteShas.get(p) === sha) {
            continue
          }
          this.expectedWriteShas.set(p, sha)
        } catch {}
      } else if (!this.expectedWriteShas.has(p)) {
        // already deleted by host
        continue
      } else {
        this.expectedWriteShas.delete(p)
      }
      externalPaths.push(p)
    }

    if (externalPaths.length > 0) {
      await this.git
        .commitPaths({
          author: 'user',
          op: 'edited',
          paths: externalPaths,
        })
        .catch(() => {})
      this.onEvent?.('vault', { type: 'changed', paths: externalPaths, author: 'user' })
    }
  }

  /**
   * 3-Pass Search Algorithm (§4.3 & §5.2).
   */
  searchVault(opts: {
    query?: string
    folder?: VaultFolder | string
    limit?: number
    modelRole?: 'gemma4' | 'qwen4' | 'qwen3.6' | 'qwen3.8' | 'user'
  }): VaultSearchResult {
    const normalizedFolder = opts.folder ? normalizeVaultFolderName(opts.folder) : undefined
    if (!this.db) {
      return { query: opts.query ?? '', folder: normalizedFolder, hits: [] }
    }
    const limit = Math.max(1, Math.min(20, opts.limit ?? 6))
    const rawQuery = (opts.query ?? '').trim()
    const isBuilder = opts.modelRole === 'qwen3.8'
    const builderAllowedFolders = new Set<string>(['Atlas', 'Notes', 'Projects'])

    if (opts.folder && !normalizedFolder) {
      return { query: rawQuery, hits: [] }
    }
    if (normalizedFolder && isBuilder && !builderAllowedFolders.has(normalizedFolder)) {
      return { query: rawQuery, folder: normalizedFolder, hits: [] }
    }

    const filterRowAllowed = (rowFolder: string, rowType: string): boolean => {
      if (rowType === 'proposal') return false
      if (normalizedFolder && rowFolder !== normalizedFolder) return false
      if (isBuilder && !builderAllowedFolders.has(rowFolder)) return false
      return true
    }

    // Empty query + folder -> list newest notes in that folder (§5.2)
    if (!rawQuery) {
      const rows = this.db
        .prepare(
          `SELECT path, title, folder, type, tags, aliases, updated, author, trust
           FROM notes
           WHERE type != 'proposal'
           ORDER BY updated DESC`,
        )
        .all() as Array<Record<string, any>>

      const hits: VaultSearchHit[] = []
      for (const r of rows) {
        if (!filterRowAllowed(r.folder, r.type)) continue
        let bodyPreview = ''
        try {
          const parsed = parseNoteDocument(readFileSync(join(this.vaultRoot, r.path), 'utf8'), r.path)
          bodyPreview = parsed.body.replace(/\s+/g, ' ').slice(0, 160)
        } catch {}
        hits.push({
          path: r.path,
          title: r.title,
          folder: r.folder as VaultFolder,
          type: r.type as VaultNoteType,
          tags: JSON.parse(r.tags || '[]'),
          aliases: JSON.parse(r.aliases || '[]'),
          updated: r.updated,
          author: r.author || 'user',
          trust: (r.trust || 'user') as VaultTrustLevel,
          snippet: bodyPreview,
          score: 1,
        })
        if (hits.length >= limit) break
      }
      return { query: '', folder: normalizedFolder, hits }
    }

    // Check exact-title or exact-alias match (§5.2)
    let exactMatch: VaultSearchResult['exactMatch']
    const lowerQ = rawQuery.toLowerCase()
    const allNotes = this.db
      .prepare(
        `SELECT path, title, folder, type, tags, aliases, updated, author, trust
         FROM notes WHERE type != 'proposal'`,
      )
      .all() as Array<Record<string, any>>

    const noteByPath = new Map<string, Record<string, any>>()
    for (const n of allNotes) {
      noteByPath.set(n.path, n)
      if (!filterRowAllowed(n.folder, n.type)) continue
      const titleMatch = String(n.title).trim().toLowerCase() === lowerQ
      let aliasMatch = false
      try {
        const aliases: string[] = JSON.parse(n.aliases || '[]')
        aliasMatch = aliases.some((a) => a.trim().toLowerCase() === lowerQ)
      } catch {}
      if ((titleMatch || aliasMatch) && !exactMatch) {
        try {
          const parsed = parseNoteDocument(readFileSync(join(this.vaultRoot, n.path), 'utf8'), n.path)
          const maxExactChars = 10_000
          const truncated = parsed.body.length > maxExactChars
          exactMatch = {
            path: n.path,
            title: n.title,
            body: truncated ? parsed.body.slice(0, maxExactChars) : parsed.body,
            truncated,
          }
        } catch {}
      }
    }

    // Normalize query terms (§4.3)
    const sanitized = rawQuery
      .toLowerCase()
      .replace(/["*():^\-~+<>\\[\]{}|!@#$%&=?;,/]/g, ' ')
      .trim()
    const rawTerms = sanitized.split(/\s+/).filter(Boolean)
    const filteredTerms = rawTerms.filter((t) => !STOPWORDS.has(t))
    const terms = (filteredTerms.length > 0 ? filteredTerms : rawTerms).slice(0, 8)
    const hasNonAscii = /[^\x00-\x7f]/.test(rawQuery)

    const hitMap = new Map<string, { path: string; snippet: string; score: number }>()
    const nowMs = Date.now()
    const fourteenDaysMs = 14 * 24 * 60 * 60 * 1000

    const addCandidate = (path: string, snippet: string, rawRank: number) => {
      const meta = noteByPath.get(path)
      if (!meta || !filterRowAllowed(meta.folder, meta.type)) return
      const updatedMs = Date.parse(meta.updated || '') || 0
      const recencyBoost = updatedMs > 0 && nowMs - updatedMs <= fourteenDaysMs ? 1.15 : 1.0
      // FTS5 bm25() returns negative numbers where more negative = better match
      const baseScore = rawRank < 0 ? -rawRank : Math.max(0.1, rawRank)
      const score = baseScore * recencyBoost
      const prev = hitMap.get(path)
      if (!prev || score > prev.score) {
        hitMap.set(path, { path, snippet: snippet.replace(/\s+/g, ' ').trim(), score })
      }
    }

    if (exactMatch) {
      addCandidate(exactMatch.path, exactMatch.body.slice(0, 180), -1000)
    }

    if (this.ftsAvailable && terms.length > 0) {
      const asciiTerms = terms.filter((t) => /^[a-z0-9_]+$/i.test(t))
      if (asciiTerms.length > 0) {
        // Pass 1: AND with prefix match on last term
        const andExpr = asciiTerms
          .map((t, i) => (i === asciiTerms.length - 1 ? `"${t}"*` : `"${t}"`))
          .join(' ')
        try {
          const rows = this.db
            .prepare(
              `SELECT path,
                      snippet(notes_fts, 4, '', '', ' ... ', 24) AS snip,
                      bm25(notes_fts, 10.0, 8.0, 6.0, 4.0, 1.0) AS rank
               FROM notes_fts
               WHERE notes_fts MATCH ?
               ORDER BY rank
               LIMIT 30`,
            )
            .all(andExpr) as Array<{ path: string; snip: string; rank: number }>
          for (const r of rows) {
            addCandidate(r.path, r.snip || '', r.rank)
          }
        } catch {}

        // Pass 2: OR if Pass 1 returned < 3 hits
        if (hitMap.size < 3 && asciiTerms.length > 1) {
          const orExpr = asciiTerms.map((t) => `"${t}"*`).join(' OR ')
          try {
            const rows = this.db
              .prepare(
                `SELECT path,
                        snippet(notes_fts, 4, '', '', ' ... ', 24) AS snip,
                        bm25(notes_fts, 10.0, 8.0, 6.0, 4.0, 1.0) AS rank
                 FROM notes_fts
                 WHERE notes_fts MATCH ?
                 ORDER BY rank
                 LIMIT 30`,
              )
              .all(orExpr) as Array<{ path: string; snip: string; rank: number }>
            for (const r of rows) {
              addCandidate(r.path, r.snip || '', r.rank * 0.6)
            }
          } catch {}
        }
      }
    }

    // Pass 3: Trigram fallback when 0 results OR non-ASCII query
    if (this.trigramAvailable && (hitMap.size === 0 || hasNonAscii)) {
      const triTerms = terms.filter((t) => t.length >= 3)
      if (triTerms.length > 0) {
        const triExpr = triTerms.map((t) => `"${t.replace(/"/g, '')}"`).join(' OR ')
        try {
          const rows = this.db
            .prepare(
              `SELECT path,
                      snippet(notes_tri, 2, '', '', ' ... ', 24) AS snip,
                      bm25(notes_tri, 8.0, 6.0, 1.0) AS rank
               FROM notes_tri
               WHERE notes_tri MATCH ?
               ORDER BY rank
               LIMIT 30`,
            )
            .all(triExpr) as Array<{ path: string; snip: string; rank: number }>
          for (const r of rows) {
            addCandidate(r.path, r.snip || '', r.rank * 0.4)
          }
        } catch {}
      }
    }

    // Final safety net if FTS/trigram still has 0 hits (e.g. short 2-char term or degraded mode)
    if (hitMap.size === 0 && terms.length > 0) {
      for (const n of allNotes) {
        if (!filterRowAllowed(n.folder, n.type)) continue
        try {
          const parsed = parseNoteDocument(readFileSync(join(this.vaultRoot, n.path), 'utf8'), n.path)
          const hay = `${n.title} ${tokenizeVaultFilename(n.path)} ${n.tags} ${n.aliases} ${parsed.body}`.toLowerCase()
          if (terms.some((t) => hay.includes(t))) {
            addCandidate(n.path, parsed.body.slice(0, 160), 0.2)
          }
        } catch {}
      }
    }

    const sorted = Array.from(hitMap.values())
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)

    const hits: VaultSearchHit[] = sorted.map((c) => {
      const meta = noteByPath.get(c.path)!
      return {
        path: c.path,
        title: meta.title,
        folder: meta.folder as VaultFolder,
        type: meta.type as VaultNoteType,
        tags: JSON.parse(meta.tags || '[]'),
        aliases: JSON.parse(meta.aliases || '[]'),
        updated: meta.updated,
        author: meta.author || 'user',
        trust: (meta.trust || 'user') as VaultTrustLevel,
        snippet: c.snippet,
        score: c.score,
      }
    })

    return {
      query: rawQuery,
      folder: normalizedFolder,
      hits,
      exactMatch,
      ftsDegraded: !this.ftsAvailable || !this.trigramAvailable,
    }
  }

  /**
   * Resolves a path or note title to an existing vault note and returns its detail (or a specific section).
   */
  readNote(opts: {
    pathOrTitle: string
    section?: string
  }): {
    note: VaultNoteDetail
    sectionBody?: string
    sectionHeadings: string[]
    truncated: boolean
  } {
    if (!this.db) {
      throw new Error('Vault index is not initialized')
    }
    const target = opts.pathOrTitle.trim()
    if (!target) {
      throw new Error('path is required')
    }

    let relPath: string | null = null
    const aliasedTarget = normalizeVaultPathAlias(target)
    if (aliasedTarget.endsWith('.md') || aliasedTarget.includes('/')) {
      try {
        const validated = validateVaultRelativePath(
          this.vaultRoot,
          aliasedTarget.endsWith('.md') ? aliasedTarget : `${aliasedTarget}.md`,
        )
        if (existsSync(validated.absPath)) {
          relPath = validated.relPath
        }
      } catch {
        // Fall through to title / alias / slug lookup
      }
    }

    if (!relPath) {
      const lower = target.toLowerCase()
      const slugLower = slugifyVaultName(stripTimestampPrefix(target.replace(/\.md$/i, '')))
      const rows = this.db
        .prepare('SELECT path, title, aliases FROM notes')
        .all() as Array<{ path: string; title: string; aliases: string }>
      for (const r of rows) {
        const baseLower = basename(r.path, '.md').toLowerCase()
        const strippedBase = stripTimestampPrefix(baseLower).toLowerCase()
        if (
          r.title.trim().toLowerCase() === lower ||
          r.path.toLowerCase() === lower ||
          baseLower === lower ||
          (slugLower && strippedBase === slugLower)
        ) {
          relPath = r.path
          break
        }
        try {
          const aliases: string[] = JSON.parse(r.aliases || '[]')
          if (aliases.some((a) => a.trim().toLowerCase() === lower)) {
            relPath = r.path
            break
          }
        } catch {}
      }
    }

    if (!relPath) {
      throw new Error(`Note not found: "${target}"`)
    }

    const validated = validateVaultRelativePath(this.vaultRoot, relPath)
    if (!existsSync(validated.absPath)) {
      throw new Error(`Note file does not exist: "${relPath}"`)
    }

    const st = statSync(validated.absPath)
    const rawText = readFileSync(validated.absPath, 'utf8')
    const parsed = parseNoteDocument(rawText, relPath)

    const linkRows = this.db
      .prepare(
        `SELECT l.dst_raw, l.dst_path, n.title
         FROM links l
         LEFT JOIN notes n ON n.path = l.dst_path
         WHERE l.src_path = ?`,
      )
      .all(relPath) as Array<{ dst_raw: string; dst_path: string | null; title: string | null }>

    const backlinkRows = this.db
      .prepare(
        `SELECT DISTINCT l.src_path AS path, n.title, n.folder
         FROM links l
         JOIN notes n ON n.path = l.src_path
         WHERE l.dst_path = ?`,
      )
      .all(relPath) as Array<{ path: string; title: string; folder: VaultFolder }>

    const sectionHeadings: string[] = []
    for (const line of parsed.body.split('\n')) {
      const m = /^(#{1,4})\s+(.+?)\s*$/.exec(line)
      if (m) sectionHeadings.push(m[2].trim())
    }

    let sectionBody: string | undefined
    if (opts.section && opts.section.trim()) {
      const want = opts.section.replace(/^#+\s*/, '').trim().toLowerCase()
      const lines = parsed.body.split('\n')
      let startIdx = -1
      let level = 2
      for (let i = 0; i < lines.length; i++) {
        const m = /^(#{1,6})\s+(.+?)\s*$/.exec(lines[i])
        if (m && m[2].trim().toLowerCase() === want) {
          startIdx = i
          level = m[1].length
          break
        }
      }
      if (startIdx < 0) {
        throw new Error(
          `Section "${opts.section}" not found in ${relPath}. Available headings: ${sectionHeadings.join(', ') || 'none'}`,
        )
      }
      let endIdx = lines.length
      for (let i = startIdx + 1; i < lines.length; i++) {
        const m = /^(#{1,6})\s+/.exec(lines[i])
        if (m && m[1].length <= level) {
          endIdx = i
          break
        }
      }
      sectionBody = lines.slice(startIdx, endIdx).join('\n').trim()
    }

    const maxChars = 16_000 // ~4,000 tokens (§5.2)
    const activeText = sectionBody ?? parsed.body
    const truncated = activeText.length > maxChars
    const clampedBody = truncated ? activeText.slice(0, maxChars) : activeText

    const note: VaultNoteDetail = {
      path: relPath,
      id: parsed.frontmatter.id,
      title: parsed.frontmatter.title,
      folder: validated.folder,
      type: parsed.frontmatter.type,
      tags: parsed.frontmatter.tags,
      aliases: parsed.frontmatter.aliases,
      author: parsed.frontmatter.author,
      trust: parsed.frontmatter.trust,
      created: parsed.frontmatter.created,
      updated: parsed.frontmatter.updated,
      workspace: parsed.frontmatter.workspace,
      mtimeMs: Math.floor(st.mtimeMs),
      size: st.size,
      sha1: computeSha1(rawText),
      wordCount: parsed.body.trim() ? parsed.body.trim().split(/\s+/).length : 0,
      body: sectionBody === undefined ? clampedBody : parsed.body,
      links: linkRows.map((l) => ({
        raw: l.dst_raw,
        resolvedPath: l.dst_path,
        title: l.title ?? l.dst_raw,
      })),
      backlinks: backlinkRows,
    }

    return {
      note,
      sectionBody: sectionBody !== undefined ? clampedBody : undefined,
      sectionHeadings,
      truncated,
    }
  }

  /**
   * Computes up to 5 existing note titles/aliases (>= 3 chars) that appear as whole words
   * in `content` and are not already linked via `[[...]]` (§5.2).
   */
  suggestUnlinkedNotes(content: string, excludePath?: string): string[] {
    if (!this.db) return []
    const alreadyLinked = new Set(extractWikiLinks(content).map((s) => s.toLowerCase()))
    const rows = this.db
      .prepare("SELECT path, title, aliases FROM notes WHERE type != 'proposal'")
      .all() as Array<{ path: string; title: string; aliases: string }>

    const suggestions: string[] = []
    for (const r of rows) {
      if (r.path === excludePath) continue
      const candidates = [r.title]
      try {
        const al: string[] = JSON.parse(r.aliases || '[]')
        candidates.push(...al)
      } catch {}
      const titleLower = r.title.trim().toLowerCase()
      if (alreadyLinked.has(titleLower)) continue

      for (const cand of candidates) {
        const clean = cand.trim()
        if (clean.length < 3) continue
        if (alreadyLinked.has(clean.toLowerCase())) continue
        const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        const wordRe = new RegExp(`\\b${escaped}\\b`, 'i')
        if (wordRe.test(content)) {
          suggestions.push(r.title)
          break
        }
      }
      if (suggestions.length >= 5) break
    }
    return suggestions
  }

  /**
   * Executes a validated, permission-checked, git-versioned vault write (§5.2, §5.3, §5.4, §11).
   */
  async writeNote(opts: {
    path: string
    mode: VaultWriteMode
    content: string
    section?: string
    tags?: string[]
    aliases?: string[]
    author: string
    sessionId?: string
    trust?: VaultTrustLevel
    workspace?: string
    turnKey?: string
    allowUserOverwrite?: boolean
    skipCommit?: boolean
    preserveExactFilename?: boolean
    now?: Date
  }): Promise<{
    savedPath: string
    mode: VaultWriteMode | 'propose'
    commitHash: string | null
    isProposal: boolean
    proposalId?: string
    duplicateSkipped?: boolean
    suggestedLinks: string[]
  }> {
    this.checkAndIncrementTurnWriteCount(opts.turnKey)

    if (typeof opts.content !== 'string' || !opts.content.trim()) {
      throw new Error('content cannot be empty')
    }
    const contentBytes = Buffer.byteLength(opts.content, 'utf8')
    if (opts.author !== 'user' && contentBytes > MAX_TOOL_WRITE_BYTES) {
      throw new Error(`Tool write payload exceeds 32 KB limit (${contentBytes} bytes)`)
    }
    if (contentBytes > MAX_NOTE_BYTES) {
      throw new Error(`Note content exceeds 256 KB limit (${contentBytes} bytes)`)
    }

    const secretLabel = detectSecretInContent(opts.content)
    if (secretLabel) {
      throw new Error(
        `Refusing to save secret or credential to vault (detected ${secretLabel}). Never store passwords, keys, or tokens in the vault.`,
      )
    }

    let validated = validateVaultRelativePath(this.vaultRoot, opts.path)
    const perm = checkVaultWritePermission({
      author: opts.author,
      folder: validated.folder,
      mode: opts.mode,
      relPath: validated.relPath,
    })

    if (!perm.allowed) {
      throw new Error(perm.reason ?? 'Write not permitted')
    }

    const isFixedSpecialFile =
      validated.folder === 'Core' ||
      validated.folder === 'Daily' ||
      (validated.folder === 'Projects' && basename(validated.relPath) === 'STATUS.md')

    // Reject generic basenames on mode === 'create' for non-user authors
    if (
      opts.mode === 'create' &&
      !isFixedSpecialFile &&
      opts.author.toLowerCase() !== 'user' &&
      isGenericVaultFilename(validated.relPath)
    ) {
      throw new Error(
        `Generic filename "${validated.relPath}" is not allowed. Give it a brief specific topic name (e.g. "Notes/2026-12-07_12-00_topic-slug.md") so the search engine can find it.`,
      )
    }

    const nowDate = opts.now ?? new Date()

    // Deterministically stamp YYYY-MM-DD_HH-MM_<brief-topic>.md on create in Notes/ and Projects/<slug>/ (non-STATUS.md)
    if (
      opts.mode === 'create' &&
      !opts.preserveExactFilename &&
      isTimestampedVaultTarget(validated.folder, validated.relPath)
    ) {
      const stampedRel = applyTimestampedCreatePath(validated.relPath, nowDate)
      validated = validateVaultRelativePath(this.vaultRoot, stampedRel)
    }

    // Intercept non-user writes to profile/ and turn them into proposals (kept for legacy compatibility)
    if (perm.isProposal) {
      const prop = await this.createProfileProposal({
        author: opts.author,
        sessionId: opts.sessionId,
        rawContent: opts.content,
        section: opts.section,
        mode: opts.mode,
        skipCommit: opts.skipCommit,
      })
      return {
        savedPath: prop.path,
        mode: 'propose',
        commitHash: prop.commitHash,
        isProposal: true,
        proposalId: prop.id,
        suggestedLinks: [],
      }
    }

    const stripped = stripModelSuppliedFrontmatter(opts.content)
    const nowIso = formatLocalIsoTimestamp(nowDate)
    const fileExists = existsSync(validated.absPath)

    if (opts.mode === 'create' && fileExists && !opts.allowUserOverwrite) {
      throw new Error(
        `Note "${validated.relPath}" already exists. Use mode="append" or mode="replace_section" instead of overwriting.`,
      )
    }

    let frontmatter: VaultNoteFrontmatter
    let nextBody: string

    if (!fileExists) {
      if (opts.mode === 'replace_section') {
        throw new Error(`Cannot replace_section on non-existent note "${validated.relPath}"`)
      }
      let initialBody = stripped.body
      if (validated.folder === 'Daily') {
        const dayHeading = `# ${basename(validated.relPath, '.md')}`
        const hhmm = nowIso.slice(11, 16)
        initialBody = `${dayHeading}\n\n### ${hhmm} (${opts.author})\n${stripped.body}`
      } else if (!/^\s*#\s+/m.test(initialBody)) {
        const title = deriveTitleFromBodyOrPath(initialBody, validated.relPath)
        initialBody = `# ${title}\n\n${initialBody}`
      }
      const inlineTags = extractInlineBodyTags(initialBody)
      const mergedTags = Array.from(new Set([...(opts.tags ?? []), ...stripped.extraTags, ...inlineTags]))
      frontmatter = {
        id: randomUUID(),
        title: deriveTitleFromBodyOrPath(initialBody, validated.relPath),
        type: deriveNoteType(validated.relPath),
        tags: mergedTags,
        aliases: opts.aliases ?? [],
        created: nowIso,
        updated: nowIso,
        author: opts.author,
        source_session: opts.sessionId,
        trust: opts.trust ?? (opts.author === 'user' ? 'user' : 'model'),
        workspace: opts.workspace,
      }
      nextBody = initialBody
    } else {
      const existingRaw = readFileSync(validated.absPath, 'utf8')
      const existingParsed = parseNoteDocument(existingRaw, validated.relPath, nowIso)
      frontmatter = {
        ...existingParsed.frontmatter,
        updated: nowIso,
        author: opts.author,
        source_session: opts.sessionId ?? existingParsed.frontmatter.source_session,
        tags: Array.from(
          new Set([
            ...existingParsed.frontmatter.tags,
            ...(opts.tags ?? []),
            ...stripped.extraTags,
            ...extractInlineBodyTags(stripped.body),
          ]),
        ),
        aliases: opts.aliases ?? existingParsed.frontmatter.aliases,
        trust:
          opts.trust === 'external' || existingParsed.frontmatter.trust === 'external'
            ? 'external'
            : opts.author === 'user'
              ? 'user'
              : existingParsed.frontmatter.trust,
        workspace: opts.workspace ?? existingParsed.frontmatter.workspace,
      }

      if (opts.mode === 'create' && opts.allowUserOverwrite) {
        nextBody = stripped.body
        frontmatter.title = deriveTitleFromBodyOrPath(nextBody, validated.relPath)
      } else if (opts.mode === 'append') {
        let chunkToAppend = stripped.body
        if (validated.folder === 'Daily') {
          const hhmm = nowIso.slice(11, 16)
          chunkToAppend = `### ${hhmm} (${opts.author})\n${stripped.body}`
        }
        const existingTrimmed = existingParsed.body.trim()
        const normExisting = existingTrimmed.replace(/\s+/g, ' ').toLowerCase()
        const normIncoming = stripped.body.trim().replace(/\s+/g, ' ').toLowerCase()
        if (
          validated.folder !== 'Daily' &&
          normIncoming.length >= 12 &&
          normExisting.includes(normIncoming)
        ) {
          return {
            savedPath: validated.relPath,
            mode: 'append',
            commitHash: null,
            isProposal: false,
            duplicateSkipped: true,
            suggestedLinks: [],
          }
        }
        const joiner =
          validated.relPath === CORE_PROFILE_PATH &&
          existingTrimmed.split('\n').pop()?.trim().startsWith('- ') &&
          chunkToAppend.trim().startsWith('- ')
            ? '\n'
            : '\n\n'
        nextBody = `${existingTrimmed}${joiner}${chunkToAppend}`
      } else {
        // replace_section
        if (!opts.section || !opts.section.trim()) {
          throw new Error('section heading is required when mode="replace_section"')
        }
        const isStatusNote = basename(validated.relPath) === 'STATUS.md'
        const replaced = replaceMarkdownSection(
          existingParsed.body,
          opts.section,
          stripped.body,
          isStatusNote,
        )
        if (!replaced.ok) {
          throw new Error(replaced.error ?? 'Failed to replace section')
        }
        nextBody = replaced.body
      }
    }

    if (validated.relPath === CORE_PROFILE_PATH) {
      const nextTokens = estimateCoreProfileTokens(nextBody)
      if (nextTokens > CAG_MAX_TOKENS) {
        throw new Error(
          `Core Profile (${CORE_PROFILE_PATH}) exceeds the ${CAG_MAX_TOKENS}-token budget (${nextTokens} tokens). Trim or condense lines before saving.`,
        )
      }
    }

    const serialized = serializeNoteDocument(frontmatter, nextBody)
    const totalBytes = Buffer.byteLength(serialized, 'utf8')
    if (totalBytes > MAX_NOTE_BYTES) {
      throw new Error(`Resulting note exceeds 256 KB maximum size (${totalBytes} bytes)`)
    }

    const sha1 = computeSha1(serialized)
    this.expectedWriteShas.set(validated.relPath, sha1)
    atomicWriteFileSync(validated.absPath, serialized)
    const st = statSync(validated.absPath)
    this.indexSingleNote(validated.relPath, serialized, Math.floor(st.mtimeMs), st.size, sha1, true)

    let commitHash: string | null = null
    if (!opts.skipCommit) {
      const commitOp: VaultCommitOp =
        opts.author === 'user' && fileExists && opts.allowUserOverwrite ? 'edited' : opts.mode
      const commitRes = await this.git.commitPaths({
        author: opts.author,
        op: commitOp,
        paths: [validated.relPath],
        sessionId: opts.sessionId,
      })
      commitHash = commitRes.hash
      this.onEvent?.('vault', {
        type: 'changed',
        paths: [validated.relPath],
        author: opts.author,
      })
    }

    const suggestedLinks = this.suggestUnlinkedNotes(stripped.body, validated.relPath)
    return {
      savedPath: validated.relPath,
      mode: opts.mode,
      commitHash,
      isProposal: false,
      suggestedLinks,
    }
  }

  /**
   * Creates a pending proposal in `Core/proposals/<id>.md`.
   */
  async createProfileProposal(opts: {
    author: string
    sessionId?: string
    rawContent: string
    section?: string
    mode?: VaultWriteMode
    op?: 'add' | 'replace' | 'remove'
    replacesLine?: string | null
    reason?: string
    skipCommit?: boolean
  }): Promise<{ id: string; path: string; commitHash: string | null }> {
    const id = randomUUID().slice(0, 8)
    const relPath = `Core/proposals/${id}.md`
    const validated = validateVaultRelativePath(this.vaultRoot, relPath)
    const nowIso = formatLocalIsoTimestamp()

    const stripped = stripModelSuppliedFrontmatter(opts.rawContent)
    const lines = stripped.body
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !l.startsWith('#'))
    const rawLine = lines[0] ?? stripped.body.trim()
    const proposedLine = rawLine.startsWith('- ') ? rawLine : `- ${rawLine}`
    const op: 'add' | 'replace' | 'remove' =
      opts.op ?? (opts.mode === 'replace_section' ? 'replace' : 'add')
    const replacesLine = opts.replacesLine ?? (opts.section ? `- ${opts.section}` : undefined)
    const reason = opts.reason ?? `Proposed by ${opts.author} during session ${opts.sessionId?.slice(0, 8) || 'chat'}.`

    const shortTitle = proposedLine.replace(/^-\s*/, '').slice(0, 60)
    const bodyParts = [
      `# Proposal: ${shortTitle}`,
      `## Proposed line`,
      proposedLine,
    ]
    if (replacesLine) {
      bodyParts.push(`## Replaces`, replacesLine.startsWith('- ') ? replacesLine : `- ${replacesLine}`)
    }
    bodyParts.push(`## Reason`, reason)

    const frontmatter: VaultNoteFrontmatter = {
      id,
      title: `Proposal: ${shortTitle}`,
      type: 'proposal',
      target: CORE_PROFILE_PATH,
      op,
      tags: ['proposal'],
      aliases: [],
      created: nowIso,
      updated: nowIso,
      author: opts.author,
      source_session: opts.sessionId,
      trust: 'model',
    }

    const serialized = serializeNoteDocument(frontmatter, bodyParts.join('\n\n'))
    const sha1 = computeSha1(serialized)
    this.expectedWriteShas.set(relPath, sha1)
    atomicWriteFileSync(validated.absPath, serialized)
    const st = statSync(validated.absPath)
    this.indexSingleNote(relPath, serialized, Math.floor(st.mtimeMs), st.size, sha1, false)

    let commitHash: string | null = null
    if (!opts.skipCommit) {
      const commitRes = await this.git.commitPaths({
        author: opts.author,
        op: 'propose',
        paths: [relPath],
        sessionId: opts.sessionId,
      })
      commitHash = commitRes.hash
    }
    this.onEvent?.('proposal', { type: 'created', id })
    return { id, path: relPath, commitHash }
  }

  listProposals(): VaultProposalItem[] {
    const dir = join(this.vaultRoot, 'Core', 'proposals')
    if (!existsSync(dir)) return []
    const files = readdirSync(dir).filter((f) => f.endsWith('.md')).sort()
    const items: VaultProposalItem[] = []

    for (const file of files) {
      const relPath = `Core/proposals/${file}`
      const absPath = join(dir, file)
      try {
        const raw = readFileSync(absPath, 'utf8')
        const parsed = parseNoteDocument(raw, relPath)
        const extractSection = (heading: string): string => {
          const re = new RegExp(`^##\\s+${heading}\\s*\\n([\\s\\S]*?)(?=^##\\s+|$)`, 'im')
          const m = re.exec(parsed.body)
          return m ? m[1].trim() : ''
        }
        items.push({
          id: parsed.frontmatter.id || basename(file, '.md'),
          path: relPath,
          target: parsed.frontmatter.target || CORE_PROFILE_PATH,
          op: parsed.frontmatter.op || 'add',
          author: parsed.frontmatter.author,
          sourceSession: parsed.frontmatter.source_session,
          created: parsed.frontmatter.created,
          title: parsed.frontmatter.title,
          proposedLine: extractSection('Proposed line'),
          replacesLine: extractSection('Replaces') || undefined,
          reason: extractSection('Reason'),
        })
      } catch {}
    }

    return items.sort((a, b) => b.created.localeCompare(a.created))
  }

  async approveProposal(
    id: string,
    editedLine?: string,
  ): Promise<{ ok: boolean; tokens: number; commitHash: string | null; error?: string }> {
    const proposals = this.listProposals()
    const prop = proposals.find((p) => p.id === id || basename(p.path, '.md') === id)
    if (!prop) {
      return { ok: false, tokens: 0, commitHash: null, error: `Proposal "${id}" not found` }
    }

    const coreValidated = validateVaultRelativePath(this.vaultRoot, CORE_PROFILE_PATH)
    const coreRaw = existsSync(coreValidated.absPath)
      ? readFileSync(coreValidated.absPath, 'utf8')
      : serializeNoteDocument(
          {
            id: randomUUID(),
            title: 'Shogun',
            type: 'profile',
            tags: ['core', 'profile'],
            aliases: ['Core Profile', 'Shogun Profile'],
            created: formatLocalIsoTimestamp(),
            updated: formatLocalIsoTimestamp(),
            author: 'user',
            trust: 'user',
          },
          SEED_CORE_PROFILE_BODY,
        )
    const coreParsed = parseNoteDocument(coreRaw, CORE_PROFILE_PATH)
    const rawLineToUse = (editedLine ?? prop.proposedLine).trim()
    const cleanLine = rawLineToUse.startsWith('- ') ? rawLineToUse : `- ${rawLineToUse}`

    let bodyLines = coreParsed.body.split('\n')
    if (prop.op === 'remove' && prop.replacesLine) {
      const targetText = prop.replacesLine.replace(/^-\s*/, '').trim().toLowerCase()
      bodyLines = bodyLines.filter((l) => !l.toLowerCase().includes(targetText))
    } else if (prop.op === 'replace' && prop.replacesLine) {
      const targetText = prop.replacesLine.replace(/^-\s*/, '').trim().toLowerCase()
      let replaced = false
      bodyLines = bodyLines.map((l) => {
        if (!replaced && l.toLowerCase().includes(targetText)) {
          replaced = true
          return cleanLine
        }
        return l
      })
      if (!replaced) bodyLines.push(cleanLine)
    } else {
      if (!bodyLines.some((l) => l.trim().toLowerCase() === cleanLine.toLowerCase())) {
        bodyLines.push(cleanLine)
      }
    }

    const nextBody = bodyLines.join('\n').trim()
    const nextTokens = estimateCoreProfileTokens(nextBody)
    if (nextTokens > CAG_MAX_TOKENS) {
      return {
        ok: false,
        tokens: nextTokens,
        commitHash: null,
        error: `Approving this proposal would exceed the ${CAG_MAX_TOKENS}-token Core Profile budget (${nextTokens} tokens). Trim the profile or edit the line first.`,
      }
    }

    const nowIso = formatLocalIsoTimestamp()
    const updatedMeta: VaultNoteFrontmatter = {
      ...coreParsed.frontmatter,
      updated: nowIso,
      author: 'user',
      trust: 'user',
    }
    const serialized = serializeNoteDocument(updatedMeta, nextBody)
    const sha1 = computeSha1(serialized)
    this.expectedWriteShas.set(CORE_PROFILE_PATH, sha1)
    atomicWriteFileSync(coreValidated.absPath, serialized)
    const st = statSync(coreValidated.absPath)
    this.indexSingleNote(CORE_PROFILE_PATH, serialized, Math.floor(st.mtimeMs), st.size, sha1, false)

    // Remove proposal file
    const propValidated = validateVaultRelativePath(this.vaultRoot, prop.path)
    this.expectedWriteShas.delete(prop.path)
    if (existsSync(propValidated.absPath)) {
      unlinkSync(propValidated.absPath)
    }
    this.removeNoteFromIndex(prop.path)
    this.resolveAllWikiLinks()

    const commitRes = await this.git.commitPaths({
      author: 'user',
      op: 'approved',
      paths: [CORE_PROFILE_PATH, prop.path],
      subjectTarget: `proposal ${prop.id} (${CORE_PROFILE_PATH})`,
    })

    this.onEvent?.('proposal', { type: 'resolved', id: prop.id })
    this.onEvent?.('vault', { type: 'changed', paths: [CORE_PROFILE_PATH], author: 'user' })

    return { ok: true, tokens: nextTokens, commitHash: commitRes.hash }
  }

  async rejectProposal(id: string): Promise<{ ok: boolean; commitHash: string | null; error?: string }> {
    const proposals = this.listProposals()
    const prop = proposals.find((p) => p.id === id || basename(p.path, '.md') === id)
    if (!prop) {
      return { ok: false, commitHash: null, error: `Proposal "${id}" not found` }
    }
    const propValidated = validateVaultRelativePath(this.vaultRoot, prop.path)
    this.expectedWriteShas.delete(prop.path)
    if (existsSync(propValidated.absPath)) {
      unlinkSync(propValidated.absPath)
    }
    this.removeNoteFromIndex(prop.path)

    const commitRes = await this.git.commitPaths({
      author: 'user',
      op: 'rejected',
      paths: [prop.path],
      subjectTarget: `proposal ${prop.id}`,
    })
    this.onEvent?.('proposal', { type: 'resolved', id: prop.id })
    return { ok: true, commitHash: commitRes.hash }
  }

  getCoreProfile(): { path: string; body: string; tokens: number; maxTokens: number; updated: string } {
    const coreValidated = validateVaultRelativePath(this.vaultRoot, CORE_PROFILE_PATH)
    if (!existsSync(coreValidated.absPath)) {
      return {
        path: CORE_PROFILE_PATH,
        body: SEED_CORE_PROFILE_BODY.trim(),
        tokens: estimateCoreProfileTokens(SEED_CORE_PROFILE_BODY),
        maxTokens: CAG_MAX_TOKENS,
        updated: formatLocalIsoTimestamp(),
      }
    }
    const raw = readFileSync(coreValidated.absPath, 'utf8')
    const parsed = parseNoteDocument(raw, CORE_PROFILE_PATH)
    return {
      path: CORE_PROFILE_PATH,
      body: parsed.body,
      tokens: estimateCoreProfileTokens(parsed.body),
      maxTokens: CAG_MAX_TOKENS,
      updated: parsed.frontmatter.updated,
    }
  }

  async saveCoreProfile(body: string): Promise<{
    ok: boolean
    tokens: number
    commitHash: string | null
    error?: string
  }> {
    const normalized = body.replace(/\r\n/g, '\n').trim()
    const withH1 = /^\s*#\s+/m.test(normalized) ? normalized : `# Shogun\n${normalized}`
    const tokens = estimateCoreProfileTokens(withH1)
    if (tokens > CAG_MAX_TOKENS) {
      return {
        ok: false,
        tokens,
        commitHash: null,
        error: `Core Profile exceeds the ${CAG_MAX_TOKENS}-token budget (${tokens} tokens).`,
      }
    }
    const res = await this.writeNote({
      path: CORE_PROFILE_PATH,
      mode: 'create',
      content: withH1,
      author: 'user',
      allowUserOverwrite: true,
    })
    return { ok: true, tokens, commitHash: res.commitHash }
  }

  /**
   * Builds a compact Tier-1 Vault Index listing `Core/Home.md`, all `Atlas/` hubs & manuals
   * first, followed by the most recently updated `Notes/` entries — capped cleanly at
   * `maxTokens` (default 240 tokens).
   */
  buildLibraryToc(maxTokens = LIBRARY_TOC_MAX_TOKENS): {
    text: string
    count: number
    totalEligible: number
    tokens: number
  } {
    if (!this.db) {
      return { text: '', count: 0, totalEligible: 0, tokens: 0 }
    }
    const rows = this.db
      .prepare(
        `SELECT path, title, folder
         FROM notes
         WHERE type != 'proposal'
           AND (path = ? OR folder IN ('Atlas', 'Notes'))
         ORDER BY
           CASE
             WHEN path = ? THEN 0
             WHEN folder = 'Atlas' THEN 1
             ELSE 2
           END ASC,
           updated DESC`,
      )
      .all(HOME_MOC_PATH, HOME_MOC_PATH) as Array<{ path: string; title: string; folder: string }>

    const totalEligible = rows.length
    if (totalEligible === 0) {
      return { text: '', count: 0, totalEligible: 0, tokens: 0 }
    }

    const header = '## Vault Index (Core/Home, Atlas hubs & recent Notes — use vault_search / vault_read)'
    const lines: string[] = [header]
    let included = 0

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i]
      const cleanTitle = (r.title || basename(r.path, '.md')).replace(/\s+/g, ' ').trim()
      const line = `- ${r.path}: ${cleanTitle}`
      const remainingAfter = totalEligible - (included + 1)
      const suffixIfMore =
        remainingAfter > 0 ? `\n- ... (+${remainingAfter} more; use vault_search)` : ''
      const candidate = `${lines.join('\n')}\n${line}${suffixIfMore}`
      if (estimateTokenCount(candidate) > maxTokens) {
        break
      }
      lines.push(line)
      included += 1
    }

    const remaining = totalEligible - included
    if (remaining > 0) {
      lines.push(`- ... (+${remaining} more; use vault_search)`)
    }

    const text = lines.join('\n')
    return {
      text,
      count: included,
      totalEligible,
      tokens: estimateTokenCount(text),
    }
  }

  /**
   * Formats the Zone-A CAG block (`Core/Shogun.md` + Vault Index) and freezes it per session
   * on disk so Turn 2..N system prompt bytes remain 100% identical (~99% KV cache hit).
   */
  getOrFreezeSessionCagBlock(sessionId: string | undefined | null): string {
    const buildBlockFromCore = (): string => {
      const parts: string[] = []
      const core = this.getCoreProfile()
      const withoutH1 = stripLeadingH1(core.body)
      if (withoutH1) {
        parts.push(`## Core Profile — Shogun (pinned, ${CORE_PROFILE_PATH})\n${withoutH1}`)
      }
      const toc = this.buildLibraryToc()
      if (toc.text) {
        parts.push(toc.text)
      }
      return parts.join('\n\n')
    }

    if (!sessionId || !/^[A-Za-z0-9_-]{4,128}$/.test(sessionId)) {
      return buildBlockFromCore()
    }

    mkdirSync(this.cagSnapshotsDir, { recursive: true })
    const snapFile = join(this.cagSnapshotsDir, `${sessionId}.txt`)
    if (existsSync(snapFile)) {
      try {
        return readFileSync(snapFile, 'utf8')
      } catch {}
    }

    const block = buildBlockFromCore()
    try {
      atomicWriteFileSync(snapFile, block)
    } catch {}
    return block
  }

  /**
   * Loads `<workspace>/AGENTS.md` (fallback `<workspace>/CLAUDE.md`), caps at `AGENTS_MD_MAX_TOKENS`,
   * and freezes it per session at `cag-snapshots/<sessionId>.agents.txt` for KV cache stability.
   */
  getOrFreezeSessionAgentsBlock(
    sessionId: string | undefined | null,
    workspaceCwd: string | undefined | null,
  ): string {
    const cwd = workspaceCwd?.trim()
    if (!cwd) return ''

    const buildAgentsBlock = (): string => {
      const candidates = ['AGENTS.md', 'CLAUDE.md'] as const
      let fileName: string | null = null
      let rawText = ''
      for (const name of candidates) {
        const full = join(cwd, name)
        try {
          if (existsSync(full) && statSync(full).isFile()) {
            rawText = readFileSync(full, 'utf8').replace(/\r\n/g, '\n').trim()
            if (rawText) {
              fileName = name
              break
            }
          }
        } catch {}
      }
      if (!fileName || !rawText) return ''

      let body = rawText
      if (estimateTokenCount(body) > AGENTS_MD_MAX_TOKENS) {
        const maxChars = Math.floor(AGENTS_MD_MAX_TOKENS * 3.45)
        let cut = body.slice(0, maxChars)
        const lastNl = cut.lastIndexOf('\n')
        if (lastNl > maxChars * 0.65) {
          cut = cut.slice(0, lastNl)
        }
        body = `${cut.trimEnd()}\n\n[Truncated at ~2,000 tokens; use read on ${fileName} for the full file.]`
      }
      return `## Workspace Rules (${fileName}, frozen for this session)\n${body}`
    }

    if (!sessionId || !/^[A-Za-z0-9_-]{4,128}$/.test(sessionId)) {
      return buildAgentsBlock()
    }

    mkdirSync(this.cagSnapshotsDir, { recursive: true })
    const snapFile = join(this.cagSnapshotsDir, `${sessionId}.agents.txt`)
    if (existsSync(snapFile)) {
      try {
        return readFileSync(snapFile, 'utf8')
      } catch {}
    }

    const block = buildAgentsBlock()
    try {
      atomicWriteFileSync(snapFile, block)
    } catch {}
    return block
  }

  deleteSessionCagSnapshot(sessionId: string): void {
    if (!sessionId || !/^[A-Za-z0-9_-]{4,128}$/.test(sessionId)) return
    for (const suffix of ['.txt', '.agents.txt']) {
      const snapFile = join(this.cagSnapshotsDir, `${sessionId}${suffix}`)
      if (existsSync(snapFile)) {
        try {
          unlinkSync(snapFile)
        } catch {}
      }
    }
  }

  private gcOldCagSnapshots(): void {
    if (!existsSync(this.cagSnapshotsDir)) return
    const cutoff = Date.now() - 60 * 24 * 60 * 60 * 1000
    try {
      for (const name of readdirSync(this.cagSnapshotsDir)) {
        if (!name.endsWith('.txt')) continue
        const abs = join(this.cagSnapshotsDir, name)
        try {
          if (statSync(abs).mtimeMs < cutoff) {
            unlinkSync(abs)
          }
        } catch {}
      }
    } catch {}
  }

  /**
   * User delete note (UI only; models never call this).
   */
  async deleteNoteByUser(relPath: string): Promise<{ ok: boolean; commitHash: string | null }> {
    const validated = validateVaultRelativePath(this.vaultRoot, relPath)
    if (validated.relPath === CORE_PROFILE_PATH || validated.relPath === HOME_MOC_PATH) {
      throw new Error(`Cannot delete ${validated.relPath}`)
    }
    if (!existsSync(validated.absPath)) {
      throw new Error(`Note "${validated.relPath}" does not exist`)
    }
    this.expectedWriteShas.delete(validated.relPath)
    unlinkSync(validated.absPath)
    this.removeNoteFromIndex(validated.relPath)
    this.resolveAllWikiLinks()

    const commitRes = await this.git.commitPaths({
      author: 'user',
      op: 'deleted',
      paths: [validated.relPath],
    })
    this.onEvent?.('vault', { type: 'changed', paths: [validated.relPath], author: 'user' })
    return { ok: true, commitHash: commitRes.hash }
  }

  /**
   * User move/rename note across folders (UI only).
   */
  async moveNoteByUser(fromPath: string, toPath: string): Promise<{ ok: boolean; toPath: string; commitHash: string | null }> {
    const fromVal = validateVaultRelativePath(this.vaultRoot, fromPath)
    const toVal = validateVaultRelativePath(this.vaultRoot, toPath)
    if (
      fromVal.relPath === CORE_PROFILE_PATH ||
      toVal.relPath === CORE_PROFILE_PATH ||
      fromVal.relPath === HOME_MOC_PATH ||
      toVal.relPath === HOME_MOC_PATH
    ) {
      throw new Error(`Cannot move ${CORE_PROFILE_PATH} or ${HOME_MOC_PATH}`)
    }
    if (!existsSync(fromVal.absPath)) {
      throw new Error(`Source note "${fromVal.relPath}" does not exist`)
    }
    if (existsSync(toVal.absPath)) {
      throw new Error(`Destination note "${toVal.relPath}" already exists`)
    }

    const raw = readFileSync(fromVal.absPath, 'utf8')
    const parsed = parseNoteDocument(raw, fromVal.relPath)
    const updatedMeta: VaultNoteFrontmatter = {
      ...parsed.frontmatter,
      type: deriveNoteType(toVal.relPath),
      updated: formatLocalIsoTimestamp(),
    }
    const serialized = serializeNoteDocument(updatedMeta, parsed.body)
    const sha1 = computeSha1(serialized)

    this.expectedWriteShas.set(toVal.relPath, sha1)
    this.expectedWriteShas.delete(fromVal.relPath)
    atomicWriteFileSync(toVal.absPath, serialized)
    unlinkSync(fromVal.absPath)

    this.removeNoteFromIndex(fromVal.relPath)
    const st = statSync(toVal.absPath)
    this.indexSingleNote(toVal.relPath, serialized, Math.floor(st.mtimeMs), st.size, sha1, true)

    const commitRes = await this.git.commitPaths({
      author: 'user',
      op: 'moved',
      paths: [fromVal.relPath, toVal.relPath],
    })
    this.onEvent?.('vault', {
      type: 'changed',
      paths: [fromVal.relPath, toVal.relPath],
      author: 'user',
    })
    return { ok: true, toPath: toVal.relPath, commitHash: commitRes.hash }
  }

  /**
   * Lists the folder tree + all notes metadata (§9.5 `GET /harness/vault/tree`).
   */
  getVaultTree(): {
    folders: Array<{ folder: VaultFolder; count: number }>
    notes: VaultNoteRecord[]
    proposalsCount: number
    ftsDegraded: boolean
  } {
    if (!this.db) {
      return {
        folders: VAULT_FOLDERS.map((f) => ({ folder: f, count: 0 })),
        notes: [],
        proposalsCount: 0,
        ftsDegraded: false,
      }
    }

    const rows = this.db
      .prepare(
        `SELECT path, id, title, folder, type, tags, aliases, author, trust,
                created, updated, workspace, mtime_ms, size, sha1, word_count
         FROM notes
         WHERE type != 'proposal'
         ORDER BY updated DESC`,
      )
      .all() as Array<Record<string, any>>

    const counts = new Map<VaultFolder, number>()
    for (const f of VAULT_FOLDERS) counts.set(f, 0)

    const notes: VaultNoteRecord[] = rows.map((r) => {
      const f = r.folder as VaultFolder
      counts.set(f, (counts.get(f) ?? 0) + 1)
      return {
        path: r.path,
        id: r.id,
        title: r.title,
        folder: f,
        type: r.type as VaultNoteType,
        tags: JSON.parse(r.tags || '[]'),
        aliases: JSON.parse(r.aliases || '[]'),
        author: r.author || 'user',
        trust: (r.trust || 'user') as VaultTrustLevel,
        created: r.created,
        updated: r.updated,
        workspace: r.workspace ?? undefined,
        mtimeMs: r.mtime_ms,
        size: r.size,
        sha1: r.sha1,
        wordCount: r.word_count,
      }
    })

    const proposalsCount = this.listProposals().length
    return {
      folders: VAULT_FOLDERS.map((folder) => ({ folder, count: counts.get(folder) ?? 0 })),
      notes,
      proposalsCount,
      ftsDegraded: !this.ftsAvailable || !this.trigramAvailable,
    }
  }

  /**
   * Finds or creates `projects/<slug>/STATUS.md` mapped to a workspace path (§5.7).
   */
  findProjectStatusForWorkspace(workspacePath: string | undefined | null): {
    path: string
    slug: string
    title: string
    updated: string
    sha1: string
    body: string
  } | null {
    if (!workspacePath || !this.db) return null
    let targetReal = workspacePath.replace(/[\\/]+$/, '')
    try {
      if (existsSync(targetReal)) targetReal = realpathSync(targetReal)
    } catch {}

    const rows = this.db
      .prepare("SELECT path, title, updated, workspace, sha1 FROM notes WHERE type = 'project-status'")
      .all() as Array<{ path: string; title: string; updated: string; workspace: string | null; sha1: string }>

    for (const r of rows) {
      if (!r.workspace) continue
      let noteWs = r.workspace.replace(/[\\/]+$/, '')
      try {
        if (existsSync(noteWs)) noteWs = realpathSync(noteWs)
      } catch {}
      if (noteWs === targetReal) {
        try {
          const raw = readFileSync(join(this.vaultRoot, r.path), 'utf8')
          const parsed = parseNoteDocument(raw, r.path)
          const slug = r.path.split('/')[1] || 'project'
          return {
            path: r.path,
            slug,
            title: r.title,
            updated: r.updated,
            sha1: r.sha1,
            body: parsed.body,
          }
        } catch {}
      }
    }
    return null
  }

  async createProjectStatusForWorkspace(workspacePath: string): Promise<{
    path: string
    slug: string
    commitHash: string | null
  }> {
    let realWs = workspacePath.trim().replace(/[\\/]+$/, '')
    if (!realWs) throw new Error('workspacePath is required')
    try {
      if (existsSync(realWs)) realWs = realpathSync(realWs)
    } catch {}

    const existing = this.findProjectStatusForWorkspace(realWs)
    if (existing) {
      return { path: existing.path, slug: existing.slug, commitHash: null }
    }

    const baseSlug = slugifyVaultName(basename(realWs))
    let slug = baseSlug
    let counter = 2
    while (existsSync(join(this.vaultRoot, 'Projects', slug, 'STATUS.md'))) {
      slug = `${baseSlug}-${counter++}`
    }

    const relPath = `Projects/${slug}/STATUS.md`
    const projectName = basename(realWs) || slug
    const template = `# ${projectName} Status
## Goal
- (Describe the project goal)

## Current state
- Initial project status created for workspace \`${realWs}\`.

## Decisions
- (Key architectural and design decisions)

## Next steps
- (Upcoming tasks)

## Gotchas
- (Known issues or constraints)
`
    const res = await this.writeNote({
      path: relPath,
      mode: 'create',
      content: template,
      tags: ['project-status', slug],
      author: 'user',
      workspace: realWs,
      allowUserOverwrite: true,
    })

    return { path: res.savedPath, slug, commitHash: res.commitHash }
  }

  /**
   * Undo a git commit and re-sync the SQLite index (§7).
   */
  async undoCommit(commit: string): Promise<{
    ok: boolean
    hash: string | null
    paths: string[]
    error?: string
  }> {
    const res = await this.git.undoCommit(commit)
    if (res.ok) {
      this.syncVaultDiskToIndex(true)
      this.onEvent?.('vault', { type: 'changed', paths: res.paths, author: 'user' })
    }
    return res
  }

  /**
   * Builds the 3D Constellation View graph dataset (§10.1).
   */
  getGraphData(): VaultGraphData {
    if (!this.db) return { nodes: [], links: [] }
    const noteRows = this.db
      .prepare(
        `SELECT path, title, folder, type, tags, created, updated, trust
         FROM notes
         WHERE type != 'proposal'`,
      )
      .all() as Array<{
      path: string
      title: string
      folder: VaultFolder
      type: VaultNoteType
      tags: string
      created: string
      updated: string
      trust: VaultTrustLevel
    }>

    const linkRows = this.db
      .prepare('SELECT src_path, dst_raw, dst_path FROM links')
      .all() as Array<{ src_path: string; dst_raw: string; dst_path: string | null }>

    const degreeMap = new Map<string, number>()
    const ghostNodes = new Map<string, VaultGraphNode>()
    const graphLinks: VaultGraphLink[] = []
    const existingPaths = new Set(noteRows.map((n) => n.path))

    for (const l of linkRows) {
      if (!existingPaths.has(l.src_path)) continue
      let targetId: string
      if (l.dst_path && existingPaths.has(l.dst_path)) {
        targetId = l.dst_path
      } else {
        targetId = `ghost:${l.dst_raw.trim()}`
        if (!ghostNodes.has(targetId)) {
          ghostNodes.set(targetId, {
            id: targetId,
            title: l.dst_raw.trim(),
            folder: 'ghost',
            type: 'ghost',
            tags: [],
            degree: 0,
            updated: '',
            trust: 'user',
            isCore: false,
            isHub: false,
            ghost: true,
          })
        }
      }
      if (targetId === l.src_path) continue
      graphLinks.push({ source: l.src_path, target: targetId })
      degreeMap.set(l.src_path, (degreeMap.get(l.src_path) ?? 0) + 1)
      degreeMap.set(targetId, (degreeMap.get(targetId) ?? 0) + 1)
    }

    const nodes: VaultGraphNode[] = noteRows.map((n) => {
      let tags: string[] = []
      try {
        tags = JSON.parse(n.tags || '[]')
      } catch {}
      const projectSlug =
        n.folder === 'Projects'
          ? (n.path.split('/')[1] && n.path.split('/').length >= 3 ? n.path.split('/')[1] : null)
          : null
      return {
        id: n.path,
        title: n.title,
        folder: n.folder,
        project: projectSlug,
        type: n.type,
        tags,
        degree: degreeMap.get(n.path) ?? 0,
        created: n.created || n.updated,
        updated: n.updated,
        trust: n.trust || 'user',
        isCore: n.path === CORE_PROFILE_PATH,
        isHub: n.path === HOME_MOC_PATH || n.folder === 'Atlas',
        ghost: false,
      }
    })

    for (const g of ghostNodes.values()) {
      g.degree = degreeMap.get(g.id) ?? 1
      nodes.push(g)
    }

    return { nodes, links: graphLinks }
  }
}
