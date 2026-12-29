# LLMs Harness — Phase 3B Complete Technical Architecture & Implementation Specification

> **Date:** 2026-12-05  
> **Owner:** Shogun (Wannuwat)  
> **Target Implementer:** Gemini 4 Neon / Carbon (autonomous milestone execution)  
> **Source Brief:** `docs/PHASE3_MASTER_BRIEF.md` + verified DSH `@deepseek-ai/*` internals + locked architectural decisions  
> **Repository:** `/home/wannuwat_s/Desktop/dsh_plugins` (plugin package: `packages/llms-harness-ui`)  
> **Baseline Status:** `npm run typecheck` PASS · `npm test` `56/56` PASS · `npm run build` PASS · Zero regressions permitted

---

## 0. Executive Summary, Locked Decisions & Mandatory Rules

This document is the **single, self-contained technical blueprint** for completing all remaining Phase 3B workstreams of `llms-harness-ui` across **4 sequential, independently verifiable milestones (`3B-1` → `3B-4`)**. Every DSH integration seam, file path, Cordis slot, binary format, OS command, and concurrency invariant in this spec has been verified directly against the installed DSH packages (`/home/wannuwat_s/.npm/_npx/1e7f6d9597241db0/node_modules/@deepseek-ai/`) and the target CachyOS workstation.

### 0.1 Locked Architectural Decisions (Do NOT Re-Open)

| # | Area | Locked Decision |
|---|---|---|
| **D1** | **Vault Visualization** | **Replace** the heavy 3D WebGL/Three.js Constellation (`src/constellation/index.ts`) with a **clean, crisp, butter-smooth 2D HTML5 `<canvas>` Interactive Star-Map** (zero WebGL / zero VRAM usage, drag individual stars, drag background to pan, clamped smooth zoom, multi-layer parallax twinkling starfield, glowing radial dots, AABB collision-avoiding crisp white stroke-outlined labels). Keep the rest of the Vault UI **simple** (keep current 5-tab layout `Constellation · Notes · Today · Memory · Activity`; do NOT port `docs/vault-ui-prototype.html`). |
| **D2** | **Screensaver & Keep-Awake Mode** | Add a **Full-Screen Screensaver Mode** to the 2D Constellation tab with **dual keep-awake**: browser Screen Wake Lock (`navigator.wakeLock.request('screen')`) **AND** host-side Linux `/usr/bin/systemd-inhibit --what=idle:sleep` (`src/host/keep-awake.ts`), auto-hiding HUD after 3s idle, subtle ambient star drift, live SSE note-creation pulse, and an OLED-safe shifting minimal status corner overlay (clock, active model, ctx %, VRAM, GPU job). |
| **D3** | **Discord Remote Mode Toggle Placement** | Render the toggle button in **BOTH** `sidebar.footer.action` (always visible on startup Hero screen & active chats, beside `⚙` Settings) **AND** `conversation.session.header.utilities` (top-right during active sessions, since DSH sets `hideChrome: true` on the blank Hero screen). |
| **D4** | **Discord Remote Mode Startup & Crash Recovery** | Default **`OFF`** on normal startup; persist clean-shutdown marker in `~/.dsh/llms-harness/discord-state.json` so if DSH crashes unexpectedly while Remote Mode was `ON`, it **automatically restores `ON`** on restart. |
| **D5** | **`#gemma-chat` Single-GPU Policy** | **Strict never-evict:** If `m/1`, `m/3`, or a `run_gpu_job` is currently occupying VRAM (even if idle!), Gemma4 **never** evicts VRAM — she replies immediately via Discord REST reporting what holds VRAM and telling Shogun to run `/unload` via `Harness` first. Auto-loads Gemma4 only when GPU is idle (`0 MiB`), and auto-unloads after `gemmaIdleUnloadMin` (default `20` min) of inactivity. |
| **D6** | **Discord Client Architecture** | **Zero new npm dependencies:** Native Node 26 `WebSocket` Gateway v10 + `fetch`/`FormData`/`Blob` REST client (`discord-gateway.ts`, `discord-rest.ts`). Do NOT install `discord.js`. |
| **D7** | **Gemma Read-Only Lock in Settings** | **Hard-locked:** Coding, file-write, shell, GPU-job, visual, and `discord_send` tools are unconditionally locked `OFF` for `m/2` (Gemma4) and `No Workspace` across `ToolConfigStore`, Settings UI (lock badge + disabled toggle), DSH `agent.ctx.tools.restrict`, and `HarnessProxy`. |
| **D8** | **Visual Suite Runtime (Zero New Deps)** | Drive the already-installed `/usr/bin/google-chrome-stable` (v158) headless via native Node 26 WebSocket CDP for `visual_check`; build timestamped 2×3 PNG contact sheets purely via `/usr/bin/ffmpeg` (`drawtext` + `tile=3x2`, using `/usr/share/fonts/noto/NotoSansMono-Regular.ttf`) for `record_rollout`; auto-detect workspace `.venv` / `uv` (with Node SVG→Chrome PNG fallback) for `render_plot_preview`. Do NOT install Playwright, PIL, or system matplotlib. |
| **D9** | **`run_gpu_job` KV Cache Policy** | **Skip KV slot save/restore in v1:** Clean `engine.unload()` → verify VRAM free → detached process-group run → clean `engine.load(previousModelId)` on finish/crash/timeout (or stay at `0 MiB` VRAM on `/stop` abort). |
| **D10** | **Zone-A KV Cache Safety** | `profile/core.md` (`800` tokens), Mini Library TOC (`~180` tokens), and `<workspace>/AGENTS.md` (or `CLAUDE.md`, `<= 2,000` tokens) are all **frozen per session** in Zone A (`cag-snapshots/<sessionId>*.txt`) so Turn 2..N system prompt bytes remain **100% identical (~99% KV cache hit)**. |
| **D11** | **Model Rename Propagation** | Updating `displayName`/`shortName` takes effect **immediately** in LLMs Harness UI, proxy, switch notices, prompts (`{{modelName}}` interpolation), Vault filters, and Discord status strings; also atomically updates `~/.dsh/profiles/web/cordis.patch.yml` (DSH native model badge refreshes on next restart). |
| **D12** | **Legacy Webhook Removal** | Remove raw `discordWebhookUrl` input from Today tab and migrate `src/reminder/tick.ts` + `src/host/reminder-manager.ts` to post directly via `Harness` bot (`bots.harness.token` → `channels.announcements`), keeping `notify-send` desktop fallback. |

### 0.2 Hard System Invariants (Never Violate)

1. **Single-GPU Constraint (RTX 5060 Laptop 8 GB VRAM, `sm_120`, 31 GiB DDR5):** Only **1 heavy model** OR **1 CUDA training job** may occupy VRAM at a time (`--models-max 1`, cold start = `0 MiB`).
2. **Safe Build Rule:** **NEVER** run `npm run build` while an agent turn or `llama-server` generation is active (modifying `lib/index.js` triggers DSH host HMR). Check `/harness/state` or confirm idle before building.
3. **Zero Secret Exposure:** `~/.dsh/llms-harness/discord.json` (`chmod 600`) contains live bot tokens. **NEVER** log tokens, **NEVER** return tokens from any `/harness/*` HTTP/SSE route, **NEVER** include tokens in error messages, unit tests, or git commits.
4. **Zero `Qwen4-35B-A3B` (`qwen4exp`) Regressions:** Preserve `--load-mode mmap --lazy-mode on -ot per_layer_token_embd=CPU` (`onDemandTensorLoading: 'Enabled'`) and the `qwen4exp` Jinja `reasoning_effort` mapping (`low -> low`, `medium -> high`, `high -> xhigh`, `off -> omitted + enable_thinking: false`).
5. **Pure `shared/` Boundary:** Files under `src/shared/` MUST remain free of Node built-ins (`node:*`) and React so both `lib/index.js` and `lib/client.js` bundle cleanly.

### 0.3 MANDATORY Implementer Workflow & Visual Subagent Verification Gate

Execute the 4 milestones strictly in order: **`3B-1` → `3B-2` → `3B-3` → `3B-4`**. After completing each milestone:
1. Run `npm run typecheck` — must exit `0` with zero TypeScript errors.
2. Run `npm test` — all existing `56/56` tests PLUS all new tests for the milestone must pass.
3. Confirm no LLM session is actively running, then run `npm run build` — must emit `lib/index.js`, `lib/client.js`, `lib/reminder-tick.mjs`, and `lib/constellation.js` cleanly.
4. **MANDATORY UI SUBAGENT VERIFICATION GATE (DO NOT SKIP):**
   > **Spawn a `browser` subagent to verify how the UI looks and make sure it is ready before delivering it to Shogun.**  
   Specifically, after building any milestone that touches client UI (`3B-1`, `3B-2`, `3B-3`, `3B-4`), the implementer **MUST** invoke the `browser` subagent against `http://127.0.0.1:3080` to:
   - Take and inspect real visual screenshots of every newly added/modified UI surface (2D Constellation stars + readable labels + node dragging + pan/zoom + Fullscreen Screensaver overlay, Memory 800-tok meter + TOC preview, Today tab footer, `⚙` Settings tabs `System Prompts` / `Tool Definitions` / `Discord`, Model Config Modal `Scan GGUF`, Discord toggle in sidebar footer & chat header, and new `tool.call.toolview` chat rows).
   - Verify **zero** uncaught console errors, **zero** broken layout overflows, **crisp readable contrast** on Obsidian dark surfaces (`#060608`), and **working click/toggle interactions**.
   - If the `browser` subagent reports ANY visual defect, unreadable text, overlap, clipping, or error, **fix it, rebuild, and re-verify with the `browser` subagent** until every screenshot is clean and verified ready before presenting the milestone to Shogun.

### 0.4 Complete Repository Change Map

| Milestone | New Files to Create | Existing Files to Modify |
|---|---|---|
| **3B-1** | `src/host/keep-awake.ts`<br>`src/host/keep-awake.test.ts` | `src/constellation/index.ts` *(full rewrite to 2D Canvas)*<br>`src/host/vault-core.ts`, `src/host/vault-tools.ts`, `src/host/overlays.ts`, `src/host/proxy.ts`, `src/host/telemetry.ts`, `src/host/bridge.ts`, `src/host/vault-routes.ts`, `src/index.ts`<br>`src/shared/types.ts`<br>`src/client/VaultSchedulePanel.tsx`, `src/client/VaultToolRow.tsx`, `src/client/engine-client.ts`, `src/client/styles.ts`<br>`src/host/vault-core.test.ts`, `src/host/overlays.test.ts` |
| **3B-2** | `src/host/gguf-scanner.ts`<br>`src/host/gguf-scanner.test.ts`<br>`src/host/tool-config-store.ts`<br>`src/host/tool-config-store.test.ts`<br>`src/host/cordis-patch-sync.ts`<br>`src/client/SettingsTabs.tsx` | `packages/llms-harness-ui/package.json`<br>`src/shared/types.ts`, `src/shared/effort.ts`, `src/shared/tool-policy.ts`, `src/shared/model-registry.ts`<br>`src/host/config-store.ts`, `src/host/overlays.ts`, `src/host/proxy.ts`, `src/host/bridge.ts`, `src/host/reminder-manager.ts`, `src/index.ts`<br>`src/client/ModelConfigModal.tsx`, `src/client/ModelSelector.tsx`, `src/client/ModelSwitchDialog.tsx`, `src/client/VaultSchedulePanel.tsx`, `src/client/engine-client.ts`, `src/client/index.ts`, `src/client/styles.ts`<br>`src/shared/shared.test.ts`, `src/host/proxy.test.ts` |
| **3B-3** | `src/host/discord-rest.ts`<br>`src/host/discord-gateway.ts`<br>`src/host/discord-service.ts`<br>`src/host/discord-tools.ts`<br>`src/host/discord-service.test.ts`<br>`src/client/DiscordToggle.tsx` | `src/shared/types.ts`, `src/shared/tool-policy.ts`<br>`src/host/bridge.ts`, `src/host/proxy.ts`, `src/host/reminder-manager.ts`, `src/index.ts`<br>`src/reminder/tick.ts`<br>`src/client/VaultToolRow.tsx`, `src/client/SettingsTabs.tsx`, `src/client/VaultSchedulePanel.tsx`, `src/client/engine-client.ts`, `src/client/index.ts`, `src/client/styles.ts` |
| **3B-4** | `src/host/gpu-coordinator.ts`<br>`src/host/gpu-job-runner.ts`<br>`src/host/gpu-job-runner.test.ts`<br>`src/host/cdp-screenshot.ts`<br>`src/host/visual-tools.ts`<br>`src/host/visual-tools.test.ts` | `src/shared/types.ts`, `src/shared/tool-policy.ts`<br>`src/host/engine.ts`, `src/host/bridge.ts`, `src/host/discord-service.ts`, `src/index.ts`<br>`src/client/dsh-primitives.d.ts`, `src/client/VaultToolRow.tsx`, `src/client/VaultSchedulePanel.tsx`, `src/client/engine-client.ts`, `src/client/index.ts`, `src/client/styles.ts`<br>`PROJECT_CONTEXT.md` |

---

## 1. Verified DSH Integration Seams & OS Environment Reference

All seams below were directly verified in `/home/wannuwat_s/.npm/_npx/1e7f6d9597241db0/node_modules/@deepseek-ai/`. Do **NOT** modify anything inside `@deepseek-ai/*`.

### 1.1 Client UI Seams (`packages/llms-harness-ui/src/client/`)

| Feature | Exact DSH Seam / Slot | Verified Contract & Behavior |
|---|---|---|
| **3 Native `⚙` Settings Tabs** | `settings.section` (`kind: 'list'`, `scope: 'root'`) + `settings.section.icon` (`kind: 'list'`, `scope: 'root'`, `inline: true`) | Requires adding `"@deepseek-ai/dsh-client-ui-settings"` to `dsh.client.inject` in `packages/llms-harness-ui/package.json`. Built-in section orders verified: `account: -10` (disabled), `general: 0`, `models: 10`, `plugins: 15`, `agent-presets: 20`. Register ours at **`order: 25`** (`llms-system-prompts`), **`order: 26`** (`llms-tool-definitions`), **`order: 27`** (`llms-discord`), with matching `settings.section.icon` entries using the exact same `id`. Owner props: `{ close: () => void }` for section, `{ size: number; active: boolean }` for icon. |
| **Discord Remote Mode Toggle** | `sidebar.footer.action` (`kind: 'list'`, `scope: 'root'`) **AND** `conversation.session.header.utilities` (`kind: 'list'`, `scope: 'session'`) | In `dsh-client-ui-conversation`, `conversation.session.header.utilities` is wrapped in `{!hideChrome && ...}` so it hides on the blank Hero screen (`hideChrome: true`). Mounting the compact toggle in **`sidebar.footer.action`** (currently empty, renders beside `⚙` Settings in both wide & collapsed rail states; receives `{ wide: boolean }`) guarantees 1-click access on startup/Hero, while also mounting in **`conversation.session.header.utilities`** gives instant top-right access during active chats! |
| **Chat Tool-Call Rows** | `tool.call.toolview` (`kind: 'keyed'`, `scope: 'session'`) | Keyed by exact wire tool name (`key: toolName`). Claimed keys: `vault_search`, `vault_read`, `vault_write`, `schedule`, `discord_send`, `run_gpu_job`, `visual_check`, `record_rollout`, `render_plot_preview`. Uses native `DisclosureRow` + `TextShimmer` from `@deepseek-ai/dsh-client-ui-primitives`. |
| **Native DSH Icons** | `@deepseek-ai/dsh-client-ui-primitives` | **`IconClockOutlineRegular`** (already declared in `src/client/dsh-primitives.d.ts`) → use for `schedule`. **`IconEyeOutlineRegular`** (verified exported by `dsh-client-ui-primitives`, add declaration to `src/client/dsh-primitives.d.ts`) → use for `visual_check`, `record_rollout`, `render_plot_preview`. Custom 16×16 `strokeWidth="1"` SVGs matching `BrainOutlineIcon` → `DiscordOutlineIcon` (`discord_send` + toggle) and `GpuChipOutlineIcon` (`run_gpu_job`). |

### 1.2 Host Plugin Seams (`packages/llms-harness-ui/src/`)

