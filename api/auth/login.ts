import type { VercelRequest, VercelResponse } from '@vercel/node'
import {
  adminPasswordConfigured,
  createSessionToken,
  setSessionCookie,
} from '../_lib/auth.js'
import { allowMethods, readJsonBody, serverError } from '../_lib/http.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!allowMethods(req, res, ['POST'])) return
  try {
    if (!adminPasswordConfigured()) {
      res.status(503).json({ error: 'Admin login is not configured' })
      return
    }
    const body = readJsonBody<{ password?: string }>(req)
    if (!body.password || body.password !== process.env.ADMIN_PASSWORD) {
      res.status(401).json({ error: 'Invalid password' })
      return
    }
    const token = await createSessionToken()
    setSessionCookie(res, token)
    res.status(200).json({ ok: true })
  } catch (err) {
    serverError(res, err)
  }
}
