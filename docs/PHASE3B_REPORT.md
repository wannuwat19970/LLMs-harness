# LLMs Harness — Phase 3B Implementation & Verification Report

> **Date:** 2026-12-05  
> **Owner:** Shogun (Wannuwat)  
> **Spec:** `docs/PHASE3B_TECH_SPEC.md`  
> **Repository:** `/home/wannuwat_s/Desktop/dsh_plugins` (`packages/llms-harness-ui`)

---

## Overall Progress

| Milestone | Scope | Build & Tests | Mandatory Browser Visual Gate | Status |
|---|---|---|---|---|
| **3B-1** | Tier-1 Always-On Memory (800 tok + TOC + AGENTS.md), 2D Interactive Canvas Star-Map + Screensaver/Keep-Awake, Schedule Icon, `m/1` Fast Planner & Builder | `tsc --noEmit` PASS · **`61/61` tests PASS** · `lib/constellation.js` **13.6 KB** (0 WebGL) | **PASS** (2 rounds: caught & fixed slide-over overlap, KeepAwake race, auto-fade, rounded °C, spacing, Notes copy; 0 console errors) | **Complete** |
| **3B-2** | Model Rename, Binary GGUF Auto-Scan, Dynamic Tool Config (`tool-policy.json` + `tool-overrides.json` + Gemma hard-lock) & 3 Native `⚙` Settings Tabs | `tsc --noEmit` PASS · **`69/69` tests PASS** · `lib/client.js` 561.7 KB | **PASS** (7/7 checks passed on first round: all 3 Settings tabs, Gemma Read-Only Lock, `Verify binary`, `Scan GGUF` 25.6ms, Today footer migration; 0 console errors) | **Complete** |
| **3B-3** | 4-Bot Private Discord Integration & On-Demand Remote Mode (Node 26 native WS/REST, `#gemma-chat` never-evict, `discord_send`, `tick.ts` migration) | `tsc --noEmit` PASS · **`77/77` tests PASS** · `lib/client.js` 559 KB | **PASS** (2 rounds: sidebar rail/wide + chat header toggles, LIVE `Harness` + `Send Test Alert`, zero tokens in DOM, 2-line bot cards, `4014` Message Content Intent diagnostic banner, clean OFF teardown; 0 console errors) | **Complete** |
| **3B-4** | `M3` Atomic GPU Yield Runner (`run_gpu_job`), Zero-Dep Visual Self-Check Suite (`visual_check`, `record_rollout`, `render_plot_preview`), `PROJECT_CONTEXT.md` Refresh | `tsc --noEmit` PASS · **`101/101` tests PASS** (real Chrome CDP PNG, `ffmpeg` 2×3 sheet, CSV/JSON/Python plots, nested `-pgid` kill) · `lib/constellation.js` **13.6 KB** | **PASS** (5/5 checks passed on first round: all 5 new tools ON for `m/1` & `m/3`, `Read-Only Lock` OFF for `m/2` & `No Workspace`, 2D Constellation + Screensaver HUD fade & Escape exit, Discord toggle `OFF`; 0 console errors) | **Complete** |

---

## Milestone 3B-1 — Detailed Log (Complete)

### Implemented Changes
1. **OS Keep-Awake Manager (`src/host/keep-awake.ts`, `src/host/keep-awake.test.ts`):**
   - Added reference-counted `/usr/bin/systemd-inhibit --what=idle:sleep --who="LLMs Harness" --mode=block sleep infinity` manager with clean lease tracking, graceful unsupported-binary fallback, and guaranteed disposal on fiber reload and process exit.
   - Wired `GET /harness/keep-awake`, `POST /harness/keep-awake`, and live SSE `keep-awake` broadcasts in `src/host/bridge.ts` and `src/client/engine-client.ts`.
