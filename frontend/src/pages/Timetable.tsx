import { useEffect, useState } from 'react'
import { api } from '../services/api'

type Lesson = { subject: string; weekday: number; start: string; end: string }
type Saved = Lesson & { id: number }
const DAYS = ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne']

export default function Timetable() {
  const [lessons, setLessons] = useState<Lesson[] | null>(null)   
  const [saved, setSaved] = useState<Saved[]>([])                 
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function loadSaved() {
    setSaved(await api<Saved[]>('/timetable'))
  }

  useEffect(() => { loadSaved() }, [])

  async function upload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setLoading(true); setError('')
    try {
      const form = new FormData()
      form.append('file', file)
      const res = await api<{ lessons: Lesson[] }>('/timetable/parse', {
        method: 'POST',
        body: form,
      })
      setLessons(res.lessons)
    } catch {
      setError('Rozvrh se nepodařilo přečíst. Zkus ostřejší fotku.')
    } finally {
      setLoading(false)
    }
  }

  async function confirm() {
    setLoading(true); setError('')
    try {
      await api('/timetable/confirm', {
        method: 'POST',
        body: JSON.stringify({ lessons }),
      })
      setLessons(null)
      await loadSaved()
    } catch {
      setError('Uložení se nepodařilo.')
    } finally {
      setLoading(false)
    }
  }

  function remove(i: number) {
    setLessons(lessons!.filter((_, idx) => idx !== i))
  }

  return (
    <div>
      <h1>Rozvrh</h1>

      {!lessons && (
        <input type="file" accept="image/png,image/jpeg" onChange={upload} disabled={loading} />
      )}
      {loading && <p>Pracuji, chvilku to trvá…</p>}
      {error && <p>{error}</p>}

      {lessons && (
        <>
          <h2>Zkontroluj návrh</h2>
          <table>
            <tbody>
              {lessons.map((l, i) => (
                <tr key={i}>
                  <td>{DAYS[l.weekday]}</td>
                  <td>{l.start}–{l.end}</td>
                  <td>{l.subject}</td>
                  <td><button onClick={() => remove(i)}>Smazat</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          <button onClick={confirm} disabled={loading}>Potvrdit a uložit</button>
          <button onClick={() => setLessons(null)}>Zkusit jinou fotku</button>
        </>
      )}

      {!lessons && saved.length > 0 && (
        <div>
          <h2>Tvůj rozvrh</h2>
          {DAYS.slice(0, 5).map((d, i) => (
            <div key={d}>
              <h3>{d}</h3>
              {saved.filter(l => l.weekday === i).map(l => (
                <div key={l.id}>{l.start}–{l.end} · {l.subject}</div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}