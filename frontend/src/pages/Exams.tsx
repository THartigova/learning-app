import { useEffect, useState } from 'react'
import type { FormEvent } from "react";
import { api } from '../services/api'

type Subject = { id: number; name: string }
type Exam = { id: number; subject_id: number; title: string; topics: string; exam_date: string }

const fmtDate = (iso: string) =>
    new Date(iso + "T00:00:00").toLocaleDateString("cs-CZ", { day: "numeric", month: "numeric", year: "numeric" })

export default function Exams() {
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [exams, setExams] = useState<Exam[]>([])
  const [subjectId, setSubjectId] = useState<number | ''>('')
  const [title, setTitle] = useState('')
  const [topics, setTopics] = useState('')
  const [date, setDate] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function load() {
    const [s, e] = await Promise.all([
      api<Subject[]>('/subjects'),
      api<Exam[]>('/exams'),
    ])
    setSubjects(s)
    setExams(e)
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
        body: JSON.stringify({
            subject_id: subjectId, title, topics, exam_date: date,
            }),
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
    await api(`/exams/${id}`, { method: 'DELETE' })
    await load()
  }

  const nameOf = (id: number) => subjects.find(s => s.id === id)?.name ?? '?'

  return (
    <div>
      <h1>Testy</h1>

      <form onSubmit={add}>
        <select value={subjectId} onChange={e => setSubjectId(e.target.value ? Number(e.target.value) : '')}>
          <option value="">Předmět…</option>
          {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <input placeholder="Název testu" value={title} onChange={e => setTitle(e.target.value)} />
        <input placeholder="Témata (oddělená čárkou)" value={topics} onChange={e => setTopics(e.target.value)} />
        <input type="date" value={date} onChange={e => setDate(e.target.value)} />
        <button type="submit" disabled={loading}>{loading ? 'Ukládám…' : 'Přidat test'}</button>
      </form>
      {error && <p>{error}</p>}

      <ul>
        {exams.map(x => (
          <li key={x.id}>
            {fmtDate(x.exam_date)} · {nameOf(x.subject_id)} · {x.title}
            <button className='lnk' onClick={() => remove(x.id)}>Smazat</button>
          </li>
        ))}
      </ul>
    </div>
  )
}