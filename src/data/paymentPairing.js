/* Sdilene parovani platba -> faktura (2026-12): stejna logika pro Cash i
   Expenses view. Drive zilo jen v Cash.jsx - platba zadana pres Expenses
   fakturu nikdy neoznacila jako zaplacenou, i kdyz mela vazbu i presnou
   castku (nalezeno E2E verifikaci). */
import { localDate, shouldMarkInvoicePaid } from "./records.js";
import { jobAutoAdvancePatch } from "./kanban.js";

/* Predvyplneny doklad nema id. Pouze ulozena platba se smi aktualizovat. */
export function saveAndPairPayment({ payment, fields, addRecord, updateRecord, invoices, payments, jobs, notify }) {
  const paymentId = payment?.id ?? null;
  let created = null;
  if (paymentId === null) created = addRecord("payments", fields);
  else updateRecord("payments", paymentId, fields);
  pairPaymentWithInvoice({ fields, paymentId, invoices, payments, jobs, updateRecord, notify });
  return created;
}

/* Po ulozeni platby: pokud je v data.faktura vazba na fakturu a soucet
   navazanych plateb pokryva jeji castku, oznaci fakturu zaplacenou a
   posune navazane zakazky do Paid (stejne jako rucni oznaceni v Cash).
   Vraci true, kdyz se faktura oznacila. */
export function pairPaymentWithInvoice({
  fields,
  paymentId = null,
  invoices = [],
  payments = [],
  jobs = [],
  updateRecord,
  notify,
}) {
  const invId = fields && fields.data && fields.data.faktura;
  if (!invId || typeof updateRecord !== "function") return false;
  const invoice = (Array.isArray(invoices) ? invoices : []).find((f) => f && String(f.id) === String(invId));
  const paymentRow = {
    id: paymentId != null ? String(paymentId) : null,
    castka: fields.castka,
    druh: fields.druh,
    mena: fields.mena,
    data: fields.data,
  };
  if (!invoice || !shouldMarkInvoicePaid(invoice, payments, paymentRow)) return false;
  const patch = { stav: "paid", zaplaceno: localDate() };
  updateRecord("invoices", invId, patch, { silent: true });
  /* Zakazky: bezna/zalohova logika je v jobAutoAdvancePatch - zaloha sama
     do Paid neposune, finalni ano. */
  const patchedInvoices = (Array.isArray(invoices) ? invoices : []).map((inv) =>
    inv && String(inv.id) === String(invId) ? { ...inv, ...patch } : inv
  );
  let posunuto = 0;
  for (const job of Array.isArray(jobs) ? jobs : []) {
    if (!job || !job.id) continue;
    const jp = jobAutoAdvancePatch(job, patchedInvoices);
    if (jp) {
      updateRecord("jobs", job.id, jp);
      posunuto += 1;
    }
  }
  if (posunuto > 0 && typeof notify === "function") {
    notify(posunuto === 1 ? "Job moved to Paid." : posunuto + " jobs moved to Paid.", "success");
  }
  return true;
}
