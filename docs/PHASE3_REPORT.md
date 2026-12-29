# LLMs Harness — Phase 3 Progress Report

> **Date:** 2026-11-29  
> **Hardware Target:** RTX 5060 Laptop (8 GB VRAM) + i5-14400F + 32 GB DDR5 (CachyOS Linux) — **1 heavy model in VRAM at a time**  
> **Build & Test Status:** `tsc --noEmit` PASS · `build-client.mjs` PASS (`lib/index.js`, `lib/client.js`, `lib/reminder-tick.mjs`, `lib/constellation.js`) · **`53/53` unit tests passing** (`16/16` suites)

---

## 1. Completed Today (2026-11-28) — M1 Complete + Core UX, Search & Time Context

### 1.1 Workspace-Free Casual Chat (`No Workspace` Mode) — **M1 Complete**
- **Host Isolation (`src/index.ts`, `src/host/bridge.ts`, `src/host/overlays.ts`):**
  - Auto-creates `~/.dsh/llms-harness/No Workspace` and registers it directly through DSH's `workspaceRegistry` service, pinned at index `0`.
  - Strips `working-directory:current` during `system-prompt/assemble` (plus a defensive proxy cleanup pass in `overlays.ts`) so models never see the hidden folder path, and appends a stable general-chat mode line.
  - Publishes `casualWorkspacePath` on `/harness/state` and SSE `engine` events.
- **Client Flow (`src/client/index.ts`, `src/client/ModelSelector.tsx`, `src/client/styles.ts`):**
  - **`No Workspace`** appears at the top of the Hero workspace dropdown and sidebar workspace list, and is **selected automatically on every startup** and whenever clicking **`+ New Session`**.
  - Selecting `game`, `WorkSpace`, or `+ Add workspace...` from the Hero dropdown (or clicking `+` on a specific project folder) starts the new session inside that specific project workspace.
  - Inside `No Workspace` sessions: hides `Workspace Write` / `Plan` and the coding Mode Selector (`Lite` / `Build` / `Batch`), hides **Qwen3.8-27B (Builder)**, defaults blank sessions to **Gemma4**, and allows switching to **Qwen3.6** for brainstorming.

### 1.2 Sidebar Auto-Collapse & Chat Reading Polish
- **Sidebar (`src/client/index.ts`):** Always starts **expanded on startup** and **auto-collapses only when a message is sent** (rising edge of `session.running: false → true`), never fighting manual expansion.
- **Fixed Chat Column & Typography (`src/client/styles.ts`):**
  - Locked chat turns and composer card to a fixed centered reading width (`840px` content / `872px` composer, responsive on smaller viewports) and hid accidental width-drag handles.
  - Increased readable typography (`--dsh-content-font-size: 15.5px`, `--dsh-content-font-delta: 1.5px`, `--dsh-content-font-size-secondary: 13.5px`).

### 1.3 Permanent Single-Session Deletion (`Delete session`)
- **Host (`src/host/session-deleter.ts`, `src/host/bridge.ts`, `src/index.ts`):**
  - Added `POST /harness/session/delete` with strict `sessionId` regex validation and path-containment guards that remove **only** `<sessionsRoot>/<projectHash>/<sessionId>/`—never touching workspace folders, project files, or sibling sessions.
- **Client (`src/client/index.ts`, `src/client/ModelSwitchDialog.tsx`, `src/client/styles.ts`):**
  - Registered native red **`Delete session`** context menu action (`ctx.contextMenus`, trash icon) right below **Archive** in every session's right-click / `...` menu.
  - Added Obsidian confirmation modal with red trash icon (`#ef4444`), archiving/stopping active turns before deleting the session folder on disk.

### 1.4 Gemma4 Persona Upgrade (`v3`)
- Updated `ROLE_OVERLAY_TEXTS.assistant` in `src/host/overlays.ts` with the refined personal secretary / close-friend prompt including the **Conversational restraint** section, with automatic `v1/v2 → v3` migration for `~/.dsh/llms-harness/personas.json` (preserving any Qwen3.6 / Qwen3.8 edits).

