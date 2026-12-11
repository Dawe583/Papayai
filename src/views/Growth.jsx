/* D104 - Growth Studio (#growth): Outreach Leads, Proposals & Contracts/Retainers.
   Pouze Apple CSS tokeny bez zelene barvy, pouze ASCII pomlcky, UI anglicky. */
import { useEffect, useMemo, useState } from "react";
import Button from "../components/ui/Button";
import TextField from "../components/ui/TextField";
import { Dialog, DialogActions, DialogContent, DialogTitle } from "../components/ui/Dialog";
import { Checkbox, FormControlLabel } from "../components/ui/Menu";
import {
  ArrowRight,
  BriefcaseBusiness,
  Check,
  Clock,
  FileText,
  Plus,
  Repeat,
  Rocket,
  Users,
} from "lucide-react";
import { useStore } from "../data/store";
import { resolveNextInvoiceNumber } from "../data/invoiceNumbering";
import { getSupabaseAsync } from "../data/client";
import { dateLabel, money, percent } from "../data/format";
import { localDate } from "../data/records";
import { readCompanyProfile } from "../data/companyProfile";
import { buildProposalPdf } from "../data/pdfProposal";
import { CONTRACT_CYCLES, CONTRACT_STATUSES, LEAD_STATUSES, PROPOSAL_STATUSES, contractFields, contractMetrics, daysUntilDate, buildFollowUpQueue, findFollowUpByIntent, snoozeFollowUpDate, leadFields, isReadOnlyImportedLead, leadFunnelStats, normalizeContract, normalizeLead, normalizeProposal, proposalFields, proposalFunnelMetrics, proposalMetrics, validateContract, validateLead, validateProposal,  } from "../data/growth";
import BigNumber from "../components/BigNumber";
import LiControlPanel from "../components/LiControlPanel";
import EmptyState from "../components/EmptyState";
import Segmented from "../components/Segmented";
import AttachmentTray from "../components/AttachmentTray";

const TAB_OPTIONS = [
  { value: "leads", label: "Leads" },
  { value: "proposals", label: "Proposals" },
  { value: "contracts", label: "Contracts" },
];

const FUNNEL_COLORS = {
  new: "var(--accent)",
  contacted: "var(--accent-2)",
  replied: "var(--accent-violet)",
  meeting: "var(--warning)",
  won: "var(--accent)",
};

const NEXT_LEAD_STAGE = {
  new: "contacted",
  contacted: "replied",
  replied: "meeting",
  meeting: "won",
};

const NEXT_PROPOSAL_STAGE = {
  draft: "sent",
  sent: "approved",
};

