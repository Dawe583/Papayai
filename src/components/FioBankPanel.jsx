/* D110 B1 - panel pro Fio banka sync v nastaveni. Token se zapisuje
   write-only do server vaultu pres fio_configure; zpet se nikdy nezobrazi
   (cteme jen existenci pres fio_config_status). Remove RPC v backendu
   neexistuje - misto smazani nabizime jen prepsani novym tokenem. */
import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Landmark } from "lucide-react";
import { getSupabaseAsync } from "../data/client";
import { fioStatus, fioConfigure, fioImportNow, fioRemove } from "../data/fio";
import { useStore } from "../data/store";
import StatementModal from "./StatementModal";

export default function FioBankPanel({ userId, online, notify }) {
  /* Vlna 32 R5#13: pohyby pro bankovni vypis cteme ze store - modal je
     read-only rezie nad importovanymi platbami, zadny dalsi API call. */
  const { data } = useStore();
  const [statementOpen, setStatementOpen] = useState(false);
  const [configured, setConfigured] = useState(null);
  const [tokenInput, setTokenInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [importBusy, setImportBusy] = useState(false);
  const [error, setError] = useState("");
  const [unauthorized, setUnauthorized] = useState(false);
  const say = typeof notify === "function" ? notify : () => {};

  const reload = useCallback(async () => {
    const sb = userId && online !== false ? await getSupabaseAsync() : null;
    if (!sb) return;
    try {
      const status = await fioStatus(sb);
      setConfigured(Boolean(status && status.FIO_TOKEN));
      setUnauthorized(false);
      setError("");
    } catch (err) {
      if (err && err.code === "unauthorized") {
        /* Ne-vlastnik workspace - konfigurovat muze jen owner. */
        setUnauthorized(true);
        setConfigured(null);
      }
      /* offline nebo migrace nenasazena - status proste zustane neznamy */
    }
  }, [userId, online]);

  useEffect(() => {
    reload();
  }, [reload]);

  if (!userId) {
    return (
      <div className="form-stack" data-testid="fio-bank-panel">
        <p className="app-kpi-hint">
          Without signing in you can still import bank payments manually: export CSV in your Fio
          internet banking and drop it into <strong>Cash → CSV import</strong> - the importer reads
          the Fio format including Czech encoding and matches variable symbols to invoices.
          Automatic sync needs sign-in: payments are imported by the server, never by this browser.
        </p>
      </div>
    );
  }

  if (online === false) {
    return (
      <div className="form-stack" data-testid="fio-bank-panel">
        <p className="app-kpi-hint" role="note">
          You are offline. Fio bank sync can only be configured while connected.
        </p>
      </div>
    );
  }

  if (unauthorized) {
    return (
      <div className="form-stack" data-testid="fio-bank-panel">
        <p className="app-kpi-hint" role="note">
          Only the workspace owner can configure Fio bank sync.
        </p>
      </div>
    );
  }

  const saveToken = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const status = await fioConfigure(await getSupabaseAsync(), tokenInput);
      setConfigured(Boolean(status && status.FIO_TOKEN));
      /* Write-only: input se po ulozeni vycisti, token se nikdy nezobrazuje. */
      setTokenInput("");
      say("Fio token saved to the server vault.", "success");
    } catch (err) {
      setError((err && err.message) || "Saving the token failed.");
    } finally {
      setBusy(false);
    }
  };

  const importNow = async () => {
    if (importBusy) return;
    setImportBusy(true);
    setError("");
    try {
      await fioImportNow(await getSupabaseAsync());
      say(
        "Import started on the server - new payments appear in Cash after the next sync.",
        "success"
      );
    } catch (err) {
      setError((err && err.message) || "Starting the import failed.");
    } finally {
      setImportBusy(false);
    }
  };

  const removeToken = async () => {
    if (busy) return;
    if (!window.confirm("Remove the Fio token? Scheduled imports stop and imported payments stay.")) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      const status = await fioRemove(await getSupabaseAsync());
      setConfigured(Boolean(status && status.FIO_TOKEN));
      say("Fio token removed. Scheduled imports are stopped.", "success");
    } catch (err) {
      setError((err && err.message) || "Removing the token failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="form-stack" data-testid="fio-bank-panel">
      <p className="app-kpi-hint">
        <Landmark size={14} aria-hidden="true" className="tp-icon" />
        The server imports account movements from the last 3 days and matches them to invoices by
        variable symbol. The token lives only in the encrypted server vault - it is never shown
        back here.
      </p>

      <div className="form-stats" aria-label="Fio connection status">
        <div className="form-stat">
          <span className="form-stat__label">Token</span>
          <span
            className={"form-stat__value" + (configured ? " kpi-success" : "")}
          >
            {configured === null ? "Unknown" : configured ? "Configured" : "Not configured"}
          </span>
        </div>
      </div>

      <div className="record-form">
        <label htmlFor="fio-token-input" className="form-stat__label">
          {configured ? "Replace token" : "Fio API token"}
        </label>
        <input
          id="fio-token-input"
          type="password"
          autoComplete="off"
          placeholder="Paste read-only token from Fio internet banking"
          value={tokenInput}
          onChange={(event) => setTokenInput(event.target.value)}
          className="field-full"
        />
        <div className="tp-row">
          <button
            type="button"
            className="record-action"
            disabled={busy || !tokenInput.trim()}
            onClick={saveToken}
          >
            {busy ? "Saving..." : "Save token"}
          </button>
          <button
            type="button"
            className="record-action"
            disabled={importBusy || configured !== true}
            onClick={importNow}
          >
            <RefreshCw size={13} aria-hidden="true" />
            {importBusy ? "Starting..." : "Import now"}
          </button>
          <button
            type="button"
            className="record-action"
            onClick={() => setStatementOpen(true)}
          >
            View statement
          </button>
          {configured === true ? (
            <button
              type="button"
              className="record-action"
              disabled={busy}
              onClick={removeToken}
            >
              Remove token
            </button>
          ) : null}
        </div>
      </div>

      {error ? (
        <span className="field-error" role="alert">
          {error}
        </span>
      ) : null}
      {statementOpen ? (
        <StatementModal
          payments={data && data.payments}
          invoices={data && data.invoices}
          onClose={() => setStatementOpen(false)}
        />
      ) : null}
    </div>
  );
}
