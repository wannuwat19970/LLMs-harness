# LLMs Harness — Phase 3 Roadmap (10-Day Plan)

> **Created:** 2026-11-28  
> **Hardware Target:** RTX 5060 Laptop (8 GB VRAM) + i5-14400F + 32 GB DDR5 (CachyOS Linux) — **1 heavy model in VRAM at a time**  
> **Prior Phase:** Phase 2A + 2B + Post-Build Polish & Tool Pruning **Complete** (`24/24` unit tests passing)

---

## 0. Completed Today (Pre-Phase 3 Foundation)

- **UI / UX Polish:**
  - Obsidian dark theme fixed in Config Modal (`--dsw-alias-bg-layer-1/2`) & opaque dropdown menus (`0.98` opacity + `blur(18px)`).
  - Model Selector dropdown redesigned: `✓ Loaded` / `Unloaded` / `◌ Loading` aligned vertically, DSH-style outline Unload (`⏏`) button inside the loaded row next to `⚙`, `"No model loaded"` pill state on cold start/unload, all status dots removed, minimal pulsing pill loading state (big composer loading banner disabled during loading), and Blue/Purple filled slider highlights.
  - Actual GPU Offload layer counts (`Qwen3.6: 40/40`, `Gemma4: 30/30`, `Qwen3.8: 20/65`, emitting `-ngl 99` at max).
  - Fixed HMR double-load race (`writeIfChanged` in `build-client.mjs` + live `llama-server` adoption on host reload).
  - Mode Selector locked-state visual styling added for active chats.
- **Context & Tool Pruning (~56–58% Turn-1 Reduction):**
  - Pruned 15 unused DSH orchestration/meta tools (`workflow`, `subagent*`, `schedule_*`, `plugin_manager`, `present`, `skill`, `web_search`) at both DSH (`agent.ctx.tools.restrict`) and proxy layers.
  - **Qwen3.6 (Planner):** 14 core tools (keeps `ask_user_question`, `todo_write`, `create_goal`/`update_goal`/`get_goal`, `web_fetch`, file/search/bash).
  - **Qwen3.8 (Builder):** 17 core tools (same + `job_output`/`job_kill`/`job_list`).
- **Personas & System Prompts (`~/.dsh/llms-harness/personas.json`):**
  - Shared prefix updated to **`"powered by LLMs Harness"`** + proxy cleanup of DSH boilerplate (`DeepSeek Harness` / `the 1/3 model` / `helpful software engineer assistant` on Gemma).
  - **Qwen3.6** & **Qwen3.8** know their real identity (Alibaba Cloud, architecture, parameter count, context window, vision).
  - **Gemma4** upgraded to Shogun's personal secretary / close-confidante persona (homegirl vibe + subtle tsundere edge, natural `"you"` / casual `"Shogun"` / playful sparse `"Master"` / rare serious `"Wannuwat"`, in-chat-only small code snippet rule).
  - Strict **`Never use emojis.`** rule applied to all 3 models.

---

## 1. 10-Day Execution Roadmap (Priority Order)

### M1 — Workspace-Free Casual Chat ("No Workspace" Mode) (Days 1–2) *(Complete — 2026-11-28)*
- **Goal:** Provide a clean ChatGPT / Gemini-style chat experience **with no project workspace folder attached** (no coding `cwd` injection, no `Workspace Write` or coding mode clutter), ideal for daily chats with Gemma4 or general brainstorming with Qwen3.6.
- **Delivered (`33/33` unit tests passing, see `docs/PHASE3_REPORT.md`):**
  - **`No Workspace`** option pinned at the top of the Hero folder/workspace dropdown & sidebar (backed by hidden `~/.dsh/llms-harness/No Workspace`), selected automatically on every startup and on `+ New Session`.
  - **Sidebar** starts expanded on startup and auto-collapses only when a message is sent.
  - **Fixed centered chat width (`840px`) & larger typography (`15.5px`)**, plus permanent **Delete session** menu action + confirmation dialog.
  - **Models:** Defaults to **Gemma4** (updated `v3` persona with Conversational restraint), allows switching to **Qwen3.6** for brainstorming, hides **Qwen3.8** (Builder).
  - **Tools, Search & Time Context:** Strips `working-directory:current`; enables zero-config local **`web_search`** + **`web_fetch`** and KV-cache-safe **date/time awareness** across all models and modes (`No Workspace`, `Lite`, `Build`, `Batch`).

