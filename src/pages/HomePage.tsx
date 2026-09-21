import { lazy, Suspense, useState } from 'react'
import { SatelliteOverlay } from '../components/SatelliteOverlay'
import { SatelliteInfoBar } from '../components/SatelliteInfoBar'
import { useMediaQuery } from '../hooks/useMediaQuery'
import type { OverlayInfo } from '../components/SatelliteOverlay'
import { NORWAY_BBOX, SCANDINAVIA_BBOX } from '../lib/satelliteMath'
import styles from './HomePage.module.css'

const GrainBackground = lazy(() =>
  import('../components/GrainBackground').then((m) => ({ default: m.GrainBackground })),
)

export function HomePage() {
  const [overlayInfo, setOverlayInfo] = useState<OverlayInfo | null>(null)
  const isMobile = useMediaQuery('(max-width: 820px)')

  return (
    <main className={`page ${styles.page}`} aria-label="Home">
      <h1 className="srOnly">Jonas Thommessen</h1>
      <Suspense fallback={null}>
        <GrainBackground />
      </Suspense>
      <SatelliteOverlay
        bbox={isMobile ? NORWAY_BBOX : SCANDINAVIA_BBOX}
        onFeaturedSat={setOverlayInfo}
        recomputeTrailsOnResize={!isMobile}
        hideTracks={isMobile}
      />
      <SatelliteInfoBar info={overlayInfo} isMobile={isMobile} />
    </main>
  )
}
