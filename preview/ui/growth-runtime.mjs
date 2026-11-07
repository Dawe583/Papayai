const DENIED = "This signed-in account has no workspace access. Ask the owner to allow it or sign in with an allowed account.";
const CHANNEL_LABELS = Object.freeze({
  formular: "Contact form",
  linkedin: "LinkedIn",
  telefon: "Phone",
  email: "Email",
});
const VARIANT_LABELS = Object.freeze({
  kratka: "Short",
  konkretni: "Specific",
  navazani: "Follow-up",
});

const text = value => typeof value === "string" ? value : "";
const id = value => value === null || value === undefined ? "" : String(value);

const AUTOMATION_READ_TIMEOUT_MS = 15000;
const EXTERNAL_TEXT_LIMIT = 220;
const AUDIT_ITEMS = Object.freeze([
  ["titulky", "Titles"],
  ["meta", "Meta descriptions"],
  ["og", "Open Graph"],
  ["schema", "Schema markup"],
  ["rychlost", "Speed"],
  ["odkazy", "Internal links"],
  ["mobil", "Mobile"],
]);
const DAILY_LIMIT_KEYS = Object.freeze(["daily_invite_limit", "daily_message_limit"]);
const AUTOMATION_SETTING_KEYS = Object.freeze([
  ...DAILY_LIMIT_KEYS,
  "autopilot_hunt",
  "autopilot_invite",
  "autopilot_message",
  "autopilot_stop",
  "hunt_account",
  "hunt_config",
]);

