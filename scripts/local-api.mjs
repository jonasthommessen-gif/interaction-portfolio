/**
 * Local stand-in for Vercel /api during development.
 * Usage: npx tsx scripts/local-api.mjs
 * Loads .env.local / .env, serves handlers on http://127.0.0.1:3001
 */
import http from 'node:http'
import { existsSync, readFileSync } from 'node:fs'
import { resolve, dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { spawn } from 'node:child_process'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '..')

function loadEnvFile(file) {
  if (!existsSync(file)) return
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq < 0) continue
    const key = trimmed.slice(0, eq).trim()
    let val = trimmed.slice(eq + 1).trim()
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1)
    }
    if (!(key in process.env)) process.env[key] = val
  }
}

loadEnvFile(join(root, '.env.local'))
loadEnvFile(join(root, '.env'))

const PORT = Number(process.env.API_PORT || 3001)

function makeReq(nodeReq, url, body) {
  const query = Object.fromEntries(url.searchParams.entries())
  const parts = url.pathname.split('/').filter(Boolean)
  if (parts[0] === 'api' && parts[1] === 'projects' && parts[2] && parts[2] !== 'import-static' && parts[2] !== 'by-slug') {
    query.id = parts[2]
  }
  if (parts[0] === 'api' && parts[1] === 'projects' && parts[2] === 'by-slug' && parts[3]) {
    query.slug = decodeURIComponent(parts[3])
  }
  if (parts[0] === 'api' && parts[1] === 'sections' && parts[2]) {
    query.id = parts[2]
  }
  return {
    method: nodeReq.method,
    headers: nodeReq.headers,
    query,
    body,
    pipe(dest) {
      return nodeReq.pipe(dest)
    },
    on: (...args) => nodeReq.on(...args),
  }
}

function makeRes(nodeRes) {
  const res = {
    statusCode: 200,
    headersSent: false,
    status(code) {
      this.statusCode = code
      return this
    },
    setHeader(k, v) {
      nodeRes.setHeader(k, v)
      return this
    },
    json(payload) {
      if (!this.headersSent) {
        nodeRes.statusCode = this.statusCode
        nodeRes.setHeader('Content-Type', 'application/json')
        this.headersSent = true
        nodeRes.end(JSON.stringify(payload))
      }
    },
    end(chunk) {
      if (!this.headersSent) {
        nodeRes.statusCode = this.statusCode
        this.headersSent = true
        nodeRes.end(chunk)
      }
    },
  }
  return res
}

async function readBody(req) {
  const ctype = req.headers['content-type'] || ''
  if (ctype.includes('multipart/form-data')) return undefined
  const chunks = []
  for await (const c of req) chunks.push(c)
  const raw = Buffer.concat(chunks).toString('utf8')
  if (!raw) return undefined
  if (ctype.includes('application/json')) {
    try {
      return JSON.parse(raw)
    } catch {
      return raw
    }
  }
  return raw
}

async function loadHandler(rel) {
  const abs = join(root, rel)
  const mod = await import(pathToFileURL(abs).href)
  return mod.default
}

const routes = [
  ['GET', '/api/health', 'api/health.ts'],
  ['POST', '/api/auth/login', 'api/auth/login.ts'],
  ['POST', '/api/auth/logout', 'api/auth/logout.ts'],
  ['GET', '/api/auth/session', 'api/auth/session.ts'],
  ['GET', '/api/projects', 'api/projects/index.ts'],
  ['POST', '/api/projects', 'api/projects/index.ts'],
  ['POST', '/api/projects/import-static', 'api/projects/import-static.ts'],
  ['GET', /^\/api\/projects\/by-slug\/[^/]+$/, 'api/projects/by-slug/[slug].ts'],
  ['PATCH', /^\/api\/projects\/[^/]+$/, 'api/projects/[id].ts'],
  ['DELETE', /^\/api\/projects\/[^/]+$/, 'api/projects/[id].ts'],
  ['GET', '/api/sections', 'api/sections/index.ts'],
  ['POST', '/api/sections', 'api/sections/index.ts'],
  ['PATCH', /^\/api\/sections\/[^/]+$/, 'api/sections/[id].ts'],
  ['DELETE', /^\/api\/sections\/[^/]+$/, 'api/sections/[id].ts'],
  ['GET', '/api/settings', 'api/settings/index.ts'],
  ['PATCH', '/api/settings', 'api/settings/index.ts'],
  ['POST', '/api/media/upload', 'api/media/upload.ts'],
  ['POST', '/api/media/delete', 'api/media/delete.ts'],
]

function matchRoute(method, pathname) {
  for (const [m, pattern, file] of routes) {
    if (m !== method) continue
    if (typeof pattern === 'string' && pattern === pathname) return file
    if (pattern instanceof RegExp && pattern.test(pathname)) return file
  }
  return null
}

const tsxBin = join(root, 'node_modules/.bin/tsx')
if (!existsSync(tsxBin)) {
  console.error('tsx is required. Run: npm i -D tsx')
  process.exit(1)
}

if (!process.env.__LOCAL_API_TSX) {
  const child = spawn(tsxBin, [fileURLToPath(import.meta.url)], {
    stdio: 'inherit',
    env: { ...process.env, __LOCAL_API_TSX: '1' },
    cwd: root,
  })
  child.on('exit', (code) => process.exit(code ?? 0))
} else {
  const server = http.createServer(async (nodeReq, nodeRes) => {
    nodeRes.setHeader('Access-Control-Allow-Origin', nodeReq.headers.origin || 'http://127.0.0.1:5173')
    nodeRes.setHeader('Access-Control-Allow-Credentials', 'true')
    nodeRes.setHeader('Access-Control-Allow-Headers', 'content-type')
    nodeRes.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS')
    if (nodeReq.method === 'OPTIONS') {
      nodeRes.statusCode = 204
      nodeRes.end()
      return
    }
    try {
      const url = new URL(nodeReq.url || '/', `http://127.0.0.1:${PORT}`)
      const file = matchRoute(nodeReq.method || 'GET', url.pathname)
      if (!file) {
        nodeRes.statusCode = 404
        nodeRes.setHeader('Content-Type', 'application/json')
        nodeRes.end(JSON.stringify({ error: 'Not found', path: url.pathname }))
        return
      }
      const body = await readBody(nodeReq)
      const req = makeReq(nodeReq, url, body)
      const res = makeRes(nodeRes)
      const handler = await loadHandler(file)
      await handler(req, res)
      if (!res.headersSent) {
        nodeRes.statusCode = res.statusCode
        nodeRes.end()
      }
    } catch (err) {
      console.error(err)
      if (!nodeRes.headersSent) {
        nodeRes.statusCode = 500
        nodeRes.setHeader('Content-Type', 'application/json')
        nodeRes.end(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }))
      }
    }
  })

  server.listen(PORT, '127.0.0.1', () => {
    console.log(`Local API listening on http://127.0.0.1:${PORT}`)
  })
}
