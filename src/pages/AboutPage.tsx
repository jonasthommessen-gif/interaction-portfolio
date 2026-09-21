import { lazy, Suspense, useState } from 'react'
import { AboutGridOverlay } from '../components/AboutGridOverlay'
import { AboutOverlay } from '../components/AboutOverlay'
import styles from './AboutPage.module.css'

const GrainBackground = lazy(() =>
  import('../components/GrainBackground').then((m) => ({ default: m.GrainBackground })),
)

export function AboutPage() {
  const [showAdminLogin, setShowAdminLogin] = useState(false)
  return (
    <main className={styles.page}>
      <Suspense fallback={null}>
        <GrainBackground />
      </Suspense>
      <AboutGridOverlay />
      <AboutOverlay showAdminLogin={showAdminLogin} onOpenAdminLogin={() => setShowAdminLogin(true)} onCloseAdminLogin={() => setShowAdminLogin(false)} />
    </main>
  )
}
