import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { resolveModelEntry, toDshModelId, toRouterName } from './model-registry.ts'
import { applyEffortToRequestBody, mapEffortToRequestPatch } from './effort.ts'
import {
  BUILDER_ALLOWED_TOOLS,
  CASUAL_ALLOWED_TOOLS,
  PLANNER_ALLOWED_TOOLS,
  filterRequestToolsForModel,
  getCasualDshDenyList,
  getGemmaDshDenyList,
  getModelDshDenyList,
  isMutatingTool,
  isToolAllowedInCasualMode,
} from './tool-policy.ts'
import { evaluateSwitchFit } from './fit.ts'

describe('model registry & ID mapping', () => {
  it('maps DSH ids, modelKeys, slugs, and display names to router names', () => {
    assert.equal(toRouterName('1'), 'qwen4-35b-a3b')
    assert.equal(toRouterName('m/1'), 'qwen4-35b-a3b')
    assert.equal(toRouterName('Qwen4-35B-A3B'), 'qwen4-35b-a3b')
    assert.equal(toRouterName('Qwen4-35B-A3B-UD-IQ4_XS'), 'qwen4-35b-a3b')
    assert.equal(toRouterName('Qwen3.6-35B-A3B'), 'qwen4-35b-a3b')

    assert.equal(toRouterName('2'), 'gemma4-26b-a4b')
    assert.equal(toRouterName('m/2'), 'gemma4-26b-a4b')
    assert.equal(toRouterName('Gemma4-26B-A4B'), 'gemma4-26b-a4b')

    assert.equal(toRouterName('3'), 'qwen3.8-27b')
    assert.equal(toRouterName('m/3'), 'qwen3.8-27b')
    assert.equal(toRouterName('Qwen3.8-27B'), 'qwen3.8-27b')

    assert.equal(toDshModelId('gemma4-26b-a4b'), '2')
    assert.equal(resolveModelEntry('3')?.maxLayers, 65)
  })
})

describe('effort mapping (B1)', () => {
  it('maps MoE budgets (Qwen4 & Gemma4) in preferred mode with Qwen4 template effort protection', () => {
    for (const model of ['1', '2']) {
      assert.deepEqual(mapEffortToRequestPatch(model, 'none'), {
        effort: 'off',
        budget: 0,
        chatTemplateKwargs: { enable_thinking: false },
        reasoningBudgetTokens: 0,
      })
      assert.equal(mapEffortToRequestPatch(model, undefined).effort, 'off')
      assert.equal(mapEffortToRequestPatch(model, 'low').reasoningBudgetTokens, 1024)
      assert.equal(mapEffortToRequestPatch(model, 'medium').reasoningBudgetTokens, 4096)
      assert.equal(mapEffortToRequestPatch(model, 'high').reasoningBudgetTokens, 16384)
    }
    // Gemma4 strips reasoning_effort
    assert.equal(mapEffortToRequestPatch('2', 'high').reasoningEffortWire, undefined)
    // Qwen4 accepts low | high | xhigh (rejects medium!)
    assert.equal(mapEffortToRequestPatch('1', 'off').reasoningEffortWire, undefined)
    assert.equal(mapEffortToRequestPatch('1', 'low').reasoningEffortWire, 'low')
    assert.equal(mapEffortToRequestPatch('1', 'medium').reasoningEffortWire, 'high')
    assert.equal(mapEffortToRequestPatch('1', 'high').reasoningEffortWire, 'xhigh')
  })

  it('maps Dense budgets (Qwen3.8) and protects Qwen3.8 template from "high"', () => {
    const off = mapEffortToRequestPatch('3', 'off')
    assert.equal(off.reasoningBudgetTokens, 0)
    assert.equal(off.chatTemplateKwargs.enable_thinking, false)
    assert.equal(off.reasoningEffortWire, undefined)

    const low = mapEffortToRequestPatch('3', 'low')
    assert.equal(low.reasoningBudgetTokens, 1024)
    assert.equal(low.reasoningEffortWire, 'low')

    const med = mapEffortToRequestPatch('3', 'medium')
    assert.equal(med.reasoningBudgetTokens, 2560)
    assert.equal(med.reasoningEffortWire, 'medium')

    const high = mapEffortToRequestPatch('3', 'high')
    assert.equal(high.reasoningBudgetTokens, 6144)
    assert.equal(high.reasoningEffortWire, 'xhigh')
  })

  it('supports fallback mode when reasoning budgets are unavailable', () => {
    const on = mapEffortToRequestPatch('2', 'medium', { budgetSupported: false })
    assert.equal(on.budget, null)
    assert.equal(on.reasoningBudgetTokens, undefined)
    assert.deepEqual(on.chatTemplateKwargs, { enable_thinking: true })

    const off = mapEffortToRequestPatch('2', 'off', { budgetSupported: false })
    assert.equal(off.reasoningBudgetTokens, undefined)
    assert.deepEqual(off.chatTemplateKwargs, { enable_thinking: false })
  })

  it('mutates request body cleanly and strips unsupported reasoning_effort', () => {
    const body: Record<string, unknown> = {
      model: '2',
      reasoning_effort: 'high',
      messages: [],
    }
    applyEffortToRequestBody(body, '2', { budgetSupported: true })
    assert.equal(body.reasoning_effort, undefined)
    assert.equal(body.reasoning_budget_tokens, 16384)
    assert.deepEqual(body.chat_template_kwargs, { enable_thinking: true })
  })
})

