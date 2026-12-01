import type { VercelRequest, VercelResponse } from '@vercel/node'
import { getSql, hasDatabase } from '../_lib/db.js'
import { requireAdmin } from '../_lib/auth.js'
import { allowMethods, readJsonBody, serverError } from '../_lib/http.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!allowMethods(req, res, ['GET', 'PATCH'])) return
  try {
    if (!hasDatabase()) {
      res.status(503).json({ error: 'Database not configured' })
      return
    }
    const sql = getSql()

    if (req.method === 'GET') {
      const rows = await sql`
        select about_portrait_src, about_portrait_alt, about_title, about_body, about_portraits, about_skills
        from site_settings where id = 1
      `
      if (!rows.length) {
        res.status(404).json({ error: 'Not found' })
        return
      }
      res.status(200).json({ settings: rows[0] })
      return
    }

    if (!(await requireAdmin(req, res))) return
    const patch = readJsonBody<{
      about_portrait_src?: string
      about_portrait_alt?: string
      about_title?: string
      about_body?: string[]
      about_portraits?: unknown
      about_skills?: unknown
    }>(req)

    await sql`
      update site_settings set
        about_portrait_src = coalesce(${patch.about_portrait_src ?? null}::text, about_portrait_src),
        about_portrait_alt = coalesce(${patch.about_portrait_alt ?? null}::text, about_portrait_alt),
        about_title = coalesce(${patch.about_title ?? null}::text, about_title),
        about_body = case
          when ${patch.about_body !== undefined} then ${JSON.stringify(patch.about_body ?? [])}::jsonb
          else about_body
        end,
        about_portraits = case
          when ${patch.about_portraits !== undefined} then ${JSON.stringify(patch.about_portraits ?? [])}::jsonb
          else about_portraits
        end,
        about_skills = case
          when ${patch.about_skills !== undefined} then ${JSON.stringify(patch.about_skills ?? [])}::jsonb
          else about_skills
        end,
        updated_at = now()
      where id = 1
    `
    res.status(200).json({ ok: true })
  } catch (err) {
    serverError(res, err)
  }
}