2. **Zero-VRAM 2D Interactive Canvas Star-Map (`src/constellation/index.ts`):**
   - Completely replaced Three.js / `3d-force-graph` WebGL rendering (`~1.5 MB` → **`13.6 KB`** minified, zero VRAM) and deleted `src/constellation/three-ambient.d.ts`.
   - Implemented high-DPI 2D `<canvas>` physics (Coulomb repulsion, Hooke springs, gentle radial gravity, drag individual star with neighbor spring-follow, 1:1 pan, cursor-centered zoom clamped to `[0.35, 3.5]`), 3-layer endless tiled parallax twinkling starfield + occasional shooting star, cached offscreen radial glow sprites (`lighter` bloom) + crisp solid star cores, AABB collision-avoiding `#FFFFFF` dark-outlined labels, live SSE note-write flare ripples, and gentle Screensaver Lissajous drift.
3. **Full-Screen Screensaver Mode & Burn-In-Safe Status Corner (`src/client/VaultSchedulePanel.tsx`, `src/client/styles.ts`):**
   - Dual keep-awake (`navigator.wakeLock` + host `systemd-inhibit` via `/harness/keep-awake`), `requestFullscreen()` with `.lh-constellation-screensaver-fixed` CSS fallback, automatic 3s idle HUD fade-out, Escape/button clean exit, and OLED-safe shifting minimal status pill (clock, active model/idle, ctx %, decode t/s, VRAM, rounded GPU °C from `nvidia-smi`, and green `Keep-Awake Active` indicator).
4. **Tier-1 Always-On Memory, Mini Library TOC & Frozen Workspace Rules (`src/host/vault-core.ts`, `src/host/vault-tools.ts`, `src/host/overlays.ts`, `src/host/proxy.ts`, `src/host/vault-routes.ts`, `src/index.ts`):**
   - Raised `CAG_MAX_TOKENS` from `300` → **`800`**; added `buildLibraryToc()` (`<= 180` tokens, `memory/` & `skills/` only) frozen inside per-session `cag-snapshots/<sessionId>.txt` and exposed via `GET /harness/vault/toc` + Memory tab collapsible preview card.
   - Added `getOrFreezeSessionAgentsBlock()` loading `<workspace>/AGENTS.md` (fallback `CLAUDE.md`, capped at `2,000` tokens, frozen per session at `cag-snapshots/<sessionId>.agents.txt`), registered at Zone-A `order: 10141` and propagated through `HarnessProxy` for `preset-minimal`.
   - Upgraded `m/1` (`personas.json` `v5 → v6`) to **Fast Planner & Builder** while preserving custom user edits, added `"always remember"` routing rule to `VAULT_SECTION_TEXTS` and `vault_write`, and added live `{{modelName}}` placeholder interpolation.
5. **Schedule Tool Row Icon (`src/client/VaultToolRow.tsx`):**
   - Switched `schedule` tool rows to native `IconClockOutlineRegular`, retaining `BrainOutlineIcon` for `vault_*`.

### Automated Verification (3B-1)
- `npm run typecheck`: **PASS** (0 errors)
- `npm test`: **PASS** (`61/61` tests across `17` suites, including `keep-awake.test.ts`, expanded `vault-core.test.ts`, and expanded `overlays.test.ts`)
- `npm run build`: **PASS** (`lib/index.js`, `lib/client.js`, `lib/reminder-tick.mjs`, `lib/constellation.js` at `13,574 bytes`)

### Mandatory Browser Subagent Visual Verification Gate (3B-1)
- **Round 1 findings (caught by `browser` subagent at `http://127.0.0.1:3080`):**
  1. `await el.requestFullscreen()` in `enterScreensaver` delayed `POST /harness/keep-awake` and `armHudHideTimer()`, causing `Keep-Awake Active` to be missing and HUD auto-fade to stall until clicking empty canvas.
  2. Note Preview slide-over (`top: 72px`) overlapped the wrapped topbar row and bottom HUD at `1015×920`.
  3. Bottom-left Screensaver status pill overlapped `Reset view` while HUD was visible, and GPU temperature showed decimals (`47.35°C`).
  4. Minor copy polish: `View in 3D Constellation` and `1 stars` in Notes tab; tight 2-star initial spacing hid the 2nd label at default zoom.