describe('tool policy filter (B3)', () => {
  const sampleTools = [
    { type: 'function', function: { name: 'read', parameters: {} } },
    { type: 'function', function: { name: 'read_image', parameters: {} } },
    { type: 'function', function: { name: 'glob', parameters: {} } },
    { type: 'function', function: { name: 'grep', parameters: {} } },
    { type: 'function', function: { name: 'write', parameters: {} } },
    { type: 'function', function: { name: 'edit', parameters: {} } },
    { type: 'function', function: { name: 'apply_patch', parameters: {} } },
    { type: 'function', function: { name: 'bash', parameters: {} } },
    { type: 'function', function: { name: 'run_code', parameters: {} } },
    { type: 'function', function: { name: 'terminal_open', parameters: {} } },
  ]

  it('Gemma drops all mutating/exec tools and cleans up dropped tool_choice', () => {
    const res = filterRequestToolsForModel(
      '2',
      sampleTools,
      { type: 'function', function: { name: 'write' } },
    )
    assert.equal(res.filtered, true)
    assert.deepEqual(
      res.tools?.map(t => (t as { function: { name: string } }).function.name),
      ['read', 'read_image', 'glob', 'grep'],
    )
    assert.deepEqual(res.droppedNames, ['write', 'edit', 'apply_patch', 'bash', 'run_code', 'terminal_open'])
    assert.equal(res.toolChoice, undefined)
  })

  it('Gemma keeps tool_choice when it names an allowed tool', () => {
    const tc = { type: 'function', function: { name: 'read' } }
    const res = filterRequestToolsForModel('gemma4-26b-a4b', sampleTools, tc)
    assert.deepEqual(res.toolChoice, tc)
  })

  it('Qwen3.6 (Planner) and Qwen3.8 (Builder) keep curated coding/goal/ask tools and drop DSH orchestration bloat', () => {
    const withBloat = [
      ...sampleTools,
      { type: 'function', function: { name: 'ask_user_question', parameters: {} } },
      { type: 'function', function: { name: 'create_goal', parameters: {} } },
      { type: 'function', function: { name: 'job_output', parameters: {} } },
      { type: 'function', function: { name: 'workflow', parameters: {} } },
      { type: 'function', function: { name: 'subagent', parameters: {} } },
      { type: 'function', function: { name: 'plugin_manager', parameters: {} } },
      { type: 'function', function: { name: 'schedule_create', parameters: {} } },
      { type: 'function', function: { name: 'web_search', parameters: {} } },
    ]
    const tc = { type: 'function', function: { name: 'bash' } }

    // Qwen3.6 (Planner): keeps core coding + ask + goals + web_search, drops job_output & orchestration bloat
    const plannerRes = filterRequestToolsForModel('1', withBloat, tc)
    assert.equal(plannerRes.filtered, true)
    const plannerKept = plannerRes.tools?.map(t => (t as { function: { name: string } }).function.name) ?? []
    assert.ok(plannerKept.includes('bash'))
    assert.ok(plannerKept.includes('edit'))
    assert.ok(plannerKept.includes('ask_user_question'))
    assert.ok(plannerKept.includes('create_goal'))
    assert.ok(plannerKept.includes('web_search'))
    assert.ok(!plannerKept.includes('job_output'))
    assert.ok(!plannerKept.includes('workflow'))
    assert.ok(!plannerKept.includes('subagent'))
    assert.ok(!plannerKept.includes('plugin_manager'))
    assert.deepEqual(plannerRes.toolChoice, tc)
    assert.equal(PLANNER_ALLOWED_TOOLS.length, 23)

    // Qwen3.8 (Builder): keeps core coding + ask + goals + job_output + web_search + vault_search, drops orchestration bloat
    const builderRes = filterRequestToolsForModel('3', withBloat, tc)
    assert.equal(builderRes.filtered, true)
    const builderKept = builderRes.tools?.map(t => (t as { function: { name: string } }).function.name) ?? []
    assert.ok(builderKept.includes('bash'))
    assert.ok(builderKept.includes('job_output'))
    assert.ok(builderKept.includes('ask_user_question'))
    assert.ok(builderKept.includes('create_goal'))
    assert.ok(builderKept.includes('web_search'))
    assert.ok(!builderKept.includes('workflow'))
    assert.ok(!builderKept.includes('subagent'))
    assert.ok(!builderKept.includes('schedule_create'))
    assert.equal(BUILDER_ALLOWED_TOOLS.length, 24)
  })

  it('DSH deny list excludes run_code and allowed tools per model', () => {
    const denyGemma = getGemmaDshDenyList(['read', 'glob', 'write', 'edit', 'bash', 'vault_write', 'schedule', 'schedule_list', 'run_code'])
    assert.deepEqual(denyGemma, ['write', 'edit', 'bash', 'schedule_list'])

    const denyPlanner = getModelDshDenyList('1', ['read', 'bash', 'create_goal', 'vault_write', 'schedule', 'job_output', 'workflow', 'subagent', 'run_code'])
    assert.deepEqual(denyPlanner, ['schedule', 'job_output', 'workflow', 'subagent'])

    const denyBuilder = getModelDshDenyList('3', ['read', 'bash', 'create_goal', 'vault_search', 'vault_read', 'vault_write', 'job_output', 'workflow', 'subagent', 'run_code'])
    assert.deepEqual(denyBuilder, ['vault_read', 'vault_write', 'workflow', 'subagent'])

    assert.equal(isMutatingTool('write'), true)
    assert.equal(isMutatingTool('bash'), true)
    assert.equal(isMutatingTool('vault_write'), true)
    assert.equal(isMutatingTool('schedule'), true)
    assert.equal(isMutatingTool('vault_search'), false)
    assert.equal(isMutatingTool('vault_read'), false)
    assert.equal(isMutatingTool('read'), false)
    assert.equal(isMutatingTool('grep'), false)
  })
})

