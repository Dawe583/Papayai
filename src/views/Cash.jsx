/* D95 - obrazovka Cash: mistni penizni tok, platby, faktury a CSV import/export.
   Vsechna cisla vychazeji jen ze store.data.payments a store.data.invoices,
   zadna vymyslena data. UI anglicky, komentare cesky bez diakritiky. */
import { useEffect, useMemo, useRef, useState } from "react";
import Button from "../components/ui/Button";
import { Dialog, DialogActions, DialogContent, DialogTitle } from "../components/ui/Dialog";
import { ListItemIcon, ListItemText, Menu, MenuItem } from "../components/ui/Menu";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  Search,
  Download,
  FileText,
  Landmark,
  Plus,
  QrCode,
  Repeat,
  ScanLine,
  Upload,
  Wallet,
} from "lucide-react";
import { useStore } from "../data/store";
import { money } from "../data/format";
import { amountInCzk } from "../data/invoiceCurrency";
import { fetchHistoricalCzkRate } from "../data/fiat";
import { deduplicateImportedPayments, matchImportedPayments, paymentInInvoiceCurrency, batchSuggestMatches } from "../data/bankReconciliation";
import { toCSV, downloadText } from "../data/export";
import {
  advanceSubscriptionDate,
  cashCsvNeedsCzkConfirmation,
  confirmCashCsvRowsAsCzk,
  createCashCsvReadGuard,
  cashCsvUndoIds,
  findCashCsvDuplicateCandidates,
  findCashCsvInvoiceCandidates,
  localDate,
  monthlySubscriptionBurn,
  paymentFields,
  parseCashCSV,
  shouldMarkInvoicePaid,
} from "../data/records";
import BigNumber from "../components/BigNumber";
import Sparkline from "../components/Sparkline";
import Segmented from "../components/Segmented";
import EmptyState from "../components/EmptyState";
import PaymentForm from "../components/PaymentForm";
import MileageForm from "../components/MileageForm";
import { mileageLogSummary, mileageEntries, mileageLogRows, MILEAGE_LOG_COLUMNS } from "../data/mileage";
import InvoiceForm from "../components/InvoiceForm";
import InvoiceQrModal from "../components/InvoiceQrModal";
import SubscriptionForm from "../components/SubscriptionForm";
import ExecutiveReportModal from "../components/ExecutiveReportModal";
import CashForecastPanel from "../components/CashForecastPanel";
import CollectionsQueue from "../components/CollectionsQueue";
import { resolveNextInvoiceNumber, parseInvoiceNumberSeries } from "../data/invoiceNumbering";
import {
  invoiceAging, buildCreditNote, partialCreditNote, invoiceEffectiveAmount, applyDepositDeduction, recurringExpenseForecast, cashFlowStressTest, expenseDuplicates } from "../data/finance";
import { recurringInvoiceQueue, buildRecurringInvoice, processRecurringQueue, autoIssueDueInvoices } from "../data/recurringInvoices";
import { detectRecurringExpenses } from "../data/recurringDetection";
import { jobAutoAdvancePatch } from "../data/kanban";
import { getSupabase } from "../data/client";
import { scanReceipt, extractionToPaymentPrefill, readLocalAiKey } from "../data/receiptScan";
import { saveAttachment } from "../data/vault";
import { fioImportNow } from "../data/fio";
import StatementModal from "../components/StatementModal";
import { buildIsdocInvoice } from "../data/isdoc";
import { readCompanyProfile } from "../data/companyProfile";
import { accountantInvoiceRows, accountantPaymentRows, ACCOUNTANT_INVOICE_COLUMNS, ACCOUNTANT_PAYMENT_COLUMNS } from "../data/accountantExport";
import { isdocBatchRows, buildZip } from "../data/isdocBatch";
import { validateInvoiceForIsdoc, validateInvoicesForIsdoc } from "../data/isdocValidation";
import { isReminderCandidate, reminderMailto, buildReminderActivity, buildDigestEmail, extractEmail, groupOverdueByClient, sendInvoiceMailto, buildSendInvoiceActivity, resolveClientEmail, reminderEscalationLevel, escalatedReminderMailto, pendingEscalations } from "../data/reminders";
import { latePaymentInterest } from "../data/lateFees";
import { buildShareSnapshot, buildShareLink, pickActiveShare } from "../data/invoiceShares";
import { activityFields } from "../data/records";

const PAYMENT_FILTERS = ["All", "Income", "Expenses"];
/* Overdue filter: po splatnosti a nezaplacene - nejkritictejsi pohled pro
   freelancer cashflow, bez scrollovani celeho seznamu. */
const INVOICE_FILTERS = ["All", "Unpaid", "Overdue", "Paid"];
const MAX_CASH_CSV_FILE_SIZE = 8 * 1024 * 1024;

const CSV_COLUMNS = [
  { key: "date", label: "Date" },
  { key: "description", label: "Description" },
  { key: "type", label: "Type" },
  { key: "amount", label: "Amount" },
  { key: "currency", label: "Currency" },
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
      const converted = amountInCzk(p);
      if (converted !== null) soucty.set(klic, soucty.get(klic) + Math.abs(converted));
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
  const currency = (rad && rad.data && rad.data.mena) || "CZK";
  return (vydaj ? "-" : "+") + money(abs, currency);
}

