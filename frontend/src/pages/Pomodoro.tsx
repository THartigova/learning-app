import { useEffect, useRef, useState } from "react";
import { api } from "../services/api";

type Subject = { id: number; name: string };
type Phase = "focus" | "short" | "long";

const PRESETS = {
  "25 / 5": { focus: 25, short: 5, long: 15 },
  "50 / 10": { focus: 50, short: 10, long: 20 },
} as const;
type PresetKey = keyof typeof PRESETS;

const LABEL: Record<Phase, string> = { focus: "Soustřeď se", short: "Krátká pauza", long: "Dlouhá pauza" };
const R = 140;
const C = 2 * Math.PI * R;
const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

function beep() {
  try {
    const ctx = new AudioContext();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.connect(g);
    g.connect(ctx.destination);
    o.frequency.value = 660;
    g.gain.setValueAtTime(0.15, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
    o.start();
    o.stop(ctx.currentTime + 0.6);
  } catch {
    /* zvuk je bonus */
  }
}

export default function Pomodoro() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [subjectId, setSubjectId] = useState<number | "">("");
  const [preset, setPreset] = useState<PresetKey>("25 / 5");
  const [phase, setPhase] = useState<Phase>("focus");
  const [remaining, setRemaining] = useState(PRESETS["25 / 5"].focus * 60);
  const [running, setRunning] = useState(false);
  const [blocks, setBlocks] = useState(0);
  const [full, setFull] = useState(false);
  const [note, setNote] = useState("");

  const endAt = useRef(0);
  const phaseRef = useRef<Phase>("focus");
  const blocksRef = useRef(0);
  const presetRef = useRef<PresetKey>("25 / 5");
  const subjectRef = useRef<number | "">("");
  const boxRef = useRef<HTMLDivElement>(null);

  presetRef.current = preset;
  subjectRef.current = subjectId;
  const total = PRESETS[preset][phase] * 60;

  useEffect(() => {
    api<Subject[]>("/subjects").then(setSubjects).catch(() => {});
  }, []);

  useEffect(() => {
    document.title = running ? `${mmss(remaining)} · StudySpace` : "StudySpace";
    return () => {
      document.title = "StudySpace";
    };
  }, [remaining, running]);

  // tikání podle skutečného času (nezpomalí se na pozadí)
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      const rem = Math.ceil((endAt.current - Date.now()) / 1000);
      if (rem <= 0) complete();
      else setRemaining(rem);
    }, 250);
    return () => clearInterval(t);
  }, [running]);

  useEffect(() => {
    const onFs = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  function setPhaseTo(p: Phase) {
    phaseRef.current = p;
    setPhase(p);
    setRemaining(PRESETS[presetRef.current][p] * 60);
    setRunning(false);
  }

  function complete() {
    beep();
    if (phaseRef.current === "focus") {
      const mins = PRESETS[presetRef.current].focus;
      blocksRef.current += 1;
      setBlocks(blocksRef.current);
      api("/log", {
        method: "POST",
        body: JSON.stringify({ kind: "pomodoro", minutes: mins, subject_id: subjectRef.current || null }),
      }).catch(() => {});
      setNote(`Blok hotový, zapsáno ${mins} min.`);
      setPhaseTo(blocksRef.current % 4 === 0 ? "long" : "short");
    } else {
      setNote("");
      setPhaseTo("focus");
    }
  }

  function toggle() {
    if (running) {
      setRemaining(Math.max(1, Math.ceil((endAt.current - Date.now()) / 1000)));
      setRunning(false);
    } else {
      endAt.current = Date.now() + remaining * 1000;
      setRunning(true);
    }
  }

  function reset() {
    setNote("");
    setPhaseTo("focus");
  }

  function changePreset(p: PresetKey) {
    setPreset(p);
    presetRef.current = p;
    setPhaseTo(phaseRef.current);
  }

  function toggleFull() {
    if (document.fullscreenElement) document.exitFullscreen();
    else boxRef.current?.requestFullscreen();
  }

  const color = phase === "focus" ? "var(--color-blue)" : "var(--color-ok)";
  const progress = remaining / total;

  return (
    <div>
      {!full && (
        <>
          <h1>Pomodoro</h1>
          <p className="muted">Krátké soustředěné bloky s pauzami. Hotový blok se ti započítá do času učení.</p>
          <form>
            <select value={subjectId} onChange={(e) => setSubjectId(e.target.value ? Number(e.target.value) : "")}>
              <option value="">Bez předmětu</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <select value={preset} onChange={(e) => changePreset(e.target.value as PresetKey)} disabled={running}>
              {Object.keys(PRESETS).map((k) => <option key={k} value={k}>{k} min</option>)}
            </select>
          </form>
        </>
      )}

      <div
        ref={boxRef}
        style={{
          display: "grid", placeItems: "center", gap: 18, padding: "28px 0", textAlign: "center",
          background: full ? "var(--color-paper)" : "transparent", minHeight: full ? "100vh" : undefined,
          alignContent: "center",
        }}
      >
        <div className="lbl">{LABEL[phase]} · blok {(blocks % 4) + (phase === "focus" ? 1 : 0)} ze 4</div>

        <div style={{ position: "relative", width: 320, height: 320, display: "grid", placeItems: "center" }}>
          <svg width="320" height="320" viewBox="0 0 320 320" style={{ position: "absolute" }}>
            <circle cx="160" cy="160" r={R} fill="none" stroke="var(--color-line)" strokeWidth="3" />
            <circle
              cx="160" cy="160" r={R} fill="none" stroke={color} strokeWidth="5" strokeLinecap="round"
              strokeDasharray={C} strokeDashoffset={C * (1 - progress)} transform="rotate(-90 160 160)"
              style={{ transition: "stroke-dashoffset .3s linear" }}
            />
          </svg>
          <div className="big" style={{ fontSize: 76 }}>{mmss(remaining)}</div>
        </div>

        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center" }}>
          <button className="btn" onClick={toggle}>{running ? "Pauza" : remaining === total ? "Start" : "Pokračovat"}</button>
          <button onClick={complete} title="Přeskočit na další fázi">Přeskočit</button>
          <button onClick={reset}>Znovu</button>
          <button className="lnk" onClick={toggleFull}>{full ? "Zavřít celou obrazovku" : "Celá obrazovka"}</button>
        </div>
        {note && <p className="ok">{note}</p>}
      </div>
    </div>
  );
}