| Feature | Exact DSH Service / Event | Verified Signature & Behavior |
|---|---|---|
| **`#gemma-chat` 2-Way Mirror & `/stop`** | `ctx.inject(['sessionController'], ...)` (`@deepseek-ai/dsh-api-session-controller`) | Methods verified in `lib/types/index.d.ts`:<br>• `create({ cwd, agentPreset, sessionId? })` → `{ sessionId, agentPreset }`<br>• `selectModel({ sessionId, provider: 'm', model: '2' })` → `{ selected }`<br>• `prompt({ requestId, sessionId, mode: 'queue', content: [{ type: 'text', text }], clientTimeZone }, signal)` → `{ accepted: true }`<br>• `wait({ sessionId, afterSeq, timeoutMs, maxMessages }, signal)` → `{ reason: 'idle' \| 'input-required' \| 'timeout', state, output: { records, truncated } }`<br>• `cancel({ sessionId })` → `{ accepted: true }`<br>• `state({ sessionId }, signal)` / `list({}, signal)`<br>Because this is the exact service backing `ctx.remote.session`, any open web UI tab automatically live-updates when Discord prompts `#gemma-chat`! |
| **`ask_user_question` Interception** | `ctx.on('user-questions/request', handler, { prepend: true })` (plus scoped `agent.ctx.on(...)` when available, deduped by request reference / timestamp) | Verified in `dsh-user-questions/lib/index.js:708`: `UserQuestionService.ask()` calls `this.ctx.waterfall(scopeTarget(agent, agent), 'user-questions/request', { ...request, agent }, noAnswerer)`. A prepended spy middleware reads `request.questions` (`id`, `header`, `question`, `options`) and `request.agent?.session?.id`, fires our async Discord alert (non-blocking!), and immediately returns `next()` so DSH's own UI answerer runs completely untouched. |
| **Goal Completion Detection** | `ctx.on('session/event', (session, event) => ...)` | Verified in `dsh-goal/lib/index.js:267,603`: when a Goal completes, DSH appends `event.type === 'goal/change'` with `event.data?.goal?.phase === 'complete'` and `event.data?.goal?.objective`. |
| **Zero Timeout for 8-Hour `run_gpu_job`** | `dsh-tool-call-timeout-policy/lib/index.js:118` | Verified: `const timeoutMs = ctx.tools.get(exec.name, exec.agent)?.timeoutMs; if (timeoutMs === void 0) return next();`. **Omit `timeoutMs`** on `run_gpu_job`'s `defineTool` object so DSH imposes ZERO timeout. Our runner enforces `timeout_min` (1..480) internally and listens to `exec.signal` for immediate abort on UI Stop or Discord `/stop`. |
| **Live Agent Busy/Turn State** | `ctx.on('session/event', (session, event) => ...)` + `ctx.agents` | Track `turn/start` → `running = true` and `turn/end` → `running = false` per `session.id`, plus `agent/created` / `agent/disposed`. Gives O(1) live state for `/status`, `/session`, `#live-session` first-turn clear, and single-GPU checks. |

### 1.3 Verified Workstation Binaries & Paths (CachyOS Linux)

| Tool / Resource | Verified Path / Version | Used By |
|---|---|---|
| Node.js | `/usr/bin/node` (`v26.13.1`, built-in `WebSocket`, `fetch`, `FormData`, `Blob`, `node:sqlite`) | Host plugin, Discord Gateway/REST, CDP WebSocket |
| `llama-server` | `/home/wannuwat_s/.local/bin/llama-server` (`1.1.1-dev`, `commit 7a7142b`, CUDA `sm_120`) | `EngineManager` + Settings binary verify |
| `nvidia-smi` | `/usr/bin/nvidia-smi` (`memory.used,memory.total,utilization.gpu,temperature.gpu`) | `TelemetryHub`, `/status`, GPU heartbeats, VRAM verify |
| `systemd-inhibit` | `/usr/bin/systemd-inhibit` (verified active under KDE Wayland + PowerDevil) | `KeepAwakeManager` (Screensaver + GPU job keep-awake) |
| Chrome Headless | `/usr/bin/google-chrome-stable` (`Google Chrome 158.0.8127.88`) | `visual_check` + `render_plot_preview` SVG→PNG |
| FFmpeg / FFprobe | `/usr/bin/ffmpeg` (`n9.1`, `drawtext` & `tile` filters verified) + `/usr/bin/ffprobe` | `record_rollout` 2×3 timestamped contact sheet |
| Monospace Font | `/usr/share/fonts/noto/NotoSansMono-Regular.ttf` (fallback `/usr/share/fonts/noto/NotoSans-Regular.ttf`) | `ffmpeg drawtext` timestamp overlays |
| `uv` / Python | `/home/wannuwat_s/.local/bin/uv`, `/usr/bin/python3` | `render_plot_preview` (auto-detects `.venv` → `uv run --with matplotlib`) |
| `notify-send` / `systemctl` | `/usr/bin/notify-send`, `/usr/bin/systemctl` | `lib/reminder-tick.mjs` + `ReminderManager` |

---

## 2. Persistent JSON Schemas & Migration Matrix (`~/.dsh/llms-harness/`)

All writes MUST use `atomicWriteFile(targetPath, content)` (write temp file in same directory + `renameSync`).

### 2.1 `harness.json`
```ts
export interface HarnessRuntimeConfig {
  routerPort: number            // default 8181
  proxyPort: number             // default 1234
  llamaServerBin: string        // default '/home/wannuwat_s/.local/bin/llama-server'
  debugBodies: boolean          // default false
  autoKeepAwakeOnWork: boolean  // NEW (default true): hold systemd-inhibit during run_gpu_job / active turns
}
```
*Migration:* Missing `autoKeepAwakeOnWork` defaults to `true`.

### 2.2 `personas.json` (`v5` → `v6`)
```ts
export interface PersonasFileV6 {
  version: 6
  note: string
  personas: {
    planner: string   // m/1 Fast Planner & Builder (supports {{modelName}}, {{shortName}}, {{builderName}}, etc.)
    coder: string     // m/3 Heavy Deep Builder
    assistant: string // m/2 Personal Assistant (Gemma4)
  }
  vaultRules: {
    planner: string   // VAULT_SECTION_TEXTS.planner (editable in Settings -> System Prompts)
    coder: string
    assistant: string
  }
  computeRules: {
    planner: string   // Compute / GPU Task Rules (run_gpu_job, batching, visual_check)
    coder: string
    assistant: string // empty by default for Gemma
  }
  casualOverlay: string // Editable No Workspace mode instruction line
}
```
*Migration (`v5 → v6`):*
- If `parsed.version < 6`:
  - Upgrade `personas.planner` to the new `Fast Planner & Builder` default **ONLY if** it matches the old unmodified `v5` text (`contains("Role: Planner & Architect.")` and `contains("Do not make large code edits yourself")`); otherwise preserve custom edits!
  - Preserve `personas.coder` and `personas.assistant` verbatim.
  - Seed `vaultRules`, `computeRules`, and `casualOverlay` from code defaults if absent.
  - Write `version: 6` atomically.

*Template placeholders interpolated at render time (using live `ConfigStore` display/short names, NEVER hardcoded):*
- `{{modelName}}` — active slot's `displayName` (e.g. `Qwen4-35B-A3B`)
- `{{shortName}}` — active slot's `shortName` (e.g. `Qwen4`)
- `{{plannerName}}` / `{{plannerShort}}` — slot `m/1`'s `displayName` / `shortName`
- `{{assistantName}}` / `{{assistantShort}}` — slot `m/2`'s `displayName` / `shortName`
- `{{builderName}}` / `{{builderShort}}` — slot `m/3`'s `displayName` / `shortName`

### 2.3 `tool-policy.json` (NEW — `v1`)
```ts
export type ToolPolicyRoleScope = 'planner' | 'assistant' | 'coder' | 'casual'

export interface ToolPolicyFileV1 {
  version: 1
  updatedAt: string
  /** Per-scope explicit tool overrides on top of code defaults (`true` = enabled, `false` = disabled). */
  overrides: Record<ToolPolicyRoleScope, Record<string, boolean>>
}
```
*Invariant:* `GEMMA_FORBIDDEN_TOOLS` (defined in §5.2) are ALWAYS forced `false` for `assistant` and `casual`, regardless of file contents or API requests.

### 2.4 `tool-overrides.json` (NEW — `v1`)
```ts
export interface ToolDescriptionOverride {
  description?: string
  paramDescriptions?: Record<string, string>
}

export interface ToolOverridesFileV1 {
  version: 1
  updatedAt: string
  /** Keyed by exact wire tool name (e.g. 'vault_write', 'run_gpu_job'). */
  tools: Record<string, ToolDescriptionOverride>
}
```
*Invariant:* Applied in `HarnessProxy` ONLY to `tool.function.description` and `tool.function.parameters.properties[paramName].description` (for existing property keys only). Never adds/removes parameters, never mutates `type`, `enum`, or `required`.

### 2.5 `discord.json` (EXISTING — Read-Only Secret Store, `chmod 600`)
Verified live keys on disk (NEVER commit, NEVER log tokens, NEVER send tokens to client):
```ts
export interface DiscordSecretsFile {
  guildId: string
  ownerUserId: string
  bots: {
    harness: { token: string }
    assistant: { token: string }
    planner: { token: string }
    builder: { token: string }
  }
  channels: {
    general: string
    announcements: string
    liveSession: string
    gemmaChat: string
    completed: string
  }
  alerts?: {
    contextWarnPct?: number[] // [80, 95, 100]
  }
  categories?: {
    general?: string
    harness?: string
  }
}
```

### 2.6 `discord-state.json` (NEW — Non-Secret Runtime Config & Recovery State, `v1`)
```ts
export interface DiscordStateFileV1 {
  version: 1
  /** Independent toggle for systemd reminder-tick.mjs -> Harness -> #announcements */
  remindersToDiscord: boolean          // default true
  contextWarnPct: [number, number, number] // default [80, 95, 100]
  gemmaIdleUnloadMin: number           // default 20 (min 1, max 240)
  gpuHeartbeatMin: number              // default 10 (min 1, max 60)
  autoGoalCompletionCard: boolean      // default true
  /** Persistent No Workspace DSH session ID mirrored to #gemma-chat */
  gemmaSessionId: string | null
  /** Last workspace session ID that owns #live-session (so next workspace session clears it) */
  activeLiveWorkspaceSessionId: string | null
  /** Crash-recovery flags (Locked D4) */
  lastRemoteModeActive: boolean        // true while Remote Mode is ON
  cleanShutdown: boolean               // set false when Remote Mode turns ON; set true on clean exit/OFF
}
```

### 2.7 `notify.json` (Updated — Deprecate Webhook)
Keep `{ version: 1, desktop: boolean, defaultChannels: ('desktop' | 'discord')[], quietHours: null }`. Ignore/omit `discordWebhookUrl` when saving; `ReminderManager` reads `discord.json` + `discord-state.json` to report `discordConfigured: boolean` and `remindersToDiscord: boolean`.

---

## 3. Single-GPU Concurrency & State Machine

Only ONE heavy workload (one LLM model OR one `run_gpu_job`) may hold the RTX 5060 (8 GB VRAM). All GPU-mutating operations MUST acquire `GpuCoordinator.runExclusive(label, fn)` (a promise-chain mutex in `src/host/gpu-coordinator.ts`) and respect the state transitions below:

```mermaid
stateDiagram-v2
    [*] --> IDLE: Cold start (0 MiB VRAM)
    IDLE --> MODEL_LOADING: UI Load / Discord /load / #gemma-chat (idle)
    MODEL_LOADING --> MODEL_READY: Router ready
    MODEL_LOADING --> IDLE: Load failed / aborted
    MODEL_READY --> MODEL_UNLOADING: UI Unload / Discord /unload / Gemma 20m idle timer
    MODEL_UNLOADING --> IDLE: Router unloaded (0 MiB)

    MODEL_READY --> GPU_JOB_YIELDING: run_gpu_job(yield_gpu=true)
    IDLE --> GPU_JOB_RUNNING: run_gpu_job(yield_gpu=false)
    GPU_JOB_YIELDING --> GPU_JOB_RUNNING: engine.unload() + VRAM verified free
    GPU_JOB_RUNNING --> GPU_JOB_CLEANUP: Exit / Crash / Timeout / /stop abort
    GPU_JOB_CLEANUP --> MODEL_RELOADING: Normal finish/crash/timeout (kill -pgid + VRAM free)
    GPU_JOB_CLEANUP --> IDLE: Aborted via /stop or UI Stop (kill -pgid, stay 0 MiB!)
    MODEL_RELOADING --> MODEL_READY: engine.load(previousModelId)
    MODEL_RELOADING --> IDLE: Reload failed (alert #announcements)
```

### Concurrency Invariants Table

| Incoming Request | While `IDLE` | While `MODEL_READY` (`m/1` or `m/3`, idle) | While `MODEL_READY` (turn active) | While `GPU_JOB_*` |
|---|---|---|---|---|
| **UI Model Load** | Load requested model | Unload old → Load requested | Wait/confirm or reject if busy | **Reject** (`409 GPU job active`) |
| **Discord `/load <m>`** | Confirm button → Load | Confirm button → Swap | Confirm button warns active turn → cancel & swap | **Reject** (warn GPU job active, suggest `/stop`) |
| **Discord `/unload`** | Reply "Already idle" | Confirm button → Unload to `0 MiB` | Confirm button warns active turn (requires `force` or cancels turn) → Unload | **Reject** (suggest `/stop`) |
| **Discord `/stop`** | Reply "Nothing running" | Reply "No active turn/job" | Confirm button → `sessionController.cancel()` | Confirm button → `killProcessGroup(-pid)` + cancel turn + **stay `IDLE` (`0 MiB`)** |
| **`#gemma-chat` msg** | Load `m/2` → prompt → reply → start 20m idle timer | **STRICT REFUSE (Locked D5):** Reply via Gemma REST naming loaded model + VRAM + tell Shogun to run `/unload` first | **STRICT REFUSE:** Reply naming busy model + context % | **STRICT REFUSE:** Reply naming active GPU job + elapsed minutes |
| **`#gemma-chat` while `m/2` ready** | — | Reuse `m/2` directly, serialize messages per-channel FIFO, reset 20m idle timer | Queue/serialize behind in-flight Gemma turn | — |
| **Gemma 20m Idle Timer** | No-op | Only fires if `activeModel === '2'`, no active turn, no in-flight proxy stream, and no active GPU job → `engine.unload()` to `0 MiB` | Reset timer (never unload mid-turn) | No-op |

---

## 4. Milestone 3B-1 — Tier-1 Always-On Memory, 2D Interactive Star-Map + Screensaver/Keep-Awake, Schedule Icon & `m/1` Persona Upgrade

**Goal:** Immediately upgrade daily quality across all 3 models (`800`-token `profile/core.md`, "always remember" routing, frozen Mini Library TOC, frozen `<workspace>/AGENTS.md` / `CLAUDE.md`, `Fast Planner & Builder` persona for `m/1`, `IconClockOutlineRegular` for `schedule`), replace the heavy 3D WebGL Constellation with a crisp zero-VRAM **2D Interactive Canvas Star-Map**, and add **Full-Screen Screensaver Mode** with dual browser+OS keep-awake (`navigator.wakeLock` + `systemd-inhibit`).

### 4.1 New File: `packages/llms-harness-ui/src/host/keep-awake.ts`

Reference-counted Linux OS keep-awake manager using `/usr/bin/systemd-inhibit --what=idle:sleep` (verified installed on CachyOS KDE Wayland + PowerDevil). Guarantees zero orphan `sleep infinity` children on exit/HMR.

```ts
import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync } from 'node:fs'

export interface KeepAwakeStatus {
  active: boolean
  reasons: string[]
  supported: boolean
  pid: number | null
}

const SYSTEMD_INHIBIT_BIN = '/usr/bin/systemd-inhibit'

export class KeepAwakeManager {
  private readonly leases = new Map<string, string>() // leaseId -> human reason
  private child: ChildProcess | null = null
  private readonly supported: boolean
  private readonly onChange?: (status: KeepAwakeStatus) => void

  constructor(opts?: { onChange?: (status: KeepAwakeStatus) => void; binPath?: string }) {
    this.onChange = opts?.onChange
    const bin = opts?.binPath ?? SYSTEMD_INHIBIT_BIN
    this.supported = existsSync(bin)
  }

  getStatus(): KeepAwakeStatus {
    return {
      active: this.leases.size > 0 && this.child !== null && !this.child.killed,
      reasons: Array.from(this.leases.values()),
      supported: this.supported,
      pid: this.child?.pid ?? null,
    }
  }

  acquire(leaseId: string, reason = 'LLMs Harness active'): KeepAwakeStatus {
    const cleanId = leaseId.trim()
    if (!cleanId) return this.getStatus()
    this.leases.set(cleanId, reason)
    this.syncProcess()
    const status = this.getStatus()
    this.onChange?.(status)
    return status
  }

  release(leaseId: string): KeepAwakeStatus {
    this.leases.delete(leaseId.trim())
    this.syncProcess()
    const status = this.getStatus()
    this.onChange?.(status)
    return status
  }

  dispose(): void {
    this.leases.clear()
    this.killChild()
  }

  private syncProcess(): void {
    if (this.leases.size === 0) {
      this.killChild()
      return
    }
    if (!this.supported) return
    if (this.child && !this.child.killed && this.child.exitCode === null) return

    const why = Array.from(this.leases.values()).slice(0, 3).join('; ') || 'LLMs Harness active'
    try {
      const proc = spawn(
        SYSTEMD_INHIBIT_BIN,
        [
          '--what=idle:sleep',
          '--who=LLMs Harness',
          `--why=${why}`,
          '--mode=block',
          'sleep',
          'infinity',
        ],
        { stdio: 'ignore', detached: false },
      )
      proc.unref()
      proc.on('exit', () => {
        if (this.child === proc) {
          this.child = null
          this.onChange?.(this.getStatus())
        }
      })
      proc.on('error', () => {
        if (this.child === proc) {
          this.child = null
          this.onChange?.(this.getStatus())
        }
      })
      this.child = proc
    } catch {
      this.child = null
    }
  }

  private killChild(): void {
    const proc = this.child
    this.child = null
    if (!proc) return
    try {
      proc.kill('SIGTERM')
    } catch {}
  }
}
```

