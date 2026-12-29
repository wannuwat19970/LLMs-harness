/**
 * Local zero-config WebSearchProvider for DSH's `ctx.web` seam (`llms-harness-search`).
 *
 * Provider chain (zero DeepSeek account required, zero CAPTCHA bypass):
 * 1. Optional local SearXNG (`process.env.SEARXNG_URL`, e.g. `http://127.0.0.1:8888`)
 * 2. Optional Brave Search API (`process.env.BRAVE_API_KEY`)
 * 3. DuckDuckGo HTML / Lite endpoints (no-JS endpoints intended for lightweight clients)
 * 4. DuckDuckGo Instant Answer JSON API + Wikipedia Open Search API (reliable public JSON fallback)
 */

export interface WebSearchSource {
  readonly url: string
  readonly title?: string
  readonly snippet?: string
  readonly summary?: string
  readonly publishedAt?: string
}

export interface WebSearchRequest {
  readonly query: string
  readonly maxResults?: number
  readonly llmProvider?: string
}

export interface WebSearchResult {
  readonly content?: string
  readonly sources: readonly WebSearchSource[]
  readonly truncated: boolean
}

export interface WebSearchProviderLike {
  readonly id: string
  readonly title?: string
  readonly description?: Record<string, string>
  available(): boolean
  search(request: WebSearchRequest, signal?: AbortSignal): Promise<WebSearchResult>
}

const DEFAULT_UA =
  'Mozilla/5.0 (X11; Linux x86_64; rv:136.0) Gecko/20100101 Firefox/136.0'

const SEARCH_CACHE_TTL_MS = 10 * 60 * 1000
const SEARCH_CACHE_MAX_ENTRIES = 200
const DDG_MIN_GAP_MS = 380
const DDG_CHALLENGE_BACKOFF_MS = 2_500

/** Polite serialized pacer for DuckDuckGo HTML/Lite so batched multi-query searches don't burst-trip DDG throttling. */
let ddgQueueTail: Promise<void> = Promise.resolve()
let ddgNextAllowedAt = 0

async function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return
  if (signal?.aborted) throw signal.reason ?? new Error('Search aborted')
  await new Promise<void>((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer)
      reject(signal?.reason ?? new Error('Search aborted'))
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

async function runDdgPaced<T>(fn: () => Promise<T>, signal?: AbortSignal): Promise<T> {
  const prev = ddgQueueTail
  let release!: () => void
  ddgQueueTail = new Promise<void>((resolve) => {
    release = resolve
  })
  await prev
  try {
    const waitMs = ddgNextAllowedAt - Date.now()
    if (waitMs > 0) {
      await sleepWithAbort(waitMs, signal)
    }
    ddgNextAllowedAt = Date.now() + DDG_MIN_GAP_MS
    return await fn()
  } finally {
    release()
  }
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  rsquo: '’',
  lsquo: '‘',
  rdquo: '”',
  ldquo: '“',
}

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
      const code = parseInt(hex, 16)
      return Number.isFinite(code) ? String.fromCodePoint(code) : ''
    })
    .replace(/&#([0-9]+);/g, (_m, dec) => {
      const code = parseInt(dec, 10)
      return Number.isFinite(code) ? String.fromCodePoint(code) : ''
    })
    .replace(/&([a-zA-Z]+);/g, (m, name: string) => NAMED_ENTITIES[name.toLowerCase()] ?? m)
}

