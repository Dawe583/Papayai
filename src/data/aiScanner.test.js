/* aiScanner: write-only vault RPC wrappery pro vision API klic.
 *
 * PROC. Klic se uklada vyhradne do serveroveho vaultu pres RPC a klient
 * cte jen boolean status existence. Regrese v mapovani chyb (42501 owner gate,
 * invalid key, vypadek site) nebo lokalni validaci prazdneho klice by
 * rozbily nastaveni scanneru v Settings.
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
  AiScannerError,
  aiScannerStatus,
  aiScannerConfigure,
  aiScannerRemove,
} from "./aiScanner.js";

function mockClient(handler) {
  const calls = [];
  return {
    calls,
    async rpc(name, params) {
      calls.push({ name, params });
      return handler(name, params);
    },
  };
}

function rpcError(message, extra = {}) {
  return { data: null, error: { message, ...extra } };
}

test("aiScannerStatus: vraci objekt existence secretu pri uspechu", async () => {
  const client = mockClient(() => ({
    data: { AI_API_KEY: true, AI_BASE_URL: false, AI_MODEL: true },
    error: null,
  }));
  const status = await aiScannerStatus(client);
  assert.deepEqual(status, { AI_API_KEY: true, AI_BASE_URL: false, AI_MODEL: true });
  assert.deepEqual(client.calls, [{ name: "ai_scanner_config_status", params: undefined }]);
});

test("aiScannerStatus: null nebo neobjektova data normalizuje na prazdny objekt", async () => {
  const clientNull = mockClient(() => ({ data: null, error: null }));
  assert.deepEqual(await aiScannerStatus(clientNull), {});

  const clientPrimitive = mockClient(() => ({ data: "ok", error: null }));
  assert.deepEqual(await aiScannerStatus(clientPrimitive), {});
});

test("aiScannerStatus: chybejici nebo neplatny klient haze network AiScannerError", async () => {
  await assert.rejects(
    () => aiScannerStatus(null),
    (err) => err instanceof AiScannerError && err.code === "network"
  );
  await assert.rejects(
    () => aiScannerStatus({}),
    (err) => err instanceof AiScannerError && err.code === "network"
  );
});

test("aiScannerStatus: vyhozena vyjimka pri rpc se mapuje na network", async () => {
  const client = {
    async rpc() {
      throw new TypeError("Failed to fetch");
    },
  };
  await assert.rejects(
    () => aiScannerStatus(client),
    (err) => err instanceof AiScannerError && err.code === "network"
  );
});

test("aiScannerStatus: RPC error 42501 a owner gate se mapuji na unauthorized", async () => {
  const byCode = mockClient(() => rpcError("permission denied", { code: "42501" }));
  await assert.rejects(
    () => aiScannerStatus(byCode),
    (err) => err instanceof AiScannerError && err.code === "unauthorized"
  );

  const byMsg = mockClient(() => rpcError("Workspace owner required for this action"));
  await assert.rejects(
    () => aiScannerStatus(byMsg),
    (err) => err instanceof AiScannerError && err.code === "unauthorized"
  );
});

test("aiScannerConfigure: prazdny, mezerovy nebo necitelny klic odmitne lokalne bez RPC", async () => {
  for (const bad of [undefined, null, {}, { AI_API_KEY: "" }, { AI_API_KEY: "   \t\n " }, { AI_API_KEY: 123 }]) {
    const client = mockClient(() => ({ data: { AI_API_KEY: true }, error: null }));
    await assert.rejects(
      () => aiScannerConfigure(client, bad),
      (err) => err instanceof AiScannerError && err.code === "invalid-key"
    );
    assert.equal(client.calls.length, 0);
  }
});

test("aiScannerConfigure: validni klic a volitelna pole posila pres ai_scanner_configure", async () => {
  const client = mockClient(() => ({
    data: { AI_API_KEY: true, AI_BASE_URL: true, AI_MODEL: true },
    error: null,
  }));
  const payload = {
    AI_API_KEY: "sk-or-v1-secret",
    AI_BASE_URL: "https://openrouter.ai/api/v1",
    AI_MODEL: "gpt-4o-mini",
  };
  const res = await aiScannerConfigure(client, payload);
  assert.deepEqual(res, { AI_API_KEY: true, AI_BASE_URL: true, AI_MODEL: true });
  assert.deepEqual(client.calls, [{ name: "ai_scanner_configure", params: { values: payload } }]);
});

test("aiScannerConfigure: chybejici klient haze network AiScannerError", async () => {
  await assert.rejects(
    () => aiScannerConfigure(null, { AI_API_KEY: "sk-valid" }),
    (err) => err instanceof AiScannerError && err.code === "network"
  );
});

test("aiScannerConfigure: serverova chyba invalid / timeout / unknown se spravne klasifikuje", async () => {
  const invalidClient = mockClient(() => rpcError("Invalid API key format"));
  await assert.rejects(
    () => aiScannerConfigure(invalidClient, { AI_API_KEY: "bad-key" }),
    (err) => err instanceof AiScannerError && err.code === "invalid-key" && err.message.includes("Invalid")
  );

  const timeoutClient = mockClient(() => rpcError("Upstream request timeout"));
  await assert.rejects(
    () => aiScannerConfigure(timeoutClient, { AI_API_KEY: "sk-valid" }),
    (err) => err instanceof AiScannerError && err.code === "network"
  );

  const unknownClient = mockClient(() => rpcError("Vault write failed"));
  await assert.rejects(
    () => aiScannerConfigure(unknownClient, { AI_API_KEY: "sk-valid" }),
    (err) => err instanceof AiScannerError && err.code === "unknown" && err.message === "Vault write failed"
  );

  const emptyErrClient = mockClient(() => ({ data: null, error: {} }));
  await assert.rejects(
    () => aiScannerConfigure(emptyErrClient, { AI_API_KEY: "sk-valid" }),
    (err) => err instanceof AiScannerError && err.code === "unknown" && err.message === "AI scanner request failed."
  );
});

test("aiScannerRemove: vola ai_scanner_remove a vraci vysledek", async () => {
  const client = mockClient(() => ({
    data: { AI_API_KEY: false, AI_BASE_URL: false, AI_MODEL: false },
    error: null,
  }));
  const res = await aiScannerRemove(client);
  assert.deepEqual(res, { AI_API_KEY: false, AI_BASE_URL: false, AI_MODEL: false });
  assert.deepEqual(client.calls, [{ name: "ai_scanner_remove", params: undefined }]);
});

test("aiScannerRemove: chybejici klient a unauthorized RPC error", async () => {
  await assert.rejects(
    () => aiScannerRemove(undefined),
    (err) => err instanceof AiScannerError && err.code === "network"
  );

  const client = mockClient(() => rpcError("workspace owner required", { code: "42501" }));
  await assert.rejects(
    () => aiScannerRemove(client),
    (err) => err instanceof AiScannerError && err.code === "unauthorized"
  );
});
