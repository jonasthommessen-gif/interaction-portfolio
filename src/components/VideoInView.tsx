import { useEffect, useRef } from 'react'

interface VideoInViewProps {
  src: string
  className?: string
  poster?: string
  /** Optional width/height for layout (e.g. 800, 600) */
  width?: number
  height?: number
  style?: React.CSSProperties
  /** When set, video is exposed to assistive tech; when unset, uses aria-hidden (decorative). */
  ariaLabel?: string
}

/**
 * Video that autoplays (muted, loop) when in viewport and pauses when out.
 * src is attached only near the viewport so cards do not download all videos at once.
 */
export function VideoInView({ src, className, poster, width, height, style, ariaLabel }: VideoInViewProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const attachedRef = useRef(false)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    const attachSrc = () => {
      if (attachedRef.current) return
      video.src = src
      video.load()
      attachedRef.current = true
    }

    const detachSrc = () => {
      if (!attachedRef.current) return
      video.pause()
      video.removeAttribute('src')
      video.load()
      attachedRef.current = false
    }

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target !== video) continue
          if (entry.isIntersecting) {
            attachSrc()
            if (document.visibilityState === 'visible') {
              video.play().catch(() => {})
            }
          } else {
            video.pause()
            // Far offscreen: free decoder/network; poster still shows.
            if (entry.intersectionRatio === 0 && Math.abs(entry.boundingClientRect.top) > 800) {
              detachSrc()
            }
          }
        }
      },
      { threshold: [0, 0.25], rootMargin: '300px' },
    )
    io.observe(video)

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        video.pause()
      } else if (attachedRef.current) {
        const rect = video.getBoundingClientRect()
        const inView =
          rect.bottom > 0 &&
          rect.top < window.innerHeight &&
          rect.right > 0 &&
          rect.left < window.innerWidth
        if (inView) video.play().catch(() => {})
      }
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      io.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      detachSrc()
    }
  }, [src])

  return (
    <video
      ref={videoRef}
      className={className}
      poster={poster}
      muted
      loop
      playsInline
      preload="none"
      width={width}
      height={height}
      style={style}
      draggable={false}
      {...(ariaLabel ? { 'aria-label': ariaLabel } : { 'aria-hidden': true })}
    />
  )
}