### M2 — Self-Contained Local LLM Vault / Wiki (Days 2–4) *(Complete — 2026-11-29)*
- **Storage & Git:** `~/.dsh/vault/` — plain Markdown files with deterministic frontmatter, `[[wiki-links]]`, local Git auto-versioning/undo, and `~/.dsh/llms-harness/vault-index.sqlite` (**SQLite FTS5** `porter unicode61` + `trigram` fallback + pre-built `chunks` table).
- **CAG (Pinned Core Memory):** Frozen per-session (~300-token) `profile/core.md` snapshot injected in Zone A (`order: 10140`, byte-identical every turn) + human-approved proposal workflow (`inbox/proposals/<id>.md`).
- **RAG & Schedule Tools:** 4 lean tools (`vault_search`, `vault_read`, `vault_write`, `schedule`) exposed as **Gemma4: 4 · Qwen3.6: 3 · Qwen3.8: 1**, plus hidden KV-cache-safe `vault-status` (`STATUS.md`) and `agenda` snapshots.
- **Background Reminders & Distill:** `schedule.sqlite` + standalone `lib/reminder-tick.mjs` (`systemd --user` timer firing `notify-send` + Discord webhook with DSH closed) + **"Distill & Archive"** session menu action.
- **UI & 3D Constellation View:** Rewritten **Today / Notes / Memory / Activity** panel (`Models` tab & `localStorage` mock removed) + lazy-loaded 3D orbital star-map **Constellation View** (`lib/constellation.js`) + `×1.375` chat font size tweak.

### M3 — GPU Yield Runner (`run_gpu_job`) + Visual Self-Check Loop (Days 5–7)
- **Autonomous GPU Yield (`run_gpu_job`):**
  1. Model writes `train.py`, `eval.py`, `play.py` (e.g. 3-DOF robotic arm RL controller).
  2. Model calls `run_gpu_job({ command, log_file, timeout_min, notify_discord })`.
  3. Host plugin automatically calls `engine.unload()` (**0 MiB LLM VRAM** → full 8 GB RTX 5060 + 32 GB RAM for training).
  4. Host runs & monitors training, logs stdout/metrics, optionally sends progress updates (hooks into Discord in M5).
  5. When training finishes/crashes/times out, host automatically reloads the model (`engine.load(...)`) and returns exit code + parsed log/metrics as the tool result inside the same Goal loop.
- **Visual Capture & Self-Check (`visual_check` / `record_rollout`):**
  - **Web apps:** Headless Playwright screenshot capture for `read_image` inspection.
  - **RL / Physics simulations (`play.py`):** Records a normal-speed `.mp4` rollout (sent to report / Discord for Shogun) **AND** extracts a timestamped 2×3 keyframe contact-sheet PNG fed to Qwen via `read_image`, paired with numeric telemetry from `eval.py` (e.g. ground collisions, link heights, target distance, reward).
  - Enables closed-loop iteration: *train → reload → eval + visual check → detect issue (e.g. arm colliding with ground) → add reward penalty → retrain → send final `.mp4` report*.

### M4 — Context-Limit Auto-Handoff (`Qwen3.8-27B`, 64K) (Days 8–9)
- At ~80% context (~51K / 64K) on Qwen3.8-27B (or manual "Hand off now"):
  - Swap to **Qwen3.6-35B-A3B** (160K, ~45 t/s) to summarize session state, active goal, file diffs, and next steps into `.dsh-handoff/HANDOFF.md` + Vault project note.
  - Open a fresh Qwen3.8 session with the handoff injected and resume seamlessly.

### M5 — Discord Integration (Days 9–10)
- **Private Discord server with 3 distinct model identities:**
  - **Qwen3.6 (Planner) & Qwen3.8 (Builder) — Strictly 1-Way Reporting:**
    - `discord_send` tool supporting text, markdown summaries, screenshots, and `.mp4` video attachments.
    - Never reads incoming Discord messages so casual replies cannot interrupt or derail autonomous coding/training loops.
    - Eliminates the Qwen → Gemma model-swap bottleneck (zero VRAM unload or KV cache loss on progress updates).
  - **Gemma4 (Secretary) — 2-Way Chat Bot:**
    - Real Discord Bot Gateway listener in our Node host plugin so Shogun can chat with Gemma4 back and forth from his phone/Discord, reusing the workspace-free runtime + Local Vault (M1–M2).
    - **Single-GPU Safety:** If Qwen3.6/Qwen3.8 is currently loaded/working or a GPU training job (M3) is active, Gemma4 never evicts VRAM — she replies via Discord API letting Shogun know the GPU is busy and queues/waits until free (or auto-loads Gemma4 if GPU is idle).
  - Config stored in `~/.dsh/llms-harness/discord.json`.

### M6 — Office Notice Board *(Deferred until M1–M5 Core Features Are Solid)*
- Shared persistent bulletin board (`board_post`, `board_list`, `board_ack`) where Shogun or any model can post notes and `@tag` teammates (`@qwen3.6`, `@qwen3.8`, `@gemma`, `@all`), plus a Notice Board tab in the UI.
