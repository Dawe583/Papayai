/* AI scanner panel v nastaveni - konfigurace OpenRouter klice pro vytezovani
   uctenek. Klic se uklada LOKALNE do tohoto prohlizece (browser-direct scan),
   takze funguje i v guest rezimu bez prihlaseni a nezavisi na deployi edge
   funkce. Klic je uzivateluv vlastni - bezpecnostni model stejny jako klientsky API
   token na zarizeni. Drivejsi vault varianta (server-side) zustava v
   src/data/aiScanner.js jako backend pro pripadny budouci edge deploy,
   ale UI ji nemixi - jedna cesta, jedna mentalni model. */
import { useCallback, useEffect, useState } from "react";
import { ScanLine, Trash2 } from "lucide-react";
import Button from "./ui/Button";
import TextField from "./ui/TextField";
import { readLocalAiKey, writeLocalAiKey, clearLocalAiKey } from "../data/receiptScan";
export default function AiScannerPanel({ online, notify }) {
  const [configured, setConfigured] = useState(null);
  const [keyInput, setKeyInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const say = typeof notify === "function" ? notify : () => {};

  const reload = useCallback(() => {
    setConfigured(Boolean(readLocalAiKey()));
    setError("");
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const saveKey = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      writeLocalAiKey(keyInput);
      setConfigured(true);
      setKeyInput("");
      say("AI scanner key saved on this device.", "success");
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
      clearLocalAiKey();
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
        Photograph a receipt or a supplier invoice in Cash and AI pre-fills the expense for you. Uses a free vision
        model via OpenRouter - create a key at{" "}
        <a href="https://openrouter.ai/keys" target="_blank" rel="noreferrer">
          openrouter.ai/keys
        </a>
        , it costs nothing for the free tier. The key is stored only in this browser and works
        even without signing in.
      </p>
      {configured === true && (
        <p className="app-kpi-hint" role="status">
          <ScanLine size={14} aria-hidden="true" style={{ verticalAlign: "-2px" }} /> AI scanning
          is configured and ready in Cash.
        </p>
      )}
      {online === false && (
        <p className="app-kpi-hint" role="note">
          You are offline - the key can be configured now, scanning itself needs a connection.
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
