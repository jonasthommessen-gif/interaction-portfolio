import type { VercelRequest, VercelResponse } from '@vercel/node'
import { getSql, hasDatabase } from '../../_lib/db.js'
import { allowMethods, serverError } from '../../_lib/http.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!allowMethods(req, res, ['GET'])) return
  try {
    if (!hasDatabase()) {
      res.status(503).json({ error: 'Database not configured' })
      return
    }
    const slug = String(req.query.slug || '')
    if (!slug) {
      res.status(400).json({ error: 'slug required' })
      return
    }
    const sql = getSql()
    const rows = await sql`select * from projects where slug = ${slug} limit 1`
    if (!rows.length) {
      res.status(404).json({ error: 'Not found' })
      return
    }
    res.status(200).json({ project: rows[0] })
  } catch (err) {
    serverError(res, err)
  }
}
