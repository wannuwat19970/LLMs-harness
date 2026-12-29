/**
 * Smooth Vector Model Icons (`qwen_logo_vector.svg` & `Gemma_logo_vector.svg`).
 * - Rendered as borderless inline `<svg>` with tight viewBoxes and unique React `useId()`
 *   gradient IDs for full sharpness at every size and DPI.
 */
import { useId, type CSSProperties } from 'react'

export interface PixelIconProps {
  size?: number
  className?: string
  style?: CSSProperties
}

const QWEN_OUTER_PATH = 'M28.30 5.66C29.78 5.45 31.48 5.57 32.90 6.17C34.33 6.76 35.65 8.23 36.84 9.21C38.04 10.19 38.80 11.56 40.05 12.07C41.30 12.57 42.81 12.12 44.35 12.24C45.89 12.36 47.86 12.23 49.30 12.79C50.73 13.35 52.04 14.44 52.96 15.62C53.88 16.80 54.62 18.33 54.82 19.86C55.02 21.39 54.42 23.28 54.16 24.80C53.90 26.32 53.10 27.67 53.29 29.01C53.48 30.34 54.62 31.42 55.29 32.81C55.95 34.21 57.06 35.85 57.29 37.37C57.51 38.90 57.22 40.58 56.66 41.96C56.10 43.35 55.15 44.76 53.92 45.70C52.70 46.64 50.76 47.05 49.32 47.59C47.87 48.13 46.30 48.11 45.24 48.94C44.17 49.77 43.81 51.30 42.94 52.57C42.06 53.85 41.19 55.62 39.99 56.58C38.78 57.55 37.18 58.13 35.70 58.34C34.22 58.55 32.52 58.43 31.10 57.83C29.67 57.24 28.35 55.77 27.16 54.79C25.96 53.81 25.20 52.44 23.95 51.93C22.70 51.43 21.19 51.88 19.65 51.76C18.11 51.64 16.14 51.77 14.70 51.21C13.27 50.65 11.96 49.56 11.04 48.38C10.12 47.20 9.38 45.67 9.18 44.14C8.98 42.61 9.58 40.72 9.84 39.20C10.10 37.68 10.90 36.33 10.71 34.99C10.52 33.66 9.38 32.58 8.71 31.19C8.05 29.79 6.94 28.15 6.71 26.63C6.49 25.10 6.78 23.42 7.34 22.04C7.90 20.65 8.85 19.24 10.08 18.30C11.30 17.36 13.24 16.95 14.68 16.41C16.13 15.87 17.70 15.89 18.76 15.06C19.83 14.23 20.19 12.70 21.06 11.43C21.94 10.15 22.81 8.38 24.01 7.42C25.22 6.45 26.82 5.87 28.30 5.66Z'
const QWEN_WHITE_PATH = 'M12.77 20.90L51.23 20.90L47.65 27.10L16.35 27.10ZM18.80 41.20L39.01 41.20L35.58 47.13L15.38 47.13ZM51.23 20.90L32.00 54.20L28.42 48.00L44.07 20.90ZM30.63 15.97L20.53 33.47L17.10 27.53L27.21 10.04ZM32.00 54.20L12.77 20.90L19.93 20.90L35.58 48.00ZM46.57 38.83L36.46 21.33L43.31 21.33L53.42 38.83Z'
const GEMMA_STAR_PATH = 'M32.00 7.20C32.00 23.07 40.93 32.00 56.80 32.00C40.93 32.00 32.00 40.93 32.00 56.80C32.00 40.93 23.07 32.00 7.20 32.00C23.07 32.00 32.00 23.07 32.00 7.20Z'

/** Smooth vector Qwen logo. */
export function QwenPixelIcon({ size = 24, className, style }: PixelIconProps) {
  const gradId = useId()
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="4 4 56 56"
      width={size}
      height={size}
      aria-hidden="true"
      className={className}
      style={{ width: size, height: size, display: 'inline-block', flexShrink: 0, ...style }}
    >
      <defs>
        <linearGradient id={gradId} x1="10" y1="6" x2="54" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3f38ad" />
          <stop offset="50%" stopColor="#524ac6" />
          <stop offset="100%" stopColor="#625ae6" />
        </linearGradient>
      </defs>
      <path d={QWEN_OUTER_PATH} fill={`url(#${gradId})`} />
      <path d={QWEN_WHITE_PATH} fill="#ffffff" />
    </svg>
  )
}

/** Smooth vector Gemma sparkle logo. */
export function GemmaPixelIcon({ size = 24, className, style }: PixelIconProps) {
  const gradId = useId()
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="5 5 54 54"
      width={size}
      height={size}
      aria-hidden="true"
      className={className}
      style={{ width: size, height: size, display: 'inline-block', flexShrink: 0, ...style }}
    >
      <defs>
        <linearGradient id={gradId} x1="8" y1="26" x2="56" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9268c2" />
          <stop offset="30%" stopColor="#6a7bcd" />
          <stop offset="65%" stopColor="#438ed8" />
          <stop offset="100%" stopColor="#1ca2e4" />
        </linearGradient>
      </defs>
      <path d={GEMMA_STAR_PATH} fill={`url(#${gradId})`} />
    </svg>
  )
}

/** Auto-pick the smooth vector Qwen or Gemma icon for a model name. */
export function ModelPixelIcon({
  name,
  size = 24,
  className,
  style,
}: PixelIconProps & { name: string }) {
  const lower = name.toLowerCase()
  if (lower.includes('gemma')) return <GemmaPixelIcon size={size} className={className} style={style} />
  return <QwenPixelIcon size={size} className={className} style={style} />
}
