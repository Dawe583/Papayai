/* D95 - Plovouci Apple Liquid Glass spodni dok s 5 polozkami a stredovym Menu.
   Nikdy nenaviguje na Capture, stredove tlacitko prepina MenuSheet.
   UI anglicky, komentare cesky bez diakritiky, pouze ASCII. */
import {
  BriefcaseBusiness,
  LayoutDashboard,
  LayoutGrid,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";

const LEFT_TABS = [
  { key: "dashboard", label: "Home", icon: LayoutDashboard },
  { key: "jobs", label: "Jobs", icon: BriefcaseBusiness },
];

const RIGHT_TABS = [
  { key: "cash", label: "Cash", icon: Wallet },
  { key: "markets", label: "Markets", icon: TrendingUp },
];

const DOCK_KEYS = new Set(["dashboard", "jobs", "cash", "markets"]);

function renderDockTab({ key, label, icon: Icon }, route, onSelect) {
  const isCurrent = route === key;
  return (
    <button
      key={key}
      type="button"
      className="app-tab"
      aria-current={isCurrent ? "page" : undefined}
      onClick={() => onSelect(key)}
    >
      <span className="app-tab__icon-wrap" aria-hidden="true">
        <Icon size={20} strokeWidth={isCurrent ? 2.3 : 1.9} />
      </span>
      <span className="app-tab__label">{label}</span>
    </button>
  );
}

export default function TabBar({
  route,
  onGo,
  menuOpen = false,
  onToggleMenu,
  onCloseMenu,
}) {
  const isSecondaryRoute = Boolean(route && !DOCK_KEYS.has(route));

  function handleTabSelect(key) {
    if (typeof onCloseMenu === "function") onCloseMenu();
    if (typeof onGo === "function") onGo(key);
  }

  function handleToggleMenu() {
    if (typeof onToggleMenu === "function") onToggleMenu();
  }

  const menuClasses = [
    "app-tab",
    "app-tab-menu",
    menuOpen ? "is-open" : "",
    !menuOpen && isSecondaryRoute ? "is-secondary-active" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <nav className="app-tabbar" aria-label="Tab navigation">
      {LEFT_TABS.map((tab) => renderDockTab(tab, route, handleTabSelect))}

      <button
        type="button"
        className={menuClasses}
        aria-label="Menu"
        aria-haspopup="dialog"
        aria-expanded={Boolean(menuOpen)}
        aria-controls="papayai-menu-sheet"
        onClick={handleToggleMenu}
      >
        <span className="app-tab-menu__orb" aria-hidden="true">
          {menuOpen ? (
            <X size={20} strokeWidth={2.4} />
          ) : (
            <LayoutGrid size={20} strokeWidth={2.1} />
          )}
        </span>
        <span className="app-tab__label">Menu</span>
      </button>

      {RIGHT_TABS.map((tab) => renderDockTab(tab, route, handleTabSelect))}
    </nav>
  );
}
