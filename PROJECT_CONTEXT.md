# LLMs Harness (DSH Local Offline) — Project Context & Architecture

> **Current Baseline:** Phase 3B Complete (2026-12-05)  
> **Repository:** `/home/wannuwat_s/Desktop/dsh_plugins` (`packages/llms-harness-ui`)

---

## 1. System & Hardware Constraints
- **OS**: CachyOS / Arch Linux (`x86_64`), KDE Plasma Wayland + PowerDevil
- **GPU**: NVIDIA GeForce RTX 5060 Laptop (**8 GB VRAM**)
- **CPU / RAM**: Intel Core i5-14400F / **32 GB DDR5**
- **Single-GPU Concurrency Invariant**: **Only ONE heavy workload** (one local LLM OR one `run_gpu_job` CUDA workload) may occupy VRAM at a time (`--models-max 1`, cold start = `0 MiB` VRAM, serialized via `GpuCoordinator.runExclusive`).
- **Engine Binary**: Custom `llama-server` build (`~/.local/bin/llama-server`) supporting Qwen4 `qwen4exp` Engram lazy mmap (`--load-mode mmap --lazy-mode on -ot per_layer_token_embd=CPU`) and per-request reasoning budgets.
- **Zero-Dependency Local Tooling**: Native Node 26 (`WebSocket`, `fetch`, `FormData`, `Blob`, `node:sqlite`), `/usr/bin/google-chrome-stable` (CDP screenshots), `/usr/bin/ffmpeg` + `/usr/bin/ffprobe` (rollout contact sheets), `/usr/bin/systemd-inhibit` (OS keep-awake).

---

## 2. Active 3-Slot Model Roster & Roles (Immutable Keys `m/1`, `m/2`, `m/3`)
*Display names, short names, GGUF paths, mmproj paths, and GGUF architecture metadata are editable per slot in the Model Config Modal (with instant binary GGUF header auto-scan and atomic `~/.dsh/cordis.patch.yml` sync).*

1. **`m/1` — `Qwen4-35B-A3B` (`qwen4exp`, MoE + Engram, Fast Planner & Builder)**
   - **Role**: **Fast Planner & Builder** — primary daily driver for architecture, planning, fast coding, tests, GPU compute orchestration (`run_gpu_job`), visual self-checks, and 1-way Discord reports (`discord_send`).
   - **Context**: `160K` (`163840` tokens; 1M GGUF native).
   - **Flags**: `--load-mode mmap --lazy-mode on -ot per_layer_token_embd=CPU -ngl 99 --n-cpu-moe 36 -fa on -ctk q4_0 -ctv q4_0`.
   - **Jinja Effort Protection**: Maps `low -> low`, `medium -> high`, `high -> xhigh`, `off -> omitted + enable_thinking:false` (architecture-aware via `src/shared/effort.ts`).
   - **Theme**: Purple (`llms-harness-icon-purple.svg`).
2. **`m/2` — `Gemma4-26B-A4B` (`gemma4`, MoE Multimodal, Daily Assistant)**
   - **Role**: **Daily Assistant & Secretary** — **strictly hard-locked read-only** (no coding, shell, `run_gpu_job`, visual, or `discord_send` tools at Store, DSH `tools.restrict`, Proxy, and Runtime layers; auto-enforces `Lite` mode). Manages Local Vault, Schedule/Reminders, Web Search, Vision, and 2-way `#gemma-chat` phone mirror.
   - **Context**: `160K` (`163840` tokens).
   - **Theme**: Royal Blue (`llms-harness-icon-blue.svg`).
3. **`m/3` — `Qwen3.8-27B` (`qwen35`, Dense Workhorse, Heavy Deep Builder)**
   - **Role**: **Heavy Deep Builder** — reserved for deep multi-file refactors, tricky debugging, heavy CUDA/RL engineering, `run_gpu_job`, visual verification, and `discord_send`.
   - **Context**: `64K` (`65536` tokens).
   - **Theme**: Purple (`llms-harness-icon-purple.svg`).

---

## 3. Core Subsystems (`packages/llms-harness-ui`)

### 3.1 Engine, Proxy, GGUF Auto-Scan & Telemetry
- **Standalone `llama-server` Router (`127.0.0.1:8181`) + OpenAI Proxy (`127.0.0.1:1234`)**: Zero LM Studio dependency, cold start = `0 MiB` VRAM, serialized last-wins loader, crash backoff supervision, unbuffered SSE streaming, abort propagation, `usage.prompt_tokens_details.cached_tokens` normalization, and `nvidia-smi` (VRAM, GPU util %, rounded GPU °C) + `/proc` worker RSS telemetry.
- **Host ↔ Client HTTP+SSE Bridge (`/harness/*`)**: Mounted on BOTH DSH `ctx.webServer` (`:3080`) and proxy (`:1234`).
- **Binary GGUF Header Auto-Scanner (`src/host/gguf-scanner.ts`)**: Reads GGUF v2/v3 metadata + multi-shard byte totals in `< 50 ms` without loading weights into RAM, auto-filling architecture, layers, context length, MoE experts, and adjacent `mmproj`.

### 3.2 Tier-1 Memory, Local Knowledge Vault & 2D Star-Map Screensaver
- **Zone-A Frozen Context (`~99%` KV Prefix Cache Hit)**:
  - `order: 10140` — Frozen Tier-1 `profile/core.md` (**`800` tokens**, `"always remember"` routing) + Frozen Mini Library TOC (`<= 180` tokens, `memory/` & `skills/`).
  - `order: 10141` — Frozen `<workspace>/AGENTS.md` (fallback `CLAUDE.md`, capped `2,000` tokens; omitted in `No Workspace`).
  - `order: 10142` — Vault & Schedule rules (`personas.json` v6, live `{{modelName}}` placeholders).
  - `order: 10145` — Universal Web Search & Fetch hints (`web_search`, `web_fetch` available on all models including Lite / Gemma).
  - `order: 10148` — Compute / GPU Task rules (workspace `m/1` & `m/3`).
  - `order: 10150` — Editable Role Persona (`personas.json` v6).
