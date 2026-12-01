import type { VercelRequest, VercelResponse } from '@vercel/node'
import { getSql, hasDatabase } from '../_lib/db.js'
import { requireAdmin } from '../_lib/auth.js'
import { allowMethods, readJsonBody, serverError } from '../_lib/http.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!allowMethods(req, res, ['PATCH', 'DELETE'])) return
  try {
    if (!hasDatabase()) {
      res.status(503).json({ error: 'Database not configured' })
      return
    }
    if (!(await requireAdmin(req, res))) return
    const id = String(req.query.id || '')
    if (!id) {
      res.status(400).json({ error: 'id required' })
      return
    }
    const sql = getSql()

    if (req.method === 'DELETE') {
      await sql`delete from project_sections where id = ${id}`
      res.status(200).json({ ok: true })
      return
    }

    const patch = readJsonBody<{
      label?: string
      layout?: string
      order?: number
      content?: unknown
    }>(req)

    const rows = await sql`
      update project_sections set
        label = coalesce(${patch.label ?? null}::text, label),
        layout = coalesce(${patch.layout ?? null}::text, layout),
        "order" = coalesce(${patch.order ?? null}::int, "order"),
        content = case
          when ${patch.content !== undefined} then ${JSON.stringify(patch.content ?? {})}::jsonb
          else content
        end,
        updated_at = now()
      where id = ${id}
      returning id
    `
    if (!rows.length) {
      res.status(404).json({ error: 'Not found' })
      return
    }
    res.status(200).json({ ok: true })
  } catch (err) {
    serverError(res, err)
  }
}
