/* D100 - modal ceske QR platby (SPD*1.0) a tiskove faktury.
   UI anglicky, komentare cesky bez diakritiky, zadna zelena barva. */
import { useEffect, useMemo, useState } from "react";
import Button from "./ui/Button";
import TextField from "./ui/TextField";
import { Dialog, DialogActions, DialogContent, DialogTitle } from "./ui/Dialog";
import { Check, Copy, FileDown, Printer, QrCode, Share2 } from "lucide-react";
import {
  buildSpdString,
  formatIbanPretty,
  generateQrMatrix,
  normalizeIban,
  qrMatrixToSvgPath,
  validateIban,
} from "../data/qr";
import { money } from "../data/format";
import { buildInvoicePdf } from "../data/invoicePdf";
import { COMPANY_PROFILE_EVENT, readCompanyProfile, writeCompanyProfile } from "../data/companyProfile";
import { getSupabaseAsync } from "../data/client";
import { buildShareSnapshot, buildShareLink, pickActiveShare } from "../data/invoiceShares";
import { useStore } from "../data/store";
import { scopedStorage } from "../data/storageScope";

const IBAN_KEY = "papayai-bank-iban";
const SUPPLIER_NAME_KEY = "papayai-supplier-name";
const SUPPLIER_ICO_KEY = "papayai-supplier-ico";
const SUPPLIER_ADDRESS_KEY = "papayai-supplier-address";

