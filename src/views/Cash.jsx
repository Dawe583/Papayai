/* D95 - obrazovka Cash: mistni penizni tok, platby, faktury a CSV import/export.
   Vsechna cisla vychazeji jen ze store.data.payments a store.data.invoices,
   zadna vymyslena data. UI anglicky, komentare cesky bez diakritiky. */
import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  Download,
  FileText,
  Plus,
  QrCode,
  Repeat,
  Upload,
  Wallet,
} from "lucide-react";
import { useStore } from "../data/store";
import { money } from "../data/format";
import { toCSV, downloadText } from "../data/export";
import {
  advanceSubscriptionDate,
  cashCsvNeedsCzkConfirmation,
  confirmCashCsvRowsAsCzk,
  createCashCsvReadGuard,
  cashCsvUndoIds,
  findCashCsvDuplicateCandidates,
  findCashCsvInvoiceCandidates,
  linkCashCsvRowToInvoice,
  localDate,
  monthlySubscriptionBurn,
  paymentFields,
  parseCashCSV,
} from "../data/records";
import BigNumber from "../components/BigNumber";
import Sparkline from "../components/Sparkline";
import Segmented from "../components/Segmented";
import EmptyState from "../components/EmptyState";
import PaymentForm from "../components/PaymentForm";
import InvoiceForm from "../components/InvoiceForm";
import InvoiceQrModal from "../components/InvoiceQrModal";
import SubscriptionForm from "../components/SubscriptionForm";
import ExecutiveReportModal from "../components/ExecutiveReportModal";
import CashForecastPanel from "../components/CashForecastPanel";

const PAYMENT_FILTERS = ["All", "Income", "Expenses"];
const INVOICE_FILTERS = ["All", "Unpaid", "Paid"];
const MAX_CASH_CSV_FILE_SIZE = 8 * 1024 * 1024;

const CSV_COLUMNS = [
  { key: "date", label: "Date" },
  { key: "description", label: "Description" },
  { key: "type", label: "Type" },
  { key: "amount", label: "Amount" },
  { key: "job", label: "Job" },
  { key: "reference", label: "Reference" },
];

function seznam(arr) {
  return Array.isArray(arr) ? arr : [];
}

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

function jeZivy(rad) {
  return Boolean(rad) && !rad.smazano;
}

function castka(rad) {
  const n = Number(pole(rad, "amount", "castka"));
  return Number.isFinite(n) ? n : 0;
}

function datum(rad) {
  const hodnota = pole(rad, "date", "datum", "zaplaceno", "vystaveno", "paidAt");
  if (hodnota === null || hodnota === undefined || hodnota === "") return "";
  return String(hodnota).slice(0, 10);
}

function klicMesice(hodnota) {
  return text(hodnota).slice(0, 7);
}

function poslednich30Dnu() {
  const dnes = new Date();
  const dny = [];
  for (let i = 29; i >= 0; i -= 1) {
    dny.push(localDate(new Date(dnes.getFullYear(), dnes.getMonth(), dnes.getDate() - i)));
  }
  return dny;
}

function denniPlatby(platby) {
  const dny = poslednich30Dnu();
  const soucty = new Map(dny.map((k) => [k, 0]));
  for (const p of platby) {
    const klic = datum(p);
    if (soucty.has(klic)) {
      soucty.set(klic, soucty.get(klic) + Math.abs(castka(p)));
    }
  }
  return dny.map((k) => soucty.get(k));
}

function jeVydaj(rad) {
  const typ = text(
    pole(rad, "type", "typ", "kind", "druh") || (rad && rad.data && rad.data.typ)
  ).toLowerCase();
  if (["expense", "out", "vydaj", "naklad", "debit"].includes(typ)) return true;
  if (["income", "in", "prijem", "credit"].includes(typ)) return false;
  return castka(rad) < 0;
}

function jeZaplacenaFaktura(rad) {
  const status = text(pole(rad, "status", "stav")).toLowerCase();
  if (status === "paid" || status === "zaplaceno") return true;
  if (status === "unpaid" || status === "nezaplaceno") return false;
  return Boolean(pole(rad, "zaplaceno"));
}

/* Prvni volba je data.popis z mistniho formulare, pak sloupce tabulky platby. */
function popisPlatby(rad) {
  const zDat = rad && rad.data && text(rad.data.popis).trim();
  if (zDat) return zDat;
  return text(pole(rad, "description", "popis", "nazev", "cislo", "druh", "text")) || "Payment";
}

function popisFaktury(rad) {
  const cislo = text(pole(rad, "cislo", "number")).trim();
  const popis = text((rad && rad.data && rad.data.popis) || pole(rad, "popis", "description", "nazev")).trim();
  if (cislo && popis) return cislo + " - " + popis;
  return cislo || popis || "Invoice";
}