- **Fixes & Round 2 Re-Verification:** All 6 issues fixed, rebuilt under Safe Build Rule, and re-verified via `browser` subagent — **100% PASS, 0 console errors**, crisp non-overlapping labels on both stars, clean non-overlapping slide-over, automatic 3s HUD fade-out, green `Keep-Awake Active` pill with rounded `49°C` in bottom-right, clean Escape exit, Memory `85 / 800 tokens` + Pinned Library Index TOC card, and clean Notes 2D Local Constellation (`1 star`).


---

## Milestone 3B-2 — Detailed Log (Complete)

### Implemented Changes
1. **Binary GGUF Header Auto-Scanner (`src/host/gguf-scanner.ts`, `src/host/gguf-scanner.test.ts`):**
   - Zero-dependency binary GGUF v2/v3 metadata reader (fixed-buffer `readSync` without loading multi-GB weights into RAM). Reads `general.architecture`, `block_count`, `context_length`, `expert_count`, `expert_used_count`, `general.file_type`, `general.name`, and multi-shard total byte size (`-00001-of-0000N.gguf` sibling detection), deriving clean `displayName` & `shortName` suggestions.
   - Verified on live workstation `Qwen4-35B-A3B-UD-IQ4_XS-00001-of-00002.gguf`: scans `qwen4exp`, 41 layers, 1M ctx, `32.04 GB` across 2 shards in `~25.6 ms`.
2. **Model Rename, Architecture-Aware Effort & Atomic `cordis.patch.yml` Sync (`src/host/config-store.ts`, `src/host/cordis-patch-sync.ts`, `src/shared/effort.ts`):**
   - Made `displayName`, `shortName`, `ggufPath`, `mmprojPath`, `architecture`, `maxLayers`, `maxContextLength`, `isMoe`, `maxExperts`, `defaultUsedExperts`, `baseWeightsGb`, `quantLabel`, and `sizeLabel` editable per slot while preserving immutable slot keys (`m/1`, `m/2`, `m/3`).
   - Added atomic regex-only update of `~/.dsh/cordis.patch.yml` (`displayName` and `contextLength` under `m` provider) whenever model identity or context length changes.
   - Updated `effort.ts` with architecture-aware Jinja reasoning effort mapping (`qwen4exp`: `low/high/xhigh`, `qwen35`/`qwen3`: `reasoning_budget_tokens` + `enable_thinking`, `gemma4`: `enable_thinking`).
   - Added `autoKeepAwakeOnWork` runtime setting and `verifyLlamaServerBin()` (`--version` + `--help` `--lazy-mode` detection).
3. **Dynamic Tool Config & Gemma Hard-Lock (`src/host/tool-config-store.ts`, `src/host/tool-config-store.test.ts`, `src/host/proxy.ts`, `src/index.ts`):**
   - Implemented persistent `tool-policy.json` (`v1`) and `tool-overrides.json` (`v1`, description-only overrides; parameter JSON schemas remain strictly read-only) with live subscription re-syncing DSH `agent.ctx.tools.restrict` on every live agent.
   - Hard-enforced `GEMMA_FORBIDDEN_TOOLS` (cannot be toggled ON on `m/2` or `No Workspace` at both store and proxy layers).
   - Wired observed tool schema capture & Live Full-Prompt Inspector capture (`getLastAssembledPrompt(modelId)`) in `HarnessProxy` + Zone-A `llms-harness/compute-rules` (`order: 10148`) in `src/index.ts`.
