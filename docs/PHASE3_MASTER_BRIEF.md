# LLMs Harness — Phase 3B Master Requirements & Design Brief

> **Date:** 2026-12-05  
> **Owner:** Shogun (Wannuwat)  
> **Purpose:** Single authoritative, decision-locked product & functional brief covering **every remaining unfinished workstream** of `llms-harness-ui` (DeepSeek Harness / DSH local-only plugin).  
> **Intended Handoff Pipeline:**  
> 1. **Claude** reads this brief + the repository to produce a complete technical architecture & implementation spec (exact file diffs, TypeScript interfaces, Cordis seams, Discord Gateway/Interactions protocol, process supervision, error states, and test matrix).  
> 2. **Gemini 4 Neon (High)** implements the technical spec cleanly in verified milestones.

---

## 0. Current System Baseline (Already Built — Do NOT Re-Implement)

### 0.1 Hardware & Runtime Environment
- **Workstation:** NVIDIA RTX 5060 Laptop (**8 GB VRAM**, `sm_120`), Intel i5-14400F, **31 GiB DDR5 RAM**, NVMe SSD (**634 GB free**), CachyOS Linux (`Asia/Bangkok`, `+07:00`).
- **Hard Invariant — Single-GPU Constraint:** Only **1 heavy model** (or **1 CUDA training job**) may occupy VRAM at a time (`--models-max 1`, cold start = `0 MiB` VRAM).
- **Hard Invariant — KV Prefix Cache (~99% Hit):** Zone-A system prompts (`order: 10140..10150`) must remain **byte-identical across turns** within a session. Dynamic per-turn/periodic context (time, agenda, project status) belongs in hidden durable snapshot messages (`agent/pre-step`), never mutating Zone A mid-chat.
- **Hard Invariant — Safe Build Rule:** Never run `npm run build` (which overwrites `packages/llms-harness-ui/lib/index.js` and triggers DSH host HMR) while an agent or `llama-server` session is actively running.
- **Inference Binary:** Custom statically linked CUDA `llama.cpp v1.1.1-dev` (`commit 7a7142b`, `sm_120`) installed at `/home/wannuwat_s/.local/bin/llama-server` and configured via `~/.dsh/llms-harness/harness.json` (`routerPort: 8181`, `proxyPort: 1234`).

### 0.2 Active Model Slots (`~/.dsh/llms-harness/models.json`)
| Slot | DSH ID | Model | Arch / Quant | Context | Measured Footprint & Speed |
|---|---|---|---|---:|---|
| `m/1` | `"1"` | **`Qwen4-35B-A3B`** | `qwen4exp` · `UD-IQ4_XS` (2 shards + `mmproj-BF16`, SSD lazy Engram via `--load-mode mmap --lazy-mode on -ot per_layer_token_embd=CPU`) | `163,840` (1M native) | `6.30 GiB` VRAM · `20.03 GiB` RAM · `6.9s` load · `34.9 t/s` decode |
| `m/2` | `"2"` | **`Gemma4-26B-A4B`** | `gemma4` · `Q4_0` + `mmproj-BF16` | `163,840` | `5.96 GB` VRAM · `15.70 GB` RAM · `6.9s` load · `38.4 t/s` decode |
| `m/3` | `"3"` | **`Qwen3.8-27B`** *(future `Qwen4-27B`)* | `qwen35` · `Q4_K_M` + `mmproj-BF16` | `65,536` | `6.44 GB` VRAM · `18.12 GB` RAM · `15.2s` load · `2.5 t/s` decode |

