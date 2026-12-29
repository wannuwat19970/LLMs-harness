# LLMs Harness — Phase 2A + 2B Completion Report (Response to `PHASE2_SPEC.md`)

> **In response to:** [`docs/PHASE2_SPEC.md`](./PHASE2_SPEC.md) (planning session, 2026-11-25)  
> **Companion logs:** [`docs/PHASE2_DISCOVERY.md`](./PHASE2_DISCOVERY.md) · [`docs/PHASE2_NOTES.md`](./PHASE2_NOTES.md) · [`PROJECT_CONTEXT.md`](../PROJECT_CONTEXT.md)  
> **Date:** 2026-11-25  
> **Build & Test Status:** `npm run typecheck && npm run build && npm test` — **24/24 unit tests passing**, GPU integration benchmarks verified on real hardware (RTX 5060 8GB + i5-14400F + 32GB DDR5), live DSH Web UI E2E verified with **0 browser console errors**, clean shutdown verified (**0 orphan `llama-server` processes**, baseline `462 MiB` desktop VRAM).

---

## 1. Executive Summary

Phase 2A (Standalone `llama-server` Engine, Proxy, Config Store, Telemetry, Bridge, Live UI) and Phase 2B (Per-request Effort, Role Overlays, Gemma Read-Only Tool Policy + Auto-Lite, Mid-Chat Switch Dialog, Latest-Turn-Only Retry) have been implemented inside `packages/llms-harness-ui` with **zero new runtime dependencies** and **zero modifications to DSH's installed packages**.

All 3 models run directly from the user's existing LM Studio GGUFs + BF16 mmprojs under `~/.lmstudio/models/lmstudio-community/` via `/usr/bin/llama-server` (`build 12359`, CUDA router mode on `127.0.0.1:8181`) behind our proxy (`127.0.0.1:1234`).

At the end of this report (**Section 7**), **User / Dev Feedback** captures live hands-on issues reported by the user after initial testing — specifically a **Mode Selector UI bug on Qwen**, **UI readability / animation / eject-button polish**, and a **future discussion item on reducing DSH's ~9.9K-token system prompt + tool definition overhead**.

---

## 2. Spec Checklist Status (`PHASE2_SPEC.md` §§3–11)

