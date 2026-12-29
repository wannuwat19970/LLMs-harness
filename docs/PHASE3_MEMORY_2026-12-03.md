# LLMs Harness — Phase 3 Progress Memory & Updated Plan (`2026-12-03`)

> **Date:** 2026-12-03  
> **Authors:** Planning & Architecture Session between Shogun (Wannuwat) and Antigravity  
> **Status:** Discussion & planning memory captured. **No source (`src/`) or build (`lib/`) files modified yet** (Qwen3.8 agent actively running on `play.py`).  
> **Predecessor Docs:** `docs/PHASE3_ROADMAP.md`, `docs/PHASE3_REPORT.md`, `docs/PHASE3_M2_VAULT_SPEC.md`, `docs/PHASE3_M2_REPORT1.md`  
> **Code Baseline:** M1 Complete · M2 Initial Build Complete (`53/53` unit tests, `16/16` suites) · `M2.1` spec approved in `docs/PHASE3_M2_REPORT1.md` (pending implementation)

---

## 1. Roadmap Pivot (Changes Since 2026-11-29)

- **M4 (Auto-Handoff) — SKIPPED / DROPPED:**
  - Shogun prefers to handle session summaries and handoffs manually instead of automated Qwen3.8 → Qwen3.6 swapping.
  - Replaced by **automatic Harness Discord alerts** (via the non-LLM `LLMs Harness` system bot) whenever a running model approaches or reaches its context limit (e.g. `80%`, `95%`, `100%`), finishes a task, or waits on `ask_user_question`.
- **New Priorities Added:**
  1. **4-Bot Private Discord Server Integration** (moved up so Shogun can leave his PC running unattended and monitor/chat remotely).
  2. **Model Rename + Path / GGUF Metadata Editor** (so future Qwen / Gemma releases can replace existing slots without editing TypeScript).
  3. **Native DSH Settings Tabs (`System Prompts`, `Tool Definitions`, and `Discord`)** placed directly under `Agent presets` in DSH's bottom-left `⚙` Settings dialog.
  4. **Agent Task Management & Atomic GPU Yield (`run_gpu_job`)** for both small-scale concurrency and large-scale RL/CUDA training runs.

---

## 2. Private Discord Server & 4-Bot Setup

### 2.1 Server & Account IDs (Verified Live on 2026-12-03)
- **Server (`guildId`):** `1578000012783128646` (Server Name: **`Agents`**)
- **Owner (`ownerUserId`):** `1050250953686782083` *(strictly allowlisted so only Shogun can interact with bots)*
- **All 4 Bot Apps Created, Invited & Verified Live (4/4 REST + Image Upload + Instant `bulk-delete` OK):**
  1. **`Harness`** (`bots.harness`, Bot ID: `1578004614064906324`) *(System Bot — non-LLM)*
     - Permissions: `View Channels`, `Send Messages`, `Read Message History`, `Attach Files`, `Embed Links`, `Manage Channels`, **`Manage Messages`** *(verified instant `bulk-delete` HTTP 204)* (+ optional `Manage Nicknames`).
     - Role: Manages server channels & instant `#live-session` bulk-clears, displays live system presence/status (active model, context %, VRAM/GPU job), and posts fixed-format alerts (context limit `80% / 95% / 100%`, GPU job lifecycle, `ask_user_question` waiting, engine errors).
  2. **`Gemma-26B-A4B`** (`bots.assistant`, Bot ID: `1577995847637926009`) *(Assistant Bot — 2-way chat)*
     - Intent: **`Message Content Intent` ON**.
     - Permissions: `View Channels`, `Send Messages`, `Read Message History`, `Attach Files`, `Embed Links`.
     - Role: 2-way chat in `#gemma-chat`, connected to `No Workspace` + Local Vault + Schedule. Single-GPU safety: never evicts Qwen or an active GPU job (shows DND / replies that the GPU is busy instead).
  3. **`Qwen4-35B-A3B`** (`bots.planner`, Bot ID: `1578002704012148756`) *(Planner — 1-way reporting bot)*
     - Permissions: `View Channels`, `Send Messages`, `Read Message History`, `Attach Files`, `Embed Links`.
     - Role: Posts 1-way architecture/plan/milestone reports via `discord_send` (REST API; never reads incoming Discord messages). Optional lightweight presence showing Online when loaded in VRAM.
  4. **`Qwen4-27B`** (`bots.builder`, Bot ID: `1578003766995845220`) *(Builder — 1-way reporting bot)*
     - Permissions: `View Channels`, `Send Messages`, `Read Message History`, `Attach Files`, `Embed Links`.
     - Role: Posts 1-way engineering/build reports, screenshots, and `.mp4` rollout attachments via `discord_send` (REST API; never reads incoming Discord messages). Optional lightweight presence showing Online when loaded in VRAM.

