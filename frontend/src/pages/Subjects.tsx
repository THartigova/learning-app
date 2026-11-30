import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../services/api'

type Subject = { id: number; name: string }

export default function Subjects() {
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [name, setName] = useState('')
  const [error, setError] = useState('')

  const load = () =>
    api<Subject[]>('/subjects').then(setSubjects).catch((e) => setError(e.message))

  useEffect(() => {
    load()
  }, [])

  async function add(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    try {
      await api('/subjects', { method: 'POST', body: JSON.stringify({ name }) })
      setName('')
      load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Něco se nepovedlo')
    }
  }

  async function remove(id: number) {
    await api(`/subjects/${id}`, { method: 'DELETE' })
    load()
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-5xl font-semibold tracking-tight">Předměty</h1>

      <form onSubmit={add} className="mt-10 flex gap-3">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nový předmět"
          className="h-12 flex-1 rounded-md border border-edge bg-field px-3.5 outline-none focus:border-ink"
        />
        <button className="h-12 rounded-md bg-ink px-6 font-semibold text-paper">Přidat</button>
      </form>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}

      <ul className="mt-8 border-t border-ink">
        {subjects.map((s) => (
          <li key={s.id} className="flex items-center justify-between border-b border-line py-4">
            <Link to={`/subjects/${s.id}`} className="text-lg font-medium hover:underline">
              {s.name}
            </Link>
            <button onClick={() => remove(s.id)} className="text-sm text-muted hover:text-danger">
              Smazat
            </button>
          </li>
        ))}
        {subjects.length === 0 && <li className="py-6 text-muted">Zatím tu nic není.</li>}
      </ul>
    </div>
  )
}