/**
 * Local Git versioning service for `~/.dsh/vault/` (Phase 3 M2, §7).
 *
 * - Pure local repository (no remote, never pushes).
 * - Always calls `execFile('git', ...)` with fixed argument arrays (never a shell).
 * - Serializes all git commands through a single promise queue so concurrent
 *   model writes and external file watcher commits never collide.
 * - Formats commit subjects deterministically for the Activity tab:
 *   `<author>: <op> <path>[, <path>...] (session <id8>)`
 */
import { execFile } from 'node:child_process'
import { existsSync, writeFileSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'

export type VaultCommitOp =
  | 'create'
  | 'append'
  | 'replace_section'
  | 'propose'
  | 'distill'
  | 'edited'
  | 'approved'
  | 'rejected'
  | 'deleted'
  | 'moved'
  | 'migrated'
  | 'undo'
  | 'initialize'

export interface VaultCommitResult {
  committed: boolean
  hash: string | null
  fullHash: string | null
  message: string
}

export interface VaultActivityItem {
  hash: string
  shortHash: string
  date: string
  subject: string
  author: string
  op: string
  paths: string[]
  sessionId: string | null
}

const SAFE_HASH_RE = /^[0-9a-fA-F]{4,40}$/
const COMMIT_SUBJECT_RE =
  /^([a-zA-Z0-9._:-]+):\s+([a-z_]+)\s+(.+?)(?:\s+\(session\s+([A-Za-z0-9_-]+)\))?$/

export function formatVaultCommitSubject(opts: {
  author: string
  op: VaultCommitOp | string
  paths: readonly string[]
  subjectTarget?: string
  sessionId?: string | null
}): string {
  const cleanAuthor = (opts.author || 'user').trim()
  const cleanOp = (opts.op || 'edited').trim()
  const pathList =
    opts.subjectTarget?.trim() || (opts.paths.length > 0 ? opts.paths.join(', ') : 'vault')
  const normalizedSessionId = opts.sessionId
    ? opts.sessionId.trim().replace(/^session[-_]/i, '')
    : ''
  const sessionSuffix =
    normalizedSessionId.length > 0
      ? ` (session ${normalizedSessionId.slice(0, 8)})`
      : ''
  return `${cleanAuthor}: ${cleanOp} ${pathList}${sessionSuffix}`
}

export function parseVaultCommitSubject(subject: string): {
  author: string
  op: string
  paths: string[]
  sessionId: string | null
} {
  const trimmed = subject.trim()
  const m = COMMIT_SUBJECT_RE.exec(trimmed)
  if (!m) {
    return {
      author: 'harness',
      op: 'edited',
      paths: [],
      sessionId: null,
    }
  }
  const author = m[1]
  const op = m[2]
  const rawPaths = m[3]
    .replace(/\s*\([^)]*\)\s*$/, '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  const sessionId = m[4] ?? null
  return { author, op, paths: rawPaths, sessionId }
}

export class VaultGitService {
  readonly vaultRoot: string
  private queue: Promise<unknown> = Promise.resolve()

  constructor(vaultRoot: string) {
    this.vaultRoot = vaultRoot
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const next = this.queue.then(task, task)
    this.queue = next.then(
      () => undefined,
      () => undefined,
    )
    return next
  }

  private runGit(args: readonly string[], timeoutMs = 15_000): Promise<{ stdout: string; stderr: string }> {
    return new Promise((resolve, reject) => {
      execFile(
        'git',
        args,
        {
          cwd: this.vaultRoot,
          timeout: timeoutMs,
          maxBuffer: 4 * 1024 * 1024,
          env: {
            ...process.env,
            GIT_AUTHOR_NAME: 'LLMs Harness',
            GIT_COMMITTER_NAME: 'LLMs Harness',
            GIT_AUTHOR_EMAIL: 'harness@localhost',
            GIT_COMMITTER_EMAIL: 'harness@localhost',
            GIT_TERMINAL_PROMPT: '0',
          },
        },
        (err, stdout, stderr) => {
          if (err) {
            const detail = stderr?.trim() || stdout?.trim() || err.message
            reject(new Error(`git ${args[0]} failed: ${detail}`))
            return
          }
          resolve({ stdout, stderr })
        },
      )
    })
  }

  async ensureInitialized(): Promise<void> {
    return this.enqueue(async () => {
      const gitDir = join(this.vaultRoot, '.git')
      const attrPath = join(this.vaultRoot, '.gitattributes')
      const isNewRepo = !existsSync(gitDir)

      if (isNewRepo) {
        await this.runGit(['init'])
      }
      if (!existsSync(attrPath)) {
        writeFileSync(attrPath, '*.md text eol=lf\n', 'utf8')
      }

      const status = await this.runGit(['status', '--porcelain'])
      if (status.stdout.trim().length > 0) {
        await this.runGit(['add', '-A'])
        const msg = isNewRepo ? 'harness: initialize vault' : 'user: edited vault'
        await this.runGit(['commit', '-m', msg])
      }
    })
  }

  async commitPaths(opts: {
    author: string
    op: VaultCommitOp | string
    paths: readonly string[]
    subjectTarget?: string
    sessionId?: string | null
  }): Promise<VaultCommitResult> {
    const message = formatVaultCommitSubject(opts)
    return this.enqueue(async () => {
      const relPaths = opts.paths.filter(Boolean)
      if (relPaths.length > 0) {
        await this.runGit(['add', '-A', '--', ...relPaths])
      } else {
        await this.runGit(['add', '-A'])
      }

      const statusArgs =
        relPaths.length > 0 ? ['status', '--porcelain', '--', ...relPaths] : ['status', '--porcelain']
      const status = await this.runGit(statusArgs)
      if (!status.stdout.trim()) {
        return { committed: false, hash: null, fullHash: null, message }
      }

      const commitArgs =
        relPaths.length > 0 ? ['commit', '-m', message, '--', ...relPaths] : ['commit', '-m', message]
      await this.runGit(commitArgs)
      const rev = await this.runGit(['rev-parse', 'HEAD'])
      const fullHash = rev.stdout.trim()
      const hash = fullHash.slice(0, 7)
      return { committed: true, hash, fullHash, message }
    })
  }

  async listActivity(opts?: {
    limit?: number
    author?: string
    folder?: string
  }): Promise<VaultActivityItem[]> {
    const maxItems = Math.max(1, Math.min(200, opts?.limit ?? 100))
    return this.enqueue(async () => {
      if (!existsSync(join(this.vaultRoot, '.git'))) return []
      let stdout = ''
      try {
        const res = await this.runGit([
          'log',
          '-n',
          '200',
          '--date=iso-strict',
          '--name-only',
          '--format=%x1e%H%x1f%h%x1f%ad%x1f%s%x1f',
        ])
        stdout = res.stdout
      } catch {
        return []
      }

      const records = stdout.split('\x1e').filter((chunk) => chunk.trim().length > 0)
      const items: VaultActivityItem[] = []

      for (const rec of records) {
        const parts = rec.split('\x1f')
        if (parts.length < 4) continue
        const fullHash = parts[0].trim()
        const shortHash = parts[1].trim()
        const date = parts[2].trim()
        const subject = parts[3].trim()
        const trailingFiles = (parts[4] ?? '')
          .split('\n')
          .map((l) => l.trim())
          .filter((l) => l.length > 0 && l !== '.gitattributes')

        const parsed = parseVaultCommitSubject(subject)
        const paths = trailingFiles.length > 0 ? trailingFiles : parsed.paths

        if (opts?.author && opts.author !== 'all') {
          const want = opts.author.toLowerCase()
          if (!parsed.author.toLowerCase().startsWith(want)) continue
        }
        if (opts?.folder && opts.folder !== 'all') {
          const prefix = `${opts.folder}/`
          if (!paths.some((p) => p.startsWith(prefix))) continue
        }

        items.push({
          hash: fullHash,
          shortHash,
          date,
          subject,
          author: parsed.author,
          op: parsed.op,
          paths,
          sessionId: parsed.sessionId,
        })
        if (items.length >= maxItems) break
      }

      return items
    })
  }

  async getDiff(commit: string): Promise<string> {
    if (!SAFE_HASH_RE.test(commit.trim())) {
      throw new Error('Invalid commit hash')
    }
    return this.enqueue(async () => {
      const res = await this.runGit(['show', '--format=', '--unified=3', commit.trim()])
      return res.stdout
    })
  }

  async undoCommit(commit: string): Promise<{
    ok: boolean
    hash: string | null
    paths: string[]
    error?: string
  }> {
    const target = commit.trim()
    if (!SAFE_HASH_RE.test(target)) {
      return { ok: false, hash: null, paths: [], error: 'Invalid commit hash' }
    }
    return this.enqueue(async () => {
      try {
        const filesRes = await this.runGit(['show', '--name-only', '--format=', target])
        const paths = filesRes.stdout
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean)

        try {
          await this.runGit(['revert', '--no-edit', target])
          const rev = await this.runGit(['rev-parse', '--short', 'HEAD'])
          return { ok: true, hash: rev.stdout.trim(), paths }
        } catch {
          // Revert conflicted; abort revert and restore affected paths from <target>^
          await this.runGit(['revert', '--abort']).catch(() => {})
          for (const relPath of paths) {
            try {
              await this.runGit(['checkout', `${target}^`, '--', relPath])
            } catch {
              // File did not exist in <target>^ (was newly created in target) -> remove it
              const abs = join(this.vaultRoot, relPath)
              if (existsSync(abs)) {
                try {
                  unlinkSync(abs)
                } catch {}
              }
            }
          }
          await this.runGit(['add', '-A', '--', ...paths])
          const status = await this.runGit(['status', '--porcelain'])
          if (!status.stdout.trim()) {
            return { ok: true, hash: null, paths }
          }
          const shortTarget = target.slice(0, 7)
          const msg = formatVaultCommitSubject({
            author: 'user',
            op: 'undo',
            paths: [shortTarget, ...paths],
          })
          await this.runGit(['commit', '-m', msg])
          const rev = await this.runGit(['rev-parse', '--short', 'HEAD'])
          return { ok: true, hash: rev.stdout.trim(), paths }
        }
      } catch (err) {
        return {
          ok: false,
          hash: null,
          paths: [],
          error: err instanceof Error ? err.message : String(err),
        }
      }
    })
  }
}
