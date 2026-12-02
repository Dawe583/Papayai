/* Vlna 32 R5#13 - bankovni vypis importovanych Fio pohybu. Read-only
   prehled pohybu z importu (importSource fio-api / CSV) se statusem
   parovani na faktury - freelancer vidi, co banka realne pripisala a co
   jeste ceka na sparovani. Pohyby se ctou ze store.data.payments, zadny
   dalsi API call. UI anglicky, komentare cesky bez diakritiky, jen ASCII. */
import { useMemo } from "react";
import { Dialog, DialogContent, DialogTitle } from "@mui/material";
import { Landmark } from "lucide-react";
import { money } from "../data/format";

function seznam(arr) {
  return Array.isArray(arr) ? arr : [];
}

function datumIso(value) {
  const s = String(value || "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : "";
}

function datumPlatby(p) {
  return datumIso(p && (p.zaplaceno || p.datum || p.date || (p.data && p.data.datum)));
}

function jeVydaj(p) {
  const data = p && typeof p.data === "object" && p.data ? p.data : {};
  const typ = String(p && (p.druh || data.typ || data.type) || "").toLowerCase();
  if (["vydaj", "expense", "out", "naklad", "debit"].includes(typ)) return true;
  if (["prijem", "income", "in", "credit"].includes(typ)) return false;
  return Number(p && p.castka) < 0;
}

/* Pohyb z bankovniho importu: Fio API nebo CSV import poznane podle
   importSource/importKey v data bucketu. Rucni zaznamy nemaji import meto. */
function jeImportovana(p) {
  const data = p && typeof p.data === "object" && p.data ? p.data : {};
  return Boolean(data.importKey || data.importSource);
}

function matchedInvoiceNumber(p, invoicesById) {
  const data = p && typeof p.data === "object" && p.data ? p.data : {};
  if (data.faktura == null || String(data.faktura) === "") return null;
  const hit = invoicesById.get(String(data.faktura));
  return hit ? String(hit.cislo || data.faktura) : String(data.faktura);
}

export default function StatementModal({ payments, invoices, onClose }) {
  const rows = useMemo(() => {
    const invoicesById = new Map();
    for (const inv of seznam(invoices)) {
      if (inv && inv.id != null) invoicesById.set(String(inv.id), inv);
    }
    const out = [];
    for (const p of seznam(payments)) {
      if (!p || p.smazano || !jeImportovana(p)) continue;
      const data = p.data && typeof p.data === "object" ? p.data : {};
      out.push({
        id: String(p.id || ""),
        datum: datumPlatby(p),
        popis: String(data.popis || p.popis || ""),
        counterparty: String(data.counterparty || ""),
        vs: String(data.vs || data.importReference || ""),
        castka: Math.abs(Number(p.castka) || 0),
        vydaj: jeVydaj(p),
        zdroj: data.importSource === "fio-api" ? "Fio" : "Import",
        fakturaCislo: matchedInvoiceNumber(p, invoicesById),
      });
    }
    /* Nejnovesi pohyby nahoru - vypis cte ucetni chronologii pozpatku. */
    out.sort((a, b) => (a.datum < b.datum ? 1 : a.datum > b.datum ? -1 : 0));
    return out;
  }, [payments, invoices]);

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    let unmatched = 0;
    for (const row of rows) {
      if (row.vydaj) expense += row.castka;
      else income += row.castka;
      if (!row.vydaj && !row.fakturaCislo) unmatched += 1;
    }
    return { income, expense, unmatched, count: rows.length };
  }, [rows]);

  return (
    <Dialog open onClose={onClose} maxWidth="md" fullWidth aria-labelledby="statement-title">
      <DialogTitle id="statement-title">
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <Landmark size={18} aria-hidden="true" />
          Bank statement
          <span className="app-kpi-hint" style={{ fontWeight: 400 }}>
            {summary.count + " imported movement" + (summary.count === 1 ? "" : "s")}
          </span>
        </span>
      </DialogTitle>
      <DialogContent>
        {rows.length === 0 ? (
          <p className="app-kpi-hint" role="note">
            No imported movements yet. Use Import now or CSV import to pull bank transactions.
          </p>
        ) : (
          <>
            <div className="form-stats" aria-label="Statement totals" style={{ marginBottom: 12 }}>
              <div className="form-stat">
                <span className="form-stat__label">Incoming</span>
                <span className="form-stat__value" style={{ color: "var(--accent-cyan)" }}>
                  {money(summary.income)}
                </span>
              </div>
              <div className="form-stat">
                <span className="form-stat__label">Outgoing</span>
                <span className="form-stat__value">{money(summary.expense)}</span>
              </div>
              <div className="form-stat">
                <span className="form-stat__label">Unmatched income</span>
                <span
                  className="form-stat__value"
                  style={{ color: summary.unmatched > 0 ? "var(--warning)" : undefined }}
                >
                  {summary.unmatched}
                </span>
              </div>
            </div>
            <div className="app-list" aria-label="Imported bank movements" style={{ maxHeight: "55vh", overflowY: "auto" }}>
              {rows.map((row) => (
                <div className="app-list-item" key={row.id}>
                  <span className="app-list-name">
                    {row.vydaj ? "-" : "+"}
                    {money(row.castka)}
                    {row.vs ? " · VS " + row.vs : ""}
                  </span>
                  <span className="app-list-meta">
                    {(row.datum || "?") +
                      " | " + row.zdroj +
                      (row.counterparty ? " | " + row.counterparty : "") +
                      (row.popis ? " | " + row.popis.slice(0, 60) : "")}
                  </span>
                  <span
                    className="app-list-value"
                    style={{
                      color: row.vydaj
                        ? undefined
                        : row.fakturaCislo
                          ? "var(--accent-cyan)"
                          : "var(--warning)",
                    }}
                  >
                    {row.vydaj ? "expense" : row.fakturaCislo ? "invoice " + row.fakturaCislo : "unmatched"}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
