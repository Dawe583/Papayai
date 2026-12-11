/* D108 - nastaveni ranniho briefingu.
   Planovani probiha jen po dobu bezici aplikace. Serverove Web Push a
   Edge Function zustava samostatny krok; UI to nepredstira.
   UI anglicky, komentare cesky bez diakritiky, zadne zakazane pomlcky. */
import { useEffect, useMemo, useRef, useState } from "react";
import { Bell } from "lucide-react";
import Card from "./Card";
import { useStore } from "../data/store";
import { readCompanyProfile } from "../data/companyProfile";
import { readCashForecastState } from "../data/cashForecastStorage";
import { readBudgets } from "../data/budgets";
import { readLastBackupAt, backupStaleness } from "../data/backupMeta";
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
import {
  pushSupported,
  serializePushSubscription,
  vapidPublicKeyToBytes,
} from "../data/pushSubscription";
import { getSupabaseAsync } from "../data/client";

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
  const { data, user } = useStore();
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
          jobs: data && data.jobs,
          subscriptions: data && data.subscriptions,
          contracts: data && data.contracts,
          cashForecast: readCashForecastState(user && user.id),
          budgets: readBudgets(user && user.id),
          backupVerdikt: backupStaleness(
            readLastBackupAt(),
            ["jobs", "invoices", "payments", "deadlines", "clients", "leads", "promises", "proposals", "contracts", "subscriptions", "notes", "contacts"]
              .reduce((sum, key) => sum + (data && Array.isArray(data[key]) ? data[key].length : 0), 0)
          ),
          vatPayer: Boolean((readCompanyProfile(undefined, user && user.id) || {}).vatPayer),
          payments: data && data.payments,
        }),
      ),
    [data && data.deadlines, data && data.promises, data && data.invoices, data && data.payments]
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
  const { data, user } = useStore();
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
          jobs: data && data.jobs,
          subscriptions: data && data.subscriptions,
          contracts: data && data.contracts,
          cashForecast: readCashForecastState(user && user.id),
          budgets: readBudgets(user && user.id),
          backupVerdikt: backupStaleness(
            readLastBackupAt(),
            ["jobs", "invoices", "payments", "deadlines", "clients", "leads", "promises", "proposals", "contracts", "subscriptions", "notes", "contacts"]
              .reduce((sum, key) => sum + (data && Array.isArray(data[key]) ? data[key].length : 0), 0)
          ),
          vatPayer: Boolean((readCompanyProfile(undefined, user && user.id) || {}).vatPayer),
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

  const [serverState, setServerState] = useState({ status: "unknown", endpoint: null });
  const canSend =
    supported && permission === "granted" && preference.enabled;

  const vapidKey =
    typeof PROCESS_ENV_VAPID_PUBLIC_KEY !== "undefined"
      ? String(PROCESS_ENV_VAPID_PUBLIC_KEY || "").trim()
      : "";
  const serverCapable =
    pushSupported(typeof window !== "undefined" ? window : null) && Boolean(vapidKey);

  useEffect(() => {
    if (!serverCapable) return undefined;
    let active = true;
    navigator.serviceWorker.ready
      .then((registration) => registration.pushManager.getSubscription())
      .then((subscription) => {
        if (!active) return;
        setServerState((previous) => ({
          ...previous,
          status: subscription ? "subscribed" : "unsubscribed",
          endpoint: subscription ? subscription.endpoint : null,
        }));
      })
      .catch(() => {
        if (active) setServerState((previous) => ({ ...previous, status: "error" }));
      });
    return () => {
      active = false;
    };
  }, [serverCapable]);

  /* Zmena casu v nastaveni se propise do serverove registrace, kdyz je
     server delivery aktivni. Bez teto synchronizace by server dorucoval
     podle zastaraleho casu. Chyby se tise ignoruji - pristi upsert pri
     reloadu nebo toggle znovu sjednoti stav. */
  useEffect(() => {
    if (serverState.status !== "subscribed" || !serverState.endpoint) return undefined;
    const handle = setTimeout(() => {
      /* Lazy klient az v timeoutu - effect zustava sync, knihovna se
         stahuje jen kdyz je skutecne push subscription k aktualizaci. */
      getSupabaseAsync()
        .then((client) => {
          if (!client) return null;
          return client
            .from("push_subscriptions")
            .update({ hour: preference.hour, minute: preference.minute })
            .eq("endpoint", serverState.endpoint);
        })
        .then(() => {})
        .catch(() => {});
    }, 400);
    return () => clearTimeout(handle);
  }, [preference.hour, preference.minute, serverState.status, serverState.endpoint]);

  async function toggleServerDelivery() {
    if (!serverCapable) return;
    const client = await getSupabaseAsync();
    if (!client) {
      setServerState((previous) => ({ ...previous, status: "no-client" }));
      return;
    }
    setServerState((previous) => ({ ...previous, status: "working" }));
    try {
      const registration = await navigator.serviceWorker.ready;
      const existing = await registration.pushManager.getSubscription();
      if (existing) {
        await existing.unsubscribe();
        await client.from("push_subscriptions").delete().eq("endpoint", existing.endpoint);
        setServerState({ status: "unsubscribed", endpoint: null });
        return;
      }
      const outcome = await requestNotificationPermission();
      setPermission(outcome);
      if (outcome !== "granted") {
        setServerState({ status: "unsubscribed", endpoint: null });
        return;
      }
      const keyBytes = vapidPublicKeyToBytes(vapidKey);
      if (!keyBytes) {
        setServerState({ status: "error", endpoint: null });
        return;
      }
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: keyBytes,
      });
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const row = serializePushSubscription(subscription, {
        hour: preference.hour,
        minute: preference.minute,
        timeZone,
        enabled: true,
      });
      if (!row) {
        setServerState({ status: "error", endpoint: null });
        return;
      }
      const { error } = await client
        .from("push_subscriptions")
        .upsert(row, { onConflict: "endpoint" });
      if (error) {
        setServerState({ status: "error", endpoint: null });
        return;
      }
      setServerState({ status: "subscribed", endpoint: subscription.endpoint });
    } catch {
      setServerState({ status: "error", endpoint: null });
    }
  }

  const serverStatusText = !serverCapable
    ? vapidKey
      ? "Push is not supported in this browser"
      : "Server delivery is not configured in this build"
    : serverState.status === "subscribed"
      ? "Server delivery is on: brief arrives even when the app is closed"
      : serverState.status === "working"
        ? "Updating server delivery…"
        : serverState.status === "no-client"
          ? "Sign in to Cloud Sync to enable server delivery"
          : serverState.status === "error"
            ? "Server delivery update failed"
            : "Server delivery is off";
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
      <div className="app-controls">
        <button
          type="button"
          className="app-nav-btn"
          onClick={toggleServerDelivery}
          disabled={!serverCapable || serverState.status === "working"}
        >
          {serverState.status === "subscribed" ? "Turn off server delivery" : "Enable server delivery"}
        </button>
      </div>
      <p className="app-kpi-hint" role="status">
        {serverStatusText}
      </p>
      <p className="app-kpi-hint">
        {brief.count} {brief.count === 1 ? "open item." : "open items."} Local scheduling still covers only the time while the app is open.
      </p>
    </Card>
  );
}
