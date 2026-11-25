# R4 – Doporučení dalšího vývoje Papayai

Stav posouzený proti HEAD `e159e737` (sloučení D108, 2026-11-22); veřejné produktové stránky načteny 2026-11-24. Jde o doporučení z aktuálního repozitáře, nikoli o schválený závazný plán.

## Závěr

Pokračovat dokončením D109 jako malého finančního toku: měna faktury → ověřený kurz k datu vystavení → částka v základní měně → import výpisu → návrhy spárování → potvrzení uživatelem. D109 už má v pracovním stromu nezařazené `src/data/invoiceCurrency.js` a `src/data/invoiceCurrency.test.js`; tyto soubory jsem neměnil. Nejprve navázat na jejich existujícího vlastníka a změny, ne založit paralelní implementaci.

Následně doplnit serverové doručení D108, až bude jasný uživatelský přínos a provozní vlastník. D110 (nativní Swift klient) odložit, dokud nebude ověřeno, že hotová PWA a synchronizace řeší dostatečně konkrétní potřebu.

## Co už je v kódu

- HEAD je `e159e737`; poslední změny zahrnují D108: čisté funkce pro ranní přehled, nastavení notifikací a místní plánování, když aplikace běží. `docs/33-master-upgrade-plan-d104-d110.md` výslovně říká, že serverový Web Push a Edge Function pro plánované doručování hotové nejsou.
- Kód obsahuje rozšířené pracovní a finanční funkce: Growth Studio (`src/views/Growth.jsx`, `src/data/growth.js`), kalendář úkolů, ukládání příloh, reporty, firemní profil, QR faktury, předplatná, daňovou rezervu, stárnutí faktur, jednotné čisté jmění, práci se zakázkami/klienty a testy.
- Nezařazený pomocný modul `src/data/invoiceCurrency.js` již normalizuje CZK/EUR/USD a umí uložit kurz k datu a ekvivalent CZK. Samostatný test ověřuje validaci vstupu. Zatím jej `rg` nenašel zapojený do `InvoiceForm`, `Cash`, metrik ani párování plateb. Nezařazený stav je důvodem nezasahovat do něj bez navázání na probíhající práci.
- V prohledaném `src/` není implementace importu bankovního výpisu ani automatického párování plateb; plán D109 v `docs/33-master-upgrade-plan-d104-d110.md` proto zůstává nedokončený.
- `npm test -- --runInBand` skončil kódem 0: 464 testů prošlo, 0 selhalo. Výstup obsahoval upozornění Node na typ modulů v balíčku; testy nebyly spuštěny s live Supabase ani s prohlížečem. Build jsem nespouštěl, aby se nepřepsaly generované `dist/` soubory.

## Prioritizace

### 1. D109 – dokončit a ověřit peněžní cestu

Proč první: navazuje na existující faktury, platby, přehled hotovosti, čisté jmění a měnový helper, který je už v nezařazených změnách. Má přímý dopad na důvěru v čísla a omezuje ruční párování. Není to doporučení „postavit celé účetnictví“.

Rozsah první dodávky:

1. Přidat volbu měny faktury CZK/EUR/USD a uložit měnu i neměnný doklad kurzu (měna, datum kurzu, kurz, odvozená částka v CZK). Starší záznamy bez měny musí dál znamenat CZK.
2. Zobrazit původní částku i přepočet odděleně. Součty v jedné základní měně nesmějí sčítat nezkonvertované částky; chybějící kurz znamená „neoceněno“, ne nulu ani odhad.
3. Začít importem CSV bankovního výpisu s náhledem a validací. Neprovádět přímý import do Supabase bez potvrzení a deduplikace.
4. Navrhnout možné shody podle částky, měny, variabilního symbolu/čísla faktury a data; u nejednoznačných shod vyžadovat ruční potvrzení. Záznam výpisu se nesmí stát platbou dvakrát při opakovaném importu.
5. Držet výpočet a normalizaci jako čisté funkce s testy; testovat zaokrouhlování, stará data, duplicitní řádky, částečnou platbu, více shod, rozpor měn a chybějící kurz.

Brána dokončení: testy importu a párování, test napojení formuláře na ukládání i export/zobrazení, regresní testy cash-flow/net-worth; ruční kontrola několika anonymních CSV variant. Žádný automatický zápis do banky ani nevratná synchronizace.

### 2. D108b – serverové připomínky

Teprve po stanovení, zda je serverové doručení skutečně potřeba. Uživatelům musí rozhraní jasně říkat, že místní upozornění se nespustí spolehlivě po zavření aplikace. Při realizaci oddělit oprávnění k doručování, odhlášení, časové pásmo, opakování a idempotenci; testovat RLS a tajné klíče na serveru, nikdy v klientském balíčku. Zatím je D108a užitečný bez tohoto rozšíření, proto je za D109.

### 3. D110 – nativní iOS