### 1.5 Universal Local Web Search (`web_search`) & Web Fetch (`web_fetch`)
- **Local Zero-Config Search Provider (`src/host/web-search-provider.ts`):**
  - Registered `llms-harness-search` into DSH's native `ctx.web.registerSearchProvider(...)` seam (zero DeepSeek account required).
  - Fallback chain: optional `SEARXNG_URL` → optional `BRAVE_API_KEY` → DuckDuckGo HTML/Lite (unwraps redirect URLs, cleanly detects rate limits/challenges without bypassing) → DuckDuckGo Instant Answer + Wikipedia public JSON APIs.
- **Enabled for ALL Models & ALL Modes (`src/host/web-tools.ts`, `src/shared/tool-policy.ts`, `src/host/proxy.ts`):**
  - Attached `web_search` and `web_fetch` (with native DSH `card: 'web'` source cards) to all `Lite` / `minimal` / `No Workspace` / Gemma4 agents whose preset omitted `@deepseek-ai/dsh-tool-web`.
  - Allowed `web_search` + `web_fetch` across Qwen3.6, Gemma4, Qwen3.8, and `No Workspace` (while proxy-level casual filtering ensures scope-local `bash` from `Lite` is stripped in `No Workspace`).
  - Live-verified in browser with Gemma4 searching current news and rendering clickable source links.

### 1.6 KV-Cache-Safe Date & Time Awareness Across All Modes
- **Host (`src/host/time-context.ts`, `src/index.ts`):**
  - Added fallback `agent/pre-step` handler mirroring DSH's native `dsh-time-context` for `Lite` / `No Workspace` / Gemma4 sessions (which omit `@deepseek-ai/dsh-time-context`).
  - Injects a hidden durable snapshot message (`source: { kind: 'time-context', form: 'snapshot' }`) with exact weekday, ISO date, local time, numeric offset, and IANA timezone at Turn 1 and at most once every 10 minutes—keeping the system prompt byte-identical and preserving ~99% KV prefix cache while avoiding duplicate injection on `Build`/`Batch`.

---

## 2. Completed Today (2026-11-29) — Part 1: Turn-1 Leaks, Time Context, Switch Notices & `preset-minimal` Fixes

All 3 known issues from 2026-11-28 plus 2 underlying DSH root causes found during code inspection are now fixed (`39/39` unit tests passing):

1. **Fixed `working-directory:current` leaking on Turn 1 of `No Workspace` (`src/index.ts`, `src/host/time-context.ts`, `src/host/overlays.ts`):**
   - **Root causes:** (a) `dsh-working-directory` hooked `system-prompt/assemble` with `{ prepend: true }` and re-inserted `working-directory:current` after `next()`, and (b) `dsh-agent-loop` calls `systemPrompt.refreshContext()` which restores any `required: true` global context unless shadowed in the agent scope.
   - **Fix:** Registered a scoped `agent.ctx.systemPrompt.context({ name: 'working-directory:current', order: 100, required: true, interpolate: false, text: () => '' })` shadow on `No Workspace` agents (eliminates the `runtime-context` snapshot completely), moved our `system-prompt/assemble` strip into `ctx.inject(['systemPrompt', 'workingDirectory'], ...)` with `{ prepend: true }`, dropped any residual casual cwd-only `runtime-context` in `agent/pre-step`, and extended `overlays.ts` to strip historical leaked `No Workspace` messages across all turns.
2. **Fixed `agent/created` & `agent/disposed` payload unwrapping + `time-context` hook ordering (`src/index.ts`, `src/host/time-context.ts`):**
   - **Root causes:** (a) DSH emits `agent/created` and `agent/disposed` with `{ agent, ... }` payloads (not bare `agent`), so Turn-1 per-agent setup was previously skipped until `model/selection` fired; (b) `dsh-time-context` registers on `agent.ctx` with `{ prepend: true }`, whereas our fallback ran globally without `{ prepend: true }`.
   - **Fix:** Added `unwrapAgentEventPayload(...)` for `agent/created` & `agent/disposed`, attached our per-agent `agent/pre-step` handler on `agent.ctx` with `{ prepend: true }` (plus existing live agents on HMR reload and web-service backfill) so it wraps *outside* `dsh-time-context` — guaranteed Turn-1 time snapshot on `Lite`/`No Workspace`/Gemma4 and zero duplicates on `Build`/`Batch`.
