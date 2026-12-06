/* AI scanner panel v nastaveni - konfigurace vision API klice pro vytezovani
   uctenek. Mirror FioBankPanel: write-only input, zpet cteme jen existenci.
   Klic nikdy neopusti server vault; browser ho po ulozeni zahodi. */
import { useCallback, useEffect, useState } from "react";
import { ScanLine, Trash2 } from "lucide-react";
import Button from "./ui/Button";
import TextField from "./ui/TextField";
import { getSupabase } from "../data/client";
import { aiScannerStatus, aiScannerConfigure, aiScannerRemove } from "../data/aiScanner";

export default function AiScannerPanel({ userId, online, notify }) {
  const [configured, setConfigured] = useState(null);
  const [keyInput, setKeyInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [unauthorized, setUnauthorized] = useState(false);
  const say = typeof notify === "function" ? notify : () => {};

  const reload = useCallback(async () => {
    const sb = userId && online !== false ? getSupabase() : null;
    if (!sb) return;
    try {
      const status = await aiScannerStatus(sb);
      setConfigured(Boolean(status && status.AI_API_KEY));
      setUnauthorized(false);
      setError("");
    } catch (err) {
      if (err && err.code === "unauthorized") {
        setUnauthorized(true);
        setConfigured(null);
      }
      /* Migrace nenasazena nebo offline - status zustane neznamy. */
    }
  }, [userId, online]);

  useEffect(() => {
    reload();
  }, [reload]);

  if (!userId) {
    return (
      <div className="form-stack" data-testid="ai-scanner-panel">
        <p className="app-kpi-hint">
          Sign in to scan receipts with AI. The photo is analyzed by the server, your key never
          leaves the vault.
        </p>
      </div>
    );
  }

  if (online === false) {
    return (
      <div className="form-stack" data-testid="ai-scanner-panel">
        <p className="app-kpi-hint" role="note">
          You are offline. AI scanning can only be configured while connected.
        </p>
      </div>
    );
  }

  if (unauthorized) {
    return (
      <div className="form-stack" data-testid="ai-scanner-panel">
        <p className="app-kpi-hint" role="note">
          Only the workspace owner can configure AI receipt scanning.
        </p>
      </div>
    );
  }

  const saveKey = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const status = await aiScannerConfigure(getSupabase(), { AI_API_KEY: keyInput });
      setConfigured(Boolean(status && status.AI_API_KEY));
      setKeyInput("");
      say("AI scanner key saved to the server vault.", "success");
    } catch (err) {
      setError((err && err.message) || "Saving the key failed.");
    } finally {
      setBusy(false);
    }
  };

  const removeKey = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await aiScannerRemove(getSupabase());
      setConfigured(false);
      say("AI scanner key removed.", "success");
    } catch (err) {
      setError((err && err.message) || "Removing the key failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="form-stack" data-testid="ai-scanner-panel">
      <p className="app-kpi-hint">
        Photograph a receipt in Cash and AI pre-fills the expense for you. Uses a free vision
        model via OpenRouter - create a key at{" "}
        <a href="https://openrouter.ai/keys" target="_blank" rel="noreferrer">
          openrouter.ai/keys
        </a>
        , it costs nothing for the free tier.
      </p>
      {configured === true && (
        <p className="app-kpi-hint" role="status">
          <ScanLine size={14} aria-hidden="true" style={{ verticalAlign: "-2px" }} /> AI scanning
          is configured and ready in Cash.
        </p>
      )}
      <TextField
        label={configured ? "Replace API key" : "OpenRouter API key"}
        type="password"
        value={keyInput}
        onChange={(e) => setKeyInput(e.target.value)}
        placeholder="sk-or-..."
        autoComplete="off"
      />
      {error && (
        <p className="app-form-error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        <Button
          variant="contained"
          size="small"
          disabled={busy || !keyInput.trim()}
          onClick={saveKey}
        >
          {busy ? "Saving…" : configured ? "Replace key" : "Save key"}
        </Button>
        {configured === true && (
          <Button
            variant="outlined"
            size="small"
            startIcon={<Trash2 size={15} aria-hidden="true" />}
            disabled={busy}
            onClick={removeKey}
          >
            Remove
          </Button>
        )}
      </div>
    </div>
  );
}
