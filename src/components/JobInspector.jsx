/* D98 - Apple Master-Detail JobInspector (prave okno / mobilni sheet).
   8-fazovy stepper, dalsiKrok, zivy checklist, financni souhrn a navazane
   terminy, faktury i platby. Pouze design tokeny bez zelene, jen ASCII. */
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
/* D110 - timer start/stop primo v inspectoru: data.timerStartedAt drzi
   bezici mereni, stop zapise session do data.sessions. */
import {
  Ban,
  CalendarClock,
  Check,
  CheckSquare,
  Copy,
  ExternalLink,
  FileText,
  Pencil,
  Plus,
  Square,
  Trash2,
  User,
  Wallet,
  Timer,
  X,
} from "lucide-react";
import {
  CHECKLIST_PRESETS,
  addChecklistItem,
  applyChecklistPreset,
  deadlineFields,
  localDate,
  removeChecklistItem,
  toggleChecklistItem,
  validateDeadline,
} from "../data/records";
import { checklistStats, finalInvoiceStatus, jobDepositCoverage, jobDepositInvoice, jobFinalInvoice, jobFinancials } from "../data/finance";
import { completionForecast } from "../data/completionForecast.js";
import {
  removeSession,
  timerStartPatch,
  timerStopPayload,
  updateSession,
  timesheetRows,
  TIMESHEET_COLUMNS,
  unbilledTimeSummary,
} from "../data/timeBilling";
import { toCSV, downloadText } from "../data/export";
import { jobMarginDetail } from "../data/costMargins";
import { getSupabaseAsync } from "../data/client";
import { money } from "../data/format";
import { portalShareLink, summarizePortalShares } from "../data/portalShares";
import AttachmentTray from "./AttachmentTray";
import { lockScroll } from "../data/scrollLock";
import { useStore } from "../data/store";

const DEFAULT_PHASES = [
  "Inquiry",
  "Call",
  "Proposal",
  "Deposit",
  "In build",
  "In delivery",
  "Paid",
  "Care",
];

function shortDate(value) {
  if (!value) return "unknown";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value).slice(0, 10);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function text(value) {
  return value === null || value === undefined ? "" : String(value);
}

function daySlice(value) {
  return value ? String(value).slice(0, 10) : "";
}

function safeAmount(row) {
  const n = Number(row && (row.castka != null ? row.castka : row.amount));
  return Number.isFinite(n) ? n : 0;
}

function isInvoicePaid(inv) {
  const s = text(inv && (inv.stav || inv.status)).toLowerCase();
  if (s === "paid" || s === "zaplaceno") return true;
  if (s === "unpaid" || s === "nezaplaceno") return false;
  return Boolean(inv && inv.zaplaceno);
}

function isExpensePayment(p) {
  const kind = text(
    (p && (p.druh || (p.data && p.data.typ) || p.typ || p.type || p.kind)) || ""
  ).toLowerCase();
  if (["expense", "out", "vydaj", "naklad", "debit"].includes(kind)) return true;
  if (["income", "in", "prijem", "credit"].includes(kind)) return false;
  return safeAmount(p) < 0;
}

function invoiceLabel(inv) {
  const num = text(inv && (inv.cislo || inv.number)).trim();
  const desc = text(
    inv && ((inv.data && inv.data.popis) || inv.popis || inv.description || inv.nazev)
  ).trim();
  if (num && desc) return num + " - " + desc;
  return num || desc || "Invoice";
}

function paymentLabel(p) {
  const desc = text(
    p && ((p.data && p.data.popis) || p.popis || p.description || p.nazev || p.cislo || p.text)
  ).trim();
  return desc || "Payment";
}

function computeJobFinancials(job, invoices, payments) {
  const fromModule = jobFinancials(job, invoices, payments);
  const jobId = job && job.id;
  const rawCena = job && job.cena !== null && job.cena !== undefined && job.cena !== ""
    ? Number(job.cena)
    : NaN;
  const price = Number.isFinite(rawCena) && rawCena >= 0 ? rawCena : null;

  const jobInvoices = (invoices || []).filter(
    (inv) => inv && !inv.smazano && jobId && inv.zakazka === jobId
  );
  const jobPayments = (payments || []).filter(
    (p) => p && !p.smazano && jobId && p.zakazka === jobId
  );

  let invoiced = 0;
  let paidFromInvoices = 0;
  let unpaid = 0;
  const paidInvoiceIds = new Set();
  const paidInvoiceNumbers = new Set();

  for (const inv of jobInvoices) {
    const amt = Math.abs(safeAmount(inv));
    invoiced += amt;
    if (isInvoicePaid(inv)) {
      paidFromInvoices += amt;
      if (inv.id) paidInvoiceIds.add(inv.id);
      if (inv.cislo) paidInvoiceNumbers.add(String(inv.cislo));
    } else {
      unpaid += amt;
    }
  }

  let unlinkedIncomePayments = 0;
  for (const p of jobPayments) {
    if (isExpensePayment(p)) continue;
    const linkedById = p.data && p.data.faktura && paidInvoiceIds.has(p.data.faktura);
    const linkedByNum = p.cislo && paidInvoiceNumbers.has(String(p.cislo));
    if (linkedById || linkedByNum) continue;
    unlinkedIncomePayments += Math.abs(safeAmount(p));
  }

  const paid = paidFromInvoices + unlinkedIncomePayments;
  const base = price !== null && price > 0 ? price : invoiced > 0 ? invoiced : 0;
  const progressPct = base > 0 ? Math.min(100, Math.round((paid / base) * 100)) : null;

  if (
    fromModule &&
    (fromModule.price !== null ||
      fromModule.invoiced > 0 ||
      fromModule.paid > 0 ||
      fromModule.unpaid > 0)
  ) {
    return fromModule;
  }

  return { price, invoiced, paid, unpaid, progressPct };
}

