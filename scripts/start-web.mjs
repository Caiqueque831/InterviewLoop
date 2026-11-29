import { spawn } from 'node:child_process'
import { createReadStream, existsSync } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { aiMiddleware } from '../server/vite-ai.mjs'

const app = fileURLToPath(new URL('../', import.meta.url))
const root = resolve(app, 'dist')
const port = Number(process.env.INTERVIEWLOOP_PORT || 5173)
const address = 'http://127.0.0.1:' + port
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.wasm': 'application/wasm' }
const routes = /^\/(?:|profile|prepare|review|mock|insights|settings|demo|interviews\/[^/]+\/(?:prepare|review))\/?$/
if (!existsSync(resolve(root, 'index.html'))) throw new Error('Build the website first with npm run build.')
if (existsSync(resolve(app, '.env.local'))) process.loadEnvFile(resolve(app, '.env.local'))
const api = aiMiddleware(process.env)
async function sendFile(req, res) {
  let pathname
  try { pathname = decodeURIComponent(new URL(req.url, address).pathname) } catch { res.writeHead(400).end(); return }
  const path = routes.test(pathname) ? resolve(root, 'index.html') : resolve(root, '.' + pathname)
  if (!['GET','HEAD'].includes(req.method) || !path.startsWith(root + sep) || pathname.includes('\\') || pathname.includes('\0')) {
    res.writeHead(404).end(); return
  }
  const info = await stat(path).catch(() => null)
  if (!info?.isFile()) { res.writeHead(404).end(); return }
  res.writeHead(200, { 'Content-Type': types[extname(path)] ?? 'application/octet-stream', 'Content-Length': info.size,
    'Cache-Control': 'no-cache', 'Permissions-Policy': 'microphone=(self), camera=(), geolocation=()' })
  if (req.method === 'HEAD') res.end()
  else createReadStream(path).on('error', () => res.destroy()).pipe(res)
}

const server = createServer((req, res) => {
  if (!['127.0.0.1:' + port, 'localhost:' + port].includes(req.headers.host)) { res.writeHead(403).end(); return }
  void api(req, res, () => { void sendFile(req, res).catch(() => res.destroy()) }).catch(() => res.destroy())
})
server.on('error', error => {
  console.error(error.code === 'EADDRINUSE' ? 'Port ' + port + ' is in use. Stop the earlier server with Ctrl+C and open this copy again.' : error.message)
  process.exitCode = 1
})
server.listen(port, '127.0.0.1', () => {
  console.log('InterviewLoop is ready at ' + address + '   (Ctrl+C to stop)')
  if (process.platform === 'win32' && process.argv.includes('--open')) {
    const browser = spawn('rundll32.exe', ['url.dll,FileProtocolHandler', address], { detached: true, stdio: 'ignore' })
    browser.on('error', () => console.log('Open ' + address + ' in your browser.'))
    browser.unref()
  }
})
