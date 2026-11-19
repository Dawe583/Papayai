/* D98 - Apple Master-Detail ClientInspector (prave okno / mobilni sheet).
   Rychle akce kontaktu (kopie ICO/kontaktu, mailto, tel, web), souhrn hodnoty
   klienta (clientFinancials) a prehled zakazek, faktur i slibu. Jen ASCII. */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  BriefcaseBusiness,
  Check,
  ChevronRight,
  Copy,
  FileText,
  Globe,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { clientFinancials } from "../data/finance";
import { dateLabel, money } from "../data/format";
import { localDate } from "../data/records";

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

export default function ClientInspector({
  client,
  jobs = [],
  invoices = [],
  payments = [],
  promises = [],
  onClose,
  onEdit,
  onDelete,
  onOpenJob,
  onNewJobForClient,
  onNotify,
}) {
  const closeBtnRef = useRef(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [copiedKey, setCopiedKey] = useState("");

  const isOpen = Boolean(client);

  useEffect(() => {
    setConfirmDelete(false);
    setCopiedKey("");
  }, [client && client.id]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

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
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);

  const today = localDate();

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

  if (!client) return null;

  const name = text(client.jmeno || client.name).trim() || "Unnamed client";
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
                onClick={() => onEdit(client)}
              >
                <Pencil size={14} aria-hidden="true" />
                <span>Edit</span>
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

          {/* Souhrn hodnoty klienta */}
          <section className="inspector-section" aria-labelledby="client-value-heading">
            <div className="inspector-section__head">
              <div className="inspector-section__title-wrap">
                <h3 id="client-value-heading" className="inspector-section__title">
                  Client value
                </h3>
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
            </div>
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
        </div>
      </div>
    </>
  );
}