const record = value => value && typeof value === "object" && !Array.isArray(value) ? value : {};
const safeText = value => typeof value === "string"
  ? value.replace(/[\u0000-\u001f\u007f<>"]/g, " ").replace(/\s+/g, " ").trim().slice(0, EXTERNAL_TEXT_LIMIT)
  : "";
const safeDay = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";
const safeDateTime = value => typeof value === "string" && Number.isFinite(Date.parse(value)) ? value : "";
const safeUrl = value => typeof value === "string" && /^https:\/\/[^\s"'<>]+$/.test(value) ? value.slice(0, 300) : "";
const SEO_MUTATORS = new Set([
  "pridejSlovo",
  "smazSlovo",
  "nastavZamer",
  "preklopAudit",
  "pridejStranku",
  "smazStranku",
  "preklopOnpage",
  "pridejLink",
  "smazLink",
  "pridejAi",
  "smazAi",
]);
const SEO_PUBLIC_STATUSES = new Set(["unavailable", "loading", "ready", "error"]);


const numberOrNull = value => {
  if (value === null || value === undefined || value === "" || typeof value === "boolean") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};
const booleanOrNull = value => typeof value === "boolean" ? value : null;
const safeCount = value => {
  const parsed = numberOrNull(value);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : 0;
};

export function vytvorGrowthRuntime(Etalon, fetchImpl = (...args) => globalThis.fetch(...args), cryptoImpl = globalThis.crypto, browserEnvironment = globalThis) {
  if (!Etalon?.data || !Etalon?.ucet) {
    throw new Error("Papayai data and account APIs must load before growth workspaces");
  }

  let access = null;

  function connectionKey() {
    const account = Etalon.ucet;
    return account?.adresa && account?.token
      ? String(account.adresa() || "") + "|" + String(account.token() || "")
      : "";
  }
  function captureAccountSession() {
    const account = Etalon.ucet;
    if (!account?.mam?.()) return null;
    const hasEpoch = typeof account.epoch === "function";
    const epoch = hasEpoch ? account.epoch() : undefined;
    const hasUid = typeof account.kdo === "function";
    const uid = hasUid ? account.kdo()?.uid : undefined;
    if (hasUid && !uid) return null;
    return { account, key: connectionKey(), epoch, uid, hasEpoch, hasUid };
  }

  function sameAccountSession(session) {
    const account = Etalon.ucet;
    if (!session || account !== session.account || !account?.mam?.() || connectionKey() !== session.key) return false;
    if (session.hasEpoch && account.epoch() !== session.epoch) return false;
    if (session.hasUid && account.kdo()?.uid !== session.uid) return false;
    return true;
  }
  function onlineValue() {
    const navigatorValue = browserEnvironment?.navigator || browserEnvironment?.window?.navigator || globalThis.navigator;
    return typeof navigatorValue?.onLine === "boolean" ? navigatorValue.onLine : null;
  }

  function browserEventTarget() {
    if (typeof browserEnvironment?.addEventListener === "function") return browserEnvironment;
    if (typeof browserEnvironment?.window?.addEventListener === "function") return browserEnvironment.window;
    if (typeof globalThis.window?.addEventListener === "function") return globalThis.window;
    return typeof globalThis.addEventListener === "function" ? globalThis : null;
  }

  function publicSeoState(stateValue) {
    const feed = Etalon.seoPublicFeed;
    const state = stateValue === undefined
      ? typeof feed?.get === "function" ? feed.get() : null
      : stateValue;
    const value = record(state);
    const sanitizer = Etalon.seoPublic?.sanitize;
    const snapshot = value.snapshot && typeof sanitizer === "function"
      ? sanitizer.call(Etalon.seoPublic, value.snapshot)
      : null;
    return Object.freeze({
      snapshot,
      status: SEO_PUBLIC_STATUSES.has(value.status) ? value.status : "unavailable",
      online: onlineValue(),
    });
  }

  function publicSeoFreshness(snapshotDate, limits) {
    const date = safeDay(snapshotDate);
    const dateMs = date ? Date.parse(date + "T00:00:00Z") : NaN;
    const daysOld = Number.isFinite(dateMs) ? Math.max(0, Math.floor((Date.now() - dateMs) / 86400000)) : null;
    return {
      daysOld,
      stale: daysOld === null || limits.staleAfterDays === null ? null : daysOld > limits.staleAfterDays,
      archived: daysOld === null || limits.archiveAfterDays === null ? null : daysOld > limits.archiveAfterDays,
    };
  }

  function projectPublicSeoClient(source) {
    const web = record(source);
    const categories = Object.entries(record(web.kategorie)).map(([key, value]) => {
      const category = record(value);
      return {
        id: safeText(key),
        score: numberOrNull(category.skore),
        proxy: booleanOrNull(category.nahrada),
        weight: numberOrNull(category.vaha),
      };
    });
    const findings = (Array.isArray(web.nalezy) ? web.nalezy : []).map(value => {
      const finding = record(value);
      return {
        code: safeText(finding.kod),
        severity: safeText(finding.zavaznost),
        text: safeText(finding.text),
        path: safeText(finding.cesta),
        recommendation: safeText(finding.oprava),
        category: safeText(finding.kategorie),
      };
    });
    const drift = (Array.isArray(web.drift) ? web.drift : []).map(value => {
      const item = record(value);
      return {
        rule: safeText(item.pravidlo),
        severity: safeText(item.zavaznost),
        path: safeText(item.cesta),
        text: safeText(item.text),
      };
    });
    const previous = record(web.minule);
    return {
      state: safeText(web.stav),
      score: numberOrNull(web.skore),
      pages: numberOrNull(web.stranek),
      categories,
      findings,
      previous: web.minule ? {
        date: safeDay(previous.vzniklo) || safeDay(previous.kdy) || safeDay(previous.den),
        score: numberOrNull(previous.skore),
      } : null,
      drift,
      assessment: safeText(web.posudek),
    };
  }

  function fetchWithTimeout(url, options, label) {
    const controller = new AbortController();
    let timer;
    let timedOut = false;
    const request = Promise.resolve().then(() => fetchImpl(url, { ...options, signal: controller.signal }));
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
        reject(new Error(label + " timed out."));
      }, AUTOMATION_READ_TIMEOUT_MS);
    });
    return Promise.race([request, timeout])
      .catch(error => {
        if (timedOut) throw new Error(label + " timed out.");
        throw error;
      })
      .finally(() => clearTimeout(timer));
  }

  function verifyAccess(force) {
    const account = Etalon.ucet;
    const url = String(account?.adresa?.() || "").replace(/\/$/, "");
    const token = String(account?.token?.() || "");
    const key = connectionKey();
    if (!url || !token) return Promise.reject(new Error("Sign in to Papayai first."));
    if (!force && access?.key === key) return access.promise;

    const current = { key, promise: null };
    current.promise = Promise.resolve()
      .then(() => fetchWithTimeout(url + "/rest/v1/rpc/je_nas", {
        method: "POST",
        headers: {
          apikey: account.klic(),
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        body: "{}",
      }, "Workspace access check"))
      .then(response => {
        if (!response.ok) throw new Error("Could not verify workspace access (HTTP " + response.status + ").");
        return response.json();
      })
      .then(member => {
        if (member !== true) throw new Error(DENIED);
        if (connectionKey() !== key) throw new Error("Your session changed. Open the screen again.");
        return true;
      })
      .catch(error => {
        if (error instanceof Error && (
          error.message.startsWith("Could not verify workspace access (HTTP ") ||
          error.message === "Workspace access check timed out." ||
          error.message === DENIED ||
          error.message === "Your session changed. Open the screen again."
        )) throw error;
        throw new Error("Could not verify workspace access.");
      });
    access = current;
    return current.promise;
  }

  function database() {
    return Etalon.data.db || {};
  }

  function radarFindings() {
    const data = Etalon.data;
    const db = database();
    const saved = record(db.radar);
    const accepted = record(saved.prijate);
    const hidden = record(saved.schovane);
    const now = typeof data.dnes === "function" ? data.dnes() : new Date();
    const today = safeDay(typeof data.den === "function" ? data.den(now) : now.toISOString().slice(0, 10));
    const archiveDate = safeDay(typeof data.den === "function" && typeof data.posun === "function"
      ? data.den(data.posun(now, -90))
      : new Date(now.getTime() - 90 * 86400000).toISOString().slice(0, 10));
    const leads = Array.isArray(db.li_leads) ? db.li_leads : Object.values(record(db.li_leads));
    const candidates = [];
    let latestObservedAt = "";

    for (const lead of leads) {
      if (!lead || lead.deleted_at) continue;
      const hunter = record(record(lead.data).hunter);
      const observedAt = safeDay(hunter.observed_at);
      if (!observedAt) continue;
      if (observedAt > latestObservedAt) latestObservedAt = observedAt;
      if (lead.stage === "CLOSED" || (archiveDate && observedAt < archiveDate)) continue;

      const findingId = safeText(hunter.source_id);
      const title = safeText(hunter.nadpis);
      const expiresAt = safeDay(hunter.do);
      if (!findingId || !title || (expiresAt && today && expiresAt < today) || hidden[findingId]) continue;
      const amount = Number(hunter.castka);
      const savedFinding = record(accepted[findingId]);
      candidates.push({
        id: findingId,
        nadpis: title,
        veta: safeText(hunter.veta),
        castka: Number.isFinite(amount) && amount > 0 && amount < 1e9 ? Math.round(amount) : 0,
        zdroj: safeText(hunter.source),
        url: safeUrl(hunter.source_url),
        do: expiresAt,
        observedAt,
        prijato: Boolean(accepted[findingId]),
        klient: savedFinding.klient ? id(savedFinding.klient) : "",
        slib: savedFinding.slib ? id(savedFinding.slib) : "",
      });
    }

    candidates.sort((left, right) => right.observedAt.localeCompare(left.observedAt) || left.id.localeCompare(right.id));
    const seen = new Set();
    const rows = [];
    for (const finding of candidates) {
      if (seen.has(finding.id)) continue;
      seen.add(finding.id);
      rows.push(finding);
      if (rows.length === 5) break;
    }
    return { latestObservedAt, rows };
  }

  function projectDimensions(value, fallbackKey, fallbackValue, full = false) {
    const dimensions = Object.entries(record(value))
      .filter(([key, item]) => /^[a-zA-Z][a-zA-Z0-9_-]{0,39}$/.test(key) && typeof item === "string")
      .slice(0, 10)
      .map(([key, item]) => ({ key, value: full ? text(item) : safeText(item) }));
    if (!dimensions.length && fallbackKey && fallbackValue) {
      dimensions.push({ key: fallbackKey, value: full ? text(fallbackValue) : safeText(fallbackValue) });
    }
    return dimensions;
  }

  function projectGsc(seo, full = false) {
    const queryRows = Array.isArray(seo.gsc) ? seo.gsc : [];
    const dateRows = Array.isArray(seo.gscCas) ? seo.gscCas : [];
    const batches = (Array.isArray(seo.gscImporty) ? seo.gscImporty : []).map(batchValue => {
      const batch = record(batchValue);
      const keys = new Set((Array.isArray(batch.keys) ? batch.keys : []).filter(key => typeof key === "string"));
      const properties = new Map();

      function addRow(rowValue, isDate) {
        const row = record(rowValue);
        if (!keys.has(id(row.gscKey))) return;
        const rawScope = record(row.gscScope);
        const propertyValue = (full ? text : safeText)(rawScope.property) || null;
        const from = safeDay(rawScope.from);
        const to = safeDay(rawScope.to);
        const type = (full ? text : safeText)(rawScope.type) || null;
        const complete = Boolean(propertyValue && from && to && type);
        const propertyKey = propertyValue || "";
        let property = properties.get(propertyKey);
        if (!property) {
          property = { key: propertyValue || "unknown", label: propertyValue || "Property not recorded", property: propertyValue, reports: new Map() };
          properties.set(propertyKey, property);
        }
        const reportKey = JSON.stringify([rawScope.from, rawScope.to, rawScope.type]);
        let report = property.reports.get(reportKey);
        if (!report) {
          report = { key: reportKey, from, to, type, scopeComplete: complete, queryRows: [], dateRows: [] };
          property.reports.set(reportKey, report);
        }
        const metrics = {
          clicks: numberOrNull(row.prokliky),
          impressions: numberOrNull(row.zobrazeni),
          position: numberOrNull(row.pozice),
        };
        if (isDate) {
          const dimensions = record(row.gscDimensions);
          report.dateRows.push({
            date: safeDay(row.den) || safeDay(dimensions.date),
            dateOnly: Object.keys(dimensions).length === 1
              && Object.prototype.hasOwnProperty.call(dimensions, "date"),
            ...metrics,
          });
        } else {
          report.queryRows.push({
            dimensions: projectDimensions(row.gscDimensions, "query", row.dotaz, full),
            ...metrics,
          });
        }
      }

      queryRows.forEach(row => addRow(row, false));
      dateRows.forEach(row => addRow(row, true));
      return {
        id: safeText(batch.id),
        kind: safeText(batch.kind),
        importedAt: safeDay(batch.importedAt),
        rowCount: keys.size,
        properties: [...properties.values()].map(property => ({
          ...property,
          reports: [...property.reports.values()],
        })),
      };
    });

    const legacyQueryRows = queryRows.filter(row => !row?.gscKey);
    const legacyDateRows = dateRows.filter(row => !row?.gscKey);
    return {
      batches,
      legacy: {
        queryRows: (full ? legacyQueryRows : legacyQueryRows.slice(0, 200)).map(row => ({
          dimensions: projectDimensions(row?.gscDimensions, "query", row?.dotaz, full),
        })),
        dateRows: (full ? legacyDateRows : legacyDateRows.slice(0, 200)).map(row => {
          const dimensions = record(row?.gscDimensions);
          return {
            date: safeDay(row?.den) || safeDay(dimensions.date),
            dateOnly: Object.keys(dimensions).length === 1
              && Object.prototype.hasOwnProperty.call(dimensions, "date"),
          };
        }),
      },
    };
  }

  function projectSeo(source = database().seoData, full = false) {
    const seo = record(source);
    const audit = record(seo.audit);
    const onpage = record(seo.onpage);
    const wordRows = Array.isArray(seo.slova) ? seo.slova : [];
    const pageRows = Array.isArray(seo.stranky) ? seo.stranky : [];
    const linkRows = Array.isArray(seo.linky) ? seo.linky : [];
    const aiRows = Array.isArray(seo.ai) ? seo.ai : [];
    const onpageItems = Array.isArray(Etalon.seo?.onpageSeznam) ? Etalon.seo.onpageSeznam : [];
    return {
      audit: AUDIT_ITEMS.map(([key, label]) => ({ id: key, label, done: audit[key] === true })),
      words: (full ? wordRows : wordRows.slice(0, 20)).map((rowValue, index) => {
        const row = record(rowValue);
        const history = Array.isArray(row.historie) ? row.historie : [];
        return {
          id: (full ? id(row.id) : safeText(row.id)) || "keyword-" + index,
          term: full ? text(row.slovo) : safeText(row.slovo).slice(0, 80),
          position: numberOrNull(row.pozice),
          target: numberOrNull(row.cil),
          intent: full ? text(row.zamer) : ["informational", "transactional", "navigational", "commercial"].includes(row.zamer) ? row.zamer : "",
          recordedAt: safeDay(row.den),
          history: (full ? history : history.slice(-30)).map(itemValue => {
            const item = record(itemValue);
            return { date: safeDay(item.den), position: numberOrNull(item.pozice) };
          }),
        };
      }).filter(row => row.term),
      pages: (full ? pageRows : pageRows.slice(0, 50)).map((rowValue, index) => {
        const row = record(rowValue);
        return {
          id: (full ? id(row.id) : safeText(row.id)) || "page-" + index,
          url: full ? text(row.url) : safeUrl(row.url),
          note: full ? text(row.poznamka) : safeText(row.poznamka),
          recordedAt: safeDay(row.den),
        };
      }),
      onpage: onpageItems.map(itemValue => {
        const item = record(itemValue);
        const itemId = id(item.id);
        return { id: itemId, label: text(item.nazev), done: onpage[itemId] === true };
      }),
      links: (full ? linkRows : linkRows.slice(0, 50)).map((rowValue, index) => {
        const row = record(rowValue);
        return {
          id: (full ? id(row.id) : safeText(row.id)) || "link-" + index,
          url: full ? text(row.url) : safeUrl(row.url),
          anchor: full ? text(row.anchor) : safeText(row.anchor),
          type: full ? text(row.typ) : safeText(row.typ),
          status: full ? text(row.stav) : safeText(row.stav),
          recordedAt: safeDay(row.den),
        };
      }),
      ai: (full ? aiRows : aiRows.slice(0, 30)).map((rowValue, index) => {
        const row = record(rowValue);
        return {
          id: (full ? id(row.id) : safeText(row.id)) || "ai-" + index,
          prompt: full ? text(row.dotaz) : safeText(row.dotaz),
          cited: booleanOrNull(row.my),
          competitor: full ? text(row.rival) : safeText(row.rival),
          competitorCited: booleanOrNull(row.rivalCitovan),
          recordedAt: safeDay(row.den),
        };
      }),
      gsc: projectGsc(seo, full),
    };
  }

  function projectSeoSource() {
    const source = { label: "Papayai workspace", connected: true, readOnly: false };
    const unavailable = {
      ...source,
      syncAvailable: false,
      syncConnected: null,
      pendingChanges: null,
      syncRunning: null,
      syncError: null,
      lastSyncAt: null,
    };
    try {
      const store = Etalon.sklad;
      if (typeof store?.stav !== "function" || typeof store?.potiz !== "function") {
        return Object.freeze(unavailable);
      }
      const state = store.stav();
      if (!state || typeof state !== "object" || Array.isArray(state)) {
        return Object.freeze(unavailable);
      }
      const error = store.potiz();
      return Object.freeze({
        ...source,
        syncAvailable: true,
        syncConnected: booleanOrNull(state.vazany),
        pendingChanges: numberOrNull(state.fronta),
        syncRunning: booleanOrNull(state.bezi),
        syncError: typeof error === "string" ? safeText(error) || null : null,
        lastSyncAt: safeDateTime(state.kdy) || null,
      });
    } catch {
      return Object.freeze(unavailable);
    }
  }

  function projectSeoClients() {
    const normalizeWebsite = Etalon.data.webKlienta;
    if (typeof normalizeWebsite !== "function") return [];
    const clients = [];
    for (const clientValue of Array.isArray(database().klienti) ? database().klienti : []) {
      const client = record(clientValue);
      let website;
      try {
        website = text(normalizeWebsite.call(Etalon.data, client.web));
      } catch {
        continue;
      }
      if (website) clients.push({ id: id(client.id), name: text(client.jmeno), website });
    }
    return clients;
  }

  function projectSeoImportLimits(api) {
    if (typeof api?.limityGsc !== "function") return null;
    try {
      const limits = api.limityGsc();
      return limits && typeof limits === "object" && !Array.isArray(limits)
        ? Object.freeze({ ...limits })
        : null;
    } catch {
      return null;
    }
  }

  function readSeo() {
    const api = Etalon.seo;
    if (typeof api?.data !== "function") throw new Error("SEO data API is unavailable.");
    const seo = projectSeo(api.data(), true);
    seo.importLimits = projectSeoImportLimits(api);
    return Object.freeze({
      route: "seo",
      source: projectSeoSource(),
      seo: Object.freeze(seo),
      clients: Object.freeze(projectSeoClients()),
      publicAudit: publicSeoState(),
    });
  }
  function resolveSeoClient(host) {
    let status = "pending";
    const resolution = Promise.resolve().then(async () => {
      const hostname = typeof host === "string"
        ? host.toLowerCase().replace(/^https:\/\//, "").replace(/\.+$/, "")
        : "";
      const feedState = publicSeoState();
      const snapshotDate = safeDay(feedState.snapshot?.snapshot_date);
      const base = {
        feedStatus: feedState.status,
        online: feedState.online,
        snapshotDate,
      };
      if (!hostname) return { ...base, status: "client-unmatched" };
      if (!feedState.snapshot) return { ...base, status: "audit-unavailable" };

      const publicApi = Etalon.zvenku;
      if (typeof publicApi?.seoProWeb !== "function" || typeof publicApi.seoMeze !== "function") {
        return { ...base, status: "audit-unavailable" };
      }

      let fingerprint;
      try {
        if (typeof cryptoImpl?.subtle?.digest !== "function" || typeof globalThis.TextEncoder !== "function") {
          throw new Error("Web Crypto is unavailable.");
        }
        const digest = await cryptoImpl.subtle.digest("SHA-256", new TextEncoder().encode(hostname));
        const bytes = digest instanceof ArrayBuffer
          ? new Uint8Array(digest)
          : ArrayBuffer.isView(digest)
            ? new Uint8Array(digest.buffer, digest.byteOffset, digest.byteLength)
            : null;
        if (!bytes || bytes.length !== 32) throw new Error("Invalid SHA-256 digest.");
        fingerprint = Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
      } catch {
        return { ...base, status: "crypto-error" };
      }

      let limitsSource;
      let web;
      try {
        limitsSource = record(publicApi.seoMeze());
        web = publicApi.seoProWeb(fingerprint);
      } catch {
        return { ...base, status: "audit-unavailable" };
      }
      const limits = {
        staleAfterDays: numberOrNull(limitsSource.strop),
        archiveAfterDays: numberOrNull(limitsSource.archiv),
      };
      const details = {
        ...base,
        limits,
        freshness: publicSeoFreshness(snapshotDate, limits),
      };
      return web
        ? { ...details, status: "client-match", audit: projectPublicSeoClient(web) }
        : { ...details, status: "client-unmatched" };
    }).then(result => {
      status = result.status;
      return result;
    });
    Object.defineProperty(resolution, "status", { get: () => status });
    return resolution;
  }

  function subscribeSeoPublic(listener) {
    if (typeof listener !== "function") throw new TypeError("A public SEO listener is required.");
    const feed = Etalon.seoPublicFeed;
    const unsubscribeFeed = typeof feed?.subscribe === "function"
      ? feed.subscribe(state => listener(publicSeoState(state)))
      : null;
    const target = browserEventTarget();
    const updateOnline = () => listener(publicSeoState());
    target?.addEventListener?.("online", updateOnline);
    target?.addEventListener?.("offline", updateOnline);
    return () => {
      if (typeof unsubscribeFeed === "function") unsubscribeFeed();
      target?.removeEventListener?.("online", updateOnline);
      target?.removeEventListener?.("offline", updateOnline);
    };
  }

  function refreshSeoPublic() {
    const feed = Etalon.seoPublicFeed;
    if (typeof feed?.refresh !== "function") return Promise.resolve(publicSeoState());
    let refresh;
    try {
      refresh = feed.refresh();
    } catch (error) {
      return Promise.reject(error);
    }
    return Promise.resolve(refresh).then(state => publicSeoState(state));
  }

 

  function readRadar() {
    const feed = radarFindings();
    let sync = {};
    try {
      sync = typeof Etalon.sklad?.stav === "function" ? record(Etalon.sklad.stav()) : {};
    } catch {}
    return Object.freeze({
      route: "radar",
      source: Object.freeze({
        label: "Papayai synced workspace",
        connected: true,
        readOnly: true,
        lastSyncAt: safeDateTime(sync.kdy),
        syncConnected: sync.vazany === true,
        pendingChanges: numberOrNull(sync.fronta),
        syncRunning: sync.bezi === true,
      }),
      findings: Object.freeze({
        latestObservedAt: feed.latestObservedAt,
        rows: Object.freeze(feed.rows.map(finding => ({
          id: finding.id,
          title: finding.nadpis,
          summary: finding.veta,
          source: finding.zdroj,
          sourceUrl: finding.url,
          observedAt: finding.observedAt,
          expiresAt: finding.do,
          amount: finding.castka || null,
          accepted: finding.prijato,
          clientId: finding.klient,
          promiseId: finding.slib,
        }))),
      }),
      seo: Object.freeze(projectSeo()),
    });
  }

  async function readAutomationRows(table, columns, filters, label = "Automation source") {
    const session = connectionKey();
    await verifyAccess(false);
    if (connectionKey() !== session) throw new Error("Your session changed. Open the screen again.");
    const account = Etalon.ucet;
    const url = String(account.adresa()).replace(/\/$/, "") + "/rest/v1/" + table;
    const query = new URLSearchParams({ select: columns, ...filters });
    const response = await fetchWithTimeout(url + "?" + query, {
      method: "GET",
      headers: {
        apikey: account.klic(),
        Authorization: "Bearer " + account.token(),
        Accept: "application/json",
      },
    }, label + " read");
    if (!response.ok) throw new Error("Could not read " + label.toLowerCase() + " (HTTP " + response.status + ").");
    let rows;
    try {
      rows = await response.json();
    } catch {
      throw new Error(label + " returned an invalid response.");
    }
    if (!Array.isArray(rows)) throw new Error(label + " returned an invalid response.");
    if (connectionKey() !== session) throw new Error("Your session changed. Open the screen again.");
    return rows;
  }

  function settingsMap(rows, allowedKeys) {
    const allowed = new Set(allowedKeys);
    const values = new Map();
    for (const row of rows) {
      if (allowed.has(row?.key)) values.set(row.key, row.value);
    }
    return values;
  }

  function readWindow() {
    const data = Etalon.data;
    const todayDate = typeof data.dnes === "function" ? data.dnes() : new Date();
    const today = safeDay(typeof data.den === "function" ? data.den(todayDate) : todayDate.toISOString().slice(0, 10));
    const startDate = safeDay(typeof data.den === "function" && typeof data.posun === "function"
      ? data.den(data.posun(todayDate, -13))
      : new Date(todayDate.getTime() - 13 * 86400000).toISOString().slice(0, 10));
    return { today, startDate };
  }

  function workerState(value) {
    const raw = safeText(value);
    const normalized = raw.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    if (!raw) return "Status not reported";
    if (normalized.includes("vyhledavani bezi")) return "Discovery in progress; no LinkedIn messages are sent";
    if (normalized.includes("vyhledavani")) return "Discovery only; no LinkedIn messages are sent";
    if (/nahled|nanecisto|dry.?run/.test(normalized)) return "Dry run; nothing is sent";
    if (/checkpoint|overeni|overit|challenge/.test(normalized)) return "Paused for LinkedIn verification";
    if (/chyba|error|failed/.test(normalized)) return "Helper reports an error";
    if (/pracovni dob|working hours/.test(normalized)) return "Waiting for working hours";
    if (/fronta prazdna|queue empty/.test(normalized)) return "Queue empty";
    if (/odeslano|sent/.test(normalized)) return "Online; verify delivery in Sends";
    if (/brzda|stop|paused/.test(normalized)) return "Paused";
    return "Online; verify delivery in Sends";
  }

  function workerFreshness(value) {
    const timestamp = Date.parse(value || "");
    if (!Number.isFinite(timestamp)) return "unknown";
    const age = Date.now() - timestamp;
    if (age < 0) return "unknown";
    return age <= 10 * 60 * 1000 ? "fresh" : "stale";
  }

  function projectAccounts(accountRows, huntRows) {
    const discoveryByAccount = new Map(
      huntRows.filter(row => row?.account).map(row => [id(row.account), row])
    );
    const now = Date.now();
    return accountRows
      .filter(row => row?.id && row.smazano !== true)
      .map(row => {
        const workerSeenAt = safeDateTime(row.worker_seen_at);
        const freshness = workerFreshness(workerSeenAt);
        const hunt = record(discoveryByAccount.get(id(row.id)));
        const status = ["idle", "running", "done", "failed"].includes(hunt.status) ? hunt.status : "not-reported";
        const leaseExpiresAt = safeDateTime(hunt.lease_expires_at);
        const leaseIsCurrent = status === "running" && Date.parse(leaseExpiresAt) > now;
        const activity = status === "running"
          ? leaseIsCurrent && freshness === "fresh" ? "running" : "stale"
          : status === "done" ? "completed" : status;
        return {
          id: id(row.id),
          label: safeText(row.label) || "Account label not reported",
          active: booleanOrNull(row.active),
          autopilot: booleanOrNull(row.autopilot),
          authorization: "not-reported",
          worker: {
            seenAt: workerSeenAt,
            freshness,
            state: workerState(row.worker_status),
          },
          discovery: {
            enabled: booleanOrNull(hunt.hunt_enabled),
            decided: booleanOrNull(hunt.hunt_decided),
            status,
            activity,
            leaseExpiresAt,
            lastStartedAt: safeDateTime(hunt.last_started_at),
            lastFinishedAt: safeDateTime(hunt.last_finished_at),
            lastSuccessAt: safeDateTime(hunt.last_success_at),
            requestedAt: safeDateTime(hunt.requested_at),
          },
        };
      });
  }

  function projectHuntConfig(value) {
    const config = record(value);
    const intervalHours = numberOrNull(config.intervalHours);
    return {
      mode: ["services", "manual"].includes(config.mode) ? config.mode : "",
      intervalHours: [24, 72, 168].includes(intervalHours) ? intervalHours : null,
      serviceIds: (Array.isArray(config.serviceIds) ? config.serviceIds : []).slice(0, 10).map(safeText).filter(Boolean),
      regions: (Array.isArray(config.regions) ? config.regions : []).slice(0, 10).map(safeText).filter(Boolean),
      includeJobListings: booleanOrNull(config.inzeraty),
    };
  }

  function projectAutomationSettings(rows, includeLimits = false) {
    const values = settingsMap(rows, includeLimits ? AUTOMATION_SETTING_KEYS : AUTOMATION_SETTING_KEYS.filter(key => !DAILY_LIMIT_KEYS.includes(key)));
    const settings = {
      autopilotHunt: booleanOrNull(values.get("autopilot_hunt")),
      autopilotInvite: booleanOrNull(values.get("autopilot_invite")),
      autopilotMessage: booleanOrNull(values.get("autopilot_message")),
      autopilotStop: booleanOrNull(values.get("autopilot_stop")),
      huntAccountId: safeText(values.get("hunt_account")),
      huntConfig: projectHuntConfig(values.get("hunt_config")),
    };
    if (!includeLimits) return settings;
    const cap = key => {
      const value = numberOrNull(values.get(key));
      return value === null || value < 0 ? null : Math.round(value);
    };
    return {
      ...settings,
      limits: {
        invite: cap("daily_invite_limit"),
        message: cap("daily_message_limit"),
      },
    };
  }

  function automationSource() {
    return Object.freeze({ label: "Supabase automation records", connected: true, readOnly: true });
  }

  async function readAutomationSends() {
    const { today, startDate } = readWindow();
    const [actionRows, settingRows, jobRows, accountRows] = await Promise.all([
      readAutomationRows("li_actions", "id,job_id,kind,day,dry_run,account,created_at", {
        day: "gte." + startDate,
        dry_run: "eq.false",
        kind: "in.(invite,message,reply)",
        order: "day.desc,created_at.desc",
        limit: "2000",
      }),
      readAutomationRows("li_settings", "key,value", { key: "in.(daily_invite_limit,daily_message_limit)" }),
      readAutomationRows("li_jobs", "id,account,kind,status,created_at,started_at,dispatch_started_at,dispatch_outcome,lease_expires_at,finished_at", {
        created_at: "gte." + startDate,
        order: "created_at.desc",
        limit: "300",
      }),
      readAutomationRows("li_accounts", "id,label,active,autopilot,worker_seen_at,worker_status", { smazano: "eq.false", order: "id.asc" }),
    ]);
    const settings = projectAutomationSettings(settingRows, true);
    const accounts = projectAccounts(accountRows, []);
    const accountById = new Map(accounts.map(account => [account.id, account]));
    const confirmedRows = actionRows.filter(row => row && row.dry_run === false
      && ["invite", "message", "reply"].includes(row.kind)
      && safeDay(String(row.day || "").slice(0, 10)) >= startDate);
    const confirmedIds = new Set(confirmedRows
      .filter(row => ["invite", "message"].includes(row.kind) && row.job_id)
      .map(row => id(row.job_id)));
    const actions = confirmedRows.slice(0, 100).map(row => ({
      id: id(row.id),
      jobId: id(row.job_id),
      kind: row.kind,
      day: safeDay(String(row.day || "").slice(0, 10)),
      accountLabel: accountById.get(id(row.account))?.label || "Account not reported",
      createdAt: safeDateTime(row.created_at),
    }));
    const jobs = jobRows.filter(row => row && ["pending", "running", "done", "failed", "cancelled"].includes(row.status))
      .map(row => {
        const account = accountById.get(id(row.account));
        const status = row.status;
        const dispatchStartedAt = safeDateTime(row.dispatch_started_at || row.started_at);
        const dispatchOutcome = ["done", "failed", "cancelled", "uncertain"].includes(row.dispatch_outcome) ? row.dispatch_outcome : "";
        const leaseExpiresAt = safeDateTime(row.lease_expires_at);
        const activeLease = status === "running" && Date.parse(leaseExpiresAt) > Date.now() && account?.worker.freshness === "fresh";
        let activity = status;
        if (status === "running") activity = activeLease ? "running" : "stale";
        if (status === "failed") activity = dispatchOutcome === "uncertain" || (dispatchStartedAt && !dispatchOutcome) ? "uncertain" : "failed";
        if (status === "done") activity = confirmedIds.has(id(row.id)) ? "confirmed" : "completed-without-evidence";
        if (status === "cancelled") activity = "cancelled";
        return {
          id: id(row.id),
          kind: ["invite", "message", "reply", "resolve", "sync"].includes(row.kind) ? row.kind : "unknown",
          accountLabel: account?.label || "Account not reported",
          createdAt: safeDateTime(row.created_at),
          status,
          activity,
          dispatchStartedAt,
          dispatchOutcome,
          leaseExpiresAt,
          deliveryConfirmed: confirmedIds.has(id(row.id)),
        };
      });
    const todayActions = confirmedRows.filter(row => safeDay(String(row.day || "").slice(0, 10)) === today);
    return Object.freeze({
      route: "automation-sends",
      source: automationSource(),
      today,
      limits: settings.limits,
      metrics: Object.freeze({
        confirmedInvites: todayActions.filter(row => row.kind === "invite").length,
        confirmedMessages: todayActions.filter(row => row.kind === "message").length,
        confirmedReplies: todayActions.filter(row => row.kind === "reply").length,
        pending: jobs.filter(job => job.activity === "pending").length,
        running: jobs.filter(job => job.activity === "running").length,
        stale: jobs.filter(job => job.activity === "stale").length,
        uncertain: jobs.filter(job => job.activity === "uncertain").length,
        failed: jobs.filter(job => job.activity === "failed").length,
        completedWithoutEvidence: jobs.filter(job => job.activity === "completed-without-evidence").length,
      }),
      actions: Object.freeze(actions),
      jobs: Object.freeze(jobs),
    });
  }

  async function readAutomationAccounts() {
    const [accountRows, huntRows] = await Promise.all([
      readAutomationRows("li_accounts", "id,label,active,autopilot,worker_seen_at,worker_status", {
        smazano: "eq.false",
        order: "id.asc",
      }),
      readAutomationRows("li_hunt_state", "account,hunt_enabled,hunt_decided,status,lease_expires_at,last_started_at,last_finished_at,last_success_at,requested_at", {
        order: "account.asc",
      }),
    ]);
    return Object.freeze({
      route: "automation-accounts",
      source: automationSource(),
      accounts: Object.freeze(projectAccounts(accountRows, huntRows)),
    });
  }

  async function readAutomation() {
    const [accountRows, huntRows, settingRows] = await Promise.all([
      readAutomationRows("li_accounts", "id,label,active,autopilot,worker_seen_at,worker_status", {
        smazano: "eq.false",
        order: "id.asc",
      }),
      readAutomationRows("li_hunt_state", "account,hunt_enabled,hunt_decided,status,lease_expires_at,last_started_at,last_finished_at,last_success_at,requested_at", {
        order: "account.asc",
      }),
      readAutomationRows("li_settings", "key,value", {
        key: "in.(autopilot_hunt,autopilot_invite,autopilot_message,autopilot_stop,hunt_account,hunt_config)",
      }),
    ]);
    return Object.freeze({
      route: "automation",
      source: automationSource(),
      settings: Object.freeze(projectAutomationSettings(settingRows)),
      accounts: Object.freeze(projectAccounts(accountRows, huntRows)),
    });
  }

  function projectLeads() {
    const db = database();
    const companies = new Map((Array.isArray(db.li_companies) ? db.li_companies : [])
      .filter(company => company?.id)
      .map(company => [id(company.id), company]));

    return (Array.isArray(db.li_leads) ? db.li_leads : [])
      .filter(lead => lead?.id)
      .map(lead => {
        const company = companies.get(id(lead.company_id));
        return {
          id: lead.id,
          full_name: text(lead.full_name),
          title: text(lead.title),
          stage: text(lead.stage) || "NEW",
          linkedin_url: text(lead.linkedin_url),
          xray_url: text(lead.xray_url),
          created_at: text(lead.created_at),
          company: company ? {
            name: text(company.name),
            segment: text(company.segment),
            job_title: text(company.job_title),
            excluded: typeof company.excluded === "boolean" ? company.excluded : null,
            excluded_why: text(company.excluded_why),
          } : null,
        };
      })
      .sort((left, right) => id(right.id).localeCompare(id(left.id)))
      .slice(0, 50);
  }

  function readReplies() {
    const db = database();
    const leads = Array.isArray(db.li_leads) ? db.li_leads : [];
    const counts = { needsReview: 0, replied: 0, drafts: 0, closed: 0 };
    for (const lead of leads) {
      if (!lead) continue;
      if (lead.reply_needs_review === true && lead.stage !== "CLOSED") counts.needsReview++;
      if (lead.stage === "REPLIED") counts.replied++;
      if (lead.stage === "CLOSED") counts.closed++;
      if (String(lead.opener_status || "").toLowerCase() === "draft") counts.drafts++;
    }
    const rows = leads
      .filter(lead => lead && lead.reply_needs_review === true && lead.stage !== "CLOSED")
      .sort((left, right) => text(right.created_at).localeCompare(text(left.created_at)))
      .slice(0, 50)
      .map(lead => ({
        id: lead.id,
        full_name: text(lead.full_name),
        title: text(lead.title),
        stage: text(lead.stage) || "NEW",
        opener_status: text(lead.opener_status) || "draft",
        linkedin_url: text(lead.linkedin_url),
        created_at: text(lead.created_at),
        reply_needs_review: true,
      }));
    return { rows, counts };
  }

  function outreachRadarRows() {
    const data = Etalon.data;
    if (typeof data.radarStav === "function") {
      const state = data.radarStav();
      return Array.isArray(state?.nalezy) ? state.nalezy : [];
    }
    return radarFindings().rows;
  }

  function outreachCandidates() {
    const owner = Etalon.outreachWorkspace;
    if (owner && typeof owner.read === "function") return owner.read().candidates || [];
    const data = Etalon.data;
    const db = database();
    const templates = Etalon.sablony;
    if (!templates || typeof data.kontextOsloveni !== "function") return [];
    const findings = outreachRadarRows();
    const candidates = findings
      .filter(finding => finding.id && !finding.prijato)
      .map(finding => ({ key: "n:" + id(finding.id), label: text(finding.nadpis), detail: "Radar finding", input: { nalez: finding }, source: "Radar" }));

    (Array.isArray(db.klienti) ? db.klienti : [])
      .slice()
      .sort((left, right) => text(right.prvni).localeCompare(text(left.prvni)))
      .forEach(client => {
        if (!client?.id) return;
        candidates.push({ key: "k:" + id(client.id), label: text(client.jmeno), detail: "Client record", input: { klient: client.id }, source: "Clients" });
      });

    return candidates.slice(0, 6).map(candidate => {
      const context = data.kontextOsloveni(candidate.input);
      if (!context) return null;
      const channels = templates.kanaly(context).map(channel => ({
        id: channel.id,
        label: CHANNEL_LABELS[channel.id] || channel.id,
      }));
      const variantsByChannel = {};
      for (const channel of channels) {
        variantsByChannel[channel.id] = templates.varianty(channel.id).map(variant => ({
          id: variant.id,
          label: VARIANT_LABELS[variant.id] || variant.id,
        }));
      }
      const initialChannel = channels[0]?.id || "";
      const initialVariant = variantsByChannel[initialChannel]?.[0]?.id || "";
      return {
        id: candidate.key,
        name: text(context.jmenoFirmy) || candidate.label || "Unnamed contact",
        source: candidate.source,
        sourceDetail: candidate.detail + " · " + (context.teply ? "warm" : "cold") + " contact",
        temperature: context.teply ? "Warm contact" : "Cold contact",
        problem: text(context.problem),
        service: text(context.mojeSluzba),
        sourceUrl: text(context.zdrojUrl),
        channels,
        variantsByChannel,
        initialChannel,
        initialVariant,
      };
    }).filter(Boolean);
  }

  function outreachContext(candidateId) {
    const key = String(candidateId || "");
    const data = Etalon.data;
    if (typeof data.kontextOsloveni !== "function") return null;
    if (key.startsWith("n:")) {
      const finding = outreachRadarRows().find(item => id(item?.id) === key.slice(2));
      return finding && !finding.prijato ? data.kontextOsloveni({ nalez: finding }) : null;
    }
    if (key.startsWith("k:")) {
      const client = (database().klienti || []).find(item => id(item?.id) === key.slice(2));
      return client ? data.kontextOsloveni({ klient: client.id }) : null;
    }
    return null;
  }

  function prepareOutreach(candidateId, channel, variant) {
    const owner = Etalon.outreachWorkspace;
    if (owner && typeof owner.prepare === "function") return owner.prepare(candidateId, channel, variant);
    const context = outreachContext(candidateId);
    const templates = Etalon.sablony;
    if (!context || !templates?.kanaly(context).some(item => item.id === channel)) return null;
    if (!templates.varianty(channel).some(item => item.id === variant)) return null;
    const draft = templates.navrh(channel, context, variant);
    return draft ? { subject: draft.predmet || "", text: draft.text || "" } : null;
  }

  return Object.freeze({
    read(route, force = false) {
      if (route === "outreach") {
        return Promise.resolve().then(() => ({
          source: { label: "Papayai records", readOnly: true },
          candidates: outreachCandidates(),
        }));
      }
      const readableRoutes = ["radar", "seo", "automation-sends", "automation-accounts", "automation", "automation-leads", "automation-replies"];
      if (!readableRoutes.includes(route)) {
        return Promise.reject(new Error("This growth workspace has no connected data reader."));
      }
      const key = connectionKey();
      return verifyAccess(force === true).then(async () => {
        if (connectionKey() !== key) throw new Error("Your session changed. Open the screen again.");
        if (route === "seo") return readSeo();
        if (route === "radar") return readRadar();
        if (route === "automation-sends") return readAutomationSends();
        if (route === "automation-accounts") return readAutomationAccounts();
        if (route === "automation") return readAutomation();
        const replies = route === "automation-replies";
        const result = replies ? readReplies() : { rows: projectLeads() };
        return Object.freeze({
          route,
          source: Object.freeze({ label: "Papayai workspace", connected: true, readOnly: true }),
          rows: Object.freeze(result.rows),
          counts: replies ? Object.freeze(result.counts) : null,
          replyBodyAvailable: replies ? false : null,
        });
      }).then(result => {
        if (connectionKey() !== key) throw new Error("Your session changed. Open the screen again.");
        return result;
      });
    },
    writeSeo(method, ...args) {
      if (!SEO_MUTATORS.has(method)) return Promise.reject(new Error("Unsupported SEO mutator."));
      const session = captureAccountSession();
      if (!session) return Promise.reject(new Error("Sign in to Papayai first."));
      return verifyAccess(false).then(() => {
        if (!sameAccountSession(session)) throw new Error("Your session changed. Open the screen again.");
        const api = Etalon.seo;
        const mutator = api?.[method];
        if (typeof mutator !== "function") throw new Error("SEO mutation API is unavailable.");
        return mutator.apply(api, args);
      });
    },
    importSeoGsc(file, metadata) {
      const session = captureAccountSession();
      if (!session) return Promise.reject(new Error("Sign in to Papayai first."));
      return verifyAccess(false).then(async () => {
        if (!sameAccountSession(session)) throw new Error("Your session changed. Open the screen again.");
        if (!file || typeof file.text !== "function") throw new Error("Choose a GSC export file.");
        const api = Etalon.seo;
        let limits;
        try {
          limits = typeof api?.limityGsc === "function" ? api.limityGsc() : null;
        } catch {
          limits = null;
        }
        const byteLimit = limits?.bytes;
        if (!Number.isFinite(byteLimit) || byteLimit <= 0) {
          throw new Error("SEO import byte limit is unavailable.");
        }
        const fileSize = file.size;
        if (!Number.isFinite(fileSize) || fileSize < 0) {
          throw new Error("GSC export file size is invalid.");
        }
        if (fileSize > byteLimit) {
          throw new Error("GSC export exceeds the retained provenance byte limit.");
        }
        const csv = await file.text();
        if (!sameAccountSession(session)) throw new Error("Your session changed. Open the screen again.");
        if (typeof api?.parseGsc !== "function" || typeof api.ulozGsc !== "function") {
          throw new Error("SEO import API is unavailable.");
        }
        const parsed = api.parseGsc(csv, metadata);
        if (!parsed || parsed.chyba || !Array.isArray(parsed.radky) || parsed.radky.length === 0) {
          throw new Error(parsed?.chyba || "No valid rows found in this export.");
        }
        if (!sameAccountSession(session)) throw new Error("Your session changed. Open the screen again.");
        return {
          ...record(api.ulozGsc(parsed)),
          preskoceno: safeCount(parsed.preskoceno),
          orezano: safeCount(parsed.orezano),
        };
      });
    },
    subscribeSeoPublic,
    refreshSeoPublic,
    resolveSeoClient,
    acceptRadarFinding(findingId) {
      const key = connectionKey();
      if (!Etalon.ucet.mam?.()) return Promise.resolve(null);
      return verifyAccess(false).then(() => {
        if (connectionKey() !== key) throw new Error("Your session changed. Open the screen again.");
        const finding = radarFindings().rows.find(item => item.id === id(findingId));
        if (!finding || finding.prijato || typeof Etalon.data.prijmiNalez !== "function") return null;
        const result = Etalon.data.prijmiNalez(finding, "radar");
        return result ? { saved: true, created: result.nove === true } : null;
      });
    },
    dismissRadarFinding(findingId) {
      const key = connectionKey();
      if (!Etalon.ucet.mam?.()) return Promise.resolve(false);
      return verifyAccess(false).then(() => {
        if (connectionKey() !== key) throw new Error("Your session changed. Open the screen again.");
        const finding = radarFindings().rows.find(item => item.id === id(findingId));
        if (!finding || finding.prijato || typeof Etalon.data.odmitniNalez !== "function") return false;
        return Etalon.data.odmitniNalez(finding.id) === true;
      });
    },
    prepareOutreach,
  });
}
