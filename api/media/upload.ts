import type { VercelRequest, VercelResponse } from '@vercel/node'
import Busboy from 'busboy'
import { requireAdmin } from '../_lib/auth.js'
import { hasObjectStorage, publicObjectUrl, uploadObject } from '../_lib/storage.js'
import { allowMethods, serverError } from '../_lib/http.js'
import { randomUUID } from 'node:crypto'

export const config = {
  api: {
    bodyParser: false,
  },
}

type UploadedFile = {
  filename: string
  mimeType: string
  buffer: Buffer
}

function parseMultipart(req: VercelRequest): Promise<{
  folder: string
  file: UploadedFile | null
}> {
  return new Promise((resolve, reject) => {
    const bb = Busboy({ headers: req.headers as Record<string, string> })
    let folder = 'projects'
    let file: UploadedFile | null = null
    const chunks: Buffer[] = []
    let filename = 'upload.bin'
    let mimeType = 'application/octet-stream'

    bb.on('field', (name, val) => {
      if (name === 'folder' && val.trim()) folder = val.trim().replace(/^\/+|\/+$/g, '')
    })
    bb.on('file', (_name, stream, info) => {
      filename = info.filename || filename
      mimeType = info.mimeType || mimeType
      stream.on('data', (d: Buffer) => chunks.push(d))
      stream.on('end', () => {
        file = { filename, mimeType, buffer: Buffer.concat(chunks) }
      })
    })
    bb.on('error', reject)
    bb.on('finish', () => resolve({ folder, file }))
    req.pipe(bb)
  })
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!allowMethods(req, res, ['POST'])) return
  try {
    if (!(await requireAdmin(req, res))) return
    if (!hasObjectStorage()) {
      res.status(503).json({ error: 'Object storage not configured' })
      return
    }
    const { folder, file } = await parseMultipart(req)
    if (!file || file.buffer.length === 0) {
      res.status(400).json({ error: 'Empty file' })
      return
    }
    // Never allow archive uploads after cutover
    const safeFolder = folder.startsWith('archive') ? 'projects' : folder
    const ext = (file.filename.split('.').pop() || 'bin').toLowerCase()
    const key = `${safeFolder}/${randomUUID()}.${ext}`
    await uploadObject(key, file.buffer, file.mimeType)
    res.status(201).json({
      url: publicObjectUrl(key),
      key,
      contentType: file.mimeType,
    })
  } catch (err) {
    serverError(res, err)
  }
}
