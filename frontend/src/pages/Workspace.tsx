import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../services/api'

type Subject = { id: number; name: string }
type Material = { id: number; title: string; chars: number }
type Card = { q: string; a: string }
type Result = { topic: string; key_points: string[]; cards: Card[] }

export default function Workspace() {
  const { id } = useParams()
  const subjectId = Number(id)

  const [subject, setSubject] = useState<Subject | null>(null)
  const [materials, setMaterials] = useState<Material[]>([])
  const [mode, setMode] = useState<'text' | 'url'>('text')
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const [url, setUrl] = useState('')
  const [topic, setTopic] = useState('')
  const [result, setResult] = useState<Result | null>(null)
  const [shown, setShown] = useState<number | null>(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  async function load() {
    setMaterials(await api<Material[]>(`/materials?subject_id=${subjectId}`))
  }

  useEffect(() => {
    load().catch(() => setError('Materiály se nepodařilo načíst.'))
    api<Subject[]>('/subjects')
      .then((list) => setSubject(list.find((s) => s.id === subjectId) ?? null))
      .catch(() => {})
  }, [subjectId])

  async function run(label: string, fn: () => Promise<void>) {
    setBusy(label); setError('')
    try { await fn() }
    catch (e) { setError(e instanceof Error ? e.message : 'Něco se nepovedlo') }
    finally { setBusy('') }
  }

  const addText = () => run('text', async () => {
    await api('/materials', { method: 'POST', body: JSON.stringify({ subject_id: subjectId, title, text }) })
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
      <h1>{subject?.name ?? '…'}</h1>
      <p className="muted">{materials.length} {materials.length === 1 ? 'zdroj' : materials.length >= 2 && materials.length <= 4 ? 'zdroje' : 'zdrojů'}</p>
      {error && <p className="err">{error}</p>}

      <div className="nb">
        <div className="card">
          <h2>Zdroje</h2>
          {materials.length === 0 && <p className="muted">Zatím nic. Přidej poznámky nebo odkaz.</p>}
          {materials.map((m) => (
            <div key={m.id} className="src">
              <span className="dot" style={{ background: 'var(--color-blue)' }} />
              <div>
                <b>{m.title}</b>
                <small>{m.chars} znaků</small>
              </div>
              <button className="x" onClick={() => remove(m.id)} disabled={!!busy} title="Smazat">✕</button>
            </div>
          ))}

          <h2 style={{ marginTop: 22 }}>Přidat zdroj</h2>
          <div className="chips">
            <button type="button" className={'chip' + (mode === 'text' ? ' on' : '')} onClick={() => setMode('text')}>Text</button>
            <button type="button" className={'chip' + (mode === 'url' ? ' on' : '')} onClick={() => setMode('url')}>Odkaz</button>
          </div>
          <input style={{ width: '100%', marginBottom: 8 }} placeholder="Název" value={title} onChange={(e) => setTitle(e.target.value)} />
          {mode === 'text' ? (
            <>
              <textarea placeholder="Vlož text poznámek (aspoň 20 znaků)" rows={6} value={text} onChange={(e) => setText(e.target.value)} />
              <p><button onClick={addText} disabled={!!busy || !title || text.length < 20}>
                {busy === 'text' ? 'Ukládám…' : 'Uložit text'}
              </button></p>
            </>
          ) : (
            <>
              <input style={{ width: '100%' }} placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} />
              <p><button onClick={addUrl} disabled={!!busy || !url}>
                {busy === 'url' ? 'Stahuji…' : 'Přidat z odkazu'}
              </button></p>
            </>
          )}
        </div>

        <div className="card">
          <h2>Studijní session</h2>
          {materials.length === 0 ? (
            <p className="muted">Nejdřív přidej aspoň jeden zdroj.</p>
          ) : (
            <>
              <p className="muted">Vyber téma ze zdrojů, nebo napiš vlastní.</p>
              <div className="chips">
                {materials.map((m) => (
                  <button key={m.id} type="button" className={'chip' + (topic === m.title ? ' on' : '')} onClick={() => setTopic(m.title)}>
                    {m.title}
                  </button>
                ))}
              </div>
              <input style={{ width: '100%', marginBottom: 12 }} placeholder="Téma" value={topic} onChange={(e) => setTopic(e.target.value)} />
              <button className="btn" onClick={generate} disabled={!!busy || !topic}>
                {busy === 'gen' ? 'Připravuji…' : 'Vygenerovat session'}
              </button>
            </>
          )}

          {result && (
            <div style={{ marginTop: 24 }}>
              <h2>Klíčové body</h2>
              <ul>{result.key_points.map((p, i) => <li key={i}>{p}</li>)}</ul>

              <h2>Kartičky ({result.cards.length})</h2>
              <div className="fgrid">
                {result.cards.map((c, i) => (
                  <button key={i} className={'fc' + (shown === i ? ' open' : '')} onClick={() => setShown(shown === i ? null : i)}>
                    <small>{i + 1}</small>
                    {shown === i ? c.a : c.q}
                  </button>
                ))}
              </div>
              <p style={{ marginTop: 16 }}>
                <Link className="btn" to={`/review?subject=${subjectId}`}>Opakovat kartičky</Link>
              </p>
            </div>
          )}
        </div>

        <div>
          <h2 style={{ marginTop: 0 }}>Nástroje</h2>
          <Link className="tool" to={`/feynman?subject=${subjectId}`}><b>Feynman</b><span>Vysvětli téma vlastními slovy</span></Link>
          <Link className="tool" to={`/mock?subject=${subjectId}`}><b>Zkušební test</b><span>Test z tvých zdrojů</span></Link>
          <Link className="tool" to={`/review?subject=${subjectId}`}><b>Opakování</b><span>Kartičky k procvičení</span></Link>
          <Link className="tool" to={`/pomodoro`}><b>Pomodoro</b><span>Soustředěný blok</span></Link>
        </div>
      </div>
    </div>
  )
}