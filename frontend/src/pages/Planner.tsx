import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../services/api'

type Session = { date: string; start: string; end: string; subject: string; topic: string; minutes: number }
type Lesson = { id: number; subject: string; weekday: number; start: string; end: string }
type Ev = { id: number; title: string; start: string; end: string; calendar?: string }
type Subject = { id: number; name: string }

const DAYS = ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne']
const COLORS = ['#4B49D6', '#C97A06', '#2F7D4F', '#B8408A', '#0E7C86', '#8A5A2B']
const PX = 1.1

const iso = (d: Date) => d.toLocaleDateString('sv-SE')
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }
const mondayOf = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return addDays(x, -((x.getDay() + 6) % 7)) }
const toMin = (t: string) => { const [h, m] = t.split(':'); return Number(h) * 60 + Number(m) }
const asUtc = (s: string) => (/[zZ]$|[+-]\d\d:?\d\d$/.test(s) ? s : s + 'Z')

export default function Planner() {
  const [plan, setPlan] = useState<Session[]>([])
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [events, setEvents] = useState<Ev[]>([])
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [week, setWeek] = useState(() => mondayOf(new Date()))
  const [sel, setSel] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([
      api<Session[]>('/plan'),
      api<Lesson[]>('/timetable').catch(() => []),
      api<{ events: Ev[] }>('/calendar').catch(() => ({ events: [] as Ev[] })),
      api<Subject[]>('/subjects').catch(() => []),
    ])
      .then(([p, l, c, s]) => {
        setPlan(p); setLessons(l); setEvents(c.events ?? []); setSubjects(s)
        // přeskoč na první týden, kde něco je
        const today = iso(new Date())
        const first = p.find((x) => x.date >= today)
        if (first) {
          const mon = mondayOf(new Date(first.date + 'T00:00:00'))
          const thisMon = mondayOf(new Date())
          if (!p.some((x) => x.date >= iso(thisMon) && x.date <= iso(addDays(thisMon, 6)))) setWeek(mon)
        }
      })
      .catch(() => setError('Plán se nepodařilo načíst.'))
      .finally(() => setLoading(false))
  }, [])

  const colorOf = (name: string) => {
    const i = subjects.findIndex((s) => s.name === name)
    return COLORS[(i >= 0 ? i : name.length) % COLORS.length]
  }

  const weekDays = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(week, i))
  const weekSessions = plan.filter((s) => s.date >= iso(weekDays[0]) && s.date <= iso(weekDays[6]))
  const hasWeekend = weekSessions.some((s) => s.date >= iso(weekDays[5]))
  const nDays = hasWeekend ? 7 : 5

  const startMin = Math.min(8 * 60, ...weekSessions.map((s) => Math.floor(toMin(s.start) / 60) * 60))
  const endMin = Math.max(20 * 60, ...weekSessions.map((s) => Math.ceil(toMin(s.end) / 60) * 60))
  const height = (endMin - startMin) * PX
  const hours: number[] = []
  for (let m = startMin; m <= endMin; m += 60) hours.push(m)

  // události z kalendářů, které zasahují do daného dne
  function evSegments(d: Date) {
    const ds = new Date(d); ds.setHours(0, 0, 0, 0)
    const de = addDays(ds, 1)
    const out: { id: number; title: string; lo: number; hi: number }[] = []
    events.forEach((ev) => {
      const s = new Date(asUtc(ev.start)), e = new Date(asUtc(ev.end))
      if (e <= ds || s >= de) return
      let lo = s > ds ? (s.getTime() - ds.getTime()) / 60000 : 0
      let hi = e < de ? (e.getTime() - ds.getTime()) / 60000 : 1440
      if (hi - lo >= 600) return // celodenní události nekreslíme
      lo = Math.max(lo, startMin); hi = Math.min(hi, endMin)
      if (hi > lo) out.push({ id: ev.id, title: ev.title, lo, hi })
    })
    return out
  }

  const now = new Date()
  const nowMin = now.getHours() * 60 + now.getMinutes()
  const total = weekSessions.reduce((a, s) => a + s.minutes, 0)
  const title = `${weekDays[0].toLocaleDateString('cs-CZ', { day: 'numeric', month: 'numeric' })} – ${weekDays[6].toLocaleDateString('cs-CZ', { day: 'numeric', month: 'numeric' })}`

  return (
    <div>
      <h1>Plánovač</h1>
      {error && <p className="err">{error}</p>}
      {loading && <p className="muted">Načítám…</p>}

      {!loading && plan.length === 0 && (
        <p className="muted">Zatím nemáš žádný test. Přidej ho na stránce <Link to="/exams"><b>Testy</b></Link>.</p>
      )}

      {!loading && plan.length > 0 && (
        <>
          <div className="wkbar">
            <button onClick={() => setWeek(addDays(week, -7))}>←</button>
            <h2>{title}</h2>
            <button onClick={() => setWeek(addDays(week, 7))}>→</button>
            <button className="lnk" onClick={() => setWeek(mondayOf(new Date()))}>Dnes</button>
            <span className="muted" style={{ marginLeft: 'auto' }}>
              {weekSessions.length} session · {total} min
            </span>
          </div>

          <div className="tt" style={{ gridTemplateColumns: `52px repeat(${nDays}, minmax(0, 1fr))` }}>
            <div className="tt-corner" />
            {weekDays.slice(0, nDays).map((d, i) => (
              <div key={i} className={'tt-h' + (iso(d) === iso(now) ? ' today' : '')}>
                {DAYS[i]} {d.getDate()}.
              </div>
            ))}

            <div className="tt-time" style={{ height }}>
              {hours.map((m) => (
                <span key={m} style={{ top: (m - startMin) * PX }}>{String(m / 60).padStart(2, '0')}:00</span>
              ))}
            </div>

            {weekDays.slice(0, nDays).map((d, i) => {
              const isToday = iso(d) === iso(now)
              return (
                <div key={i} className={'tt-col' + (isToday ? ' today' : '')} style={{ height }}>
                  {hours.map((m) => <div key={m} className="tt-line" style={{ top: (m - startMin) * PX }} />)}

                  {lessons.filter((l) => l.weekday === i).map((l) => {
                    const lo = Math.max(toMin(l.start), startMin), hi = Math.min(toMin(l.end), endMin)
                    if (hi <= lo) return null
                    return (
                      <div key={'l' + l.id} className="tt-les school" style={{ top: (lo - startMin) * PX, height: (hi - lo) * PX - 2, left: 2, right: 2 }}>
                        <small>{l.subject}</small>
                      </div>
                    )
                  })}

                  {evSegments(d).map((e) => (
                    <div key={'e' + e.id + e.lo} className="tt-les cal" style={{ top: (e.lo - startMin) * PX, height: (e.hi - e.lo) * PX - 2, left: 2, right: 2 }}>
                      <small>{e.title}</small>
                    </div>
                  ))}

                  {plan.filter((s) => s.date === iso(d)).map((s, k) => {
                    const c = colorOf(s.subject)
                    const on = sel === s
                    return (
                      <div
                        key={k}
                        className={'tt-les sess' + (on ? ' sel' : '')}
                        onClick={() => setSel(on ? null : s)}
                        style={{
                          top: (toMin(s.start) - startMin) * PX,
                          height: (toMin(s.end) - toMin(s.start)) * PX - 2,
                          left: 6, right: 6,
                          borderColor: c,
                          background: `color-mix(in srgb, ${c} 28%, var(--color-card))`,
                        }}
                      >
                        <b>{s.subject}</b>
                        <small>{s.topic}</small>
                      </div>
                    )
                  })}

                  {isToday && nowMin >= startMin && nowMin <= endMin && (
                    <div className="tt-now" style={{ top: (nowMin - startMin) * PX }} />
                  )}
                </div>
              )
            })}
          </div>

          <p className="muted" style={{ fontSize: 13 }}>
            Šrafováno = škola · oranžově = tvoje kalendáře · barevně = navržené study sessions. Klikni na session pro detail.
          </p>

          {weekSessions.length === 0 && (
            <p className="muted">Tento týden nemáš žádnou session. Zkus listovat šipkami.</p>
          )}

          {sel && (
            <div className="card" style={{ maxWidth: 520 }}>
              <div className="lbl">{new Date(sel.date).toLocaleDateString('cs-CZ', { weekday: 'long', day: 'numeric', month: 'numeric' })}</div>
              <h2 style={{ margin: '4px 0', color: 'var(--color-ink)', textTransform: 'none', letterSpacing: 0, fontSize: 22 }}>{sel.subject}</h2>
              <p>{sel.start}–{sel.end} · {sel.minutes} min · {sel.topic}</p>
              <Link className="btn" to="/review">Začít opakování</Link>{' '}
              <Link className="lnk" to="/pomodoro">Pomodoro</Link>
            </div>
          )}
        </>
      )}
    </div>
  )
}