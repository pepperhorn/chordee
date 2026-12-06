import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'

const sourceDir = resolve(import.meta.dirname, '../src/content/docs')
const outputDir = process.argv[2] ?? resolve(import.meta.dirname, '../dist')
const slugs = readdirSync(sourceDir, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
  .map((entry) => relative(sourceDir, join(entry.parentPath, entry.name)).replace(/\.md$/, '').replaceAll(sep, '/'))
  .sort()

if (slugs.length === 0) throw new Error('No source documents found in src/content/docs')

function readPage(file) {
  try {
    return readFileSync(file, 'utf8')
  } catch (error) {
    if (error.code === 'ENOENT') return ''
    throw error
  }
}

const indexFile = join(outputDir, 'docs', 'index.html')
const index = readPage(indexFile)
if (!index) throw new Error(`Missing docs index: ${indexFile}`)

const links = new Set(
  Array.from(index.matchAll(/<a(?=\s)[^>]*?\shref="([^"]+)"/g), ([, href]) => href.replace(/\/$/, '')),
)
const errors = []
for (const slug of slugs) {
  const route = `/docs/${slug}`
  const article = readPage(join(outputDir, 'docs', slug, 'index.html'))
  if (!/<article[\s>]/.test(article)) errors.push(`Missing rendered article: ${route}`)
  if (!links.has(route)) errors.push(`Missing docs index link: ${route}`)
}

if (errors.length) {
  console.error(errors.join('\n'))
  process.exitCode = 1
} else {
  console.log(`Docs index links to all ${slugs.length} rendered articles.`)
}