function labelCase(value) {
  if (!value) return "";
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function statusChipClass(status) {
  if (status === "approved" || status === "won" || status === "active") {
    return "growth-chip growth-chip--accent";
  }
  if (status === "sent" || status === "replied" || status === "contacted") {
    return "growth-chip growth-chip--sky";
  }
  if (status === "meeting" || status === "pending") {
    return "growth-chip growth-chip--warning";
  }
  if (status === "rejected" || status === "lost" || status === "ended") {
    return "growth-chip growth-chip--danger";
  }
  return "growth-chip";
}

function LeadDialog({ lead, onSave, onDelete, onClose }) {
  const isImportedLead = isReadOnlyImportedLead(lead);
  const [values, setValues] = useState(() => ({
    jmeno: (lead && lead.jmeno) || "",
    firma: (lead && lead.firma) || "",
    role: (lead && lead.role) || "",
    kontakt: (lead && lead.kontakt) || "",
    stav: (lead && lead.stav) || "new",
    hodnota: lead && Number(lead.hodnota) > 0 ? String(lead.hodnota) : "",
    zdroj: (lead && lead.zdroj) || "",
    poznamka: (lead && lead.poznamka) || "",
    nextContactAt: (lead && lead.nextContactAt) || "",
    nextContactNote: (lead && lead.nextContactNote) || "",
  }));
  const [submitted, setSubmitted] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const errors = submitted ? validateLead(values) : {};
  const set = (key) => (e) => setValues((prev) => ({ ...prev, [key]: e.target.value }));

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isImportedLead) return;
    const found = validateLead(values);
    setSubmitted(true);
    const first = ["jmeno", "stav", "hodnota", "nextContactAt"].find((k) => found[k]);
    if (first) {
      const el = e.currentTarget.elements.namedItem(first);
      if (el && el.focus) el.focus();
      return;
    }
    /* Importovane leady jsou read-only a handleSubmit pro ne vraci drive -
       puvodni isImportedLead vetev tu byla nedostupny mrtvy kod, ktery by
       navic spadl na undefined lead.data (review views low). */
    onSave(leadFields(values, lead && lead.data));
  };

  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="xs"
      aria-labelledby="lead-dialog-title"
      PaperProps={{ component: "form", onSubmit: handleSubmit, noValidate: true }}
    >
      <DialogTitle id="lead-dialog-title">
        {isImportedLead ? "Imported lead (read-only)" : lead ? "Edit lead" : "Add lead"}
      </DialogTitle>
      <DialogContent>
        <div className="record-form">
          {isImportedLead ? (
            <p className="app-kpi-hint">Imported LinkedIn lead details cannot be changed here.</p>
          ) : null}
          <TextField
            name="jmeno"
            label="Contact name"
            required
            disabled={isImportedLead}
            autoFocus={!lead}
            value={values.jmeno}
            onChange={set("jmeno")}
            error={Boolean(errors.jmeno)}
            helperText={errors.jmeno}
          />
          <TextField
            name="firma"
            label="Company"
            value={values.firma}
            onChange={set("firma")}
            disabled={isImportedLead}
          />
          <TextField
            name="role"
            label="Role"
            value={values.role}
            onChange={set("role")}
            disabled={isImportedLead}
          />
          <TextField
            name="kontakt"
            label="Email / LinkedIn"
            disabled={isImportedLead}
            value={values.kontakt}
            onChange={set("kontakt")}
          />
          <TextField
            select
            name="stav"
            label="Stage"
            disabled={isImportedLead}
            value={values.stav}
            onChange={set("stav")}
            slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
          >
            {LEAD_STATUSES.map((st) => (
              <option key={st} value={st}>
                {labelCase(st)}
              </option>
            ))}
          </TextField>
          <TextField
            name="hodnota"
            label="Estimated value (CZK)"
            disabled={isImportedLead}
            value={values.hodnota}
            onChange={set("hodnota")}
            error={Boolean(errors.hodnota)}
            helperText={errors.hodnota}
            slotProps={{ htmlInput: { inputMode: "decimal" } }}
          />
          <TextField
            name="zdroj"
            label="Source"
            placeholder="LinkedIn, Referral, Inbound..."
            disabled={isImportedLead}
            value={values.zdroj}
            onChange={set("zdroj")}
          />
          <TextField
            name="poznamka"
            label="Note"
            multiline
            disabled={isImportedLead}
            minRows={2}
            value={values.poznamka}
            onChange={set("poznamka")}
          />
          {!isImportedLead ? (
            <>
              <TextField
                type="date"
                name="nextContactAt"
                label="Next contact"
                value={values.nextContactAt}
                onChange={set("nextContactAt")}
                error={Boolean(errors.nextContactAt)}
                helperText={errors.nextContactAt}
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <TextField
                name="nextContactNote"
                label="Next step / follow-up note"
                multiline
                minRows={2}
                value={values.nextContactNote}
                onChange={set("nextContactNote")}
              />
            </>
          ) : null}
        </div>
      </DialogContent>
      <DialogActions className="record-form__actions">
        {isImportedLead ? (
          <Button onClick={onClose}>Close</Button>
        ) : confirming ? (
          <>
            <p className="record-form__confirm" role="alert">
              Delete this lead from your funnel?
            </p>
            <Button onClick={() => setConfirming(false)}>Keep lead</Button>
            <Button color="error" variant="outlined" onClick={onDelete}>
              Delete lead
            </Button>
          </>
        ) : (
          <>
            {lead ? (
              <Button color="error" onClick={() => setConfirming(true)} sx={{ marginRight: "auto" }}>
                Delete
              </Button>
            ) : null}
            <Button onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="contained">
              Save lead
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}

function ProposalDialog({ proposal, clients, onSave, onDelete, onClose, userId, onNotify }) {
  const [values, setValues] = useState(() => ({
    nazev: (proposal && proposal.nazev) || "",
    klient: (proposal && proposal.klient) || "",
    castka: proposal && Number(proposal.castka) > 0 ? String(proposal.castka) : "",
    stav: (proposal && proposal.stav) || "draft",
    platnost: (proposal && proposal.platnost) || "",
    poznamka: (proposal && proposal.poznamka) || "",
    nextContactAt: (proposal && proposal.nextContactAt) || "",
    nextContactNote: (proposal && proposal.nextContactNote) || "",
  }));
  const [submitted, setSubmitted] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const errors = submitted ? validateProposal(values) : {};
  const set = (key) => (e) => setValues((prev) => ({ ...prev, [key]: e.target.value }));

  /* Stazeni cenove nabidky jako PDF z aktualnich hodnot formulare. Klient:
     pokud values.klient odpovida existujicimu klientovi (id nebo jmeno),
     pouzije se zaznam, jinak plaintext jmeno. */
  const handlePdfDownload = () => {
    try {
      const profile = readCompanyProfile(undefined, userId);
      const found = clients.find(
        (c) => c && (c.id === values.klient || (c.jmeno || c.name) === values.klient)
      );
      const bytes = buildProposalPdf(
        {
          nazev: values.nazev,
          klient: values.klient,
          castka: Number(String(values.castka).replace(",", ".")),
          stav: values.stav,
          platnost: values.platnost,
          poznamka: values.poznamka,
        },
        { profile, client: found || null }
      );
      const blob = new Blob([bytes], { type: "application/pdf" });
      const safeName = (values.nazev || "nabidka").replace(/[^0-9A-Za-z]+/g, "-").replace(/^-+|-+$/g, "");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "cenova-nabidka-" + (safeName || "nabidka") + ".pdf";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch {
      /* PDF je doplnujici vystup - validacni chyby hlasi formular sam. */
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const found = validateProposal(values);
    setSubmitted(true);
    const first = ["nazev", "castka", "stav", "platnost", "nextContactAt"].find((k) => found[k]);
    if (first) {
      const el = e.currentTarget.elements.namedItem(first);
      if (el && el.focus) el.focus();
      return;
    }
    onSave(proposalFields(values, proposal && proposal.data));
  };

  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="xs"
      aria-labelledby="proposal-dialog-title"
      PaperProps={{ component: "form", onSubmit: handleSubmit, noValidate: true }}
    >
      <DialogTitle id="proposal-dialog-title">
        {proposal ? "Edit proposal" : "New proposal"}
      </DialogTitle>
      <DialogContent>
        <div className="record-form">
          <TextField
            name="nazev"
            label="Proposal title"
            required
            autoFocus={!proposal}
            value={values.nazev}
            onChange={set("nazev")}
            error={Boolean(errors.nazev)}
            helperText={errors.nazev}
          />
          <TextField
            name="klient"
            label="Client (name or select below)"
            value={values.klient}
            onChange={set("klient")}
            slotProps={{ htmlInput: { list: "growth-client-options" } }}
          />
          <datalist id="growth-client-options">
            {clients.map((c) => (
              <option key={c.id} value={c.jmeno || c.name || c.id} />
            ))}
          </datalist>
          <TextField
            name="castka"
            label="Amount (CZK)"
            value={values.castka}
            onChange={set("castka")}
            error={Boolean(errors.castka)}
            helperText={errors.castka}
            slotProps={{ htmlInput: { inputMode: "decimal" } }}
          />
          <TextField
            select
            name="stav"
            label="Status"
            value={values.stav}
            onChange={set("stav")}
            slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
          >
            {PROPOSAL_STATUSES.map((st) => (
              <option key={st} value={st}>
                {labelCase(st)}
              </option>
            ))}
          </TextField>
          <TextField
            type="date"
            name="platnost"
            label="Valid until"
            value={values.platnost}
            onChange={set("platnost")}
            error={Boolean(errors.platnost)}
            helperText={errors.platnost}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            name="poznamka"
            label="Note"
            multiline
            minRows={2}
            value={values.poznamka}
            onChange={set("poznamka")}
          />
          <TextField
            type="date"
            name="nextContactAt"
            label="Next contact"
            value={values.nextContactAt}
            onChange={set("nextContactAt")}
            error={Boolean(errors.nextContactAt)}
            helperText={errors.nextContactAt}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            name="nextContactNote"
            label="Next step / follow-up note"
            multiline
            minRows={2}
            value={values.nextContactNote}
            onChange={set("nextContactNote")}
          />
        </div>
        {/* Podepsana nabidka / korespondence jako priloha. Uloziste je offline
            vault klicovany "proposal:<id>"; pri vytvareni nabidka jeste nema
            id, proto se tray ukaze az pri editaci (pattern z PaymentForm). */}
        {proposal && proposal.id != null ? (
          <AttachmentTray entityType="proposal" entityId={proposal.id} onNotify={onNotify} />
        ) : (
          <p style={{ margin: "8px 0 0", fontSize: "0.8rem", opacity: 0.7 }}>
            Save the proposal first to attach files.
          </p>
        )}
      </DialogContent>
      <DialogActions className="record-form__actions">
        {confirming ? (
          <>
            <p className="record-form__confirm" role="alert">
              Delete this proposal?
            </p>
            <Button onClick={() => setConfirming(false)}>Keep proposal</Button>
            <Button color="error" variant="outlined" onClick={onDelete}>
              Delete proposal
            </Button>
          </>
        ) : (
          <>
            {proposal ? (
              <Button color="error" onClick={() => setConfirming(true)} sx={{ marginRight: "auto" }}>
                Delete
              </Button>
            ) : null}
            <Button onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="contained">
              Save proposal
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}

function ContractDialog({ contract, clients, onSave, onDelete, onClose, onNotify }) {
  const [values, setValues] = useState(() => ({
    nazev: (contract && contract.nazev) || "",
    klient: (contract && contract.klient) || "",
    castka: contract && Number(contract.castka) > 0 ? String(contract.castka) : "",
    cyklus: (contract && contract.cyklus) || "monthly",
    zacatek: (contract && contract.zacatek) || localDate(),
    konec: (contract && contract.konec) || "",
    stav: (contract && contract.stav) || "active",
    poznamka: (contract && contract.poznamka) || "",
    autoIssue: Boolean(contract && contract.data && contract.data.autoIssue),
  }));
  const [submitted, setSubmitted] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const errors = submitted ? validateContract(values) : {};
  const set = (key) => (e) => setValues((prev) => ({ ...prev, [key]: e.target.value }));

  const handleSubmit = (e) => {
    e.preventDefault();
    const found = validateContract(values);
    setSubmitted(true);
    const first = ["nazev", "castka", "cyklus", "stav", "zacatek", "konec"].find((k) => found[k]);
    if (first) {
      const el = e.currentTarget.elements.namedItem(first);
      if (el && el.focus) el.focus();
      return;
    }
    onSave(contractFields(values, contract && contract.data));
  };

  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="xs"
      aria-labelledby="contract-dialog-title"
      PaperProps={{ component: "form", onSubmit: handleSubmit, noValidate: true }}
    >
      <DialogTitle id="contract-dialog-title">
        {contract ? "Edit contract" : "New contract"}
      </DialogTitle>
      <DialogContent>
        <div className="record-form">
          <TextField
            name="nazev"
            label="Contract / retainer name"
            required
            autoFocus={!contract}
            value={values.nazev}
            onChange={set("nazev")}
            error={Boolean(errors.nazev)}
            helperText={errors.nazev}
          />
          <TextField
            name="klient"
            label="Client"
            value={values.klient}
            onChange={set("klient")}
            slotProps={{ htmlInput: { list: "growth-contract-clients" } }}
          />
          <datalist id="growth-contract-clients">
            {clients.map((c) => (
              <option key={c.id} value={c.jmeno || c.name || c.id} />
            ))}
          </datalist>
          <TextField
            name="castka"
            label="Amount (CZK)"
            value={values.castka}
            onChange={set("castka")}
            error={Boolean(errors.castka)}
            helperText={errors.castka}
            slotProps={{ htmlInput: { inputMode: "decimal" } }}
          />
          <TextField
            select
            name="cyklus"
            label="Billing cycle"
            value={values.cyklus}
            onChange={set("cyklus")}
            slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
          >
            {CONTRACT_CYCLES.map((c) => (
              <option key={c} value={c}>
                {c === "one-off" ? "One-off" : labelCase(c)}
              </option>
            ))}
          </TextField>
          <TextField
            select
            name="stav"
            label="Status"
            value={values.stav}
            onChange={set("stav")}
            slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
          >
            {CONTRACT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {labelCase(st)}
              </option>
            ))}
          </TextField>
          <TextField
            type="date"
            name="zacatek"
            label="Start date"
            value={values.zacatek}
            onChange={set("zacatek")}
            error={Boolean(errors.zacatek)}
            helperText={errors.zacatek}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            type="date"
            name="konec"
            label="Renewal / end date"
            value={values.konec}
            onChange={set("konec")}
            error={Boolean(errors.konec)}
            helperText={errors.konec}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <FormControlLabel
            control={
              <Checkbox
                name="autoIssue"
                checked={Boolean(values.autoIssue)}
                onChange={(e) => setValues((prev) => ({ ...prev, autoIssue: e.target.checked }))}
              />
            }
            label="Auto-issue invoices"
          />
          {/* Opt-in automaticke vystavovani retainer faktur pri nacteni Cash
              view - bez potvrzovani, protoze souhlas je uz na smlouve. */}
          <TextField
            name="poznamka"
            label="Note"
            multiline
            minRows={2}
            value={values.poznamka}
            onChange={set("poznamka")}
          />
        </div>
        {/* Podepsana smlouva je klicovy dokument - offline vault klicovany
            "contract:<id>"; pri vytvareni smlouva jeste nema id, proto se
            tray ukaze az pri editaci (pattern z PaymentForm). */}
        {contract && contract.id != null ? (
          <AttachmentTray entityType="contract" entityId={contract.id} onNotify={onNotify} />
        ) : (
          <p style={{ margin: "8px 0 0", fontSize: "0.8rem", opacity: 0.7 }}>
            Save the contract first to attach files.
          </p>
        )}
      </DialogContent>
      <DialogActions className="record-form__actions">
        {confirming ? (
          <>
            <p className="record-form__confirm" role="alert">
              Delete this contract?
            </p>
            <Button onClick={() => setConfirming(false)}>Keep contract</Button>
            <Button color="error" variant="outlined" onClick={onDelete}>
              Delete contract
            </Button>
          </>
        ) : (
          <>
            {contract ? (
              <Button color="error" onClick={() => setConfirming(true)} sx={{ marginRight: "auto" }}>
                Delete
              </Button>
            ) : null}
            <Button onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="contained">
              Save contract
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}

export default function Growth({ intent, onConsumeIntent, onNavigate }) {
  const {
    data,
    user,
    addRecord,
    updateRecord,
    removeRecord,
    convertLeadToJob,
    revertLeadConversion,
    convertProposalToJob,
    notify,
  } = useStore();

  const [tab, setTab] = useState("leads");
  const [leadFilter, setLeadFilter] = useState("all");
  const [proposalFilter, setProposalFilter] = useState("all");
  const [contractFilter, setContractFilter] = useState("all");

  const [leadForm, setLeadForm] = useState(null);
  const [proposalForm, setProposalForm] = useState(null);
  const [contractForm, setContractForm] = useState(null);

  const today = localDate();

  const clients = useMemo(
    () => (Array.isArray(data && data.clients) ? data.clients.filter((c) => c && !c.smazano) : []),
    [data]
  );

  const leads = useMemo(
    () =>
      (Array.isArray(data && data.leads) ? data.leads : [])
        .map(normalizeLead)
        .filter((l) => l && !l.smazano),
    [data]
  );

  const proposals = useMemo(
    () =>
      (Array.isArray(data && data.proposals) ? data.proposals : [])
        .map(normalizeProposal)
        .filter((p) => p && !p.smazano),
    [data]
  );

  const contracts = useMemo(
    () =>
      (Array.isArray(data && data.contracts) ? data.contracts : [])
        .map(normalizeContract)
        .filter((c) => c && !c.smazano),
    [data]
  );

  const resolveClientLabel = (klientVal) => {
    if (!klientVal) return "No client";
    const found = clients.find((c) => c.id === klientVal);
    return found ? found.jmeno || found.name || String(klientVal) : String(klientVal);
  };

  const propStats = useMemo(() => proposalMetrics(proposals), [proposals]);
  const contractStats = useMemo(() => contractMetrics(contracts, today), [contracts, today]);
  const funnelStats = useMemo(() => leadFunnelStats(leads), [leads]);
  const followUps = useMemo(() => buildFollowUpQueue(leads, proposals, today), [leads, proposals, today]);
  const propFunnel = useMemo(
    () => proposalFunnelMetrics(proposals, data && data.jobs),
    [proposals, data]
  );

  const filteredLeads = useMemo(() => {
    if (leadFilter === "all") return leads;
    return leads.filter((l) => l.stav === leadFilter);
  }, [leads, leadFilter]);

  const filteredProposals = useMemo(() => {
    if (proposalFilter === "all") return proposals;
    return proposals.filter((p) => p.stav === proposalFilter);
  }, [proposals, proposalFilter]);

  const filteredContracts = useMemo(() => {
    if (contractFilter === "expiring") {
      return contracts.filter((c) => {
        if (c.stav !== "active" || !c.konec) return false;
        const d = daysUntilDate(c.konec, today);
        return d !== null && d >= 0 && d <= 30;
      });
    }
    if (contractFilter === "all") return contracts;
    return contracts.filter((c) => c.stav === contractFilter);
  }, [contracts, contractFilter, today]);

  const saveLead = (fields) => {
    if (leadForm?.lead && isReadOnlyImportedLead(leadForm.lead)) return;
    if (leadForm && leadForm.lead) updateRecord("leads", leadForm.lead.id, fields);
    else addRecord("leads", fields);
    setLeadForm(null);
  };

  const deleteLead = () => {
    if (!leadForm?.lead || isReadOnlyImportedLead(leadForm.lead)) return;
    removeRecord("leads", leadForm.lead.id);
    setLeadForm(null);
  };

  const saveProposal = (fields) => {
    if (proposalForm && proposalForm.proposal) updateRecord("proposals", proposalForm.proposal.id, fields);
    else addRecord("proposals", fields);
    setProposalForm(null);
  };

  const deleteProposal = () => {
    if (proposalForm && proposalForm.proposal) removeRecord("proposals", proposalForm.proposal.id);
    setProposalForm(null);
  };

  const openFollowUp = (item) => {
    if (item.type === "lead") setLeadForm({ lead: item.record });
    else setProposalForm({ proposal: item.record });
  };

  useEffect(() => {
    if (intent?.type !== "openFollowUp") return;
    const item = findFollowUpByIntent(followUps, intent);
    if (item) {
      if (item.type === "lead") {
        setTab("leads");
        setLeadForm({ lead: item.record });
      } else {
        setTab("proposals");
        setProposalForm({ proposal: item.record });
      }
    }
    if (typeof onConsumeIntent === "function") onConsumeIntent();
  }, [intent, onConsumeIntent, followUps]);

  const setFollowUpDate = (item, nextContactAt) => {
    const data = { ...(item.record.data || {}) };
    if (nextContactAt) data.nextContactAt = nextContactAt;
    else delete data.nextContactAt;
    updateRecord(item.type === "lead" ? "leads" : "proposals", item.id, { data });
  };

  const saveContract = (fields) => {
    if (contractForm && contractForm.contract) updateRecord("contracts", contractForm.contract.id, fields);
    else addRecord("contracts", fields);
    setContractForm(null);
  };

  const deleteContract = () => {
    if (contractForm && contractForm.contract) removeRecord("contracts", contractForm.contract.id);
    setContractForm(null);
  };

  const handleAdvanceLead = (lead) => {
    if (isReadOnlyImportedLead(lead)) return;
    const nextStage = NEXT_LEAD_STAGE[lead.stav];
    if (!nextStage) return;
    updateRecord("leads", lead.id, { stav: nextStage });
  };

  const handleAdvanceProposal = (prop) => {
    const nextStage = NEXT_PROPOSAL_STAGE[prop.stav];
    if (!nextStage) return;
    /* Timestampy pro funnel: sentAt pri odeslani, decidedAt pri rozhodnuti
       zakaznikem - jinak nejde spocitat avg time-to-decision. */
    const stamp = {};
    if (nextStage === "sent" && !(prop.data && prop.data.sentAt)) stamp.sentAt = today;
    if (nextStage === "approved" || nextStage === "rejected") stamp.decidedAt = today;
    updateRecord("proposals", prop.id, {
      stav: nextStage,
      data: { ...(prop.data || {}), stav: nextStage, ...stamp },
    });
  };

  const funnelBarTotal = funnelStats.stages.reduce((sum, s) => sum + s.count, 0);

  return (
    <div className="growth-shell">
      {/* D110 C2: control surface pro LI hunting (pause/resume, rozpocty, fronta) */}
      <LiControlPanel userId={user && user.id} notify={notify} />
      {/* 3 Apple KPI karty pro Growth Studio */}
      <div
        className="app-grid g-auto-grid"
      >
        <BigNumber
          value={money(propStats.openValue)}
          label="Open Proposals Value"
          valueClassName="kpi-amount"
          hint={
            propStats.winRate !== null
              ? propStats.openCount + " open | " + percent(propStats.winRate) + " win rate"
              : propStats.openCount + (propStats.openCount === 1 ? " open proposal" : " open proposals")
          }
          tone="blue"
          icon={FileText}
        />
        <BigNumber
          value={money(contractStats.monthlyRecurring)}
          label="Monthly Retainers"
          valueClassName="kpi-amount"
          hint={
            contractStats.expiringSoon.length > 0
              ? contractStats.activeCount +
                " active | " +
                contractStats.expiringSoon.length +
                " renewing in 30d"
              : contractStats.activeCount +
                (contractStats.activeCount === 1 ? " active contract" : " active contracts")
          }
          tone="violet"
          icon={Repeat}
        />
        <BigNumber
          value={funnelStats.activeTotal}
          label="Active Leads Funnel"
          hint={funnelStats.won + " won | " + money(funnelStats.totalValue) + " pipeline"}
          tone="cyan"
          icon={Users}
        />
      </div>

      <section className="growth-funnel-card" aria-label="Follow-up queue">
        <div className="growth-toolbar">
          <h2 className="section-title">Follow-up queue</h2>
          {followUps.length > 0 ? (
            <span className="growth-chip">{followUps.length} scheduled</span>
          ) : null}
        </div>
        {followUps.length === 0 ? (
          <EmptyState
            title="No follow-ups scheduled."
            detail="Set a next contact date on an active lead or proposal."
            icon={Clock}
          />
        ) : (
          <div className="app-list">
            {followUps.map((item) => (
              <div className="growth-row" key={item.type + ":" + item.id}>
                <button type="button" className="growth-row__main" onClick={() => openFollowUp(item)}>
                  <span className="growth-row__title">{item.title}</span>
                  <span className="growth-row__sub">
                    <span className={statusChipClass(item.bucket === "overdue" ? "lost" : item.bucket === "due" ? "meeting" : "contacted")}>
                      {item.bucket === "due" ? "Due today" : labelCase(item.bucket)}
                    </span>
                    <span>{item.type === "lead" ? "Lead" : "Proposal"}</span>
                    <span>{dateLabel(item.date)}</span>
                    {item.record.nextContactNote ? <span>{item.record.nextContactNote}</span> : null}
                  </span>
                </button>
                <div className="growth-row__actions">
                  <Button
                    variant="text"
                    size="small"
                    aria-label={`Open follow-up for ${item.title}`}
                    onClick={() => openFollowUp(item)}
                  >
                    Open
                  </Button>
                  <Button
                    variant="outlined"
                    size="small"
                    aria-label={`Snooze follow-up for ${item.title} by 7 days`}
                    onClick={() => setFollowUpDate(item, snoozeFollowUpDate(today, item.date))}
                  >
                    Snooze 7 days
                  </Button>
                  <Button
                    variant="contained"
                    size="small"
                    aria-label={`Mark ${item.title} follow-up done`}
                    onClick={() => setFollowUpDate(item, null)}
                  >
                    Done
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Prepinac sekci Leads | Proposals | Contracts */}
      <div className="growth-toolbar">
        <Segmented
          label="Growth Studio sections"
          options={TAB_OPTIONS}
          value={tab}
          onChange={setTab}
        />
        {tab === "leads" ? (
          <Button
            variant="contained"
            startIcon={<Plus size={18} aria-hidden="true" />}
            onClick={() => setLeadForm({ lead: null })}
          >
            Add Lead
          </Button>
        ) : tab === "proposals" ? (
          <Button
            variant="contained"
            startIcon={<Plus size={18} aria-hidden="true" />}
            onClick={() => setProposalForm({ proposal: null })}
          >
            New Proposal
          </Button>
        ) : (
          <Button
            variant="contained"
            startIcon={<Plus size={18} aria-hidden="true" />}
            onClick={() => setContractForm({ contract: null })}
          >
            New Contract
          </Button>
        )}
      </div>

      {/* LEADS TAB */}
      {tab === "leads" ? (
        <section className="growth-shell" aria-label="Outreach Leads">
          <div className="growth-funnel-card">
            <div className="app-section-head mb-0">
              <h2>Outreach Funnel</h2>
              <span className="app-kpi-hint">New → Contacted → Replied → Meeting → Won</span>
            </div>

            <div className="growth-funnel-bar" role="img" aria-label="Leads funnel distribution">
              {funnelBarTotal === 0 ? (
                <div className="growth-funnel-bar__empty" />
              ) : (
                funnelStats.stages
                  .filter((s) => s.count > 0)
                  .map((s) => (
                    <div
                      key={s.key}
                      className="growth-funnel-bar__seg"
                      title={s.label + ": " + s.count}
                      style={{
                        width: (s.count / funnelBarTotal) * 100 + "%",
                        background: FUNNEL_COLORS[s.key] || "var(--accent)",
                      }}
                    />
                  ))
              )}
            </div>

            <div className="growth-funnel-steps">
              {funnelStats.stages.map((s) => {
                const active = leadFilter === s.key;
                return (
                  <button
                    key={s.key}
                    type="button"
                    className={"growth-funnel-step" + (active ? " is-active" : "")}
                    aria-pressed={active}
                    onClick={() => setLeadFilter(active ? "all" : s.key)}
                  >
                    <span className="growth-funnel-step__top">
                      <span
                        className="growth-funnel-step__dot"
                        style={{ background: FUNNEL_COLORS[s.key] || "var(--accent)" }}
                      />
                      {s.label}
                    </span>
                    <span className="growth-funnel-step__count">{s.count}</span>
                    <span className="growth-funnel-step__val money-value">{money(s.value)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="filter-pills" role="group" aria-label="Filter leads by stage">
            {["all", ...LEAD_STATUSES].map((st) => {
              const count = st === "all" ? leads.length : funnelStats[st] || 0;
              return (
                <button
                  key={st}
                  type="button"
                  className="filter-pill"
                  aria-pressed={leadFilter === st}
                  onClick={() => setLeadFilter(st)}
                >
                  <span>{st === "all" ? "All" : labelCase(st)}</span>
                  <span className="filter-pill__count">{count}</span>
                </button>
              );
            })}
          </div>

          {leads.length === 0 ? (
            <EmptyState
              title="No outreach leads yet."
              detail="Add manual prospects or sign in to sync read-only LinkedIn leads."
              icon={Rocket}
              action={{ label: "Add Lead", onClick: () => setLeadForm({ lead: null }) }}
            />
          ) : filteredLeads.length === 0 ? (
            <EmptyState title="No leads in this stage." detail="Leads move here when their stage changes." icon={Users} />
          ) : (
            <div className="app-list">
              {filteredLeads.map((lead) => {
                const isImportedLead = isReadOnlyImportedLead(lead);
                const nextStage = isImportedLead ? null : NEXT_LEAD_STAGE[lead.stav];
                const convertedJobId = lead.data && lead.data.convertedJobId;
                return (
                  <div className="growth-row" key={lead.id}>
                    <button
                      type="button"
                      className="growth-row__main"
                      onClick={() => setLeadForm({ lead })}
                      aria-label={
                        (isImportedLead ? "View imported lead " : "Edit lead ") + (lead.jmeno || lead.firma)
                      }
                    >
                      <span className="growth-row__title">
                        {lead.jmeno || lead.firma || "Unnamed lead"}
                        {lead.firma && lead.jmeno && lead.firma !== lead.jmeno
                          ? " - " + lead.firma
                          : ""}
                      </span>
                      <span className="growth-row__sub">
                        <span className={statusChipClass(lead.stav)}>{labelCase(lead.stav)}</span>
                        {lead.role ? <span>{lead.role}</span> : null}
                        {lead.zdroj ? <span>{lead.zdroj}</span> : null}
                        {lead.hodnota > 0 ? (
                          <span className="money-value">{money(lead.hodnota)}</span>
                        ) : null}
                      </span>
                    </button>

                    <div className="growth-row__actions">
                      {nextStage ? (
                        <button
                          type="button"
                          className="growth-step-btn"
                          onClick={() => handleAdvanceLead(lead)}
                        >
                          <ArrowRight size={14} aria-hidden="true" />
                          {labelCase(nextStage)}
                        </button>
                      ) : null}

                      {convertedJobId ? (
                        <>
                        <button
                          type="button"
                          className="growth-chip growth-chip--accent"
                          onClick={() =>
                            typeof onNavigate === "function" &&
                            onNavigate("jobs", { type: "openJob", jobId: convertedJobId })
                          }
                        >
                          <Check size={13} aria-hidden="true" />
                          Converted
                        </button>
                        <button
                          type="button"
                          className="growth-chip"
                          title="Undo conversion - removes the created job and returns the lead to the pipeline"
                          onClick={() => {
                            const result = revertLeadConversion(lead.id);
                            if (result && !result.ok && result.error) notify(result.error, "error");
                          }}
                        >
                          Undo
                        </button>
                        </>
                      ) : !isImportedLead ? (
                        <button
                          type="button"
                          className="growth-step-btn growth-step-btn--primary"
                          onClick={() => {
                            if (!isReadOnlyImportedLead(lead)) convertLeadToJob(lead.id);
                          }}
                        >
                          <BriefcaseBusiness size={14} aria-hidden="true" />
                          Convert to Client &amp; Job
                        </button>
                      ) : (
                        <span className="app-kpi-hint">Imported (read-only)</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ) : null}

      {/* PROPOSALS TAB */}
      {tab === "proposals" ? (
        <section className="growth-shell" aria-label="Proposals">
          {/* W18: konverzni funnel nabidek - win rate, avg time-to-decision, cenova pasma */}
          <section className="growth-funnel-card" aria-label="Proposal conversion funnel">
            <div className="growth-toolbar">
              <h2 className="section-title">Conversion funnel</h2>
              {propFunnel.winRate !== null ? (
                <span className="growth-chip">
                  Win rate: {percent(propFunnel.winRate)} ({propFunnel.won} of {propFunnel.won + propFunnel.lost})
                  {propFunnel.avgDaysToDecision !== null
                    ? " - avg " + propFunnel.avgDaysToDecision + " days to decision"
                    : ""}
                </span>
              ) : null}
            </div>
            {propFunnel.sent === 0 ? (
              <EmptyState
                title="No proposals sent yet."
                detail="Send your first proposal to start tracking conversion rate and time-to-decision. Proposals start from a lead."
                icon={FileText}
                action={{ label: "Add Lead", onClick: () => setLeadForm({ lead: null }) }}
              />
            ) : (
              <div>
                <div className="growth-funnel-bar">
                  {[
                    { key: "won", count: propFunnel.won, color: "var(--accent)" },
                    { key: "pending", count: propFunnel.pending, color: "var(--warning)" },
                    { key: "lost", count: propFunnel.lost, color: "var(--danger)" },
                  ]
                    .filter((seg) => seg.count > 0)
                    .map((seg) => (
                      <div
                        key={seg.key}
                        className="growth-funnel-bar__seg"
                        title={labelCase(seg.key) + ": " + seg.count}
                        style={{ width: (seg.count / propFunnel.sent) * 100 + "%", background: seg.color }}
                      />
                    ))}
                </div>
                <div className="growth-funnel-steps">
                  {[
                    { key: "sent", label: "Sent", count: propFunnel.sent, value: propFunnel.sentValue },
                    { key: "won", label: "Won", count: propFunnel.won, value: propFunnel.wonValue },
                    { key: "pending", label: "Pending", count: propFunnel.pending, value: propFunnel.totalPipelineValue },
                    { key: "lost", label: "Lost", count: propFunnel.lost, value: propFunnel.lostValue },
                  ].map((step) => (
                    <div key={step.key} className="growth-funnel-step" aria-label={step.label}>
                      <span className="growth-funnel-step__top">
                        <span
                          className="growth-funnel-step__dot"
                          style={{
                            background:
                              step.key === "won"
                                ? "var(--accent)"
                                : step.key === "pending"
                                  ? "var(--warning)"
                                  : step.key === "lost"
                                    ? "var(--danger)"
                                    : "var(--accent-2)",
                          }}
                        />
                        {step.label}
                      </span>
                      <span className="growth-funnel-step__count">{step.count}</span>
                      <span className="growth-funnel-step__val money-value">
                        {money(step.value || 0)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="app-kpi-hint mt-3s">
                  {["small", "medium", "large"]
                    .filter((band) => propFunnel.byValueBand[band].sent > 0)
                    .map((band) =>
                      labelCase(band) +
                      " deals: " +
                      (propFunnel.byValueBand[band].winRate !== null
                        ? percent(propFunnel.byValueBand[band].winRate) + " win rate"
                        : "no decisions yet") +
                      " (" +
                      propFunnel.byValueBand[band].won +
                      "/" +
                      propFunnel.byValueBand[band].sent +
                      ")"
                    )
                    .join(" | ") || "No decided proposals yet."}
                </div>
              </div>
            )}
          </section>
          <div className="filter-pills" role="group" aria-label="Filter proposals by status">
            {["all", ...PROPOSAL_STATUSES].map((st) => {
              const count =
                st === "all"
                  ? proposals.length
                  : proposals.filter((p) => p.stav === st).length;
              return (
                <button
                  key={st}
                  type="button"
                  className="filter-pill"
                  aria-pressed={proposalFilter === st}
                  onClick={() => setProposalFilter(st)}
                >
                  <span>{st === "all" ? "All" : labelCase(st)}</span>
                  <span className="filter-pill__count">{count}</span>
                </button>
              );
            })}
          </div>

          {proposals.length === 0 ? (
            <EmptyState
              title="No proposals yet."
              detail="Create a quote and convert approved proposals into active jobs with a 50% deposit invoice."
              icon={FileText}
              action={{ label: "New Proposal", onClick: () => setProposalForm({ proposal: null }) }}
            />
          ) : filteredProposals.length === 0 ? (
            <EmptyState title="No matching proposals." icon={FileText} />
          ) : (
            <div className="app-list">
              {filteredProposals.map((p) => {
                const nextStage = NEXT_PROPOSAL_STAGE[p.stav];
                const convertedJobId = p.data && p.data.convertedJobId;
                return (
                  <div className="growth-row" key={p.id}>
                    <button
                      type="button"
                      className="growth-row__main"
                      onClick={() => setProposalForm({ proposal: p })}
                      aria-label={"Edit proposal " + p.nazev}
                    >
                      <span className="growth-row__title">{p.nazev || "Untitled proposal"}</span>
                      <span className="growth-row__sub">
                        <span className={statusChipClass(p.stav)}>{labelCase(p.stav)}</span>
                        <span>{resolveClientLabel(p.klient)}</span>
                        <span className="money-value">{money(p.castka)}</span>
                        {p.platnost ? <span>Valid until {dateLabel(p.platnost)}</span> : null}
                      </span>
                    </button>

                    <div className="growth-row__actions">
                      {nextStage ? (
                        <button
                          type="button"
                          className="growth-step-btn"
                          onClick={() => handleAdvanceProposal(p)}
                        >
                          <ArrowRight size={14} aria-hidden="true" />
                          {labelCase(nextStage)}
                        </button>
                      ) : null}

                      {convertedJobId ? (
                        <button
                          type="button"
                          className="growth-chip growth-chip--accent"
                          onClick={() =>
                            typeof onNavigate === "function" &&
                            onNavigate("jobs", { type: "openJob", jobId: convertedJobId })
                          }
                        >
                          <Check size={13} aria-hidden="true" />
                          Job Created
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="growth-step-btn growth-step-btn--primary"
                          onClick={async () => {
                            /* D110: zalohova faktura dostane cislo ze serverove
                               sekvence (RPC dalsi_cislo_zalohy), offline
                               fallback scanuje existujici faktury. */
                            const sb = user && user.id ? await getSupabaseAsync() : null;
                            const fetchServer = sb
                              ? async () => {
                                  const { data: rpcData, error } = await sb.rpc("dalsi_cislo_zalohy");
                                  if (error) return null;
                                  return typeof rpcData === "string" ? rpcData : null;
                                }
                              : undefined;
                            const depositInvoiceNumber = await resolveNextInvoiceNumber(
                              data && data.invoices,
                              { deposit: true, fetchServer }
                            );
                            convertProposalToJob(p.id, {
                              withDepositInvoice: true,
                              depositPercent: 50,
                              depositInvoiceNumber,
                            });
                          }}
                        >
                          <BriefcaseBusiness size={14} aria-hidden="true" />
                          Convert to Job + Deposit
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ) : null}

      {/* CONTRACTS TAB */}
      {tab === "contracts" ? (
        <section className="growth-shell" aria-label="Contracts and retainers">
          <div className="filter-pills" role="group" aria-label="Filter contracts">
            {[
              { id: "all", label: "All" },
              { id: "active", label: "Active" },
              { id: "pending", label: "Pending" },
              { id: "ended", label: "Ended" },
              { id: "expiring", label: "Expiring <= 30d" },
            ].map((item) => {
              const count =
                item.id === "all"
                  ? contracts.length
                  : item.id === "expiring"
                    ? contractStats.expiringSoon.length
                    : contracts.filter((c) => c.stav === item.id).length;
              const warnClass =
                item.id === "expiring" && count > 0 ? " filter-pill--warning" : "";
              return (
                <button
                  key={item.id}
                  type="button"
                  className={"filter-pill" + warnClass}
                  aria-pressed={contractFilter === item.id}
                  onClick={() => setContractFilter(item.id)}
                >
                  <span>{item.label}</span>
                  <span className="filter-pill__count">{count}</span>
                </button>
              );
            })}
          </div>

          {contracts.length === 0 ? (
            <EmptyState
              title="No contracts or retainers yet."
              detail="Track monthly retainers, yearly care plans, and get 30-day renewal countdowns."
              icon={Repeat}
              action={{ label: "New Contract", onClick: () => setContractForm({ contract: null }) }}
            />
          ) : filteredContracts.length === 0 ? (
            <EmptyState title="No matching contracts." icon={Repeat} />
          ) : (
            <div className="app-list">
              {filteredContracts.map((c) => {
                const daysLeft = c.konec ? daysUntilDate(c.konec, today) : null;
                let countdownLabel = null;
                let countdownClass = "growth-chip";
                if (c.stav === "active" && daysLeft !== null) {
                  if (daysLeft < 0) {
                    countdownLabel = "Expired " + Math.abs(daysLeft) + "d ago";
                    countdownClass = "growth-chip growth-chip--danger";
                  } else if (daysLeft === 0) {
                    countdownLabel = "Renews today";
                    countdownClass = "growth-chip growth-chip--warning";
                  } else if (daysLeft <= 30) {
                    countdownLabel = "Renew in " + daysLeft + "d";
                    countdownClass = "growth-chip growth-chip--warning";
                  } else {
                    countdownLabel = daysLeft + "d left";
                  }
                }
                return (
                  <div className="growth-row" key={c.id}>
                    <button
                      type="button"
                      className="growth-row__main"
                      onClick={() => setContractForm({ contract: c })}
                      aria-label={"Edit contract " + c.nazev}
                    >
                      <span className="growth-row__title">{c.nazev || "Untitled contract"}</span>
                      <span className="growth-row__sub">
                        <span className={statusChipClass(c.stav)}>{labelCase(c.stav)}</span>
                        <span className="growth-chip">
                          {c.cyklus === "one-off" ? "One-off" : labelCase(c.cyklus)}
                        </span>
                        <span>{resolveClientLabel(c.klient)}</span>
                        <span className="money-value">{money(c.castka)}</span>
                        {c.konec ? <span>Ends {dateLabel(c.konec)}</span> : null}
                      </span>
                    </button>

                    <div className="growth-row__actions">
                      {countdownLabel ? (
                        <span className={countdownClass}>
                          <Clock size={12} aria-hidden="true" />
                          {countdownLabel}
                        </span>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ) : null}

      {leadForm ? (
        <LeadDialog
          lead={leadForm.lead}
          onSave={saveLead}
          onDelete={deleteLead}
          onClose={() => setLeadForm(null)}
        />
      ) : null}

      {proposalForm ? (
        <ProposalDialog
          proposal={proposalForm.proposal}
          clients={clients}
          onSave={saveProposal}
          onDelete={deleteProposal}
          onClose={() => setProposalForm(null)}
          userId={user && user.id ? user.id : null}
          onNotify={notify}
        />
      ) : null}

      {contractForm ? (
        <ContractDialog
          contract={contractForm.contract}
          clients={clients}
          onSave={saveContract}
          onDelete={deleteContract}
          onClose={() => setContractForm(null)}
          onNotify={notify}
        />
      ) : null}
    </div>
  );
}
