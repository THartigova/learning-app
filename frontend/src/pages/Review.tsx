import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from '../services/api'

type Card = { id: number; topic: string; q: string; a: string }
type Subject = { id: number; name: string }
type Mode = 'due' | 'all'

const RATINGS = [
  { value: 1, label: 'Nevěděla jsem' },
  { value: 2, label: 'Těžké' },
  { value: 3, label: 'Dobré' },
  { value: 4, label: 'Snadné' },
]

const shuffle = <T,>(a: T[]) => [...a].sort(() => Math.random() - 0.5)

export default function Review() {
  const [sp] = useSearchParams()
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [subjectId, setSubjectId] = useState<number | ''>(sp.get('subject') ? Number(sp.get('subject')) : '')
  const [mode, setMode] = useState<Mode>('due')
  const [topic, setTopic] = useState('')
  const [cards, setCards] = useState<Card[]>([])
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    api<Subject[]>('/subjects').then(setSubjects).catch(() => {})
  }, [])

  useEffect(() => {
    setLoading(true); setIndex(0); setRevealed(false); setError(''); setTopic('')
    const qs = subjectId !== '' ? `?subject_id=${subjectId}` : ''
    api<Card[]>((mode === 'due' ? '/cards/due' : '/cards') + qs)
      .then((data) => setCards(mode === 'all' ? shuffle(data) : data))
      .catch(() => setError('Kartičky se nepodařilo načíst.'))
      .finally(() => setLoading(false))
  }, [mode, subjectId])

  const topics = useMemo(() => {
    const m = new Map<string, number>()
    cards.forEach((c) => m.set(c.topic, (m.get(c.topic) ?? 0) + 1))
    return [...m.entries()]
  }, [cards])

  const list = useMemo(() => (topic ? cards.filter((c) => c.topic === topic) : cards), [cards, topic])
  const card = list[index]
  const finished = !loading && list.length > 0 && index >= list.length

  function pickTopic(t: string) {
    setTopic(t); setIndex(0); setRevealed(false)
  }

  function next() {
    setRevealed(false)
    setIndex((i) => i + 1)
  }

  async function rate(value: number) {
    if (!card) return
    setBusy(true); setError('')
    try {
      await api(`/cards/${card.id}/review`, { method: 'POST', body: JSON.stringify({ rating: value }) })
      next()
    } catch {
      setError('Hodnocení se nepodařilo uložit.')
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA' || !card) return
      if (!revealed && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault(); setRevealed(true)
      } else if (revealed && mode === 'due' && ['1', '2', '3', '4'].includes(e.key) && !busy) {
        rate(Number(e.key))
      } else if (revealed && mode === 'all' && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault(); next()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div>
      <h1>Opakování</h1>

      <form style={{ margin: '8px 0' }}>
        <select value={subjectId} onChange={(e) => setSubjectId(e.target.value ? Number(e.target.value) : '')}>
          <option value="">Všechny předměty</option>
          {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <div className="seg" style={{ margin: 0 }}>
          <button type="button" onClick={() => setMode('due')} disabled={mode === 'due'}>Na řadě</button>
          <button type="button" onClick={() => setMode('all')} disabled={mode === 'all'}>Procvičit vše</button>
        </div>
      </form>

      {topics.length > 1 && (
        <div className="chips">
          <button type="button" className={'chip' + (topic === '' ? ' on' : '')} onClick={() => pickTopic('')}>
            Vše<small>{cards.length}</small>
          </button>
          {topics.map(([t, n]) => (
            <button type="button" key={t} className={'chip' + (topic === t ? ' on' : '')} onClick={() => pickTopic(t)}>
              {t}<small>{n}</small>
            </button>
          ))}
        </div>
      )}

      {loading && <p className="muted">Načítám…</p>}
      {error && <p className="err">{error}</p>}

      {!loading && list.length === 0 && (
        <p className="muted">{mode === 'due' ? 'Tady dnes nemáš co opakovat.' : 'Zatím tu nejsou žádné kartičky.'}</p>
      )}

      {finished && (
        <div className="card" style={{ maxWidth: 860, margin: '16px auto' }}>
          <h2 style={{ marginTop: 0 }}>Hotovo</h2>
          <p>Prošla jsi {list.length} {list.length === 1 ? 'kartičku' : list.length <= 4 ? 'kartičky' : 'kartiček'}.</p>
          <button className="btn" onClick={() => { setIndex(0); setRevealed(false) }}>Projít znovu</button>
        </div>
      )}

      {!loading && card && (
        <div style={{ maxWidth: 860, margin: '16px auto' }}>
          <div className="pg" style={{ marginBottom: 8 }}>
            <b style={{ width: `${(index / list.length) * 100}%` }} />
          </div>
          <p className="muted">{index + 1} z {list.length} · {card.topic}</p>

          <div className="rface" style={{ maxWidth: '100%', minHeight: 280, padding: '36px 32px' }}>
            <div>
              <div className="lbl">{revealed ? 'Odpověď' : 'Otázka'}</div>
              {revealed ? (
                <p className="ans" style={{ fontSize: 22 }}>{card.a}</p>
              ) : (
                <h2 className="q" style={{ textTransform: 'none', fontSize: 30 }}>{card.q}</h2>
              )}
            </div>
          </div>

          <div className="ratings" style={{ justifyContent: 'center' }}>
            {!revealed ? (
              <button className="btn" onClick={() => setRevealed(true)}>
                Ukázat odpověď <kbd style={{ font: '500 11px monospace', opacity: 0.75, marginLeft: 8 }}>Mezerník</kbd>
              </button>
            ) : mode === 'due' ? (
              RATINGS.map((r) => (
                <button key={r.value} onClick={() => rate(r.value)} disabled={busy}>
                  {r.label}<kbd>{r.value}</kbd>
                </button>
              ))
            ) : (
              <button className="btn" onClick={next}>Další</button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}