4. **3 Native DSH `⚙` Settings Tabs (`src/client/SettingsTabs.tsx`, `src/client/index.ts`, `src/client/styles.ts`, `package.json`):**
   - Registered `System Prompts` (`order: 25`), `Tool Definitions` (`order: 26`), and `Discord` (`order: 27`) into `@deepseek-ai/dsh-client-ui-settings` (`settings.section` + `settings.section.icon`).
   - Added editable Model Config Modal identity/path inputs + `Scan GGUF` button (`src/client/ModelConfigModal.tsx`), dynamic slot names across Model Selector & Switch Dialog, and migrated Today tab footer from raw Discord webhook input to `#announcements (Harness)` status + `Open Settings → Discord` + `Send test`.

### Automated Verification (3B-2)
- `npm run typecheck`: **PASS** (0 errors)
- `npm test`: **PASS** (`69/69` tests across `20` suites, adding `gguf-scanner.test.ts`, `tool-config-store.test.ts`, and expanded `shared.test.ts` / `proxy.test.ts` / `overlays.test.ts`)
- `npm run build`: **PASS** (`lib/client.js` `561,684 bytes`, `lib/constellation.js` `13,574 bytes`)

### Mandatory Browser Subagent Visual Verification Gate (3B-2)
- **Result: 7/7 PASS, 0 JavaScript console errors** against live `http://127.0.0.1:3080`:
  1. Settings modal shows `System Prompts`, `Tool Definitions`, and `Discord` cleanly beneath `Agent presets` with crisp 16px icons.
  2. `System Prompts` renders role/mode pills, live placeholder chips, `Role Persona`, `Vault & Schedule Rules`, `Compute / GPU Task Rules` with live token counts, and `Live Full-Prompt Inspector`.
  3. `Tool Definitions` on `m/2 Gemma` displays `Read-Only Lock` badges with disabled OFF switches that resist toggle attempts; expanding `vault_write` renders the Description Override editor + `READ-ONLY PARAMETER JSON SCHEMA`.
  4. `Discord & Engine` renders 4-bot status grid, read-only channel IDs (zero tokens in DOM), alert/threshold controls, and clicking `Verify binary` shows green `OK · version: 1.1.1-dev (build 1, commit 7a7142b) · Qwen4 --lazy-mode: Supported`.
  5. Model Config Modal (`Qwen4-35B-A3B`) `Scan GGUF` returned `200 OK` and displayed `Scanned qwen4exp · 41L · 1M ctx · 32.04 GB (2 shards) in 25.6ms`.
  6. Vault & Schedule `Today` tab removed the legacy Discord Webhook password input & `Save Webhook` button, replacing it with `Discord Reminders: #announcements (Harness) · Enabled` + `Open Settings → Discord` (verified opening Settings straight to `Discord` tab).
- **Minor non-blocking visual polish queued for 3B-3 UI update:** prevent `~N tok` badge wrapping, `Send Test Alert` button wrapping, and bot card role subtitle truncation in `SettingsTabs.tsx`.


---

## Milestone 3B-3 — Detailed Log (Complete)

### Implemented Changes
1. **Single-GPU Concurrency Coordinator (`src/host/gpu-coordinator.ts`):**
   - Implemented FIFO promise-chain mutex `runExclusive`, single-GPU state machine phases, active GPU job tracking, `abortActiveGpuJob(reason)` (marks `abortedByUser = true` so cleanup skips reload and stays at `0 MiB`), and SSE `gpu-job` subscription.
   - Wired `EngineManager.load()` (`src/host/engine.ts`) + `POST /harness/load` (`src/host/bridge.ts`) to reject with HTTP `409` whenever a GPU job is active, and added `engine.getWorkerPids()`.
2. **Zero-Dependency Discord REST & Gateway v10 Clients (`src/host/discord-rest.ts`, `src/host/discord-gateway.ts`):**
   - Built native Node 26 `fetch` / `FormData` / `Blob` REST client with `429` retry-after backoff, fenced-code-balancing `chunkDiscordMarkdown(text, 1900)`, multipart attachment uploads, instant `clearChannel` bulk-delete + `>14d` fallback, guild command sync, and interaction callbacks (zero tokens in errors/logs).
   - Built native Node 26 `WebSocket` Gateway v10 client supporting Op 10 jittered heartbeats + Op 11 ACK watchdog, Op 2 Identify / Op 6 Resume, Op 7 Reconnect, Op 9 Invalid Session, non-recoverable close-code diagnostics (`4014`, `4004`, `4010..4013`), throttled 15s presence updates, and zero-timer clean `disconnect()`.
