/* D98 - Apple Master-Detail ClientInspector (prave okno / mobilni sheet).
   Rychle akce kontaktu (kopie ICO/kontaktu, mailto, tel, web), souhrn hodnoty
   klienta (clientFinancials) a prehled zakazek, faktur i slibu. Jen ASCII. */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  BriefcaseBusiness,
  Check,
  ChevronRight,
  Clock,
  Copy,
  FileText,
  Globe,
  Mail,
  MapPin,
  Pencil,
  Phone,
  NotebookPen,
  Plus,
  StickyNote,
  Trash2,
  Users,
  X,
} from "lucide-react";
import ContactsPanel from "./ContactsPanel";
import QrPaymentModal from "./QrPaymentModal";
import { clientFinancials, clientPaymentVelocity, clientStatementRows,
  clientPaymentTrend, dormantClients } from "../data/finance";
import { buildStatementPdf } from "../data/statementPdf";
import { toCSV, downloadText } from "../data/export";
import { dateLabel, money } from "../data/format";
import {
  ACTIVITY_TYPES,
  activityFields,
  clientNoteFields,
  clientTimelineWithNotes,
  localDate,
  normalizeActivityType,
} from "../data/records";
import { buildWinbackEmail } from "../data/reminders";
import { readCompanyProfile } from "../data/companyProfile";
import AttachmentTray from "./AttachmentTray";
import { lockScroll } from "../data/scrollLock";
import { useStore } from "../data/store";

const PHASE_LABELS = [
  "Inquiry",
  "Call",
  "Proposal",
  "Deposit",
  "In build",
  "In delivery",
  "Paid",
  "Care",
];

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

