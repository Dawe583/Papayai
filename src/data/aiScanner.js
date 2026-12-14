/* AI scanner vault RPC wrappery - stejny write-only princip jako ostatni vault RPC.
   OpenRouter/OpenAI-compatible klic zije vyhradne ve vaultu na serveru;
   klient ho jen zapise a nikdy zpet necte. Base URL a model jsou optional
   (default v edge fn), API key je povinny. */

export class AiScannerError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "AiScannerError";
    this.code = code;
  }
}

function normalizeRpcError(error) {
  const message = (error && error.message) || "AI scanner request failed.";
  const lower = message.toLowerCase();
  if ((error && error.code === "42501") || lower.includes("workspace owner required")) {
    return new AiScannerError("unauthorized", "Only the workspace owner can manage AI scanning.");
  }
  if (lower.includes("invalid")) {
    return new AiScannerError("invalid-key", message);
  }
  if (lower.includes("fetch") || lower.includes("network") || lower.includes("timeout")) {
    return new AiScannerError("network", "Network error - check your connection and try again.");
  }
  return new AiScannerError("unknown", message);
}

async function callRpc(client, name, params) {
  if (!client || typeof client.rpc !== "function") {
    throw new AiScannerError("network", "Supabase client is not available.");
  }
  let result;
  try {
    result = await client.rpc(name, params);
  } catch {
    throw new AiScannerError("network", "Network error - check your connection and try again.");
  }
  if (result && result.error) throw normalizeRpcError(result.error);
  return result ? result.data : null;
}

/* Stav: {AI_API_KEY: bool, AI_BASE_URL: bool, AI_MODEL: bool} - jen existence. */
export async function aiScannerStatus(client) {
  const data = await callRpc(client, "ai_scanner_config_status", undefined);
  return data && typeof data === "object" ? data : {};
}

/* Ulozeni konfigurace. values = {AI_API_KEY, AI_BASE_URL?, AI_MODEL?}.
   Prazdny optional = smazani secretu (fallback na default v edge fn). */
export async function aiScannerConfigure(client, values) {
  const key = typeof (values && values.AI_API_KEY) === "string" ? values.AI_API_KEY.trim() : "";
  if (!key) {
    throw new AiScannerError("invalid-key", "Enter the API key first.");
  }
  return callRpc(client, "ai_scanner_configure", { values });
}

/* Smazani cele konfigurace - scan pak hlasi not-configured. */
export async function aiScannerRemove(client) {
  return callRpc(client, "ai_scanner_remove", undefined);
}