3. **4-Bot Private Discord Orchestrator & On-Demand Remote Mode (`src/host/discord-service.ts`, `src/host/discord-tools.ts`, `src/index.ts`):**
   - Implemented Remote Mode ON/OFF lifecycle + crash-recovery (`discord-state.json`: `cleanShutdown: false && lastRemoteModeActive: true` → auto-restore ON on boot; normal `cleanShutdown: true` → default OFF with zero sockets).
   - Enforced strict owner (`ownerUserId`) + guild (`guildId`) allowlist and strict agent isolation across all 11 `Harness` slash commands (`/status`, `/models`, `/session`, `/logs`, `/agenda`, `/vault`, `/new`, and ephemeral 30s Confirm/Cancel button flows for `/load`, `/unload`, `/stop`, `/clear`).
   - Built `#gemma-chat` 2-way DSH `sessionController` mirror with **strict never-evict (Locked D5)**, FIFO queue, typing indicator, and 20m idle auto-unload.
   - Wired automatic alerts (`#live-session` auto-clear on new workspace sessions, prepended `user-questions/request` spy, context thresholds `80/95/100%`, engine crash alert, `goal/change` `#completed` card, live presence with `m/1` & `m/3` presence-only gateways online strictly while loaded in VRAM).
   - Registered 1-way `discord_send` tool (`src/host/discord-tools.ts`) for `m/1` & `m/3` (hard-locked OFF for Gemma & `No Workspace`, strict `realpathSync` workspace/tmp attachment containment, extension allowlist, `<= 25 MB`, max 4 files).
4. **Reminder Migration (`src/reminder/tick.ts`) & Client Toggles (`src/client/DiscordToggle.tsx`, `src/client/SettingsTabs.tsx`, `src/client/VaultToolRow.tsx`, `src/client/index.ts`, `src/client/engine-client.ts`, `src/client/styles.ts`):**
   - Migrated `lib/reminder-tick.mjs` from legacy webhook POST to direct `Harness` bot REST (`#announcements` with `<@ownerUserId>` ping, independent of Remote Mode/DSH, graceful offline desktop fallback).
   - Mounted `DiscordToggle` in BOTH `sidebar.footer.action` (expanded row & 56px circular rail) AND `conversation.session.header.utilities` (top-right active chat header), synced live via SSE `discord` events.
   - Added `discord_send` chat tool row icon (`DiscordOutlineIcon`) and applied 3B-2 visual polish fixes (crisp 2-line bot cards, single-line `Send Test Alert` and `~N tok` badges, and actionable Gateway close-code diagnostic banner).

### Automated Verification (3B-3)
- `npm run typecheck`: **PASS** (0 errors)
- `npm test`: **PASS** (`77/77` tests across `24` suites, adding `discord-service.test.ts` covering allowlist, strict isolation, 30s button Cancel/Expiry, `#gemma-chat` never-evict, crash-recovery, code-fence chunking, `discord_send` path/symlink/secret blocking, and `tick.ts` Harness Bot REST + offline fallback)
- `npm run build`: **PASS** (`lib/index.js`, `lib/client.js`, `lib/reminder-tick.mjs`, `lib/constellation.js`)

