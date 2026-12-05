import { NavLink, Outlet, Navigate } from 'react-router-dom'
import { useAuth } from '../services/AuthContext'

const links = [
  { to: '/', label: 'Přehled' },
  { to: '/planner', label: 'Plánovač' },
  { to: '/subjects', label: 'Předměty' },
  { to: '/timetable', label: 'Rozvrh'},
  { to: '/settings', label: 'Studijní profil' },
  { to: '/exams', label: 'Testy' },
  { to: '/review', label: 'Opakování' }
]

export default function Layout() {
  const { user, loading, logout } = useAuth()

  if (loading) return null
  if (!user) return <Navigate to="/login" replace />

  return (
    <div className="flex min-h-screen">
      <nav className="flex w-56 shrink-0 flex-col gap-0.5 border-r border-line px-8 py-10">
        <div className="mb-9 text-2xl font-bold tracking-tight">StudySpace</div>
        {links.map((l) => (
          <NavLink
            key={l.to}
            to={l.to}
            end={l.to === '/'}
            className={({ isActive }) =>
              `relative flex min-h-10 items-center pl-4 text-[15px] ${
                isActive ? 'font-semibold text-ink' : 'text-muted hover:text-ink'
              }`
            }
          >
            {({ isActive }) => (
              <>
                {isActive && <span className="absolute left-0 top-1/2 -mt-[3px] size-1.5 bg-ink" />}
                {l.label}
              </>
            )}
          </NavLink>
        ))}

        <div className="mt-auto text-sm leading-relaxed text-muted">
          {user.name}
          <br />
          <button onClick={logout} className="text-ink underline">Odhlásit se</button>
        </div>
      </nav>
      <main className="min-w-0 flex-1 px-14 py-12">
        <Outlet />
      </main>
    </div>
  )
}