function readPref(key, fallback = "", userId) {
  try {
    return scopedStorage(localStorage, userId).getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

function writePref(key, val, userId) {
  try {
    const storage = scopedStorage(localStorage, userId);
    if (val) storage.setItem(key, val);
    else storage.removeItem(key);
  } catch {
    /* private mode */
  }
}

function text(val) {
  return val === null || val === undefined ? "" : String(val);
}

export default function InvoiceQrModal(props) {
  const { user } = useStore();
  const userId = user?.id ?? null;
  return (
    <InvoiceQrModalForUser
      key={userId === null ? "guest" : "user:" + userId}
      {...props}
      userId={userId}
    />
  );
}

function InvoiceQrModalForUser({ invoice, client, onClose, onNotify, userId }) {
  const [companyProfile, setCompanyProfile] = useState(() => readCompanyProfile(undefined, userId));
  const [iban, setIban] = useState(
    () => readPref(IBAN_KEY, "", userId) || readCompanyProfile(undefined, userId).iban || ""
  );
  const [supplierName, setSupplierName] = useState(() => {
    const p = readCompanyProfile(undefined, userId);
    return readPref(SUPPLIER_NAME_KEY, "", userId) || p.companyName || p.ownerName || "";
  });
  const [supplierIco, setSupplierIco] = useState(
    () => readPref(SUPPLIER_ICO_KEY, "", userId) || readCompanyProfile(undefined, userId).ico || ""
  );
  const [supplierAddress, setSupplierAddress] = useState(
    () => readPref(SUPPLIER_ADDRESS_KEY, "", userId) || readCompanyProfile(undefined, userId).address || ""
  );
  const [copied, setCopied] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareLink, setShareLink] = useState("");

  useEffect(() => {
    const syncProfile = () => {
      const next = readCompanyProfile(undefined, userId);
      setCompanyProfile(next);
      if (!readPref(IBAN_KEY, "", userId)) setIban(next.iban || "");
      if (!readPref(SUPPLIER_NAME_KEY, "", userId)) setSupplierName(next.companyName || next.ownerName || "");
      if (!readPref(SUPPLIER_ICO_KEY, "", userId)) setSupplierIco(next.ico || "");
      if (!readPref(SUPPLIER_ADDRESS_KEY, "", userId)) setSupplierAddress(next.address || "");
    };
    window.addEventListener(COMPANY_PROFILE_EVENT, syncProfile);
    window.addEventListener("storage", syncProfile);
    return () => {
      window.removeEventListener(COMPANY_PROFILE_EVENT, syncProfile);
      window.removeEventListener("storage", syncProfile);
    };
  }, []);

  const amount = Math.abs(Number(invoice?.castka ?? invoice?.amount ?? 0));
  const currency = (invoice?.data?.mena || "CZK").toUpperCase();
  const invNo = text(invoice?.cislo || invoice?.number).trim();
  const invDesc = text(
    (invoice?.data && invoice.data.popis) || invoice?.popis || invoice?.description || ""
  ).trim();
  const dueDate = text(invoice?.splatnost || invoice?.dueDate).slice(0, 10);
  const issuedDate = text(invoice?.vystaveno).slice(0, 10);
  const clientName = text(client?.jmeno || client?.name || "Client");
  const clientIco = text(client?.ico).trim();
  const vsDigits = invNo.replace(/\D/g, "").slice(0, 10);

  const ibanValid = validateIban(iban);

  const qrData = useMemo(() => {
    if (!ibanValid || !Number.isFinite(amount) || amount <= 0) {
      return { spd: "", svg: null, matrix: null, error: "" };
    }
    try {
      const spd = buildSpdString({
        acc: iban,
        amount,
        currency,
        vs: vsDigits,
        msg: invNo ? "Invoice " + invNo + (invDesc ? " " + invDesc : "") : invDesc,
        dt: dueDate,
      });
      const matrix = generateQrMatrix(spd);
      const svg = qrMatrixToSvgPath(matrix, 4);
      return { spd, svg, matrix, error: "" };
    } catch (err) {
      return { spd: "", svg: null, matrix: null, error: (err && err.message) || "Cannot generate QR." };
    }
  }, [iban, ibanValid, amount, currency, vsDigits, invNo, invDesc, dueDate]);

  const handleSaveBankProfile = () => {
    const cleanIban = normalizeIban(iban);
    const cleanName = supplierName.trim();
    const cleanIco = supplierIco.trim();
    const cleanAddress = supplierAddress.trim();
    setIban(cleanIban);
    writePref(IBAN_KEY, cleanIban, userId);
    writePref(SUPPLIER_NAME_KEY, cleanName, userId);
    writePref(SUPPLIER_ICO_KEY, cleanIco, userId);
    writePref(SUPPLIER_ADDRESS_KEY, cleanAddress, userId);
    const existing = readCompanyProfile(undefined, userId);
    const nextProfile = writeCompanyProfile(
      {
        ...existing,
        iban: cleanIban,
        companyName: cleanName,
        ico: cleanIco,
        address: cleanAddress,
      },
      undefined,
      undefined,
      userId
    );
    setCompanyProfile(nextProfile);
    if (typeof onNotify === "function") {
      onNotify("Bank details saved locally", "success");
    }
  };

  const handleCopySpd = async () => {
    if (!qrData.spd) return;
    try {
      await navigator.clipboard.writeText(qrData.spd);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
      if (typeof onNotify === "function") onNotify("SPD string copied", "success");
    } catch {
      if (typeof onNotify === "function") onNotify("Copy failed", "error");
    }
  };

  /* D111: verejny share link na fakturu pro klienta. Nejprve existujici
     aktivni share, jinak vytvorime novy se snapshotem firemnich udaju.
     Server RPC je zdroj pravdy; offline nebo neprihlaseny uzivatel dostane
     jen chybovou hlasku, nic se nesklada lokalne. */
  const handleShareLink = async () => {
    if (shareBusy) return;
    const sb = userId ? await getSupabaseAsync() : null;
    if (!sb) {
      if (typeof onNotify === "function") onNotify("Sign in to share an invoice link.", "error");
      return;
    }
    if (!invoice || !invoice.id) {
      if (typeof onNotify === "function") onNotify("Save the invoice first.", "error");
      return;
    }
    setShareBusy(true);
    try {
      let token = "";
      const existing = await sb
        .from("invoice_shares")
        .select("id, token, created_at, expires_at, revoked_at")
        .eq("faktura", invoice.id)
        .is("revoked_at", null)
        .order("created_at", { ascending: false })
        .limit(5);
      if (!existing.error) {
        const active = pickActiveShare(existing.data, new Date());
        if (active) token = active.token;
      }
      if (!token) {
        const snapshot = buildShareSnapshot(
          {
            ...(companyProfile || {}),
            companyName: supplierName.trim() || companyProfile.companyName,
            ico: supplierIco.trim() || companyProfile.ico,
            address: supplierAddress.trim() || companyProfile.address,
          },
          { iban: ibanValid ? normalizeIban(iban) : "", ibanValid }
        );
        const { data, error } = await sb.rpc("invoice_create_share", {
          invoice_id: invoice.id,
          share_snapshot: snapshot,
        });
        if (error) {
          if (typeof onNotify === "function") onNotify(error.message || "Share failed.", "error");
          return;
        }
        token = data && data.token;
      }
      if (!token) {
        if (typeof onNotify === "function") onNotify("Share failed.", "error");
        return;
      }
      const link = buildShareLink(token);
      setShareLink(link);
      try {
        await navigator.clipboard.writeText(link);
        if (typeof onNotify === "function") onNotify("Invoice link copied - send it to the client.", "success");
      } catch {
        if (typeof onNotify === "function") onNotify("Invoice link created - copy it below.", "success");
      }
    } catch {
      if (typeof onNotify === "function") onNotify("Share failed.", "error");
    } finally {
      setShareBusy(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  /* D110 A3a: stazeni PDF faktury. Generuje hand-rolled PDF 1.4
     (src/data/invoicePdf.js), QR kod se vlozi vektorove z matice SPD
     platby - bez QR se faktura vygeneruje take, jen bez platebniho kodu. */
  const handleDownloadPdf = () => {
    try {
      const bytes = buildInvoicePdf(invoice, {
        profile: {
          ...(companyProfile || {}),
          companyName: supplierName.trim() || companyProfile.companyName,
          ico: supplierIco.trim() || companyProfile.ico,
          address: supplierAddress.trim() || companyProfile.address,
          iban: ibanValid ? normalizeIban(iban) : companyProfile.iban,
        },
        client,
        qrMatrix: qrData.matrix,
      });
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
      if (typeof onNotify === "function") onNotify("Invoice PDF downloaded", "success");
    } catch (err) {
      if (typeof onNotify === "function") {
        onNotify("PDF could not be generated: " + ((err && err.message) || "unknown error"), "error");
      }
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      aria-labelledby="invoice-qr-title"
    >
      <DialogTitle id="invoice-qr-title" sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        <QrCode size={20} aria-hidden="true" />
        QR Payment & Invoice {invNo || ""}
      </DialogTitle>
      <DialogContent>
        <div className="form-stack invoice-print-sheet form-stack--pt">
          <div className="invoice-sheet-header">
            <div>
              <div className="app-label">Supplier</div>
              <strong>{supplierName.trim() || "Configure supplier below"}</strong>
              {supplierIco.trim() ? (
                <div className="app-kpi-hint">
                  ICO: {supplierIco.trim()}
                  {companyProfile.dic ? " | DIC: " + companyProfile.dic : ""}
                </div>
              ) : null}
              {supplierAddress.trim() ? (
                <div className="app-kpi-hint">{supplierAddress.trim()}</div>
              ) : null}
            </div>
            <div>
              <div className="app-label">Bill to</div>
              <strong>{clientName}</strong>
              {clientIco ? <div className="app-kpi-hint">ICO: {clientIco}</div> : null}
            </div>
          </div>

          <div className="form-stats">
            <div className="form-stat">
              <span className="form-stat__label">Amount</span>
              <span className="form-stat__value">{money(amount, currency)}</span>
            </div>
            <div className="form-stat">
              <span className="form-stat__label">Variable symbol</span>
              <span className="form-stat__value">{vsDigits || "None"}</span>
            </div>
            <div className="form-stat">
              <span className="form-stat__label">Issued / Due</span>
              <span className="form-stat__value form-stat__value--sm">
                {(issuedDate || "-") + " / " + (dueDate || "-")}
              </span>
            </div>
          </div>

          {currency !== "CZK" && invoice?.data?.kurzCzk ? (
            <div className="app-kpi-hint">
              Historical rate: 1 {currency} = {invoice.data.kurzCzk} CZK on {invoice.data.kurzDatum}; invoice equivalent {money(invoice.data.castkaCzk)}.
            </div>
          ) : null}

          {invDesc ? (
            <div className="app-card app-card--flat">
              <div className="app-label">Description</div>
              <div className="mt-4">{invDesc}</div>
            </div>
          ) : null}

          <div className="invoice-qr-box">
            {qrData.svg ? (
              <div className="invoice-qr-canvas">
                <svg
                  width="184"
                  height="184"
                  viewBox={qrData.svg.viewBox}
                  role="img"
                  aria-label="Czech QR payment code"
                  shapeRendering="crispEdges"
                >
                  <rect width="100%" height="100%" fill="#ffffff" />
                  <path d={qrData.svg.path} fill="#090b10" />
                </svg>
              </div>
            ) : (
              <div className="invoice-qr-placeholder">
                Enter a valid Czech/EU IBAN below to generate the QR payment code.
              </div>
            )}
            <div className="invoice-qr-meta">
              <div className="app-label">SPD*1.0 Payload</div>
              <code className="invoice-qr-code">
                {qrData.spd || (iban && !ibanValid ? "Invalid IBAN checksum" : "IBAN required")}
              </code>
              {ibanValid ? (
                <div className="app-kpi-hint">IBAN: {formatIbanPretty(iban)}</div>
              ) : null}
            </div>
          </div>

          <div className="app-card app-card--flat no-print">
            <div className="form-stack">
              <div className="app-label">Your bank &amp; supplier settings (saved on device)</div>
              <TextField
                label="Bank IBAN"
                placeholder="CZ65 0800 0000 1920 0014 5399"
                value={iban}
                onChange={(e) => setIban(e.target.value)}
                error={Boolean(iban.trim() && !ibanValid)}
                helperText={
                  iban.trim() && !ibanValid
                    ? "Enter a valid IBAN (e.g. CZ6508000000192000145399)"
                    : "Used for SPD*1.0 QR payment codes"
                }
              />
              <div className="form-stats">
                <TextField
                  label="Supplier name"
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                />
                <TextField
                  label="Supplier ICO"
                  value={supplierIco}
                  onChange={(e) => setSupplierIco(e.target.value)}
                />
              </div>
              <TextField
                label="Supplier address"
                value={supplierAddress}
                onChange={(e) => setSupplierAddress(e.target.value)}
              />
              <div className="form-actions-bar">
                <Button variant="outlined" onClick={handleSaveBankProfile}>
                  Save bank details
                </Button>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
      {shareLink ? (
        <div className="invoice-share-link no-print invoice-share-link--pad">
          <div className="app-label">Invoice link for the client</div>
          <code className="invoice-share-link__url invoice-share-link__url--wrap">
            {shareLink}
          </code>
        </div>
      ) : null}
      <DialogActions className="record-form__actions no-print">
        <Button
          variant="outlined"
          disabled={!qrData.spd}
          startIcon={copied ? <Check size={16} /> : <Copy size={16} />}
          onClick={handleCopySpd}
        >
          {copied ? "Copied" : "Copy SPD"}
        </Button>
        <Button
          variant="outlined"
          startIcon={<FileDown size={16} />}
          onClick={handleDownloadPdf}
        >
          Download PDF
        </Button>
        <Button
          variant="outlined"
          disabled={shareBusy}
          startIcon={<Share2 size={16} />}
          onClick={handleShareLink}
        >
          {shareBusy ? "Sharing..." : shareLink ? "Copy invoice link" : "Share invoice link"}
        </Button>
        <Button
          variant="outlined"
          startIcon={<Printer size={16} />}
          onClick={handlePrint}
        >
          Print invoice
        </Button>
        <Button variant="contained" onClick={onClose}>
          Done
        </Button>
      </DialogActions>
    </Dialog>
  );
}
