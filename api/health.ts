import type { VercelRequest, VercelResponse } from '@vercel/node'
import { hasDatabase } from './_lib/db.js'
import { hasObjectStorage } from './_lib/storage.js'
import { adminPasswordConfigured } from './_lib/auth.js'
import { allowMethods, serverError } from './_lib/http.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!allowMethods(req, res, ['GET'])) return
  try {
    res.status(200).json({
      ok: true,
      database: hasDatabase(),
      objectStorage: hasObjectStorage(),
      adminAuth: adminPasswordConfigured(),
    })
  } catch (err) {
    serverError(res, err)
  }
}
