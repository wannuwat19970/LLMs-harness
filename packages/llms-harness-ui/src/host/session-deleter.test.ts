import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { deletePersistedSessionFiles, isValidSessionId } from './session-deleter.ts'

describe('session-deleter (safe permanent single-session deletion)', () => {
  it('validates session IDs and rejects traversal or malformed values', () => {
    assert.equal(isValidSessionId('abc123_DEF-456'), true)
    assert.equal(isValidSessionId('../etc/passwd'), false)
    assert.equal(isValidSessionId('foo/bar'), false)
    assert.equal(isValidSessionId('..'), false)
    assert.equal(isValidSessionId(''), false)
    assert.equal(isValidSessionId('short'), false)
  })

  it('deletes only the matching session directory while leaving sibling sessions and workspace intact', async () => {
    const tmpRoot = mkdtempSync(join(tmpdir(), 'lh-sessions-test-'))
    try {
      const projA = join(tmpRoot, 'proj-hash-a')
      const targetDir = join(projA, 'sess_target_001')
      const siblingDir = join(projA, 'sess_keep_002')
      mkdirSync(targetDir, { recursive: true })
      mkdirSync(siblingDir, { recursive: true })
      writeFileSync(join(targetDir, 'session.v4.jsonl.zstd'), 'dummy-target', 'utf8')
      writeFileSync(join(siblingDir, 'session.v4.jsonl.zstd'), 'dummy-sibling', 'utf8')

      const res = await deletePersistedSessionFiles('sess_target_001', tmpRoot)
      assert.equal(res.ok, true)
      assert.equal(res.deletedDirs, 1)
      assert.equal(existsSync(targetDir), false)
      assert.equal(existsSync(siblingDir), true)
      assert.equal(existsSync(projA), true)

      // Deleting a blank/non-persisted session succeeds cleanly with 0 deletedDirs
      const blankRes = await deletePersistedSessionFiles('sess_never_saved_999', tmpRoot)
      assert.equal(blankRes.ok, true)
      assert.equal(blankRes.deletedDirs, 0)

      // Path traversal attempt is rejected before touching filesystem
      const badRes = await deletePersistedSessionFiles('../proj-hash-a', tmpRoot)
      assert.equal(badRes.ok, false)
      assert.equal(existsSync(projA), true)
    } finally {
      rmSync(tmpRoot, { recursive: true, force: true })
    }
  })
})
