/**
 * Atomic surgical sync for `~/.dsh/profiles/web/cordis.patch.yml` (Phase 3B-2, Locked D11).
 *
 * Updates `name:` and `contextWindow:` lines inside the matching `- id: "1"|"2"|"3"` entry
 * of `llm-pi-ai` without modifying or reformatting any other YAML block.
 */
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { atomicWriteFile } from './config-store.ts'
import type { LocalModelConfig } from '../shared/types.ts'

export const DEFAULT_CORDIS_PATCH_PATH = join(homedir(), '.dsh', 'profiles', 'web', 'cordis.patch.yml')

export function syncModelsToCordisPatch(
  models: readonly LocalModelConfig[],
  patchPath = DEFAULT_CORDIS_PATCH_PATH,
): { updated: boolean; error?: string } {
  if (!existsSync(patchPath)) return { updated: false, error: 'cordis.patch.yml not found' }
  try {
    const raw = readFileSync(patchPath, 'utf8')
    let next = raw
    for (const m of models) {
      if (!/^[123]$/.test(String(m.dshModelId))) continue
      const safeName = m.displayName.replace(/[\r\n:#]/g, '').trim()
      if (!safeName) continue
      const blockRe = new RegExp(
        `(-\\s+id:\\s*["']${m.dshModelId}["']\\s*\\n(?:[ \\t]+[^\\n]*\\n)*?[ \\t]+name:\\s*)([^\\n]+)`,
      )
      next = next.replace(blockRe, `$1${safeName}`)
      const ctxRe = new RegExp(
        `(-\\s+id:\\s*["']${m.dshModelId}["']\\s*\\n(?:[ \\t]+[^\\n]*\\n)*?[ \\t]+contextWindow:\\s*)(\\d+)`,
      )
      next = next.replace(ctxRe, `$1${Math.max(4096, Math.round(m.contextLength))}`)
    }
    if (next === raw) return { updated: false }
    atomicWriteFile(patchPath, next)
    return { updated: true }
  } catch (err) {
    return { updated: false, error: err instanceof Error ? err.message : String(err) }
  }
}
