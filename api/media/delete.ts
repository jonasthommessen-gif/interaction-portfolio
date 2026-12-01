import type { VercelRequest, VercelResponse } from '@vercel/node'
import { requireAdmin } from '../_lib/auth.js'
import { deleteObject, deletePrefix, hasObjectStorage } from '../_lib/storage.js'
import { allowMethods, readJsonBody, serverError } from '../_lib/http.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!allowMethods(req, res, ['POST'])) return
  try {
    if (!(await requireAdmin(req, res))) return
    if (!hasObjectStorage()) {
      res.status(503).json({ error: 'Object storage not configured' })
      return
    }
    const body = readJsonBody<{ key?: string; prefix?: string }>(req)
    if (body.prefix) {
      const deleted = await deletePrefix(body.prefix)
      res.status(200).json({ deleted })
      return
    }
    if (!body.key) {
      res.status(400).json({ error: 'key or prefix required' })
      return
    }
    await deleteObject(body.key)
    res.status(200).json({ ok: true })
  } catch (err) {
    serverError(res, err)
  }
}