### 4.2 Full Rewrite: `packages/llms-harness-ui/src/constellation/index.ts` (2D Interactive Canvas Star-Map)

**CRITICAL:** Remove ALL imports of `three`, `3d-force-graph`, and `three-spritetext` from `src/constellation/index.ts` (delete `src/constellation/three-ambient.d.ts` if unused). `scripts/build-client.mjs` already bundles `src/constellation/index.ts` as an IIFE global `window.__LH_CONSTELLATION__` into `lib/constellation.js` — after this rewrite it shrinks from ~1.5 MB to ~20 KB with **0 MiB WebGL VRAM**.

#### Required Exported API (Preserves + Extends Existing Contract)
```ts
export interface ConstellationNode {
  id: string
  title: string
  folder: string
  type: string
  updated: string
  trust: string
  degree: number
  isCore?: boolean
  ghost?: boolean
  x?: number
  y?: number
}

export interface ConstellationLink {
  source: string | ConstellationNode
  target: string | ConstellationNode
  resolved: boolean
  crossFolder: boolean
}

export interface ConstellationGraphData {
  nodes: ConstellationNode[]
  links: ConstellationLink[]
}

export interface ConstellationMountOptions {
  mode: 'fullscreen' | 'mini'
  accentHex?: string
  reducedMotion?: boolean
  showAllLabels?: boolean
  screensaver?: boolean
  onSelectNode?: (node: ConstellationNode | null) => void
  onDoubleClickNode?: (node: ConstellationNode) => void
  onHoverNode?: (node: ConstellationNode | null) => void
}

export interface ConstellationController {
  updateData: (data: ConstellationGraphData) => void
  setAccent: (hex: string) => void
  setOptions: (patch: { reducedMotion?: boolean; showAllLabels?: boolean; screensaver?: boolean }) => void
  focus: (nodeId: string) => void
  resetCamera: () => void
  highlightSearch: (matchedIds: readonly string[]) => void
  flareNode: (nodeId: string) => void
  resize: () => void
  dispose: () => void
}
```

#### Exact Visual, Physics & Interaction Specification for `mount(container, initialData, opts)`
1. **Canvas Setup & High-DPI:**
   - Create one `<canvas>` filling `container` (`width: 100%; height: 100%; display: block; touch-action: none;`), attach a `ResizeObserver` that updates `canvas.width = Math.round(w * dpr)`, `canvas.height = Math.round(h * dpr)` (`dpr = Math.min(window.devicePixelRatio || 1, 2)`), and transforms context by `dpr`.
2. **Coordinate System & Camera:**
   - World coordinates `(wx, wy)` with `Core Profile` anchored near `(0, 0)`.
   - Camera state `{ x: 0, y: 0, zoom: mode === 'mini' ? 1.15 : 1.0, targetX, targetY, targetZoom }` with smooth exponential easing (`lerp` 0.14 per frame, instant when `reducedMotion`).
   - Screen transform: `sx = width / 2 + (wx - cam.x) * cam.zoom`, `sy = height / 2 + (wy - cam.y) * cam.zoom`.
   - Clamp `zoom` strictly to **`[0.35, 3.5]`** so users can never zoom out into a tiny speck or clip into infinity.
3. **2D Force-Directed Physics (Smooth Obsidian Feel):**
   - Each simulated node has `{ x, y, vx, vy, radius, pinned? }`.
   - Initial placement: `isCore` at `(0, 0)`; all other nodes placed deterministically by hash on golden-angle spiral / concentric rings (`r = 95 + 26 * sqrt(i)`) grouped softly by folder angle so zero nodes pile onto `(0, 0)` even on first frame!
   - Preserve existing `(x, y)` coordinates across `updateData()` calls; spawn newly added nodes on the outer ring and trigger `flareNode(newNode.id)` (expanding accent ripple ring for 2.4s!).
   - Per tick (while `alpha > 0.004` or actively dragging):
     - Pairwise Coulomb repulsion: `repulse = 3800 / (distSq + 400)` (soft-core prevents explosive jitter).
     - Hooke spring on each link: ideal length `110` (intra-folder) or `165` (cross-folder), spring stiffness `0.032`.
     - Gentle radial gravity toward `(0, 0)` (`0.008` for non-core, `0.06` for Core Profile unless actively dragged).
     - Velocity damping `0.86`, velocity clamp `18 px/frame`.
     - **Important:** When the user drags a node, set `draggingNode.x = worldPointer.x`, `draggingNode.y = worldPointer.y`, zero its velocity, and reheat `alpha = Math.max(alpha, 0.35)` so connected neighbors spring-follow smoothly! When released, keep its new position smoothly damped (no violent snap-back).
4. **Pointer & Wheel Interactions:**
   - Hit-test nodes in reverse draw order with generous hit radius `Math.max(node.radius * 2.2, 16) / cam.zoom`.
   - `pointerdown`:
     - If hitting a node → start node drag (`mode = 'node'`), capture pointer (`setPointerCapture`), record `downScreenPos`.
     - If hitting background → start pan (`mode = 'pan'`), set cursor `grabbing`, capture pointer.
   - `pointermove`:
     - If `mode === 'node'` → move node to pointer world coords & reheat simulation.
     - If `mode === 'pan'` → pan `cam.x -= dx / cam.zoom`, `cam.y -= dy / cam.zoom` (update both `cam` and `target` for 1:1 zero-lag feel).
     - Otherwise → update `hoveredNodeId`, set cursor `pointer` over star or `grab` over empty space.
   - `pointerup`:
     - If total pointer travel `< 5px`:
       - On node: emit `onSelectNode(node)`; if within `320ms` of previous click on same node, emit `onDoubleClickNode(node)`.
       - On empty background: emit `onSelectNode(null)`.
   - `wheel` (`{ passive: false }`):
     - `e.preventDefault()`, cursor-centered zoom `factor = Math.exp(-e.deltaY * 0.0014)`, clamp to `[0.35, 3.5]`, adjust `cam.x / cam.y` so the world point under the mouse cursor stays fixed!
5. **Stars Effects, Glowing Dots & Ambient Space Backdrop:**
   - Background fill: deep obsidian `#050509` + subtle radial nebula glow at center tinted softly (`alpha: 0.08`) by `accentHex` (`#8B5CF6` Qwen Purple / `#3B82F6` Gemma Blue).
   - **Parallax Ambient Starfield (Never Shrinks):** Generate 3 depth layers (`180` far, `140` mid, `70` near) of deterministic procedural stars `(nx, ny, size, baseAlpha, phase, speed, tint)`. Render using tiled modulo wrapping `((s.nx * tileW - cam.x * layerParallax) % tileW + tileW) % tileW` so panning infinitely in any direction always shows an endless crisp starfield! Each star gently twinkles (`alpha = baseAlpha * (0.65 + 0.35 * sin(t * speed + phase))`, static when `reducedMotion`).
   - **Occasional Shooting Star:** Every 9–16s (only when `!reducedMotion` and `mode === 'fullscreen'`), render a delicate thin diagonal fading streak across the background for ~0.9s.
   - **Screensaver Gentle Drift:** When `screensaver === true && !reducedMotion && !isDragging`, gently sway the camera target on a tiny slow Lissajous orbit (`ampX = 24`, `ampY = 14`, period ~45s) and keep stars subtly breathing.
   - **Glowing Star Dots (Cached Offscreen Radial Sprites):**
     - Folder palette: `profile: '#FFF4D6'`, `memory: '#F5C46B'`, `projects: '#8B5CF6'`, `knowledge: '#CFE0FF'`, `skills: '#E2B8FF'`, `journal: '#D8DCE6'`, `inbox: '#6B7280'`, `ghost: '#3A3F4B'`.
     - Pre-render one `64×64` offscreen canvas radial glow sprite per folder color (`white hot center -> folder color -> soft halo -> transparent`), drawn with `globalCompositeOperation = 'lighter'` for authentic glowing-dot bloom WITHOUT blurring any text!
     - Node base radius: `isCore ? 11 : ghost ? 4.5 : Math.min(9.5, 5.2 + Math.sqrt(degree) * 1.4)`.
     - Draw a crisp solid core dot on top (`source-over`) so every star looks sharp at all zoom levels.
   - **Constellation Lines & Light Pulses:**
     - Default links: `rgba(195, 210, 255, 0.16)`, `lineWidth = 1`, dashed `[4, 4]` for unresolved ghost links.
     - Hovered/selected neighborhood links: bright `accentHex` (`alpha: 0.72`, `lineWidth = 1.6`) + 2 subtle glowing pulse dots moving from source→target along each active link (`!reducedMotion`).
     - Non-neighbor nodes dim softly to `globalAlpha = 0.25` when hovering a node (makes constellations pop instantly).
6. **Guaranteed Readable Labels (Zero Overlap AABB Collision Avoidance):**
   - Font: `500 12.5px Inter, ui-sans-serif, system-ui, sans-serif` (`13.5px` bold for `Core Profile`).
   - Label draw order (priority queue):
     1. Hovered node & selected node (ALWAYS drawn)
     2. `Core Profile` (ALWAYS drawn)
     3. Search-matched nodes & neighbors of hovered node
     4. All other nodes sorted by `degree` descending (drawn when `showAllLabels === true` OR `cam.zoom >= 0.85` OR `nodes.length <= 25`)
   - For each candidate label (truncated cleanly at 28 chars with `…`), compute its screen-space bounding box `{ x1, y1, x2, y2 }` with `6px` horizontal / `4px` vertical padding positioned below the star (`sy + visualRadius + 14`). If it intersects any already-placed label box (unless it is the hovered or selected node!), skip it so text **NEVER overlaps into unreadable mush**!
   - Render with crisp dark outline halo first:
     ```ts
     ctx.lineJoin = 'round'
     ctx.miterLimit = 2
     ctx.lineWidth = 4
     ctx.strokeStyle = 'rgba(5, 5, 10, 0.94)'
     ctx.strokeText(label, sx, ly)
     ctx.fillStyle = isCore ? '#FFF7DF' : isHighlighted ? '#FFFFFF' : 'rgba(244, 246, 252, 0.92)'
     ctx.fillText(label, sx, ly)
     ```
7. **Disposal:** `cancelAnimationFrame(rafId)`, disconnect `ResizeObserver`, remove all event listeners, remove `<canvas>` from DOM.

### 4.3 Exact Surgical Edits for Milestone 3B-1

#### 1. `packages/llms-harness-ui/src/host/vault-core.ts`
- **Anchor (`line 183`):** Change `export const CAG_MAX_TOKENS = 300` → **`export const CAG_MAX_TOKENS = 800`**.
- **Add `LIBRARY_TOC_MAX_TOKENS = 180` & `AGENTS_MD_MAX_TOKENS = 2000` constants** right below `CAG_MAX_TOKENS`.
- **Add `buildLibraryToc(maxTokens = LIBRARY_TOC_MAX_TOKENS): { text: string; count: number; totalEligible: number; tokens: number }` method on `VaultService`:**
  - Query SQLite `notes` table where `folder IN ('memory', 'skills')` ordered by `updated DESC`.
  - Format header `## Library Index (memory & skills — use vault_search / vault_read)` followed by `- <path>: <title>` lines until `estimateTokens(...)` would exceed `maxTokens`.
  - If truncated, append `- ... (+<remaining> more; use vault_search)`.
  - Return `{ text: '', count: 0, totalEligible: 0, tokens: 0 }` when zero notes exist in `memory/` and `skills/`.
- **Update `getOrFreezeSessionCagBlock(sessionId)` (`line 2345`):**
  - Inside `buildBlockFromCore()`, append the `buildLibraryToc().text` block below `## Core profile (pinned, maintained by Shogun)` (separated by `\n\n`) BEFORE writing `cag-snapshots/<sessionId>.txt`. Because it is frozen into the per-session snapshot file on Turn 1, **both** `profile/core.md` (up to 800 tok) and the Mini Library TOC (~150–180 tok) remain 100% byte-identical on Turns 2..N (~99% KV cache hit)!
- **Add `getOrFreezeSessionAgentsBlock(sessionId: string | undefined | null, workspaceCwd: string | undefined | null): string` method on `VaultService`:**
  - If `!workspaceCwd`, return `''`.
  - Check `<workspaceCwd>/AGENTS.md` first, fallback to `<workspaceCwd>/CLAUDE.md`.
  - Persist frozen snapshot at `cag-snapshots/<sessionId>.agents.txt` (same `sessionId` regex guard + auto-delete in `deleteSessionCagSnapshot` & `gcOldCagSnapshots`).
  - Cap body cleanly at `AGENTS_MD_MAX_TOKENS` (~8,000 chars); if truncated, append `\n\n[Truncated at ~2,000 tokens; use read on ${fileName} for the full file.]`.
  - Wrap with heading: `## Workspace Rules (${fileName}, frozen for this session)\n${body}`.

#### 2. `packages/llms-harness-ui/src/host/overlays.ts`
- **Anchor (`line 20`, `ROLE_OVERLAY_TEXTS.planner`):** Upgrade `m/1` persona to **`Fast Planner & Builder`**:
  ```ts
  planner: [
    'Identity: You are {{modelName}}, an open-weight Mixture-of-Experts AI model developed by Alibaba Cloud (35B base parameters with 3B active per token and 20B n-gram embeddings, 160K context window, vision-capable), powered by LLMs Harness and running locally on the user\'s machine.',
    'Role: Fast Planner & Builder.',
    'You handle brainstorming, architecture, planning, and fast day-to-day coding, editing, and verification across the workspace at high speed in your 160K context window.',
    'Prefer concise, structured responses: goals, trade-offs, plan, and verified results. Never claim code or builds work without running checks.',
    'When the user wants a heavy dense-model deep coding pass, produce a clean handoff plan or status note tailored for {{builderName}} (the Heavy Deep Builder).',
    'Style rule: Never use emojis.',
  ].join('\n'),
  ```
- **Anchor (`line 57`, `VAULT_SECTION_TEXTS`):** Add the explicit **"Always Remember" routing rule** to BOTH `planner` and `assistant`:
  - `"Whenever Shogun says 'always remember X', 'never forget X', or 'from now on, always...', write it directly into profile/core.md (Tier-1 always-on memory, budget 800 tokens, auto-approved) instead of burying it in memory/*.md."`
  - Also mention: `"Check the pinned Library Index in your system prompt to see existing memory/ and skills/ books before searching."`
- **Anchor (`line 90`):** Bump `CURRENT_PERSONAS_VERSION = 6` and migrate `v5 -> v6` cleanly (upgrading unmodified `planner` while keeping any user-edited `planner`, `coder`, or `assistant` untouched). Also ensure `ensureOverlayInMessages(...)` accepts optional `agentsBlock?: string` and deterministically injects it into Zone A if DSH's `preset-minimal` (`complete: true`) dropped it!

#### 3. `packages/llms-harness-ui/src/host/vault-tools.ts`
- Update `vault_write` tool description & `path` parameter description so models explicitly know `profile/core.md` (800-token budget, auto-approved) is the target for *"always remember / never forget / from now on always"* permanent rules.

#### 4. `packages/llms-harness-ui/src/index.ts` & `packages/llms-harness-ui/src/host/proxy.ts`
- **`src/index.ts`:**
  - Instantiate `const keepAwake = new KeepAwakeManager({ onChange: (s) => bridgeRef?.broadcastEvent('keep-awake', s) })` and dispose it in BOTH `shutdownForFiberReload` and `shutdownAllForProcessExit` + `onExit`.
  - Register Zone-A section `llms-harness/workspace-agents` at **`order: 10141`** (`interpolate: false`): if `!isCasualSession(agent.session)`, call `vault.getOrFreezeSessionAgentsBlock(sessionId, cwd)`.
  - Extend `ActiveStepContext` in `src/host/proxy.ts` with `agentsBlock?: string` and populate it in `recordActiveStep(...)` so `preset-minimal` also preserves frozen `AGENTS.md`.
- **`src/host/telemetry.ts`:**
  - Update `nvidia-smi` query at line 61 to `['--query-gpu=memory.used,memory.total,utilization.gpu,temperature.gpu', '--format=csv,noheader,nounits']`.
  - Add `gpuTempC: number | null` to `SystemTelemetry` in `src/shared/types.ts` and `INITIAL_TELEMETRY` in `src/client/engine-client.ts`.