| Area | Spec Target | Status | Verification Evidence |
|---|---|---|---|
| **M0 Discovery** | `docs/PHASE2_DISCOVERY.md` (D1–D5) | Done | Documented DSH runtime/APIs, exact GGUF/mmproj metadata, `llama-server` build 12359 flags (`docs/llama-server-help.txt`), ports, and Go/No-Go. |
| **E1 EngineManager** | Router `:8181`, `--models-max 1 --no-models-autoload --metrics`, cold start 0 VRAM, crash backoff, clean exit | Done | Cold start `479 MiB` VRAM (0 model memory); `kill -9` recovered to `idle` in `1794 ms`; DSH exit leaves 0 `llama-server` processes (`462 MiB` VRAM). |
| **E2 Config Store & Preset** | `~/.dsh/llms-harness/models.json` (v4), atomic `router-preset.ini`, `buildArgs`, `llamaArgsOverride` guard | Done | Unit snapshot tests verify §5.2 flags 1:1 and reject `--host`/`--port`/`--models-*`; modal edits persist and reload (`n_ctx_slot = 131072` → reset `163840`). |
| **E3 Profile Patch (§5.6)** | `160K / 160K / 64K`, `maxTokens`, vision on Qwen3.8, `off: none`, backup kept | Done | Backed up to `~/.dsh/profiles/web/cordis.patch.yml.bak-phase2`; patched live profile. |
| **E4 Proxy (`:1234`)** | ID map, 409 guard, unbuffered SSE, abort propagation, `cached_tokens`, E4.9 port-1234 conflict UX | Done | Unit + live GPU verified: exact 409 JSON, abort idle in `730 ms`, port-1234 conflict message + `POST /harness/retry-proxy` recovery verified end-to-end. |
| **E5 Telemetry** | `nvidia-smi` VRAM, `/proc` worker RSS, timings, rolling median prefill, persisted peaks | Done | Live peaks recorded in `models.json` and displayed in Config Modal (`5.56–5.96 GB` VRAM, `14.0–19.4 GB` worker RAM). |
| **E6 Config Modal Sync** | Host-backed save/reload, calibrated estimator, disabled unsupported fields, Reset to tested defaults | Done | Verified live: calibrated estimate (`GPU 4.92–5.97 GB`), zero false `> 7.6 GB` warnings on defaults, `Remember settings`, `Reset all to tested defaults`. |
| **E7 Model Selector States** | Per-model `Not loaded / Loading Ns / Ready / Error`, direct load, Unload button | Done | Verified live + added user-requested LM-Studio eject (`⏏`) Unload button with 2-step confirmation modal. |
| **E8 No-Model Guard** | Blocks send when no model loaded, preserves typed prompt, floats cleanly above composer | Done | Verified live ([`01-hero-no-model-guard.png`](./phase2-screens/01-hero-no-model-guard.png)): zero overlap, unoccluded dismiss button, prompt preserved. |
| **B1 Effort** | Per-request budgets (`0 / 1024 / 4096|2560 / 16384|6144`), zero reload | Done | Live verified via `reasoning_budget_tokens` + `chat_template_kwargs.enable_thinking`; Qwen3.8 `high → xhigh` guard prevents Jinja crash. |
| **B2 Role Overlays** | Stable Zone-A Planner / Builder / Assistant overlays | Done | Registered via `ctx.systemPrompt.section` (`order: 10150`) + proxy fallback; verified in `proxy.log` with ~99% Turn-2 cache hits. |
| **B3 Gemma Tool Policy** | Strictly read-only at DSH + proxy layers | Done | Live `proxy.log` proved all 16 write/exec/spawn tools dropped even in a continued Build chat, and `bash` dropped even in Lite mode. |
| **B4 Gemma Auto-Lite** | Auto-`Lite` on blank sessions; `Build`/`Batch` disabled with tooltip; auto-restore on Qwen | Done* | Automated browser E2E passed Gemma → Qwen auto-restore; **user subsequently reported manual `Build ↔ Lite` switching on Qwen is broken in UI** (see §7). |
| **B5 Switch Dialog** | Token count, fit check, re-read time estimate, Continue / Start new chat (Option A) / Cancel | Done | Verified live ([`04-midchat-switch-dialog.png`](./phase2-screens/04-midchat-switch-dialog.png)): `Continue` carried context (`MANGO-99`), `Start new chat` opened blank chat and restored `Build` when leaving Gemma for Qwen3.8. |
| **B6 Latest-Turn Retry** | Latest turn only, complete replacement (zero trace in prompt & reload), cache hit, B6.4 mutating-tool confirm | Done | Verified live ([`03-retry-mutating-confirm.png`](./phase2-screens/03-retry-mutating-confirm.png)): Turn 1 (`PINEAPPLE`) & Turn 2 (`BANANA`) replaced with `has_att1=False`, `99.1%–99.96%` cache hit, persisted across `page.reload()`, and `write` triggered `"Retry this turn?"`. |

---

## 3. Complete File Inventory (Added & Modified)

### New Files Created (`packages/llms-harness-ui/src/` & `docs/`)
- **Shared (`src/shared/`):**
  - `types.ts` (205 lines): `LocalModelConfig` v4 schema, `EngineState`, `TelemetrySnapshot`, `RetryInspection`, `HarnessBridge` contracts.
  - `model-registry.ts` (549 lines): Canonical model registry (`1 → qwen3.6-35b-a3b`, `2 → gemma4-26b-a4b`, `3 → qwen3.8-27b`), §5.2 hardware-tested defaults, real LM Studio GGUF/mmproj paths, GGUF metadata (`maxLayers: 40/30/65`, `maxContextLength: 262144`), calibrated `estimateModelMemoryGb`.
  - `effort.ts` (154 lines): MoE/Dense budget mapping, `reasoning_budget_tokens` + `enable_thinking` mutation, Qwen3.8 `high → xhigh` guard, fallback Off/On mode.
  - `tool-policy.ts` (237 lines): Strict Gemma read-only allowlist, request `tools` & `tool_choice` sanitizer, DSH deny-list builder, `isMutatingTool` & `formatToolCallSummary`.
  - `fit.ts` (129 lines): Switch Dialog fit check (`outputReserve = min(maxTokens, 16384)`) & re-read duration estimator seeded with real M8 prefill speeds (`374 / 945 / 182 t/s`).
  - `shared.test.ts` (202 lines): Unit tests for registry, effort, tool policy, and fit check.
