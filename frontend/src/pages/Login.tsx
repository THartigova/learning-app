import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../services/AuthContext'

interface TrailPoint {
  x: number
  y: number
  alpha: number
}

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

  const rightSectionRef = useRef<HTMLElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const pointsRef = useRef<TrailPoint[]>([])
  const lastPointRef = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    const section = rightSectionRef.current
    const canvas = canvasRef.current
    if (!section || !canvas) return

    const resizeCanvas = () => {
      const rect = section.getBoundingClientRect()
      const dpr = window.devicePixelRatio || 1
      canvas.width = Math.max(1, Math.floor(rect.width * dpr))
      canvas.height = Math.max(1, Math.floor(rect.height * dpr))
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      }
    }

    resizeCanvas()
    const observer = new ResizeObserver(resizeCanvas)
    observer.observe(section)

    let rafId = 0

    const render = () => {
      const ctx = canvas.getContext('2d')
      const rect = section.getBoundingClientRect()
      if (ctx) {
        ctx.clearRect(0, 0, rect.width, rect.height)

        const pts = pointsRef.current
        for (let i = 1; i < pts.length; i++) {
          const prev = pts[i - 1]
          const curr = pts[i]
          if (curr.alpha <= 0.01) continue

          ctx.beginPath()
          ctx.moveTo(prev.x, prev.y)
          ctx.lineTo(curr.x, curr.y)
          ctx.strokeStyle = `rgba(250, 204, 21, ${curr.alpha * 0.22})`
          ctx.lineWidth = 9
          ctx.lineCap = 'round'
          ctx.lineJoin = 'round'
          ctx.stroke()

          curr.alpha *= 0.85
        }

        pointsRef.current = pts.filter((p) => p.alpha > 0.02)
      }

      rafId = window.requestAnimationFrame(render)
    }

    rafId = window.requestAnimationFrame(render)

    return () => {
      observer.disconnect()
      window.cancelAnimationFrame(rafId)
    }
  }, [])

  function handleRightMouseMove(e: MouseEvent<HTMLElement>) {
    const section = rightSectionRef.current
    if (!section) return
    const rect = section.getBoundingClientRect()
    let x = e.clientX - rect.left
    let y = e.clientY - rect.top

    const prev = lastPointRef.current
    if (prev) {
      const dx = x - prev.x
      const dy = y - prev.y
      const dist = Math.hypot(dx, dy)

      if (dist < 2) return

      const maxStep = 24
      if (dist > maxStep) {
        x = prev.x + (dx / dist) * maxStep
        y = prev.y + (dy / dist) * maxStep
      }
    }
    pointsRef.current.push({x, y, alpha: 1})
    lastPointRef.current = {x, y}
  }

  function handleRightMouseLeave() {
    lastPointRef.current = null
  }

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
            <span className="mark">Učení</span>, které se přizpůsobí tvému času.
          </h1>
          <p className="muted" style={{ margin: 0 }}>
            Měj pohromadě zkoušky, kartičky, rozvrh i cvičné testy bez zbytečného chaosu.
          </p>
        </div>

        <div className="muted text-sm" />
      </section>

      <section
        ref={rightSectionRef}
        onMouseMove={handleRightMouseMove}
        onMouseLeave={handleRightMouseLeave}
        className="relative flex flex-1 items-center justify-center overflow-hidden px-6 py-12 md:px-10"
      >
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 h-full w-full"
        />

        <div className="card relative z-10 w-full max-w-lg" style={{ padding: 28 }}>
          <div
            className="mb-6 grid grid-cols-2"
            style={{ borderBottom: '1.5px solid var(--color-line)' }}
          >
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="group cursor-pointer"
              style={{
                border: 0,
                borderRadius: 0,
                minHeight: 42,
                padding: '0 12px',
                background: 'transparent',
                borderBottom:
                  mode === 'login' ? '2.5px solid var(--color-blue)' : '2.5px solid transparent',
                color: mode === 'login' ? 'var(--color-ink)' : 'var(--color-muted)',
                fontWeight: mode === 'login' ? 700 : 500,
              }}
            >
              <span className="highlight-sweep">Přihlásit se</span>
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className="group cursor-pointer"
              style={{
                border: 0,
                borderRadius: 0,
                minHeight: 42,
                padding: '0 12px',
                background: 'transparent',
                borderBottom:
                  mode === 'register' ? '2.5px solid var(--color-blue)' : '2.5px solid transparent',
                color: mode === 'register' ? 'var(--color-ink)' : 'var(--color-muted)',
                fontWeight: mode === 'register' ? 700 : 500,
              }}
            >
              <span className="highlight-sweep">Vytvořit účet</span>
            </button>
          </div>

          <form
            onSubmit={submit}
            className="m-0 flex flex-col gap-4"
            style={{ width: '100%' }}
          >
            {mode === 'register' && (
              <label
                className="group flex flex-col gap-1.5 text-sm font-semibold"
                style={{ width: '100%' }}
              >
                <span className="highlight-sweep w-fit">Jméno</span>
                <input
                  style={{ width: '100%' }}
                  className="transition-shadow hover:shadow-[inset_0_-3px_0_0_rgba(37,99,235,0.22)]"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Např. Tereza"
                  autoComplete="name"
                  required
                />
              </label>
            )}

            <label
              className="group flex flex-col gap-1.5 text-sm font-semibold"
              style={{ width: '100%' }}
            >
              <span className="highlight-sweep w-fit">E-mail</span>
              <input
                style={{ width: '100%' }}
                className="transition-shadow hover:shadow-[inset_0_-3px_0_0_rgba(37,99,235,0.22)]"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tvoje@skola.cz"
                autoComplete="email"
                required
              />
            </label>

            <label
              className="group flex flex-col gap-1.5 text-sm font-semibold"
              style={{ width: '100%' }}
            >
              <span className="highlight-sweep w-fit">Heslo</span>
              <input
                style={{ width: '100%' }}
                className="transition-shadow hover:shadow-[inset_0_-3px_0_0_rgba(37,99,235,0.22)]"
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
              className="group mt-2 cursor-pointer"
              style={{ width: '100%' }}
            >
              <span className="highlight-sweep">
                {busy
                  ? 'Chvíli strpení...'
                  : mode === 'login'
                    ? 'Přihlásit se'
                    : 'Vytvořit účet'}
              </span>
            </button>
          </form>
        </div>
      </section>
    </div>
  )
}