import { motion } from 'framer-motion'
import type { ArchiveProject } from '../types/cms'
import { DEFAULT_ARCHIVE_CARD_SIZES, resolveSrcSet } from '../lib/mediaSrcSet'
import { VideoInView } from './VideoInView'
import styles from './ArchiveCard.module.css'

export type DepthLayer = 1 | 2 | 3

interface ArchiveCardProps {
  project: ArchiveProject
  displayTitle?: string
  coverSrc?: string
  coverType?: 'image' | 'video'
  depth: DepthLayer
  isFocused: boolean
  anyFocused: boolean
  onHover: (title: string | null) => void
  onClick: () => void
  /** When true, disables idle float animation (e.g. for mobile grid) */
  disableFloat?: boolean
}

export function ArchiveCard({
  project,
  displayTitle,
  coverSrc,
  coverType,
  isFocused: _isFocused,
  anyFocused,
  onHover,
  onClick,
  disableFloat = false,
}: ArchiveCardProps) {
  const title = displayTitle ?? project.title
  const cover = coverSrc ?? project.cover
  const isVideo =
    coverType === 'video' ||
    (coverType == null &&
      project.media?.find((m) => m.src === cover)?.type === 'video')

  // Stable stagger 0–1 from instance title/cover for CSS animation-delay
  let cardNum = 0
  const key = `${title}:${cover}`
  for (let i = 0; i < key.length; i++) {
    cardNum = (cardNum + key.charCodeAt(i)) % 1000
  }
  const delaySec = ((cardNum % 40) / 10).toFixed(2)

  const suppressedByFocus = anyFocused && !_isFocused

  return (
    <motion.div
      className={`${styles.card}${disableFloat ? '' : ` ${styles.cardFloat}`}`}
      style={
        {
          opacity: suppressedByFocus ? 0.15 : 1,
          pointerEvents: suppressedByFocus ? 'none' : 'auto',
          transition: 'opacity 400ms cubic-bezier(0.22, 1, 0.36, 1)',
          ['--float-delay' as string]: `${delaySec}s`,
          ['--float-duration' as string]: `${6 + (cardNum % 4)}s`,
        } as React.CSSProperties
      }
      whileHover={
        !anyFocused
          ? { scale: 1.04, transition: { duration: 0.2 } }
          : undefined
      }
      onClick={!anyFocused ? onClick : undefined}
      onHoverStart={() => !anyFocused && onHover(title)}
      onHoverEnd={() => onHover(null)}
    >
      {isVideo ? (
        <VideoInView
          src={cover}
          className={styles.image}
          width={800}
          height={600}
        />
      ) : (
        <img
          className={styles.image}
          src={cover}
          srcSet={resolveSrcSet(cover)}
          sizes={DEFAULT_ARCHIVE_CARD_SIZES}
          alt={title}
          width={800}
          height={600}
          loading="lazy"
          draggable={false}
        />
      )}
      <div className={styles.overlay} />
    </motion.div>
  )
}