- **Host (`src/host/`):**
  - `node-builtins.d.ts` (204 lines): Zero-dependency ambient TypeScript declarations for Node built-in modules (`node:http`, `node:fs`, `node:child_process`, etc.).
  - `preset.ts` (304 lines) & `preset.test.ts` (141 lines): Pure `buildArgs`, `parseAndValidateOverrideArgs`, `buildPresetIni` generator, and §5.2 snapshot tests.
  - `config-store.ts` (320 lines): `~/.dsh/llms-harness/{models.json, harness.json, router-preset.ini, templates/*.jinja}` persistence + in-memory overrides when `remember: false`.
  - `logger.ts` (97 lines): 10 MB × 3 rotating logger + ring tail for `llama-server.log`, `proxy.log`, `harness.log`.
  - `engine.ts` (845 lines): `EngineManager` supervising `llama-server` router `:8181`, port-8181 adoption, serialized last-wins loading with 1-token warm-up, crash backoff, clean shutdown, recursive `/proc` worker PID scanning.
  - `telemetry.ts` (307 lines): `TelemetryHub` polling `nvidia-smi` + `/proc` worker RSS, tracking rolling median prefill t/s, persisting measured peaks to `models.json`.
  - `overlays.ts` (84 lines): Exact B2.3 Planner / Builder / Assistant overlays + proxy system-message fallback.
  - `retry-inspector.ts` (241 lines): Session event log inspector locating latest turn boundaries (`prevTurnEndSeq`), user content blocks, closing `lastAssistantMessageId`, failed-without-assistant turns, and deduplicated mutating tool calls.
  - `bridge.ts` (273 lines): `/harness/*` HTTP+SSE router with strict loopback CORS, mounted on both DSH `ctx.webServer` and proxy `:1234`.
  - `proxy.ts` (655 lines) & `proxy.test.ts` (264 lines): `127.0.0.1:1234` HTTP proxy with 409 guards, effort/tool/overlay transforms, unbuffered SSE streaming, `cached_tokens` normalization, abort propagation, and port-1234 conflict recovery.
- **Client (`src/client/`):**
  - `engine-client.ts` (378 lines): Client SSE bridge subscriber (`engineStateStore`, `telemetryStore`, `hostConfigsStore`) + global dialog stores (Switch, Unload Confirm, Retry Confirm, No-Model Notice).
  - `NoModelGuard.tsx` (247 lines): `conversation.input.overlay` banner blocking send when no model is loaded while preserving the typed prompt.
  - `ModelSwitchDialog.tsx` (320 lines): `shell.overlay` host for Mid-Chat Switch Dialog (B5), 2-Step Unload Confirmation Dialog (user request), and Mutating-Tool Retry Confirmation Dialog (B6.4).
  - `RetryAction.tsx` (171 lines): `conversation.chat.assistant-actions` & `conversation.chat.turnTail` latest-turn-only Retry buttons.
- **Docs & Evidence (`docs/`):**
  - `docs/llama-server-help.txt`, `docs/PHASE2_DISCOVERY.md`, `docs/PHASE2_NOTES.md`, `docs/PHASE2_REPORT.md` (this file), and 5 verified screenshots in `docs/phase2-screens/`.

### Existing Files Modified
- `package.json`: Added `"test": "node --test 'packages/llms-harness-ui/src/**/*.test.ts'"`.
- `packages/llms-harness-ui/package.json`: Added `@deepseek-ai/dsh-client-ui-workspace` to `dsh.client.inject` (for programmatic session opening/archiving in B5/B6).
- `packages/llms-harness-ui/src/index.ts` (was empty `apply()`): Now wires `ConfigStore`, `EngineManager`, `TelemetryHub`, `HarnessProxy`, `/harness/*` on `ctx.webServer`, Zone-A `systemPrompt.section`, Gemma `tools.restrict`, `sessionQuery`/`sessions`, and disposal cleanup.
- `packages/llms-harness-ui/src/client/index.ts`: Wired bridge SSE lifecycle, new overlay/guard/retry slots, Cordis nested injects (`['remote', 'remote.agentPresets']`, `['remote', 'remote.session']`), `startNewChatWithModel` (Option A), and `executeRetryForSession`.
- `packages/llms-harness-ui/src/client/model-config-store.ts`: Migrated to v4 (`llms-harness:model-configs:v4`), delegates defaults & memory estimation to `shared/model-registry.ts`, synced with host configs.
- `packages/llms-harness-ui/src/client/ModelSelector.tsx`: Added live state dots/spinners/badges, LM-Studio Unload (`⏏`) button, B4 Gemma auto-Lite / Qwen restore, B5 Switch Dialog trigger, and Effort budget display.
- `packages/llms-harness-ui/src/client/ModelConfigModal.tsx`: Wired real host save/load/reload, measured VRAM/RAM/load display, disabled unsupported controls, `"Reset all to tested defaults"`, and `Remember settings` behavior.
- `packages/llms-harness-ui/src/client/ComposerDock.tsx` & `styles.ts`: Updated for v4 model keys and Phase 2 component styling.
- `~/.dsh/profiles/web/cordis.patch.yml` (backup at `.bak-phase2`): Context windows `163840 / 163840 / 65536`, `maxTokens: 32768 / 32768 / 16384`, `input: [text, image]` on all 3 models, `reasoningEfforts.off: none`. *(Note: DSH also updates `agent-default-model.model` dynamically in this file when models are switched in the UI.)*
- `PROJECT_CONTEXT.md`: Updated §2 contexts & GGUF paths and §6 Phase 2A+2B status & measured metrics.

