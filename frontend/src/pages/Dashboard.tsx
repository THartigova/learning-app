import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../services/api'
import { useAuth } from '../services/AuthContext'  
import Kapka from "../components/Kapka";

type Session = { date: string; start: string; end: string; subject: string; topic: string; minutes: number }
type Lesson = { weekday: number; start: string; end: string }
type Exam = { id: number; subject_id: number; title: string; exam_date: string }
type Subject = { id: number; name: string }
type Row = { kind: 'school' | 'session'; start: string; end: string; title: string; sub: string }

const iso = (d: Date) => d.toLocaleDateString('sv-SE')          
const hm = (d: Date) => d.toTimeString().slice(0, 5)         
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const daysTo = (d: string) =>
  Math.round((new Date(d + 'T00:00:00').getTime() - new Date(iso(new Date()) + 'T00:00:00').getTime()) / 86400000)
const inDays = (n: number) => (n === 0 ? 'dnes' : n === 1 ? 'zítra' : `za ${n} ${n < 5 ? 'dny' : 'dní'}`)

export default function Dashboard() {
  const { user } = useAuth()
  const [plan, setPlan] = useState<Session[]>([])
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [exams, setExams] = useState<Exam[]>([])
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [dueCount, setDueCount] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      api<Session[]>('/plan'),
      api<Lesson[]>('/timetable'),
      api<Exam[]>('/exams'),
      api<Subject[]>('/subjects'),
      api<unknown[]>('/cards/due'),
    ])
      .then(([p, l, e, s, c]) => { setPlan(p); setLessons(l); setExams(e); setSubjects(s); setDueCount(c.length) })
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <p>Načítám…</p>

  const now = new Date()
  const today = iso(now)
  const nowHM = hm(now)
  const nowMin = now.getHours() * 60 + now.getMinutes()
  const wd = (now.getDay() + 6) % 7                              

  const todayLessons = lessons.filter(l => l.weekday === wd)
  const rows: Row[] = []
  if (todayLessons.length) {
    const starts = todayLessons.map(l => l.start).sort()
    const ends = todayLessons.map(l => l.end).sort()
    rows.push({ kind: 'school', start: starts[0], end: ends[ends.length - 1], title: 'Škola', sub: `${todayLessons.length} hodin` })
  }
  plan.filter(s => s.date === today).forEach(s =>
    rows.push({ kind: 'session', start: s.start, end: s.end, title: `${s.subject} · ${s.topic}`, sub: `${s.minutes} min` }))
  rows.sort((a, b) => a.start.localeCompare(b.start))
  const nowIdx = rows.findIndex(r => r.start > nowHM)           

  // dnešní sessions pro hlavičku
  const sessionsToday = plan.filter(s => s.date === today)

  // další session
  const next = plan.find(s => s.date > today || (s.date === today && s.start > nowHM))
  const nextWhen = (s: Session) => {
    if (s.date !== today) return cap(new Date(s.date + 'T00:00:00').toLocaleDateString('cs-CZ', { weekday: 'long', day: 'numeric', month: 'numeric' }))
    const [h, m] = s.start.split(':').map(Number)
    const diff = h * 60 + m - nowMin
    return diff >= 60 ? `za ${Math.floor(diff / 60)} h ${diff % 60} min` : `za ${diff} min`
  }

  const sunday = new Date(now); sunday.setDate(now.getDate() + (6 - wd))
  const weekCount = plan.filter(s => s.date <= iso(sunday)).length

  const upcomingExams = exams.filter(e => daysTo(e.exam_date) >= 0)
  const nearestExamDays = upcomingExams.length > 0 ? daysTo(upcomingExams[0].exam_date) : 999

  const say =
    nearestExamDays === 0 ? "Dnes píšeš test! Dýchej, zvládneš to."
    : nearestExamDays === 1 ? "Zítra test! Dneska to dáme za hodinku."
    : nearestExamDays <= 3 ? `Za ${nearestExamDays} dny test. Jedeme naplno.`
    : "Klid, času je dost. Dáme dneska pár karet?";

  const hour = now.getHours()
  const greeting = hour < 9 ? 'Dobré ráno' : hour < 18 ? 'Dobrý den' : 'Dobrý večer'

  return (
    <div>
      <div className="dash-head">
        <div>
          <div className="muted">{greeting}{user?.name ? ` · ${user.name}` : ''}</div>
          
          <div className="flex items-center gap-4 my-2">
            <Kapka />
            <div className="bub text-sm font-medium">{say}</div>
          </div>
          <h1 className="serif-h">
            Dnes ti stačí <span className="mark">{sessionsToday.length} {sessionsToday.length === 1 ? "session" : "sessions"}</span>.
          </h1>
        </div>
        <div className="muted">Tento týden: <b style={{ color: 'var(--color-ink)' }}>{weekCount}</b> sessions v plánu</div>
      </div>

      <div className="dash">
        <section className="card">
          <h2>Dnes na programu</h2>
          {rows.length === 0 && <p className="muted">Dnes nemáš nic naplánováno.</p>}
          {rows.map((r, i) => (
            <div key={i}>
              {i === nowIdx && <div className="now-line">Teď · {nowHM}</div>}
              <div className={`tl-row ${r.end < nowHM ? 'past' : ''}`}>
                <span className="tl-time">{r.start}–{r.end}</span>
                <div>
                  <div>{r.title}</div>
                  <div className="tl-sub">{r.sub}</div>
                </div>
                {r.kind === 'session' && r.end >= nowHM && <span className="pill">Učení</span>}
              </div>
            </div>
          ))}
          {rows.length > 0 && nowIdx === -1 && <div className="now-line">Teď · {nowHM}</div>}
          <p><Link to="/planner"><b>Otevřít plánovač →</b></Link></p>
        </section>

        <div className="stack">
          <section className="card-dark">
            {next ? (
              <>
                <div className="muted">Další session · {nextWhen(next)}</div>
                <div style={{ fontSize: 44, fontWeight: 600, letterSpacing: -1.5, lineHeight: 1.05, margin: '10px 0 4px' }}>{next.subject}</div>
                <div className="muted">{next.topic}</div>
                <p className="muted">{next.start} · {next.minutes} min</p>
                <Link to="/review" className="btn">Začít</Link>
              </>
            ) : (
              <>
                <div className="muted">Další session</div>
                <p>Zatím nemáš nic naplánováno. Přidej test a plán se vytvoří sám.</p>
                <Link to="/exams" className="btn">Přidat test</Link>
              </>
            )}
          </section>

          <section className="card">
            <h2>Nejbližší testy</h2>
            {upcomingExams.length === 0 && <p className="muted">Žádný test na obzoru.</p>}
            {upcomingExams.slice(0, 3).map(e => (
              <div key={e.id} className="exam-row">
                <b>{new Date(e.exam_date + 'T00:00:00').toLocaleDateString('cs-CZ', { day: 'numeric', month: 'numeric' })}</b>
                <div>
                  <div>{subjects.find(s => s.id === e.subject_id)?.name}</div>
                  <div className="tl-sub">{e.title}</div>
                </div>
                <span className={`pill ${daysTo(e.exam_date) <= 2 ? 'hot' : ''}`}>{inDays(daysTo(e.exam_date))}</span>
              </div>
            ))}
          </section>

          <section className="card">
            <h2>Kartičky</h2>
            <p style={{ margin: 0 }}>
              {dueCount === 0 ? 'Dnes nic nečeká.' : <><b>{dueCount}{dueCount >= 20 ? '+' : ''}</b> čeká na zopakování. <Link to="/review"><b>Opakovat →</b></Link></>}
            </p>
          </section>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 48 }}>
        <h2 style={{ margin: 0 }}>Předměty</h2>
        <Link to="/subjects"><b>Všechny předměty →</b></Link>
      </div>
      <div className="subj-grid" style={{ marginTop: 16 }}>
        {subjects.slice(0, 6).map(s => (
          <Link key={s.id} to={`/subjects/${s.id}`} className="subj-card">
            <b>{s.name}</b>
            <span className="tl-sub">{upcomingExams.find(e => e.subject_id === s.id)?.title ?? 'Bez nadcházejícího testu'}</span>
            <div style={{ marginTop: 14, fontWeight: 600, fontSize: 14 }}>Pokračovat →</div>
          </Link>
        ))}
      </div>
    </div>
  )
}