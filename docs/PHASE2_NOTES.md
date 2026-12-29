# LLMs Harness — Phase 2 Running Notes & Verification Report

Running log of deviations, hardware benchmarks, live E2E verification evidence, and troubleshooting instructions for **Phase 2A + 2B**.

---

## 1. Deviations, Clarifications & User Additions

1. **`--no-mmap` → `--load-mode none` (D3):** `llama-server` build `12359` (`commit b1b770d90d`) removed `--no-mmap` in favor of `--load-mode [auto|none|mmap|mlock|mmap+mlock|dio]`. Mapped `tryMmap: false` → `--load-mode none`.
2. **Per-request reasoning budget JSON key (D3):** `llama-server` build `12359` accepts `reasoning_budget_tokens` (alias `thinking_budget_tokens`), paired with `chat_template_kwargs: { enable_thinking: true|false }` (and optional `reasoning_budget_message`). Verified live: zero model reload when switching Effort.
3. **Qwen3.8 `reasoning_effort` Jinja template guard (D2):** Qwen3.8's embedded chat template raises a Jinja exception if `reasoning_effort` is `"high"` (it accepts only `'xhigh'`, `'medium'`, `'low'`). The proxy translates `high` → `xhigh` for Qwen3.8 and strips `reasoning_effort` for Qwen3.6/Gemma4.
4. **Host ↔ Client Bridge mounted on BOTH `ctx.webServer` (`:3080/harness/*`) and proxy (`:1234/harness/*`) (D1.2):** DSH's `remote.*` namespaces are statically generated at compile time, so we use the §9 HTTP+SSE bridge. Mounting on `ctx.webServer` keeps the bridge live even when port 1234 is occupied (e.g. LM Studio), ensuring the port-1234 conflict banner and Retry button work reliably.
5. **Config schema v4 (`models.json` + `llms-harness:model-configs:v4`):** Seeded fresh from §5.2 tested defaults with real GGUF metadata (`maxLayers: 40 / 30 / 65`, `maxContextLength: 262144` for all three) and calibrated MoE/Dense memory estimators matching real `nvidia-smi` VRAM within ~0.4–1.0 GB.
6. **Worker RSS telemetry:** `EngineManager.getAllLlamaPids()` walks `/proc/<rootPid>/task/*/children` recursively so RAM telemetry tracks the spawned `llama-server` model worker process accurately (not just the thin router parent).
7. **User-requested additions (confirmed before build):**
   - **LM-Studio-style Unload button:** Compact eject (`⏏`) button positioned to the left of the Model Selector (between Mode selector and Model selector), visible when a model is loaded/loading, gated by a 2-step confirmation modal before unloading VRAM.
   - **Switch Dialog → "Start new chat" from Gemma (Option A):** Leaving a Gemma (`Lite`) chat to start a new chat with Qwen3.6 or Qwen3.8 automatically restores the user's last non-Gemma preferred mode (e.g. `Build`).
   - **Qwen3.8 `-t 8 -tb 10` performance sweep:** Tested and documented below.

---

## 2. Measured Hardware Benchmarks (M8 — RTX 5060 8GB + i5-14400F + 32GB DDR5)

All 3 models loaded directly from existing LM Studio GGUFs + BF16 mmprojs under `~/.lmstudio/models/lmstudio-community/` via standalone CUDA `llama-server` router (`127.0.0.1:8181`) behind proxy (`127.0.0.1:1234`).

| Model | Context | Load Time | 0K Decode | Turn-2 Cache Hit | ~42K Prefill | ~42K Decode | Needle Recall | Peak VRAM | Peak Worker RSS |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Qwen3.6-35B-A3B** (`Q4_K_M`, `--n-cpu-moe 36`) | 160K (`163840`) | `9.3s` | `45.53 t/s` | `338 / 360` | `374.3 t/s` | `41.24 t/s` | PASS | `5.56 GB` | `19.44 GB` |
| **Gemma4-26B-A4B** (`Q4_0`, `--n-cpu-moe 26`) | 160K (`163840`) | `5.8s` | `38.65 t/s` | `238 / 335` | `897.7 t/s` | `30.22 t/s` | PASS | `5.92 GB` | `14.40 GB` |
| **Qwen3.8-27B** (`Q4_K_M`, `-ngl 20 --no-kv-offload`) | 64K (`65536`) | `8.6s` | `4.60 t/s` | `325 / 347` | `181.6 t/s` | `2.87 t/s` | PASS | `5.96 GB` | `15.99 GB` |