---

## 4. Deviations, Spec Diffs & User Additions (What, Why, and How It Ties to the Task)

| # | Diff / Deviation | Why We Made It | How It Relates to `PHASE2_SPEC.md` |
|---|---|---|---|
| **1** | **`--no-mmap` → `--load-mode none`** | `llama-server` build `12359` removed `--no-mmap` in favor of `--load-mode [auto\|none\|mmap\|mlock\|mmap+mlock\|dio]`. | Keeps E2 (`tryMmap: false`) functional without crashing router startup. |
| **2** | **`reasoning_budget` → `reasoning_budget_tokens` + `chat_template_kwargs.enable_thinking`** | Live probing (D3) proved build `12359` ignores `reasoning_budget` in JSON chat-completion bodies, but enforces `reasoning_budget_tokens` cleanly per request. | Delivers B1 preferred mode (exact per-level thinking token budgets with **zero model reload**). |
| **3** | **Qwen3.8 Jinja `high → xhigh` translation + strip `reasoning_effort` for Qwen3.6/Gemma4** | Qwen3.8's embedded Jinja template throws a runtime exception on `reasoning_effort: "high"` (accepts only `'xhigh' \| 'medium' \| 'low'`). | Prevents 500 errors when the user selects High effort on Qwen3.8 while keeping B1 uniform across all 3 models. |
| **4** | **Bridge `/harness/*` mounted on BOTH DSH `:3080` (`ctx.webServer`) AND proxy `:1234`** | DSH `remote.*` RPC namespaces are compile-time generated (cannot be extended dynamically by plugins, D1.2). Mounting on `:1234` alone would break status/Retry UI whenever LM Studio holds port 1234. | Implements §9 bridge fallback while guaranteeing E4.9 (port-1234 conflict banner + working Retry button) works even when `:1234` fails to bind. |
| **5** | **Ambient `src/host/node-builtins.d.ts`** | Workspace lacks `@types/node` and §1.4 forbids adding dependencies unnecessarily. | Keeps `npm run typecheck` strictly clean with zero added packages. |
| **6** | **Calibrated MoE memory estimator + recursive `/proc/<pid>/task/*/children` worker RSS** | Initial Phase 1 estimator predicted `7.86 GB` VRAM for default Qwen3.6 (falsely tripping the `> 7.6 GB` warning when actual VRAM was `5.56 GB`), and reading only the router PID reported `0.3 GB` RAM instead of the worker's `14–19 GB`. | Satisfies §5.5 (no false warnings on tested defaults) and E5 (accurate real RAM telemetry). |
| **7** | **DSH `ISessions.create`/`fork` bare `SessionId` return + `workspaces.list` (`workspaceId`/`path`) + `sessions.using`** | Live browser testing revealed DSH's client `ISessions.create`/`fork` return bare `SessionId` strings (not `{ ok, value }`), `IWorkspaces` exposes `.list.getSnapshot().items[].workspaceId`, and `sessions.using` cleanly opens & prompts replacement sessions. | Fixed silent no-ops on B5 ("Start new chat") and B6 (Turn 1 & Turn 2 Retry), plus added image attachment re-read support on Retry. |
| **8** | **`RetryInspector` nested `ev.data.message.{id, content}` + mutating tool deduping** | Real DSH `assistant/message` events nest `id`/`content` inside `ev.data.message`, and emitting both `assistant/message` `tool-call` blocks and `tool/call` events caused duplicate chips (`write /path` + bare `write`). | Made B6 Retry button appear strictly on the latest turn and kept B6.4 warning chips clean. |
| **9** | **User Addition — LM-Studio Unload (`⏏`) Button + 2-Step Confirmation Modal** | Requested by user before build to match LM Studio's quick VRAM release with safety confirmation. | Extends E7 (Model Selector) cleanly; see §7 for user's follow-up feedback on its design/placement. |
| **10** | **User Addition — Switch Dialog "Start new chat" from Gemma restores last non-Gemma mode (Option A)** | Confirmed by user during planning Q&A so leaving Gemma (`Lite`) to start a Qwen coding chat automatically restores `Build` (instead of staying stuck in `Lite`). | Extends B4 + B5.5 seamlessly. |
| **11** | **User Addition — Qwen3.8 `-t 8 -tb 10` Thread Sweep** | User asked to verify whether switching Qwen3.8 from `-t 12` to `-t 8 -tb 10` restores `6–7+ t/s` decode. | Measured `-t 6/8/10/12`: `4.41 / 4.44–4.60 / 4.65 / 4.67 t/s`. Proved Qwen3.8 decode is **DDR5 memory-bandwidth bound** (~10.8 GB across 45 CPU layers/token), so `-t 8 -tb 10` is optimal for full speed + desktop responsiveness. |

