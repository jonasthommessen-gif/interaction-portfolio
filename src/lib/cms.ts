/**
 * CMS data layer: thin HTTP client to Vercel /api (Neon Postgres + object storage).
 * When the API/database is unavailable, falls back to static content.
 */

import type { AboutPortrait, AboutSkill } from './aboutContent'
import {
  normalizeAboutBody,
  normalizeAboutPortraits,
  normalizeAboutSkills,
  normalizeAboutTitle,
} from './aboutContent'
import type { Project, ProjectRow, ProjectSectionRow } from '../types/cms'
import { projects as staticProjectsRaw } from '../content/projects'

const staticProjects: Project[] = staticProjectsRaw.map((p, i) => ({
  ...p,
  visible: true,
  order: i,
  sections: [],
}))

const HEX = /^#[0-9A-Fa-f]+$/

function toHex(s: string): `#${string}` {
  return HEX.test(s) ? (s as `#${string}`) : (`#${s.replace(/^#/, '')}` as `#${string}`)
}

/** Normalize optional #RGB/#RRGGBB for card color fields. Exported for admin validation. */
export function normalizeOptionalHex(s: string | null | undefined): string | undefined {
  if (s == null || !String(s).trim()) return undefined
  let t = String(s).trim().replace(/^#/, '')
  if (t.length === 3 && /^[0-9A-Fa-f]{3}$/.test(t)) {
    t = t
      .split('')
      .map((c) => c + c)
      .join('')
  }
  if (!/^[0-9A-Fa-f]{6}$/.test(t)) return undefined
  return `#${t.toLowerCase()}`
}

function projectRowToProject(row: ProjectRow, sections: ProjectSectionRow[]): Project {
  const objectPosition = row.cover_object_position ?? undefined
  const objectScale = row.cover_object_scale != null && row.cover_object_scale > 0 ? row.cover_object_scale : undefined
  const objectRotation = row.cover_object_rotation != null ? row.cover_object_rotation : undefined
  const cover =
    row.cover_type === 'video'
      ? { type: 'video' as const, src: row.cover_src, poster: row.cover_poster ?? undefined, objectPosition, objectScale, objectRotation }
      : { type: 'image' as const, src: row.cover_src, alt: row.cover_alt || '', objectPosition, objectScale, objectRotation }
  const sortedSections = [...sections].sort((a, b) => a.order - b.order)
  const cardTitleColor = normalizeOptionalHex(row.card_title_color)
  const cardPillBackground = normalizeOptionalHex(row.card_pill_background)
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description ?? undefined,
    categories: row.categories ?? [],
    gradient: { from: toHex(row.gradient_from), to: toHex(row.gradient_to) },
    cover,
    ...(cardTitleColor ? { cardTitleColor } : {}),
    ...(cardPillBackground ? { cardPillBackground } : {}),
    visible: row.visible,
    order: row.order,
    sections: sortedSections.map((s) => ({
      id: s.id,
      label: s.label,
      layout: s.layout,
      content: (s.content as Project['sections'][0]['content']) ?? {},
      order: s.order,
    })),
  }
}

async function apiJson<T>(
  path: string,
  init?: RequestInit,
): Promise<{ ok: true; data: T } | { ok: false; status: number; error: string }> {
  try {
    const res = await fetch(`/api${path}`, {
      credentials: 'include',
      ...init,
      headers: {
        ...(init?.body && !(init.body instanceof FormData)
          ? { 'Content-Type': 'application/json' }
          : {}),
        ...init?.headers,
      },
    })
    const data = (await res.json().catch(() => ({}))) as T & { error?: string }
    if (!res.ok) {
      return { ok: false, status: res.status, error: data.error || res.statusText || 'Request failed' }
    }
    return { ok: true, data }
  } catch (err) {
    return {
      ok: false,
      status: 0,
      error: err instanceof Error ? err.message : 'Network error',
    }
  }
}

/** Reason the projects list is from static content (no ids). Used by admin to show actionable message. */
export async function getProjectsStaticReason(): Promise<
  { reason: 'no-env' } | { reason: 'error'; errorMessage: string } | { reason: 'empty' } | null
> {
  const result = await apiJson<{ projects?: unknown[]; empty?: boolean; reason?: string; error?: string }>(
    '/projects',
  )
  if (!result.ok) {
    if (result.status === 503) return { reason: 'no-env' }
    return { reason: 'error', errorMessage: result.error }
  }
  if (result.data.empty || !result.data.projects?.length) return { reason: 'empty' }
  return null
}

/** Admin: insert static projects into the database. Skips slugs that already exist. */
export async function importStaticProjectsToDb(): Promise<
  { imported: number; errors?: string[] } | { error: string }
