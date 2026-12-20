/**
 * Aurora Glass — Host half.
 *
 * Owns one small JSON state file and optional local wallpaper images under
 * ~/.dsh/aurora-glass/. Everything is served over same-origin loopback HTTP
 * with Host + Origin guards, so no other origin can reach it.
 *
 * Routes:
 *   GET|POST /state-v2            -> validated profile
 *   POST     /upload-v2           -> raw image body -> stored file + url
 *   GET      /media-v2/<file>     -> serves a stored wallpaper image
 */

import { createReadStream, promises as fs } from 'node:fs'
import { homedir } from 'node:os'
import { extname, join } from 'node:path'
import { randomUUID } from 'node:crypto'

const BASE = '/plugins/aurora-glass'
const V = '-v3'
const PIXIV_API = 'https://api.lolicon.app/setu/v2?r18=0&num=1&size=regular'
const STATE_LIMIT = 256 * 1024
const IMAGE_LIMIT = 20 * 1024 * 1024
const ROOT = join(homedir(), '.dsh', 'aurora-glass')
const STATE_PATH = join(ROOT, 'state.json')
const MEDIA_DIR = join(ROOT, 'media')

const DEFAULT_CONFIG = Object.freeze({
  enabled: true,
  preset: 'aurora',
  customUrl: '',
  wallpaperOpacity: 0.72,
  blur: 18,
  glassOpacity: 0.5,
  saturation: 150,
  tint: 'auto',
  radius: 18,
  glow: 0.35,
  brightness: 1,
  overlayOpacity: 0.88,
  webKey: 0,
  pixivUrl: '',
})

const PRESETS = new Set(['aurora', 'dusk', 'ocean', 'forest', 'nebula', 'sakura', 'loli', 'bing', 'pixiv', 'custom'])
const TINTS = new Set(['auto', 'light', 'dark'])
const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.avif'])
const MIME = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif', '.avif': 'image/avif',
}

function json(res, status, body) {
  const payload = JSON.stringify(body)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'Cache-Control': 'no-store',
  })
  res.end(payload)
}

function isLoopback(hostname) {
  const name = String(hostname).toLowerCase().replace(/^\[|\]$/gu, '')
  return name === '127.0.0.1' || name === 'localhost' || name === '::1'
}

function guard(req, res) {
  const host = req.headers.host
  if (typeof host === 'string' && host.length > 0 && !isLoopback(host.replace(/:\d+$/u, ''))) {
    json(res, 403, { error: 'host-not-trusted' }); return false
  }
  const origin = req.headers.origin
  if (typeof origin === 'string' && origin.length > 0) {
    try {
      if (!isLoopback(new URL(origin).hostname)) { json(res, 403, { error: 'origin-not-trusted' }); return false }
    } catch { json(res, 403, { error: 'origin-not-trusted' }); return false }
  }
  return true
}

function safeMessage(error) {
  return (error instanceof Error ? error.message : String(error)).slice(0, 400)
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > limit) { reject(new Error('request body too large')); req.destroy(); return }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

function clamp(value, min, max, fallback) {
  const number = Number(value)
  if (!Number.isFinite(number)) return fallback
  return Math.min(max, Math.max(min, number))
}

/** Accept http(s) and data:image URLs, plus our own local media URLs. */
function sanitizeUrl(value) {
  if (typeof value !== 'string') return ''
  const text = value.trim()
  if (text.length === 0 || text.length > 8000) return ''
  if (/^(https?:\/\/|data:image\/)/iu.test(text)) return text
  if (text.startsWith(`${BASE}/media${V}/`)) return text
  return ''
}

function sanitizeConfig(raw) {
  const source = raw !== null && typeof raw === 'object' ? raw : {}
  return {
    enabled: source.enabled === false ? false : true,
    preset: PRESETS.has(source.preset) ? source.preset : DEFAULT_CONFIG.preset,
    customUrl: sanitizeUrl(source.customUrl),
    wallpaperOpacity: clamp(source.wallpaperOpacity, 0, 1, DEFAULT_CONFIG.wallpaperOpacity),
    blur: clamp(source.blur, 0, 40, DEFAULT_CONFIG.blur),
    glassOpacity: clamp(source.glassOpacity, 0.05, 1, DEFAULT_CONFIG.glassOpacity),
    saturation: clamp(source.saturation, 100, 220, DEFAULT_CONFIG.saturation),
    tint: TINTS.has(source.tint) ? source.tint : DEFAULT_CONFIG.tint,
    radius: clamp(source.radius, 0, 32, DEFAULT_CONFIG.radius),
    glow: clamp(source.glow, 0, 1, DEFAULT_CONFIG.glow),
    brightness: clamp(source.brightness, 0.4, 1.8, DEFAULT_CONFIG.brightness),
    overlayOpacity: clamp(source.overlayOpacity, 0.05, 1, DEFAULT_CONFIG.overlayOpacity),
    webKey: clamp(source.webKey, 0, 1e9, DEFAULT_CONFIG.webKey),
    pixivUrl: sanitizeUrl(source.pixivUrl),
  }
}

async function readProfile() {
  try {
    const parsed = JSON.parse(await fs.readFile(STATE_PATH, 'utf8'))
    return { version: 1, config: sanitizeConfig(parsed?.config) }
  } catch {
    return { version: 1, config: { ...DEFAULT_CONFIG } }
  }
}

