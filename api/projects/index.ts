import type { VercelRequest, VercelResponse } from '@vercel/node'
import { getSql, hasDatabase } from '../_lib/db.js'
import { requireAdmin } from '../_lib/auth.js'
import { allowMethods, readJsonBody, serverError } from '../_lib/http.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!allowMethods(req, res, ['GET', 'POST'])) return
  try {
    if (!hasDatabase()) {
      res.status(503).json({ error: 'Database not configured', reason: 'no-env' })
      return
    }
    const sql = getSql()

    if (req.method === 'GET') {
      const visibleOnly = String(req.query.visible || '') === '1'
      const projects = visibleOnly
        ? await sql`select * from projects where visible = true order by "order" asc`
        : await sql`select * from projects order by "order" asc`
      if (!projects.length) {
        res.status(200).json({ projects: [], sections: [], empty: true })
        return
      }
      const ids = projects.map((p: { id: string }) => p.id)
      const sections = await sql`
        select * from project_sections
        where project_id = any(${ids})
        order by "order" asc, id asc
      `
      res.status(200).json({ projects, sections, empty: false })
      return
    }

    // POST create
    if (!(await requireAdmin(req, res))) return
    const body = readJsonBody<{ title?: string; slug?: string }>(req)
    const title = (body.title || '').trim()
    const slug = (body.slug || '').trim().toLowerCase().replace(/\s+/g, '-')
    if (!title || !slug) {
      res.status(400).json({ error: 'title and slug are required' })
      return
    }
    const maxRows = await sql`select "order" from projects order by "order" desc limit 1`
    const nextOrder = maxRows[0]?.order != null ? Number(maxRows[0].order) + 1 : 0
    const rows = await sql`
      insert into projects (title, slug, "order", updated_at)
      values (${title}, ${slug}, ${nextOrder}, now())
      returning slug
    `
    res.status(201).json({ slug: rows[0]?.slug })
  } catch (err) {
    serverError(res, err)
  }
}