- **`src/host/bridge.ts` & `src/host/vault-routes.ts`:**
  - Add `GET /harness/vault/toc` → returns `vault.buildLibraryToc()`.
  - Add `GET /harness/keep-awake` → returns `keepAwake.getStatus()`.
  - Add `POST /harness/keep-awake` (`{ enabled: boolean, leaseId?: string, reason?: string }`) → acquires or releases `leaseId ?? 'screensaver'` and returns `{ ok: true, status }`.

#### 5. `packages/llms-harness-ui/src/client/VaultToolRow.tsx`
- Import `IconClockOutlineRegular` from `@deepseek-ai/dsh-client-ui-primitives`.
- Replace hardcoded `icon={<BrainOutlineIcon size={14} />}` at line 265 with helper `renderToolIcon(toolName)`:
  - `schedule` → `<IconClockOutlineRegular size={14} />`
  - `vault_search` | `vault_read` | `vault_write` → `<BrainOutlineIcon size={14} />`

#### 6. `packages/llms-harness-ui/src/client/VaultSchedulePanel.tsx` & `src/client/styles.ts`
- **Memory Tab (`lines 1245–1247, 2102, 2139`):**
  - Store `coreMaxTokens` from `/harness/vault/profile` (default `800`) instead of hardcoded `300`.
  - Fetch `/harness/vault/toc` when `tab === 'memory'` and display a clean read-only **"Pinned Library Index (Tier-1 TOC)"** collapsible card showing book count, token count (`~X / 180 tokens`), and preview lines.
- **2D Constellation Tab + Full-Screen Screensaver Mode (`ConstellationTabView`):**
  - Add **`Screensaver`** button in the top-right HUD (beside `Reset view` / `Read-Only`).
  - Manage `screensaverActive` + `hudVisible` state:
    - Entering Screensaver:
      1. Call `pageRef.current?.requestFullscreen?.()` (gracefully fall back to `.lh-constellation-screensaver-fixed` CSS fixed overlay if Fullscreen API throws).
      2. Acquire browser Wake Lock: `wakeLockRef.current = await navigator.wakeLock?.request('screen')`, with a `visibilitychange` listener that re-acquires while `screensaverActive`.
      3. Call `fetchHarnessJson('/keep-awake', { method: 'POST', body: JSON.stringify({ enabled: true, leaseId: 'screensaver', reason: 'Constellation Screensaver' }) })`.
      4. Call `controllerRef.current?.setOptions({ screensaver: true })`.
      5. Start 3-second mouse-inactivity timer setting `hudVisible = false` (pointermove/keydown sets `hudVisible = true` and restarts timer).
    - Exiting Screensaver (button, `Esc`, `fullscreenchange` leaving fullscreen, or unmount):
      1. Release `wakeLockRef.current?.release()`, clear timer, call `POST /harness/keep-awake` `{ enabled: false, leaseId: 'screensaver' }`, call `document.exitFullscreen()` if active, and `setOptions({ screensaver: false })`.
  - **Ambient Burn-In-Safe Status Corner Overlay (visible during Screensaver):**
    - Uses `useEngineState()` and `useTelemetry()` (plus live clock `HH:MM` updated every 15s) to show a sleek translucent corner pill (`rgba(8, 8, 14, 0.72)`, `backdrop-filter: blur(12px)`, crisp `#f4f4f8` text):
      - `HH:MM` · Active model name or `Idle · 0 MiB VRAM`
      - Context % & last `t/s` (when loaded) · VRAM used / total + GPU °C
      - Subtle `Keep-Awake Active` green dot
    - Rotates corner CSS class (`bottom-left` → `bottom-right` → `top-right` → `top-left`) every 5 minutes to prevent OLED burn-in!
  - Wire SSE `vault` changes to call `controllerRef.current?.flareNode(changedPath)` so newly written notes visibly pulse on the screensaver in real time!

### 4.4 Milestone 3B-1 Tests & Mandatory Subagent Verification

- **Unit Tests:**
  - `src/host/keep-awake.test.ts`: lease reference counting (`acquire`/`release`), clean disposal, unsupported binary graceful no-op.
  - `src/host/vault-core.test.ts`: verify `CAG_MAX_TOKENS === 800`, verify `buildLibraryToc()` respects 180-token cap and skips non-`memory`/`skills` folders, verify `getOrFreezeSessionAgentsBlock()` loads `AGENTS.md`, falls back to `CLAUDE.md`, truncates at ~2,000 tokens, and stays frozen across disk edits within the same session.
  - `src/host/overlays.test.ts`: verify `v5 → v6` planner upgrade to `Fast Planner & Builder` while preserving custom edited personas, and verify "always remember" rule in `VAULT_SECTION_TEXTS`.
- **Gate:** Run `npm run typecheck`, `npm test`, `npm run build` (confirm idle first).
- **MANDATORY `browser` SUBAGENT VISUAL VERIFICATION GATE (3B-1):**
  > Spawn a `browser` subagent to open `http://127.0.0.1:3080`, click Vault in the sidebar, and visually verify via screenshots:
  > 1. 2D Constellation renders crisp glowing stars, twinkling ambient starfield, thin constellation lines, and **100% readable non-overlapping `#FFFFFF` dark-outlined labels**.
  > 2. Dragging a star node moves it smoothly and connected links follow; dragging background pans; scrolling zooms within bounds; clicking a star opens the right slide-over Book Preview.
  > 3. Clicking **Screensaver** enters full-screen/screensaver mode, displays the minimal status corner overlay, hides HUD after idle, and cleanly exits on button/Esc with zero console errors.
  > 4. Memory tab displays **`/ 800 tokens`** and the Pinned Library Index (TOC) card; Notes tab mini-graph renders cleanly in 2D.
  > 5. Fix any visual defects found and re-verify before delivering Milestone 3B-1!

---

## 5. Milestone 3B-2 — Model Rename, Binary GGUF Auto-Scan, Dynamic Tool Config & 3 Native `⚙` Settings Tabs

**Goal:** Eliminate hardcoded model names across the entire plugin, allow swapping/renaming any of the 3 fixed slots (`m/1`, `m/2`, `m/3`) directly in the UI with ~5 ms binary `.gguf` header scanning, introduce persistent `tool-policy.json` + `tool-overrides.json` (with Gemma hard-lock), expose `llamaServerBin` verification, and mount the **3 native DSH `⚙` Settings tabs** (`System Prompts`, `Tool Definitions`, `Discord`) directly beneath `Agent presets`.

### 5.1 New File: `packages/llms-harness-ui/src/host/gguf-scanner.ts`

Zero-dependency Node binary GGUF v2/v3 header parser. Reads only the header incrementally (~3–8 ms even on 20+ GB multi-shard GGUFs), supports all 13 GGUF metadata value types (`0..12`), sums sibling multi-shard sizes (`*-00001-of-00002.gguf`), detects adjacent `mmproj*.gguf`, and auto-enables `onDemandTensorLoading: 'Enabled'` when `architecture === 'qwen4exp'`.

```ts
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

// Partial llama.cpp LLAMA_FTYPE enum table for human-readable quant labels
const GGUF_FILE_TYPE_LABELS: Record<number, string> = {
  0: 'F32', 1: 'F16', 2: 'Q4_0', 3: 'Q4_1', 7: 'Q8_0', 8: 'Q5_0', 9: 'Q5_1',
  10: 'Q2_K', 11: 'Q3_K_S', 12: 'Q3_K_M', 13: 'Q3_K_L', 14: 'Q4_K_S',
  15: 'Q4_K_M', 16: 'Q5_K_S', 17: 'Q5_K_M', 18: 'Q6_K', 19: 'IQ2_XXS',
  20: 'IQ2_XS', 21: 'Q2_K_S', 22: 'IQ3_XS', 23: 'IQ3_XXS', 24: 'IQ1_S',
  25: 'IQ4_NL', 26: 'IQ3_S', 27: 'IQ3_M', 28: 'IQ2_S', 29: 'IQ2_M',
  30: 'IQ4_XS', 31: 'IQ1_M', 32: 'BF16', 36: 'TQ1_0', 37: 'TQ2_0',
}

class BinaryReader {
  private buf: Buffer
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
        // Prefer BF16/F16 over quantized mmproj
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
```

### 5.2 New File: `packages/llms-harness-ui/src/host/tool-config-store.ts`

Manages `~/.dsh/llms-harness/tool-policy.json` and `~/.dsh/llms-harness/tool-overrides.json`, enforces **Gemma's hard-locked read-only boundary (`Locked D7`)**, and applies safe description-only overrides in `HarnessProxy`.

```ts
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { atomicWriteFile } from './config-store.ts'
import {
  BUILDER_ALLOWED_TOOLS,
  CASUAL_ALLOWED_TOOLS,
  GEMMA_READONLY_TOOLS,
  PLANNER_ALLOWED_TOOLS,
  extractOpenAiToolName,
} from '../shared/tool-policy.ts'

export type ToolPolicyRoleScope = 'planner' | 'assistant' | 'coder' | 'casual'

export interface ToolPolicyFileV1 {
  version: 1
  updatedAt: string
  overrides: Record<ToolPolicyRoleScope, Record<string, boolean>>
}

export interface ToolDescriptionOverride {
  description?: string
  paramDescriptions?: Record<string, string>
}

export interface ToolOverridesFileV1 {
  version: 1
  updatedAt: string
  tools: Record<string, ToolDescriptionOverride>
}

/**
 * HARD-LOCKED tools that can NEVER be enabled for Gemma4 (`assistant`) or `No Workspace` (`casual`).
 * Enforced unconditionally at store, Settings UI, DSH `tools.restrict`, and `HarnessProxy` layers.
 */
export const GEMMA_FORBIDDEN_TOOLS = new Set<string>([
  'write', 'edit', 'apply_patch', 'str_replace_editor',
  'bash', 'pwsh',
  'terminal_open', 'terminal_send', 'terminal_read', 'terminal_signal', 'terminal_close', 'terminal_list',
  'job_output', 'job_list', 'job_kill',
  'run_gpu_job', 'visual_check', 'record_rollout', 'render_plot_preview', 'discord_send',
  'create_goal', 'update_goal', 'get_goal',
  'team_task_create', 'team_task_update', 'send_message', 'interrupt_agent', 'ralph',
  'office_render', 'office_convert', 'office_recalculate',
])

const EMPTY_OVERRIDES = (): Record<ToolPolicyRoleScope, Record<string, boolean>> => ({
  planner: {},
  assistant: {},
  coder: {},
  casual: {},
})

export class ToolConfigStore {
  readonly policyPath: string
  readonly overridesPath: string
  private policy: ToolPolicyFileV1
  private overrides: ToolOverridesFileV1
  private readonly listeners = new Set<() => void>()

  constructor(runtimeDir: string) {
    mkdirSync(runtimeDir, { recursive: true })
    this.policyPath = join(runtimeDir, 'tool-policy.json')
    this.overridesPath = join(runtimeDir, 'tool-overrides.json')
    this.policy = this.loadPolicy()
    this.overrides = this.loadOverrides()
  }

  private loadPolicy(): ToolPolicyFileV1 {
    if (existsSync(this.policyPath)) {
      try {
        const parsed = JSON.parse(readFileSync(this.policyPath, 'utf8')) as Partial<ToolPolicyFileV1>
        if (parsed && typeof parsed.overrides === 'object' && parsed.overrides !== null) {
          const out: ToolPolicyFileV1 = {
            version: 1,
            updatedAt: parsed.updatedAt ?? new Date().toISOString(),
            overrides: {
              planner: { ...(parsed.overrides.planner ?? {}) },
              assistant: { ...(parsed.overrides.assistant ?? {}) },
              coder: { ...(parsed.overrides.coder ?? {}) },
              casual: { ...(parsed.overrides.casual ?? {}) },
            },
          }
          // Sanitize hard-locked tools on load
          for (const scope of ['assistant', 'casual'] as const) {
            for (const name of Object.keys(out.overrides[scope])) {
              if (GEMMA_FORBIDDEN_TOOLS.has(name)) delete out.overrides[scope][name]
            }
          }
          return out
        }
      } catch {}
    }
    return { version: 1, updatedAt: new Date().toISOString(), overrides: EMPTY_OVERRIDES() }
  }

  private loadOverrides(): ToolOverridesFileV1 {
    if (existsSync(this.overridesPath)) {
      try {
        const parsed = JSON.parse(readFileSync(this.overridesPath, 'utf8')) as Partial<ToolOverridesFileV1>
        if (parsed && typeof parsed.tools === 'object' && parsed.tools !== null) {
          return { version: 1, updatedAt: parsed.updatedAt ?? new Date().toISOString(), tools: { ...parsed.tools } }
        }
      } catch {}
    }
    return { version: 1, updatedAt: new Date().toISOString(), tools: {} }
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  private notify(): void {
    for (const fn of this.listeners) { try { fn() } catch {} }
  }

  getDefaultAllowedSet(scope: ToolPolicyRoleScope): ReadonlySet<string> {
    if (scope === 'assistant') return new Set(GEMMA_READONLY_TOOLS)
    if (scope === 'casual') return new Set(CASUAL_ALLOWED_TOOLS)
    if (scope === 'planner') return new Set(PLANNER_ALLOWED_TOOLS)
    return new Set(BUILDER_ALLOWED_TOOLS)
  }

  isHardLockedOff(scope: ToolPolicyRoleScope, toolName: string): boolean {
    if (scope === 'assistant' || scope === 'casual') {
      return GEMMA_FORBIDDEN_TOOLS.has(toolName)
    }
    return false
  }

  isToolEnabled(scope: ToolPolicyRoleScope, toolName: string): boolean {
    if (this.isHardLockedOff(scope, toolName)) return false
    const override = this.policy.overrides[scope]?.[toolName]
    if (typeof override === 'boolean') return override
    return this.getDefaultAllowedSet(scope).has(toolName)
  }

  getPolicy(): ToolPolicyFileV1 {
    return JSON.parse(JSON.stringify(this.policy)) as ToolPolicyFileV1
  }

  setToolEnabled(scope: ToolPolicyRoleScope, toolName: string, enabled: boolean): ToolPolicyFileV1 {
    if (enabled && this.isHardLockedOff(scope, toolName)) {
      throw new Error(`Tool "${toolName}" is hard-locked read-only for ${scope} and cannot be enabled.`)
    }
    const defaultOn = this.getDefaultAllowedSet(scope).has(toolName)
    if (enabled === defaultOn) {
      delete this.policy.overrides[scope][toolName]
    } else {
      this.policy.overrides[scope][toolName] = enabled
    }
    this.policy.updatedAt = new Date().toISOString()
    atomicWriteFile(this.policyPath, JSON.stringify(this.policy, null, 2) + '\n')
    this.notify()
    return this.getPolicy()
  }

  resetRolePolicy(scope: ToolPolicyRoleScope): ToolPolicyFileV1 {
    this.policy.overrides[scope] = {}
    this.policy.updatedAt = new Date().toISOString()
    atomicWriteFile(this.policyPath, JSON.stringify(this.policy, null, 2) + '\n')
    this.notify()
    return this.getPolicy()
  }

  getOverrides(): ToolOverridesFileV1 {
    return JSON.parse(JSON.stringify(this.overrides)) as ToolOverridesFileV1
  }

  setToolDescriptionOverride(toolName: string, override: ToolDescriptionOverride | null): ToolOverridesFileV1 {
    if (!override || (!override.description?.trim() && !override.paramDescriptions)) {
      delete this.overrides.tools[toolName]
    } else {
      const cleanParams: Record<string, string> = {}
      for (const [k, v] of Object.entries(override.paramDescriptions ?? {})) {
        if (typeof v === 'string' && v.trim()) cleanParams[k] = v.trim()
      }
      this.overrides.tools[toolName] = {
        ...(override.description?.trim() ? { description: override.description.trim() } : {}),
        ...(Object.keys(cleanParams).length > 0 ? { paramDescriptions: cleanParams } : {}),
      }
    }
    this.overrides.updatedAt = new Date().toISOString()
    atomicWriteFile(this.overridesPath, JSON.stringify(this.overrides, null, 2) + '\n')
    this.notify()
    return this.getOverrides()
  }

  /**
   * Safely applies description-only overrides onto an OpenAI `tools` array in `HarnessProxy`.
   * Locks parameter names, types, enums, and `required` arrays so DSH executors can NEVER break.
   */
  applyDescriptionOverridesToOpenAiTools(tools: unknown): unknown {
    if (!Array.isArray(tools)) return tools
    const map = this.overrides.tools
    if (Object.keys(map).length === 0) return tools

    return tools.map((raw) => {
      const name = extractOpenAiToolName(raw)
      if (!name || !map[name]) return raw
      const ov = map[name]
      const cloned = JSON.parse(JSON.stringify(raw)) as Record<string, unknown>
      const fn = (cloned.function ?? cloned) as Record<string, unknown>
      if (ov.description && typeof fn === 'object' && fn !== null) {
        fn.description = ov.description
      }
      if (ov.paramDescriptions && typeof fn?.parameters === 'object' && fn.parameters !== null) {
        const params = fn.parameters as { properties?: Record<string, Record<string, unknown>> }
        if (params.properties && typeof params.properties === 'object') {
          for (const [pKey, pDesc] of Object.entries(ov.paramDescriptions)) {
            if (Object.prototype.hasOwnProperty.call(params.properties, pKey) && params.properties[pKey]) {
              params.properties[pKey].description = pDesc
            }
          }
        }
      }
      return cloned
    })
  }
}
```