let writeQueue = Promise.resolve()
function writeProfile(profile) {
  const run = async () => {
    await fs.mkdir(ROOT, { recursive: true })
    const temp = `${STATE_PATH}.${randomUUID().replace(/-/gu, '')}.tmp`
    await fs.writeFile(temp, JSON.stringify(profile, null, 2), 'utf8')
    await fs.rename(temp, STATE_PATH)
  }
  const next = writeQueue.then(run, run)
  writeQueue = next.catch(() => {})
  return next
}

async function handleState(req, res) {
  if (!guard(req, res)) return
  if (req.method === 'GET' || req.method === 'HEAD') { json(res, 200, await readProfile()); return }
  if (req.method !== 'POST') { json(res, 405, { error: 'method not allowed' }); return }
  let body
  try { body = JSON.parse((await readBody(req, STATE_LIMIT)).toString('utf8')) }
  catch (error) { json(res, 400, { error: safeMessage(error) }); return }
  const current = await readProfile()
  const next = {
    version: 1,
    config: sanitizeConfig(body?.config === undefined ? current.config : { ...current.config, ...body.config }),
  }
  await writeProfile(next)
  json(res, 200, next)
}

/** Store one uploaded image. The client filename never becomes a path component. */
async function handleUpload(req, res) {
  if (!guard(req, res)) return
  if (req.method !== 'POST') { json(res, 405, { error: 'method not allowed' }); return }
  const name = typeof req.headers['x-file-name'] === 'string' ? decodeURIComponent(req.headers['x-file-name']) : ''
  let ext = extname(name).toLowerCase()
  if (!IMAGE_EXT.has(ext)) {
    const mime = String(req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase()
    ext = mime === 'image/png' ? '.png' : mime === 'image/jpeg' ? '.jpg'
      : mime === 'image/webp' ? '.webp' : mime === 'image/gif' ? '.gif' : ''
  }
  if (!IMAGE_EXT.has(ext)) { json(res, 415, { error: 'unsupported-image-type' }); return }
  let buffer
  try { buffer = await readBody(req, IMAGE_LIMIT) }
  catch (error) { json(res, 413, { error: safeMessage(error) }); return }
  if (buffer.length === 0) { json(res, 400, { error: 'empty-file' }); return }
  await fs.mkdir(MEDIA_DIR, { recursive: true })
  const id = randomUUID().replace(/-/gu, '')
  const file = `${id}${ext}`
  await fs.writeFile(join(MEDIA_DIR, file), buffer)
  json(res, 200, { url: `${BASE}/media${V}/${file}`, bytes: buffer.length })
}

/** Fetch a random Pixiv image URL through the Host, avoiding browser CORS. */
async function handlePixiv(req, res) {
  if (!guard(req, res)) return
  if (req.method !== 'GET' && req.method !== 'HEAD') { json(res, 405, { error: 'method not allowed' }); return }
  const response = await fetch(PIXIV_API, {
    headers: { 'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json' },
    signal: AbortSignal.timeout(15000),
  })
  if (!response.ok) { json(res, 502, { error: `upstream HTTP ${response.status}` }); return }
  const data = await response.json()
  const item = data && Array.isArray(data.data) && data.data[0]
  const raw = item && item.urls && (item.urls.regular || item.urls.original)
  if (!raw) { json(res, 502, { error: (data && data.error) || 'no image' }); return }
  json(res, 200, { url: raw })
}

async function serveMedia(req, res, pathname) {
  if (!guard(req, res)) return
  if (req.method !== 'GET' && req.method !== 'HEAD') { json(res, 405, { error: 'method not allowed' }); return }
  const file = pathname.slice(`${BASE}/media${V}/`.length)
  if (!/^[A-Za-z0-9]+\.[a-z0-9]{1,5}$/u.test(file)) { json(res, 404, { error: 'not found' }); return }
  const target = join(MEDIA_DIR, file)
  let stat
  try { stat = await fs.stat(target) } catch { json(res, 404, { error: 'not found' }); return }
  const headers = {
    'Content-Type': MIME[extname(file)] ?? 'application/octet-stream',
    'Content-Length': stat.size,
    'Cache-Control': 'private, max-age=31536000, immutable',
  }
  res.writeHead(200, headers)
  if (req.method === 'HEAD') { res.end(); return }
  createReadStream(target).pipe(res)
}

export const inject = ['webServer']

export function apply(ctx) {
  ctx.effect(() => {
    const offs = []
    const add = (kind, path, handler) => offs.push(ctx.webServer.register({ kind, path, handler }))
    add('exact', `${BASE}/state${V}`, (req, res) => {
      handleState(req, res).catch((error) => { try { json(res, 500, { error: safeMessage(error) }) } catch { /* gone */ } })
    })
    add('exact', `${BASE}/upload${V}`, (req, res) => {
      handleUpload(req, res).catch((error) => { try { json(res, 500, { error: safeMessage(error) }) } catch { /* gone */ } })
    })
    add('exact', `${BASE}/pixiv${V}`, (req, res) => {
      handlePixiv(req, res).catch((error) => { try { json(res, 500, { error: safeMessage(error) }) } catch { /* gone */ } })
    })
    add('prefix', `${BASE}/media${V}`, (req, res) => {
      const pathname = new URL(req.url ?? '/', 'http://127.0.0.1').pathname
      serveMedia(req, res, pathname).catch((error) => { try { json(res, 500, { error: safeMessage(error) }) } catch { /* gone */ } })
    })
    return () => { for (const off of offs) { try { off() } catch { /* best effort */ } } }
  }, 'aurora-glass: routes')
}