function splatnost(rad) {
  const hodnota = pole(rad, "dueDate", "due", "splatnost");
  if (hodnota === null || hodnota === undefined || hodnota === "") return "";
  return String(hodnota).slice(0, 10);
}

function sestupne(a, b) {
  const da = datum(a);
  const db = datum(b);
  if (da === db) return 0;
  if (!da) return 1;
  if (!db) return -1;
  return da < db ? 1 : -1;
}

function sestupneFaktury(a, b) {
  const da = splatnost(a) || datum(a);
  const db = splatnost(b) || datum(b);
  if (da === db) return 0;
  if (!da) return 1;
  if (!db) return -1;
  return da < db ? 1 : -1;
}

function znamenkoCastky(rad) {
  const vydaj = jeVydaj(rad);
  const abs = Math.abs(castka(rad));
  return (vydaj ? "-" : "+") + money(abs);
}

function CsvImportDialog({ onImport, onClose, existingPayments, existingInvoices }) {
  const [fileName, setFileName] = useState("");
  const [preview, setPreview] = useState(null);
  const [readError, setReadError] = useState("");
  const [confirmedCzk, setConfirmedCzk] = useState(false);
  const [skippedDuplicates, setSkippedDuplicates] = useState(() => new Set());
  const [invoiceLinks, setInvoiceLinks] = useState(() => new Map());
  const readGuard = useRef(null);
  if (readGuard.current === null) readGuard.current = createCashCsvReadGuard();
  const duplicateCandidates = useMemo(
    () => (preview ? findCashCsvDuplicateCandidates(preview.rows, existingPayments) : []),
    [preview, existingPayments]
  );
  const candidateRows = duplicateCandidates.filter(
    (candidate) => candidate.existingMatches.length > 0 || candidate.earlierImportIndexes.length > 0
  );
  const invoiceCandidates = useMemo(
    () => (preview ? findCashCsvInvoiceCandidates(preview.rows, existingInvoices) : []),
    [preview, existingInvoices]
  );
  const invoiceCandidatesByRow = useMemo(
    () => new Map(invoiceCandidates.map((candidate) => [candidate.rowIndex, candidate])),
    [invoiceCandidates]
  );
  const importRowEntries = preview
    ? preview.rows
        .map((row, rowIndex) => ({ row, rowIndex }))
        .filter(({ rowIndex }) => !skippedDuplicates.has(rowIndex))
    : [];
  const rowsToImport = importRowEntries.map(({ row }) => row);
  const requiresCzkConfirmation = cashCsvNeedsCzkConfirmation(rowsToImport);

  useEffect(() => () => readGuard.current.invalidate(), []);

  const vybratSoubor = (event) => {
    const readId = readGuard.current.begin();
    const file = event.target.files && event.target.files[0];
    setReadError("");
    setConfirmedCzk(false);
    setSkippedDuplicates(new Set());
    setInvoiceLinks(new Map());
    setPreview(null);
    if (!file) {
      setFileName("");
      return;
    }
    if (file.size > MAX_CASH_CSV_FILE_SIZE) {
      setFileName("");
      setReadError("CSV files must be 8 MiB or smaller.");
      return;
    }
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (!readGuard.current.isCurrent(readId)) return;
      const content = typeof reader.result === "string" ? reader.result : "";
      setPreview(parseCashCSV(content));
    };
    reader.onerror = () => {
      if (!readGuard.current.isCurrent(readId)) return;
      setPreview(null);
      setReadError("Could not read the selected CSV file.");
    };
    reader.readAsText(file);
  };

  const potvrdit = () => {
    if (rowsToImport.length === 0 || (requiresCzkConfirmation && !confirmedCzk)) return;
    const linkedRows = importRowEntries.map(({ row, rowIndex }) => {
      const invoiceId = invoiceLinks.get(rowIndex);
      const candidate = invoiceCandidatesByRow.get(rowIndex);
      const selectedInvoice = candidate?.invoices.find(
        (invoice) => String(invoice.id) === String(invoiceId)
      );
      return selectedInvoice ? linkCashCsvRowToInvoice(row, selectedInvoice.id) : row;
    });
    onImport(confirmCashCsvRowsAsCzk(linkedRows));
  };

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="csv-import-title">
      <DialogTitle id="csv-import-title">Import payments from CSV</DialogTitle>
      <DialogContent>
        <div className="record-form">
          <div className="form-field">
            <label className="form-label" htmlFor="cash-csv-file">
              Bank or payment CSV (generic format)
            </label>
            <input
              id="cash-csv-file"
              className="form-input"
              type="file"
              accept=".csv,text/csv"
              onChange={vybratSoubor}
            />
            <span className="app-kpi-hint" id="cash-csv-currency-note">
              Columns matched automatically: date, amount, description (comma or semicolon). Only CZK is accepted; no currency conversion is performed.
            </span>
          </div>

          {readError ? (
            <p className="form-error" role="alert">
              {readError}
            </p>
          ) : null}

          {preview ? (
            <div className="csv-preview">
              <div>
                <strong>{fileName || "Selected file"}</strong>
              </div>
              <div className="app-kpi-hint" role="status" aria-live="polite">
                Ready to import: <strong>{rowsToImport.length}</strong> of {preview.rows.length} valid
                payments. Parser skipped: <strong>{preview.skipped}</strong>.
                {skippedDuplicates.size > 0 ? (
                  <> Possible duplicates skipped: <strong>{skippedDuplicates.size}</strong>.</>
                ) : null}
              </div>
              {preview.errors.length > 0 ? (
                <ul className="csv-preview__errors" role="alert">
                  {preview.errors.slice(0, 6).map((err, index) => (
                    <li key={index}>{err}</li>
                  ))}
                </ul>
              ) : null}
              {candidateRows.length > 0 ? (
                <div className="csv-preview__duplicates">
                  <strong>Possible duplicates</strong>
                  <span className="app-kpi-hint">
                    Matches use date, direction, amount, and description. They are hints only; nothing is skipped unless you select it.
                  </span>
                  <ul className="csv-preview__duplicate-list">
                    {candidateRows.map((candidate) => {
                      const row = preview.rows[candidate.rowIndex];
                      const existingMatches = candidate.existingMatches
                        .map(
                          (match) =>
                            `${match.date} · ${match.direction} · ${money(match.amount)} · ${match.description}`
                        )
                        .join("; ");
                      const earlierItems = candidate.earlierImportIndexes
                        .map((index) => index + 1)
                        .join(", ");
                      return (
                        <li className="csv-preview__duplicate" key={candidate.rowIndex}>
                          <strong>
                            Imported item {candidate.rowIndex + 1} · {row.zaplaceno} · {row.druh} ·{" "}
                            {money(Math.abs(row.castka))}
                          </strong>
                          <span>{row.data?.popis}</span>
                          {existingMatches ? (
                            <span className="app-kpi-hint">Possible existing match: {existingMatches}</span>
                          ) : null}
                          {earlierItems ? (
                            <span className="app-kpi-hint">Also matches imported item(s): {earlierItems}</span>
                          ) : null}
                          <label className="form-checkbox-row">
                            <input
                              type="checkbox"
                              checked={skippedDuplicates.has(candidate.rowIndex)}
                              onChange={() =>
                                setSkippedDuplicates((current) => {
                                  const next = new Set(current);
                                  if (next.has(candidate.rowIndex)) next.delete(candidate.rowIndex);
                                  else next.add(candidate.rowIndex);
                                  return next;
                                })
                              }
                            />
                            <span>Skip this possible duplicate</span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : null}
              {invoiceCandidates.length > 0 ? (
                <div className="csv-preview__invoice-matches">
                  <strong>Possible invoice matches</strong>
                  <span className="app-kpi-hint">
                    Only exact trimmed CSV references and invoice numbers are suggested. Nothing links unless you choose an invoice. Linking does not change its paid status or date.
                  </span>
                  <ul className="csv-preview__invoice-match-list">
                    {invoiceCandidates.map((candidate) => {
                      const selected = invoiceLinks.get(candidate.rowIndex) || "";
                      const selectedId = candidate.invoices.some(
                        (invoice) => String(invoice.id) === String(selected)
                      )
                        ? String(selected)
                        : "";
                      return (
                        <li className="csv-preview__invoice-match" key={candidate.rowIndex}>
                          <strong>Imported item {candidate.rowIndex + 1}</strong>
                          <span className="app-kpi-hint">CSV reference: {candidate.reference}</span>
                          <div className="form-field">
                            <label
                              className="form-label"
                              htmlFor={`cash-csv-invoice-${candidate.rowIndex}`}
                            >
                              Link to an invoice (optional)
                            </label>
                            <select
                              id={`cash-csv-invoice-${candidate.rowIndex}`}
                              className="form-input"
                              value={selectedId}
                              disabled={skippedDuplicates.has(candidate.rowIndex)}
                              onChange={(event) => {
                                const invoiceId = event.target.value;
                                setInvoiceLinks((current) => {
                                  const next = new Map(current);
                                  if (invoiceId) next.set(candidate.rowIndex, invoiceId);
                                  else next.delete(candidate.rowIndex);
                                  return next;
                                });
                              }}
                            >
                              <option value="">No invoice link</option>
                              {candidate.invoices.map((match) => {
                                const invoice = existingInvoices.find(
                                  (item) => String(item.id) === String(match.id)
                                );
                                return (
                                  <option key={match.id} value={String(match.id)}>
                                    {invoice ? popisFaktury(invoice) : `Invoice ${match.cislo}`}
                                  </option>
                                );
                              })}
                            </select>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : null}
              {requiresCzkConfirmation ? (
                <label className="form-checkbox-row">
                  <input
                    type="checkbox"
                    checked={confirmedCzk}
                    aria-describedby="cash-csv-currency-note"
                    onChange={(event) => setConfirmedCzk(event.target.checked)}
                  />
                  <span>I confirm that this statement contains CZK amounts only.</span>
                </label>
              ) : null}
            </div>
          ) : null}
        </div>
      </DialogContent>
      <DialogActions className="record-form__actions">
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          disabled={rowsToImport.length === 0 || (requiresCzkConfirmation && !confirmedCzk)}
          onClick={potvrdit}
        >
          Import {rowsToImport.length > 0 ? rowsToImport.length : ""}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default function Cash(props) {
  const { user } = useStore();
  const userId = user?.id ?? null;
  return (
    <CashForUser
      key={userId === null ? "guest" : "user:" + userId}
      userId={userId}
      {...props}
    />
  );
}

function CashForUser({ intent, onConsumeIntent, userId }) {
  const {
    data,
    scopeLoaded,
    addRecord,
    addRecords,
    updateRecord,
    removeRecord,
    removePaymentRecords,
    createSubscription,
    updateSubscription,
    deleteSubscription,
    notify,
  } = useStore();
  const [paymentFilter, setPaymentFilter] = useState("All");
  const [invoiceFilter, setInvoiceFilter] = useState("All");
  const [paymentForm, setPaymentForm] = useState(null);
  const [invoiceForm, setInvoiceForm] = useState(null);
  const [subscriptionForm, setSubscriptionForm] = useState(null);
  const [qrInvoice, setQrInvoice] = useState(null);
  const [csvOpen, setCsvOpen] = useState(false);
  const [csvImportUndoBatches, setCsvImportUndoBatches] = useState([]);
  const [reportOpen, setReportOpen] = useState(false);

  useEffect(() => {
    if (!intent || !scopeLoaded) return;
    if (intent.type === "newInvoice") {
      setInvoiceForm({ invoice: null });
      if (typeof onConsumeIntent === "function") onConsumeIntent();
    } else if (intent.type === "openInvoice") {
      if (intent.invoiceId) {
        const found = seznam(data && data.invoices).find(
          (inv) => inv && !inv.smazano && inv.id === intent.invoiceId
        );
        if (found) setInvoiceForm({ invoice: found });
      }
      if (typeof onConsumeIntent === "function") onConsumeIntent();
    }
  }, [intent, onConsumeIntent, data, scopeLoaded]);

  const payments = useMemo(() => seznam(data && data.payments).filter(jeZivy), [data]);
  const invoices = useMemo(() => seznam(data && data.invoices).filter(jeZivy), [data]);
  const subscriptions = useMemo(() => seznam(data && data.subscriptions).filter(jeZivy), [data]);
  const jobs = useMemo(() => seznam(data && data.jobs), [data]);
  const clients = useMemo(() => seznam(data && data.clients), [data]);

  const dnes = localDate();
  const mesic = dnes.slice(0, 7);

  const jmenoZakazky = (id) => {
    if (!id) return "";
    const job = jobs.find((j) => j && j.id === id);
    return (job && (job.nazev || job.title || job.name)) || String(id);
  };

  const jmenoKlienta = (id) => {
    if (!id) return "No client";
    const client = clients.find((c) => c && c.id === id);
    return (client && (client.jmeno || client.name)) || String(id);
  };

  const maPropojenouPlatbu = (invoice) => {
    if (!invoice) return false;
    return payments.some(
      (p) =>
        (p.data && p.data.faktura && invoice.id && p.data.faktura === invoice.id) ||
        (invoice.cislo && p.cislo && String(p.cislo) === String(invoice.cislo))
    );
  };

  const kpi = useMemo(() => {
    let balance = 0;
    let income = 0;
    let expense = 0;
    for (const p of payments) {
      const n = Math.abs(castka(p));
      const vydaj = jeVydaj(p);
      balance += vydaj ? -n : n;
      if (klicMesice(datum(p)) === mesic) {
        if (vydaj) expense += n;
        else income += n;
      }
    }
    return { balance, income, expense };
  }, [payments, mesic]);

  const denni = useMemo(() => denniPlatby(payments), [payments]);

  const serazenePlatby = useMemo(() => [...payments].sort(sestupne), [payments]);
  const viditelnePlatby = useMemo(() => {
    if (paymentFilter === "Income") return serazenePlatby.filter((p) => !jeVydaj(p));
    if (paymentFilter === "Expenses") return serazenePlatby.filter(jeVydaj);
    return serazenePlatby;
  }, [serazenePlatby, paymentFilter]);

  const serazeneFaktury = useMemo(() => [...invoices].sort(sestupneFaktury), [invoices]);
  const viditelneFaktury = useMemo(() => {
    if (invoiceFilter === "Unpaid") return serazeneFaktury.filter((f) => !jeZaplacenaFaktura(f));
    if (invoiceFilter === "Paid") return serazeneFaktury.filter(jeZaplacenaFaktura);
    return serazeneFaktury;
  }, [serazeneFaktury, invoiceFilter]);

  const serazenePredplatne = useMemo(
    () =>
      [...subscriptions].sort((a, b) => {
        const da = text(a && a.dalsi);
        const db = text(b && b.dalsi);
        if (da === db) return 0;
        if (!da) return 1;
        if (!db) return -1;
        return da < db ? -1 : 1;
      }),
    [subscriptions]
  );

  const burnSummary = useMemo(() => monthlySubscriptionBurn(subscriptions), [subscriptions]);

  const ulozitPredplatne = (fields) => {
    if (subscriptionForm.subscription) {
      updateSubscription(subscriptionForm.subscription.id, fields);
    } else {
      createSubscription(fields);
    }
    setSubscriptionForm(null);
  };

  const smazatPredplatne = () => {
    deleteSubscription(subscriptionForm.subscription.id);
    setSubscriptionForm(null);
  };

  const posunoutPredplatne = (sub) => {
    if (!sub || !sub.id) return;
    const cyklus = (sub.data && sub.data.cyklus) || sub.cyklus || "monthly";
    const dalsi = advanceSubscriptionDate(sub.dalsi, cyklus);
    updateSubscription(sub.id, { dalsi });
  };

  const ulozitPlatbu = (fields) => {
    if (paymentForm.payment) updateRecord("payments", paymentForm.payment.id, fields);
    else addRecord("payments", fields);
    setPaymentForm(null);
  };

  const smazatPlatbu = () => {
    removeRecord("payments", paymentForm.payment.id);
    setPaymentForm(null);
  };

  const zaznamenatPlatbuZFaktury = (invoiceId, fields) => {
    const castkaNum = Math.abs(Number(fields.castka));
    if (!Number.isFinite(castkaNum) || castkaNum <= 0) return;
    const popis = fields.cislo
      ? "Invoice " + fields.cislo + (fields.popis ? " - " + fields.popis : "")
      : fields.popis || "Invoice payment";
    addRecord(
      "payments",
      paymentFields(
        {
          popis,
          castka: String(castkaNum),
          druh: "income",
          zaplaceno: fields.zaplaceno || dnes,
          zakazka: fields.zakazka || "",
          cislo: fields.cislo || "",
        },
        { faktura: invoiceId }
      )
    );
  };

  const ulozitFakturu = (fields, vytvoritPlatbu) => {
    let cilId = invoiceForm.invoice && invoiceForm.invoice.id;
    if (invoiceForm.invoice) {
      updateRecord("invoices", invoiceForm.invoice.id, fields);
    } else {
      const created = addRecord("invoices", fields);
      cilId = created && created.id;
    }
    if (vytvoritPlatbu) {
      zaznamenatPlatbuZFaktury(cilId, fields);
    }
    setInvoiceForm(null);
  };

  const smazatFakturu = () => {
    removeRecord("invoices", invoiceForm.invoice.id);
    setInvoiceForm(null);
  };

  const oznacitZaplaceno = (invoice) => {
    const dnesni = localDate();
    updateRecord("invoices", invoice.id, { stav: "paid", zaplaceno: dnesni });
    if (!maPropojenouPlatbu(invoice)) {
      zaznamenatPlatbuZFaktury(invoice.id, {
        cislo: invoice.cislo || "",
        popis: (invoice.data && invoice.data.popis) || invoice.popis || "",
        castka: Math.abs(castka(invoice)),
        zaplaceno: dnesni,
        zakazka: invoice.zakazka || "",
      });
    }
  };

  const exportovatCsv = () => {
    if (serazenePlatby.length === 0) {
      notify("No payments to export");
      return;
    }
    const rows = serazenePlatby.map((p) => ({
      date: datum(p),
      description: popisPlatby(p),
      type: jeVydaj(p) ? "expense" : "income",
      amount: jeVydaj(p) ? -Math.abs(castka(p)) : Math.abs(castka(p)),
      job: jmenoZakazky(p.zakazka),
      reference: text(p.cislo),
    }));
    const csv = toCSV(rows, CSV_COLUMNS);
    downloadText(csv, "papayai-cash-" + dnes + ".csv", "text/csv;charset=utf-8");
    notify("Cash CSV exported", "success");
  };

  const importovatCsv = (rows) => {
    const created =
      typeof addRecords === "function"
        ? addRecords("payments", rows)
        : rows.map((row) => addRecord("payments", row));
    const ids = cashCsvUndoIds(created);
    if (ids.length > 0) setCsvImportUndoBatches((current) => [{ ids }, ...current]);
    setCsvOpen(false);
  };

  const undoCsvImport = (batch) => {
    if (!scopeLoaded || typeof removePaymentRecords !== "function") return;
    const activeIds = new Set(payments.map((payment) => payment.id));
    const idsToRemove = batch.ids.filter((id) => activeIds.has(id));
    const removedIds = new Set(cashCsvUndoIds(removePaymentRecords(idsToRemove)));
    const remainingIds = idsToRemove.filter((id) => !removedIds.has(id));
    const removedCount = removedIds.size;

    if (remainingIds.length === 0) {
      setCsvImportUndoBatches((current) => current.filter((item) => item !== batch));
    }
    const message =
      remainingIds.length > 0
        ? removedCount > 0
          ? `Undid ${removedCount} payment${removedCount === 1 ? "" : "s"}; retry for the ${remainingIds.length} remaining.`
          : `Could not undo ${remainingIds.length} payment${remainingIds.length === 1 ? "" : "s"}. Retry.`
        : removedCount > 0
          ? `Undid import of ${removedCount} payment${removedCount === 1 ? "" : "s"}.`
          : "Those imported payments were already removed.";
    notify(message, remainingIds.length > 0 ? "warning" : "success");
  };

  return (
    <div>
      {csvImportUndoBatches.length > 0 ? (
        <div className="csv-import-undo">
          {csvImportUndoBatches.map((batch) => (
            <div className="csv-import-undo__item" key={batch.ids[0]}>
              <span className="app-kpi-hint" role="status" aria-live="polite">
                Imported {batch.ids.length} payment{batch.ids.length === 1 ? "" : "s"}. Undo affects only this batch.
              </span>
              <Button
                size="small"
                variant="outlined"
                disabled={!scopeLoaded}
                onClick={() => undoCsvImport(batch)}
              >
                Undo this import
              </Button>
            </div>
          ))}
        </div>
      ) : null}
      {/* Tri KPI karty odvozene z mistnich plateb bez jakekoli zelene barvy. */}
      <div
        className="app-grid"
        style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}
      >
        <BigNumber
          value={money(kpi.balance)}
          label="Balance"
          hint="All recorded payments"
          icon={Wallet}
        />
        <BigNumber
          value={money(kpi.income)}
          label="Income this month"
          hint="Recorded this month"
          tone="cyan"
          icon={ArrowDownLeft}
        />
        <BigNumber
          value={money(kpi.expense)}
          label="Expenses this month"
          hint="Recorded this month"
          tone="violet"
          icon={ArrowUpRight}
        />
      </div>

      {/* Rychle akce pro zapis platby, vystaveni faktury a CSV vymenu. */}
      <section className="app-section" aria-label="Cash actions">
        <div className="form-actions-bar">
          <Button
            variant="contained"
            startIcon={<Plus size={18} aria-hidden="true" />}
            onClick={() => setPaymentForm({ payment: null })}
          >
            Add payment
          </Button>
          <Button
            variant="outlined"
            startIcon={<Plus size={18} aria-hidden="true" />}
            onClick={() => setInvoiceForm({ invoice: null })}
          >
            Add invoice
          </Button>
          <Button
            variant="outlined"
            startIcon={<Plus size={18} aria-hidden="true" />}
            onClick={() => setSubscriptionForm({ subscription: null })}
          >
            Add subscription
          </Button>
          <Button
            variant="outlined"
            startIcon={<Upload size={18} aria-hidden="true" />}
            disabled={!scopeLoaded}
            onClick={() => setCsvOpen(true)}
          >
            Import CSV
          </Button>
          <Button
            variant="outlined"
            startIcon={<Download size={18} aria-hidden="true" />}
            disabled={payments.length === 0}
            onClick={exportovatCsv}
          >
            Export CSV
          </Button>
          <Button
            variant="outlined"
            startIcon={<FileText size={18} aria-hidden="true" />}
            onClick={() => setReportOpen(true)}
          >
            Monthly Report
          </Button>
        </div>
      </section>

      {payments.length > 0 ? (
        <section className="app-section" aria-labelledby="trend-heading">
          <div className="app-section-head">
            <h2 id="trend-heading">Payments trend</h2>
            <span className="app-kpi-hint">Last 30 days</span>
          </div>
          <div className="app-card">
            <Sparkline values={denni} color="var(--accent-cyan)" />
          </div>
        </section>
      ) : null}

      <CashForecastPanel
        userId={userId}
        scopeLoaded={scopeLoaded}
        payments={payments}
        invoices={invoices}
        subscriptions={subscriptions}
      />

      {/* Sekce plateb s filtrem All / Income / Expenses a upravou po kliknuti. */}
      <section className="app-section" aria-labelledby="payments-heading">
        <div className="app-section-head record-head">
          <h2 id="payments-heading">
            <Wallet size={20} aria-hidden="true" /> Payments
          </h2>
          <div className="record-head__tools">
            <Segmented
              label="Filter payments"
              options={PAYMENT_FILTERS}
              value={paymentFilter}
              onChange={setPaymentFilter}
            />
          </div>
        </div>

        {payments.length === 0 ? (
          <EmptyState
            title="No payments yet."
            detail="Record income or expenses, or import a CSV export."
            action={{ label: "Add payment", onClick: () => setPaymentForm({ payment: null }) }}
          />
        ) : viditelnePlatby.length === 0 ? (
          <EmptyState title="No matching payments." />
        ) : (
          <div className="app-list">
            {viditelnePlatby.map((p, i) => {
              const popis = popisPlatby(p);
              const den = datum(p) || "No date";
              const zakazkaNazev = jmenoZakazky(p.zakazka);
              const vydaj = jeVydaj(p);
              const castkaText = znamenkoCastky(p);
              const meta = zakazkaNazev || (p.cislo ? "Ref " + p.cislo : vydaj ? "Expense" : "Income");
              return (
                <button
                  type="button"
                  className="app-list-item record-row"
                  key={(p && (p.id || p.cislo)) || i}
                  onClick={() => setPaymentForm({ payment: p })}
                  aria-label={"Edit payment: " + [popis, den, castkaText].join(", ")}
                >
                  <span className="app-list-main record-row__grid record-row__grid--payment">
                    <span className="app-kpi-hint record-row__date">{den}</span>
                    <span className="record-row__name">{popis}</span>
                    <span className="app-kpi-hint record-row__meta">{meta}</span>
                    <span
                      className={
                        "app-list-value record-row__price record-row__end " +
                        (vydaj ? "record-amount--out" : "record-amount--in")
                      }
                    >
                      {castkaText}
                    </span>
                  </span>
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Sekce faktur s filtrem All / Unpaid / Paid a 1-tap uhrazenim. */}
      <section className="app-section" aria-labelledby="invoices-heading">
        <div className="app-section-head record-head">
          <h2 id="invoices-heading">
            <FileText size={20} aria-hidden="true" /> Invoices
          </h2>
          <div className="record-head__tools">
            <Segmented
              label="Filter invoices"
              options={INVOICE_FILTERS}
              value={invoiceFilter}
              onChange={setInvoiceFilter}
            />
          </div>
        </div>

        {invoices.length === 0 ? (
          <EmptyState
            title="No invoices yet."
            detail="Track issued invoices and mark them paid in one tap."
            action={{ label: "Add invoice", onClick: () => setInvoiceForm({ invoice: null }) }}
          />
        ) : viditelneFaktury.length === 0 ? (
          <EmptyState title="No matching invoices." />
        ) : (
          <div className="app-list">
            {viditelneFaktury.map((f, i) => {
              const nazev = popisFaktury(f);
              const klient = jmenoKlienta(f.klient);
              const due = splatnost(f);
              const zaplaceno = jeZaplacenaFaktura(f);
              const poSplatnosti = !zaplaceno && Boolean(due) && due < dnes;
              const cena = money(Math.abs(castka(f)));
              return (
                <div className="app-list-item record-item" key={(f && (f.id || f.cislo)) || i}>
                  <button
                    type="button"
                    className="record-row record-row--embedded"
                    onClick={() => setInvoiceForm({ invoice: f })}
                    aria-label={"Edit invoice: " + [nazev, klient, cena].join(", ")}
                  >
                    <span className="app-list-main record-row__grid record-row__grid--invoice">
                      <span className="record-row__name">{nazev}</span>
                      <span className="app-kpi-hint record-row__client">{klient}</span>
                      <span className="app-kpi-hint record-row__due">
                        {zaplaceno ? (
                          <span className="record-badge record-badge--paid">
                            Paid{f.zaplaceno ? " " + String(f.zaplaceno).slice(0, 10) : ""}
                          </span>
                        ) : poSplatnosti ? (
                          <span className="record-badge record-badge--overdue">
                            Overdue {due}
                          </span>
                        ) : due ? (
                          "Due " + due
                        ) : (
                          "No due date"
                        )}
                      </span>
                      <span className="app-list-value record-row__price record-row__end">
                        {cena}
                      </span>
                    </span>
                    <ChevronRight size={16} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="record-action"
                    onClick={() => setQrInvoice(f)}
                    aria-label={"QR & Invoice for " + nazev}
                    style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
                  >
                    <QrCode size={15} aria-hidden="true" />
                    QR & Invoice
                  </button>
                  {!zaplaceno && f.id ? (
                    <button
                      type="button"
                      className="record-action"
                      onClick={() => oznacitZaplaceno(f)}
                      aria-label={"Mark invoice paid: " + nazev}
                    >
                      Mark paid
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Sekce pravidelnych nakladu (predplatne) se souctem mesicniho burnu. */}
      <section className="app-section" aria-labelledby="subscriptions-heading">
        <div className="app-section-head record-head">
          <h2 id="subscriptions-heading">
            <Repeat size={20} aria-hidden="true" /> Subscriptions
          </h2>
          <div className="record-head__tools">
            <span className="record-badge">
              Monthly recurring burn:{" "}
              {Object.entries(burnSummary.byCurrency).length > 0
                ? Object.entries(burnSummary.byCurrency)
                    .map(([cur, val]) => money(Math.round(val), cur))
                    .join(" + ")
                : money(0)}
            </span>
            <Button
              variant="outlined"
              startIcon={<Plus size={16} aria-hidden="true" />}
              onClick={() => setSubscriptionForm({ subscription: null })}
            >
              Add subscription
            </Button>
          </div>
        </div>

        {subscriptions.length === 0 ? (
          <EmptyState
            title="No subscriptions yet."
            detail="Track monthly or yearly tools and calculate recurring burn."
            action={{
              label: "Add subscription",
              onClick: () => setSubscriptionForm({ subscription: null }),
            }}
          />
        ) : (
          <div className="app-list">
            {serazenePredplatne.map((sub, i) => {
              const name = text(sub.nazev || sub.name) || "Subscription";
              const cyklus = (sub.data && sub.data.cyklus) || sub.cyklus || "monthly";
              const mena = ((sub.data && sub.data.mena) || sub.mena || "CZK").toUpperCase();
              const kat = (sub.data && sub.data.kategorie) || sub.kategorie || "";
              const dalsi = text(sub.dalsi).slice(0, 10);
              const castkaTxt = money(Math.abs(Number(sub.castka || 0)), mena);
              const dueBadge = dalsi
                ? dalsi < dnes
                  ? "Overdue " + dalsi
                  : "Next " + dalsi
                : "No date";
              return (
                <div className="app-list-item record-item" key={(sub && sub.id) || i}>
                  <button
                    type="button"
                    className="record-row record-row--embedded"
                    onClick={() => setSubscriptionForm({ subscription: sub })}
                    aria-label={"Edit subscription: " + [name, castkaTxt, cyklus].join(", ")}
                  >
                    <span className="app-list-main record-row__grid record-row__grid--invoice">
                      <span className="record-row__name">{name}</span>
                      <span className="app-kpi-hint record-row__client">
                        {kat ? kat + " - " : ""}
                        {cyklus === "yearly" ? "Yearly" : "Monthly"}
                      </span>
                      <span className="app-kpi-hint record-row__due">{dueBadge}</span>
                      <span className="app-list-value record-row__price record-row__end">
                        {castkaTxt}
                      </span>
                    </span>
                    <ChevronRight size={16} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="record-action"
                    onClick={() => posunoutPredplatne(sub)}
                    aria-label={"Advance next billing date for " + name}
                  >
                    +1 cycle
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {paymentForm ? (
        <PaymentForm
          payment={paymentForm.payment}
          jobs={jobs}
          onSave={ulozitPlatbu}
          onDelete={smazatPlatbu}
          onClose={() => setPaymentForm(null)}
        />
      ) : null}

      {invoiceForm ? (
        <InvoiceForm
          invoice={invoiceForm.invoice}
          clients={clients}
          jobs={jobs}
          hasLinkedPayment={maPropojenouPlatbu(invoiceForm.invoice)}
          onSave={ulozitFakturu}
          onDelete={smazatFakturu}
          onClose={() => setInvoiceForm(null)}
        />
      ) : null}

      {subscriptionForm ? (
        <SubscriptionForm
          subscription={subscriptionForm.subscription}
          onSave={ulozitPredplatne}
          onDelete={smazatPredplatne}
          onClose={() => setSubscriptionForm(null)}
        />
      ) : null}

      {qrInvoice ? (
        <InvoiceQrModal
          invoice={qrInvoice}
          client={clients.find((c) => c && c.id === qrInvoice.klient) || null}
          onNotify={notify}
          onClose={() => setQrInvoice(null)}
        />
      ) : null}

      {csvOpen ? (
        <CsvImportDialog
          existingPayments={payments}
          existingInvoices={invoices}
          onImport={importovatCsv}
          onClose={() => setCsvOpen(false)}
        />
      ) : null}

      {reportOpen ? (
        <ExecutiveReportModal
          data={data}
          initialMonth={mesic}
          onNotify={notify}
          onClose={() => setReportOpen(false)}
        />
      ) : null}
    </div>
  );
}
