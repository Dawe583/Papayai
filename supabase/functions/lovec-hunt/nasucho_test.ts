// Native Deno test: zadna prava pro sit, env, disk ani podproces.
let handler: ((request: Request) => Response | Promise<Response>) | undefined;
const serve = Deno.serve;
const get = Deno.env.get;
const fetchOriginal = globalThis.fetch;
let environmentReads = 0;
let networkCalls = 0;
Object.defineProperty(Deno, "serve", { value: (callback: typeof handler) => { handler = callback; } });
Object.defineProperty(Deno.env, "get", { value: () => { environmentReads++; throw new Error("ENV_FORBIDDEN"); } });
globalThis.fetch = () => { networkCalls++; throw new Error("NETWORK_FORBIDDEN"); };
try {
  await import("./index.ts");
} finally {
  Object.defineProperty(Deno, "serve", { value: serve });
  Object.defineProperty(Deno.env, "get", { value: get });
  globalThis.fetch = fetchOriginal;
}
function equal(actual: unknown, expected: unknown): void {
  if (actual !== expected) throw new Error(`Expected ${String(expected)}, got ${String(actual)}`);
}
Deno.test("import reads no credentials and opens no network", () => {
  equal(typeof handler, "function");
  equal(environmentReads, 0);
  equal(networkCalls, 0);
});
for (const method of ["GET", "POST", "OPTIONS", "DELETE"]) {
  Deno.test(`legacy handler disabled for ${method}, even with credentials`, async () => {
    environmentReads = 0;
    networkCalls = 0;
    // Even fake populated credentials must not activate the handler.
    Object.defineProperty(Deno.env, "get", { value: () => { environmentReads++; return "fake-credential-or-paid-model-override"; } });
    globalThis.fetch = () => { networkCalls++; throw new Error("NETWORK_FORBIDDEN"); };
    try {
      if (!handler) throw new Error("No HTTP handler registered");
      const request = new Request("https://example.invalid/functions/v1/lovec-hunt", {
        method,
        headers: { authorization: "Bearer fake-key" },
        ...(method === "POST" ? { body: '{"model":"paid","enabled":true}' } : {}),
      });
      Object.defineProperty(request, "json", { value: () => { throw new Error("BODY_FORBIDDEN"); } });
      const response = await handler(request);
      equal(response.status, 410);
      equal(response.headers.get("content-type"), "application/json; charset=utf-8");
      const body = await response.json();
      equal(body.disabled, true);
      equal(body.code, "LEGACY_HUNT_DISABLED");
      equal(body.navrh, undefined);
      equal(body.opener, undefined);
      equal(environmentReads, 0);
      equal(networkCalls, 0);
    } finally {
      Object.defineProperty(Deno.env, "get", { value: get });
      globalThis.fetch = fetchOriginal;
    }
  });
}