export default function JobInspector({
  job,
  clients = [],
  onInvoiceDeposit,
  onInvoiceFinal,
  onBillTime,
  deadlines = [],
  invoices = [],
  payments = [],
  phases = DEFAULT_PHASES,
  onClose,
  onEdit,
  onDelete,
  onUpdateJob,
  onOpenClient,
  onAddDeadline,
  onToggleDeadline,
  onNotify,
}) {
  const closeBtnRef = useRef(null);
  const { user } = useStore();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [portalLink, setPortalLink] = useState(null);
  const [portalBusy, setPortalBusy] = useState(false);
  const [portalShares, setPortalShares] = useState([]);
  const [portalRefresh, setPortalRefresh] = useState(0);
  const [nextStepDraft, setNextStepDraft] = useState(() => text(job && job.dalsiKrok));
  const [checkDraft, setCheckDraft] = useState("");
  const [addingDeadline, setAddingDeadline] = useState(false);
  const [deadlineDraft, setDeadlineDraft] = useState({
    text: "",
    deadline: "",
    priorita: "",
  });
  const [deadlineErrors, setDeadlineErrors] = useState({});
  const [editingSessionId, setEditingSessionId] = useState(null);
  const [sessionDraft, setSessionDraft] = useState({ minutes: "", note: "" });
  const [timerNote, setTimerNote] = useState("");
  const [timerNowMs, setTimerNowMs] = useState(() => Date.now());

  /* Bezici timer: data.timerStartedAt je ISO text startu. Obnova jednou
     za 30 s - minutove rozliseni staci, presnost nehraje roli. */
  const timerStartedAt = job && job.data ? job.data.timerStartedAt || null : null;
  const timerRunning = Boolean(timerStartedAt) && Number.isFinite(new Date(timerStartedAt).getTime());

  useEffect(() => {
    if (!timerRunning) return undefined;
    const id = window.setInterval(() => setTimerNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const elapsedMinutes = timerRunning
    ? Math.max(0, Math.floor((timerNowMs - new Date(timerStartedAt).getTime()) / 60000))
    : 0;
  const elapsedLabel =
    String(Math.floor(elapsedMinutes / 60)).padStart(2, "0") +
    ":" +
    String(elapsedMinutes % 60).padStart(2, "0");

  const handleTimerStart = () => {
    const patch = timerStartPatch(job);
    if (!patch) return;
    onUpdateJob(job.id, patch);
    if (onNotify) onNotify("Timer started", "success");
  };

  const handleTimerStop = () => {
    const out = timerStopPayload(job, timerNote);
    if (!out) return;
    onUpdateJob(job.id, out.patch);
    setTimerNote("");
    const h = Math.floor(out.session.minutes / 60);
    const m = out.session.minutes % 60;
    if (onNotify) onNotify("Session recorded: " + h + "h " + m + "m", "success");
  };

  /* Timesheet CSV: dukaz odpracovanych hodin pro klienta. Stahne primo
     z inspectoru - freelancer posle prilohe k fakture nebo samostatne. */
  const exportTimesheet = () => {
    if (!job) return;
    const invoiceNumber = (id) => {
      const inv = (invoices || []).find((x) => x && x.id === id);
      return inv ? String(inv.cislo || inv.number || "") : "";
    };
    const rows = timesheetRows(job, { invoiceNumber });
    if (rows.length === 0) {
      if (onNotify) onNotify("No time sessions to export.", "error");
      return;
    }
    const name = String(job.nazev || job.title || "job").replace(/[^0-9A-Za-z]+/g, "-").replace(/^-+|-+$/g, "") || "job";
    downloadText(toCSV(rows, TIMESHEET_COLUMNS), "timesheet-" + name + ".csv", "text/csv;charset=utf-8");
    if (onNotify) onNotify("Timesheet exported.", "success");
  };

  const isOpen = Boolean(job);

  useEffect(() => {
    setNextStepDraft(text(job && job.dalsiKrok));
    setConfirmDelete(false);
    setAddingDeadline(false);
    setDeadlineErrors({});
    setDeadlineDraft({ text: "", deadline: "", priorita: "" });
    setEditingSessionId(null);
  }, [job && job.id, job && job.dalsiKrok]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const releaseScroll = lockScroll();

    if (closeBtnRef.current && typeof closeBtnRef.current.focus === "function") {
      closeBtnRef.current.focus({ preventScroll: true });
    }

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      releaseScroll();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);

  /* P3: seznam share linku pro tuto zakazku. RLS portal_shares povoluje
     select clenum workspace, takze zadny novy RPC ani migrace neni potreba.
     portalRefresh vynuti reload po create/revoke. */
  useEffect(() => {
    let alive = true;
    if (!user || !user.id || !job || !job.id) {
      setPortalShares([]);
      return () => { alive = false; };
    }
    (async () => {
      try {
        /* Klient se lazy resolvuje az uvnitr async efektu - offline guest
           nikdy neplati stahovani supabase-js. */
        const sb = await getSupabaseAsync();
        if (!sb || !alive) return;
        const { data, error } = await sb
          .from("portal_shares")
          .select("id,token,expires_at,revoked_at,views,last_viewed_at,created_at")
          .eq("zakazka", job.id)
          .order("created_at", { ascending: false });
        if (alive && !error && Array.isArray(data)) setPortalShares(data);
      } catch {
        /* Inspector zustava bez seznamu; create/revoke hlasi chybu sam. */
      }
    })();
    return () => { alive = false; };
  }, [job && job.id, user && user.id, portalRefresh]);

  const portalSummary = useMemo(() => summarizePortalShares(portalShares), [portalShares]);

  const copyPortalLink = async (token) => {
    const link = portalShareLink(token, window.location.origin, window.location.pathname);
    try {
      await navigator.clipboard.writeText(link);
      if (typeof onNotify === "function") onNotify("Portal link copied - send it to the client.", "success");
    } catch {
      if (typeof onNotify === "function") onNotify("Could not copy the link - open the portal once and copy it from the address bar.", "error");
    }
  };

  const revokePortalShare = async (shareId) => {
    const sb = user && user.id ? await getSupabaseAsync() : null;
    if (!sb || !shareId) {
      if (typeof onNotify === "function") onNotify("Sign in to manage client portal links.", "warning");
      return;
    }
    setPortalBusy(true);
    try {
      const { error } = await sb.rpc("portal_revoke_share", { share_id: shareId });
      if (error) {
        if (typeof onNotify === "function") onNotify(error.message || "Revoke failed.", "error");
      } else {
        if (typeof onNotify === "function") onNotify("Portal link revoked - the client loses access.", "success");
        setPortalRefresh((n) => n + 1);
      }
    } catch {
      if (typeof onNotify === "function") onNotify("Revoke failed.", "error");
    } finally {
      setPortalBusy(false);
    }
  };

  const today = localDate();

  const clientObj = useMemo(() => {
    if (!job || !job.klient) return null;
    return (clients || []).find((c) => c && c.id === job.klient) || null;
  }, [clients, job]);

  const clientName = clientObj
    ? text(clientObj.jmeno || clientObj.name) || "Unnamed client"
    : job && job.klient
      ? String(job.klient)
      : "Unassigned";

  const jobDeadlines = useMemo(() => {
    if (!job) return [];
    return (deadlines || [])
      .filter((d) => d && !d.smazano && d.zakazka === job.id)
      .sort((a, b) => {
        if (Boolean(a.hotovo) !== Boolean(b.hotovo)) return a.hotovo ? 1 : -1;
        const da = daySlice(a.deadline || a.termin);
        const db = daySlice(b.deadline || b.termin);
        if (da && db && da !== db) return da < db ? -1 : 1;
        if (da && !db) return -1;
        if (!da && db) return 1;
        return 0;
      });
  }, [deadlines, job]);

  /* Vlna 23 - completion forecast: tempo z poslednich 14 dni sessions
     proti nejblizsimu nehotovemu deadline. Predikce protahne activeRatio -
     obcasna prace znamena pozdejsi dokonceni nez pracovni-dny matematika. */
  const forecast = useMemo(() => {
    if (!job) return null;
    const openDl = (deadlines || [])
      .filter((d) => d && !d.smazano && !d.hotovo && d.zakazka === job.id)
      .sort((a, b) => String(a.deadline || a.termin || "").localeCompare(String(b.deadline || b.termin || "")));
    const nearest = openDl[0];
    const deadline = nearest ? String(nearest.deadline || nearest.termin || "").slice(0, 10) : null;
    return completionForecast(job, { deadline });
  }, [job, deadlines]);

  const jobInvoices = useMemo(() => {
    if (!job) return [];
    return (invoices || []).filter((inv) => inv && !inv.smazano && inv.zakazka === job.id);
  }, [invoices, job]);

  const jobPayments = useMemo(() => {
    if (!job) return [];
    return (payments || []).filter((p) => p && !p.smazano && p.zakazka === job.id);
  }, [payments, job]);

  const fin = useMemo(
    () => (job ? computeJobFinancials(job, invoices, payments) : null),
    [job, invoices, payments]
  );
  /* Deposit coverage: kolik zalohy uz je zafakturovano/zaplaceno - freelancer
     u finalni faktury vi, o kolik ji snizit. */
  const depositCov = useMemo(
    () => (job ? jobDepositCoverage(job, invoices) : { zaloha: 0, invoiced: 0, paid: 0, remaining: 0 }),
    [job, invoices]
  );

  /* Finalni faktura fixed-price zakazky: tlacitko se ukaze jen kdyz zakazka
     ma cenu a zaplacene faktury ji zatim nepokryvaji. */
  const finalInvoiceState = useMemo(
    () => (job ? finalInvoiceStatus(job, invoices) : { price: 0, remaining: 0, canIssue: false, paidDeposits: 0 }),
    [job, invoices]
  );

  /* Zalohova faktura: duplicitni gating. Nezaplacena zaloha uz existuje,
     nebo je zakazka plne pokryta zaplacenymi fakturami - tlacitko se
     disabluje s vysvetlenim misto ticheho dvojiho vystaveni (E2E 2026-12). */
  const depositGate = useMemo(() => {
    if (!job) return { blocked: false, reason: "" };
    if (!(Number(job.zaloha) > 0)) return { blocked: true, reason: "Set a deposit amount on the job first" };
    const existing = jobDepositInvoice(job.id, invoices);
    if (existing && existing.stav !== "paid" && !existing.zaplaceno) {
      return { blocked: true, reason: "An unpaid deposit invoice already exists for this job" };
    }
    if (finalInvoiceState.price > 0 && finalInvoiceState.remaining <= 0) {
      return { blocked: true, reason: "This job is already fully covered by paid invoices" };
    }
    return { blocked: false, reason: "Issue deposit invoice (ZAL series) for this job" };
  }, [job, invoices, finalInvoiceState]);

  /* Finalni faktura duplicitni gating: nezaplacena final uz existuje -
     tlacitko zustane viditelne (remaining je porad > 0, protoze canIssue
     cte jen zaplacene), ale disabluje se s vysvetlenim. Stejny pattern
     jako depositGate. */
  const unpaidFinalInvoice = useMemo(
    () => {
      if (!job) return null;
      const found = jobFinalInvoice(job.id, invoices);
      return found && found.stav !== "paid" && !found.zaplaceno ? found : null;
    },
    [job, invoices]
  );


  /* D110 B7: marze zakazky - prijmy minus naklady, vuci hodinam (A2). */
  const margin = useMemo(
    () => (job ? jobMarginDetail(job, payments) : null),
    [job, invoices, payments]
  );

  if (!job) return null;

  const title = text(job.nazev).trim() || "Untitled job";
  const phaseNum = Number.isFinite(Number(job.faze)) ? Number(job.faze) : 0;
  const phaseLabel = phases[phaseNum] || phases[0] || "Inquiry";
  const termin = daySlice(job.termin);
  const isJobOverdue = Boolean(termin) && termin < today && phaseNum < 6;
  const isJobDueToday = Boolean(termin) && termin === today && phaseNum < 6;

  const checklist = Array.isArray(job.checklist) ? job.checklist.filter(Boolean) : [];
  const chkStats = checklistStats(checklist);

  /* Sessions z FocusTimeru, serazene od nejnovejsi. */
  const sessions = (
    job.data && Array.isArray(job.data.sessions) ? job.data.sessions.filter(Boolean) : []
  )
    .slice()
    .sort((a, b) => String(b.startedAt || "").localeCompare(String(a.startedAt || "")));
  const unbilledMinutes = sessions.reduce(
    (sum, sess) => (!sess.billedInvoiceId && Number(sess.minutes) > 0 ? sum + Number(sess.minutes) : sum),
    0
  );

  /* Timer -> faktura primo z inspectoru: uzivatel trackuje cas tady, takze
     i vyfakturovani patri sem. Bezni pres stejny pipeline jako unbilled
     queue v Jobs view (cislo faktury, DPH, markSessionsBilled). */
  const handleBillTime = () => {
    if (typeof onBillTime !== "function") return;
    const summary = unbilledTimeSummary(job);
    if (!summary) return;
    onBillTime(summary);
  };

  const savedNextStep = text(job.dalsiKrok).trim();
  const nextStepDirty = nextStepDraft.trim() !== savedNextStep;

  const commitNextStep = () => {
    const clean = nextStepDraft.trim();
    if (clean === savedNextStep) return;
    onUpdateJob(job.id, { dalsiKrok: clean === "" ? null : clean });
  };

  const handleAddCheckItem = (event) => {
    event.preventDefault();
    const clean = checkDraft.trim();
    if (!clean) return;
    const next = addChecklistItem(checklist, clean);
    onUpdateJob(job.id, { checklist: next });
    setCheckDraft("");
  };

  const handleToggleCheckItem = (itemId) => {
    const next = toggleChecklistItem(checklist, itemId);
    onUpdateJob(job.id, { checklist: next });
  };

  const handleRemoveCheckItem = (itemId) => {
    const next = removeChecklistItem(checklist, itemId);
    onUpdateJob(job.id, { checklist: next });
  };

  const handleApplyPreset = (presetId) => {
    const next = applyChecklistPreset(checklist, presetId);
    if (next.length !== checklist.length) {
      onUpdateJob(job.id, { checklist: next });
    }
  };

  /* D110 A2: editace sessions jen u nevyfakturovanych - zafakturovane jsou
     soucasti fakturacni integrity. updateSession/removeSession vraci null,
     kdyz neni co menit, a v takovem pripade se nic neposila. */
  const commitSessionData = (nextData) => {
    if (nextData) onUpdateJob(job.id, { data: nextData });
  };

  const handleRemoveSession = (sessionId) => {
    if (editingSessionId === sessionId) setEditingSessionId(null);
    commitSessionData(removeSession(job, sessionId));
  };

  const handleEditSession = (session) => {
    setEditingSessionId(session.id);
    setSessionDraft({ minutes: String(session.minutes), note: session.note || "" });
  };

  const handleSaveSession = (event) => {
    event.preventDefault();
    commitSessionData(
      updateSession(job, editingSessionId, {
        minutes: sessionDraft.minutes,
        note: sessionDraft.note,
      })
    );
    setEditingSessionId(null);
  };

  const handleCreateDeadline = (event) => {
    event.preventDefault();
    const candidate = {
      text: deadlineDraft.text,
      deadline: deadlineDraft.deadline,
      priorita: deadlineDraft.priorita,
      zakazka: job.id,
      klient: job.klient || "",
      hotovo: false,
    };
    const found = validateDeadline(candidate);
    if (Object.keys(found).length > 0) {
      setDeadlineErrors(found);
      return;
    }
    onAddDeadline(deadlineFields(candidate));
    setDeadlineDraft({ text: "", deadline: "", priorita: "" });
    setDeadlineErrors({});
    setAddingDeadline(false);
  };

  /* Remaining musi pocitat z max(cena, vyfakturovano) - stejny base jako progress
     v jobFinancials. Jinak pri price==paid a nezaplacene zalohove/finalni fakture
     navic vyslo "Remaining CZK 0, progress 100%" pri 78k nezaplacenych fakturach
     (audit vlna 24, chrome-job-inspector). */
  const finBase = fin.price !== null ? Math.max(fin.price, fin.invoiced) : fin.invoiced;
  const remaining =
    finBase > 0 ? Math.max(0, finBase - fin.paid) : Math.max(0, fin.unpaid);
  const progressWidth = fin.progressPct !== null ? Math.min(100, Math.max(0, fin.progressPct)) : 0;

  /* Portal do body: main.app-content nese anim-rise (transform), ktery dela
     z main containing block pro position: fixed. Sheet pak zustava vzdy vuci
     viewportu a na mobilu ho neprekryva spodni dock. */
  const content = (
    <>
      <div className="inspector-scrim" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="job-inspector-title"
        className="inspector-sheet"
      >
        <div className="inspector-grabber-wrap" aria-hidden="true">
          <span className="inspector-grabber" />
        </div>

        <header className="inspector-header">
          <div className="inspector-header__top">
            <div className="inspector-header__titles">
              <span className="inspector-eyebrow">Job Inspector</span>
              <h2 id="job-inspector-title" className="inspector-title">
                {title}
              </h2>
            </div>
            <div className="inspector-header__actions">
              <button
                type="button"
                className="inspector-btn"
                disabled={portalBusy}
                onClick={async () => {
                  /* D110 C1: client portal share link. Server RPC vytvori
                     token; klient vidi jen allowlistovana data. */
                  const sb = user && user.id ? await getSupabaseAsync() : null;
                  if (!sb) {
                    if (typeof onNotify === "function") onNotify("Sign in to share a client portal link.", "warning");
                    return;
                  }
                  setPortalBusy(true);
                  try {
                    const { data, error } = await sb.rpc("portal_create_share", { job_id: job.id });
                    if (error) {
                      if (typeof onNotify === "function") onNotify(error.message || "Share failed.", "error");
                    } else {
                      const link = portalShareLink(data.token, window.location.origin, window.location.pathname);
                      setPortalLink(link);
                      setPortalRefresh((n) => n + 1);
                      try {
                        await navigator.clipboard.writeText(link);
                        if (typeof onNotify === "function") onNotify("Portal link copied - send it to the client.", "success");
                      } catch {
                        if (typeof onNotify === "function") onNotify("Portal link created - copy it below.", "success");
                      }
                    }
                  } catch {
                    if (typeof onNotify === "function") onNotify("Share failed.", "error");
                  } finally {
                    setPortalBusy(false);
                  }
                }}
              >
                <ExternalLink size={14} aria-hidden="true" />
                <span>Portal link</span>
              </button>
              <button
                type="button"
                className="inspector-btn"
                onClick={() => { if (typeof onInvoiceDeposit === "function") onInvoiceDeposit(job); }}
                disabled={depositGate.blocked}
                title={depositGate.reason}
              >
                Deposit invoice
              </button>
              {finalInvoiceState.canIssue && typeof onInvoiceFinal === "function" ? (
                <button
                  type="button"
                  className="inspector-btn"
                  onClick={() => { if (!unpaidFinalInvoice) onInvoiceFinal(job); }}
                  disabled={Boolean(unpaidFinalInvoice)}
                  title={
                    unpaidFinalInvoice
                      ? "An unpaid final invoice already exists for this job"
                      : "Issue final invoice for the remaining " +
                        money(finalInvoiceState.remaining) +
                        (finalInvoiceState.paidDeposits > 0
                          ? " (paid deposit deducted)"
                          : "")
                  }
                >
                  Issue final invoice
                </button>
              ) : null}
              <button
                type="button"
                className="inspector-btn"
                onClick={() => onEdit(job)}
              >
                <Pencil size={14} aria-hidden="true" />
                <span>Edit</span>
              </button>
              <button
                ref={closeBtnRef}
                type="button"
                className="inspector-close"
                aria-label="Close job inspector"
                onClick={onClose}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* P3 owner side: aktivni share s expiraci a auditem, revokace.
              Blok je mimo close button - drive byl portal link v nem
              (invalid nesting a klik zavrel inspector). */}
          <div className="inspector-portal-shares">
            {portalSummary.latestActive ? (
              <div className="ji-row-wrap">
                <span>
                  <strong>Client portal</strong>
                  {" - expires " + shortDate(portalSummary.latestActive.expires_at)}
                  {" - " + (Number(portalSummary.latestActive.views) || 0) + " views"}
                  {portalSummary.latestActive.last_viewed_at
                    ? " - last " + shortDate(portalSummary.latestActive.last_viewed_at)
                    : ""}
                </span>
                <button
                  type="button"
                  className="inspector-btn"
                  disabled={portalBusy}
                  onClick={() => copyPortalLink(portalSummary.latestActive.token)}
                >
                  <Copy size={13} aria-hidden="true" />
                  <span>Copy</span>
                </button>
                <button
                  type="button"
                  className="inspector-btn"
                  disabled={portalBusy}
                  onClick={() => revokePortalShare(portalSummary.latestActive.id)}
                >
                  <Ban size={13} aria-hidden="true" />
                  <span>Revoke</span>
                </button>
              </div>
            ) : (
              <span>No active portal link. Use "Portal link" to create one.</span>
            )}
            {!portalSummary.latestActive && portalLink ? (
              <code className="ji-break-all">{portalLink}</code>
            ) : null}
            {portalSummary.expired.length + portalSummary.revoked.length > 0 ? (
              <span className="ji-muted">
                {portalSummary.expired.length} expired, {portalSummary.revoked.length} revoked
              </span>
            ) : null}
          </div>

          <div className="inspector-meta-row">
            {clientObj && !clientObj.smazano && typeof onOpenClient === "function" ? (
              <button
                type="button"
                className="inspector-pill inspector-pill--interactive"
                onClick={() => onOpenClient(clientObj.id)}
              >
                <User size={13} aria-hidden="true" />
                <span className="inspector-pill__text">{clientName}</span>
              </button>
            ) : (
              <span className="inspector-pill">
                <User size={13} aria-hidden="true" />
                <span className="inspector-pill__text">{clientName}</span>
              </span>
            )}

            <span
              className={
                "inspector-pill" +
                (isJobOverdue
                  ? " inspector-pill--danger"
                  : isJobDueToday
                    ? " inspector-pill--warning"
                    : "")
              }
            >
              <CalendarClock size={13} aria-hidden="true" />
              <span className="inspector-pill__text">
                {termin ? (isJobOverdue ? "Overdue " + termin : "Due " + termin) : "No deadline"}
              </span>
            </span>

            <span className="inspector-pill">
              <span className="inspector-pill__text">{phaseLabel}</span>
            </span>

            {!confirmDelete ? (
              <button
                type="button"
                className="inspector-btn inspector-btn--subtle inspector-btn--danger-text"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 size={13} aria-hidden="true" />
                <span>Delete</span>
              </button>
            ) : null}
          </div>

          {confirmDelete ? (
            <div className="inspector-quick-form" role="alert">
              <span className="inspector-row-title">
                Delete this job? It will be removed from your active lists.
              </span>
              <div className="inspector-quick-form__actions">
                <button
                  type="button"
                  className="inspector-btn"
                  onClick={() => setConfirmDelete(false)}
                >
                  Keep job
                </button>
                <button
                  type="button"
                  className="inspector-btn inspector-btn--danger"
                  onClick={() => onDelete(job.id)}
                >
                  Delete job
                </button>
              </div>
            </div>
          ) : null}
        </header>

        <div className="inspector-body">
          {/* 8-stupnovy Apple Phase Stepper */}
          <section className="inspector-section" aria-labelledby="job-phase-heading">
            <div className="inspector-section__head">
              <div className="inspector-section__title-wrap">
                <h3 id="job-phase-heading" className="inspector-section__title">
                  Phase
                </h3>
                <span className="inspector-section__count">
                  {phaseNum + 1}/{phases.length}
                </span>
              </div>
            </div>
            <div className="inspector-phases" role="group" aria-label="Job pipeline phase">
              {phases.map((label, idx) => {
                const isCurrent = idx === phaseNum;
                const isDone = idx < phaseNum;
                return (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={isCurrent}
                    className={
                      "inspector-phase-pill" +
                      (isCurrent ? " is-current" : isDone ? " is-done" : "")
                    }
                    onClick={() => {
                      if (idx !== phaseNum) onUpdateJob(job.id, { faze: idx });
                    }}
                  >
                    <span className="inspector-phase-pill__num">
                      {isDone ? <Check size={11} aria-hidden="true" /> : idx + 1}
                    </span>
                    <span className="inspector-phase-pill__label">{label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Editovatelne pole Next Step (dalsiKrok) */}
          <section className="inspector-section" aria-labelledby="job-nextstep-heading">
            <div className="inspector-section__head">
              <div className="inspector-section__title-wrap">
                <h3 id="job-nextstep-heading" className="inspector-section__title">
                  Next step
                </h3>
              </div>
            </div>
            <form
              className="inspector-inline-row"
              onSubmit={(event) => {
                event.preventDefault();
                commitNextStep();
              }}
            >
              <input
                type="text"
                className="inspector-input"
                aria-label="Next step"
                placeholder="What is the next concrete step?"
                value={nextStepDraft}
                onChange={(event) => setNextStepDraft(event.target.value)}
                onBlur={commitNextStep}
              />
              {nextStepDirty ? (
                <button type="submit" className="inspector-btn inspector-btn--primary">
                  Save
                </button>
              ) : null}
            </form>
          </section>

          {/* Interaktivni Checklist */}
          <section className="inspector-section" aria-labelledby="job-checklist-heading">
            <div className="inspector-section__head">
              <div className="inspector-section__title-wrap">
                <h3 id="job-checklist-heading" className="inspector-section__title">
                  Checklist
                </h3>
                <span className="inspector-section__count">
                  {chkStats.done} / {chkStats.total}
                </span>
              </div>
            </div>

            <div className="inspector-presets" role="group" aria-label="Checklist presets">
              {CHECKLIST_PRESETS.map((preset) => {
                const existing = new Set(
                  checklist.map((item) => text(item && item.text).trim().toLowerCase())
                );
                const fullyApplied = preset.items.every((label) =>
                  existing.has(label.trim().toLowerCase())
                );
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className="inspector-preset-pill"
                    disabled={fullyApplied}
                    onClick={() => handleApplyPreset(preset.id)}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {chkStats.total > 0 ? (
              <div className="inspector-progress">
                <div className="inspector-progress__meta">
                  <span>
                    {chkStats.done} of {chkStats.total} completed
                  </span>
                  <span className="inspector-progress__pct">{chkStats.pct}%</span>
                </div>
                <div
                  className="inspector-progress__track"
                  role="progressbar"
                  aria-label="Checklist progress"
                  aria-valuenow={chkStats.done}
                  aria-valuemin={0}
                  aria-valuemax={chkStats.total}
                >
                  <div
                    className="inspector-progress__fill"
                    style={{ width: (chkStats.pct || 0) + "%" }}
                  />
                </div>
              </div>
            ) : null}

            <form className="inspector-inline-row" onSubmit={handleAddCheckItem}>
              <input
                type="text"
                className="inspector-input"
                aria-label="New checklist item"
                placeholder="Add deliverable and press Enter..."
                value={checkDraft}
                onChange={(event) => setCheckDraft(event.target.value)}
              />
              <button
                type="submit"
                className="inspector-btn inspector-btn--primary"
                disabled={!checkDraft.trim()}
              >
                <Plus size={15} aria-hidden="true" />
                <span>Add</span>
              </button>
            </form>

            {checklist.length === 0 ? (
              <div className="inspector-empty">
                No checklist items yet. Add one above to break down this job.
              </div>
            ) : (
              <div className="inspector-list">
                {checklist.map((item) => {
                  const done = Boolean(item.done);
                  return (
                    <div className="inspector-list-row" key={item.id}>
                      <button
                        type="button"
                        className="record-check"
                        aria-pressed={done}
                        aria-label={(done ? "Mark undone: " : "Mark done: ") + item.text}
                        onClick={() => handleToggleCheckItem(item.id)}
                      >
                        {done ? (
                          <CheckSquare size={18} aria-hidden="true" />
                        ) : (
                          <Square size={18} aria-hidden="true" />
                        )}
                      </button>
                      <div className="inspector-row-main">
                        <span className={"inspector-row-title" + (done ? " is-done" : "")}>
                          {item.text}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="inspector-item-remove"
                        aria-label={"Remove checklist item: " + item.text}
                        onClick={() => handleRemoveCheckItem(item.id)}
                      >
                        <X size={15} aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* D110 A2: odpracovane focus sessions - vyfakturovane jsou read-only */}
          <section className="inspector-section" aria-labelledby="job-sessions-heading">
            <div className="inspector-section__head">
              <div className="inspector-section__title-wrap">
                <h3 id="job-sessions-heading" className="inspector-section__title">
                  Time sessions
                </h3>
                <span className="inspector-section__count">
                  {Math.round((unbilledMinutes / 60) * 10) / 10}h unbilled
                </span>
                {unbilledMinutes > 0 && typeof onBillTime === "function" ? (
                  <button
                    type="button"
                    className="inspector-btn inspector-btn--primary"
                    onClick={handleBillTime}
                    aria-label="Invoice unbilled time"
                  >
                    Invoice time
                  </button>
                ) : null}
                {sessions.length > 0 ? (
                  <button
                    type="button"
                    className="inspector-btn"
                    onClick={exportTimesheet}
                    aria-label="Export timesheet as CSV"
                  >
                    Export CSV
                  </button>
                ) : null}
              </div>
            </div>

            {/* D110: start/stop timer zakazky - bezici cas v data.timerStartedAt.
                Stop zapise session s minutami a poznamkou do data.sessions. */}
            <div className="inspector-inline-row inspector-timer-row">
              {timerRunning ? (
                <>
                  <span className="inspector-pill" title="Timer running">
                    <Timer size={13} aria-hidden="true" />
                    <span className="inspector-pill__text">{elapsedLabel} elapsed</span>
                  </span>
                  <input
                    type="text"
                    className="inspector-input"
                    aria-label="Session note for running timer"
                    placeholder="What are you working on?"
                    value={timerNote}
                    onChange={(event) => setTimerNote(event.target.value)}
                  />
                  <button
                    type="button"
                    className="inspector-btn"
                    onClick={handleTimerStop}
                    aria-label="Stop timer and record session"
                  >
                    <Square size={13} aria-hidden="true" />
                    <span>Stop</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="inspector-btn inspector-btn--primary"
                  onClick={handleTimerStart}
                  aria-label="Start timer for this job"
                >
                  <Timer size={13} aria-hidden="true" />
                  <span>Start timer</span>
                </button>
              )}
            </div>

            {sessions.length === 0 ? (
              <div className="inspector-empty">
                No time logged yet. Use the focus timer in Jobs to track work.
              </div>
            ) : (
              <div className="inspector-list">
                {sessions.map((sess) => {
                  const billed = Boolean(sess.billedInvoiceId);
                  const editing = editingSessionId === sess.id;
                  const mins = Number(sess.minutes);
                  const hours = Number.isFinite(mins) ? Math.round((mins / 60) * 100) / 100 : 0;
                  if (editing) {
                    return (
                      <form
                        className="inspector-quick-form"
                        key={sess.id}
                        onSubmit={handleSaveSession}
                        aria-label="Edit session"
                      >
                        <div className="inspector-inline-row">
                          <input
                            type="number"
                            className="inspector-input"
                            aria-label="Minutes"
                            min="1"
                            step="1"
                            required
                            autoFocus
                            value={sessionDraft.minutes}
                            onChange={(event) =>
                              setSessionDraft((prev) => ({ ...prev, minutes: event.target.value }))
                            }
                          />
                          <input
                            type="text"
                            className="inspector-input"
                            aria-label="Session note"
                            placeholder="Note (optional)"
                            value={sessionDraft.note}
                            onChange={(event) =>
                              setSessionDraft((prev) => ({ ...prev, note: event.target.value }))
                            }
                          />
                        </div>
                        <div className="inspector-quick-form__actions">
                          <button
                            type="button"
                            className="inspector-btn"
                            onClick={() => setEditingSessionId(null)}
                          >
                            Cancel
                          </button>
                          <button type="submit" className="inspector-btn inspector-btn--primary">
                            <Check size={14} aria-hidden="true" />
                            <span>Save</span>
                          </button>
                        </div>
                      </form>
                    );
                  }
                  return (
                    <div className="inspector-list-row" key={sess.id}>
                      <div className="inspector-row-main">
                        <span className="inspector-row-title">
                          {hours}h
                          {sess.startedAt ? " · " + daySlice(sess.startedAt) : ""}
                          {sess.note ? " · " + sess.note : ""}
                        </span>
                      </div>
                      {billed ? (
                        <span className="inspector-pill" title="Invoiced - read-only">
                          <span className="inspector-pill__text">Invoiced</span>
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="inspector-item-remove"
                            aria-label={"Edit session of " + hours + "h"}
                            onClick={() => handleEditSession(sess)}
                          >
                            <Pencil size={14} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="inspector-item-remove"
                            aria-label={"Delete session of " + hours + "h"}
                            onClick={() => handleRemoveSession(sess.id)}
                          >
                            <X size={15} aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Financni prehled zakazky */}
          <section className="inspector-section" aria-labelledby="job-finance-heading">
            <div className="inspector-section__head">
              <div className="inspector-section__title-wrap">
                <h3 id="job-finance-heading" className="inspector-section__title">
                  Financials
                </h3>
              </div>
            </div>

            <div className="inspector-card">
              <div className="inspector-stats-grid inspector-stats-grid--2">
                <div className="inspector-stat">
                  <span className="inspector-stat__label">Agreed budget</span>
                  <span className="inspector-stat__value">
                    {fin.price !== null ? money(fin.price) : "Not recorded"}
                  </span>
                </div>
                {depositCov.zaloha > 0 ? (
                  <div className="inspector-stat">
                    <span className="inspector-stat__label">Deposit</span>
                    <span className="inspector-stat__value">
                      {money(depositCov.invoiced)} / {money(depositCov.zaloha)}
                    </span>
                    <span className="inspector-stat__hint">
                      {depositCov.paid > 0
                        ? money(depositCov.paid) + " paid" + (depositCov.remaining > 0 ? " - " + money(depositCov.remaining) + " not invoiced yet" : "")
                        : depositCov.remaining > 0
                          ? money(depositCov.remaining) + " not invoiced yet"
                          : "fully invoiced"}
                    </span>
                  </div>
                ) : null}
                <div className="inspector-stat">
                  <span className="inspector-stat__label">Invoiced</span>
                  <span className="inspector-stat__value">{money(fin.invoiced)}</span>
                </div>
                <div className="inspector-stat">
                  <span className="inspector-stat__label">Paid</span>
                  <span className="inspector-stat__value inspector-stat__value--accent">
                    {money(fin.paid)}
                  </span>
                </div>
                <div className="inspector-stat">
                  <span className="inspector-stat__label">Costs</span>
                  <span className="inspector-stat__value">
                    {margin ? money(margin.costs) : "Not recorded"}
                  </span>
                </div>
                <div className="inspector-stat">
                  <span className="inspector-stat__label">Margin</span>
                  <span
                    className={
                      "inspector-stat__value" +
                      (margin && margin.margin < 0 ? " inspector-stat__value--warning" : "")
                    }
                  >
                    {margin
                      ? money(margin.margin) +
                        (margin.marginPct !== null ? " (" + margin.marginPct + "%)" : "")
                      : "Not recorded"}
                  </span>
                </div>
                {margin && margin.marginPerHour !== null ? (
                  <div className="inspector-stat">
                    <span className="inspector-stat__label">Margin / hour</span>
                    <span className="inspector-stat__value">{money(margin.marginPerHour)}</span>
                  </div>
                ) : null}
                <div className="inspector-stat">
                  <span className="inspector-stat__label">Remaining</span>
                  <span
                    className={
                      "inspector-stat__value" +
                      (remaining > 0 ? " inspector-stat__value--warning" : "")
                    }
                  >
                    {fin.price !== null || fin.invoiced > 0 ? money(remaining) : "Not recorded"}
                  </span>
                </div>
              </div>

              <div className="inspector-progress">
                <div className="inspector-progress__meta">
                  <span>Payment progress</span>
                  <span className="inspector-progress__pct">
                    {fin.progressPct !== null ? fin.progressPct + "%" : "Not recorded"}
                  </span>
                </div>
                <div
                  className="inspector-progress__track"
                  role="progressbar"
                  aria-label="Job payment progress"
                  aria-valuenow={progressWidth}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="inspector-progress__fill"
                    style={{ width: progressWidth + "%" }}
                  />
                </div>
              </div>

              {forecast && forecast.status !== "no-estimate" ? (
                <div className="inspector-progress__meta inspector-progress__meta--mt">
                  <span>Completion forecast</span>
                  <span
                    className="inspector-progress__pct"
                    style={
                      forecast.status === "late" || forecast.status === "stalled"
                        ? { color: "var(--warning)", fontWeight: 600 }
                        : undefined
                    }
                    title={
                      forecast.status === "stalled"
                        ? "No tracked activity in the last 14 days"
                        : "Velocity " + forecast.velocityHoursPerDay + "h per active day, " + forecast.activeDays + " active days in 14, confidence " + forecast.confidence
                    }
                  >
                    {forecast.status === "stalled"
                      ? "Stalled - no activity in 14 days"
                      : forecast.predictedDate
                        ? "Done ~" + forecast.predictedDate +
                          (forecast.status === "late"
                            ? " - after deadline"
                            : forecast.status === "tight"
                              ? " - tight vs deadline"
                              : "")
                        : "Not enough data"}
                  </span>
                </div>
              ) : null}
            </div>
          </section>

          {/* Navazane terminy + rychle pridani */}
          <section className="inspector-section" aria-labelledby="job-deadlines-heading">
            <div className="inspector-section__head">
              <div className="inspector-section__title-wrap">
                <h3 id="job-deadlines-heading" className="inspector-section__title">
                  Deadlines
                </h3>
                <span className="inspector-section__count">{jobDeadlines.length}</span>
              </div>
              {typeof onAddDeadline === "function" ? (
                <div className="inspector-section__actions">
                  <button
                    type="button"
                    className="inspector-btn inspector-btn--subtle"
                    onClick={() => setAddingDeadline((prev) => !prev)}
                  >
                    <Plus size={14} aria-hidden="true" />
                    <span>{addingDeadline ? "Cancel" : "Add deadline"}</span>
                  </button>
                </div>
              ) : null}
            </div>

            {addingDeadline ? (
              <form className="inspector-quick-form" onSubmit={handleCreateDeadline} noValidate>
                <div className="inspector-quick-form__grid">
                  <div className="inspector-quick-form__field inspector-quick-form__field--full">
                    <label className="inspector-quick-form__label" htmlFor="job-dl-title">
                      Title
                    </label>
                    <input
                      id="job-dl-title"
                      type="text"
                      className="inspector-input"
                      placeholder="Deliverable or milestone..."
                      value={deadlineDraft.text}
                      onChange={(e) =>
                        setDeadlineDraft((prev) => ({ ...prev, text: e.target.value }))
                      }
                    />
                    {deadlineErrors.text ? (
                      <span className="form-error" role="alert">
                        {deadlineErrors.text}
                      </span>
                    ) : null}
                  </div>
                  <div className="inspector-quick-form__field">
                    <label className="inspector-quick-form__label" htmlFor="job-dl-date">
                      Due date
                    </label>
                    <input
                      id="job-dl-date"
                      type="date"
                      className="inspector-input"
                      value={deadlineDraft.deadline}
                      onChange={(e) =>
                        setDeadlineDraft((prev) => ({ ...prev, deadline: e.target.value }))
                      }
                    />
                    {deadlineErrors.deadline ? (
                      <span className="form-error" role="alert">
                        {deadlineErrors.deadline}
                      </span>
                    ) : null}
                  </div>
                  <div className="inspector-quick-form__field">
                    <label className="inspector-quick-form__label" htmlFor="job-dl-prio">
                      Priority
                    </label>
                    <select
                      id="job-dl-prio"
                      className="inspector-select"
                      value={deadlineDraft.priorita}
                      onChange={(e) =>
                        setDeadlineDraft((prev) => ({ ...prev, priorita: e.target.value }))
                      }
                    >
                      <option value="">None</option>
                      <option value="1">1 - High</option>
                      <option value="2">2 - This week</option>
                      <option value="3">3 - Later</option>
                    </select>
                  </div>
                </div>
                <div className="inspector-quick-form__actions">
                  <button
                    type="button"
                    className="inspector-btn"
                    onClick={() => setAddingDeadline(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="inspector-btn inspector-btn--primary">
                    Save deadline
                  </button>
                </div>
              </form>
            ) : null}

            {jobDeadlines.length === 0 ? (
              <div className="inspector-empty">No deadlines linked to this job.</div>
            ) : (
              <div className="inspector-list">
                {jobDeadlines.map((d) => {
                  const done = Boolean(d.hotovo);
                  const due = daySlice(d.deadline || d.termin);
                  const overdue = !done && Boolean(due) && due < today;
                  const label = text(d.text || d.nazev || d.title).trim() || "Untitled deadline";
                  return (
                    <div className="inspector-list-row" key={d.id}>
                      <button
                        type="button"
                        className="record-check"
                        aria-pressed={done}
                        aria-label={(done ? "Mark open: " : "Mark done: ") + label}
                        onClick={() => onToggleDeadline && onToggleDeadline(d)}
                      >
                        {done ? (
                          <CheckSquare size={18} aria-hidden="true" />
                        ) : (
                          <Square size={18} aria-hidden="true" />
                        )}
                      </button>
                      <div className="inspector-row-main">
                        <span className={"inspector-row-title" + (done ? " is-done" : "")}>
                          {label}
                        </span>
                        <span className="inspector-row-sub">
                          {due ? due : "No due date"}
                        </span>
                      </div>
                      <span className="inspector-row-end">
                        {done ? (
                          <span className="record-badge record-badge--paid">Done</span>
                        ) : overdue ? (
                          <span className="record-badge record-badge--overdue">Overdue</span>
                        ) : null}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Navazane faktury a platby */}
          <section className="inspector-section" aria-labelledby="job-records-heading">
            <div className="inspector-section__head">
              <div className="inspector-section__title-wrap">
                <h3 id="job-records-heading" className="inspector-section__title">
                  Invoices &amp; Payments
                </h3>
                <span className="inspector-section__count">
                  {jobInvoices.length + jobPayments.length}
                </span>
              </div>
            </div>

            {jobInvoices.length === 0 && jobPayments.length === 0 ? (
              <div className="inspector-empty">No invoices or payments linked to this job.</div>
            ) : (
              <div className="inspector-list">
                {jobInvoices.map((inv) => {
                  const paid = isInvoicePaid(inv);
                  const due = daySlice(inv.splatnost || inv.dueDate || inv.due);
                  const overdue = !paid && Boolean(due) && due < today;
                  return (
                    <div className="inspector-list-row inspector-list-row--padded" key={"inv-" + inv.id}>
                      <FileText size={16} aria-hidden="true" className="ji-icon-accent" />
                      <div className="inspector-row-main">
                        <span className="inspector-row-title">{invoiceLabel(inv)}</span>
                        <span className="inspector-row-sub">
                          {paid
                            ? "Paid" + (inv.zaplaceno ? " " + daySlice(inv.zaplaceno) : "")
                            : due
                              ? (overdue ? "Overdue " : "Due ") + due
                              : "Unpaid invoice"}
                        </span>
                      </div>
                      <span className="inspector-row-end">
                        <span
                          className={
                            "record-badge " +
                            (paid ? "record-badge--paid" : overdue ? "record-badge--overdue" : "")
                          }
                        >
                          {paid ? "Paid" : overdue ? "Overdue" : "Unpaid"}
                        </span>
                        <strong>{money(Math.abs(safeAmount(inv)))}</strong>
                      </span>
                    </div>
                  );
                })}
                {jobPayments.map((p) => {
                  const expense = isExpensePayment(p);
                  const paidAt = daySlice(p.zaplaceno || p.datum || p.date);
                  return (
                    <div className="inspector-list-row inspector-list-row--padded" key={"pay-" + p.id}>
                      <Wallet size={16} aria-hidden="true" className="ji-icon-muted" />
                      <div className="inspector-row-main">
                        <span className="inspector-row-title">{paymentLabel(p)}</span>
                        <span className="inspector-row-sub">
                          {paidAt || "No date"} {p.cislo ? " | Ref " + p.cislo : ""}
                        </span>
                      </div>
                      <span
                        className={
                          "inspector-row-end " +
                          (expense ? "record-amount--out" : "record-amount--in")
                        }
                      >
                        {(expense ? "-" : "+") + money(Math.abs(safeAmount(p)))}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <AttachmentTray entityType="job" entityId={job.id} onNotify={onNotify} />
        </div>
      </div>
    </>
  );
  return typeof document !== "undefined" ? createPortal(content, document.body) : content;
}
