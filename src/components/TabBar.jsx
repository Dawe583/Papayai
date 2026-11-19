/* D105 - Plovouci Apple Liquid Glass spodni dok s 4 volitelnymi polozkami a stredovym Menu.
   Nikdy nenaviguje na Capture, stredove tlacitko prepina MenuSheet.
   UI anglicky, komentare cesky bez diakritiky, pouze ASCII. */
import { useEffect, useState } from "react";
import {
  BriefcaseBusiness,
  ChartNoAxesCombined,
  CheckSquare,
  LayoutDashboard,
  LayoutGrid,
  PieChart,
  Settings,
  Star,
  TrendingUp,
  Users,
  Wallet,
  X,
} from "lucide-react";
import {
  DOCK_EVENT,
  DOCK_KEY,
  getDockScreenMeta,
  readDock,
} from "../data/dock";

const DOCK_ICONS = {
  dashboard: LayoutDashboard,
  jobs: BriefcaseBusiness,
  tasks: CheckSquare,
  clients: Users,
  cash: Wallet,
  insights: ChartNoAxesCombined,
  markets: TrendingUp,
  portfolio: PieChart,
  watchlist: Star,
  settings: Settings,
};

function renderDockTab(key, route, onSelect) {
  const meta = getDockScreenMeta(key) || { key, label: key };
  const Icon = DOCK_ICONS[key] || LayoutDashboard;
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
      <span className="app-tab__label">{meta.label}</span>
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
  const [dockKeys, setDockKeys] = useState(readDock);

  useEffect(() => {
    const syncDock = () => setDockKeys(readDock());
    const onStorage = (event) => {
      if (!event || event.key === DOCK_KEY) syncDock();
    };
    window.addEventListener(DOCK_EVENT, syncDock);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(DOCK_EVENT, syncDock);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const leftKeys = dockKeys.slice(0, 2);
  const rightKeys = dockKeys.slice(2, 4);
  const isSecondaryRoute = Boolean(route && !dockKeys.includes(route));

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
      {leftKeys.map((key) => renderDockTab(key, route, handleTabSelect))}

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

      {rightKeys.map((key) => renderDockTab(key, route, handleTabSelect))}
    </nav>
  );
}