### Mandatory Browser Subagent Visual Verification Gate (3B-3)
- **Result: PASS (2 rounds, 0 JavaScript console errors)** against live `http://127.0.0.1:3080`:
  - Sidebar footer Discord toggle renders cleanly in both expanded mode (`Discord · OFF` above `Settings`) and collapsed 56px rail mode; chat header toggle renders cleanly in top-right utilities row.
  - Clicking toggle lights both toggles in Discord blurple (`#5865F2`) with green active dot (`LIVE`), connects `Harness` (`ONLINE`) while keeping `Qwen4`/`Qwen3.8` `OFFLINE` (0 MiB idle), and `Send Test Alert` delivered cleanly to `#announcements` (`200 OK`).
  - Zero bot tokens found anywhere in DOM; all 4 bot cards render clean 2-line names/roles with zero truncation; `Send Test Alert` and `~N tok` badges stay single-line.
  - **Live Setup Note (caught by live Gateway probe):** `Gemma4-26B-A4B` returned Discord close code `4014` (`Disallowed intent(s)`). Round 2 verified the new red diagnostic banner cleanly informs Shogun: `Gemma4-26B-A4B: Disallowed intent (4014): Enable Message Content Intent in Discord Developer Portal → Bot.` and clears immediately on Remote Mode OFF. Enabling **Message Content Intent** on the Gemma bot in Discord Developer Portal will turn it `ONLINE` immediately on next toggle.


---

## Milestone 3B-4 — Detailed Log (Complete)

### Implemented Changes
1. **`M3` Atomic GPU Yield Runner (`src/host/gpu-job-runner.ts`, `src/host/gpu-job-runner.test.ts`):**
   - Registered `run_gpu_job` for `m/1` & `m/3` (**deliberately omitting `timeoutMs`** so DSH imposes zero timeout on multi-hour CUDA/RL training runs; hard-locked OFF for Gemma & `No Workspace` at Store, DSH, Proxy, and Runtime layers; added to `MUTATING_TOOL_NAMES`).
   - Enforces `realpathSync`-backed workspace containment on `cwd` and `log_file`, FIFO `GpuCoordinator` concurrency locking, `systemd-inhibit` keep-awake lease (`'gpu-job'`), atomic `engine.unload()` + worker PID verification, detached `bash -lc` process group (`PYTHONUNBUFFERED=1`), log streaming + 80-line ring buffer + `METRIC_RE` parser, Discord start/heartbeat/finish hooks, and guaranteed zero-orphan `killProcessGroup(-pid)` teardown.
   - Enforces Locked D9 post-job reload policy: automatically reloads `previousModelId` (with retry) on exit 0, crash, or timeout; **skips reload and leaves VRAM idle at `0 MiB`** when aborted via Discord `/stop` or UI Stop (`exec.signal`).
2. **Zero-New-Dependency Visual Self-Check Suite (`src/host/cdp-screenshot.ts`, `src/host/visual-tools.ts`, `src/host/visual-tools.test.ts`):**
   - Built headless Chrome DevTools Protocol client driving `/usr/bin/google-chrome-stable` over Node 26 native `WebSocket` (2× high-DPI PNG capture, console error & uncaught exception capture, `waitSelector` polling, guaranteed Chrome `SIGKILL` & temp profile cleanup).
   - Registered `visual_check` (strict `http://127.0.0.1` / `http://localhost` SSRF allowlist or workspace-contained HTML file), `record_rollout` (`HARNESS_ROLLOUT_DIR` / `HARNESS_ROLLOUT_MP4`, `ffprobe` duration + pure `/usr/bin/ffmpeg` `drawtext` + `tile=3x2` timestamped contact sheet using `/usr/share/fonts/noto/NotoSansMono-Regular.ttf`, stdout telemetry parser), and `render_plot_preview` (Mode A Python auto-discovery `.venv` → `venv` → `uv` → `python3` with `MPLBACKEND=Agg`; Mode B zero-Python CSV/JSON → dark-theme SVG → Chrome CDP 2× PNG).
