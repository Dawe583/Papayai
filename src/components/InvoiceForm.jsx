/* D95 - formular faktury v MUI Dialogu: vytvoreni, uprava, prepnuti uhrazeni
   a smazani s potvrzenim. UI anglicky, komentare cesky bez diakritiky. */
import { useMemo, useEffect, useState } from "react";
import Button from "./ui/Button";
import TextField from "./ui/TextField";
import { Dialog, DialogActions, DialogContent, DialogTitle } from "./ui/Dialog";
import { localDate, validateInvoice, invoiceFields, invoiceFieldsWithDefaults } from "../data/records";
import { fetchHistoricalCzkRate } from "../data/fiat";
import { validateIco, validateDic } from "../data/czBusinessIds";
import { nextLocalInvoiceNumber } from "../data/invoiceNumbering";
import { paymentTermsForClient, suggestedDueDate } from "../data/paymentTerms";
import { suggestedPaymentTerms } from "../data/finance";

const FIELDS = ["cislo", "popis", "klient", "zakazka", "castka", "mena", "stav", "vystaveno", "splatnost", "zaplaceno"];

function text(value) {
  return value === null || value === undefined ? "" : String(value);
}

function vychoziStav(invoice) {
  if (!invoice) return "unpaid";
  const s = text(invoice.stav || invoice.status).toLowerCase();
  return s === "paid" || s === "zaplaceno" ? "paid" : "unpaid";
}

function vychoziCastka(invoice) {
  if (!invoice) return "";
  const n = Number(invoice.castka != null ? invoice.castka : invoice.amount);
  return Number.isFinite(n) && n > 0 ? String(Math.abs(n)) : "";
}

