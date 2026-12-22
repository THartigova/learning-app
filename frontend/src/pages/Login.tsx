import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../services/AuthContext'

export default function Login() {
  const { user, login, register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  function getSafeRedirectTarget(): string {
    const raw = (location.state as { from?: unknown } | null)?.from
    if (typeof raw !== 'string') return '/'
    if (!raw.startsWith('/') || raw.startsWith('//')) return '/'
    if (raw === '/login') return '/'
    return raw
  }

  const redirectTarget = getSafeRedirectTarget()

  if (user) return <Navigate to={redirectTarget} replace />

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (mode === 'login') await login(email, password)
      else await register(name, email, password)
      navigate(redirectTarget, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Něco se nepovedlo')
    } finally {
      setBusy(false)
    }
  }

  function switchMode(next: 'login' | 'register') {
    setMode(next)
    setError('')
  }

  return (
    <div
      className="flex min-h-screen flex-col md:flex-row"
      style={{ background: 'var(--color-paper)', color: 'var(--color-ink)' }}
    >
      <section
        className="flex flex-1 flex-col justify-between gap-10 p-8 md:p-14"
        style={{
          background: 'var(--color-card)',
          borderBottom: '1.5px solid var(--color-ink)',
        }}
      >
        <div
          style={{
            font: 'italic 500 26px var(--font-serif)',
            color: 'var(--color-ink)',
          }}
        >
          StudySpace
        </div>

        <div className="max-w-md space-y-4">
          <div className="lbl">Přehled, rozvrh a opakování</div>
          <h1 style={{ fontSize: 'clamp(34px, 4vw, 48px)', lineHeight: 1.08 }}>
            Učení, které se <span className="mark">přizpůsobí</span> tvému času.
          </h1>
          <p className="muted" style={{ margin: 0 }}>
            Měj pohromadě zkoušky, kartičky, rozvrh i cvičné testy bez zbytečného chaosu.
          </p>
        </div>

        <div className="muted text-sm" />
      </section>

      <section className="flex flex-1 items-center justify-center px-6 py-12 md:px-10">
        <div className="card w-full max-w-lg" style={{ padding: 28 }}>
          <div
            className="mb-6 grid grid-cols-2"
            style={{ borderBottom: '1.5px solid var(--color-line)' }}
          >
            <button
              type="button"
              onClick={() => switchMode('login')}
              style={{
                border: 0,
                borderRadius: 0,
                minHeight: 42,
                padding: '0 12px',
                borderBottom:
                  mode === 'login' ? '2.5px solid var(--color-blue)' : '2.5px solid transparent',
                color: mode === 'login' ? 'var(--color-ink)' : 'var(--color-muted)',
                fontWeight: mode === 'login' ? 700 : 500,
              }}
            >
              Přihlásit se
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              style={{
                border: 0,
                borderRadius: 0,
                minHeight: 42,
                padding: '0 12px',
                borderBottom:
                  mode === 'register' ? '2.5px solid var(--color-blue)' : '2.5px solid transparent',
                color: mode === 'register' ? 'var(--color-ink)' : 'var(--color-muted)',
                fontWeight: mode === 'register' ? 700 : 500,
              }}
            >
              Vytvořit účet
            </button>
          </div>

          <form
            onSubmit={submit}
            className="m-0 flex flex-col gap-4"
            style={{ width: '100%' }}
          >
            {mode === 'register' && (
              <label
                className="flex flex-col gap-1.5 text-sm font-semibold"
                style={{ width: '100%' }}
              >
                Jméno
                <input
                  style={{ width: '100%' }}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Např. Tereza"
                  autoComplete="name"
                  required
                />
              </label>
            )}

            <label
              className="flex flex-col gap-1.5 text-sm font-semibold"
              style={{ width: '100%' }}
            >
              E-mail
              <input
                style={{ width: '100%' }}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tvoje@skola.cz"
                autoComplete="email"
                required
              />
            </label>

            <label
              className="flex flex-col gap-1.5 text-sm font-semibold"
              style={{ width: '100%' }}
            >
              Heslo
              <input
                style={{ width: '100%' }}
                type="password"
                minLength={mode === 'register' ? 8 : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'Minimálně 8 znaků' : '••••••••'}
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                required
              />
            </label>

            {error && (
              <p className="err text-sm font-medium" style={{ margin: '2px 0 0' }}>
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="mt-2"
              style={{ width: '100%' }}
            >
              {busy
                ? 'Chvíli strpení...'
                : mode === 'login'
                  ? 'Přihlásit se'
                  : 'Vytvořit účet'}
            </button>
          </form>
        </div>
      </section>
    </div>
  )
}