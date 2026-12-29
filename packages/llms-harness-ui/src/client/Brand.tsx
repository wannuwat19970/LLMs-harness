/**
 * LLMs harness SVG Banner & Top-Left Sidebar Brand:
 * - Cross-fades smoothly (0.5s) between Purple (`llms-harness-icon-purple.svg` + Qwen icon)
 *   and Blue (`llms-harness-icon-blue.svg` + Gemma icon) when swapping models.
 */
import { useActiveTheme } from './model-config-store.ts'
import { GemmaPixelIcon, QwenPixelIcon } from './PixelIcons.tsx'
import { HARNESS_BLUE_DATA_URI, HARNESS_PURPLE_DATA_URI } from './svg-data.ts'

export function HarnessLogoSvg({ variant }: { variant: 'hero' | 'sidebar' }) {
  const theme = useActiveTheme()
  const isBlue = theme === 'blue'
  const imgClass = variant === 'sidebar' ? 'lh-harness-svg-sidebar' : 'lh-harness-svg-hero'

  return (
    <span className={`lh-harness-logo-stack lh-harness-logo-stack-${variant}`}>
      <img
        src={HARNESS_PURPLE_DATA_URI}
        alt="LLMs harness"
        draggable={false}
        className={`${imgClass} lh-theme-fade-layer`}
        style={{ opacity: isBlue ? 0 : 1 }}
      />
      <img
        src={HARNESS_BLUE_DATA_URI}
        alt=""
        aria-hidden="true"
        draggable={false}
        className={`${imgClass} lh-harness-svg-overlay lh-theme-fade-layer`}
        style={{ opacity: isBlue ? 1 : 0 }}
      />
    </span>
  )
}

/**
 * Top-left sidebar mark (`sidebar.brand.mark`):
 * Smoothly cross-fades (0.5s) between the active model's Qwen and Gemma vector icons at 30px.
 */
export function LLMsHarnessMark({ className }: { size?: number; className?: string }) {
  const theme = useActiveTheme()
  const isBlue = theme === 'blue'
  return (
    <span className={`lh-brand-mark ${className ?? ''}`.trim()} aria-hidden="true">
      <span className="lh-brand-icon-stack">
        <span className="lh-brand-icon-layer lh-theme-fade-layer" style={{ opacity: isBlue ? 0 : 1 }}>
          <QwenPixelIcon size={30} className="lh-model-pixel-icon" />
        </span>
        <span className="lh-brand-icon-layer lh-brand-icon-overlay lh-theme-fade-layer" style={{ opacity: isBlue ? 1 : 0 }}>
          <GemmaPixelIcon size={30} className="lh-model-pixel-icon" />
        </span>
      </span>
    </span>
  )
}

/**
 * Top-left sidebar name (`sidebar.brand.name`):
 * Compact version of the LLMs harness SVG wordmark.
 */
export function LLMsHarnessWordmark() {
  return <HarnessLogoSvg variant="sidebar" />
}

/**
 * Home Hero (`conversation.hero.brand.mark`):
 * Full-size LLMs harness SVG banner.
 */
export function LLMsHarnessHeroMark(_props: { size?: number; className?: string }) {
  return (
    <span className="lh-hero-lockup" aria-label="LLMs harness">
      <HarnessLogoSvg variant="hero" />
    </span>
  )
}
