/**
 * Runtime CSS injection & dynamic Purple (Qwen) / Blue (Gemma) theme tokens.
 *
 * Matches DSH's exact surfaces (--dsw-specific-menu, --dsw-alias-bg-l1),
 * radii (--dsw-radius-sm/md/lg), borders (--dsw-alias-border-l1), and fonts,
 * while dynamically shifting ALL app highlights to:
 * - Purple when Qwen (or default) is active
 * - Blue when Gemma is active
 */
import { activeThemeStore } from './model-config-store.ts'

const STYLE_ID = 'llms-harness-ui/styles.css'

const CSS_TEXT = `
/* ── Registered Animatable Color Properties for Smooth 0.5s Theme Swapping ── */
@property --lh-accent { syntax: '<color>'; inherits: true; initial-value: #8b5cf6; }
@property --lh-accent-strong { syntax: '<color>'; inherits: true; initial-value: #7c3aed; }
@property --lh-accent-soft { syntax: '<color>'; inherits: true; initial-value: #a78bfa; }
@property --lh-accent-pale { syntax: '<color>'; inherits: true; initial-value: #ddd6fe; }
@property --lh-accent-tint { syntax: '<color>'; inherits: true; initial-value: rgba(139, 92, 246, 0.14); }
@property --lh-accent-border { syntax: '<color>'; inherits: true; initial-value: rgba(167, 139, 250, 0.34); }
@property --lh-eff-start { syntax: '<color>'; inherits: true; initial-value: #6d28d9; }
@property --lh-eff-mid { syntax: '<color>'; inherits: true; initial-value: #8b5cf6; }
@property --lh-eff-end { syntax: '<color>'; inherits: true; initial-value: #c084fc; }
@property --dsw-static-deepseek-400 { syntax: '<color>'; inherits: true; initial-value: rgb(167, 139, 250); }
@property --dsw-static-deepseek-450 { syntax: '<color>'; inherits: true; initial-value: rgb(147, 112, 248); }
@property --dsw-static-deepseek-500 { syntax: '<color>'; inherits: true; initial-value: rgb(139, 92, 246); }
@property --dsw-static-deepseek-600 { syntax: '<color>'; inherits: true; initial-value: rgb(124, 58, 237); }
@property --dsw-static-blue-400 { syntax: '<color>'; inherits: true; initial-value: rgb(167, 139, 250); }
@property --dsw-static-blue-450 { syntax: '<color>'; inherits: true; initial-value: rgb(147, 112, 248); }
@property --dsw-static-blue-500 { syntax: '<color>'; inherits: true; initial-value: rgb(139, 92, 246); }
@property --dsw-static-blue-600 { syntax: '<color>'; inherits: true; initial-value: rgb(124, 58, 237); }
@property --dsw-alias-state-business-primary { syntax: '<color>'; inherits: true; initial-value: #8b5cf6; }
@property --dsw-alias-link { syntax: '<color>'; inherits: true; initial-value: #a78bfa; }
@property --dsw-alias-trajectory-accent { syntax: '<color>'; inherits: true; initial-value: #8b5cf6; }
@property --dsw-focus-ring-color { syntax: '<color>'; inherits: true; initial-value: #8b5cf6; }

html[data-lh-theme],
html[data-lh-theme] body,
html[data-lh-theme] body[data-ds-dark-theme] {
  --lh-effort-gradient: linear-gradient(90deg, var(--lh-eff-start) 0%, var(--lh-eff-mid) 52%, var(--lh-eff-end) 100%);
  transition:
    --lh-accent 0.5s ease,
    --lh-accent-strong 0.5s ease,
    --lh-accent-soft 0.5s ease,
    --lh-accent-pale 0.5s ease,
    --lh-accent-tint 0.5s ease,
    --lh-accent-border 0.5s ease,
    --lh-eff-start 0.5s ease,
    --lh-eff-mid 0.5s ease,
    --lh-eff-end 0.5s ease,
    --dsw-static-deepseek-400 0.5s ease,
    --dsw-static-deepseek-450 0.5s ease,
    --dsw-static-deepseek-500 0.5s ease,
    --dsw-static-deepseek-600 0.5s ease,
    --dsw-static-blue-400 0.5s ease,
    --dsw-static-blue-450 0.5s ease,
    --dsw-static-blue-500 0.5s ease,
    --dsw-static-blue-600 0.5s ease,
    --dsw-alias-state-business-primary 0.5s ease,
    --dsw-alias-link 0.5s ease,
    --dsw-alias-trajectory-accent 0.5s ease,
    --dsw-focus-ring-color 0.5s ease;
}

/* ── Dynamic App-Wide Accent Theme (Purple for Qwen, Blue for Gemma) ────── */
html[data-lh-theme="purple"],
html[data-lh-theme="purple"] body,
html[data-lh-theme="purple"] body[data-ds-dark-theme] {
  --lh-accent: #8b5cf6;
  --lh-accent-strong: #7c3aed;
  --lh-accent-soft: #a78bfa;
  --lh-accent-pale: #ddd6fe;
  --lh-accent-tint: rgba(139, 92, 246, 0.14);
  --lh-accent-border: rgba(167, 139, 250, 0.34);
  --lh-eff-start: #6d28d9;
  --lh-eff-mid: #8b5cf6;
  --lh-eff-end: #c084fc;

  --dsw-static-deepseek-50: rgb(245, 243, 255);
  --dsw-static-deepseek-100: rgb(237, 233, 254);
  --dsw-static-deepseek-200: rgb(221, 214, 254);
  --dsw-static-deepseek-300: rgb(196, 181, 253);
  --dsw-static-deepseek-400: rgb(167, 139, 250);
  --dsw-static-deepseek-450: rgb(147, 112, 248);
  --dsw-static-deepseek-500: rgb(139, 92, 246);
  --dsw-static-deepseek-600: rgb(124, 58, 237);
  --dsw-static-deepseek-800: rgb(76, 48, 128);
  --dsw-static-deepseek-900: rgb(52, 36, 84);

  --dsw-static-blue-100: rgb(237, 233, 254);
  --dsw-static-blue-300: rgb(196, 181, 253);
  --dsw-static-blue-400: rgb(167, 139, 250);
  --dsw-static-blue-450: rgb(147, 112, 248);
  --dsw-static-blue-500: rgb(139, 92, 246);
  --dsw-static-blue-600: rgb(124, 58, 237);

  --dsw-alias-state-business-primary: #8b5cf6;
  --dsw-alias-link: #a78bfa;
  --dsw-alias-trajectory-accent: #8b5cf6;
  --dsw-focus-ring-color: #8b5cf6;
}

html[data-lh-theme="blue"],
html[data-lh-theme="blue"] body,
html[data-lh-theme="blue"] body[data-ds-dark-theme] {
  --lh-accent: #3b82f6;
  --lh-accent-strong: #2563eb;
  --lh-accent-soft: #60a5fa;
  --lh-accent-pale: #bae6fd;
  --lh-accent-tint: rgba(59, 130, 246, 0.14);
  --lh-accent-border: rgba(96, 165, 250, 0.34);
  --lh-eff-start: #2563eb;
  --lh-eff-mid: #3b82f6;
  --lh-eff-end: #7cc4ff;

  --dsw-static-deepseek-50: rgb(239, 246, 255);
  --dsw-static-deepseek-100: rgb(219, 234, 254);
  --dsw-static-deepseek-200: rgb(191, 219, 254);
  --dsw-static-deepseek-300: rgb(147, 197, 253);
  --dsw-static-deepseek-400: rgb(96, 165, 250);
  --dsw-static-deepseek-450: rgb(77, 147, 248);
  --dsw-static-deepseek-500: rgb(59, 130, 246);
  --dsw-static-deepseek-600: rgb(37, 99, 235);
  --dsw-static-deepseek-800: rgb(30, 64, 175);
  --dsw-static-deepseek-900: rgb(30, 58, 138);

  --dsw-static-blue-100: rgb(219, 234, 254);
  --dsw-static-blue-300: rgb(147, 197, 253);
  --dsw-static-blue-400: rgb(96, 165, 250);
  --dsw-static-blue-450: rgb(77, 147, 248);
  --dsw-static-blue-500: rgb(59, 130, 246);
  --dsw-static-blue-600: rgb(37, 99, 235);

  --dsw-alias-state-business-primary: #3b82f6;
  --dsw-alias-link: #60a5fa;
  --dsw-alias-trajectory-accent: #3b82f6;
  --dsw-focus-ring-color: #3b82f6;
}

/* ── Deeper Obsidian / Black Surface Theme (backgrounds only, highlights untouched) ── */
body[data-ds-dark-theme],
html[data-lh-theme] body[data-ds-dark-theme],
body:not([data-ds-light-theme]) {
  --dsw-static-neutral-bluish-950: rgb(6, 6, 8) !important;
  --dsw-static-neutral-bluish-900: rgb(4, 4, 6) !important;
  --dsw-static-neutral-bluish-875: rgb(11, 11, 15) !important;
  --dsw-static-neutral-bluish-850: rgb(15, 15, 20) !important;
  --dsw-static-neutral-bluish-800: rgb(22, 22, 29) !important;
  --dsw-static-neutral-bluish-750: rgb(30, 30, 39) !important;

  --dsw-alias-bg-base: #060608 !important;
  --dsw-alias-bg-document-preview: #060608 !important;
  --dsw-specific-sidebar-fill: #030305 !important;
  --dsw-alias-bg-layer-1: #0b0b0f !important;
  --dsw-alias-bg-layer-2: #0f0f14 !important;
  --dsw-alias-bg-layer-3: #16161d !important;
  --dsw-alias-bg-l1: #0b0b0f !important;
  --dsw-alias-bg-l2: #0f0f14 !important;
  --dsw-alias-bg-module-platform: #121218 !important;
  --dsw-specific-input-major: #0f0f14 !important;
  --dsw-specific-bubble: #101016 !important;
  --dsw-specific-selector: #15151c !important;
  --dsw-specific-sidebar-nav-item-active-accent: #13131a !important;
  --dsw-specific-sidebar-nav-item-active: #171720 !important;
  --dsw-menu-surface-fill: rgba(12, 12, 17, 0.98) !important;
  --dsw-alias-menu-group-header-fill: rgba(12, 12, 17, 0.99) !important;
  --dsw-specific-menu: rgba(12, 12, 17, 0.98) !important;
  --dsw-alias-card-fill: #0d0d12 !important;
  --dsw-alias-card-fill-hover: #13131a !important;
  --dsw-alias-markdown-code-block: #09090c !important;
  --dsw-alias-markdown-code-block-banner: #0d0d12 !important;
}

/* ── Static Bottom-Arc Gradient on New Session Page (0.5s Purple <-> Blue Fade) ── */
[data-conversation-content]:has(.lh-hero-lockup) {
  position: relative;
  overflow: hidden;
  isolation: isolate;
}

[data-conversation-content]:has(.lh-hero-lockup) > * {
  position: relative;
  z-index: 1;
}

[data-conversation-content]:has(.lh-hero-lockup)::before,
[data-conversation-content]:has(.lh-hero-lockup)::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  transition: opacity 0.5s ease;
}

/* Purple (Qwen) static bottom-bowl gradient */
[data-conversation-content]:has(.lh-hero-lockup)::before {
  opacity: 1;
  background:
    radial-gradient(ellipse 68% 58% at 0% 102%, rgba(124, 58, 237, 0.36) 0%, rgba(109, 40, 217, 0.14) 45%, transparent 74%),
    radial-gradient(ellipse 68% 58% at 100% 102%, rgba(124, 58, 237, 0.36) 0%, rgba(109, 40, 217, 0.14) 45%, transparent 74%),
    linear-gradient(to top, rgba(98, 90, 230, 0.24) 0%, rgba(124, 58, 237, 0.08) 12%, transparent 28%);
}

/* Blue (Gemma) static bottom-bowl gradient */
[data-conversation-content]:has(.lh-hero-lockup)::after {
  opacity: 0;
  background:
    radial-gradient(ellipse 68% 58% at 0% 102%, rgba(37, 99, 235, 0.36) 0%, rgba(29, 78, 216, 0.14) 45%, transparent 74%),
    radial-gradient(ellipse 68% 58% at 100% 102%, rgba(37, 99, 235, 0.36) 0%, rgba(29, 78, 216, 0.14) 45%, transparent 74%),
    linear-gradient(to top, rgba(37, 99, 235, 0.24) 0%, rgba(59, 130, 246, 0.08) 12%, transparent 28%);
}

html[data-lh-theme="blue"] [data-conversation-content]:has(.lh-hero-lockup)::before {
  opacity: 0;
}

html[data-lh-theme="blue"] [data-conversation-content]:has(.lh-hero-lockup)::after {
  opacity: 1;
}

/* ── Typography helpers ─────────────────────────────────────────────────── */
.lh-mono {
  font-family: var(--ds-font-family-code, 'JetBrains Mono', 'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace);
  font-variant-numeric: tabular-nums;
}

.lh-muted {
  color: var(--dsw-alias-label-tertiary);
}

/* ── Exact LLMs Harness SVG Banner (Hero & Sidebar) ─────────────────────── */
.lh-brand-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.lh-brand-icon-stack {
  position: relative;
  display: inline-flex;
  width: 30px;
  height: 30px;
}

.lh-brand-icon-layer {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
}

.lh-brand-icon-overlay {
  position: absolute;
  inset: 0;
}

.lh-harness-logo-stack {
  position: relative;
  display: inline-block;
  line-height: 0;
}

.lh-harness-svg-overlay {
  position: absolute;
  inset: 0;
}

.lh-theme-fade-layer {
  transition: opacity 0.5s ease !important;
}

.lh-harness-svg-hero {
  display: block;
  width: clamp(460px, 64vw, 680px);
  max-width: 94vw;
  height: auto;
  user-select: none;
  pointer-events: none;
}

.lh-harness-svg-sidebar {
  display: block;
  height: 27px;
  width: auto;
  max-width: 176px;
  user-select: none;
  pointer-events: none;
}

/* Unclamp DSH's 24px sidebar header brand height so the 30px icon + 27px wordmark fit cleanly */
[class*="brandIdentity"]:has(.lh-brand-mark),
[class*="brandName"]:has(.lh-harness-svg-sidebar) {
  height: 34px !important;
  gap: 7px !important;
}

.lh-hero-lockup {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  animation: none !important;
  transform: none !important;
}

/* Disable DSH's default whale hover-tilt animation on the hero & sidebar brand */
[class*="fishHitbox"],
[class*="fishHitbox"]:hover,
[class*="fishHitbox"] *,
[class*="fishHitbox"]:hover *,
.lh-hero-lockup,
.lh-hero-lockup:hover,
.lh-brand-mark,
.lh-brand-mark:hover {
  animation: none !important;
  transform: none !important;
}

/* Hide the generic fallback headline + "Preview" chip next to our SVG banner */
[class*="headline"]:has(.lh-hero-lockup) > [class*="titleGroup"],
:has(> .lh-hero-lockup) + span {
  display: none;
}

/* Hide old top-row Mode selector next to workspace chip */
[data-slot="conversation.hero.agentPreset"] {
  display: none !important;
}

/* ── Bottom-Right Composer Cluster: Mode Selector + Model Selector ───────── */
.lh-composer-right-cluster {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.lh-mode-root {
  position: relative;
  min-width: 0;
  display: inline-flex;
}

.lh-mode-trigger {
  anchor-name: var(--lh-mode-anchor);
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  height: 28px;
  padding: 0 6px 0 7px;
  border: none;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font-family: inherit;
  font-size: 13px;
  line-height: 20px;
  font-weight: 400;
  cursor: pointer;
  outline: none;
  transition: background 120ms ease, color 120ms ease;
}

.lh-mode-trigger:hover:not(:disabled),
.lh-mode-trigger[aria-expanded='true'] {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}

.lh-mode-icon {
  flex: 0 0 auto;
  color: currentColor;
}

.lh-mode-trigger-name {
  white-space: nowrap;
}

.lh-mode-menu {
  box-sizing: border-box;
  position: fixed;
  position-anchor: var(--lh-mode-anchor);
  top: max(12px, var(--dsh-frame-overlay-top, 12px));
  left: 12px;
  right: anchor(right);
  bottom: calc(anchor(top) + 8px);
  align-self: safe end;
  justify-self: safe end;
  margin: 0;
  z-index: 1150;
  display: flex;
  flex-direction: column;
  width: min(286px, calc(100vw - 24px));
  padding: 5px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(255, 255, 255, 0.08));
  --dsw-elevation-stroke-color: var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-lg, 12px);
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-2, #0f0f14));
  backdrop-filter: blur(18px);
  box-shadow: var(--dsw-elevation-prominent, 0 18px 44px rgba(0, 0, 0, 0.65));
  overflow: hidden;
}

.lh-mode-menu.lh-menu-below {
  top: calc(anchor(bottom) + 14px);
  bottom: 12px;
  align-self: safe start;
}

.lh-mode-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.lh-mode-item {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  padding: 8px 10px;
  border: none;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-primary);
  text-align: left;
  font-family: inherit;
  cursor: pointer;
  transition: background 100ms ease;
}

.lh-mode-item:hover,
.lh-mode-item-selected {
  background: var(--dsw-alias-interactive-bg-hover);
}

.lh-mode-item-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.lh-mode-item-name {
  font-size: 13px;
  font-weight: 600;
  line-height: 18px;
  color: var(--dsw-alias-label-primary);
}

.lh-mode-item-desc {
  font-size: 11.5px;
  line-height: 15px;
  color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary));
  white-space: normal;
}

.lh-mode-item-check {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-top: 2px;
  color: var(--lh-accent-soft);
}

/* ── Compact Pixelated Model Selector (matching DSH MenuSurface) ─────────── */
.lh-model-root {
  position: relative;
  min-width: 0;
  display: inline-flex;
}

.lh-model-trigger {
  anchor-name: var(--lh-model-anchor);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  max-width: 350px;
  height: 28px;
  padding: 0 6px 0 7px;
  border: none;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font-family: inherit;
  font-size: 13px;
  line-height: 20px;
  font-weight: 400;
  cursor: pointer;
  outline: none;
  transition: background 120ms ease, color 120ms ease;
}

.lh-model-trigger:hover:not(:disabled),
.lh-model-trigger[aria-expanded='true'] {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}

.lh-model-trigger:disabled {
  opacity: 0.55;
  cursor: default;
}

.lh-model-pixel-icon {
  flex: 0 0 auto;
}

.lh-model-trigger-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lh-model-trigger-effort {
  flex-shrink: 1000;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary));
  font-size: 12px;
}

.lh-model-chevron {
  flex: 0 0 auto;
  color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary));
  transition: transform 120ms ease;
}

.lh-model-chevron-open {
  transform: rotate(180deg);
}

.lh-model-menu {
  box-sizing: border-box;
  position: fixed;
  position-anchor: var(--lh-model-anchor);
  top: max(12px, var(--dsh-frame-overlay-top, 12px));
  left: 12px;
  right: anchor(right);
  bottom: calc(anchor(top) + 8px);
  align-self: safe end;
  justify-self: safe end;
  margin: 0;
  z-index: 1150;
  display: flex;
  flex-direction: column;
  width: min(364px, calc(100vw - 24px));
  max-height: min(410px, calc(100dvh - 96px));
  padding: 5px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(255, 255, 255, 0.08));
  --dsw-elevation-stroke-color: var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-lg, 12px);
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-2, #0f0f14));
  backdrop-filter: blur(18px);
  box-shadow: var(--dsw-elevation-prominent, 0 18px 44px rgba(0, 0, 0, 0.65));
  overflow: hidden;
}

.lh-model-menu.lh-menu-below {
  top: calc(anchor(bottom) + 14px);
  bottom: 12px;
  align-self: safe start;
}

.lh-model-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  overflow-y: auto;
  min-height: 0;
}

.lh-model-row {
  display: flex;
  align-items: center;
  gap: 2px;
  border-radius: var(--dsw-radius-sm, 8px);
  padding-right: 4px;
  transition: background 100ms ease;
}

.lh-model-row:hover {
  background: var(--dsw-alias-interactive-bg-hover);
}

.lh-model-row-selected {
  background: var(--dsw-alias-interactive-bg-hover);
}

.lh-model-row-main {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 6px 4px 6px 8px;
  border: none;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  border-radius: var(--dsw-radius-sm, 8px);
}

.lh-model-row-main:disabled {
  opacity: 0.6;
  cursor: default;
}

.lh-model-row-info {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.lh-model-row-name {
  font-size: 13px;
  line-height: 18px;
  font-weight: 400;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lh-model-row-selected .lh-model-row-name {
  font-weight: 500;
}

.lh-model-row-meta {
  font-size: 11px;
  line-height: 14px;
  color: var(--dsw-alias-label-tertiary);
}

/* Fixed 106px right track: [status text (Loaded / Unloaded)] + [optional Unload] + [Gear]
   Keeps the first letter of "Loaded" and "Unloaded" aligned at the exact same vertical line
   while keeping full 28x28 [Unload] and [Gear] buttons on the right! */
.lh-model-row-right {
  flex: 0 0 106px;
  width: 106px;
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  position: relative;
}

.lh-model-row-actions {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 2px;
  margin-left: auto;
}

.lh-model-gear-btn {
  flex: 0 0 auto;
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  cursor: pointer;
  transition: background 100ms ease, color 100ms ease;
}

.lh-model-gear-btn:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}

.lh-model-unload-btn:hover:not(:disabled) {
  color: #f87171;
}

/* ── Simple Gradient Pill Effort Slider (matching Screenshot 3) ─────────── */
.lh-effort-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 4px;
  padding: 8px 10px 8px;
  border-top: 1px solid var(--dsw-alias-border-l1);
}

.lh-effort-head {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--dsw-alias-label-secondary);
}

.lh-effort-title {
  font-size: 12px;
  font-weight: 500;
}

.lh-effort-arrow {
  color: var(--dsw-alias-label-tertiary);
}

.lh-effort-slider-wrap {
  position: relative;
  height: 22px;
  display: flex;
  align-items: center;
}

.lh-effort-track {
  position: relative;
  width: 100%;
  height: 18px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  overflow: visible;
}

.lh-effort-fill {
  position: absolute;
  top: 0;
  left: 0;
  bottom: 0;
  min-width: 18px;
  max-width: 100%;
  border-radius: 999px;
  background: var(--lh-effort-gradient);
  transition: width 120ms ease;
}

.lh-effort-dot {
  position: absolute;
  top: 50%;
  width: 4px;
  height: 4px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.35);
  transform: translate(-50%, -50%);
  pointer-events: none;
}

.lh-effort-dot-active {
  background: rgba(255, 255, 255, 0.72);
}

.lh-effort-thumb {
  position: absolute;
  top: 50%;
  width: 20px;
  height: 20px;
  border-radius: 999px;
  background: #ffffff;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);
  transform: translate(-50%, -50%);
  transition: left 120ms ease;
  pointer-events: none;
}

.lh-effort-range-input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: pointer;
}

.lh-model-status,
.lh-model-error {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--dsw-alias-label-tertiary);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.lh-model-error {
  color: #f87171;
}

/* ── Composer Dock companion pill (keeps existing built-in ContextMeter!) ─ */
.lh-dock-anchor {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: none;
}

.lh-dock-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 22px;
  padding: 0 7px;
  border: 1px solid transparent;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font-family: inherit;
  font-size: 12px;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: background 120ms ease, color 120ms ease;
}

.lh-dock-pill:hover,
.lh-dock-pill[aria-expanded='true'] {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}

.lh-dock-tone-active {
  color: var(--dsw-alias-label-primary);
}

.lh-dock-tone-warn {
  color: #f59e0b;
}

.lh-dock-tone-danger {
  color: #ef4444;
}

.lh-dock-tps {
  color: var(--dsw-alias-label-tertiary);
}

.lh-ring-normal { background: var(--lh-accent, #8b5cf6); }
.lh-ring-warn   { background: #f59e0b; }
.lh-ring-danger { background: #ef4444; }

.lh-dock-popover {
  position: fixed;
  z-index: 1160;
  width: min(264px, calc(100vw - 24px));
  padding: 12px;
  border-radius: var(--dsw-radius-lg, 12px);
  border: 0;
  --dsw-elevation-stroke-color: var(--dsw-alias-border-l1);
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-l2, #202126));
  backdrop-filter: var(--dsw-menu-backdrop-filter);
  box-shadow: var(--dsw-elevation-prominent);
  color: var(--dsw-alias-label-secondary);
  font-family: inherit;
  font-size: 12px;
  bottom: max(12px, calc(anchor(top) + 8px));
  left: max(12px, anchor(left));
  align-self: end;
  justify-self: start;
}

/* ── Sidebar Footer Task Timer (matches DSH Settings row 1:1) ───────────── */
.lh-sb-timer-wrap {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.lh-sb-timer-alert {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 4px 8px;
  border-radius: var(--dsw-radius-sm, 8px);
  border: 1px solid rgba(245, 158, 11, 0.45);
  background: rgba(245, 158, 11, 0.12);
  color: var(--dsw-alias-label-primary);
  font-size: 11px;
}

.lh-sb-timer-btn {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  height: 36px;
  padding: 0 10px;
  border: none;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font-family: inherit;
  font-size: 13px;
  line-height: 20px;
  font-weight: 400;
  cursor: pointer;
  transition: background 120ms ease, color 120ms ease;
}

.lh-sb-timer-btn:hover,
.lh-sb-timer-btn[aria-expanded='true'] {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}

.lh-sb-timer-collapsed {
  justify-content: center;
  padding: 0;
}

.lh-sb-timer-label {
  flex: 1 1 auto;
  text-align: left;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lh-sb-timer-popover {
  position: fixed;
  z-index: 1200;
  width: min(260px, calc(100vw - 24px));
  padding: 12px;
  border-radius: var(--dsw-radius-lg, 12px);
  border: 0;
  --dsw-elevation-stroke-color: var(--dsw-alias-border-l1);
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-l2, #202126));
  backdrop-filter: var(--dsw-menu-backdrop-filter);
  box-shadow: var(--dsw-elevation-prominent);
  color: var(--dsw-alias-label-secondary);
  font-family: inherit;
  font-size: 12px;
  left: max(12px, anchor(left));
  bottom: max(12px, calc(anchor(top) + 8px));
  align-self: end;
  justify-self: start;
}

.lh-pop-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}

.lh-pop-title {
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
}

.lh-pop-big {
  font-size: 14px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
  margin-bottom: 8px;
}

.lh-badge {
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 999px;
  font-weight: 600;
  text-transform: uppercase;
}

.lh-badge-live {
  background: var(--lh-accent-tint);
  color: var(--lh-accent-soft);
}

.lh-badge-idle {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-tertiary);
}

.lh-progress-bar {
  position: relative;
  height: 6px;
  border-radius: 999px;
  background: var(--dsw-alias-interactive-bg-hover);
  margin: 8px 0 10px;
}

.lh-progress-fill {
  height: 100%;
  border-radius: 999px;
  transition: width 150ms ease;
}

.lh-handoff-marker {
  position: absolute;
  top: -2px;
  bottom: -2px;
  width: 2px;
  background: #f59e0b;
  border-radius: 1px;
}

.lh-pop-section {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--dsw-alias-border-l1);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.lh-pop-kv {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.lh-pop-actions {
  margin-top: 10px;
  display: flex;
  gap: 6px;
  align-items: center;
}

.lh-pop-note {
  margin-top: 6px;
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary);
}

.lh-milestone-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.lh-milestone-tag {
  font-size: 10px;
  padding: 2px 6px;
  border-radius: var(--dsw-radius-xs, 4px);
  border: 1px solid var(--dsw-alias-border-l1);
  color: var(--dsw-alias-label-tertiary);
}

.lh-milestone-hit {
  border-color: var(--lh-accent-border);
  background: var(--lh-accent-tint);
  color: var(--lh-accent-pale, var(--dsw-alias-label-primary));
}

/* ── LM-Studio-Exact Model Config Pop-up Modal (DSH native surface) ─────── */
.lh-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1300;
  background: rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.lh-lm-modal {
  width: min(680px, 100%);
  max-height: min(90dvh, 780px);
  display: flex;
  flex-direction: column;
  border-radius: var(--dsw-radius-lg, 14px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1, #0b0b0f);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  box-shadow: var(--dsw-elevation-prominent, 0 24px 64px rgba(0, 0, 0, 0.65));
  overflow: hidden;
}

.lh-lm-modal[data-lh-modal-theme="purple"] {
  --lh-accent: #8b5cf6;
  --lh-accent-strong: #7c3aed;
  --lh-accent-soft: #a78bfa;
  --lh-accent-pale: #ddd6fe;
  --lh-accent-tint: rgba(139, 92, 246, 0.14);
  --lh-accent-border: rgba(167, 139, 250, 0.34);
}

.lh-lm-modal[data-lh-modal-theme="blue"] {
  --lh-accent: #3b82f6;
  --lh-accent-strong: #2563eb;
  --lh-accent-soft: #60a5fa;
  --lh-accent-pale: #bae6fd;
  --lh-accent-tint: rgba(59, 130, 246, 0.14);
  --lh-accent-border: rgba(96, 165, 250, 0.34);
}

.lh-lm-topbar {
  display: grid;
  grid-template-columns: 40px 1fr 40px;
  align-items: center;
  padding: 10px 14px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}

.lh-lm-back {
  width: 34px;
  height: 30px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--dsw-radius-sm, 8px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
  cursor: pointer;
}

.lh-lm-back:hover {
  border-color: var(--lh-accent-border);
  background: var(--lh-accent-tint);
}

.lh-lm-title-wrap {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-width: 0;
}

.lh-lm-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lh-lm-body {
  flex: 1 1 auto;
  overflow-y: auto;
  padding: 12px 16px 16px;
  display: flex;
  flex-direction: column;
  gap: 13px;
}

.lh-lm-membar {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border-radius: var(--dsw-radius-md, 10px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-interactive-bg-hover);
}

.lh-lm-membar-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.lh-lm-mem-left {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.lh-lm-mem-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
}

.lh-lm-mem-right {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}

.lh-lm-mem-pill {
  padding: 2px 8px;
  border-radius: var(--dsw-radius-sm, 6px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-2, rgba(0, 0, 0, 0.35));
  color: var(--dsw-alias-label-primary);
  font-weight: 500;
}

.lh-lm-mem-warn {
  border-color: rgba(245, 158, 11, 0.55);
  color: #fbbf24;
}

.lh-lm-section {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.lh-lm-field-heading {
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
}

.lh-lm-file-card {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 12px;
  border-radius: var(--dsw-radius-md, 10px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}

.lh-lm-file-card:hover {
  border-color: var(--lh-accent-border);
}

.lh-lm-file-name {
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lh-lm-chip {
  padding: 1px 6px;
  border-radius: var(--dsw-radius-xs, 4px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-l2, rgba(0, 0, 0, 0.22));
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
}

.lh-lm-gguf-badge {
  padding: 2px 7px;
  border-radius: var(--dsw-radius-xs, 5px);
  background: var(--lh-accent, #8b5cf6);
  color: #ffffff;
  font-size: 11px;
  font-weight: 700;
}

.lh-lm-tag {
  padding: 1px 7px;
  border-radius: 999px;
  border: 1px solid var(--dsw-alias-border-l1);
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
  line-height: 16px;
}

.lh-lm-block {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.lh-lm-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 28px;
}

.lh-lm-row-btn {
  width: 100%;
  padding: 0;
  border: none;
  background: transparent;
  color: inherit;
  font-family: inherit;
  cursor: pointer;
}

.lh-lm-label-wrap {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  flex-wrap: wrap;
}

.lh-lm-label {
  font-size: 13px;
  color: var(--dsw-alias-label-primary);
}

.lh-lm-subrow {
  font-size: 12px;
  color: var(--dsw-alias-label-tertiary);
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.lh-lm-ctrl {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.lh-lm-reset {
  width: 24px;
  height: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: var(--dsw-radius-xs, 5px);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  cursor: pointer;
}

.lh-lm-reset:hover {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}

.lh-lm-num {
  width: 88px;
  height: 28px;
  box-sizing: border-box;
  padding: 0 9px;
  border-radius: var(--dsw-radius-sm, 7px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  text-align: right;
  outline: none;
}

.lh-lm-num:focus,
.lh-lm-text-input:focus,
.lh-lm-select:focus {
  border-color: var(--lh-accent, #8b5cf6);
}

.lh-lm-text-input {
  width: 100%;
  box-sizing: border-box;
  padding: 7px 10px;
  border-radius: var(--dsw-radius-sm, 7px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 12px;
  outline: none;
}

.lh-lm-select {
  height: 28px;
  min-width: 96px;
  padding: 0 10px;
  border-radius: var(--dsw-radius-sm, 7px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 12px;
  outline: none;
  cursor: pointer;
}

.lh-lm-select:disabled {
  opacity: 0.45;
  cursor: default;
}

.lh-lm-auto {
  font-size: 13px;
  color: var(--dsw-alias-label-tertiary);
}

.lh-lm-chevron {
  display: inline-flex;
  align-items: center;
  color: var(--dsw-alias-label-tertiary);
}

.lh-lm-slider {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 6px;
  margin: 6px 0 3px;
  border-radius: 999px;
  background: linear-gradient(
    90deg,
    var(--lh-accent, #8b5cf6) 0%,
    var(--lh-accent-soft, #a78bfa) var(--lh-slider-pct, 50%),
    rgba(255, 255, 255, 0.12) var(--lh-slider-pct, 50%),
    rgba(255, 255, 255, 0.12) 100%
  );
  outline: none;
  cursor: pointer;
}

.lh-lm-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 14px;
  height: 14px;
  border-radius: 999px;
  background: var(--lh-accent, #8b5cf6);
  border: 2px solid #ffffff;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.45);
  cursor: pointer;
  transition: transform 120ms ease, background 120ms ease;
}

.lh-lm-slider::-webkit-slider-thumb:hover {
  transform: scale(1.08);
}

.lh-lm-slider::-moz-range-thumb {
  width: 14px;
  height: 14px;
  border-radius: 999px;
  background: var(--lh-accent, #8b5cf6);
  border: 2px solid #ffffff;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.45);
  cursor: pointer;
  transition: transform 120ms ease, background 120ms ease;
}

.lh-lm-slider-neutral::-webkit-slider-thumb {
  background: var(--dsw-alias-label-secondary, #a1a1aa);
}

.lh-lm-slider-neutral::-moz-range-thumb {
  background: var(--dsw-alias-label-secondary, #a1a1aa);
}

.lh-help-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--dsw-alias-label-tertiary);
  cursor: help;
  flex-shrink: 0;
}

.lh-checkbox {
  width: 15px;
  height: 15px;
  accent-color: var(--lh-accent, #8b5cf6);
  cursor: pointer;
  margin: 0;
}

.lh-switch {
  position: relative;
  width: 34px;
  height: 19px;
  padding: 0;
  border: none;
  border-radius: 999px;
  background: var(--dsw-alias-border-l3, rgba(140, 140, 150, 0.35));
  cursor: pointer;
  flex-shrink: 0;
  transition: background 140ms ease;
}

.lh-switch-on {
  background: var(--lh-accent, #8b5cf6);
}

.lh-switch-thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 15px;
  height: 15px;
  border-radius: 999px;
  background: #ffffff;
  transition: transform 140ms ease;
}

.lh-switch-on .lh-switch-thumb {
  transform: translateX(15px);
}

.lh-lm-advanced {
  margin-top: 4px;
  padding-top: 12px;
  border-top: 1px solid var(--dsw-alias-border-l1);
  display: flex;
  flex-direction: column;
  gap: 13px;
}

.lh-lm-kv-note {
  font-size: 11px;
  line-height: 1.45;
  color: var(--dsw-alias-label-tertiary);
}

.lh-lm-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 10px 16px;
  border-top: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1, #0f0f14));
}

.lh-lm-footer-left {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.lh-lm-remember {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  color: var(--dsw-alias-label-primary);
  cursor: pointer;
}

.lh-lm-slug {
  padding: 1px 6px;
  border-radius: var(--dsw-radius-xs, 4px);
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
}

.lh-lm-adv-toggle {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
}

.lh-lm-footer-right {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.lh-lm-btn-cancel {
  height: 34px;
  padding: 0 14px;
  border-radius: var(--dsw-radius-sm, 8px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 13px;
  cursor: pointer;
}

.lh-lm-btn-cancel:hover {
  border-color: var(--dsw-alias-label-tertiary);
}

.lh-lm-btn-load {
  height: 34px;
  padding: 0 14px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border-radius: var(--dsw-radius-sm, 8px);
  border: 1px solid var(--lh-accent, #8b5cf6);
  background: var(--lh-accent, #8b5cf6);
  color: #ffffff;
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
}

.lh-lm-btn-load:hover {
  background: var(--lh-accent-strong, #7c3aed);
}

.lh-lm-kbd {
  font-size: 11px;
  opacity: 0.85;
}

/* ── Shared Inputs / Chips / Buttons ────────────────────────────────────── */
.lh-input,
.lh-select,
.lh-textarea,
.lh-num-input {
  box-sizing: border-box;
  width: 100%;
  padding: 6px 9px;
  border-radius: var(--dsw-radius-sm, 8px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 12px;
  outline: none;
}

.lh-num-input {
  width: 68px;
  padding: 4px 6px;
}

.lh-input:focus,
.lh-select:focus,
.lh-textarea:focus,
.lh-num-input:focus {
  border-color: var(--lh-accent, #8b5cf6);
}

.lh-preset-row {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}

.lh-mini-chip {
  padding: 2px 7px;
  border-radius: var(--dsw-radius-xs, 5px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font-family: inherit;
  font-size: 11px;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
}

.lh-mini-chip:hover {
  background: var(--lh-accent-tint);
  border-color: var(--lh-accent-border);
  color: var(--dsw-alias-label-primary);
}

.lh-mini-chip-active {
  background: var(--lh-accent, #8b5cf6);
  border-color: var(--lh-accent, #8b5cf6);
  color: #ffffff;
  font-weight: 600;
}

.lh-save-notice {
  font-size: 11px;
  color: var(--lh-accent-soft, #a78bfa);
}

.lh-btn-primary,
.lh-btn-secondary,
.lh-btn-ghost {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: var(--dsw-radius-sm, 8px);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
}

.lh-btn-sm {
  padding: 4px 10px;
  font-size: 11px;
}

.lh-btn-primary {
  border: 1px solid var(--lh-accent, #8b5cf6);
  background: var(--lh-accent, #8b5cf6);
  color: #ffffff;
}

.lh-btn-primary:hover {
  background: var(--lh-accent-strong, #7c3aed);
}

.lh-btn-secondary {
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}

.lh-btn-secondary:hover {
  border-color: var(--lh-accent-border);
  background: var(--lh-accent-tint);
}

.lh-btn-ghost {
  border: 1px solid transparent;
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
}

.lh-btn-ghost:hover {
  color: var(--dsw-alias-label-primary);
}

.lh-chip-x {
  border: none;
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  cursor: pointer;
  font-size: 14px;
  line-height: 1;
  padding: 0 2px;
}

.lh-chip-x:hover {
  color: var(--dsw-alias-label-primary);
}

/* ── Vault, Schedule & Local Models Main Panel ──────────────────────────── */
.lh-panel-page {
  height: 100%;
  overflow-y: auto;
  padding: 24px;
  box-sizing: border-box;
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
}

.lh-panel-inner {
  max-width: 920px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.lh-panel-header {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.lh-panel-heading {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--dsw-alias-label-primary);
}

.lh-panel-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
}

.lh-panel-tabs {
  display: flex;
  gap: 4px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}

.lh-tab-btn {
  padding: 7px 12px;
  border: none;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  margin-bottom: -1px;
}

.lh-tab-btn:hover {
  color: var(--dsw-alias-label-primary);
}

.lh-tab-active {
  color: var(--dsw-alias-label-primary);
  border-bottom-color: var(--lh-accent, #8b5cf6);
}

.lh-card-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.lh-card {
  padding: 14px 16px;
  border-radius: var(--dsw-radius-lg, 12px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-interactive-bg-hover);
}

.lh-card-title {
  font-size: 13px;
  font-weight: 600;
}

.lh-card-head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}

.lh-inline-form {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.lh-inline-form > .lh-input:first-child {
  flex: 1 1 220px;
}

.lh-input-sm {
  width: 160px;
}

.lh-input-xs {
  width: 112px;
}

.lh-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.lh-list-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  border-radius: var(--dsw-radius-sm, 8px);
  border: 1px solid var(--dsw-alias-border-l1);
}

.lh-list-item-done .lh-list-title {
  text-decoration: line-through;
  color: var(--dsw-alias-label-tertiary);
}

.lh-list-check {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  cursor: pointer;
}

.lh-list-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  white-space: nowrap;
}

.lh-note-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 10px;
}

.lh-note-card {
  padding: 12px;
  border-radius: var(--dsw-radius-md, 10px);
  border: 1px solid var(--dsw-alias-border-l1);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.lh-note-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.lh-note-title {
  font-size: 13px;
  font-weight: 600;
}

.lh-note-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  white-space: nowrap;
  flex-shrink: 0;
}

.lh-note-body {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--dsw-alias-label-secondary);
}

.lh-empty-note {
  font-size: 12px;
  color: var(--dsw-alias-label-tertiary);
}

.lh-model-cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
  gap: 12px;
}

.lh-model-card {
  padding: 14px;
  border-radius: var(--dsw-radius-lg, 12px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-interactive-bg-hover);
  display: flex;
  flex-direction: column;
  gap: 10px;
  transition: border-color 120ms ease;
}

.lh-model-card:hover {
  border-color: var(--lh-accent-border);
}

.lh-model-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.lh-model-card-id {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.lh-model-card-name {
  font-size: 13px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lh-model-card-role {
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary);
}

.lh-model-specs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 10px;
  font-size: 11px;
  color: var(--dsw-alias-label-secondary);
}

.lh-model-tool-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

/* ── Phase 2: Unload Button, Live Model State Badges, Guard, Dialogs & Retry ─ */
.lh-unload-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: none;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  cursor: pointer;
  outline: none;
  transition: background 120ms ease, color 120ms ease;
}

.lh-unload-btn:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}

.lh-unload-btn:disabled {
  opacity: 0.45;
  cursor: default;
}

.lh-mode-item-disabled {
  opacity: 0.45;
  cursor: not-allowed !important;
}

.lh-mode-item-disabled:hover {
  background: transparent !important;
}

@keyframes lh-spin {
  to { transform: rotate(360deg); }
}

@keyframes lh-pill-pulse {
  0%, 100% {
    background: rgba(139, 92, 246, 0.08);
    box-shadow: inset 0 0 0 1px rgba(167, 139, 250, 0.22);
  }
  50% {
    background: var(--lh-accent-tint, rgba(139, 92, 246, 0.16));
    box-shadow: inset 0 0 0 1px var(--lh-accent-border, rgba(167, 139, 250, 0.42));
  }
}

.lh-model-trigger-loading {
  animation: lh-pill-pulse 1.8s ease-in-out infinite;
  color: var(--dsw-alias-label-primary);
}

.lh-state-spinner {
  display: inline-block;
  width: 10px;
  height: 10px;
  border: 1.5px solid rgba(255, 255, 255, 0.22);
  border-top-color: var(--lh-accent-soft, #a78bfa);
  border-radius: 999px;
  animation: lh-spin 0.8s linear infinite;
  flex: 0 0 auto;
}

.lh-trigger-spinner {
  width: 9px;
  height: 9px;
  border-width: 1.4px;
}

.lh-model-trigger-unloaded {
  color: var(--dsw-alias-label-tertiary);
}

.lh-state-badge {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: flex-start;
  padding: 0;
  border: none;
  background: transparent;
  font-family: inherit;
  font-size: 11px;
  line-height: 14px;
  font-weight: 400;
  white-space: nowrap;
  cursor: pointer;
}

.lh-state-lead-icon {
  position: absolute;
  right: calc(100% + 5px);
  top: 50%;
  transform: translateY(-50%);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.lh-state-text {
  text-align: left;
}

.lh-state-badge-idle {
  color: var(--dsw-alias-label-tertiary);
}

.lh-state-badge-ready {
  color: var(--lh-accent-soft, #a78bfa);
}

.lh-state-badge-loading {
  color: var(--lh-accent-pale, #ddd6fe);
}

.lh-state-badge-error {
  color: #f87171;
}

/* ── No-Model Guard Inline Banner (E8) ──────────────────────────────────── */
.lh-guard-banner {
  position: absolute;
  bottom: calc(100% + 8px);
  left: 0;
  right: 0;
  z-index: 30;
  margin: 0;
  padding: 8px 11px;
  border-radius: var(--dsw-radius-md, 10px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-specific-menu, #121218);
  backdrop-filter: var(--dsw-menu-backdrop-filter);
  box-shadow: var(--dsw-elevation-prominent);
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12.5px;
  line-height: 18px;
}

.lh-guard-warn {
  border-color: var(--lh-accent-border);
  background: var(--lh-accent-tint);
  color: var(--dsw-alias-label-primary);
}

.lh-guard-info {
  border-color: var(--lh-accent-border);
  background: rgba(139, 92, 246, 0.1);
  color: var(--dsw-alias-label-primary);
}

.lh-guard-error {
  border-color: rgba(248, 113, 113, 0.42);
  background: rgba(248, 113, 113, 0.1);
  color: #fecaca;
}

.lh-guard-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.lh-guard-icon {
  display: inline-flex;
  align-items: center;
  flex: 0 0 auto;
}

.lh-guard-text {
  flex: 1 1 auto;
  min-width: 0;
}

.lh-guard-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: 0 0 auto;
}

.lh-guard-details {
  padding-top: 4px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.lh-guard-err-line {
  font-size: 11px;
  color: #fca5a5;
}

.lh-log-pre {
  margin: 0;
  padding: 8px;
  max-height: 160px;
  overflow: auto;
  border-radius: var(--dsw-radius-sm, 8px);
  background: #050507;
  border: 1px solid var(--dsw-alias-border-l1);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 1.4;
  white-space: pre-wrap;
  word-break: break-all;
}

/* ── Config Modal Phase 2 Additions ─────────────────────────────────────── */
.lh-lm-measured-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding-top: 7px;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  font-size: 11.5px;
}

.lh-lm-measured-label {
  color: var(--dsw-alias-label-tertiary);
}

.lh-lm-measured-vals {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: var(--dsw-alias-label-secondary);
}

.lh-lm-measured-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.lh-lm-path-fields {
  margin-top: 6px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.lh-lm-warn-note {
  margin-top: 4px;
  font-size: 11px;
  color: #fbbf24;
}

.lh-row-disabled {
  opacity: 0.48;
  cursor: not-allowed;
}

.lh-ctrl-disabled {
  opacity: 0.55;
  cursor: not-allowed !important;
}

.lh-link-btn {
  border: none;
  background: transparent;
  padding: 0 2px;
  color: var(--lh-accent-soft, #a78bfa);
  font-family: inherit;
  font-size: 11.5px;
  text-decoration: underline;
  cursor: pointer;
}

.lh-link-btn:hover {
  color: var(--lh-accent-pale, #ddd6fe);
}

.lh-reset-confirm {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  color: var(--dsw-alias-label-primary);
}

.lh-lm-status-line {
  font-size: 11.5px;
  line-height: 1.4;
}

.lh-err-notice {
  color: #f87171;
  font-size: 11.5px;
}

.lh-lm-btn-load-warn {
  border-color: #f59e0b;
}

.lh-lm-warn-tag {
  font-size: 10px;
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(245, 158, 11, 0.25);
  color: #fde68a;
  font-weight: 600;
}

/* ── Compact Confirmation / Switch Dialogs (B5, Unload, B6.4) ───────────── */
.lh-dialog-card {
  width: min(460px, calc(100vw - 32px));
  padding: 18px 20px;
  border-radius: var(--dsw-radius-lg, 14px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-specific-menu, #121218);
  backdrop-filter: var(--dsw-menu-backdrop-filter);
  box-shadow: var(--dsw-elevation-prominent);
  color: var(--dsw-alias-label-primary);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.lh-dialog-head {
  display: flex;
  align-items: center;
  gap: 9px;
}

.lh-dialog-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
}

.lh-dialog-warn-icon {
  color: #fbbf24;
  flex: 0 0 auto;
}

.lh-dialog-danger-icon {
  color: #ef4444;
  flex: 0 0 auto;
}

.lh-dialog-body {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  color: var(--dsw-alias-label-secondary);
}

.lh-dialog-warn {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 8px 10px;
  border-radius: var(--dsw-radius-sm, 8px);
  background: rgba(248, 113, 113, 0.12);
  border: 1px solid rgba(248, 113, 113, 0.35);
  color: #fca5a5;
  font-size: 12.5px;
}

.lh-dialog-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 4px;
}

.lh-btn-primary:disabled,
.lh-btn-secondary:disabled,
.lh-btn-danger:disabled,
.lh-btn-ghost:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.lh-btn-danger {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: var(--dsw-radius-sm, 8px);
  border: 1px solid #ef4444;
  background: #dc2626;
  color: #ffffff;
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}

.lh-btn-danger:hover:not(:disabled) {
  background: #b91c1c;
}

.lh-retry-tool-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

/* ── Latest-Turn Retry Actions (B6) ─────────────────────────────────────── */
.lh-retry-icon-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 26px;
  padding: 0 7px;
  border: none;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
  transition: background 120ms ease, color 120ms ease;
}

.lh-retry-icon-btn:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}

.lh-retry-tail-wrap {
  display: flex;
  align-items: center;
  margin-top: 6px;
}

.lh-retry-tail-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: var(--dsw-radius-sm, 8px);
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
}

.lh-retry-tail-btn:hover:not(:disabled) {
  border-color: var(--lh-accent-border);
  background: var(--lh-accent-tint);
}

/* ── No Workspace (Casual Chat) composer cleanup ────────────────────────── */
:root[data-lh-casual="true"] [data-composer-card] [class*="modes"] {
  display: none !important;
}

/* ── Fixed centered chat reading column & comfortable typography (D14: ×1.375 scale) ── */
:root {
  --dsh-content-font-size: 21.3px;
  --dsh-content-font-delta: 7.3px;
  --dsh-content-font-size-secondary: 18.5px;
  --dsh-content-font-delta-secondary: 5.5px;
}

/* Keep bottom composer dock UI chrome (context meter pill) at standard chrome scale */
[data-composer-dock] {
  --dsh-content-font-size-secondary: 13.5px;
  --dsh-content-font-delta-secondary: 0.5px;
}

[class*="ConversationRoot"] [class*="body"],
[data-phase="active"] > div,
[data-phase="hero"] > div {
  --dsh-chat-user-width: min(calc(100% - 48px), 840px) !important;
  --dsh-chat-content-width: min(calc(100% - 48px), 840px) !important;
  --dsh-composer-card-max-width: min(calc(100% - 16px), 872px) !important;
}

[class*="widthHandle"] {
  display: none !important;
}

/* ── Phase 3 M2: Local Vault, Schedule, Distill & 3D Constellation View ──── */
.lh-missed-banner {
  border-color: rgba(239, 68, 68, 0.35) !important;
  background: rgba(239, 68, 68, 0.06) !important;
}

.lh-inline-check {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
  user-select: none;
}

.lh-notify-footer-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12.5px;
}

.lh-notes-split {
  display: grid;
  grid-template-columns: 280px minmax(0, 1fr);
  gap: 12px;
  align-items: start;
}

@media (max-width: 900px) {
  .lh-notes-split {
    grid-template-columns: 1fr;
  }
}

.lh-notes-sidebar {
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: 74vh;
  overflow-y: auto;
}

.lh-folder-tree {
  display: flex;
  flex-direction: column;
  gap: 3px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  padding-bottom: 8px;
}

.lh-folder-tree-btn {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 8px;
  border-radius: 7px;
  border: none;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font-size: 12.5px;
  cursor: pointer;
  text-align: left;
}

.lh-folder-tree-btn:hover {
  background: rgba(255, 255, 255, 0.05);
  color: var(--dsw-alias-label-primary);
}

.lh-folder-tree-active {
  background: var(--lh-accent-tint) !important;
  color: var(--dsw-alias-label-primary) !important;
  font-weight: 600;
}

.lh-folder-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-right: 6px;
  box-shadow: 0 0 6px currentColor;
}

.lh-notes-file-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.lh-note-list-row {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 7px 9px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: rgba(255, 255, 255, 0.02);
  color: var(--dsw-alias-label-primary);
  text-align: left;
  cursor: pointer;
}

.lh-note-list-row:hover {
  background: rgba(255, 255, 255, 0.05);
}

.lh-note-list-row-active {
  border-color: var(--lh-accent-border);
  background: var(--lh-accent-tint);
}

.lh-note-list-title {
  font-size: 13px;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lh-note-list-sub {
  display: flex;
  justify-content: space-between;
  font-size: 10.5px;
  color: var(--dsw-alias-label-tertiary);
}

.lh-notes-main {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 460px;
}

.lh-note-viewer-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  padding-bottom: 10px;
}

.lh-note-viewer-title {
  margin: 0 0 4px;
  font-size: 18px;
  font-weight: 600;
}

.lh-note-viewer-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 11.5px;
}

.lh-note-viewer-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.lh-vault-author-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.06);
  font-size: 11px;
}

.lh-trust-external-badge {
  padding: 2px 7px;
  border-radius: 6px;
  background: rgba(245, 158, 11, 0.16);
  border: 1px solid rgba(245, 158, 11, 0.35);
  color: #fbbf24;
  font-size: 11px;
}

.lh-md-body {
  font-size: 14px;
  line-height: 1.65;
  color: var(--dsw-alias-label-primary);
}

.lh-md-h1 {
  font-size: 17px;
  margin: 12px 0 6px;
}

.lh-md-h2 {
  font-size: 15px;
  margin: 12px 0 6px;
  color: var(--dsw-alias-label-primary);
}

.lh-md-h3 {
  font-size: 13.5px;
  margin: 10px 0 4px;
  color: var(--dsw-alias-label-secondary);
}

.lh-md-p {
  margin: 6px 0;
}

.lh-md-ul {
  margin: 6px 0;
  padding-left: 20px;
}

.lh-md-pre {
  padding: 10px 12px;
  border-radius: 8px;
  background: #050508;
  border: 1px solid rgba(255, 255, 255, 0.08);
  overflow-x: auto;
  font-size: 12.5px;
}

.lh-md-inline-code {
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.08);
  font-size: 0.9em;
}

.lh-wikilink {
  display: inline;
  padding: 1px 5px;
  margin: 0 1px;
  border-radius: 5px;
  border: none;
  font-family: inherit;
  font-size: 0.95em;
  cursor: pointer;
}

.lh-wikilink-resolved {
  background: var(--lh-accent-tint);
  color: #c4b5fd;
}

:root[data-lh-theme="blue"] .lh-wikilink-resolved {
  color: #93c5fd;
}

.lh-wikilink-unresolved {
  background: rgba(255, 255, 255, 0.04);
  color: var(--dsw-alias-label-tertiary);
  border: 1px dashed rgba(255, 255, 255, 0.16);
  cursor: not-allowed;
}

.lh-note-viewer-footer {
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.lh-mini-graph-wrap {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.lh-mini-graph-label {
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary);
}

.lh-mini-graph-canvas {
  width: 100%;
  height: 260px;
  border-radius: 10px;
  background: #000000;
  border: 1px solid rgba(255, 255, 255, 0.09);
  overflow: hidden;
  position: relative;
}

.lh-proposal-card {
  padding: 10px 12px;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.025);
  border: 1px solid rgba(255, 255, 255, 0.09);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.lh-proposal-diff {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  border-radius: 7px;
  background: #050508;
  font-size: 12.5px;
}

.lh-diff-add {
  color: #4ade80;
}

.lh-diff-del {
  color: #f87171;
}

.lh-activity-entry {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.lh-git-diff-box {
  margin: 0;
  padding: 10px 12px;
  border-radius: 8px;
  background: #040407;
  border: 1px solid rgba(255, 255, 255, 0.08);
  font-size: 11.5px;
  line-height: 1.5;
  max-height: 300px;
  overflow: auto;
  color: #d1d5db;
}

.lh-link-btn {
  background: transparent;
  border: none;
  padding: 0;
  color: #c4b5fd;
  text-decoration: underline;
  cursor: pointer;
  font-family: inherit;
  font-size: inherit;
}

:root[data-lh-theme="blue"] .lh-link-btn {
  color: #93c5fd;
}

.lh-distill-checkbox-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 10px 0 4px;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.08);
  font-size: 12.5px;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
}

.lh-distill-toast {
  position: fixed;
  right: 20px;
  bottom: 20px;
  z-index: 2600;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 16px;
  border-radius: 12px;
  background: rgba(11, 11, 16, 0.96);
  border: 1px solid var(--lh-accent-border);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.72);
  color: var(--dsw-alias-label-primary);
}

.lh-distill-toast-main {
  display: flex;
  align-items: center;
  gap: 10px;
}

.lh-distill-toast-title {
  font-size: 13px;
  font-weight: 600;
}

.lh-distill-toast-sub {
  font-size: 11.5px;
  color: var(--dsw-alias-label-tertiary);
}

.lh-distill-result-list {
  margin: 8px 0 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
}

/* ── Full-Bleed 3D Constellation View Tab & Shared Library Styles (M2.1) ── */
.lh-panel-heading-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.lh-vault-accent-icon {
  color: var(--lh-accent, #8b5cf6);
  flex-shrink: 0;
}

.lh-readonly-pill {
  display: inline-flex;
  align-items: center;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 10.5px;
  color: #c4b5fd;
  background: var(--lh-accent-tint, rgba(139, 92, 246, 0.16));
  border: 1px solid var(--lh-accent-border, rgba(139, 92, 246, 0.42));
  white-space: nowrap;
}

:root[data-lh-theme="blue"] .lh-readonly-pill {
  color: #93c5fd;
}

.lh-constellation-page {
  position: relative;
  width: 100%;
  height: 100%;
  padding: 0;
  margin: 0;
  overflow: hidden;
  background: #000000;
  color: #f3f4f6;
}

.lh-constellation-canvas {
  width: 100%;
  height: 100%;
  cursor: grab;
}

.lh-constellation-canvas:active {
  cursor: grabbing;
}

.lh-constellation-floating-topbar {
  position: absolute;
  top: 12px;
  left: 14px;
  right: 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding: 8px 12px;
  border-radius: 13px;
  background: rgba(13, 15, 22, 0.84);
  border: 1px solid rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow: 0 12px 34px rgba(0, 0, 0, 0.55);
  z-index: 25;
}

.lh-constellation-hud-left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  min-width: 0;
}

.lh-constellation-hud-right {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.lh-constellation-brand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13.5px;
  color: #ffffff;
  white-space: nowrap;
}

.lh-constellation-tab-pills {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.09);
}

.lh-constellation-tab-pill {
  border: none;
  background: transparent;
  color: #a1a7b8;
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  padding: 4px 10px;
  border-radius: 7px;
  cursor: pointer;
  white-space: nowrap;
  transition: background 140ms ease, color 140ms ease;
}

.lh-constellation-tab-pill:hover {
  color: #ffffff;
}

.lh-constellation-tab-pill-active {
  background: var(--lh-accent-tint, rgba(139, 92, 246, 0.18));
  color: #ffffff;
  box-shadow: inset 0 0 0 1px var(--lh-accent-border, rgba(139, 92, 246, 0.45));
}

.lh-constellation-stat-pill {
  font-size: 11px;
  color: #a1a7b8;
  padding: 4px 9px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.09);
  white-space: nowrap;
}

.lh-constellation-search-box {
  position: relative;
  width: 170px;
}

.lh-constellation-search-dropdown {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  right: 0;
  background: rgba(14, 16, 24, 0.96);
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 10px;
  padding: 4px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.78);
  max-height: 280px;
  overflow-y: auto;
  z-index: 40;
}

.lh-constellation-search-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 8px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: #f3f4f6;
  font-size: 12px;
  cursor: pointer;
  text-align: left;
}

.lh-constellation-search-item-left {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lh-constellation-search-item:hover {
  background: var(--lh-accent-tint, rgba(139, 92, 246, 0.18));
}

.lh-constellation-bottom-hud {
  position: absolute;
  bottom: 14px;
  left: 14px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  max-width: calc(100% - 28px);
  padding: 8px 11px;
  border-radius: 12px;
  background: rgba(13, 15, 22, 0.84);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.55);
  z-index: 20;
}

.lh-hud-divider {
  width: 1px;
  height: 18px;
  background: rgba(255, 255, 255, 0.12);
  margin: 0 2px;
}

.lh-constellation-empty-hint {
  position: absolute;
  bottom: 72px;
  left: 50%;
  transform: translateX(-50%);
  padding: 8px 15px;
  border-radius: 999px;
  background: rgba(15, 17, 25, 0.88);
  border: 1px solid var(--lh-accent-border, rgba(139, 92, 246, 0.45));
  color: #a1a7b8;
  font-size: 12px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.6);
  z-index: 18;
  max-width: calc(100% - 32px);
}

.lh-constellation-empty-hint strong {
  color: #ffffff;
}

.lh-constellation-filters {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
}

.lh-folder-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  border-radius: 7px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.025);
  color: #9ca3af;
  font-size: 11.5px;
  cursor: pointer;
  opacity: 0.52;
}

.lh-folder-chip-on {
  opacity: 1;
  color: #f3f4f6;
  border-color: rgba(255, 255, 255, 0.22);
  background: rgba(255, 255, 255, 0.075);
}

.lh-folder-chip-count {
  font-size: 10px;
  color: #9ca3af;
  margin-left: 2px;
}

.lh-constellation-toggle {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  color: #d1d5db;
  cursor: pointer;
  user-select: none;
}

.lh-constellation-slideover {
  position: absolute;
  top: calc(var(--lh-topbar-h, 58px) + 22px);
  right: 14px;
  bottom: 72px;
  width: min(350px, calc(100% - 28px));
  display: flex;
  flex-direction: column;
  border-radius: 14px;
  background: rgba(14, 16, 24, 0.94);
  border: 1px solid rgba(255, 255, 255, 0.16);
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.78);
  backdrop-filter: blur(22px);
  -webkit-backdrop-filter: blur(22px);
  overflow: hidden;
  z-index: 26;
}

.lh-constellation-preview-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  padding: 14px 16px 12px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.09);
}

.lh-constellation-preview-title {
  font-size: 15px;
  font-weight: 650;
  color: #ffffff;
  line-height: 1.3;
}

.lh-constellation-slideover-body {
  flex: 1;
  overflow-y: auto;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.lh-constellation-slideover-foot {
  padding: 12px 16px;
  border-top: 1px solid rgba(255, 255, 255, 0.09);
}

.lh-slideover-md {
  font-size: 13px;
}

.lh-book-meta-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.09);
}

.lh-book-meta-grid-wide {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

@media (max-width: 900px) {
  .lh-book-meta-grid-wide {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.lh-meta-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.lh-meta-label {
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--dsw-alias-label-tertiary, #8c93a6);
  font-weight: 600;
}

.lh-meta-val {
  font-size: 12px;
  color: var(--dsw-alias-label-primary, #f3f4f8);
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lh-token-meter-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
}

.lh-token-bar {
  width: 112px;
  height: 6px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.09);
  overflow: hidden;
}

.lh-token-bar-fill {
  height: 100%;
  background: var(--lh-accent, #8b5cf6);
  border-radius: 999px;
  transition: width 160ms ease;
}

.lh-auto-approve-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding: 10px 13px;
  margin-bottom: 12px;
  border-radius: 10px;
  background: rgba(52, 211, 153, 0.08);
  border: 1px solid rgba(52, 211, 153, 0.25);
  color: #a7f3d0;
  font-size: 12px;
}

.lh-mem-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 10px;
}

.lh-mem-book-card {
  padding: 12px 14px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.025);
  border: 1px solid rgba(255, 255, 255, 0.09);
  cursor: pointer;
  text-align: left;
  color: inherit;
  font-family: inherit;
  display: flex;
  flex-direction: column;
  gap: 6px;
  transition: border-color 140ms ease, background 140ms ease;
}

.lh-mem-book-card:hover {
  border-color: var(--lh-accent-border, rgba(139, 92, 246, 0.45));
  background: var(--lh-accent-tint, rgba(139, 92, 246, 0.14));
}

.lh-mem-book-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.lh-mem-book-card-title {
  font-size: 13px;
  color: var(--dsw-alias-label-primary, #ffffff);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lh-mem-book-card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 2px;
}

.lh-tag-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

/* ── Native Chat Vault Tool Rows (tool.call.toolview) ────────────────────── */
.lh-tool-row-root {
  display: flex;
  flex-direction: column;
}

.lh-tool-row-leading {
  flex-shrink: 0;
}

.lh-tool-row-title {
  font-weight: 400;
}

.lh-tool-row-sep {
  flex: none;
  width: 2px;
  height: 2px;
  border-radius: 1px;
  margin: 0 8px;
  background: var(--dsw-alias-label-caption);
}

.lh-tool-row-summary {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--dsh-content-font-size-secondary, 13px);
  line-height: calc(24px + var(--dsh-content-font-delta, 0px));
}

.lh-tool-row-error {
  color: var(--dsw-alias-state-error-primary, #f87171);
}

.lh-tool-row-stopped {
  color: var(--dsw-alias-state-warn-label, #fbbf24);
}

.lh-tool-row-body {
  display: flex;
  flex-direction: column;
}

.lh-tool-io-card {
  display: flex;
  flex-direction: column;
  margin: 4px 0 4px 4px;
  border: 0.5px solid var(--dsw-alias-border-l1, rgba(255, 255, 255, 0.1));
  border-radius: var(--dsw-radius-lg, 10px);
  background: var(--dsw-alias-markdown-code-block, #0b0c12);
  font: var(--dsw-font-markdown-code-block-small, 12px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace);
}

.lh-tool-io-section {
  display: grid;
  grid-template-columns: max-content 1fr;
  column-gap: 14px;
  align-items: baseline;
  padding: 10px 14px;
  max-height: 180px;
  overflow-y: auto;
}

.lh-tool-io-label {
  position: sticky;
  top: 0;
  align-self: start;
  color: var(--dsw-alias-label-caption, #71717a);
  font-size: 11px;
  letter-spacing: 0.04em;
}

.lh-tool-io-divider {
  flex: none;
  height: 0.5px;
  background: var(--dsw-alias-border-l2, rgba(255, 255, 255, 0.08));
}

.lh-tool-io-text {
  margin: 0;
  min-width: 0;
  white-space: pre-wrap;
  word-break: break-word;
  font: inherit;
  color: var(--dsw-alias-label-secondary, #d1d5db);
}

.lh-tool-io-text[data-error] {
  color: var(--dsw-alias-state-error-primary, #f87171);
}

.lh-tool-inspect-btn {
  display: inline-flex;
  align-self: flex-start;
  align-items: center;
  gap: 4px;
  margin: 4px 0 2px 4px;
  padding: 2px 8px;
  border: 0.5px solid var(--dsw-alias-border-l3, rgba(255, 255, 255, 0.14));
  border-radius: 999px;
  background: var(--dsw-alias-bg-base, transparent);
  color: var(--dsw-alias-label-secondary, #a1a7b8);
  font-size: 11px;
  line-height: 16px;
  cursor: pointer;
  opacity: 0;
  transition: opacity 100ms ease;
}

.lh-tool-row-root:hover .lh-tool-inspect-btn,
.lh-tool-inspect-btn:focus-visible {
  opacity: 1;
}

/* ── Phase 3B-1: Full-Screen 2D Screensaver, OLED Status Corner & Tier-1 TOC ── */
.lh-constellation-screensaver-fixed {
  position: fixed !important;
  inset: 0 !important;
  width: 100vw !important;
  height: 100vh !important;
  z-index: 9990 !important;
  background: #050509 !important;
}

.lh-constellation-page .lh-constellation-floating-topbar,
.lh-constellation-page .lh-constellation-bottom-hud,
.lh-constellation-page .lh-constellation-empty-hint {
  transition: opacity 280ms ease, transform 280ms ease;
}

.lh-screensaver-hud-hidden .lh-constellation-floating-topbar,
.lh-screensaver-hud-hidden .lh-constellation-bottom-hud,
.lh-screensaver-hud-hidden .lh-constellation-empty-hint {
  opacity: 0;
  pointer-events: none;
}

.lh-screensaver-hud-hidden .lh-constellation-canvas {
  cursor: none;
}

.lh-screensaver-status-pill {
  position: absolute;
  z-index: 35;
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  padding: 7px 13px;
  border-radius: 999px;
  background: rgba(8, 8, 14, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.12);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  color: #f4f4f8;
  font-size: 12px;
  line-height: 1.3;
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.55);
  pointer-events: none;
  max-width: calc(100% - 36px);
  transition: top 600ms ease, right 600ms ease, bottom 600ms ease, left 600ms ease;
}

.lh-ss-corner-bl {
  left: 18px;
  bottom: 18px;
}

.lh-constellation-page:not(.lh-screensaver-hud-hidden) .lh-ss-corner-bl {
  bottom: 74px;
}

.lh-ss-corner-br {
  right: 18px;
  bottom: 18px;
}

.lh-constellation-page:not(.lh-screensaver-hud-hidden) .lh-ss-corner-br {
  bottom: 74px;
}

.lh-ss-corner-tr {
  right: 18px;
  top: 18px;
}

.lh-constellation-page:not(.lh-screensaver-hud-hidden) .lh-ss-corner-tr {
  top: calc(var(--lh-topbar-h, 58px) + 22px);
}

.lh-ss-corner-tl {
  left: 18px;
  top: 18px;
}

.lh-constellation-page:not(.lh-screensaver-hud-hidden) .lh-ss-corner-tl {
  top: calc(var(--lh-topbar-h, 58px) + 22px);
}

.lh-ss-clock {
  font-weight: 600;
  color: #ffffff;
}

.lh-ss-model {
  color: #e4e6f0;
  font-weight: 500;
}

.lh-ss-sep {
  color: rgba(255, 255, 255, 0.32);
}

.lh-ss-wake {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: #86efac;
  font-size: 11.5px;
}

.lh-ss-wake-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #22c55e;
  box-shadow: 0 0 8px rgba(34, 197, 94, 0.8);
}

.lh-toc-preview-pre {
  margin: 0;
  padding: 10px 12px;
  border-radius: 8px;
  background: #050508;
  border: 1px solid rgba(255, 255, 255, 0.08);
  color: #d4d7e3;
  font-size: 12px;
  line-height: 1.55;
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 240px;
  overflow-y: auto;
}

/* ── Phase 3B-2: Model Identity / GGUF Scan & Native Settings Tabs ─────────── */
.lh-lm-field-heading-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}

.lh-lm-identity-grid {
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  gap: 8px;
}

.lh-lm-mini-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.lh-scan-toast {
  margin-top: 6px;
  padding: 6px 10px;
  border-radius: 7px;
  background: rgba(52, 211, 153, 0.1);
  border: 1px solid rgba(52, 211, 153, 0.3);
  color: #a7f3d0;
  font-size: 11.5px;
  line-height: 1.4;
}

.lh-settings-section {
  max-width: 780px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  color: var(--dsw-alias-label-primary, #f3f4f8);
  padding-bottom: 24px;
}

.lh-settings-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.lh-settings-title {
  margin: 0 0 4px;
  font-size: 18px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary, #ffffff);
}

.lh-settings-desc {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--dsw-alias-label-tertiary, #9ca3af);
  max-width: 600px;
}

.lh-settings-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.lh-settings-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.lh-settings-pills {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  padding: 3px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.035);
  border: 1px solid rgba(255, 255, 255, 0.09);
}

.lh-settings-pill {
  border: none;
  background: transparent;
  color: #a1a7b8;
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  padding: 5px 11px;
  border-radius: 7px;
  cursor: pointer;
  transition: background 140ms ease, color 140ms ease;
}

.lh-settings-pill:hover {
  color: #ffffff;
}

.lh-settings-pill-active {
  background: var(--lh-accent-tint, rgba(139, 92, 246, 0.18));
  color: #ffffff;
  box-shadow: inset 0 0 0 1px var(--lh-accent-border, rgba(139, 92, 246, 0.45));
}

.lh-placeholder-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
}

.lh-settings-feedback {
  padding: 7px 11px;
  border-radius: 8px;
  background: var(--lh-accent-tint, rgba(139, 92, 246, 0.14));
  border: 1px solid var(--lh-accent-border, rgba(139, 92, 246, 0.35));
  color: #e9d5ff;
  font-size: 12px;
}

.lh-settings-card {
  padding: 14px 16px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.025);
  border: 1px solid rgba(255, 255, 255, 0.09);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.lh-settings-textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 9px 11px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: #06060a;
  color: #eceff8;
  font-size: 12px;
  line-height: 1.5;
  resize: vertical;
  outline: none;
}

.lh-settings-textarea:focus {
  border-color: var(--lh-accent-border, rgba(139, 92, 246, 0.6));
}

.lh-prompt-inspect-pre,
.lh-schema-pre {
  margin: 0;
  padding: 10px 12px;
  border-radius: 8px;
  background: #050508;
  border: 1px solid rgba(255, 255, 255, 0.09);
  color: #d6dae6;
  font-size: 11.5px;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 300px;
  overflow-y: auto;
}

.lh-tool-def-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.lh-tool-def-row {
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.025);
  border: 1px solid rgba(255, 255, 255, 0.085);
  overflow: hidden;
}

.lh-tool-def-row-locked {
  border-color: rgba(245, 158, 11, 0.22);
  background: rgba(245, 158, 11, 0.03);
}

.lh-tool-def-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 12px;
}

.lh-tool-def-expand {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex: 1 1 auto;
  min-width: 0;
  border: none;
  background: transparent;
  color: var(--dsw-alias-label-primary, #f3f4f8);
  font-family: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
  padding: 0;
}

.lh-tool-def-caret {
  color: #9ca3af;
  width: 12px;
  flex-shrink: 0;
}

.lh-tool-def-name {
  font-weight: 600;
  color: #ffffff;
}

.lh-lock-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(245, 158, 11, 0.14);
  border: 1px solid rgba(245, 158, 11, 0.35);
  color: #fcd34d;
  font-size: 10.5px;
  font-weight: 500;
  white-space: nowrap;
}

.lh-tool-def-body {
  padding: 10px 12px 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.07);
  background: rgba(0, 0, 0, 0.22);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.lh-tool-def-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.lh-tool-def-params {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.lh-tool-param-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.lh-tool-param-key {
  min-width: 145px;
  font-size: 11.5px;
  color: #e5e7eb;
}

.lh-bot-status-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

@media (max-width: 640px) {
  .lh-bot-status-grid {
    grid-template-columns: 1fr;
  }
}

.lh-bot-status-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.025);
  border: 1px solid rgba(255, 255, 255, 0.07);
  font-size: 12px;
}

.lh-bot-status-meta {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  flex: 1;
}

.lh-bot-status-name {
  color: #f3f4f8;
  font-weight: 500;
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lh-bot-status-sub {
  color: #9ca3af;
  font-size: 11px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lh-bot-pill {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  white-space: nowrap;
  flex-shrink: 0;
  background: rgba(255, 255, 255, 0.08);
  color: #9ca3af;
}

.lh-bot-on,
.lh-bot-online {
  background: rgba(34, 197, 94, 0.16);
  border: 1px solid rgba(34, 197, 94, 0.4);
  color: #86efac;
}

.lh-bot-connecting {
  background: rgba(245, 158, 11, 0.16);
  border: 1px solid rgba(245, 158, 11, 0.4);
  color: #fde68a;
}

.lh-bot-error {
  background: rgba(239, 68, 68, 0.16);
  border: 1px solid rgba(239, 68, 68, 0.4);
  color: #fca5a5;
}

.lh-channel-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 6px 12px;
  padding: 9px 11px;
  border-radius: 8px;
  background: #06060a;
  border: 1px solid rgba(255, 255, 255, 0.08);
  font-size: 11.5px;
}

.lh-settings-form-rows {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 6px;
}

.lh-settings-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 8px;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
}

.lh-settings-row-label {
  font-size: 12.5px;
  font-weight: 500;
  color: #f3f4f8;
}

.lh-verify-result {
  padding: 7px 10px;
  border-radius: 7px;
  font-size: 11.5px;
  line-height: 1.4;
}

.lh-verify-ok {
  background: rgba(34, 197, 94, 0.12);
  border: 1px solid rgba(34, 197, 94, 0.35);
  color: #86efac;
}

.lh-verify-err {
  background: rgba(239, 68, 68, 0.12);
  border: 1px solid rgba(239, 68, 68, 0.35);
  color: #fca5a5;
}

/* ── On-Demand Discord Remote Mode Toggle (Sidebar Footer & Chat Header) ── */
.lh-discord-sidebar-wrap {
  display: flex;
  align-items: center;
  flex: none;
}

.lh-discord-sidebar-wrap.lh-discord-wide {
  width: 100%;
  height: 42px;
  margin-top: 2px;
}

.lh-discord-sidebar-wrap.lh-discord-rail {
  width: 36px;
  height: 36px;
  justify-content: center;
}

.lh-discord-sidebar-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border: none;
  background: transparent;
  font-family: inherit;
  font-size: 14px;
  cursor: pointer;
  transition: background 140ms ease, color 140ms ease, opacity 140ms ease;
}

.lh-discord-wide .lh-discord-sidebar-btn {
  width: calc(100% + 4px);
  height: 42px;
  margin: 0 -2px;
  padding: 0 10px 0 8px;
  border-radius: 12px;
}

.lh-discord-rail .lh-discord-sidebar-btn {
  width: 36px;
  height: 36px;
  padding: 0;
  border-radius: 999px;
  justify-content: center;
}

.lh-discord-sidebar-btn:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover, rgba(255, 255, 255, 0.06));
}

.lh-discord-sidebar-label {
  flex: 1;
  min-width: 0;
  text-align: left;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--dsw-alias-label-primary, #e5e7eb);
}

.lh-discord-sidebar-badge {
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.04em;
  padding: 2px 6px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.07);
  color: var(--dsw-alias-label-tertiary, #9ca3af);
  flex-shrink: 0;
}

.lh-discord-sidebar-badge.lh-discord-on {
  background: rgba(88, 101, 242, 0.22);
  color: #a5b4fc;
  border: 1px solid rgba(88, 101, 242, 0.45);
}

.lh-discord-sidebar-badge.lh-discord-connecting {
  background: rgba(245, 158, 11, 0.2);
  color: #fde68a;
}

.lh-discord-header-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: none;
  border-radius: 8px;
  background: transparent;
  cursor: pointer;
  flex-shrink: 0;
  transition: background 140ms ease, color 140ms ease, opacity 140ms ease;
}

.lh-discord-header-btn:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover, rgba(255, 255, 255, 0.07));
}

.lh-discord-icon-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  flex-shrink: 0;
}

.lh-discord-off {
  color: var(--dsw-alias-text-tertiary, var(--dsw-alias-label-tertiary, rgba(255, 255, 255, 0.48)));
}

.lh-discord-unconfigured {
  color: var(--dsw-alias-text-tertiary, rgba(255, 255, 255, 0.3));
  opacity: 0.5;
  cursor: not-allowed;
}

.lh-discord-on {
  color: #5865f2;
}

.lh-discord-connecting {
  color: #f59e0b;
  animation: lh-discord-pulse 1.2s ease-in-out infinite;
}

.lh-discord-error {
  color: #ef4444;
}

.lh-discord-dot {
  position: absolute;
  top: -1px;
  right: -2px;
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: #22c55e;
  box-shadow: 0 0 0 1.5px var(--dsw-alias-bg-base, #0b0b0f);
}

@keyframes lh-discord-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.45; }
}

/* ── 4-Dot Wave Loading Icon (replaces DeepSeek whale tail) ─────────────── */
[class*="runningIcon"] {
  position: relative !important;
  display: inline-flex !important;
  align-items: center !important;
  width: 24px !important;
  height: 16px !important;
  contain: none !important;
  overflow: visible !important;
}

[class*="runningWhaleStill"] {
  display: none !important;
}

[class*="runningWhaleAnimated"] {
  display: block !important;
  position: absolute !important;
  inset: 0 !important;
  background: none !important;
  mask: none !important;
  -webkit-mask: none !important;
  pointer-events: none !important;
}

[class*="runningIcon"]::before,
[class*="runningIcon"]::after,
[class*="runningWhaleAnimated"]::before,
[class*="runningWhaleAnimated"]::after {
  content: '' !important;
  position: absolute !important;
  top: 50% !important;
  width: 3.5px !important;
  height: 3.5px !important;
  margin-top: -1.75px !important;
  border-radius: 999px !important;
  background: currentColor !important;
  animation: lh-dot-wave 1.12s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite !important;
  will-change: transform, opacity !important;
}

[class*="runningIcon"]::before { left: 1px !important; animation-delay: 0ms !important; }
[class*="runningIcon"]::after { left: 7px !important; animation-delay: 130ms !important; }
[class*="runningWhaleAnimated"]::before { left: 13px !important; animation-delay: 260ms !important; }
[class*="runningWhaleAnimated"]::after { left: 19px !important; animation-delay: 390ms !important; }

@keyframes lh-dot-wave {
  0%, 58%, 100% {
    transform: translateY(0);
    opacity: 0.42;
  }
  28% {
    transform: translateY(-4px);
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  [class*="runningIcon"]::before,
  [class*="runningIcon"]::after,
  [class*="runningWhaleAnimated"]::before,
  [class*="runningWhaleAnimated"]::after {
    animation: none !important;
    opacity: 0.85 !important;
  }
}

/* ── Turn-tail inline "Explored N sources" / "Added N memories" below action bar ── */
[data-turn-tail] {
  display: flex !important;
  flex-direction: column !important;
  gap: 6px !important;
}

[data-turn-tail] > [data-clock],
[data-turn-tail] > [class*="actions"] {
  order: 1 !important;
}

[data-turn-tail] .lh-turn-memory-wrap,
[data-turn-tail] > :has(.lh-turn-memory-wrap) {
  order: 2 !important;
}

.lh-turn-memory-wrap {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  margin-top: 2px;
}

.lh-turn-meta-row {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.lh-turn-meta-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0;
  color: var(--dsw-alias-label-tertiary, #8c92a4);
  font-family: inherit;
  font-size: var(--dsh-content-font-size-secondary, 13px);
  font-weight: 400;
  line-height: calc(24px + var(--dsh-content-font-delta, 0px));
}

.lh-turn-meta-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: inherit;
  flex-shrink: 0;
}

.lh-turn-meta-label {
  max-width: 360px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ── Option 3: Minimalist Inline Dock Question Card (ask_user_question) ── */
[data-question-key] {
  padding-top: 4px !important;
  padding-bottom: 12px !important;
}

[data-question-key] > section[class*="card"] {
  border: none !important;
  border-top: 2px solid var(--lh-accent, #8b5cf6) !important;
  border-radius: 0 0 10px 10px !important;
  background: linear-gradient(180deg, rgba(13, 14, 20, 0.94) 0%, rgba(8, 9, 13, 0.98) 100%) !important;
  box-shadow: none !important;
  padding: 0 0 8px !important;
}

[data-question-key] header[class*="header"] {
  padding: 12px 12px 0 16px !important;
  align-items: center !important;
}

[data-question-key] [class*="eyebrow"] {
  margin-bottom: 2px !important;
  font-size: 10.5px !important;
  font-weight: 600 !important;
  letter-spacing: 0.06em !important;
  text-transform: uppercase !important;
  color: var(--lh-accent-soft, #a78bfa) !important;
}

[data-question-key] [class*="questionTitle"] {
  margin: 4px 16px 2px !important;
}

[data-question-key] h2[class*="title"] {
  font-size: 14.5px !important;
  line-height: 21px !important;
  font-weight: 500 !important;
  color: #f4f5f8 !important;
}

[data-question-key] [class*="options"] {
  gap: 3px !important;
  margin-top: 6px !important;
  padding: 2px 10px !important;
}

[data-question-key] [data-option-row] {
  min-height: 36px !important;
  border-radius: 8px !important;
  border: 1px solid transparent !important;
  background: transparent !important;
}

[data-question-key] [data-option-row]:hover {
  background: rgba(255, 255, 255, 0.035) !important;
}

[data-question-key] [data-option-row][class*="optionSelected"],
[data-question-key] [data-option-row]:has(button[aria-checked="true"]) {
  background: var(--lh-accent-tint, rgba(139, 92, 246, 0.14)) !important;
  border-color: var(--lh-accent-border, rgba(167, 139, 250, 0.36)) !important;
}

[data-question-key] [data-option-row] button[class*="option"] {
  min-height: 36px !important;
  padding: 7px 10px !important;
  gap: 10px !important;
  align-items: center !important;
}

/* Single-select circular radio dot (Option 3) */
[data-question-key] [data-option-row] [class*="number"] {
  flex: 0 0 15px !important;
  width: 15px !important;
  height: 15px !important;
  margin-top: 0 !important;
  border-radius: 999px !important;
  border: 1.5px solid rgba(255, 255, 255, 0.28) !important;
  background: transparent !important;
  color: transparent !important;
  font-size: 0 !important;
  line-height: 0 !important;
  transition: border-color 120ms ease, background-color 120ms ease, box-shadow 120ms ease !important;
}

[data-question-key] [data-option-row] button[aria-checked="true"] [class*="number"] {
  border-color: var(--lh-accent, #8b5cf6) !important;
  background: var(--lh-accent, #8b5cf6) !important;
  box-shadow: inset 0 0 0 3px #0a0b10 !important;
}

/* Multi-select checkbox synced to accent */
[data-question-key] [class*="checkboxChecked"]::before {
  border-color: var(--lh-accent, #8b5cf6) !important;
  background: var(--lh-accent, #8b5cf6) !important;
}

[data-question-key] [class*="checkboxChecked"] {
  color: #ffffff !important;
}

[data-question-key] [class*="optionLabel"] {
  font-size: 13.5px !important;
  line-height: 20px !important;
  font-weight: 500 !important;
  color: #e6e8ef !important;
}

[data-question-key] [data-option-row] button[aria-checked="true"] [class*="optionLabel"] {
  color: #ffffff !important;
}

[data-question-key] [class*="description"] {
  font-size: 12.5px !important;
  line-height: 18px !important;
  color: #8b91a3 !important;
}

[data-question-key] [class*="badge"] {
  padding: 0 6px !important;
  border-radius: 999px !important;
  background: var(--lh-accent-tint, rgba(139, 92, 246, 0.16)) !important;
  color: var(--lh-accent-soft, #a78bfa) !important;
  border: 1px solid var(--lh-accent-border, rgba(167, 139, 250, 0.34)) !important;
  font-size: 10.5px !important;
  line-height: 17px !important;
  font-weight: 600 !important;
}

/* Custom inline reply row (Option 3 underline style) */
[data-question-key] [class*="customRow"] {
  min-height: 34px !important;
  padding: 6px 10px !important;
  gap: 10px !important;
  align-items: center !important;
  border: none !important;
  border-radius: 8px !important;
  background: transparent !important;
}

[data-question-key] [class*="customRow"]:hover {
  background: rgba(255, 255, 255, 0.025) !important;
}

[data-question-key] [class*="customRow"] [class*="number"] {
  flex: 0 0 15px !important;
  width: 15px !important;
  height: 15px !important;
  margin-top: 0 !important;
  border-radius: 999px !important;
  border: 1.5px solid rgba(255, 255, 255, 0.2) !important;
  background: transparent !important;
  color: transparent !important;
}

[data-question-key] [class*="customRow"] [class*="number"] svg {
  display: none !important;
}

[data-question-key] [class*="customRowActive"] [class*="number"],
[data-question-key] [class*="customRow"]:focus-within:not([class*="customRowYielded"]) [class*="number"] {
  border-color: var(--lh-accent, #8b5cf6) !important;
  background: var(--lh-accent, #8b5cf6) !important;
  box-shadow: inset 0 0 0 3px #0a0b10 !important;
}

[data-question-key] [class*="customInline"] {
  border-bottom: 1px solid rgba(255, 255, 255, 0.11) !important;
  padding-bottom: 2px !important;
  transition: border-color 140ms ease !important;
}

[data-question-key] [class*="customRow"]:focus-within [class*="customInline"] {
  border-bottom-color: var(--lh-accent-soft, #a78bfa) !important;
}

[data-question-key] [class*="fieldInput"] {
  font-size: 13px !important;
  line-height: 20px !important;
  color: #f4f5f8 !important;
  caret-color: var(--lh-accent, #8b5cf6) !important;
}

[data-question-key] [class*="fieldInput"]::placeholder {
  color: #6b7280 !important;
}

/* Footer: quiet pager + subtle Skip + crisp accent primary button */
[data-question-key] footer[class*="footer"] {
  margin-top: 8px !important;
  padding: 0 14px 0 16px !important;
}

[data-question-key] [class*="progress"] {
  font-size: 12px !important;
  color: #7c8294 !important;
}

[data-question-key] [class*="footerActions"] {
  gap: 8px !important;
}

[data-question-key] [class*="footerActions"] button {
  height: 30px !important;
  padding: 0 12px !important;
  border-radius: 7px !important;
  font-size: 12.5px !important;
  font-weight: 500 !important;
}

[data-question-key] [class*="footerActions"] button:first-child {
  border-color: transparent !important;
  background: transparent !important;
  color: #9ca3af !important;
}

[data-question-key] [class*="footerActions"] button:first-child:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.05) !important;
  color: #f3f4f6 !important;
}

[data-question-key] [class*="footerActions"] button:last-child {
  background: var(--lh-accent, #8b5cf6) !important;
  border-color: transparent !important;
  color: #ffffff !important;
}

[data-question-key] [class*="footerActions"] button:last-child:hover:not(:disabled) {
  background: var(--lh-accent-strong, #7c3aed) !important;
}

[data-question-key] [class*="footerActions"] button:last-child:disabled {
  opacity: 0.4 !important;
}

/* ── 3D Vault Galaxy Projected LOD Labels & Hover Tooltip ───────────────── */
.lh-galaxy-region-badge {
  position: absolute;
  top: 0;
  left: 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 9px;
  border-radius: 999px;
  background: rgba(8, 10, 16, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.12);
  backdrop-filter: blur(8px);
  color: rgba(236, 240, 248, 0.88);
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  white-space: nowrap;
  user-select: none;
  will-change: transform, opacity;
}

.lh-galaxy-region-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  flex-shrink: 0;
}

.lh-galaxy-note-label {
  position: absolute;
  top: 0;
  left: 0;
  padding: 2px 7px;
  border-radius: 6px;
  background: rgba(6, 7, 11, 0.76);
  border: 1px solid rgba(255, 255, 255, 0.08);
  color: rgba(230, 235, 245, 0.9);
  font-size: 11.5px;
  font-weight: 500;
  line-height: 1.25;
  white-space: nowrap;
  user-select: none;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.9);
  will-change: transform, opacity;
}

.lh-galaxy-note-label-hub {
  color: #fff6de;
  border-color: rgba(251, 191, 36, 0.28);
  background: rgba(11, 11, 16, 0.84);
}

.lh-galaxy-note-label-active {
  color: #ffffff;
  border-color: var(--lh-accent-border, rgba(167, 139, 250, 0.55));
  background: rgba(14, 15, 24, 0.94);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.55);
}

.lh-galaxy-tooltip {
  position: absolute;
  z-index: 25;
  max-width: 240px;
  padding: 7px 10px;
  border-radius: 9px;
  background: rgba(9, 10, 15, 0.94);
  border: 1px solid rgba(255, 255, 255, 0.14);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(10px);
  pointer-events: none;
}

.lh-galaxy-tt-head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 2px;
}

.lh-galaxy-tt-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  flex-shrink: 0;
}

.lh-galaxy-tt-title {
  font-size: 12.5px;
  font-weight: 600;
  color: #f8fafc;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lh-galaxy-tt-meta {
  font-size: 11px;
  color: #94a3b8;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}
`

