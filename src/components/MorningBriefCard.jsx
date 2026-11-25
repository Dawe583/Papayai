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
  claimBriefDelivery,
  evaluateBriefTimer,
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

const PREFERENCE_EVENT = "papayai:brief-preference-change";
function browserLocalStorage() {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
function browserLocks() {
  if (typeof navigator === "undefined") return null;
  return navigator.locks || null;
}
function readBrowserBriefPreference() {
  return readBriefPreference(browserLocalStorage());
}

export function MorningBriefScheduler() {
  const { data } = useStore();
  const [preference, setPreference] = useState(readBrowserBriefPreference);
  const [permission, setPermission] = useState(() =>
    notificationsSupported() ? window.Notification.permission : "unsupported"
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
  const briefRef = useRef(brief);
  briefRef.current = brief;
  const deliveredDateRef = useRef(null);

  useEffect(() => {
    const onPreferenceChange = () => {
      setPreference(readBrowserBriefPreference());
      setPermission(
        notificationsSupported() ? window.Notification.permission : "unsupported"
      );
    };
    window.addEventListener(PREFERENCE_EVENT, onPreferenceChange);
    window.addEventListener("storage", onPreferenceChange);
    return () => {
      window.removeEventListener(PREFERENCE_EVENT, onPreferenceChange);
      window.removeEventListener("storage", onPreferenceChange);
    };
  }, []);

  useEffect(() => {
    if (!preference.enabled || permission !== "granted") return undefined;
    const readTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
    let active = true;
    let timer;
    let scheduledTimeZone;
    let scheduledTarget;
    let catchUpInFlight = false;

    const deliverIfDue = async (targetTimeZone, target) => {
      const currentTimeZone = readTimeZone();
      const decision = evaluateBriefTimer(
        preference,
        new Date(),
        targetTimeZone,
        currentTimeZone,
        deliveredDateRef.current,
        target
      );
      if (decision.deliveryKey) {
        const claimed = await claimBriefDelivery(
          browserLocalStorage(),
          browserLocks(),
          decision.deliveryKey
        );
        /* Po teardown uz nic neposilat: uzivatel mohl brief mezitim vypnout. */
        if (!active) return decision;
        /* Claimova zona se uz dorucila nebo ji ma jiny tab; v kazdem pripade
           tento tab uz pro tento klic znovu neposila. */
        deliveredDateRef.current = decision.deliveryKey;
        if (claimed) {
          const current = briefRef.current;
          showNotification(current.title, current.body);
        }
      }
      return decision;
    };

    const scheduleNext = () => {
      /* Vzdy jen jeden zivy timer: paralelni re-army si predaji vytizeni
         a zadny timer neutika mimo clearTimeout. */
      clearTimeout(timer);
      scheduledTimeZone = readTimeZone();
      scheduledTarget = nextBriefAt(
        new Date(),
        preference.hour,
        preference.minute
      );
      timer = setTimeout(async () => {
        if (!active) return;
        await deliverIfDue(scheduledTimeZone, new Date(scheduledTarget));
        scheduleNext();
      }, Math.max(0, scheduledTarget - Date.now()));
    };

    const checkTimeZone = () => {
      if (!active || catchUpInFlight || readTimeZone() === scheduledTimeZone) return;
      catchUpInFlight = true;
      clearTimeout(timer);
      void deliverIfDue(scheduledTimeZone, null).then((decision) => {
        catchUpInFlight = false;
        if (active && decision.shouldReschedule) scheduleNext();
      });
    };
    const checkVisibility = () => {
      if (document.visibilityState === "visible") checkTimeZone();
    };

    /* Boot catch-up: aplikace spustena az po planovanem case jeste dnes
       doruci brief, pokud ho zadny tab nevzal. Bez targetu plati jen
       wall-clock floor v aktualni zone. */
    void deliverIfDue(readTimeZone(), null);
    scheduleNext();
    window.addEventListener("focus", checkTimeZone);
    document.addEventListener("visibilitychange", checkVisibility);
    return () => {
      active = false;
      clearTimeout(timer);
      window.removeEventListener("focus", checkTimeZone);
      document.removeEventListener("visibilitychange", checkVisibility);
    };
  }, [preference.enabled, preference.hour, preference.minute, permission]);

  return null;
}


export default function MorningBriefCard() {
  const { data } = useStore();
  const supported = notificationsSupported();
  const [permission, setPermission] = useState(() =>
    supported ? window.Notification.permission : "unsupported"
  );
  const [preference, setPreference] = useState(readBrowserBriefPreference);

  useEffect(() => {
    const sync = () => setPreference(readBrowserBriefPreference());
    window.addEventListener(PREFERENCE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(PREFERENCE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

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

  function savePreference(next) {
    setPreference(next);
    const storage = browserLocalStorage();
    writeBriefPreference(storage, next);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(PREFERENCE_EVENT));
    }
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
