import type { VercelRequest, VercelResponse } from '@vercel/node'
import { readSessionCookie, verifySessionToken } from '../_lib/auth.js'
import { allowMethods, serverError } from '../_lib/http.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!allowMethods(req, res, ['GET'])) return
  try {
    const token = readSessionCookie(req)
    const authenticated = Boolean(token && (await verifySessionToken(token)))
    res.status(200).json({ authenticated })
  } catch (err) {
    serverError(res, err)
  }
}
