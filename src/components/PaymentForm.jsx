/* D95 - formular platby v MUI Dialogu: nova platba, uprava a smazani
   s potvrzenim. Tvar vystupu odpovida tabulce platby v Supabase.
   UI anglicky, komentare cesky bez diakritiky, zadna vymyslena data. */
import { useMemo, useState } from "react";
import Button from "./ui/Button";
import TextField from "./ui/TextField";
import { Dialog, DialogActions, DialogContent, DialogTitle } from "./ui/Dialog";
import { localDate, validatePayment, paymentFields, parseCzechAmount } from "../data/records";
import { jeVydaj } from "../data/financeCore.js";
import { amountInCzk } from "../data/invoiceCurrency.js";
import { paymentDate } from "../data/accountantExport.js";
import { paymentMileageClaim } from "../data/mileage.js";
import { suggestInvoiceMatch } from "../data/bankReconciliation";
import { suggestCategory } from "../data/costMargins";
import AttachmentTray from "./AttachmentTray";
import { ScanLine } from "lucide-react";
import {
  buildSpdString,
  czechAccountToIban,
  formatIbanPretty,
  generateQrMatrix,
  normalizeIban,
  qrMatrixToSvgPath,
  validateIban,
} from "../data/qr";
import { money } from "../data/format";

const FIELDS = ["popis", "druh", "castka", "sazba", "zaplaceno", "zakazka", "cislo"];

function text(value) {
  return value === null || value === undefined ? "" : String(value);
}

function vychoziCastka(payment) {
  if (!payment) return "";
  const raw = Number(payment.castka != null ? payment.castka : payment.amount);
  return Number.isFinite(raw) && raw !== 0 ? String(Math.abs(raw)) : "";
}

function vychoziPopis(payment) {
  if (!payment) return "";
  return text(
    (payment.data && payment.data.popis) ||
      payment.popis ||
      payment.description ||
      payment.nazev ||
      payment.text
  );
}

function vychoziDatum(payment) {
  if (!payment) return localDate();
  const d = paymentDate(payment) || text(payment.vystaveno).slice(0, 10);
  return d || localDate();
}

