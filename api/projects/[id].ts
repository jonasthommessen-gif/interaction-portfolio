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
      await sql`delete from projects where id = ${id}`
      res.status(200).json({ ok: true })
      return
    }

    const patch = readJsonBody<Record<string, unknown>>(req)
    const allowed = [
      'title',
      'slug',
      'description',
      'categories',
      'visible',
      'order',
      'cover_type',
      'cover_src',
      'cover_poster',
      'cover_alt',
      'cover_object_position',
      'cover_object_scale',
      'cover_object_rotation',
      'card_title_color',
      'card_pill_background',
      'gradient_from',
      'gradient_to',
    ] as const
    const updates: Record<string, unknown> = {}
    for (const key of allowed) {
      if (key in patch) updates[key] = patch[key]
    }
    if (Object.keys(updates).length === 0) {
      res.status(400).json({ error: 'No fields to update' })
      return
    }

    // Build dynamic update with neon tagged template via individual sets
    const rows = await sql`
      update projects set
        title = coalesce(${updates.title ?? null}::text, title),
        slug = coalesce(${updates.slug ?? null}::text, slug),
        description = case when ${'description' in updates} then ${updates.description ?? null}::text else description end,
        categories = coalesce(${updates.categories ?? null}::text[], categories),
        visible = coalesce(${updates.visible ?? null}::boolean, visible),
        "order" = coalesce(${updates.order ?? null}::int, "order"),
        cover_type = coalesce(${updates.cover_type ?? null}::text, cover_type),
        cover_src = coalesce(${updates.cover_src ?? null}::text, cover_src),
        cover_poster = case when ${'cover_poster' in updates} then ${updates.cover_poster ?? null}::text else cover_poster end,
        cover_alt = coalesce(${updates.cover_alt ?? null}::text, cover_alt),
        cover_object_position = case when ${'cover_object_position' in updates} then ${updates.cover_object_position ?? null}::text else cover_object_position end,
        cover_object_scale = case when ${'cover_object_scale' in updates} then ${updates.cover_object_scale ?? null}::real else cover_object_scale end,
        cover_object_rotation = case when ${'cover_object_rotation' in updates} then ${updates.cover_object_rotation ?? null}::real else cover_object_rotation end,
        card_title_color = case when ${'card_title_color' in updates} then ${updates.card_title_color ?? null}::text else card_title_color end,
        card_pill_background = case when ${'card_pill_background' in updates} then ${updates.card_pill_background ?? null}::text else card_pill_background end,
        gradient_from = coalesce(${updates.gradient_from ?? null}::text, gradient_from),
        gradient_to = coalesce(${updates.gradient_to ?? null}::text, gradient_to),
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