---

## 5. Measured Hardware Benchmarks & Live Verification Summary

### GPU Integration Benchmarks (M8 — RTX 5060 8GB + i5-14400F + 32GB DDR5)

| Model | Context | Load | 0K Decode | Turn-2 Cache | ~42K Prefill | ~42K Decode | Needle | Peak VRAM | Peak Worker RAM |
|---|---:|---:|---:|---:|---:|---:|---|---:|---:|
| **Qwen3.6-35B-A3B** | `163840` (160K) | `9.3s` | `45.53 t/s` | `338 / 360` | `374.3 t/s` | `41.24 t/s` | PASS | `5.56 GB` | `19.44 GB` |
| **Gemma4-26B-A4B** | `163840` (160K) | `5.8s` | `38.65 t/s` | `238 / 335` | `897.7 t/s` | `30.22 t/s` | PASS | `5.92 GB` | `14.40 GB` |
| **Qwen3.8-27B** (`-t 8 -tb 10`) | `65536` (64K) | `8.6s` | `4.60 t/s` | `325 / 347` | `181.6 t/s` | `2.87 t/s` | PASS | `5.96 GB` | `15.99 GB` |

### Key Live E2E Proof & Screenshots
- **B6 Retry Zero-Trace & Prefix Cache (`proxy.log`):**
  - Turn 1 (`PINEAPPLE`) Attempt 1: `9871` prompt tokens (`0` cached, `31.9s`). Attempt 2 after Retry: `msgs=5`, last role `user`, `has_att1=False`, **`9782 / 9871` cached (99.1%)**, `1.24s`. Attempt 1 remained gone after `page.reload()`.
  - Turn 2 (`BANANA`) Retry: `msgs=7`, Turn 1 preserved, `has_att1=False`, **`9899 / 9903` cached (99.96%)**, `143ms`.
- **Verified E2E Screenshots (`docs/phase2-screens/`):**
  - [`01-hero-no-model-guard.png`](./phase2-screens/01-hero-no-model-guard.png) — Cold-start hero + No-Model Guard above composer preserving typed text
  - [`02-model-selector-unload.png`](./phase2-screens/02-model-selector-unload.png) — Model Selector (`Ready`/`Not loaded` badges, Effort slider) + Unload button
  - [`03-retry-mutating-confirm.png`](./phase2-screens/03-retry-mutating-confirm.png) — B6.4 `"Retry this turn?"` mutating-tool warning dialog
  - [`04-midchat-switch-dialog.png`](./phase2-screens/04-midchat-switch-dialog.png) — B5 Mid-Chat Switch Dialog with token count & re-read estimate
  - [`05-config-modal.png`](./phase2-screens/05-config-modal.png) — E6 Config Modal with calibrated estimate & measured metrics

---

## 6. Post-Build UI Technical Audit (Pre-Fix Notes)

