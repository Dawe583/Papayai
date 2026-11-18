/* D86 - obrazovka Cash. Vsechna cisla jen ze store.data.payments a invoices,
   zadna vymyslena hodnota. UI anglicky, komentare cesky. */
import React, { useMemo } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  FileText,
  Inbox,
  Wallet,
} from "lucide-react";
import { useStore } from "../data/store";
import { money } from "../data/crypto";

/* Pole z kontextu muze byt nedefinovane, vzdy vratime pole. */
function seznam(arr) {
  return Array.isArray(arr) ? arr : [];
}

/* Supabase vraci ceske sloupce, anglicke klice jsou fallbackem pro normalizovana data.
   Nula je platna hodnota, proto ji test vynechava jen pri null/undefined/prazdnem retezci. */
function pole(rad, ...klice) {
  for (const klic of klice) {
    const hodnota = rad && rad[klic];
    if (hodnota !== null && hodnota !== undefined && hodnota !== "") return hodnota;
  }
  return "";
}

function text(hodnota) {
  return hodnota === null || hodnota === undefined ? "" : String(hodnota);
}

/* Smazane zaznamy se v penizkove prehledu nepocitaji. */
function jeZivy(rad) {
  return Boolean(rad) && !rad.smazano;
}

/* Castka se jen cte z dat, nikdy se nevymysli. */
function castka(rad) {
  const n = Number(pole(rad, "amount", "castka"));
  return Number.isFinite(n) ? n : 0;
}

/* Datum z db je RRRR-MM-DD nebo ISO timestamp, klic mesice je prvních 7 znaku. */
function datum(rad) {
  const hodnota = pole(rad, "date", "datum", "zaplaceno", "vystaveno", "paidAt");
  if (hodnota === null || hodnota === undefined || hodnota === "") return "";
  return String(hodnota).slice(0, 10);
}

function klicMesice(hodnota) {
  return text(hodnota).slice(0, 7);
}

function mesicDnes() {
  const n = new Date();
  return String(n.getFullYear()) + "-" + String(n.getMonth() + 1).padStart(2, "0");
}

/* Prijem versus vydaj urci explicitni typ, jinak znamenko castky. */
function jeVydaj(rad) {
  const typ = text(pole(rad, "type", "typ", "kind")).toLowerCase();
  if (["expense", "out", "vydaj", "naklad", "debit"].includes(typ)) return true;
  if (["income", "in", "prijem", "credit"].includes(typ)) return false;
  return castka(rad) < 0;
}

/* Faktura je nezaplacena podle statusu, cesky alias je nezaplaceno. */
function jeNezaplaceno(rad) {
  const status = text(pole(rad, "status", "stav")).toLowerCase();
  return status === "unpaid" || status === "nezaplaceno";
}

function popisPlatby(rad) {
  return text(pole(rad, "description", "popis", "nazev", "cislo", "druh", "text")) || "Payment";
}

function popisFaktury(rad) {
  return text(pole(rad, "description", "popis", "nazev", "cislo", "number")) || "Invoice";
}

function splatnost(rad) {
  const hodnota = pole(rad, "dueDate", "due", "splatnost");
  if (hodnota === null || hodnota === undefined || hodnota === "") return "";
  return String(hodnota).slice(0, 10);
}

/* Nej novejsi zaznam nahoru, zaznamy bez data az na konec. */
function sestupne(a, b) {
  const da = datum(a);
  const db = datum(b);
  if (da === db) return 0;
  return da < db ? 1 : -1;
}

function Kpi({ ikona: Ikona, popisek, hodnota, napoveda, akcent }) {
  return (
    <div className={akcent ? "app-card accent" : "app-card"} data-ui="metric-card">
      <span className="app-kpi-label">
        <Ikona size={18} aria-hidden="true" /> {popisek}
      </span>
      <strong className="app-kpi-value">{hodnota}</strong>
      {napoveda ? <span className="app-kpi-hint">{napoveda}</span> : null}
    </div>
  );
}

function EmptyState({ title }) {
  return (
    <div className="app-empty" role="status">
      <Inbox size={32} aria-hidden="true" />
      <h3 className="app-empty-title">{title}</h3>
    </div>
  );
}

