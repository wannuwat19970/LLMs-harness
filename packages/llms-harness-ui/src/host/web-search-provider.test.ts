import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  decodeHtmlEntities,
  htmlToReadableMarkdown,
  parseDuckDuckGoHtml,
  parseDuckDuckGoLiteHtml,
  unwrapDdgRedirectUrl,
} from './web-search-provider.ts'

describe('web-search-provider parsers & HTML conversion', () => {
  it('unwraps DuckDuckGo redirect URLs and decodes entities', () => {
    assert.equal(
      unwrapDdgRedirectUrl('//duckduckgo.com/l/?uddg=https%3A%2F%2Fexample.com%2Fdocs%3Fa%3D1&rut=abc'),
      'https://example.com/docs?a=1',
    )
    assert.equal(unwrapDdgRedirectUrl('https://openai.com/research'), 'https://openai.com/research')
    assert.equal(unwrapDdgRedirectUrl('javascript:void(0)'), undefined)
    assert.equal(decodeHtmlEntities('A &amp; B &ndash; &#39;C&#39; &#x2192; D'), "A & B – 'C' → D")
  })

  it('parses DuckDuckGo HTML search results cleanly and detects challenges', () => {
    const sampleHtml = `
      <div class="result">
        <a class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fdocs.python.org%2F3%2F">Python 3 <b>Documentation</b></a>
        <a class="result__snippet">Official Python 3 &amp; standard library docs.</a>
      </div>
      <div class="result">
        <a class="result__a" href="https://example.com/ad?duckduckgo.com/y.js">Ad Link</a>
      </div>
      <div class="result">
        <a class="result__a" href="https://pytorch.org/">PyTorch</a>
        <div class="result__snippet">Deep learning framework.</div>
      </div>
    `
    const parsed = parseDuckDuckGoHtml(sampleHtml)
    assert.equal(parsed.challenged, false)
    assert.equal(parsed.sources.length, 2)
    assert.equal(parsed.sources[0]?.url, 'https://docs.python.org/3/')
    assert.equal(parsed.sources[0]?.title, 'Python 3 Documentation')
    assert.equal(parsed.sources[0]?.snippet, 'Official Python 3 & standard library docs.')
    assert.equal(parsed.sources[1]?.url, 'https://pytorch.org/')

    const challenge = parseDuckDuckGoHtml('<div class="anomaly-modal">Unfortunately, bots use DuckDuckGo too.</div>')
    assert.equal(challenge.challenged, true)
    assert.equal(challenge.sources.length, 0)
  })

  it('parses DuckDuckGo Lite table markup cleanly', () => {
    const liteHtml = `
      <tr><td><a class="result-link" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Farchlinux.org%2F">Arch Linux</a></td></tr>
      <tr><td class="result-snippet">A simple, lightweight Linux distribution.</td></tr>
    `
    const parsed = parseDuckDuckGoLiteHtml(liteHtml)
    assert.equal(parsed.challenged, false)
    assert.equal(parsed.sources.length, 1)
    assert.equal(parsed.sources[0]?.url, 'https://archlinux.org/')
    assert.equal(parsed.sources[0]?.title, 'Arch Linux')
    assert.equal(parsed.sources[0]?.snippet, 'A simple, lightweight Linux distribution.')
  })

  it('converts HTML to readable Markdown while stripping scripts and styles', () => {
    const html = `
      <html><head><style>body{color:red}</style><script>alert(1)</script></head>
      <body>
        <h1>Hello World</h1>
        <p>Visit <a href="https://example.com">Example</a> for details.</p>
        <ul><li>First item</li><li>Second item</li></ul>
      </body></html>
    `
    const md = htmlToReadableMarkdown(html)
    assert.ok(!md.includes('alert(1)'))
    assert.ok(!md.includes('color:red'))
    assert.ok(md.includes('# Hello World'))
    assert.ok(md.includes('[Example](https://example.com)'))
    assert.ok(md.includes('- First item'))
    assert.ok(md.includes('- Second item'))
  })
})
