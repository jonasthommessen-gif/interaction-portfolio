import { useState, useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { NavbarInvertProvider } from './contexts/NavbarInvertContext'
import { Navbar } from './components/Navbar'
import { LoadingScreen } from './components/LoadingScreen'
import { getProjectBySlug } from './content/projects'

const SITE_TITLE = 'Jonas Thommessen'
const DEFAULT_DESCRIPTION =
  'Portfolio of Jonas Thommessen — UX, UI, systems thinking, prototyping, and motion design.'

function getPageMeta(pathname: string): { title: string; description: string } {
  if (pathname === '/') return { title: SITE_TITLE, description: DEFAULT_DESCRIPTION }
  if (pathname === '/projects') return { title: `Projects | ${SITE_TITLE}`, description: 'Project case studies and prototypes.' }
  if (pathname === '/about') return { title: `About | ${SITE_TITLE}`, description: 'About Jonas Thommessen and how to get in touch.' }
  if (pathname === '/archive') return { title: `Archive | ${SITE_TITLE}`, description: 'Archive of work and experiments.' }
  const projectMatch = pathname.match(/^\/projects\/(.+)$/)
  if (projectMatch) {
    const project = getProjectBySlug(projectMatch[1])
    if (project) return { title: `${project.title} | ${SITE_TITLE}`, description: project.categories.join(', ') + '.' }
    return { title: `Not found | ${SITE_TITLE}`, description: DEFAULT_DESCRIPTION }
  }
  return { title: `Not found | ${SITE_TITLE}`, description: DEFAULT_DESCRIPTION }
}

/** Home needs TLEs so the satellite overlay can draw before splash dismisses. */
function needsTleGate(pathname: string) {
  return pathname === '/'
}

/** Home/about keep a slightly longer brand splash; other routes dismiss sooner. */
function minLoadingMs(pathname: string) {
  return pathname === '/' || pathname === '/about' ? 1500 : 800
}

const TLE_TIMEOUT_MS = 5000
/** After TLEs load, brief settle so overlay can draw one frame (was 1200ms). */
const POST_TLE_DELAY_MS = 400

export function AppLayout() {
  const location = useLocation()
  const pathname = location.pathname
  const waitForTle = needsTleGate(pathname)

  useEffect(() => {
    const { title, description } = getPageMeta(pathname)
    document.title = title
    const metaDesc = document.querySelector('meta[name="description"]')
    if (metaDesc) metaDesc.setAttribute('content', description)
    const ogTitle = document.querySelector('meta[property="og:title"]')
    if (ogTitle) ogTitle.setAttribute('content', title)
    const ogDesc = document.querySelector('meta[property="og:description"]')
    if (ogDesc) ogDesc.setAttribute('content', description)
    const ogUrl = document.querySelector('meta[property="og:url"]')
    if (ogUrl && typeof window !== 'undefined') ogUrl.setAttribute('content', window.location.origin + pathname)
  }, [pathname])

  const [docReady, setDocReady] = useState(
    typeof document !== 'undefined' && document.readyState === 'complete',
  )
  const [tleTimedOut, setTleTimedOut] = useState(false)
  const [minTimeElapsed, setMinTimeElapsed] = useState(false)
  const [tleSettledElapsed, setTleSettledElapsed] = useState(!waitForTle)

  useEffect(() => {
    if (document.readyState === 'complete') {
      setDocReady(true)
      return
    }
    const onLoad = () => setDocReady(true)
    window.addEventListener('load', onLoad)
    return () => window.removeEventListener('load', onLoad)
  }, [])

  useEffect(() => {
    setMinTimeElapsed(false)
    const minTimer = setTimeout(() => setMinTimeElapsed(true), minLoadingMs(pathname))
    return () => clearTimeout(minTimer)
  }, [pathname])

  // TLE gate only on home — dynamic import keeps satellite.js off other routes.
  useEffect(() => {
    if (!waitForTle) {
      setTleSettledElapsed(true)
      setTleTimedOut(false)
      return
    }

    let cancelled = false
    setTleSettledElapsed(false)
    setTleTimedOut(false)

    const maxTimer = setTimeout(() => {
      if (!cancelled) setTleTimedOut(true)
    }, TLE_TIMEOUT_MS)

    void import('./hooks/useTLEData')
      .then((m) => m.preloadTLEData())
      .catch(() => {
        /* timeout / overlay fallback still apply */
      })
      .then(
        () =>
          new Promise<void>((resolve) => {
            window.setTimeout(resolve, POST_TLE_DELAY_MS)
          }),
      )
      .then(() => {
        if (!cancelled) setTleSettledElapsed(true)
      })

    return () => {
      cancelled = true
      clearTimeout(maxTimer)
    }
  }, [waitForTle, pathname])

  const appReady =
    docReady &&
    minTimeElapsed &&
    (waitForTle ? tleSettledElapsed || tleTimedOut : true)

  return (
    <NavbarInvertProvider>
      <a href="#main-content" className="skipLink">
        Skip to main content
      </a>
      <LoadingScreen ready={appReady} />
      <Navbar deferLogoRive={!appReady} />
      <div id="main-content">
        <Outlet />
      </div>
    </NavbarInvertProvider>
  )
}