### 5.3 New File: `packages/llms-harness-ui/src/host/cordis-patch-sync.ts`

Safely updates `name` and `contextWindow` for model IDs `"1"`, `"2"`, `"3"` inside `~/.dsh/profiles/web/cordis.patch.yml` without rewriting or corrupting any other YAML block!

```ts
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { atomicWriteFile } from './config-store.ts'
import type { LocalModelConfig } from '../shared/types.ts'

export const DEFAULT_CORDIS_PATCH_PATH = join(homedir(), '.dsh', 'profiles', 'web', 'cordis.patch.yml')

/**
 * Surgically updates `name:` and `contextWindow:` lines inside the matching `- id: "1"|"2"|"3"`
 * entry of `llm-pi-ai` inside `cordis.patch.yml`. Leaves all other lines untouched.
 */
export function syncModelsToCordisPatch(
  models: readonly LocalModelConfig[],
  patchPath = DEFAULT_CORDIS_PATCH_PATH,
): { updated: boolean; error?: string } {
  if (!existsSync(patchPath)) return { updated: false, error: 'cordis.patch.yml not found' }
  try {
    const raw = readFileSync(patchPath, 'utf8')
    let next = raw
    for (const m of models) {
      if (!/^[123]$/.test(String(m.dshModelId))) continue
      const safeName = m.displayName.replace(/[\r\n:#]/g, '').trim()
      if (!safeName) continue
      const blockRe = new RegExp(
        `(-\\s+id:\\s*["']${m.dshModelId}["']\\s*\\n(?:[ \\t]+[^\\n]*\\n)*?[ \\t]+name:\\s*)([^\\n]+)`,
      )
      next = next.replace(blockRe, `$1${safeName}`)
      const ctxRe = new RegExp(
        `(-\\s+id:\\s*["']${m.dshModelId}["']\\s*\\n(?:[ \\t]+[^\\n]*\\n)*?[ \\t]+contextWindow:\\s*)(\\d+)`,
      )
      next = next.replace(ctxRe, `$1${Math.max(4096, Math.round(m.contextLength))}`)
    }
    if (next === raw) return { updated: false }
    atomicWriteFile(patchPath, next)
    return { updated: true }
  } catch (err) {
    return { updated: false, error: err instanceof Error ? err.message : String(err) }
  }
}
```

### 5.4 Exact Edits for Architecture-Aware Effort, Dynamic Model Names, Live Full-Prompt Capture & Settings API

1. **`packages/llms-harness-ui/src/shared/effort.ts`:**
   - Update `applyEffortToRequestBody(body, targetModelId, opts)` to accept optional `architecture?: string` (from `modelCfg?.architecture`).
   - Drive Jinja `reasoning_effort` mapping from **architecture first** (fallback to `MODEL_REGISTRY`):
     - `architecture === 'qwen4exp'` → `{ low: 'low', medium: 'high', high: 'xhigh' }` (`off` → omitted + `enable_thinking: false`).
     - `architecture === 'qwen35' || architecture === 'qwen3'` → `{ low: 'low', medium: 'medium', high: 'xhigh' }`.
     - `architecture === 'gemma4'` → `templateSupportsReasoningEffort = false` (uses `reasoning_budget_tokens` + `enable_thinking` only).
   - This guarantees swapping `m/3` to future `Qwen4-27B` (`qwen4exp`) works automatically without touching TypeScript!

2. **`packages/llms-harness-ui/src/host/config-store.ts`:**
   - In `save(cfg, opts)`: allow updating `displayName`, `shortName`, `ggufPath`, `mmprojPath`, `architecture`, `maxLayers`, `maxContextLength`, `isMoe`, `maxExperts`, `defaultUsedExperts`, `baseWeightsGb`, `quantLabel`, `sizeLabel`. Call `syncModelsToCordisPatch(this.getOrderedList())` whenever `displayName` or `contextLength` changes!
   - Add `updateHarnessConfig(patch: Partial<HarnessRuntimeConfig>): HarnessRuntimeConfig` persisting to `harness.json` (`llamaServerBin`, `autoKeepAwakeOnWork`, `debugBodies`).
   - Add `verifyLlamaServerBin(binPath: string): Promise<{ ok: boolean; version: string; supportsQwen4Lazy: boolean; error?: string }>` running `execFile(expandTilde(binPath), ['--version'], { timeout: 5000 })` and checking `--help` for `--lazy-mode`.

3. **`packages/llms-harness-ui/src/host/overlays.ts` & `src/host/time-context.ts`:**
   - Add `setDynamicModelNamesProvider(fn: () => Record<'1'|'2'|'3', { displayName: string; shortName: string }>)` called once from `src/index.ts` wired to `configStore`.
   - Implement `interpolateModelPlaceholders(text, activeModelId)` replacing `{{modelName}}`, `{{shortName}}`, `{{plannerName}}`, `{{plannerShort}}`, `{{assistantName}}`, `{{assistantShort}}`, `{{builderName}}`, `{{builderShort}}`.
   - Update `rewriteModelChangedText` & `rewriteModelSwitchSummary` to look up live names from the dynamic provider (zero hardcoded `Qwen4` / `Qwen3.8` / `Gemma4` strings!).
   - Expose `getEditablePrompts()`, `saveEditablePrompts(patch)`, `resetEditablePrompts(scope?)` for the `System Prompts` Settings tab, and append `computeRules[role]` cleanly in Zone A (`order: 10148`, only for `planner` and `coder` in non-casual workspace sessions!).

4. **`packages/llms-harness-ui/src/host/proxy.ts`:**
   - Accept `toolConfigStore?: ToolConfigStore` in `HarnessProxyDeps`.
   - Replace static allowlist filtering with `toolConfigStore.isToolEnabled(scope, toolName)` (still keeping `filterRequestToolsForModel` pure fallback for tests without a store!).
   - Right after tool filtering, apply `toolConfigStore.applyDescriptionOverridesToOpenAiTools(body.tools)`.
   - Also record `lastObservedToolSchemas` (`Map<string, OpenAiToolSchema>`) whenever tools pass through proxy (before filtering!) so the `Tool Definitions` Settings tab can show the exact full parameter JSON schema & estimated token cost of every DSH + Harness tool!
   - Right after `ensureOverlayInMessages(...)`, capture `lastAssembledPromptByModel.set(targetModelId, { systemText, tokenEstimate, capturedAt: Date.now(), sessionId, casual: isCasualReq, toolCount })` for the **Live Full-Prompt Inspector**!

5. **`packages/llms-harness-ui/src/host/bridge.ts` — New HTTP Routes for Milestone 3B-2:**
   - `POST /harness/model/scan-gguf` → `{ ggufPath }` → returns `{ ok: true, scan: GgufScanResult }`
   - `GET /harness/engine-config` → returns `configStore.getHarnessConfig()`
   - `PUT /harness/engine-config` → updates `llamaServerBin` / `autoKeepAwakeOnWork` / `debugBodies`
   - `POST /harness/engine/verify-bin` → `{ binPath }` → returns `{ ok, version, supportsQwen4Lazy, error? }`
   - `GET /harness/prompts` → returns `{ data: PersonasFileV6, defaults: PersonasFileV6, placeholders: Record<string, string> }`
   - `PUT /harness/prompts` → saves edits, broadcasts SSE `prompts` event
   - `POST /harness/prompts/reset` → `{ role?: 'planner'|'coder'|'assistant'|'casual' }` → resets to defaults
   - `GET /harness/prompts/inspect?model=1|2|3` → returns `proxy.getLastAssembledPrompt(model)` (exact final system prompt bytes + token estimate + timestamp)
   - `GET /harness/tools/catalog` → returns all known tool schemas (union of `ctx.tools.definitions()` + proxy-observed schemas + Harness custom tools), per-scope enabled state (`planner`, `assistant`, `coder`, `casual`), `hardLockedOff` flags, token estimates, and description overrides
   - `PUT /harness/tools/policy` → `{ scope, toolName, enabled }` → updates `tool-policy.json` (returns `400` if trying to enable a hard-locked Gemma tool), immediately re-syncs `agent.ctx.tools.restrict` on live agents!
   - `POST /harness/tools/policy/reset` → `{ scope }` → resets role to defaults
   - `PUT /harness/tools/override` → `{ toolName, override }` → updates `tool-overrides.json`

6. **`packages/llms-harness-ui/package.json`:**
   - Add `"@deepseek-ai/dsh-client-ui-settings"` to `dsh.client.inject` array!

7. **Eliminate Remaining Hardcoded Model Names in Client UI:**
   - `src/client/ModelConfigModal.tsx`: Add editable **Display Name**, **Short Name**, **GGUF Path**, **mmproj Path** inputs at the top of the modal + **`Scan GGUF`** button (calls `POST /harness/model/scan-gguf`, auto-fills all metadata fields + shows compact summary toast `"Scanned qwen4exp · 40L · 1M ctx · 20.52 GB (2 shards) in 4.2ms"`).
   - `src/client/ModelSelector.tsx`, `src/client/ModelSwitchDialog.tsx`, `src/client/VaultSchedulePanel.tsx`: Read slot display names & short names dynamically from `useHostConfigs()` (`m/1`, `m/2`, `m/3`) instead of hardcoded `'Qwen4'`, `'Qwen3.8'`, `'Gemma4'`.
   - `src/client/VaultSchedulePanel.tsx` Today tab footer (`lines 1722–1815`): **Remove** `showDiscordConfig`, `webhookInput`, password `<input>`, and `Save Webhook` button. Replace with a clean read-only status row: `Discord Reminders: Harness → #announcements (Enabled / Disabled)` + `"Open Settings → Discord"` button + `"Send test"` button.

### 5.5 New File: `packages/llms-harness-ui/src/client/SettingsTabs.tsx`

Registers 3 native DSH `⚙` Settings tabs right below `Agent presets` (`order: 20`):

| Tab ID | Order | Label | Icon (`settings.section.icon`, 16×16 1px) | Contents |
|---|---|---|---|---|
| `llms-system-prompts` | `25` | `System Prompts` | Document/Prompt outline SVG | Role/mode selector pills (`m/1 <displayName>`, `m/2 <displayName>`, `m/3 <displayName>`, `No Workspace`), placeholder reference chips (`{{modelName}}`, `{{shortName}}`, `{{builderName}}`, etc.), 3 editable cards with live token counts (**Role Persona**, **Vault & Schedule Rules**, **Compute / GPU Task Rules**), **Save** & **Reset to Default** buttons, plus **Live Full-Prompt Inspector** (read-only scrollable monospace box showing exact bytes captured by `HarnessProxy` on the last request + token count + Copy button + Refresh button). |
| `llms-tool-definitions` | `26` | `Tool Definitions` | Wrench/Sliders outline SVG | Role/mode selector pills (`m/1`, `m/2`, `m/3`, `No Workspace`), total active tools & estimated tool-schema token count badge, **Reset to Role Defaults** button, filter search box, and expandable per-tool rows: native ON/OFF toggle switch (disabled with lock icon + tooltip `"Hard-locked read-only for Assistant / No Workspace"` for `GEMMA_FORBIDDEN_TOOLS`), token estimate chip, expandable **Read-Only JSON Parameter Schema** viewer, and safe **Description Editor** (tool description textarea + per-parameter description inputs, locking parameter names/types/required fields, with Save & Reset Override). |
| `llms-discord` | `27` | `Discord` | `DiscordOutlineIcon` (16×16 1px) | **Section 1 — Remote Mode & 4-Bot Status:** Live Remote Mode ON/OFF switch + status pills for all 4 bots (`Harness`, `Gemma`, `Qwen4`, `Qwen3.8` — dynamically named!).<br>**Section 2 — Channel Mapping & Alerts:** Read-only channel summary (`#general`, `#announcements`, `#live-session`, `#gemma-chat`, `#completed`, IDs shown, zero tokens), independent toggle for **`systemd` scheduled reminders → `#announcements`**, editable thresholds (`contextWarnPct: 80 / 95 / 100`), `#gemma-chat` idle auto-unload minutes (`20`), `run_gpu_job` heartbeat minutes (`10`), `Auto-card in #completed on Goal finish` toggle, and **`Send Test Alert`** button.<br>**Section 3 — Engine Binary & Keep-Awake:** Editable `llamaServerBin` path + **`Verify binary`** button (shows version & `qwen4`/`lazy-mode` check) + **`Auto-keep-awake while agent or GPU job runs`** toggle. |

#### Exact Registration Snippet in `packages/llms-harness-ui/src/client/index.ts`
```ts
ctx.slots.inject('settings.section', () => {
  const d1 = ctx.slots.register({
    name: 'settings.section',
    id: 'llms-system-prompts',
    order: 25,
    label: () => 'System Prompts',
  }, SystemPromptsSettingsTab)
  const d2 = ctx.slots.register({
    name: 'settings.section',
    id: 'llms-tool-definitions',
    order: 26,
    label: () => 'Tool Definitions',
  }, ToolDefinitionsSettingsTab)
  const d3 = ctx.slots.register({
    name: 'settings.section',
    id: 'llms-discord',
    order: 27,
    label: () => 'Discord',
  }, DiscordSettingsTab)
  return () => { d1(); d2(); d3() }
})

ctx.slots.inject('settings.section.icon', () => {
  const i1 = ctx.slots.register({ name: 'settings.section.icon', id: 'llms-system-prompts' }, PromptTabIcon)
  const i2 = ctx.slots.register({ name: 'settings.section.icon', id: 'llms-tool-definitions' }, ToolsTabIcon)
  const i3 = ctx.slots.register({ name: 'settings.section.icon', id: 'llms-discord' }, DiscordTabIcon)
  return () => { i1(); i2(); i3() }
})
```

### 5.6 Milestone 3B-2 Tests & Mandatory Subagent Verification

- **Unit Tests:**
  - `src/host/gguf-scanner.test.ts`: construct synthetic little-endian GGUF v3 binary buffers in temp dir (testing all KV types incl. string/u32/bool/arrays, `qwen4exp` auto-enabling `onDemandTensorLoading: 'Enabled'`, multi-shard size summing, adjacent `mmproj-BF16.gguf` detection, invalid magic rejection) + optional live scan test if `Qwen4-35B-A3B-UD-IQ4_XS-00001-of-00002.gguf` exists (< 50 ms!).
  - `src/host/tool-config-store.test.ts`: verify persistence to `tool-policy.json` & `tool-overrides.json`, verify `GEMMA_FORBIDDEN_TOOLS` throws/refuses enabling for `assistant` & `casual`, verify `applyDescriptionOverridesToOpenAiTools` mutates ONLY descriptions and NEVER alters param names/types/required.
  - `src/shared/shared.test.ts` & `src/host/proxy.test.ts`: verify architecture-aware effort mapping (`qwen4exp` vs `qwen35` vs `gemma4`), `{{modelName}}` placeholder interpolation, and Live Full-Prompt Inspector capture.
- **Gate:** Run `npm run typecheck`, `npm test`, `npm run build` (confirm idle first).
- **MANDATORY `browser` SUBAGENT VISUAL VERIFICATION GATE (3B-2):**
  > Spawn a `browser` subagent to open `http://127.0.0.1:3080` and visually inspect screenshots of:
  > 1. Bottom-left `⚙` Settings dialog showing **`System Prompts`**, **`Tool Definitions`**, and **`Discord`** directly beneath **`Agent presets`** with crisp aligned 16px icons.
  > 2. Each of the 3 Settings tabs rendered cleanly on Obsidian dark theme (`#060608`), verifying Gemma's hard-locked coding tools display a lock badge and cannot be toggled ON, Live Full-Prompt Inspector renders properly, and `Verify binary` reports the live `llama-server` version.
  > 3. Model Config Modal (`⚙` on `m/1`) showing editable Display Name / Short Name / GGUF Path / mmproj Path and clicking **`Scan GGUF`** succeeds in <50 ms without errors.
  > 4. Today tab footer no longer shows the legacy Discord Webhook input and cleanly links to Settings → Discord.
  > 5. Fix any visual/layout/contrast defects and re-verify before delivering Milestone 3B-2!

---

## 6. Milestone 3B-3 — 4-Bot Private Discord Integration & On-Demand Remote Mode