- **Zero-VRAM 2D Interactive Canvas Star-Map (`src/constellation/index.ts`, `13.6 KB`)**: High-DPI HTML5 `<canvas>` force physics, individual star dragging + neighbor spring-follow, pan/zoom `[0.35, 3.5]`, 3-layer endless parallax twinkling starfield, AABB collision-avoiding labels, real-time SSE write flares, and **Full-Screen Screensaver Mode** with dual browser (`navigator.wakeLock`) + OS (`/usr/bin/systemd-inhibit`) keep-awake, 3s HUD auto-fade, and OLED-safe shifting status pill showing active LLM or live `run_gpu_job` telemetry.
- **Local Vault & Schedule (`~/.dsh/vault/`, `schedule.sqlite`, `lib/reminder-tick.mjs`)**: Obsidian-compatible Markdown + Git versioning + SQLite FTS5/trigram search, Distill & Archive pipeline, and standalone `systemd --user` reminder tick posting via direct Discord `Harness` Bot REST (`#announcements`) + desktop `notify-send`.

### 3.3 Native `⚙` Settings Tabs & Dynamic Tool Governance
- Registered into `@deepseek-ai/dsh-client-ui-settings` directly beneath `Agent presets`:
  1. **`System Prompts` (`order: 25`)**: Edit Zone-A personas, vault rules, compute rules, No Workspace overlay + inspect exact live `HarnessProxy` system prompt bytes.
  2. **`Tool Definitions` (`order: 26`)**: Per-role tool toggles persisted in `tool-policy.json` (live-synced to DSH `agent.ctx.tools.restrict` + proxy), safe description-only overrides (`tool-overrides.json`, parameter JSON schemas strictly read-only), and immutable `Read-Only Lock` on coding/shell/GPU/visual/Discord tools for `m/2` Gemma & `No Workspace`.
  3. **`Discord` (`order: 27`)**: On-Demand Remote Mode control, 4-bot live status grid with actionable Gateway diagnostics, read-only channel mapping (zero tokens ever exposed to browser), alert/threshold settings, `Send Test Alert`, `llama-server` binary verifier, and `autoKeepAwakeOnWork` toggle.

### 3.4 4-Bot Private Discord Integration & On-Demand Remote Mode
- **Zero-Dependency Node 26 Gateway v10 & REST (`discord-gateway.ts`, `discord-rest.ts`, `discord-service.ts`)**: Secrets stay strictly in host-side `~/.dsh/llms-harness/discord.json` (`chmod 600`).
- **On-Demand Toggle (`DiscordToggle.tsx`)**: Mounted in BOTH `sidebar.footer.action` (expanded & 56px rail) AND `conversation.session.header.utilities`. Defaults `OFF` (zero outbound sockets); auto-restores `ON` only after unexpected crashes (`cleanShutdown: false && lastRemoteModeActive: true`).
- **4 Bots**: `Harness` (11 slash commands with owner+guild allowlist, strict agent isolation, ephemeral 30s Confirm/Cancel buttons for `/load`, `/unload`, `/stop`, `/clear`, `#live-session` auto-clear, `ask_user_question` spy, context `80/95/100%` alerts, crash alerts, Goal cards, GPU job heartbeats), `Gemma` (`#gemma-chat` 2-way DSH mirror with **strict never-evict** + 20m idle auto-unload), `Qwen4` & `Qwen3.8` (presence-only online strictly while in VRAM + 1-way `discord_send` with workspace/tmp attachment security guard).

### 3.5 M3 Atomic GPU Yield Runner & Zero-Dep Visual Self-Check Suite
- **`run_gpu_job` (`src/host/gpu-job-runner.ts`)**: Omitted `timeoutMs` (supports up to 8h overnight CUDA/RL runs), atomic LLM unload + worker PID verify, `systemd-inhibit` keep-awake, detached `bash -lc` process group, 80-line ring buffer + live metric parser, Discord heartbeats, guaranteed `killProcessGroup(-pid)` teardown, automatic LLM reload on finish/crash/timeout, and `0 MiB` stay-idle policy when aborted via Discord `/stop` or UI Stop.
- **Visual Self-Check Tools (`src/host/cdp-screenshot.ts`, `src/host/visual-tools.ts`)**:
  - `visual_check`: Headless Chrome CDP PNG capture for `http://localhost` / `http://127.0.0.1` or workspace HTML + console error capture.
  - `record_rollout`: Runs rollout command, probes `.mp4` via `ffprobe`, builds timestamped 2×3 contact sheet purely with `ffmpeg`, and parses stdout telemetry.
  - `render_plot_preview`: Mode A Python (`.venv` / `venv` / `uv` / `python3`, `MPLBACKEND=Agg`); Mode B zero-Python CSV/JSON → dark-theme SVG → 2× PNG via Chrome CDP.
- **Native Chat Tool Rows (`src/client/VaultToolRow.tsx`)**: Keyed `tool.call.toolview` registered for all 9 tools with matched 1px outline icons (`BrainOutlineIcon`, `IconClockOutlineRegular`, `DiscordOutlineIcon`, `GpuChipOutlineIcon`, `IconEyeOutlineRegular`).
