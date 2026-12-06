import { useEffect, useState } from 'react'
import { api } from '../services/api'

type Ev = { id: number; title: string; start: string; end: string }
type Status = { connected: boolean; last_sync: string | null; events: Ev[] }

const asUtc = (s: string) => (/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : s + 'Z')
const fmt = (s: string) =>
  new Date(asUtc(s)).toLocaleString('cs-CZ', { weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })

export default function Settings() {
  const [status, setStatus] = useState<Status | null>(null)
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')

  async function load() {
    setStatus(await api<Status>('/calendar'))
  }
  useEffect(() => { load() }, [])

  async function run(label: string, fn: () => Promise<void>) {
    setBusy(label); setError(''); setInfo('')
    try { await fn() }
    catch (e) { setError(e instanceof Error ? e.message : 'Něco se nepovedlo') }
    finally { setBusy('') }
  }

  const connect = (ev: React.SyntheticEvent) => {
    ev.preventDefault()
    return run('connect', async () => {
      const r = await api<{ events: number }>('/calendar', { method: 'PUT', body: JSON.stringify({ url }) })
      setUrl('')                                   // tajná adresa nezůstává ve formuláři
      setInfo(`Kalendář je připojený, načteno událostí: ${r.events}.`)
      await load()
    })
  }

  const sync = () => run('sync', async () => {
    const r = await api<{ events: number }>('/calendar/sync', { method: 'POST' })
    setInfo(`Synchronizováno, událostí: ${r.events}.`)
    await load()
  })

  const disconnect = () => run('del', async () => {
    await api('/calendar', { method: 'DELETE' })
    setInfo('Kalendář je odpojený.')
    await load()
  })

  if (!status) return <p>Načítám…</p>

  return (
    <div>
      <h1>Studijní profil</h1>

      <h2>Kalendář</h2>
      <p className="muted">
        Plánovač se vyhne tvým událostem. Vlož tajnou adresu ve formátu iCal (.ics) z Google, Outlooku nebo iCloudu.
        Adresa dává přístup k celému kalendáři, proto ji nikomu nesdílej.
      </p>

      {error && <p className="err">{error}</p>}
      {info && <p>{info}</p>}

      {!status.connected ? (
        <form onSubmit={connect}>
          <input
            style={{ flex: '1 1 360px' }}
            placeholder="https://calendar.google.com/calendar/ical/…/basic.ics"
            value={url}
            onChange={e => setUrl(e.target.value)}
          />
          <button type="submit" disabled={!!busy || url.length < 10}>
            {busy === 'connect' ? 'Připojuji…' : 'Připojit'}
          </button>
        </form>
      ) : (
        <>
          <p>
            Připojeno{status.last_sync ? ` · poslední synchronizace ${fmt(status.last_sync)}` : ''}
          </p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <button className="btn" onClick={sync} disabled={!!busy}>
              {busy === 'sync' ? 'Synchronizuji…' : 'Synchronizovat'}
            </button>
            <button className="lnk" onClick={disconnect} disabled={!!busy}>Odpojit</button>
          </div>

          <h3>Nejbližší události</h3>
          {status.events.length === 0 ? (
            <p className="muted">V příštích dnech nemáš žádné události.</p>
          ) : (
            <ul>
              {status.events.map(e => (
                <li key={e.id}>
                  <span>{e.title}</span>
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