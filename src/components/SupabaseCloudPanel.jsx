/* D100 - panel Supabase synchronizace a prihlaseni pro Settings.
   UI anglicky, komentare cesky bez diakritiky, zadna zelena barva. */
import { useEffect, useState } from "react";
import { Button } from "@mui/material";
import { Cloud, CloudOff, LogOut, Mail, RefreshCw, ShieldCheck } from "lucide-react";
import {
  clearSupabaseConfig,
  getSupabaseConfig,
  saveSupabaseConfig,
  signInWithOtp,
  signInWithPassword,
  signOut,
} from "../data/client";
import { useStore } from "../data/store";
import Card from "./Card";

function formatSyncTime(iso) {
  if (!iso) return "Never";
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export default function SupabaseCloudPanel() {
  const { user, syncing, pendingCount, lastSyncedAt, syncError, online, syncNow, notify, listOutboxDeadLetters, retryDeadLetter, discardDeadLetter } =
    useStore();
  const [deadLetters, setDeadLetters] = useState([]);
  const refreshDeadLetters = () => setDeadLetters(listOutboxDeadLetters());
  /* Outbox neni reaktivni store state - dead letters cteme pri mountu a po
     zmene pendingCount/akci. Mezitim seznam zustane, dokument je konzervativni. */
  useEffect(() => {
    refreshDeadLetters();
  }, [pendingCount]);
  const [config, setConfig] = useState(() => getSupabaseConfig());
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMode, setAuthMode] = useState("password");
  const [busy, setBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState("");
  const [authError, setAuthError] = useState("");
  const [showOverride, setShowOverride] = useState(false);
  const [customUrl, setCustomUrl] = useState(() => config.url);
  const [customKey, setCustomKey] = useState(() => config.anonKey);

  const handlePasswordSignIn = async (e) => {
    e.preventDefault();
    setBusy(true);
    setAuthError("");
    setAuthMessage("");
    try {
      const res = await signInWithPassword(email.trim(), password);
      if (res && res.error) {
        const msg = res.error.message || "Sign in failed.";
        setAuthError(msg);
        notify(msg, "error");
        return;
      }
      setPassword("");
      await syncNow({ silent: false });
    } catch (err) {
      setAuthError((err && err.message) || "Sign in failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleMagicLink = async (e) => {
    e.preventDefault();
    setBusy(true);
    setAuthError("");
    setAuthMessage("");
    try {
      const res = await signInWithOtp(email.trim());
      if (res && res.error) {
        const msg = res.error.message || "Could not send magic link.";
        setAuthError(msg);
        notify(msg, "error");
        return;
      }
      setAuthMessage("Magic link sent to " + email.trim() + ". Check your inbox.");
      notify("Magic link sent", "success");
    } catch (err) {
      setAuthError((err && err.message) || "Could not send magic link.");
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    try {
      await signOut();
      setAuthMessage("");
      setAuthError("");
      notify("Signed out");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveOverride = (e) => {
    e.preventDefault();
    const res = saveSupabaseConfig({ url: customUrl, anonKey: customKey });
    if (!res.ok) {
      setAuthError(res.error);
      notify(res.error, "error");
      return;
    }
    setConfig(res.config);
    setAuthError("");
    setShowOverride(false);
    notify("Supabase endpoint updated", "success");
    syncNow({ silent: true });
  };

  const handleResetOverride = () => {
    const next = clearSupabaseConfig();
    setConfig(next);
    setCustomUrl(next.url);
    setCustomKey(next.anonKey);
    setShowOverride(false);
    notify("Reset to default Papayai project", "success");
    syncNow({ silent: true });
  };

  return (
    <Card>
      <div className="form-stack">
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "var(--s1)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "var(--s1)" }}>
            {online ? (
              <Cloud size={20} color="var(--accent)" aria-hidden="true" />
            ) : (
              <CloudOff size={20} color="var(--warning)" aria-hidden="true" />
            )}
            <div>
              <strong>Supabase Project: {config.projectRef || "custom"}</strong>
              <div className="app-kpi-hint" style={{ marginTop: 2 }}>
                {config.url} ({config.source})
              </div>
            </div>
          </div>

          <span
            className={
              "cloud-status-pill" + (!online || !user ? " cloud-status-pill--warn" : "")
            }
            role="status"
          >
            <ShieldCheck size={14} aria-hidden="true" />
            {!online
              ? "Offline (Outbox active)"
              : user
                ? "Connected"
                : "Sign in required"}
          </span>
        </div>

        <div className="form-stats" aria-label="Sync status">
          <div className="form-stat">
            <span className="form-stat__value">{pendingCount}</span>
            <span className="form-stat__label">Pending outbox items</span>
          </div>
          <div className="form-stat">
            <span className="form-stat__value" style={{ fontSize: "0.9375rem" }}>
              {formatSyncTime(lastSyncedAt)}
            </span>
            <span className="form-stat__label">Last sync</span>
          </div>
          <div className="form-stat">
            <span className="form-stat__value" style={{ fontSize: "0.9375rem" }}>
              {user ? user.email : "Local only"}
            </span>
            <span className="form-stat__label">Session</span>
          </div>
        </div>

        {syncError ? (
          <p className="form-error" role="alert">
            {syncError}
          </p>
        ) : null}

        {deadLetters.length > 0 ? (
          <div className="form-error" role="alert" style={{ whiteSpace: "normal" }}>
            <strong>
              {deadLetters.length} sync item{deadLetters.length > 1 ? "s" : ""} permanently failing
            </strong>
            <div style={{ marginTop: 6 }}>
              These changes never reached the server. Retry them or discard them.
            </div>
            <ul style={{ margin: "8px 0 0", paddingLeft: 18 }}>
              {deadLetters.map((item) => (
                <li key={item.key} style={{ marginBottom: 8 }}>
                  <code>
                    {item.collection}/{String(item.id).slice(0, 8)}
                  </code>{" "}
                  ({item.op}, {item.attempts} failed attempts)
                  <Button
                    size="small"
                    variant="outlined"
                    style={{ marginLeft: 8, minWidth: 0, padding: "0 8px" }}
                    onClick={() => {
                      retryDeadLetter(item.key);
                      refreshDeadLetters();
                    }}
                  >
                    Retry
                  </Button>
                  <Button
                    size="small"
                    color="error"
                    variant="outlined"
                    style={{ marginLeft: 4, minWidth: 0, padding: "0 8px" }}
                    onClick={() => {
                      discardDeadLetter(item.key);
                      refreshDeadLetters();
                    }}
                  >
                    Discard
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="form-actions-bar">
          <Button
            variant="contained"
            startIcon={<RefreshCw size={16} aria-hidden="true" />}
            disabled={syncing || !online || !user}
            onClick={() => syncNow({ silent: false })}
          >
            {syncing ? "Syncing..." : "Sync with Supabase now"}
          </Button>
          {user ? (
            <Button
              variant="outlined"
              startIcon={<LogOut size={16} aria-hidden="true" />}
              disabled={busy}
              onClick={handleSignOut}
            >
              Sign out
            </Button>
          ) : null}
          <Button
            variant="text"
            onClick={() => setShowOverride((prev) => !prev)}
          >
            {showOverride ? "Hide endpoint config" : "Configure endpoint"}
          </Button>
        </div>

        {!user ? (
          <div className="app-card app-card--flat">
            <form
              onSubmit={authMode === "password" ? handlePasswordSignIn : handleMagicLink}
              className="form-stack"
            >
              <div className="form-actions-bar">
                <Button
                  type="button"
                  size="small"
                  variant={authMode === "password" ? "contained" : "outlined"}
                  onClick={() => setAuthMode("password")}
                >
                  Email + Password
                </Button>
                <Button
                  type="button"
                  size="small"
                  variant={authMode === "otp" ? "contained" : "outlined"}
                  startIcon={<Mail size={15} aria-hidden="true" />}
                  onClick={() => setAuthMode("otp")}
                >
                  Magic Link
                </Button>
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="cloud-email">
                  Email
                </label>
                <input
                  id="cloud-email"
                  className="form-input"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              {authMode === "password" ? (
                <div className="form-field">
                  <label className="form-label" htmlFor="cloud-password">
                    Password
                  </label>
                  <input
                    id="cloud-password"
                    className="form-input"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
              ) : null}

              {authError ? (
                <p role="alert" className="form-error">
                  {authError}
                </p>
              ) : null}
              {authMessage ? (
                <p role="status" style={{ margin: 0, color: "var(--accent-cyan)", fontSize: "0.875rem" }}>
                  {authMessage}
                </p>
              ) : null}

              <div className="form-actions-bar">
                <Button type="submit" variant="contained" disabled={busy}>
                  {busy
                    ? "Working..."
                    : authMode === "password"
                      ? "Sign in"
                      : "Send magic link"}
                </Button>
              </div>
            </form>
          </div>
        ) : null}

        {showOverride ? (
          <form onSubmit={handleSaveOverride} className="app-card app-card--flat form-stack">
            <div className="app-label">Custom Supabase override (public publishable key only)</div>
            <div className="form-field">
              <label className="form-label" htmlFor="cloud-url">
                Supabase URL
              </label>
              <input
                id="cloud-url"
                className="form-input"
                type="url"
                value={customUrl}
                onChange={(e) => setCustomUrl(e.target.value)}
                required
              />
            </div>
            <div className="form-field">
              <label className="form-label" htmlFor="cloud-key">
                Publishable key
              </label>
              <input
                id="cloud-key"
                className="form-input"
                type="text"
                value={customKey}
                onChange={(e) => setCustomKey(e.target.value)}
                required
              />
            </div>
            <div className="form-actions-bar">
              <Button type="submit" variant="contained">
                Save config
              </Button>
              {config.source === "local" ? (
                <Button type="button" variant="outlined" onClick={handleResetOverride}>
                  Reset to default
                </Button>
              ) : null}
            </div>
          </form>
        ) : null}
      </div>
    </Card>
  );
}