**Goal:** Deliver a zero-bloat, rock-solid 4-bot private Discord integration using Node 26 built-in `WebSocket`, `fetch`, `FormData`, and `Blob` (zero `discord.js` dependency), gated by an On-Demand Remote Mode toggle (default `OFF`, auto-restored on unexpected crash), with strict owner allowlist (`1050250953686782083`), strict agent isolation for `Harness` slash commands & Confirm/Cancel button UI, `#gemma-chat` 2-way DSH session mirroring with **strict never-evict**, 1-way `discord_send` for `m/1` & `m/3`, live VRAM presence, and `systemd` reminder migration to `Harness` → `#announcements`.

### 6.1 New File: `packages/llms-harness-ui/src/host/discord-rest.ts`

Lightweight Discord API v10 REST client with rate-limit handling (`429` + `retry_after`), safe markdown chunking (`<= 1900` chars preserving code fences), multipart file uploads, instant `bulk-delete` with `>14d` fallback, guild slash command sync, and interaction callbacks.

```ts
import { readFileSync } from 'node:fs'
import { basename, extname } from 'node:path'

const DISCORD_API_BASE = 'https://discord.com/api/v10'
const USER_AGENT = 'LLMsHarness (local-dsh, 1.0)'
const TWO_WEEKS_MS = 14 * 24 * 60 * 60 * 1000 - 60_000

export interface DiscordEmbed {
  title?: string
  description?: string
  color?: number
  fields?: Array<{ name: string; value: string; inline?: boolean }>
  footer?: { text: string }
  timestamp?: string
}

export interface DiscordActionRow {
  type: 1
  components: Array<{
    type: 2
    style: 1 | 2 | 3 | 4 // Primary | Secondary | Success | Danger
    label: string
    custom_id: string
    disabled?: boolean
  }>
}

export interface DiscordMessagePayload {
  content?: string
  embeds?: DiscordEmbed[]
  components?: DiscordActionRow[]
  flags?: number // 64 = EPHEMERAL
}

const MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.log': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
}

export function chunkDiscordMarkdown(text: string, maxLen = 1900): string[] {
  const trimmed = text.trim()
  if (!trimmed) return []
  if (trimmed.length <= maxLen) return [trimmed]

  const chunks: string[] = []
  let rest = trimmed
  let openFence = ''

  while (rest.length > 0) {
    if (rest.length <= maxLen) {
      chunks.push(rest)
      break
    }
    const slice = rest.slice(0, maxLen)
    let cut = slice.lastIndexOf('\n\n')
    if (cut < maxLen * 0.4) cut = slice.lastIndexOf('\n')
    if (cut < maxLen * 0.4) cut = slice.lastIndexOf(' ')
    if (cut <= 0) cut = maxLen

    let piece = rest.slice(0, cut).trimEnd()
    rest = rest.slice(cut).trimStart()

    // Balance markdown code fences cleanly across chunks
    const fences = piece.match(/```[a-zA-Z0-9_-]*/g) ?? []
    for (const f of fences) {
      openFence = openFence ? '' : f
    }
    if (openFence) {
      piece += '\n```'
      rest = `${openFence}\n${rest}`
    }
    chunks.push(piece)
  }
  return chunks
}

export class DiscordRestClient {
  private readonly token: string

  constructor(token: string) {
    this.token = token
  }

  async request<T = unknown>(
    method: string,
    path: string,
    body?: unknown,
    opts?: { retries?: number; signal?: AbortSignal },
  ): Promise<T> {
    const retries = opts?.retries ?? 2
    for (let attempt = 0; attempt <= retries; attempt++) {
      const headers: Record<string, string> = {
        Authorization: `Bot ${this.token}`,
        'User-Agent': USER_AGENT,
      }
      let fetchBody: BodyInit | undefined
      if (body instanceof FormData) {
        fetchBody = body
      } else if (body !== undefined) {
        headers['Content-Type'] = 'application/json'
        fetchBody = JSON.stringify(body)
      }

      const res = await fetch(`${DISCORD_API_BASE}${path}`, {
        method,
        headers,
        body: fetchBody,
        signal: opts?.signal,
      })

      if (res.status === 429 && attempt < retries) {
        let waitMs = 1500
        try {
          const data = (await res.json()) as { retry_after?: number }
          if (typeof data.retry_after === 'number') waitMs = Math.min(15_000, Math.ceil(data.retry_after * 1000) + 150)
        } catch {}
        await new Promise((r) => setTimeout(r, waitMs))
        continue
      }

      if (res.status === 204) return undefined as T
      const text = await res.text()
      if (!res.ok) {
        // NEVER include auth header or token in error message
        throw new Error(`Discord REST ${method} ${path} failed (${res.status}): ${text.slice(0, 240)}`)
      }
      return (text ? JSON.parse(text) : undefined) as T
    }
    throw new Error(`Discord REST ${method} ${path} exhausted retries`)
  }

  async getCurrentUser(): Promise<{ id: string; username: string }> {
    return this.request('GET', '/users/@me')
  }

  async getGatewayBot(): Promise<{ url: string }> {
    return this.request('GET', '/gateway/bot')
  }

  async sendMessage(
    channelId: string,
    payload: DiscordMessagePayload,
    filePaths?: string[],
  ): Promise<{ id: string }> {
    if (!filePaths || filePaths.length === 0) {
      return this.request('POST', `/channels/${channelId}/messages`, payload)
    }
    const form = new FormData()
    form.append('payload_json', JSON.stringify(payload))
    filePaths.forEach((fp, idx) => {
      const bytes = readFileSync(fp)
      const mime = MIME_BY_EXT[extname(fp).toLowerCase()] ?? 'application/octet-stream'
      form.append(`files[${idx}]`, new Blob([bytes], { type: mime }), basename(fp))
    })
    return this.request('POST', `/channels/${channelId}/messages`, form)
  }

  async triggerTyping(channelId: string): Promise<void> {
    await this.request('POST', `/channels/${channelId}/typing`).catch(() => {})
  }

  async syncGuildCommands(appId: string, guildId: string, commands: unknown[]): Promise<void> {
    await this.request('PUT', `/applications/${appId}/guilds/${guildId}/commands`, commands)
  }

  async respondInteraction(
    interactionId: string,
    interactionToken: string,
    type: 4 | 5 | 6 | 7, // 4=Msg, 5=Defer, 6=DeferUpdate, 7=UpdateMsg
    data?: DiscordMessagePayload,
  ): Promise<void> {
    await this.request('POST', `/interactions/${interactionId}/${interactionToken}/callback`, {
      type,
      ...(data ? { data } : {}),
    })
  }

  async editOriginalInteraction(
    appId: string,
    interactionToken: string,
    data: DiscordMessagePayload,
  ): Promise<void> {
    await this.request('PATCH', `/webhooks/${appId}/${interactionToken}/messages/@original`, data)
  }

  /**
   * Instant bulk-delete for `#live-session` (messages < 14 days old in batches of 100,
   * graceful single-delete fallback for older messages or 1-message case).
   */
  async clearChannel(channelId: string): Promise<number> {
    let deleted = 0
    for (let round = 0; round < 5; round++) {
      const msgs = await this.request<Array<{ id: string; timestamp: string }>>(
        'GET',
        `/channels/${channelId}/messages?limit=100`,
      )
      if (!Array.isArray(msgs) || msgs.length === 0) break
      const now = Date.now()
      const recent = msgs.filter((m) => now - Date.parse(m.timestamp) < TWO_WEEKS_MS).map((m) => m.id)
      const old = msgs.filter((m) => now - Date.parse(m.timestamp) >= TWO_WEEKS_MS).map((m) => m.id)

      if (recent.length >= 2) {
        await this.request('POST', `/channels/${channelId}/messages/bulk-delete`, { messages: recent })
        deleted += recent.length
      } else if (recent.length === 1) {
        await this.request('DELETE', `/channels/${channelId}/messages/${recent[0]}`).catch(() => {})
        deleted += 1
      }
      for (const id of old) {
        await this.request('DELETE', `/channels/${channelId}/messages/${id}`).catch(() => {})
        deleted += 1
      }
      if (msgs.length < 100) break
    }
    return deleted
  }
}
```

### 6.2 New File: `packages/llms-harness-ui/src/host/discord-gateway.ts`

Zero-dep native Node 26 `WebSocket` Discord Gateway v10 client supporting:
- **Intents:**
  - `Harness` bot: `1` (`GUILDS`, receives `INTERACTION_CREATE` natively without `MESSAGE_CONTENT`).
  - `Gemma-26B-A4B` bot: `1 | (1 << 9) | (1 << 15)` (`GUILDS | GUILD_MESSAGES | MESSAGE_CONTENT`).
  - `Qwen4-35B-A3B` & `Qwen4-27B` presence-only bots: `0` (connects ONLY while loaded in VRAM, disconnects cleanly on unload, zero message reading!).
- **Protocol implementation details (must implement all):**
  1. Connect to `${resumeGatewayUrl ?? 'wss://gateway.discord.gg'}/?v=10&encoding=json` using Node 26 global `WebSocket`.
  2. On `Op 10 (HELLO)`: capture `heartbeat_interval`, send first jittered heartbeat (`Math.random() * interval`), start repeating `setInterval` sending `{ op: 1, d: lastSeq }`, track `heartbeatAckReceived` (if false before next tick, force close `4000` to trigger Resume!).
  3. On `Op 11 (HEARTBEAT_ACK)`: mark `heartbeatAckReceived = true`.
  4. Identify vs Resume:
     - If `sessionId && lastSeq !== null`: send `{ op: 6, d: { token, session_id: sessionId, seq: lastSeq } }`.
     - Else: send `{ op: 2, d: { token, intents, properties: { os: 'linux', browser: 'llms-harness', device: 'llms-harness' }, presence: initialPresence } }`.
  5. On `Op 0 (DISPATCH)`: update `lastSeq = msg.s`; on `READY`, store `sessionId`, `resumeGatewayUrl`, `botUserId`, emit `onReady`; emit `onDispatch(msg.t, msg.d)`.
  6. On `Op 7 (RECONNECT)`: close socket with `4001` (keeps `sessionId`/`lastSeq` for immediate Resume).
  7. On `Op 9 (INVALID_SESSION)`: if `d === false`, clear `sessionId`/`lastSeq`/`resumeGatewayUrl`; reconnect after `2000ms`.
  8. On `close`: if `intentionallyDisconnected`, stay disconnected with **zero timers**. If non-recoverable close code (`4004` bad token, `4010`..`4014` bad intents), transition to `'error'` and stop retrying! Otherwise exponential backoff (`1s, 2s, 5s, 15s, 30s`).
  9. `updatePresence(status: 'online' | 'idle' | 'dnd', activityName: string, activityType = 3 /* Watching */)`: throttled to at most once per `15_000 ms` via `{ op: 3, d: { since: null, activities: [{ name: activityName.slice(0, 128), type: activityType }], status, afk: false } }`.
  10. `disconnect()`: sets `intentionallyDisconnected = true`, clears heartbeat & reconnect timers, calls `ws.close(1000, 'Remote Mode OFF')`, resets status to `'offline'`.

### 6.3 New File: `packages/llms-harness-ui/src/host/discord-service.ts`

Orchestrates all 4 bots, Remote Mode lifecycle, crash recovery, slash commands + ephemeral Confirm/Cancel buttons, `#gemma-chat` 2-way bridge, automatic alerts, and live presence.

#### Exact Slash Commands Registered by `Harness` on Remote Mode Connect
Sync via `harnessRest.syncGuildCommands(harnessAppId, guildId, COMMANDS)` (note: `/load` dropdown choices dynamically pull live `displayName` from `ConfigStore` for `m/1`, `m/2`, `m/3`!):

| Command | Category | Channel Visibility Rule | Behavior |
|---|---|---|---|
| `/status` | Read-only | Ephemeral (`flags: 64`) in `#live-session`; normal visible embed in `#general`/others | Embed: loaded model (or `Idle · 0 MiB`), engine state, active session (`running`/`waiting`/`idle`), context % (`used / max`), last prefill & decode `t/s`, active GPU job (if any), VRAM `used / total`, GPU temp `°C` / util `%`, System RAM (`llamaRssMiB`). |
| `/models` | Read-only | Same | Lists `m/1`, `m/2`, `m/3` with live `displayName`, `[LOADED]` badge, quant, context length, and measured peak VRAM. |
| `/session` | Read-only | Same | Active workspace session folder name, model, turn count, context %, running/waiting state. |
| `/logs [lines]` | Read-only | Same | Tail last `N` lines (default `20`, clamp `1..60`) of active `run_gpu_job` log (if running) else `llama-server.log`, formatted in a code block (capped `<= 1850` chars). |
| `/agenda` | Read-only | Same | Queries `ScheduleService` directly (`schedule.sqlite`, **zero LLM/VRAM**): Overdue + Today + Upcoming items. |
| `/vault <query>` | Read-only | Same | Queries `VaultService.searchVault({ query, limit: 6 })` directly (**zero LLM/VRAM**): top matching book titles, paths, and snippets. |
| `/new` | Session reset | Ephemeral or `#gemma-chat` notice | Resets `#gemma-chat` mirrored `No Workspace` session (clears `gemmaSessionId` in `discord-state.json` so next message creates a fresh `No Workspace` DSH session). |
| `/load <model>` | **Control (Button Confirm)** | **Always ephemeral** (`flags: 64`) | Shows current GPU state + warning if another model is loaded or turn running (or refuses immediately if a `run_gpu_job` is active!), with **`Confirm Load`** (`style: 3`) + **`Cancel`** (`style: 2`) buttons, 30s expiry. |
| `/unload [force]` | **Control (Button Confirm)** | **Always ephemeral** | Shows loaded model + VRAM + warning if turn is active, with **`Confirm Unload`** (`style: 4`) + **`Cancel`** (`style: 2`) buttons, 30s expiry. |
| `/stop` | **Control (Button Confirm)** | **Always ephemeral** | Shows active agent turn or active `run_gpu_job` title & elapsed time, with **`Confirm Stop`** (`style: 4`) + **`Cancel`** (`style: 2`) buttons, 30s expiry. On confirm: aborts active `run_gpu_job` (kills `-pgid`, leaves VRAM `0 MiB`) and/or calls `sessionController.cancel({ sessionId })`. |
| `/clear` | **Control (Button Confirm)** | **Always ephemeral** | Asks confirmation to run instant `bulk-delete` on `#live-session`, with **`Confirm Clear`** (`style: 4`) + **`Cancel`** (`style: 2`) buttons, 30s expiry. |

#### Ephemeral Confirmation Button State Machine (30-Second Auto-Expiry)
```ts
interface PendingConfirmation {
  nonce: string
  action: 'load' | 'unload' | 'stop' | 'clear'
  params: Record<string, unknown>
  interactionToken: string
  appId: string
  expiresAt: number
  timer: ReturnType<typeof setTimeout>
}
```
- `custom_id` format: `lh:confirm:<nonce>` and `lh:cancel:<nonce>`.
- Security check on EVERY `INTERACTION_CREATE` (`type === 2` slash command OR `type === 3` button click):
  - Verify `interaction.guild_id === secrets.guildId` AND `(interaction.member?.user?.id ?? interaction.user?.id) === secrets.ownerUserId`. Drop/refuse all others!
  - **Strict Agent Isolation:** NEVER emit any DSH prompt/message into any LLM session from `Harness` interactions!
- On timeout (30s): remove from `pendingMap`, call `editOriginalInteraction` with disabled buttons (`disabled: true`) and footer `"Expired after 30s"`.
- On `Cancel`: clear timer, remove from `pendingMap`, respond `type: 7` (Update Message) with `"Cancelled."` and disabled buttons.
- On `Confirm`: clear timer, remove from `pendingMap`, immediately respond `type: 7` with `"Executing…"` and disabled buttons, execute the action (via `GpuCoordinator` / `EngineManager` / `SessionController` / `clearChannel`), then call `editOriginalInteraction` with final success/error result!

#### `#gemma-chat` 2-Way Phone Chat Flow (Strict Never-Evict — Locked D5)
Triggered ONLY on `Gemma-26B-A4B` Gateway `MESSAGE_CREATE` where:
- `Remote Mode === ON`
- `msg.channel_id === secrets.channels.gemmaChat`
- `msg.author.id === secrets.ownerUserId` && `!msg.author.bot`
- `!msg.content.startsWith('/')`

