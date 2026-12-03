/* QR platba bez faktury (payment request): freelancer zada castku a zpravu,
   klient skenuje SPD QR kod a plati primo na ucet. IBAN a udaje se ctou
   z company profilu - stejny zdroj jako InvoiceQrModal, zadna duplikace.
   UI anglicky, komentare cesky bez diakritiky, pouze ASCII. */
import { useMemo, useState } from "react";
import Button from "./ui/Button";
import TextField from "./ui/TextField";
import { Dialog, DialogActions, DialogContent, DialogTitle } from "./ui/Dialog";
import { Check, Copy, QrCode } from "lucide-react";
import {
  buildSpdString,
  formatIbanPretty,
  generateQrMatrix,
  qrMatrixToSvgPath,
  validateIban,
} from "../data/qr";
import { readCompanyProfile } from "../data/companyProfile";
import { money } from "../data/format";

function text(val) {
  return val === null || val === undefined ? "" : String(val);
}

function clampAmount(raw) {
  const n = Number(String(raw).replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
}

export default function QrPaymentModal({ client, userId, onClose, onNotify }) {
  const profile = useMemo(() => readCompanyProfile(undefined, userId) || {}, [userId]);
  const iban = text(profile.iban);
  const ibanValid = validateIban(iban);
  const clientName = text(client && (client.jmeno || client.name)) || "payment";

  const [amountRaw, setAmountRaw] = useState("");
  const [msg, setMsg] = useState(() => "Payment " + clientName);
  const [copied, setCopied] = useState(false);

  const amount = clampAmount(amountRaw);

  const qrData = useMemo(() => {
    if (!ibanValid || amount === null) return { spd: "", svg: null, error: "" };
    try {
      const spd = buildSpdString({ acc: iban, amount, currency: "CZK", msg });
      const matrix = generateQrMatrix(spd);
      return { spd, svg: qrMatrixToSvgPath(matrix, 4), error: "" };
    } catch (err) {
      return { spd: "", svg: null, error: (err && err.message) || "Cannot generate QR." };
    }
  }, [iban, ibanValid, amount, msg]);

  const handleCopy = async () => {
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

  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth aria-labelledby="qr-payment-title">
      <DialogTitle id="qr-payment-title">
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <QrCode size={18} aria-hidden="true" />
          Payment request{client ? " - " + clientName : ""}
        </span>
      </DialogTitle>
      <DialogContent>
        {!ibanValid ? (
          <p className="form-error" role="alert">
            No valid IBAN in company profile. Set your bank account in Settings first.
          </p>
        ) : (
          <>
            <div style={{ display: "flex", gap: 12, marginTop: 8 }}>
              <TextField
                label="Amount (CZK)"
                value={amountRaw}
                onChange={(e) => setAmountRaw(e.target.value)}
                slotProps={{ htmlInput: { inputMode: "decimal", "aria-label": "Amount in CZK" } }}
                size="small"
                autoFocus
                fullWidth
              />
              <TextField
                label="Message"
                value={msg}
                onChange={(e) => setMsg(e.target.value)}
                slotProps={{ htmlInput: { "aria-label": "Payment message", maxLength: 60 } }}
                size="small"
                fullWidth
              />
            </div>
            {amountRaw !== "" && amount === null ? (
              <p className="form-error" role="alert">Amount must be a positive number.</p>
            ) : null}
            {qrData.svg ? (
              <div style={{ textAlign: "center", marginTop: 16 }}>
                <svg
                  viewBox={qrData.svg.viewBox}
                  width="200"
                  height="200"
                  role="img"
                  aria-label={"QR payment code for " + money(amount, "CZK")}
                >
                  <rect width="100%" height="100%" fill="#fff" />
                  <path d={qrData.svg.path} fill="#000" />
                </svg>
                <div style={{ fontWeight: 600, marginTop: 8 }}>{money(amount, "CZK")}</div>
                <div style={{ fontSize: 12, opacity: 0.7, marginTop: 2 }}>{formatIbanPretty(iban)}</div>
              </div>
            ) : (
              <p style={{ textAlign: "center", marginTop: 16, opacity: 0.7 }}>
                Enter an amount to generate the QR code.
              </p>
            )}
            {qrData.error ? (
              <p className="form-error" role="alert">{qrData.error}</p>
            ) : null}
          </>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        <Button
          variant="outlined"
          onClick={handleCopy}
          disabled={!qrData.spd}
          startIcon={copied ? <Check size={14} /> : <Copy size={14} />}
        >
          {copied ? "Copied" : "Copy SPD"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