function CsvImportDialog({ onImport, onClose, invoices, existingPayments }) {
  /* Vetvovy nazev existingInvoices: invoices prop z main je totiz kolekce. */
  const existingInvoices = invoices;
  const [fileName, setFileName] = useState("");
  const [preview, setPreview] = useState(null);
  const [matches, setMatches] = useState({});
  const [readError, setReadError] = useState("");
  const [confirmedCzk, setConfirmedCzk] = useState(false);
  const [skippedDuplicates, setSkippedDuplicates] = useState(() => new Set());
  const [invoiceLinks, setInvoiceLinks] = useState(() => new Map());
  /* Vetvove auto-match: explicitni zmeny checkboxu "apply suggested link"
     per radek; klic chybi = vychozi (strong zapnuto, amount-only vypnuto). */
  const [suggestOverrides, setSuggestOverrides] = useState({});
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const readGuard = useRef(null);
  if (readGuard.current === null) readGuard.current = createCashCsvReadGuard();
  const duplicateCandidates = useMemo(
    () => (preview ? findCashCsvDuplicateCandidates(preview.rows, existingPayments) : []),
    [preview, existingPayments]
  );
  /* Per-render vypocty se nesmi opakovat pro kazdy radek: match a mapa faktur
     zavisi jen na preview/invoices/payments, ne na stavu selectu (review low). */
  const reviewedRows = useMemo(
    () => (preview ? matchImportedPayments(preview.rows, invoices, existingPayments) : []),
    [preview, invoices, existingPayments]
  );
  const batchSuggestions = useMemo(
    () => (preview ? batchSuggestMatches(preview.rows, invoices, { today: new Date() }) : []),
    [preview, invoices]
  );
  const invoiceByIdPreview = useMemo(
    () => new Map(seznam(invoices).map((invoice) => [String(invoice.id), invoice])),
    [invoices]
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
    /* Bez resetu value prohlizec nefunguje pro opetovny vyber stejneho souboru -
       change se nepropali, protoze hodnota inputu se nezmeni (review low). */
    event.target.value = "";
    setReadError("");
    setConfirmedCzk(false);
    setSkippedDuplicates(new Set());
    setInvoiceLinks(new Map());
    setSuggestOverrides({});
    setPreview(null);
    if (!file) {
      setFileName("");
      setPreview(null);
      setMatches({});
      return;
    }
    if (file.size > MAX_CASH_CSV_FILE_SIZE) {
      setFileName("");
      setReadError("CSV files must be 8 MiB or smaller.");
      setPreview(null);
      setMatches({});
      return;
    }
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (!readGuard.current.isCurrent(readId)) return;
      /* Encoding detekce: Fio exportuje CSV ve windows-1250, bez urceni by se
         cetlo jako UTF-8 a ceske znaky v hlavickach i datech by se rozbily
         (z "Měna" vznikne mojibake a sloupec mena se nenajde). UTF-8 strict
         decode selze na cp1250 bajtech -> spolehlivy fallback. */
      let content = "";
      const buffer = reader.result instanceof ArrayBuffer ? reader.result : new ArrayBuffer(0);
      try {
        content = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
      } catch {
        content = new TextDecoder("windows-1250").decode(buffer);
      }
      const parsed = parseCashCSV(content);
      const deduped = deduplicateImportedPayments(parsed.rows, existingPayments);
      const nextPreview = { ...parsed, rows: deduped.rows, duplicateCount: deduped.duplicateCount };
      setPreview(nextPreview);
      const reviewed = matchImportedPayments(nextPreview.rows, invoices, existingPayments);
      setMatches(Object.fromEntries(reviewed.map((row, index) => [index, row.suggestedInvoiceId || ""])));
      setImportError("");
    };
    reader.onerror = () => {
      if (!readGuard.current.isCurrent(readId)) return;
      setPreview(null);
      setReadError("Could not read the selected CSV file.");
    };
    reader.readAsArrayBuffer(file);
  };

  const potvrdit = async () => {
    if (!preview || rowsToImport.length === 0 || importing) return;
    if (requiresCzkConfirmation && !confirmedCzk) return;
    /* Rucni vetvove napojeni vyhrava; jinak automaticky navrh z main pro radky
       zvolene uzivatelem v radkovem selectu. */
    const reviewed = matchImportedPayments(rowsToImport, invoices, existingPayments);
    const reviewByRowIndex = new Map(importRowEntries.map(({ rowIndex }, reviewIndex) => [rowIndex, reviewed[reviewIndex]]));
    const linkedEntries = importRowEntries.map(({ row, rowIndex }) => {
      const manualId = invoiceLinks.get(rowIndex);
      const candidate = invoiceCandidatesByRow.get(rowIndex);
      const manualInvoice = candidate?.invoices.find((invoice) => String(invoice.id) === String(manualId));
      let linkedInvoiceId = manualInvoice ? String(manualInvoice.id) : null;
      let matchConfidence = null;
      if (!linkedInvoiceId) {
        const selected = String(matches[rowIndex] || "");
        const rowReview = reviewByRowIndex.get(rowIndex);
        if (rowReview && rowReview.candidateInvoiceIds.includes(selected)) linkedInvoiceId = selected;
      }
      /* Auto-match fallback: radek bez rucni/select vazby muze prevzit navrh
         z batchSuggestMatches, kdyz uzivatel checkbox nechal zapnuty. */
      if (!linkedInvoiceId) {
        const batch = batchSuggestions[rowIndex];
        if (batch && batch.suggestion) {
          const defaultOn = batch.confidence === "strong";
          const applied = rowIndex in suggestOverrides ? suggestOverrides[rowIndex] : defaultOn;
          if (applied) {
            linkedInvoiceId = String(batch.suggestion.invoiceId);
            matchConfidence = batch.confidence;
          }
        }
      }
      return { row, rowIndex, linkedInvoiceId, matchConfidence };
    });
    /* Preplatkovy guard z main: soucet vybranych plateb nesmi prekrocit zbytek faktury. */
    const invoiceById = new Map(seznam(invoices).map((invoice) => [String(invoice.id), invoice]));
    const selectedTotals = new Map();
    for (const { row, linkedInvoiceId } of linkedEntries) {
      if (!linkedInvoiceId) continue;
      selectedTotals.set(linkedInvoiceId, (selectedTotals.get(linkedInvoiceId) || 0) + Math.abs(castka(row)));
    }
    for (const [invoiceId, selectedAmount] of selectedTotals) {
      const invoice = invoiceById.get(invoiceId);
      if (!invoice) continue;
      const currency = (invoice.data && invoice.data.mena) || "CZK";
      /* Cross-currency: CZK platby se proti zamcenemu kurzu faktury prepoctou
         do jeji meny, stejne jako v matcheru. Bez kurzu konverze neexistuje
         a guard pocita vse v mene platby jako drive (konzervativni). */
      const toInvoiceCurrency = (payment) => {
        const converted = paymentInInvoiceCurrency(payment, invoice);
        /* Platby bez dokladu kurzu pocitame v nominalu: guard zustane
           konzervativni a radsi zablokuje, nez by preplatek propustil. */
        return converted === null ? Math.abs(castka(payment)) : converted;
      };
      /* selectedAmount je v mene platby; prepocitame na menu faktury stejnym pravidlem. */
      const selectedRows = linkedEntries.filter((entry) => entry.linkedInvoiceId === invoiceId);
      const selectedInInvoiceCurrency = selectedRows.reduce((sum, entry) => sum + toInvoiceCurrency(entry.row), 0);
      const alreadyLinked = seznam(existingPayments)
        .filter((payment) => String(payment.data && payment.data.faktura || "") === invoiceId)
        .reduce((sum, payment) => sum + toInvoiceCurrency(payment), 0);
      if (selectedInInvoiceCurrency + alreadyLinked > Math.abs(castka(invoice)) + 0.009) {
        setImportError(`Selected payments exceed the remaining amount on invoice ${invoice.cislo || invoiceId}.`);
        return;
      }
    }
    const rows = linkedEntries.map(({ row, linkedInvoiceId, matchConfidence }) => {
      const data = { ...(row.data || {}) };
      if (linkedInvoiceId) data.faktura = linkedInvoiceId;
      else delete data.faktura;
      if (matchConfidence) data.matchConfidence = matchConfidence;
      else delete data.matchConfidence;
      return { ...row, data };
    });
    setImporting(true);
    setImportError("");
    try {
      if (!(await onImport(confirmCashCsvRowsAsCzk(rows)))) {
        setImportError("Import could not be completed. No rows were added.");
      }
    } catch {
      setImportError("Import could not be completed. No rows were added.");
    } finally {
      setImporting(false);
    }
  };

  return (
    <Dialog open onClose={importing ? undefined : onClose} fullWidth maxWidth="md" aria-labelledby="csv-import-title">
      <DialogTitle id="csv-import-title">Import payments from CSV</DialogTitle>
      <DialogContent>
        <div className="record-form">
          <div className="form-field">
            <label className="form-label" htmlFor="cash-csv-file">
              Bank or payment CSV (Fio export supported)
            </label>
            <input
              id="cash-csv-file"
              className="form-input"
              type="file"
              accept=".csv,text/csv"
              onChange={vybratSoubor}
            />
            <span className="app-kpi-hint" id="cash-csv-currency-note">
              Columns matched automatically: date, amount, description (comma or semicolon; Czech bank exports in windows-1250 are decoded correctly). CZK, EUR and USD rows are accepted; foreign rows keep their currency and a documented CZK rate.
            </span>
          </div>

          {readError || importError ? (
            <p className="form-error" role="alert">
              {readError || importError}
            </p>
          ) : null}

          {preview ? (
            <div className="csv-preview">
              <div>
                <strong>{fileName || "Selected file"}</strong>
              </div>
              <div className="app-kpi-hint" role="status" aria-live="polite">
                Ready to import: <strong>{rowsToImport.length}</strong> of {preview.rows.length} valid
                payments. Parser skipped: <strong>{preview.skipped}</strong> | Already imported:{" "}
                <strong>{preview.duplicateCount || 0}</strong>.
                {skippedDuplicates.size > 0 ? (
                  <> Possible duplicates skipped: <strong>{skippedDuplicates.size}</strong>.</>
                ) : null}
              </div>
              <p className="app-kpi-hint">Review each suggested invoice link; importing confirms the selected matches. Partial payments remain partial.</p>
              <div className="csv-review">
                {preview.rows.map((row, index) => {
                  const reviewed = reviewedRows[index] || { candidateInvoiceIds: [], candidates: [] };
                  const currency = (row.data && row.data.mena) || "CZK";
                  const invoiceById = invoiceByIdPreview;
                  const skipped = skippedDuplicates.has(index);
                  const manualLink = invoiceLinks.get(index);
                  return (
                    <div className="csv-review__row" key={row.data && row.data.importKey || index}>
                      <span>{row.zaplaceno} · {row.data && row.data.popis}</span>
                      <strong>{money(row.castka, currency)}</strong>
                      {skipped ? <span className="app-kpi-hint">Skipped as duplicate</span> : null}
                      {manualLink ? (
                        <span className="app-kpi-hint">Linked manually below</span>
                      ) : reviewed.candidateInvoiceIds.length > 0 ? (
                        <>
                        <select
                          aria-label={`Match ${row.data && row.data.popis || "payment"} to invoice`}
                          value={matches[index] || ""}
                          disabled={skipped}
                          onChange={(event) => setMatches((current) => ({ ...current, [index]: event.target.value }))}
                        >
                          <option value="">No invoice match</option>
                          {reviewed.candidateInvoiceIds.map((id) => {
                            const invoice = invoiceById.get(id);
                            const detail = (reviewed.candidates || []).find((candidate) => candidate.invoiceId === id);
                            const base = invoice
                              ? `${invoice.cislo || invoice.data?.popis || id} - ${money(invoice.castka, (invoice.data && invoice.data.mena) || "CZK")}`
                              : id;
                            const fxNote = detail && detail.crossCurrency
                              ? ` (≈ ${Math.round(detail.paymentInInvoiceCurrency * 100) / 100} of ${Math.round(detail.remainingInInvoiceCurrency * 100) / 100} ${(invoice?.data?.mena) || ""} remaining)`
                              : "";
                            return <option key={id} value={id}>{base}{fxNote}</option>;
                          })}
                        </select>
                        {matches[index] && (reviewed.candidates || []).some(
                          (candidate) => candidate.invoiceId === matches[index] && candidate.crossCurrency
                        ) ? (
                          <span className="app-kpi-hint">
                            Cross-currency match: payment converts at the invoice&apos;s locked rate; no live conversion.
                          </span>
                        ) : null}
                        </>
                      ) : <span className="app-kpi-hint">No matching invoice</span>}
                      {!manualLink && !matches[index] && (batchSuggestions[index] || {}).suggestion ? (
                        <label className="form-checkbox-row">
                          <input
                            type="checkbox"
                            disabled={skipped}
                            checked={
                              index in suggestOverrides
                                ? suggestOverrides[index]
                                : batchSuggestions[index].confidence === "strong"
                            }
                            onChange={(event) =>
                              setSuggestOverrides((current) => ({ ...current, [index]: event.target.checked }))
                            }
                          />
                          <span>
                            Apply suggested link to{" "}
                            {(() => {
                              const inv = invoiceByIdPreview.get(String(batchSuggestions[index].suggestion.invoiceId));
                              return inv ? inv.cislo || inv.data?.popis || inv.id : batchSuggestions[index].suggestion.invoiceId;
                            })()}{" "}
                            ({batchSuggestions[index].confidence === "strong" ? "amount + VS match" : "amount-only match"})
                          </span>
                        </label>
                      ) : null}
                    </div>
                  );
                })}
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
                  <span>I confirm that rows without explicit currency in this statement are CZK amounts.</span>
                </label>
              ) : null}
            </div>
          ) : null}
        </div>
      </DialogContent>
      <DialogActions className="record-form__actions">
        <Button onClick={onClose} disabled={importing}>Cancel</Button>
        <Button
          variant="contained"
          disabled={!preview || rowsToImport.length === 0 || importing || (requiresCzkConfirmation && !confirmedCzk)}
          onClick={potvrdit}
        >
          {importing ? "Importing…" : `Import ${rowsToImport.length > 0 ? rowsToImport.length : ""}`}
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
    syncNow,
    online,
  } = useStore();
  const [paymentFilter, setPaymentFilter] = useState("All");
  const [invoiceFilter, setInvoiceFilter] = useState("All");
  /* Textove hledani ve fakturach: cislo, popis, klient. Pri desitkach faktur
     za rok nejrychlejsi cesta k jedne konkretni. */
  const [invoiceSearch, setInvoiceSearch] = useState("");
  /* Render cap: inline row ma ~145 JSX uzlu, pri stovkach faktur (2-3 roky dat)
     kazdy keypress ve filtru trval 84ms. Ukazeme prvnich N, zbytek na vyzadani. */
  const [invoiceShowAll, setInvoiceShowAll] = useState(false);
  const [fioBusy, setFioBusy] = useState(false);
  const [paymentForm, setPaymentForm] = useState(null);
  /* AI scan uctenky: hidden file input + busy stav. Skenuje se vzdy jako
     naklad - uctenka je vydaj, prijem se fakturuje. */
  const [scanning, setScanning] = useState(false);
  const scanInputRef = useRef(null);
  /* Komprimovana fotka posledniho scanu - po ulozeni platby se prilozi jako
     danovy dukaz. forPayment identity zarucuje, ze se prilozi jen k platbe
     z vlastniho scanu, ne k rucne zadane (uzivatel muze formular zavrit). */
  const scanPhotoRef = useRef(null);
  const [mileageForm, setMileageForm] = useState(null);
  const [invoiceForm, setInvoiceForm] = useState(null);
  /* Batch vyber faktur pro hromadne oznaceni zaplaceni: klient zaplati vic
     faktur jednou platbou (retainer + navic) a oznaceni jednu po jedne je
     zdrzovani. Vyber prezije rerender, resetuje se po batch akci. */
  const [vybraneFaktury, setVybraneFaktury] = useState(() => new Set());
  /* Dismiss eskalacniho banneru jen pro tuto session - automation je navrh,
     ne povinnost; pri dalsim nacteni Cash view se objevi znovu. */
  const [escalationDismissed, setEscalationDismissed] = useState(false);
  const [subscriptionForm, setSubscriptionForm] = useState(null);
  /* W17: dismissnute detekce recurring vydaju - uzivatel nechce navrh,
     pamatujeme trvale v localStorage, klic popis+castka. */
  const RECURRING_DISMISS_KEY = "papayai:recurringDismissed";
  const [recurringDismissed, setRecurringDismissed] = useState(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(RECURRING_DISMISS_KEY) || "[]"));
    } catch {
      return new Set();
    }
  });
  const [qrInvoice, setQrInvoice] = useState(null);
  /* R5#15 vlna 27: overflow menu pro sekundarni akce faktury. Jine reseni
     nez 7 tlacitek na radku - primarni zustanou videt, zbytek v "More". */
  const [otevreneAkcniMenu, setOtevreneAkcniMenu] = useState(null);
  const [csvOpen, setCsvOpen] = useState(false);
  const [statementOpen, setStatementOpen] = useState(false);
  const [csvImportUndoBatches, setCsvImportUndoBatches] = useState([]);
  const [reportOpen, setReportOpen] = useState(false);
  /* Kotvy dropdown menu v action baru: import a export skupiny. */
  const [importMenuAnchor, setImportMenuAnchor] = useState(null);
  const [exportMenuAnchor, setExportMenuAnchor] = useState(null);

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
  /* Aging nezaplacenych faktur pro overdue akce - Remind all button a KPI. */
  const fakturyAging = useMemo(
    () => invoiceAging(invoices, undefined, payments),
    [invoices, payments]
  );
  const activities = useMemo(() => seznam(data && data.activities).filter(jeZivy), [data]);
  /* Automation eskalace: faktury 14+/30+ dni overdue ktere potrebuji novy
     reminder - freelancer prokrastinuje vymahani, banner nabidne batch. */
  const pendingEscalationList = useMemo(
    () => pendingEscalations(invoices, activities, { today: localDate(), clients: seznam(data && data.clients) }),
    [invoices, activities, data]
  );
  const subscriptions = useMemo(() => seznam(data && data.subscriptions).filter(jeZivy), [data]);
  const jobs = useMemo(() => seznam(data && data.jobs), [data]);
  const clients = useMemo(() => seznam(data && data.clients), [data]);
  const contacts = useMemo(() => seznam(data && data.contacts).filter(jeZivy), [data]);
  const contracts = useMemo(() => seznam(data && data.contracts), [data]);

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
    /* String() normalizace obou stran - numericke/cizi id z importu by se
       strict === nikdy nespadlo (review live). */
    return payments.some(
      (p) =>
        (p.data && p.data.faktura != null && invoice.id != null &&
          String(p.data.faktura) === String(invoice.id)) ||
        (invoice.cislo &&
          (String((p.data && p.data.importReference) || "") === String(invoice.cislo) ||
            (p.cislo && String(p.cislo) === String(invoice.cislo))))
    );
  };

  const kpi = useMemo(() => {
    let balance = 0;
    let income = 0;
    let expense = 0;
    let unpriced = 0;
    for (const p of payments) {
      const converted = amountInCzk(p);
      if (converted === null) {
        unpriced += 1;
        continue;
      }
      const n = Math.abs(converted);
      const vydaj = jeVydaj(p);
      balance += vydaj ? -n : n;
      if (klicMesice(datum(p)) === mesic) {
        if (vydaj) expense += n;
        else income += n;
      }
    }
    return { balance, income, expense, unpriced };
  }, [payments, mesic]);

  /* Stress test: runway bez prijmu - balance / prumerny mesicni vydaj. */
  const stressTest = useMemo(
    () => cashFlowStressTest(payments, { balanceCzk: kpi.balance }),
    [payments, kpi.balance]
  );

  const denni = useMemo(() => denniPlatby(payments), [payments]);

  const serazenePlatby = useMemo(() => [...payments].sort(sestupne), [payments]);
  const viditelnePlatby = useMemo(() => {
    if (paymentFilter === "Income") return serazenePlatby.filter((p) => !jeVydaj(p));
    if (paymentFilter === "Expenses") return serazenePlatby.filter(jeVydaj);
    return serazenePlatby;
  }, [serazenePlatby, paymentFilter]);
  const PLATBY_RENDER_LIMIT = 100;
  const [paymentShowAll, setPaymentShowAll] = useState(false);
  const zobrazenaPlatby = paymentShowAll ? viditelnePlatby : viditelnePlatby.slice(0, PLATBY_RENDER_LIMIT);
  const skrytychPlateb = viditelnePlatby.length - zobrazenaPlatby.length;

  /* Expense deduplikace: stejny vydaj zadany dvakrat (rucne + CSV import)
     je problem v danove evidenci. Banner jen pro high/medium, low je sum. */
  const expenseDuplicatePairs = useMemo(
    () => expenseDuplicates(payments).filter((d) => d.confidence !== "low"),
    [payments]
  );

  const serazeneFaktury = useMemo(() => [...invoices].sort(sestupneFaktury), [invoices]);
  const viditelneFaktury = useMemo(() => {
    let zaklad = serazeneFaktury;
    if (invoiceFilter === "Unpaid") zaklad = zaklad.filter((f) => !jeZaplacenaFaktura(f));
    else if (invoiceFilter === "Paid") zaklad = zaklad.filter(jeZaplacenaFaktura);
    else if (invoiceFilter === "Overdue")
      zaklad = zaklad.filter((f) => {
        if (jeZaplacenaFaktura(f)) return false;
        const due = splatnost(f);
        return Boolean(due) && due < dnes;
      });
    const hledat = invoiceSearch.trim().toLowerCase();
    if (!hledat) return zaklad;
    return zaklad.filter((f) => {
      const cisloT = String(f.cislo || "").toLowerCase();
      const popisT = String((f.data && f.data.popis) || f.popis || "").toLowerCase();
      const klientT = jmenoKlienta(f.klient).toLowerCase();
      return cisloT.includes(hledat) || popisT.includes(hledat) || klientT.includes(hledat);
    });
  }, [serazeneFaktury, invoiceFilter, invoiceSearch, dnes, clients]);
  const FAKTURY_RENDER_LIMIT = 100;
  const zobrazenaFaktury = invoiceShowAll ? viditelneFaktury : viditelneFaktury.slice(0, FAKTURY_RENDER_LIMIT);
  const skrytychFaktur = viditelneFaktury.length - zobrazenaFaktury.length;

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
  /* Forecast splatek predplatneho: kolik burnu uteci v nasledujicich 30 dnech
     a jak vypada schedule - freelancer planuje cashflow dopredu. */
  const subsForecast = useMemo(() => recurringExpenseForecast(subscriptions), [subscriptions]);
  /* Kniha jizd: platby s data.mileage bucketem se agreguji per mesic
     pro danovou evidenci - OSVČ priklada knihu jizd k zaverece. Extrakce
     jizd je sdilena s CSV exportem pres mileageEntries, at se summary
     a export nikdy nerozmeini. */
  const mileageSummary = useMemo(() => mileageLogSummary(mileageEntries(payments)), [payments]);
  /* W17: detekce recurring vydaju z plateb, filtr dismissnutych navrhu.
     Klic identity navrhu: popis + zaokrouhlena castka. */
  const recurringKlic = (d) => d.description + "|" + Math.round(d.amount);
  const recurringNavrhy = useMemo(
    () => detectRecurringExpenses(payments, subscriptions).filter((d) => !recurringDismissed.has(recurringKlic(d))),
    [payments, subscriptions, recurringDismissed]
  );
  const dismissRecurring = (d) => {
    setRecurringDismissed((prev) => {
      const next = new Set(prev);
      next.add(recurringKlic(d));
      try {
        localStorage.setItem(RECURRING_DISMISS_KEY, JSON.stringify([...next]));
      } catch {
        /* localStorage plny/nedostupny - dismiss zustane jen ve state */
      }
      return next;
    });
  };
  /* Predvyplneny formular nove subscription z detekce: dalsi platba mesic
     po poslednim videnem vydaji. */
  const pridatZdetekce = (d) => {
    const base = d.lastSeen || dnes;
    const dt = new Date(base + "T00:00:00");
    if (d.frequency === "yearly") dt.setFullYear(dt.getFullYear() + 1);
    else dt.setMonth(dt.getMonth() + 1);
    const dalsi = dt.toISOString().slice(0, 10);
    const nazev = d.description.replace(/\b\w/g, (c) => c.toUpperCase());
    setSubscriptionForm({
      subscription: null,
      prefill: { nazev, castka: String(d.amount), mena: d.currency, cyklus: d.frequency, dalsi },
    });
  };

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

  /* Scan flow: foto -> edge fn -> prefill formularu. Uzivatel vidi vysledek
     ve formulari a muze ho opravit pred ulozenim - zadna slepa automatika,
     AI jen urychluje prepisovani. Pri low confidence upozornime na kontrolu. */
  const scanUctenku = async (file) => {
    if (!file) return;
    setScanning(true);
    try {
      const { extraction, blob } = await scanReceipt(getSupabase(), file);
      const prefill = extractionToPaymentPrefill(extraction);
      if (!prefill) {
        notify("The receipt could not be read - enter it manually.", "error");
        return;
      }
      scanPhotoRef.current = { blob, forPayment: prefill };
      setPaymentForm({ payment: prefill });
      if ((extraction.confidence || "medium") === "low") {
        notify("Receipt scanned with low confidence - double-check the amounts.", "info");
      } else {
        notify("Receipt scanned - check and save.", "success");
      }
    } catch (err) {
      notify((err && err.message) || "Receipt scan failed.", "error");
    } finally {
      setScanning(false);
      /* Stejny soubor jde vybrat znovu - reset inputu. */
      if (scanInputRef.current) scanInputRef.current.value = "";
    }
  };

  const ulozitPlatbu = (fields) => {
    let vytvorenaPlatba = null;
    if (paymentForm.payment) updateRecord("payments", paymentForm.payment.id, fields);
    else vytvorenaPlatba = addRecord("payments", fields);
    /* Scanovana uctenka se prilozi k nove platbe jako dukaz. Fire-and-forget:
       platba je ulozena bez ohledu na prilohu, chyba prilohy ji nesmi blokovat.
       Identity check pres forPayment - fotka patri jen sve vlastni platbe. */
    const scanPhoto = scanPhotoRef.current;
    scanPhotoRef.current = null;
    if (
      vytvorenaPlatba &&
      scanPhoto &&
      scanPhoto.blob &&
      paymentForm.payment &&
      paymentForm.payment === scanPhoto.forPayment
    ) {
      saveAttachment({
        entityType: "payment",
        entityId: vytvorenaPlatba.id,
        file: scanPhoto.blob,
        name: "receipt-scan.jpg",
      }).then((res) => {
        if (!res || res.ok !== true) {
          notify("Payment saved, but the receipt photo could not be attached.", "error");
        }
      });
    }
    setPaymentForm(null);
    /* D110 A6: vazba platba -> faktura uzavira loop. Kdyz soucet navazanych
       plateb pokryje castku faktury, oznaci se jako zaplacena. Zadne
       automaticke odznaceni pri odebrani vazby - zaplacenost je uzivatelsky
       fakt (stejne konzervativni jako oznacitZaplaceno). Meny: nominalni
       soucet v mene faktury jen pro CZK; FX parovani resi importni matcher. */
    const invId = fields && fields.data && fields.data.faktura;
    if (invId) {
      const invoice = invoices.find((f) => f && f.id === invId);
      const paymentRow = {
        id: paymentForm.payment ? paymentForm.payment.id : null,
        castka: fields.castka,
        data: fields.data,
      };
      if (invoice && shouldMarkInvoicePaid(invoice, payments, paymentRow)) {
        updateRecord("invoices", invId, { stav: "paid", zaplaceno: localDate() }, { silent: true });
        /* Vlna 43c: doplatek pres payment form musi posunout zakazku do Paid
           stejne jako rucni oznaceni - jinak zustane viset v delivery, kdyz
           klient zaplati bankou a uzivatel paruje platby rucne. */
        posunoutZakazkyDoPaid({ [String(invId)]: { stav: "paid", zaplaceno: localDate() } });
      }
    }
  };

  const smazatPlatbu = () => {
    removeRecord("payments", paymentForm.payment.id);
    setPaymentForm(null);
  };

  /* Mileage log: jizda se uklada jako expense payment s castkou
     kalkulovanou z km * sazba. Detaily knihy jizd (from/to/purpose/km/rate)
     jdou do data.mileage - paymentFields je nezna, takze se doplni rucne.
     Danova evidence pak cte summary pres mileageLogSummary. */
  const ulozitMileage = (draft) => {
    const fields = paymentFields(draft);
    fields.data.mileage = draft.mileage;
    addRecord("payments", fields);
    setMileageForm(null);
  };

  /* GAP5: CSV export knihy jizd pro ucetni - par. 24 ZDP vyzaduje evidenci
     jednotlivych jizd (datum, odkud, kam, ucel, km), ne jen mesicni soucty.
     Radky sdili extrakci se summary, takze export sedi na agregat v UI. */
  const exportovatKnihuJizd = () => {
    const rows = mileageLogRows(payments);
    if (rows.length === 0) {
      notify("No mileage trips to export.");
      return;
    }
    downloadText(
      toCSV(rows, MILEAGE_LOG_COLUMNS),
      "papayai-mileage-log-" + dnes + ".csv",
      "text/csv;charset=utf-8"
    );
    notify("Mileage log exported - " + rows.length + (rows.length === 1 ? " trip." : " trips."), "success");
  };

  /* GAP6: klik na duplicitu otevre PaymentForm s pozdeji datovanou platbou
     z paru - pravdepodobnejsi duplicitni zapis, ktery uzivatel po kontrole
     smaze nebo upravi. Praktictejsi nez zvyraznovani radku: dialog nabizi
     Delete primo a detail platby je videt cely. */
  const otevritDuplicitu = (dup) => {
    if (!dup) return;
    const a = dup.paymentA;
    const b = dup.paymentB;
    if (!a && !b) return;
    const da = a ? datum(a) : "";
    const db = b ? datum(b) : "";
    const pick = b && (!a || db >= da) ? b : a;
    setPaymentForm({ payment: pick });
  };

  const zaznamenatPlatbuZFaktury = (invoiceId, fields) => {
    /* Bez Math.abs: zaporna castka faktury (credit note z importu) by se
       tise obratila na prijmovou platbu. Zaporna ci nevalidni castka =
       zadna platba (review views low). */
    const castkaNum = Number(fields.castka);
    if (!Number.isFinite(castkaNum) || castkaNum <= 0) return;
    const popis = fields.cislo
      ? "Invoice " + fields.cislo + (fields.popis ? " - " + fields.popis : "")
      : fields.popis || "Invoice payment";
    const sourceData = fields.data || {};
    const paymentData = { faktura: invoiceId };
    if (sourceData.mena && sourceData.mena !== "CZK") {
      paymentData.mena = sourceData.mena;
      paymentData.kurzDatum = sourceData.kurzDatum;
      paymentData.kurzProDatum = sourceData.kurzProDatum;
      paymentData.kurzCzk = sourceData.kurzCzk;
      paymentData.castkaCzk = sourceData.castkaCzk;
    }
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
        paymentData
      )
    );
  };

  /* D110 A1: recurring fronta z retainer smluv. Potvrzovaci flow - uzivatel
     vidi due periody a explicitne vytvori fakturu jednim kliknutim; nic se
     negeneruje automaticky. Po vytvoreni se smlouve zapise posledniFakturace
     (perioda), cimz se polozka z fronty odstrani - idempotence pres data. */
  const dnesniDatum = localDate();
  const recurringQueue = useMemo(
    () => recurringInvoiceQueue(contracts, dnesniDatum),
    [contracts, dnesniDatum]
  );
  const recurringInFlight = useRef(new Set());
  /* Auto-issue: smlouvy s opt-in autoIssue se fakturuji bez klikani pri
     nacteni Cash view. Jednou za session (ref guard) - opakovane behy by
     pri pomale synci generovaly zatiz; polozky se stejne odstrani pres
     posledniFakturace, kdyz se data dozprsou. Bez potvrzovani - autoIssue
     je explicitni souhlas na smlouve. */
  const autoIssueRan = useRef(false);
  useEffect(() => {
    if (!scopeLoaded || autoIssueRan.current) return;
    autoIssueRan.current = true;
    const queue = recurringInvoiceQueue(contracts, localDate());
    if (queue.length === 0) return;
    const today = localDate();
    let cancelled = false;
    (async () => {
      const startCislo = await resolveNextInvoiceNumber(invoices, { fetchServer: fetchServerCislo });
      if (cancelled) return;
      const { payloads } = autoIssueDueInvoices(queue, contracts, {
        today,
        startCislo,
        invoices,
      });
      let vytvoreno = 0;
      for (const row of payloads) {
        const payload = row.payload;
        if (Boolean((readCompanyProfile(undefined, userId) || {}).vatPayer)) {
          payload.data = { ...(payload.data || {}), dphSazba: 21 };
        }
        /* Klient smlouvy muze byt jmeno nebo id - stejne resolvi jako rucni batch. */
        if (payload.klient) {
          const byId = clients.find((c) => c && c.id === payload.klient);
          if (!byId) {
            const needle = String(payload.klient).trim().toLowerCase();
            const byName = clients.find(
              (c) => String(c.jmeno || c.name || "").trim().toLowerCase() === needle
            );
            if (byName) payload.klient = byName.id;
          }
        }
        const created = addRecord("invoices", payload);
        if (!created || !created.id) continue;
        const contract = contracts.find((c) => c && c.id === row.contractId);
        if (contract) {
          updateRecord("contracts", row.contractId, {
            data: { ...(contract.data || {}), posledniFakturace: row.payload.data.recurringPeriod },
          });
        }
        vytvoreno += 1;
      }
      if (!cancelled && vytvoreno > 0) {
        notify("Auto-issued " + vytvoreno + " recurring invoice" + (vytvoreno === 1 ? "" : "s") + ".", "success");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [scopeLoaded]);

  /* Serverove cislovani faktur - injektovane pro resolvery. Offline nebo
     guest rezim vraci undefined a resolver spadne na lokalni scan. */
  const fetchServerCislo = userId
    ? async () => {
        const sb = getSupabase();
        if (!sb) return null;
        const { data: rpcData, error } = await sb.rpc("dalsi_cislo_faktury");
        if (error) return null;
        return typeof rpcData === "string" ? rpcData : null;
      }
    : undefined;

  const vytvorRecurringFakturu = async (item) => {
    if (!item || !item.contractId) return;
    const key = item.contractId + ":" + item.period;
    if (recurringInFlight.current.has(key)) return;
    recurringInFlight.current.add(key);
    try {
      const sb = userId ? getSupabase() : null;
      const fetchServer = sb
        ? async () => {
            const { data: rpcData, error } = await sb.rpc("dalsi_cislo_faktury");
            if (error) return null;
            return typeof rpcData === "string" ? rpcData : null;
          }
        : undefined;
      const cislo = await resolveNextInvoiceNumber(invoices, { fetchServer });
      const payload = buildRecurringInvoice(item, { cislo, today: dnesniDatum });
      /* Platce DPH: retainer faktura dostava vychozi sazbu 21 % stejne jako
         casova - zpetne editovatelne ve formulari. */
      if (payload && Boolean((readCompanyProfile(undefined, userId) || {}).vatPayer)) {
        payload.data = { ...(payload.data || {}), dphSazba: 21 };
      }
      if (!payload) return;
      /* Klient smlouvy muze byt jmeno nebo id - stejne resolvi jako konverze. */
      if (payload.klient) {
        const byId = clients.find((c) => c && c.id === payload.klient);
        if (!byId) {
          const needle = String(payload.klient).trim().toLowerCase();
          const byName = clients.find(
            (c) => String(c.jmeno || c.name || "").trim().toLowerCase() === needle
          );
          if (byName) payload.klient = byName.id;
        }
      }
      const created = addRecord("invoices", payload);
      if (!created || !created.id) {
        notify("Recurring invoice could not be created.", "error");
        return;
      }
      const contract = contracts.find((c) => c && c.id === item.contractId);
      if (contract) {
        updateRecord("contracts", item.contractId, {
          data: { ...(contract.data || {}), posledniFakturace: item.period },
        });
      }
      notify("Invoice " + cislo + " created for " + item.period + ".", "success");
    } finally {
      recurringInFlight.current.delete(key);
    }
  };

  /* Issue all: mesicni batch pro vsechny splatne retainer faktury najednou,
     vzdy s explicitnim potvrzenim - generovani neni tichy side effect.
     Cislovani: serverovou radu (prihlaseny uzivatel) resolvujeme jednou
     a processRecurringQueue ji inkrementuje lokalne v ramci davky; offline/
     guest rezim fallbackne na scan existujicich faktur. Klient bez zaznamu
     je jen warning - fakturu vystavime i tak, doplnit udaje jde zpetne. */
  const vytvoritVsechnyRecurring = async () => {
    if (recurringQueue.length === 0) return;
    if (!window.confirm("Issue " + recurringQueue.length + " recurring invoice" + (recurringQueue.length === 1 ? "" : "s") + " from retainer contracts now?")) return;
    const unresolvable = recurringQueue.filter((item) => {
      if (!item.klient) return true;
      if (clients.find((c) => c && c.id === item.klient)) return false;
      const needle = String(item.klient).trim().toLowerCase();
      return !clients.find((c) => String(c.jmeno || c.name || "").trim().toLowerCase() === needle);
    });
    if (unresolvable.length > 0) {
      notify(unresolvable.length + " invoice(s) have no matching client record - check client details afterwards.", "error");
    }
    const startCislo = await resolveNextInvoiceNumber(invoices, { fetchServer: fetchServerCislo });
    const prepared = processRecurringQueue(recurringQueue, contracts, {
      today: dnesniDatum,
      startCislo,
      invoices,
    });
    let vytvoreno = 0;
    for (const row of prepared) {
      const key = row.contractId + ":" + row.payload.data.recurringPeriod;
      if (recurringInFlight.current.has(key)) continue;
      recurringInFlight.current.add(key);
      try {
        const payload = row.payload;
        /* Platce DPH: retainer faktura dostava vychozi sazbu 21 % stejne jako
           casova - zpetne editovatelne ve formulari. */
        if (Boolean((readCompanyProfile(undefined, userId) || {}).vatPayer)) {
          payload.data = { ...(payload.data || {}), dphSazba: 21 };
        }
        /* Klient smlouvy muze byt jmeno nebo id - stejne resolvi jako konverze. */
        if (payload.klient) {
          const byId = clients.find((c) => c && c.id === payload.klient);
          if (!byId) {
            const needle = String(payload.klient).trim().toLowerCase();
            const byName = clients.find(
              (c) => String(c.jmeno || c.name || "").trim().toLowerCase() === needle
            );
            if (byName) payload.klient = byName.id;
          }
        }
        const created = addRecord("invoices", payload);
        if (!created || !created.id) continue;
        const contract = contracts.find((c) => c && c.id === row.contractId);
        if (contract) {
          updateRecord("contracts", row.contractId, {
            data: { ...(contract.data || {}), posledniFakturace: row.payload.data.recurringPeriod },
          });
        }
        vytvoreno += 1;
      } finally {
        recurringInFlight.current.delete(key);
      }
    }
    notify(
      vytvoreno > 0
        ? vytvoreno + " retainer invoice" + (vytvoreno === 1 ? "" : "s") + " issued."
        : "Nothing issued - recurring invoices may already exist.",
      vytvoreno > 0 ? "success" : "error"
    );
  };

  /* D111: verejny share link na fakturu. Nejprve zkusi existujici aktivni
     share (RLS select povoluje je_nas), jinak vytvori novy se snapshotem
     firemniho profilu. Offline/neprihlaseny uzivatel dostane null a mailto
     se slozí bez linku - odeslani nikdy neblokujeme siti. */
  const resolveShareLink = async (invoice, profile) => {
    const sb = userId ? getSupabase() : null;
    if (!sb || !invoice || !invoice.id) return null;
    try {
      const existing = await sb
        .from("invoice_shares")
        .select("id, token, created_at, expires_at, revoked_at")
        .eq("faktura", invoice.id)
        .is("revoked_at", null)
        .order("created_at", { ascending: false })
        .limit(5);
      if (!existing.error) {
        const active = pickActiveShare(existing.data, new Date());
        if (active) return buildShareLink(active.token);
      }
      const snapshot = buildShareSnapshot(profile || {});
      const created = await sb.rpc("invoice_create_share", {
        invoice_id: invoice.id,
        share_snapshot: snapshot,
      });
      if (created.error || !created.data || !created.data.token) return null;
      return buildShareLink(created.data.token);
    } catch {
      return null;
    }
  };

  /* D110 B5: upominka overdue faktury. Otevře mailto sablonu v mail klientu
     (zadna automatika - uzivatel posila sam) a zapise aktivitu typu Email do
     CRM timeline. Loop faktura -> aging -> akce je uzavreny. */
  const pripomenoutFakturu = async (invoice) => {
    if (!invoice) return;
    const client = invoice.klient ? clients.find((c) => c && c.id === invoice.klient) : null;
    const email = client ? resolveClientEmail(client, contacts) : null;
    if (!email) {
      notify("Client has no email in contact details.", "error");
      return;
    }
    const profile = readCompanyProfile(undefined, userId);
    const issuerName = profile && (profile.ownerName || profile.companyName);
    const shareLink = await resolveShareLink(invoice, profile);
    /* Eskalacni serie: level z historie reminder aktivit (1 gentle, 2 firm
       po 14+ dnech, 3 final po 30+ dnech nebo 2 odeslanych). Toast ukazuje
       cislo upominky a ton, at uzivatel vi co posila. */
    const esc = reminderEscalationLevel(invoice, activities, { today: dnes });
    const href = escalatedReminderMailto(invoice, {
      clientEmail: email,
      clientName: client ? client.jmeno || client.name : "",
      issuerName,
      today: dnes,
      level: esc.level,
      shareLink,
    });
    if (!href) {
      notify("Reminder could not be prepared.", "error");
      return;
    }
    const fields = activityFields(
      buildReminderActivity(invoice, { clientId: client && client.id, today: new Date() }),
      new Date()
    );
    if (fields) addRecord("activities", fields);
    const tone = esc.level === 3 ? "final" : esc.level === 2 ? "firm" : "gentle";
    notify("Reminder #" + (esc.remindersSent + 1) + " prepared (" + tone + ").", "success");
    window.open(href, "_self");
  };

  /* Digest upominky per klient: jeden email se vsemi overdue fakturami misto
     N mailto oken. Klient dostane prehled s celkovou castkou - profesnejsi
     a vyssi sance na zaplaceni. Otevira mailto postupne za sebou. */
  const upozornitVsechnyOverdue = async () => {
    const groups = groupOverdueByClient(invoices, dnes).filter((g) => g.klient);
    if (!groups.length) {
      notify("No overdue invoices with linked clients.", "error");
      return;
    }
    const profile = readCompanyProfile(undefined, userId);
    const issuerName = profile && (profile.ownerName || profile.companyName);
    let sent = 0;
    let skipped = 0;
    for (const group of groups) {
      const client = clients.find((c) => c && c.id === group.klient);
      const email = client ? resolveClientEmail(client, contacts) : null;
      if (!email) {
        skipped += group.invoices.length;
        continue;
      }
      const mail = buildDigestEmail(
        { ...group, clientName: client.jmeno || client.name, issuerName },
        dnes
      );
      if (!mail) continue;
      const href =
        "mailto:" + encodeURIComponent(email) +
        "?subject=" + encodeURIComponent(mail.subject) +
        "&body=" + encodeURIComponent(mail.body);
      for (const inv of group.invoices) {
        const fields = activityFields(
          buildReminderActivity(inv, { clientId: client.id, today: new Date() }),
          new Date()
        );
        if (fields) addRecord("activities", fields);
      }
      sent += group.invoices.length;
      window.open(href, "_blank");
      /* mailto okna se otviraji postupne - browser blokuje burst, proto mala pauza */
      await new Promise((r) => setTimeout(r, 400));
    }
    notify(
      "Reminders prepared for " + sent + " invoice" + (sent === 1 ? "" : "s") +
        (skipped ? " (" + skipped + " skipped - no email)" : "") + ".",
      sent ? "success" : "error"
    );
  };

  /* Batch draft eskalovanych upominek z automation banneru: postupne otevre
     mailto okna (se zpozdenim, browser blokuje burst) a zaloguje reminder
     aktivity do CRM timeline - tim se eskalacni cooldown automaticky
     resetuje a banner po odeslani zhasne. */
  const pripravitEskalace = async () => {
    if (!pendingEscalationList.length) return;
    const profile = readCompanyProfile(undefined, userId);
    const issuerName = profile && (profile.ownerName || profile.companyName);
    let sent = 0;
    let skipped = 0;
    for (const item of pendingEscalationList) {
      const client = item.clientId ? clients.find((c) => c && c.id === item.clientId) : null;
      const email = client ? resolveClientEmail(client, contacts) : null;
      if (!email) {
        skipped += 1;
        continue;
      }
      const href = escalatedReminderMailto(item.invoice, {
        clientEmail: email,
        clientName: client ? client.jmeno || client.name : "",
        issuerName,
        today: dnes,
        level: item.level,
      });
      if (!href) {
        skipped += 1;
        continue;
      }
      const fields = activityFields(
        buildReminderActivity(item.invoice, { clientId: client && client.id, today: new Date() }),
        new Date()
      );
      if (fields) addRecord("activities", fields);
      sent += 1;
      window.open(href, "_blank");
      /* mailto okna se otviraji postupne - browser blokuje burst, proto mala pauza */
      await new Promise((r) => setTimeout(r, 400));
    }
    setEscalationDismissed(true);
    notify(
      "Escalation reminders prepared for " + sent + " invoice" + (sent === 1 ? "" : "s") +
        (skipped ? " (" + skipped + " skipped - no email)" : "") + ".",
      sent ? "success" : "error"
    );
  };

  /* D110 A3b: odeslani faktury klientovi - mailto sablona (subject/body s
     cislem, castkou, splatnosti a VS) a zapis aktivity typu Email do CRM
     timeline, stejny pattern jako pripomenoutFakturu. PDF prilohu uzivatel
     pripoji z mail klienta (mailto prilohy nepodporuje). */
  const odeslatFakturu = async (invoice) => {
    if (!invoice) return;
    const client = invoice.klient ? clients.find((c) => c && c.id === invoice.klient) : null;
    const email = client ? resolveClientEmail(client, contacts) : null;
    if (!email) {
      notify("Client has no email in contact details.", "error");
      return;
    }
    const profile = readCompanyProfile(undefined, userId);
    const issuerName = profile && (profile.ownerName || profile.companyName);
    const shareLink = await resolveShareLink(invoice, profile);
    const href = sendInvoiceMailto(invoice, {
      clientEmail: email,
      clientName: client ? client.jmeno || client.name : "",
      issuerName,
      iban: profile && profile.iban,
      shareLink,
    });
    if (!href) {
      notify("Invoice e-mail could not be prepared.", "error");
      return;
    }
    const fields = activityFields(
      buildSendInvoiceActivity(invoice, { clientId: client && client.id, today: new Date() }),
      new Date()
    );
    if (fields) addRecord("activities", fields);
    window.open(href, "_self");
  };

  /* D110 B4: ISDOC export jedne faktury. Nevalidni vstupy (bez cisla/data/
     firemniho profilu) hlasi chybu misto ticheho vadneho XML. */
  /* Dobropis: zaporna kopie faktury s DOB cislem. Klient vrati penize nebo
     se scope snizi - audit trail zustava, original se nemaze. */
  const vytvoritDobropis = async (invoice) => {
    if (!invoice || !invoice.id) return;
    const nazev = popisFaktury(invoice);
    const ok = typeof window !== "undefined" && typeof window.confirm === "function"
      ? window.confirm("Create a credit note for " + nazev + "? A negative copy will be issued with a DOB number.")
      : true;
    if (!ok) return;
    const sb = userId ? getSupabase() : null;
    const fetchServer = sb
      ? async () => {
          const { data: rpcData, error } = await sb.rpc("dalsi_cislo_faktury_dobropisu");
          if (error) return null;
          return typeof rpcData === "string" ? rpcData : null;
        }
      : undefined;
    const cislo = await resolveNextInvoiceNumber(invoices, { credit: true, fetchServer });
    const payload = buildCreditNote(invoice, {
      cislo,
      today: localDate(),
      reason: "Credit note issued from Cash view",
    });
    if (!payload) {
      notify("Credit note could not be created for this invoice.", "error");
      return;
    }
    const created = addRecord("invoices", payload);
    if (!created || !created.id) {
      notify("Credit note could not be created.", "error");
      return;
    }
    notify("Credit note " + cislo + " created.", "success");
  };
  /* Partial credit note: dobropis jen casti faktury - realita je sleva
     po dokonceni nebo reklamace jedne polozky. Bez nej aging a revenue
     ukazuji castku, kterou klient legitimne nezaplati. Plna castka patri
     do full-credit workflow (vytvoritDobropis). */
  const vytvoritPartialCredit = async (invoice) => {
    if (!invoice || !invoice.id) return;
    const nazev = popisFaktury(invoice);
    const max = Math.abs(castka(invoice));
    const input = typeof window !== "undefined" && typeof window.prompt === "function"
      ? window.prompt("Credit amount for " + nazev + " (less than " + max + "):", "")
      : null;
    if (input === null || input === false) return;
    const amount = Number(String(input).replace(/\s/g, "").replace(",", "."));
    if (!Number.isFinite(amount) || amount <= 0 || amount >= max) {
      notify("Amount must be greater than 0 and less than the invoice total. Use credit note for a full credit.", "error");
      return;
    }
    const sb = userId ? getSupabase() : null;
    const fetchServer = sb
      ? async () => {
          const { data: rpcData, error } = await sb.rpc("dalsi_cislo_faktury_dobropisu");
          if (error) return null;
          return typeof rpcData === "string" ? rpcData : null;
        }
      : undefined;
    const cislo = await resolveNextInvoiceNumber(invoices, { credit: true, fetchServer });
    const payload = partialCreditNote(invoice, amount, {
      cislo,
      today: localDate(),
      reason: "Partial credit issued from Cash view",
    });
    if (!payload) {
      notify("Partial credit could not be created for this invoice.", "error");
      return;
    }
    const created = addRecord("invoices", payload);
    if (!created || !created.id) {
      notify("Partial credit could not be created.", "error");
      return;
    }
    notify("Partial credit " + cislo + " created.", "success");
  };


  /* Vlna13: pred exportem validace povinnych poli (ICO dodavatele, DUZP,
     datumy). Chyby nevyzaduji stop - uzivatel muze export potvrdit, ale vi,
     ze ucetni system doklad pravdepodobne odmitne. */
  const exportovatIsdoc = (invoice) => {
    if (!invoice) return;
    const profile = readCompanyProfile(undefined, userId);
    const client = invoice.klient ? clients.find((c) => c && c.id === invoice.klient) : null;
    const check = validateInvoiceForIsdoc(invoice, profile || {}, client);
    if (!check.valid) {
      const detail = check.errors.slice(0, 3).join("; ");
      const ok = typeof window !== "undefined" && typeof window.confirm === "function"
        ? window.confirm("Invoice " + (invoice.cislo || "") + " has errors (" + detail + (check.errors.length > 3 ? "; ..." : "") + "). Export anyway?")
        : true;
      if (!ok) return;
    } else if (check.warnings.length > 0) {
      notify("ISDOC warnings for " + invoice.cislo + ": " + check.warnings[0], "info");
    }
    const buyer = client
      ? {
          name: client.jmeno || client.name || "",
          ico: client.data && client.data.ico,
          dic: client.data && client.data.dic,
          address: client.mesto || "",
        }
      : null;
    const result = buildIsdocInvoice(invoice, profile || {}, buyer);
    if (!result.ok) {
      notify(result.error, "error");
      return;
    }
    const filename = "isdoc-" + String(invoice.cislo || "faktura").replace(/[^0-9A-Za-z]+/g, "-") + ".xml";
    downloadText(result.xml, filename, "application/xml;charset=utf-8");
    notify("ISDOC exported for " + invoice.cislo + ".", "success");
  };

  /* Duplicate: otevre formular predvyplneny kopii faktury. Cislo se necha
     prazdne (prideli se ze sekvence pri ulozeni), datumy se resetuji na
     dnesek, stav na unpaid - uzivatel reviewne a upravi pred ulozenim.
     Mensi riziko nez blind duplicate: splatnost i castka jdou review. */
  const duplikovatFakturu = () => {
    const zdroj = invoiceForm && invoiceForm.invoice;
    if (!zdroj) return;
    const kopie = {
      ...zdroj,
      id: null,
      cislo: "",
      vystaveno: localDate(),
      splatnost: "",
      zaplaceno: "",
      stav: "unpaid",
    };
    setInvoiceForm({ invoice: kopie, duplicate: true });
  };

  /* D110 A4: nove fakture bez cisla se prideli cislo ze serverove sekvence
     (RPC dalsi_cislo_faktury). Offline / host bez prihlaseni -> lokalni
     scan max+1 jako provizorium. Edit existujici faktury cislo nemeni.
     Form se zavre okamzite - dvojklik nemuze vytvorit duplicitu. */
  const ulozitFakturu = async (fields, vytvoritPlatbu) => {
    const formContext = invoiceForm;
    setInvoiceForm(null);
    let finalFields = fields;
    /* Duplicate kontext: formular byl predvyplneny kopii, ale jde o novou
       fakturu - cislo se prideli ze sekvence, vazba na puvodni zanika. */
    const isCreate = !formContext || !formContext.invoice || formContext.duplicate;
    if (isCreate) {
      if (!fields.cislo || String(fields.cislo).trim() === "") {
        const sb = userId ? getSupabase() : null;
        const fetchServer = sb
          ? async () => {
              const { data: rpcData, error } = await sb.rpc("dalsi_cislo_faktury");
              if (error) return null;
              return typeof rpcData === "string" ? rpcData : null;
            }
          : undefined;
        const cislo = await resolveNextInvoiceNumber(invoices, { fetchServer });
        finalFields = { ...fields, cislo };
      }
    }
    let cilId = formContext && formContext.invoice && formContext.invoice.id;
    if (!isCreate) {
      updateRecord("invoices", formContext.invoice.id, finalFields);
    } else {
      /* Dedukce zaplacene zalohy: nova finalni faktura pro zakazku se zaplacenou
         zalohou se automaticky snizi - klient by jinak zaplatil zalohu dvakrat.
         ZAL sama (deposit priznak) se dedukci neprovadi. */
      let finalPayload = finalFields;
      if (finalFields.zakazka && !(finalFields.data && finalFields.data.deposit)) {
        const job = (data && data.jobs ? data.jobs : []).find((j) => j && j.id === finalFields.zakazka);
        if (job) {
          finalPayload = applyDepositDeduction(finalFields, job, invoices);
        }
      }
      const created = addRecord("invoices", finalPayload);
      cilId = created && created.id;
    }
    if (vytvoritPlatbu) {
      zaznamenatPlatbuZFaktury(cilId, finalFields);
    }
  };

  const smazatFakturu = () => {
    removeRecord("invoices", invoiceForm.invoice.id);
    setInvoiceForm(null);
  };

  /* Dvojklik behem jednoho render cyklu by vytvoril duplicitni platby:
     maPropojenouPlatbu cte store snapshot, ktery prvni zapis jeste nevi.
     Pending ref blokujeme az do dalsiho renderu (review views medium). */
  const paidInFlight = useRef(new Set());
  /* Guard se cisti az po renderu, ve kterem store uz prvni zapis zna -
     nechat ho naplneny naporad by zablokovalo opakovane oznaceni po
     zruseni zaplacenosti (review views medium). */
  /* Click mimo overflow menu ho zavre - jinak by zustalo viset pri kliku jinam. */
  useEffect(() => {
    if (!otevreneAkcniMenu) return undefined;
    const zavri = (event) => {
      if (!(event.target instanceof Element) || !event.target.closest(".invoice-actions-overflow")) {
        setOtevreneAkcniMenu(null);
      }
    };
    document.addEventListener("click", zavri);
    return () => document.removeEventListener("click", zavri);
  }, [otevreneAkcniMenu]);

  useEffect(() => {
    paidInFlight.current.clear();
  }, [payments, invoices]);
  /* Auto-advance zakazky do faze Paid po uhrazeni faktur: kdyz jsou vsechny
     faktury zakazky zaplacene, zakazka v kanbanu prejde do Paid, jinak by
     visela v In delivery a data by si protirecila. Store snapshot invoices
     je z predchoziho renderu, proto patches {id: {stav, zaplaceno}} aplikujeme
     na snapshot pred vyhodnocenim. */
  const posunoutZakazkyDoPaid = (patches) => {
    if (!patches || Object.keys(patches).length === 0) return 0;
    const patched = invoices.map((inv) => {
      const patch = inv && patches[String(inv.id)];
      return patch ? { ...inv, ...patch } : inv;
    });
    let posunuto = 0;
    for (const job of jobs) {
      if (!job || !job.id) continue;
      const patch = jobAutoAdvancePatch(job, patched);
      if (patch) {
        updateRecord("jobs", job.id, patch);
        posunuto += 1;
      }
    }
    if (posunuto > 0) {
      notify(
        posunuto === 1 ? "Job moved to Paid." : posunuto + " jobs moved to Paid.",
        "success"
      );
    }
    return posunuto;
  };
  const oznacitZaplaceno = (invoice) => {
    if (!invoice || paidInFlight.current.has(String(invoice.id))) return;
    paidInFlight.current.add(String(invoice.id));
    const dnesni = localDate();
    updateRecord("invoices", invoice.id, { stav: "paid", zaplaceno: dnesni });
    /* Faktura se zapornou castkou (credit note z importu) nesmi vytvorit
       prijmovou platbu v absolutni hodnote - to by castku zdanlive obratilo
       na prijem (review views low). Zaplatbu zapisujeme jen pro kladne castky. */
    if (!maPropojenouPlatbu(invoice) && castka(invoice) > 0) {
      zaznamenatPlatbuZFaktury(invoice.id, {
        cislo: invoice.cislo || "",
        popis: (invoice.data && invoice.data.popis) || invoice.popis || "",
        castka: castka(invoice),
        zaplaceno: dnesni,
        zakazka: invoice.zakazka || "",
      });
    }
    posunoutZakazkyDoPaid({ [String(invoice.id)]: { stav: "paid", zaplaceno: dnesni } });
    /* QA copy fix: primarni feedback musi mluvit o entite, nad kterou
       uzivatel akci provedl - faktura, ne zakazka. Toast store ma jeden
       slot a posledni notify v ticku vyhraje, takze invoice copy prebije
       pripadny "Job moved to Paid." z auto-advance (job toast zustava
       jedinym feedbackem ve flow ulozitPlatbu, kde je na miste). */
    notify(
      "Invoice" + (invoice.cislo ? " " + invoice.cislo : "") + " marked paid.",
      "success"
    );
  };

  /* Hromadne oznaceni zaplacenych: projde vybrane faktury a pouzije
     stejny jednotlivy flow (paidInFlight guard + platba z faktury).
     Faktury bez id nebo uz zaplacene se preskakuji - checkboxy je ani
     nenabizi, ale obstara data z importu klidne projdou. */
  const oznacitVybraneZaplaceno = () => {
    const dnesni = localDate();
    let oznaceno = 0;
    const patches = {};
    for (const f of invoices) {
      if (!f || !f.id || !vybraneFaktury.has(String(f.id))) continue;
      if (jeZaplacenaFaktura(f)) continue;
      if (paidInFlight.current.has(String(f.id))) continue;
      paidInFlight.current.add(String(f.id));
      updateRecord("invoices", f.id, { stav: "paid", zaplaceno: dnesni });
      if (!maPropojenouPlatbu(f) && castka(f) > 0) {
        zaznamenatPlatbuZFaktury(f.id, {
          cislo: f.cislo || "",
          popis: (f.data && f.data.popis) || f.popis || "",
          castka: castka(f),
          zaplaceno: dnesni,
          zakazka: f.zakazka || "",
        });
      }
      oznaceno += 1;
      patches[String(f.id)] = { stav: "paid", zaplaceno: dnesni };
    }
    setVybraneFaktury(new Set());
    posunoutZakazkyDoPaid(patches);
    notify(
      oznaceno > 0
        ? oznaceno + (oznaceno === 1 ? " invoice" : " invoices") + " marked paid."
        : "Nothing to mark - selection was empty or already paid.",
      oznaceno > 0 ? "success" : "error"
    );
  };

  const preplnoutVyberFaktury = (id) => {
    setVybraneFaktury((prev) => {
      const next = new Set(prev);
      const klic = String(id);
      if (next.has(klic)) next.delete(klic);
      else next.add(klic);
      return next;
    });
  };

  /* D110 B3: export pro ucetni - faktury a platby aktualniho roku do dvou
     CSV se sloupci v CZK (FX pres zamceny kurz). Jeden klik, dva soubory. */
  const exportovatProUcetni = () => {
    const rok = dnes.slice(0, 4);
    const invRows = accountantInvoiceRows(invoices, rok, { clientName: (id) => (id ? jmenoKlienta(id) : "") });
    const payRows = accountantPaymentRows(payments, rok, { jobName: (id) => (id ? jmenoZakazky(id) : "") });
    if (invRows.length === 0 && payRows.length === 0) {
      notify("Nothing to export for " + rok + ".");
      return;
    }
    if (invRows.length > 0) {
      downloadText(toCSV(invRows, ACCOUNTANT_INVOICE_COLUMNS), "papayai-invoices-" + rok + ".csv", "text/csv;charset=utf-8");
    }
    if (payRows.length > 0) {
      downloadText(toCSV(payRows, ACCOUNTANT_PAYMENT_COLUMNS), "papayai-payments-" + rok + ".csv", "text/csv;charset=utf-8");
    }
    notify("Accountant export for " + rok + " downloaded.", "success");
  };

  /* Stazeni binarniho souboru (ZIP) - stejny pattern jako downloadText,
     jen Blob dostane Uint8Array. Lokalni kopie, protoze export.js je mimo
     scope tohoto ukolu. */
  const downloadBinary = (bytes, filename, mime) => {
    try {
      const blob = new Blob([bytes], { type: mime || "application/octet-stream" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      requestAnimationFrame(() => {
        anchor.remove();
        URL.revokeObjectURL(url);
      });
    } catch {
      // Stazeni je volitelna akce, selhani nerusi aplikaci.
    }
  };

  /* D110 B5: batch ISDOC export - vsechny faktury aktualniho roku v jednom
     ZIPu. Nevalidni faktury se nevynecheji mlcky: toast hlasi pocet a duvody.
     Rok bez faktur nebo samotne nevalidni faktury = zadny zip. */
  const exportovatIsdocZip = () => {
    const rok = dnes.slice(0, 4);
    const profile = readCompanyProfile(undefined, userId) || {};
    const clientById = (id) => {
      const client = clients.find((c) => c && c.id === id);
      if (!client) return null;
      return {
        name: client.jmeno || client.name || "",
        ico: client.data && client.data.ico,
        dic: client.data && client.data.dic,
        address: client.mesto || "",
      };
    };
    /* Vlna13: pred-exportni validace povinnych poli pres celou davku roku.
       Faktury s chybami (ICO/DUZP/datumy) uzivatel muze potvrdit nebo zrusit;
       warnings samotne jen informativni toast. */
    const rokInvoices = (Array.isArray(invoices) ? invoices : []).filter((inv) => inv && String(inv.vystaveno || "").slice(0, 4) === rok);
    const check = validateInvoicesForIsdoc(rokInvoices, profile, clients);
    if (check.invalidCount > 0) {
      const ok = typeof window !== "undefined" && typeof window.confirm === "function"
        ? window.confirm(check.invalidCount + " invoice" + (check.invalidCount === 1 ? "" : "s") + " have errors (missing ICO/dates). Export anyway?")
        : true;
      if (!ok) return;
    } else if (check.warningCount > 0) {
      notify("ISDOC validation: " + check.warningCount + " warning" + (check.warningCount === 1 ? "" : "s") + " (missing description/VAT rate).", "info");
    }
    const batch = isdocBatchRows(invoices, rok, { profile, clientById });
    if (batch.total === 0) {
      notify("No invoices issued in " + rok + " - nothing to export.");
      return;
    }
    if (batch.entries.length === 0) {
      const reasons = batch.errors.map((e) => e.filename.replace(/^isdoc-|\.xml$/g, "") + ": " + e.error).slice(0, 3).join("; ");
      notify("No valid invoices for ISDOC export (" + batch.errors.length + " skipped). " + reasons, "error");
      return;
    }
    downloadBinary(buildZip(batch.entries), "isdoc-export-" + rok + ".zip", "application/zip");
    let message = "ISDOC ZIP for " + rok + ": " + batch.entries.length + " invoice" + (batch.entries.length === 1 ? "" : "s") + " exported";
    if (check.invalidCount > 0) {
      message += " (" + check.validCount + " fully valid, " + check.invalidCount + " with errors)";
    }
    if (batch.errors.length > 0) {
      const reasons = batch.errors.map((e) => String(e.invoice.cislo || e.invoice.id) + ": " + e.error).slice(0, 3).join("; ");
      message += ", " + batch.errors.length + " skipped (" + reasons + (batch.errors.length > 3 ? "; ..." : "") + ")";
    }
    notify(message + ".", batch.errors.length > 0 ? "warning" : "success");
  };

  /* B1 Fio banka: manualni trigger server-side importu. Import bezi async
     na serveru (edge fn), takze nikdy netvrdit, ze je hotovo - jen naplanovat
     tichy sync, po kterem se nove platby dotahnou do lokalniho store. */
  const syncovatFio = async () => {
    if (fioBusy || !userId) return;
    setFioBusy(true);
    try {
      await fioImportNow(getSupabase());
      notify(
        "Fio import is running on the server - new payments will appear after sync.",
        "success"
      );
      setTimeout(() => {
        syncNow({ silent: true });
      }, 8000);
    } catch (err) {
      if (err && err.code === "not-configured") {
        notify("Fio token is not configured yet - set it in Settings.", "error");
      } else {
        notify((err && err.message) || "Fio import failed.", "error");
      }
    } finally {
      setFioBusy(false);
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
      currency: (p.data && p.data.mena) || "CZK",
      job: jmenoZakazky(p.zakazka),
      reference: text(p.cislo),
    }));
    const csv = toCSV(rows, CSV_COLUMNS);
    downloadText(csv, "papayai-cash-" + dnes + ".csv", "text/csv;charset=utf-8");
    notify("Cash CSV exported", "success");
  };

  const importovatCsv = async (rows) => {
    try {
      const quoteKeys = [...new Set(rows
        .filter((row) => row.data && row.data.mena && row.data.mena !== "CZK")
        .map((row) => `${row.data.mena}:${row.zaplaceno}`))];
      const quotes = new Map(await Promise.all(quoteKeys.map(async (key) => {
        /* Datum muze obsahovat ISO cas s dvojteckami; split na vsechny ":"
           by cas usekl a kurz se hledal k neexistujicimu datu (review low). */
        const sep = key.indexOf(":");
        const currency = key.slice(0, sep);
        const date = key.slice(sep + 1);
        return [key, await fetchHistoricalCzkRate(currency, date)];
      })));
      const withRates = rows.map((row) => {
        const data = { ...(row.data || {}) };
        const currency = data.mena || "CZK";
        if (currency !== "CZK") {
          const quote = quotes.get(`${currency}:${row.zaplaceno}`);
          /* Historicky kurz muze chybet (vila v API datech): NaN rate by se
             zapsal do castkaCzk a rozbil vsechny nasledne soucty. Radky bez
             validniho kurzu import selze jako celek - uzivatel opravi vstup
             nebo zvoli jiny zdroj (review views medium). */
          if (!quote || !Number.isFinite(quote.rate) || quote.rate <= 0) {
            throw new Error("missing-rate");
          }
          const converted = Math.round((Math.abs(castka(row)) * quote.rate + Number.EPSILON) * 100) / 100;
          data.kurzDatum = quote.date;
          data.kurzProDatum = quote.forDate;
          data.kurzCzk = quote.rate;
          data.castkaCzk = jeVydaj(row) ? -converted : converted;
        }
        return { ...row, data };
      });
      const unique = deduplicateImportedPayments(withRates, payments);
      if (unique.rows.length === 0) {
        notify("All selected transactions were already imported");
        setCsvOpen(false);
        return true;
      }
      /* Vetvove undo: vznikla ids se zaznamenaji pro moznost odebrani importu. */
      const created =
        typeof addRecords === "function"
          ? addRecords("payments", unique.rows)
          : unique.rows.map((row) => addRecord("payments", row));
      const undoIds = cashCsvUndoIds(created);
      const autoPaid = [];
      const matchedAmounts = new Map();
      for (const row of unique.rows) {
        const invoiceId = row.data && row.data.faktura;
        if (invoiceId) {
          const selected = matchedAmounts.get(String(invoiceId)) || [];
          selected.push(row);
          matchedAmounts.set(String(invoiceId), selected);
        }
      }
      for (const [invoiceId, matchedRows] of matchedAmounts) {
        const invoice = invoices.find((item) => String(item.id) === invoiceId);
        if (!invoice || jeZaplacenaFaktura(invoice)) continue;
        /* Cross-currency: existujici i nove platby se prevedou do meny faktury
           stejnym prevodnikem jako matcher. Bez dokladu kurzu se nepocitaji,
           takze auto-paid nikdy nevznikne z nedomyslene konverze. */
        const alreadyLinked = payments
          .filter((payment) => String(payment.data && payment.data.faktura || "") === invoiceId)
          .reduce((sum, payment) => {
            const converted = paymentInInvoiceCurrency(payment, invoice);
            return converted === null ? sum : sum + converted;
          }, 0);
        const matchedTotal = matchedRows.reduce((sum, row) => {
          const converted = paymentInInvoiceCurrency(row, invoice);
          return converted === null ? sum : sum + converted;
        }, 0);
        if (alreadyLinked + matchedTotal >= Math.abs(castka(invoice)) - 0.009) {
          /* Auto-paid datum ma byt casove nejnovejsi uhrada z validnich dat,
             ne lexikograficky posledni retezec (ten muze byt prazdny/neplatny
             a tise by rozbil zaplaceno faktury - review low). */
          const paidDate =
            matchedRows
              .map((row) => String(row.zaplaceno || "").slice(0, 10))
              .filter((d) => {
                const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
                if (!m) return false;
                const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
                return dt.toISOString().slice(0, 10) === d;
              })
              .sort()
              .at(-1) || dnes;
          updateRecord("invoices", invoice.id, { stav: "paid", zaplaceno: paidDate });
          /* Undo batch si pamatuje auto-paid faktury vcetne predchoziho stavu,
             jinak by zruseni importu nechalo fakturu zaplacenou bez platby
             (review views medium). */
          autoPaid.push({
            id: invoice.id,
            stav: invoice.stav || "unpaid",
            zaplaceno: invoice.zaplaceno || null,
          });
        }
      }
      if (undoIds.length > 0) {
        setCsvImportUndoBatches((current) => [{ ids: undoIds, autoPaidInvoices: autoPaid }, ...current]);
        /* Vlna 43c: auto-match z bankovniho importu je primarni realny kanal
           dokonceni faktur - bez posunu by kanban systematicky visel v In
           delivery, kdyz klienti plati bankou. */
        if (autoPaid.length > 0) {
          const patches = {};
          for (const entry of autoPaid) {
            patches[String(entry.id)] = { stav: "paid" };
          }
          posunoutZakazkyDoPaid(patches);
        }
      }
      const autoMatchedCount = unique.rows.filter((row) => row.data && row.data.matchConfidence).length;
      notify(`Imported ${unique.rows.length} payment${unique.rows.length === 1 ? "" : "s"}; skipped ${unique.duplicateCount} duplicate${unique.duplicateCount === 1 ? "" : "s"}${autoMatchedCount > 0 ? `; ${autoMatchedCount} payment${autoMatchedCount === 1 ? "" : "s"} auto-matched to invoices` : ""}`, "success");
      setCsvOpen(false);
      return true;
    } catch {
      notify("Historical exchange rate unavailable. No payments were imported.");
      return false;
    }
  };

  const undoCsvImport = (batch) => {
    if (!scopeLoaded || typeof removePaymentRecords !== "function") return;
    const activeIds = new Set(payments.map((payment) => payment.id));
    const idsToRemove = batch.ids.filter((id) => activeIds.has(id));
    const removedIds = new Set(cashCsvUndoIds(removePaymentRecords(idsToRemove)));
    const remainingIds = idsToRemove.filter((id) => !removedIds.has(id));
    const removedCount = removedIds.size;

    /* Auto-paid faktury se vrati do predchoziho stavu, kdyz se jeji platby
       odstranily - jinak zustane zaplacena bez jedine platby (review views). */
    if (removedCount > 0 && Array.isArray(batch.autoPaidInvoices)) {
      const currentPayments = payments.filter((payment) => !removedIds.has(payment.id));
      for (const entry of batch.autoPaidInvoices) {
        const stillLinked = currentPayments.some(
          (payment) =>
            payment.data &&
            payment.data.faktura &&
            String(payment.data.faktura) === String(entry.id)
        );
        if (!stillLinked) {
          updateRecord("invoices", entry.id, { stav: entry.stav, zaplaceno: entry.zaplaceno });
        }
      }
    }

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
        className="app-grid g-auto-grid"
      >
        <BigNumber
          value={money(kpi.balance)}
          label="Balance"
          hint={
            stressTest && stressTest.runwayMonths !== null && stressTest.status !== "safe"
              ? `Runway: ${stressTest.runwayMonths} months at current expenses`
              : kpi.unpriced
                ? `${kpi.unpriced} foreign payment${kpi.unpriced === 1 ? "" : "s"} missing FX rate`
                : "All recorded payments, converted to CZK"
          }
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

      {/* Rychle akce ve skupinach: primarni zaznamy vlevo, import a export
          sbalene do dropdownu - devet tlacitek v jedne rade nikoho nenavede. */}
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
            startIcon={<ScanLine size={18} aria-hidden="true" />}
            disabled={scanning}
            onClick={() => {
              /* Guest muze skenovat s lokalnim klicem (browser-direct); bez nej
                 a bez prihlaseni navigujeme do nastaveni. */
              if (!userId && !readLocalAiKey()) {
                notify("Add your OpenRouter key in Settings > AI receipt scanning first.", "info");
                return;
              }
              if (scanInputRef.current) scanInputRef.current.click();
            }}
          >
            {scanning ? "Scanning…" : "Scan receipt"}
          </Button>
          <input
            ref={scanInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic"
            style={{ display: "none" }}
            onChange={(e) => {
              const file = e.target.files && e.target.files[0];
              if (file) scanUctenku(file);
            }}
          />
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
            startIcon={<Plus size={18} aria-hidden="true" />}
            onClick={() => setMileageForm({})}
          >
            Log mileage
          </Button>
          <Button
            variant="outlined"
            startIcon={<Upload size={18} aria-hidden="true" />}
            endIcon={<ChevronDown size={16} aria-hidden="true" />}
            aria-haspopup="true"
            aria-expanded={importMenuAnchor ? "true" : undefined}
            onClick={(event) => setImportMenuAnchor(event.currentTarget)}
          >
            Import &amp; sync
          </Button>
          <Button
            variant="outlined"
            startIcon={<Download size={18} aria-hidden="true" />}
            endIcon={<ChevronDown size={16} aria-hidden="true" />}
            aria-haspopup="true"
            aria-expanded={exportMenuAnchor ? "true" : undefined}
            onClick={(event) => setExportMenuAnchor(event.currentTarget)}
          >
            Export &amp; report
          </Button>
        </div>
        <Menu
          anchorEl={importMenuAnchor}
          open={Boolean(importMenuAnchor)}
          onClose={() => setImportMenuAnchor(null)}
        >
          <MenuItem
            disabled={!scopeLoaded}
            onClick={() => {
              setImportMenuAnchor(null);
              setCsvOpen(true);
            }}
          >
            <ListItemIcon>
              <Upload size={18} aria-hidden="true" />
            </ListItemIcon>
            <ListItemText>Import CSV</ListItemText>
          </MenuItem>
          <MenuItem
            disabled={!userId || !online || fioBusy}
            onClick={() => {
              setImportMenuAnchor(null);
              syncovatFio();
            }}
          >
            <ListItemIcon>
              <Landmark size={18} aria-hidden="true" />
            </ListItemIcon>
            <ListItemText>{fioBusy ? "Starting Fio sync..." : "Sync Fio bank"}</ListItemText>
          </MenuItem>
          <MenuItem
            onClick={() => {
              setImportMenuAnchor(null);
              setStatementOpen(true);
            }}
          >
            <ListItemIcon>
              <Landmark size={18} aria-hidden="true" />
            </ListItemIcon>
            <ListItemText>Bank statement</ListItemText>
          </MenuItem>
        </Menu>
        <Menu
          anchorEl={exportMenuAnchor}
          open={Boolean(exportMenuAnchor)}
          onClose={() => setExportMenuAnchor(null)}
        >
          <MenuItem
            disabled={payments.length === 0}
            onClick={() => {
              setExportMenuAnchor(null);
              exportovatCsv();
            }}
          >
            <ListItemIcon>
              <Download size={18} aria-hidden="true" />
            </ListItemIcon>
            <ListItemText>Export CSV</ListItemText>
          </MenuItem>
          <MenuItem
            disabled={invoices.length === 0 && payments.length === 0}
            onClick={() => {
              setExportMenuAnchor(null);
              exportovatProUcetni();
            }}
          >
            <ListItemIcon>
              <Download size={18} aria-hidden="true" />
            </ListItemIcon>
            <ListItemText>For accountant</ListItemText>
          </MenuItem>
          <MenuItem
            disabled={invoices.length === 0}
            onClick={() => {
              setExportMenuAnchor(null);
              exportovatIsdocZip();
            }}
          >
            <ListItemIcon>
              <Download size={18} aria-hidden="true" />
            </ListItemIcon>
            <ListItemText>ISDOC ZIP</ListItemText>
          </MenuItem>
          <MenuItem
            onClick={() => {
              setExportMenuAnchor(null);
              setReportOpen(true);
            }}
          >
            <ListItemIcon>
              <FileText size={18} aria-hidden="true" />
            </ListItemIcon>
            <ListItemText>Monthly Report</ListItemText>
          </MenuItem>
        </Menu>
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
        contracts={contracts}
        clients={clients}
        onOpenInvoice={(invoiceId) => {
          const found = invoices.find((inv) => inv && inv.id === invoiceId);
          if (found) setInvoiceForm({ invoice: found });
        }}
        onOpenSubscription={(subscriptionId) => {
          const found = subscriptions.find((sub) => sub && sub.id === subscriptionId);
          if (found) setSubscriptionForm({ subscription: found });
        }}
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

        {mileageSummary.count > 0 ? (
          <div className="cash-hint-row">
            <p className="app-kpi-hint cash-hint">
              Mileage log: {mileageSummary.totalKm} km = {money(mileageSummary.totalAmountCzk)} total
              {mileageSummary.byMonth.length > 0
                ? " · " +
                  mileageSummary.byMonth
                    .map((m) => m.month + ": " + m.km + " km (" + money(m.amountCzk) + ")")
                    .join(", ")
                : ""}
            </p>
            <button
              type="button"
              className="record-action"
              title="Download mileage log CSV (date, from, to, purpose, km) for your accountant"
              onClick={exportovatKnihuJizd}
            >
              Export mileage CSV
            </button>
          </div>
        ) : null}

        {expenseDuplicatePairs.length > 0 ? (
          <div className="recurring-queue" data-testid="expense-duplicates-warning">
            <div className="recurring-queue__head">
              <p className="app-kpi-hint recurring-queue__hint">
                {expenseDuplicatePairs.length} possible duplicate expense
                {expenseDuplicatePairs.length === 1 ? "" : "s"} detected{" - "}check before tax filing.
              </p>
            </div>
            <div className="app-list">
              {expenseDuplicatePairs.map((dup, i) => (
                <button
                  type="button"
                  className="app-list-item record-row"
                  key={"dup:" + i}
                  onClick={() => otevritDuplicitu(dup)}
                  title="Open the later entry of the pair for review - edit or delete it"
                >
                  <span className="app-list-main record-row__grid">
                    <span className="record-row__name">
                      Possible duplicate expense: {popisPlatby(dup.paymentA)}{" "}
                      {money(dup.amount)} x2
                    </span>
                    <span className="app-kpi-hint record-row__end">
                      <span className={"record-badge" + (dup.confidence === "high" ? " record-badge--overdue" : "")}>
                        {dup.confidence}{" - "}
                        {dup.daysApart === 0 ? "same day" : dup.daysApart + " day" + (dup.daysApart === 1 ? "" : "s") + " apart"}
                      </span>
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : null}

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
            {zobrazenaPlatby.map((p, i) => {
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
        {skrytychPlateb > 0 ? (
          <button
            type="button"
            className="app-list__show-all"
            onClick={() => setPaymentShowAll(true)}
          >
            Show all {viditelnePlatby.length} payments ({skrytychPlateb} hidden)
          </button>
        ) : null}
      </section>

      <CollectionsQueue
        invoices={invoices}
        payments={payments}
        clients={clients}
        contacts={contacts}
        activities={activities}
        today={dnes}
        onRemind={pripomenoutFakturu}
        onMarkPaid={oznacitZaplaceno}
        onOpenQr={(inv) => setQrInvoice(inv)}
        onOpenInvoice={(inv) => setInvoiceForm({ invoice: inv })}
      />

      {/* Sekce faktur s filtrem All / Unpaid / Overdue / Paid a 1-tap uhrazenim. */}
      <section className="app-section" aria-labelledby="invoices-heading">
        <div className="app-section-head record-head">
          <h2 id="invoices-heading">
            <FileText size={20} aria-hidden="true" /> Invoices
          </h2>
          <div className="record-head__tools">
            <label className="app-nav-btn app-search-field">
              <Search size={16} aria-hidden="true" />
              <input
                type="text"
                value={invoiceSearch}
                onChange={(e) => setInvoiceSearch(e.target.value)}
                aria-label="Search invoices"
                placeholder="Search invoices"
                style={{
                  flex: "1 1 auto",
                  minWidth: 0,
                  border: 0,
                  background: "transparent",
                  color: "inherit",
                  font: "inherit",
                  outline: "none",
                }}
              />
            </label>
            <Segmented
              label="Filter invoices"
              options={INVOICE_FILTERS}
              value={invoiceFilter}
              onChange={setInvoiceFilter}
            />
            {fakturyAging.overdueCount > 0 ? (
              <button
                type="button"
                className="record-action"
                onClick={upozornitVsechnyOverdue}
                aria-label="Send reminder digests for all overdue invoices"
              >
                Remind all overdue ({fakturyAging.overdueCount})
              </button>
            ) : null}
          </div>
        </div>

        {recurringQueue.length > 0 && (
          <div className="recurring-queue" data-testid="recurring-queue">
            <div className="recurring-queue__head">
              <p className="app-kpi-hint recurring-queue__hint">
                {recurringQueue.length} retainer invoice{recurringQueue.length === 1 ? "" : "s"} due
                {" - "}confirm to issue:
              </p>
              {recurringQueue.length > 1 ? (
                <Button size="small" variant="contained" onClick={vytvoritVsechnyRecurring}>
                  Issue all ({recurringQueue.length})
                </Button>
              ) : null}
            </div>
            <div className="app-list">
              {recurringQueue.map((item) => (
                <div className="app-list-item record-item" key={item.contractId + ":" + item.period}>
                  <div className="record-row record-row--embedded recurring-queue__row">
                    <span className="app-list-main record-row__grid record-row__grid--invoice">
                      <span className="record-row__name">{item.nazev}</span>
                      <span className="app-kpi-hint record-row__client">{jmenoKlienta(item.klient)}</span>
                      <span className="app-kpi-hint record-row__due">
                        {item.bucket === "overdue" ? (
                          <span className="record-badge record-badge--overdue">Overdue {item.period}</span>
                        ) : (
                          "Due " + item.period
                        )}
                      </span>
                      <span className="app-list-value record-row__price record-row__end">
                        {money(item.castka, "CZK")}
                      </span>
                    </span>
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => vytvorRecurringFakturu(item)}
                    >
                      Issue invoice
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {!escalationDismissed && pendingEscalationList.length > 0 ? (
          <div className="recurring-queue" data-testid="escalation-queue">
            <div className="recurring-queue__head">
              <p className="app-kpi-hint recurring-queue__hint">
                {pendingEscalationList.length} invoice{pendingEscalationList.length === 1 ? "" : "s"} need
                {" "}escalation follow-up{" - "}prepare reminders?
              </p>
              <div className="record-head__tools">
                <Button size="small" variant="contained" onClick={pripravitEskalace}>
                  Prepare reminders ({pendingEscalationList.length})
                </Button>
                <Button size="small" variant="text" onClick={() => setEscalationDismissed(true)}>
                  Dismiss
                </Button>
              </div>
            </div>
            <div className="app-list">
              {pendingEscalationList.map((item) => (
                <div className="app-list-item record-item" key={"esc:" + item.invoice.id}>
                  <div className="record-row record-row--embedded recurring-queue__row">
                    <span className="app-list-main record-row__grid record-row__grid--invoice">
                      <span className="record-row__name">{popisFaktury(item.invoice)}</span>
                      <span className="app-kpi-hint record-row__client">{item.clientName || jmenoKlienta(item.clientId)}</span>
                      <span className="app-kpi-hint record-row__due">
                        <span className="record-badge record-badge--overdue">
                          {item.daysOverdue} days overdue{" - "}{item.recommendedAction}
                        </span>
                      </span>
                      <span className="app-list-value record-row__price record-row__end">
                        {money(item.invoice.castka, "CZK")}
                      </span>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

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
            {zobrazenaFaktury.map((f, i) => {
              const nazev = popisFaktury(f);
              const klient = jmenoKlienta(f.klient);
              const due = splatnost(f);
              const zaplaceno = jeZaplacenaFaktura(f);
              const poSplatnosti = !zaplaceno && Boolean(due) && due < dnes;
              const currency = (f.data && f.data.mena) || "CZK";
              const grossF = Math.abs(castka(f));
              const jeDobropisF = Boolean((f.data && f.data.creditNoteFor) || f.creditNoteFor);
              const effectiveF = jeDobropisF ? grossF : invoiceEffectiveAmount(f, invoices);
              const creditedF = Math.max(0, Math.round((grossF - effectiveF) * 100) / 100);
              const cena = creditedF > 0
                ? money(effectiveF, currency) + " (after " + money(creditedF, currency) + " credit)"
                : money(grossF, currency);
              const vybrana = f.id ? vybraneFaktury.has(String(f.id)) : false;
              const interest = poSplatnosti ? latePaymentInterest(f, { today: dnes }) : null;
              return (
                <div className="app-list-item record-item record-item--invoice" key={(f && (f.id || f.cislo)) || i}>
                  {!zaplaceno && f.id ? (
                    <input
                      type="checkbox"
                      className="record-row__select"
                      checked={vybrana}
                      onChange={() => preplnoutVyberFaktury(f.id)}
                      aria-label={"Select invoice for batch action: " + nazev}
                    />
                  ) : (
                    /* Zaplacene faktury nemaji batch vyber - placeholder drzi
                       zarovnani radku jako u nezaplacenych. */
                    <span className="record-row__select-placeholder" aria-hidden="true" />
                  )}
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
                          <>
                            <span className="record-badge record-badge--overdue">
                              Overdue {due}
                            </span>
                            {interest && interest.interestCzk > 0 ? (
                              <span
                                className="record-badge-interest"
                                title={"Late interest accrued: +" + money(interest.interestCzk, "CZK") + " - statutory interest on overdue payment"}
                              >
                                +{money(interest.interestCzk, "CZK")} interest
                              </span>
                            ) : null}
                          </>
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
                  <div className="record-item__actions">
                  <button
                    type="button"
                    onClick={() => setQrInvoice(f)}
                    aria-label={"QR & Invoice for " + nazev}
                    className="record-action cash-inline"
                  >
                    <QrCode size={15} aria-hidden="true" />
                    QR &amp; Invoice
                  </button>
                  <button
                    type="button"
                    className="record-action"
                    onClick={() => odeslatFakturu(f)}
                    aria-label={"Send invoice by e-mail: " + nazev}
                  >
                    Send invoice
                  </button>
                  {isReminderCandidate(f, dnes) ? (
                    <button
                      type="button"
                      className="record-action"
                      onClick={() => pripomenoutFakturu(f)}
                      aria-label={"Send payment reminder for " + nazev}
                    >
                      Remind
                    </button>
                  ) : null}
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
                  {/* R5#15: sekundarni akce (ISDOC, dobropisy) v overflow menu -
                      sedm tlacitek na radku tlacilo data sloupcu na necitelnost. */}
                  <span className="invoice-actions-overflow invoice-actions-overflow--rel">
                    <button
                      type="button"
                      className="record-action"
                      aria-label={"More actions for " + nazev}
                      aria-expanded={otevreneAkcniMenu === f.id}
                      aria-haspopup="menu"
                      onClick={(event) => {
                        event.stopPropagation();
                        setOtevreneAkcniMenu((prev) => (prev === f.id ? null : f.id));
                      }}
                    >
                      More
                    </button>
                    {otevreneAkcniMenu === f.id ? (
                      <span className="invoice-actions-menu" role="menu">
                        <button
                          type="button"
                          role="menuitem"
                          className="invoice-actions-menu__item"
                          onClick={() => {
                            setOtevreneAkcniMenu(null);
                            exportovatIsdoc(f);
                          }}
                        >
                          ISDOC export
                        </button>
                        {castka(f) > 0 ? (
                          <button
                            type="button"
                            role="menuitem"
                            className="invoice-actions-menu__item"
                            onClick={() => {
                              setOtevreneAkcniMenu(null);
                              vytvoritDobropis(f);
                            }}
                          >
                            Credit note
                          </button>
                        ) : null}
                        {castka(f) > 0 && effectiveF > 0 ? (
                          <button
                            type="button"
                            role="menuitem"
                            className="invoice-actions-menu__item"
                            onClick={() => {
                              setOtevreneAkcniMenu(null);
                              vytvoritPartialCredit(f);
                            }}
                          >
                            Partial credit
                          </button>
                        ) : null}
                      </span>
                    ) : null}
                  </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {skrytychFaktur > 0 ? (
          <button
            type="button"
            className="app-list__show-all"
            onClick={() => setInvoiceShowAll(true)}
          >
            Show all {viditelneFaktury.length} invoices ({skrytychFaktur} hidden)
          </button>
        ) : null}
      </section>

      {vybraneFaktury.size > 0 ? (
        <div className="batch-bar" role="toolbar" aria-label="Batch invoice actions">
          <span className="batch-bar__count">
            {vybraneFaktury.size} selected
          </span>
          <button
            type="button"
            className="record-action record-action--primary"
            onClick={oznacitVybraneZaplaceno}
          >
            Mark paid
          </button>
          <button
            type="button"
            className="record-action"
            onClick={() => setVybraneFaktury(new Set())}
          >
            Clear
          </button>
        </div>
      ) : null}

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
            {subsForecast.upcoming.length > 0 ? (
              <span className="record-badge" title={subsForecast.upcoming.slice(0, 5).map((u) => u.date + " " + u.nazev + " " + money(u.amount)).join("\n")}>
                Next 30 days: {money(subsForecast.next30DaysTotal)}
              </span>
            ) : null}
            <Button
              variant="outlined"
              startIcon={<Plus size={16} aria-hidden="true" />}
              onClick={() => setSubscriptionForm({ subscription: null })}
            >
              Add subscription
            </Button>
          </div>
        </div>

        {/* W17: bannery detekovanych recurring vydaju - jednim kliknutim
            predvyplni formular nove subscription, dismiss je trvaly. */}
        {recurringNavrhy.length > 0 ? (
          <div className="recurring-detection" role="status">
            {recurringNavrhy.map((d) => (
              <div className="recurring-detection__item" key={recurringKlic(d)}>
                <span className="recurring-detection__text">
                  Detected recurring: {d.description} {money(d.amount, d.currency)}/
                  {d.frequency === "yearly" ? "year" : "month"} ({d.occurrences}x)
                </span>
                <Button
                  size="small"
                  variant="contained"
                  onClick={() => pridatZdetekce(d)}
                >
                  Add as subscription
                </Button>
                <button
                  type="button"
                  className="record-action"
                  aria-label={"Dismiss detection " + d.description}
                  onClick={() => dismissRecurring(d)}
                >
                  Dismiss
                </button>
              </div>
            ))}
          </div>
        ) : null}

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
          invoices={invoices}
          payments={payments}
          onSave={ulozitPlatbu}
          onDelete={smazatPlatbu}
          onClose={() => setPaymentForm(null)}
          vatPayer={Boolean((readCompanyProfile(undefined, userId) || {}).vatPayer)}
        />
      ) : null}

      {mileageForm ? (
        <MileageForm onSave={ulozitMileage} onClose={() => setMileageForm(null)} />
      ) : null}

      {invoiceForm ? (
        <InvoiceForm
          key={
            /* Remount pri prechodu edit->duplicate: useState initializery
               se musi preinicializovat z kopie (cislo prazdne, dnesni datum),
               jinak by duplicita zdědila cislo puvodni faktury. */
            (invoiceForm.invoice && invoiceForm.invoice.id ? String(invoiceForm.invoice.id) : "new") +
            (invoiceForm.duplicate ? ":duplicate" : "")
          }
          invoice={invoiceForm.invoice}
          clients={clients}
          jobs={jobs}
          invoices={invoices}
          hasLinkedPayment={!invoiceForm.duplicate && maPropojenouPlatbu(invoiceForm.invoice)}
          onSave={ulozitFakturu}
          onDelete={smazatFakturu}
          onClose={() => setInvoiceForm(null)}
          onDuplicate={duplikovatFakturu}
          duplicate={Boolean(invoiceForm.duplicate)}
          vatPayer={Boolean((readCompanyProfile(undefined, userId) || {}).vatPayer)}
        />
      ) : null}

      {subscriptionForm ? (
        <SubscriptionForm
          subscription={subscriptionForm.subscription}
          prefill={subscriptionForm.prefill || null}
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
          onImport={importovatCsv}
          onClose={() => setCsvOpen(false)}
          invoices={invoices}
          existingPayments={payments}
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
      {statementOpen ? (
        <StatementModal
          payments={payments}
          invoices={invoices}
          onClose={() => setStatementOpen(false)}
        />
      ) : null}
    </div>
  );
}
