/* D111 - verejna stranka sdilene faktury pro klienta. Cte jen tokenem pres
   RPC invoice_read_share - server vraci allowlist (cislo, castka, splatnost,
   popis, DPH rozpad, klient, snapshot dodavatele), nikdy interni poznamky
   ani navaznosti. QR platba se generuje na klientovi z IBANu ve snapshotu,
   PDF se sklada stejnym generatorem jako v appce (src/data/invoicePdf.js).
   Editorialske svetle stranky sdili portal.css s client portalem - dokument
   pro klienta, ne interni nastroj. */
import { useEffect, useMemo, useState } from "react";
import { FileDown, FileText, QrCode, Sprout } from "lucide-react";
import { getSupabaseAsync } from "../data/client";
import { money } from "../data/format";
import { buildInvoicePdf } from "../data/invoicePdf";
import { buildSpdString, formatIbanPretty, generateQrMatrix, qrMatrixToSvgPath, validateIban } from "../data/qr";

function fmtDate(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value).slice(0, 10);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function text(value) {
  return value === null || value === undefined ? "" : String(value).trim();
}

/* Klient nesmi videt surove technicke hlasky - stejny pattern jako client
   portal v Portal.jsx. */
function clientFacingError(raw) {
  const t = typeof raw === "string" ? raw : "";
  if (!t) return "The invoice could not be loaded.";
  const technical = /TypeError|Failed to fetch|NetworkError|ECONN|fetch failed|Unexpected token|JSON|status\s*\d{3}|timeout/i.test(t);
  if (technical) return "The invoice could not be loaded - check your connection and try again.";
  return t;
}

function LoadingState() {
  return (
    <main className="portal-state">
      <div className="portal-state__card">
        <p className="portal-eyebrow">Papayai · Invoice</p>
        <div className="portal-state__spinner" aria-hidden="true" />
        <h1 className="portal-state__title">Invoice</h1>
        <p className="portal-state__text">Loading your invoice...</p>
      </div>
    </main>
  );
}

/* Unslop: error neni dead-end - scenar urcuje vysvetleni a recovery akci.
   Stejny model jako client portal. */
function classifyInvoiceError(message) {
  const m = typeof message === "string" ? message : "";
  if (/expired/i.test(m)) return {
    kind: "expired",
    title: "This link expired",
    detail: "Invoice links are time-limited. Ask the person who sent it to share a fresh one.",
    retryable: false,
  };
  if (/revoked/i.test(m)) return {
    kind: "revoked",
    title: "This link was revoked",
    detail: "The sender disabled access. If you think this is a mistake, ask them to share a new link.",
    retryable: false,
  };
  if (/connection|try again|could not be loaded/i.test(m)) return {
    kind: "network",
    title: "The invoice could not be loaded",
    detail: "This is usually a connection problem. Check your network and try again.",
    retryable: true,
  };
  return {
    kind: "invalid",
    title: "This link is not valid",
    detail: "The link may be incomplete or mistyped. Ask the sender to copy the full link again.",
    retryable: false,
  };
}
function ErrorState({ message, onRetry }) {
  const info = classifyInvoiceError(message);
  return (
    <main className="portal-state">
      <div className="portal-state__card">
        <p className="portal-eyebrow">Papayai · Invoice</p>
        <h1 className="portal-state__title">{info.title}</h1>
        <p className="portal-state__text" role="alert">{info.detail}</p>
        {info.retryable && onRetry ? (
          <button type="button" className="portal-state__retry" onClick={onRetry}>
            Try again
          </button>
        ) : null}
      </div>
    </main>
  );
}

/* Splatnost: due se pocita od zacatku dnesniho dne, splatna dnes neni overdue. */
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

