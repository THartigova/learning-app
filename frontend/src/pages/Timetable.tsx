import { useEffect, useState } from 'react'
import { api } from '../services/api'

type Lesson = { subject: string; weekday: number; start: string; end: string }
type Saved = Lesson & { id: number }
type Subject = { id: number; name: string }
type Placed = { l: Saved; lane: number; lanes: number }

const DAYS = ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne']
const COLORS = ['#4B49D6', '#C97A06', '#2F7D4F', '#B8408A', '#0E7C86', '#8A5A2B']
const PX = 1.5

const toMin = (t: string) => {
  const [h, m] = t.split(':')
  return Number(h) * 60 + Number(m)
}

function layout(day: Saved[]): Placed[] {
  const sorted = [...day].sort((a, b) => toMin(a.start) - toMin(b.start) || toMin(a.end) - toMin(b.end))
  const out: Placed[] = []
  let cluster: { l: Saved; lane: number }[] = []
  let clusterEnd = -1
  const flush = () => {
    const lanes = Math.max(1, ...cluster.map((c) => c.lane + 1))
    cluster.forEach((c) => out.push({ ...c, lanes }))
    cluster = []
  }
  for (const l of sorted) {
    const s = toMin(l.start)
    if (cluster.length && s >= clusterEnd) {
      flush()
      clusterEnd = -1
    }
    const used = cluster.filter((c) => toMin(c.l.end) > s).map((c) => c.lane)
    let lane = 0
    while (used.includes(lane)) lane++
    cluster.push({ l, lane })
    clusterEnd = Math.max(clusterEnd, toMin(l.end))
  }
  flush()
  return out
}

