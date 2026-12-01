import type { VercelRequest, VercelResponse } from '@vercel/node'
import { getSql, hasDatabase } from '../_lib/db.js'
import { requireAdmin } from '../_lib/auth.js'
import { allowMethods, readJsonBody, serverError } from '../_lib/http.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!allowMethods(req, res, ['GET', 'POST'])) return
  try {
    if (!hasDatabase()) {
      res.status(503).json({ error: 'Database not configured' })
      return
    }
    const sql = getSql()

    if (req.method === 'GET') {
      const projectId = String(req.query.projectId || '')
      if (!projectId) {
        res.status(400).json({ error: 'projectId required' })
        return
      }
      const sections = await sql`
        select * from project_sections
        where project_id = ${projectId}
        order by "order" asc
      `
      res.status(200).json({ sections })
      return
    }

    if (!(await requireAdmin(req, res))) return
    const body = readJsonBody<{
      projectId?: string
      label?: string
      layout?: string
      order?: number
      content?: unknown
    }>(req)
    if (!body.projectId || !body.label || !body.layout || body.order == null) {
      res.status(400).json({ error: 'projectId, label, layout, order required' })
      return
    }
    const rows = await sql`
      insert into project_sections (project_id, label, layout, "order", content, updated_at)
      values (
        ${body.projectId},
        ${body.label.trim()},
        ${body.layout},
        ${body.order},
        ${JSON.stringify(body.content ?? {})}::jsonb,
        now()
      )
      returning id
    `
    res.status(201).json({ id: rows[0]?.id })
  } catch (err) {
    serverError(res, err)
  }
}