### 2.2 Live Server Layout & Local Secret Storage (Configured on 2026-12-03)
- **Secrets & Channel Config (Local Only — NEVER committed to repo):** `~/.dsh/llms-harness/discord.json` (`chmod 600`), holding `guildId`, `ownerUserId`, all 4 bot tokens, and all live channel/category IDs.
- **Category `GENERAL` (`1578000014029103184`):**
  - **`#general`** (`1578000014029103186`) — general sandbox and quick checks
  - **`#announcements`** (`1578014644906491905`) — persistent system announcements, context-limit notices, scheduled reminders (`lib/reminder-tick.mjs`), and critical alerts
- **Category `LLMS HARNESS` (`1578014646957506571`):**
  - **`#live-session`** (`1578014650501693621`) — **single active session viewport** (`Harness` status + `Qwen4-35B-A3B` / `Qwen4-27B` live updates, screenshots, progress). **Lifecycle rule:** stays readable after a task completes or PC shuts down so Shogun can inspect the final state anytime; **`Harness` runs an instant `bulk-delete` when the NEXT new session starts** so the channel never bloats.
  - **`#gemma-chat`** (`1578014652716154961`) — dedicated persistent 2-way personal chat with `Gemma-26B-A4B`
  - **`#completed`** (`1578014656310673448`) — persistent archive of final completed task cards, screenshots, and `.mp4` rollouts that survive `#live-session` clears

---

## 3. Agent Task Management & GPU Yield (`run_gpu_job`)

### 3.1 Small-Scale Concurrency
- Prompt guidance to batch independent read/search calls (`read`, `grep`, `web_search`) in parallel within a single turn.
- Use background shell jobs (`bash` + `job_list`, `job_output`, `job_kill`) for slow non-GPU tasks (downloads, `pip install`, builds) so the agent can keep editing files while waiting.
- Re-enable `job_*` tools selectively via the new Settings Tool Definitions menu if desired for Planner (`Qwen3.6` currently has `job_*` pruned while `Qwen3.8` already has them).

### 3.2 Large-Scale Compute / RL Training (`run_gpu_job`)
- **Design:** Combine task registration + LLM VRAM unload + monitored execution + automatic LLM reload into **one atomic tool call** (`run_gpu_job({ title, command, log_file, timeout_min, yield_gpu })`):
  1. Model recognizes heavy compute/RL workload (via prompt rules, e.g. 500K-step RL smoke test) and calls `run_gpu_job`.
  2. Harness logs/registers the task and posts a status update to `#harness-alerts` on Discord.
  3. If `yield_gpu: true`, harness calls `engine.unload()` (**0 MiB LLM VRAM** → full 8 GB RTX 5060 + 32 GB RAM available for training).
  4. Harness runs & monitors the script (captures logs/metrics, enforces timeout, kills entire process group `-pid` on cancel/timeout so no orphan CUDA workers leak VRAM, verifies GPU memory is free).
  5. Harness automatically reloads the exact same model (`engine.load(...)`).
  6. Tool returns a structured result directly into the conversation telling the model what happened (it unloaded itself for the run, duration, exit code, parsed metrics, tail logs) so the agent resumes immediately without invalidating earlier history.
- **Visual Self-Check Loop (paired with M3):** `visual_check` (Playwright web screenshots) and `record_rollout` (normal-speed `.mp4` + 2×3 contact-sheet PNG fed to `read_image`), using DSH's native `IconEyeOutlineRegular`.

---

## 4. Model Rename, Future Model Swaps & Native Settings Tabs

### 4.1 Model Rename & Path / GGUF Auto-Detect (in `⚙` Model Config Modal)
- Add editable **`Display Name`** and **`Short Name`** alongside **`GGUF Path`** and **`mmproj Path`** inside each slot's `⚙` Model Config Modal (`~/.dsh/llms-harness/models.json`).
- Add **"Scan GGUF"** button reading `.gguf` header metadata in Node (~5 ms) to auto-fill `maxLayers`, `isMoe`, `maxExperts`, `defaultUsedExperts`, `maxContextLength`, `baseWeightsGb`, and auto-detect adjacent `mmproj-*.gguf`.
- Remove hardcoded model name strings across UI (`ModelSelector`, `VaultSchedulePanel`, `ModelSwitchDialog`), switch notices, Discord display/nicknames, and support `{{modelName}}` / `{{builderName}}` placeholders in `personas.json` while keeping the 3 role slots (`m/1` Planner, `m/2` Assistant, `m/3` Builder) stable.

