import { useEffect, useRef, useState } from "react";
import { api } from "../services/api";

type Subject = { id: number; name: string };
type Question = { id: number; topic: string; text: string; options: string[] };
type Exam = { id: number; time_limit_min: number; questions: Question[] };
type Review = { id: number; text: string; options: string[]; chosen: number | null; correct: number; explanation: string; ok: boolean };
type Result = { score: number; total: number; by_topic: Record<string, { right: number; total: number }>; weak: string[]; review: Review[] };

const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

export default function Mock() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [subjectId, setSubjectId] = useState<number | "">("");
  const [n, setN] = useState(8);
  const [exam, setExam] = useState<Exam | null>(null);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [idx, setIdx] = useState(0);
  const [left, setLeft] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const answersRef = useRef<Record<number, number>>({});
  const startedAt = useRef(0);
  const submitting = useRef(false);

  useEffect(() => {
    api<Subject[]>("/subjects").then(setSubjects).catch(() => setError("Nepodařilo se načíst předměty."));
  }, []);

  useEffect(() => {
    if (!exam || result) return;
    const t = setInterval(() => setLeft((l) => l - 1), 1000);
    return () => clearInterval(t);
  }, [exam, result]);

  useEffect(() => {
    if (exam && !result && left <= 0) submit();
  }, [left]);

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
      setAnswers({});
      setIdx(0);
      setResult(null);
      setExam(ex);
      setLeft(ex.time_limit_min * 60);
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

  async function submit() {
    if (!exam || submitting.current) return;
    submitting.current = true;
    setBusy(true);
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
  }

  function reset() {
    setExam(null);
    setResult(null);
    setError("");
  }

  if (result) {
    const pct = Math.round((result.score / result.total) * 100);
    return (
      <div>
        <h1>Výsledek</h1>
        <div className="dash">
          <div className="card">
            <div className="lbl">Skóre</div>
            <div className="big">{result.score}<span className="muted" style={{ fontSize: 36 }}> / {result.total}</span></div>
            <p className="muted">{pct} % správně</p>
            <h2>Podle témat</h2>
            {Object.entries(result.by_topic).map(([t, v]) => (
              <div key={t} style={{ margin: "10px 0" }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>{t}</span><b>{v.right}/{v.total}</b>
                </div>
                <div className="pg"><b style={{ width: `${(v.right / v.total) * 100}%` }} /></div>
              </div>
            ))}
            {result.weak.length > 0 && (
              <p style={{ marginTop: 16 }}>
                Zaměř se na: <span className="mark">{result.weak.join(", ")}</span>
              </p>
            )}
            <p style={{ marginTop: 16 }}><button className="btn" onClick={reset}>Další test</button></p>
          </div>

          <div>
            {result.review.map((r, qi) => (
              <div key={r.id} className="card" style={{ marginBottom: 16 }}>
                <div className="lbl">Otázka {qi + 1} · {r.ok ? "správně" : "špatně"}</div>
                <p style={{ fontWeight: 700 }}>{r.text}</p>
                {r.options.map((o, i) => (
                  <div key={i} className={"opt " + (i === r.correct ? "right" : i === r.chosen ? "wrong" : "")}>{o}</div>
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
    return (
      <div>
        <h1>Zkušební test</h1>
        <div className="dash">
          <div className="card">
            <div className="lbl">Otázka {idx + 1} z {exam.questions.length} · {q.topic}</div>
            <p style={{ fontSize: 20, fontWeight: 600, margin: "10px 0 14px" }}>{q.text}</p>
            {q.options.map((o, i) => (
              <button key={i} className={"opt" + (answers[q.id] === i ? " sel" : "")} onClick={() => choose(q.id, i)}>
                {String.fromCharCode(65 + i)}. {o}
              </button>
            ))}
            <div style={{ display: "flex", gap: 12, marginTop: 18 }}>
              <button disabled={idx === 0} onClick={() => setIdx(idx - 1)}>← Zpět</button>
              <button disabled={idx === exam.questions.length - 1} onClick={() => setIdx(idx + 1)}>Další →</button>
            </div>
          </div>

          <div className="stack">
            <div className="card">
              <div className="lbl">Zbývá</div>
              <div className={"timer" + (left < 60 ? " low" : "")}>{mmss(Math.max(0, left))}</div>
              <div className="qnums">
                {exam.questions.map((x, i) => (
                  <button
                    key={x.id}
                    className={"qn" + (i === idx ? " cur" : answers[x.id] !== undefined ? " done" : "")}
                    onClick={() => setIdx(i)}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
              <p className="muted">Zodpovězeno {answered} z {exam.questions.length}</p>
              <button className="btn" onClick={submit} disabled={busy}>{busy ? "Odevzdávám…" : "Odevzdat test"}</button>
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
      <p className="muted">Test z tvých materiálů s časovým limitem. Odpovědi se ukážou až na konci.</p>
      <form onSubmit={generate}>
        <select value={subjectId} onChange={(e) => setSubjectId(e.target.value ? Number(e.target.value) : "")}>
          <option value="">Vyber předmět…</option>
          {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select value={n} onChange={(e) => setN(Number(e.target.value))}>
          {[5, 8, 10, 15].map((x) => <option key={x} value={x}>{x} otázek</option>)}
        </select>
        <button type="submit" disabled={busy || subjectId === ""}>{busy ? "Připravuji test…" : "Vytvořit test"}</button>
      </form>
      {error && <p className="err">{error}</p>}
    </div>
  );
}