3. **Fixed mid-chat `model-selection` raw IDs (`2 → 1`) (`src/host/overlays.ts`, `src/host/time-context.ts`):**
   - Rewrites raw IDs (`1`/`2`/`3` / `m/1`) into real display names (`Qwen3.6-35B-A3B`, `Gemma4-26B-A4B`, `Qwen3.8-27B`) in BOTH our outermost `agent/pre-step` (updating both message text and UI `source.summary` to `Gemma4-26B-A4B → Qwen3.6-35B-A3B`) AND `overlays.ts` in the proxy (cleaning older historical turns).
4. **Fixed `preset-minimal` (`complete: true`) Zone-A & casual tool filtering (`src/index.ts`, `src/host/proxy.ts`, `src/host/overlays.ts`):**
   - **Root cause:** DSH's `preset-minimal` sets `complete: true` on `dsh-persona`, dropping all extra `ctx.systemPrompt.section(...)` contributions (`role-overlay`, `web-tools-hint`, `CASUAL_MODE_OVERLAY_LINE`), which also broke `isCasualReq` detection in `proxy.ts` for Qwen3.6 in `No Workspace`.
   - **Fix:** Track active step context (`casual` state) per model on `agent/pre-step` into `HarnessProxy`, guard against false positives when a real workspace `Current working directory:` is present, strip `preset-minimal` boilerplate & scope-local `bash` in `No Workspace`, and deterministically inject Zone-A `WEB_TOOLS_HINT_TEXT` + role overlay + `CASUAL_MODE_OVERLAY_LINE` (byte-identical on every turn for ~99% KV cache hit).

---

## 3. Completed Today (2026-11-29) — Part 2: M2 Self-Contained Local LLM Vault, Schedule, Distill & 3D Constellation View

Implemented the full approved M2 specification (`docs/PHASE3_M2_VAULT_SPEC.md`) across `M2-0` through `M2-F` (`53/53` unit tests passing across `16/16` suites):

1. **`M2-0` Chat Typography Tweak (`src/client/styles.ts`):**
   - Scaled chat message and composer input text by `×1.375` (`--dsh-content-font-size: 21.3px`, `--dsh-content-font-delta: 7.3px`, `--dsh-content-font-size-secondary: 18.5px`, `--dsh-content-font-delta-secondary: 5.5px`) while scoping `[data-composer-dock]` to `13.5px` so bottom dock UI chrome stays compact.
2. **`M2-A` Vault Core, SQLite FTS5 + Trigram Index, Git Versioning & Watcher (`src/host/vault-core.ts`, `src/host/vault-git.ts`):**
   - Source of truth in `~/.dsh/vault/` across `profile/`, `memory/`, `projects/<slug>/`, `knowledge/`, `skills/`, `journal/`, and `inbox/` (with `inbox/proposals/`), backed by local serialized Git auto-commits, diff inspection, and 1-click Undo.
   - Derived `~/.dsh/llms-harness/vault-index.sqlite` with FTS5 (`porter unicode61 remove_diacritics 2`), `trigram` fallback, `[[wiki-link]]` graph & backlink resolution, pre-populated `chunks` table for future CPU semantic search, and debounced `fs.watch` external edit sync.
   - Strict path containment, symlink rejection, secret pattern blocking, and 5-writes-per-turn rate limiting.
