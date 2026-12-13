// The production server (ADR-0002): the built app from dist/ plus the Houses API, on port 80 behind Caddy.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { handleApi } from './api'

const root = fileURLToPath(new URL('../dist/', import.meta.url))
const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
}

createServer(async (req, res) => {
  if (await handleApi(req, res)) return
  const path = normalize(decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname))
  // Any path without an extension is a route inside the app: serve index.html.
  const file = extname(path) ? join(root, path) : join(root, 'index.html')
  try {
    if (!file.startsWith(root)) throw new Error('outside dist')
    const body = await readFile(file)
    res.writeHead(200, {
      'Content-Type': types[extname(file)] ?? 'application/octet-stream',
      // Vite content-hashes /assets, so they can be cached forever; index.html, sw.js and the manifest keep their names.
      'Cache-Control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    })
    res.end(body)
  } catch {
    res.writeHead(404).end()
  }
}).listen(Number(process.env.PORT ?? 80))
