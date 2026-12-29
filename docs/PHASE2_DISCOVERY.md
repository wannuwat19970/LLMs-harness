# LLMs Harness — Phase 2 Discovery Report (Milestone 0)

> Generated on 2026-11-25 against DSH (`npx @deepseek-ai/dsh web`), `/usr/bin/llama-server` build `12359` (`commit b1b770d90d`), Node `v26.13.1`, RTX 5060 Laptop 8 GB.

---

## D1. DSH Host & Client Plugin API

**DSH installation & running process:**
- Launch command: `npx @deepseek-ai/dsh web`
- Running PID observed: `node /home/wannuwat_s/.npm/_npx/1e7f6d9597241db0/node_modules/.bin/dsh web`
- Packages root: `/home/wannuwat_s/.npm/_npx/1e7f6d9597241db0/node_modules/@deepseek-ai/`
- Profile root: `/home/wannuwat_s/.dsh/profiles/web/` (`llms-harness-ui` symlinked to `/home/wannuwat_s/Desktop/dsh_plugins/packages/llms-harness-ui`)

### D1.1 Host runtime & lifecycle
- **Runtime:** Node `v26.13.1` (ESM host bundle `lib/index.js`, target `node22`).
- **Entrypoint:** `export const name = 'llms-harness-ui'`, `export function apply(ctx, config)` receives a `@deepseek-ai/cordis` `Context`.
- **Dependencies & Disposal:** Optional/deferred service binding via `ctx.inject(['webServer'], ...)` / `ctx.inject(['systemPrompt'], ...)` / `ctx.inject(['tools', 'agents'], ...)` and cleanup via `ctx.effect(() => () => { ... })` / `ctx.on('dispose', ...)` plus Node `process.on('SIGINT' | 'SIGTERM' | 'exit', ...)` guards so `llama-server` and the proxy shut down cleanly with zero orphans.

