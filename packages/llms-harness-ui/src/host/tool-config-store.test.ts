import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { GEMMA_FORBIDDEN_TOOLS, ToolConfigStore } from './tool-config-store.ts'
import { syncModelsToCordisPatch } from './cordis-patch-sync.ts'
import { defaultConfigForModel } from '../shared/model-registry.ts'

describe('ToolConfigStore & CordisPatchSync (3B-2)', () => {
  it('persists tool policy & description overrides and hard-locks GEMMA_FORBIDDEN_TOOLS', () => {
    const dir = mkdtempSync(join(tmpdir(), 'lh-tool-cfg-'))
    try {
      const store = new ToolConfigStore(dir)

      // Defaults
      assert.equal(store.isToolEnabled('planner', 'bash'), true)
      assert.equal(store.isToolEnabled('assistant', 'vault_write'), true)
      assert.equal(store.isToolEnabled('assistant', 'bash'), false)
      assert.equal(store.isHardLockedOff('assistant', 'bash'), true)
      assert.equal(store.isHardLockedOff('casual', 'run_gpu_job'), true)
      assert.equal(store.isHardLockedOff('planner', 'bash'), false)

      // Trying to enable ANY Gemma-forbidden tool throws for assistant & casual
      for (const bad of ['bash', 'write', 'edit', 'run_gpu_job', 'visual_check', 'discord_send']) {
        assert.ok(GEMMA_FORBIDDEN_TOOLS.has(bad))
        assert.throws(() => store.setToolEnabled('assistant', bad, true), /hard-locked read-only/)
        assert.throws(() => store.setToolEnabled('casual', bad, true), /hard-locked read-only/)
      }

      // Valid toggle persists across reload
      store.setToolEnabled('planner', 'todo_write', false)
      assert.equal(store.isToolEnabled('planner', 'todo_write'), false)

      // Tampering with tool-policy.json on disk to enable bash for assistant is sanitized on load!
      const raw = JSON.parse(readFileSync(store.policyPath, 'utf8')) as {
        version: number
        overrides: Record<string, Record<string, boolean>>
      }
      raw.overrides.assistant.bash = true
      raw.overrides.casual.write = true
      writeFileSync(store.policyPath, JSON.stringify(raw, null, 2), 'utf8')

      const reloaded = new ToolConfigStore(dir)
      assert.equal(reloaded.isToolEnabled('planner', 'todo_write'), false)
      assert.equal(reloaded.isToolEnabled('assistant', 'bash'), false)
      assert.equal(reloaded.isToolEnabled('casual', 'write'), false)

      // Reset role policy restores defaults
      reloaded.resetRolePolicy('planner')
      assert.equal(reloaded.isToolEnabled('planner', 'todo_write'), true)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('applies description-only overrides without mutating parameter names, types, enums, or required fields', () => {
    const dir = mkdtempSync(join(tmpdir(), 'lh-tool-ov-'))
    try {
      const store = new ToolConfigStore(dir)
      store.setToolDescriptionOverride('vault_write', {
        description: 'Custom description for vault_write.',
        paramDescriptions: {
          path: 'Custom path description.',
          injected_nonexistent_param: 'Should be ignored!',
        },
      })

      const originalTools = [
        {
          type: 'function',
          function: {
            name: 'vault_write',
            description: 'Original description',
            parameters: {
              type: 'object',
              required: ['path', 'mode'],
              properties: {
                path: { type: 'string', description: 'Original path desc' },
                mode: { type: 'string', enum: ['create', 'append'], description: 'Original mode desc' },
              },
            },
          },
        },
      ]

      const overridden = store.applyDescriptionOverridesToOpenAiTools(originalTools) as typeof originalTools
      const fn = overridden[0]!.function
      assert.equal(fn.description, 'Custom description for vault_write.')
      assert.equal(fn.parameters.properties.path.description, 'Custom path description.')
      assert.equal(fn.parameters.properties.mode.description, 'Original mode desc')
      // Locked schema fields untouched & nonexistent param NOT injected
      assert.deepEqual(fn.parameters.required, ['path', 'mode'])
      assert.deepEqual(fn.parameters.properties.mode.enum, ['create', 'append'])
      assert.equal('injected_nonexistent_param' in fn.parameters.properties, false)
      // Original object was not mutated in place
      assert.equal(originalTools[0]!.function.description, 'Original description')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('surgically updates name and contextWindow in cordis.patch.yml while keeping all other blocks untouched', () => {
    const dir = mkdtempSync(join(tmpdir(), 'lh-cordis-sync-'))
    try {
      const patchPath = join(dir, 'cordis.patch.yml')
      const sample = [
        '- id: preset-cordis',
        '  disabled: true',
        '- id: llm-pi-ai',
        '  config:',
        '    providers:',
        '      m:',
        '        models:',
        '          - id: "1"',
        '            name: Qwen4-35B-A3B',
        '            contextWindow: 163840',
        '          - id: "3"',
        '            name: Qwen3.8-27B',
        '            contextWindow: 65536',
        '- id: ui-theme',
        '  config:',
        '    preference: system',
        '',
      ].join('\n')
      writeFileSync(patchPath, sample, 'utf8')

      const m1 = defaultConfigForModel('m/1', 'Qwen4-35B-A3B')
      const m3 = { ...defaultConfigForModel('m/3', 'Qwen3.8-27B'), displayName: 'Qwen4-27B-Dense', contextLength: 131072 }

      const res = syncModelsToCordisPatch([m1, m3], patchPath)
      assert.equal(res.updated, true)
      const after = readFileSync(patchPath, 'utf8')
      assert.match(after, /- id: "3"\n\s+name: Qwen4-27B-Dense\n\s+contextWindow: 131072/)
      assert.match(after, /- id: "1"\n\s+name: Qwen4-35B-A3B\n\s+contextWindow: 163840/)
      assert.match(after, /- id: preset-cordis\n  disabled: true/)
      assert.match(after, /- id: ui-theme\n  config:\n    preference: system/)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
