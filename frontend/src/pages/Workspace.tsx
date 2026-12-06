import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { api } from '../services/api'

type Material = { id: number; title: string; chars: number }
type Card = { q: string; a: string }
type Result = { topic: string; key_points: string[]; cards: Card[] }

export default function Workspace() {
  const { id } = useParams()
  const subjectId = Number(id)

  const [materials, setMaterials] = useState<Material[]>([])
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const [url, setUrl] = useState('')
  const [topic, setTopic] = useState('')
  const [result, setResult] = useState<Result | null>(null)
  const [shown, setShown] = useState<number | null>(null)   // index kartičky s odkrytou odpovědí
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  async function load() {
    setMaterials(await api<Material[]>(`/materials?subject_id=${subjectId}`))
  }
  useEffect(() => { load() }, [subjectId])

  async function run(label: string, fn: () => Promise<void>) {
    setBusy(label); setError('')
    try { await fn() }
    catch (e) { setError(e instanceof Error ? e.message : 'Něco se nepovedlo') }
    finally { setBusy('') }
  }

  const addText = () => run('text', async () => {
    await api('/materials', {
      method: 'POST',
      body: JSON.stringify({ subject_id: subjectId, title, text }),
    })
    setTitle(''); setText(''); await load()
  })

  const addUrl = () => run('url', async () => {
    await api('/materials/from-url', {
      method: 'POST',
      body: JSON.stringify({ subject_id: subjectId, title: title || url, url }),
    })
    setUrl(''); setTitle(''); await load()
  })

  const remove = (mid: number) => run('del', async () => {
    await api(`/materials/${mid}`, { method: 'DELETE' }); await load()
  })

  const generate = () => run('gen', async () => {
    setShown(null)
    setResult(await api<Result>('/sessions/generate', {
      method: 'POST',
      body: JSON.stringify({ subject_id: subjectId, topic, minutes: 30 }),
    }))
  })

  return (
    <div>
      <h1>Předmět</h1>
      {error && <p>{error}</p>}

      <h2>Materiály</h2>
      <ul>
        {materials.map(m => (
          <li key={m.id}>
            {m.title} ({m.chars} znaků)
            <button className='lnk' onClick={() => remove(m.id)}>Smazat</button>
          </li>
        ))}
      </ul>

      <h3>Přidat materiál</h3>
      <input placeholder="Název" value={title} onChange={e => setTitle(e.target.value)} />
      <textarea placeholder="Vlož text poznámek (aspoň 20 znaků)" rows={6}
        value={text} onChange={e => setText(e.target.value)} />
      <button onClick={addText} disabled={!!busy || !title || text.length < 20}>
        {busy === 'text' ? 'Ukládám…' : 'Uložit text'}
      </button>

      <div>
        <input placeholder="nebo adresa stránky (https://…)" value={url} onChange={e => setUrl(e.target.value)} />
        <button onClick={addUrl} disabled={!!busy || !url}>
          {busy === 'url' ? 'Stahuji…' : 'Přidat z URL'}
        </button>
      </div>

      <h2>Studijní session</h2>
      <input placeholder="Téma" value={topic} onChange={e => setTopic(e.target.value)} />
      <button onClick={generate} disabled={!!busy || !topic || materials.length === 0}>
        {busy === 'gen' ? 'Připravuji…' : 'Vygenerovat study session'}
      </button>

      {result && (
        <div>
          <h3>Klíčové body</h3>
          <ul>{result.key_points.map((p, i) => <li key={i}>{p}</li>)}</ul>

          <h3>Kartičky</h3>
          {result.cards.map((c, i) => (
            <div key={i} onClick={() => setShown(shown === i ? null : i)} style={{ cursor: 'pointer' }}>
              <b>{i + 1}. {c.q}</b>
              {shown === i && <div>{c.a}</div>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}