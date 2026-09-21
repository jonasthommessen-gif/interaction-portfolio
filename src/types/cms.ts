/**
 * Types for CMS data (Supabase). Used by admin and public site when reading from API.
 */

export const SECTION_LAYOUTS = [
  'text-only',
  'text-left-media-right',
  'media-left-text-right',
  'full-bleed-media',
  'full-bleed-media-natural',
  'media-above-text',
  'media-wide-above-text',
  'gallery-strip',
  'project-overview',
  // Horizontal pan — single wide image, scroll left/right to read
  'media-scroll-x',
  'text-left-scroll-media-right',
  'scroll-media-left-text-right',
  // Carousel — multiple images, prev/next arrows + dot indicators
  'media-carousel',
  'text-left-carousel-right',
  'carousel-left-text-right',
  // Interactive React component from registry
  'interactive',
] as const

export type SectionLayoutKey = (typeof SECTION_LAYOUTS)[number]

/** Layouts allowed on an additional in-section block (`project-overview` is section-only). */
export type SectionSubBlockLayoutKey = Exclude<SectionLayoutKey, 'project-overview'>

export const SECTION_SUBBLOCK_LAYOUTS = SECTION_LAYOUTS.filter(
  (l): l is SectionSubBlockLayoutKey => l !== 'project-overview',
)

/** Registered interactive widgets selectable for layout `interactive`. */
export type InteractiveId = 'charging-speed-card'

export type SectionInteractive = {
  id: InteractiveId
  /** Optional starting kW for charging-speed-card (default 120). */
  initialKw?: number
}

/** Optional presentation flags stored in section `content` jsonb (no migration). */
export type SectionDisplayOptions = {
  /** When true, show the section nav label in the main column (sidebar label unchanged). Default false. */
  showSectionTitle?: boolean
  /**
   * When true with showSectionTitle, and the section is media-only (no body/heading),
   * show the section name above media/gallery. Otherwise in-content title stays with text or is hidden.
   */
  sectionTitleAboveMedia?: boolean
  /**
   * Legacy: was used to show `sideInfo` beside hero body. Facts now use layout `project-overview` only.
   */
  showSideInfo?: boolean
}

/** Single image/video slot used for `media` and optional `mediaMobile`. */
export type SectionMediaAsset = {
  type: 'image' | 'video'
  src: string
  /** Optional HTML srcset (from optimized WebP variants). */
  srcSet?: string
  /** Optional sizes hint for responsive selection. */
  sizes?: string
  alt?: string
  poster?: string
  objectPosition?: string
  objectScale?: number
  objectRotation?: number
}

/** Gallery strip item. */
export type SectionGalleryItem = {
  src: string
  srcSet?: string
  sizes?: string
  alt?: string
  caption?: string
}

/** Partner / org for overview: prefer `logo` upload; `logoSrc`/`logoAlt` kept for older JSON. */
export type SectionSideInfoCollaborator = {
  logo?: SectionMediaAsset
  logoSrc?: string
  logoAlt?: string
  name?: string
  url?: string
}

export type SectionSideInfoLink = {
  label: string
  href: string
}

export type SectionSideInfoAward = {
  /** 'awarded' renders the row label as "Awarded"; 'nominated' renders it as "Nominated". */
  type: 'awarded' | 'nominated'
  /** Text shown as the clickable award/nomination name. */
  label: string
  /** Optional URL — when set the label becomes a link. */
  href?: string
}

export type SectionSideInfoParticipant = {
  name: string
  /** Optional portfolio or personal site URL. */
  url?: string
}

/** Structured facts for `project-overview` sections (stored in `content.sideInfo`). */
export type SectionSideInfo = {
  overview?: string
  timeframe?: string
  /** Array preferred; legacy string (comma/newline separated names) still supported when reading. */
  participants?: string | SectionSideInfoParticipant[]
  collaborators?: SectionSideInfoCollaborator[]
  role?: string
  tools?: string
  methods?: string
  location?: string
  links?: SectionSideInfoLink[]
  awards?: SectionSideInfoAward[]
}

/** Extra content blocks inside the same section (same nav entry); optional per-block layout. */
export type SectionSubBlock = {
  /** When set, controls text/media placement for this block; otherwise uses the section row layout. */
  layout?: SectionSubBlockLayoutKey
  heading?: string
  body?: string
  media?: SectionMediaAsset
  mediaMobile?: SectionMediaAsset
  gallery?: SectionGalleryItem[]
  interactive?: SectionInteractive
}

/** Content for a section; shape depends on layout (e.g. text + one image for text-left-media-right). */
export type SectionContent = {
  heading?: string
  body?: string
  media?: SectionMediaAsset
  /** Optional portrait-friendly asset; shown below 819px when set, instead of `media`. */
  mediaMobile?: SectionMediaAsset
  gallery?: SectionGalleryItem[]
  interactive?: SectionInteractive
  display?: SectionDisplayOptions
  sideInfo?: SectionSideInfo
  /** Optional stacked blocks below the root; ignored for `project-overview`. */
  subsections?: SectionSubBlock[]
}

export type ProjectCoverMedia =
  | { type: 'video'; src: string; poster?: string; objectPosition?: string; objectScale?: number; objectRotation?: number }
  | {
      type: 'image'
      src: string
      alt: string
      srcSet?: string
      sizes?: string
      objectPosition?: string
      objectScale?: number
      objectRotation?: number
    }

export type ProjectRow = {
  id: string
  slug: string
  title: string
  description: string | null
  categories: string[]
  gradient_from: string
  gradient_to: string
  cover_type: 'image' | 'video'
  cover_src: string
  cover_poster: string | null
  cover_alt: string
  cover_object_position: string | null
  cover_object_scale: number | null
  cover_object_rotation: number | null
  /** Hex e.g. #1a1a1a; mosaic overlay title. Null/omit = default light text. */
  card_title_color?: string | null
  /** Hex pill background on project cards. Null/omit = derive from cover/gradient. */
  card_pill_background?: string | null
  visible: boolean
  order: number
  created_at: string
  updated_at: string
}

export type ProjectSectionRow = {
  id: string
  project_id: string
  order: number
  label: string
  layout: SectionLayoutKey
  content: SectionContent
  created_at: string
  updated_at: string
}

export type ArchivePostRow = {
  id: string
  title: string
  description: string
  tags: string[]
  categories: string[]
  duration: string
  cover_src: string
  visible?: boolean
  order?: number
  created_at: string
  updated_at: string
}

export type ArchiveMediaRow = {
  id: string
  archive_id: string
  order: number
  type: 'image' | 'video'
  src: string
  alt: string | null
  object_fit: string | null
  object_position: string | null
  created_at: string
}

/** Normalized project for the public site (matches existing Project type + sections). */
export type Project = {
  /** Present when loaded from DB (admin); absent for static fallback. */
  id?: string
  slug: string
  title: string
  description?: string
  categories: string[]
  gradient: { from: `#${string}`; to: `#${string}` }
  cover: ProjectCoverMedia
  /** Normalized #RRGGBB when set. */
  cardTitleColor?: string
  cardPillBackground?: string
  visible: boolean
  order: number
  sections: {
    id: string
    label: string
    layout: SectionLayoutKey
    content: SectionContent
    order: number
  }[]
}

/** Normalized archive item for the public site (matches existing ArchiveProject + categories + typed media). */
export type ArchiveProject = {
  id: string
  title: string
  description: string
  tags: string[]
  categories: string[]
  duration: string
  cover: string
  visible: boolean
  order: number
  images: string[]
  media: { type: 'image' | 'video'; src: string; alt?: string; objectFit?: string; objectPosition?: string }[]
}
