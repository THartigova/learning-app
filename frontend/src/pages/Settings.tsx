import { useEffect, useState } from 'react'
import { api } from '../services/api'

type Feed = { id: number; name: string; last_sync: string | null }
type Ev = { id: number; title: string; start: string; end: string; calendar?: string }
type Status = { feeds: Feed[]; events: Ev[] }

const COLORS = ['#4B49D6', '#C97A06', '#2F7D4F', '#B8408A', '#0E7C86']
const MAX = 5

const asUtc = (s: string) => (/[zZ]$|[+-]\d\d:?\d\d$/.test(s) ? s : s + 'Z')
const fmtTime = (s: string) =>
  new Date(asUtc(s)).toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' })
const fmtDay = (s: string) =>
  new Date(asUtc(s)).toLocaleDateString('cs-CZ', { weekday: 'short', day: 'numeric', month: 'numeric' })
const fmtSync = (s: string | null) =>
  s ? new Date(asUtc(s)).toLocaleString('cs-CZ', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'ještě nesynchronizováno'

export default function Settings() {
  const [status, setStatus] = useState<Status>({ feeds: [], events: [] })
  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')

  async function load() {
    try {
      setStatus(await api<Status>('/calendar'))
    } catch {
      setError('Kalendáře se nepodařilo načíst.')
    }
  }
  useEffect(() => { load() }, [])

  async function run(label: string, fn: () => Promise<void>) {
    setBusy(label); setError(''); setMsg('')
    try { await fn() }
    catch (e) { setError(e instanceof Error ? e.message : 'Něco se nepovedlo') }
    finally { setBusy('') }
  }

  const add = () => run('add', async () => {
    await api('/calendar', { method: 'POST', body: JSON.stringify({ url: url.trim(), name: name.trim() || 'Kalendář' }) })
    setUrl(''); setName('')
    setMsg('Kalendář je připojený.')
    await load()
  })

  const syncAll = () => run('sync', async () => {
    const r = await api<{ events: number; failed: string[] }>('/calendar/sync', { method: 'POST' })
    setMsg(
      `Synchronizováno, událostí: ${r.events}.` +
      (r.failed?.length ? ` Nepovedlo se: ${r.failed.join(', ')}.` : '')
    )
    await load()
  })

  const remove = (f: Feed) => {
    if (!window.confirm(`Odpojit kalendář „${f.name}"?`)) return
    run('del', async () => {
      await api(`/calendar/${f.id}`, { method: 'DELETE' })
      await load()
    })
  }

  const colorOf = (calName?: string) => {
    const i = status.feeds.findIndex((f) => f.name === calName)
    return COLORS[(i >= 0 ? i : 0) % COLORS.length]
  }

  const now = Date.now()
  const upcoming = status.events
    .filter((e) => new Date(asUtc(e.end)).getTime() >= now)
    .sort((a, b) => new Date(asUtc(a.start)).getTime() - new Date(asUtc(b.start)).getTime())
    .slice(0, 12)

  const full = status.feeds.length >= MAX

  return (
    <div>
      <h1>Studijní profil</h1>
      <p className="muted">
        Propoj své kalendáře a plánovač se vyhne všemu, co už v týdnu máš.
      </p>
      {error && <p className="err">{error}</p>}
      {msg && <p className="ok">{msg}</p>}

      <div className="nb" style={{ gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)' }}>
        <div className="card">
          <h2>Kalendáře · {status.feeds.length} / {MAX}</h2>

          {status.feeds.length === 0 && <p className="muted">Zatím žádný. Přidej první níže.</p>}
          {status.feeds.map((f, i) => (
            <div key={f.id} className="src">
              <span className="dot" style={{ background: COLORS[i % COLORS.length] }} />
              <div>
                <b>{f.name}</b>
                <small>poslední synchronizace: {fmtSync(f.last_sync)}</small>
              </div>
              <button className="lnk" style={{ marginLeft: 'auto' }} onClick={() => remove(f)} disabled={!!busy}>Odpojit</button>
            </div>
          ))}

          {status.feeds.length > 0 && (
            <p style={{ marginTop: 14 }}>
              <button onClick={syncAll} disabled={!!busy}>{busy === 'sync' ? 'Synchronizuji…' : 'Synchronizovat vše'}</button>
            </p>
          )}

          <h2 style={{ marginTop: 24 }}>Přidat kalendář</h2>
          {full ? (
            <p className="muted">Máš připojeno maximum ({MAX}). Nejdřív některý odpoj.</p>
          ) : (
            <>
              <input style={{ width: '100%', marginBottom: 8 }} placeholder="Název (např. Škola, Sport)" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
              <input style={{ width: '100%' }} placeholder="Tajná adresa iCal (https://… nebo webcal://…)" value={url} onChange={(e) => setUrl(e.target.value)} />
              <p>
                <button className="btn" onClick={add} disabled={!!busy || url.trim().length < 10}>
                  {busy === 'add' ? 'Připojuji…' : 'Připojit'}
                </button>
              </p>
            </>
          )}

          <details style={{ marginTop: 8 }}>
            <summary className="muted" style={{ cursor: 'pointer' }}>Kde vezmu adresu?</summary>
            <ul style={{ marginTop: 8 }}>
              <li style={{ display: 'block', border: 0, padding: '4px 0' }}>
                <b>Google:</b> Nastavení kalendáře → Integrovat kalendář → „Tajná adresa ve formátu iCal".
              </li>
              <li style={{ display: 'block', border: 0, padding: '4px 0' }}>
                <b>Outlook:</b> Nastavení → Kalendář → Sdílené kalendáře → Publikovat kalendář → ICS.
              </li>
              <li style={{ display: 'block', border: 0, padding: '4px 0' }}>
                <b>iCloud:</b> Sdílení kalendáře → Veřejný kalendář (adresa začíná <code>webcal://</code>).
              </li>
            </ul>
            <p className="muted" style={{ fontSize: 13 }}>
              Adresa funguje jako heslo k tvému kalendáři, nikomu ji neposílej. Školní účty to někdy blokují.
            </p>
          </details>
        </div>

        <div className="card">
          <h2>Nejbližší události</h2>
          {upcoming.length === 0 && (
            <p className="muted">Nic se nenašlo. Připoj kalendář a dej Synchronizovat vše.</p>
          )}
          {upcoming.map((e) => (
            <div key={e.id} className="tl-row" style={{ gridTemplateColumns: '120px 1fr' }}>
              <span className="tl-time">
                {fmtDay(e.start)}
                <div className="tl-sub">{fmtTime(e.start)}–{fmtTime(e.end)}</div>
              </span>
              <div>
                <div style={{ fontWeight: 600 }}>{e.title}</div>
                {e.calendar && (
                  <div className="tl-sub">
                    <span className="dot" style={{ background: colorOf(e.calendar) }} />
                    {e.calendar}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}