/* D110 C1 - verejna client portal stranka. Cte jen tokenem pres RPC
   portal_read_share - nikdy nevraci interni data (server-side allowlist).
   Bez prihlaseni: portal je pro klienta, ne pro uzivatele Papayai.
   Vizuale je editorialske svetle stranky (portal.css), nezavisle na tematu
   hlavni appky - kontrast proti internimu nastroji je zamer, portal je
   dokument pro klienta. */
import { useEffect, useState } from "react";
import { CalendarDays, CheckCircle2, Circle, FileText, Sprout } from "lucide-react";
import { getSupabase } from "../data/client";
import { money } from "../data/format";

const PHASES = [
  "Inquiry",
  "Call",
  "Proposal",
  "Deposit",
  "In build",
  "In delivery",
  "Paid",
  "Care",
];

function fmtDate(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value).slice(0, 10);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function isDone(m) {
  return m && (m.done === true || m.done === 1 || m.done === "true");
}

/* Splatnost: due se pocita od zacatku dnesniho dne, aby faktura splatna
   dnes nebyla overdue. */
function invoiceStatus(inv) {
  if (inv.stav === "paid") return { kind: "paid", label: "Paid" };
  const due = inv.splatnost ? new Date(inv.splatnost) : null;
  if (due && !Number.isNaN(due.getTime())) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (due < today) return { kind: "overdue", label: "Overdue since " + fmtDate(inv.splatnost) };
    return { kind: "due", label: "Due " + fmtDate(inv.splatnost) };
  }
  return { kind: "due", label: "Unpaid" };
}

function LoadingState() {
  return (
    <main className="portal-state">
      <div className="portal-state__card">
        <div className="portal-state__spinner" role="progressbar" aria-label="Loading project portal" />
        <h1 className="portal-state__title">Project portal</h1>
        <p className="portal-state__text">Loading your project...</p>
      </div>
    </main>
  );
}

/* Klientovska stranka nesmi ukazovat surove technicke hlasky ("TypeError:
   Failed to fetch" apod.). RPC chyby z portal_read_share jsou uzivatelsky
   citelne ("This link expired."), technicke zvyky se poznaji podle vzoru
   a prelozi se do neutralni copy. */
function clientFacingError(raw) {
  const text = typeof raw === "string" ? raw : "";
  if (!text) return "The portal could not be loaded.";
  const technical = /TypeError|Failed to fetch|NetworkError|ECONN|fetch failed|Unexpected token|JSON|status\s*\d{3}|timeout/i.test(text);
  if (technical) return "The portal could not be loaded - check your connection and try again.";
  return text;
}

function ErrorState({ message }) {
  return (
    <main className="portal-state">
      <div className="portal-state__card">
        <h1 className="portal-state__title">Project portal</h1>
        <p className="portal-state__text" role="alert">{message}</p>
      </div>
    </main>
  );
}

