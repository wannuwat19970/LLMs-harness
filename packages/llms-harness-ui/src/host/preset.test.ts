import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { defaultConfigForModel } from '../shared/model-registry.ts'
import { buildArgs, buildPresetIni, parseAndValidateOverrideArgs } from './preset.ts'

describe('preset.buildArgs snapshots (§5.2 tested defaults)', () => {
  it('Qwen4-35B-A3B uses --fit on with mmap + lazy-mode when autoFit is enabled', () => {
    const cfg = defaultConfigForModel('m/1', 'Qwen4-35B-A3B')
    assert.deepEqual(buildArgs(cfg), [
      '-m', cfg.ggufPath,
      '-c', '163840',
      '--fit', 'on',
      '-fa', 'on',
      '-ctk', 'q4_0',
      '-ctv', 'q4_0',
      '-t', '8',
      '-tb', '10',
      '-b', '1024',
      '-ub', '512',
      '-np', '1',
      '--load-mode', 'mmap',
      '--lazy-mode', 'on',
      '--mmproj', cfg.mmprojPath,
      '--no-mmproj-offload',
    ])
  })

  it('Qwen4-35B-A3B matches manual flags when autoFit is disabled', () => {
    const cfg = defaultConfigForModel('m/1', 'Qwen4-35B-A3B')
    cfg.autoFit = false
    assert.deepEqual(buildArgs(cfg), [
      '-m', cfg.ggufPath,
      '-c', '163840',
      '-ngl', '99',
      '--n-cpu-moe', '36',
      '-fa', 'on',
      '-ctk', 'q4_0',
      '-ctv', 'q4_0',
      '-t', '8',
      '-tb', '10',
      '-b', '1024',
      '-ub', '512',
      '-np', '1',
      '--load-mode', 'mmap',
      '--lazy-mode', 'on',
      '-ot', 'per_layer_token_embd=CPU',
      '--mmproj', cfg.mmprojPath,
      '--no-mmproj-offload',
    ])
  })

  it('Gemma4-26B-A4B uses --fit on when autoFit is enabled', () => {
    const cfg = defaultConfigForModel('m/2', 'Gemma4-26B-A4B')
    assert.deepEqual(buildArgs(cfg), [
      '-m', cfg.ggufPath,
      '-c', '163840',
      '--fit', 'on',
      '-fa', 'on',
      '-ctk', 'q4_0',
      '-ctv', 'q4_0',
      '-t', '8',
      '-tb', '10',
      '-b', '1024',
      '-ub', '1024',
      '-np', '1',
      '--mmproj', cfg.mmprojPath,
      '--no-mmproj-offload',
    ])
  })

  it('Qwen3.8-27B matches §5.2 tested flags exactly', () => {
    const cfg = defaultConfigForModel('m/3', 'Qwen3.8-27B')
    assert.deepEqual(buildArgs(cfg), [
      '-m', cfg.ggufPath,
      '-c', '65536',
      '-ngl', '20',
      '--no-kv-offload',
      '-fa', 'on',
      '-ctk', 'q8_0',
      '-ctv', 'q4_0',
      '-t', '8',
      '-tb', '10',
      '-b', '512',
      '-ub', '256',
      '-np', '1',
      '--mmproj', cfg.mmprojPath,
      '--no-mmproj-offload',
    ])
  })

  it('maps optional flags correctly (load-mode, seed, rope, override-kv, chat-template)', () => {
    const cfg = defaultConfigForModel('m/1', 'Qwen4-35B-A3B')
    cfg.tryMmap = false
    cfg.seedEnabled = true
    cfg.seed = 123
    cfg.numExperts = 6
    cfg.unifiedKvCache = true
    cfg.contextCheckpoints = 16
    cfg.ropeFreqBaseEnabled = true
    cfg.ropeFreqBase = 5000000
    cfg.ropeFreqScaleEnabled = true
    cfg.ropeFreqScale = 0.5
    cfg.chatTemplate = '{{ bos_token }}'
    const args = buildArgs(cfg, { chatTemplateFile: '/tmp/qwen.jinja' })

    assert.ok(args.includes('--load-mode'))
    assert.equal(args[args.indexOf('--load-mode') + 1], 'none')
    assert.ok(args.includes('--seed'))
    assert.equal(args[args.indexOf('--seed') + 1], '123')
    assert.ok(args.includes('--override-kv'))
    assert.equal(args[args.indexOf('--override-kv') + 1], 'qwen4exp.expert_used_count=int:6')
    assert.ok(args.includes('--kv-unified'))
    assert.ok(args.includes('--ctx-checkpoints'))
    assert.equal(args[args.indexOf('--ctx-checkpoints') + 1], '16')
    assert.ok(args.includes('--rope-freq-base'))
    assert.ok(args.includes('--rope-freq-scale'))
    assert.ok(args.includes('--jinja'))
    assert.ok(args.includes('--chat-template-file'))
    assert.equal(args[args.indexOf('--chat-template-file') + 1], '/tmp/qwen.jinja')
  })

  it('omits --override-kv when numExperts equals GGUF default', () => {
    const cfg = defaultConfigForModel('m/1', 'Qwen4-35B-A3B')
    assert.equal(cfg.numExperts, 8)
    assert.ok(!buildArgs(cfg).includes('--override-kv'))
  })
})

