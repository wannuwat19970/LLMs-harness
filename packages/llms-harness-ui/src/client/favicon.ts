/**
 * Dynamic browser tab favicon controller for LLMs harness.
 *
 * - Replaces DSH's default DeepSeek whale favicons (both light & dark `<link rel="icon">` tags)
 *   with a thick white `</>` icon on a transparent background.
 * - While any session is actively working (`session.running === true`), blinks a small
 *   bottom-right grey / darker-grey circle badge (modeled after Claude's status dot).
 * - When idle / done, displays the clean `</>` icon with no badge (no blue blink).
 *
 * Uses a JS interval (~850ms) rather than CSS/SMIL SVG animations because Chromium renders
 * SVG favicons statically. Pre-rasterizes to 64x64 PNG data URIs via offscreen `<canvas>`
 * (with SVG data-URI fallback) so Chrome/Firefox update the tab icon crisply every tick.
 */

export const FAVICON_DOT_LIGHT = '#a1a1aa'
export const FAVICON_DOT_DARK = '#4b5058'
const BLINK_INTERVAL_MS = 850

/**
 * Build the `</>` favicon SVG. When `dotColor` is provided, draws a circular status dot
 * in the bottom-right corner with a transparent mask cutout separating it from the `>`.
 */
export function buildFaviconSvg(dotColor?: string): string {
  if (!dotColor) {
    return [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" fill="none">',
      '<path d="M19 20 L7 32 L19 44" stroke="#ffffff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>',
      '<path d="M38 14 L26 50" stroke="#ffffff" stroke-width="7" stroke-linecap="round"/>',
      '<path d="M45 20 L57 32 L45 44" stroke="#ffffff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>',
      '</svg>',
    ].join('')
  }

  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" fill="none">',
    '<defs>',
    '<mask id="lh-fav-cut">',
    '<rect width="64" height="64" fill="#ffffff"/>',
    '<circle cx="51" cy="51" r="14" fill="#000000"/>',
    '</mask>',
    '</defs>',
    '<g mask="url(#lh-fav-cut)">',
    '<path d="M19 20 L7 32 L19 44" stroke="#ffffff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>',
    '<path d="M38 14 L26 50" stroke="#ffffff" stroke-width="7" stroke-linecap="round"/>',
    '<path d="M45 20 L57 32 L45 44" stroke="#ffffff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>',
    '</g>',
    `<circle cx="51" cy="51" r="10.5" fill="${dotColor}"/>`,
    '</svg>',
  ].join('')
}

export function buildFaviconSvgDataUri(dotColor?: string): string {
  return `data:image/svg+xml,${encodeURIComponent(buildFaviconSvg(dotColor))}`
}

interface FaviconFrame {
  href: string
  type: string
}

function rasterizeSvgToPng(svgDataUri: string): Promise<string | null> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve(null)
  }
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = 64
        canvas.height = 64
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(null)
          return
        }
        ctx.clearRect(0, 0, 64, 64)
        ctx.drawImage(img, 0, 0, 64, 64)
        resolve(canvas.toDataURL('image/png'))
      } catch {
        resolve(null)
      }
    }
    img.onerror = () => resolve(null)
    img.src = svgDataUri
  })
}

export interface DynamicFaviconController {
  setWorking: (working: boolean) => void
  dispose: () => void
}

const NOOP_CONTROLLER: DynamicFaviconController = {
  setWorking: () => {},
  dispose: () => {},
}

let activeController: DynamicFaviconController | null = null

export function mountDynamicFavicon(): DynamicFaviconController {
  if (typeof document === 'undefined') return NOOP_CONTROLLER

  activeController?.dispose()

  const head = document.head
  if (!head) return NOOP_CONTROLLER

  // Capture & remove DSH's static light/dark whale `<link rel="icon">` tags so they cannot
  // override our dynamic tab icon via `prefers-color-scheme` media queries.
  const originalLinks = Array.from(
    head.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]:not([data-lh-favicon])'),
  ).map((el) => ({
    el,
    parent: el.parentNode,
    nextSibling: el.nextSibling,
  }))
  for (const item of originalLinks) {
    item.el.remove()
  }

  const idleSvgUri = buildFaviconSvgDataUri()
  const lightSvgUri = buildFaviconSvgDataUri(FAVICON_DOT_LIGHT)
  const darkSvgUri = buildFaviconSvgDataUri(FAVICON_DOT_DARK)

  let idleFrame: FaviconFrame = { href: idleSvgUri, type: 'image/svg+xml' }
  let lightFrame: FaviconFrame = { href: lightSvgUri, type: 'image/svg+xml' }
  let darkFrame: FaviconFrame = { href: darkSvgUri, type: 'image/svg+xml' }

  const linkEl = document.createElement('link')
  linkEl.rel = 'icon'
  linkEl.dataset.lhFavicon = 'true'
  linkEl.type = idleFrame.type
  linkEl.href = idleFrame.href
  head.appendChild(linkEl)

  let disposed = false
  let working = false
  let blinkLight = true
  let blinkTimer: ReturnType<typeof setInterval> | null = null

  const applyFrame = () => {
    if (disposed) return
    const frame = working ? (blinkLight ? lightFrame : darkFrame) : idleFrame
    if (linkEl.type !== frame.type) linkEl.type = frame.type
    if (linkEl.href !== frame.href) linkEl.href = frame.href
  }

  // Upgrade SVG frames to 64x64 PNG data URIs asynchronously for maximally reliable
  // blinking in Chromium/Chrome tab bars.
  void Promise.all([
    rasterizeSvgToPng(idleSvgUri),
    rasterizeSvgToPng(lightSvgUri),
    rasterizeSvgToPng(darkSvgUri),
  ]).then(([idlePng, lightPng, darkPng]) => {
    if (disposed) return
    if (idlePng) idleFrame = { href: idlePng, type: 'image/png' }
    if (lightPng) lightFrame = { href: lightPng, type: 'image/png' }
    if (darkPng) darkFrame = { href: darkPng, type: 'image/png' }
    applyFrame()
  })

  const setWorking = (nextWorking: boolean) => {
    if (disposed || nextWorking === working) return
    working = nextWorking
    if (blinkTimer) {
      clearInterval(blinkTimer)
      blinkTimer = null
    }
    if (working) {
      blinkLight = true
      applyFrame()
      blinkTimer = setInterval(() => {
        blinkLight = !blinkLight
        applyFrame()
      }, BLINK_INTERVAL_MS)
    } else {
      blinkLight = true
      applyFrame()
    }
  }

  const dispose = () => {
    if (disposed) return
    disposed = true
    if (blinkTimer) {
      clearInterval(blinkTimer)
      blinkTimer = null
    }
    linkEl.remove()
    for (const item of originalLinks) {
      if (item.parent) {
        if (item.nextSibling && item.nextSibling.parentNode === item.parent) {
          item.parent.insertBefore(item.el, item.nextSibling)
        } else {
          item.parent.appendChild(item.el)
        }
      }
    }
    if (activeController === controller) {
      activeController = null
    }
  }

  const controller: DynamicFaviconController = { setWorking, dispose }
  activeController = controller
  return controller
}
