import type { VercelRequest, VercelResponse } from '@vercel/node'
import { clearSessionCookie } from '../_lib/auth.js'
import { allowMethods, serverError } from '../_lib/http.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!allowMethods(req, res, ['POST'])) return
  try {
    clearSessionCookie(res)
    res.status(200).json({ ok: true })
  } catch (err) {
    serverError(res, err)
  }
}
