import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { scanGgufFile } from './gguf-scanner.ts'

/** Minimal synthetic GGUF v3 binary builder supporting all 13 KV types for testing */
class GgufBuilder {
  private parts: Uint8Array[] = []
  private kvs: Uint8Array[] = []

  private u32(v: number): Uint8Array {
    const b = Buffer.alloc(4)
    b.writeUInt32LE(v, 0)
    return b
  }
  private u64(v: bigint | number): Uint8Array {
    const b = Buffer.alloc(8)
    b.writeBigUInt64LE(BigInt(v), 0)
    return b
  }
  private strBytes(s: string): Uint8Array {
    const utf = Buffer.from(s, 'utf8')
    return Buffer.concat([this.u64(utf.byteLength), utf])
  }

  addString(key: string, val: string): this {
    this.kvs.push(Buffer.concat([this.strBytes(key), this.u32(8), this.strBytes(val)]))
    return this
  }
  addU32(key: string, val: number): this {
    this.kvs.push(Buffer.concat([this.strBytes(key), this.u32(4), this.u32(val)]))
    return this
  }
  addBool(key: string, val: boolean): this {
    this.kvs.push(Buffer.concat([this.strBytes(key), this.u32(7), Buffer.from([val ? 1 : 0])]))
    return this
  }
  addF32(key: string, val: number): this {
    const b = Buffer.alloc(4)
    b.writeFloatLE(val, 0)
    this.kvs.push(Buffer.concat([this.strBytes(key), this.u32(6), b]))
    return this
  }
  addF64(key: string, val: number): this {
    const b = Buffer.alloc(8)
    b.writeDoubleLE(val, 0)
    this.kvs.push(Buffer.concat([this.strBytes(key), this.u32(12), b]))
    return this
  }
  addStringArray(key: string, arr: string[]): this {
    const items = arr.map((s) => this.strBytes(s))
    this.kvs.push(Buffer.concat([this.strBytes(key), this.u32(9), this.u32(8), this.u64(arr.length), ...items]))
    return this
  }
  addU32Array(key: string, arr: number[]): this {
    const items = arr.map((n) => this.u32(n))
    this.kvs.push(Buffer.concat([this.strBytes(key), this.u32(9), this.u32(4), this.u64(arr.length), ...items]))
    return this
  }

  build(padBytes = 0): Uint8Array {
    const magic = Buffer.from('GGUF', 'ascii')
    const version = this.u32(3)
    const tensorCount = this.u64(0)
    const kvCount = this.u64(this.kvs.length)
    const pad = padBytes > 0 ? Buffer.alloc(padBytes) : Buffer.alloc(0)
    return Buffer.concat([magic, version, tensorCount, kvCount, ...this.kvs, pad])
  }
}

describe('GGUF Binary Header Scanner (3B-2)', () => {
  it('parses synthetic GGUF v3 header across KV types, sums multi-shards, detects adjacent mmproj, and auto-enables qwen4exp lazy mode', () => {
    const dir = mkdtempSync(join(tmpdir(), 'lh-gguf-scan-'))
    try {
      const shard1 = join(dir, 'Qwen4-35B-A3B-UD-IQ4_XS-00001-of-00002.gguf')
      const shard2 = join(dir, 'Qwen4-35B-A3B-UD-IQ4_XS-00002-of-00002.gguf')
      const mmprojQ8 = join(dir, 'mmproj-Q8_0.gguf')
      const mmprojBf16 = join(dir, 'mmproj-BF16.gguf')

      const buf = new GgufBuilder()
        .addString('general.architecture', 'qwen4exp')
        .addString('general.name', 'Qwen4-35B-A3B')
        .addString('general.size_label', '35B-A3B')
        .addU32('general.file_type', 30)
        .addU32('qwen4exp.block_count', 40)
        .addU32('qwen4exp.context_length', 1048576)
        .addU32('qwen4exp.expert_count', 256)
        .addU32('qwen4exp.expert_used_count', 8)
        .addBool('general.quantized', true)
        .addF32('qwen4exp.rope.freq_base', 10000000)
        .addF64('test.double_val', 3.14159)
        .addU32Array('tokenizer.ggml.token_type', [1, 1, 2, 3, 4])
        .addStringArray('tokenizer.ggml.tokens', ['<bos>', 'hello', 'world'])
        .addString('tokenizer.chat_template', '{% if reasoning_effort == "xhigh" %}think{% endif %}')
        .build(1024 * 1024) // ~1 MB shard 1

      writeFileSync(shard1, buf)
      writeFileSync(shard2, Buffer.alloc(2 * 1024 * 1024)) // ~2 MB shard 2
      writeFileSync(mmprojQ8, Buffer.alloc(64))
      writeFileSync(mmprojBf16, Buffer.alloc(64))

      const res = scanGgufFile(shard1)
      assert.equal(res.ggufVersion, 3)
      assert.equal(res.architecture, 'qwen4exp')
      assert.equal(res.displayName, 'Qwen4-35B-A3B')
      assert.equal(res.shortName, 'Qwen4')
      assert.equal(res.quantLabel, 'UD-IQ4_XS')
      assert.equal(res.sizeLabel, '35B-A3B')
      assert.equal(res.maxLayers, 40)
      assert.equal(res.maxContextLength, 1048576)
      assert.equal(res.isMoe, true)
      assert.equal(res.maxExperts, 256)
      assert.equal(res.defaultUsedExperts, 8)
      assert.equal(res.shardCount, 2)
      assert.equal(res.mmprojPath, mmprojBf16) // prefers BF16 over Q8_0
      assert.equal(res.onDemandTensorLoading, 'Enabled')
      assert.equal(res.hasChatTemplate, true)
      assert.equal(res.templateSupportsReasoningEffort, true)
      assert.ok(res.scanMs < 50)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('rejects files with invalid magic headers or missing paths', () => {
    const dir = mkdtempSync(join(tmpdir(), 'lh-gguf-bad-'))
    try {
      const badFile = join(dir, 'fake.gguf')
      writeFileSync(badFile, Buffer.from('NOT_A_GGUF_FILE_1234567890123456', 'ascii'))
      assert.throws(() => scanGgufFile(badFile), /Invalid GGUF magic header/)
      assert.throws(() => scanGgufFile(join(dir, 'missing.gguf')), /GGUF file not found/)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('scans live Qwen4-35B-A3B GGUF quickly when present on workstation', () => {
    const livePath = '/home/wannuwat_s/.lmstudio/models/unsloth/Qwen4-35B-A3B-GGUF/Qwen4-35B-A3B-UD-IQ4_XS-00001-of-00002.gguf'
    if (!existsSync(livePath)) return
    const res = scanGgufFile(livePath)
    assert.equal(res.architecture, 'qwen4exp')
    assert.ok(res.maxLayers >= 40 && res.maxLayers <= 42, `Unexpected maxLayers: ${res.maxLayers}`)
    assert.equal(res.shardCount, 2)
    assert.equal(res.onDemandTensorLoading, 'Enabled')
    assert.ok(res.baseWeightsGb > 15 && res.baseWeightsGb < 45, `Unexpected size: ${res.baseWeightsGb} GB`)
    assert.ok(res.scanMs < 100, `Live scan took ${res.scanMs}ms`)
  })
})