During a read-only visual audit against DSH's native theme CSS (`dsh-client-ui-theme/src/styles/design-platform.css` & `base.css`), we also spotted a few technical mismatches to fix in a future UI polish pass (while **keeping the user's chosen obsidian dark theme**):
1. **Broken CSS token typo in `styles.ts` (lines 1063 & 1449):** Config Modal uses `--dsw-alias-bg-l1` / `--dsw-alias-bg-l2` (non-existent in DSH; real tokens are `--dsw-alias-bg-layer-1` / `--dsw-alias-bg-layer-2`), causing the Config Modal to fall back to lighter slate gray (`#1e1f24`) while other dialogs use obsidian (`rgba(13,13,18,0.94)`).
2. **Translucent menu surfaces (`styles.ts` lines 164–166):** `--dsw-menu-surface-fill` (`rgba(13,13,18,0.92)`) and `--dsw-specific-menu` (`rgba(13,13,18,0.94)`) over the hero gradient/text reduce contrast and make dropdowns look slightly see-through.
3. **Config Modal & Dialog native DSH feel:** Default Chromium `<input type="range">` sliders, sharp `8px` solid-bordered dialog buttons, and the bright-purple monospace `Measured:` line outside the card can be refined to match native DeepSeek Harness controls and typography hierarchy.
4. **Dark-theme scoping:** Obsidian overrides currently target `:root, body` instead of `body[data-ds-dark-theme]`, which would affect DSH Light Mode if toggled.

---

## 7. User / Dev Feedback (Action Items & Next Planning Topics)

> **Flagged directly from the user/developer after hands-on testing — do not lose these items in the next planning session.**

### A. Bug — Mode Selector (`Build ↔ Lite`) Not Updating on Qwen (High Priority)
- **User report:** While on a Qwen model, trying to swap between `Build` and `Lite` via the Mode Selector does **not** visually update the mode in the UI (unclear whether the underlying preset switches or fails).
- **Initial diagnostic lead (not yet fixed):** Check `computeModeSnapshot` & `selectPreset` in `packages/llms-harness-ui/src/client/index.ts` (lines 501–552) and `ModelSelector.tsx`:
  - `computeModeSnapshot` resolves `normalizeModeId(summary?.projectionValues?.agentPreset, preferredMode)` — if DSH's `sessions.list` row keeps `projectionValues.agentPreset` at `'standard'` (either because `remote.agentPresets.select(sessionId, presetId)` rejected, wasn't injected, or doesn't update `sessions.list` projection for blank sessions), the UI will immediately override `preferredMode` back to `Build`.
  - Verify whether `remote.agentPresets.select` actually fires, returns `{ ok: true }`, and changes the active DSH preset + tool list on Qwen.

### B. UI / UX Polish Requests (Keep Obsidian Dark Theme!)
- **Obsidian dark theme stays:** The user intentionally chose the dark obsidian theme — do **not** revert it to lighter charcoal.
- **Dropdown readability ("see through a lil"):** Make the Mode Selector / Model Selector dropdown menus more opaque/higher contrast so underlying hero glow and text don't bleed through and hurt readability.
- **Model swapping & loading animation:** User noted the current model-switching and loading feedback/animation doesn't feel polished enough yet; revisit loading state transitions and indicators.
- **Unload (`⏏`) button design / placement:** User felt the current eject button feels slightly awkward (unclear whether it's the icon styling or its placement between Mode and Model selector). Re-evaluate placement, spacing, hover state, or tucking/styling it more cleanly.
- **Native DSH consistency:** Align modal/dialog surfaces (fix `--dsw-alias-bg-l1/l2` token typo), sliders, and buttons more closely with DeepSeek Harness's native aesthetic and typography polish.

### C. Future Discussion — System Prompt & Tool Definition Context Overhead (Deferred to Next Session)
- **User report:** DSH's base system prompt + tool definitions consume too much context compared to the user's other CLI harness (where models work well with far less prompt overhead).
- **Observed baseline from today's `proxy.log`:**
  - `Build` (`standard`) mode Turn 1 prompt: **`9,871` tokens** (full DSH system prompt + **32 tool definitions**).
  - `Lite` (`minimal`) mode Turn 1 prompt (Gemma): **`333` tokens** (**2 tool definitions**).
- **Next step (saved for future discussion):** Review what is inside DSH's ~9.9K-token `Build` prompt (system prompt sections vs. tool JSON schemas), decide which DSH tools/sections are unnecessary for local 64K–160K workflows (especially critical for **Qwen3.8-27B at 64K**), and design a clean pruning/configuration strategy via DSH's `systemPrompt` / `tools.restrict` hooks or profile patch.
