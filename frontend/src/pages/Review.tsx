import { useEffect, useState } from 'react'
import { api } from '../services/api'

type Card = { id: number; topic: string; q: string; a: string }
type Mode = 'due' | 'all'

const RATINGS = [
  { value: 1, label: 'Nevěděla jsem' },
  { value: 2, label: 'Těžké' },
  { value: 3, label: 'Dobré' },
  { value: 4, label: 'Snadné' },
]

const shuffle = <T,>(a: T[]) => [...a].sort(() => Math.random() - 0.5)

export default function Review() {
  const [mode, setMode] = useState<Mode>('due')
  const [cards, setCards] = useState<Card[]>([])
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    setLoading(true); setIndex(0); setRevealed(false); setError('')
    api<Card[]>(mode === 'due' ? '/cards/due' : '/cards')
      .then(data => setCards(mode === 'all' ? shuffle(data) : data))
      .catch(() => setError('Kartičky se nepodařilo načíst.'))
      .finally(() => setLoading(false))
  }, [mode])

  async function rate(value: number) {
    setBusy(true); setError('')
    try {
      await api(`/cards/${cards[index].id}/review`, {
        method: 'POST',
        body: JSON.stringify({ rating: value }),
      })
      next()
    } catch {
      setError('Hodnocení se nepodařilo uložit.')
    } finally {
      setBusy(false)
    }
  }

  function next() {
    setRevealed(false)
    setIndex(index + 1)
  }

  const card = cards[index]

  return (
    <div>
      <h1>Opakování</h1>

      <div className='seg'>
        <button onClick={() => setMode('due')} disabled={mode === 'due'}>Na řadě</button>
        <button onClick={() => setMode('all')} disabled={mode === 'all'}>Procvičit vše</button>
      </div>

      {loading && <p>Načítám…</p>}
      {error && <p>{error}</p>}

      {!loading && cards.length === 0 && (
        <p>{mode === 'due' ? 'Dnes nemáš co opakovat.' : 'Zatím nemáš žádné kartičky.'}</p>
      )}

      {!loading && cards.length > 0 && index >= cards.length && (
        <p>Hotovo, prošla jsi {cards.length} kartiček.</p>
      )}

      {!loading && card && (
        <div>
          <p className="muted">{index + 1} z {cards.length} · {card.topic}</p>
          <h2 className="q">{card.q}</h2>

          {!revealed ? (
            <button className="btn" onClick={() => setRevealed(true)}>Ukázat odpověď</button>
          ) : (
            <>
              <p style={{ fontSize: 20, lineHeight: 1.5 }}>{card.a}</p>
              <div className="ratings">
                {mode === 'due' ? (
                  RATINGS.map(r => (
                    <button key={r.value} onClick={() => rate(r.value)} disabled={busy}>{r.label}</button>
                  ))
                ) : (
                  <button className="btn" onClick={next}>Další</button>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}