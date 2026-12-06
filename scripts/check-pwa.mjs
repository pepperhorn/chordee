import assert from 'node:assert/strict'
import { access, readFile } from 'node:fs/promises'
import { join } from 'node:path'

const dist = process.argv[2] ?? 'dist'
const read = (file) => readFile(join(dist, file), 'utf8')
const exists = (file) => access(join(dist, file))

const html = await read('index.html')
const manifests = html.match(/<link\b[^>]*\srel=["']manifest["'][^>]*>/gi) ?? []
assert.equal(manifests.length, 1, 'Expected one manifest link in index.html')
assert.match(manifests[0], /\shref=["']\/manifest\.webmanifest["']/, 'Expected the generated manifest URL')

const manifest = JSON.parse(await read('manifest.webmanifest'))
assert.equal(manifest.start_url, '/', 'Manifest should launch the editor')
assert.equal(manifest.scope, '/', 'Manifest should keep the root scope')

const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
const registers = scripts.filter(([, attrs]) => /\ssrc=["']\/registerSW\.js["']/.test(attrs))
assert.equal(registers.length, 1, 'Expected one registration script in index.html')
const registerCall = /\bserviceWorker\s*\.\s*register\s*\(/g
assert.ok(scripts.every(([, , body]) => !body.match(registerCall)), 'Unexpected inline registration')

const register = await read('registerSW.js')
assert.equal((register.match(registerCall) ?? []).length, 1, 'Expected one service worker registration')
assert.match(
  register,
  /serviceWorker\.register\(["']\/sw\.js["'],\s*\{\s*scope:\s*["']\/["']\s*\}\)/,
  'Expected the generated worker at root scope',
)

const worker = await read('sw.js')
const workbox = worker.match(/\bdefine\(\[["']\.\/(workbox-[\w-]+)["']\]/)?.[1]
assert.ok(workbox, 'Expected the generated Workbox module reference')
await exists(`${workbox}.js`)

const precache = worker.match(/\.precacheAndRoute\(\[(.*?)\]/s)?.[1] ?? ''
assert.match(precache, /\burl:\s*["']\/["']/, 'Expected the editor URL in the Workbox precache')
assert.match(
  worker,
  /\.NavigationRoute\(\w+\.createHandlerBoundToURL\(["']\/["']\)/,
  'Expected the editor navigation fallback',
)

console.log('PWA artifacts OK: one manifest, one /sw.js registration at /, and a precached / fallback')
