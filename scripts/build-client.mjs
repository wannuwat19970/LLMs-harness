import { build } from 'esbuild'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'

function writeIfChanged(filePath, content) {
  if (existsSync(filePath)) {
    try {
      const existing = readFileSync(filePath, 'utf8')
      if (existing === content) return false
    } catch {}
  }
  writeFileSync(filePath, content, 'utf8')
  return true
}

const ROOT = resolve(import.meta.dirname, '..')
const PKG_DIR = join(ROOT, 'packages', 'llms-harness-ui')
const PKG_JSON = JSON.parse(readFileSync(join(PKG_DIR, 'package.json'), 'utf8'))
const PKG_NAME = PKG_JSON.name

const PLATFORM_EXTERNALS = [
  'react',
  'react/jsx-runtime',
  'react-dom',
  'react-dom/client',
  '@deepseek-ai/cordis',
  'zod',
  '@tanstack/react-virtual',
  '@deepseek-ai/dsh-client-store',
  '@deepseek-ai/dsh-client-ui-slots',
  '@deepseek-ai/dsh-client-ui-primitives',
  '@deepseek-ai/dsh-client-ui-dockkit',
]

mkdirSync(join(PKG_DIR, 'lib'), { recursive: true })

// 1. Node host half (ESM) — only write to disk when content changes so client-only builds
// do not bump lib/index.js mtime and trigger DSH host HMR mid-session.
const hostResult = await build({
  entryPoints: [join(PKG_DIR, 'src', 'index.ts')],
  outfile: join(PKG_DIR, 'lib', 'index.js'),
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
  target: 'node22',
  external: ['@deepseek-ai/*'],
  sourcemap: true,
})
for (const out of hostResult.outputFiles) {
  writeIfChanged(out.path, out.text)
}

// 2. Browser client half (wrapped in window.__ModuleLoader__.load factory)
const clientResult = await build({
  entryPoints: [join(PKG_DIR, 'src', 'client', 'index.ts')],
  bundle: true,
  write: false,
  format: 'cjs',
  platform: 'browser',
  target: 'es2022',
  jsx: 'automatic',
  external: PLATFORM_EXTERNALS,
  define: {
    'process.env.NODE_ENV': '"production"',
  },
  minify: false,
})

const rawCjs = clientResult.outputFiles[0].text
const wrapped = [
  `window.__ModuleLoader__.load({`,
  `  id: ${JSON.stringify(PKG_NAME)},`,
  `  factory: (require) => {`,
  `    var module = { exports: {} };`,
  `    var exports = module.exports;`,
  `    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });`,
  rawCjs,
  `    return module.exports;`,
  `  }`,
  `});`,
  '',
].join('\n')

writeIfChanged(join(PKG_DIR, 'lib', 'client.js'), wrapped)

// 3. Standalone systemd reminder tick script (Node ESM, zero external deps)
const tickResult = await build({
  entryPoints: [join(PKG_DIR, 'src', 'reminder', 'tick.ts')],
  outfile: join(PKG_DIR, 'lib', 'reminder-tick.mjs'),
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
  target: 'node22',
  sourcemap: false,
})
for (const out of tickResult.outputFiles) {
  writeIfChanged(out.path, out.text)
}

// 4. Lazy-loaded 3D Constellation View star-map bundle (IIFE -> window.__LH_CONSTELLATION__)
const constellationResult = await build({
  entryPoints: [join(PKG_DIR, 'src', 'constellation', 'index.ts')],
  outfile: join(PKG_DIR, 'lib', 'constellation.js'),
  bundle: true,
  write: false,
  format: 'iife',
  globalName: '__LH_CONSTELLATION__',
  platform: 'browser',
  target: 'es2022',
  minify: true,
})
for (const out of constellationResult.outputFiles) {
  writeIfChanged(out.path, out.text)
}
const constellationBytes = Buffer.byteLength(constellationResult.outputFiles[0].text)

console.log(
  `Built ${PKG_NAME}: lib/index.js, lib/client.js (${Buffer.byteLength(wrapped)} bytes), lib/reminder-tick.mjs, & lib/constellation.js (${constellationBytes} bytes)`,
)
