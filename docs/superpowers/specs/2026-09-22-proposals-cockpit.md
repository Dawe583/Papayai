# Spec: proposals-cockpit

## Objective

Předělat pouze Proposals na hustou pracovní plochu pro rozhodování nad nabídkami. První čtení odpoví, co udělat nyní. Druhé čtení ukáže hodnotu pipeline, stav rozhodnutí, ticho, follow-up a důvody ztrát. Každá akce zůstane vratná nebo potvrzená podle současných pravidel.

## Tech Stack

`preview/screens/19-nabidky.html`, `preview/moduly/40-obchod.js`, existující `Etalon.data` a `Etalon.kresby`, bez nové závislosti a bez změny Supabase schématu.

## Commands

- Build: `python3 preview/build.py`
- Obchodní průchod: `node preview/projdi.js`
- Vizuální kontrola: `node preview/check.js`, `node preview/stul.js`, `node preview/shoda.js --prisne`, `node preview/pretek.js`
- Browser: ověřit prázdný a zkušební stav na 402 a 1440 bodech

## Project Structure

- `preview/screens/19-nabidky.html`: trvalé sloty pro prioritu, pipeline board, detailní kontext a grafy.
- `preview/moduly/40-obchod.js`: řazení, render, stavové přechody, follow-up a zobrazované metriky.
- `preview/crm-console.css`: pouze layout a vzhled Proposals, bez druhého systému tokenů.
- `preview/projdi.js`: zkušební scénáře priority, filtru, follow-upu, rozhodnutí a keyboard flow.

## Code Style

Pipeline sloupec je projekce současného `nabidky[].stav`. Akce se neprovádí přepisem DOM, ale veřejnými funkcemi `posunNabidku`, `crmNastavFollowup`, `crmUkonciNabidku` a existujícím formulářem zakázky.

```js
var n = nabidka(id);
if (!n || n.stav !== 'odeslaná') return;
crmNastavFollowup(id, datum);
```

## Testing Strategy

Testy musí sledovat spotřebitelský výsledek: tichá nabídka je první ve frontě, filtr nemění data, follow-up mění viditelný termín, přijatá nabídka otevře předvyplněné založení zakázky a odmítnutí vyžaduje důvod. Browser ověří board, detail, klávesnici a dotyk.

## Boundaries

- Always: používat reálný stav, cenu, datum odeslání a existující klienta.
- Ask first: nový stav nabídky, nové pole v `nabidky[]`, automaticky poslaný follow-up nebo změna Supabase kontraktu.
- Never: fiktivní obchodní data, automatické uzavření nabídky, drag přímo do odmítnutí bez důvodu nebo export nabídky jako dokumentu.

## Success Criteria

- Proposals nabízí priority, pipeline, detail, follow-up a rozhodnutí v jedné ploše.
- Každý stav má čitelný text, hodnotu a akci bez spoléhání na barvu.
- Telefon a desktop ukazují stejnou sadu funkcí bez horizontálního přetečení.
- Všechny změny projdou `D.zmen` a zůstávají kompatibilní s Runway a Client plus.
