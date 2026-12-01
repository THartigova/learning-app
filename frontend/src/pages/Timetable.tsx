import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../services/api'

type Lesson = { subject: string; weekday: number; start: string; end: string }
const DAYS = ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne']

export default function Timetable() {
  const [lessons, setLessons] = useState<Lesson[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  async function upload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setLoading(true); setError('')
    try {
      const form = new FormData()
      form.append('file', file)           // jméno musí sedět s parametrem "file" v backendu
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
    setLoading(true)
    try {
      await api('/timetable/confirm', { method: 'POST', body: JSON.stringify({ lessons }) })
      navigate('/subjects')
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
      <h1>Nahrát rozvrh</h1>

      {!lessons && (
        <input type="file" accept="image/png,image/jpeg" onChange={upload} disabled={loading} />
      )}
      {loading && <p>Čtu rozvrh, chvilku to trvá…</p>}
      {error && <p>{error}</p>}

      {lessons && (
        <>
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
    </div>
  )
}