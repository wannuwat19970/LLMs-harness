import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync } from 'node:fs'
import type { KeepAwakeStatus } from '../shared/types.ts'

export type { KeepAwakeStatus }

const SYSTEMD_INHIBIT_BIN = '/usr/bin/systemd-inhibit'

export class KeepAwakeManager {
  private readonly leases = new Map<string, string>() // leaseId -> human reason
  private child: ChildProcess | null = null
  private readonly binPath: string
  private readonly supported: boolean
  private readonly onChange?: (status: KeepAwakeStatus) => void

  constructor(opts?: { onChange?: (status: KeepAwakeStatus) => void; binPath?: string }) {
    this.onChange = opts?.onChange
    this.binPath = opts?.binPath ?? SYSTEMD_INHIBIT_BIN
    this.supported = existsSync(this.binPath)
  }

  getStatus(): KeepAwakeStatus {
    return {
      active: this.leases.size > 0 && this.child !== null && !this.child.killed && this.child.exitCode === null,
      reasons: Array.from(this.leases.values()),
      supported: this.supported,
      pid: this.child?.pid ?? null,
    }
  }

  acquire(leaseId: string, reason = 'LLMs Harness active'): KeepAwakeStatus {
    const cleanId = leaseId.trim()
    if (!cleanId) return this.getStatus()
    this.leases.set(cleanId, reason)
    this.syncProcess()
    const status = this.getStatus()
    this.onChange?.(status)
    return status
  }

  release(leaseId: string): KeepAwakeStatus {
    this.leases.delete(leaseId.trim())
    this.syncProcess()
    const status = this.getStatus()
    this.onChange?.(status)
    return status
  }

  dispose(): void {
    this.leases.clear()
    this.killChild()
  }

  private syncProcess(): void {
    if (this.leases.size === 0) {
      this.killChild()
      return
    }
    if (!this.supported) return
    if (this.child && !this.child.killed && this.child.exitCode === null) return

    const why = Array.from(this.leases.values()).slice(0, 3).join('; ') || 'LLMs Harness active'
    try {
      const proc = spawn(
        this.binPath,
        [
          '--what=idle:sleep',
          '--who=LLMs Harness',
          `--why=${why}`,
          '--mode=block',
          'sleep',
          'infinity',
        ],
        { stdio: 'ignore', detached: false },
      )
      proc.unref()
      proc.on('exit', () => {
        if (this.child === proc) {
          this.child = null
          this.onChange?.(this.getStatus())
        }
      })
      proc.on('error', () => {
        if (this.child === proc) {
          this.child = null
          this.onChange?.(this.getStatus())
        }
      })
      this.child = proc
    } catch {
      this.child = null
    }
  }

  private killChild(): void {
    const proc = this.child
    this.child = null
    if (!proc) return
    try {
      proc.kill('SIGTERM')
    } catch {}
  }
}
