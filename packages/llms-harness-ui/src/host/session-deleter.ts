/**
 * Safe permanent single-session deletion helper.
 *
 * Removes ONLY `<sessionsRoot>/<projectDir>/<sessionId>/` after strict sessionId
 * validation and path containment checks. Never touches any user workspace folder,
 * project files, or sibling sessions.
 */
import { existsSync, readdirSync, rmSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, join, resolve, sep } from 'node:path'

const SAFE_SESSION_ID_RE = /^[A-Za-z0-9_-]{6,128}$/

export interface DeleteSessionResult {
  ok: boolean
  deletedDirs: number
  error?: string
}

export function isValidSessionId(sessionId: string): boolean {
  return SAFE_SESSION_ID_RE.test(sessionId)
}

export function getDefaultSessionsRoot(): string {
  return join(homedir(), '.dsh', 'sessions')
}

export async function deletePersistedSessionFiles(
  sessionId: string,
  sessionsRoot = getDefaultSessionsRoot(),
): Promise<DeleteSessionResult> {
  if (!isValidSessionId(sessionId)) {
    return { ok: false, deletedDirs: 0, error: 'Invalid sessionId' }
  }

  const resolvedRoot = resolve(sessionsRoot)
  if (!existsSync(resolvedRoot)) {
    return { ok: true, deletedDirs: 0 }
  }

  const matchedDirs: string[] = []
  try {
    const projectEntries = readdirSync(resolvedRoot, { withFileTypes: true })
    for (const entry of projectEntries) {
      if (!entry.isDirectory()) continue
      const candidate = resolve(join(resolvedRoot, entry.name, sessionId))
      // Strict containment & basename guard: never leave sessionsRoot or delete a parent dir
      if (!candidate.startsWith(resolvedRoot + sep)) continue
      if (basename(candidate) !== sessionId) continue
      if (!existsSync(candidate)) continue
      try {
        if (statSync(candidate).isDirectory()) {
          matchedDirs.push(candidate)
        }
      } catch {
        // Ignore racing disappearance
      }
    }
  } catch (err) {
    return {
      ok: false,
      deletedDirs: 0,
      error: err instanceof Error ? err.message : String(err),
    }
  }

  let deletedDirs = 0
  for (const dir of matchedDirs) {
    let lastErr: unknown = null
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        rmSync(dir, { recursive: true, force: true })
        deletedDirs += 1
        lastErr = null
        break
      } catch (err) {
        lastErr = err
        await new Promise((r) => setTimeout(r, 120 * (attempt + 1)))
      }
    }
    if (lastErr) {
      return {
        ok: false,
        deletedDirs,
        error: lastErr instanceof Error ? lastErr.message : String(lastErr),
      }
    }
  }

  return { ok: true, deletedDirs }
}
