# LLMs Harness — Phase 3 · M2 Post-Build Review & Refinement Spec (`REPORT1`)

> **Date:** 2026-11-29  
> **Authors:** Design & Live Inspection Review between Shogun (Wannuwat) and Gemini  
> **Status:** Spec **approved for continuation**. No code changes applied yet.  
> **Predecessor Docs:** `PROJECT_CONTEXT.md`, `docs/PHASE3_ROADMAP.md`, `docs/PHASE3_M2_VAULT_SPEC.md`, `docs/PHASE3_REPORT.md`  
> **Current Baseline:** `tsc --noEmit` PASS · `build-client.mjs` PASS (`lib/index.js`, `lib/client.js`, `lib/reminder-tick.mjs`, `lib/constellation.js`) · `53/53` unit tests passing (`16/16` suites)

---

## 0. Purpose & Continuation Scope

After live testing the initial M2 Vault + 3D Constellation View delivery, Shogun inspected the UI and model outputs and defined a focused refinement pass (`M2.1`) before moving on to **M3 (GPU Yield Runner + Visual Self-Check)**.

This document captures:
1. **Locked Decisions & UI Tweaks** from the live review (§1–§6).
2. **Filename & Date Discipline Rules** for Vault models (§4).
3. **Future Feature Requirements** to carry forward into **M3** (§7).
4. **Deferred / Pending Discussion Items** (notably the **Today / Schedule** tab UX, §3.3).
5. **Post-Lock Model Knowledge Exam** protocol to run across `Gemma4-26B-A4B`, `Qwen3.6-35B-A3B`, and `Qwen3.8-27B` once the UI lock is complete (§8).

---

## 1. Custom Brain Icon (Sidebar, Panel Header & Chat Vault Tool Rows)

