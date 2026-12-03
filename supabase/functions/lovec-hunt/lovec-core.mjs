/* OPS09 - kontrakt legacy vypnute cesty. Pure, runtime-agnostic.
   Endpoint je zamerny 410 stub: klienti (stare buildy appky) dostanou
   strojove citelny kod, na ktery se da reagovat. */

export function legacyDisabledPayload() {
  return { disabled: true, code: "LEGACY_HUNT_DISABLED" };
}

export function legacyDisabledResponse() {
  return new Response(JSON.stringify(legacyDisabledPayload()), {
    status: 410,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}
