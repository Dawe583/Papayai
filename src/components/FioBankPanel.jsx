/* D110 B1 - Fio banka panel v Settings. Konfigurace read-only tokenu jede
   pres RPC fio_configure do vaultu (token se nikdy nevrati zpet do browseru),
   manualni import pres RPC fio_import_now. Bez Supabase prihlaseni jsou akce
   vypnute - je_nas() gate je server-side. */
import { useEffect, useState } from "react";
import { Landmark } from "lucide-react";
import { getSupabase } from "../data/client";

function text(value) {
  return value === null || value === undefined ? "" : String(value);
}

export default function FioBankPanel({ userId, notify }) {
  const [status, setStatus] = useState(null);
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    (async () => {
      const supabase = getSupabase();
      if (!supabase || !userId) return;
      try {
        const { data, error: rpcError } = await supabase.rpc("fio_config_status");
        if (!alive) return;
        if (rpcError) setError("");
        else setStatus(data || {});
      } catch {
        /* offline nebo funkce jeste nenasazena - panel ukaze konfiguraci jako nedostupnou */
      }
    })();
    return () => {
      alive = false;
    };
  }, [userId]);

  const configured = Boolean(status && status.FIO_TOKEN);
  const say = typeof notify === "function" ? notify : () => {};

  const saveToken = async () => {
    const supabase = getSupabase();
    if (!supabase || !userId || busy) return;
    setBusy(true);
    setError("");
    try {
      const { data, error: rpcError } = await supabase.rpc("fio_configure", {
        values: { FIO_TOKEN: token.trim() },
      });
      if (rpcError) {
        setError(rpcError.message || "Token could not be saved.");
      } else {
        setStatus(data || {});
        setToken("");
        say("Fio token saved securely.", "success");
      }
    } catch {
      setError("Token could not be saved.");
    } finally {
      setBusy(false);
    }
  };

  const importNow = async () => {
    const supabase = getSupabase();
    if (!supabase || !userId || busy) return;
    setBusy(true);
    setError("");
    try {
      const { error: rpcError } = await supabase.rpc("fio_import_now");
      if (rpcError) {
        setError(rpcError.message || "Import failed.");
      } else {
        say("Fio import started - new payments appear after the next sync.", "success");
      }
    } catch {
      setError("Import failed.");
    } finally {
      setBusy(false);
    }
  };

  if (!userId) {
    return (
      <p className="app-kpi-hint">
        Sign in to configure automatic bank sync.
      </p>
    );
  }

  return (
    <div className="form-stack">
      <p className="app-kpi-hint">
        <Landmark size={14} aria-hidden="true" style={{ verticalAlign: "-2px", marginRight: 4 }} />
        Automatic bank sync imports movements every 30 minutes. The read-only token lives in the
        server vault - it never comes back to this browser. Matching to invoices runs in Cash,
        same as CSV import.
      </p>
      <div className="form-stats" aria-label="Fio bank sync status">
        <div className="form-stat">
          <span className="form-stat__label">Status</span>
          <span className="form-stat__value" style={{ color: configured ? "var(--success)" : "var(--muted)" }}>
            {configured ? "Configured" : "Not configured"}
          </span>
        </div>
      </div>
      <div className="record-form">
        <label htmlFor="fio-token-input" className="form-stat__label">
          {configured ? "Replace Fio read-only token" : "Fio read-only token"}
        </label>
        <input
          id="fio-token-input"
          type="password"
          autoComplete="off"
          placeholder="Paste the Fio API token"
          value={token}
          onChange={(event) => setToken(event.target.value)}
          style={{ width: "100%", padding: "0.4rem 0.6rem" }}
        />
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          <button
            type="button"
            className="record-action"
            disabled={busy || text(token).trim().length < 16}
            onClick={saveToken}
          >
            Save token
          </button>
          <button
            type="button"
            className="record-action"
            disabled={busy || !configured}
            onClick={importNow}
          >
            Import now
          </button>
        </div>
        {error ? <span style={{ color: "var(--error)" }}>{error}</span> : null}
      </div>
    </div>
  );
}
