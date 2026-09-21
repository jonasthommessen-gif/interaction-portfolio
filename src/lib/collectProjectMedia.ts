import type { PreloadTarget } from './preloadMedia'
import type { Project, SectionContent, SectionMediaAsset, SectionSubBlock } from '../types/cms'

function pushAsset(targets: PreloadTarget[], asset: SectionMediaAsset | undefined, buffer: boolean) {
  if (!asset?.src?.trim()) return
  targets.push({
    src: asset.src,
    type: asset.type,
    poster: asset.poster,
    buffer: asset.type === 'video' ? buffer : undefined,
  })
}

function collectFromBlock(
  targets: PreloadTarget[],
  block: Pick<SectionContent | SectionSubBlock, 'media' | 'mediaMobile' | 'gallery'>,
  bufferVideos: boolean,
) {
  pushAsset(targets, block.media, bufferVideos)
  pushAsset(targets, block.mediaMobile, bufferVideos)
  for (const item of block.gallery ?? []) {
    if (!item.src?.trim()) continue
    targets.push({ src: item.src, type: 'image' })
  }
}

/**
 * Collect image/video URLs from a project for preloadMedia.
 * @param options.maxSections — when set, only cover + first N sections (faster detail entry).
 * @param options.bufferVideos — wait for canplay on videos (project detail).
 */
export function collectProjectMedia(
  project: Project,
  options?: { bufferVideos?: boolean; maxSections?: number },
): PreloadTarget[] {
  const bufferVideos = options?.bufferVideos ?? true
  const targets: PreloadTarget[] = []

  const cover = project.cover
  if (cover?.src?.trim()) {
    if (cover.type === 'video') {
      targets.push({
        src: cover.src,
        type: 'video',
        poster: cover.poster,
        buffer: bufferVideos,
      })
    } else {
      targets.push({ src: cover.src, type: 'image' })
    }
  }

  const sections = project.sections ?? []
  const limited =
    options?.maxSections != null ? sections.slice(0, Math.max(0, options.maxSections)) : sections

  for (const section of limited) {
    const content = section.content
    if (!content) continue
    collectFromBlock(targets, content, bufferVideos)
    for (const sub of content.subsections ?? []) {
      collectFromBlock(targets, sub, bufferVideos)
    }
    for (const collab of content.sideInfo?.collaborators ?? []) {
      if (collab.logo) pushAsset(targets, collab.logo, false)
      else if (collab.logoSrc?.trim()) {
        targets.push({ src: collab.logoSrc, type: 'image' })
      }
    }
  }

  return targets
}