describe('mid-chat switch fit check & time estimate (B5)', () => {
  it('enforces exact context boundary with outputReserve capped at 16384', () => {
    // Qwen3.8 ctx=65536, maxTokens=16384 -> outputReserve=16384 -> max input = 49152
    const exactFit = evaluateSwitchFit({
      tokens: 49152,
      targetModel: '3',
      isTargetLoaded: true,
    })
    assert.equal(exactFit.fits, true)
    assert.equal(exactFit.outputReserve, 16384)
    assert.equal(exactFit.fitFailMessage, undefined)

    const oneOver = evaluateSwitchFit({
      tokens: 49153,
      targetModel: '3',
      isTargetLoaded: true,
    })
    assert.equal(oneOver.fits, false)
    assert.equal(oneOver.fitFailMessage, 'Too large for Qwen3.8 (64K)')
  })

  it('caps outputReserve at 16384 even when model maxTokens is 32768', () => {
    const res = evaluateSwitchFit({
      tokens: 147456, // 163840 - 16384
      targetModel: '2',
      isTargetLoaded: true,
    })
    assert.equal(res.outputReserve, 16384)
    assert.equal(res.fits, true)
  })

  it('estimates re-read time with known/unknown load time and default prefill', () => {
    const unloadedUnknown = evaluateSwitchFit({
      tokens: 42000,
      targetModel: '2', // default prefill 945 t/s -> ~44.4s
      isTargetLoaded: false,
    })
    assert.equal(unloadedUnknown.fits, true)
    assert.equal(unloadedUnknown.includesUnknownLoadTime, true)
    assert.equal(unloadedUnknown.formattedTokens, '42K')
    assert.equal(unloadedUnknown.formattedTime, '44s + load time')

    const unloadedKnown = evaluateSwitchFit({
      tokens: 42000,
      targetModel: '2',
      measuredLoadSeconds: 6,
      isTargetLoaded: false,
    })
    assert.equal(unloadedKnown.includesUnknownLoadTime, false)
    assert.equal(unloadedKnown.formattedTime, '50s')

    const slowLong = evaluateSwitchFit({
      tokens: 20000,
      targetModel: '3',
      measuredPrefillTps: 100,
      isTargetLoaded: true,
    })
    assert.equal(slowLong.formattedTime, '3 min')
  })
})

