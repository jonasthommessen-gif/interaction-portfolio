/**
 * Helpers for responsive CMS images uploaded as `*-{width}.webp` variants.
 */

const VARIANT_RE = /^(.*)-(\d+)\.webp(\?.*)?$/i

/** Build an HTML srcSet from an explicit string or from a primary *-N.webp URL. */
export function resolveSrcSet(src: string, explicitSrcSet?: string): string | undefined {
  const trimmed = explicitSrcSet?.trim()
  if (trimmed) return trimmed
  return srcSetFromPrimaryUrl(src)
}

/** Derive `…-640.webp 640w, …-1280.webp 1280w, …` from a primary optimized URL. */
export function srcSetFromPrimaryUrl(src: string): string | undefined {
  const m = src.trim().match(VARIANT_RE)
  if (!m) return undefined
  const base = m[1]!
  const query = m[3] ?? ''
  const widths = [640, 1280, 1920]
  return widths.map((w) => `${base}-${w}.webp${query} ${w}w`).join(', ')
}

export const DEFAULT_MEDIA_SIZES =
  '(max-width: 819px) 100vw, (max-width: 1200px) 70vw, 900px'

export const DEFAULT_CARD_SIZES =
  '(max-width: 819px) 100vw, (max-width: 1200px) 33vw, 400px'

export const DEFAULT_ARCHIVE_CARD_SIZES =
  '(max-width: 819px) 90vw, 420px'
