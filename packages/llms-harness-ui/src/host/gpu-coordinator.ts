/**
 * Single-GPU Concurrency Coordinator & State Machine (Phase 3B §3 & §7.1).
 *
 * Ensures only ONE heavy workload (one LLM model OR one `run_gpu_job`) ever holds
 * the RTX 5060 (8 GB VRAM). Serializes all GPU-mutating operations via a FIFO
 * promise-chain mutex and tracks active GPU job state + user abort signals.
 */
import type { DshModelId } from '../shared/types.ts'

export type GpuCoordinatorPhase =
  | 'idle'
  | 'model_loading'
  | 'model_ready'
  | 'model_unloading'
  | 'gpu_job_yielding'
  | 'gpu_job_running'
  | 'gpu_job_cleanup'
  | 'model_reloading'

export interface ActiveGpuJobSnapshot {
  id: string
  title: string
  command: string
  cwd: string
  logFile: string
  startedAt: number
  timeoutMin: number
  pid: number | null
  lastMetrics: Record<string, string>
  lastLogTail: string[]
  sessionId?: string
  previousModelId?: DshModelId
}

export interface GpuCoordinatorStatus {
  phase: GpuCoordinatorPhase
  activeGpuJob: ActiveGpuJobSnapshot | null
  abortedByUser: boolean
  updatedAt: number
}

export class GpuCoordinator {
  private queue: Promise<void> = Promise.resolve()
  private phase: GpuCoordinatorPhase = 'idle'
  private activeJob: ActiveGpuJobSnapshot | null = null
  private abortedByUser = false
  private abortReason: string | null = null
  private abortHandler: ((reason: string) => Promise<void> | void) | null = null
  private listeners = new Set<(status: GpuCoordinatorStatus) => void>()

  /**
   * FIFO promise-chain mutex for all GPU-mutating operations.
   */
  runExclusive<T>(_label: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.queue
    let release!: () => void
    this.queue = new Promise<void>((resolve) => {
      release = resolve
    })
    return prev
      .catch(() => {})
      .then(async () => {
        try {
          return await fn()
        } finally {
          release()
        }
      })
  }

  getPhase(): GpuCoordinatorPhase {
    return this.phase
  }

  setPhase(phase: GpuCoordinatorPhase): void {
    if (this.phase === phase) return
    this.phase = phase
    this.emit()
  }

  getActiveGpuJob(): ActiveGpuJobSnapshot | null {
    if (!this.activeJob) return null
    return {
      ...this.activeJob,
      lastMetrics: { ...this.activeJob.lastMetrics },
      lastLogTail: [...this.activeJob.lastLogTail],
    }
  }

  getStatus(): GpuCoordinatorStatus {
    return {
      phase: this.phase,
      activeGpuJob: this.getActiveGpuJob(),
      abortedByUser: this.abortedByUser,
      updatedAt: Date.now(),
    }
  }

  beginGpuJob(
    job: ActiveGpuJobSnapshot,
    abortHandler?: (reason: string) => Promise<void> | void,
  ): void {
    this.activeJob = {
      ...job,
      lastMetrics: { ...job.lastMetrics },
      lastLogTail: [...job.lastLogTail],
    }
    this.abortedByUser = false
    this.abortReason = null
    this.abortHandler = abortHandler ?? null
    this.emit()
  }

  updateActiveGpuJob(patch: Partial<ActiveGpuJobSnapshot>): void {
    if (!this.activeJob) return
    this.activeJob = {
      ...this.activeJob,
      ...patch,
      lastMetrics: patch.lastMetrics ? { ...patch.lastMetrics } : this.activeJob.lastMetrics,
      lastLogTail: patch.lastLogTail ? [...patch.lastLogTail] : this.activeJob.lastLogTail,
    }
    this.emit()
  }

  clearGpuJob(nextPhase: GpuCoordinatorPhase = 'idle'): void {
    this.activeJob = null
    this.abortHandler = null
    this.abortedByUser = false
    this.abortReason = null
    this.phase = nextPhase
    this.emit()
  }

  wasAbortedByUser(): boolean {
    return this.abortedByUser
  }

  getAbortReason(): string | null {
    return this.abortReason
  }

  /**
   * Called by Discord `/stop` or UI Stop (`exec.signal`).
   * Marks `abortedByUser = true` so cleanup skips LLM reload and leaves VRAM at `0 MiB`.
   */
  async abortActiveGpuJob(reason: string): Promise<{ aborted: boolean; title?: string }> {
    if (!this.activeJob) {
      return { aborted: false }
    }
    const title = this.activeJob.title
    this.abortedByUser = true
    this.abortReason = reason
    this.emit()
    if (this.abortHandler) {
      try {
        await this.abortHandler(reason)
      } catch {}
    }
    return { aborted: true, title }
  }

  subscribe(fn: (status: GpuCoordinatorStatus) => void): () => void {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }

  private emit(): void {
    const snap = this.getStatus()
    for (const fn of this.listeners) {
      try {
        fn(snap)
      } catch {}
    }
  }
}
