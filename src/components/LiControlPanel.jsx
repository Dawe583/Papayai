/* D110 C2 - control surface pro LI hunting backend. Backend (8 tabulek,
   2 edge funkce, cron) bezel bez jakehokoliv ovladani - jen read-only leads.
   Tady je pause/resume, autopilot prepinace, stav fronty, rozpocty a hunt.
   Vsechno pres server RPC za je_nas()+owner gatem; bez prihlaseni se panel
   neukaze vubec. */
import { useCallback, useEffect, useState } from "react";
import { Pause, Play, RefreshCw, ShieldAlert } from "lucide-react";
import { getSupabase } from "../data/client";

function fmtCount(n) {
  return Number.isFinite(Number(n)) ? String(n) : "0";
}

const TOGGLES = [
  { key: "autopilot_hunt", label: "Hunt (finding leads)" },
  { key: "autopilot_invite", label: "Invites" },
  { key: "autopilot_message", label: "Messages & follow-ups" },
];

export default function LiControlPanel({ userId, notify }) {
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const say = typeof notify === "function" ? notify : () => {};

  const reload = useCallback(async () => {
    const sb = userId ? getSupabase() : null;
    if (!sb) return;
    try {
      const { data, error: rpcError } = await sb.rpc("li_control_state");
      if (!rpcError) {
        setState(data || null);
        setError("");
      }
    } catch {
      /* offline nebo migrace nenasazena - panel ukaze fallback */
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) return undefined;
    reload();
    const timer = setInterval(reload, 60000);
    return () => clearInterval(timer);
  }, [userId, reload]);

  if (!userId) return null;
  if (!state || !state.accounts || state.accounts.length === 0) return null;

  const toggles = state.toggles || {};
  const stopped = toggles.autopilot_stop === "true" || toggles.autopilot_stop === true;
  const queue = state.queue || {};
  const today = state.today || {};
  const leads = state.leads || {};

  const toggle = async (key, enabled) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const sb = getSupabase();
      const { error: rpcError } = await sb.rpc("li_set_toggle", { toggle_key: key, enabled });
      if (rpcError) {
        setError(rpcError.message || "Toggle failed.");
      } else {
        say((enabled ? "Automation resumed: " : "Automation paused: ") + key, "success");
        await reload();
      }
    } catch {
      setError("Toggle failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="app-section" aria-labelledby="li-control-heading" data-testid="li-control-panel">
      <div className="app-section-head">
        <h2 id="li-control-heading">
          <ShieldAlert size={20} aria-hidden="true" /> Outreach Automation
        </h2>
        <button
          type="button"
          className="record-action"
          onClick={reload}
          aria-label="Refresh automation state"
        >
          <RefreshCw size={13} aria-hidden="true" /> Refresh
        </button>
      </div>

      <div className="form-stats" aria-label="Automation status">
        <div className="form-stat">
          <span className="form-stat__label">Global stop</span>
          <span className="form-stat__value" style={{ color: stopped ? "var(--error)" : "var(--success)" }}>
            {stopped ? "STOPPED" : "Running"}
          </span>
        </div>
        <div className="form-stat">
          <span className="form-stat__label">Queue</span>
          <span className="form-stat__value">
            {fmtCount(queue.navrh)} proposals · {fmtCount(queue.pending)} pending
          </span>
        </div>
        <div className="form-stat">
          <span className="form-stat__label">Sent today</span>
          <span className="form-stat__value">
            {fmtCount(today.invite)} invites · {fmtCount(today.message)} messages
          </span>
        </div>
        <div className="form-stat">
          <span className="form-stat__label">Leads</span>
          <span className="form-stat__value">
            {Object.entries(leads).map(([stage, cnt]) => stage + ": " + fmtCount(cnt)).join(" · ") || "none"}
          </span>
        </div>
      </div>

      <div className="form-stack" style={{ marginTop: "0.75rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
          <strong>Manual brake</strong>
          <button
            type="button"
            className="record-action"
            disabled={busy}
            onClick={() => toggle("autopilot_stop", !stopped)}
            aria-pressed={stopped}
          >
            {stopped ? (
              <><Play size={13} aria-hidden="true" /> Resume sending</>
            ) : (
              <><Pause size={13} aria-hidden="true" /> Stop everything</>
            )}
          </button>
          <span className="app-kpi-hint">Stops the helper immediately, even for manually queued jobs.</span>
        </div>

        {TOGGLES.map((t) => {
          const on = toggles[t.key] === "true" || toggles[t.key] === true;
          return (
            <div key={t.key} style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
              <span style={{ minWidth: 200 }}>{t.label}</span>
              <button
                type="button"
                className="record-action"
                disabled={busy}
                aria-pressed={on}
                onClick={() => toggle(t.key, !on)}
              >
                {on ? "On" : "Off"}
              </button>
            </div>
          );
        })}

        {state.accounts.map((a) => (
          <div key={a.id} className="app-kpi-hint" style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
            <span><strong>{a.label || a.id}</strong></span>
            <span>{a.active ? "active" : "inactive"}</span>
            <span>
              worker: {a.worker_seen_at ? "seen " + String(a.worker_seen_at).slice(0, 16).replace("T", " ") : "never seen"}
            </span>
            {a.worker_status ? <span>({a.worker_status})</span> : null}
          </div>
        ))}

        {error ? <span style={{ color: "var(--error)" }}>{error}</span> : null}
      </div>
    </section>
  );
}