*(Note: `Qwen4-35B-A3B`'s Jinja template accepts `reasoning_effort` in `('xhigh', 'high', 'low', 'off')` and rejects `'medium'`; `src/shared/effort.ts` maps `low -> low`, `medium -> high`, `high -> xhigh`, `off -> omitted + enable_thinking: false`.)*

### 0.3 Completed Milestones (`tsc --noEmit` PASS · `56/56` Unit Tests Passing · `npm run build` PASS)
- **Phase 2A & 2B:** Standalone CUDA `llama-server` router + OpenAI proxy (`127.0.0.1:1234`), LM Studio–parity Model Config Modal, Effort budgets, Retry Inspector, live VRAM/RAM/tok/s telemetry, Obsidian dark theme, Qwen Purple / Gemma Blue theming, tool pruning.
- **Phase 3 · M1:** Workspace-free **`No Workspace`** casual mode (auto-selected on startup & `+ New Session`), zero-config local `web_search` + `web_fetch` across all models/modes, KV-cache-safe `time-context` fallback, permanent single-session deletion, sidebar auto-collapse on send, centered `840px` chat column.
- **Phase 3 · M2 + M2.1:**
  - Plain Markdown Vault (`~/.dsh/vault/`) across `profile/`, `memory/`, `projects/<slug>/`, `knowledge/`, `skills/`, `journal/`, `inbox/` with Git auto-versioning + 1-click Undo, SQLite FTS5 (`porter unicode61`) + `trigram` index (`~/.dsh/llms-harness/vault-index.sqlite`), frozen CAG, Distill & Archive, and `schedule.sqlite` + standalone `lib/reminder-tick.mjs` (`systemd --user` timer).
  - **M2.1 Polish (completed 2026-12-05):** `BrainOutlineIcon` + native `tool.call.toolview` chat rows (`VaultToolRow.tsx`), full-bleed default **3D Constellation View** (no bloom, no orbit rings, crisp camera-facing `#FFFFFF` dark-outlined billboard labels, clamped `OrbitControls` `35..360`, camera-locked infinite skybox starfield), strictly read-only Notes & Memory UI + HTTP `403` guard on manual write/move/delete routes, auto-approved direct agent writes to `profile/core.md`, Shared Library ("Markdown = Book") metadata colophons, and generic filename blocklist on `create`.
- **Discord Server Provisioning:** Private server `Agents` (`guildId: 1578000012783128646`), owner allowlist (`ownerUserId: 1050250953686782083`), all 4 bots (`Harness`, `Gemma-26B-A4B`, `Qwen4-35B-A3B`, `Qwen4-27B`) and all 5 channels (`#general`, `#announcements`, `#live-session`, `#gemma-chat`, `#completed`) already verified live and saved in `~/.dsh/llms-harness/discord.json` (`chmod 600`, local-only — never committed).

### 0.4 Explicitly Out of Scope / Deferred
- **M4 (Auto-Handoff `Qwen3.8 -> Qwen3.6`):** **DROPPED.** Replaced by automatic `Harness` Discord context-limit alerts (`80% / 95% / 100%`); Shogun performs handoffs manually.
- **M6 (Office Notice Board — `board_post` / `board_list` / `board_ack`):** **DEFERRED** out of this master build.
- **CPU Vector / Semantic Embeddings (`chunks` table):** **DEFERRED** out of this master build (keep existing FTS5 + trigram search).

---

## 1. Existing Repository & Runtime File Map

### 1.1 Plugin Source (`packages/llms-harness-ui/src/`)
- **Entry:** `index.ts` (Cordis host plugin entrypoint, DSH service hooks, tool registration, `agent/pre-step`, workspace registry)
- **Shared (pure, zero Node/React):** `shared/types.ts`, `shared/model-registry.ts`, `shared/effort.ts`, `shared/tool-policy.ts`, `shared/fit.ts`, `shared/schedule-core.ts`
- **Host:** `host/engine.ts`, `host/proxy.ts`, `host/bridge.ts`, `host/config-store.ts`, `host/preset.ts`, `host/overlays.ts`, `host/time-context.ts`, `host/telemetry.ts`, `host/logger.ts`, `host/retry-inspector.ts`, `host/session-deleter.ts`, `host/web-search-provider.ts`, `host/web-tools.ts`, `host/vault-core.ts`, `host/vault-git.ts`, `host/vault-routes.ts`, `host/vault-tools.ts`, `host/distill-service.ts`, `host/reminder-manager.ts`
- **Client UI:** `client/index.ts`, `client/ModelSelector.tsx`, `client/ModelConfigModal.tsx`, `client/ModelSwitchDialog.tsx`, `client/VaultSchedulePanel.tsx`, `client/VaultToolRow.tsx`, `client/BrainIcon.tsx`, `client/ComposerDock.tsx`, `client/NoModelGuard.tsx`, `client/RetryAction.tsx`, `client/Brand.tsx`, `client/PixelIcons.tsx`, `client/engine-client.ts`, `client/model-config-store.ts`, `client/styles.ts`, `client/dsh-primitives.d.ts`
- **3D Graph:** `constellation/index.ts` (lazy-loaded `lib/constellation.js`)
- **Standalone Reminder Worker:** `reminder/tick.ts` (built to `lib/reminder-tick.mjs`, invoked by `systemd --user`)

### 1.2 Runtime Configs (`~/.dsh/`)
- `~/.dsh/profiles/web/cordis.patch.yml` (DSH provider `m` with models `"1"`, `"2"`, `"3"`)
- `~/.dsh/llms-harness/harness.json`, `models.json`, `router-preset.ini`, `personas.json`, `notify.json`, `discord.json` (`chmod 600`)
- `~/.dsh/llms-harness/vault-index.sqlite`, `schedule.sqlite`, `cag-snapshots/`
- `~/.dsh/vault/` (Git-backed Markdown library)

---

## 2. Workstream A — Tier-1 Always-On Memory Upgrades, Today Tab Polish & `m/1` Role Upgrade

### A.1 Tier-1A Global Always-On Memory (`profile/core.md`)
- **Raise token cap:** Increase `profile/core.md` budget from `300` → **`800` tokens** (still `<0.5%` of Qwen4's 160K context, frozen per-session in Zone A `order: 10140` for ~99% KV cache hit). Update both backend validation (`vault-core.ts`) and UI token indicator (`VaultSchedulePanel.tsx`).
- **"Always Remember" routing rule:** Update `VAULT_SECTION_TEXTS` (`overlays.ts`) and `vault_write` tool description (`vault-tools.ts`) so that whenever Shogun says *"always remember X"*, *"never forget X"*, or *"from now on, always..."*, Gemma4 or Qwen4 writes directly into **`profile/core.md`** (Tier-1 always-on, auto-approved) instead of burying it in `memory/*.md` (Tier-2 search-only).

### A.2 Tier-1B Project `AGENTS.md` / `CLAUDE.md` + Mini Library TOC
- **Workspace `AGENTS.md` / `CLAUDE.md` auto-injection:** On Turn 1 of any real workspace session (non-`No Workspace`), check the workspace root for `AGENTS.md` (fallback to `CLAUDE.md` if `AGENTS.md` doesn't exist). If found, freeze and inject it (bounded cleanly, e.g. max ~2,000 tokens with truncation note) alongside the existing `projects/<slug>/STATUS.md` (`vault-status` snapshot) so one repo rules file works identically across Claude Code, Antigravity, and local Qwen models.
- **Mini Library TOC (~150 tokens, Zone A frozen per session):** At session start, generate a compact 1-line-per-note title index of `memory/` and `skills/` (e.g., `- memory/hardware-rig.md: Hardware Rig & Specs`) capped at ~150–200 tokens and frozen per-session in Zone A alongside CAG `profile/core.md`. This lets models immediately see what books exist in the library without guessing search terms, while staying 100% KV-cache-safe within a session.

### A.3 Today / Schedule Tab & `schedule` Tool Icon
- **Permissions — Keep Interactive:** Unlike Notes & Memory (strictly read-only for humans), the **Today** tab remains **interactive** for Shogun (manual Quick Add, check off, delete) alongside Gemma4.
- **Replace legacy Discord Webhook with `Harness` Bot (`#announcements`):**
  - Remove the old raw Discord Webhook URL input in the Today tab (keep a clean read-only badge / link to Settings → Discord showing `Harness -> #announcements` status).
  - Update **`src/reminder/tick.ts` (`lib/reminder-tick.mjs`)** and **`src/host/reminder-manager.ts`** so background `systemd` reminders post directly via the **`Harness` bot token + `#announcements` channel ID** read from `~/.dsh/llms-harness/discord.json` (with graceful fallback to desktop `notify-send` if offline or `discord.json` is missing).
  - Background `systemd` reminders fire to `#announcements` **independently** even when DSH is closed or the DSH header Discord Remote Mode toggle is OFF (with its own independent enable/disable switch in Settings → Discord).
- **Dedicated `schedule` Tool Icon:** Create a crisp **`ClockOutlineIcon` / `CalendarOutlineIcon`** (`16x16`, `strokeWidth="1"`, matching DSH `OutlineRegular` weight) and use it for `schedule` rows in `VaultToolRow.tsx` (keeping `BrainOutlineIcon` for `vault_search`, `vault_read`, `vault_write`, and Vault navigation).

### A.4 `m/1` (`Qwen4-35B-A3B`) Persona Role Upgrade
- Upgrade `m/1`'s default persona (`ROLE_OVERLAY_TEXTS.planner` in `overlays.ts`, with clean `personas.json` version migration) from *"Planner & Architect — do not make large code edits unless asked"* to **`Fast Planner & Builder`**:
  - Great for architecture, brainstorming, planning, **and** fast day-to-day coding/editing at ~35 t/s (160K context).
  - Still coordinates cleanly with `m/3` (`Qwen3.8-27B` / future `Qwen4-27B`) as the **Heavy Deep Builder** for intense dense-model coding passes when Shogun chooses to switch.

---

## 3. Workstream B — 4-Bot Private Discord Integration & On-Demand Remote Mode

### B.1 On-Demand "Discord Remote Mode" Toggle (Header Icon — Default OFF)
- **Placement:** Compact **Discord icon toggle button** in the DSH top header bar (next to the Model Selector pill, matching Obsidian dark theme).
- **Default state on startup: `OFF` (Local / PC Mode):**
  - Dimmed outline Discord icon (tooltip: `"Discord Remote: OFF (Local mode — click to connect)"`).
  - **Zero** live Discord Gateway connections, **zero** `#live-session` posts, **zero** phone alerts while Shogun is sitting at his PC.
  - While OFF, `discord_send` is either pruned from model tools or returns an immediate non-error notice (*"Discord Remote Mode is OFF; user is at the PC"*).
- **Clicked `ON` (Remote / Away Mode):**
  - Lit Discord blurple icon with active status dot (tooltip: `"Discord Remote: LIVE — click to disconnect"`).
  - Connects `Harness` and `Gemma-26B-A4B` Gateway listeners, enables live presence, enables `discord_send` for `m/1` & `m/3`, and activates automatic alerts & `#live-session` lifecycle.
  - Clicking `OFF` cleanly disconnects all Gateway sockets and silences all notifications immediately.
- *(Note: `systemd` scheduled reminders via `lib/reminder-tick.mjs` remain independent of this UI toggle and are controlled by a separate toggle in Settings → Discord.)*

### B.2 Live Server, Bots & Security Allowlist (`~/.dsh/llms-harness/discord.json`)
- **Guild:** `Agents` (`1578000012783128646`)
- **Strict Owner Allowlist:** `ownerUserId = 1050250953686782083` — ignore all messages, slash commands, and button interactions from any other user ID.
- **4 Bots:**
  1. **`Harness`** (`bots.harness`, ID `1578004614064906324`) — System bot (non-LLM). Handles `/` slash commands, interactive confirmation buttons, live presence, automatic alerts, and `#live-session` instant `bulk-delete` (`Manage Messages`).
  2. **`Gemma-26B-A4B`** (`bots.assistant`, ID `1577995847637926009`) — 2-way chat bot (`Message Content Intent` ON) in `#gemma-chat`.
  3. **`Qwen4-35B-A3B`** (`bots.planner`, ID `1578002704012148756`) — 1-way reporting bot (`discord_send` REST + optional online presence when loaded in VRAM; **never reads incoming Discord messages**).
  4. **`Qwen4-27B`** (`bots.builder`, ID `1578003766995845220`) — 1-way reporting bot (`discord_send` REST + optional online presence when loaded in VRAM; **never reads incoming Discord messages**).
- **5 Channels:**
  - `#general` (`1578000014029103186`) — sandbox & visible slash command output
  - `#announcements` (`1578014644906491905`) — persistent system alerts, context-limit notices (`80% / 95% / 100%`), scheduled reminders, GPU job failures/crashes
  - `#live-session` (`1578014650501693621`) — single active workspace session viewport; stays readable after completion or PC shutdown, and **`Harness` runs instant `bulk-delete` when the NEXT new workspace session starts** (casual `No Workspace` chats with Gemma4 **never** clear `#live-session`)
  - `#gemma-chat` (`1578014652716154961`) — persistent 2-way personal chat with Gemma4
  - `#completed` (`1578014656310673448`) — persistent archive of finished task cards, screenshots, and `.mp4` rollouts that survive `#live-session` clears

### B.3 `Harness` Bot `/` Slash Commands + Native Discord Confirmation UI
- **Strict Agent Isolation Invariant:** All `/` slash commands and button interactions are handled directly by the `Harness` bot inside the Node host plugin. **Zero** slash commands, button clicks, or `Harness` bot messages are ever injected into or forwarded to Gemma4, Qwen4, or Qwen3.8 sessions.
- **Guild-scoped registration** on Remote Mode connect (instant sync to `Agents` guild).
- **Read-Only Commands** *(reply **ephemerally** when invoked in `#live-session` so the session feed stays clean; reply as **normal visible embeds** in `#general`)*:
  - `/status` — Loaded model, engine state, active session state (`running` / `waiting` / `idle`), context % (`used / max`), last decode/prefill `t/s`, active GPU job (if any), plus live VRAM, GPU temp/util, and System RAM.
  - `/models` — Lists the 3 configured slots (`m/1`, `m/2`, `m/3`) with loaded badge, quant, and context length.
  - `/session` — Active workspace session details (project folder, model, turn count, context %, running/waiting state).
  - `/logs [lines]` — Tail last `N` lines (default 20, max 60) of `llama-server.log` (or active `run_gpu_job` log when a GPU job is running).
  - `/agenda` — Today's & overdue schedule items directly from `schedule.sqlite` (zero LLM/VRAM).
  - `/vault <query>` — Instant FTS5 search of `~/.dsh/vault/` returning top matching book titles & snippets (zero LLM/VRAM).
- **Control Commands — MUST Use Native Discord Interactive Button Confirmation UI:**
  - `/load <model>` *(dropdown choices: `m/1`, `m/2`, `m/3` using live display names)*
  - `/unload [force]`
  - `/stop` *(aborts active agent turn or active `run_gpu_job`)*
  - `/clear` *(triggers instant `bulk-delete` on `#live-session`)*
  - **Confirmation Flow:** Invoking any of these 4 control commands returns an **ephemeral** Discord embed summarizing the exact action and current state (e.g., *"Currently loaded: `Qwen4-35B-A3B` (6.30 GiB VRAM, idle). Unload to 0 MiB VRAM?"* or warning if a turn/job is running) with **two native clickable Discord buttons**: **`Confirm`** (green/red) and **`Cancel`** (grey), auto-expiring after **30 seconds** with disabled buttons on timeout/completion.

### B.4 `#gemma-chat` 2-Way Phone Chat & Single-GPU Safety
- **Real DSH Session Mirroring:** Maps `#gemma-chat` to a real persistent DSH **`No Workspace`** session so Shogun can seamlessly continue the same thread on PC or phone.
- **Session Reset:** Provide a **`/new`** slash command (on `Gemma-26B-A4B` or `Harness` in `#gemma-chat`) to start a fresh `No Workspace` chat session.
- **Full Parity:** Reuses Gemma4's persona, `No Workspace` isolation, Vault tools, Schedule tool, and local `web_search`/`web_fetch`.
- **Single-GPU Safety & Idle Auto-Unload:**
  - If GPU is **busy** (Qwen4 / Qwen3.8 actively loaded or working, OR a `run_gpu_job` is active): Gemma4 **never** evicts VRAM — she replies immediately via Discord REST letting Shogun know what is using the GPU (e.g., *"GPU is busy with Qwen4-35B-A3B at 58% context right now — try again when it's free"*). No message queuing.
  - If GPU is **idle (`0 MiB`)**: harness automatically loads Gemma4, generates the reply, posts it to `#gemma-chat`, and starts a configurable **idle auto-unload timer (default `20` minutes)** — if no further messages arrive, Gemma4 automatically unloads back to `0 MiB` VRAM so the RTX 5060 stays cool.

### B.5 Automatic `Harness` Alerts, `@mention` Pings, Live Presence & `discord_send`
- **Automatic `Harness` Events & Pings (`<@1050250953686782083>`):**
  - `ask_user_question` waiting → post question summary to `#live-session` **with `@mention`** (alert-only; no remote answer buttons required in v1).
  - Context limit thresholds → `80%` silent notice; **`95%` and `100%` with `@mention`** in `#announcements` (and mirror short note in `#live-session`).
  - `run_gpu_job` lifecycle → start & 10-min heartbeats silently in `#live-session`; **finished / failed / timed out with `@mention`** in `#announcements` (and summary in `#live-session`).
  - Engine crash / fatal error → `#announcements` **with `@mention`**.
  - Goal / task completion → models post rich reports/screenshots/`.mp4` via `discord_send` to `#live-session` or `#completed`, plus an optional automatic compact completion card in `#completed` when a goal finishes cleanly.
- **Live Discord Presence (when Remote Mode is ON):**
  - `Harness` updates activity status live (e.g., `Watching Qwen4 · 42% ctx · 6.3 GB VRAM` / `Watching GPU Job · 12m` / `Idle · 0 MiB VRAM`).
  - Each of the 3 model bots shows **Online** (green dot) **only while that model is loaded in VRAM** (disconnecting/offline when unloaded), making VRAM state glanceable from the Discord member list.
- **`discord_send` Tool (1-Way for `m/1` & `m/3`):**
  - Parameters: `{ channel: 'live-session' | 'completed', title?, message, attachments?: string[] }` (supports markdown text, PNG/JPG screenshots, and `.mp4` videos within Discord upload limits, with strict path safety inside workspace / allowed temp dirs).
  - Strictly 1-way — `m/1` and `m/3` never read incoming Discord messages.
  - Custom **Discord/Broadcast outline icon** (`16x16`, `strokeWidth="1"`) registered in `tool.call.toolview`.

---

## 4. Workstream C — Model Rename, GGUF Auto-Scan & Native DSH Settings Tabs

### C.1 Model Rename, Path Editor & "Scan GGUF" (Fixed 3 Role Slots)
- Keep the **3 fixed role slots** (`m/1` Fast Planner & Builder, `m/2` Assistant, `m/3` Heavy Deep Builder) so role permissions, Vault/Discord identities, and UI stay rock-solid — while making every slot **100% swappable & renameable without editing TypeScript** (e.g., when `Qwen4-27B` releases).
- Inside each slot's `⚙` Model Config Modal (`ModelConfigModal.tsx`):
  - Add editable **`Display Name`**, **`Short Name`**, **`GGUF Path`**, and **`mmproj Path`**.
  - Add a **"Scan GGUF"** button backed by a host endpoint (`POST /harness/model/scan-gguf`) that parses the binary `.gguf` header in Node (~5 ms, zero external deps) and auto-fills:
    - `architecture` (e.g. `qwen4exp`, `gemma4`, `qwen35`), `maxLayers`, `maxContextLength`, `isMoe`, `maxExperts`, `defaultUsedExperts`, `baseWeightsGb`, detected quant label, and auto-detected adjacent `mmproj*.gguf` in the same directory.
    - Auto-enables `onDemandTensorLoading: 'Enabled'` (`--load-mode mmap --lazy-mode on -ot per_layer_token_embd=CPU`) whenever `architecture === 'qwen4exp'` (and keeps `reasoning_effort` template mapping architecture-aware).
  - Sync updated `displayName` cleanly to `~/.dsh/llms-harness/models.json`, `router-preset.ini`, `~/.dsh/profiles/web/cordis.patch.yml`, UI labels, switch notices, and Discord bot status strings.
- **Zero Hardcoded Model Names:**
  - Eliminate remaining hardcoded model display names in UI components, switch notices, and Discord status cards — read dynamically from `ConfigStore`.
  - Support `{{modelName}}`, `{{shortName}}`, `{{plannerName}}`, `{{assistantName}}`, `{{builderName}}` placeholders in `personas.json` so renaming a model updates prompts automatically.
- **Engine Binary Path in Settings:** Expose `llamaServerBin` (currently `/home/wannuwat_s/.local/bin/llama-server` in `harness.json`) as an editable setting with a quick `"Verify binary"` check showing version & `qwen4` support.

### C.2 Three Native DSH `⚙` Settings Tabs (Below `Agent presets`)
Hook into DSH's bottom-left **`⚙` Settings** dialog left sidebar directly beneath `Agent presets`:

1. **`System Prompts` Tab:**
   - Role/mode selector (`m/1 Fast Planner & Builder`, `m/2 Assistant`, `m/3 Heavy Builder`, `No Workspace`).
   - Editable **Role Persona**, **Vault & Schedule Rules**, and **Compute / GPU Task Rules** with live estimated token counts, placeholder help (`{{modelName}}`, etc.), and **Reset to Default**.
   - **Live Full-Prompt Inspector (read-only + copy button):** Displays the exact final assembled `system` prompt captured by `HarnessProxy` on the last request for that model (including DSH base sections + frozen CAG `profile/core.md` + Library TOC + persona) with total token estimate.
2. **`Tool Definitions` Tab:**
   - Role/mode selector (`m/1`, `m/2`, `m/3`, `No Workspace`).
   - Per-tool **ON / OFF** toggle switches persisted to `~/.dsh/llms-harness/tool-policy.json` (superseding hardcoded allowlists in `tool-policy.ts`, with **Reset to Role Defaults**) — e.g. easily toggling `job_*`, `run_gpu_job`, `visual_check`, or `discord_send` per model.
   - Full read-only parameter JSON schema viewer + estimated token cost per tool.
   - Safe **Description Editor** (`~/.dsh/llms-harness/tool-overrides.json`, applied in `HarnessProxy`): allows editing tool descriptions and parameter descriptions while locking parameter names, types, and required fields so DSH executors cannot break.
3. **`Discord` Tab:**
   - Live connection state of all 4 bots + Remote Mode toggle mirror.
   - Channel mapping overview (`#general`, `#announcements`, `#live-session`, `#gemma-chat`, `#completed`) + independent toggle for **`systemd` scheduled reminders -> `#announcements`**.
   - Configurable settings: context-limit alert thresholds (`80% / 95% / 100%`), `#gemma-chat` idle auto-unload minutes (default `20`), `run_gpu_job` heartbeat interval minutes (default `10`), and auto-card on goal completion toggle.
   - **`Send Test Alert`** button (verifies `Harness` -> `#announcements` live) + **`llama-server` binary path** config (or placed in an Engine section inside Settings).

---

## 5. Workstream D — `M3` Atomic GPU Yield Runner (`run_gpu_job`) + Visual Self-Check Loop

### D.1 Atomic GPU Yield Runner (`run_gpu_job`)
- **Exposed to:** **Both `m/1` (`Qwen4-35B-A3B`) and `m/3` (`Qwen3.8-27B`)** (controllable via Tool Definitions toggles).
- **Tool Signature:** `run_gpu_job({ title, command, cwd?, log_file?, timeout_min?, yield_gpu? })`
  - `timeout_min`: default **`60`**, max **`480`** (8 hours for overnight RL/CUDA runs).
  - `yield_gpu`: default `true`.
- **Atomic Execution Lifecycle:**
  1. Register active GPU job in host state (blocks Gemma4 Discord auto-load & updates UI + `Harness` Discord presence).
  2. Post start notice to `#live-session` (if Discord Remote Mode is ON).
  3. If `yield_gpu: true`, call `engine.unload()` and verify VRAM drops to `~0 MiB` (releasing the full 8 GB RTX 5060 + 31 GiB RAM to training).
  4. Spawn command in its own **detached process group** (`setsid` / `detached: true`), streaming stdout/stderr to `log_file`, parsing common numeric metrics (`step`, `epoch`, `loss`, `reward`, `fps`, `%`), and enforcing `timeout_min`.
  5. While running (if Discord Remote Mode is ON), post a **10-minute heartbeat** to `#live-session` with elapsed time, GPU util/temp/VRAM, and latest parsed metric/log tail.
  6. **Cleanup on Finish / Crash / Timeout / Cancel:**
     - Always terminate the entire process group (`process.kill(-pid, 'SIGTERM')` → grace period → `'SIGKILL'`) so zero orphan CUDA/PyTorch workers leak VRAM, and verify GPU memory is released.
  7. **Post-Job LLM Reload Policy:**
     - On normal finish, crash, or timeout: **automatically reload the exact same model** (`engine.load(...)`) and return structured tool output (`status`, `exitCode`, `durationSec`, `parsedMetrics`, `logTail`, `logFile`) directly into the active turn so the agent seamlessly analyzes results and iterates.
     - If aborted by Shogun via Discord **`/stop`** (or UI stop): kill the process group, abort the agent loop, and **leave VRAM unloaded at `0 MiB`** (post confirmation to `#announcements` / `#live-session`).
- **Custom Tool Icon:** Custom **GPU / Chip outline icon** (`16x16`, `strokeWidth="1"`) registered in `tool.call.toolview`.

### D.2 Visual Self-Check & Rollout Inspection Suite
- **Exposed to:** **Both `m/1` and `m/3`** (controllable via Tool Definitions).
- **Tools:**
  1. **`visual_check`** — Headless Playwright screenshot capture for local web apps / HTML pages (configurable URL/file, viewport, wait selector/ms, full-page option; outputs saved PNG path ready for `read_image`).
  2. **`record_rollout`** — Runs a physics / RL evaluation/playback script (e.g. `play.py`) to record:
     - A normal-speed **`.mp4` video** (for Shogun & `discord_send` attachment), **AND**
     - A timestamped **2×3 keyframe contact-sheet PNG** (6 evenly spaced frames with timestamps/frame labels via `ffmpeg`/Python PIL) fed directly to `read_image`, paired with numeric telemetry from `eval.py` (collisions, link heights, distance, reward).
  3. **`render_plot_preview` (Chart / Matplotlib Preview Helper)** — Clean helper/convention to render or validate high-DPI PNG charts (training curves, reward/loss plots, telemetry diagnostics) from CSV/JSON logs or matplotlib scripts and return the PNG path for `read_image` & `discord_send`.
- **Chat Tool Icon:** Register all visual inspection tools in `tool.call.toolview` using DSH's native **`IconEyeOutlineRegular`** (`size={14}`).

---

## 6. Recommended Build Order & Dependencies

Claude should structure the technical architecture into **4 sequential, independently testable milestones** (keeping `npm run typecheck`, `npm test`, and `npm run build` green after each):

1. **Milestone 3B-1 — Memory Tier-1, Today/Schedule Icon & `m/1` Role Upgrade (Workstream A)**
   - Smallest surface area, immediately upgrades daily quality (`800`-token `profile/core.md`, `<workspace>/AGENTS.md`, Library TOC, `ClockOutlineIcon` for `schedule`, `Fast Planner & Builder` persona).
2. **Milestone 3B-2 — Model Rename, GGUF Binary Header Scanner & 3 Native Settings Tabs (Workstream C)**
   - Establishes the dynamic `ConfigStore` + `tool-policy.json` + `tool-overrides.json` + `Discord` settings foundation before wiring Discord & M3 tools.
3. **Milestone 3B-3 — 4-Bot Private Discord Integration & On-Demand Remote Mode (Workstream B)**
   - Header toggle icon (default OFF), `Harness` Gateway + `/` slash commands + ephemeral Confirm/Cancel button UI, `#gemma-chat` DSH session bridge + idle auto-unload, 1-way `discord_send` + icon, live presence, `#live-session` bulk-delete, and `reminder-tick.mjs` migration to `Harness` -> `#announcements`.
4. **Milestone 3B-4 — `M3` Atomic GPU Yield (`run_gpu_job`) + Visual Self-Check Loop (Workstream D)**
   - Plugs directly into the live `EngineManager`, Discord heartbeats/`/stop` hook, Tool Definitions toggles, and `tool.call.toolview` icons (`GPU/Chip` + `IconEyeOutlineRegular`).

---

## 7. Verification & Acceptance Checklist (End-to-End)

- [ ] **Post-`M2.1` Live Visual Check:** Launch DSH and verify `BrainOutlineIcon` (sidebar, header, chat rows), full-bleed non-bloom 3D Constellation with crisp white labels & infinite skybox, read-only Notes/Memory, and untouched Today tab.
- [ ] **3-Model Knowledge Exam:** Live verification across `Gemma4-26B-A4B`, `Qwen4-35B-A3B`, and `Qwen3.8-27B` confirming Tier-1 `profile/core.md` (800-token cap + "always remember"), `<workspace>/AGENTS.md` + `STATUS.md`, Library TOC, filename guard, and **~99% KV prefix cache hit** on Turns 2–5.
- [ ] **Discord Remote Mode Verification:** Confirm `OFF` = zero connections/pings; `ON` = all 4 bots live, `/status` ephemeral in `#live-session` & visible in `#general`, `/unload` & `/clear` show Confirm/Cancel buttons without leaking to any agent, `#gemma-chat` auto-loads when idle and refuses VRAM eviction when Qwen is busy, and `systemd` reminders post to `#announcements` with DSH closed.
- [ ] **GGUF Auto-Scan & Settings Verification:** Scan `Qwen4-35B-A3B-UD-IQ4_XS-00001-of-00002.gguf` in <50 ms, verify `qwen4exp` auto-detects lazy Engram flags, verify Live Full-Prompt Inspector matches proxy bytes, and verify Tool Definitions toggles persist cleanly.
- [ ] **`M3` Closed-Loop Verification:** Run a real CUDA/PyTorch smoke test via `run_gpu_job` → confirm `0 MiB` LLM VRAM during training → confirm 10-min heartbeat & clean reload → confirm `/stop` leaves `0 MiB` VRAM → confirm `visual_check` & `record_rollout` produce inspectable PNG contact sheets + `.mp4` attached via `discord_send`.

---

## 8. Notes for Claude (Technical Spec Authoring Request)

When expanding this brief into the full technical architecture specification for Gemini 4 Neon (High) to implement, please specify:
1. **Exact Cordis / DSH integration seams** (verified against the existing plugin codebase): header icon slot for the Discord Remote Mode toggle, native `⚙` Settings sidebar tab injection below `Agent presets`, `tool.call.toolview` keyed icons, and DSH session creation/messaging APIs for `#gemma-chat` and `ask_user_question` event interception.
2. **Discord architecture without heavy bloat:** Decide between lightweight native Node WebSocket Gateway + REST client vs `discord.js` (keeping bundle size, reconnect/resume backoff, guild slash command sync, component interaction routing, and clean disconnect on Remote Mode `OFF` rock-solid).
3. **Exact JSON schemas & migration paths** for `models.json`, `harness.json`, `personas.json`, `tool-policy.json`, `tool-overrides.json`, and `discord.json` (zero secrets logged or committed).
4. **Concurrency & single-GPU state machine** governing `EngineManager`, `run_gpu_job`, `#gemma-chat` auto-load / 20-min idle auto-unload, and `/stop` preemption (zero race conditions or orphan CUDA processes).
5. **Exact binary `.gguf` header parser spec** (supporting GGUF v2/v3 metadata KV types and multi-shard filenames like `*-00001-of-00002.gguf`).
6. **Per-milestone file-by-file change list and unit/integration test plan** preserving all existing `56/56` tests and zero regressions to `Qwen4-35B-A3B` (`qwen4exp`).
