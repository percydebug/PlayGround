import { createReadStream, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const project = resolve(fileURLToPath(new URL('..', import.meta.url)))
const root = resolve(project, 'dist')
const port = Number(process.env.PORT || 3000)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error(`Invalid PORT: ${process.env.PORT}`)
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml' }

const server = createServer((request, response) => {
  let requested
  try { requested = decodeURIComponent(new URL(request.url, 'http://localhost').pathname) }
  catch { response.writeHead(400).end('Bad request'); return }
  const candidate = resolve(root, `.${requested}`)
  if (candidate !== root && !candidate.startsWith(root + sep)) { response.writeHead(403).end('Forbidden'); return }
  let file = candidate
  try {
    if (statSync(file).isDirectory()) file = resolve(file, 'index.html')
  } catch {
    if (!extname(requested)) file = resolve(root, 'index.html')
  }
  try {
    const info = statSync(file)
    if (!info.isFile() || !file.startsWith(root + sep)) throw new Error('not a file')
    response.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream', 'Content-Length': info.size, 'Cache-Control': 'no-cache' })
    createReadStream(file).pipe(response)
  } catch {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found')
  }
})

server.listen(port, '0.0.0.0', () => console.log(`Serving ${root} on http://0.0.0.0:${port}`))
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(() => process.exit(0)))