export function stripHtmlTags(input: string): string {
  return decodeHtmlEntities(input.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim()
}

export function unwrapDdgRedirectUrl(rawHref: string): string | undefined {
  const href = decodeHtmlEntities(rawHref).trim()
  if (!href) return undefined
  if (href.startsWith('http://') || href.startsWith('https://')) {
    try {
      const u = new URL(href)
      if (u.hostname.endsWith('duckduckgo.com') && u.pathname.startsWith('/l/')) {
        const uddg = u.searchParams.get('uddg')
        if (uddg && (uddg.startsWith('http://') || uddg.startsWith('https://'))) {
          return uddg
        }
        return undefined
      }
      return href
    } catch {
      return undefined
    }
  }
  if (href.startsWith('//')) {
    return unwrapDdgRedirectUrl(`https:${href}`)
  }
  if (href.startsWith('/l/?')) {
    return unwrapDdgRedirectUrl(`https://duckduckgo.com${href}`)
  }
  return undefined
}

/**
 * Parse results from `https://html.duckduckgo.com/html/` HTML markup.
 * Returns `{ sources, challenged }` where `challenged` is true if DDG served an anti-bot page.
 */
export function parseDuckDuckGoHtml(html: string): {
  sources: WebSearchSource[]
  challenged: boolean
} {
  const lower = html.toLowerCase()
  if (
    lower.includes('anomaly-modal') ||
    lower.includes('bots use duckduckgo too') ||
    lower.includes('select all squares')
  ) {
    return { sources: [], challenged: true }
  }

  const sources: WebSearchSource[] = []
  const seen = new Set<string>()

  // Match result blocks in html.duckduckgo.com/html/
  const linkRe =
    /<a\b[^>]*class="[^"]*\bresult__a\b[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi
  const snippetRe =
    /<(?:a|div|span)\b[^>]*class="[^"]*\bresult__snippet\b[^"]*"[^>]*>([\s\S]*?)<\/(?:a|div|span)>/gi

  const linkMatches: Array<{ index: number; href: string; title: string }> = []
  let m: RegExpExecArray | null
  while ((m = linkRe.exec(html)) !== null) {
    linkMatches.push({
      index: m.index,
      href: m[1] ?? '',
      title: stripHtmlTags(m[2] ?? ''),
    })
  }

  const snippetMatches: Array<{ index: number; snippet: string }> = []
  while ((m = snippetRe.exec(html)) !== null) {
    snippetMatches.push({
      index: m.index,
      snippet: stripHtmlTags(m[1] ?? ''),
    })
  }

  for (let i = 0; i < linkMatches.length; i++) {
    const item = linkMatches[i]!
    const nextStart = linkMatches[i + 1]?.index ?? html.length
    const url = unwrapDdgRedirectUrl(item.href)
    if (!url || seen.has(url)) continue
    // Skip DuckDuckGo ad redirects
    if (url.includes('duckduckgo.com/y.js')) continue
    seen.add(url)

    const matchedSnippet = snippetMatches.find(
      (s) => s.index > item.index && s.index < nextStart,
    )?.snippet

    sources.push({
      url,
      ...(item.title ? { title: item.title } : {}),
      ...(matchedSnippet ? { snippet: matchedSnippet } : {}),
    })
  }

  return { sources, challenged: false }
}

/**
 * Parse results from `https://lite.duckduckgo.com/lite/` table markup.
 */
export function parseDuckDuckGoLiteHtml(html: string): {
  sources: WebSearchSource[]
  challenged: boolean
} {
  const lower = html.toLowerCase()
  if (lower.includes('anomaly-modal') || lower.includes('bots use duckduckgo too')) {
    return { sources: [], challenged: true }
  }

  const sources: WebSearchSource[] = []
  const seen = new Set<string>()
  const linkRe =
    /<a\b[^>]*class="[^"]*\bresult-link\b[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi
  const snippetRe =
    /<td\b[^>]*class="[^"]*\bresult-snippet\b[^"]*"[^>]*>([\s\S]*?)<\/td>/gi

  const links: Array<{ index: number; href: string; title: string }> = []
  let m: RegExpExecArray | null
  while ((m = linkRe.exec(html)) !== null) {
    links.push({
      index: m.index,
      href: m[1] ?? '',
      title: stripHtmlTags(m[2] ?? ''),
    })
  }
  const snippets: Array<{ index: number; snippet: string }> = []
  while ((m = snippetRe.exec(html)) !== null) {
    snippets.push({
      index: m.index,
      snippet: stripHtmlTags(m[1] ?? ''),
    })
  }

  for (let i = 0; i < links.length; i++) {
    const item = links[i]!
    const nextStart = links[i + 1]?.index ?? html.length
    const url = unwrapDdgRedirectUrl(item.href)
    if (!url || seen.has(url) || url.includes('duckduckgo.com/y.js')) continue
    seen.add(url)
    const snippet = snippets.find((s) => s.index > item.index && s.index < nextStart)?.snippet
    sources.push({
      url,
      ...(item.title ? { title: item.title } : {}),
      ...(snippet ? { snippet } : {}),
    })
  }

  return { sources, challenged: false }
}

/**
 * Lightweight HTML -> readable Markdown converter for `web_fetch` in Lite/No Workspace sessions.
 */
export function htmlToReadableMarkdown(html: string): string {
  let text = html
  // Remove scripts, styles, noscript, svg, template blocks
  text = text.replace(/<(script|style|noscript|svg|template|iframe)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
  text = text.replace(/<!--[\s\S]*?-->/g, '')

  // Convert headings, links, list items, breaks, and paragraphs
  text = text.replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (_m, lvl: string, inner: string) => {
    const clean = stripHtmlTags(inner)
    return clean ? `\n\n${'#'.repeat(Number(lvl))} ${clean}\n\n` : ''
  })
  text = text.replace(
    /<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi,
    (_m, href: string, inner: string) => {
      const label = stripHtmlTags(inner)
      const cleanHref = decodeHtmlEntities(href).trim()
      if (!label) return ''
      if (cleanHref.startsWith('http://') || cleanHref.startsWith('https://')) {
        return `[${label}](${cleanHref})`
      }
      return label
    },
  )
  text = text.replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, (_m, inner: string) => {
    const clean = stripHtmlTags(inner)
    return clean ? `\n- ${clean}` : ''
  })
  text = text.replace(/<br\s*\/?>/gi, '\n')
  text = text.replace(/<\/(?:p|div|section|article|tr|blockquote|pre)>/gi, '\n\n')
  text = text.replace(/<[^>]+>/g, ' ')
  text = decodeHtmlEntities(text)
  text = text
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return text
}

