import { useEffect, useState } from 'react'
import { api } from '../services/api'

type Feed = { id: number; name: string; last_sync: string | null }
type Ev = { id: number; title: string; start: string; end: string; calendar: string }
type Status = { feeds: Feed[]; events: Ev[] }

const asUtc = (s: string) => (/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : s + 'Z')
const fmt = (s: string) =>
  new Date(asUtc(s)).toLocaleString('cs-CZ', { weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })

export default function Settings() {
  const [status, setStatus] = useState<Status | null>(null)
  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')

  async function load() { setStatus(await api<Status>('/calendar')) }
  useEffect(() => { load() }, [])

  async function run(label: string, fn: () => Promise<void>) {
    setBusy(label); setError(''); setInfo('')
    try { await fn() }
    catch (e) { setError(e instanceof Error ? e.message : 'Něco se nepovedlo') }
    finally { setBusy('') }
  }

  const add = (ev: React.SyntheticEvent) => {
    ev.preventDefault()
    return run('add', async () => {
      const r = await api<{ events: number }>('/calendar', {
        method: 'POST', body: JSON.stringify({ url, name }),
      })
      setUrl(''); setName('')
      setInfo(`Kalendář je připojený, načteno událostí: ${r.events}.`)
      await load()
    })
  }

  const syncAll = () => run('sync', async () => {
    const r = await api<{ events: number; failed: string[] }>('/calendar/sync', { method: 'POST' })
    setInfo(r.failed.length ? `Nepodařilo se: ${r.failed.join(', ')}.` : `Synchronizováno, událostí: ${r.events}.`)
    await load()
  })

  const remove = (id: number) => run('del', async () => {
    await api(`/calendar/${id}`, { method: 'DELETE' })
    await load()
  })

  if (!status) return <p>Načítám…</p>

  return (
    <div>
      <h1>Studijní profil</h1>

      <h2>Kalendáře</h2>
      <p className="muted">
        Plánovač se vyhne událostem ze všech připojených kalendářů. Vlož tajnou adresu ve formátu iCal (.ics).
        Adresa dává přístup k celému kalendáři, proto ji nikomu nesdílej.
      </p>

      {error && <p className="err">{error}</p>}
      {info && <p>{info}</p>}

      <form onSubmit={add}>
        <input placeholder="Název (např. Škola)" value={name} onChange={e => setName(e.target.value)} />
        <input style={{ flex: '1 1 320px' }} placeholder="https://…/basic.ics" value={url} onChange={e => setUrl(e.target.value)} />
        <button type="submit" disabled={!!busy || url.length < 10}>
          {busy === 'add' ? 'Připojuji…' : 'Připojit'}
        </button>
      </form>

      {status.feeds.length > 0 && (
        <>
          <ul>
            {status.feeds.map(f => (
              <li key={f.id}>
                <span><b>{f.name}</b>{f.last_sync ? <span className="muted"> · synchronizováno {fmt(f.last_sync)}</span> : null}</span>
                <button className="lnk" onClick={() => remove(f.id)} disabled={!!busy}>Odpojit</button>
              </li>
            ))}
          </ul>
          <p>
            <button className="btn" onClick={syncAll} disabled={!!busy}>
              {busy === 'sync' ? 'Synchronizuji…' : 'Synchronizovat vše'}
            </button>
          </p>

          <h3>Nejbližší události</h3>
          {status.events.length === 0 ? (
            <p className="muted">V příštích dnech nemáš žádné události.</p>
          ) : (
            <ul>
              {status.events.map(e => (
                <li key={e.id}>
                  <span>{e.title} <span className="muted">· {e.calendar}</span></span>
                  <span className="muted">{fmt(e.start)}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}