/* D107 - karta firemniho profilu a fakturacniho nastaveni v Settings.
   UI anglicky, komentare cesky bez diakritiky, pouze ASCII a zadna zelena. */
import { useEffect, useState } from "react";
import Button from "./ui/Button";
import TextField from "./ui/TextField";
import { Building2, Check, RotateCcw } from "lucide-react";
import Card from "./Card";
import { useStore } from "../data/store";
import {
  COMPANY_PROFILE_EVENT,
  hasCompanyProfileData,
  normalizeCompanyProfile,
  readCompanyProfile,
  resetCompanyProfile,
  validateCompanyProfile,
  writeCompanyProfile,
} from "../data/companyProfile";
import { formatIbanPretty, validateIban } from "../data/qr";
import { validateIco, validateDic } from "../data/czBusinessIds";

function toFormState(profile) {
  const p = normalizeCompanyProfile(profile);
  return {
    companyName: p.companyName,
    ownerName: p.ownerName,
    ico: p.ico,
    dic: p.dic,
    iban: p.iban,
    address: p.address,
    email: p.email,
    vatPayer: Boolean(p.vatPayer),
    defaultRateCzk: p.defaultRateCzk !== null ? String(p.defaultRateCzk) : "",
    invoicePrefix: p.invoicePrefix,
  };
}

export default function CompanyProfileCard() {
  const { user } = useStore();
  const userId = user?.id ?? null;
  return (
    <CompanyProfileCardForUser
      key={userId === null ? "guest" : "user:" + userId}
      userId={userId}
    />
  );
}

function CompanyProfileCardForUser({ userId }) {
  const { notify } = useStore();
  const [form, setForm] = useState(() => toFormState(readCompanyProfile(undefined, userId)));
  const [errors, setErrors] = useState({});
  const [savedFlag, setSavedFlag] = useState(false);

  useEffect(() => {
    const sync = () => {
      setForm(toFormState(readCompanyProfile(undefined, userId)));
      setErrors({});
    };
    window.addEventListener(COMPANY_PROFILE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(COMPANY_PROFILE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const updateField = (key, value) => {
    setSavedFlag(false);
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleSave = (event) => {
    event.preventDefault();
    const validationErrors = validateCompanyProfile(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      if (typeof notify === "function") {
        notify("Please fix the highlighted billing fields", "error");
      }
      return;
    }
    const saved = writeCompanyProfile(form, undefined, undefined, userId);
    setForm(toFormState(saved));
    setErrors({});
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 2200);
    if (typeof notify === "function") {
      notify("Company profile saved locally", "success");
    }
  };

  const handleReset = () => {
    const cleared = resetCompanyProfile(undefined, undefined, userId);
    setForm(toFormState(cleared));
    setErrors({});
    setSavedFlag(false);
    if (typeof notify === "function") {
      notify("Company profile cleared", "info");
    }
  };

  const ibanTrimmed = form.iban.trim();
  const ibanOk = ibanTrimmed !== "" && validateIban(ibanTrimmed);
  const configured = hasCompanyProfileData(form);

  return (
    <section className="app-section" aria-labelledby="company-profile-heading">
      <div className="app-section-head">
        <h2 id="company-profile-heading">
          <Building2 size={20} aria-hidden="true" /> Company Profile &amp; Billing
        </h2>
        <span className="app-kpi-hint">
          {configured ? "Autofills QR invoices & monthly reports" : "Optional local profile"}
        </span>
      </div>

      <Card subtitle="Stored locally on this device and used to prefill QR invoices and executive reports.">
        <form className="form-stack" onSubmit={handleSave} noValidate>
          <div className="form-stats">
            <TextField
              label="Company / Studio name"
              placeholder="Studio Papayai s.r.o."
              value={form.companyName}
              onChange={(e) => updateField("companyName", e.target.value)}
            />
            <TextField
              label="Owner / Contact name"
              placeholder="Jan Novak"
              value={form.ownerName}
              onChange={(e) => updateField("ownerName", e.target.value)}
            />
          </div>

          <div className="form-stats">
            <TextField
              label="Company ID (ICO)"
              placeholder="12345678"
              value={form.ico}
              onChange={(e) => updateField("ico", e.target.value)}
              helperText={
                form.ico && !validateIco(form.ico).valid
                  ? "ICO checksum invalid"
                  : ""
              }
            />
            <TextField
              label="VAT ID (DIC)"
              placeholder="CZ12345678"
              value={form.dic}
              onChange={(e) => updateField("dic", e.target.value)}
              helperText={
                form.dic && !validateDic(form.dic).valid
                  ? "DIC format invalid"
                  : ""
              }
            />
          </div>

          <TextField
            label="Bank IBAN"
            placeholder="CZ65 0800 0000 1920 0014 5399"
            value={form.iban}
            onChange={(e) => updateField("iban", e.target.value)}
            error={Boolean(errors.iban)}
            helperText={
              errors.iban ||
              (ibanOk
                ? "Formatted: " + formatIbanPretty(ibanTrimmed)
                : "Used as default account for SPD*1.0 QR payments")
            }
          />

          <div className="form-stats">
            <TextField
              label="Registered address"
              placeholder="Vinohradska 12, 120 00 Praha 2"
              value={form.address}
              onChange={(e) => updateField("address", e.target.value)}
            />
            <TextField
              label="Billing email"
              type="email"
              placeholder="billing@studio.dev"
              value={form.email}
              onChange={(e) => updateField("email", e.target.value)}
              error={Boolean(errors.email)}
              helperText={errors.email || ""}
            />
          </div>

          <div className="form-stats">
            <TextField
              label="Default hourly rate (CZK)"
              type="number"
              inputProps={{ min: 0, step: 50 }}
              placeholder="1800"
              value={form.defaultRateCzk}
              onChange={(e) => updateField("defaultRateCzk", e.target.value)}
              error={Boolean(errors.defaultRateCzk)}
              helperText={errors.defaultRateCzk || "Reference benchmark for reports"}
            />
            <TextField
              label="Invoice prefix"
              placeholder="2026-"
              value={form.invoicePrefix}
              onChange={(e) => updateField("invoicePrefix", e.target.value)}
              helperText="Default numbering prefix"
            />
          </div>

          <label className="form-checkbox-row">
            <input
              type="checkbox"
              checked={form.vatPayer}
              onChange={(e) => updateField("vatPayer", e.target.checked)}
            />
            <span>VAT payer (Platce DPH)</span>
          </label>

          <div className="form-actions-bar">
            <Button
              type="submit"
              variant="contained"
              startIcon={savedFlag ? <Check size={16} aria-hidden="true" /> : null}
            >
              {savedFlag ? "Saved" : "Save company profile"}
            </Button>
            <Button
              type="button"
              variant="outlined"
              disabled={!configured}
              startIcon={<RotateCcw size={16} aria-hidden="true" />}
              onClick={handleReset}
            >
              Clear profile
            </Button>
          </div>
        </form>
      </Card>
    </section>
  );
}
