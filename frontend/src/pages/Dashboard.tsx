import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../services/api";
import Kapka from "../components/Kapka";

type Session = { date: string; start: string; end: string; exam_id: number; subject: string; topic: string; minutes: number };
type Exam = { id: number; subject_id: number; title: string; exam_date: string };
type Subject = { id: number; name: string };
type Pace = { readiness: number; sessions: number; minutes_each: number; weak_topics: string[] };
type Log = { streak: number; today_minutes: number; week_minutes: number };

const COLORS = ["#4B49D6", "#C97A06", "#2F7D4F", "#B8408A", "#0E7C86", "#8A5A2B"];

const toMin = (t: string) => {
  const [h, m] = t.split(":");
  return Number(h) * 60 + Number(m);
};
const sessionWord = (n: number) => (n === 1 ? "session" : n >= 2 && n <= 4 ? "sessions" : "sessionů");
const daysWord = (n: number) => (n === 1 ? "den" : n >= 2 && n <= 4 ? "dny" : "dní");

export default function Dashboard() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [due, setDue] = useState(0);
  const [log, setLog] = useState<Log | null>(null);
  const [pace, setPace] = useState<Record<number, Pace>>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const now = new Date();
  const todayIso = now.toLocaleDateString("sv-SE"); // YYYY-MM-DD v místním čase
  const nowMin = now.getHours() * 60 + now.getMinutes();

  useEffect(() => {
    (async () => {
      try {
        const [s, e, sub, d, l] = await Promise.all([
          api<Session[]>("/plan"),
          api<Exam[]>("/exams"),
          api<Subject[]>("/subjects"),
          api<unknown[]>("/cards/due").catch(() => []),
          api<Log>("/log/summary").catch(() => null),
        ]);
        setSessions(s);
        setExams(e);
        setSubjects(sub);
        setDue(d.length);
        setLog(l);

        // připravenost pro 3 nejbližší testy
        const upcoming = [...e]
          .filter((x) => x.exam_date >= todayIso)
          .sort((a, b) => a.exam_date.localeCompare(b.exam_date))
          .slice(0, 3);
        const entries = await Promise.all(
          upcoming.map(async (x) => {
            const left = Math.max(1, Math.ceil((new Date(x.exam_date).getTime() - now.getTime()) / 86400000));
            const p = await api<Pace>(`/pace/${x.subject_id}?days_left=${left}`).catch(() => null);
            return [x.id, p] as const;
          })
        );
        const map: Record<number, Pace> = {};
        entries.forEach(([id, p]) => p && (map[id] = p));
        setPace(map);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Nepodařilo se načíst data.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <p className="muted">Načítám…</p>;
  if (error) return <p className="err">{error}</p>;

  const upcoming = [...exams]
    .filter((x) => x.exam_date >= todayIso)
    .sort((a, b) => a.exam_date.localeCompare(b.exam_date));
  const daysTo = (iso: string) =>
    Math.round((new Date(iso + "T00:00:00").getTime() - new Date(todayIso + "T00:00:00").getTime()) / 86400000);
  const nextExamDays = upcoming.length ? daysTo(upcoming[0].exam_date) : null;
  const subjectName = (id: number) => subjects.find((s) => s.id === id)?.name ?? "";

  const today = sessions.filter((s) => s.date === todayIso).sort((a, b) => a.start.localeCompare(b.start));
  const nextSession = today.find((s) => toMin(s.start) >= nowMin);
  const firstFuture = today.findIndex((s) => toMin(s.end) > nowMin);
  const nowIdx = firstFuture === -1 ? today.length : firstFuture;

  const say =
    nextExamDays === 0 ? "Dnes píšeš test! Dýchej, zvládneš to."
    : nextExamDays === 1 ? "Zítra test! Dneska to dáme."
    : nextExamDays !== null && nextExamDays <= 3 ? `Za ${nextExamDays} dny test. Jedeme naplno.`
    : today.length === 0 ? "Dneska je volno. Dáme pár karet?"
    : "Klid, času je dost. Pojďme na to postupně.";

  return (
    <div>
      <div className="dash-head">
        <div className="hello">
          <Kapka />
          <div className="bub">{say}</div>
        </div>
        {log && (
          <div style={{ textAlign: "right" }}>
            <div className="lbl">Série</div>
            <div className="hand" style={{ fontSize: 32 }}>
              {log.streak} {daysWord(log.streak)}
            </div>
          </div>
        )}
      </div>

      <h1 className="serif-h">
        {today.length === 0 ? (
          "Dnes nemáš naplánované žádné učení."
        ) : (
          <>
            Dnes ti stačí{" "}
            <span className="mark">
              {today.length} {sessionWord(today.length)}
            </span>
            .
          </>
        )}
      </h1>

      <div className="dash">
        <div className="card">
          <h2>Dnes na programu</h2>
          {today.length === 0 && <p className="muted">Plán je pro dnešek prázdný.</p>}
          {today.map((s, i) => {
            const past = toMin(s.end) <= nowMin;
            return (
              <div key={i}>
                {i === nowIdx && <div className="now-line">Teď · {now.toLocaleTimeString("cs-CZ", { hour: "2-digit", minute: "2-digit" })}</div>}
                <div className={"tl-row" + (past ? " past" : "")}>
                  <span className="tl-time">{s.start}–{s.end}</span>
                  <div>
                    <div style={{ fontWeight: 700 }}>{s.subject}</div>
                    <div className="tl-sub">{s.topic} · {s.minutes} min</div>
                  </div>
                  {past ? <span className="stamp">hotovo</span> : <span className="tag">Učení</span>}
                </div>
              </div>
            );
          })}
          {nowIdx === today.length && today.length > 0 && (
            <div className="now-line">Teď · {now.toLocaleTimeString("cs-CZ", { hour: "2-digit", minute: "2-digit" })}</div>
          )}
          <p style={{ marginTop: 14 }}>
            <Link to="/planner" style={{ fontWeight: 700 }}>Otevřít plánovač →</Link>
          </p>
        </div>

        <div className="stack">
          <div className="hero">
            {nextSession ? (
              <>
                <div className="muted">Další session · {nextSession.start}</div>
                <div className="serif-h" style={{ margin: "6px 0", fontSize: 36, color: "inherit" }}>{nextSession.subject}</div>
                <div className="muted">{nextSession.topic} · {nextSession.minutes} min</div>
                <p style={{ marginTop: 16 }}>
                  <Link className="btn" to="/review">Začít</Link>
                </p>
              </>
            ) : (
              <>
                <div className="muted">Další session</div>
                <div className="serif-h" style={{ margin: "6px 0", fontSize: 30, color: "inherit" }}>Na dnes máš hotovo.</div>
                <p className="muted">Můžeš si ještě projít kartičky.</p>
                <p style={{ marginTop: 12 }}><Link className="btn" to="/review">Opakovat</Link></p>
              </>
            )}
          </div>

          <div className="card">
            <h2>Nejbližší testy</h2>
            {upcoming.length === 0 && <p className="muted">Zatím žádný test. Přidej ho v sekci Testy.</p>}
            {upcoming.slice(0, 3).map((x) => {
              const p = pace[x.id];
              const d = daysTo(x.exam_date);
              return (
                <div key={x.id} className="exam-row" style={{ gridTemplateColumns: "56px 1fr auto" }}>
                  <b>{new Date(x.exam_date).toLocaleDateString("cs-CZ", { day: "numeric", month: "numeric" })}</b>
                  <div>
                    <div>{subjectName(x.subject_id) || x.title}</div>
                    {p && (
                      <div style={{ marginTop: 6 }}>
                        <div className="pg"><b style={{ width: `${Math.round(p.readiness * 100)}%` }} /></div>
                        <div className="tl-sub">Připravenost {Math.round(p.readiness * 100)} %</div>
                      </div>
                    )}
                  </div>
                  <span className="pill">{d === 0 ? "dnes" : `za ${d} ${daysWord(d)}`}</span>
                </div>
              );
            })}
          </div>

          <div className="card">
            <h2>Kartičky</h2>
            <p>
              <b>{due}</b> čeká na zopakování.{" "}
              <Link to="/review" style={{ fontWeight: 700 }}>Opakovat →</Link>
            </p>
          </div>
        </div>
      </div>

      <h2>Předměty</h2>
      <div className="subj-grid">
        {subjects.map((s, i) => (
          <Link key={s.id} to={`/subjects/${s.id}`} className="subj-card">
            <b>
              <span className="dot" style={{ background: COLORS[i % COLORS.length] }} />
              {s.name}
            </b>
          </Link>
        ))}
      </div>
    </div>
  );
}