/* Radek seznamu drzi 44 px, stejne jako ostatni obrazovky D86. */
function Radek({ detail, hlavni, hodnota }) {
  return (
    <div
      className="app-list-item"
      style={{ boxSizing: "border-box", height: 44, minHeight: 44, padding: "0 var(--s2)" }}
    >
      <div
        className="app-list-main"
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0,0.9fr) minmax(0,1.6fr) minmax(0,0.9fr)",
          gap: 12,
          alignItems: "center",
        }}
      >
        <span className="app-kpi-hint" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {detail}
        </span>
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: 600 }}>
          {hlavni}
        </span>
        <span className="app-list-value" style={{ textAlign: "right", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {hodnota}
        </span>
      </div>
    </div>
  );
}

export default function Cash() {
  const { data } = useStore();

  const payments = useMemo(
    () => seznam(data && data.payments).filter(jeZivy),
    [data]
  );
  const invoices = useMemo(
    () => seznam(data && data.invoices).filter(jeZivy),
    [data]
  );

  const kpi = useMemo(() => {
    let balance = 0;
    let income = 0;
    let expense = 0;
    const mesic = mesicDnes();
    for (const p of payments) {
      const n = Math.abs(castka(p));
      const vydaj = jeVydaj(p);
      balance += vydaj ? -n : n;
      if (klicMesice(datum(p)) === mesic) {
        if (vydaj) expense += n;
        else income += n;
      }
    }
    return {
      balance,
      income,
      expense,
      nezaplaceno: invoices.filter(jeNezaplaceno).length,
    };
  }, [payments, invoices]);

  const nedavne = useMemo(() => [...payments].sort(sestupne), [payments]);
  const nezaplacene = useMemo(
    () => invoices.filter(jeNezaplaceno),
    [invoices]
  );

  const prazdno = payments.length === 0 && invoices.length === 0;

  return (
    <div>
      <div className="app-grid">
        <Kpi
          ikona={Wallet}
          popisek="Balance"
          hodnota={money(kpi.balance)}
          napoveda="All recorded payments"
          akcent
        />
        <Kpi
          ikona={ArrowDownLeft}
          popisek="Income this month"
          hodnota={money(kpi.income)}
          napoveda="Recorded this month"
        />
        <Kpi
          ikona={ArrowUpRight}
          popisek="Expenses this month"
          hodnota={money(kpi.expense)}
          napoveda="Recorded this month"
        />
        <Kpi
          ikona={FileText}
          popisek="Unpaid invoices"
          hodnota={kpi.nezaplaceno}
          napoveda="Awaiting payment"
        />
      </div>

      {prazdno ? (
        <section className="app-section">
          <EmptyState title="No cash records yet." />
        </section>
      ) : (
        <>
          <section className="app-section" aria-labelledby="payments-heading">
            <div className="app-section-head">
              <h2 id="payments-heading">
                <Wallet size={20} aria-hidden="true" /> Recent payments
              </h2>
            </div>
            {nedavne.length === 0 ? (
              <EmptyState title="No payments yet." />
            ) : (
              <div className="app-list">
                {nedavne.map((p, i) => (
                  <Radek
                    key={(p && (p.id || p.cislo)) || i}
                    detail={datum(p) || "No date"}
                    hlavni={popisPlatby(p)}
                    hodnota={money(castka(p))}
                  />
                ))}
              </div>
            )}
          </section>

          <section className="app-section" aria-labelledby="unpaid-heading">
            <div className="app-section-head">
              <h2 id="unpaid-heading">
                <FileText size={20} aria-hidden="true" /> Unpaid invoices
              </h2>
            </div>
            {nezaplacene.length === 0 ? (
              <EmptyState title="No unpaid invoices." />
            ) : (
              <div className="app-list">
                {nezaplacene.map((f, i) => (
                  <Radek
                    key={(f && (f.id || f.cislo)) || i}
                    detail={splatnost(f) || "No due date"}
                    hlavni={popisFaktury(f)}
                    hodnota={money(castka(f))}
                  />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
