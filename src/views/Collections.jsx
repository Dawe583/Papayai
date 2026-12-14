/* M2 - Collections workbench: jedna pracovni fronta pohledavek.
   Aging buckety z queue dat (click-to-filter, strip vzdy souhlasi s frontou),
   flat/client grouping s per-client digest upominkou, eskalacni levely,
   sdilene akce pres createInvoiceActions (remind/mark paid/QR/open invoice).
   UI anglicky, komentare cesky bez diakritiky, pouze ASCII. */
import { useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FileText,
  HandCoins,
  MailWarning,
  Search,
  Users,
} from "lucide-react";
import { useStore } from "../data/store";
import { localDate } from "../data/records";
import { money } from "../data/format";
import { agingBucketKey, buildCollectionsQueue, groupQueueByClient } from "../data/collections";
import { buildDigestEmail, buildReminderActivity } from "../data/reminders";
import { activityFields } from "../data/records";
import { readCompanyProfile } from "../data/companyProfile";
import { createInvoiceActions } from "../data/invoiceActions";
import EmptyState from "../components/EmptyState";
import Button from "../components/ui/Button";
import InvoiceQrModal from "../components/InvoiceQrModal";

function seznam(arr) {
  return (Array.isArray(arr) ? arr : []).filter((row) => row && !row.smazano);
}

const BUCKETS = [
  { key: "d1_30", label: "1-30d overdue" },
  { key: "d31_60", label: "31-60d overdue" },
  { key: "d60plus", label: "60d+ overdue" },
  { key: "dueSoon", label: "Due soon" },
];

function bucketOf(item) {
  return item.status === "dueSoon" ? "dueSoon" : agingBucketKey(item);
}

/* Rozlozi queue polozky do bucket souctu - strip vizualizuje presne to,
   co fronta obsahuje, takze click-to-filter nikdy neukaze prazdno ve chvili,
   kdy karta hlasi nenulovy count. */
function bucketSummary(items) {
  const out = {};
  for (const b of BUCKETS) out[b.key] = { count: 0, czk: 0, unpriced: 0 };
  for (const item of items) {
    const key = bucketOf(item);
    if (!out[key]) continue;
    out[key].count += 1;
    if (item.remainingCzk === null || item.remainingCzk === undefined) out[key].unpriced += 1;
    else out[key].czk += item.remainingCzk;
  }
  for (const b of BUCKETS) out[b.key].czk = Math.round(out[b.key].czk * 100) / 100;
  return out;
}

function rowBadge(item) {
  if (item.status === "overdue") {
    return "Overdue " + item.daysOverdue + "d · Level " + item.escalation.level;
  }
  return item.daysUntilDue === 0 ? "Due today" : "Due in " + item.daysUntilDue + "d";
}

function QueueRow({ item, onRemind, onMarkPaid, onOpenQr, onOpenInvoice, nested }) {
  return (
    <div className={"collections-queue__row" + (nested ? " collections-queue__row--nested" : "")}>
      <button
        type="button"
        className="collections-queue__main collections-queue__main--btn"
        onClick={() => onOpenInvoice(item.invoice)}
        aria-label={"Open invoice: " + item.title}
      >
        <span className="collections-queue__item-title">{item.title}</span>
        <span className="collections-queue__meta">
          <span className="collections-queue__client">{item.clientName || "No client"}</span>
          <span
            className={
              "record-badge " +
              (item.status === "overdue" ? "record-badge--overdue" : "record-badge--risk-tight")
            }
          >
            {rowBadge(item)}
          </span>
        </span>
      </button>
      <div className="collections-queue__value">
        <span className="collections-queue__remaining">{money(item.remaining, item.currency)}</span>
        {item.currency !== "CZK" && item.remainingCzk !== null ? (
          <span className="collections-queue__czk">{"(" + money(item.remainingCzk, "CZK") + ")"}</span>
        ) : null}
      </div>
      <div className="collections-queue__actions">
        <Button
          size="small"
          variant={item.status === "overdue" ? "contained" : "outlined"}
          onClick={() => onRemind(item.invoice)}
          aria-label={"Send payment reminder for " + item.title}
        >
          Remind
        </Button>
        <Button
          size="small"
          variant="outlined"
          onClick={() => onMarkPaid(item.invoice)}
          aria-label={"Mark invoice paid: " + item.title}
        >
          Mark paid
        </Button>
        <Button
          size="small"
          variant="text"
          onClick={() => onOpenQr(item.invoice)}
          aria-label={"QR and PDF for " + item.title}
        >
          QR / PDF
        </Button>
      </div>
    </div>
  );
}