Exact execution sequence (serialized via a per-channel async queue so rapid consecutive phone messages don't race):
1. Check `gpuCoordinator.getStatus()`:
   - If `activeGpuJob` exists → post via `assistantRest.sendMessage(gemmaChat, { content: \`GPU is busy running "\${job.title}" (\${elapsedMin}m elapsed). Try again when it finishes or use /stop with Harness.\` })` and **return**.
   - If `engine.getState().modelId` is set AND `engine.getState().modelId !== '2'` → **STRICT NEVER-EVICT!** Look up loaded model's live `displayName` + current VRAM + busy/idle state, post via `assistantRest.sendMessage(gemmaChat, { content: \`GPU is holding \${loadedName} (\${vramText}, \${busy ? 'working' : 'idle'}). Run /unload with Harness first before chatting with me.\` })` and **return**.
2. If GPU is `IDLE` (`0 MiB`):
   - Call `gpuCoordinator.runExclusive('gemma-discord-load', () => engine.load('2'))` (post typing indicator immediately while loading ~6s).
3. Ensure persistent DSH `No Workspace` session exists:
   - Read `gemmaSessionId` from `discord-state.json`. Verify it still exists via `sessionController.state({ sessionId }, signal)`.
   - If missing/invalid, call `const created = await sessionController.create({ cwd: casualWorkspacePath, agentPreset: 'minimal' })` and `await sessionController.selectModel({ sessionId: created.sessionId, provider: 'm', model: '2' })`, then persist `gemmaSessionId = created.sessionId` in `discord-state.json`.
   - Record `beforeState = await sessionController.state({ sessionId }, signal)` to get `afterSeq`.
4. Start repeating `assistantRest.triggerTyping(gemmaChat)` every `8_000 ms` (in `try/finally`!).
5. Call `await sessionController.prompt({ requestId: randomUUID(), sessionId, mode: 'queue', content: [{ type: 'text', text: msg.content }], clientTimeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }, signal)`.
6. Wait for assistant reply via `sessionController.wait({ sessionId, afterSeq, timeoutMs: 300_000, maxMessages: 20 }, signal)` (loop if `reason === 'timeout'` while still running; extract final assistant text blocks from `waitResult.output.records` sorted chronologically).
7. Split reply with `chunkDiscordMarkdown(replyText, 1900)` and send each chunk via `assistantRest.sendMessage(gemmaChat, { content: chunk })`.
8. Reset the **Gemma Idle Auto-Unload Timer** (`gemmaIdleUnloadMin * 60_000`, default 20 min):
   - When the timer fires: re-check inside `gpuCoordinator.runExclusive('gemma-idle-unload', ...)` that `engine.getState().modelId === '2'`, zero active turns, zero in-flight proxy requests, and no active GPU job → call `engine.unload()` back to `0 MiB` VRAM!

#### Automatic `Harness` Alerts, `@mention` Pings, `#live-session` Lifecycle & Live Presence
All gated by `Remote Mode === ON` (except `systemd` reminders which are independent):
1. **`#live-session` Auto-Clear:** When `session/event` (`turn/start`) fires for a non-casual workspace session whose `session.id !== state.activeLiveWorkspaceSessionId`:
   - Save `state.activeLiveWorkspaceSessionId = session.id` to `discord-state.json`.
   - Call `harnessRest.clearChannel(channels.liveSession)` and post a clean start banner embed (`Session Started · <workspaceBasename> · <modelDisplayName>`).
   - Casual `No Workspace` sessions **NEVER** trigger `#live-session` clear!
2. **`ask_user_question` Waiting Alert (`user-questions/request` spy):**
   - When an agent calls `ask_user_question`, post to `#live-session` with `<@${ownerUserId}>` mention + embed listing each question's header, text, and option labels (alert-only; no remote answer buttons in v1).
3. **Context-Limit Thresholds (`80%` / `95%` / `100%`):**
   - Triggered from `HarnessProxy`'s `onTelemetry(record)` callback (`pct = Math.round((record.ctxUsed / record.ctxSize) * 100)`).
   - Maintain per-session monotonic notified set `notifiedContextThresholdsBySession: Map<string, Set<number>>` so each threshold fires at most once per session (reset on new session).
   - At `t0` (default `80%`): **silent** embed to `#announcements` + short line to `#live-session`.
   - At `t1` (`95%`) and `t2` (`100%`): **`<@${ownerUserId}>` ping** + red/amber embed to `#announcements` + short mirror in `#live-session`.
4. **Engine Crash / Fatal Error:** Post `<@${ownerUserId}>` alert embed to `#announcements`.
5. **Goal Completion (`goal/change` with `phase === 'complete'`):** If `state.autoGoalCompletionCard === true`, post compact green summary card to `#completed` (workspace, model, goal objective, turn count).
6. **Live Presence (when Remote Mode ON):**
   - `Harness` bot updates status every `15s` (throttled) on engine/telemetry/gpu-job state change:
     - Active GPU job: `Watching GPU Job: ${title} · ${elapsedMin}m` (`dnd`)
     - Loaded model: `Watching ${shortName} · ${ctxPct}% ctx · ${vramGb} GB VRAM` (`online`)
     - Idle: `Watching Idle · 0 MiB VRAM` (`idle`)
   - Model bots (`planner`, `assistant`, `builder`):
     - `assistant` (`Gemma`) is always connected when Remote Mode ON (2-way listener); set presence `online` when `m/2` loaded, `idle` when unloaded.
     - `planner` (`m/1`) and `builder` (`m/3`) connect their presence-only Gateway (`intents: 0`) **ONLY while that model is loaded in VRAM**, and call `.disconnect()` immediately when unloaded — making VRAM occupancy glanceable from the Discord member list!

### 6.4 New File: `packages/llms-harness-ui/src/host/discord-tools.ts`

Registers `discord_send` (1-way reporting tool for `m/1` & `m/3`, hard-locked OFF for Gemma & `No Workspace`):
- Parameters:
  - `channel`: `'live-session' | 'completed'` (required)
  - `title`: `string` (optional embed/header title)
  - `message`: `string` (required markdown report)
  - `attachments`: `string[]` (optional array of file paths, max 4 files)
- Execution rules:
  - If Remote Mode is `OFF`: return `{ content: [{ type: 'text', text: 'Discord Remote Mode is OFF (user is at the PC). Message was not sent.' }], isError: false }`.
  - Resolve bot identity from active model role (`planner -> bots.planner`, `coder -> bots.builder`).
  - **Strict Attachment Security Guard:** Resolve every attachment path via `realpathSync`, verify it lies strictly inside the agent's workspace `cwd` OR `~/.dsh/llms-harness/tmp/` (NEVER `~/.dsh/llms-harness/discord.json` or outside workspace!), check extension allowlist (`.png`, `.jpg`, `.jpeg`, `.webp`, `.gif`, `.mp4`, `.txt`, `.md`, `.log`, `.json`, `.csv`), and check file size `<= 25 * 1024 * 1024` bytes (25 MB).
  - Post via the model's `DiscordRestClient` (chunking long text cleanly, attaching files on the first/final message).

### 6.5 New File: `packages/llms-harness-ui/src/client/DiscordToggle.tsx`

- Custom 16×16 `strokeWidth="1"` **`DiscordOutlineIcon`** (matching `BrainOutlineIcon` stroke weight & optical bounding box `1.5..14.5`).
- Subscribes to `discordStatusStore` (pushed via SSE `discord` events from `GET /harness/events` and fetched on boot from `GET /harness/discord/status`).
- Visual states:
  - `OFF`: dimmed outline icon (`color: var(--dsw-alias-text-tertiary)`), tooltip `"Discord Remote: OFF (Local mode — click to connect)"`.
  - `connecting`: pulsing amber tint, tooltip `"Discord Remote: Connecting…"`.
  - `ON`: lit Discord blurple (`#5865F2`) icon + crisp `6px` `#22c55e` active dot, tooltip `"Discord Remote: LIVE — click to disconnect"`.
  - `not_configured`: dimmed disabled button with tooltip `"Discord not configured (missing ~/.dsh/llms-harness/discord.json)"`.
- **Mounted in BOTH slots in `src/client/index.ts` (Locked D3):**
  1. `sidebar.footer.action` (`id: 'llms-discord-toggle-sidebar'`, `order: 10`) — always visible beside `⚙` Settings on both the Hero screen and active sessions (supports both `wide: true` and `wide: false` rail mode!).
  2. `conversation.session.header.utilities` (`id: 'llms-discord-toggle-header'`, `order: 10`) — visible in the top-right header during active chats.

### 6.6 Migrate Reminders (`src/reminder/tick.ts` & `src/host/reminder-manager.ts`)

- **`src/reminder/tick.ts` (`lib/reminder-tick.mjs`):**
  - Replace raw Discord Webhook `POST` with direct **`Harness` Bot REST** (`POST https://discord.com/api/v10/channels/${announcements}/messages` with `Authorization: Bot ${harnessToken}`):
    - Read `~/.dsh/llms-harness/discord.json` (for `bots.harness.token`, `channels.announcements`, `ownerUserId`) and `~/.dsh/llms-harness/discord-state.json` (check `remindersToDiscord !== false`).
    - Works **completely independently** even when DSH is closed and even when the UI Discord Remote Mode toggle is `OFF`!
    - Include `<@${ownerUserId}>` ping on due/missed reminders so Shogun's phone notifies cleanly.
    - Graceful fallback: if offline, `discord.json` missing, or REST fails, log cleanly and still fire desktop `notify-send` (never crash the `systemd` timer!).
- **`src/host/reminder-manager.ts`:**
  - `getConfigPublic()` returns `{ desktop, defaultChannels, quietHours, discordConfigured: hasValidDiscordJson(), remindersToDiscord: readRemindersToDiscordFlag(), channelLabel: '#announcements (Harness)' }` (no `discordWebhookUrl` / `discordWebhookMasked`).
  - `sendTestNotification()` sends a test desktop popup AND a test message via `Harness` bot to `#announcements` (if configured & enabled).

### 6.7 New Bridge HTTP Routes for Milestone 3B-3 (`src/host/bridge.ts`)

- `GET /harness/discord/status` → `{ configured, remoteMode, bots: { harness, assistant, planner, builder }, channels: { general, announcements, liveSession, gemmaChat, completed }, state: DiscordStateFileV1 }` (**ZERO tokens!**)
- `POST /harness/discord/remote-mode` → `{ enabled: boolean }` → connects/disconnects bots cleanly, updates `discord-state.json`, broadcasts SSE `discord` event.
- `PUT /harness/discord/settings` → updates `remindersToDiscord`, `contextWarnPct`, `gemmaIdleUnloadMin`, `gpuHeartbeatMin`, `autoGoalCompletionCard`.
- `POST /harness/discord/test-alert` → sends live test embed via `Harness` bot to `#announcements`.

### 6.8 Milestone 3B-3 Tests & Mandatory Subagent Verification

- **Unit Tests (`src/host/discord-service.test.ts`):**
  - Mock `fetch` & `WebSocket`: verify owner allowlist rejects non-owner user IDs and wrong guild IDs; verify strict agent isolation (slash commands never call `sessionController.prompt`); verify 30s Confirm/Cancel button state machine expiry & cancel; verify `#gemma-chat` strict never-evict returns busy refusal when `m/1` or `m/3` is loaded even when idle; verify crash-recovery flag (`cleanShutdown: false && lastRemoteModeActive: true` → restores ON; normal `cleanShutdown: true` → stays OFF); verify `chunkDiscordMarkdown` balances code fences; verify `discord_send` blocks path traversal / `discord.json` attachment; verify `tick.ts` posts via `Harness` bot token and falls back cleanly when offline.
- **Gate:** Run `npm run typecheck`, `npm test`, `npm run build` (confirm idle first).
- **MANDATORY `browser` SUBAGENT VISUAL VERIFICATION GATE (3B-3):**
  > Spawn a `browser` subagent to open `http://127.0.0.1:3080` and visually verify via screenshots:
  > 1. Discord toggle icon renders cleanly in `sidebar.footer.action` on the Hero screen (default dimmed `OFF`, zero live connections) AND in `conversation.session.header.utilities` in an active chat.
  > 2. Clicking the toggle turns it lit Discord blurple with green active dot (`LIVE`) and updates the **`⚙` Settings → `Discord`** tab showing all 4 bot statuses & channel mappings cleanly; clicking `OFF` disconnects immediately.
  > 3. Clicking **`Send Test Alert`** in Settings → Discord confirms `Harness → #announcements` succeeds.
  > 4. Fix any UI/icon/alignment defects and re-verify before delivering Milestone 3B-3!

---

## 7. Milestone 3B-4 — `M3` Atomic GPU Yield Runner (`run_gpu_job`), Zero-Dep Visual Self-Check Suite & `PROJECT_CONTEXT.md` Refresh

**Goal:** Give `m/1` and `m/3` full closed-loop autonomous CUDA/RL engineering superpowers: atomic GPU yield (`run_gpu_job` up to 8 hours with zero DSH timeout, detached process-group cleanup, Discord heartbeats & `/stop` preemption) paired with zero-new-dependency visual verification (`visual_check`, `record_rollout`, `render_plot_preview`) and native `tool.call.toolview` icons.

### 7.1 New File: `packages/llms-harness-ui/src/host/gpu-coordinator.ts`

Centralizes the single-GPU state machine (§3) and mutex so `EngineManager`, `GpuJobRunner`, `DiscordService`, and UI routes can never race on VRAM:
- `runExclusive<T>(label: string, fn: () => Promise<T>): Promise<T>` — FIFO promise-chain mutex.
- `getPhase(): 'idle' | 'model_loading' | 'model_ready' | 'model_unloading' | 'gpu_job_yielding' | 'gpu_job_running' | 'gpu_job_cleanup' | 'model_reloading'`.
- `getActiveGpuJob(): ActiveGpuJobSnapshot | null` (exposes `id`, `title`, `command`, `cwd`, `logFile`, `startedAt`, `timeoutMin`, `pid`, `lastMetrics`, `lastLogTail`, `sessionId`, `previousModelId`).
- `abortActiveGpuJob(reason: string): Promise<{ aborted: boolean; title?: string }>` — called by Discord `/stop` and UI Stop; sets `abortedByUser = true` so cleanup **skips LLM reload** and leaves VRAM at `0 MiB`!
- Wire `EngineManager.load()` to reject immediately with `409` if `gpuCoordinator.getActiveGpuJob() !== null`.

### 7.2 New File: `packages/llms-harness-ui/src/host/gpu-job-runner.ts`

Registers **`run_gpu_job`** for `m/1` and `m/3` (hard-locked OFF for Gemma & `No Workspace`, added to `MUTATING_TOOL_NAMES` in `src/shared/tool-policy.ts`).

#### Exact Tool Schema (`defineTool` — MUST OMIT `timeoutMs`!)
```ts
{
  name: 'run_gpu_job',
  description:
    'Atomically unloads the local LLM to free the full 8 GB RTX 5060 VRAM, runs a heavy GPU/CUDA/RL training or compute command in a monitored detached process group (streaming logs & parsing metrics), cleans up all child processes on finish/timeout/error, and automatically reloads the LLM to return results into this turn.',
  parameters: {
    title: { type: 'string', required: true, description: 'Short descriptive job title (e.g. "PPO 3-DOF arm 500k smoke test").' },
    command: { type: 'string', required: true, description: 'Shell command executed via bash -lc inside cwd.' },
    cwd: { type: 'string', description: 'Working directory (defaults to current workspace root; must stay inside workspace).' },
    log_file: { type: 'string', description: 'Optional log file path inside workspace (defaults to .harness-jobs/<timestamp>-<slug>.log).' },
    timeout_min: { type: 'integer', description: 'Max runtime in minutes (default 60, min 1, max 480).' },
    yield_gpu: { type: 'boolean', description: 'Unload the local LLM before running to yield all 8 GB VRAM (default true).' },
  },
  // CRITICAL: Do NOT set `timeoutMs` here! `dsh-tool-call-timeout-policy` imposes zero timeout when omitted.
}
```

#### Exact Atomic Execution Lifecycle
1. **Validate inputs:** Clamp `timeout_min` to `[1, 480]` (default `60`). Validate `cwd` and `log_file` stay inside workspace root (prevent path escape). Reject if another `run_gpu_job` is already active.
2. **Reserve GPU & Acquire Keep-Awake:**
   - Record `previousModelId = engine.getState().modelId` (default `'1'` or `'3'` from agent model).
   - Register `ActiveGpuJob` in `gpuCoordinator` (broadcasts SSE `gpu-job` event to UI + 2D Screensaver HUD).
   - If `configStore.getHarnessConfig().autoKeepAwakeOnWork`, call `keepAwake.acquire('gpu-job', \`GPU job: \${title}\`)`.
   - Notify `discordService?.onGpuJobStarted(job)` (silent embed in `#live-session` + presence update).
3. **Yield VRAM (`yield_gpu !== false`):**
   - Set phase `gpu_job_yielding`.
   - Inside `gpuCoordinator.runExclusive('gpu-job-yield', ...)`, call `await engine.unload()`.
   - Poll `nvidia-smi` + `engine.getWorkerPids()` every `500ms` (up to `15s`) until zero `llama-server` model worker PIDs remain (VRAM dropped to desktop baseline `~500 MiB`).
4. **Spawn Detached Process Group:**
   - Set phase `gpu_job_running`.
   - Create `log_file` parent directory and open write stream.
   - Spawn `spawn('bash', ['-lc', command], { cwd, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, PYTHONUNBUFFERED: '1' } })`.
   - Stream both `stdout` and `stderr` to `log_file`, maintain a circular ring buffer of the last `80` non-empty lines, and parse common training metrics via regex on every line:
     ```ts
     const METRIC_RE = /\b(step|steps|iter|iteration|epoch|epochs|loss|reward|mean_reward|return|fps|sps|eval|acc|accuracy|progress)\s*[:=]\s*([-+]?\d+(?:\.\d+)?(?:e[-+]?\d+)?%?)/gi
     ```
   - Arm internal timeout timer (`timeoutMin * 60_000`) and subscribe to BOTH `exec.signal` (`abort` event) AND `gpuCoordinator`'s external `/stop` abort trigger.
   - Start Discord heartbeat interval (`discordState.gpuHeartbeatMin * 60_000`, default `10 min`) calling `discordService?.onGpuJobHeartbeat(job, telemetry.getSnapshot())` (silent `#live-session` update with elapsed time, GPU util/temp/VRAM, latest parsed metrics, and last 6 log lines).
5. **Guaranteed Zero-Orphan Process-Group Teardown (`killProcessGroup`):**
   - Set phase `gpu_job_cleanup`.
   - Clear timeout & heartbeat intervals. Close log write stream cleanly.
   - Always run process-group cleanup even if the main bash exited (catches lingering PyTorch/Isaac/MuJoCo DataLoader/CUDA subprocesses!):
     ```ts
     async function killProcessGroup(pid: number, graceMs = 5000): Promise<void> {
       try { process.kill(-pid, 'SIGTERM') } catch { return }
       const deadline = Date.now() + graceMs
       while (Date.now() < deadline) {
         try { process.kill(-pid, 0) } catch { return } // group gone
         await new Promise((r) => setTimeout(r, 250))
       }
       try { process.kill(-pid, 'SIGKILL') } catch {}
       await new Promise((r) => setTimeout(r, 500))
     }
     ```
   - Wait up to `10s` polling `nvidia-smi` for GPU memory to settle back down before reloading LLM.
6. **Post-Job Reload Policy (Locked D9):**
   - Release `keepAwake.release('gpu-job')`.
   - **Branch A — Aborted by Shogun (`/stop` or UI Stop `exec.signal`):**
     - Clear `ActiveGpuJob`, set phase `idle` (**DO NOT reload LLM — leave VRAM at `0 MiB`**!).
     - Call `discordService?.onGpuJobFinished(job, { status: 'aborted', ... })` (`@mention` in `#announcements` + `#live-session` confirming `0 MiB` VRAM).
     - Return aborted tool output.
   - **Branch B — Normal finish (`exitCode === 0`), Crash (`exitCode !== 0`), or Timeout:**
     - Call `discordService?.onGpuJobFinished(job, { status, exitCode, durationSec, parsedMetrics, logTail })` (`@mention` in `#announcements` + summary in `#live-session`).
     - If `yield_gpu !== false && previousModelId`: set phase `model_reloading`, call `await engine.load(previousModelId)` (retry once after 2s on transient VRAM release race).
     - Clear `ActiveGpuJob`, return concise structured text + JSON summary (`status`, `exitCode`, `durationSec`, `parsedMetrics`, `logFile`, `logTail` last 35 lines, `reloadedModel`) directly into the active turn so the model immediately analyzes results and iterates!

### 7.3 New File: `packages/llms-harness-ui/src/host/cdp-screenshot.ts`

Zero-dependency headless Chrome DevTools Protocol client (~115 lines) driving `/usr/bin/google-chrome-stable` (`Chrome 158`, verified installed) over Node 26 native `WebSocket`:
- Spawns `/usr/bin/google-chrome-stable --headless=new --disable-gpu --no-sandbox --disable-dev-shm-usage --remote-debugging-port=0 --user-data-dir=<mkdtempSync> about:blank`.
- Parses `DevTools listening on ws://127.0.0.1:<port>/devtools/browser/...` from stderr (timeout `10s`), fetches `http://127.0.0.1:<port>/json/list` to find the page target `webSocketDebuggerUrl`.
- Opens Node 26 `new WebSocket(pageWsUrl)` with JSON-RPC `send(method, params)` helper (`id` counter + pending promise map):
  1. `Page.enable`, `Runtime.enable`, `Emulation.setDeviceMetricsOverride({ width, height, deviceScaleFactor: 2, mobile: false })`.
  2. Collect console errors (`Runtime.consoleAPICalled` where `type === 'error'`) and uncaught exceptions (`Runtime.exceptionThrown`).
  3. `Page.navigate({ url })` → await `Page.loadEventFired` (up to `timeoutMs`).
  4. If `waitSelector`: poll `Runtime.evaluate({ expression: \`Boolean(document.querySelector(\${JSON.stringify(waitSelector)}))\` })` every `150ms` until truthy or `waitTimeoutMs`.
  5. Sleep `waitMs` (default `500ms`, max `15_000ms`).
  6. `Page.captureScreenshot({ format: 'png', captureBeyondViewport: Boolean(fullPage) })` → `Buffer.from(data, 'base64')` → write to `outputPath`.
- `finally`: close WebSocket, `SIGKILL` Chrome process if still alive, `rmSync(tmpProfileDir, { recursive: true, force: true })`.

### 7.4 New File: `packages/llms-harness-ui/src/host/visual-tools.ts`

Registers 3 zero-new-dependency visual inspection tools for `m/1` & `m/3` (hard-locked OFF for Gemma & `No Workspace`):

1. **`visual_check({ url?, file_path?, viewport_width?, viewport_height?, wait_selector?, wait_ms?, full_page?, output_path? })`:**
   - **Security Guard:** Either `url` MUST have origin `http://127.0.0.1:*` or `http://localhost:*` (reject external domains to prevent headless browser SSRF), OR `file_path` MUST resolve strictly inside workspace `cwd` (converted to `file://<absPath>`).
   - Defaults: `viewport_width = 1280`, `viewport_height = 800`, `wait_ms = 600`, `full_page = false`, `output_path = <cwd>/.harness-visual/check-<ts>.png`.
   - Calls `captureWithChromeCdp(...)`, returns `{ path, width, height, consoleErrors, tip: 'Call read_image on path to inspect visually.' }`.

2. **`record_rollout({ command, cwd?, output_mp4?, contact_sheet_path?, timeout_min?, frames?, label_prefix? })`:**
   - Defaults: `timeout_min = 10` (clamp `1..60`), `frames = 6` (`2×3` contact sheet), rollout directory `<cwd>/.harness-visual/rollout-<ts>/`.
   - Runs `bash -lc <command>` inside `cwd` with env vars:
     - `HARNESS_ROLLOUT_DIR=<rolloutDir>`
     - `HARNESS_ROLLOUT_MP4=<targetMp4>`
     - `PYTHONUNBUFFERED=1`
   - Locates `.mp4`: checks `output_mp4` (if given), else `targetMp4`, else newest `.mp4` created inside `rolloutDir` or `cwd` after start time.
   - Runs `/usr/bin/ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 <mp4Path>` to read `durationSec`.
   - Builds **timestamped 2×3 PNG contact sheet purely with `/usr/bin/ffmpeg` (zero PIL!)**:
     - Sample rate `fps = frames / Math.max(durationSec, 0.5)`.
     - Font path: `/usr/share/fonts/noto/NotoSansMono-Regular.ttf` (fallback `/usr/share/fonts/noto/NotoSans-Regular.ttf`).
     - Filtergraph:
       ```
       fps=<fps>,scale=640:360:force_original_aspect_ratio=decrease,pad=640:360:(ow-iw)/2:(oh-ih)/2:color=0x0b0b10,drawtext=fontfile=/usr/share/fonts/noto/NotoSansMono-Regular.ttf:text='#%{n}  %{pts\:hms}':x=10:y=10:fontsize=18:fontcolor=white:box=1:boxcolor=black@0.72:boxborderw=5,tile=3x2:padding=8:margin=8:color=0x060608
       ```
     - Invokes `execFile('/usr/bin/ffmpeg', ['-y', '-i', mp4Path, '-frames:v', '1', '-vf', filtergraph, contactSheetPath])`.
   - Parses numeric telemetry lines (`reward`, `collisions`, `distance`, `height`, `success`, `steps`, or JSON object line `{...}`) from script stdout.
   - Returns `{ mp4Path, contactSheetPath, durationSec, telemetry, logTail, tip: 'Call read_image on contactSheetPath to inspect frames, and discord_send with mp4Path for Shogun.' }`.

3. **`render_plot_preview({ script_path?, data_path?, plot_type?, title?, x_col?, y_cols?, output_path?, cwd? })`:**
   - Default output: `<cwd>/.harness-visual/plot-<ts>.png`.
   - **Mode A (`script_path`):** Auto-discovers Python in priority order:
     1. `<cwd>/.venv/bin/python`
     2. `<cwd>/venv/bin/python`
     3. `/home/wannuwat_s/.local/bin/uv` (`run --with matplotlib --with pillow python <script>`)
     4. `/usr/bin/python3`
     Sets `MPLBACKEND=Agg` and `HARNESS_PLOT_OUT=<outputPath>`, runs with 120s timeout, verifies PNG output exists & non-empty.
   - **Mode B (`data_path` CSV or JSON, zero Python needed!):**
     Parses CSV/JSON directly in Node, generates a clean high-DPI dark-theme SVG chart (`1200×720`, `#0b0b12` background, subtle gridlines, crisp axes, colorblind-friendly series palette `#8B5CF6 / #3B82F6 / #22C55E / #F59E0B / #EF4444`, legend, min/max/latest value callouts), wraps it in a tiny temp HTML file, and renders a razor-sharp 2× PNG via `captureWithChromeCdp(...)`!
   - Returns `{ path, width, height, tip: 'Call read_image on path to inspect chart.' }`.

### 7.5 Client UI Tool Rows, Icons & Screensaver GPU-Job Integration (Milestone 3B-4)

1. **`packages/llms-harness-ui/src/client/dsh-primitives.d.ts`:**
   - Add: `export const IconEyeOutlineRegular: ComponentType<{ size?: number; className?: string }>`
2. **`packages/llms-harness-ui/src/client/VaultToolRow.tsx`:**
   - Add custom 16×16 `strokeWidth="1"` **`GpuChipOutlineIcon`** (clean square chip with 2 pins per side + inner die square, matching `BrainOutlineIcon` stroke weight).
   - Import `DiscordOutlineIcon` from `./DiscordToggle.tsx` and `IconEyeOutlineRegular` from `@deepseek-ai/dsh-client-ui-primitives`.
   - Complete icon & summary dispatch table in `VaultToolRow.tsx`:
     - `vault_search`, `vault_read`, `vault_write` → `<BrainOutlineIcon size={14} />`
     - `schedule` → `<IconClockOutlineRegular size={14} />`
     - `discord_send` → `<DiscordOutlineIcon size={14} />` (summary: `#live-session` / `#completed` + title)
     - `run_gpu_job` → `<GpuChipOutlineIcon size={14} />` (summary: job title + live elapsed / exit code + key metric)
     - `visual_check`, `record_rollout`, `render_plot_preview` → `<IconEyeOutlineRegular size={14} />` (summary: URL/command/plot title + saved PNG path)
3. **`packages/llms-harness-ui/src/client/index.ts`:**
   - Expand the `tool.call.toolview` registration array at line 1214 to register ALL 9 tools:
     `['vault_search', 'vault_read', 'vault_write', 'schedule', 'discord_send', 'run_gpu_job', 'visual_check', 'record_rollout', 'render_plot_preview']`.
4. **`packages/llms-harness-ui/src/client/VaultSchedulePanel.tsx`:**
   - Subscribe the 2D Screensaver Ambient Corner Widget to `gpuJobStore` (SSE `gpu-job` events) so running overnight CUDA training jobs display live on the screensaver (`GPU Job: <title> · 14m · 7.1/8.0 GB VRAM · 68°C · loss=0.042`).
5. **`PROJECT_CONTEXT.md`:**
   - Update `PROJECT_CONTEXT.md` to reflect the completed Phase 3B baseline (`Qwen4-35B-A3B` Fast Planner & Builder, `Gemma4-26B-A4B` Assistant, `Qwen3.8-27B` Heavy Deep Builder, 2D Constellation + Screensaver/Keep-Awake, 800-tok Core Profile + AGENTS.md + TOC, GGUF Scanner + 3 Settings Tabs, 4-Bot Discord Remote Mode, `run_gpu_job` + Visual Self-Check Suite).

### 7.6 Milestone 3B-4 Tests & Mandatory Subagent Verification

- **Unit Tests:**
  - `src/host/gpu-job-runner.test.ts`: test single-GPU mutex serialization, `yield_gpu` calling `engine.unload()` + reload on exit 0/non-zero/timeout, `/stop` abort killing entire child process group (`spawn` spawning nested `sleep` child → verify BOTH parent & child PIDs dead!) and **skipping reload**, metric regex parser extraction, workspace `cwd`/`log_file` containment guard, and zero `timeoutMs` on `defineTool`.
  - `src/host/visual-tools.test.ts`: test `visual_check` localhost/cwd URL allowlist rejection of external URLs, test real `captureWithChromeCdp` on a local temp HTML file (verifies real PNG magic bytes `89 50 4E 47`), test `record_rollout` `ffmpeg` 2×3 contact sheet generation against a 2-second synthetic `ffmpeg -f lavfi -i testsrc` `.mp4` (verifies real PNG output!), and test `render_plot_preview` CSV→SVG→PNG mode end-to-end!
- **Gate:** Run `npm run typecheck`, `npm test`, `npm run build` (confirm idle first).
- **MANDATORY `browser` SUBAGENT VISUAL VERIFICATION GATE (3B-4):**
  > Spawn a `browser` subagent to open `http://127.0.0.1:3080` and visually inspect screenshots confirming:
  > 1. `⚙` Settings → `Tool Definitions` lists `run_gpu_job`, `visual_check`, `record_rollout`, `render_plot_preview`, and `discord_send` (enabled on `m/1` & `m/3`, **hard-locked OFF** on `m/2` & `No Workspace`).
  > 2. Chat tool rows render crisp native-weight icons (`GpuChipOutlineIcon`, `IconEyeOutlineRegular`, `DiscordOutlineIcon`, `IconClockOutlineRegular`, `BrainOutlineIcon`).
  > 3. 2D Constellation + Screensaver renders cleanly with zero console errors.
  > 4. Fix any visual defects and re-verify before final delivery to Shogun!

---

## 8. Master End-to-End Verification & Acceptance Checklist

Before declaring Phase 3B complete, confirm every item passes:

- [ ] **Automated Checks:** `npm run typecheck` PASS · `npm test` (all `56` baseline + all new Phase 3B tests `>= 100` passing) · `npm run build` PASS (zero `three`/`3d-force-graph` bloat in `lib/constellation.js`, size `< 40 KB`).
- [ ] **Mandatory `browser` Subagent Visual Sign-Off (All 4 Milestones):** Verified clean screenshots and zero console errors across 2D Constellation (drag nodes, pan, zoom, crisp non-overlapping text, Full-Screen Screensaver + corner HUD), Memory 800-tok + TOC, Today tab (no webhook input), all 3 `⚙` Settings tabs below `Agent presets`, Model Config Modal `Scan GGUF`, and Discord toggle in both sidebar footer & chat header.
- [ ] **3-Model Knowledge & KV Cache Exam:** Across `m/1` (`Qwen4-35B-A3B`), `m/2` (`Gemma4-26B-A4B`), and `m/3` (`Qwen3.8-27B`), verify Tier-1 `profile/core.md` (`800` tok + "always remember"), frozen `<workspace>/AGENTS.md` + `STATUS.md`, frozen Mini Library TOC, and **~99% KV prefix cache hit** on Turns 2–5.
- [ ] **GGUF Auto-Scan & Rename:** Scan `Qwen4-35B-A3B-UD-IQ4_XS-00001-of-00002.gguf` in `< 50 ms`, verify `qwen4exp` auto-enables lazy Engram flags and `20.52 GB` across 2 shards, verify Live Full-Prompt Inspector matches proxy system bytes, and verify `Tool Definitions` toggles persist and respect Gemma's hard-lock.
- [ ] **Discord Remote Mode Live Verification:** Confirm `OFF` = zero Gateway sockets/pings; `ON` = `Harness` + `Gemma` online, model bots online only when in VRAM, `/status` ephemeral in `#live-session` & visible in `#general`, `/unload` & `/clear` show 30s Confirm/Cancel buttons without leaking to any LLM, `#gemma-chat` auto-loads when idle & **strictly refuses** eviction when Qwen is loaded, crash-recovery restores ON after simulated unexpected kill, and `lib/reminder-tick.mjs` posts to `#announcements` with DSH closed.
- [ ] **M3 Closed-Loop CUDA + Visual Verification:** Run a real PyTorch/CUDA smoke test via `run_gpu_job` → confirm LLM unloads to `0 MiB`, `systemd-inhibit` holds wake lock, 10-min heartbeat posts to `#live-session`, model reloads cleanly on finish, `/stop` kills entire process group and leaves `0 MiB` VRAM, and `visual_check` + `record_rollout` + `render_plot_preview` produce real PNGs + `.mp4` inspectable via `read_image` and attachable via `discord_send`.
