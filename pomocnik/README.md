# Pomocnik: ruce na domacim pocitaci

Jediné, co v celé automatizaci sahá na LinkedIn. Běží na počítači
vlastníka účtu (stejná IP, stejné zařízení, stejná session jako ruční
používání). Appka zapisuje intenty do fronty, pomocník je vyzvedává.
Bez běžícího pomocníka se neodešle nic a appka to poctivě ukazuje.

## Co tu je

| Soubor | Co to je |
| --- | --- |
| `smycka.js` | Hlavní smyčka: fronta každou minutu, údržba každé 3 hodiny na účet. |
| `klient.js` | REST nad vlastní databází, přihlášení člena týmu, token v `profil/`. |
| `rozpocet.js` | Rytmus a pracovní doba (prodlevy 40 až 180 s, pauza po 5 akcích). |
| `fronta.js` | Pravidla fronty + pravidlo 20 čistých schválení u zpráv. |
| `oprava.js` | Oprava stavu cesty při čtení (fakt z akcí proti názoru ve stage). |
| `prohlizec.js` | Jediné místo s LinkedInem. Nanečisto vždy, živě až po portu doma. |
| `zaznam.js` | Deník na stdout i do `denik.log` s rotací. |
| `nasucho.js` | Zkouška logiky bez sítě (`node pomocnik/nasucho.js`). |
| `prihlas.js` | Jednorázové přihlášení k databázi, heslo se nikam neukládá. |

## Instalace na domácím počítači (jednou)

Každý vlastník účtu na SVÉM počítači, se SVÝM účtem. Jeden stroj
obsluhuje právě jeden řádek z `li_accounts` (proměnná POMOCNIK_UCET).

1. Node 22 (LTS). Žádný `npm install`: běh nemá závislosti.
2. Zkopírovat sem složku `pomocnik/` (stačí soubory `.js`, nic víc).
   Kdo chce i plánování follow-upů MSG2/MSG3, přihodí vedle ještě
   složku `zpravy/` z kořene repozitáře. Bez ní jede fronta dál,
   follow-up se jen neplánuje a pomocník to napíše do deníku.
3. První přihlášení k databázi (heslo se použije jen teď, dál se vozí
   refresh token ze složky `profil/`):
   ```
   POMOCNIK_URL=https://xxx.supabase.co POMOCNIK_KLIC=verejny-klic ^
     POMOCNIK_EMAIL=ja@firma.cz POMOCNIK_HESLO=... node pomocnik/prihlas.js
   ```
   KLIC je veřejný klíč projektu (anon), nikdy service role. (Na Windows
   končí víceřádkový příkaz stříškou, ne lomítkem.)
4. Zkouška logiky: `node pomocnik/nasucho.js` (všechny kontroly musí projít).
5. První den běží **nanečisto** (bez `--live`):
   ```
   POMOCNIK_URL=... POMOCNIK_KLIC=... POMOCNIK_UCET=max node pomocnik/smycka.js
   ```
   Všechno spočítá a ukáže v deníku, na LinkedIn nesáhne.
6. Živé klikání: `npm i playwright` + `npx playwright install chromium`,
   portovat kliky podle `prohlizec.js` a ověřit ručně první tři akce.
   `--live` se do portu vůbec nespustí: smyčka to hlídá a skončí
   s pokynem, aby se nic nezapsalo a nic neodešlo.
7. Přihlášení k LinkedInu: vlastník sám v profilu prohlížeče, který si
   pomocník založí ve složce `profil/prohlizec/`. Heslo se nikam nepíše.

## Ostrý provoz

- Autopilot se zapíná v appce (přehled Automation, bok Autopilot),
  ne tady. Bez něj jdou ven jen ručně zařazené úlohy.
- Zprávy v autopilotu chtějí navíc aspoň 20 schválených openerů u účtu.
- Checkpoint (ověření účtu) = klid 24 hodin + věta do appky. Zkoušet to
  dál by byla cesta k omezení účtu.
- Ruční brzda je v appce (`autopilot_stop`): když stojí, funkce
  `li_claim_job` nevrátí nic, ani plné frontě.
- Strop hlídá databáze triggerem. Když akci odmítne, účet pro dnešek
  končí a zkusí to zítra.
- Token jde kdykoli zneplatnit v Supabase (Authentication → Users).
  Složka `profil/` patří na tenhle počítač a do gitu nesmí.

## Co pomocník nikdy nedělá

Nesahá na cizí účty (bere jen frontu přiřazenou relaci), negeneruje
texty (schvaluje je člověk), neskóruje lidi, neposílá e-maily,
neobchází checkpoint a neběží v cloudu.
