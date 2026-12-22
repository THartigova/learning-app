import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../services/api";

type Subject = { id: number; name: string };
type Question = { id: number; topic: string; text: string; options: string[] };
type Exam = { id: number; time_limit_min: number; questions: Question[] };
type Review = { id: number; text: string; options: string[]; chosen: number | null; correct: number; explanation: string; ok: boolean };
type Result = { score: number; total: number; by_topic: Record<string, { right: number; total: number }>; weak: string[]; review: Review[] };

const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

export default function Mock() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [sp] = useSearchParams();
  const initialSubject = sp.get("subject") ? Number(sp.get("subject")) : "";
  const [subjectId, setSubjectId] = useState<number | "">(initialSubject);
  const [n, setN] = useState(8);
  const [exam, setExam] = useState<Exam | null>(null);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [flagged, setFlagged] = useState<Record<number, boolean>>({});
  const [idx, setIdx] = useState(0);
  const [left, setLeft] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const answersRef = useRef<Record<number, number>>({});
  const startedAt = useRef(0);
  const submitting = useRef(false);
  const autoSubmittedZero = useRef(false);

  useEffect(() => {
    api<Subject[]>("/subjects").then(setSubjects).catch(() => setError("Nepodařilo se načíst předměty."));
  }, []);

  useEffect(() => {
    if (!exam || result) return;
    const t = setInterval(() => {
      setLeft((l) => (l > 0 ? l - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [exam, result]);

  const submit = useCallback(async () => {
    if (!exam || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      const res = await api<Result>(`/mock/${exam.id}/submit`, {
        method: "POST",
        body: JSON.stringify({ answers: answersRef.current }),
      });
      setResult(res);
      const minutes = Math.max(1, Math.min(180, Math.round((Date.now() - startedAt.current) / 60000)));
      api("/log", {
        method: "POST",
        body: JSON.stringify({ kind: "mock", minutes, subject_id: subjectId || null }),
      }).catch(() => {});
    } catch (err) {
      submitting.current = false;
      setError(err instanceof Error ? err.message : "Odevzdání se nepovedlo.");
    } finally {
      setBusy(false);
    }
  }, [exam, subjectId]);

  useEffect(() => {
    if (exam && !result && left <= 0 && !autoSubmittedZero.current) {
      autoSubmittedZero.current = true;
      submit();
    }
  }, [exam, result, left, submit]);

  async function generate(e: React.SyntheticEvent) {
    e.preventDefault();
    if (subjectId === "") return;
    setBusy(true);
    setError("");
    try {
      const ex = await api<Exam>("/mock/generate", {
        method: "POST",
        body: JSON.stringify({ subject_id: subjectId, n }),
      });
      answersRef.current = {};
      submitting.current = false;
      autoSubmittedZero.current = false;
      setAnswers({});
      setFlagged({});
      setIdx(0);
      setResult(null);
      setExam(ex);
      setLeft(Math.max(0, ex.time_limit_min * 60));
      startedAt.current = Date.now();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Test se nepodařilo vytvořit.");
    } finally {
      setBusy(false);
    }
  }

  function choose(qid: number, i: number) {
    answersRef.current = { ...answersRef.current, [qid]: i };
    setAnswers(answersRef.current);
  }

  function toggleFlag(qid: number) {
    setFlagged((prev) => ({ ...prev, [qid]: !prev[qid] }));
  }

  function reset() {
    setExam(null);
    setResult(null);
    setFlagged({});
    setError("");
    submitting.current = false;
    autoSubmittedZero.current = false;
  }

  const subjectName = subjects.find((s) => s.id === Number(subjectId))?.name ?? "Zkušební test";

  if (result) {
    const pct = result.total > 0 ? Math.round((result.score / result.total) * 100) : 0;
    return (
      <div>
        <h1>Výsledek zkoušky</h1>
        <p className="muted">{subjectName}</p>
        <div className="dash">
          <div className="card" style={{ alignSelf: "start", position: "sticky", top: 20 }}>
            <div className="lbl">Skóre</div>
            <div className="big">
              {result.score}
              <span className="muted" style={{ fontSize: 36 }}> / {result.total}</span>
            </div>
            <p className="muted">{pct} % správně</p>

            <h2>Podle témat</h2>
            {Object.entries(result.by_topic).map(([t, v]) => {
              const ratio = v.total > 0 ? (v.right / v.total) * 100 : 0;
              return (
                <div key={t} style={{ margin: "10px 0" }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>{t}</span>
                    <b>{v.right}/{v.total}</b>
                  </div>
                  <div className="pg"><b style={{ width: `${ratio}%` }} /></div>
                </div>
              );
            })}

            {result.weak.length > 0 && (
              <div style={{ marginTop: 16 }}>
                <p style={{ marginBottom: 10 }}>
                  Zaměř se na: <span className="mark">{result.weak.join(", ")}</span>
                </p>
                <Link className="btn" to={`/feynman?subject=${subjectId}`}>
                  Procvičit ve Feynmanovi
                </Link>
              </div>
            )}

            <p style={{ marginTop: 16 }}>
              <button type="button" className="btn" onClick={reset}>Nový test</button>
            </p>
          </div>

          <div>
            {result.review.map((r, qi) => (
              <div key={r.id} className="card" style={{ marginBottom: 16 }}>
                <div className="lbl">Otázka {qi + 1} · {r.ok ? "správně" : "špatně"}</div>
                <p style={{ fontWeight: 700 }}>{r.text}</p>
                {r.options.map((o, i) => (
                  <div key={i} className={"opt " + (i === r.correct ? "right" : i === r.chosen ? "wrong" : "")}>
                    {String.fromCharCode(65 + i)}. {o}
                  </div>
                ))}
                <p className="muted">{r.chosen === null ? "Neodpovězeno. " : ""}{r.explanation}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (exam) {
    const q = exam.questions[idx];
    const answered = Object.keys(answers).length;
    const isFlagged = !!flagged[q.id];

    return (
      <div>
        <div
          className="card"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            padding: "12px 18px",
            marginBottom: 16,
          }}
        >
          <div>
            <div className="lbl" style={{ margin: 0 }}>{subjectName}</div>
            <div style={{ fontWeight: 600 }}>
              Otázka {idx + 1} z {exam.questions.length} · <span className="muted">{q.topic}</span>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button
              type="button"
              className={"chip" + (isFlagged ? " on" : "")}
              onClick={() => toggleFlag(q.id)}
            >
              {isFlagged ? "Označeno ke kontrole" : "Označit ke kontrole"}
            </button>
            <div className={"timer" + (left < 60 ? " low" : "")} style={{ margin: 0, fontSize: 22 }}>
              {mmss(Math.max(0, left))}
            </div>
          </div>
        </div>

        <div className="dash">
          <div className="card">
            <p style={{ fontSize: 20, fontWeight: 600, margin: "0 0 16px" }}>{q.text}</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {q.options.map((o, i) => (
                <button
                  type="button"
                  key={i}
                  className={"opt" + (answers[q.id] === i ? " sel" : "")}
                  onClick={() => choose(q.id, i)}
                >
                  {String.fromCharCode(65 + i)}. {o}
                </button>
              ))}
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                marginTop: 20,
                paddingTop: 14,
                borderTop: "1px solid var(--color-line)",
              }}
            >
              <button
                type="button"
                className="btn"
                disabled={idx === 0}
                onClick={() => setIdx(idx - 1)}
              >
                ← Předchozí
              </button>
              <button
                type="button"
                className="btn"
                disabled={idx === exam.questions.length - 1}
                onClick={() => setIdx(idx + 1)}
              >
                Další →
              </button>
            </div>
          </div>

          <div className="stack">
            <div className="card">
              <div className="lbl">Přehled otázek</div>
              <div
                className="qnums"
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                  gap: 6,
                  marginTop: 8,
                }}
              >
                {exam.questions.map((x, i) => {
                  const marked = !!flagged[x.id];
                  return (
                    <button
                      type="button"
                      key={x.id}
                      className={"qn" + (i === idx ? " cur" : answers[x.id] !== undefined ? " done" : "")}
                      onClick={() => setIdx(i)}
                      style={{
                        position: "relative",
                        outline: marked ? "2px solid var(--color-warn)" : undefined,
                      }}
                    >
                      {i + 1}
                    </button>
                  );
                })}
              </div>

              <div className="muted" style={{ fontSize: 13, marginTop: 12 }}>
                Zodpovězeno: <b>{answered}</b> / {exam.questions.length}
                {Object.values(flagged).filter(Boolean).length > 0 && (
                  <> · Ke kontrole: <b>{Object.values(flagged).filter(Boolean).length}</b></>
                )}
              </div>

              <button
                type="button"
                className="btn"
                onClick={submit}
                disabled={busy}
                style={{ width: "100%", marginTop: 14 }}
              >
                {busy ? "Odevzdávám…" : "Ukončit a odevzdat"}
              </button>
              {error && <p className="err">{error}</p>}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h1>Zkušební test</h1>
      <p className="muted">Simulace zkoušky z tvých materiálů s časovým limitem a označením otázek ke kontrole.</p>
      <form onSubmit={generate} style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginTop: 16 }}>
        <select value={subjectId} onChange={(e) => setSubjectId(e.target.value ? Number(e.target.value) : "")}>
          <option value="">Vyber předmět…</option>
          {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select value={n} onChange={(e) => setN(Number(e.target.value))}>
          {[5, 8, 10, 15].map((x) => <option key={x} value={x}>{x} otázek</option>)}
        </select>
        <button type="submit" className="btn" disabled={busy || subjectId === ""}>
          {busy ? "Připravuji test…" : "Spustit zkoušku"}
        </button>
      </form>
      {error && <p className="err">{error}</p>}
    </div>
  );
}