describe('llamaArgsOverride parsing and validation', () => {
  it('parses quoted arguments and appends them last', () => {
    const parsed = parseAndValidateOverrideArgs('--temp 0.6 --reasoning-budget-message "Done thinking"')
    assert.deepEqual(parsed, ['--temp', '0.6', '--reasoning-budget-message', 'Done thinking'])

    const cfg = defaultConfigForModel('m/2', 'Gemma4-26B-A4B')
    cfg.llamaArgsOverrideEnabled = true
    cfg.llamaArgsOverride = '--temp 0.7 --top-p 0.9'
    const args = buildArgs(cfg)
    assert.deepEqual(args.slice(-4), ['--temp', '0.7', '--top-p', '0.9'])
  })

  it('rejects --host, --port, and --models-* flags', () => {
    assert.throws(() => parseAndValidateOverrideArgs('--host 0.0.0.0'), /not allowed/i)
    assert.throws(() => parseAndValidateOverrideArgs('--port=9000'), /not allowed/i)
    assert.throws(() => parseAndValidateOverrideArgs('--models-max 4'), /not allowed/i)
    assert.throws(() => parseAndValidateOverrideArgs('--models-preset /tmp/x.ini'), /not allowed/i)
    assert.throws(() => parseAndValidateOverrideArgs('--no-models-autoload'), /not allowed/i)
    assert.throws(() => parseAndValidateOverrideArgs('--temp "unclosed'), /unclosed quote/i)
  })

  it('generates router-preset.ini with header warning and all 3 sections', () => {
    const ini = buildPresetIni([
      defaultConfigForModel('m/1', 'Qwen4-35B-A3B'),
      defaultConfigForModel('m/2', 'Gemma4-26B-A4B'),
      defaultConfigForModel('m/3', 'Qwen3.8-27B'),
    ])
    assert.match(ini, /DO NOT HAND-EDIT/i)
    assert.match(ini, /\[qwen4-35b-a3b\]/)
    assert.match(ini, /\[gemma4-26b-a4b\]/)
    assert.match(ini, /\[qwen3\.8-27b\]/)
    assert.match(ini, /load-mode = mmap/)
    assert.match(ini, /lazy-mode = on/)
    assert.match(ini, /fit = on/)
    assert.match(ini, /ctx-size = 163840/)
    assert.match(ini, /ctx-size = 65536/)
    assert.match(ini, /no-kv-offload = true/)
    assert.match(ini, /reasoning-format = deepseek/)
  })
})
