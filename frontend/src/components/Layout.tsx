import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../services/AuthContext'
import { useEffect, useRef, useState } from 'react'

const PALETTES: [string, string][] = [
  ['sage', 'Šalvěj'],
  ['terra', 'Terakota'],
  ['ocean', 'Oceán'],
  ['mono', 'Černobílá'],
]

const MAIN = [
  { to: '/', label: 'Přehled', end: true },
  { to: '/planner', label: 'Plánovač' },
  { to: '/review', label: 'Opakování' },
  { to: '/subjects', label: 'Předměty' },
  { to: '/exams', label: 'Testy' },
  { to: '/timetable', label: 'Rozvrh' },
]

const METHODS = [
  { to: '/feynman', label: 'Feynman' },
  { to: '/mock', label: 'Zkušební test' },
  { to: '/pomodoro', label: 'Pomodoro' },
]

function getInitials(name?: string | null, email?: string | null): string {
  const src = (name || email || 'U').trim()
  const parts = src.split(/[\s.@_-]+/).filter(Boolean)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return src.slice(0, 2).toUpperCase()
}

export default function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const [palette, setPalette] = useState(() => {
    try {
      return localStorage.getItem('palette') || 'sage'
    } catch {
      return 'sage'
    }
  })

  useEffect(() => {
    document.documentElement.dataset.palette = palette
    try {
      localStorage.setItem('palette', palette)
    } catch {
      /* ignoruj */
    }
  }, [palette])

  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem('theme') === 'dark'
    } catch {
      return false
    }
  })

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    try {
      localStorage.setItem('theme', dark ? 'dark' : 'light')
    } catch {
      /* ignoruj */
    }
  }, [dark])

  const [menu, setMenu] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const profileRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!profileOpen) return
    const onOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileOpen(false)
    }
    document.addEventListener('mousedown', onOutside)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onOutside)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [profileOpen])

  const cls = ({ isActive }: { isActive: boolean }) => 'l' + (isActive ? ' active' : '')

  async function handleLogout() {
    setProfileOpen(false)
    setMenu(false)
    await logout()
    navigate('/login', { replace: true })
  }

  const displayName = user?.name || user?.email || 'Uživatel'
  const initials = getInitials(user?.name, user?.email)

  return (
    <div className="shell">
      <header className="mbar">
        <Link to="/" className="brand" style={{ textDecoration: 'none' }}>
          Study<span style={{ color: 'var(--color-blue)' }}>Space</span>
        </Link>
        <button type="button" className="lnk" onClick={() => setMenu(!menu)}>
          {menu ? 'Zavřít' : 'Menu'}
        </button>
      </header>

      {menu && <div className="scrim" onClick={() => setMenu(false)} />}

      <nav
        className={'nv' + (menu ? ' open' : '')}
        onClick={() => setMenu(false)}
        style={{
          display: 'flex',
          flexDirection: 'column',
          height: '100dvh',
          overflow: 'hidden',
        }}
      >
        <div style={{ flexShrink: 0 }}>
          <Link
            to="/"
            className="brand"
            style={{
              display: 'block',
              padding: '16px 18px 12px',
              marginBottom: 6,
              textDecoration: 'none',
            }}
          >
            Study<span style={{ color: 'var(--color-blue)' }}>Space</span>
          </Link>
        </div>

        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
          {MAIN.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={cls}>
              {n.label}
            </NavLink>
          ))}

          <div className="lbl" style={{ margin: '22px 0 6px 18px' }}>
            Metody učení
          </div>
          {METHODS.map((n) => (
            <NavLink key={n.to} to={n.to} className={cls}>
              {n.label}
            </NavLink>
          ))}
        </div>

        <div
          ref={profileRef}
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'relative',
            flexShrink: 0,
            padding: '10px 14px 14px',
            borderTop: '1px solid var(--color-line)',
            background: 'transparent',
          }}
        >
          {profileOpen && (
            <div
              className="card"
              role="menu"
              style={{
                position: 'absolute',
                bottom: 'calc(100% + 6px)',
                left: 12,
                right: 12,
                padding: 6,
                margin: 0,
                display: 'flex',
                flexDirection: 'column',
                gap: 2,
                zIndex: 50,
              }}
            >
              <NavLink
                to="/settings"
                role="menuitem"
                className="l"
                style={{ padding: '8px 10px', borderRadius: 6 }}
                onClick={() => {
                  setProfileOpen(false)
                  setMenu(false)
                }}
              >
                Studijní profil
              </NavLink>
              <button
                type="button"
                role="menuitem"
                className="l"
                style={{
                  padding: '8px 10px',
                  borderRadius: 6,
                  border: 'none',
                  background: 'transparent',
                  textAlign: 'left',
                  cursor: 'pointer',
                  width: '100%',
                  color: 'var(--color-danger, #b91c1c)',
                }}
                onClick={handleLogout}
              >
                Odhlásit se
              </button>
            </div>
          )}

          <button
            type="button"
            aria-expanded={profileOpen}
            aria-haspopup="menu"
            onClick={() => setProfileOpen((o) => !o)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              width: '100%',
              padding: '6px 4px',
              border: 'none',
              background: 'transparent',
              cursor: 'pointer',
              textAlign: 'left',
              color: 'inherit',
            }}
          >
            <span
              style={{
                width: 30,
                height: 30,
                borderRadius: '50%',
                border: '1px solid var(--color-line)',
                background: 'var(--color-card, #fff)',
                color: 'inherit',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 600,
                fontSize: 11,
                letterSpacing: '0.02em',
                flexShrink: 0,
              }}
            >
              {initials}
            </span>
            <span
              style={{
                fontSize: 13,
                fontWeight: 500,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {displayName}
            </span>
          </button>

          <select
            value={palette}
            aria-label="Barevná paleta"
            style={{ minHeight: 34, marginTop: 8, width: '100%' }}
            onChange={(e) => setPalette(e.target.value)}
          >
            {PALETTES.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </nav>

      <main className="mn">
        <Outlet />
      </main>
    </div>
  )
}