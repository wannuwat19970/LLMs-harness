import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { KeepAwakeManager, type KeepAwakeStatus } from './keep-awake.ts'

describe('KeepAwakeManager (3B-1)', () => {
  it('handles unsupported binary path gracefully as a no-op without throwing', () => {
    const events: KeepAwakeStatus[] = []
    const mgr = new KeepAwakeManager({
      binPath: '/nonexistent/path/to/systemd-inhibit',
      onChange: (s) => events.push(s),
    })

    const initial = mgr.getStatus()
    assert.equal(initial.supported, false)
    assert.equal(initial.active, false)
    assert.equal(initial.pid, null)
    assert.deepEqual(initial.reasons, [])

    const afterAcq = mgr.acquire('screensaver', 'Constellation Screensaver')
    assert.equal(afterAcq.supported, false)
    assert.equal(afterAcq.active, false)
    assert.deepEqual(afterAcq.reasons, ['Constellation Screensaver'])
    assert.equal(events.length, 1)

    const afterRel = mgr.release('screensaver')
    assert.equal(afterRel.active, false)
    assert.deepEqual(afterRel.reasons, [])
    mgr.dispose()
  })

  it('reference-counts leases and cleanly spawns/terminates inhibitor process when supported', () => {
    const mgr = new KeepAwakeManager()
    try {
      if (!mgr.getStatus().supported) {
        return
      }
      const s1 = mgr.acquire('screensaver', 'Constellation Screensaver')
      assert.equal(s1.active, true)
      assert.ok(typeof s1.pid === 'number' && s1.pid > 0)
      assert.deepEqual(s1.reasons, ['Constellation Screensaver'])

      const firstPid = s1.pid
      // Second lease reuses the same inhibitor child process
      const s2 = mgr.acquire('gpu-job', 'GPU job: PPO training')
      assert.equal(s2.active, true)
      assert.equal(s2.pid, firstPid)
      assert.equal(s2.reasons.length, 2)

      // Releasing one lease keeps the inhibitor alive
      const s3 = mgr.release('screensaver')
      assert.equal(s3.active, true)
      assert.equal(s3.pid, firstPid)
      assert.deepEqual(s3.reasons, ['GPU job: PPO training'])

      // Releasing the final lease terminates the inhibitor cleanly
      const s4 = mgr.release('gpu-job')
      assert.equal(s4.active, false)
      assert.equal(s4.pid, null)
      assert.deepEqual(s4.reasons, [])
    } finally {
      mgr.dispose()
    }
  })

  it('cleans up all leases and terminates child on dispose()', () => {
    const mgr = new KeepAwakeManager()
    if (mgr.getStatus().supported) {
      const s = mgr.acquire('test-lease', 'Unit test')
      assert.equal(s.active, true)
    }
    mgr.dispose()
    const after = mgr.getStatus()
    assert.equal(after.active, false)
    assert.equal(after.pid, null)
    assert.deepEqual(after.reasons, [])
  })
})
