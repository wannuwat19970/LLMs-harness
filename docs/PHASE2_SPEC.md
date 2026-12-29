# LLMs Harness — Phase 2 Build Spec (Milestones 2A + 2B)

> **Audience:** Neon (build agent). **Author:** planning session, 2026-11-25.
> **Read first:** [`PROJECT_CONTEXT.md`](../PROJECT_CONTEXT.md) (the product spec and the hardware-tested numbers).
> **This document is the contract.** If reality disagrees with it (an API doesn't exist, a flag has a different name), do **not** silently improvise. Record the deviation in `docs/PHASE2_NOTES.md` with the reason and the chosen alternative, then continue.

---

## 0. TL;DR

Phase 1 delivered a **client-only** DSH plugin (`packages/llms-harness-ui`): theme, branding, Mode selector, Model selector, Effort slider, an LM-Studio-style config modal, and a Vault/Schedule panel. **Nothing is wired to a real engine.** The host half (`src/index.ts`) is an empty `apply()`, configs live in browser `localStorage`, and "Load Model" only saves.

Phase 2A + 2B makes it real:

1. **Engine:** the plugin's host half spawns and owns a standalone `llama-server` (CUDA) in **router mode**. One model at a time, cold start = 0 VRAM.
2. **Proxy on `127.0.0.1:1234`:** DSH keeps talking to the same `baseURL`. The proxy forwards to `llama-server`, maps model ids, injects effort/reasoning fields, enforces tool policy, and captures real telemetry.
3. **Single source of truth for model configs** on the host (`~/.dsh/llms-harness/models.json`), seeded from the **hardware-tested numbers**. The modal reads and writes it, and "Load Model" really loads.
4. **Model selector = loader** with visible `not loaded / loading / ready / error` states.
5. **No-model guard:** sending with no model loaded shows *"No model loaded. Pick one from the model selector."*
6. **Effort** switches per request, with zero reloads.
7. **Roles:** Planner/Builder/Assistant prompt overlays. Gemma is forced into Lite and can **never** get write/exec tools.
8. **Mid-chat model switch dialog:** continue this chat with the new model, or start a new chat. Includes a fit check and a re-read time estimate.
9. **Retry** on the latest turn only. It **completely replaces** the previous attempt, which is deleted from history and never sent to the model again.

Out of scope for this spec: Vault/Schedule backend (SQLite FTS5), context-limit auto-handoff, SearXNG, Playwright, message branching. See §12.

---

## 1. Ground rules for Neon

1. **One heavy model in memory at a time. Always.** Before loading anything, verify that no other `llama-server`, LM Studio, or ollama process holds VRAM (`nvidia-smi`). Never leave stray `llama-server` processes running after a test. Kill what you started.
2. **Do not modify DSH's installed packages** (anything under the DSH install or `node_modules/@deepseek-ai/*`). Extend only through the plugin API, slots, and the patch layer.
3. **Files you may edit:**
   - Everything under `/home/wannuwat_s/Desktop/dsh_plugins/`.
   - `~/.dsh/profiles/web/cordis.patch.yml`. **Back it up first** to `cordis.patch.yml.bak-phase2`.
   - New runtime files under `~/.dsh/llms-harness/` (created by the plugin at runtime).
4. **No new runtime dependencies** unless unavoidable. Use Node built-ins only (`node:http`, `node:child_process`, `node:net`, `node:fs`, `node:path`, `node:os`, `node:events`). Do not add native modules. If you must add a dependency, justify it in `PHASE2_NOTES.md`.
5. **Do not regress Phase 1 UI.** Theme cross-fades, banners, icons, mode/model selector placement and dropdown direction, the modal look, and the dock cleanup must all keep working. Reuse the existing CSS classes and `styles.ts` conventions (`lh-*` class prefix) for new UI.
6. **Build and check after every milestone:**
   ```bash
   cd /home/wannuwat_s/Desktop/dsh_plugins
   npm run typecheck && npm run build
   ```
   The plugin must remain **self-contained at runtime** (SVGs already compiled into TS, no runtime file reads from `icons/`).
7. **Bind everything to `127.0.0.1` only.** Nothing listens on `0.0.0.0`.
8. **Log decisions.** Keep `docs/PHASE2_NOTES.md` as a running log: deviations, measured numbers, open issues.
9. **Ask instead of guessing** on product decisions not covered here. Technical choices inside the stated constraints are yours.

---

## 2. Current state (what exists)

| Path | What it is |
|---|---|
| `package.json` (root) | Workspace: `npm run build` → `scripts/build-client.mjs`, `npm run typecheck` → `tsc --noEmit` |
| `scripts/build-client.mjs` | esbuild. Host: `src/index.ts` → `lib/index.js` (ESM, node22). Client: `src/client/index.ts` → `lib/client.js` (CJS wrapped in `window.__ModuleLoader__.load`). |
| `packages/llms-harness-ui/package.json` | DSH plugin manifest (`dsh.bundle.patch`, `dsh.client.inject`, peer `@deepseek-ai/cordis ~4.1.0`) |
| `packages/llms-harness-ui/cordis.patch.yml` | Bundle patch: disables cloud/DeepSeek/feedback/office/pwsh/title-gen/`preset-cordis`, inserts `llms-harness-ui` |
| `src/index.ts` | **Host half: empty `apply()`.** Phase 2 lives here. |
| `src/client/index.ts` | Client entry: slot registrations (brand, hero, `conversation.input.model`, `shell.overlay`, `main`, `sidebar.panellist`) |
| `src/client/model-config-store.ts` | Types (`LocalModelConfig`), modes, `defaultConfigForModel()`, memory estimator, theme/role stores, `localStorage` persistence (`llms-harness:model-configs:v3`), Vault/Schedule store |
| `src/client/ModelSelector.tsx` | Mode + Model selector + Effort slider. Calls DSH `directory.select({... reasoningEffort})`, `openModelConfigModal()`, `setActiveModelTheme()` |
| `src/client/ModelConfigModal.tsx` | LM-Studio-style modal. `handleLoadModel()` only calls `saveModelConfig()` (lines ~108–111) |
| `src/client/ComposerDock.tsx` | Context/speed companion pill (reads DSH projections) |
| `src/client/VaultSchedulePanel.tsx` | Vault/Schedule/Models tabs (localStorage only; **leave untouched in this phase** except the Models tab if useful) |
| `~/.dsh/profiles/web/cordis.patch.yml` | User patch: `agent-default-model` (provider `m`, model `"1"`), **`llm-pi-ai` provider `m` → `http://127.0.0.1:1234/v1`**, model ids `"1"`, `"2"`, `"3"`, `system-prompt.personaPrefix` |
| `~/.dsh/profiles/web/package.json` | Profile bundles: `@deepseek-ai/dsh-base`, `@deepseek-ai/dsh-web-app`, `llms-harness-ui` (via `file:` link) |
| `/usr/bin/llama-server` | `version: 1.0.0-dev (build 12359, commit b1b770d90d)` |

Known drift to fix in this phase: modal defaults in `defaultConfigForModel()` and the DSH `contextWindow` values **do not match the tested configs**. The tested configs win (§5).

---

## 3. Milestone 0 — Discovery (mandatory, do this first)

Output: **`docs/PHASE2_DISCOVERY.md`**. Every later milestone depends on it. Keep it factual: file paths, exact signatures, copy-pasted snippets, command output.

### D1. DSH host plugin API

The DSH binary is **not on `PATH`** (`which dsh` fails). Find it:
- `ps aux | grep -i -E 'dsh|deepseek'` while the user's DSH is running, then `/proc/<pid>/cmdline` and `/proc/<pid>/cwd`.
- `~/.dsh/profiles/web/node_modules/` (profile is pnpm, `nodeLinker: hoisted`); `~/.local/share/applications/*.desktop`; `/opt`; `~/.local/share/pnpm`; `~/.npm-global`; `~/.bun`.
- Package names already known: `@deepseek-ai/cordis`, `@deepseek-ai/dsh-base`, `@deepseek-ai/dsh-web-app`, `@deepseek-ai/dsh-llm-pi-ai`, `@deepseek-ai/dsh-agent-default-model`, `@deepseek-ai/dsh-client-ui-*`. Patch ids in use: `llm-pi-ai`, `system-prompt`, `agent-default-model`, `preset-cordis`, `ui-theme`.

Answer each question below with file path + code reference:

| # | Question | Why we need it |
|---|---|---|
| D1.1 | What runtime runs the host half (Node version? Bun?) and what does host `apply(ctx, config)` receive? How are disposal and lifecycle handled (`ctx.effect`, `ctx.on('dispose')`, scope)? | Spawning and killing `llama-server` and the proxy |
| D1.2 | How does a plugin expose **host → client RPC and events**? The client already calls `ctx.remote.agentPresets.select(...)`, so find how `remote.*` namespaces are declared on the host side. | Engine status, load/unload, config read/write from the UI |
| D1.3 | How are **tools** registered, and can a plugin **filter the tool list per session / per model / per request**? Exact tool names DSH exposes (read, edit, write, bash/terminal, grep, glob, web, etc.). | Gemma tool policy (B3) |
| D1.4 | How does the `system-prompt` plugin compose the prompt? Is there a `systemPrompt.section` (or similar) API to add a section, and can it depend on the active model? | Role overlays (B2) |
| D1.5 | How are sessions and messages **stored**? Is there an API to **truncate history / delete the last assistant turn / regenerate**? Does DSH already have a regenerate/retry action? Does it delete, or branch? | Retry (B6) |
| D1.6 | How does `llm-pi-ai` (`api: openai-completions`) build requests? Exact JSON it sends: `model`, `stream`, `stream_options`, `reasoning_effort` (what values for off/low/medium/high given the profile's `reasoningEfforts` map, where `off: null`?), `tools`, `max_tokens`. How does it parse `usage` (cached tokens? `prompt_tokens_details.cached_tokens`?) and errors (what does the user see for an HTTP 4xx/5xx with an OpenAI-style error body)? | Proxy behaviour, effort mapping, telemetry, error UX |
| D1.7 | Can a client plugin **block or intercept composer send** (slot, hook, `canSubmit`, disabled state)? Which slot renders **per-message actions** (where a Retry button can go)? | No-model guard (E8), Retry button (B6) |
| D1.8 | How does the session's selected model change (`directory.select`) and is it **allowed on a non-blank session**? Is there an event the host can observe? How do you **create a new session programmatically** with a given model + preset + workspace? | Switch dialog (B5) |
| D1.9 | Does the web UI run on a known origin/port (for CORS if the fallback bridge is used)? | Bridge fallback (§9) |

**Tip:** capture one real request DSH sends by temporarily running a tiny logging HTTP server on 1234 (with LM Studio/llama-server stopped), sending a message from the UI with each effort level, and saving the raw bodies into the discovery doc. Delete the logger afterwards.

### D2. Model files (GGUF + mmproj)

The user downloaded the models through **LM Studio**, so they are most likely in an LM Studio models folder. `~/.lmstudio/models` was not visible from a sandbox, but `~/.lmstudio/bin` is on `PATH`, so check directly:
```bash
ls -la ~/.lmstudio ~/.lmstudio/models ~/.cache/lm-studio/models 2>&1
cat ~/.lmstudio/settings.json 2>/dev/null | grep -i -E 'models?Dir|downloadsFolder'
find / -xdev \( -name '*.gguf' \) -size +500M 2>/dev/null
```
Record for each of the three models: **absolute GGUF path, its size, quant**, and the matching **`mmproj-*.gguf`** path (projector for vision). If a model has no mmproj, record that and omit `--mmproj` for it. Also read the GGUF metadata (`llama-server` load log prints it, or use `gguf-dump` if available) for: architecture, `block_count`, expert count / used experts, trained context length, and **the chat template's thinking toggle variable** (e.g. `enable_thinking`). B1 needs that.

### D3. `llama-server` capabilities (build 12359)

Run `llama-server --help > docs/llama-server-help.txt` and confirm (record exact flag names):
- Router mode flags: `--models-preset <ini>`, `--models-max 1`, `--no-models-autoload` (names per PROJECT_CONTEXT, **verify**). Preset INI format (section = model name; keys = long flag names?). Is the preset re-read at runtime or only at startup?
- Router endpoints: `GET /models` (list + load status), `POST /models/load`, `POST /models/unload` (**verify paths and body shape**). How do you detect "load finished" vs "loading" vs "failed"?
- Flags used by the tested configs: `-ngl`, `--n-cpu-moe`, `-fa on`, `-ctk/-ctv`, `-t`, `-tb`, `-b`, `-ub`, `-np`, `--mmproj`, `--no-mmproj-offload`, `--no-kv-offload`, `-c`. Also check: `--ctx-checkpoints`, `--kv-unified`, `--no-mmap`, `--rope-freq-base/scale`, `--chat-template-file`, `--jinja`, `--reasoning-budget`, `--reasoning-format`, `--metrics`, `--slots`.
- **Per-request reasoning control** (critical for B1): which request fields does this build honour? Candidates to test: `chat_template_kwargs: {"enable_thinking": false}`, `reasoning_budget`, `thinking_budget_tokens`, `reasoning_effort`. Test each against a loaded model and record which one actually limits or disables thinking.
- Response shape: the `timings` object (`prompt_n`, `cache_n`, `prompt_per_second`, `predicted_n`, `predicted_per_second`), `usage` in streaming with `stream_options.include_usage`, and whether `reasoning_content` is split out.
- `cache_prompt` behaviour (prefix reuse) with `-np 1`.

### D4. Ports and conflicts

- Is anything listening on **1234** (LM Studio server) or on the chosen engine port? Check with `ss -ltnp`.
- Is LM Studio set to auto-start its server? If yes, note it. The user must disable it, and the harness must show a clear error if 1234 is taken (E4.9).

### D5. Go / No-Go

At the end of the discovery doc, state:
- **Proxy: GO / NO-GO.** NO-GO only if DSH cannot talk to a plain OpenAI-compatible proxy (very unlikely). If NO-GO, use the fallback in E4.12.
- **Bridge: DSH-remote / HTTP-fallback** (§9).
- **Retry: DSH-native / custom** (B6).
- **Tool filtering: DSH-level / proxy-level / both** (B3).
- **Overlays: DSH system-prompt section / proxy injection** (B2).

Wait for nothing. Proceed with whichever option discovery supports, and document it.

---

## 4. Architecture

```mermaid
flowchart LR
  subgraph Browser["DSH Web UI (client half)"]
    SEL["Model Selector + state badges"]
    MOD["Config Modal (Load / Reload)"]
    DLG["Model Switch Dialog"]
    GUARD["No-model guard"]
    RETRY["Retry button"]
    DOCK["Dock telemetry"]
  end

  subgraph DSH["DSH host process"]
    LLM["llm-pi-ai provider m (baseURL :1234/v1)"]
    subgraph Plugin["llms-harness-ui host half"]
      BRIDGE["Bridge (DSH remote or /harness/* HTTP)"]
      CFG["ConfigStore (models.json)"]
      PRESET["PresetWriter (router-preset.ini)"]
      ENG["EngineManager (spawn/supervise)"]
      PROXY["Proxy :1234"]
      POL["RolePolicy (overlays, tools, effort)"]
      TEL["TelemetryHub"]
    end
  end

  LS["llama-server router :8181 (CUDA)"]
  GPU["RTX 5060 8GB / nvidia-smi"]

  SEL & MOD & DLG & GUARD & RETRY & DOCK <--> BRIDGE
  LLM -- "OpenAI chat/completions" --> PROXY
  PROXY --> POL
  PROXY -- "rewritten request" --> LS
  LS -- "SSE stream + timings" --> PROXY --> LLM
  PROXY --> TEL
  ENG -- "spawn, /models/load, /models/unload" --> LS
  CFG --> PRESET --> ENG
  TEL -- "poll" --> GPU
  BRIDGE <--> CFG & ENG & TEL
```

### 4.1 Ports and runtime files

| Item | Value |
|---|---|
| Proxy (what DSH talks to) | `127.0.0.1:1234` (unchanged `baseURL` `http://127.0.0.1:1234/v1`) |
| `llama-server` router | `127.0.0.1:8181` (configurable in `~/.dsh/llms-harness/harness.json`) |
| Runtime dir | `~/.dsh/llms-harness/` |
| Model configs (source of truth) | `~/.dsh/llms-harness/models.json` |
| Generated router preset | `~/.dsh/llms-harness/router-preset.ini` (regenerated, never hand-edited; header comment says so) |
| Engine log | `~/.dsh/llms-harness/logs/llama-server.log` (rotate at 10 MB, keep 3) |
| Proxy debug log | `~/.dsh/llms-harness/logs/proxy.log`. Request metadata always; **full request bodies only when `harness.json` → `debugBodies: true`** (needed for the Retry acceptance test). |

### 4.2 Proposed source layout

```
packages/llms-harness-ui/src/
  index.ts                  # host apply(): wires everything, disposal
  shared/
    model-registry.ts       # model ids, slugs, roles, DSH id mapping, TESTED DEFAULTS (imported by host AND client)
    types.ts                # LocalModelConfig v4, EngineState, Telemetry, bridge contracts
    effort.ts               # effort → budget table + mapping fn
    tool-policy.ts          # role → allowed tool list, filter fn
    fit.ts                  # switch-dialog fit/time estimate fn
  host/
    config-store.ts         # read/write/migrate models.json
    preset.ts               # LocalModelConfig → llama-server args / INI
    engine.ts               # EngineManager: spawn, supervise, load/unload, state machine
    proxy.ts                # HTTP proxy :1234, SSE passthrough, rewrite, abort propagation
    telemetry.ts            # per-request stats, nvidia-smi + /proc polling
    overlays.ts             # role prompt overlay texts + injection
    bridge.ts               # DSH remote registration OR /harness/* HTTP+SSE
  client/
    engine-client.ts        # bridge client + useEngineState()/useTelemetry() hooks
    ModelSwitchDialog.tsx   # B5
    NoModelGuard.tsx        # E8
    RetryAction.tsx         # B6 (only if DSH has no native retry)
    ...existing files (modified)
```
`shared/` must stay free of Node built-ins and React, so both bundles can import it. Add tests next to sources as `*.test.ts` (see §10).

---

## 5. Model registry and tested defaults (single source of truth)

### 5.1 Registry

| DSH model id | Router name (slug) | Display name | Role | Theme | Kind |
|---|---|---|---|---|---|
| `"1"` | `qwen3.6-35b-a3b` | Qwen3.6-35B-A3B | `planner` | purple | MoE |
| `"2"` | `gemma4-26b-a4b` | Gemma4-26B-A4B | `assistant` | blue | MoE |
| `"3"` | `qwen3.8-27b` | Qwen3.8-27B | `coder` (UI: Builder) | purple | Dense |

The proxy maps the DSH `model` field (`"1"`, `"2"`, `"3"`, or a display name) to the router name. The client's existing keys (`m/1`, `m/2`, `m/3`) map the same way. Keep the order Qwen3.6 → Gemma4 → Qwen3.8 everywhere.

### 5.2 Tested launch configs (these are the defaults; do not "improve" them)

Measured on RTX 5060 8GB + i5-14400F + 32GB DDR5 (from PROJECT_CONTEXT §6):

| Setting | Qwen3.6-35B-A3B | Gemma4-26B-A4B | Qwen3.8-27B |
|---|---|---|---|
| `-c` (ctx) | **163840** | **163840** | **65536** |
| `-ngl` | 99 | 99 | 20 |
| `--n-cpu-moe` | 36 | 26 | — |
| `--no-kv-offload` | — | — | **yes** |
| `-fa` | on | on | on |
| `-ctk` / `-ctv` | q4_0 / q4_0 | q4_0 / q4_0 | **q8_0 / q4_0** |
| `-t` / `-tb` | 8 / 10 | 8 / 10 | 8 / 10 |
| `-b` / `-ub` | 1024 / 512 | 1024 / 1024 | 512 / 256 |
| `-np` | 1 | 1 | 1 |
| `--mmproj` | path from D2 | path from D2 | path from D2 (if exists) |
| `--no-mmproj-offload` | yes | yes | yes |
| Expected decode | 53.3 t/s @0K, 39.1 @65K, 32.6 @112K | 42.2 t/s @0K, 27.5 @67K, 23.1 @115K; pp ≈945 t/s | ≈4.9 t/s @0K, 2.8 @56K (measured at `-t 12`) |
| Expected peak | 5.89 GB VRAM / 6.4 GB RAM | 6.36 GB VRAM / 6.6 GB RAM | 6.34 GB VRAM / 9.0 GB RAM |

Context sizes are **decided: use the tested numbers** (160K / 160K / 64K). The 120K in PROJECT_CONTEXT §2 is outdated. Update it (§11).

### 5.3 `LocalModelConfig` v4

Extend the existing interface in a shared module (move it out of `client/model-config-store.ts`, and re-export from there so existing imports keep working):

- **Add:** `cpuThreadsBatch` (→ `-tb`), `mmprojPath` (string, `''` = none), `mmprojOffload` (boolean; `false` → `--no-mmproj-offload`), `routerName` (slug), `dshModelId` (`"1"`, `"2"`, `"3"`), `measured?: { vramPeakGb, ramPeakGb, loadSeconds, prefillTps, decodeTps, at }` (filled by telemetry).
- **`ggufPath`:** absolute path from D2. Never `~`-relative in `models.json` (expand `~` on save).
- **Defaults:** `defaultConfigForModel()` returns the §5.2 values. Field mapping: `contextLength`=`-c`, `gpuOffloadLayers`=`-ngl`, `moeCpuLayers`=`--n-cpu-moe`, `offloadKvCacheToGpu=false` ⇔ `--no-kv-offload`, `kCacheQuant`/`vCacheQuant`, `cpuThreads`, `cpuThreadsBatch`, `evalBatchSize`=`-b`, `physicalBatchSize`=`-ub`, `maxConcurrentPredictions`=`-np`.
- **Fix `maxLayers`** to the real `block_count` from GGUF metadata (D2) so the GPU-layers slider is truthful.
- **Migration:** bump storage key to `llms-harness:model-configs:v4`. On first host start, if `models.json` doesn't exist, create it from the tested defaults. **Do not** import old v3 localStorage values (they contain the outdated numbers). Log this in NOTES.
- **Handoff threshold field:** keep it in the type, unused in this phase.

### 5.4 Modal field → `llama-server` flag mapping

Every modal control must either map to a real flag or be **visibly disabled** with a tooltip *"Not supported by llama-server"*. Never accept a value and silently ignore it.

| Modal field | Flag | Notes |
|---|---|---|
| contextLength | `-c` | |
| gpuOffloadLayers | `-ngl` | |
| cpuThreads / cpuThreadsBatch | `-t` / `-tb` | add the `-tb` control next to threads |
| evalBatchSize / physicalBatchSize | `-b` / `-ub` | |
| maxConcurrentPredictions | `-np` | default 1. Show a warning if >1 (KV memory multiplies) |
| unifiedKvCache | `--kv-unified` | only if the flag exists (D3) |
| contextCheckpoints | `--ctx-checkpoints N` | only if the flag exists |
| ropeFreqBase / Scale (when enabled) | `--rope-freq-base` / `--rope-freq-scale` | |
| offloadKvCacheToGpu | `false` → `--no-kv-offload` | |
| keepModelInMemory | **no flag** (do NOT map to `--mlock`; 20 GB mlock would hurt) | disable the control with a tooltip |
| tryMmap | `false` → `--no-mmap` | |
| onDemandTensorLoading, moeExpertCacheMiB | unsupported | disable |
| seed (when enabled) | `--seed` | |
| numExperts | `--override-kv <arch>.expert_used_count=int:N`, **only if changed from GGUF default** | arch from D2 |
| moeCpuLayers | `--n-cpu-moe` | MoE only |
| speculativeDecoding | `Off` only in this phase | disable the Draft option |
| chatTemplate (non-empty) | write to `~/.dsh/llms-harness/templates/<slug>.jinja` → `--chat-template-file` (+ `--jinja`) | |
| flashAttention | `-fa on` / `-fa off` | |
| k/v cache quant (enabled) | `-ctk` / `-ctv` lowercase (`q8_0`, `q4_0`, `f16`) | |
| mmprojPath / mmprojOffload | `--mmproj` / `--no-mmproj-offload` | |
| llamaArgsOverride (enabled) | parsed shell-style and **appended last** | validate: reject `--host`, `--port`, `--models-*` |

### 5.5 Memory estimator

Keep the live estimate. Once a model has been loaded at least once, **also show the measured peak** next to it (`Measured: 5.89 GB VRAM · 6.4 GB RAM`, from `measured`). If the estimate for the current draft exceeds **7.6 GB VRAM**, show a warning on the Load button (do not block).

### 5.6 DSH provider config (profile patch)

In `~/.dsh/profiles/web/cordis.patch.yml` (after backup), update the `llm-pi-ai` → `m` models:

| id | contextWindow | maxTokens |
|---|---|---|
| `"1"` Qwen3.6 | **163840** | **32768** |
| `"2"` Gemma4 | **163840** | **32768** |
| `"3"` Qwen3.8 | **65536** | **16384** |

`maxTokens` covers thinking + answer (High = 16384 thinking on MoE, 6144 on dense; §B1) while leaving room for input. Qwen3.8 also gets `input: [text, image]` **only if** D2 found an mmproj for it. Keep `baseURL: http://127.0.0.1:1234/v1`. Adjust the `reasoningEfforts` map only if D1.6 shows that `off: null` makes "off" indistinguishable from "not set" (B1.3).

---

## 6. Milestone 2A — Engine

Each requirement has acceptance criteria (**AC**). All ACs are verified by Neon on the real machine.

### E1. Engine lifecycle (`host/engine.ts`)

1. On host `apply()`, after config load: generate the preset (E2), then spawn:
   `llama-server --host 127.0.0.1 --port 8181 --models-preset ~/.dsh/llms-harness/router-preset.ini --models-max 1 --no-models-autoload [--metrics]` (exact flags per D3).
2. **Cold start = 0 VRAM.** No model is loaded at startup. **Do not auto-restore the last model.**
3. Before spawning, probe port 8181. If something answers `/models` and it is **our** router (preset path matches, or a PID file `~/.dsh/llms-harness/engine.pid` points to a live `llama-server`), **adopt** it. Otherwise set state `error: "Port 8181 in use by another process"` and do not spawn.
4. Pipe stdout/stderr to the engine log (rotation per §4.1). Parse load progress lines if available, for the loading indicator.
5. **Supervision:** if the process exits unexpectedly, set `engine-down`, restart with backoff (1s, 3s, 10s; max 3 attempts in 2 min), then stay `error` with the last 20 log lines available via the bridge.
6. **Shutdown:** on plugin dispose and on DSH process `exit`/`SIGINT`/`SIGTERM`: unload, then `SIGTERM`, then `SIGKILL` after 5s. Remove the PID file. **No orphaned `llama-server` after DSH quits.**
7. Expose an `EngineState` machine:

```mermaid
stateDiagram-v2
  [*] --> starting
  starting --> idle: router up
  starting --> error: spawn failed / port busy
  idle --> loading: load(model)
  loading --> ready: load ok
  loading --> error: load failed / timeout 180s
  ready --> loading: load(other model) - evicts current
  ready --> unloading: unload()
  unloading --> idle
  ready --> engine_down: process died
  idle --> engine_down: process died
  engine_down --> starting: auto-restart
  error --> starting: user Retry engine
```

`EngineState` = `{ status, modelId?, startedAt?, loadedAt?, elapsedMs?, progress?, error?, logTail? }`.

**AC:** start DSH and `nvidia-smi` shows `llama-server` with ≈0 MiB model memory. Quit DSH and `pgrep llama-server` returns nothing. `kill -9` the server and it comes back within ~3s and the UI shows the transition.

### E2. Preset generation (`host/preset.ts`)

1. Pure function `buildArgs(cfg): string[]` (unit-tested) and `buildPresetIni(cfgs): string`, using the §5.4 mapping.
2. Write atomically (temp file + rename).
3. **On config save:** regenerate. If D3 shows that the router re-reads the preset (or supports per-load args), use that. Otherwise **restart the router** when no model is loaded. If a model is loaded and it is the edited one, restart and then reload it. If a different model is loaded, defer the restart until the next load (mark "pending restart").

**AC:** `buildArgs(default Qwen3.6)` equals exactly the §5.2 flag set (snapshot test, one per model). Changing ctx in the modal and pressing Load results in a `llama-server` log line showing the new `n_ctx`.

### E3. Load / unload

1. Host methods: `status()`, `load(modelId)`, `unload()`, plus a state subscription.
2. **Serialized:** one load at a time. A second `load()` while loading → **last wins** (cancel/ignore the earlier one once it finishes, then load the latest). Picking the already-ready model is a no-op.
3. Readiness = router reports the model loaded **and** a 1-token warm-up completion succeeds (`max_tokens: 1`, not shown to the user, not logged as telemetry).
4. Timeout 180s → `error` with log tail.
5. After a successful load, store `measured.loadSeconds` and sample peak VRAM/RAM during the first 30s (E5).

**AC:** in the UI, pick Qwen3.6 → `loading` with elapsed seconds → `ready`. Pick Gemma → Qwen evicted (single process, VRAM drops then rises), Gemma `ready`. `nvidia-smi` never shows two models' worth of VRAM.

### E4. Proxy on `127.0.0.1:1234` (`host/proxy.ts`)

1. Plain `node:http` server. Routes:
   - `POST /v1/chat/completions` → main path (below).
   - `GET /v1/models` → return the three registry models in OpenAI list format (with `loaded: true/false` extension field).
   - `/harness/*` → bridge fallback (§9), if used.
   - Anything else under `/v1/*` → passthrough to the router. Everything else → 404 JSON.
2. **Model rewrite:** map `body.model` → router name (§5.1).
3. **Not-loaded guard:** if the engine is not `ready`, or `ready` with a different model than requested, **do not forward**. Respond `409` with an OpenAI-style error:
   ```json
   {"error":{"message":"No model loaded. Pick one from the model selector.","type":"model_not_loaded","code":"model_not_loaded"}}
   ```
   Variants (same shape): loading → `"Qwen3.6-35B-A3B is still loading. Try again in a moment."`. Different model loaded → `"Qwen3.8-27B isn't loaded (Gemma4-26B-A4B is). Pick it from the model selector."`. Engine down → `"Engine isn't running. Check the model selector for details."`. **Never auto-load from the proxy** (user decision).
4. **Effort and reasoning injection:** B1.
5. **Overlay injection:** B2 (if proxy-level was chosen in D5).
6. **Tool filtering:** B3.
7. **Always set** `cache_prompt: true`. If `stream: true`, set `stream_options.include_usage: true`.
8. **Streaming:** pipe SSE chunks to the client **as they arrive** (no buffering; disable Nagle with `socket.setNoDelay(true)`). Parse a copy of the stream on the side for telemetry (E5). Pass through `reasoning_content` deltas unchanged.
9. **Port conflict:** if 1234 is in use at startup, set a bridge-visible error `"Port 1234 is in use (is LM Studio's server running?). Close it and click Retry."` with a retry action. Don't crash the plugin.
10. **Abort propagation:** if DSH closes the connection (user pressed Stop, or Retry), abort the upstream request immediately so the GPU stops generating. Verify with the router log or `/slots`.
11. **Usage normalization:** if the upstream final chunk lacks `usage.prompt_tokens_details.cached_tokens` but has `timings.cache_n`, add it, so DSH's native dock shows the cache-hit % correctly (check what DSH reads, D1.6).
12. **Fallback (only if D5 = NO-GO):** point the DSH `baseURL` straight to `http://127.0.0.1:8181/v1`. Do effort/overlays/tools at the DSH level where possible. Get telemetry by polling `/slots` + `/metrics`. Implement the not-loaded guard purely in the client (E8). Document the reduced guarantees.

**AC:** normal chat works through the proxy with streaming that is visibly token-by-token. Stop mid-generation → the router stops within 1s. With LM Studio's server running on 1234 → a clear error, not a crash.

### E5. Telemetry (`host/telemetry.ts`)

1. **Per request** (from `timings`/`usage`): `promptTokens`, `cachedTokens`, `prefillTps`, `outputTokens`, `decodeTps`, `ctxUsed` (prompt+output), `ctxSize`, `durationMs`, `modelId`. Keep the last 50 in memory.
2. **System:** while `loading`/`ready`, poll every 2s: `nvidia-smi --query-gpu=memory.used,memory.total,utilization.gpu --format=csv,noheader,nounits`, and `VmRSS` of the `llama-server` PID from `/proc/<pid>/status`. Poll every 15s otherwise. Track peaks per load.
3. **Rolling prefill speed** per model (median of the last 10 requests with `promptTokens − cachedTokens ≥ 2000`). B5 uses it for the switch-time estimate.
4. Push telemetry to the client via the bridge. Wire it into the existing `ComposerDock.tsx` pill where it currently derives values from DSH projections: prefer real values when available, fall back to projections. **Don't add new dock clutter.** Phase 1 deliberately removed the duplicate pill; keep the dock as it is.
5. **Measure and record** in NOTES the real prefill t/s for Qwen3.6 and Qwen3.8 (the tested table lacks them), and write them as the initial defaults in `shared/fit.ts`.

**AC:** after a chat turn on Qwen3.6 at ~0K context, decode t/s reported by the harness is within ±15% of 53 t/s. Cached tokens on turn 2 > 0. VRAM peak recorded ≤ 7.6 GB for each model.

### E6. Config sync (modal ↔ host)

1. On open, the modal fetches the config from the host (bridge). `localStorage` becomes a cache only, used to render instantly and then replaced by the host value.
2. Footer button behaviour:
   - Model not loaded → **"Load Model"** = save + load (evicts the current model).
   - Model is the active one → **"Save & Reload"** = save + regenerate + reload.
   - `Ctrl+Enter` = same as the button.
   - Show inline progress in the footer (`Loading… 14s`, then `Loaded · 5.9 GB VRAM`, or the error with a "Show log" toggle displaying the log tail).
3. **"Remember settings" off** → host keeps the override in memory for this DSH run only (not written to `models.json`).
4. Per-field reset buttons keep resetting to **§5.2 tested defaults**.
5. Add a "**Reset all to tested defaults**" link in the footer (with a confirm).

**AC:** edit ctx for Gemma → Save & Reload → the log shows the new ctx. Restart DSH → the value persists. Toggle "Remember" off → the value is gone after restart.

### E7. Model selector states

1. Each model row shows a state badge: **Not loaded** (muted dot), **Loading 23s** (spinner + elapsed), **Ready** (accent dot), **Error** (red dot + tooltip with the error, plus "Retry").
2. The collapsed trigger shows the active session model plus a compact state (dot; spinner while loading).
3. **Picking a model in a blank session** → `directory.select(...)` (keep the existing DSH call) **and** `engine.load(model)`.
4. **Picking a model in a non-blank session** → open the Switch Dialog (B5). Nothing loads until the user confirms.
5. **Startup case:** the DSH default model (`"1"`) shows as selected but **Not loaded**. Clicking that same row loads it.
6. Theme/role cross-fade still triggers on selection, as today.

**AC:** every state is visible and correct across load, switch, crash, and error. The dropdown direction rule (below the field on the hero screen, above it in chat) is unchanged.

### E8. No-model guard

1. When the user tries to send and the engine is not `ready` with the session's model:
   - Block sending (via the DSH composer hook from D1.7) and show an inline notice above the composer: **"No model loaded. Pick one from the model selector."** If loading: **"Qwen3.6-35B-A3B is loading… 23s"**. If engine down/error: **"Engine isn't running."** + "Details" (opens the selector error).
   - **Keep the typed prompt** in the composer. Never clear it.
2. If DSH offers no way to block sending: rely on the proxy 409 (E4.3) and make sure DSH shows the message text verbatim. The Retry button (B6) then resends after the user loads a model.

**AC:** fresh start → type a prompt → send → notice shown, prompt kept, no request reaches `llama-server`.

---

## 7. Milestone 2B — Behaviour

### B1. Effort (per request, zero reload)

1. Budget table (`shared/effort.ts`):

| Effort | MoE (Qwen3.6, Gemma4) | Dense (Qwen3.8) |
|---|---|---|
| Off | thinking disabled | thinking disabled |
| Low | 1024 | 1024 |
| Medium | 4096 | 2560 |
| High | 16384 | 6144 |

2. The proxy maps the incoming DSH effort value (exact field and values from D1.6) to the per-request mechanism found in D3:
   - **Preferred:** a per-request token budget field honoured by build 12359, plus thinking disabled for Off.
   - **Fallback if no per-request budget exists:** Off → `chat_template_kwargs: {<toggle>: false}` (toggle variable name from D2 per model; Gemma's may differ from Qwen's). Low/Medium/High → thinking on, unbounded. Show the Effort pill as `On` semantics in a tooltip ("Budget not supported by this llama.cpp build") and log the limitation. Do **not** restart the server to change effort.
3. If DSH sends nothing for Off (`off: null`), so Off and "unset" look the same, change the profile `reasoningEfforts` map so that every level sends a distinct value (e.g. `off: "none"`), if DSH accepts it. Otherwise treat "no effort field" as **Off**. Document which.
4. Changing effort mid-chat applies to the **next** request only.

**AC:** with the same prompt, Off produces no reasoning content. Low reasoning stops at about 1024 tokens (±10%, if budgets are supported). High on Qwen3.8 caps at ≈6144. No model reload is visible in the log while toggling.

### B2. Role prompt overlays

1. Add a short role overlay per role. It must be **stable for the whole session** (identical bytes every turn) to keep prefix caching. Insert it at the **end of the system prompt**, before any dynamic content if DSH has some.
2. Mechanism: DSH system-prompt section API (preferred, per D1.4). Otherwise the proxy appends it to the first `system` message.
3. Overlay texts (use as-is; Neon may fix grammar only):

**Planner (Qwen3.6-35B-A3B)**
```
Role: Planner.
You discuss requirements with the user, ask clarifying questions when intent is unclear, brainstorm options with trade-offs, and design architecture. Prefer short structured answers: goals, constraints, options, recommendation, next steps.
When the user is ready to build, produce a concrete step-by-step plan with files to touch and acceptance checks, sized for a separate Builder model with a smaller context.
Do not make large code edits yourself unless the user explicitly asks.
```

**Builder (Qwen3.8-27B)**
```
Role: Builder.
You implement: write and edit code, run terminal commands, and verify results. Work in small verified steps: read the relevant files, make the change, run the build/tests, report what changed.
Your context is limited (64K tokens). Read only what you need, prefer targeted searches over reading whole files, and keep tool outputs short.
Never claim something works without running it.
```

**Assistant (Gemma4-26B-A4B)**
```
Role: Daily Assistant.
You help with everyday tasks: questions, writing, emails, schedules, reminders, and understanding images. You do not write or edit code and you do not run terminal commands; if asked to build or change code, say that the Builder model (Qwen3.8) handles coding and offer to summarise the request for it.
Be concise and friendly.
```
4. The existing `personaPrefix` in the profile stays. The overlay complements it.

**AC:** with proxy debug bodies on, each model's request contains exactly its overlay once. Turn 2 shows `cachedTokens` > 0, which confirms the system prompt is stable.

### B3. Tool policy (Gemma can never code)

1. `shared/tool-policy.ts`: **allowlist** per role, built from the real DSH tool names (D1.3).
   - **Assistant (Gemma):** read-only and non-mutating tools only (read file, search/grep/glob, list, web search/fetch if present, vision). **Exclude** anything that writes, edits, deletes, moves, applies patches, or executes commands (bash/terminal/shell/code-exec/PTC runner).
   - **Planner / Builder:** no filtering in this phase. Mode presets (Lite/Build/Batch) already decide their tools.
2. Enforcement, in order of preference (apply every level available):
   - **DSH level** (D1.3): the tool is not offered to the model at all when Gemma is the session model.
   - **Proxy level (always on, as the guarantee):** when the target model is Gemma, drop disallowed entries from `body.tools`. If `tool_choice` names a dropped tool, remove `tool_choice`.
   - If a disallowed tool call still appears in Gemma's response (e.g. hallucinated), DSH's normal "unknown tool" handling is acceptable. Log it.
3. Applies **regardless of mode**, including when the user continues a Build chat with Gemma (B5).
4. Leave the modal's `allowedTools` UI informational for now. Show the effective list for Gemma as read-only chips.

**AC:** in a Build-mode chat continued with Gemma, the request `tools` array contains no write/edit/exec tool (proxy debug log). Asking Gemma to "create file x.txt" results in a refusal or a suggestion to use the Builder, and **no file is created**.

### B4. Gemma auto-Lite

1. In a **blank** session, selecting Gemma automatically sets mode **Lite** (`minimal`) via the existing `selectPreset` path. Remember the previous preferred mode in memory.
2. While Gemma is selected, **Build** and **Batch** are shown disabled in the Mode dropdown with the tooltip *"Gemma is the Assistant: no coding modes."*
3. Switching away from Gemma in a blank session restores the previously preferred mode.
4. Non-blank sessions: the mode stays locked (existing behaviour). Tool safety comes from B3.

**AC:** hero screen → pick Gemma → mode shows Lite, Build/Batch disabled → pick Qwen3.8 → mode returns to what it was.

### B5. Mid-chat model switch dialog

Triggered when the user picks a different model in a **non-blank** session.

1. Dialog (rendered via the existing `shell.overlay` pattern, styled like the config modal):

   > **Switch to Gemma4-26B-A4B?**
   > This chat is **42K tokens**. Gemma will need to re-read it (≈ **45s**).
   > [**Continue this chat with Gemma**] [**Start new chat with Gemma**] [Cancel]

2. **Token count:** the DSH context projection for the session (pressure/projected tokens, D1/ComposerDock already reads it). Fallback: the last request's `promptTokens + outputTokens` from telemetry.
3. **Time estimate:** `tokens / prefillTps(target)`, using the rolling measured prefill (E5.3) or the defaults in `shared/fit.ts` (Gemma 945 t/s measured. Qwen3.6 and Qwen3.8 are measured by Neon in E5.5). Add the model load time (`measured.loadSeconds`, or "+ load time" if unknown) when the target isn't loaded. Round to a friendly value (`≈45s`, `≈3 min`).
4. **Fit check** (`shared/fit.ts`, unit-tested): `tokens + outputReserve > targetCtx` → **disable Continue** with the text *"Too large for Qwen3.8 (64K)"*. `outputReserve` = the target's `maxTokens` from §5.6, capped at 16384. Only "Start new chat" and Cancel remain.
5. Actions:
   - **Continue:** `directory.select(target)` on this session, then `engine.load(target)`. The next message is sent with the full history (the new model re-reads it). The B3 tool policy applies if the target is Gemma. If DSH forbids model change on non-blank sessions (D1.8), hide Continue and say so in NOTES.
   - **Start new chat:** create a new session (D1.8) in the same workspace, with the target model selected. Mode = current mode, except Gemma → Lite. **No content is carried over.** Then load the target. Focus the new composer.
   - **Cancel / Esc / click outside:** close the dialog, keep the previous model selected, load nothing.
6. While the target loads after Continue/New chat, the E8 guard shows "loading…".

**AC:** a 100K-token Qwen3.6 chat → pick Qwen3.8 → Continue disabled with the fit message. A 10K chat → Continue → Gemma answers with awareness of earlier messages. New chat → empty session with Gemma + Lite.

### B6. Retry (latest turn only; replace completely)

**Goal:** resend the latest user message without retyping. The failed/previous attempt is **deleted**, so the model never sees it and it doesn't come back on reload.

1. **Placement:** a ↻ **Retry** action on the **latest** turn only: in the message actions of the last assistant message, or on the error banner if the latest request failed before any assistant output (e.g. the no-model 409). Hidden on older turns. Hidden while streaming (Stop is shown instead).
2. **Prefer DSH native** (D1.5). If DSH has regenerate:
   - Verify that it **removes** the previous attempt (not a hidden branch that still gets sent). If it branches, the hidden branch must not be included in requests (check with proxy debug bodies) and must not reappear on reload. If either condition fails, implement custom retry.
   - Restrict it to the latest turn if DSH allows more.
3. **Custom retry behaviour:**
   1. If a response is in flight, abort it (E4.10).
   2. In the session store, **delete everything after the latest user message**: assistant text, reasoning, tool calls, tool results, and errors. Delete them from persisted storage too, not just the view.
   3. Re-send the **same user message unchanged** (including attachments/images) with the **currently selected** model and effort.
   4. The E8 guard applies. If no model is loaded, show the notice and keep the Retry action available.
4. **Side-effect warning:** if the removed segment contains mutating tool calls (write/edit/delete/patch/bash/exec), show a confirm first:
   > **Retry this turn?**
   > The previous attempt already ran: `edit_file src/a.ts`, `bash: npm install`.
   > Retrying removes it from the conversation but **won't undo these changes** on disk.
   > [Retry anyway] [Cancel]

   Non-mutating tool calls (read/search) need no confirm.
5. **Prefix cache:** the resent request shares the prefix up to the user message, so `llama-server` reuses the cache (`cachedTokens` ≈ prompt minus the user message) and only processes the tail.

```mermaid
sequenceDiagram
  participant U as User
  participant UI as DSH UI + plugin
  participant S as Session store
  participant P as Proxy
  participant L as llama-server
  U->>UI: click Retry (latest turn)
  UI->>P: abort in-flight (if any)
  UI->>UI: mutating tools in last attempt? -> confirm
  UI->>S: delete all messages after last user msg
  UI->>P: POST /v1/chat/completions (history up to last user msg)
  P->>L: forward (cache_prompt: true)
  L-->>P: stream (prefix cache hit)
  P-->>UI: stream new attempt
```

**AC (must pass):**
- With proxy `debugBodies: true`: make the model produce a distinctive token in attempt 1 (e.g. ask it to "include the word PINEAPPLE"), then edit nothing and Retry. **The retry request body contains no trace of attempt 1** (`grep PINEAPPLE` on the retry body returns nothing; the last message is the user message).
- After a DSH page reload, attempt 1 is gone from the transcript.
- `cachedTokens` on the retry > 0.
- Retry appears only on the latest turn.
- Retrying after a 409 no-model error, once a model is loaded, sends the original prompt.
- An attempt that ran `write_file` triggers the confirm dialog.

---

## 8. UX copy (exact strings)

| Where | Text |
|---|---|
| No model | `No model loaded. Pick one from the model selector.` |
| Loading | `{Model} is loading… {N}s` |
| Wrong model loaded (proxy) | `{Requested} isn't loaded ({Loaded} is). Pick it from the model selector.` |
| Engine down | `Engine isn't running.` + `Details` |
| Port 1234 busy | `Port 1234 is in use (is LM Studio's server running?). Close it and click Retry.` |
| Switch title | `Switch to {Model}?` |
| Switch body | `This chat is {T} tokens. {ShortName} will need to re-read it (≈{time}).` |
| Fit fail | `Too large for {ShortName} ({ctx})` |
| Gemma mode tooltip | `Gemma is the Assistant: no coding modes.` |
| Unsupported field | `Not supported by llama-server` |
| Retry confirm | see B6.4 |
| Budget unsupported | `Budget not supported by this llama.cpp build` |

Style: no emojis in UI text. Short names: `Qwen3.6`, `Gemma`, `Qwen3.8`.

---

## 9. Host ↔ client bridge

Shared contract (`shared/types.ts`):

```ts
interface HarnessBridge {
  // engine
  getEngineState(): Promise<EngineState>
  load(modelId: '1' | '2' | '3'): Promise<{ ok: boolean; error?: string }>
  unload(): Promise<{ ok: boolean }>
  retryEngine(): Promise<{ ok: boolean }>
  getLogTail(lines?: number): Promise<string[]>
  // config
  getConfigs(): Promise<Record<string, LocalModelConfig>>
  saveConfig(cfg: LocalModelConfig, opts: { remember: boolean; reload: boolean }): Promise<{ ok: boolean; error?: string }>
  resetConfig(modelId: string): Promise<LocalModelConfig>
  // telemetry
  getTelemetry(): Promise<TelemetrySnapshot>
  // events (subscribe)
  onEngineState(cb: (s: EngineState) => void): () => void
  onTelemetry(cb: (t: TelemetrySnapshot) => void): () => void
  onConfigChanged(cb: (cfgs: Record<string, LocalModelConfig>) => void): () => void
}
```

- **Preferred:** DSH's native remote mechanism (D1.2), the same channel the client already uses for `remote.agentPresets`.
- **Fallback:** HTTP on the proxy server: `GET /harness/state`, `POST /harness/load`, `POST /harness/unload`, `GET|PUT /harness/configs`, `GET /harness/telemetry`, `GET /harness/events` (SSE: `engine`, `telemetry`, `config`). CORS allows **only** the DSH web UI origin (D1.9). Loopback only.
- The client wraps either option behind `client/engine-client.ts` with React hooks `useEngineState()`, `useTelemetry()`, `useHostConfigs()` (use `useSyncExternalStore` like the existing stores).

---

## 10. Testing

### 10.1 Unit tests (no GPU)

Use Node's built-in runner: `node --test packages/llms-harness-ui/src/**/*.test.ts`. Node 26 runs TS directly. If the DSH host runtime differs (D1.1), still test with system Node. Add an `npm test` script. Required coverage:
- `preset.buildArgs` snapshot per model = §5.2 exactly. `llamaArgsOverride` parsing and rejection of `--port/--host/--models-*`.
- Model id mapping (`"1"`, `"2"`, `"3"` and display names → router names).
- Effort mapping (each level × MoE/dense, both preferred and fallback modes).
- Tool policy filter (Gemma drops all mutating tools; `tool_choice` cleanup; Qwen untouched).
- Fit check and time estimate (boundaries: exactly at ctx, unknown prefill, target not loaded).
- Proxy not-loaded error body shape (spin up the proxy with a fake upstream).
- SSE passthrough with a fake upstream: chunks forwarded unbuffered, `usage` normalization, abort propagation (upstream sees the close).

### 10.2 Integration (real GPU, Neon runs these)

For each model: load via the bridge → run a short prompt (~0K) and a ~32K-token prompt → record load time, prefill t/s, decode t/s, cached tokens on turn 2, VRAM/RAM peaks. Compare against §5.2. **Pass:** decode within ±15% of the tested value at matching context (Qwen3.8 was measured at `-t 12`, so record the difference without failing on it), VRAM peak ≤ 7.6 GB, a single `llama-server` process. Put the results table in NOTES.

### 10.3 End-to-end (DSH web UI)

Drive the real UI (browser automation or manual with screenshots in `docs/phase2-screens/`). Walk through every **AC** in §6–§7, plus regression of the Phase 1 visuals (hero gradient, banner, model icon cross-fade, selector dropdown directions, modal layout).

### 10.4 Cleanup after testing

Unload the model, stop any `llama-server` you started manually, restore `debugBodies: false`, and leave `nvidia-smi` clean.

---

## 11. Definition of done

- [ ] `docs/PHASE2_DISCOVERY.md` complete (D1–D5).
- [ ] All E1–E8 and B1–B6 ACs pass, with evidence (log excerpts, numbers, screenshots) in `docs/PHASE2_NOTES.md`.
- [ ] `npm run typecheck && npm run build && npm test` pass.
- [ ] No orphan processes after DSH quits. No listeners on non-loopback interfaces (`ss -ltnp`).
- [ ] Profile patch updated (§5.6), with backup kept.
- [ ] `PROJECT_CONTEXT.md` updated:
  - §2 context sizes → 160K / 160K / 64K.
  - §6 marks 2A/2B as done, with the final architecture (proxy :1234, router :8181, runtime dir).
  - The real GGUF/mmproj paths.
  - Measured prefill numbers.
  - The new features: switch dialog, no-model guard, Retry.
- [ ] A short "How to run / troubleshoot" section in NOTES: where the logs are, how to restart the engine, what to do if port 1234 is busy.

### Suggested order

1. **M0** Discovery.
2. **M1** Shared registry + config v4 + preset builder (with tests).
3. **M2** EngineManager + bridge.
4. **M3** Proxy + telemetry.
5. **M4** Client wiring: selector states, modal Load/Reload, no-model guard.
6. **M5** Effort + overlays + tool policy + Gemma auto-Lite.
7. **M6** Switch dialog.
8. **M7** Retry.
9. **M8** Docs, PROJECT_CONTEXT update, cleanup.

Run typecheck and build at the end of every milestone.

---

## 12. Out of scope (later phases)

- **2C Vault & Schedule backend:** SQLite FTS5 + Markdown under `~/.dsh/vault/`, vault/schedule tools, pinned prompt injection, moving the panel off localStorage.
- **2D Context-limit handoff** (Qwen3.8 at ~80% → Qwen3.6 writes `.dsh-handoff/HANDOFF.md` → fresh session → back to Qwen3.8). The switch dialog's fit-fail case will later offer "Hand off" here.
- **2E** SearXNG web search, Playwright visual self-check.
- Retry **branching** (`< 1/2 >` version navigation), editing a previous user message, undoing file changes on retry (checkpoints).
- Speculative decoding / draft models; `maxConcurrentPredictions > 1` workflows.

---

## 13. Risks and mitigations

| Risk | Mitigation |
|---|---|
| DSH has no host→client RPC for plugins | HTTP+SSE bridge on the proxy (§9) |
| DSH can't block composer send | Proxy 409 with a clear message + Retry (E8.2) |
| Build 12359 lacks per-request reasoning budgets | Off/On fallback, documented, tooltip (B1.2) |
| Router can't re-read the preset at runtime | Restart router when idle; deferred restart (E2.3) |
| DSH forbids model change on non-blank sessions | Hide "Continue", keep "New chat" (B5.5) |
| DSH native regenerate branches instead of deleting | Verify with debug bodies; custom retry (B6.2) |
| LM Studio server grabs port 1234 | Clear error + retry action (E4.9); tell the user to disable LM Studio auto-start |
| Proxy adds latency / breaks streaming | `setNoDelay`, raw chunk piping, unit test for unbuffered SSE (§10.1) |
| VRAM overflow from user edits | Estimator warning at 7.6 GB, measured peaks shown (§5.5) |

---

## Appendix A — Kickoff message for Neon

> Read `/home/wannuwat_s/Desktop/dsh_plugins/PROJECT_CONTEXT.md`, then `/home/wannuwat_s/Desktop/dsh_plugins/docs/PHASE2_SPEC.md`. That spec is your contract for Phase 2A+2B. Start with Milestone 0 (Discovery) and write `docs/PHASE2_DISCOVERY.md` before writing feature code. Follow the ground rules in §1 (one model in VRAM at a time, don't modify DSH's installed packages, back up the profile patch, loopback only). Log every deviation and measurement in `docs/PHASE2_NOTES.md`. Work through the milestones in the order of §11, running `npm run typecheck && npm run build` after each. You can run llama-server and the DSH web UI to test. Verify every acceptance criterion on the real machine and finish with the Definition of Done checklist.
