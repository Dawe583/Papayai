/* D89 - prepinac pro povoleni notifikaci.
   UI anglicky, komentare cesky. Zadne zakazane pomlcky ani CJK.
   Stav se cte z Notification API a meni jen pres requestNotificationPermission. */
import { useState } from "react";
import {
  notificationsSupported,
  requestNotificationPermission,
} from "../data/notify";

/* Text stavu odvozeny z aktualniho opravneni. */
function statusText(stav) {
  if (stav === "granted") return "Notifications are enabled";
  if (stav === "denied") return "Notifications are blocked";
  return "Notifications are off";
}

export default function NotificationToggle() {
  /* Podpora API se urci jednou pri montazi. */
  const supported = notificationsSupported();

  /* Pocatecni stav se odvozi z opravneni, ktere ma prohlizec ulozeno. */
  const [permission, setPermission] = useState(() =>
    supported ? window.Notification.permission : "unsupported"
  );

  /* Kliknuti pozada o opravneni a ulozi vysledek do stavu. */
  const enable = async () => {
    if (!supported) return;
    const vysledek = await requestNotificationPermission();
    setPermission(vysledek);
  };

  /* Bez podpory API zobrazime jen oznameni o nepodpore. */
  if (!supported) {
    return (
      <div className="notification-toggle">
        <p className="notification-toggle__status" role="status">
          Notifications not supported
        </p>
      </div>
    );
  }

  const granted = permission === "granted";

  return (
    <div className="notification-toggle">
      <button
        type="button"
        className="app-nav-btn"
        onClick={enable}
        disabled={granted}
      >
        {granted ? "Notifications enabled" : "Enable notifications"}
      </button>
      <p className="notification-toggle__status" role="status">
        {statusText(permission)}
      </p>
    </div>
  );
}