Odložit. PWA už pokrývá většinu vypsaných osobních a pracovních funkcí. Swift klient přidává další povrch pro synchronizaci, testování a podporu. Otevřít jej až po konkrétním ověření poptávky po widgetech, Live Activities, skenování dokladů nebo offline použití, které PWA nedokáže splnit.

## Produktový výzkum

- Fakturoid na své veřejné stránce zdůrazňuje QR faktury, automatické párování plateb, upomínky, podporu českého i slovenského DPH a podnikatelský přehled. To potvrzuje, že samotná fakturace ani QR kód nejsou dostatečné odlišení. Zdroj je vlastní marketingová stránka, nikoli nezávislý test: <https://www.fakturoid.cz/>.
- Wave na veřejné stránce fakturace uvádí faktury, odhady a zálohy, platby, propojení s účetnictvím a automatické připomínky jako placenou funkci. Jde o produkt pro jiný trh a stránka sama neprokazuje vhodnost pro české daňové povinnosti: <https://www.waveapps.com/invoicing>.
- Z toho plyne produktové doporučení: nesoutěžit s účetním softwarem rozsahem, ale spojit klienta/zakázku/úkol/peněžní tok a soukromé poznámky do osobního pracovního systému. Jedinečná hodnota musí být hladký kontextový tok, offline použitelnost a přehled „co mám udělat / co mi přijde / co je skutečně volné“.
- Nebyla provedena cenová analýza, rozhovory s uživateli ani ověření konkurenčních funkcí v aplikacích po přihlášení. Před širší expanzí je vhodný krátký rozhovor s uživatelem a ověření, zda je největší bolest import výpisu, vystavení faktury, nebo plánování příjmů.

## Understand Anything a důvěryhodnost podkladů

- V repozitáři je existující `.ua/knowledge-graph.json` a starší výzkumy R1–R3. R1 a R2 jsou datované 19.–20. listopadu a předcházejí D108; část jejich závěrů o chybějících editorech, datech a funkcích už neodpovídá současnému kódu.
- Graphify report i graphify graf uvádějí poslední zpracovaný commit `6b76b479`, zatímco nynější HEAD je `e159e737`; graph je tedy zastaralý vůči D108. Metadata `.ua/meta.json` navíc obsahují odlišné `gitCommitHash` (`9a94fdf0`) a `headCommit` (`6b76b479`), takže je nutné je před dalším přijetím jako zdroje pravdy sladit.
- Pokus o bezpečnou přípravu inkrementální aktualizace Understand Anything skončil chybou: nástroj odmítl pokračovat kvůli relevantním nezařazeným souborům `.obsidian/`, `graphify-out/` a dalším. Tyto změny jsem nestashoval, neuklidil ani nepřeskočil. K aktualizaci grafu je potřeba nejprve uchovat nebo zařadit jejich vlastnictví; samotný nový report nenahrazuje aktualizovaný graf.
- Existující Graphify graf jsem použil pro navigaci architekturou, ale jeho závěry jsem ověřoval vůči aktuálnímu zdrojovému kódu. Nejde o čerstvý rebuild.

## Ověřovací záznam a omezení

- `wt list`: aktuální checkout je `main`, o 5 commitů napřed vůči `origin/main`; jsou i jiné změněné worktree. Inventář byl proveden, ale nový worktree jsem nevytvářel, protože hlavní checkout obsahuje lokální nezařazené soubory a ty jsou relevantní k D109.
- `git status --short`: `.obsidian/`, `.ua/`, `graphify-out/`, `src/data/invoiceCurrency.js` a `src/data/invoiceCurrency.test.js` jsou nezařazené. Nic z toho jsem nemazal ani nepřepisoval, s výjimkou přidání tohoto souboru.
- `npm test -- --runInBand`: 464 prošlo, 0 selhalo.
- Build, vizuální testy v prohlížeči, live DB, ostrý Supabase sync, produkční notifikace a reálné bankovní výpisy nebyly ověřeny.

## Zdroje

- `docs/33-master-upgrade-plan-d104-d110.md` – D104–D110 a výslovně nedokončené části D108/D109.
- `docs/31-pwa-apple-architecture.md`, `docs/32-personal-os-and-swift-blueprint.md` – širší směr a starší návrhy.
- `src/data/brief.js`, `src/components/MorningBriefCard.jsx` – skutečný rozsah D108a.
- `src/data/invoiceCurrency.js`, `src/data/invoiceCurrency.test.js` – lokální nezařazený začátek D109.
- `src/data/records.js`, `src/data/finance.js`, `src/data/networth.js`, `src/views/Cash.jsx`, `src/components/InvoiceForm.jsx` – finanční vrstva, kterou by D109 zasáhl.
- <https://www.fakturoid.cz/> – veřejný produktový popis Fakturoidu.
- <https://www.waveapps.com/invoicing> – veřejný produktový popis Wave Invoicing.