export default function InvoiceForm({
  invoice,
  clients,
  jobs,
  invoices = [],
  hasLinkedPayment,
  linkedPaymentsInfo = null,
  onSave,
  onDelete,
  onClose,
  onDuplicate,
  duplicate = false,
  vatPayer = false,
}) {
  const [values, setValues] = useState(() => {
    const stav = vychoziStav(invoice);
    /* Nove fakture predvyplnime dalsi volne cislo v rade - cesky ucetni
       standard vyzaduje unikatni cislo v rade, rucni vymysleni vede
       k duplicitam. U editace/duplikace se hodnota zaznamu zachova
       (duplikaci uzivatel cislo prepise sam). */
    const cisloInit = invoice && !duplicate
      ? text(invoice.cislo || invoice.number)
      : nextLocalInvoiceNumber(invoices, {}) || "";
    return {
      cislo: cisloInit,
      popis: text(
        invoice && ((invoice.data && invoice.data.popis) || invoice.popis || invoice.description || invoice.nazev)
      ),
      klient: text(invoice && invoice.klient),
      zakazka: text(invoice && invoice.zakazka),
      castka: vychoziCastka(invoice),
      mena: text(invoice && invoice.data && invoice.data.mena) || "CZK",
      dphSazba: text(invoice && invoice.data && invoice.data.dphSazba != null ? invoice.data.dphSazba : ""),
      stav,
      vystaveno: invoice ? text(invoice.vystaveno).slice(0, 10) : localDate(),
      splatnost: text(invoice && (invoice.splatnost || invoice.dueDate || invoice.due)).slice(0, 10)
        /* Nova faktura: predvyplnit vystaveno + 14 dni (default payment terms)
           hned, ne az po vyberu klienta - prazdne pole znamena zbytecny klik
           navic pri kazdem vystaveni. splatnostDirty zustava false, takze
           vyber klienta/zmena data ji porad prepocita. */
        || (!invoice ? (suggestedDueDate({ vystaveno: localDate() }, null) || "") : ""),
      /* U editovane zaplacene faktury bez data zaplaceni nedoplnujeme dnesek -
         to by pri ulozeni tise vymyslelo datum uhrady (review views). Prazdne
         pole zustane prazdne a validace paid-stavu vyzada explicitni datum. */
      zaplaceno: text(invoice && invoice.zaplaceno).slice(0, 10),
    };
  });
  const [recordPayment, setRecordPayment] = useState(() => !hasLinkedPayment);
  const [fx, setFx] = useState(() => {
    const data = invoice && invoice.data;
    return data && data.mena && data.kurzDatum && data.kurzCzk
      ? { mena: data.mena, date: data.kurzDatum, forDate: data.kurzProDatum || data.kurzDatum, rate: data.kurzCzk }
      : null;
  });
  const [fxLoading, setFxLoading] = useState(false);
  const [fxError, setFxError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [confirming, setConfirming] = useState(false);
  /* Splatnost se pri zmene klienta/vystaveno prepocitava podle payment terms
     klienta, dokud ji uzivatel rucne neprepsal. U editace existujici faktury
     povazujeme ulozenou splatnost za rucni volbu - nikdy ji tise nemenujeme. */
  const [splatnostDirty, setSplatnostDirty] = useState(() => Boolean(invoice && !duplicate));

  const fxActive = fx && fx.mena === values.mena && fx.forDate === values.vystaveno ? fx : null;
  const valuesWithFx = {
    ...values,
    kurzDatum: fxActive && fxActive.date,
    kurzProDatum: fxActive && fxActive.forDate,
    kurzCzk: fxActive && fxActive.rate,
  };
  /* Duplicitni cislo: cesky ucetni standard vyzaduje unikatni cislo v rade.
     Varovani neblokuje (legit pripady - import, rucni prepsani), ale freelancer
     vi ze picha do vosiho hnizda. Pri editaci se vlastni invoice ignoruje. */
  const duplicitniCislo = useMemo(() => {
    const cislo = String(values.cislo || "").trim().toUpperCase();
    if (!cislo) return false;
    return (invoices || []).some(
      (inv) =>
        inv &&
        !inv.smazano &&
        String(inv.cislo || inv.number || "").trim().toUpperCase() === cislo &&
        (!invoice || String(inv.id) !== String(invoice.id))
    );
  }, [invoices, values.cislo, invoice]);
  /* Varovna (neblokujici) kontrola ICO/DIC zvoleneho klienta: faktura bez
     spravnych identifikatoru neni platny danovy doklad, ale klient nemusi
     podnikat vubec - proto jen helper text pod vyberem klienta. */
  const klientIdsWarning = useMemo(() => {
    if (!values.klient) return "";
    const found = (clients || []).find((c) => c && String(c.id) === String(values.klient));
    if (!found) return "";
    const ico = text(found.ico || (found.data && (found.data.ico || found.data.ICO))).trim();
    const dic = text(found.dic || (found.data && (found.data.dic || found.data.DIC))).trim();
    const parts = [];
    if (ico !== "" && !validateIco(ico).valid) parts.push("client ICO checksum invalid");
    if (dic !== "" && !validateDic(dic).valid) parts.push("client DIC format invalid");
    return parts.join("; ");
  }, [clients, values.klient]);


  const errors = submitted ? validateInvoice(valuesWithFx) : {};

  useEffect(() => {
    let cancelled = false;
    const currency = values.mena;
    const issueDate = values.vystaveno;
    setFxError("");
    if (currency === "CZK" || !issueDate) {
      setFxLoading(false);
      if (currency === "CZK") setFx(null);
      return () => { cancelled = true; };
    }

    const saved = invoice && invoice.data;
    const savedForDate = saved && (saved.kurzProDatum || saved.kurzDatum);
    if (
      saved && saved.mena === currency && savedForDate === issueDate &&
      Number.isFinite(Number(saved.kurzCzk)) && Number(saved.kurzCzk) > 0
    ) {
      setFx({ mena: currency, date: saved.kurzDatum, forDate: issueDate, rate: Number(saved.kurzCzk) });
      setFxLoading(false);
      return () => { cancelled = true; };
    }

    setFx(null);
    setFxLoading(true);
    fetchHistoricalCzkRate(currency, issueDate).then((quote) => {
      if (!cancelled) setFx({ mena: currency, date: quote.date, forDate: quote.forDate, rate: quote.rate });
    }).catch(() => {
      if (!cancelled) setFxError("Historical exchange rate unavailable. Check the issue date and try again.");
    }).finally(() => {
      if (!cancelled) setFxLoading(false);
    });
    return () => { cancelled = true; };
  }, [values.mena, values.vystaveno, invoice]);

  const set = (key) => (event) => {
    const nextVal = event.target.value;
    if (key === "splatnost") setSplatnostDirty(true);
    /* Dirty flag cteme z closure aktualniho renderu - handler vznikl v nem,
       takze odpovida posledni uzivatelove akci. */
    const dirty = splatnostDirty || key === "splatnost";
    setValues((prev) => {
      const next = { ...prev, [key]: nextVal };
      if (key === "stav" && nextVal === "paid" && !prev.zaplaceno) {
        next.zaplaceno = localDate();
      }
      if ((key === "klient" || key === "vystaveno") && !dirty) {
        const klientId = key === "klient" ? nextVal : prev.klient;
        const clientObj = (clients || []).find((c) => c && String(c.id) === String(klientId));
        const issued = key === "vystaveno" ? nextVal : prev.vystaveno;
        const due = suggestedDueDate({ vystaveno: issued }, clientObj);
        if (due) next.splatnost = due;
      }
      return next;
    });
  };

  /* Hint u splatnosti: klient s vlastni lhutou (30/60 dni) ji ma domluvenou
     ve smlouve, freelancer vidi proc formular navrhuje jine datum. */
  const zvolenyKlient = (clients || []).find((c) => c && String(c.id) === String(values.klient));
  const klientTerms = zvolenyKlient ? paymentTermsForClient(zvolenyKlient) : null;
  /* Vlna 22 - behavior-based negotiation hint: klient plati chronicky pozde,
     splatnost zkratit. Data z actual payment behavior, ne jen nastaveni. */
  const behavior = zvolenyKlient
    ? suggestedPaymentTerms(invoices || [], zvolenyKlient.id)
    : null;
  let splatnostHint = klientTerms && klientTerms.source === "client"
    ? "Client terms: " + klientTerms.days + " days"
    : "";
  if (behavior && behavior.recommendation === "shorten") {
    const note = "Pays on average " + behavior.avgDaysLate + " days late - consider " + behavior.suggestedDays + "-day terms";
    splatnostHint = splatnostHint ? splatnostHint + " - " + note : note;
  }

  const puvodniKlient = text(invoice && invoice.klient);
  const nabidkaKlientu = (clients || [])
    .filter((c) => c && c.id != null && (!c.smazano || String(c.id) === puvodniKlient))
    .map((c) => ({
      id: String(c.id),
      label: (text(c.jmeno || c.name) || "Unnamed client") + (c.smazano ? " (deleted)" : ""),
    }));
  if (puvodniKlient && !nabidkaKlientu.some((k) => k.id === puvodniKlient)) {
    nabidkaKlientu.push({ id: puvodniKlient, label: puvodniKlient });
  }

  const puvodniZakazka = text(invoice && invoice.zakazka);
  const nabidkaZakazek = (jobs || [])
    .filter((j) => j && j.id != null && (!j.smazano || String(j.id) === puvodniZakazka))
    .map((j) => ({
      id: String(j.id),
      label: (text(j.nazev || j.title || j.name) || "Untitled job") + (j.smazano ? " (deleted)" : ""),
    }));
  if (puvodniZakazka && !nabidkaZakazek.some((z) => z.id === puvodniZakazka)) {
    nabidkaZakazek.push({ id: puvodniZakazka, label: puvodniZakazka });
  }

  const odeslat = (event) => {
    event.preventDefault();
    const found = validateInvoice(valuesWithFx);
    setSubmitted(true);
    const first = FIELDS.find((key) => found[key]);
    if (first) {
      const input = event.currentTarget.elements.namedItem(first);
      if (input && input.focus) input.focus();
      return;
    }
    const fields = invoiceFieldsWithDefaults(valuesWithFx, invoice && invoice.data, { vatPayer });
    const vytvoritPlatbu = fields.stav === "paid" && !hasLinkedPayment && recordPayment;
    onSave(fields, vytvoritPlatbu);
  };

  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      aria-labelledby="invoice-form-title"
      PaperProps={{ component: "form", onSubmit: odeslat, noValidate: true }}
    >
      <DialogTitle id="invoice-form-title">{duplicate ? "Duplicate invoice" : invoice ? "Edit invoice" : "Add invoice"}</DialogTitle>
      <DialogContent>
        <div className="record-form">
          <div className="form-row-2">
            <TextField
              name="cislo"
              label="Invoice number"
              required={values.popis.trim() === ""}
              autoFocus={!invoice}
              autoComplete="off"
              value={values.cislo}
              onChange={set("cislo")}
              error={Boolean(errors.cislo) || Boolean(duplicitniCislo)}
              helperText={
                errors.cislo ||
                (duplicitniCislo
                  ? "Warning: invoice number " + values.cislo + " already exists. Czech accounting requires unique numbers per series."
                  : "For example 2026-001")
              }
            />
            <TextField
              select
              name="stav"
              label="Status"
              value={values.stav}
              onChange={set("stav")}
              error={Boolean(errors.stav)}
              helperText={errors.stav}
              slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
            >
              <option value="unpaid">Unpaid</option>
              <option value="paid">Paid</option>
            </TextField>
          </div>
          <TextField
            name="popis"
            label="Description"
            autoComplete="off"
            value={values.popis}
            onChange={set("popis")}
          />
          <div className="form-row-2">
            <TextField
              select
              name="klient"
              label="Client"
              value={values.klient}
              onChange={set("klient")}
              helperText={klientIdsWarning}
              slotProps={{
                select: { native: true },
                inputLabel: { shrink: true },
                formHelperText: klientIdsWarning ? { sx: { color: "warning.main" } } : undefined,
              }}
            >
              <option value="">No client</option>
              {nabidkaKlientu.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.label}
                </option>
              ))}
            </TextField>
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
          </div>
          <div className="form-row-2">
            <TextField
              select
              name="mena"
              label="Currency"
              value={values.mena}
              onChange={set("mena")}
              error={Boolean(errors.mena)}
              helperText={errors.mena || (values.mena === "CZK" ? "" : fxLoading ? "Loading historical exchange rate…" : fxError || (fxActive ? `1 ${values.mena} = ${fxActive.rate} CZK (rate date ${fxActive.date})` : ""))}
              slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
            >
              <option value="CZK">CZK</option>
              <option value="EUR">EUR</option>
              <option value="USD">USD</option>
            </TextField>
            <TextField
              name="castka"
              label={`Amount (${values.mena})`}
              required
              autoComplete="off"
              value={values.castka}
              onChange={set("castka")}
              error={Boolean(errors.castka)}
              helperText={errors.castka}
              slotProps={{ htmlInput: { inputMode: "decimal" } }}
            />
          </div>
          {vatPayer ? (
            <TextField
              select
              name="dphSazba"
              label="VAT rate"
              value={values.dphSazba}
              onChange={set("dphSazba")}
              helperText={
                values.dphSazba !== "" && Number(values.castka) > 0
                  ? `Base ${(Number(values.castka) / (1 + Number(values.dphSazba) / 100)).toFixed(2)} + VAT ${(Number(values.castka) - Number(values.castka) / (1 + Number(values.dphSazba) / 100)).toFixed(2)} (amount incl. VAT)`
                  : "Amount is entered incl. VAT"
              }
              slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
            >
              <option value="">No VAT breakdown</option>
              <option value="21">21 %</option>
              <option value="12">12 %</option>
            </TextField>
          ) : null}
          <div className="form-row-2">
            <TextField
              type="date"
              name="vystaveno"
              label="Issue date"
              value={values.vystaveno}
              onChange={set("vystaveno")}
              error={Boolean(errors.vystaveno)}
              helperText={errors.vystaveno}
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <TextField
              type="date"
              name="splatnost"
              label="Due date"
              value={values.splatnost}
              onChange={set("splatnost")}
              error={Boolean(errors.splatnost)}
              helperText={errors.splatnost || splatnostHint}
              slotProps={{ inputLabel: { shrink: true } }}
            />
          </div>
          {values.stav === "paid" ? (
            <>
              <TextField
                type="date"
                name="zaplaceno"
                label="Paid date"
                required
                value={values.zaplaceno}
                onChange={set("zaplaceno")}
                error={Boolean(errors.zaplaceno)}
                helperText={errors.zaplaceno}
                slotProps={{ inputLabel: { shrink: true } }}
              />
              {!hasLinkedPayment ? (
                <label className="form-checkbox-row">
                  <input
                    type="checkbox"
                    checked={recordPayment}
                    onChange={(e) => setRecordPayment(e.target.checked)}
                  />
                  <span>Also record matching income payment</span>
                </label>
              ) : null}
            </>
          ) : null}
        </div>
      </DialogContent>
      <DialogActions className="record-form__actions">
        {confirming ? (
          <>
            <p className="record-form__confirm" role="alert">
              Delete this invoice? It will disappear from your lists.
              {/* Navazane platby zustavaji v evidenci jako osiřele - penize
                  skutecne prisly, ale uzivatel musi vedet, ze doklad zmizi
                  (E2E audit 2026-12: drive confirm zminoval jen "lists"). */}
              {linkedPaymentsInfo && linkedPaymentsInfo.count > 0
                ? " " + linkedPaymentsInfo.count + (linkedPaymentsInfo.count === 1 ? " linked payment" : " linked payments") +
                  (linkedPaymentsInfo.total ? " (" + linkedPaymentsInfo.total + ")" : "") +
                  " will stay in your records without this invoice."
                : hasLinkedPayment
                  ? " Linked payments will stay in your records without this invoice."
                  : ""}
            </p>
            <Button key="keep" variant="outlined" autoFocus onClick={() => setConfirming(false)}>
              Keep invoice
            </Button>
            <Button key="confirm" color="error" variant="contained" onClick={onDelete}>
              Delete invoice
            </Button>
          </>
        ) : (
          <>
            {invoice && !duplicate ? (
              <>
                <Button color="error" onClick={() => setConfirming(true)} sx={{ marginRight: "auto" }}>
                  Delete
                </Button>
                {onDuplicate ? (
                  <Button variant="outlined" onClick={onDuplicate}>
                    Duplicate
                  </Button>
                ) : null}
              </>
            ) : null}
            <Button onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={fxLoading || (values.mena !== "CZK" && !fxActive)}>
              {duplicate ? "Create invoice" : "Save invoice"}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}
