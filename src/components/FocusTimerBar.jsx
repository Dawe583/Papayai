/* D100 - kompaktni Focus Timer widget pro zakazky (25m / 50m / Stopwatch).
   Uklada odpracovany blok do job.data.sessions pres store.logFocusSession. */
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@mui/material";
import { Check, Pause, Play, RotateCcw, Timer } from "lucide-react";
import Segmented from "./Segmented";
import { useStore } from "../data/store";
import { scopedStorage } from "../data/storageScope";
import { idleStatus } from "../data/timerIdle";

const STORAGE_KEY = "papayai-focus-timer-v1";
const MODES = [
  { value: "25m", label: "25m" },
  { value: "50m", label: "50m" },
  { value: "stopwatch", label: "Stopwatch" },
];

function targetSecondsForMode(mode) {
  if (mode === "25m") return 25 * 60;
  if (mode === "50m") return 50 * 60;
  return 0;
}

function readTimerState(userId) {
  try {
    const raw = scopedStorage(localStorage, userId).getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function writeTimerState(state, userId) {
  try {
    scopedStorage(localStorage, userId).setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* private mode */
  }
}

function formatClock(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const mm = String(mins).padStart(2, "0");
  const ss = String(secs).padStart(2, "0");
  return hrs > 0 ? String(hrs) + ":" + mm + ":" + ss : mm + ":" + ss;
}

export default function FocusTimerBar(props) {
  const { user } = useStore();
  const userId = user?.id ?? null;
  return (
    <FocusTimerBarForUser
      key={userId === null ? "guest" : "user:" + userId}
      {...props}
      userId={userId}
    />
  );
}

function FocusTimerBarForUser({ jobs, onLogSession, userId }) {
  const liveJobs = useMemo(
    () => (Array.isArray(jobs) ? jobs.filter((j) => j && !j.smazano && j.id) : []),
    [jobs]
  );

  const [state, setState] = useState(() => {
    const saved = readTimerState(userId);
    return {
      mode: saved?.mode || "25m",
      jobId: saved?.jobId || "",
      running: Boolean(saved?.running),
      startedAtMs: saved?.startedAtMs || null,
      accumulatedSec: Number(saved?.accumulatedSec) || 0,
      sessionStartIso: saved?.sessionStartIso || null,
      note: saved?.note || "",
    };
  });

  const [nowMs, setNowMs] = useState(() => Date.now());

  const activeJobId = useMemo(() => {
    if (state.jobId && liveJobs.some((j) => String(j.id) === String(state.jobId))) {
      return String(state.jobId);
    }
    const firstActive = liveJobs.find((j) => Number(j.faze) < 6) || liveJobs[0];
    return firstActive ? String(firstActive.id) : "";
  }, [state.jobId, liveJobs]);

  useEffect(() => {
    writeTimerState({ ...state, jobId: activeJobId }, userId);
  }, [state, activeJobId, userId]);

  useEffect(() => {
    if (!state.running) return undefined;
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [state.running]);

  /* Idle detection: poslouchej aktivitu uzivatele a kazdych 30 s over,
     jestli bezi timer bez jakekoli aktivity dele nez 10 minut. Timer
     nikdy nezastavujeme, jen zobrazime signalni chip. */
  const lastActivityRef = useRef(Date.now());
  const [idleInfo, setIdleInfo] = useState(null);

  useEffect(() => {
    const mark = () => {
      lastActivityRef.current = Date.now();
    };
    window.addEventListener("mousemove", mark, { passive: true });
    window.addEventListener("keydown", mark, { passive: true });
    window.addEventListener("click", mark, { passive: true });
    return () => {
      window.removeEventListener("mousemove", mark);
      window.removeEventListener("keydown", mark);
      window.removeEventListener("click", mark);
    };
  }, []);

  useEffect(() => {
    if (!state.running) {
      setIdleInfo(null);
      return undefined;
    }
    const check = () => {
      const s = idleStatus(lastActivityRef.current, Date.now(), 10);
      setIdleInfo(s.thresholdExceeded ? s : null);
    };
    check();
    const id = window.setInterval(check, 30000);
    return () => window.clearInterval(id);
  }, [state.running]);

  const confirmActive = () => {
    lastActivityRef.current = Date.now();
    setIdleInfo(null);
  };

  const elapsedSec = state.running && state.startedAtMs
    ? state.accumulatedSec + Math.max(0, Math.floor((nowMs - state.startedAtMs) / 1000))
    : state.accumulatedSec;

  const targetSec = targetSecondsForMode(state.mode);
  const displaySec =
    state.mode === "stopwatch" ? elapsedSec : Math.max(0, targetSec - elapsedSec);
  const loggedMinutes = Math.max(elapsedSec >= 60 ? Math.round(elapsedSec / 60) : 0, 0);

  const toggleRun = () => {
    const now = Date.now();
    setNowMs(now);
    if (state.running) {
      const nextAcc = state.startedAtMs
        ? state.accumulatedSec + Math.max(0, Math.floor((now - state.startedAtMs) / 1000))
        : state.accumulatedSec;
      setState((prev) => ({
        ...prev,
        running: false,
        startedAtMs: null,
        accumulatedSec: nextAcc,
      }));
    } else {
      setState((prev) => ({
        ...prev,
        running: true,
        startedAtMs: now,
        sessionStartIso: prev.sessionStartIso || new Date(now).toISOString(),
      }));
    }
  };

  const resetTimer = () => {
    setState((prev) => ({
      ...prev,
      running: false,
      startedAtMs: null,
      accumulatedSec: 0,
      sessionStartIso: null,
    }));
  };

  const changeMode = (nextMode) => {
    setState((prev) => ({
      ...prev,
      mode: nextMode,
      running: false,
      startedAtMs: null,
      accumulatedSec: 0,
      sessionStartIso: null,
    }));
  };

  /* Unslop: drive se stopwatch blok pod minutu po kliknuti na Save tiše zahodil
     (minutesToSave = 0) - zadne zduvodneni v historii, pomodoro mody pritom
     zaokrouhluji na 1 min. Sjednoceno: kazdy blok se zaokrouhli na minuty,
     minimum 1. Prah 30 s na tlacitku zustava jako filtr nahodnych klepnuti. */
  const saveBlock = () => {
    if (!activeJobId) return;
    const minutesToSave = Math.max(1, Math.round(elapsedSec / 60));
    const ok = onLogSession(activeJobId, {
      minutes: minutesToSave,
      note: state.note.trim(),
      startedAt: state.sessionStartIso || new Date().toISOString(),
    });
    if (ok) {
      setState((prev) => ({
        ...prev,
        running: false,
        startedAtMs: null,
        accumulatedSec: 0,
        sessionStartIso: null,
        note: "",
      }));
    }
  };

  if (liveJobs.length === 0) return null;

  return (
    <section className="app-section" aria-label="Focus timer">
      <div className={"focus-timer-bar" + (state.running ? " is-running" : "")}>
        <div className="focus-timer-bar__left">
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <Timer size={20} color="var(--accent)" aria-hidden="true" />
            <span className="focus-timer-bar__clock" aria-live="off">
              {formatClock(displaySec)}
            </span>
          </div>

          {idleInfo && (
            <button
              type="button"
              className="focus-timer-idle-chip"
              onClick={confirmActive}
              title="You seem idle — click to confirm you are still working"
            >
              {"Idle " + idleInfo.idleMinutes + "m — still working?"}
            </button>
          )}

          <Segmented
            label="Focus timer mode"
            options={MODES}
            value={state.mode}
            onChange={changeMode}
          />

          <select
            aria-label="Focus timer job"
            className="form-input"
            style={{ width: "auto", minWidth: 180, maxWidth: 260 }}
            value={activeJobId}
            onChange={(e) => setState((prev) => ({ ...prev, jobId: e.target.value }))}
          >
            {liveJobs.map((j) => (
              <option key={j.id} value={String(j.id)}>
                {j.nazev || "Untitled job"}
              </option>
            ))}
          </select>

          <input
            type="text"
            className="form-input"
            style={{ width: "auto", minWidth: 150, flex: "1 1 160px" }}
            placeholder="Block note (optional)"
            aria-label="Focus session note"
            value={state.note}
            onChange={(e) => setState((prev) => ({ ...prev, note: e.target.value }))}
          />
        </div>

        <div className="focus-timer-bar__controls">
          <Button
            variant="contained"
            startIcon={state.running ? <Pause size={16} /> : <Play size={16} />}
            onClick={toggleRun}
          >
            {state.running ? "Pause" : "Start"}
          </Button>
          <Button
            variant="outlined"
            startIcon={<Check size={16} />}
            disabled={!activeJobId || elapsedSec < 30}
            onClick={saveBlock}
          >
            Save{loggedMinutes > 0 ? " (" + loggedMinutes + "m)" : " block"}
          </Button>
          <Button
            variant="text"
            aria-label="Reset focus timer"
            disabled={elapsedSec === 0 && !state.running}
            onClick={resetTimer}
          >
            <RotateCcw size={16} aria-hidden="true" />
          </Button>
        </div>
      </div>
    </section>
  );
}