async function fetchTextWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  outerSignal?: AbortSignal,
): Promise<{ status: number; text: string }> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(new Error('Search request timed out')), timeoutMs)
  const onOuterAbort = () => controller.abort(outerSignal?.reason)
  outerSignal?.addEventListener('abort', onOuterAbort, { once: true })

  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
    })
    const text = await res.text()
    return { status: res.status, text }
  } finally {
    clearTimeout(timer)
    outerSignal?.removeEventListener('abort', onOuterAbort)
  }
}

async function searchViaSearxng(
  baseUrl: string,
  query: string,
  maxResults: number,
  signal?: AbortSignal,
): Promise<WebSearchResult | null> {
  const endpoint = `${baseUrl.replace(/\/+$/, '')}/search?q=${encodeURIComponent(query)}&format=json&language=en`
  const { status, text } = await fetchTextWithTimeout(
    endpoint,
    { headers: { accept: 'application/json', 'user-agent': DEFAULT_UA } },
    10_000,
    signal,
  )
  if (status < 200 || status >= 300) return null
  const parsed = JSON.parse(text) as {
    results?: Array<{ url?: string; title?: string; content?: string; publishedDate?: string }>
  }
  const sources: WebSearchSource[] = []
  const seen = new Set<string>()
  for (const r of parsed.results ?? []) {
    if (!r.url || seen.has(r.url)) continue
    seen.add(r.url)
    sources.push({
      url: r.url,
      ...(r.title ? { title: r.title.trim() } : {}),
      ...(r.content ? { snippet: r.content.trim() } : {}),
      ...(r.publishedDate ? { publishedAt: r.publishedDate } : {}),
    })
    if (sources.length >= maxResults) break
  }
  return sources.length > 0 ? { sources, truncated: (parsed.results?.length ?? 0) > sources.length } : null
}

async function searchViaBraveApi(
  apiKey: string,
  query: string,
  maxResults: number,
  signal?: AbortSignal,
): Promise<WebSearchResult | null> {
  const endpoint = `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=${Math.min(20, maxResults)}`
  const { status, text } = await fetchTextWithTimeout(
    endpoint,
    {
      headers: {
        accept: 'application/json',
        'x-subscription-token': apiKey,
        'user-agent': DEFAULT_UA,
      },
    },
    10_000,
    signal,
  )
  if (status < 200 || status >= 300) return null
  const parsed = JSON.parse(text) as {
    web?: { results?: Array<{ url?: string; title?: string; description?: string; age?: string }> }
  }
  const raw = parsed.web?.results ?? []
  const sources: WebSearchSource[] = []
  for (const r of raw.slice(0, maxResults)) {
    if (!r.url) continue
    sources.push({
      url: r.url,
      ...(r.title ? { title: r.title } : {}),
      ...(r.description ? { snippet: stripHtmlTags(r.description) } : {}),
    })
  }
  return sources.length > 0 ? { sources, truncated: raw.length > sources.length } : null
}