### Qwen3.8-27B Thread Sweep (`-tb 10`, `-ngl 20 --no-kv-offload`)

We tested whether switching Qwen3.8-27B from `-t 12` to `-t 8 -tb 10` boosts decode into the 6–7+ t/s range on the i5-14400F (6 P-cores / 4 E-cores):

| Flags | 0K Decode Speed | Notes |
|---|---:|---|
| `-t 6 -tb 10` | `4.41 t/s` | 6 P-cores |
| **`-t 8 -tb 10`** *(default)* | **`4.44–4.60 t/s`** | **Best balance: matches top speed while leaving desktop responsive** |
| `-t 10 -tb 10` | `4.65 t/s` | All physical cores |
| `-t 12 -tb 10` | `4.67 t/s` | Minimal delta; competes with desktop threads |

**Finding:** Unlike MoE models (where only ~3–4B params are read per token), Qwen3.8-27B is a dense model with 45 of 65 layers (~10.8 GB of Q4_K_M weights) streamed from system DDR5 RAM on every single generated token. Decode speed is therefore **DDR5 memory-bandwidth bound (~4.5–4.7 t/s)** regardless of `-t 6..12`. Keeping `-t 8 -tb 10` matches full bandwidth while avoiding hyperthreading/OS contention and keeping the desktop responsive.

### Lifecycle & Reliability Checks (M8)

- **Cold start:** `127.0.0.1:3080`, `:1234`, `:8181` loopback-only; `479 MiB` desktop VRAM (0 model memory); `POST :1234/v1/chat/completions` returns `409` with `"No model loaded. Pick one from the model selector."`.
- **Abort propagation (E4.10):** Client disconnect aborts upstream `llama-server` generation; slot returns to idle in **`730 ms`** (`< 1s`).
- **Unload:** Returns router to `idle` and releases GPU VRAM back to baseline (`449 MiB`).
- **Crash supervision (E1):** `kill -9` on `llama-server` router recovered cleanly to `idle` in **`1794 ms`**.
- **Port-1234 conflict (E4.9):** Holding `127.0.0.1:1234` surfaces exact `"Port 1234 is in use (is LM Studio's server running?). Close it and click Retry."` on `:3080/harness/state`; releasing port 1234 and calling `POST /harness/retry-proxy` clears the error and binds `:1234` cleanly.
- **Clean shutdown (E1.6):** Stopping DSH terminates `llama-server` with **zero orphan processes** and baseline desktop VRAM.

---

## 3. Live Browser E2E Verification & Screenshots

Verified end-to-end against live DSH Web (`http://127.0.0.1:3080`) with **0 browser console errors** across all flows:

