import test from "node:test";
import assert from "node:assert/strict";
import { fioStatus, fioConfigure, fioImportNow, fioRemove, FioError } from "./fio.js";

/* Mock supabase klienta - rpc(name, params) se chova podle testovaci
   scenarizovane mapy. Zadny network. */
function mockClient(handler) {
  const calls = [];
  return {
    calls,
    rpc(name, params) {
      calls.push([name, params]);
      return Promise.resolve(handler(name, params));
    },
  };
}

function rpcError(message, extra = {}) {
  return { data: null, error: { message, ...extra } };
}

test("fioStatus vraci existenci secretu, nikdy hodnotu", async () => {
  const client = mockClient(() => ({ data: { FIO_TOKEN: true }, error: null }));
  const status = await fioStatus(client);
  assert.deepEqual(status, { FIO_TOKEN: true });
  assert.deepEqual(client.calls, [["fio_config_status", undefined]]);
});

test("fioStatus bez klienta haze network FioError", async () => {
  await assert.rejects(
    () => fioStatus(null),
    (err) => err instanceof FioError && err.code === "network"
  );
});

test("fioStatus mapuje owner gate na unauthorized", async () => {
  const client = mockClient(() => rpcError("Workspace owner required.", { code: "42501" }));
  await assert.rejects(
    () => fioStatus(client),
    (err) => {
      assert.equal(err.code, "unauthorized");
      assert.match(err.message, /owner/i);
      return true;
    }
  );
});

test("fioConfigure posila token jako write-only jsonb objekt", async () => {
  const client = mockClient((name, params) => {
    assert.equal(name, "fio_configure");
    assert.deepEqual(params, { values: { FIO_TOKEN: "abc123" } });
    return { data: { FIO_TOKEN: true }, error: null };
  });
  const status = await fioConfigure(client, "abc123");
  assert.equal(status.FIO_TOKEN, true);
});

test("fioConfigure trimuje token a prazdny odmisti lokalne", async () => {
  const client = mockClient(() => ({ data: { FIO_TOKEN: true }, error: null }));
  const out = await fioConfigure(client, "  abc123  ");
  assert.equal(out.FIO_TOKEN, true);
  assert.deepEqual(client.calls[0][1], { values: { FIO_TOKEN: "abc123" } });
  await assert.rejects(
    () => fioConfigure(client, "   "),
    (err) => err instanceof FioError && err.code === "invalid-token"
  );
  // prazdny token se na server vubec neposle
  assert.equal(client.calls.length, 1);
});

test("fioConfigure mapuje invalid token chybu serveru", async () => {
  const client = mockClient(() => rpcError("Invalid token format."));
  await assert.rejects(
    () => fioConfigure(client, "x".repeat(20)),
    (err) => err.code === "invalid-token"
  );
});

test("fioImportNow vraci request_id bigint", async () => {
  const client = mockClient(() => ({ data: 421337, error: null }));
  const id = await fioImportNow(client);
  assert.equal(id, 421337);
  assert.deepEqual(client.calls, [["fio_import_now", undefined]]);
});

test("fioImportNow bez nastaveneho tokenu hlasi not-configured", async () => {
  const client = mockClient(() => rpcError("Fio token is not configured."));
  await assert.rejects(
    () => fioImportNow(client),
    (err) => err.code === "not-configured"
  );
});

test("fioImportNow owner gate je unauthorized", async () => {
  const client = mockClient(() => rpcError("Workspace owner required.", { code: "42501" }));
  await assert.rejects(
    () => fioImportNow(client),
    (err) => err.code === "unauthorized"
  );
});

test("vyhozene vyjimky (offline fetch) se normalizuji na network", async () => {
  const client = {
    rpc() {
      throw new TypeError("fetch failed");
    },
  };
  await assert.rejects(
    () => fioImportNow(client),
    (err) => err instanceof FioError && err.code === "network"
  );
  const client2 = {
    rpc() {
      return Promise.resolve(rpcError("Failed to fetch"));
    },
  };
  await assert.rejects(
    () => fioStatus(client2),
    (err) => err.code === "network"
  );
});

test("neznama chyba zustane srozumitelna a code je unknown", async () => {
  const client = mockClient(() => rpcError("Something odd happened"));
  await assert.rejects(
    () => fioImportNow(client),
    (err) => err.code === "unknown" && /Something odd/.test(err.message)
  );
});

test("fioRemove vola serverove smazani a vraci novy status", async () => {
  const client = mockClient(() => ({ data: { FIO_TOKEN: false }, error: null }));
  const status = await fioRemove(client);
  assert.deepEqual(status, { FIO_TOKEN: false });
  assert.deepEqual(client.calls, [["fio_remove", undefined]]);
});

test("fioRemove mapuje owner gate na unauthorized", async () => {
  const client = mockClient(() => rpcError("Workspace owner required.", { code: "42501" }));
  await assert.rejects(
    () => fioRemove(client),
    (err) => err instanceof FioError && err.code === "unauthorized"
  );
});