export default function Collections({ onNavigate }) {
  const { data, user, addRecord, updateRecord, notify } = useStore();
  const userId = user?.id ?? null;
  const [bucketFilter, setBucketFilter] = useState(null);
  const [search, setSearch] = useState("");
  const [groupMode, setGroupMode] = useState("invoice");
  const [qrInvoice, setQrInvoice] = useState(null);
  const [openGroups, setOpenGroups] = useState(() => new Set());

  const invoices = useMemo(() => seznam(data && data.invoices), [data]);
  const payments = useMemo(() => seznam(data && data.payments), [data]);
  const jobs = useMemo(() => seznam(data && data.jobs), [data]);
  const clients = useMemo(() => seznam(data && data.clients), [data]);
  const contacts = useMemo(() => seznam(data && data.contacts), [data]);
  const activities = useMemo(() => seznam(data && data.activities), [data]);
  const dnes = localDate();

  const { oznacitZaplaceno, pripomenoutFakturu } = useMemo(
    () =>
      createInvoiceActions({
        invoices,
        payments,
        jobs,
        clients,
        contacts,
        activities,
        userId,
        addRecord,
        updateRecord,
        notify,
      }),
    [invoices, payments, jobs, clients, contacts, activities, userId, addRecord, updateRecord, notify]
  );

  const queue = useMemo(
    () => buildCollectionsQueue(invoices, payments, clients, activities, dnes, contacts),
    [invoices, payments, clients, contacts, activities, dnes]
  );

  const strip = useMemo(() => bucketSummary(queue.items), [queue]);

  const filtered = useMemo(() => {
    let rows = queue.items;
    if (bucketFilter) rows = rows.filter((item) => bucketOf(item) === bucketFilter);
    const q = search.trim().toLowerCase();
    if (q) {
      rows = rows.filter((item) =>
        [item.title, item.cislo, item.clientName]
          .filter(Boolean)
          .some((s) => String(s).toLowerCase().includes(q))
      );
    }
    return rows;
  }, [queue, bucketFilter, search]);

  const groups = useMemo(() => groupQueueByClient(filtered), [filtered]);

  const openInvoice = (invoice) => {
    if (invoice && invoice.id && typeof onNavigate === "function") {
      onNavigate("cash", { type: "openInvoice", invoiceId: invoice.id });
    }
  };

  const toggleGroup = (key) => {
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  /* Digest upominka pro jednoho klienta: jeden e-mail se vsemi overdue
     fakturami skupiny misto N mailto oken. Aktivity se loguji per faktura,
     stejny pattern jako batch flow v Cash. */
  const sendGroupDigest = async (group) => {
    if (!group || !group.clientEmail) {
      notify("Client has no email in contact details.", "error");
      return;
    }
    const profile = readCompanyProfile(undefined, userId);
    const issuerName = profile && (profile.ownerName || profile.companyName);
    const overdueInvoices = group.items
      .filter((item) => item.status === "overdue")
      .map((item) => ({ ...item.invoice, remaining: item.remaining, currency: item.currency }));
    if (!overdueInvoices.length) {
      notify("Nothing overdue for this client.", "error");
      return;
    }
    const mail = buildDigestEmail(
      {
        klient: group.clientId,
        clientName: group.clientName,
        issuerName,
        invoices: overdueInvoices,
      },
      dnes
    );
    if (!mail) {
      notify("Reminder could not be prepared.", "error");
      return;
    }
    const href =
      "mailto:" + encodeURIComponent(group.clientEmail) +
      "?subject=" + encodeURIComponent(mail.subject) +
      "&body=" + encodeURIComponent(mail.body);
    for (const inv of overdueInvoices) {
      const fields = activityFields(
        buildReminderActivity(inv, { clientId: group.clientId, today: new Date() }),
        new Date()
      );
      if (fields) addRecord("activities", fields);
    }
    notify(
      "Digest prepared for " + (group.clientName || "client") +
        " (" + overdueInvoices.length + (overdueInvoices.length === 1 ? " invoice)" : " invoices)"),
      "success"
    );
    window.open(href, "_self");
  };

  const hasAnyInvoices = invoices.length > 0;

  return (
    <div className="collections-view">
      <header className="app-view-header">
        <p className="app-kicker">Finance &amp; Markets</p>
        <h1>Collections</h1>
        <p className="app-subtitle">One work queue for receivables - aging, reminders, actions.</p>
      </header>

      {!hasAnyInvoices ? (
        <EmptyState
          icon={FileText}
          title="No invoices yet"
          detail="Create your first invoice in Cash and overdue or upcoming ones will show up here."
          actionLabel="Open Cash"
          onAction={() => typeof onNavigate === "function" && onNavigate("cash")}
        />
      ) : queue.totalCount === 0 ? (
        <section className="app-section collections-queue collections-queue--clear" aria-label="Collections status">
          <div className="collections-queue__clear-row" role="status">
            <CheckCircle2 size={18} className="collections-queue__clear-icon" aria-hidden="true" />
            <span className="collections-queue__clear-text">
              All receivables on track - nothing overdue or due within 7 days.
            </span>
          </div>
        </section>
      ) : (
        <>
          {/* Aging strip: click-to-filter, soucty primo z queue polozek. */}
          <section className="app-section" aria-label="Aging buckets">
            <div className="aging-strip">
              {BUCKETS.map((b) => {
                const sum = strip[b.key];
                const active = bucketFilter === b.key;
                return (
                  <button
                    key={b.key}
                    type="button"
                    className={
                      "aging-strip__card aging-strip__card--" + b.key + (active ? " is-active" : "")
                    }
                    onClick={() => setBucketFilter(active ? null : b.key)}
                    aria-pressed={active}
                    aria-label={
                      b.label + ": " + sum.count + " invoices, " + money(sum.czk, "CZK") +
                      (active ? " - filter active, click to clear" : " - click to filter")
                    }
                  >
                    <span className="aging-strip__label">{b.label}</span>
                    <span className="aging-strip__amount">{money(sum.czk, "CZK")}</span>
                    <span className="aging-strip__count">
                      {sum.count} {sum.count === 1 ? "invoice" : "invoices"}
                      {sum.unpriced ? " · " + sum.unpriced + " unpriced FX" : ""}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="app-section" aria-labelledby="collections-queue-heading">
            <div className="app-section-head record-head">
              <h2 id="collections-queue-heading">
                <HandCoins size={20} aria-hidden="true" /> Work queue
                {bucketFilter ? (
                  <span className="app-kpi-hint">{" · filtered: " + BUCKETS.find((b) => b.key === bucketFilter).label}</span>
                ) : null}
              </h2>
              <div className="record-head__tools">
                <label className="app-nav-btn app-search-field">
                  <Search size={16} aria-hidden="true" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    aria-label="Search queue"
                    placeholder="Search invoices or clients"
                  />
                </label>
                <div className="aging-view-toggle" role="group" aria-label="Grouping">
                  <Button
                    size="small"
                    variant={groupMode === "invoice" ? "contained" : "outlined"}
                    onClick={() => setGroupMode("invoice")}
                    aria-pressed={groupMode === "invoice"}
                  >
                    By invoice
                  </Button>
                  <Button
                    size="small"
                    variant={groupMode === "client" ? "contained" : "outlined"}
                    onClick={() => setGroupMode("client")}
                    aria-pressed={groupMode === "client"}
                    startIcon={<Users size={14} aria-hidden="true" />}
                  >
                    By client
                  </Button>
                </div>
              </div>
            </div>

            {filtered.length === 0 ? (
              <p className="app-kpi-hint collections-empty-hint">
                Nothing matches{bucketFilter ? " this bucket" : ""}{search ? " this search" : ""}.
              </p>
            ) : groupMode === "invoice" ? (
              <div className="app-list collections-queue__list">
                {filtered.map((item) => (
                  <QueueRow
                    key={"col:" + item.id}
                    item={item}
                    onRemind={pripomenoutFakturu}
                    onMarkPaid={oznacitZaplaceno}
                    onOpenQr={setQrInvoice}
                    onOpenInvoice={openInvoice}
                  />
                ))}
              </div>
            ) : (
              <div className="app-list collections-queue__list">
                {groups.map((group) => {
                  const key = group.clientId === null ? "__none" : String(group.clientId);
                  const open = openGroups.has(key);
                  return (
                    <div className="collections-group" key={"grp:" + key}>
                      <div className="collections-group__head">
                        <button
                          type="button"
                          className="collections-group__toggle"
                          onClick={() => toggleGroup(key)}
                          aria-expanded={open}
                          aria-label={(open ? "Collapse " : "Expand ") + (group.clientName || "invoices without client")}
                        >
                          {open ? (
                            <ChevronDown size={16} aria-hidden="true" />
                          ) : (
                            <ChevronRight size={16} aria-hidden="true" />
                          )}
                          <span className="collections-group__name">
                            {group.clientName || "No client linked"}
                          </span>
                          <span className="record-badge record-badge--overdue">
                            {group.count} {group.count === 1 ? "invoice" : "invoices"} · up to{" "}
                            {group.maxDaysOverdue}d late · Level {group.maxEscalationLevel}
                          </span>
                        </button>
                        <span className="collections-group__total">{money(group.totalCzk, "CZK")}</span>
                        <Button
                          size="small"
                          variant="contained"
                          startIcon={<MailWarning size={14} aria-hidden="true" />}
                          onClick={() => sendGroupDigest(group)}
                          disabled={!group.clientEmail}
                          aria-label={"Send one digest reminder to " + (group.clientName || "client")}
                        >
                          Digest
                        </Button>
                      </div>
                      {open
                        ? group.items.map((item) => (
                            <QueueRow
                              key={"col:" + item.id}
                              item={item}
                              nested
                              onRemind={pripomenoutFakturu}
                              onMarkPaid={oznacitZaplaceno}
                              onOpenQr={setQrInvoice}
                              onOpenInvoice={openInvoice}
                            />
                          ))
                        : null}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      {qrInvoice ? (
        <InvoiceQrModal
          invoice={qrInvoice}
          client={clients.find((c) => c && c.id === qrInvoice.klient) || null}
          onNotify={notify}
          onClose={() => setQrInvoice(null)}
        />
      ) : null}
    </div>
  );
}
