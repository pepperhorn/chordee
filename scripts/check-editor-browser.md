# Local editor browser regression check

Use Node 22.23.5 and a built editor. Install the pinned optional browser runner
outside the checkout. This does not change the application dependencies or CI.
The PDF comparison needs Poppler's `pdfinfo` and `pdftoppm` on PATH.

```sh
npm ci
npm run check:docs
runner_dir=$(mktemp -d)
npm install --prefix "$runner_dir" --no-save --package-lock=false playwright@1.64.1
"$runner_dir/node_modules/.bin/playwright" install chromium
CHORDEE_BROWSER_MODULES="$runner_dir/node_modules" \
CHORDEE_BROWSER_PROOF="$(mktemp -d)" \
node scripts/check-editor-browser.mjs
```

The runner serves `dist` on port 5293 with HTTP caching disabled. It uses fresh
Chromium contexts, blocks external requests, and serves the read-only chart from
an intercepted local fixture. For offline checks the server drops connections
while the browser keeps its installed worker and Cache Storage. A separate
online context or normal preview cannot substitute for the warm offline reload.

The check saves request logs, the two unsigned downloads, rendered PNG pages and
JSON evidence under `CHORDEE_BROWSER_PROOF` (default
`/tmp/chordee-editor-browser`). Use a fresh directory for each run. Set
`CHORDEE_DIST` for an alternate built directory or `CHORDEE_BROWSER_PORT` if
5293 is busy. To open the static test server for a manual local preview, use
`node scripts/check-editor-browser.mjs --serve`.

The New Chart replay also uses an actual non-loopback HTTP origin where Chromium
has `getRandomValues` but no `randomUUID`. It uses the machine’s first non-loopback
IPv4 address by default. Set `CHORDEE_HTTP_HOST` to use a particular local
interface, or pass `--http-only` to run just this replay on a separate build.