| Flow | Verification Evidence | Screenshot |
|---|---|---|
| **E8 No-Model Guard & Hero** | Pressing Enter with no model loaded shows guard cleanly above composer without overlap and preserves typed text (`Test prompt before load`). | [01-hero-no-model-guard.png](./phase2-screens/01-hero-no-model-guard.png) |
| **E7 Model Selector & Unload (`⏏`)** | Live `Ready` / `Not loaded` badges, left eject Unload button + 2-step confirmation modal, Effort slider (`Medium · 4K`), and **B4** Gemma auto-`Lite` + Qwen3.6 auto-restore back to `Build`. | [02-model-selector-unload.png](./phase2-screens/02-model-selector-unload.png) |
| **B6 Latest-Turn Retry & B6.4 Confirm** | Turn 1 (`PINEAPPLE`) Retry completely replaced Attempt 1 (`proxy.log` confirmed `has_att1=False`, `roles=['system','user',...]`, **`9782/9871` cached tokens**, `1.24s` vs `31.9s` cold) and persisted across `page.reload()`. Turn 2 (`BANANA`) Retry kept Turn 1 intact with **`9899/9903` cached tokens** (`143ms`). Turn 3 (`write /tmp/lh-retry-test.txt`) triggered `"Retry this turn?"` warning dialog. | [03-retry-mutating-confirm.png](./phase2-screens/03-retry-mutating-confirm.png) |
| **B5 Mid-Chat Switch Dialog (Option A)** | Mid-chat switch shows token count & re-read estimate; `Continue` preserved context (`MANGO-99`) while enforcing Gemma read-only policy (`droppedTools` dropped all 16 write/exec/spawn tools); `Start new chat with Qwen3.8` from Gemma opened a blank hero chat and restored `Build` mode. | [04-midchat-switch-dialog.png](./phase2-screens/04-midchat-switch-dialog.png) |
| **E6 Config Modal Sync & Reload** | Calibrated GPU/Total estimate + real measured `VRAM · RAM · load`; editing Gemma ctx to `131072` with `Remember settings` ON persisted and reloaded (`llama-server.log`: `n_ctx_slot = 131072`), then `Reset all to tested defaults` restored `163840`. | [05-config-modal.png](./phase2-screens/05-config-modal.png) |

---

## 4. How to Run & Troubleshoot

### Starting DSH Web
```bash
npx @deepseek-ai/dsh web
```
*(Or with `--no-open` to print the local `http://127.0.0.1:3080/?token=...` URL without opening a browser tab.)*

- Cold start keeps VRAM at 0 model usage until you pick a model in the bottom-right Model Selector.
- Click the eject (`⏏`) button to the left of the Model Selector (and confirm in the 2-step dialog) to unload the active model and free VRAM anytime.

### Rebuilding the Plugin After Edits
```bash
cd /home/wannuwat_s/Desktop/dsh_plugins
npm run typecheck && npm run build && npm test
```

### Runtime Files & Logs (`~/.dsh/llms-harness/`)
- **Model configs (single source of truth):** `~/.dsh/llms-harness/models.json`
- **Harness ports / debug settings:** `~/.dsh/llms-harness/harness.json` *(set `"debugBodies": true` temporarily if you need full proxied request JSON logged to `proxy.log`)*
- **Generated `llama-server` preset:** `~/.dsh/llms-harness/router-preset.ini` *(regenerated automatically from `models.json`; do not hand-edit)*
- **Logs (10 MB × 3 rotating):**
  - `~/.dsh/llms-harness/logs/llama-server.log`
  - `~/.dsh/llms-harness/logs/proxy.log`
  - `~/.dsh/llms-harness/logs/harness.log`

### Common Troubleshooting
1. **"Port 1234 is in use (is LM Studio's server running?). Close it and click Retry."**
   - Quit LM Studio's local server (or whatever holds `127.0.0.1:1234`; check with `ss -ltnp | grep 1234`), then click **Retry** inside the Model Selector dropdown (or `curl -X POST http://127.0.0.1:3080/harness/retry-proxy`).
2. **Checking live engine state or restarting router manually:**
   - Check state: `curl -s http://127.0.0.1:3080/harness/state | jq .`
   - Restart router: `curl -s -X POST http://127.0.0.1:3080/harness/retry-engine`
   - Force unload: `curl -s -X POST http://127.0.0.1:3080/harness/unload`
3. **Verifying zero stray processes / clean GPU VRAM:**
   ```bash
   pgrep -af llama-server || echo "Clean"
   nvidia-smi --query-compute-apps=pid,process_name,used_memory --format=csv
   ```
4. **Restoring original DSH profile patch (if ever needed):**
   - Pre-Phase-2 backup is preserved at `~/.dsh/profiles/web/cordis.patch.yml.bak-phase2`.