> {
  const result = await apiJson<{ imported?: number; errors?: string[]; error?: string }>(
    '/projects/import-static',
    {
      method: 'POST',
      body: JSON.stringify({
        projects: staticProjectsRaw.map((p) => ({
          slug: p.slug,
          title: p.title,
          categories: p.categories ?? [],
          gradient: p.gradient,
          cover: p.cover,
        })),
      }),
    },
  )
  if (!result.ok) return { error: result.error }
  return {
    imported: result.data.imported ?? 0,
    errors: result.data.errors,
  }
}

export async function fetchProjects(): Promise<Project[]> {
  const result = await apiJson<{
    projects: ProjectRow[]
    sections: ProjectSectionRow[]
    empty?: boolean
  }>('/projects')
  if (!result.ok) {
    console.warn('CMS fetch projects:', result.error)
    return staticProjects
  }
  if (result.data.empty || !result.data.projects?.length) return staticProjects
  const sections = result.data.sections ?? []
  return result.data.projects.map((r) =>
    projectRowToProject(
      r,
      sections.filter((s) => s.project_id === r.id),
    ),
  )
}

export async function fetchVisibleProjects(): Promise<Project[]> {
  const all = await fetchProjects()
  return all.filter((p) => p.visible).sort((a, b) => a.order - b.order)
}

export async function fetchProjectBySlug(slug: string): Promise<Project | undefined> {
  const all = await fetchProjects()
  return all.find((p) => p.slug === slug)
}

/** Admin: fetch raw project row by slug (includes id for updates). */
export async function fetchProjectRowBySlug(slug: string): Promise<ProjectRow | null> {
  const result = await apiJson<{ project: ProjectRow }>(
    `/projects/by-slug/${encodeURIComponent(slug)}`,
  )
  if (!result.ok) return null
  return result.data.project ?? null
}

/** Admin: create a new project. */
export async function createProject(params: {
  title: string
  slug: string
}): Promise<{ slug?: string; error: string | null }> {
  const result = await apiJson<{ slug?: string }>('/projects', {
    method: 'POST',
    body: JSON.stringify(params),
  })
  if (!result.ok) return { error: result.error }
  return { slug: result.data.slug, error: null }
}

/** Admin: update project by id. */
export async function updateProject(
  id: string,
  patch: {
    title?: string
    slug?: string
    description?: string | null
    categories?: string[]
    visible?: boolean
    order?: number
    cover_type?: 'image' | 'video'
    cover_src?: string
    cover_poster?: string | null
    cover_alt?: string
    cover_object_position?: string | null
    cover_object_scale?: number | null
    cover_object_rotation?: number | null
    card_title_color?: string | null
    card_pill_background?: string | null
  },
): Promise<{ error: string | null }> {
  const result = await apiJson(`/projects/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })
  if (!result.ok) return { error: result.error }
  return { error: null }
}

/** Admin: delete project by id (and its sections via cascade). */
export async function deleteProject(id: string): Promise<{ error: string | null }> {
  const result = await apiJson(`/projects/${encodeURIComponent(id)}`, { method: 'DELETE' })
  if (!result.ok) return { error: result.error }
  return { error: null }
}

/** Admin: fetch sections for a project. */
export async function fetchProjectSections(projectId: string): Promise<ProjectSectionRow[]> {
  const result = await apiJson<{ sections: ProjectSectionRow[] }>(
    `/sections?projectId=${encodeURIComponent(projectId)}`,
  )
  if (!result.ok) {
    console.warn('CMS fetch project sections:', result.error)
    return []
  }
  return result.data.sections ?? []
}

/** Admin: create a section. */
export async function createProjectSection(
  projectId: string,
  params: { label: string; layout: ProjectSectionRow['layout']; order: number; content?: ProjectSectionRow['content'] },
): Promise<{ id?: string; error: string | null }> {
  const result = await apiJson<{ id?: string }>('/sections', {
    method: 'POST',
    body: JSON.stringify({
      projectId,
      label: params.label,
      layout: params.layout,
      order: params.order,
      content: params.content ?? {},
    }),
  })
  if (!result.ok) return { error: result.error }
  return { id: result.data.id, error: null }
}

/** Admin: update a section. */
export async function updateProjectSection(
  id: string,
  patch: { label?: string; layout?: ProjectSectionRow['layout']; order?: number; content?: ProjectSectionRow['content'] },
): Promise<{ error: string | null }> {
  const result = await apiJson(`/sections/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })
  if (!result.ok) return { error: result.error }
  return { error: null }
}

/** Admin: delete a section. */
export async function deleteProjectSection(id: string): Promise<{ error: string | null }> {
  const result = await apiJson(`/sections/${encodeURIComponent(id)}`, { method: 'DELETE' })
  if (!result.ok) return { error: result.error }
  return { error: null }
}