3. **Client Tool Row Icons, Screensaver GPU Job Integration & `PROJECT_CONTEXT.md` Refresh:**
   - Declared `IconEyeOutlineRegular` in `src/client/dsh-primitives.d.ts`, added crisp 16×16 1px `GpuChipOutlineIcon` in `src/client/VaultToolRow.tsx`, and registered **all 9** `tool.call.toolview` keys in `src/client/index.ts` (`vault_search`, `vault_read`, `vault_write`, `schedule`, `discord_send`, `run_gpu_job`, `visual_check`, `record_rollout`, `render_plot_preview`).
   - Added `GET /harness/gpu-job` + SSE `gpu-job` broadcasts (`src/host/bridge.ts`, `src/client/engine-client.ts`) and wired `useGpuJob()` into the 2D Screensaver Ambient Corner Widget (`src/client/VaultSchedulePanel.tsx`).
   - Refreshed root `PROJECT_CONTEXT.md` to document the completed Phase 3B architecture.

### Automated Verification (3B-4)
- `npm run typecheck`: **PASS** (0 errors)
- `npm test`: **PASS** (**`101/101`** tests across `34` suites, `0` failures — including real Chrome CDP PNG magic bytes + console error capture, real `ffmpeg` 2×3 contact sheet on synthetic `testsrc` `.mp4`, real CSV/JSON/Python plot renders, and real detached parent + nested child PID process-group kill)
- `npm run build`: **PASS** (`lib/index.js` 563 KB, `lib/client.js` 564 KB, `lib/reminder-tick.mjs` 35 KB, `lib/constellation.js` **13.6 KB** with `0` Three.js / WebGL references)
- **Final System Hygiene Audit:** Pure `src/shared/` verified (`PURE_SHARED_OK`), zero orphan `llama-server` / `systemd-inhibit` / Chrome processes, GPU idle at desktop baseline (`466 MiB / 8151 MiB`, `0 MiB` model VRAM).

### Mandatory Browser Subagent Visual Verification Gate (3B-4)
- **Result: 5/5 PASS on first round, 0 JS console errors, 0 failed network requests** against live `http://127.0.0.1:3080`:
  1. `⚙ Settings → Tool Definitions` on `m/1 Qwen4` and `m/3 Qwen3.8`: all 5 new tools (`run_gpu_job`, `visual_check`, `record_rollout`, `render_plot_preview`, `discord_send`) appear unlocked and enabled (`aria-checked="true"`), with `run_gpu_job` expanding cleanly to show Description Override + `READ-ONLY PARAMETER JSON SCHEMA`.
  2. `m/2 Gemma` and `No Workspace`: all 5 new tools display amber `Read-Only Lock` badges with disabled OFF switches that resist forced clicks.
  3. 2D Constellation + Full-Screen Screensaver regression check: renders crisp 2D Star-Map, OLED bottom-right status pill (`Idle · 0 MiB VRAM · 0.4/8.0 GB VRAM · 51°C · Keep-Awake Active`), automatic 3.5s HUD fade-out, and clean `Escape` exit.
  4. Sidebar Discord toggle sits cleanly in dimmed `OFF` state (default local mode).

---

## Master Phase 3B Acceptance Summary (§8)
- [x] **Automated Checks:** `npm run typecheck` PASS · **`101/101`** unit + real e2e tests PASS (`>= 100` requirement met) · `npm run build` PASS · `lib/constellation.js` **`13.6 KB`** (`< 40 KB`, zero WebGL/Three.js).
- [x] **Mandatory Browser Subagent Visual Gates (All 4 Milestones):** Verified with live screenshots and **0 JS console errors** across 3B-1, 3B-2, 3B-3, and 3B-4.
- [x] **Security & Hard Invariants:** Zero new npm dependencies added, zero bot tokens exposed in browser DOM/logs/HTTP responses, Gemma & `No Workspace` hard-locked read-only across all 4 enforcement layers, `Qwen4-35B-A3B` Engram lazy mmap & Jinja effort protection preserved intact, Safe Build Rule strictly followed before every rebuild.
- **One-Time Discord Portal Follow-Up for Shogun:** Enable **Message Content Intent** under Discord Developer Portal → `Gemma4-26B-A4B` → **Bot** so the Gemma 2-way `#gemma-chat` Gateway connects `ONLINE` instead of reporting close code `4014` (now displayed directly in `Settings → Discord`).