### 4.2 New Native DSH Settings Tabs (Below `Agent presets`)
Hook into DSH's bottom-left **`⚙` Settings** dialog left sidebar (directly beneath `Agent presets`):
1. **`System Prompts`:**
   - Model/mode switcher (`Planner`, `Assistant`, `Builder`, `No Workspace`).
   - Editable **Role Persona**, **Vault/Schedule rules**, and **Compute/Task rules** with token count + **Reset to Default**.
   - **Live Full-Prompt Inspector (read-only):** displays the exact final assembled `system` prompt captured by `HarnessProxy` on the last request (including DSH base sections + CAG `profile/core.md`).
2. **`Tool Definitions`:**
   - Model/mode switcher (`Planner`, `Assistant`, `Builder`, `No Workspace`).
   - Per-tool **ON / OFF** toggles persisted in config (replacing hardcoded allowlists in `tool-policy.ts`, with Reset to Role Defaults).
   - Full schema viewer (parameters JSON + estimated token cost per tool).
   - Safe **Description Editor** (`~/.dsh/llms-harness/tool-overrides.json`, applied in `HarnessProxy`) allowing edits to tool & parameter descriptions while keeping parameter names/types locked so DSH executors cannot break.
3. **`Discord`** *(optional 3rd tab below)*:
   - Status of all 4 bots, channel mapping, context-limit alert thresholds (`80% / 95% / 100%`), and test notification button.

---

## 5. Custom Skill/Tool Icons (`tool.call.toolview`)

- **Vault** (`vault_search`, `vault_read`, `vault_write`) + Vault sidebar/header: custom **`BrainOutlineIcon`** (`16×16`, `strokeWidth="1"`).
- **Visual Self-Check** (`visual_check`, `record_rollout`): DSH native **`IconEyeOutlineRegular`**.
- **GPU Yield Runner** (`run_gpu_job`): custom **GPU/Chip outline icon**.
- **Discord** (`discord_send`): custom **Discord/Broadcast outline icon**.
- **Open choice:** whether `schedule` shares `BrainOutlineIcon` or gets its own Clock/Calendar outline icon.

---

## 6. Pending Items / Next Steps

1. **Discord Server Setup — COMPLETE (`2026-12-03`):** All 4 bots verified, `Manage Messages` (`bulk-delete`) verified, all 5 channels created (`#general`, `#announcements`, `#live-session`, `#gemma-chat`, `#completed`) and saved in `~/.dsh/llms-harness/discord.json` (`chmod 600`).
2. **Vault Library Model & Governance — LOCKED (`2026-12-03`):**
   - **Auto-Approved Direct Writes:** Agents write directly to `profile/core.md` and all vault shelves without human approval cards; UI stays strictly **read-only** for humans, with **Git Activity + 1-click Undo** as the rollback safety net.
   - **Shared Library Mental Model ("Markdown = Book"):** Every note carries explicit book metadata (`Title`, `Topic`, `Genre / Shelf`, `Writer`, `Created`, `Edited`, and `Body` with `[[Book Title]]` cross-references) so all 3 models share one structured library.
   - **Interactive 3-Stage HTML Lock Prototype:** `docs/vault-ui-prototype.html` (Stage 1 Empty · Stage 2 Growing · Stage 3 Rich Library, offline Three.js 3D Constellation, Brain Icon inspection, Qwen Purple / Gemma Blue toggle).
3. **Remaining Open Decisions Before Coding:**
   - **`schedule` icon:** Brain icon or Clock/Calendar icon?
   - **Vault UI sign-off:** Shogun reviews `docs/vault-ui-prototype.html` and confirms any final tweaks before porting into `packages/llms-harness-ui/src/`.
   - **Implementation order** once Qwen3.8 finishes its current run (`M2.1` Vault/Constellation/Brain Icon → Discord 4-Bot Integration → Native Settings Tabs + Model Rename → `run_gpu_job` + Visual Self-Check).
4. **Safe Build Rule:** Never run `npm run build` (which modifies `packages/llms-harness-ui/lib/index.js` and triggers DSH host HMR) while an agent is actively running a long session.