export function mountStyles(): () => void {
  if (typeof document === 'undefined') return () => {}
  if (!document.documentElement.dataset.lhTheme) {
    document.documentElement.dataset.lhTheme = activeThemeStore.getSnapshot()
  }
  let tag = document.querySelector<HTMLStyleElement>(`style[data-plugin-css="${STYLE_ID}"]`)
  if (!tag) {
    tag = document.createElement('style')
    tag.dataset.plugin = 'llms-harness-ui'
    tag.dataset.pluginCss = STYLE_ID
    tag.textContent = CSS_TEXT
    document.head.appendChild(tag)
  }
  return () => {
    tag?.remove()
  }
}

export function mountDocumentBranding(): () => void {
  if (typeof document === 'undefined') return () => {}

  const applyTitle = () => {
    if (document.title !== 'LLMs harness' && document.title.toLowerCase().includes('deepseek')) {
      document.title = 'LLMs harness'
    } else if (!document.title || document.title === 'DSH') {
      document.title = 'LLMs harness'
    }
  }

  document.title = 'LLMs harness'

  const titleEl = document.querySelector('title')
  const observer = titleEl
    ? new MutationObserver(() => applyTitle())
    : null
  if (titleEl && observer) {
    observer.observe(titleEl, { childList: true, characterData: true, subtree: true })
  }

  return () => {
    observer?.disconnect()
  }
}