export default function InvoiceShare({ token }) {
  const [state, setState] = useState({ loading: true, data: null, error: "" });
  const [pdfBusy, setPdfBusy] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let alive = true;
    /* Retry reset se deje v onRetry handleru, ne synchronne v tele efektu
       (render-loop antipattern). */
    (async () => {
      const sb = await getSupabaseAsync();
      if (!sb || !token) {
        if (alive) setState({ loading: false, data: null, error: "This link is not valid." });
        return;
      }
      try {
        const { data, error } = await sb.rpc("invoice_read_share", { share_token: token });
        if (!alive) return;
        if (error) {
          setState({ loading: false, data: null, error: clientFacingError(error.message) });
        } else {
          setState({ loading: false, data, error: "" });
        }
      } catch {
        if (alive) setState({ loading: false, data: null, error: "The invoice could not be loaded." });
      }
    })();
    return () => {
      alive = false;
    };
  }, [token, retryCount]);

  const inv = state.data && state.data.invoice ? state.data.invoice : {};
  const supplier = (state.data && state.data.supplier) || {};
  const client = state.data && state.data.client;

  const amount = Math.abs(Number(inv.castka) || 0);
  const currency = text(inv.mena || "CZK").toUpperCase();
  const invNo = text(inv.cislo);
  const invDesc = text(inv.popis);
  const dueDate = text(inv.splatnost).slice(0, 10);
  const vsDigits = invNo.replace(/\D/g, "").slice(0, 10);
  const iban = text(supplier.iban);
  const ibanValid = validateIban(iban);

  /* QR platba: stejna SPD*1.0 matice jako v InvoiceQrModal, jen ze snapshotu. */
  const qrData = useMemo(() => {
    if (!ibanValid || !Number.isFinite(amount) || amount <= 0 || inv.stav === "paid") {
      return { svg: null, matrix: null };
    }
    try {
      const spd = buildSpdString({
        acc: iban,
        amount,
        currency,
        vs: vsDigits,
        msg: invNo ? "Invoice " + invNo : "",
        dt: dueDate,
      });
      const matrix = generateQrMatrix(spd);
      const svg = qrMatrixToSvgPath(matrix, 4);
      return { svg, matrix };
    } catch {
      return { svg: null, matrix: null };
    }
  }, [iban, ibanValid, amount, currency, vsDigits, invNo, dueDate, inv.stav]);

  const handleDownloadPdf = () => {
    if (!state.data || pdfBusy) return;
    setPdfBusy(true);
    try {
      const bytes = buildInvoicePdf(
        {
          cislo: invNo,
          castka: amount,
          vystaveno: inv.vystaveno,
          splatnost: inv.splatnost,
          data: {
            mena: inv.mena,
            popis: invDesc,
            /* Unslop: invoicePdf cte klice zapisu records.js (dphSazba,
               dphCastka). RPC je vystavuje pod jmeny sazbaDph/castkaDph,
               proto se tu premapovavaji - predtim rozpad v PDF chybel. */
            zakladDph: inv.zakladDph,
            dphSazba: inv.sazbaDph,
            dphCastka: inv.castkaDph,
            castkaCzk: inv.castkaCzk,
            kurzCzk: inv.kurzCzk,
            kurzDatum: inv.kurzDatum,
            timeLines: Array.isArray(inv.timeLines) ? inv.timeLines : [],
          },
        },
        {
          profile: {
            companyName: text(supplier.companyName || supplier.supplierName),
            ico: text(supplier.ico),
            dic: text(supplier.dic),
            address: text(supplier.address),
            iban: ibanValid ? iban : "",
            vatPayer: supplier.vatPayer === true,
          },
          client: client
            ? { jmeno: client.jmeno, data: { ico: client.ico, dic: client.dic } }
            : null,
          qrMatrix: qrData.matrix,
        }
      );
      const blob = new Blob([bytes], { type: "application/pdf" });
      const safeNo = (invNo || "invoice").replace(/[^0-9A-Za-z]+/g, "-");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "faktura-" + safeNo + ".pdf";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch {
      /* PDF je doplnujici vystup - stranka sama nese vsechna data. */
    } finally {
      setPdfBusy(false);
    }
  };

  if (state.loading) return <LoadingState />;
  if (state.error) return <ErrorState message={clientFacingError(state.error)} onRetry={() => { setState({ loading: true, data: null, error: "" }); setRetryCount((c) => c + 1); }} />;

  const status = invoiceStatus(inv);

  return (
    <main className="portal-shell">
      <div className="portal-frame">
        <header>
          <p className="portal-eyebrow">Invoice</p>
          <h1 className="portal-title">{invNo || "Invoice"}</h1>
          <p className="portal-subline">
            {supplier.companyName || supplier.supplierName ? (
              <>Issued by <strong>{supplier.companyName || supplier.supplierName}</strong></>
            ) : (
              "Invoice document"
            )}
            {client && client.jmeno ? <> for <strong>{client.jmeno}</strong></> : null}
          </p>
        </header>

        <section className="portal-card" aria-labelledby="invoice-share-summary">
          <div className="portal-card__head">
            <h2 className="portal-card__title" id="invoice-share-summary">
              <FileText size={17} aria-hidden="true" style={{ verticalAlign: "-2px", marginRight: 8 }} />
              Summary
            </h2>
            <span className={"portal-invoice__status portal-invoice__status--" + status.kind}>
              {status.label}
            </span>
          </div>
          <div className="portal-invoice-total">
            <span className="portal-invoice-total__amount">{money(amount, currency === "CZK" ? undefined : currency)}</span>
            {inv.zakladDph && inv.castkaDph ? (
              <span className="portal-invoice-total__vat">
                incl. VAT {money(Number(inv.castkaDph) || 0)} ({inv.sazbaDph} %) - base {money(Number(inv.zakladDph) || 0)}
              </span>
            ) : null}
            {currency !== "CZK" && inv.kurzCzk ? (
              <span className="portal-invoice-total__vat">
                1 {currency} = {inv.kurzCzk} CZK{inv.kurzDatum ? " on " + inv.kurzDatum : ""}
                {inv.castkaCzk ? " - equivalent " + money(Number(inv.castkaCzk) || 0) : ""}
              </span>
            ) : null}
          </div>
          <dl className="portal-invoice-facts">
            {inv.vystaveno ? (
              <div className="portal-invoice-fact">
                <dt>Issued</dt>
                <dd>{fmtDate(inv.vystaveno)}</dd>
              </div>
            ) : null}
            {dueDate ? (
              <div className="portal-invoice-fact">
                <dt>Due date</dt>
                <dd>{fmtDate(dueDate)}</dd>
              </div>
            ) : null}
            {vsDigits ? (
              <div className="portal-invoice-fact">
                <dt>Variable symbol</dt>
                <dd>{vsDigits}</dd>
              </div>
            ) : null}
            {ibanValid ? (
              <div className="portal-invoice-fact">
                <dt>IBAN</dt>
                <dd>{formatIbanPretty(iban)}</dd>
              </div>
            ) : null}
          </dl>
          {invDesc ? <p className="portal-invoice-desc">{invDesc}</p> : null}
        </section>

        {qrData.svg && inv.stav !== "paid" ? (
          <section className="portal-card" aria-labelledby="invoice-share-pay">
            <div className="portal-card__head">
              <h2 className="portal-card__title" id="invoice-share-pay">
                <QrCode size={17} aria-hidden="true" style={{ verticalAlign: "-2px", marginRight: 8 }} />
                Pay by QR
              </h2>
            </div>
            <div className="portal-qr">
              <svg
                width="168"
                height="168"
                viewBox={qrData.svg.viewBox}
                role="img"
                aria-label="Czech QR payment code"
                shapeRendering="crispEdges"
              >
                <rect width="100%" height="100%" fill="#ffffff" />
                <path d={qrData.svg.path} fill="#090b10" />
              </svg>
              <p className="portal-qr__hint">
                Scan with a Czech banking app to prefill the payment.
              </p>
            </div>
          </section>
        ) : null}

        <div className="portal-invoice-actions">
          <button
            type="button"
            className="portal-invoice-download"
            onClick={handleDownloadPdf}
            disabled={pdfBusy}
          >
            <FileDown size={16} aria-hidden="true" />
            {pdfBusy ? "Preparing PDF..." : "Download PDF invoice"}
          </button>
        </div>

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
