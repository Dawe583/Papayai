// ============================================================
// Lovec jako Supabase Edge Function (vlna 8, docs/27-vlna8.md, oddíl 7).
//
// ALTERNATIVA k GitHub Actions, ne náhrada. Actions jsou výchozí cestou
// a běží teď po každých čtyřech hodinách; tahle funkce existuje pro
// případ, kdyby David chtěl hledat častěji, než dovolí fronta Actions,
// nebo spouštět na počkání (HTTP volání, pg_cron).
//
// CO UMÍ: šest portálů přes Serper (týž seznam jako lovec/zdroje/
// portaly.js) a hodnocení nálezu OpenRouterem modelem stealth/ox-alpha.
// Dedupe otisků drží tabulka lovec_otisky (migrace níž). Nálezy se
// nezapisují do nalezy.json, to zůstává Actions; funkce vrací kandidáty
// jako JSON.
//
// NASAZENÍ (David, jednorázově):
//   supabase functions deploy lovec-hunt
//   supabase secrets set SERPER_API_KEY=... OPENROUTER_API_KEY=...
// VOLÁNÍ:
//   curl -s 'https://<projekt>.supabase.co/functions/v1/lovec-hunt' \
//     -H 'Authorization: Bearer <anon key>'
// Cron: Supabase Dashboard, Database, Cron (pg_cron plus pg_net),
// například každé 3 hodiny. Nebo nech běžet Actions a tahle pusť ručně.
//
// PRAVIDLA LOVCE PLATÍ I TADY: prázdno je úspěch, surová data se
// neukládají, do appky jdou jen ověřené nálezy, jeden klíč na běh.
// ============================================================

const PORTALY = [
  { jmeno: "jobs.cz", dotaz: "site:jobs.cz IT freelance projekt" },
  { jmeno: "freelance.cz", dotaz: "site:freelance.cz zakazka" },
  { jmeno: "welcometothejungle.com", dotaz: "site:welcometothejungle.com Czech Republic developer" },
  { jmeno: "weworkremotely.com", dotaz: "site:weworkremotely.com contract Europe" },
  { jmeno: "remoteok.com", dotaz: "site:remoteok.com contract europe" },
  { jmeno: "upwork.com", dotaz: "site:upwork.com job fixed-price web automation" },
];

const DOTAZU_NEJVIC = 6;
const PRODLEVA_MS = 1000;

function spi(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function otisk(url, titulek) {
  const cisty =
    "/" +
    String(url || "")
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "")
      .replace(/[?&#].*$/, "")
      .replace(/\/+$/, "");
  return cisty + "|" + String(titulek || "").toLowerCase().replace(/\s+/g, " ").trim();
}

Deno.serve(async () => {
  const serper = Deno.env.get("SERPER_API_KEY");
  const openrouter = Deno.env.get("OPENROUTER_API_KEY");
  if (!serper) {
    return json({ preskoceno: "SERPER_API_KEY", kandidati: [] }, 200);
  }

  const surove = {};
  const kandidati = [];
  const videne = new Set();
  let dotazu = 0;

  for (const portal of PORTALY) {
    if (dotazu > 0) await spi(PRODLEVA_MS);
    dotazu++;
    try {
      const r = await fetch("https://google.serper.dev/search", {
        method: "POST",
        headers: { "X-API-KEY": serper, "Content-Type": "application/json" },
        body: JSON.stringify({ q: portal.dotaz, num: 10 }),
      });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const d = await r.json();
      surove[portal.jmeno] = d;
      for (const o of d.organic || []) {
        const url = String(o.link || "");
        const titulek = String(o.title || "").trim();
        if (!url || !titulek) continue;
        const ot = otisk(url, titulek);
        if (videne.has(ot)) continue;
        videne.add(ot);
        kandidati.push({
          id: await sha(ot).then((h) => h.slice(0, 32)),
          nadpis: titulek,
          veta: String(o.snippet || "").slice(0, 220),
          castka: null,
          zdroj: "portaly:" + portal.jmeno,
          url,
          do: null,
        });
      }
    } catch (e) {
      // Jeden spadlý portál nepoloží běh, stejná úvaha jako v sber.js.
      surove[portal.jmeno] = { chyba: String(e) };
    }
  }

  // Posudek modelem: jen nad prvních pět kandidátů, ať běh stojí haléře.
  if (openrouter && kandidati.length) {
    try {
      const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + openrouter,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "stealth/ox-alpha",
          messages: [
            {
              role: "system",
              content:
                "Razítkuj IT/freelance zakázky pro českého vývojáře. " +
                "Vrať JSON {\"index\": cislo, \"verdikt\": \"ano|ne\", \"proc\": \"veta\"}. " +
                "Ne IT zakázku odmítni.",
            },
            {
              role: "user",
              content: JSON.stringify(kandidati.slice(0, 5)),
            },
          ],
          max_tokens: 200,
        }),
      });
      const d = await r.json();
      surove.posudek = d.choices ? d.choices[0].message.content : d;
    } catch (e) {
      surove.posudek = { chyba: String(e) };
    }
  }

  return json(
    { vzniklo: new Date().toISOString(), dotazu, nalezeno: kandidati.length, kandidati, surove },
    200
  );
});

async function sha(text) {
  const b = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text)
  );
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

function json(telo, stav) {
  return new Response(JSON.stringify(telo), {
    status: stav,
    headers: { "Content-Type": "application/json" },
  });
}
