// Serves the finished page on this computer, as GitHub Pages does: below /zumala/, so an address that only works at the top of a site is
// noticed here.
//   node tools/serve.mjs                        dist/ at http://localhost:4720/zumala/
//   PORT=4721 node tools/serve.mjs dist-test    another port, another folder
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const BELOW = '/zumala/'
const TYPES = {
  '.css': 'text/css', '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.md': 'text/markdown',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
}

/** port 0: any free one. asked: every path that somebody has asked for. */
export async function serve(folder, port = 0) {
  const top = resolve(folder instanceof URL ? fileURLToPath(folder) : folder) + sep, asked = []

  async function find(path) {
    if (!path.startsWith(BELOW)) return
    try {
      const file = join(top, decodeURIComponent(path.slice(BELOW.length)) || 'index.html')
      return file.startsWith(top) ? { type: TYPES[extname(file)] ?? 'application/octet-stream', data: await readFile(file) } : undefined
    } catch { /* not there, or no name at all */ }
  }
  const server = createServer(async (request, answer) => {
    const { pathname } = new URL(request.url, 'http://localhost')
    asked.push(pathname)
    if (pathname + '/' === BELOW || pathname === '/') return answer.writeHead(302, { location: BELOW }).end()
    const found = await find(pathname)
    if (!found) return answer.writeHead(404, { 'content-type': 'text/plain' }).end('There is no such file.')
    const etag = `"${createHash('sha256').update(found.data).digest('hex').slice(0, 16)}"`, headers = {
      etag,
      'cache-control': 'max-age=600',
      vary: 'Accept', // as many servers say. What a browser has kept for work without the internet has to be found all the same.
      'content-type': /^(text|application\/json)/.test(found.type) ? `${found.type}; charset=utf-8` : found.type,
    }
    if (request.headers['if-none-match'] === etag) answer.writeHead(304, headers).end()
    else answer.writeHead(200, headers).end(found.data)
  })
  await new Promise((done, failed) => server.on('error', failed).listen(port, 'localhost', done))
  const close = () => new Promise(done => { server.close(done); server.closeAllConnections() })
  return { address: `http://localhost:${server.address().port}${BELOW}`, asked, close }
}

if (import.meta.main) {
  const folder = process.argv[2] ?? 'dist', port = Number(process.env.PORT ?? 4720)
  if (!existsSync(folder)) { console.error(`${folder} is not there yet: npm run build`); process.exit(1) }
  const { address } = await serve(folder, port).catch(({ code, message }) => {
    console.error(code === 'EADDRINUSE' ? `Port ${port} is taken. Choose another one: PORT=${port + 1} npm run serve` : message)
    process.exit(1)
  })
  console.log(`${address}     Ctrl C ends it. The page keeps itself for work without the internet: after a new build, load it twice.`)
}