export default function Portal({ token }) {
  const [state, setState] = useState({ loading: true, data: null, error: "" });

  useEffect(() => {
    let alive = true;
    (async () => {
      const sb = getSupabase();
      if (!sb || !token) {
        if (alive) setState({ loading: false, data: null, error: "This link is not valid." });
        return;
      }
      try {
        const { data, error } = await sb.rpc("portal_read_share", { share_token: token });
        if (!alive) return;
        if (error) {
          setState({ loading: false, data: null, error: error.message ? clientFacingError(error.message) : "This link is not valid." });
        } else {
          setState({ loading: false, data, error: "" });
        }
      } catch {
        if (alive) setState({ loading: false, data: null, error: "The portal could not be loaded." });
      }
    })();
    return () => {
      alive = false;
    };
  }, [token]);

  if (state.loading) return <LoadingState />;
  if (state.error) return <ErrorState message={clientFacingError(state.error)} />;

  const d = state.data || {};
  const milestones = Array.isArray(d.milestones) ? d.milestones : [];
  const invoices = Array.isArray(d.invoices) ? d.invoices : [];
  const phaseIdx = Number.isFinite(Number(d.phase)) ? Number(d.phase) : null;
  const phaseName = phaseIdx !== null && PHASES[phaseIdx] ? PHASES[phaseIdx] : null;
  const deadline = d.timeline && d.timeline.deadline;
  const doneCount = milestones.filter(isDone).length;
  const unpaidCount = invoices.filter((inv) => inv.stav !== "paid").length;

  return (
    <main className="portal-shell">
      <div className="portal-frame">
        <header>
          <p className="portal-eyebrow">Project portal</p>
          <h1 className="portal-title">{d.projectName || "Project"}</h1>
          <p className="portal-subline">
            {d.clientName ? <>Prepared for <strong>{d.clientName}</strong></> : "Project overview"}
          </p>
        </header>

        {phaseName ? (
          <div className="portal-phase" aria-label={"Project phase: " + phaseName}>
            <span className="portal-phase__label">Phase</span>
            <span className="portal-phase__name">{phaseName}</span>
            <span className="portal-phase__track" aria-hidden="true">
              {PHASES.map((_, i) => (
                <span
                  key={i}
                  className={"portal-phase__seg" + (phaseIdx !== null && i <= phaseIdx ? " portal-phase__seg--done" : "")}
                />
              ))}
            </span>
            <span className="portal-phase__count">{phaseIdx + 1} / {PHASES.length}</span>
            {deadline ? (
              <span className="portal-phase__deadline">
                <CalendarDays size={13} aria-hidden="true" />
                {fmtDate(deadline)}
              </span>
            ) : null}
          </div>
        ) : null}

        {milestones.length > 0 ? (
          <section className="portal-card" aria-labelledby="portal-milestones">
            <div className="portal-card__head">
              <h2 className="portal-card__title" id="portal-milestones">Milestones</h2>
              <span className="portal-card__meta">{doneCount} of {milestones.length} done</span>
            </div>
            <ul className="portal-milestones">
              {milestones.map((m, i) => {
                const done = isDone(m);
                return (
                  <li key={i} className={"portal-milestone" + (done ? " portal-milestone--done" : "")}>
                    {done ? (
                      <CheckCircle2 size={17} className="portal-milestone__icon" aria-label="Done" />
                    ) : (
                      <Circle size={17} className="portal-milestone__icon portal-milestone__icon--open" aria-label="Open" />
                    )}
                    <span className="portal-milestone__text">{m.text || "Milestone"}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        {invoices.length > 0 ? (
          <section className="portal-card" aria-labelledby="portal-invoices">
            <div className="portal-card__head">
              <h2 className="portal-card__title" id="portal-invoices">
                <FileText size={17} aria-hidden="true" style={{ verticalAlign: "-2px", marginRight: 8 }} />
                Invoices
              </h2>
              <span className="portal-card__meta">
                {unpaidCount > 0 ? unpaidCount + " open" : "all settled"}
              </span>
            </div>
            <ul className="portal-invoices">
              {invoices.map((inv, i) => {
                const status = invoiceStatus(inv);
                return (
                  <li key={i} className="portal-invoice">
                    <span className="portal-invoice__main">
                      <span className="portal-invoice__number">{inv.cislo || "Invoice"}</span>
                      {inv.popis ? <span className="portal-invoice__desc">{inv.popis}</span> : null}
                    </span>
                    <span className="portal-invoice__side">
                      <span className="portal-invoice__amount">{money(Number(inv.castka) || 0)}</span>
                      <span className={"portal-invoice__status portal-invoice__status--" + status.kind}>
                        {status.label}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        <footer className="portal-footer">
          <span className="portal-footer__brand">
            <Sprout size={15} aria-hidden="true" />
            Papayai
          </span>
          <span>Private link - do not share</span>
        </footer>
      </div>
    </main>
  );
}
