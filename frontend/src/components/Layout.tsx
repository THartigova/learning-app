import { NavLink, Outlet, Navigate } from 'react-router-dom'
import { useAuth } from '../services/AuthContext'
import { useEffect, useState } from 'react'

export default function Layout() {
  const { user, loading, logout } = useAuth()
  const [ dark, setDark ] = useState(
    () => localStorage.getItem("theme") === "dark"
  );
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem("theme", dark ? "dark" : "light");
  }, [dark]);

  if (loading) return null
  if (!user) return <Navigate to="/login" replace />

  return (
    <div className="shell">
      <nav className="nv" aria-label="Hlavní menu">
        <div className="brand">StudySpace</div>
        <NavLink to="/" end className="l">Přehled</NavLink>
        <NavLink to="/planner" className="l">Plánovač</NavLink>
        <NavLink to="/review" className="l">Opakování</NavLink>
        <NavLink to="/subjects" className="l">Předměty</NavLink>
        <NavLink to="/exams" className="l">Testy</NavLink>
        <NavLink to="/timetable" className="l">Rozvrh</NavLink>
        <NavLink to="/settings" className="l">Studijní profil</NavLink>
        <div className="me">
          {user.name}<br />
          <button className="lnk" onClick={logout}>Odhlásit se</button>
          <button className="lnk" onClick={() => setDark(!dark)}>{dark ? "Světlý" : "Tmavý"}</button>
        </div>
      </nav>
      <main className="mn"><Outlet /></main>
    </div>
    )
}