/**
 * Zero-dependency binary GGUF v2/v3 header scanner (Phase 3B-2, §5.1).
 *
 * Reads only the header incrementally (~3–8 ms even on 20+ GB multi-shard GGUFs),
 * supports all 13 GGUF metadata value types (0..12), sums sibling multi-shard sizes,
 * detects adjacent `mmproj*.gguf`, and auto-enables `onDemandTensorLoading: 'Enabled'`
 * for `qwen4exp`.
 */
import { closeSync, existsSync, openSync, readdirSync, readSync, statSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { expandTilde } from './config-store.ts'
import type { OnDemandTensorMode } from '../shared/types.ts'

export interface GgufScanResult {
  ggufPath: string
  mmprojPath: string
  architecture: string
  modelName: string
  displayName: string
  shortName: string
  quantLabel: string
  sizeLabel: string
  maxLayers: number
  maxContextLength: number
  isMoe: boolean
  maxExperts: number
  defaultUsedExperts: number
  baseWeightsGb: number
  shardCount: number
  onDemandTensorLoading: OnDemandTensorMode
  hasChatTemplate: boolean
  templateSupportsReasoningEffort: boolean
  ggufVersion: number
  scanMs: number
}

const GGUF_MAGIC = 0x46554747 // 'GGUF' little-endian
const MAX_HEADER_BYTES = 16 * 1024 * 1024 // 16 MiB safety cap

const GGUF_FILE_TYPE_LABELS: Record<number, string> = {
  0: 'F32', 1: 'F16', 2: 'Q4_0', 3: 'Q4_1', 7: 'Q8_0', 8: 'Q5_0', 9: 'Q5_1',
  10: 'Q2_K', 11: 'Q3_K_S', 12: 'Q3_K_M', 13: 'Q3_K_L', 14: 'Q4_K_S',
  15: 'Q4_K_M', 16: 'Q5_K_S', 17: 'Q5_K_M', 18: 'Q6_K', 19: 'IQ2_XXS',
  20: 'IQ2_XS', 21: 'Q2_K_S', 22: 'IQ3_XS', 23: 'IQ3_XXS', 24: 'IQ1_S',
  25: 'IQ4_NL', 26: 'IQ3_S', 27: 'IQ3_M', 28: 'IQ2_S', 29: 'IQ2_M',
  30: 'IQ4_XS', 31: 'IQ1_M', 32: 'BF16', 36: 'TQ1_0', 37: 'TQ2_0',
}

class BinaryReader {
  private buf: ReturnType<typeof Buffer.allocUnsafe>
  private filled = 0
  private offset = 0
  private readonly fd: number
  private readonly fileSize: number

  constructor(fd: number, fileSize: number) {
    this.fd = fd
    this.fileSize = fileSize
    this.buf = Buffer.allocUnsafe(Math.min(Math.max(256 * 1024, 65536), fileSize))
  }

  private ensure(n: number): void {
    const needed = this.offset + n
    if (needed <= this.filled) return
    if (needed > this.fileSize || needed > MAX_HEADER_BYTES) {
      throw new Error(`GGUF header truncated or exceeds ${MAX_HEADER_BYTES} bytes (need ${needed})`)
    }
    if (needed > this.buf.length) {
      let nextCap = this.buf.length * 2
      while (nextCap < needed) nextCap *= 2
      nextCap = Math.min(nextCap, MAX_HEADER_BYTES)
      const grown = Buffer.allocUnsafe(nextCap)
      this.buf.copy(grown, 0, 0, this.filled)
      this.buf = grown
    }
    while (this.filled < needed) {
      const chunk = Math.min(this.buf.length - this.filled, this.fileSize - this.filled)
      const nRead = readSync(this.fd, this.buf, this.filled, chunk, this.filled)
      if (nRead <= 0) throw new Error('Unexpected EOF reading GGUF header')
      this.filled += nRead
    }
  }

  u8(): number { this.ensure(1); const v = this.buf.readUInt8(this.offset); this.offset += 1; return v }
  i8(): number { this.ensure(1); const v = this.buf.readInt8(this.offset); this.offset += 1; return v }
  u16(): number { this.ensure(2); const v = this.buf.readUInt16LE(this.offset); this.offset += 2; return v }
  i16(): number { this.ensure(2); const v = this.buf.readInt16LE(this.offset); this.offset += 2; return v }
  u32(): number { this.ensure(4); const v = this.buf.readUInt32LE(this.offset); this.offset += 4; return v }
  i32(): number { this.ensure(4); const v = this.buf.readInt32LE(this.offset); this.offset += 4; return v }
  f32(): number { this.ensure(4); const v = this.buf.readFloatLE(this.offset); this.offset += 4; return v }
  f64(): number { this.ensure(8); const v = this.buf.readDoubleLE(this.offset); this.offset += 8; return v }
  u64(): number {
    this.ensure(8)
    const v = this.buf.readBigUInt64LE(this.offset)
    this.offset += 8
    return Number(v)
  }
  i64(): number {
    this.ensure(8)
    const v = this.buf.readBigInt64LE(this.offset)
    this.offset += 8
    return Number(v)
  }
  str(): string {
    const len = this.u64()
    if (len > 4 * 1024 * 1024) throw new Error(`GGUF string too large (${len} bytes)`)
    this.ensure(len)
    const s = this.buf.toString('utf8', this.offset, this.offset + len)
    this.offset += len
    return s
  }
  skip(n: number): void {
    this.ensure(n)
    this.offset += n
  }
}

const SCALAR_SIZES: Record<number, number> = {
  0: 1, 1: 1, 2: 2, 3: 2, 4: 4, 5: 4, 6: 4, 7: 1, 10: 8, 11: 8, 12: 8,
}

function readValue(r: BinaryReader, vtype: number, keep: boolean): unknown {
  switch (vtype) {
    case 0: return r.u8()
    case 1: return r.i8()
    case 2: return r.u16()
    case 3: return r.i16()
    case 4: return r.u32()
    case 5: return r.i32()
    case 6: return r.f32()
    case 7: return r.u8() !== 0
    case 8: {
      if (keep) return r.str()
      const len = r.u64()
      r.skip(len)
      return undefined
    }
    case 9: {
      // Array: elemType (u32) + count (u64) — skip large vocab arrays without allocating!
      const elemType = r.u32()
      const count = r.u64()
      const scalarSize = SCALAR_SIZES[elemType]
      if (!keep && scalarSize !== undefined) {
        r.skip(scalarSize * count)
        return undefined
      }
      if (!keep && elemType === 8) {
        for (let i = 0; i < count; i++) {
          const len = r.u64()
          r.skip(len)
        }
        return undefined
      }
      const arr: unknown[] = []
      for (let i = 0; i < count; i++) {
        const val = readValue(r, elemType, keep)
        if (keep) arr.push(val)
      }
      return keep ? arr : undefined
    }
    case 10: return r.u64()
    case 11: return r.i64()
    case 12: return r.f64()
    default:
      throw new Error(`Unknown GGUF metadata value type ${vtype}`)
  }
}

function shouldKeepKey(key: string): boolean {
  return (
    key === 'general.architecture' ||
    key === 'general.name' ||
    key === 'general.size_label' ||
    key === 'general.file_type' ||
    key === 'tokenizer.chat_template' ||
    key.endsWith('.block_count') ||
    key.endsWith('.context_length') ||
    key.endsWith('.expert_count') ||
    key.endsWith('.expert_used_count')
  )
}

function detectShardsAndTotalGb(ggufPath: string): { totalGb: number; shardCount: number } {
  const dir = dirname(ggufPath)
  const file = basename(ggufPath)
  const shardMatch = file.match(/^(.*)-(\d{5})-of-(\d{5})\.gguf$/i)
  if (!shardMatch) {
    const bytes = statSync(ggufPath).size
    return { totalGb: Math.round((bytes / 1e9) * 100) / 100, shardCount: 1 }
  }
  const prefix = shardMatch[1]
  const totalShards = Number(shardMatch[3])
  let totalBytes = 0
  let found = 0
  for (let i = 1; i <= totalShards; i++) {
    const shardName = `${prefix}-${String(i).padStart(5, '0')}-of-${String(totalShards).padStart(5, '0')}.gguf`
    const full = join(dir, shardName)
    if (existsSync(full)) {
      totalBytes += statSync(full).size
      found += 1
    }
  }
  if (found === 0) {
    totalBytes = statSync(ggufPath).size
    found = 1
  }
  return { totalGb: Math.round((totalBytes / 1e9) * 100) / 100, shardCount: found }
}

function detectAdjacentMmproj(ggufPath: string): string {
  const dir = dirname(ggufPath)
  try {
    const entries = readdirSync(dir)
      .filter((f) => /^mmproj.*\.gguf$/i.test(f))
      .sort((a, b) => {
        const score = (s: string) => (/bf16/i.test(s) ? 0 : /f16/i.test(s) ? 1 : 2)
        return score(a) - score(b) || a.localeCompare(b)
      })
    return entries[0] ? join(dir, entries[0]) : ''
  } catch {
    return ''
  }
}

function inferQuantFromFilename(fileName: string): string {
  const m = fileName.match(/\b((?:UD-)?(?:IQ|Q|TQ)[1-8]_[A-Z0-9_]+|BF16|F16|F32)\b/i)
  return m ? m[1].toUpperCase() : ''
}

function deriveDisplayAndShortName(rawName: string, fileName: string): { displayName: string; shortName: string } {
  const base = (rawName || fileName.replace(/-\d{5}-of-\d{5}\.gguf$/i, '').replace(/\.gguf$/i, ''))
    .replace(/[-_](?:UD-)?(?:IQ|Q|TQ)[1-8]_[A-Z0-9_]+$/i, '')
    .replace(/[-_](?:BF16|F16|F32|GGUF|it|QAT)$/gi, '')
    .trim()
  const displayName = base || 'Local-Model'
  const shortMatch = displayName.match(/^([A-Za-z]+\d+(?:\.\d+)?)/)
  const shortName = shortMatch ? shortMatch[1] : displayName.split(/[-_\s]/)[0] || displayName
  return { displayName, shortName }
}

export function scanGgufFile(rawPath: string): GgufScanResult {
  const t0 = performance.now()
  const ggufPath = expandTilde(rawPath.trim())
  if (!ggufPath || !existsSync(ggufPath)) {
    throw new Error(`GGUF file not found: ${ggufPath || '(empty path)'}`)
  }
  const st = statSync(ggufPath)
  if (!st.isFile() || st.size < 24) {
    throw new Error(`Not a valid GGUF file: ${ggufPath}`)
  }

  const kv = new Map<string, unknown>()
  const fd = openSync(ggufPath, 'r')
  let ggufVersion = 0
  try {
    const reader = new BinaryReader(fd, st.size)
    const magic = reader.u32()
    if (magic !== GGUF_MAGIC) {
      throw new Error(`Invalid GGUF magic header (got 0x${magic.toString(16)})`)
    }
    ggufVersion = reader.u32()
    if (ggufVersion < 2 || ggufVersion > 3) {
      throw new Error(`Unsupported GGUF version: ${ggufVersion} (expected v2 or v3)`)
    }
    const _tensorCount = reader.u64()
    const kvCount = reader.u64()
    if (kvCount > 100_000) {
      throw new Error(`Suspicious GGUF kv_count: ${kvCount}`)
    }
    for (let i = 0; i < kvCount; i++) {
      const key = reader.str()
      const vtype = reader.u32()
      const keep = shouldKeepKey(key)
      const val = readValue(reader, vtype, keep)
      if (keep) kv.set(key, val)
    }
  } finally {
    closeSync(fd)
  }

  const architecture = String(kv.get('general.architecture') ?? 'llama')
  const modelName = String(kv.get('general.name') ?? '')
  const maxLayers = Number(kv.get(`${architecture}.block_count`) ?? 32)
  const maxContextLength = Number(kv.get(`${architecture}.context_length`) ?? 65536)
  const maxExperts = Number(kv.get(`${architecture}.expert_count`) ?? 0)
  const defaultUsedExperts = Number(kv.get(`${architecture}.expert_used_count`) ?? (maxExperts > 0 ? 8 : 0))
  const isMoe = maxExperts > 0
  const fileTypeNum = Number(kv.get('general.file_type') ?? -1)
  const fileName = basename(ggufPath)
  const quantLabel = inferQuantFromFilename(fileName) || GGUF_FILE_TYPE_LABELS[fileTypeNum] || 'Q4_K_M'
  const sizeLabel = String(kv.get('general.size_label') ?? '')
  const chatTemplate = typeof kv.get('tokenizer.chat_template') === 'string'
    ? String(kv.get('tokenizer.chat_template'))
    : ''
  const hasChatTemplate = chatTemplate.length > 0
  const templateSupportsReasoningEffort = chatTemplate.includes('reasoning_effort')
  const { totalGb, shardCount } = detectShardsAndTotalGb(ggufPath)
  const mmprojPath = detectAdjacentMmproj(ggufPath)
  const { displayName, shortName } = deriveDisplayAndShortName(modelName, fileName)
  const onDemandTensorLoading: OnDemandTensorMode = architecture === 'qwen4exp' ? 'Enabled' : 'Auto'

  return {
    ggufPath,
    mmprojPath,
    architecture,
    modelName,
    displayName,
    shortName,
    quantLabel,
    sizeLabel,
    maxLayers,
    maxContextLength,
    isMoe,
    maxExperts,
    defaultUsedExperts,
    baseWeightsGb: totalGb,
    shardCount,
    onDemandTensorLoading,
    hasChatTemplate,
    templateSupportsReasoningEffort,
    ggufVersion,
    scanMs: Math.round((performance.now() - t0) * 10) / 10,
  }
}
