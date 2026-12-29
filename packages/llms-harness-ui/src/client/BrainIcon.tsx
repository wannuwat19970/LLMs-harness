/**
 * Custom side-profile (lateral) Brain Outline Icon matching DeepSeek's native
 * 16x16 `OutlineRegular` optical weight and stroke metrics.
 */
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
      strokeWidth="1.05"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {/* Lateral outer cortex: frontal shelf -> rhythmic dome lobes -> rounded occipital pole */}
      <path d="M5.0 9.2C3.1 9.3 1.6 8.3 1.6 6.8C1.6 6.0 2.0 5.4 2.6 5.1C2.7 4.1 3.3 3.5 4.1 3.3C4.6 2.6 5.5 2.3 6.3 2.5C6.9 1.9 7.8 1.8 8.5 2.2C9.3 1.8 10.3 1.9 10.9 2.6C11.8 2.7 12.6 3.3 12.8 4.1C13.6 4.5 14.1 5.2 14.1 6.0C14.9 6.6 15.0 8.0 14.5 9.1C14.2 9.8 13.6 10.1 13.0 10.2" />
      {/* Temporal lobe step-down & Sylvian fissure sweep */}
      <path d="M10.8 5.3C10.4 6.4 9.1 6.8 7.9 7.3C6.5 7.8 5.2 8.2 4.9 9.4C4.7 10.3 5.4 11.0 6.6 11.0C7.8 11.0 9.0 10.5 10.3 10.5C11.5 10.5 12.4 10.5 13.0 10.2" />
      {/* Cerebellum */}
      <path d="M9.3 10.6C9.7 12.3 12.8 12.3 13.2 10.2" />
      {/* Parallel angled brainstem */}
      <path d="M8.1 10.8C8.8 11.6 9.4 12.5 9.8 13.4C10.0 13.7 10.8 13.6 10.7 13.1L9.8 11.5" />
      {/* Connected central S-sulcus, frontal hook, wavy temporal sulcus & occipital fold */}
      <path d="M8.5 2.2C8.2 3.2 7.8 3.8 7.3 4.1" />
      <path d="M9.5 3.6C8.8 4.2 8.8 5.1 8.0 5.5C7.3 5.9 7.1 6.7 7.2 7.5" />
      <path d="M5.3 4.3C6.1 4.8 6.1 6.0 5.2 6.7C4.5 7.2 3.6 7.0 2.9 7.5" />
      <path d="M6.4 9.4C7.6 8.7 9.1 8.8 10.4 8.2C11.5 7.7 12.2 6.9 12.1 5.9" />
      <path d="M13.0 10.2C13.0 9.3 12.7 8.7 12.1 8.4" />
    </svg>
  )
}
