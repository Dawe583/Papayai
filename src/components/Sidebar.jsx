/* D95 - Desktop bocni panel ve stylu macOS Sequoia se 3 skupinami a zivymi odznaky.
   UI anglicky, komentare cesky bez diakritiky, pouze ASCII. */
import { Search } from "lucide-react";

function BrandMark() {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="app-brand__mark"
    >
      <rect width="32" height="32" rx="8" fill="var(--surface-3)" />
      <circle cx="16" cy="16" r="9.5" stroke="var(--track)" strokeWidth="2.8" />
      <path
        d="M16 6.5 a9.5 9.5 0 1 1 -8.6 13.5"
        stroke="var(--accent)"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <circle cx="16" cy="16" r="2.3" fill="var(--accent-cyan)" />
    </svg>
  );
}

function renderRow(item, route, onGo, counts) {
  const Icon = item.icon;
  const isCurrent = route === item.key;
  const hasBadge = Boolean(item.badgeKey);
  const badgeVal =
    hasBadge && counts && Number.isFinite(counts[item.badgeKey])
      ? counts[item.badgeKey]
      : 0;

  return (
    <button
      key={item.key}
      type="button"
      className="app-sidebar__item"
      aria-current={isCurrent ? "page" : undefined}
      onClick={() => onGo(item.key)}
    >
      <span
        className="app-sidebar__squircle"
        data-tone={item.tone || "blue"}
        aria-hidden="true"
      >
        {Icon ? <Icon size={16} strokeWidth={isCurrent ? 2.3 : 1.9} /> : null}
      </span>
      <span className="app-sidebar__label">{item.title}</span>
      {hasBadge ? (
        <span
          className={
            "app-sidebar__badge" + (badgeVal > 0 ? " is-nonzero" : "")
          }
        >
          {badgeVal}
        </span>
      ) : null}
    </button>
  );
}

/* SyncStatus: trvale vidi stav synchronizace - bez ni uzivatel netusi, ze
   data zustavaji jen lokalne (offline / server error / pending outbox).
   Klidny ink-on-paper design: jedna tecka + kratky label, zadny krik.
   tone: ok (synced), pending (ceka ve fronte), error (chyba/offline). */
function SyncStatus({ sync }) {
  const { syncing, pendingCount, syncError, online, lastSyncedAt } = sync || {};
  let tone = "ok";
  let label = "Synced";
  if (!online) {
    tone = "error";
    label = "Offline - local only";
  } else if (syncError) {
    tone = "error";
    label = "Sync error";
  } else if (pendingCount > 0) {
    tone = "pending";
    label = syncing ? "Syncing..." : `${pendingCount} pending`;
  } else if (syncing) {
    tone = "pending";
    label = "Syncing...";
  }
  const detail = !online
    ? "No network connection. Changes stay on this device until you are back online."
    : syncError
      ? `Last sync failed: ${syncError}. Open Settings to retry.`
      : pendingCount > 0
        ? `${pendingCount} change(s) waiting to sync.`
        : lastSyncedAt
          ? `Last synced ${new Date(lastSyncedAt).toLocaleString("en-GB")}.`
          : "All changes synced.";
  return (
    <div className="sync-status" data-tone={tone} title={detail} aria-label={detail} role="status">
      <span className={"sync-status__dot" + (syncing ? " is-pulsing" : "")} aria-hidden="true" />
      <span className="sync-status__label">{label}</span>
    </div>
  );
}

export default function Sidebar({
  route,
  onGo,
  onSearch,
  sections = [],
  tabs = [],
  counts = {},
  sync = null,
}) {
  const hasSections = Array.isArray(sections) && sections.length > 0;

  return (
    <nav className="app-sidebar" aria-label="Main navigation">
      <div className="app-brand">
        <BrandMark />
        <div className="app-brand__text">
          <span className="app-brand__name">Papayai</span>
          <span className="app-brand__tag">Work &amp; Markets</span>
        </div>
      </div>

      {typeof onSearch === "function" ? (
        <button
          type="button"
          className="app-search-pill sidebar-spread"
          onClick={onSearch}
        >
          <span className="cmp-legend-item">
            <Search size={15} aria-hidden="true" />
            <span className="app-search-pill__text sidebar-inline">
              Search...
            </span>
          </span>
          <kbd className="app-search-pill__kbd" aria-hidden="true">
            &#8984;K
          </kbd>
        </button>
      ) : null}

      <div className="app-sidebar__groups">
        {hasSections
          ? sections.map((sec) => (
              <div key={sec.group} className="app-sidebar__group">
                <div className="app-sidebar__group-title">{sec.group}</div>
                <div className="app-sidebar__list">
                  {sec.items.map((item) => renderRow(item, route, onGo, counts))}
                </div>
              </div>
            ))
          : tabs.map((tab) => renderRow(tab, route, onGo, counts))}
      </div>

      {sync ? <SyncStatus sync={sync} /> : null}
    </nav>
  );
}