async function searchViaDuckDuckGoHtml(
  query: string,
  maxResults: number,
  signal?: AbortSignal,
): Promise<WebSearchResult | null> {
  return runDdgPaced(async () => {
    const body = `q=${encodeURIComponent(query)}&kl=wt-wt`
    const { status, text } = await fetchTextWithTimeout(
      'https://html.duckduckgo.com/html/',
      {
        method: 'POST',
        headers: {
          'content-type': 'application/x-www-form-urlencoded',
          'accept': 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
          'accept-language': 'en-US,en;q=0.9',
          'user-agent': DEFAULT_UA,
        },
        body,
      },
      12_000,
      signal,
    )
    if (status === 200) {
      const parsed = parseDuckDuckGoHtml(text)
      if (!parsed.challenged && parsed.sources.length > 0) {
        return {
          sources: parsed.sources.slice(0, maxResults),
          truncated: parsed.sources.length > maxResults,
        }
      }
      if (parsed.challenged) {
        ddgNextAllowedAt = Math.max(ddgNextAllowedAt, Date.now() + DDG_CHALLENGE_BACKOFF_MS)
      }
    } else if (status === 202 || status === 429) {
      ddgNextAllowedAt = Math.max(ddgNextAllowedAt, Date.now() + DDG_CHALLENGE_BACKOFF_MS)
    }

    // Try DDG Lite endpoint as lightweight secondary after a brief pause
    await sleepWithAbort(220, signal)
    const liteRes = await fetchTextWithTimeout(
      `https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(query)}`,
      {
        method: 'GET',
        headers: {
          'accept': 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
          'accept-language': 'en-US,en;q=0.9',
          'user-agent': DEFAULT_UA,
        },
      },
      10_000,
      signal,
    )
    if (liteRes.status === 200) {
      const parsedLite = parseDuckDuckGoLiteHtml(liteRes.text)
      if (!parsedLite.challenged && parsedLite.sources.length > 0) {
        return {
          sources: parsedLite.sources.slice(0, maxResults),
          truncated: parsedLite.sources.length > maxResults,
        }
      }
      if (parsedLite.challenged) {
        ddgNextAllowedAt = Math.max(ddgNextAllowedAt, Date.now() + DDG_CHALLENGE_BACKOFF_MS)
      }
    } else if (liteRes.status === 202 || liteRes.status === 429) {
      ddgNextAllowedAt = Math.max(ddgNextAllowedAt, Date.now() + DDG_CHALLENGE_BACKOFF_MS)
    }
    return null
  }, signal)
}

async function searchViaPublicJsonApis(
  query: string,
  maxResults: number,
  signal?: AbortSignal,
): Promise<WebSearchResult> {
  const sources: WebSearchSource[] = []
  const seen = new Set<string>()
  let answerContent: string | undefined

  const [ddgRes, wikiRes] = await Promise.allSettled([
    fetchTextWithTimeout(
      `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`,
      { headers: { accept: 'application/json', 'user-agent': DEFAULT_UA } },
      8_000,
      signal,
    ),
    fetchTextWithTimeout(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&utf8=1&srlimit=${Math.min(10, maxResults)}&srsearch=${encodeURIComponent(query)}`,
      { headers: { accept: 'application/json', 'user-agent': 'LLMsHarness/1.0 (local assistant)' } },
      8_000,
      signal,
    ),
  ])

  if (ddgRes.status === 'fulfilled' && ddgRes.value.status >= 200 && ddgRes.value.status < 300) {
    try {
      const data = JSON.parse(ddgRes.value.text) as {
        AbstractText?: string
        AbstractURL?: string
        Heading?: string
        RelatedTopics?: Array<{
          FirstURL?: string
          Text?: string
          Topics?: Array<{ FirstURL?: string; Text?: string }>
        }>
      }
      if (data.AbstractText && data.AbstractText.trim()) {
        answerContent = data.AbstractText.trim()
      }
      if (data.AbstractURL && !seen.has(data.AbstractURL)) {
        seen.add(data.AbstractURL)
        sources.push({
          url: data.AbstractURL,
          ...(data.Heading ? { title: data.Heading } : {}),
          ...(data.AbstractText ? { snippet: data.AbstractText } : {}),
        })
      }
      for (const topic of data.RelatedTopics ?? []) {
        const subItems = topic.Topics ? topic.Topics : [topic]
        for (const item of subItems) {
          if (!item.FirstURL || seen.has(item.FirstURL)) continue
          seen.add(item.FirstURL)
          sources.push({
            url: item.FirstURL,
            ...(item.Text ? { snippet: item.Text } : {}),
          })
          if (sources.length >= maxResults) break
        }
        if (sources.length >= maxResults) break
      }
    } catch {
      // Ignore JSON parse errors
    }
  }

  if (wikiRes.status === 'fulfilled' && wikiRes.value.status >= 200 && wikiRes.value.status < 300) {
    try {
      const data = JSON.parse(wikiRes.value.text) as {
        query?: {
          search?: Array<{ title?: string; snippet?: string; pageid?: number; timestamp?: string }>
        }
      }
      for (const item of data.query?.search ?? []) {
        if (!item.title) continue
        const url = `https://en.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/ /g, '_'))}`
        if (seen.has(url)) continue
        seen.add(url)
        sources.push({
          url,
          title: `${item.title} — Wikipedia`,
          ...(item.snippet ? { snippet: stripHtmlTags(item.snippet) } : {}),
          ...(item.timestamp ? { publishedAt: item.timestamp } : {}),
        })
        if (sources.length >= maxResults) break
      }
    } catch {
      // Ignore JSON parse errors
    }
  }

  return {
    ...(answerContent ? { content: answerContent } : {}),
    sources: sources.slice(0, maxResults),
    truncated: false,
  }
}

