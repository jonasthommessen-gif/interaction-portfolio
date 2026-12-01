import type { VercelRequest, VercelResponse } from '@vercel/node'
import { getSql, hasDatabase } from '../_lib/db.js'
import { requireAdmin } from '../_lib/auth.js'
import { allowMethods, readJsonBody, serverError } from '../_lib/http.js'

type StaticProject = {
  slug: string
  title: string
  categories?: string[]
  gradient: { from: string; to: string }
  cover: {
    type: 'image' | 'video'
    src: string
    poster?: string
    alt?: string
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!allowMethods(req, res, ['POST'])) return
  try {
    if (!hasDatabase()) {
      res.status(503).json({ error: 'Database not configured' })
      return
    }
    if (!(await requireAdmin(req, res))) return
    const body = readJsonBody<{ projects?: StaticProject[] }>(req)
    const projects = body.projects ?? []
    if (!projects.length) {
      res.status(400).json({ error: 'projects array required' })
      return
    }
    const sql = getSql()
    let imported = 0
    const errors: string[] = []
    for (let order = 0; order < projects.length; order++) {
      const p = projects[order]!
      try {
        const inserted = await sql`
          insert into projects (
            slug, title, categories, gradient_from, gradient_to,
            cover_type, cover_src, cover_poster, cover_alt, visible, "order", updated_at
          ) values (
            ${p.slug},
            ${p.title},
            ${p.categories ?? []},
            ${p.gradient.from},
            ${p.gradient.to},
            ${p.cover.type},
            ${p.cover.src},
            ${p.cover.type === 'video' ? (p.cover.poster ?? null) : null},
            ${p.cover.type === 'image' ? (p.cover.alt ?? '') : ''},
            true,
            ${order},
            now()
          )
          on conflict (slug) do nothing
          returning id
        `
        if (inserted.length) imported += 1
      } catch (e) {
        errors.push(`${p.slug}: ${e instanceof Error ? e.message : String(e)}`)
      }
    }
    res.status(200).json({
      imported,
      errors: errors.length ? errors : undefined,
    })
  } catch (err) {
    serverError(res, err)
  }
}
