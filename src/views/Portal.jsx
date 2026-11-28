/* D110 C1 - verejna client portal stranka. Cte jen tokenem pres RPC
   portal_read_share - nikdy nevraci interni data (server-side allowlist).
   Bez prihlaseni: portal je pro klienta, ne pro uzivatele Papayai. */
import { useEffect, useState } from "react";
import { CheckCircle2, Circle, FileText } from "lucide-react";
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
          setState({ loading: false, data: null, error: error.message || "This link is not valid." });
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

  if (state.loading) {
    return (
      <main className="portal-shell" style={{ maxWidth: 640, margin: "4rem auto", padding: "0 1rem" }}>
        <p>Loading project portal...</p>
      </main>
    );
  }

  if (state.error) {
    return (
      <main className="portal-shell" style={{ maxWidth: 640, margin: "4rem auto", padding: "0 1rem" }}>
        <h1>Project portal</h1>
        <p role="alert">{state.error}</p>
      </main>
    );
  }

  const d = state.data || {};
  const milestones = Array.isArray(d.milestones) ? d.milestones : [];
  const invoices = Array.isArray(d.invoices) ? d.invoices : [];
  const phaseIdx = Number.isFinite(Number(d.phase)) ? Number(d.phase) : null;
  const phaseName = phaseIdx !== null && PHASES[phaseIdx] ? PHASES[phaseIdx] : null;
  const deadline = d.timeline && d.timeline.deadline;

  return (
    <main className="portal-shell" style={{ maxWidth: 640, margin: "3rem auto", padding: "0 1rem" }}>
      <header>
        <p className="app-kpi-hint" style={{ marginBottom: 4 }}>Project portal</p>
        <h1 style={{ marginTop: 0 }}>{d.projectName || "Project"}</h1>
        <p className="app-kpi-hint">
          {d.clientName ? "for " + d.clientName : ""}
          {phaseName ? (d.clientName ? " · " : "") + phaseName : ""}
          {deadline ? " · deadline " + fmtDate(deadline) : ""}
        </p>
      </header>

      {milestones.length > 0 ? (
        <section aria-labelledby="portal-milestones">
          <h2 id="portal-milestones" style={{ fontSize: "1.1rem" }}>Milestones</h2>
          <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {milestones.map((m, i) => (
              <li key={i} style={{ display: "flex", alignItems: "center", gap: 8, padding: "0.3rem 0" }}>
                {m.done === true || m.done === 1 || m.done === "true" ? (
                  <CheckCircle2 size={16} aria-hidden="true" style={{ color: "var(--success)" }} />
                ) : (
                  <Circle size={16} aria-hidden="true" style={{ color: "var(--muted)" }} />
                )}
                <span>{m.text || "Milestone"}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {invoices.length > 0 ? (
        <section aria-labelledby="portal-invoices" style={{ marginTop: "1.5rem" }}>
          <h2 id="portal-invoices" style={{ fontSize: "1.1rem" }}>
            <FileText size={16} aria-hidden="true" style={{ verticalAlign: "-2px" }} /> Invoices
          </h2>
          <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {invoices.map((inv, i) => (
              <li
                key={i}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "baseline",
                  gap: 12,
                  padding: "0.4rem 0",
                  borderBottom: "1px solid var(--border)",
                }}
              >
                <span>
                  <strong>{inv.cislo || "Invoice"}</strong>
                  {inv.popis ? <span className="app-kpi-hint"> - {inv.popis}</span> : null}
                </span>
                <span style={{ whiteSpace: "nowrap" }}>
                  {money(Number(inv.castka) || 0)}{" "}
                  <span
                    className="app-kpi-hint"
                    style={{ color: inv.stav === "paid" ? "var(--success)" : "var(--warning)" }}
                  >
                    {inv.stav === "paid" ? "paid" : "due " + fmtDate(inv.splatnost)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <footer style={{ marginTop: "2.5rem" }}>
        <p className="app-kpi-hint">Powered by Papayai</p>
      </footer>
    </main>
  );
}
