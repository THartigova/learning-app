import { useEffect, useState } from 'react'
import { api } from '../services/api'

type Session = {
  date: string; start: string; end: string
  subject: string; topic: string; minutes: number
}

const fmtDay = (iso: string) =>
  new Date(iso).toLocaleDateString('cs-CZ', { weekday: 'long', day: 'numeric', month: 'numeric' })

export default function Planner() {
  const [plan, setPlan] = useState<Session[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api<Session[]>('/plan').then(setPlan).finally(() => setLoading(false))
  }, [])

  const byDate = plan.reduce<Record<string, Session[]>>((acc, s) => {
    ;(acc[s.date] ||= []).push(s)
    return acc
  }, {})

  return (
    <div>
      <h1>Plánovač</h1>
      {loading && <p>Načítám…</p>}
      {!loading && plan.length === 0 && <p>Zatím nemáš žádný test. Přidej ho na stránce Testy.</p>}
      {Object.entries(byDate).map(([day, items]) => (
        <section key={day}>
          <h2>{fmtDay(day)}</h2>
          {items.map((s, i) => (
            <div key={i}>
              {s.start}–{s.end} · {s.subject} · {s.topic}
            </div>
          ))}
        </section>
      ))}
    </div>
  )
}