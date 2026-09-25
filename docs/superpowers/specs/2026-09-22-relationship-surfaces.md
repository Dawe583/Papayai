# Spec: relationship-surfaces

## Objective

Zlepšit Clients, Client plus, Outreach, Automation a SEO tak, aby každý vztahový záznam ukazoval souvislosti, další bezpečný krok a návrat do zdroje. Povrch nesmí tvrdit obchodní nebo kontaktní skutečnosti, které data neobsahují.

## Tech Stack

`preview/moduly/40-obchod.js`, `41-seo.js`, `90-radar.js`, `95-outreach.js`, `96-lautomation.js`, jejich současné fragmenty a existující external read model.

## Commands

- Build: `python3 preview/build.py`
- Průchod: `node preview/projdi.js`
- SEO suchý běh: `node seo/nasucho.js`
- Povrch a přetečení: `node preview/stul.js`, `node preview/pretek.js`

## Project Structure

Klientská data zůstávají v `Etalon.data`. Záznamy z SEO, Lovce a automatizace zůstávají projekcí jejich vlastních zdrojů. Kontextové panely pouze propojí již známý identifikátor klienta, nabídky, práci a další krok.

## Code Style

Připojený kontext je vždy explicitní a escapovaný. Když zdroj chybí, panel zobrazuje smysluplný prázdný stav a nenabízí nefunkční akci.

## Testing Strategy

Ověřit otevření klienta z kontextu, návrat na původní položku, vyčištění cizího textu, viditelnost chybějícího zdroje a alespoň jednu rychlou akci každého modulu.

## Boundaries

- Always: stávající RLS a zdrojová hranice, sanitace cizích textů, explicitní stav čerstvosti.
- Ask first: externí odeslání, nová synchronizace nebo zapisování do cizího zdroje.
- Never: publikovat outreach, vymýšlet klienta nebo importovat identitu z externího souboru bez existujícího schválení.

## Success Criteria

- Vztahová plocha ukáže souvislost i další krok bez opisu dat.
- Externí data jsou čitelně označena a bezpečně ošetřena.
- Žádná rychlá akce nemá vedlejší efekt mimo současné schválené rozhraní.
