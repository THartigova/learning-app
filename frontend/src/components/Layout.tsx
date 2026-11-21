import { NavLink, Outlet } from 'react-router-dom'

const links = [
  { to: '/', label: 'Přehled' },
  { to: '/planner', label: 'Plánovač' },
  { to: '/subjects', label: 'Předměty' },
  { to: '/settings', label: 'Studijní profil' },
]

export default function Layout() {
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
      </nav>
      <main className="min-w-0 flex-1 px-14 py-12">
        <Outlet />
      </main>
    </div>
  )
}