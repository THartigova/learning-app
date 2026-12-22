import { useEffect, useRef, useState } from "react";
import { api } from "../services/api";
import { useSearchParams } from "react-router-dom";

type Subject = { id: number; name: string };
type Material = { id?: number; title?: string; name?: string; subject_id?: number | string | null };
type Msg = { role: "ai" | "user"; text: string };
type Turn = { question: string; clear: string[]; unclear: string[]; missing: string[] };

export default function Feynman() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [topic, setTopic] = useState("");
  const [topics, setTopics] = useState<string[]>([]);
  const [history, setHistory] = useState<Msg[]>([]);
  const [fb, setFb] = useState<Turn | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [finished, setFinished] = useState("");
  const startedAt = useRef<number>(0);
  const started = history.length > 0;
  const [sp] = useSearchParams();
  const initial = sp.get("subject") ? Number(sp.get("subject")) : "";
  const [subjectId, setSubjectId] = useState<number | "">(initial);

  useEffect(() => {
    api<Subject[]>("/subjects").then(setSubjects).catch(() => setError("Nepodařilo se načíst předměty."));
  }, []);

  useEffect(() => {
    setTopics([]);
    setTopic("");
    if (subjectId === "") return;

    api<Material[]>(`/materials?subject_id=${encodeURIComponent(String(subjectId))}`)
      .then((mats) => {
        const list = Array.isArray(mats) ? mats: [];
        const titles = list
          .map((m) => (m.title ?? "").trim())
          .filter(Boolean);
        setTopics([...new Set(titles)]);
      })
      .catch(() => {
        setTopics([]);
      });
  }, [subjectId]);

  const subjectName = subjects.find((s) => s.id === subjectId)?.name ?? "";
  const effectiveTopic = topic.trim() || subjectName;

  async function turn(h: Msg[]) {
    const res = await api<Turn>("/feynman/turn", {
      method: "POST",
      body: JSON.stringify({ subject_id: subjectId, topic: effectiveTopic, history: h }),
    });
    setHistory([...h, { role: "ai", text: res.question }]);
    if (h.length > 0) setFb(res);
  }

  async function start(e: React.SyntheticEvent) {
    e.preventDefault();
    if (subjectId === "") return;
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

  async function sendAnswer() {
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

  function send(e: React.SyntheticEvent) {
    e.preventDefault();
    sendAnswer();
  }

  async function finish() {
    const minutes = Math.max(1, Math.round((Date.now() - startedAt.current) / 60000));
    try {
      await api("/log", {
        method: "POST",
        body: JSON.stringify({ kind: "feynman", minutes: Math.min(minutes, 180), subject_id: subjectId || null }),
      });
    } catch {
     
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
        <form
          onSubmit={start}
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
            gap: 14,
            maxWidth: 640,
            marginTop: 20,
          }}
        >
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", width: "100%" }}>
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value ? Number(e.target.value) : "")}
              style={{ minWidth: 220, flex: "1 1 220px", maxWidth: 320 }}
            >
              <option value="">Vyber předmět…</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <button type="submit" className="btn" disabled={busy || subjectId === ""}>
              {busy ? "Připravuji…" : "Začít"}
            </button>
          </div>

          {subjectId !== "" && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 8, width: "100%" }}>
              <span className="lbl">Téma</span>
              <div className="chips">
                <button type="button" className={"chip" + (topic === "" ? " on" : "")} onClick={() => setTopic("")}>
                  Celý předmět
                </button>
                {topics.map((t) => (
                  <button type="button" key={t} className={"chip" + (topic === t ? " on" : "")} onClick={() => setTopic(t)}>
                    {t}
                  </button>
                ))}
              </div>
              <input
                placeholder="nebo vlastní téma"
                value={topics.includes(topic) ? "" : topic}
                onChange={(e) => setTopic(e.target.value)}
                maxLength={120}
                style={{ maxWidth: 320, width: "100%" }}
              />
            </div>
          )}
        </form>
      )}

      {finished && <p className="ok">{finished}</p>}
      {error && <p className="err">{error}</p>}

      {started && (
        <div className="dash">
          <div>
            <div className="lbl">{effectiveTopic}</div>
            <div className="chat">
              {history.map((m, i) => (
                <div key={i} className={"msg " + (m.role === "ai" ? "ai" : "me")}>{m.text}</div>
              ))}
              {busy && <div className="msg ai muted">Přemýšlím…</div>}
            </div>
            <form onSubmit={send}>
              <textarea
                rows={3}
                placeholder="Vysvětli to vlastními slovy… (Ctrl+Enter pro odeslání)"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                    e.preventDefault();
                    sendAnswer();
                  }
                }}
                maxLength={2000}
              />
              <button type="submit" className="btn" disabled={busy || !text.trim()}>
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
                  {fb.clear.length > 0 ? (
                    <ul>{fb.clear.map((x, i) => <li key={i}>{x}</li>)}</ul>
                  ) : (
                    <p className="muted" style={{ margin: "4px 0 0", fontSize: 14 }}>Zatím nic.</p>
                  )}
                </div>
                <div>
                  <div className="fb-tag" style={{ color: "var(--color-warn)" }}>Nejasné</div>
                  {fb.unclear.length > 0 ? (
                    <ul>{fb.unclear.map((x, i) => <li key={i}>{x}</li>)}</ul>
                  ) : (
                    <p className="muted" style={{ margin: "4px 0 0", fontSize: 14 }}>Zatím nic.</p>
                  )}
                </div>
                <div>
                  <div className="fb-tag" style={{ color: "var(--color-danger)" }}>Chybí</div>
                  {fb.missing.length > 0 ? (
                    <ul>{fb.missing.map((x, i) => <li key={i}>{x}</li>)}</ul>
                  ) : (
                    <p className="muted" style={{ margin: "4px 0 0", fontSize: 14 }}>Zatím nic.</p>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}