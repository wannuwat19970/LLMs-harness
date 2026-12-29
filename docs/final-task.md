A. Local AI, Fine-Tuning & ML Engineering (9)
Atlas/QLoRA-FineTuning-8GB.md — Unsloth / PEFT / TRL recipes that actually fit in 8 GB VRAM on sm_120 (rank, target modules, packing, gradient checkpointing).
Atlas/GGUF-Quantization-And-Imatrix.md — Differences between Q4_K_M, UD-IQ4_XS, IQ3_XXS, QAT, and when imatrix quants beat standard k-quants.
Atlas/Prompt-Engineering-Local-MoE.md — Practical prompting differences between Qwen4 (qwen4exp), Gemma4 (gemma4), and Qwen3.8 (qwen35) — reasoning budgets, tool-calling discipline, avoiding loops.
Atlas/Local-RAG-And-Embeddings-Guide.md — Hybrid FTS5 + BM25 + dense vector embeddings (e.g., bge-m3 / nomic-embed on CPU) without stealing GPU VRAM from LLMs.
Atlas/PyTorch-Compile-And-Triton-Blackwell.md — torch.compile modes (reduce-overhead, max-autotune), inductor cache locations, and Triton sm_120 kernel gotchas.
Atlas/RL-Training-On-Single-GPU.md — PPO / SAC / vectorized env setups (Gymnasium / MuJoCo / Isaac / JAX-vs-PyTorch) tuned for i5-14400F + 8 GB RTX 5060.
Atlas/Audio-And-Speech-Local-Stack.md — Fast local Whisper (faster-whisper / whisper.cpp) and local TTS (Kokoro / Piper) recipes that fit alongside or on CPU.
Atlas/Image-And-Video-Gen-8GB.md — ComfyUI / Diffusers GGUF/FP8/NF4 offloading patterns for running modern diffusion models cleanly in 8 GB VRAM.
Atlas/Eval-And-Benchmarking-Harness.md — Repeatable micro-benchmarks for testing new GGUF drops (prefill/decode t/s, needle-in-haystack, tool-call accuracy, VRAM peak).
B. Game Dev, 3D Graphics & Simulations (7)
Atlas/ThreeJS-WebGPU-And-GLSL-Patterns.md — Custom ShaderMaterial, post-processing bloom without overexposure, InstancedMesh, and WebGL2 → WebGPU migration pitfalls.
Atlas/Deterministic-Simulation-Loops.md — Fixed-timestep physics accumulators, seeded PRNGs (Mulberry32 / PCG), replay determinism, and headless rollout testing.
Atlas/Blender-To-Web-Asset-Pipeline.md — Exporting clean .glb + Draco/KTX2 compression, normal map conventions, and draw-call budgets for smooth browser 3D.
Atlas/RTS-And-AI-Pathfinding-Patterns.md — Flow fields, A* grids, spatial hashing, steering behaviors, and ECS patterns (great if you build games like RED-alert / game).
Atlas/Canvas2D-And-Data-Viz-Perf.md — High-DPI scaling, offscreen sprite caching, quadtree hit-testing, and 60fps interaction patterns for custom 2D canvases.
Atlas/Physics-And-Numerical-Stability.md — Symplectic/RK4 integrators, floating-point precision traps, unit scaling, and sanity-check invariants for custom sims.
Projects/red-alert/STATUS.md (and Projects/game/STATUS.md) — Living project status hubs for your other active workspaces so Turn 1 auto-orients there too.
C. CachyOS, Linux & Hardware Operations (6)
Atlas/Arch-CachyOS-Recovery-And-Maintenance.md — Safe pacman -Syu, Btrfs/Snapper rollback commands, cleaning /var/cache/pacman/pkg, and fixing broken NVIDIA/DKMS updates.
Atlas/Laptop-Thermals-Power-And-Fan-Tuning.md — NVIDIA power limits (nvidia-smi -pl), KDE PowerDevil profiles, thermal throttling checks during overnight GPU jobs.
Atlas/Systemd-User-Services-And-Timers.md — Creating, inspecting, and debugging systemctl --user daemons/timers and journalctl --user logs.
Atlas/Docker-Podman-And-Local-SearXNG.md — Rootless Podman/Docker setup on Arch/CachyOS + spinning up a zero-throttle local SearXNG container for SEARXNG_URL.
Atlas/Backup-And-Dotfiles-Strategy.md — Automated backups for ~/.dsh/vault, ~/.dsh/llms-harness, SSH keys, and CachyOS configs (rsync / restic / private git).
Atlas/Wayland-Screen-Capture-And-Audio.md — wl-copy/wl-paste, PipeWire/WirePlumber, OBS/FFmpeg VAAPI/NVENC encoding flags on KDE Plasma Wayland.
D. Software Engineering, Tooling & Architecture (7)
Atlas/Git-Workflow-And-Recovery.md — Interactive rebase, git bisect, reflog recovery, worktrees, and clean commit conventions for solo + AI-assisted repos.
Atlas/TypeScript-Monorepo-And-Esbuild.md — Clean esbuild bundling, strict tsconfig setups, CJS/ESM dual targets, and fast node --test suites.
Atlas/SQLite-FTS5-And-WAL-Patterns.md — WAL mode, busy timeouts, FTS5 BM25 weighting, trigram indexing, migrations, and corruption-safe backups.
Atlas/Flutter-And-Android-Local-Setup.md — Since Flutter + Android SDK are already installed on your machine: emulator GPU acceleration, adb, Gradle cache hygiene, release builds.
Atlas/Local-API-Security-And-Sandboxing.md — Loopback-only binding (127.0.0.1), token auth, path-traversal prevention, safe secret handling (.env / keyring), prompt-injection hygiene.
Atlas/CSS-Design-System-Obsidian-Kit.md — Reusable Obsidian dark tokens, fluid typography, @property smooth theme transitions, focus accessibility, and CSS layout tricks.
Atlas/Performance-Profiling-Cheatsheet.md — py-spy, torch.profiler, Chrome DevTools heap/FPS traces, Node --cpu-prof, and Linux htop/iotop/perf.
E. Daily Assistant, Productivity & Personal Knowledge (6)
Atlas/Decision-Frameworks.md — Your personal engineering & life tradeoffs (e.g., speed vs polish, local-first vs cloud, when to refactor vs ship) so Gemma4 & Qwen4 align automatically.
Atlas/Knowledge-Synthesis-Templates.md — Standard output templates for Gemma4 (Hardware Comparison Matrix, Research Paper TL;DR, Bug Post-Mortem, Weekly Review).
Atlas/Weekly-Review-And-Vault-Hygiene.md — Sunday checklist for pruning stale Notes/, promoting mature notes into Atlas/, and distilling long chats.
Atlas/Discord-Remote-Playbook.md — Exact workflows for using #gemma-chat, #live-session, #completed, and #announcements smoothly while away from the PC.
Atlas/Reading-And-Paper-Notes-Index.md — Living index of AI/systems/graphics papers and articles you've explored, linked to atomic takeaways in Notes/.
Notes/current-priorities-and-roadmap.md — Short rolling snapshot of what you're actively building this month so both models keep suggestions grounded in your current focus.
