// OPS09: legacy cesta je vypnuta bez aktivační proměnné či náhradního modelu.
// Jde pouze o zdroj; stav dříve nasazené Edge Function se tím neověřuje.
Deno.serve(() => new Response(JSON.stringify({
  disabled: true,
  code: "LEGACY_HUNT_DISABLED",
}), {
  status: 410,
  headers: { "Content-Type": "application/json; charset=utf-8" },
}));