function extractEmail(client) {
  const direct = text(
    (client && (client.email || client.mail)) ||
      (client && client.data && (client.data.email || client.data.mail))
  ).trim();
  if (direct) return direct;
  const contact = text(client && (client.kontakt || client.contact));
  const match = contact.match(/[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+/);
  return match ? match[0] : "";
}

function extractPhone(client) {
  const direct = text(
    (client && (client.telefon || client.phone || client.tel)) ||
      (client && client.data && (client.data.telefon || client.data.phone))
  ).trim();
  if (direct) return direct;
  const contact = text(client && (client.kontakt || client.contact));
  const match = contact.match(/(\+?\d[\d\s()-]{6,}\d)/);
  return match ? match[1].trim() : "";
}

function extractIco(client) {
  const direct = text(
    (client && (client.ico || client.ICO)) ||
      (client && client.data && (client.data.ico || client.data.ICO))
  ).trim();
  if (direct) return direct;
  const hay = [
    text(client && (client.kontakt || client.contact)),
    text(client && client.poznamka),
  ].join(" ");
  const match = hay.match(/\bI[Cc][Oo]\s*:?\s*(\d{6,8})\b/);
  return match ? match[1] : "";
}

function safeWebsiteUrl(raw) {
  const clean = text(raw).trim();
  if (!clean) return "";
  if (/^https?:\/\//i.test(clean)) return clean;
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(clean)) return "https://" + clean;
  return "";
}

function computeClientFinancials(client, jobs, invoices, payments) {
  const fromModule = clientFinancials(client, jobs, invoices, payments);
  const clientId = client && client.id;
  if (!clientId) return fromModule;

  const clientJobs = (jobs || []).filter(
    (j) => j && !j.smazano && j.klient === clientId
  );
  const jobIds = new Set(clientJobs.map((j) => j.id).filter(Boolean));
  const activeJobCount = clientJobs.filter((j) => {
    const f = Number(j.faze);
    return !Number.isFinite(f) || f < 6;
  }).length;

  const clientInvoices = (invoices || []).filter(
    (inv) =>
      inv &&
      !inv.smazano &&
      (inv.klient === clientId || (inv.zakazka && jobIds.has(inv.zakazka)))
  );

  let invoicedTotal = 0;
  let paidTotal = 0;
  let unpaidTotal = 0;
  for (const inv of clientInvoices) {
    const amt = Math.abs(safeAmount(inv));
    invoicedTotal += amt;
    if (isInvoicePaid(inv)) paidTotal += amt;
    else unpaidTotal += amt;
  }

  let contractFromJobs = 0;
  for (const j of clientJobs) {
    const c = Number(j.cena);
    if (Number.isFinite(c) && c > 0) contractFromJobs += c;
  }
  const totalContractValue = invoicedTotal > 0 ? invoicedTotal : contractFromJobs;

  if (
    fromModule &&
    (fromModule.jobCount > 0 ||
      fromModule.totalContractValue > 0 ||
      fromModule.paidTotal > 0 ||
      fromModule.unpaidTotal > 0)
  ) {
    return {
      ...fromModule,
      invoicedTotal: fromModule.invoicedTotal != null ? fromModule.invoicedTotal : invoicedTotal,
    };
  }

  return {
    jobCount: clientJobs.length,
    activeJobCount,
    totalContractValue,
    invoicedTotal,
    paidTotal,
    unpaidTotal,
  };
}

function formatActivityWhen(item) {
  const rawDatum = (item && item.data && item.data.datum) || (item && item.datum) || "";
  const day = daySlice((item && (item.kdy || rawDatum || item.zmeneno)) || "");
  let time = text(item && item.cas).trim();
  if (!time && /T\d{2}:\d{2}/.test(rawDatum)) {
    const parsed = new Date(rawDatum);
    if (!Number.isNaN(parsed.getTime())) {
      time =
        String(parsed.getHours()).padStart(2, "0") +
        ":" +
        String(parsed.getMinutes()).padStart(2, "0");
    }
  }
  if (day && time) return day + " " + time;
  return day || time || "Saved";
}

/* Relativni cas zaznamu v timeline ("2 days ago"). Freelancer skenuje
   historii rychle - relativni cas cte lip nez ISO datum. Absolutni datum
   zustava pro starsi zaznamy (presnost u veci pred mesici). */
function relativeActivityTime(item) {
  const rawDatum = (item && item.data && item.data.datum) || (item && item.datum) || "";
  const day = daySlice((item && (item.kdy || rawDatum || item.zmeneno)) || "");
  if (!day) return formatActivityWhen(item);
  const parsed = new Date(day + "T00:00:00");
  if (Number.isNaN(parsed.getTime())) return formatActivityWhen(item);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((today.getTime() - parsed.getTime()) / 86400000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return days + " days ago";
  if (days < 30) {
    const weeks = Math.floor(days / 7);
    return weeks === 1 ? "1 week ago" : weeks + " weeks ago";
  }
  if (days < 365) {
    const months = Math.floor(days / 30);
    return months === 1 ? "1 month ago" : months + " months ago";
  }
  return formatActivityWhen(item);
}

function ActivityKindIcon({ kind }) {
  if (kind === "Call") return <Phone size={14} aria-hidden="true" />;
  if (kind === "Email") return <Mail size={14} aria-hidden="true" />;
  if (kind === "Meeting") return <Users size={14} aria-hidden="true" />;
  return <StickyNote size={14} aria-hidden="true" />;
}

export default function ClientInspector({
  client,
  jobs = [],
  invoices = [],
  payments = [],
  promises = [],
  activities = [],
  onClose,
  onEdit,
  onDelete,
  onOpenJob,
  onNewJobForClient,
  onLogActivity,
  onDeleteActivity,
  onNotify,
  contacts = [],
  onAddContact,
  onDeleteContact,
  onUpdateContact,
  onArchiveClient,
}) {
  const closeBtnRef = useRef(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [copiedKey, setCopiedKey] = useState("");
  const [activityType, setActivityType] = useState("Call");
  const [activityDraft, setActivityDraft] = useState("");
  const [activityError, setActivityError] = useState("");
  const [noteDraft, setNoteDraft] = useState("");
  const [noteError, setNoteError] = useState("");
  const [qrPaymentOpen, setQrPaymentOpen] = useState(false);
  /* userId z store pro account-scoped company profil (IBAN v QR platbe) -
     stejny zdroj jako InvoiceQrModal, zadne duplikovane cteni. */
  const { user } = useStore();
  const userId = user && user.id ? user.id : null;

  const isOpen = Boolean(client);

  useEffect(() => {
    setConfirmDelete(false);
    setCopiedKey("");
    setActivityType("Call");
    setActivityDraft("");
    setActivityError("");
    setQrPaymentOpen(false);
  }, [client && client.id]);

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

  const today = localDate();
  const exportStatement = () => {
    if (!client || !client.id) return;
    const rows = clientStatementRows(client.id, invoices, {
      jobName: (jobId) => {
        const job = (jobs || []).find((j) => j && j.id === jobId);
        return job ? job.nazev || job.title || job.name || "" : "";
      },
    });
    if (rows.length === 0) {
      if (typeof onNotify === "function") onNotify("No invoices for this client yet.", "error");
      return;
    }
    const columns = [
      { key: "cislo", label: "number" },
      { key: "vystaveno", label: "issued" },
      { key: "splatnost", label: "due" },
      { key: "zakazka", label: "job" },
      { key: "castka_czk", label: "amount_czk" },
      { key: "mena", label: "currency" },
      { key: "status", label: "status" },
      { key: "zaplaceno", label: "paid" },
    ];
    const safeName = String(client.jmeno || client.name || "client").replace(/[^\w-]+/g, "-").slice(0, 40);
    downloadText(
      toCSV(rows, columns),
      "papayai-statement-" + safeName + ".csv",
      "text/csv;charset=utf-8"
    );
    if (typeof onNotify === "function") onNotify("Statement downloaded.", "success");
  };

  /* Vlna 13: PDF vypis pohybu klienta pro ucetnictvi. Generuje hand-rolled
     PDF 1.4 (src/data/statementPdf.js) - bez QR platby, vypis neni platebni
     doklad. Prazdny vypis se povoluje, ucetni muze chtit doklad o nulovem saldu. */
  const exportStatementPdf = () => {
    if (!client || !client.id) return;
    const rows = clientStatementRows(client.id, invoices, {
      jobName: (jobId) => {
        const job = (jobs || []).find((j) => j && j.id === jobId);
        return job ? job.nazev || job.title || job.name || "" : "";
      },
    });
    try {
      const profile = readCompanyProfile(undefined, userId) || {};
      const bytes = buildStatementPdf(client, rows, profile);
      const blob = new Blob([bytes], { type: "application/pdf" });
      const safeName = String(client.jmeno || client.name || "client").replace(/[^\w-]+/g, "-").slice(0, 40);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "vypis-pohybu-" + safeName + ".pdf";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      if (typeof onNotify === "function") onNotify("Statement PDF downloaded.", "success");
    } catch (err) {
      if (typeof onNotify === "function") {
        onNotify("PDF could not be generated: " + ((err && err.message) || "unknown error"), "error");
      }
    }
  };

  const clientJobs = useMemo(() => {
    if (!client) return [];
    return (jobs || []).filter((j) => j && !j.smazano && j.klient === client.id);
  }, [jobs, client]);

  const clientInvoices = useMemo(() => {
    if (!client) return [];
    const jobIds = new Set(clientJobs.map((j) => j.id).filter(Boolean));
    return (invoices || []).filter(
      (inv) =>
        inv &&
        !inv.smazano &&
        (inv.klient === client.id || (inv.zakazka && jobIds.has(inv.zakazka)))
    );
  }, [invoices, client, clientJobs]);

  const clientPromises = useMemo(() => {
    if (!client) return [];
    const nameLower = text(client.jmeno || client.name).trim().toLowerCase();
    return (promises || []).filter((p) => {
      if (!p || p.smazano) return false;
      if (p.klient && p.klient === client.id) return true;
      const komu = text(p.komu).trim().toLowerCase();
      return Boolean(nameLower && komu && komu === nameLower);
    });
  }, [promises, client]);

  const fin = useMemo(
    () => (client ? computeClientFinancials(client, jobs, invoices, payments) : null),
    [client, jobs, invoices, payments]
  );

  const clientTimeline = useMemo(
    () => (client ? clientTimelineWithNotes(activities, client.id) : []),
    [activities, client]
  );

  if (!client) return null;

  const handleLogActivity = (event) => {
    event.preventDefault();
    const fields = activityFields({
      klient: client.id,
      typ: activityType,
      text: activityDraft,
    });
    if (!fields) {
      setActivityError("Write an interaction note first.");
      return;
    }
    setActivityError("");
    if (typeof onLogActivity === "function") {
      onLogActivity(fields);
    }
    setActivityDraft("");
  };

  /* Rucni CRM poznamka - rychly zapis typu "klient slibil zaplatit do pateku"
     bez vybirani typu interakce. Uklada se do activities s data.source=manual,
     timeline ji pak ukaze odlisnou ikonou od automatickych udalosti. */
  const handleAddNote = (event) => {
    event.preventDefault();
    const fields = clientNoteFields({ text: noteDraft, clientId: client.id });
    if (!fields) {
      setNoteError("Write the note text first.");
      return;
    }
    setNoteError("");
    if (typeof onLogActivity === "function") {
      onLogActivity(fields);
    }
    setNoteDraft("");
  };

  const name = text(client.jmeno || client.name).trim() || "Unnamed client";

  /* Archived priznak klienta - skryva se z bezneho vyberu, historie zustava. */
  const isArchived = Boolean(client && client.data && client.data.archived);

  /* Payment velocity: za jak dlouho klient v prumeru zaplati. Metrika pro
     rozhodnuti o payment terms a zalohach - zobrazi se jen s daty. */
  const velocity = clientPaymentVelocity(client && client.id, invoices);

  /* Payment trend: plati stale pomaleji? Worsening = zkratit splatnost nebo
     vyzadat zalohu. Zobrazi se vedle velocity jako inline badge. */
  const trend = clientPaymentTrend(client && client.id, invoices);
  /* Dormant: klient bez zaplacene prijmove platby 90+ dni. Win-back signal -
   pro freelancera je levnejsi ozivit stavajiciho klienta nez ziskat noveho.
   data.payments jsou vsechny platby workspace, klientovo id se filtruje uvnitr. */
  const dormant = useMemo(() => {
    if (!client || !client.id) return null;
    const list = dormantClients(payments || [], {});
    return list.find((entry) => String(entry.clientId) === String(client.id)) || null;
  }, [client && client.id, payments]);

  /* Win-back: otevre mailto sablonu v mail klientu (uzivatel posila sam,
     zadna automatika) a zapise aktivitu typu Email do CRM timeline.
     Loop dormant signal -> akce uzavreny, stejny pattern jako upominky v Cash. */
  const handleWinbackEmail = () => {
    if (!client || !dormant) return;
    const profile = readCompanyProfile(undefined, userId) || {};
    const senderName = profile.ownerName || profile.companyName || "";
    const mail = buildWinbackEmail(client, dormant, { senderName });
    if (!mail || !mail.mailto) {
      if (typeof onNotify === "function") onNotify("Client has no email in contact details.", "error");
      return;
    }
    const fields = activityFields({
      klient: client.id,
      typ: "Email",
      text: "Win-back email sent (dormant " + dormant.daysSinceLastPayment + " days).",
    });
    if (fields && typeof onLogActivity === "function") {
      onLogActivity(fields);
    }
    window.open(mail.mailto, "_self");
  };

  const city = text(client.mesto || client.city).trim();
  const contact = text(client.kontakt || client.contact).trim();
  const note = text(client.poznamka).trim();
  const rawWeb = text(
    (client.data && client.data.web) || client.web || client.website
  ).trim();
  const webHref = safeWebsiteUrl(rawWeb);
  const email = extractEmail(client);
  const phone = extractPhone(client);
  const ico = extractIco(client);
  const firstContact = daySlice(client.prvni || client.created_at || client.createdAt);

  const copyValue = async (key, value, label) => {
    if (!value) return;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(value);
      }
      setCopiedKey(key);
      if (typeof onNotify === "function") onNotify(label + " copied", "success");
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? "" : prev));
      }, 1800);
    } catch {
      if (typeof onNotify === "function") onNotify("Could not copy to clipboard");
    }
  };

  const invoicedDisplay =
    fin.invoicedTotal !== undefined ? fin.invoicedTotal : fin.totalContractValue;

  return (
    <>
      <div className="inspector-scrim" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="client-inspector-title"
        className="inspector-sheet"
      >
        <div className="inspector-grabber-wrap" aria-hidden="true">
          <span className="inspector-grabber" />
        </div>

        <header className="inspector-header">
          <div className="inspector-header__top">
            <div className="inspector-header__titles">
              <span className="inspector-eyebrow">Client Inspector</span>
              <h2 id="client-inspector-title" className="inspector-title">
                {name}
              </h2>
            </div>
            <div className="inspector-header__actions">
              <button
                type="button"
                className="inspector-btn"
                onClick={() => setQrPaymentOpen(true)}
                aria-label="Create QR payment request for this client"
              >
                <span>QR payment</span>
              </button>
              <button
                type="button"
                className="inspector-btn"
                onClick={() => onEdit(client)}
              >
                <Pencil size={14} aria-hidden="true" />
                <span>Edit</span>
              </button>
            <button
              type="button"
              className="inspector-btn"
              onClick={() => {
                if (typeof onArchiveClient === "function") onArchiveClient(client, !isArchived);
              }}
              aria-label={(isArchived ? "Unarchive" : "Archive") + " client " + (name || "")}
            >
              {isArchived ? "Unarchive" : "Archive"}
            </button>
              <button
                ref={closeBtnRef}
                type="button"
                className="inspector-close"
                aria-label="Close client inspector"
                onClick={onClose}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="inspector-meta-row">
            {city ? (
              <span className="inspector-pill">
                <MapPin size={13} aria-hidden="true" />
                <span className="inspector-pill__text">{city}</span>
              </span>
            ) : null}

            {firstContact ? (
              <span className="inspector-pill">
                <span className="inspector-pill__text">
                  Since {dateLabel(firstContact)}
                </span>
              </span>
            ) : null}

            {ico ? (
              <span className="inspector-pill">
                <span className="inspector-pill__text">ICO {ico}</span>
              </span>
            ) : null}

            {!confirmDelete ? (
              <button
                type="button"
                className="inspector-btn inspector-btn--subtle"
                onClick={() => setConfirmDelete(true)}
                style={{ color: "var(--danger)" }}
              >
                <Trash2 size={13} aria-hidden="true" />
                <span>Delete</span>
              </button>
            ) : null}
          </div>

          {confirmDelete ? (
            <div className="inspector-quick-form" role="alert">
              <span className="inspector-row-title">
                Delete this client? Existing jobs will keep their records.
              </span>
              <div className="inspector-quick-form__actions">
                <button
                  type="button"
                  className="inspector-btn"
                  onClick={() => setConfirmDelete(false)}
                >
                  Keep client
                </button>
                <button
                  type="button"
                  className="inspector-btn"
                  style={{
                    background: "var(--danger)",
                    borderColor: "var(--danger)",
                    color: "var(--on-danger)",
                  }}
                  onClick={() => onDelete(client.id)}
                >
                  Delete client
                </button>
              </div>
            </div>
          ) : null}
        </header>

        <div className="inspector-body">
          {/* Rychle akce kontaktu */}
          <section className="inspector-section" aria-labelledby="client-contact-heading">
            <div className="inspector-section__head">
              <div className="inspector-section__title-wrap">
                <h3 id="client-contact-heading" className="inspector-section__title">
                  Quick contact
                </h3>
              </div>
            </div>

            {email || phone || webHref || contact || ico ? (
              <div className="inspector-contacts">
                {email ? (
                  <a
                    href={"mailto:" + email}
                    className="inspector-contact-chip"
                  >
                    <Mail size={14} aria-hidden="true" />
                    <span className="inspector-contact-chip__text">{email}</span>
                  </a>
                ) : null}

                {phone ? (
                  <a
                    href={"tel:" + phone.replace(/\s+/g, "")}
                    className="inspector-contact-chip"
                  >
                    <Phone size={14} aria-hidden="true" />
                    <span className="inspector-contact-chip__text">{phone}</span>
                  </a>
                ) : null}

                {webHref ? (
                  <a
                    href={webHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inspector-contact-chip"
                  >
                    <Globe size={14} aria-hidden="true" />
                    <span className="inspector-contact-chip__text">{rawWeb}</span>
                  </a>
                ) : null}

                {contact ? (
                  <button
                    type="button"
                    className="inspector-contact-chip"
                    onClick={() => copyValue("contact", contact, "Contact")}
                  >
                    {copiedKey === "contact" ? (
                      <Check size={14} aria-hidden="true" />
                    ) : (
                      <Copy size={14} aria-hidden="true" />
                    )}
                    <span className="inspector-contact-chip__text">
                      {copiedKey === "contact" ? "Copied contact" : "Copy contact"}
                    </span>
                  </button>
                ) : null}

                {ico ? (
                  <button
                    type="button"
                    className="inspector-contact-chip"
                    onClick={() => copyValue("ico", ico, "ICO")}
                  >
                    {copiedKey === "ico" ? (
                      <Check size={14} aria-hidden="true" />
                    ) : (
                      <Copy size={14} aria-hidden="true" />
                    )}
                    <span className="inspector-contact-chip__text">
                      {copiedKey === "ico" ? "Copied ICO" : "Copy ICO " + ico}
                    </span>
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="inspector-empty">No contact details recorded.</div>
            )}

            {note ? (
              <div className="inspector-card">
                <p className="inspector-note">{note}</p>
              </div>
            ) : null}
          </section>

          {/* D110 B6: kontaktni osoby klienta (multi-contact) */}
          <ContactsPanel
            client={client}
            contacts={contacts}
            onAdd={onAddContact}
            onDelete={onDeleteContact}
            onUpdate={onUpdateContact}
          />

          {/* Souhrn hodnoty klienta */}
          <section className="inspector-section" aria-labelledby="client-value-heading">
            <div className="inspector-section__head">
              <div className="inspector-section__title-wrap">
                <h3 id="client-value-heading" className="inspector-section__title">
                  Client value
                </h3>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  className="record-action"
                  onClick={exportStatement}
                  aria-label="Export client statement as CSV"
                >
                  Export statement
                </button>
                <button
                  type="button"
                  className="record-action"
                  onClick={exportStatementPdf}
                  aria-label="Download client statement as PDF"
                >
                  Statement PDF
                </button>
              </div>
              
            </div>

            <div
              className="inspector-stats-grid"
              style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}
            >
              <div className="inspector-stat">
                <span className="inspector-stat__label">Total invoiced</span>
                <span className="inspector-stat__value">{money(invoicedDisplay)}</span>
              </div>
              <div className="inspector-stat">
                <span className="inspector-stat__label">Paid</span>
                <span className="inspector-stat__value inspector-stat__value--accent">
                  {money(fin.paidTotal)}
                </span>
              </div>
              <div className="inspector-stat">
                <span className="inspector-stat__label">Open balance</span>
                <span
                  className={
                    "inspector-stat__value" +
                    (fin.unpaidTotal > 0 ? " inspector-stat__value--warning" : "")
                  }
                >
                  {money(fin.unpaidTotal)}
                </span>
              </div>
              <div className="inspector-stat">
                <span className="inspector-stat__label">Active jobs</span>
                <span className="inspector-stat__value">{fin.activeJobCount}</span>
                <span className="inspector-stat__hint">{fin.jobCount} total</span>
              </div>
              {velocity ? (
                <div className="inspector-stat">
                  <span className="inspector-stat__label">Avg days to pay</span>
                  <span
                    className={
                      "inspector-stat__value" +
                      (velocity.avgDaysLate > 7 ? " inspector-stat__value--warning" : "")
                    }
                  >
                    {velocity.avgDaysToPay}
                  </span>
                  <span className="inspector-stat__hint">
                    {velocity.lateCount > 0
                      ? velocity.lateCount + " of " + velocity.paidCount + " late (avg +" + velocity.avgDaysLate + "d)"
                      : velocity.paidCount + " paid on time"}
                  </span>
                </div>
              ) : null}
            </div>
              {trend.direction !== "insufficient data" ? (
                <div className="inspector-stat">
                  <span className="inspector-stat__label">Payment trend</span>
                  <span className={"inspector-stat__value" + (trend.direction === "worsening" ? " inspector-stat__value--warning" : "")}>
                    {trend.direction === "worsening" ? "Worsening" : trend.direction === "improving" ? "Improving" : "Stable"}
                  </span>
                  <span className="inspector-stat__hint">
                    avg {trend.firstAvgLate}d late → {trend.lastAvgLate}d late
                  </span>
                </div>
              ) : null}
              {dormant ? (
                <div className="inspector-stat">
                  <span className="inspector-stat__label">Client status</span>
                  <span className="inspector-stat__value inspector-stat__value--warning">Dormant</span>
                  <span className="inspector-stat__hint">
                    no payment in {dormant.daysSinceLastPayment}d — win back?
                  </span>
                  <button
                    type="button"
                    className="inspector-btn"
                    onClick={handleWinbackEmail}
                    disabled={!email}
                    title={email ? "Open a friendly win-back email draft" : "Client has no email"}
                    aria-label="Send win-back email to dormant client"
                  >
                    <Mail size={13} aria-hidden="true" />
                    <span>Send win-back email</span>
                  </button>
                </div>
              ) : null}
          </section>

          {/* Zakazky klienta + tlacitko + New Job for Client */}
          <section className="inspector-section" aria-labelledby="client-jobs-heading">
            <div className="inspector-section__head">
              <div className="inspector-section__title-wrap">
                <h3 id="client-jobs-heading" className="inspector-section__title">
                  Jobs
                </h3>
                <span className="inspector-section__count">{clientJobs.length}</span>
              </div>
              {typeof onNewJobForClient === "function" ? (
                <div className="inspector-section__actions">
                  <button
                    type="button"
                    className="inspector-btn inspector-btn--primary"
                    onClick={() => onNewJobForClient(client)}
                  >
                    <Plus size={14} aria-hidden="true" />
                    <span>New Job for Client</span>
                  </button>
                </div>
              ) : null}
            </div>

            {clientJobs.length === 0 ? (
              <div className="inspector-empty">No jobs linked to this client yet.</div>
            ) : (
              <div className="inspector-list">
                {clientJobs.map((j) => {
                  const jobTitle = text(j.nazev).trim() || "Untitled job";
                  const faze = Number.isFinite(Number(j.faze)) ? Number(j.faze) : 0;
                  const phaseName = PHASE_LABELS[faze] || "Inquiry";
                  const priceStr = j.cena != null ? money(j.cena) : "No price";
                  return (
                    <button
                      key={j.id}
                      type="button"
                      className="inspector-list-row--button"
                      onClick={() => onOpenJob && onOpenJob(j)}
                      style={{ display: "flex", alignItems: "center", gap: 10 }}
                    >
                      <BriefcaseBusiness
                        size={16}
                        aria-hidden="true"
                        style={{ color: "var(--accent-blue)", flexShrink: 0 }}
                      />
                      <span className="inspector-row-main">
                        <span className="inspector-row-title">{jobTitle}</span>
                        <span className="inspector-row-sub">
                          {phaseName}
                          {j.termin ? " | Due " + daySlice(j.termin) : ""}
                        </span>
                      </span>
                      <span className="inspector-row-end">
                        <strong>{priceStr}</strong>
                        <ChevronRight size={15} aria-hidden="true" />
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Faktury klienta */}
          <section className="inspector-section" aria-labelledby="client-invoices-heading">
            <div className="inspector-section__head">
              <div className="inspector-section__title-wrap">
                <h3 id="client-invoices-heading" className="inspector-section__title">
                  Invoices
                </h3>
                <span className="inspector-section__count">{clientInvoices.length}</span>
              </div>
            </div>

            {clientInvoices.length === 0 ? (
              <div className="inspector-empty">No invoices linked to this client.</div>
            ) : (
              <div className="inspector-list">
                {clientInvoices.map((inv) => {
                  const paid = isInvoicePaid(inv);
                  const due = daySlice(inv.splatnost || inv.dueDate || inv.due);
                  const overdue = !paid && Boolean(due) && due < today;
                  const num = text(inv.cislo || inv.number).trim();
                  const desc = text(
                    (inv.data && inv.data.popis) || inv.popis || inv.description || inv.nazev
                  ).trim();
                  const label = num && desc ? num + " - " + desc : num || desc || "Invoice";
                  return (
                    <div className="inspector-list-row inspector-list-row--padded" key={inv.id}>
                      <FileText
                        size={16}
                        aria-hidden="true"
                        style={{ color: "var(--accent-blue)", flexShrink: 0 }}
                      />
                      <div className="inspector-row-main">
                        <span className="inspector-row-title">{label}</span>
                        <span className="inspector-row-sub">
                          {paid
                            ? "Paid" + (inv.zaplaceno ? " " + daySlice(inv.zaplaceno) : "")
                            : due
                              ? (overdue ? "Overdue " : "Due ") + due
                              : "Unpaid"}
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
              </div>
            )}
          </section>

          {/* Sliby navazane na klienta */}
          <section className="inspector-section" aria-labelledby="client-promises-heading">
            <div className="inspector-section__head">
              <div className="inspector-section__title-wrap">
                <h3 id="client-promises-heading" className="inspector-section__title">
                  Promises
                </h3>
                <span className="inspector-section__count">{clientPromises.length}</span>
              </div>
            </div>

            {clientPromises.length === 0 ? (
              <div className="inspector-empty">No promises linked to this client.</div>
            ) : (
              <div className="inspector-list">
                {clientPromises.map((p) => {
                  const fulfilled = Boolean(p.splneno);
                  const due = daySlice(p.termin);
                  const overdue = !fulfilled && Boolean(due) && due < today;
                  const body = text(p.text || p.title || p.name).trim() || "Untitled promise";
                  return (
                    <div className="inspector-list-row inspector-list-row--padded" key={p.id}>
                      <div className="inspector-row-main">
                        <span className={"inspector-row-title" + (fulfilled ? " is-done" : "")}>
                          {body}
                        </span>
                        <span className="inspector-row-sub">
                          {fulfilled
                            ? "Fulfilled " + daySlice(p.splneno)
                            : due
                              ? "Target " + due
                              : "No target date"}
                        </span>
                      </div>
                      <span className="inspector-row-end">
                        <span
                          className={
                            "record-badge " +
                            (fulfilled
                              ? "record-badge--paid"
                              : overdue
                                ? "record-badge--overdue"
                                : "")
                          }
                        >
                          {fulfilled ? "Fulfilled" : overdue ? "Overdue" : "Open"}
                        </span>
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* CRM Interaction Timeline (aktivity) */}
          <section className="inspector-section" aria-labelledby="client-timeline-heading">
            <div className="inspector-section__head">
              <div className="inspector-section__title-wrap">
                <h3 id="client-timeline-heading" className="inspector-section__title">
                  Interaction Timeline
                </h3>
                <span className="inspector-section__count">{clientTimeline.length}</span>
              </div>
            </div>

            <form className="inspector-quick-form" onSubmit={handleLogActivity} noValidate>
              <div className="crm-type-pills" role="group" aria-label="Interaction type">
                {ACTIVITY_TYPES.map((typeOption) => {
                  const active = activityType === typeOption;
                  return (
                    <button
                      key={typeOption}
                      type="button"
                      className={"crm-type-pill" + (active ? " is-active" : "")}
                      aria-pressed={active}
                      onClick={() => setActivityType(typeOption)}
                    >
                      <ActivityKindIcon kind={typeOption} />
                      <span>{typeOption}</span>
                    </button>
                  );
                })}
              </div>
              <div className="inspector-inline-row">
                <input
                  type="text"
                  className="inspector-input"
                  aria-label="Interaction summary"
                  placeholder={"Log " + activityType.toLowerCase() + " note..."}
                  value={activityDraft}
                  onChange={(e) => {
                    setActivityDraft(e.target.value);
                    if (activityError) setActivityError("");
                  }}
                />
                <button type="submit" className="inspector-btn inspector-btn--primary">
                  Log
                </button>
              </div>
              {activityError ? (
                <span className="form-error" role="alert">
                  {activityError}
                </span>
              ) : null}
            </form>

            {/* Quick note: rucni CRM poznamka jednim polem, bez vybirani typu.
                Uklada se s data.source=manual - v timeline ma vlastni ikonu,
                aby sla odlisit od automatickych udalosti (faktura, reminder). */}
            <form className="inspector-quick-form" onSubmit={handleAddNote} noValidate>
              <div className="inspector-inline-row">
                <input
                  type="text"
                  className="inspector-input"
                  aria-label="Client note"
                  placeholder="Quick note - client promised to pay by Friday..."
                  value={noteDraft}
                  onChange={(e) => {
                    setNoteDraft(e.target.value);
                    if (noteError) setNoteError("");
                  }}
                />
                <button type="submit" className="inspector-btn">
                  Add note
                </button>
              </div>
              {noteError ? (
                <span className="form-error" role="alert">
                  {noteError}
                </span>
              ) : null}
            </form>

            {clientTimeline.length === 0 ? (
              <div className="inspector-empty">
                No interactions logged yet. Record a call, email, meeting, or note above.
              </div>
            ) : (
              <div className="inspector-list">
                {clientTimeline.map((item) => {
                  const kind = normalizeActivityType(
                    (item.data && item.data.typ) || item.typ || item.druh
                  );
                  const manual = item.isManualNote === true ||
                    (item.data && item.data.source === "manual");
                  const when = relativeActivityTime(item);
                  const kindLabel = manual ? "Note" : kind;
                  return (
                    <div className="inspector-list-row inspector-list-row--padded" key={item.id}>
                      <span
                        className="crm-timeline-icon"
                        data-kind={manual ? "ManualNote" : kind}
                      >
                        {manual ? (
                          <NotebookPen size={14} aria-hidden="true" />
                        ) : (
                          <ActivityKindIcon kind={kind} />
                        )}
                      </span>
                      <div className="inspector-row-main">
                        <span className="inspector-row-title">
                          {text(item.text).trim() || kindLabel}
                        </span>
                        <span className="inspector-row-sub">
                          <Clock
                            size={11}
                            aria-hidden="true"
                            style={{ verticalAlign: "-1px", marginRight: 4 }}
                          />
                          {kindLabel} - {when}
                          {manual ? " - manual" : ""}
                        </span>
                      </div>
                      {typeof onDeleteActivity === "function" ? (
                        <button
                          type="button"
                          className="inspector-item-remove"
                          aria-label={"Delete " + kind.toLowerCase() + " log"}
                          onClick={() => onDeleteActivity(item.id)}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <AttachmentTray entityType="client" entityId={client.id} onNotify={onNotify} />
        </div>
      </div>

      {qrPaymentOpen ? (
        <QrPaymentModal
          client={client}
          userId={userId}
          onClose={() => setQrPaymentOpen(false)}
          onNotify={onNotify}
        />
      ) : null}
    </>
  );
}
