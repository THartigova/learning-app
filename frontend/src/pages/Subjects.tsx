import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../services/api'

type Subject = { id: number; name: string }

const COLORS = ['#4B49D6', '#C97A06', '#2F7D4F', '#B8408A', '#0E7C86', '#8A5A2B']

export default function Subjects() {
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [name, setName] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editingName, setEditingName] = useState('')
  const [savingEdit, setSavingEdit] = useState(false)
  const [error, setError] = useState('')

  const load = () =>
    api<Subject[]>('/subjects')
      .then(setSubjects)
      .catch((e) => setError(e.message || 'Předměty se nepodařilo načíst.'))

  useEffect(() => {
    load()
  }, [])

  async function add(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    setError('')
    try {
      await api('/subjects', { method: 'POST', body: JSON.stringify({ name: name.trim() }) })
      setName('')
      load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Něco se nepovedlo.')
    }
  }

  function startEdit(s: Subject) {
    setError('')
    setEditingId(s.id)
    setEditingName(s.name)
  }

  function cancelEdit() {
    setEditingId(null)
    setEditingName('')
  }

  async function saveEdit(id: number) {
    const trimmed = editingName.trim()
    if (!trimmed || savingEdit) return
    setSavingEdit(true)
    setError('')
    try {
      await api(`/subjects/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ name: trimmed }),
      })
      setEditingId(null)
      setEditingName('')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Přejmenování se nepodařilo.')
    } finally {
      setSavingEdit(false)
    }
  }

  async function remove(id: number, subjectName: string) {
    if (!window.confirm(`Opravdu chceš smazat předmět „${subjectName}“?`)) return
    setError('')
    try {
      await api(`/subjects/${id}`, { method: 'DELETE' })
      if (editingId === id) cancelEdit()
      load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Smazání se nepodařilo.')
    }
  }

  return (
    <div>
      <h1>Předměty</h1>

      <form onSubmit={add} style={{ maxWidth: 560, margin: '16px 0 24px' }}>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nový předmět"
          style={{ flex: 1, minWidth: 200 }}
        />
        <button type="submit" className="btn">Přidat</button>
      </form>

      {error && <p className="err">{error}</p>}

      {subjects.length === 0 ? (
        <p className="muted">Zatím tu nic není. Přidej první předmět výše.</p>
      ) : (
        <div className="subj-grid">
          {subjects.map((s, i) => {
            const isEditing = editingId === s.id
            return (
              <div
                key={s.id}
                className="subj-card"
                style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
              >
                {isEditing ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <input
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          saveEdit(s.id)
                        } else if (e.key === 'Escape') {
                          cancelEdit()
                        }
                      }}
                      autoFocus
                      disabled={savingEdit}
                      style={{ width: '100%' }}
                    />
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <button
                        type="button"
                        className="btn"
                        disabled={savingEdit || !editingName.trim()}
                        onClick={() => saveEdit(s.id)}
                        style={{ minHeight: 34, padding: '6px 12px', fontSize: 13 }}
                      >
                        {savingEdit ? 'Ukládám…' : 'Uložit'}
                      </button>
                      <button
                        type="button"
                        className="lnk"
                        disabled={savingEdit}
                        onClick={cancelEdit}
                        style={{ fontSize: 13, minHeight: 0, padding: '4px 6px' }}
                      >
                        Zrušit
                      </button>
                    </div>
                  </div>
                ) : (
                  <Link to={`/subjects/${s.id}`} style={{ textDecoration: 'none', flex: 1 }}>
                    <b>
                      <span className="dot" style={{ background: COLORS[i % COLORS.length] }} />
                      {s.name}
                    </b>
                  </Link>
                )}

                {!isEditing && (
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, alignItems: 'center' }}>
                    <button
                      type="button"
                      className="lnk"
                      style={{ fontSize: 13, minHeight: 0, padding: '2px 4px', color: 'var(--color-muted)' }}
                      onClick={() => startEdit(s)}
                    >
                      Přejmenovat
                    </button>
                    <button
                      type="button"
                      className="lnk"
                      style={{ fontSize: 13, minHeight: 0, padding: '2px 4px', color: 'var(--color-muted)' }}
                      onClick={() => remove(s.id, s.name)}
                    >
                      Smazat
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}