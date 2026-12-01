import { useState, useRef, useEffect } from 'react'
import styles from './AdminLoginModal.module.css'

type AdminLoginModalProps = {
  onClose: () => void
  onSuccess: () => void
}

export function AdminLoginModal({ onClose, onSuccess }: AdminLoginModalProps) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    const firstInput = formRef.current?.querySelector<HTMLInputElement>('input')
    firstInput?.focus()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      })
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string }
        setError(data.error || 'Login failed')
        return
      }
      onSuccess()
    } catch {
      setError('Could not reach admin API')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className={styles.backdrop}
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-login-title"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className={styles.card}>
        <button
          type="button"
          className={styles.close}
          onClick={onClose}
          aria-label="Close"
        >
          ×
        </button>
        <h2 id="admin-login-title" className={styles.title}>
          Admin
        </h2>
        <form ref={formRef} onSubmit={handleSubmit} className={styles.form}>
          <label htmlFor="admin-password" className={styles.label}>
            Password
          </label>
          <input
            id="admin-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={styles.input}
            required
          />
          {error && <p className={styles.error} role="alert">{error}</p>}
          <div className={styles.actions}>
            <button type="submit" className={styles.submit} disabled={loading}>
              {loading ? 'Signing in…' : 'Log in'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
