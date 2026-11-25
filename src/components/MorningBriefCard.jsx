/* D108 - nastaveni ranniho briefingu.
   Planovani probiha jen po dobu bezici aplikace. Serverove Web Push a
   Edge Function zustava samostatny krok; UI to nepredstira.
   UI anglicky, komentare cesky bez diakritiky, zadne zakazane pomlcky. */
import { useEffect, useMemo, useRef, useState } from "react";
import { Bell } from "lucide-react";
import Card from "./Card";
import { useStore } from "../data/store";
import { buildAttentionFeed } from "../data/scenarios";
import {
  buildMorningBrief,
  getBriefDeliveryDate,
  nextBriefAt,
  readBriefPreference,
  updateBriefTime,
  writeBriefPreference,
} from "../data/brief";
import {
  notificationsSupported,
  requestNotificationPermission,
  showNotification,
} from "../data/notify";

export default function MorningBriefCard() {
  const { data } = useStore();
  const supported = notificationsSupported();
  const [permission, setPermission] = useState(() =>
    supported ? window.Notification.permission : "unsupported"
  );
  const [preference, setPreference] = useState(() =>
    readBriefPreference(typeof window === "undefined" ? null : window.localStorage)
  );

  const brief = useMemo(
    () =>
      buildMorningBrief(
        buildAttentionFeed({
          deadlines: data && data.deadlines,
          promises: data && data.promises,
          invoices: data && data.invoices,
        }),
      ),
    [data && data.deadlines, data && data.promises, data && data.invoices]
  );
  /* Aktualni brief drzime v refu, aby zmena dat neplanovala znova. */
  const briefRef = useRef(brief);
  briefRef.current = brief;


  /* Ref this component only; it does not coordinate tabs or server runs. */
  const deliveredDateRef = useRef(null);

  useEffect(() => {
    if (!preference.enabled || permission !== "granted") return undefined;
    const readTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
    let active = true;
    let timer;
    const scheduleNext = () => {
      const scheduledTarget = nextBriefAt(
        new Date(),
        preference.hour,
        preference.minute
      );
      const scheduledTimeZone = readTimeZone();
      timer = setTimeout(() => {
        if (!active) return;
        const now = new Date();
        const currentTimeZone = readTimeZone();
        const timeZoneChanged = currentTimeZone !== scheduledTimeZone;
        const deliveredDate = getBriefDeliveryDate(
          preference,
          now,
          currentTimeZone,
          deliveredDateRef.current,
          timeZoneChanged ? null : new Date(scheduledTarget)
        );
        if (deliveredDate) {
          deliveredDateRef.current = deliveredDate;
          const current = briefRef.current;
          showNotification(current.title, current.body);
        }
        scheduleNext();
      }, scheduledTarget - Date.now());
    };
    scheduleNext();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [preference.enabled, preference.hour, preference.minute, permission]);

  function savePreference(next) {
    setPreference(next);
    if (typeof window !== "undefined")
      writeBriefPreference(window.localStorage, next);
  }

  async function toggleEnabled() {
    if (!supported) return;
    if (preference.enabled) {
      savePreference({ ...preference, enabled: false });
      return;
    }
    const outcome = await requestNotificationPermission();
    setPermission(outcome);
    savePreference({ ...preference, enabled: outcome === "granted" });
  }

  function updateTime(field, raw) {
    const next = updateBriefTime(preference, field, raw);
    if (next !== preference) savePreference(next);
  }

  const canSend =
    supported && permission === "granted" && preference.enabled;
  const status = !supported
    ? "Notifications are not supported in this browser"
    : permission === "granted"
      ? preference.enabled
        ? "Brief is scheduled while this app is open"
        : "Notifications are enabled, brief is off"
      : permission === "denied"
        ? "Notifications are blocked in this browser"
        : "Notifications are off";

  return (
    <Card
      title="Morning brief"
      subtitle="Uses deadlines, promises and overdue invoices already in Papayai"
      icon={Bell}
    >
      <div className="app-controls">
        <button
          type="button"
          className="app-nav-btn"
          onClick={toggleEnabled}
          disabled={!supported}
        >
          {preference.enabled ? "Turn off brief" : "Enable brief"}
        </button>
        <label className="app-label">
          Hour
          <input
            type="number"
            min="0"
            max="23"
            value={preference.hour}
            onChange={(event) => updateTime("hour", event.target.value)}
          />
        </label>
        <label className="app-label">
          Minute
          <input
            type="number"
            min="0"
            max="59"
            value={preference.minute}
            onChange={(event) => updateTime("minute", event.target.value)}
          />
        </label>
        <button
          type="button"
          className="app-nav-btn"
          onClick={() => showNotification(brief.title, brief.body)}
          disabled={!canSend}
        >
          Send test brief
        </button>
      </div>
      <p className="app-kpi-hint" role="status">
        {status}
      </p>
      <p className="app-kpi-hint">
        {brief.count} open items. Server-side scheduled delivery is not enabled.
      </p>
    </Card>
  );
}
