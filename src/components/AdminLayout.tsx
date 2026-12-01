import { useEffect, useState, Suspense } from 'react'
import { Outlet, useNavigate, NavLink } from 'react-router-dom'
import styles from './AdminLayout.module.css'

type SessionState = { authenticated: boolean }

async function fetchSession(): Promise<SessionState> {
  try {
    const res = await fetch('/api/auth/session', { credentials: 'include' })
    if (!res.ok) return { authenticated: false }
    return (await res.json()) as SessionState
  } catch {
    return { authenticated: false }
  }
}

export function AdminLayout() {
  const [session, setSession] = useState<SessionState | null>(null)
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  useEffect(() => {
    let cancelled = false
    fetchSession().then((s) => {
      if (!cancelled) {
        setSession(s)
        setLoading(false)
      }
    })
    return () => {
      cancelled = true
    }
  }, [])

  const handleSignOut = async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' })
    navigate('/about')
  }

  if (loading) {
    return (
      <main className={styles.page}>
        <p className={styles.message}>Loading…</p>
      </main>
    )
  }

  if (!session?.authenticated) {
    return (
      <main className={styles.page}>
        <p className={styles.message}>Not logged in.</p>
        <p className={styles.hint}>Go to the About page and hold or hover on the name for 10 seconds to open the login.</p>
        <button type="button" className={styles.linkButton} onClick={() => navigate('/about')}>
          Go to About
        </button>
      </main>
    )
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Portfolio admin</h1>
        <nav className={styles.nav} aria-label="Admin">
          <NavLink to="/admin" end className={({ isActive }) => (isActive ? styles.navLinkActive : styles.navLink)}>
            Dashboard
          </NavLink>
          <NavLink to="/admin/projects" className={({ isActive }) => (isActive ? styles.navLinkActive : styles.navLink)}>
            Projects
          </NavLink>
          <NavLink to="/admin/about" className={({ isActive }) => (isActive ? styles.navLinkActive : styles.navLink)}>
            About
          </NavLink>
        </nav>
        <span className={styles.email}>admin</span>
        <button type="button" className={styles.signOut} onClick={handleSignOut}>
          Log out
        </button>
      </header>
      <div className={styles.content}>
        <Suspense fallback={<p className={styles.message}>Loading…</p>}>
          <Outlet />
        </Suspense>
      </div>
    </main>
  )
}