/* vatPayer: sazba pole se ukaze jen plátci DPH (neplatce rozpad neeviduje). */
export default function PaymentForm({ payment, jobs, invoices, payments, onSave, onDelete, onClose, vatPayer }) {
  const claim = paymentMileageClaim(payment);
  const currency = String(payment?.data?.mena || payment?.mena || "CZK").trim().toUpperCase();
  const [useClaim, setUseClaim] = useState(false);
  const [values, setValues] = useState(() => ({
    popis: vychoziPopis(payment),
    druh: jeVydaj(payment) ? "expense" : "income",
    castka: vychoziCastka(payment),
    sazba: payment && payment.sazba != null ? String(payment.sazba) : "",
    zaplaceno: vychoziDatum(payment),
    zakazka: text(payment && payment.zakazka),
    cislo: text(payment && payment.cislo),
    faktura: text(payment && payment.data && payment.data.faktura),
    vs: text(payment && payment.data && payment.data.vs),
    kategorie: text(payment && payment.data && payment.data.kategorie),
  }));
  const [submitted, setSubmitted] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const errors = submitted ? validatePayment(values) : {};
  const set = (key) => (event) => setValues((prev) => ({ ...prev, [key]: event.target.value }));

  const puvodniZakazka = text(payment && payment.zakazka);
  const nabidkaZakazek = (jobs || [])
    .filter((j) => j && j.id != null && (!j.smazano || String(j.id) === puvodniZakazka))
    .map((j) => ({
      id: String(j.id),
      label: (text(j.nazev || j.title || j.name) || "Untitled job") + (j.smazano ? " (deleted)" : ""),
    }));
  if (puvodniZakazka && !nabidkaZakazek.some((z) => z.id === puvodniZakazka)) {
    nabidkaZakazek.push({ id: puvodniZakazka, label: puvodniZakazka });
  }

  /* D110 A6: editovatelna vazba platba -> faktura. Select naplneny vsemi
     nesmazanymi fakturami; prazdna volba = zadna vazba. Hodnota je invoice
     id jako string, konzistentne s CSV importem (data.faktura). */
  const puvodniFaktura = text(payment && payment.data && payment.data.faktura);
  const nabidkaFaktur = (invoices || [])
    .filter((f) => f && f.id != null && (!f.smazano || String(f.id) === puvodniFaktura))
    .map((f) => ({
      id: String(f.id),
      label:
        (text(f.cislo) || "No number") +
        (f.smazano ? " (deleted)" : "") +
        (f.zaplaceno || f.stav === "paid" ? " (paid)" : ""),
    }));
  if (puvodniFaktura && !nabidkaFaktur.some((f) => f.id === puvodniFaktura)) {
    nabidkaFaktur.push({ id: puvodniFaktura, label: puvodniFaktura });
  }

  /* Auto-match suggest: pri importu/ručním zadani platby se castka a VS
     porovnaji s nezaplacenymi fakturami. amount+vs je silna shoda - freelancer
     klikne a vazba je hotova misto scrollu selectem. Zobrazi se jen kdyz
     zatim zadna faktura neni vybrana. */
  /* M4 QR-pay: scan dodavatelske faktury nese bankovni ucet, VS a splatnost.
     Kdyz jsou kompletni, vyrenderujeme SPD QR primo ve formulari - uzivatel
     zaplati mobilem bez opsani udaju. Castka a popis se ctou zive z values,
     takze QR sedi i po uzivatelovych upravach pred ulozenim. */
  const qrSpd = useMemo(() => {
    const scan = payment && payment.data && payment.data.scanner;
    if (!scan || !scan.bankAccount) return null;
    const acc = validateIban(scan.bankAccount)
      ? normalizeIban(scan.bankAccount)
      : czechAccountToIban(scan.bankAccount);
    if (!acc) return null;
    /* Sdileny czech parser - shodny s validaci formulare. Naivni Number()
       by "1 500" odmitl (QR zmizi na validni castce) a "1e3" prijal. */
    const castkaNum = parseCzechAmount(values.castka);
    if (!Number.isFinite(castkaNum) || castkaNum <= 0) return null;
    try {
      const spd = buildSpdString({
        acc,
        amount: castkaNum,
        currency: scan.currency || "CZK",
        /* Editovatelny VS vyhrava - scan prefill ho naplni, ale uzivatel ho
           muze zmenit a QR musi sledovat formular, ne scan metadata. */
        vs: values.vs || scan.variableSymbol || values.cislo,
        msg: values.popis || "invoice",
        dt: scan.dueDate || undefined,
      });
      return { spd, svg: qrMatrixToSvgPath(generateQrMatrix(spd), 4), acc, dueDate: scan.dueDate || null };
    } catch {
      /* Neplatna kombinace (mena, VS) - QR se proste nenabidne, formular zustane. */
      return null;
    }
  }, [payment, values.castka, values.vs, values.cislo, values.popis]);

  const navrzenaFaktura = useMemo(() => {
    if (values.faktura) return null;
    const castkaNum = parseCzechAmount(values.castka);
    if (!Number.isFinite(castkaNum) || castkaNum <= 0) return null;
    const hit = suggestInvoiceMatch({
      castka: castkaNum, druh: values.druh, mena: payment?.data?.mena || payment?.mena,
      data: { vs: values.vs || "" },
    }, invoices);
    if (!hit) return null;
    const inv = (invoices || []).find((f) => f && String(f.id) === String(hit.invoiceId));
    if (!inv) return null;
    return { ...hit, cislo: inv.cislo || inv.number || hit.invoiceId };
  }, [values.faktura, values.castka, values.druh, values.vs, payment, invoices]);

  /* Category suggest: popis vydeje se porovna s historii - Adobe/Figma/Uber
     se kategorizuji samy po prvnim rucnim oznaceni. Zobrazi se jen kdyz
     kategorie jeste neni vyplnena a druh je expense. */
  const navrzenaKategorie = useMemo(() => {
    if (values.kategorie || !values.popis) return null;
    const druh = String(values.druh || "").toLowerCase();
    if (druh && druh !== "expense" && druh !== "vydaj" && druh !== "out") return null;
    return suggestCategory(values.popis, payments || []);
  }, [values.kategorie, values.popis, values.druh, payments]);

  const odeslat = (event) => {
    event.preventDefault();
    const found = validatePayment(values);
    setSubmitted(true);
    const first = FIELDS.find((key) => found[key]);
    if (first) {
      const input = event.currentTarget.elements.namedItem(first);
      if (input && input.focus) input.focus();
      return;
    }
    /* Neplatci sazbu vubec neposilat - paymentFields by ji sice ignoroval,
       ale cistejsi je ji z hodnot odebrat. */
    const fieldsInput = vatPayer ? values : { ...values, sazba: "" };
    const fields = paymentFields(fieldsInput, payment && payment.data);
    if (claim && !Number(fields.data.mileage.rate)) {
      fields.data.mileage = { ...fields.data.mileage, rate: claim.rate };
    }
    if (currency !== "CZK") fields.data.mena = currency;
    if (Number.isFinite(fields.data.castkaCzk) && fields.castka !== Number(payment.castka ?? payment.amount)) {
      const converted = amountInCzk({ castka: fields.castka, data: fields.data, kurzCzk: payment.kurzCzk });
      if (converted === null) delete fields.data.castkaCzk;
      else fields.data.castkaCzk = converted;
    }
    onSave(fields);
  };

  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      aria-labelledby="payment-form-title"
      PaperProps={{ component: "form", onSubmit: odeslat, noValidate: true }}
    >
      <DialogTitle id="payment-form-title">{payment?.id != null ? "Edit payment" : "Add payment"}</DialogTitle>
      <DialogContent>
        <div className="record-form">
          {/* AI scan provenience: toast po scanu zmizi, ale platba si nese
              znacku - u low confidence uzivatel vi, ze ma castky prekontrolovat.
              Zobrazuje se jen u prefills z scanu, ne u rucnich plateb. */}
          {payment && payment.data && payment.data.scanner && (
            <p className={"scanner-note" + (payment.data.scanner.confidence === "low" ? " scanner-note--low" : "")} role="note">
              <ScanLine size={14} aria-hidden="true" />
              {payment.data.scanner.confidence === "low"
                ? "AI scan with low confidence - double-check the amounts before saving."
                : "Pre-filled from an AI receipt scan - check and save."}
            </p>
          )}
          {qrSpd && qrSpd.svg ? (
            <div className="qr-center scanner-qr" data-testid="payment-qr">
              <svg
                viewBox={qrSpd.svg.viewBox}
                width="150"
                height="150"
                role="img"
                aria-label={"QR payment code for " + money(Number(String(values.castka).replace(",", ".")), "CZK")}
              >
                <rect width="100%" height="100%" fill="#fff" />
                <path d={qrSpd.svg.path} fill="#000" />
              </svg>
              <div className="qr-iban">{formatIbanPretty(qrSpd.acc)}</div>
              {qrSpd.dueDate ? (
                <div className="app-kpi-hint">Due {qrSpd.dueDate} - scan with your banking app to pay</div>
              ) : (
                <div className="app-kpi-hint">Scan with your banking app to pay</div>
              )}
            </div>
          ) : null}
          <TextField
            name="popis"
            label="Description"
            required
            autoFocus={!payment}
            autoComplete="off"
            value={values.popis}
            onChange={set("popis")}
            error={Boolean(errors.popis)}
            helperText={errors.popis}
          />
                    {navrzenaKategorie ? (
            <button
              type="button"
              className="record-action"
              style={{ alignSelf: "flex-start" }}
              onClick={() => set("kategorie")({ target: { value: navrzenaKategorie } })}
            >
              Use category: {navrzenaKategorie}
            </button>
          ) : null}
          <div className="form-row-2">
            <TextField
              select
              name="druh"
              label="Type"
              disabled={Boolean(claim)}
              value={values.druh}
              onChange={claim ? undefined : set("druh")}
              error={Boolean(errors.druh)}
              helperText={errors.druh}
              slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
            >
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </TextField>
            <TextField
              name="kategorie"
              label="Category"
              autoComplete="off"
              placeholder="e.g. infra, software, office"
              value={values.kategorie}
              onChange={set("kategorie")}
              slotProps={{ htmlInput: { "aria-label": "Payment category", list: "payment-category-suggestions" } }}
            />
          </div>
          <datalist id="payment-category-suggestions">
            <option value="infra" />
            <option value="software" />
            <option value="office" />
            <option value="travel" />
            <option value="marketing" />
            <option value="contractor" />
            <option value="tax" />
            <option value="other" />
          </datalist>
          {claim && (
            <div className="form-hint">
              Mileage: {claim.km} km at {claim.rate} CZK/km = {claim.amountCzk.toFixed(2)} CZK.
              {claim.bookedExpenseCzk !== claim.amountCzk && !useClaim && (
                <div role="alert" className="form-error">
                  The recorded payment differs from the mileage amount. Save without changes to keep it, or select the calculated expense.
                  <button type="button" className="record-action" onClick={() => {
                    setValues((prev) => ({ ...prev, castka: String(claim.amountCzk), druh: "expense" }));
                    setUseClaim(true);
                  }}>Use mileage amount</button>
                </div>
              )}
            </div>
          )}
          <div className="form-row-2">
            <TextField
              name="castka"
              label={"Amount (" + currency + ")"}
              required
              autoComplete="off"
              value={values.castka}
              onChange={claim ? undefined : set("castka")}
              error={Boolean(errors.castka)}
              helperText={errors.castka}
              slotProps={{ htmlInput: { inputMode: "decimal", readOnly: Boolean(claim) } }}
            />
            <TextField
              type="date"
              name="zaplaceno"
              label="Date"
              required
              value={values.zaplaceno}
              onChange={set("zaplaceno")}
              error={Boolean(errors.zaplaceno)}
              helperText={errors.zaplaceno}
              slotProps={{ inputLabel: { shrink: true } }}
            />
          </div>
          {vatPayer ? (
            <TextField
              select
              name="sazba"
              label="VAT rate (amount includes VAT)"
              value={values.sazba}
              onChange={set("sazba")}
              helperText={
                values.sazba !== "" && Number(values.castka) > 0 && Number(values.sazba) > 0
                  ? "Base: " +
                    (Number(values.castka) / (1 + Number(values.sazba) / 100)).toFixed(2) +
                    " CZK · VAT: " +
                    (Number(values.castka) - Number(values.castka) / (1 + Number(values.sazba) / 100)).toFixed(2) +
                    " CZK"
                  : "Leave empty for non-VAT payment"
              }
              slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
            >
              <option value="">No VAT</option>
              <option value="21">21 % (standard)</option>
              <option value="12">12 % (reduced)</option>
            </TextField>
          ) : null}
          <TextField
            select
            name="zakazka"
            label="Linked job"
            value={values.zakazka}
            onChange={set("zakazka")}
            slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
          >
            <option value="">No job</option>
            {nabidkaZakazek.map((z) => (
              <option key={z.id} value={z.id}>
                {z.label}
              </option>
            ))}
          </TextField>
                    {navrzenaFaktura ? (
            <button
              type="button"
              className="record-action"
              style={{ alignSelf: "flex-start" }}
              onClick={() => set("faktura")({ target: { value: String(navrzenaFaktura.invoiceId) } })}
            >
              Link to invoice {navrzenaFaktura.cislo}
              {navrzenaFaktura.reason === "amount+vs" ? " (amount + variable symbol match)" : " (amount match)"}
            </button>
          ) : null}
          <TextField
            name="vs"
            label="Variable symbol"
            autoComplete="off"
            value={values.vs}
            onChange={set("vs")}
            helperText="Optional - matches payments to invoices in Czech banking."
          />
<TextField
            select
            name="faktura"
            label="Linked invoice"
            value={values.faktura}
            onChange={set("faktura")}
            helperText="Marks the invoice as covered when payments reach its amount"
            slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
          >
            <option value="">No invoice</option>
            {nabidkaFaktur.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </TextField>
          <TextField
            name="cislo"
            label="Reference / invoice no."
            autoComplete="off"
            value={values.cislo}
            onChange={set("cislo")}
          />
        </div>
        {/* B7: uctenky k uctovane platbe. Uloziste je offline vault
            klicovany "payment:<id>"; pri vytvareni platba jeste nema id,
            proto se tray ukaze az pri editaci. onNotify zde nemame,
            tray ale chyby a stav vypisuje inline. */}
        {payment && payment.id != null ? (
          <AttachmentTray entityType="payment" entityId={payment.id} expectedAmount={Number(values.castka) || null} />
        ) : (
          <p style={{ margin: "8px 0 0", fontSize: "0.8rem", opacity: 0.7 }}>
            Save the payment first to attach receipts.
          </p>
        )}
      </DialogContent>
      <DialogActions className="record-form__actions">
        {confirming ? (
          <>
            <p className="record-form__confirm" role="alert">
              Delete this payment? It will be removed from your cash balance.
            </p>
            <Button key="keep" variant="outlined" autoFocus onClick={() => setConfirming(false)}>
              Keep payment
            </Button>
            <Button key="confirm" color="error" variant="contained" onClick={onDelete}>
              Delete payment
            </Button>
          </>
        ) : (
          <>
            {payment && payment.id != null ? (
              <Button color="error" onClick={() => setConfirming(true)} sx={{ marginRight: "auto" }}>
                Delete
              </Button>
            ) : null}
            <Button onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="contained">
              Save payment
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}
