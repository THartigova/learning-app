import { useEffect, useRef, useState } from "react";
import { api } from "../services/api";

type Subject = { id: number; name: string };
type Msg = { role: "ai" | "user"; text: string };
type Turn = { question: string; clear: string[]; unclear: string[]; missing: string[] };

export default function Feynman() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [subjectId, setSubjectId] = useState<number | "">("");
  const [topic, setTopic] = useState("");
  const [history, setHistory] = useState<Msg[]>([]);
  const [fb, setFb] = useState<Turn | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [finished, setFinished] = useState("");
  const startedAt = useRef<number>(0);
  const started = history.length > 0;

  useEffect(() => {
    api<Subject[]>("/subjects").then(setSubjects).catch(() => setError("Nepodařilo se načíst předměty."));
  }, []);

  async function turn(h: Msg[]) {
    const res = await api<Turn>("/feynman/turn", {
      method: "POST",
      body: JSON.stringify({ subject_id: subjectId, topic, history: h }),
    });
    setHistory([...h, { role: "ai", text: res.question }]);
    if (h.length > 0) setFb(res);
  }

  async function start(e: React.SyntheticEvent) {
    e.preventDefault();
    if (subjectId === "" || topic.trim().length < 2) return;
    setBusy(true);
    setError("");
    setFinished("");
    try {
      startedAt.current = Date.now();
      setFb(null);
      await turn([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Něco se nepovedlo.");
    } finally {
      setBusy(false);
    }
  }

  async function send(e: React.SyntheticEvent) {
    e.preventDefault();
    const answer = text.trim();
    if (!answer || busy) return;
    const next: Msg[] = [...history, { role: "user", text: answer }];
    setHistory(next);
    setText("");
    setBusy(true);
    setError("");
    try {
      await turn(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Něco se nepovedlo.");
    } finally {
      setBusy(false);
    }
  }

  async function finish() {
    const minutes = Math.max(1, Math.round((Date.now() - startedAt.current) / 60000));
    try {
      await api("/log", {
        method: "POST",
        body: JSON.stringify({ kind: "feynman", minutes: Math.min(minutes, 180), subject_id: subjectId || null }),
      });
    } catch {
      /* log je bonus, chybu neukazujeme */
    }
    setHistory([]);
    setFb(null);
    setFinished(`Hotovo, zapsala jsem ${minutes} min učení.`);
  }

  return (
    <div>
      <h1>Feynmanova metoda</h1>
      <p className="muted">Vysvětli téma jednoduše, jako bys ho učila kamaráda. AI se bude ptát, kde ti to ještě drhne.</p>

      {!started && (
        <form onSubmit={start}>
          <select value={subjectId} onChange={(e) => setSubjectId(e.target.value ? Number(e.target.value) : "")}>
            <option value="">Vyber předmět…</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <input
            placeholder="Téma, např. IP adresy"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            maxLength={120}
          />
          <button type="submit" disabled={busy || subjectId === "" || topic.trim().length < 2}>
            {busy ? "Připravuji…" : "Začít"}
          </button>
        </form>
      )}

      {finished && <p className="ok">{finished}</p>}
      {error && <p className="err">{error}</p>}

      {started && (
        <div className="dash">
          <div>
            <div className="lbl">{topic}</div>
            <div className="chat">
              {history.map((m, i) => (
                <div key={i} className={"msg " + (m.role === "ai" ? "ai" : "me")}>{m.text}</div>
              ))}
              {busy && <div className="msg ai muted">Přemýšlím…</div>}
            </div>
            <form onSubmit={send}>
              <textarea
                rows={3}
                placeholder="Vysvětli to vlastními slovy…"
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={2000}
              />
              <button type="submit" disabled={busy || !text.trim()}>
                {busy ? "Odesílám…" : "Odeslat"}
              </button>
              <button type="button" className="lnk" onClick={finish}>Ukončit</button>
            </form>
          </div>

          <div className="fb-col">
            {!fb && <p className="muted">Zpětná vazba se objeví po tvé první odpovědi.</p>}
            {fb && (
              <>
                <div>
                  <div className="fb-tag" style={{ color: "var(--color-ok)" }}>Jasné</div>
                  <ul>{fb.clear.map((x, i) => <li key={i}>{x}</li>)}</ul>
                </div>
                <div>
                  <div className="fb-tag" style={{ color: "var(--color-warn)" }}>Nejasné</div>
                  <ul>{fb.unclear.map((x, i) => <li key={i}>{x}</li>)}</ul>
                </div>
                <div>
                  <div className="fb-tag" style={{ color: "var(--color-danger)" }}>Chybí</div>
                  <ul>{fb.missing.map((x, i) => <li key={i}>{x}</li>)}</ul>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}