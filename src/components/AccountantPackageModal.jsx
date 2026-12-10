/* M3 - Accountant package modal: period preset + preview statistik + export
   jednoho ZIPu (ISDOC + CSV + uctenky + prehled.txt) pro ucetni. UI anglicky,
   komentare cesky bez diakritiky. */
import { useMemo, useState } from "react";
import Button from "./ui/Button";
import { Dialog, DialogActions, DialogContent, DialogTitle } from "./ui/Dialog";
import { Download, PackageOpen } from "lucide-react";
import { readCompanyProfile } from "../data/companyProfile";
import {
  PERIOD_PRESETS,
  resolvePeriod,
  planAccountantPackage,
  collectReceiptEntries,
  buildPackageSummary,
} from "../data/accountantPackage";
import { buildZip } from "../data/isdocBatch";

/* Stazeni binarniho souboru - stejny pattern jako v Cash, lokalni kopie
   protoze modal nemuze sahat na closure helpery view. */
function downloadBinary(bytes, filename, mime) {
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
    return true;
  } catch {
    return false;
  }
}

export default function AccountantPackageModal({ invoices, payments, clients, jobs, userId, onClose, notify }) {
  const say = typeof notify === "function" ? notify : () => {};
  const [preset, setPreset] = useState("this-month");
  const [busy, setBusy] = useState(false);

  const period = useMemo(() => resolvePeriod(preset, {}), [preset]);

  const profile = useMemo(() => readCompanyProfile(undefined, userId) || {}, [userId]);

  const resolvers = useMemo(() => {
    const list = Array.isArray(clients) ? clients : [];
    const jobList = Array.isArray(jobs) ? jobs : [];
    return {
      clientName: (id) => {
        const c = list.find((row) => row && row.id === id);
        return c ? c.jmeno || c.name || "" : "";
      },
      jobName: (id) => {
        const j = jobList.find((row) => row && row.id === id);
        return j ? j.nazev || j.name || "" : "";
      },
      clientById: (id) => {
        const c = list.find((row) => row && row.id === id);
        if (!c) return null;
        return {
          name: c.jmeno || c.name || "",
          ico: c.data && c.data.ico,
          dic: c.data && c.data.dic,
          address: c.mesto || "",
        };
      },
    };
  }, [clients, jobs]);

  /* Preview planu: ciste vypocty nad props, zadny vault IO - receipt pocet
     je pocet expense plateb (priloh se muze vazat vic, odhad staci). */
  const plan = useMemo(
    () =>
      planAccountantPackage({
        invoices,
        payments,
        period,
        profile,
        ...resolvers,
      }),
    [invoices, payments, period, profile, resolvers]
  );

  const stats = plan.stats || {};
  const empty = (stats.invoiceCount || 0) === 0 && (stats.paymentCount || 0) === 0;

  const exportPackage = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const receiptEntries = await collectReceiptEntries(plan.receiptRefs, { userId });
      const summary = buildPackageSummary({
        period,
        invoices: plan._invoices,
        payments: plan._payments,
        receiptCount: receiptEntries.length,
        errors: plan.errors,
      });
      const entries = [
        { filename: "prehled.txt", xml: summary },
        ...plan.entries,
        ...receiptEntries,
      ];
      if (entries.length <= 1) {
        say("Nothing to export for " + period.label + ".", "error");
        return;
      }
      const zip = buildZip(entries);
      const ok = downloadBinary(zip, "papayai-accountant-" + period.label + ".zip", "application/zip");
      if (!ok) {
        say("Download failed in this browser.", "error");
        return;
      }
      say(
        "Accountant package for " + period.label + ": " + entries.length + " files in one ZIP.",
        "success"
      );
      if (typeof onClose === "function") onClose();
    } catch {
      say("Export failed unexpectedly.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth aria-labelledby="accountant-package-title">
      <DialogTitle id="accountant-package-title">
        <span className="cmp-legend-item">
          <PackageOpen size={18} aria-hidden="true" />
          Accountant package
        </span>
      </DialogTitle>
      <DialogContent>
        <p className="form-hint">
          One ZIP for your accountant: ISDOC invoices, CSVs, receipt attachments and a period summary.
        </p>
        <div className="form-field">
          <label className="form-label" htmlFor="accountant-package-period">
            Period
          </label>
          <select
            id="accountant-package-period"
            className="form-input"
            value={preset}
            onChange={(e) => setPreset(e.target.value)}
          >
            {PERIOD_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
        <div className="form-field" aria-live="polite">
          {empty ? (
            <p className="form-hint" role="status">No invoices or payments in {period.label}.</p>
          ) : (
            <p className="form-hint" role="status">
              {period.label}: {stats.invoiceCount || 0} invoice{(stats.invoiceCount || 0) === 1 ? "" : "s"},{" "}
              {stats.paymentCount || 0} payment{(stats.paymentCount || 0) === 1 ? "" : "s"},{" "}
              {stats.receiptCount || 0} expense{(stats.receiptCount || 0) === 1 ? "" : "s"} with possible receipts
              {(stats.isdocCount || 0) > 0 ? ", " + stats.isdocCount + " ISDOC" : ""}
            </p>
          )}
        </div>
      </DialogContent>
      <DialogActions>
        <Button variant="text" size="small" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="primary"
          size="small"
          disabled={empty || busy}
          onClick={exportPackage}
        >
          <Download size={16} aria-hidden="true" />
          {busy ? "Building ZIP" : "Export ZIP"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