export default function Timetable() {
  const [lessons, setLessons] = useState<Lesson[] | null>(null)
  const [saved, setSaved] = useState<Saved[]>([])
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function loadSaved() {
    try {
      setSaved(await api<Saved[]>('/timetable'))
    } catch {
      setError('Rozvrh se nepodařilo načíst.')
    }
  }

  useEffect(() => {
    loadSaved()
    api<Subject[]>('/subjects').then(setSubjects).catch(() => {})
  }, [])

  async function upload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setLoading(true); setError('')
    try {
      const form = new FormData()
      form.append('file', file)
      const res = await api<{ lessons: Lesson[] }>('/timetable/parse', { method: 'POST', body: form })
      setLessons(res.lessons)
    } catch {
      setError('Rozvrh se nepodařilo přečíst. Zkus ostřejší fotku.')
    } finally {
      setLoading(false)
    }
  }

  async function confirm() {
    if (!lessons) return
    setLoading(true); setError('')
    try {
      await api('/timetable/confirm', { method: 'POST', body: JSON.stringify({ lessons }) })
      setLessons(null)
      await loadSaved()
    } catch {
      setError('Uložení se nepodařilo.')
    } finally {
      setLoading(false)
    }
  }

  function remove(i: number) {
    setLessons((prev) => (prev ? prev.filter((_, idx) => idx !== i) : null))
  }

  const colorOf = (name: string) => {
    const i = subjects.findIndex((s) => s.name === name)
    if (i >= 0) return COLORS[i % COLORS.length]
    let h = 0
    for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 997
    return COLORS[h % COLORS.length]
  }

  const hasWeekend = saved.some((l) => l.weekday >= 5)
  const nDays = hasWeekend ? 7 : 5
  const startMin = saved.length ? Math.floor(Math.min(...saved.map((l) => toMin(l.start))) / 60) * 60 : 8 * 60
  const endMin = saved.length ? Math.ceil(Math.max(...saved.map((l) => toMin(l.end))) / 60) * 60 : 16 * 60
  const height = (endMin - startMin) * PX
  const hours: number[] = []
  for (let m = startMin; m <= endMin; m += 60) hours.push(m)

  const now = new Date()
  const todayIdx = (now.getDay() + 6) % 7
  const nowMin = now.getHours() * 60 + now.getMinutes()

  const blockTextStyle = {
    display: 'block',
    maxWidth: '100%',
    minWidth: 0,
    whiteSpace: 'nowrap' as const,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  }

  return (
    <div>
      <h1>Rozvrh</h1>
      {error && <p className="err">{error}</p>}
      {loading && <p className="muted">Pracuji, chvilku to trvá…</p>}

      {!lessons && saved.length === 0 && (
        <>
          <p className="muted">Nahraj fotku rozvrhu a AI z ní vytvoří předměty.</p>
          <input type="file" accept="image/png,image/jpeg" onChange={upload} disabled={loading} />
        </>
      )}

      {lessons && (
        <div className="card">
          <h2>Zkontroluj návrh</h2>
          <table>
            <tbody>
              {lessons.map((l, i) => (
                <tr key={i}>
                  <td>{DAYS[l.weekday]}</td>
                  <td>{l.start}–{l.end}</td>
                  <td>{l.subject}</td>
                  <td><button type="button" className="lnk" onClick={() => remove(i)}>Smazat</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 12 }}>
            <button type="button" className="btn" onClick={confirm} disabled={loading}>Potvrdit a uložit</button>
            <button type="button" className="lnk" onClick={() => setLessons(null)}>Zkusit jinou fotku</button>
          </div>
        </div>
      )}

      {!lessons && saved.length > 0 && (
        <>
          <div className="tt" style={{ gridTemplateColumns: `52px repeat(${nDays}, minmax(0, 1fr))` }}>
            <div className="tt-corner" />
            {DAYS.slice(0, nDays).map((d, i) => (
              <div key={d} className={'tt-h' + (i === todayIdx ? ' today' : '')}>{d}</div>
            ))}

            <div className="tt-time" style={{ height }}>
              {hours.map((m) => {
                const isFirst = m === startMin
                const topPx = (m - startMin) * PX + (isFirst ? 10 : 0)
                return (
                  <span
                    key={m}
                    style={{
                      top: topPx,
                      transform: isFirst ? 'translateY(0)' : 'translateY(-50%)',
                    }}
                  >
                    {String(m / 60).padStart(2, '0')}:00
                  </span>
                )
              })}
            </div>

            {DAYS.slice(0, nDays).map((d, i) => (
              <div key={d} className={'tt-col' + (i === todayIdx ? ' today' : '')} style={{ height, minWidth: 0 }}>
                {hours.map((m) => (
                  <div key={m} className="tt-line" style={{ top: (m - startMin) * PX }} />
                ))}
                {layout(saved.filter((l) => l.weekday === i)).map(({ l, lane, lanes }) => {
                  const c = colorOf(l.subject)
                  return (
                    <div
                      key={l.id}
                      className="tt-les"
                      title={`${l.subject} (${l.start}–${l.end})`}
                      style={{
                        top: (toMin(l.start) - startMin) * PX,
                        height: Math.max(20, (toMin(l.end) - toMin(l.start)) * PX - 2),
                        left: `calc(${(lane / lanes) * 100}% + 2px)`,
                        width: `calc(${100 / lanes}% - 4px)`,
                        minWidth: 0,
                        overflow: 'hidden',
                        borderColor: c,
                        background: `color-mix(in srgb, ${c} 18%, var(--color-card))`,
                      }}
                    >
                      <b style={blockTextStyle}>{l.subject}</b>
                      <small style={blockTextStyle}>{l.start}–{l.end}</small>
                    </div>
                  )
                })}
                {i === todayIdx && nowMin >= startMin && nowMin <= endMin && (
                  <div className="tt-now" style={{ top: (nowMin - startMin) * PX }} />
                )}
              </div>
            ))}
          </div>

          <details style={{ marginTop: 12 }}>
            <summary className="muted" style={{ cursor: 'pointer' }}>Nahrát nový rozvrh</summary>
            <p><input type="file" accept="image/png,image/jpeg" onChange={upload} disabled={loading} /></p>
          </details>
        </>
      )}
    </div>
  )
}