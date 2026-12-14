/* M3 - pracovni fronta pohledavek v Cash view.
   Zobrazuje po splatnosti a brzy splatne faktury se zbytkem k uhrade,
   eskalacnim levelem upominky a primymi akcemi (Remind, Mark paid, QR / PDF).
   Komentare cesky bez diakritiky, pouze ASCII; UI texty anglicky. */
import { useMemo, useState } from "react";
import { CheckCircle2, ChevronDown, ChevronUp, Landmark } from "lucide-react";
import Button from "./ui/Button";
import { buildCollectionsQueue } from "../data/collections";
import { money } from "../data/format";

export default function CollectionsQueue({
  invoices = [],
  payments = [],
  clients = [],
  contacts = [],
  activities = [],
  today,
  onRemind,
  onMarkPaid,
  onOpenQr,
  onOpenInvoice,
}) {
  const [collapsed, setCollapsed] = useState(false);

  const queue = useMemo(
    () => buildCollectionsQueue(invoices, payments, clients, activities, today, contacts),
    [invoices, payments, clients, contacts, activities, today]
  );

  const hasActiveInvoices = useMemo(
    () => (Array.isArray(invoices) ? invoices.some((inv) => inv && !inv.smazano) : false),
    [invoices]
  );

  if (queue.totalCount === 0) {
    if (!hasActiveInvoices) return null;
    return (
      <section
        className="app-section collections-queue collections-queue--clear"
        aria-label="Collections status"
        data-testid="collections-queue"
      >
        <div className="collections-queue__clear-row" role="status">
          <CheckCircle2 size={16} className="collections-queue__clear-icon" aria-hidden="true" />
          <span className="collections-queue__clear-text">All receivables on track</span>
        </div>
      </section>
    );
  }

  return (
    <section
      className="app-section collections-queue"
      aria-labelledby="collections-heading"
      data-testid="collections-queue"
    >
      <div className="collections-queue__head">
        <div className="collections-queue__heading-group">
          <h2 id="collections-heading" className="collections-queue__title">
            <Landmark size={18} aria-hidden="true" /> Collections
          </h2>
          <div className="collections-queue__summary">
            {queue.overdueCount > 0 ? (
              <span className="collections-queue__pill collections-queue__pill--overdue">
                {queue.overdueCount} overdue{" \u00b7 "}
                <span className="collections-queue__amount">
                  {money(queue.overdueTotalCzk, "CZK")}
                </span>
              </span>
            ) : null}
            {queue.dueSoonCount > 0 ? (
              <span className="collections-queue__pill collections-queue__pill--soon">
                {queue.dueSoonCount} due soon{" \u00b7 "}
                <span className="collections-queue__amount">
                  {money(queue.upcomingTotalCzk, "CZK")}
                </span>
              </span>
            ) : null}
          </div>
        </div>
        <Button
          size="small"
          variant="text"
          className="collections-queue__toggle"
          aria-expanded={!collapsed}
          endIcon={
            collapsed ? (
              <ChevronDown size={16} aria-hidden="true" />
            ) : (
              <ChevronUp size={16} aria-hidden="true" />
            )
          }
          onClick={() => setCollapsed((prev) => !prev)}
        >
          {collapsed ? "Show (" + queue.totalCount + ")" : "Hide"}
        </Button>
      </div>

      {!collapsed ? (
        <div className="app-list collections-queue__list">
          {queue.items.map((item) => {
            const badgeText =
              item.status === "overdue"
                ? "Overdue " + item.daysOverdue + "d \u00b7 Level " + item.escalation.level
                : item.daysUntilDue === 0
                  ? "Due today"
                  : "Due in " + item.daysUntilDue + "d";

            const mainContent = (
              <>
                <span className="collections-queue__item-title">{item.title}</span>
                <span className="collections-queue__meta">
                  <span className="collections-queue__client">
                    {item.clientName || "No client"}
                  </span>
                  <span
                    className={
                      "record-badge " +
                      (item.status === "overdue"
                        ? "record-badge--overdue"
                        : "record-badge--risk-tight")
                    }
                  >
                    {badgeText}
                  </span>
                </span>
              </>
            );

            return (
              <div className="collections-queue__row" key={"col:" + item.id}>
                {onOpenInvoice ? (
                  <button
                    type="button"
                    className="collections-queue__main collections-queue__main--btn"
                    onClick={() => onOpenInvoice(item.invoice)}
                    aria-label={"Open invoice: " + item.title}
                  >
                    {mainContent}
                  </button>
                ) : (
                  <div className="collections-queue__main">{mainContent}</div>
                )}

                <div className="collections-queue__value">
                  <span className="collections-queue__remaining">
                    {money(item.remaining, item.currency)}
                  </span>
                  {item.currency !== "CZK" && item.remainingCzk !== null ? (
                    <span className="collections-queue__czk">
                      {"(" + money(item.remainingCzk, "CZK") + ")"}
                    </span>
                  ) : null}
                </div>

                <div className="collections-queue__actions">
                  <Button
                    size="small"
                    variant={item.status === "overdue" ? "contained" : "outlined"}
                    onClick={() => onRemind && onRemind(item.invoice)}
                    disabled={!item.canRemind}
                    title={item.canRemind ? undefined : "Client has no email in contact details."}
                    aria-label={"Send payment reminder for " + item.title}
                  >
                    Remind
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => onMarkPaid && onMarkPaid(item.invoice)}
                    aria-label={"Mark invoice paid: " + item.title}
                  >
                    Mark paid
                  </Button>
                  <Button
                    size="small"
                    variant="text"
                    onClick={() => onOpenQr && onOpenQr(item.invoice)}
                    aria-label={"QR and PDF for " + item.title}
                  >
                    QR / PDF
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}