### 1.1 Visual Design Specification
- **Reference:** Symmetrical top-down dual-hemisphere brain outline matching Shogun's uploaded reference silhouette:
  - Scalloped outer cortex lobes (4 distinct rounded bumps along each hemisphere's outer perimeter).
  - Continuous central vertical fissure line with small alternating diagonal offshoots (2 left-pointing / 2 right-pointing).
  - Curved C-shaped inner sulci folds inside both the left and right lobes.
- **DSH Native Icon Metrics (verified against `@deepseek-ai/dsh-web-frontend`):**
  - `viewBox="0 0 16 16"`
  - `fill="none"`
  - `stroke="currentColor"`
  - `strokeWidth="1"` (matches DSH `OutlineRegular` weight exactly)
  - `strokeLinecap="round"` and `strokeLinejoin="round"`
  - Bounding box kept inside `1.4 .. 14.6` so visual optical weight matches `IconDatabaseOutlineRegular` and `IconThinkOutlineRegular`.

### 1.2 Reusable Component (`src/client/BrainIcon.tsx` or `PixelIcons.tsx`)
Create `BrainOutlineIcon({ size = 16, className })`:

```tsx
export function BrainOutlineIcon({
  size = 16,
  className,
}: {
  size?: number
  className?: string
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {/* Central vertical fissure + alternating inner branches */}
      <path d="M8 2.2V13.8" />
      <path d="M8 4.2L6.8 3.2" />
      <path d="M8 5.4L9.2 4.4" />
      <path d="M8 10.6L6.8 11.6" />
      <path d="M8 11.8L9.2 12.8" />
      {/* Left hemisphere scalloped cortex */}
      <path d="M8 2.8C7.6 1.7 6.3 1.4 5.4 2.0C4.2 1.9 3.2 2.8 3.2 4.0C2.2 4.4 1.7 5.5 2.1 6.6C1.5 7.4 1.6 8.7 2.4 9.4C1.9 10.4 2.2 11.7 3.2 12.2C3.5 13.3 4.6 14.1 5.8 13.8C6.6 14.3 7.7 13.9 8 13.0" />
      {/* Right hemisphere scalloped cortex */}
      <path d="M8 2.8C8.4 1.7 9.7 1.4 10.6 2.0C11.8 1.9 12.8 2.8 12.8 4.0C13.8 4.4 14.3 5.5 13.9 6.6C14.5 7.4 14.4 8.7 13.6 9.4C14.1 10.4 13.8 11.7 12.8 12.2C12.5 13.3 11.4 14.1 10.2 13.8C9.4 14.3 8.3 13.9 8 13.0" />
      {/* Left & Right inner sulci curves */}
      <path d="M4.2 5.2C5.2 5.0 6.1 5.7 6.1 6.7C5.4 7.0 4.6 6.8 4.1 6.3" />
      <path d="M11.8 5.2C10.8 5.0 9.9 5.7 9.9 6.7C10.6 7.0 11.4 6.8 11.9 6.3" />
      <path d="M4.3 10.2C5.1 9.5 6.0 9.7 6.4 10.6" />
      <path d="M11.7 10.2C10.9 9.5 10.0 9.7 9.6 10.6" />
    </svg>
  )
}
```
*(Visually verify at `14px`, `16px`, and `36px` in the browser after building, and tweak curve control points if needed to match the reference picture closely.)*

### 1.3 Where the Brain Icon Must Replace Existing Icons
1. **Sidebar Entry & Vault Panel Header (`src/client/VaultSchedulePanel.tsx`):**
   - Replace `IconDatabaseOutlineRegular` inside `VaultSidebarIcon` and `VaultScheduleMainPanel` header with `<BrainOutlineIcon size={size} />`.
   - Keep `DistillSessionDialogHost` icon consistent (`<BrainOutlineIcon size={18} />`).
2. **Chat Tool-Call Rows (`vault_search`, `vault_read`, `vault_write`, `schedule`):**
   - Verified DSH Mechanism: `@deepseek-ai/dsh-client-ui-tool` dispatches every tool call through a keyed Cordis slot named **`tool.call.toolview`** (scope: `'session'`, `entryKey: toolName`) inside `ToolCallTree.tsx`. Unclaimed keys fall back to `GenericToolCard` (`IconSparkleRegular`).
   - **Implementation in `src/client/index.ts`:**
     - Register keyed components on `ctx.slots.inject('tool.call.toolview', ...)` for all 4 vault/schedule tools:
       - `vault_search`
       - `vault_read`
       - `vault_write`
       - `schedule`
     - Render using DSH's native `DisclosureRow` (from `@deepseek-ai/dsh-client-ui-primitives`) with `icon={<BrainOutlineIcon size={14} />}`, clean action summary (e.g. `vault_write` → `create memory/meeting-preferences.md`, `vault_search` → `"meeting preferences"`), running shimmer state via `TextShimmer`, and expandable formatted output (`<pre>`).
     - Note: Match `ToolRow`'s `useDisclosure`, `t`, `inspect`, `state`, and `data-tool` styling so vault tool rows look 100% native alongside `read`, `grep`, and `web_search`.
     - Check whether `tool.call.toolview` registration is already claimed by another plugin (only `bash`, `read`, `read_image`, `office_*`, `write`/`edit`/`apply_patch`, `grep`/`glob`, `web_search`/`web_fetch`, `todo_write`, `ask_user_question`, `cordis_*` are claimed by DSH).

---

## 2. 3D Constellation View Fixes & Upgrades (`src/constellation/index.ts` & `src/client/VaultSchedulePanel.tsx`)

Shogun inspected 3 live screenshots and specified exact fixes for every defect:

### 2.1 Defect Fixes from Live Screenshots
1. **Blown-Out / Unreadable Glowing Text (Pic 1 & Pic 2a):**
   - **Root Cause:** `UnrealBloomPass` bloomed white `SpriteText` labels into glowing white blobs, and newly added notes spawned overlapping at `(0,0,0)` behind the oversized `Core Profile` fireball (`baseSize: 22` + `1.9x` corona).
   - **Fix:**
     - **Remove `UnrealBloomPass` completely** (zero post-processing glow/bloom anywhere on the canvas).
     - Render star labels as crisp, high-DPI **billboard text sprites (`#FFFFFF`) that always face the camera**, rendered on top (`material.depthTest = false`, `material.depthWrite = false`, `renderOrder = 999`) with a clean dark outline/backdrop stroke (`rgba(0, 0, 0, 0.92)`, `lineWidth` ~3px on canvas) so text is razor-sharp even over bright stars or lines.
     - Offset each label cleanly below/above its star's visual radius (`y = -(baseSize * 0.75 + 4)`).
     - Show labels when: (a) node is `Core Profile`, (b) node is hovered or part of the hovered constellation, (c) camera distance `< 130` (capped to avoid overlap), or (d) optional **"Labels"** toggle is on.
2. **Obsidian-Style Glowing Star Web (Matching Pic 2 Reference):**
   - **Shrink `Core Profile` star:** Change from the giant sun (`baseSize: 22`) to a proportionate, bright white-gold star (`baseSize: 9.5`, subtle radial halo) so nearby notes never get swallowed.
   - **Glowing stars instead of flat dots:** Keep the soft radial-gradient `THREE.Sprite` star glow texture (`AdditiveBlending`, bright core fading smoothly to transparent edge), colored by folder:
     - `profile`: `#FFF4D6` (white-gold core star)
     - `memory`: `#F5C46B` (warm gold)
     - `projects`: `#8B5CF6` (purple)
     - `knowledge`: `#CFE0FF` (blue-white)
     - `skills`: `#E2B8FF` (light violet)
     - `journal`: `#D8DCE6` (pale silver)
     - `inbox`: `#6B7280` (dim grey)
     - `ghost`: `#3A3F4B` (muted)
   - **Spread nodes cleanly in 3D space:**
     - Increase repulsion (`charge.strength(-140)`) and link distances (`55` intra-folder, `95` cross-folder).
     - Seed initial coordinates for newly appearing nodes on a 3D spherical shell (`radius 60..140`) instead of `(0,0,0)` so newly added notes never pile on top of `Core Profile`.
   - **Constellation lines:** Clean thin hairline links (`rgba(200, 210, 255, 0.18)`); hovering lights up connected links in the active model's accent color (`#8B5CF6` purple for Qwen, `#3B82F6` blue for Gemma) with directional light pulses.
3. **Remove Orbit Lines Completely:**
   - Delete `orbitRingGroup`, `createOrbitRingLoop()`, and the concentric orbit anchor force (`FOLDER_ORBITS`).
   - Remove the `"Orbits"` checkbox from the HUD.
   - Keep `profile/core.md` anchored near center `(0, 0, 0)` while all other notes arrange naturally in a 3D force-directed star network (matching Pic 2).
4. **Zoom-Out Limit (Fixing Pic 3 Tiny Cluster):**
   - Configure `OrbitControls` directly on `graph.controls()`:
     - `controls.minDistance = 35`
     - `controls.maxDistance = 360`
     - `controls.enableDamping = true`
     - `controls.dampingFactor = 0.08`
   - Set initial camera position via `graph.cameraPosition({ x: 0, y: 45, z: 210 }, { x: 0, y: 0, z: 0 }, 0)` so opening Constellation frames the network comfortably without letting the user zoom out into a tiny speck.
5. **True Skybox Background Starfield (Never Shrinks on Zoom):**
   - **Root Cause:** In Pic 3, `dustPoints` sat on a static sphere at `r = 900..2000` around origin `(0,0,0)`. When the camera zoomed far out, the entire dust sphere shrank into a ball in the middle of a black void!
   - **Fix:**
     - Lock `dustPoints.position.copy(camPos)` and `nebulaGroup.position.copy(camPos)` on every animation tick / render frame (with `frustumCulled = false` and `renderOrder = -100`), so the 3,000-star background field + faint accent nebula always surround the camera like an infinite skybox and **never shrink when zooming out or panning**.
     - Keep `dustPoints` radius around `500..900` around the camera and adjust `PointsMaterial` size/opacity (`size: 1.5`, `opacity: 0.48`, `sizeAttenuation: true`) so stars stay crisp across the whole viewport.

### 2.2 Constellation as the Default Full-Size Page on Opening Vault
- **Tab Order & Default:**
  - Change `VaultPanelTab` to `'constellation' | 'notes' | 'today' | 'memory' | 'activity'`.
  - Default initial state: **`useState<VaultPanelTab>('constellation')`** so clicking the Brain icon in the sidebar opens directly into the **Constellation View** at **full-bleed 100% width and 100% height** of the main panel (`padding: 0`, `overflow: hidden` when `tab === 'constellation'`).
- **Floating Top HUD Bar (over the 3D canvas):**
  - Left: Brain icon + `Constellation` + live star/link count (`N stars · M links`) + tab switcher pills (`Constellation · Notes · Today · Memory · Activity`).
  - Center: Compact search box (`Flare & frame stars…`) with clickable dropdown results.
  - Right: Folder color chips (`memory`, `projects`, `knowledge`, `skills`, `journal`, `inbox`), `Unlinked`, `Ghost links`, `Reduced motion`.
- **Sub-panel tabs (`Notes`, `Today`, `Memory`, `Activity`):**
  - Keep the standard `.lh-panel-page` scrollable padded layout with the tab switcher bar at the top, and dispose the Constellation WebGL instance cleanly (`controller.dispose()` + `forceContextLoss()`) whenever switching away from `'constellation'` or unmounting the Vault panel—preserving VRAM for the LLM.

---

## 3. Strictly Agents-Only Vault Governance (UI Lockdown)

Shogun's rule: **All files in the vault may ONLY be created/edited by his AI agents (or Distill), never manually by the user in the Vault UI.**

### 3.1 Notes Tab (`tab === 'notes'`) — Read-Only Browser
- **Keep:**
  - Folder tree (`All Notes`, `profile/`, `memory/`, `projects/`, `knowledge/`, `skills/`, `journal/`, `inbox/` with counts).
  - FTS5 BM25 + trigram search bar.
  - Note viewer (`VaultMarkdownRenderer`, author badge, updated timestamp, `trust: external` badge, tags & aliases display).
  - Clickable **resolved** `[[wiki-links]]` (navigates to target note) and **Backlinks** list.
  - Mini local 3D constellation graph in the footer (updated with the same non-bloom crisp white labels & no-shrink skybox rules, `maxDistance` clamped appropriately).
- **Remove from UI:**
  - `+ New Note` button and inline creation form.
  - `Edit` / `Cancel Edit` / `Save (Ctrl+S)` textarea editor and editable tags/aliases inputs.
  - `Move → <folder>` selector and `Move` button.
  - `Delete` trash button on individual notes.
  - Click-to-create behavior on unresolved `[[wiki-links]]` (render them dimmed with tooltip `"Not created yet (unresolved link)"`, non-clickable).
- **Host Routes (`src/host/vault-routes.ts`):**
  - Remove or disable `PUT /harness/vault/note`, `POST /harness/vault/note/move`, and `DELETE /harness/vault/note` (return `403` `"Vault notes are agent-managed (read-only UI)"`), keeping `POST /harness/vault/undo` for emergency Git recovery in Activity.

### 3.2 Memory Tab (`tab === 'memory'`)
- **`Core Profile` (`profile/core.md`):**
  - Make the `profile/core.md` viewer **read-only** (remove the manual `<textarea>` editor and `Save Profile` button; keep the live `X / 300 tokens` indicator and last-updated timestamp).
- **Proposal Governance — Important Verification Note:**
  - During the 15:05 review, Shogun stated: *"memory is alway approve for the model to make changes."*
  - Remove **"Edit then approve"** (so humans never manually rewrite vault text).
  - **Clarify one detail before coding (`M2.1` check):** Confirm with Shogun whether:
    - **Option 1 (Gatekeeper Approve/Reject, D5 default):** Models still create proposals in `inbox/proposals/<id>.md` when touching `profile/core.md`, and Shogun clicks **Approve** (applying the model's exact line) or **Reject** in the Memory tab; **OR**
    - **Option 2 (Auto-Approve `profile/`):** Models can write directly to `profile/core.md` (and `memory/`) without an approval card, relying on Git Undo in the Activity tab.
  - Whichever Shogun confirms before implementation, `Core Profile` remains **read-only for humans** in the UI.

### 3.3 Today / Schedule Tab (`tab === 'today'`) — **DEFERRED FOR LATER DISCUSSION**
- Per Shogun's instruction (*"and for today,leave it. need more discussion for this one so let discuss about it later"*):
  - **Leave the Today tab completely untouched in `M2.1`** (keep current timeline, missed banner, `Quick Add`, checkbox, delete button, systemd timer controls, and Discord webhook config as they are today).
  - Revisit Today/Schedule UX and permissions in a dedicated follow-up discussion.

### 3.4 Activity Tab (`tab === 'activity'`)
- Keep the Git log feed, author/folder filters, expandable diffs, and **Undo** button (safety net for rolling back bad model writes).

---

## 4. Model Naming & Date Rules for Vault Notes (`vault-tools.ts`, `vault-core.ts`, `overlays.ts`)

### 4.1 Real-World Issue Observed
Gemma4 wrote `interesting-facts.md` containing `"Discovery of 2026 ED 138..."` instead of naming the file after the topic (`2026-11-29-2026-ed138-dwarf-planet.md`) and did not consistently include an explicit date in the note text.

### 4.2 Exact Rules & Enforcement
1. **Where Dates Go:**
   - **Inside every note:** Every note must include an explicit date (`YYYY-MM-DD`, e.g., `Date: 2026-11-29` or `- [2026-11-29] ...`) inside the Markdown body in addition to frontmatter `created`/`updated`. Because FTS5 indexes the note **body** (`notes_fts`), this makes notes searchable by date (`vault_search("2026-11")`).
   - **In the filename:** Include `YYYY-MM-DD-` prefix **only for time-bound notes** (`journal/YYYY-MM-DD.md`, dated news/facts/events, and session distillations like `knowledge/2026-11-29-<topic>.md`). Keep **evergreen** notes (`memory/meeting-preferences.md`, `skills/deploy-checklist.md`, `projects/<slug>/STATUS.md`) **without** a date in the filename so models can reliably `append` to the same file across sessions instead of spawning duplicates.
2. **System Prompt Updates (`VAULT_SECTION_TEXTS` in `src/host/overlays.ts`):**
   - Add to **Gemma4** and **Qwen3.6**:
     - `"Name every new file after its specific topic in kebab-case (e.g. knowledge/2026-11-29-2026-ed138-dwarf-planet.md, never generic names like interesting-facts.md, facts.md, or notes.md)."`
     - `"Always include today's date (YYYY-MM-DD) inside the note body; put YYYY-MM-DD- in the filename only for journal, news, events, or dated summaries (not evergreen memory/ or STATUS.md)."`
3. **Tool Definition Update (`vault_write` in `src/host/vault-tools.ts`):**
   - Update `path` parameter description to state:
     `"Specific topic kebab-case path matching the content (e.g. 'knowledge/2026-11-29-2026-ed138-dwarf-planet.md' or 'memory/meeting-preferences.md'). Never use generic names like 'notes.md', 'facts.md', or 'interesting-facts.md'."`
   - Update `content` parameter description to remind: `"Markdown. For create, start with '# Title' and include the date (YYYY-MM-DD)."`
4. **Host Validation Safety Net (`src/host/vault-core.ts`):**
   - Reject generic basenames on `mode === 'create'` for non-user authors:
     - Blocklist (case-insensitive basename without `.md`): `notes`, `note`, `facts`, `fact`, `interesting-facts`, `fun-facts`, `info`, `information`, `misc`, `general`, `summary`, `update`, `untitled`, `temp`, `test`, `stuff`, `things`, `data`, `remember`, `memory`.
     - Error message returned to the model:
       `Generic filename "<path>" is not allowed. Name the file after its specific topic (e.g. "knowledge/2026-11-29-topic-slug.md") and include the date in the note.`
   - Add unit tests in `vault-core.test.ts` verifying generic filename rejection and descriptive filename acceptance.

---

## 5. Build & Verification Plan for `M2.1`

1. Implement Brain SVG icon (`BrainOutlineIcon`) + `tool.call.toolview` keyed registration for `vault_search`, `vault_read`, `vault_write`, `schedule`.
2. Update `src/constellation/index.ts` (remove `UnrealBloomPass`, remove orbit rings/force, shrink Core star, billboard crisp white `#FFFFFF` labels with dark outline, stronger 3D repulsion, `OrbitControls` `minDistance: 35` / `maxDistance: 360`, camera-locked skybox `dustPoints` + nebula).
3. Update `src/client/VaultSchedulePanel.tsx` & `src/client/styles.ts` (Constellation default full-bleed first tab with floating HUD; Notes & Memory read-only UI lockdown; leave Today tab untouched).
4. Update `src/host/vault-routes.ts` (block manual UI note writes/moves/deletes) and `src/host/vault-core.ts` / `vault-tools.ts` / `overlays.ts` (generic filename guard + topic/date prompt & tool rules).
5. Run `npm run typecheck`, `npm run build`, and `npm test` (keep all 53+ tests green + new tests for generic filename guard).
6. Visually verify in browser:
   - Brain icon in sidebar & chat `vault_write` / `vault_search` tool cards.
   - Constellation view opens full-size by default, labels are crisp white with zero glow, orbit lines are gone, zoom-out stops cleanly, and background stars fill 100% of the screen.

---

## 6. Future Features Addendum (Do NOT Build in M2.1 — Carry into M3)

Record the following in `docs/PHASE3_ROADMAP.md` under **M3 — GPU Yield Runner (`run_gpu_job`) + Visual Self-Check Loop**:
- **Build-Inspection / Screen-Capture Skill (`visual_check` / `record_rollout`):**
  - Allows the builder agent (`Qwen3.8` / `Qwen3.6`) to inspect its own web builds (headless Playwright screenshot capture) and physics/RL rollouts (2×3 contact-sheet PNG + `.mp4` video) via `read_image`.
  - **Chat Tool-Call Icon:** Register keyed entries in `tool.call.toolview` for the visual self-check / screen-capture tools using DSH's native **Eye icon** (`IconEyeOutlineRegular` from `@deepseek-ai/dsh-client-ui-primitives`, `size={14}`).

---

## 7. Post-Lock Protocol: Model Knowledge Exam (Interactive Live Verification)

Once the `M2.1` UI & vault rules are implemented and locked, run a structured **Knowledge Exam** across all 3 models (`Gemma4-26B-A4B`, `Qwen3.6-35B-A3B`, `Qwen3.8-27B`) using live chat sessions:

1. **Part 1 — Gemma4 (`No Workspace` mode):**
   - Ask what she knows about Shogun (name, timezone, hardware, communication preferences), what her vault folder map and rules are, and test her ability to search/save a corrected fact.
   - If anything is wrong or missing, provide the exact answer and instruct her to save it properly (verifying: Brain icon tool card, descriptive topic filename, date inside the note, no emojis, and immediate appearance as a glowing star in Constellation View).
2. **Part 2 — Qwen3.6 (`Planner`, workspace mode):**
   - Test knowledge of the project architecture, vault folders (`projects/<slug>/STATUS.md`, `skills/`, `knowledge/`), and `vault_write` rules (descriptive filenames + `[[wiki-links]]`).
   - Provide any missing architectural notes and have it update `STATUS.md` / `knowledge/` cleanly.
3. **Part 3 — Qwen3.8 (`Builder`, workspace mode):**
   - Verify Turn-1 auto-injected `STATUS.md` visibility, verify it knows it only has `vault_search` (read-only) and knows how to retrieve `skills/` or `knowledge/` notes by exact title without needing `vault_read`.
4. **Verify KV Cache Hit Rate (~99%) & Constellation Graph:**
   - Confirm Turns 2–5 maintain ~99% prefix cache hit across all 3 models and that newly created exam notes form linked stars in the 3D Constellation View with crisp readable white labels.
