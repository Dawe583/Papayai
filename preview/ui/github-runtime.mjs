const LOCAL_TOKEN_KEY = "papayai-vision-gh-token";
const DAY_MS = 86400000;
const GRID_DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

function safeMessage(error, token) {
  const raw = error && typeof error.message === "string" ? error.message : "GitHub request failed.";
  const withoutToken = token ? raw.replaceAll(token, "[hidden]") : raw;
  return withoutToken.replace(/[\u0000-\u001f\u007f-\u009f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 240) || "GitHub request failed.";
}

function dateLabel(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return "Not recorded";
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
    ? GRID_DATE.format(date)
    : "Not recorded";
}

function isoDay(start, offset) {
  const date = new Date(`${start}T00:00:00Z`);
  if (!Number.isFinite(date.getTime())) return "";
  return new Date(date.getTime() + offset * DAY_MS).toISOString().slice(0, 10);
}

function levelFor(value, thresholds) {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return 0;
  let level = 1;
  for (let index = thresholds.length - 1; index >= 0; index--) {
    if (value >= thresholds[index]) return index + 1;
  }
  return level;
}

function freezeRows(rows) {
  return Object.freeze(rows.map(row => Object.freeze(row)));
}

function localStorageFor(options) {
  if (Object.prototype.hasOwnProperty.call(options, "storage")) return options.storage;
  try { return globalThis.localStorage; } catch { return null; }
}

export function vytvorGitHubRuntime(Etalon, options = {}) {
  const settings = options && typeof options === "object" ? options : {};
  const D = Etalon?.data;
  const G = Etalon?.gh;
  const storage = localStorageFor(settings);
  const notify = typeof settings.oznam === "function" ? settings.oznam : () => {};
  let busy = false;
  let busyLabel = "";
  let error = "";
  let notice = "";
  let lastOwnerId = "";
  let operation = 0;

  if (typeof G?.pripojPouzeMisto === "function") G.pripojPouzeMisto();

  function scopeNow() {
    if (!Etalon?.ucet?.mam?.() || typeof G?.zachytRelaci !== "function") return null;
    try { return G.zachytRelaci(); } catch { return null; }
  }

  function removeOwnedRecord(ownerId) {
    if (!ownerId || !storage || typeof storage.getItem !== "function" || typeof storage.removeItem !== "function") return false;
    try {
      const value = JSON.parse(storage.getItem(LOCAL_TOKEN_KEY) || "null");
      if (!value || value.owner !== ownerId) return false;
      storage.removeItem(LOCAL_TOKEN_KEY);
      return true;
    } catch {
      return false;
    }
  }

  function readRecord(scope) {
    if (!scope || !storage || typeof storage.getItem !== "function") return { state: "unavailable", record: null };
    let raw;
    try { raw = storage.getItem(LOCAL_TOKEN_KEY); }
    catch { return { state: "unavailable", record: null }; }
    if (!raw) return { state: "empty", record: null };
    let record;
    try { record = JSON.parse(raw); }
    catch { return { state: "invalid", record: null }; }
    if (!record || record.version !== 1 || typeof record.owner !== "string" ||
        typeof record.token !== "string" || !record.token || typeof record.account !== "string") {
      return { state: "invalid", record: null };
    }
    if (record.owner !== scope.uid) {
      removeOwnedRecord(record.owner);
      return { state: "empty", record: null };
    }
    return { state: "ready", record };
  }

  function signedOutModel(message) {
    return Object.freeze({
      state: "ready",
      busy,
      busyLabel,
      error,
      notice,
      connection: Object.freeze({
        state: "signed-out",
        severity: "info",
        statusText: message || "Sign in to manage this device's GitHub connection.",
        accountLabel: "",
        snapshotLabel: "",
        storageLabel: "The GitHub token is stored only on this device."
      }),
      personal: Object.freeze({ state: "empty", emptyText: "Sign in to view your personal GitHub snapshot." })
    });
  }

  function connectionModel(scope) {
    const saved = readRecord(scope);
    const snapshot = D?.db?.github || null;
    const snapshotLabel = snapshot?.kdy ? `Papayai snapshot imported ${dateLabel(String(snapshot.kdy).slice(0, 10))}.` : "No personal snapshot has been imported.";
    if (saved.state === "unavailable" || saved.state === "invalid") {
      return Object.freeze({
        state: "unavailable",
        severity: "error",
        statusText: saved.state === "invalid"
          ? "Local GitHub credential data cannot be read. Reconnect GitHub on this device."
          : "Local storage is unavailable. GitHub credentials cannot be managed on this device.",
        accountLabel: "",
        snapshotLabel,
        storageLabel: "Credentials are not sent to Papayai sync or exports."
      });
    }
    if (!saved.record) {
      return Object.freeze({
        state: "not-connected",
        severity: "warning",
        statusText: "GitHub is not connected on this device.",
        accountLabel: "",
        snapshotLabel,
        storageLabel: "The token stays in this device's local storage and is never added to Papayai backups or sync."
      });
    }
    return Object.freeze({
      state: "connected",
      severity: "success",
      statusText: "GitHub is connected on this device.",
      accountLabel: saved.record.account,
      snapshotLabel,
      storageLabel: "The token stays in this device's local storage and is never added to Papayai backups or sync."
    });
  }

  function personalModel() {
    const grid = Etalon?.mrizka;
    if (typeof grid?.snimek !== "function" || typeof grid?.prahy !== "function" || typeof grid?.popisky !== "function") {
      return Object.freeze({ state: "unavailable", emptyText: "Personal GitHub contribution data is unavailable." });
    }
    let snapshot;
    try { snapshot = grid.snimek(); } catch { snapshot = null; }
    if (!snapshot || !Array.isArray(snapshot.pocty) || !snapshot.pocty.length) {
      return Object.freeze({ state: "empty", emptyText: "No personal GitHub snapshot has been imported." });
    }
    const knownCounts = snapshot.pocty.filter(value => typeof value === "number" && Number.isFinite(value) && value >= 0);
    let thresholds;
    try { thresholds = grid.prahy(snapshot.pocty); } catch { thresholds = [1, 2, 4, 8]; }
    const end = isoDay(snapshot.od, snapshot.pocty.length - 1);
    const total = knownCounts.reduce((sum, value) => sum + value, 0);
    const activeDays = knownCounts.filter(value => value > 0).length;
    const missingDays = snapshot.pocty.length - knownCounts.length;
    const isCalendar = snapshot.zdroj === "kalendar";
    const isPartial = snapshot.zdroj === "commity" && Boolean(snapshot.neuplne);
    const unit = isCalendar ? "contributions" : "commits";
    const sourceLabel = isCalendar
      ? "GitHub contribution calendar. Profile contributions include public and private activity."
      : isPartial
        ? "Partial lower bound from accessible repository commits. Missing days remain unknown."
        : snapshot.zdroj === "commity"
          ? "Repository commits only. This is not the GitHub profile contribution total."
          : "Contribution source is not recognized.";
    const cells = snapshot.pocty.map((value, index) => {
      const date = isoDay(snapshot.od, index);
      const unknown = typeof value !== "number" || !Number.isFinite(value) || value < 0;
      const amount = unknown ? null : value;
      const descriptor = unknown ? "No data" : `${amount} ${unit}`;
      return Object.freeze({
        id: date || `day-${index}`,
        dateLabel: date ? `${date}, ${descriptor}` : descriptor,
        amount,
        level: unknown ? 0 : levelFor(amount, thresholds),
        unknown
      });
    });
    const repositories = (Array.isArray(snapshot.repa) ? snapshot.repa : []).map(repo => Object.freeze({
      id: String(repo.repo || ""),
      name: String(repo.repo || "Repository not recorded"),
      language: String(repo.jazyk || ""),
      commits: Number.isFinite(Number(repo.commitu)) ? Number(repo.commitu) : null,
      status: String(repo.stav || ""),
      statusLabel: repo.stav === "ok" ? "Available"
        : repo.stav === "bezStatistiky" ? "GitHub is calculating"
          : repo.stav === "chybi" ? "Statistics unavailable" : "Status not recorded",
      detail: repo.stav === "ok" ? `${Number(repo.commitu) || 0} commits in the snapshot window.` : "Commit totals are not available for this repository."
    }));
    const languages = (Array.isArray(snapshot.jazyky) ? snapshot.jazyky : []).map(language => Object.freeze({
      id: String(language.jm || ""),
      name: String(language.jm || "Language not recorded"),
      repositoryCount: Number(language.repu) || 0
    }));
    return Object.freeze({
      state: "ready",
      periodLabel: `${dateLabel(snapshot.od)} to ${dateLabel(end)}`,
      total,
      valueText: String(D?.cislo?.(total) ?? total),
      totalLabel: isPartial ? `At least ${D?.cislo?.(total) ?? total} known commits` : `${D?.cislo?.(total) ?? total} ${unit}`,
      days: snapshot.pocty.length,
      knownDays: knownCounts.length,
      missingDays,
      streak: typeof grid.serie === "function" ? grid.serie(snapshot.pocty) : 0,
      sourceLabel,
      snapshotLabel: snapshot.kdy ? `Imported ${dateLabel(String(snapshot.kdy).slice(0, 10))}.` : "Import date not recorded.",
      gridLabel: `Personal GitHub activity, ${knownCounts.length} known days, ${D?.cislo?.(total) ?? total} ${unit}.`,
      cells: freezeRows(cells),
      metrics: freezeRows([
        { key: "active-days", label: "Active days", valueText: String(activeDays) },
        { key: "known-days", label: "Days with data", valueText: String(knownCounts.length) },
        { key: "repositories", label: "Repositories in snapshot", valueText: String(Number(snapshot.repaVidenych) || 0) },
        { key: "missing-days", label: "Days unavailable", valueText: String(missingDays) }
      ]),
      repositories: freezeRows(repositories),
      languages: freezeRows(languages)
    });
  }

  function cti() {
    if (!Etalon?.ucet?.mam?.()) return signedOutModel();
    const scope = scopeNow();
    if (!scope) return signedOutModel("The current Papayai session is not available for GitHub.");
    return Object.freeze({
      state: "ready",
      busy,
      busyLabel,
      error,
      notice,
      connection: connectionModel(scope),
      personal: personalModel(),
      readOnlyLabel: "Papayai only reads GitHub data. It does not create, update, or delete GitHub items.",
      snapshotStorageLabel: "The contribution snapshot uses Papayai's normal data layer. The GitHub token stays local and is never synced or exported."
    });
  }

  function begin(label) {
    if (busy) return 0;
    busy = true;
    busyLabel = label;
    error = "";
    notice = "";
    const current = ++operation;
    notify();
    return current;
  }

  function finish(current) {
    if (current !== operation) return;
    busy = false;
    busyLabel = "";
    notify();
  }

  function liveScope(scope) {
    return typeof G?.platiRelace === "function" && G.platiRelace(scope);
  }

  async function connect(value) {
    const token = typeof value === "string" ? value.trim() : "";
    if (!token) return Object.freeze({ status: "error", error: "Enter a GitHub token." });
    const scope = scopeNow();
    if (!scope) return Object.freeze({ status: "error", error: "Sign in to Papayai before connecting GitHub." });
    if (typeof G?.kdoJsem !== "function" || !storage || typeof storage.setItem !== "function") {
      return Object.freeze({ status: "unavailable", error: "GitHub verification or local storage is unavailable." });
    }
    const current = begin("Verifying the GitHub token...");
    if (!current) return Object.freeze({ status: "busy" });
    try {
      const identity = await G.kdoJsem(token);
      if (!liveScope(scope)) return Object.freeze({ status: "cancelled" });
      if (!identity || typeof identity.gh !== "string" || !identity.gh) {
        throw new Error("GitHub did not return an account name.");
      }
      const record = JSON.stringify({ version: 1, owner: scope.uid, token, account: identity.gh, verifiedAt: new Date().toISOString() });
      try { storage.setItem(LOCAL_TOKEN_KEY, record); }
      catch { throw new Error("Local storage is unavailable. The token was not saved."); }
      notice = `Connected as ${identity.gh}. The token stays on this device.`;
      return Object.freeze({ status: "connected", account: identity.gh });
    } catch (failure) {
      error = safeMessage(failure, token);
      return Object.freeze({ status: "error", error });
    } finally {
      finish(current);
    }
  }

  async function importSnapshot() {
    const scope = scopeNow();
    if (!scope) return Object.freeze({ status: "error", error: "Sign in to Papayai before importing GitHub data." });
    const saved = readRecord(scope);
    if (!saved.record) {
      return Object.freeze({ status: saved.state === "invalid" ? "error" : "unavailable", error: saved.state === "invalid" ? "Local GitHub credential data cannot be read." : "Connect GitHub on this device before importing." });
    }
    if (typeof G?.importuj !== "function" || typeof D?.githubUloz !== "function") {
      return Object.freeze({ status: "unavailable", error: "GitHub import or the Papayai data owner is unavailable." });
    }
    const current = begin("Preparing GitHub import...");
    if (!current) return Object.freeze({ status: "busy" });
    const token = saved.record.token;
    try {
      const snapshot = await G.importuj(token, message => {
        if (current !== operation || !liveScope(scope)) return;
        busyLabel = String(message || "Importing GitHub data.").replace(/[\u0000-\u001f\u007f-\u009f]/g, " ").slice(0, 120);
        notify();
      });
      if (!liveScope(scope)) return Object.freeze({ status: "cancelled" });
      if (!snapshot || !Array.isArray(snapshot.pocty) || typeof snapshot.kdy !== "string") {
        throw new Error("GitHub returned an incomplete snapshot.");
      }
      D.githubUloz(snapshot);
      if (D.db?.github?.kdy !== snapshot.kdy || D.db?.github?.gh !== snapshot.gh) {
        throw new Error("Papayai did not save the GitHub snapshot.");
      }
      notice = "GitHub data imported into Papayai. The token remains on this device.";
      return Object.freeze({ status: "success", snapshotDate: snapshot.kdy });
    } catch (failure) {
      error = safeMessage(failure, token);
      return Object.freeze({ status: "error", error });
    } finally {
      finish(current);
    }
  }

  function disconnect(confirmed = false) {
    const scope = scopeNow();
    if (!scope) return Object.freeze({ status: "unavailable", snapshotRetained: true });
    const saved = readRecord(scope);
    if (!saved.record) return Object.freeze({ status: "not-connected", snapshotRetained: true });
    if (confirmed !== true) {
      notice = "Confirm disconnecting this device's local GitHub token.";
      notify();
      return Object.freeze({ status: "confirmation-required", snapshotRetained: true });
    }
    try {
      storage.removeItem(LOCAL_TOKEN_KEY);
      notice = "Disconnected. The saved contribution snapshot remains in Papayai.";
      error = "";
      notify();
      return Object.freeze({ status: "disconnected", snapshotRetained: true });
    } catch {
      error = "Local storage is unavailable. The GitHub token was not removed.";
      notify();
      return Object.freeze({ status: "error", snapshotRetained: true, error });
    }
  }

  lastOwnerId = scopeNow()?.uid || "";

  function reconcileAccount() {
    const nextOwnerId = scopeNow()?.uid || "";
    if (lastOwnerId === nextOwnerId) return false;
    if (lastOwnerId) removeOwnedRecord(lastOwnerId);
    lastOwnerId = nextOwnerId;
    busy = false;
    busyLabel = "";
    error = "";
    notice = "";
    operation++;
    return true;
  }

  return Object.freeze({ cti, connect, import: importSnapshot, disconnect, reconcileAccount });
}
