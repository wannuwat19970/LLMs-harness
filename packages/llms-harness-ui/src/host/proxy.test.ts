import { describe, it, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import type { EngineState, RequestTelemetry } from '../shared/types.ts'
import { HarnessProxy } from './proxy.ts'
import { inspectEventsForRetry, inspectEventsForTurnMemories } from './retry-inspector.ts'

function listenRandom(server: Server): Promise<number> {
  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      resolve((server.address() as AddressInfo).port)
    })
  })
}

describe('HarnessProxy: not-loaded 409 guard, SSE streaming, usage normalization, abort propagation', () => {
  const serversToClose: Array<() => Promise<void>> = []

  after(async () => {
    for (const close of serversToClose) await close()
  })

  it('returns exact OpenAI-style 409 error JSON when idle, loading, wrong model, or engine down', async () => {
    let currentState: EngineState = { status: 'idle', budgetSupported: true }
    const proxy = new HarnessProxy({
      port: 0,
      engine: {
        getState: () => currentState,
        getRouterPort: () => 59999,
        getModelConfig: () => ({ contextLength: 163840, reasoningBudgetMessage: '' }),
        isDebugBodiesEnabled: () => false,
        setPort1234Error: () => {},
      },
      onTelemetry: () => {},
    })
    const res = await proxy.start()
    assert.equal(res.ok, true)
    const port = proxy.getBoundPort()!
    serversToClose.push(() => proxy.stop())

    // 1. Idle (no model loaded)
    const rIdle = await fetch(`http://127.0.0.1:${port}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model: '1', messages: [{ role: 'user', content: 'hi' }] }),
    })
    assert.equal(rIdle.status, 409)
    assert.deepEqual(await rIdle.json(), {
      error: {
        message: 'No model loaded. Pick one from the model selector.',
        type: 'model_not_loaded',
        code: 'model_not_loaded',
      },
    })

    // 2. Loading
    currentState = { status: 'loading', modelId: '1', routerName: 'qwen4-35b-a3b' }
    const rLoading = await fetch(`http://127.0.0.1:${port}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model: '1', messages: [{ role: 'user', content: 'hi' }] }),
    })
    assert.equal(rLoading.status, 409)
    const jLoading = (await rLoading.json()) as { error: { message: string } }
    assert.equal(jLoading.error.message, 'Qwen4-35B-A3B is still loading. Try again in a moment.')

    // 3. Different model loaded
    currentState = { status: 'ready', modelId: '2', routerName: 'gemma4-26b-a4b' }
    const rWrong = await fetch(`http://127.0.0.1:${port}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model: '3', messages: [{ role: 'user', content: 'hi' }] }),
    })
    assert.equal(rWrong.status, 409)
    const jWrong = (await rWrong.json()) as { error: { message: string } }
    assert.equal(
      jWrong.error.message,
      "Qwen3.8-27B isn't loaded (Gemma4-26B-A4B is). Pick it from the model selector.",
    )

    // 4. Engine down
    currentState = { status: 'engine_down' }
    const rDown = await fetch(`http://127.0.0.1:${port}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model: '1', messages: [{ role: 'user', content: 'hi' }] }),
    })
    assert.equal(rDown.status, 409)
    const jDown = (await rDown.json()) as { error: { message: string } }
    assert.equal(jDown.error.message, "Engine isn't running. Check the model selector for details.")
  })

  it('streams SSE chunks unbuffered, rewrites model/effort/tools, normalizes cached_tokens, and propagates aborts', async () => {
    let capturedBody: Record<string, unknown> | null = null
    let upstreamSawAbort = false
    let holdAbortStream = false

    const fakeUpstream = createServer((req, res) => {
      const chunks: Uint8Array[] = []
      req.on('data', (c: Uint8Array) => chunks.push(c))
      req.on('end', () => {
        capturedBody = JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>
        res.writeHead(200, {
          'content-type': 'text/event-stream; charset=utf-8',
          'cache-control': 'no-cache',
        })
        res.flushHeaders()

        if (holdAbortStream) {
          res.write('data: {"choices":[{"index":0,"delta":{"content":"start"}}]}\n\n')
          req.on('close', () => {
            if (!res.writableEnded) upstreamSawAbort = true
          })
          res.on('close', () => {
            if (!res.writableEnded) upstreamSawAbort = true
          })
          return
        }

        // Send chunk 1 immediately, chunk 2 after 40ms, then final chunk with timings.cache_n but missing prompt_tokens_details
        res.write('data: {"choices":[{"index":0,"delta":{"reasoning_content":"step 1"}}]}\n\n')
        setTimeout(() => {
          res.write('data: {"choices":[{"index":0,"delta":{"content":"hello"}}]}\n\n')
        }, 40)
        setTimeout(() => {
          res.write(
            'data: {"choices":[],"usage":{"prompt_tokens":200,"completion_tokens":12,"total_tokens":212},"timings":{"cache_n":150,"prompt_n":50,"prompt_per_second":900,"predicted_n":12,"predicted_per_second":42.5}}\n\n',
          )
          res.write('data: [DONE]\n\n')
          res.end()
        }, 80)
      })
    })
    const upstreamPort = await listenRandom(fakeUpstream)
    serversToClose.push(() => new Promise(r => fakeUpstream.close(() => r())))

    const telemetryEvents: RequestTelemetry[] = []
    const proxy = new HarnessProxy({
      port: 0,
      engine: {
        getState: () => ({ status: 'ready', modelId: '2', routerName: 'gemma4-26b-a4b', budgetSupported: true }),
        getRouterPort: () => upstreamPort,
        getModelConfig: () => ({ contextLength: 163840, reasoningBudgetMessage: '' }),
        isDebugBodiesEnabled: () => false,
        setPort1234Error: () => {},
      },
      onTelemetry: (rec) => telemetryEvents.push(rec),
    })
    await proxy.start()
    const proxyPort = proxy.getBoundPort()!
    serversToClose.push(() => proxy.stop())

    // 1. Streaming + unbuffered arrival + normalization + Gemma tool drop
    const r = await fetch(`http://127.0.0.1:${proxyPort}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model: '2',
        stream: true,
        reasoning_effort: 'low',
        tools: [
          { type: 'function', function: { name: 'read', parameters: {} } },
          { type: 'function', function: { name: 'bash', parameters: {} } },
          { type: 'function', function: { name: 'write', parameters: {} } },
        ],
        tool_choice: { type: 'function', function: { name: 'write' } },
        messages: [{ role: 'user', content: 'hi' }],
      }),
    })
    assert.equal(r.status, 200)
    const reader = r.body!.getReader()
    const decoder = new TextDecoder()
    const chunkTimes: number[] = []
    let fullSse = ''
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      chunkTimes.push(Date.now())
      fullSse += decoder.decode(value, { stream: true })
    }

    // Verify unbuffered multi-chunk delivery (first chunk arrived before final 80ms chunk)
    assert.ok(chunkTimes.length >= 2, `Expected >=2 streamed chunks, got ${chunkTimes.length}`)
    assert.ok(chunkTimes[chunkTimes.length - 1] - chunkTimes[0] >= 25, 'Chunks should arrive incrementally, not buffered')

    // Verify rewritten upstream body
    assert.ok(capturedBody)
    assert.equal((capturedBody as Record<string, unknown>).model, 'gemma4-26b-a4b')
    assert.equal((capturedBody as Record<string, unknown>).cache_prompt, true)
    assert.equal((capturedBody as Record<string, unknown>).reasoning_budget_tokens, 1024)
    assert.deepEqual((capturedBody as Record<string, unknown>).chat_template_kwargs, { enable_thinking: true })
    assert.equal((capturedBody as Record<string, unknown>).tool_choice, undefined)
    assert.equal(((capturedBody as Record<string, unknown>).tools as unknown[]).length, 1)

    // Verify usage normalization injected prompt_tokens_details.cached_tokens = 150
    assert.match(fullSse, /"cached_tokens":150/)
    assert.match(fullSse, /"reasoning_content":"step 1"/)

    // Verify telemetry captured
    assert.equal(telemetryEvents.length, 1)
    assert.equal(telemetryEvents[0].cachedTokens, 150)
    assert.equal(telemetryEvents[0].decodeTps, 42.5)
    assert.equal(telemetryEvents[0].prefillTps, 900)

    // 2. Abort propagation: client aborts mid-stream -> upstream detects close
    holdAbortStream = true
    const ac = new AbortController()
    const rAbort = await fetch(`http://127.0.0.1:${proxyPort}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      signal: ac.signal,
      body: JSON.stringify({ model: '2', stream: true, messages: [{ role: 'user', content: 'stream forever' }] }),
    })
    const abortReader = rAbort.body!.getReader()
    await abortReader.read() // read first chunk
    ac.abort()
    await new Promise(resolve => setTimeout(resolve, 100))
    assert.equal(upstreamSawAbort, true, 'Upstream must see connection close on client abort')
  })

  it('enforces No Workspace casual tool policy and Zone-A blocks on preset-minimal via host step context, without misclassifying real workspaces', async () => {
    const capturedBodies: Array<Record<string, unknown>> = []
    const fakeUpstream = createServer((req, res) => {
      const chunks: Uint8Array[] = []
      req.on('data', (c: Uint8Array) => chunks.push(c))
      req.on('end', () => {
        capturedBodies.push(JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>)
        const payload = JSON.stringify({
          choices: [{ index: 0, message: { role: 'assistant', content: 'ok' } }],
          usage: { prompt_tokens: 50, completion_tokens: 2, total_tokens: 52 },
        })
        res.writeHead(200, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(payload) })
        res.end(payload)
      })
    })
    const upstreamPort = await listenRandom(fakeUpstream)
    serversToClose.push(() => new Promise(r => fakeUpstream.close(() => r())))

    const proxy = new HarnessProxy({
      port: 0,
      engine: {
        getState: () => ({ status: 'ready', modelId: '1', routerName: 'qwen4-35b-a3b', budgetSupported: true }),
        getRouterPort: () => upstreamPort,
        getModelConfig: () => ({ contextLength: 163840, reasoningBudgetMessage: '' }),
        isDebugBodiesEnabled: () => false,
        setPort1234Error: () => {},
        getActiveStepContext: () => ({ casual: true, updatedAt: Date.now() }),
      },
      onTelemetry: () => {},
    })
    await proxy.start()
    const proxyPort = proxy.getBoundPort()!
    serversToClose.push(() => proxy.stop())

    // 1. preset-minimal No Workspace request for Qwen4 (complete: true omitted CASUAL_MODE_OVERLAY_LINE)
    const rCasual = await fetch(`http://127.0.0.1:${proxyPort}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model: '1',
        stream: false,
        tools: [
          { type: 'function', function: { name: 'web_search', parameters: {} } },
          { type: 'function', function: { name: 'web_fetch', parameters: {} } },
          { type: 'function', function: { name: 'bash', parameters: {} } },
        ],
        messages: [
          { role: 'system', content: 'You are a helpful software engineer assistant.' },
          { role: 'user', content: 'hello' },
          { role: 'user', content: '[model changed: assistant turns above this point were generated by 2; the session continues with 1]' },
        ],
      }),
    })
    assert.equal(rCasual.status, 200)
    const body1 = capturedBodies[0]!
    const toolNames1 = (body1.tools as Array<{ function: { name: string } }>).map(t => t.function.name)
    assert.deepEqual(toolNames1, ['web_search', 'web_fetch'])
    const msgs1 = body1.messages as Array<{ role: string; content: string }>
    assert.ok(!msgs1[0]!.content.includes('You are a helpful software engineer assistant.'))
    assert.ok(msgs1[0]!.content.includes('Mode: General chat'))
    assert.ok(msgs1[0]!.content.includes('Web tools: You have `web_search`'))
    assert.ok(msgs1[2]!.content.includes('Gemma4-26B-A4B'))
    assert.ok(msgs1[2]!.content.includes('Qwen4-35B-A3B'))

    // 2. Real workspace request (explicit non-casual cwd) must NOT be misclassified as casual even if stepCtx is stale
    const rWs = await fetch(`http://127.0.0.1:${proxyPort}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model: '1',
        stream: false,
        tools: [
          { type: 'function', function: { name: 'web_search', parameters: {} } },
          { type: 'function', function: { name: 'bash', parameters: {} } },
        ],
        messages: [
          { role: 'system', content: 'You are a coding agent powered by the 1 model.' },
          { role: 'user', content: 'Current working directory: "/home/wannuwat_s/Desktop/game".' },
          { role: 'user', content: 'run tests' },
        ],
      }),
    })
    assert.equal(rWs.status, 200)
    const body2 = capturedBodies[1]!
    const toolNames2 = (body2.tools as Array<{ function: { name: string } }>).map(t => t.function.name)
    assert.deepEqual(toolNames2, ['web_search', 'bash'])

    // 3B-2: Live Full-Prompt Inspector & observed tool schema capture
    const snap = proxy.getLastAssembledPrompt('1')
    assert.ok(snap)
    assert.equal(snap.modelId, '1')
    assert.equal(snap.casual, false)
    assert.equal(snap.toolCount, 2)
    assert.ok(snap.systemText.includes('LLMs Harness'))
    assert.ok(snap.tokenEstimate > 0)
    const observed = proxy.getObservedToolSchemas()
    assert.ok('web_search' in observed)
    assert.ok('bash' in observed)
  })
})