describe('No Workspace (casual mode) tool policy', () => {
  it('allows web_search, web_fetch, ask_user_question, and per-model Vault/Schedule tools while denying workspace/coding tools', () => {
    assert.deepEqual([...CASUAL_ALLOWED_TOOLS], [
      'web_search',
      'web_fetch',
      'vault_search',
      'vault_read',
      'vault_write',
      'schedule',
      'ask_user_question',
    ])
    assert.equal(isToolAllowedInCasualMode('web_search'), true)
    assert.equal(isToolAllowedInCasualMode('web_fetch'), true)
    assert.equal(isToolAllowedInCasualMode('vault_search'), true)
    assert.equal(isToolAllowedInCasualMode('ask_user_question', '1'), true)
    assert.equal(isToolAllowedInCasualMode('ask_user_question', '2'), true)
    assert.equal(isToolAllowedInCasualMode('schedule', '2'), true)
    assert.equal(isToolAllowedInCasualMode('schedule', '1'), false)
    assert.equal(isToolAllowedInCasualMode('read'), false)
    assert.equal(isToolAllowedInCasualMode('write'), false)
    assert.equal(isToolAllowedInCasualMode('bash'), false)
    assert.equal(isToolAllowedInCasualMode('working_directory'), false)

    const deny = getCasualDshDenyList([
      'web_search',
      'web_fetch',
      'vault_search',
      'read',
      'write',
      'edit',
      'bash',
      'working_directory',
      'run_code',
    ])
    assert.deepEqual(deny, ['read', 'write', 'edit', 'bash', 'working_directory'])

    // Proxy-level casual filtering also strips scope-local bash & schedule from Qwen3.6
    const casualFilter = filterRequestToolsForModel(
      '1',
      [
        { type: 'function', function: { name: 'web_search', parameters: {} } },
        { type: 'function', function: { name: 'web_fetch', parameters: {} } },
        { type: 'function', function: { name: 'vault_search', parameters: {} } },
        { type: 'function', function: { name: 'schedule', parameters: {} } },
        { type: 'function', function: { name: 'bash', parameters: {} } },
      ],
      'auto',
      { casual: true },
    )
    assert.equal(casualFilter.filtered, true)
    assert.deepEqual(casualFilter.droppedNames, ['schedule', 'bash'])
    assert.equal(casualFilter.tools?.length, 3)
  })
})

describe('Architecture-aware effort mapping (3B-2)', () => {
  it('drives Jinja reasoning_effort from live GGUF architecture so swapping m/3 to qwen4exp works automatically', () => {
    const bodySwapped: Record<string, unknown> = { reasoning_effort: 'medium' }
    applyEffortToRequestBody(bodySwapped, '3', {
      budgetSupported: true,
      architecture: 'qwen4exp',
      isMoe: false,
    })
    assert.equal(bodySwapped.reasoning_effort, 'high')
    assert.equal(bodySwapped.reasoning_budget_tokens, 2560)

    const bodyGemmaArch: Record<string, unknown> = { reasoning_effort: 'high' }
    applyEffortToRequestBody(bodyGemmaArch, '1', {
      budgetSupported: true,
      architecture: 'gemma4',
      isMoe: true,
    })
    assert.equal('reasoning_effort' in bodyGemmaArch, false)
  })
})
