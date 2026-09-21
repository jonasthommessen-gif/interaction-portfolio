/** Browser-side image variants for CMS upload (no server transforms). */

export const IMAGE_VARIANT_WIDTHS = [640, 1280, 1920] as const
export type ImageVariantWidth = (typeof IMAGE_VARIANT_WIDTHS)[number]

const WEBP_QUALITY = 0.82

export type OptimizedImageVariants = {
  sourceMaxEdge: number
  width: number
  height: number
  blobs: Partial<Record<ImageVariantWidth, Blob>>
}

function isImageFile(file: File): boolean {
  return file.type.startsWith('image/') && !file.type.includes('svg')
}

function canvasToWebpBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/webp', quality)
  })
}

/**
 * Decode an image file and produce WebP variants at 640 / 1280 / 1920 (longest edge).
 * Never upscales. Returns null for non-images or decode failures.
 */
export async function optimizeImageFile(file: File): Promise<OptimizedImageVariants | null> {
  if (!isImageFile(file) || typeof createImageBitmap !== 'function') return null

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    return null
  }

  const width = bitmap.width
  const height = bitmap.height
  const sourceMaxEdge = Math.max(width, height)
  if (width < 1 || height < 1) {
    bitmap.close()
    return null
  }

  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    bitmap.close()
    return null
  }

  const targets = IMAGE_VARIANT_WIDTHS.filter((t) => t <= sourceMaxEdge)
  const widthsToRender: ImageVariantWidth[] =
    targets.length > 0 ? [...targets] : [IMAGE_VARIANT_WIDTHS[0]]

  const blobs: OptimizedImageVariants['blobs'] = {}

  for (const target of widthsToRender) {
    const maxEdge = Math.min(target, sourceMaxEdge)
    const scale = maxEdge / sourceMaxEdge
    const outW = Math.max(1, Math.round(width * scale))
    const outH = Math.max(1, Math.round(height * scale))
    canvas.width = outW
    canvas.height = outH
    ctx.clearRect(0, 0, outW, outH)
    ctx.drawImage(bitmap, 0, 0, outW, outH)
    const blob = await canvasToWebpBlob(canvas, WEBP_QUALITY)
    if (blob) blobs[target] = blob
  }

  bitmap.close()
  return { sourceMaxEdge, width, height, blobs }
}

/** Prefer ≤1280 as primary display URL; fall back to largest available. */
export function pickPrimaryVariantWidth(
  blobs: OptimizedImageVariants['blobs'],
): ImageVariantWidth | null {
  if (blobs[1280]) return 1280
  if (blobs[640]) return 640
  if (blobs[1920]) return 1920
  return null
}
