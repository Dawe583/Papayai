/* D110 C2 - control surface pro LI hunting backend. Backend (8 tabulek,
   2 edge funkce, cron) bezel bez jakehokoliv ovladani - jen read-only leads.
   Tady je pause/resume, autopilot prepinace, stav fronty, rozpocty a hunt.
   Vsechno pres server RPC za je_nas()+owner gatem; bez prihlaseni se panel
   neukaze vubec. */
import { useCallback, useEffect, useState } from "react";
import { Ban, Check, Pause, Play, RefreshCw, ShieldAlert } from "lucide-react";
import { getSupabase } from "../data/client";
import {
  LI_BUDGET_KINDS,
  approvableMessageJobs,
  jobDisplayText,
  jobKindLabel,
  mergeBudgets,
  pendingOwnedJobs,
  summarizeQueue,
} from "../data/liControl";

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
  const [jobs, setJobs] = useState([]);
  const [leadRows, setLeadRows] = useState([]);
  const [budgets, setBudgets] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const say = typeof notify === "function" ? notify : () => {};

  const reload = useCallback(async () => {
    const sb = userId ? getSupabase() : null;
    if (!sb) return;
    try {
      const { data, error: rpcError } = await sb.rpc("li_control_state");
      let control = null;
      if (!rpcError) {
        control = data || null;
        setState(control);
        setError("");
      }
      /* Fronta: RLS li_jobs povoluje cteni clenum workspace; filtrujeme na
         vlastni ucet a pending stavy v pure vrstve. Mutace jdou jen pres
         owner-gated RPC. */
      try {
        const { data: jobRowsRaw } = await sb
          .from("li_jobs")
          .select("id,account,kind,lead_id,status,requested_by,payload,zmeneno,created_at,smazano")
          .in("status", ["navrh", "pending"])
          .order("zmeneno", { ascending: false });
        const jobRows = Array.isArray(jobRowsRaw) ? jobRowsRaw : [];
        setJobs(jobRows);
        /* Leady k message navrhum - kontrola openeru probiha server-side,
           tady je jen zdroj presneho expected_text. */
        try {
          const leadIds = [...new Set(
            jobRows
              .filter((j) => j && String(j.kind || "").toLowerCase() === "message" && j.lead_id != null)
              .map((j) => String(j.lead_id))
          )];
          if (leadIds.length > 0) {
            const { data: leadRowsRaw } = await sb
              .from("li_leads")
              .select("id,account,stage,opener,opener_status,smazano,full_name,title")
              .in("id", leadIds);
            setLeadRows(Array.isArray(leadRowsRaw) ? leadRowsRaw : []);
          } else {
            setLeadRows([]);
          }
        } catch {
          setLeadRows([]);
        }
      } catch {
        setJobs([]);
        setLeadRows([]);
      }
      /* Zbyvajici rozpocet per ucet a druh (read-only RPC, stejny vypocet
         jako server-side vynucovani pred odeslanim). */
      try {
        const accounts = control && Array.isArray(control.accounts) ? control.accounts : [];
        const budgetEntries = await Promise.all(
          accounts.flatMap((a) =>
            LI_BUDGET_KINDS.map(async (kind) => {
              try {
                const { data: remaining } = await sb.rpc("li_remaining_budget", {
                  account_key: a.id,
                  action_kind: kind,
                });
                return { account: a.id, kind, remaining };
              } catch {
                return { account: a.id, kind, remaining: null };
              }
            })
          )
        );
        setBudgets(mergeBudgets(accounts, budgetEntries));
      } catch {
        setBudgets({});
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
  /* C2: vlastni pending/unstarted ulohy + rozpocety + schvalitelne navrhy. */
  const ownedJobs = pendingOwnedJobs(jobs, state.accounts);
  const queueSummary = summarizeQueue(ownedJobs);
  const approvable = approvableMessageJobs(jobs, state.accounts, leadRows);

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

  /* C2 schvaleni zpravy: server je autorita; hlaska se ukaze beze zmen. */
  const approveJob = async (job) => {
    if (busy || !job || !job.lead_key) return;
    setBusy(true);
    setError("");
    try {
      const sb = getSupabase();
      const { error: rpcError } = await sb.rpc("li_approve_message", {
        lead_key: job.lead_key,
        expected_text: job.expected_text,
      });
      if (rpcError) {
        setError(rpcError.message || "Approve failed.");
      } else {
        say("Message approved - queued for sending.", "success");
        await reload();
      }
    } catch {
      setError("Approve failed.");
    } finally {
      setBusy(false);
    }
  };

  const cancelJob = async (jobId) => {
    if (busy || !jobId) return;
    setBusy(true);
    setError("");
    try {
      const sb = getSupabase();
      /* Server znovu overi vlastnika i stav - cancel je bezpecny jen pro
         navrh/pending, running se nedotkne. */
      const { error: rpcError } = await sb.rpc("li_cancel_job", { job_key: jobId });
      if (rpcError) {
        setError(rpcError.message || "Cancel failed.");
      } else {
        say("Queued job cancelled.", "success");
        await reload();
      }
    } catch {
      setError("Cancel failed.");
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

        {state.accounts.map((a) => {
          const accBudget = budgets[String(a.id)] || {};
          return (
          <div key={a.id} className="app-kpi-hint" style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
            <span><strong>{a.label || a.id}</strong></span>
            <span>{a.active ? "active" : "inactive"}</span>
            <span>
              worker: {a.worker_seen_at ? "seen " + String(a.worker_seen_at).slice(0, 16).replace("T", " ") : "never seen"}
            </span>
            {a.worker_status ? <span>({a.worker_status})</span> : null}
            <span>
              budget: {accBudget.invite ?? "?"} invites · {accBudget.message ?? "?"} messages left today
            </span>
          </div>
          );
        })}

        {/* C2 schvalovani/rušení: vlastni fronta s cekajicimi ulohami.
            Schvaleni zpravy (li_approve_message) ma serverove kontroly
            openeru/podpisu; kandidati se jen redukuji, server je autorita. */}
        {ownedJobs.length > 0 ? (
          <div style={{ display: "grid", gap: "0.4rem", marginTop: "0.5rem" }} aria-label="Pending job queue">
            <strong>
              Pending jobs ({queueSummary.total})
            </strong>
            {ownedJobs.slice(0, 10).map((job) => (
              <div key={job.id} style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                <span className="app-kpi-hint" style={{ minWidth: 90 }}>{jobKindLabel(job.kind)}</span>
                <span className="app-kpi-hint">{job.status}</span>
                {jobDisplayText(job) ? (
                  <span style={{ maxWidth: 320, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {jobDisplayText(job)}
                  </span>
                ) : null}
                <button
                  type="button"
                  className="record-action"
                  disabled={busy}
                  onClick={() => cancelJob(job.id)}
                  aria-label={"Cancel queued job " + job.id}
                >
                  <Ban size={13} aria-hidden="true" /> Cancel
                </button>
              </div>
            ))}
            {ownedJobs.length > 10 ? (
              <span className="app-kpi-hint">+ {ownedJobs.length - 10} more not shown</span>
            ) : null}
            {/* C2 schvaleni zpravy: PRESNE opener text z li_leads ->
                li_approve_message(lead_key, expected_text). Server znovu
                overi stage/opener/podpis/research/autopilot_stop; chyba se
                ukaze, nic se nedomysli. */}
            {approvable.map((job) => (
              <div key={"approve-" + job.id} style={{ display: "grid", gap: "0.3rem", borderTop: "1px solid var(--border, rgba(127,127,127,.25))", paddingTop: "0.4rem" }}>
                <span className="app-kpi-hint">
                  Approve message for <strong>{(job.lead && (job.lead.full_name || job.lead.title)) || job.lead_key}</strong>
                </span>
                <pre style={{ whiteSpace: "pre-wrap", wordBreak: "break-word", margin: 0, fontSize: "0.78rem", maxHeight: 160, overflow: "auto" }}>
                  {job.expected_text}
                </pre>
                <span>
                  <button
                    type="button"
                    className="record-action"
                    disabled={busy || stopped}
                    onClick={() => approveJob(job)}
                    aria-label={"Approve queued message for " + job.lead_key}
                    title={stopped ? "Global stop is active - resume sending first" : "Approve the exact text shown"}
                  >
                    <Check size={13} aria-hidden="true" /> Approve message
                  </button>
                </span>
              </div>
            ))}
          </div>
        ) : null}

        {error ? <span style={{ color: "var(--error)" }}>{error}</span> : null}
      </div>
    </section>
  );
}
