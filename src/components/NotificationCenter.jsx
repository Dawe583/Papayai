/* D103 - TopBar Notification Center popover napojeny na buildAttentionFeed.
   Skleneny Apple popover, zavira se Escape i klikem mimo, jen ASCII a bez zelene. */
import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  Hourglass,
  Receipt,
  ShieldAlert,
  TimerOff,
  TrendingDown,
  Wallet,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  TrendingUp,
} from "lucide-react";

/* Semanticke ikony podle typu: feed ma 10+ typu polozek a vizualni rozliseni
   zrychluje scanovani. Fallback CalendarClock jen pro deadline typy. */
function iconForType(type) {
  const t = String(type || "");
  if (t.startsWith("invoice_")) return FileText;
  if (t.startsWith("promise_")) return Clock;
  if (t === "market_alert") return TrendingUp;
  if (t.startsWith("integrity_")) return AlertTriangle;
  if (t === "cash_crunch") return TrendingDown;
  if (t === "unbilled_aging") return Hourglass;
  if (t === "vat_threshold") return Receipt;
  if (t === "budget_over") return Wallet;
  if (t === "backup_risk") return ShieldAlert;
  if (t === "timer_forgotten") return TimerOff;
  return CalendarClock;
}

export default function NotificationCenter({ items = [], onNavigate }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  const list = Array.isArray(items) ? items : [];
  const count = list.length;
  const hasHigh = list.some((item) => item && item.severity === "high");

  useEffect(() => {
    if (!open) return undefined;

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    const onPointerDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  function handleSelect(item) {
    setOpen(false);
    if (typeof onNavigate === "function" && item && item.route) {
      onNavigate(item.route, item.intent || null);
    }
  }

  return (
    <div className="notif-center" ref={rootRef}>
      <button
        type="button"
        className="app-icon-btn notif-trigger"
        aria-label={
          count > 0
            ? `Notifications (${count} items needing attention)`
            : "Notifications (all clear)"
        }
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={open ? "notif-popover" : undefined}
        onClick={() => setOpen((prev) => !prev)}
      >
        <Bell size={18} aria-hidden="true" />
        {count > 0 ? (
          <span
            className={"notif-badge" + (hasHigh ? " notif-badge--high" : "")}
            aria-hidden="true"
          >
            {count > 99 ? "99+" : count}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          className="notif-popover"
          role="dialog"
          id="notif-popover"
          aria-label="Notifications"
        >
          <div className="notif-popover__head">
            <span className="notif-popover__title">Attention Feed</span>
            <span
              className={
                "notif-popover__count" + (hasHigh ? " is-high" : "")
              }
            >
              {count > 0 ? `${count} open` : "All clear"}
            </span>
          </div>

          {count === 0 ? (
            <div className="notif-empty">
              <CheckCircle2 size={22} className="notif-empty__icon" aria-hidden="true" />
              <span className="notif-empty__title">All clear</span>
              <span className="notif-empty__hint">
                No overdue deadlines, unpaid invoices, or triggered alerts.
              </span>
            </div>
          ) : (
            <div className="notif-list" role="list">
              {list.map((item) => {
                const Icon = iconForType(item.type);
                const isHigh = item.severity === "high";
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="listitem"
                    className="notif-item"
                    onClick={() => handleSelect(item)}
                  >
                    <span
                      className={
                        "notif-item__icon" + (isHigh ? " is-high" : " is-medium")
                      }
                      aria-hidden="true"
                    >
                      <Icon size={16} />
                    </span>
                    <span className="notif-item__body">
                      <span className="notif-item__title">{item.title}</span>
                      <span className="notif-item__detail">{item.detail}</span>
                    </span>
                    <ChevronRight
                      size={15}
                      className="notif-item__chev"
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