export type SiteSettings = {
  about_portrait_src: string | null
  about_portrait_alt: string | null
  about_title: string
  about_body: string[]
  about_portraits: AboutPortrait[]
  about_skills: AboutSkill[]
}

type SiteSettingsRow = {
  about_portrait_src: string | null
  about_portrait_alt: string | null
  about_title?: string | null
  about_body?: unknown
  about_portraits?: unknown
  about_skills?: unknown
}

function rowToSiteSettings(row: SiteSettingsRow): SiteSettings {
  const legacySrc = row.about_portrait_src
  const legacyAlt = row.about_portrait_alt
  return {
    about_portrait_src: legacySrc,
    about_portrait_alt: legacyAlt,
    about_title: normalizeAboutTitle(row.about_title),
    about_body: normalizeAboutBody(row.about_body),
    about_portraits: normalizeAboutPortraits(row.about_portraits, legacySrc, legacyAlt),
    about_skills: normalizeAboutSkills(row.about_skills),
  }
}

/** Fetch site settings (single row). Returns null if API unavailable or error. */
export async function fetchSiteSettings(): Promise<SiteSettings | null> {
  const result = await apiJson<{ settings: SiteSettingsRow }>('/settings')
  if (!result.ok) {
    console.warn('CMS fetch site settings:', result.error)
    return null
  }
  if (!result.data.settings) return null
  return rowToSiteSettings(result.data.settings)
}

/** Admin: update site settings (single row). */
export async function updateSiteSettings(patch: {
  about_portrait_src?: string
  about_portrait_alt?: string
  about_title?: string
  about_body?: string[]
  about_portraits?: AboutPortrait[]
  about_skills?: AboutSkill[]
}): Promise<{ error: string | null }> {
  const result = await apiJson('/settings', {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })
  if (!result.ok) return { error: result.error }
  return { error: null }
}

/** Admin: upload a file to portfolio-media and return its public URL.
 * Images are optimized to WebP variants (640/1280/1920); videos upload as-is.
 * Optimized variants are best-effort — original file upload is the reliable path.
 */
export async function uploadPortfolioMedia(
  file: File,
  folder = 'projects',
): Promise<{ url?: string; srcSet?: string; width?: number; height?: number; error: string | null }> {
  if (file.size <= 0) return { error: 'Empty file' }

  const form = new FormData()
  form.append('folder', folder)
  form.append('file', file)

  const result = await apiJson<{ url?: string; key?: string }>('/media/upload', {
    method: 'POST',
    body: form,
  })
  if (!result.ok) return { error: result.error }
  const originalUrl = result.data.url
  if (!originalUrl) return { error: 'Upload succeeded but no URL returned' }

  if (!file.type.startsWith('image/') || file.type.includes('svg')) {
    return { url: originalUrl, error: null }
  }

  try {
    const { optimizeImageFile, pickPrimaryVariantWidth } = await import('./optimizeImageUpload')
    const optimized = await optimizeImageFile(file)
    if (!optimized) return { url: originalUrl, error: null }

    const primaryW = pickPrimaryVariantWidth(optimized.blobs)
    const entries = (Object.entries(optimized.blobs) as [string, Blob][]).filter(
      ([, b]) => b != null && b.size > 0,
    )
    if (!primaryW || entries.length === 0) {
      return {
        url: originalUrl,
        width: optimized.width,
        height: optimized.height,
        error: null,
      }
    }

    const id = crypto.randomUUID()
    const uploaded: { width: number; url: string }[] = []
    for (const [wStr, blob] of entries) {
      const w = Number(wStr)
      const variantFile = new File([blob], `${id}-${w}.webp`, { type: 'image/webp' })
      const variantForm = new FormData()
      variantForm.append('folder', folder)
      variantForm.append('file', variantFile)
      const variantResult = await apiJson<{ url?: string }>('/media/upload', {
        method: 'POST',
        body: variantForm,
      })
      if (!variantResult.ok || !variantResult.data.url) {
        console.warn('CMS upload media variant (non-fatal):', variantResult)
        continue
      }
      uploaded.push({ width: w, url: variantResult.data.url })
    }

    if (uploaded.length === 0) {
      return {
        url: originalUrl,
        width: optimized.width,
        height: optimized.height,
        error: null,
      }
    }

    uploaded.sort((a, b) => a.width - b.width)
    const primary = uploaded.find((u) => u.width === primaryW) ?? uploaded[uploaded.length - 1]!
    const srcSet = uploaded.map((u) => `${u.url} ${u.width}w`).join(', ')
    return {
      url: primary.url,
      srcSet,
      width: optimized.width,
      height: optimized.height,
      error: null,
    }
  } catch (err) {
    console.warn('CMS image optimize skipped:', err)
    return { url: originalUrl, error: null }
  }
}
