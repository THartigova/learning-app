import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../services/AuthContext'
import { useEffect, useState } from 'react'

const MAIN = [
  { to: "/", label: "Přehled", end: true },
  { to: "/planner", label: "Plánovač" },
  { to: "/review", label: "Opakování" },
  { to: "/subjects", label: "Předměty" },
  { to: "/exams", label: "Testy" },
  { to: "/timetable", label: "Rozvrh" },
];

const METHODS = [
  { to: "/feynman", label: "Feynman" },
  { to: "/mock", label: "Zkušební test" },
  { to: "/pomodoro", label: "Pomodoro" },
];

export default function Layout() {
  const { user, logout } = useAuth(); 

  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem("theme") === "dark";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    try {
      localStorage.setItem("theme", dark ? "dark" : "light");
    } catch {
    }
  }, [dark]);

  const cls = ({ isActive }: { isActive: boolean }) => "l" + (isActive ? " active" : "");

  return (
    <div className="shell">
      <nav className="nv">
        <div className="brand">
          Study<span style={{ color: "var(--color-blue)" }}>Space</span>
        </div>

        {MAIN.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className={cls}>
            {n.label}
          </NavLink>
        ))}

        <div className="lbl" style={{ margin: "22px 0 6px 18px" }}>Metody učení</div>
        {METHODS.map((n) => (
          <NavLink key={n.to} to={n.to} className={cls}>
            {n.label}
          </NavLink>
        ))}

        <NavLink to="/settings" className={cls} style={{ marginTop: 16 }}>
          Studijní profil
        </NavLink>

        <div className="me">
          {user?.name ?? user?.email}
          <div>
            <button className="lnk" onClick={logout}>Odhlásit se</button>
          </div>
          <div>
            <button className="lnk" onClick={() => setDark(!dark)}>
              {dark ? "Světlý režim" : "Tmavý režim"}
            </button>
          </div>
        </div>
      </nav>

      <main className="mn">
        <Outlet />
      </main>
    </div>
  );
}