### D1.2 Host → Client RPC and events
- **Native `remote.*` investigation:**
  - `@deepseek-ai/dsh-api-gateway/lib/types/client/index.d.ts` and `@deepseek-ai/dsh-api-remotes/lib/index.js` expose compile-time generated Typert descriptors (`typert.host.js` / `typert.remote-client.js`) and a hardcoded allowlist `API_REMOTE_FORWARDED_EVENTS`. Third-party plugins cannot dynamically add a new `remote.<namespace>` or forwarded event without modifying DSH packages (forbidden by Ground Rule #2).
- **Host WebServer (`ctx.webServer`):**
  - `@deepseek-ai/dsh-host-webserver/lib/types/index.d.ts` exposes `ctx.webServer.register({ kind: 'prefix', path: '/harness', handler })` and `ctx.webServer.getOrigin()` (returns `http://127.0.0.1:3080`).
  - Mounting `/harness/*` HTTP + SSE on **both** `ctx.webServer` (same-origin on `127.0.0.1:3080`, zero CORS friction, **and remains reachable even when port 1234 is occupied by LM Studio so port-1234 conflict UI + Retry work!**) **and** on the proxy server (`127.0.0.1:1234/harness/*` with strict CORS `Access-Control-Allow-Origin: http://127.0.0.1:3080`) satisfies §9 cleanly for both browser UI and external/test callers.

### D1.3 Tool registration, filtering, and exact DSH tool names
- **Registration:** `@deepseek-ai/dsh-tools/lib/index.js` registers tools via `ctx.tools.register(defineTool({ name, ... }))`.
- **Per-agent restriction API:** `agent.ctx.tools.restrict({ allow?: string[], deny?: string[] })` (`dsh-tools/lib/index.js:453-468`), returning a disposer function.
  - Note: `tools.restrict()` throws if passed unknown global tool names or the reserved PTC transport name `"run_code"`. Intersect deny list with currently registered global tools (`view(scope).restrictableNames` or `tools.definitions()`).
  - Note: `dsh-agent-loop/lib/index.js:686` resolves tools per step with `tools.resolve({ agent, modelSelection, signal })`. On `agent/created` and `session/event` (`type === 'model/selection'`), we can dynamically apply/dispose `agent.ctx.tools.restrict({ deny })` whenever the agent's model is Gemma (`"2"`).
- **Exact registered tool names across all `@deepseek-ai/dsh-tool-*` packages:**
  - **Filesystem (`dsh-tool-fs`, `dsh-tool-fs-search`, `dsh-tool-str-replace-editor`):** `read`, `read_image`, `glob`, `grep`, `write`, `edit`, `apply_patch`, `str_replace_editor`
  - **Shell / Terminal (`dsh-tool-bash`, `dsh-tool-pwsh`, `dsh-tool-terminal`, `dsh-tool-jobs`):** `bash`, `pwsh`, `terminal_open`, `terminal_send`, `terminal_read`, `terminal_signal`, `terminal_close`, `terminal_list`, `job_output`, `job_list`, `job_kill`
  - **PTC transport (`dsh-tools`):** `run_code`
  - **Web (`dsh-tool-web`):** `web_search`, `web_fetch`
  - **User / Context / Query (`dsh-tool-ask-user`, `dsh-tool-working-directory`, `dsh-tool-present`, `dsh-tool-session-query`, `dsh-tool-cordis`):** `ask_user_question`, `working_directory`, `present`, `session_search`, `session_event_search`, `session_trace`, `session_event_trace`, `session_event_read`, `cordis_inspect_list`, `cordis_inspect_query`
  - **State / Tasks / Agents / Office (`dsh-tool-todo`, `dsh-tool-agent-team`, `dsh-tool-goal`, `dsh-tool-schedule`, `dsh-tool-subagent*`, `dsh-tool-ralph`, `dsh-tool-skill`, `dsh-tool-office`, `dsh-tool-workspace-dependencies`):** `todo_write`, `team_task_create`, `team_task_list`, `team_task_get`, `team_task_update`, `get_goal`, `create_goal`, `update_goal`, `schedule_create`, `schedule_list`, `schedule_view`, `schedule_edit`, `list_subagent_models`, `list_agents`, `wait_agent`, `send_message`, `interrupt_agent`, `ralph`, `skill`, `office_render`, `office_convert`, `office_recalculate`, `load_workspace_dependencies`

### D1.4 `system-prompt` plugin composition
- **API:** `@deepseek-ai/dsh-system-prompt/lib/types/index.d.ts` exposes `ctx.systemPrompt.section({ name, order, text, interpolate })`.
- **Model-awareness:** `@deepseek-ai/dsh-agent-loop/lib/index.js:692-696` invokes:
  ```js
  const assembly = await this.loopCtx.systemPrompt.assemble({
    ...assembleContextFor(this, signal),
    modelSelection: selection,
    toolSet
  });
  ```
  The callback `text(context)` receives `context.modelSelection` (`{ provider, model, reasoningEffort? }`)!
- **Ordering (`SECTION_ORDERS`):** `HARNESS_IDENTITY: -1000`, `DEPLOYMENT_PERSONA_PREFIX: 0`, ..., `WEB_SURFACE: 10100`, `DEPLOYMENT_PERSONA_SUFFIX: 10200`. Registering `llms-harness/role-overlay` at `order: 10150` (with `interpolate: false`) places the role overlay stably at the end of the system prompt (identical bytes every turn → preserves KV prefix cache).

### D1.5 Session storage, history truncation, and Retry
- **Storage:** Event-sourced append-only log persisted as `session.v4.jsonl.zstd` under `~/.dsh/sessions/<encoded-cwd>/<sessionId>/` (`@deepseek-ai/dsh-session-persistence-jsonl/lib/index.js`).
- **Immutability constraint:** `JsonlSessionHandle.readCurrent` explicitly throws if a stored log ever shrinks (`stored log shrank below a previously observed prefix`). Surface replacements (`surfaceOp: { op: 'replace' }`) shadow model history only; `dsh-session/lib/types/surface.d.ts` states append-origin events remain the human transcript (so replaced turns would still reappear on reload).
- **Existing DSH retry:** DSH only has a native retry for **failed turns with zero assistant output** (`conversationContinuation` projection + `remote.sessions.prompt({ sessionId, content: [] })`, setting `source.kind = 'retry'`). DSH has no native regenerate/replace for completed turns — only `Branch` (`sessions.fork({ sessionId, atSeq })`), which creates a new child session keeping attempt 1.
- **Custom Retry design (100% DSH-native APIs, zero storage hacks):**
  - Host endpoint inspects the live/persisted session events for the latest turn (finding the latest user message, its exact content/attachments, any mutating tool calls executed in that attempt, and the `prevTurnEndSeq` right before the latest turn).
  - If the latest turn executed mutating tools, client displays the B6.4 confirmation dialog first.
  - On execute:
    1. Abort any in-flight generation (`cancel` + proxy upstream abort).
    2. If there is a previous completed turn (`prevTurnEndSeq >= 0`), fork at `atSeq = prevTurnEndSeq` (`sessions.fork({ sessionId, atSeq: prevTurnEndSeq })`), preserving turns `1..k-1`, workspace, and preset with **zero trace of attempt 1**. If this was Turn 1, create a fresh blank session in the same workspace and preset.
    3. Preserve session title (if custom), set the currently selected model + effort on the new session (`selectModel`), archive the old session (`uiWorkspace.archiveSession(oldId, { stopActivity: true })`), switch UI cleanly to the new session (`uiWorkspace.openSession(newId)`), and resend the exact original user message (including attachments/images).
  - Guarantees: zero trace of attempt 1 in retry request bodies, attempt 1 permanently gone on page reload, prefix cache hit on turns `1..k-1` + system prompt, works both after completed turns and after 409 errors.

### D1.6 `llm-pi-ai` (`api: openai-completions`) wire format, usage & errors
- **Implementation:** `@deepseek-ai/dsh-llm-pi-ai/lib/index.js` + `@earendil-works/pi-ai/dist/api/openai-completions.js`.
- **Request JSON:**
  - `model`: `"1"`, `"2"`, `"3"`
  - `messages`: OpenAI messages array
  - `stream: true`, `stream_options: { include_usage: true }`
  - `max_tokens` (or `max_completion_tokens`), `tools`
  - `reasoning_effort`: mapped via `reasoningEfforts` (`thinkingLevelMap`). With `off: null` in `cordis.patch.yml`, `openai-completions.js:707-712` **omits** `reasoning_effort` for Off; with `off: "none"`, it explicitly sends `"reasoning_effort": "none"`. Changing `off: null` → `off: "none"` makes Off explicitly distinct from unset (and our proxy also defaults missing/`"none"`/`"off"` to Off).
- **Usage parsing (`openai-completions.js:1156-1174`):**
  - Reads `usage.prompt_tokens_details?.cached_tokens ?? usage.prompt_cache_hit_tokens ?? usage.cached_tokens ?? 0` into `cacheRead` and computes `input = Math.max(0, promptTokens - cacheReadTokens - cacheWriteTokens)`.
- **Error handling (`openai-completions.js:480-498`):**
  - Non-2xx HTTP responses are caught from the OpenAI SDK and formatted via `formatProviderError(normalizeProviderError(error))`, surfacing `error.error.message` directly into DSH's `turnError` UI.

### D1.7 Composer blocking & message action slots
- **Composer overlay & blocking (`@deepseek-ai/dsh-client-ui-conversation`):**
  - `ctx.conversation.blocks.set(sessionId, { reason })` disables the entire editor (cannot type). Since E8 requires letting the user type and keeping their draft on send attempt, we mount `NoModelGuard` in the **`conversation.input.overlay`** slot (rendered directly inside `[data-composer-card]`) and attach capture-phase `keydown` (Enter) and Send-button `click` interceptors when the engine is not ready with the session's model. Draft text stays untouched in Lexical, zero request hits the backend, and the inline notice appears right above the composer. Proxy 409 remains active as the backend guarantee.
- **Per-message actions (`@deepseek-ai/dsh-client-ui-chat`):**
  - **`conversation.chat.assistant-actions`** (`{ messageId }`) renders in `TurnTailNodeView`'s `MessageIconActions` row for assistant messages.
  - **`conversation.chat.turnTail`** (`{ turn, seq, openFile }`) renders at the tail of every turn (including failed turns with no assistant message, such as 409 errors!), giving us a clean place to render a Retry action on failed turns too.

### D1.8 Model switching on non-blank sessions & programmatic session creation
- **Non-blank model switch:** `@deepseek-ai/dsh-api-session-controller/lib/index.js:762-790` (`selectModel`) has **no blank-session restriction** — calling `directory.select(...)` on a non-blank session succeeds, updates `agent.model.select(selected)`, and commits a `'model/selection'` session event (observable by host via `ctx.on('session/event', ...)`).
- **Programmatic new session:** `@deepseek-ai/dsh-client-ui-workspace` exposes `ctx.uiWorkspace` (`openSession`, `openWorkspace`, `connectWorkspace`, `startSession`, `forkSession`, `archiveSession`), and `ctx.sessions` exposes `create({ workspaceId, cwd, agentPreset })` + `fork({ sessionId, atSeq })`.

### D1.9 Web UI origin/port
- DSH web UI runs at **`http://127.0.0.1:3080`** (confirmed via `ss -ltnp` on PID 2150 and `ctx.webServer.getOrigin()`).

---

## D2. Model Files (GGUF + mmproj) & Metadata

All three models and all three vision projectors exist locally under `/home/wannuwat_s/.lmstudio/models/lmstudio-community/` (no downloads needed):

| Model | GGUF Path | Size | Quant (`file_type`) | mmproj Path | mmproj Size |
|---|---|---|---|---|---|
| **Qwen3.6-35B-A3B** (`1`, `qwen3.6-35b-a3b`) | `/home/wannuwat_s/.lmstudio/models/lmstudio-community/Qwen3.6-35B-A3B-GGUF/Qwen3.6-35B-A3B-Q4_K_M.gguf` | `19.71 GiB` | `Q4_K_M` (`15`) | `/home/wannuwat_s/.lmstudio/models/lmstudio-community/Qwen3.6-35B-A3B-GGUF/mmproj-Qwen3.6-35B-A3B-BF16.gguf` | `861 MiB` |
| **Gemma4-26B-A4B** (`2`, `gemma4-26b-a4b`) | `/home/wannuwat_s/.lmstudio/models/lmstudio-community/gemma-4-26B-A4B-it-QAT-GGUF/gemma-4-26B-A4B-it-QAT-Q4_0.gguf` | `13.45 GiB` | `Q4_0` (`2`) | `/home/wannuwat_s/.lmstudio/models/lmstudio-community/gemma-4-26B-A4B-it-QAT-GGUF/mmproj-gemma-4-26B-A4B-it-QAT-BF16.gguf` | `1.2 GiB` |
| **Qwen3.8-27B** (`3`, `qwen3.8-27b`) | `/home/wannuwat_s/.lmstudio/models/lmstudio-community/Qwen3.8-27B-GGUF/Qwen3.8-27B-Q4_K_M.gguf` | `15.66 GiB` | `Q4_K_M` (`15`) | `/home/wannuwat_s/.lmstudio/models/lmstudio-community/Qwen3.8-27B-GGUF/mmproj-Qwen3.8-27B-BF16.gguf` | `889 MiB` |

*(Note: Qwen3.8 has an `mmproj`, so per §5.6 it receives `input: [text, image]` in `cordis.patch.yml`.)*

### GGUF Architecture & Chat Template Thinking Metadata

| Field | Qwen3.6-35B-A3B | Gemma4-26B-A4B | Qwen3.8-27B |
|---|---|---|---|
| `general.architecture` | `qwen35moe` | `gemma4` | `qwen35` |
| `block_count` (`maxLayers`) | **40** | **30** | **65** *(was 64 in Phase 1)* |
| `context_length` (trained) | **262144** | **262144** | **262144** *(was 131072 in Phase 1)* |
| `expert_count` / `expert_used_count` | `256` / `8` | `128` / `8` | Dense (`—`) |
| `rope.freq_base` | `10000000` | `1000000` (SWA `10000`) | `10000000` |
| Chat template thinking toggle | `enable_thinking` (default `true`) | `enable_thinking` (**default `false`**!) | `enable_thinking` (default `true`) |
| Template `reasoning_effort` quirk | Unused | Unused | **CRITICAL:** only allows `'xhigh' \| 'medium' \| 'low'` — sending `'high'` raises Jinja exception! Proxy must map `high` → `xhigh` for Qwen3.8. |

---

## D3. `llama-server` Capabilities (Build 12359)

Full `--help` saved to [`docs/llama-server-help.txt`](./llama-server-help.txt). Live verification performed against `gemma4-26b-a4b` in router mode on `127.0.0.1:8181`.

- **Router mode flags (verified):**
  - `--host 127.0.0.1 --port 8181 --models-preset <ini> --models-max 1 --no-models-autoload --metrics`
  - Cold start loads **0 models / 0 MiB VRAM**.
  - INI section name = model slug (`[gemma4-26b-a4b]`), keys = long flag names without leading `--` (e.g., `ctx-size = 163840`, `no-mmproj-offload = true`, `n-gpu-layers = 99`, `n-cpu-moe = 26`, `flash-attn = on`, `cache-type-k = q4_0`, `cache-type-v = q4_0`, `threads = 8`, `threads-batch = 10`, `batch-size = 1024`, `ubatch-size = 1024`, `parallel = 1`, `jinja = true`, `reasoning-format = deepseek`).
  - **Preset reload check (verified live):** Editing the INI while the router is running and unloading + reloading kept the old `n_ctx = 163840`. **The router reads `--models-preset` only at startup.** Config changes therefore restart the router (immediately if idle or active model was edited; deferred until next load if another model is loaded).
- **Router endpoints (verified live):**
  - `GET /models` → `{ object: "list", data: [{ id, status: { value: "unloaded"|"loading"|"loaded"|"failed", args, preset }, meta?: { n_ctx, ... } }] }`
  - `POST /models/load` with `{"model":"<slug>"}` → `200 {"success":true}` (evicts previous model via `--models-max 1`)
  - `POST /models/unload` with `{"model":"<slug>"}` → `200 {"success":true}`
  - `GET /slots?model=<slug>` → slot array (`is_processing`, `n_ctx`, `n_prompt_tokens`, etc.)
  - `GET /models/sse` → model status SSE stream
- **Flag verification (`docs/llama-server-help.txt`):**
  - Present: `-c`/`--ctx-size`, `-ngl`/`--n-gpu-layers`, `--n-cpu-moe`, `-fa`/`--flash-attn`, `-ctk`/`--cache-type-k`, `-ctv`/`--cache-type-v`, `-t`/`--threads`, `-tb`/`--threads-batch`, `-b`/`--batch-size`, `-ub`/`--ubatch-size`, `-np`/`--parallel`, `--mmproj`, `--no-mmproj-offload`, `--no-kv-offload`, `--kv-unified`, `--ctx-checkpoints`, `--rope-freq-base`, `--rope-freq-scale`, `--seed`, `--override-kv`, `--chat-template-file`, `--jinja`, `--reasoning-format`, `--reasoning-budget`, `--reasoning-budget-message`, `--metrics`, `--slots`.
  - **Changed flag in build 12359:** `--no-mmap` does **not** exist in `--help`; replaced by `--load-mode none` (default `auto`, values: `auto|none|mmap|mlock|mmap+mlock|dio`). Therefore `tryMmap: false` maps to `--load-mode none` (recorded in `PHASE2_NOTES.md`).
- **Per-request reasoning control (verified live + `libllama-server-impl.so`):**
  - Accepted JSON fields: `chat_template_kwargs: { enable_thinking: boolean }`, **`reasoning_budget_tokens`** (alias `thinking_budget_tokens`), `reasoning_budget_message`, `reasoning_effort`, `reasoning_format`.
  - Note: bare `reasoning_budget` in JSON is **ignored**; the exact JSON key is **`reasoning_budget_tokens`**.
  - Verified live on `gemma4-26b-a4b`:
    - `chat_template_kwargs: { enable_thinking: false }, reasoning_budget_tokens: 0` → **0 reasoning content**, immediate answer.
    - `chat_template_kwargs: { enable_thinking: true }, reasoning_budget_tokens: 64` → thinking stopped cleanly right around 64 tokens (213 chars) and seamlessly produced the 912-char final answer (`finish_reason: "stop"`).
- **Response shape & prefix cache (verified live):**
  - Streaming with `stream_options: { include_usage: true }` and `cache_prompt: true` returns `reasoning_content` deltas separately (with `reasoning-format = deepseek`), final chunk `usage.prompt_tokens_details.cached_tokens` (e.g. `177` on turn 2), and `timings` (`cache_n`, `prompt_n`, `prompt_per_second`, `predicted_n`, `predicted_per_second`).

---

## D4. Ports & Conflicts

- `127.0.0.1:1234` (proxy): **free**
- `127.0.0.1:8181` (`llama-server` router): **free**
- `127.0.0.1:3080` (DSH web server): active (PID 2150)
- **LM Studio warning:** `~/.lmstudio/settings.json` has `"enableLocalService": true`. Currently not holding port 1234, but if LM Studio starts later it could bind 1234. The proxy handles `EADDRINUSE` gracefully with the exact §8 message and Retry action (reachable via `ctx.webServer` `/harness/*`).

---

## D5. Go / No-Go Decisions

| Area | Decision | Basis |
|---|---|---|
| **Proxy (`127.0.0.1:1234`)** | **GO** | `llm-pi-ai` (`openai-completions`) speaks standard OpenAI HTTP/SSE to `http://127.0.0.1:1234/v1`. |
| **Host ↔ Client Bridge** | **HTTP+SSE (`/harness/*`) on BOTH `ctx.webServer` (`:3080`) and proxy (`:1234`)** | Native `remote.*` is closed/compile-time generated; `ctx.webServer` gives same-origin zero-CORS access that survives port-1234 conflicts, while `:1234/harness/*` satisfies §9 fallback for external callers. |
| **Effort / Reasoning budgets** | **Per-request `reasoning_budget_tokens` + `chat_template_kwargs.enable_thinking`** | Verified live on build 12359 (`reasoning_budget_tokens` caps thinking cleanly with zero reload; Qwen3.8 maps `high` → `xhigh`). |
| **Role overlays (B2)** | **DSH `ctx.systemPrompt.section` (`order: 10150`)** | `AssembleContext` receives `modelSelection` natively; keeps prompt bytes stable for KV cache. |
| **Tool filtering (B3)** | **Both DSH-level (`agent.ctx.tools.restrict`) AND Proxy-level allowlist** | Belt-and-suspenders guarantee across all modes including continued Build/Batch chats. |
| **No-model guard (E8)** | **Client capture-phase submit interceptor + `conversation.input.overlay` notice + Proxy 409** | Preserves typed prompt in Lexical editor while blocking send before any network request; proxy 409 enforces server-side. |
| **Retry (B6)** | **Custom Retry via host-assisted fork/recreate + archive old session + resend** | DSH's append-only persistence rejects log shrinking and has no native replace-completed-turn API; fork-at-prev-turn + archive guarantees attempt 1 is absent from requests and page reloads while keeping prefix cache hits. |
