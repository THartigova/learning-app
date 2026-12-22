import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../services/api'

type Subject = { id: number; name: string }
type Exam = { id: number; subject_id: number; title: string; topics: string; exam_date: string }
type Pace = { readiness: number; sessions: number }

const COLORS = ['#4B49D6', '#C97A06', '#2F7D4F', '#B8408A', '#0E7C86', '#8A5A2B']
const daysWord = (n: number) => (n === 1 ? 'den' : n >= 2 && n <= 4 ? 'dny' : 'dní')

export default function Exams() {
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [exams, setExams] = useState<Exam[]>([])
  const [pace, setPace] = useState<Record<number, Pace>>({})
  const [subjectId, setSubjectId] = useState<number | ''>('')
  const [title, setTitle] = useState('')
  const [topics, setTopics] = useState('')
  const [date, setDate] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const todayIso = new Date().toLocaleDateString('sv-SE')
  const daysTo = (iso: string) =>
    Math.round((new Date(iso + 'T00:00:00').getTime() - new Date(todayIso + 'T00:00:00').getTime()) / 86400000)

  async function load() {
    try {
      const [s, e] = await Promise.all([api<Subject[]>('/subjects'), api<Exam[]>('/exams')])
      setSubjects(s)
      const sorted = [...e].sort((a, b) => a.exam_date.localeCompare(b.exam_date))
      setExams(sorted)
      const entries = await Promise.all(
        sorted.map(async (x) => {
          const p = await api<Pace>(`/pace/${x.subject_id}?days_left=${Math.max(1, daysTo(x.exam_date))}`).catch(() => null)
          return [x.id, p] as const
        })
      )
      const map: Record<number, Pace> = {}
      entries.forEach(([id, p]) => p && (map[id] = p))
      setPace(map)
    } catch {
      setError('Testy se nepodařilo načíst.')
    }
  }

  useEffect(() => { load() }, [])

  async function add(ev: FormEvent) {
    ev.preventDefault()
    if (subjectId === '' || !title || !date) {
      setError('Vyber předmět a vyplň název a datum')
      return
    }
    setLoading(true)
    setError('')
    try {
      await api('/exams', {
        method: 'POST',
        body: JSON.stringify({ subject_id: subjectId, title, topics, exam_date: date }),
      })
      setTitle(''); setTopics(''); setDate('')
      await load()
    } catch {
      setError('Test se nepodařilo uložit.')
    } finally {
      setLoading(false)
    }
  }

  async function remove(id: number) {
    if (!window.confirm('Opravdu smazat tenhle test?')) return
    await api(`/exams/${id}`, { method: 'DELETE' })
    await load()
  }

  const subjIndex = (id: number) => subjects.findIndex((s) => s.id === id)
  const nameOf = (id: number) => subjects.find((s) => s.id === id)?.name ?? '?'

  return (
    <div>
      <h1>Testy</h1>
      

      <div className="card">
        <form onSubmit={add} style={{ margin: 0 }}>
          <select value={subjectId} onChange={(e) => setSubjectId(e.target.value ? Number(e.target.value) : '')}>
            <option value="">Předmět…</option>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <input style={{ flex: '1 1 200px' }} placeholder="Název testu" value={title} onChange={(e) => setTitle(e.target.value)} />
          <input type="date" min={todayIso} value={date} onChange={(e) => setDate(e.target.value)} />
          <input style={{ flex: '1 1 100%' }} placeholder="Témata oddělená čárkou (např. IP adresy, DNS, směrování)" value={topics} onChange={(e) => setTopics(e.target.value)} />
          <button type="submit" className="btn" disabled={loading}>{loading ? 'Ukládám…' : 'Přidat test'}</button>
        </form>
        {error && <p className="err">{error}</p>}
      </div>

      <h2>Nadcházející</h2>
      {exams.length === 0 && <p className="muted">Zatím žádný test. Přidej první nahoře.</p>}

      <div className="card" style={{ display: exams.length ? 'block' : 'none' }}>
        {exams.map((x) => {
          const d = new Date(x.exam_date + 'T00:00:00')
          const left = daysTo(x.exam_date)
          const p = pace[x.id]
          const c = COLORS[Math.max(0, subjIndex(x.subject_id)) % COLORS.length]
          const tags = x.topics.split(',').map((t) => t.trim()).filter(Boolean)
          return (
            <div key={x.id} className="ex">
              <div className="d">
                {d.getDate()}
                <small>{d.toLocaleDateString('cs-CZ', { month: 'short' })}</small>
              </div>

              <div>
                <h3>
                  <span className="dot" style={{ background: c }} />
                  {nameOf(x.subject_id)} · {x.title}
                </h3>
                {tags.length > 0 && (
                  <div className="tags">{tags.map((t) => <span key={t} className="tag">{t}</span>)}</div>
                )}
                {p && (
                  <div style={{ maxWidth: 320 }}>
                    <div className="pg"><b style={{ width: `${Math.round(p.readiness * 100)}%` }} /></div>
                    <div className="tl-sub">Připravenost {Math.round(p.readiness * 100)} % · doporučeno {p.sessions} session</div>
                  </div>
                )}
              </div>

              <div className="act">
                <span className={'pill' + (left <= 2 ? ' hot' : '')}>
                  {left === 0 ? 'dnes' : left === 1 ? 'zítra' : `za ${left} ${daysWord(left)}`}
                </span>
                <Link className="lnk" to={`/mock?subject=${x.subject_id}`}>Zkušební test</Link>
                <button className="lnk" onClick={() => remove(x.id)}>Smazat</button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}