export function createLocalWebSearchProvider(): WebSearchProviderLike {
  const cache = new Map<string, { expiresAt: number; result: WebSearchResult }>()

  const getCached = (key: string): WebSearchResult | null => {
    const hit = cache.get(key)
    if (!hit) return null
    if (Date.now() > hit.expiresAt) {
      cache.delete(key)
      return null
    }
    return hit.result
  }

  const setCached = (key: string, result: WebSearchResult) => {
    if (result.sources.length === 0) return
    if (cache.size >= SEARCH_CACHE_MAX_ENTRIES) {
      const oldestKey = cache.keys().next().value
      if (oldestKey !== undefined) cache.delete(oldestKey)
    }
    cache.set(key, { expiresAt: Date.now() + SEARCH_CACHE_TTL_MS, result })
  }

  return {
    id: 'llms-harness-search',
    title: 'Local Web Search',
    description: {
      en: 'Free local web search using DuckDuckGo (with polite pacing, query cache, optional SearXNG / Brave API) and Wikipedia fallback.',
    },
    available: () => true,
    async search(request: WebSearchRequest, signal?: AbortSignal): Promise<WebSearchResult> {
      const query = request.query.trim()
      const maxResults = Math.max(1, Math.min(20, request.maxResults ?? 8))
      if (!query) {
        return { sources: [], truncated: false }
      }

      const cacheKey = `${query.toLowerCase()}::${maxResults}`
      const cached = getCached(cacheKey)
      if (cached) return cached

      // 1. Optional local SearXNG
      const searxngUrl = process.env.SEARXNG_URL?.trim()
      if (searxngUrl) {
        try {
          const res = await searchViaSearxng(searxngUrl, query, maxResults, signal)
          if (res && res.sources.length > 0) {
            setCached(cacheKey, res)
            return res
          }
        } catch {
          if (signal?.aborted) throw signal.reason ?? new Error('Search aborted')
        }
      }

      // 2. Optional Brave Search API
      const braveKey = process.env.BRAVE_API_KEY?.trim()
      if (braveKey) {
        try {
          const res = await searchViaBraveApi(braveKey, query, maxResults, signal)
          if (res && res.sources.length > 0) {
            setCached(cacheKey, res)
            return res
          }
        } catch {
          if (signal?.aborted) throw signal.reason ?? new Error('Search aborted')
        }
      }

      // 3. DuckDuckGo HTML / Lite (politely paced)
      try {
        const res = await searchViaDuckDuckGoHtml(query, maxResults, signal)
        if (res && res.sources.length > 0) {
          setCached(cacheKey, res)
          return res
        }
      } catch {
        if (signal?.aborted) throw signal.reason ?? new Error('Search aborted')
      }

      // 4. Open Public JSON APIs (DuckDuckGo Instant Answer + Wikipedia)
      const fallback = await searchViaPublicJsonApis(query, maxResults, signal)
      setCached(cacheKey, fallback)
      return fallback
    },
  }
}
