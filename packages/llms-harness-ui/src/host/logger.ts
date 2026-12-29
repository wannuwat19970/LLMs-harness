/**
 * Simple size-rotating file logger (10 MB max, keep 3 backups) + in-memory tail buffer.
 */
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  renameSync,
  statSync,
  unlinkSync,
} from 'node:fs'
import { dirname } from 'node:path'

const MAX_BYTES = 10 * 1024 * 1024 // 10 MB
const KEEP_BACKUPS = 3

export class RotatingLog {
  readonly filePath: string
  private readonly maxBytes: number
  private readonly keepBackups: number
  private readonly ringMax: number
  private ring: string[] = []
  private approxBytes = 0

  constructor(
    filePath: string,
    opts: { maxBytes?: number; keepBackups?: number; ringMax?: number } = {},
  ) {
    this.filePath = filePath
    this.maxBytes = opts.maxBytes ?? MAX_BYTES
    this.keepBackups = opts.keepBackups ?? KEEP_BACKUPS
    this.ringMax = opts.ringMax ?? 200
    mkdirSync(dirname(filePath), { recursive: true })
    if (existsSync(filePath)) {
      try {
        this.approxBytes = statSync(filePath).size
      } catch {
        this.approxBytes = 0
      }
    }
  }

  appendLine(line: string): void {
    const clean = line.replace(/\r?\n$/, '')
    if (!clean) return
    this.ring.push(clean)
    if (this.ring.length > this.ringMax) {
      this.ring.splice(0, this.ring.length - this.ringMax)
    }
    this.writeRaw(`${clean}\n`)
  }

  appendChunk(chunk: string): void {
    const lines = chunk.split(/\r?\n/)
    for (const line of lines) {
      if (line.trim().length > 0) {
        this.appendLine(line)
      }
    }
  }

  tail(lines = 20): string[] {
    const n = Math.max(1, Math.min(this.ringMax, lines))
    return this.ring.slice(-n)
  }

  private writeRaw(text: string): void {
    try {
      const bytes = Buffer.byteLength(text, 'utf8')
      if (this.approxBytes + bytes > this.maxBytes) {
        this.rotate()
      }
      appendFileSync(this.filePath, text, 'utf8')
      this.approxBytes += bytes
    } catch {
      // Never crash host on log I/O failure
    }
  }

  private rotate(): void {
    try {
      const oldest = `${this.filePath}.${this.keepBackups}`
      if (existsSync(oldest)) unlinkSync(oldest)
      for (let i = this.keepBackups - 1; i >= 1; i--) {
        const src = `${this.filePath}.${i}`
        const dst = `${this.filePath}.${i + 1}`
        if (existsSync(src)) renameSync(src, dst)
      }
      if (existsSync(this.filePath)) {
        renameSync(this.filePath, `${this.filePath}.1`)
      }
      this.approxBytes = 0
    } catch {
      // Best-effort rotation
    }
  }
}