3. **`M2-B` Model Tools, Permission Matrix, Frozen CAG, Zone-A Sections & Snapshots (`src/host/vault-tools.ts`, `src/shared/tool-policy.ts`, `src/host/overlays.ts`, `src/host/time-context.ts`):**
   - 4 lean tools (`vault_search`, `vault_read`, `vault_write`, `schedule`) exposed as **Gemma4: 4 · Qwen3.6: 3 · Qwen3.8: 1** at DSH, proxy, and tool-execution layers (with DSH's native `schedule_list`/`schedule_view` pruned from Gemma4 and `vault_write`/`schedule` registered in `MUTATING_TOOL_NAMES`).
   - Per-session frozen CAG (`~/.dsh/llms-harness/cag-snapshots/<sessionId>.txt`, `order: 10140`) and per-model Zone-A vault instructions (`order: 10142`), deterministically injected at both DSH and proxy layers so `preset-minimal` never drops them.
   - Automatic `v3 → v4` Gemma4 persona migration permitting writes only to the vault and schedule.
   - KV-cache-safe hidden `vault-status` (auto-injects mapped `projects/<slug>/STATUS.md` for Qwen3.8 & Qwen3.6 in workspace chats) and `agenda` (auto-injects missed/overdue/today/next-3-days schedule for Gemma4) snapshot messages.
4. **`M2-C` Schedule Core, Standalone Reminder Tick & `systemd --user` Timer (`src/shared/schedule-core.ts`, `src/reminder/tick.ts`, `src/host/reminder-manager.ts`):**
   - `schedule.sqlite` with ISO local time validation, recurrence (`daily`, `weekdays`, `weekly`, `monthly` with end-of-month clamping), 6-char ID prefix matching, and atomic `(item_id, occurrence_at)` reminder deduplication.
   - Standalone `lib/reminder-tick.mjs` + user-consented `llms-harness-reminders.timer` (`Persistent=true`) firing `notify-send` desktop popups and Discord webhook alerts even when DSH and all models are closed, with batching (`>3` missed) and a **"Missed while you were away"** catch-up list.
5. **`M2-D` Distill & Archive (`src/host/distill-service.ts`, `src/client/ModelSwitchDialog.tsx`, `src/client/index.ts`):**
   - Native **"Distill & Archive"** session context-menu item below Archive + **"Distill to vault before deleting"** checkbox in the Delete Session dialog.
   - Extracts clean transcripts (from live memory, `sessionQuery`, or `.jsonl.zstd` on disk), performs map-reduce chunking when needed, calls the loaded model with constrained `json_schema`, writes `summary_note`, `memory_facts`, `profile_proposals`, and `project_status` in one Git commit, and archives only after write success.
6. **`M2-E` & `M2-F` Vault Panel UI Rewrite & 3D Constellation View (`src/client/VaultSchedulePanel.tsx`, `src/constellation/index.ts`, `src/host/vault-routes.ts`):**
   - Rewrote `VaultSchedulePanel.tsx` with **Today / Notes / Memory / Activity** tabs (`Models` tab and `localStorage` mock removed), wired to `/harness/vault/*`, `/harness/schedule/*`, and `/harness/notify/*` with live SSE updates.
   - Built lazy-loaded `lib/constellation.js` (`3d-force-graph` + Three.js `UnrealBloomPass` + `three-spritetext`) rendering the vault as an orbital 3D star system around the white-gold **Core Profile** sun, plus a mini local 3D graph in the Notes tab footer and full WebGL context disposal (`forceContextLoss()` + `_destructor()`) when closed.

---

## 4. Roadmap Status

| Milestone | Status | Notes |
|---|---|---|
| **M1 — Workspace-Free Casual Chat (`No Workspace`) + Web Search/Fetch + Time Context + Delete Session + Part 1 Fixes** | **Complete** (`2026-11-29`) | Verified with `39/39` unit tests |
| **M2 — Self-Contained Local LLM Vault / Wiki (CAG + RAG + Schedule + Distill + 3D Constellation View)** | **Complete** (`2026-11-29`) | Verified with `53/53` unit tests (`16/16` suites) |
| **M3 — GPU Yield Runner (`run_gpu_job`) + Visual Self-Check Loop** | **Next Up** | Ready to design & build |
| **M4 — Context-Limit Auto-Handoff (`Qwen3.8-27B`, 64K)** | Pending | Uses Vault `projects/<slug>/STATUS.md` from M2 |
| **M5 — Discord Integration** | Pending | Reuses `No Workspace` + Vault + `notify.json` + GPU job state |
| **M6 — Office Notice Board** | Deferred | After M1–M5 are solid |