describe('RetryInspector (B6)', () => {
  it('identifies latest turn boundary, user content, assistant id, and mutating tool calls', () => {
    const events = [
      { seq: 0, type: 'turn/start', data: { turn: 1 } },
      { seq: 1, type: 'user/message', surfaceOp: 'append', data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'first' }] } },
      { seq: 2, type: 'assistant/message', surfaceOp: 'append', data: { id: 'msg-1', content: [{ type: 'text', text: 'reply 1' }] } },
      { seq: 3, type: 'turn/end', data: { turn: 1 } },
      { seq: 4, type: 'turn/start', data: { turn: 2 } },
      { seq: 5, type: 'user/message', surfaceOp: 'append', data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'edit a.ts and run install' }] } },
      { seq: 6, type: 'tool/call', data: { name: 'read', arguments: { path: 'src/a.ts' } } },
      { seq: 7, type: 'tool/call', data: { name: 'edit', arguments: { path: 'src/a.ts' } } },
      { seq: 8, type: 'tool/call', data: { name: 'bash', arguments: { command: 'npm install' } } },
      { seq: 9, type: 'assistant/message', surfaceOp: 'append', data: { turn: 2, step: 1, message: { id: 'msg-2', role: 'assistant', content: [{ type: 'text', text: 'PINEAPPLE done' }] } } },
      { seq: 10, type: 'turn/end', data: { turn: 2 } },
    ]
    const info = inspectEventsForRetry('sess-1', events, { cwd: '/tmp/proj', agentPreset: 'standard' })
    assert.equal(info.canRetry, true)
    assert.equal(info.latestTurn, 2)
    assert.equal(info.prevTurnEndSeq, 3)
    assert.equal(info.lastAssistantMessageId, 'msg-2')
    assert.equal(info.failedWithoutAssistant, false)
    assert.deepEqual(info.mutatingToolCalls, [
      { name: 'edit', summary: 'edit src/a.ts' },
      { name: 'bash', summary: 'bash: npm install' },
    ])
  })

  it('handles Turn 1 409 failure without assistant output', () => {
    const events = [
      { seq: 0, type: 'turn/start', data: { turn: 1 } },
      { seq: 1, type: 'user/message', surfaceOp: 'append', data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'hello' }] } },
      { seq: 2, type: 'assistant/attempt', data: { outcome: 'error', error: 'No model loaded' } },
      { seq: 3, type: 'turn/end', data: { turn: 1, outcome: 'error' } },
    ]
    const info = inspectEventsForRetry('sess-2', events)
    assert.equal(info.canRetry, true)
    assert.equal(info.prevTurnEndSeq, -1)
    assert.equal(info.failedWithoutAssistant, true)
    assert.equal(info.mutatingToolCalls.length, 0)
  })

  it('extracts per-turn saved vault memory records for the Added Memory chat pill', () => {
    const events = [
      { seq: 0, type: 'turn/start', data: { turn: 1 } },
      { seq: 1, type: 'tool/result', data: { content: [{ type: 'text', text: '1 result for "Starship"' }] } },
      { seq: 2, type: 'turn/end', data: { turn: 1 } },
      { seq: 3, type: 'turn/start', data: { turn: 2 } },
      {
        seq: 4,
        type: 'tool/result',
        data: { content: [{ type: 'text', text: 'Saved Core/Shogun.md (append, commit 8570597).' }] },
      },
      {
        seq: 5,
        type: 'tool/result',
        data: {
          output: 'Saved Notes/2026-12-07_13-45_local-ai-hardware-tuning.md (create, commit 4448158).\nPossible links not yet used: [[Shogun]]',
        },
      },
      {
        seq: 6,
        type: 'tool/result',
        data: { isError: true, output: 'Error: already exists' },
      },
      { seq: 7, type: 'turn/end', data: { turn: 2 } },
    ]
    const mem = inspectEventsForTurnMemories('sess-mem', events)
    assert.equal(mem.turns['1'], undefined)
    assert.equal(mem.turns['2']?.length, 2)
    assert.deepEqual(mem.turns['2']?.[0], {
      path: 'Core/Shogun.md',
      mode: 'append',
      commitHash: '8570597',
      label: 'Core/Shogun.md',
    })
    assert.deepEqual(mem.turns['2']?.[1], {
      path: 'Notes/2026-12-07_13-45_local-ai-hardware-tuning.md',
      mode: 'create',
      commitHash: '4448158',
      label: 'local-ai-hardware-tuning',
    })
  })
})
