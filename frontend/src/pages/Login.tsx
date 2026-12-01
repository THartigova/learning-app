import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../services/AuthContext'

const field = 'h-12 w-full rounded-md border border-edge bg-field px-3.5 text-base outline-none focus:border-ink'

export default function Login() {
  const { user, login, register } = useAuth()
  const navigate = useNavigate()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to="/" replace />

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (mode === 'login') await login(email, password)
      else await register(name, email, password)
      navigate('/')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Něco se nepovedlo')
    } finally {
      setBusy(false)
    }
  }

  const tab = (m: 'login' | 'register', label: string) => (
    <button
      type="button"
      onClick={() => { setMode(m); setError('') }}
      className={`h-12 flex-1 border-b-2 text-base font-semibold ${
        mode === m ? 'border-ink text-ink' : 'border-line text-muted'
      }`}
    >
      {label}
    </button>
  )

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <section className="flex flex-1 flex-col justify-between gap-12 bg-ink p-14 text-paper">
        <div className="text-xl font-bold">StudySpace</div>
        <h1 className="max-w-md text-5xl font-semibold leading-tight tracking-tight">
          Učení, které se přizpůsobí tvému času.
        </h1>
        <p className="text-sm text-edge">Rozvrh, testy a studium na jednom místě.</p>
      </section>

      <section className="flex flex-1 items-center justify-center px-8 py-12">
        <form onSubmit={submit} className="flex w-full max-w-sm flex-col gap-5">
          <div className="flex">
            {tab('login', 'Přihlásit se')}
            {tab('register', 'Vytvořit účet')}
          </div>

          {mode === 'register' && (
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Jméno
              <input className={field} value={name} onChange={(e) => setName(e.target.value)} required />
            </label>
          )}
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            E-mail
            <input className={field} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Heslo
            <input className={field} type="password" minLength={mode === 'register' ? 8 : undefined}
              value={password} onChange={(e) => setPassword(e.target.value)} required />
          </label>

          {error && <p className="text-sm text-danger">{error}</p>}

          <button type="submit" disabled={busy}
            className="h-12 rounded-md bg-ink font-semibold text-paper disabled:opacity-60">
            {mode === 'login' ? 'Přihlásit se' : 'Vytvořit účet'}
          </button>
        </form>
      </section>
    </div>
  )
}