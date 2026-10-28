#!/usr/bin/env node
/* Obal bran pro autonomní běh. Vlna 18, dráha D7 (docs/41-vlna18.md,
   oddíl 3.5, P3).

   K ČEMU TO JE

   Prime Agent umí v autonomním režimu po každém kole spustit jeden
   příkaz a podle jeho návratového kódu se rozhodnout, jestli pokračuje:

     prime-agent --autonomous-gate "node prime/brany.js" \
                 --autonomous-gate-timeout-ms 900000

   Jeden příkaz pro udržovaný seznam bran. Tenhle skript je ten jeden příkaz:
   pustí je v pořadí od nejlevnější k nejdražší, každou do vlastního
   souboru, vypíše tabulku a skončí kódem první brány, která nevrátila
   nulu. Strop se nastavuje schválně vysoko: výchozích pět minut
   (`prime-agent --help`, řádek 55) nestačí ani na check.js samotný,
   který běží kolem tří minut, natož na celou sadu.

   PROČ KAŽDÁ DO VLASTNÍHO SOUBORU

   Brány jsou upovídané (projdi.js a check.js vypisují stovky řádků)
   a slepený výstup by v okně agenta přebil zadání. Do tabulky jde jen
   poslední neprázdný řádek, tedy ta věta, kterou brána končí, a cesta
   k souboru s celým během. Roura do `tail` by tenhle skript nespravila,
   naopak rozbila: kód roury je kód posledního článku, takže by spadlá
   brána vypadala jako prošlá.

   CO TENHLE SKRIPT NIKDY NEUDĚLÁ

   Nenastaví MEZERY_ZNOVU, KOMPOZICE_ZNOVU ani PRETEK_ZNOVU. Ty tři
   proměnné přeměří zapsaný snímek nebo rohatku, tedy prohlásí dnešní
   stav za normu. V autonomním běhu, kde se nikdo nedívá, by to
   znamenalo, že si agent rozbití zapíše jako novou laťku a brána od
   té chvíle mlčí. Skript je proto z prostředí potomků maže, i kdyby je
   měl zděděné.

   POUŽITÍ

     node prime/brany.js                 celá sada, v pořadí níž
     node prime/brany.js build fikce     jen jmenované brány (klíč vlevo
                                         v tabulce), na měření a na ladění

  Tři SQL testy (`li-worker-contract`, `li-backend-discovery`,
  `li-backend-secrets`) jedou v izolovaném PostgreSQL přes PGlite. Běží,
  když se najde `@electric-sql/pglite` v místním `node_modules` nebo
  v prefixu z `supabase/tests/README.md`; když chybí, spadnou na chybějící
  modul, ne projdou tiše.

   Návratový kód: 0, když všechny spuštěné brány vrátily nulu, jinak kód
   té první, která nevrátila. */

'use strict';

const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const KOREN = path.resolve(__dirname, '..');

/* Pořadí je pořadí ceny, ne důležitosti: napřed to, co spadne za vteřiny
   a co ostatní brány stejně předpokládají (sestavení), pak brány
   s prohlížečem, a úplně nakonec ty tři, které měří proti zapsanému
   snímku. Kdo běh zastaví po prvním pádu, ušetří nejvíc právě tímhle
   pořadím. */
const BRANY = [
  { klic: 'runner', prikaz: 'node', argumenty: ['prime/brany-test.js'], co: 'fail-closed kontrakt runneru bez skutečných child bran' },
  { klic: 'build', prikaz: 'python3', argumenty: ['preview/build.py'],
    co: 'appka a galerie se složí, žádné vymyšlené jméno neprojde' },
  { klic: 'vision-build', prikaz: 'node', argumenty: ['--test', '--test-concurrency=1', 'preview/ui-build-test.cjs', 'preview/ui-pwa-test.cjs', 'preview/ui-promises-workspace-test.cjs'],
    skript: 'preview/ui-build-test.cjs',
    co: 'built: isolated Vision UI bundle, PWA manifest, service worker lifecycle, offline shell and launch hashes' },
  { klic: 'vision-shell', prikaz: 'node', argumenty: ['--test', 'preview/ui-shell-test.cjs'],
    co: 'browser: Vision UI shell and mobile navigation render' },
  { klic: 'vision-runtime', prikaz: 'node', argumenty: ['--test', '--test-concurrency=1', 'preview/ui-runtime-test.cjs', 'preview/ui-settings-runtime-test.cjs'],
    skript: 'preview/ui-runtime-test.cjs',
    co: 'browser: Vision UI uses real Papayai data, account, and sync APIs with safe listener teardown; plus the Settings and Data model without a browser' },
  { klic: 'vision-routes', prikaz: 'node', argumenty: ['--test', 'preview/ui-routes-test.cjs'],
    co: 'browser: kazda registrovaná trasa má v sestaveném plášti vlastní povrch, dojde se na ni hashem, neleží na ní věta o nedostupné obrazovce a dokument se na stole ani na 390 px nescrolluje do strany' },
  { klic: 'fikce', prikaz: 'python3', argumenty: ['preview/fikce.py'], rozsah: souboryFikce,
    co: 'kde leží vymyšlené záznamy v appce a v galerii' },
  { klic: "session", prikaz: "node", argumenty: ["preview/session-nasucho.js"], co: "source VM: auth identity a session" },
  { klic: "storage-privacy", prikaz: "node", argumenty: ["--test", "preview/storage-privacy-test.cjs"], co: "source VM: private errors and unknown writes" },
  { klic: "accessibility", prikaz: "node", argumenty: ["--test", "preview/accessibility-nasucho.cjs"], co: "built: reduced motion, a zvětšování textu zůstává prohlížeči; padne, když hlavička zase zavře user-scalable nebo maximum-scale, když kořen zase zakáže přiblížení, když dvouprstový touchmove nebo gesturestart zase přiblížení zabijí, nebo kdy se ztratí připíchnutí desky a jednoprstový tah mimo rolovací schránku zase ujede" },
  { klic: "gh-session", prikaz: "node", argumenty: ["preview/gh-session-nasucho.js"], co: "source VM: GitHub import identity" },
  { klic: 'odkaz-guard', prikaz: 'node', argumenty: ['preview/odkaz-guard-test.cjs'],
    co: 'source VM: jedno misto, kde se rozhoduje, smi-li adresa z dat do href nebo do okna; padne, kdyz se pravidlo rozejde na dve, kdyz odkaz() pusti jine nez http a https, kdyz host() pusti jine schema, kdyz otevriApp otevre bez sdilene hlidky, nebo kdyz se do mailto dostane parametr z adresy' },
  { klic: 'undo', prikaz: 'node', argumenty: ['preview/undo-test.cjs'],
    co: 'source VM: undo na mazani zakazky vrati zakazku, neplacenou platbu na PUVODNI poradi, odvazeny nabidku a slib i odvazenu zaplacenou fakturu, dve smazane zakazky za sebou jdou vratit jedna po druhe, a Undo v Inboxu vrati zapis do hromadky i s jeho puvodni vazbou na zakazku; padne, kdyz Undo prida platbu na konec, kdyz ji zdvoji, kdyz vraci jen posledni, nebo kdyz v Inboxu vrati jen priznak a ne vazbu' },
  { klic: 'apple-inputs-regression', prikaz: 'node', argumenty: ['preview/apple-inputs-regression-test.cjs'],
    co: 'source VM: jedine escapovani vyberu, stejny URL guard a textove jmeno dne vcetne typu udalosti' },
  { klic: 'apple-hit-role-regression', prikaz: 'node', argumenty: ['preview/apple-hit-role-test.cjs'],
    co: 'source browser: AX role a jmena, skryte a inertni prvky, cil dotyku vcetne skutecneho 1px negativniho vzoru a mutantu' },
  { klic: 'search-clear', prikaz: 'node', argumenty: ['preview/search-clear-test.cjs'],
    co: 'source browser: clear hledani, klavesnice, navrat fokusu, input/change, 44px cil, idempotence a readonly/disabled ochrana' },
  { klic: "fixture", prikaz: "node", argumenty: ["preview/fixture-regression-test.cjs"], co: "built: RAM fixture a restart bez persistence" },
  { klic: "pipeline", prikaz: "node", argumenty: ["preview/pipeline-design-test.cjs", "--built"], co: "built: Pipeline geometrie" },
  /* Zdrojova injektaz, kterou --built preskakuje: bezi blok
     if (!builtOnly) v preview/pipeline-design-test.cjs, tedy vnoření
     fragmentu Pipeline a presmykovani crm-console.css do sestaveni.
     Kotva na rádku 28 zila mezi pravidlem z pohyb.css a pravidlem
     z crm-console.css; s --built se na ni nikdo nepodival a selektory
     po prestaveni rozjely tiše. Tato brana ji hlida. */
  { klic: "pipeline-zdroj", prikaz: "node", argumenty: ["preview/pipeline-design-test.cjs"], co: "source-injected: vnoření fragmentu a CRM kotva, kterou --built preskakuje" },
  { klic: "pipeline-navigation", prikaz: "node", argumenty: ["preview/pipeline-design-test.cjs", "--built", "--navigation"], co: "built: scope, stage union a finance" },
  { klic: "pipeline-responsive", prikaz: "node", argumenty: ["preview/pipeline-design-test.cjs", "--built", "--navigation", "--responsive"], co: "built: 20 responsive Pipeline stavů" },
  { klic: "shoda-pipeline", prikaz: "node", argumenty: ["preview/shoda-pipeline-test.cjs"], co: "built: All/List a přesná negativní kontrola" },
  { klic: "ui02-ack", prikaz: "node", argumenty: ["preview/ui02-acceptance-test.cjs"], co: "built: Jobs create/edit/smazani projde ack a reload" },
  { klic: "ui02-vazby", prikaz: "node", argumenty: ["preview/ui02-vazby-test.cjs"], co: "built: dlouhy nazev, odkaz na klienta a dohledatelne financí" },
  { klic: "gsc-scope", prikaz: "node", argumenty: ["preview/gsc-scope-nasucho.js"], co: "source VM: GSC property a batch scope" },
  { klic: "gsc-ui", prikaz: "node", argumenty: ["preview/gsc-ui-nasucho.js"], co: "source browser: GSC import race" },
  { klic: "lautomation", prikaz: "node", argumenty: ["preview/lautomation-nasucho.js"], co: "source VM: fail-closed Automation čtení" },
  { klic: "lautomation-browser", prikaz: "node", argumenty: ["preview/lautomation-browser-test.cjs"], co: "source browser: Automation retry a identity" },
  { klic: "automation-ui", prikaz: "node", argumenty: ["preview/automation-ui-test.cjs"], co: "source VM: pet automatizacnich obrazovek, presmerovani na Replies, filtry, vyber radku a ulozeni formulare; padne, kdyz kresli() skoci na obrazovku, ktera se neotevre, nebo kdyz se obrazovka neprekresli po zmene stavu" },
  { klic: "automation-profile-ui", prikaz: "node", argumenty: ["preview/automation-profile-ui-test.cjs"], co: "source VM: blokovana a overena personalizace profilu, zdroje a escapovani; padne, kdyz lead dovoli odeslat draft, ktery neni odvozeny z nacteneho profilu" },
  { klic: "seo-public-bootstrap", prikaz: "node", argumenty: ["--test", "seo/public-bootstrap-nasucho.js"], co: "source tmp: Python build public input a strict JSON boundary, bez artifact writes" },
  { klic: "seo-public", prikaz: "node", argumenty: ["seo/public-nasucho.js"], co: "source: veřejná projekce a allowlist" },
  { klic: "seo-public-feed", prikaz: "node", argumenty: ["seo/public-feed-nasucho.js"], co: "source: veřejný feed a last-good" },
  { klic: "seo-public-view", prikaz: "node", argumenty: ["seo/public-view-nasucho.js"], co: "source: veřejný view model" },
  { klic: "seo-public-artifact", prikaz: "node", argumenty: ["seo/public-artifact-nasucho.js"], co: "source builder in-memory: public privacy, nikoli release build" },
  { klic: "seo-public-browser", prikaz: "node", argumenty: ["preview/public-seo-browser-test.cjs"], co: "built: veřejné SEO a private Studio" },
  { klic: "seo-public-publisher", prikaz: "node", argumenty: ["seo/public-zapis-nasucho.js"], co: "source tmp: atomický public publisher" },
  { klic: "sw", prikaz: "node", argumenty: ["preview/sw-nasucho.js"], co: "source VM: service worker" },
  { klic: "vercel-config", prikaz: "node", argumenty: ["preview/vercel-config-test.cjs"], co: "source: Vercel artifact policy" },
  { klic: "install-node", prikaz: "node", argumenty: ["hunter/systemd/install-node-nasucho.js"], co: "source tmp: pinned Node installer" },
  { klic: "helper", prikaz: "node", argumenty: ["pomocnik/nasucho.js"], co: "source mock: helper fail-closed" },
  { klic: "helper-testy", prikaz: "node", argumenty: ["prime/testy.js", "pomocnik"], co: "node:test: uzamceni profilu, rezim, stav, regrese a vyhledavaci klice z vety automatizace-final, kazdy soubor zvlast; padne, kdyz druhy worker sahne na tokeny ciziho profilu, nebo kdyz rezim preview pusti lov, odesilani ci prohlizec" },
  { klic: "retired-opener", prikaz: "node", argumenty: ["zpravy/opener-nasucho.js"], co: "source mock: retired legacy opener" },
  { klic: "li-discovery-auth", prikaz: "node", argumenty: ["supabase/functions/li-discovery/auth-test.cjs"], co: "source VM: vlastnicka a cizi klic u supabase/functions/li-discovery, jedna davka na request; padne, kdyz klic, ktery nepatri spravdajicimu, dojde k serverovemu spusteni lovu" },
  { klic: "li-job-requeue", prikaz: "node", argumenty: ["supabase/tests/li-job-requeue.cjs"], co: "source: text migrace li_claim_job, requeue uvnitr claimu pred ukoncenim vyprseleho lease; padne, kdyz ukonceni vyprseleho lease zmizne, nebo kdyz se zmeni prava na tabulce" },
  { klic: "li-delete-guard", prikaz: "node", argumenty: ["supabase/tests/li-delete-guard-policy-scope.cjs"], co: "source: text hlidky na li_*; padne, kdyz li_accounts a li_leads tvrdy DELETE neodmitnou a nereknou, aby se radek oznacil pres smazano, kdyz se vetev DELETE u li_leads da spustit na BEFORE DELETE, nebo kdyz nektera ze setnacti politik nejmenuje authenticated" },
  { klic: "vlastnictvi-dat", prikaz: "node", argumenty: ["supabase/tests/vlastnictvi-dat.cjs"], co: "source: text migrace oddeleni dat podle prihlaseneho cloveka; padne, kdyz osobni tabulky nemaji sloupec vlastnika nebo spoustec pred vlozenim, kdyz politika nepouzi auth.uid(), kdyz u LinkedInu chybi filtr pres ucet, nebo kdyz prirazeni starych dat nebere ucet pomocika a cile, coz by je nechalo neviditelne" },
  { klic: 'li-hunt-uctaty', prikaz: 'node', argumenty: ['supabase/tests/li-hunt-po-uctatech.cjs'], co: 'source: text migrace lovu po uctatech a beh lihunt/beh.js pres pametovou databazi se tremy ucty; padne, kdyz stav neni klicem podle uctu, kdyz rezervace, ukonceni nebo zadani behu nesou jiny ucet, kdyz ucet bez vlastniho zapnuteho radku stavu smi behnout, nebo kdyz nejaka z prepsanych funkci zustane pro public nebo anon' },
  { klic: 'lead-na-zakazku', prikaz: 'node', argumenty: ['supabase/tests/lead-na-zakazku.cjs'], co: 'source: text migrace li_lead_to_job, cesta v preview/moduly/96-lautomation.js a beh nad odpovedi serveru se stejnym klicem; padne, kdyz cislo zakazky nebo vypocet vase dostane klient, kdyz da zapsat leadu ciziho uctu, nebo kdyz ui hlasi uspech drive, nez server odpovedi' },
  { klic: 'li-rozpocet', prikaz: 'node', argumenty: ['supabase/tests/li-rozpocet.cjs'], co: 'source: text migrace 20260927020000 a klienta v lihunt/, ktery pise spotrebu, plus pet behovych kontrol nad lihunt/beh.js s touz pametovou databazi; padne, kdyz funkce limit necte z li_settings, kdyz ho neporovnava, kdyz odmita az po insertu, kdyz je dosažitelná pro public, anon nebo authenticated, kdyz prime vklady do li_search_usage zustavaji otevrene pro service_role, nebo kdyby klient psal do tabulky primo a obešel ji' },
  { klic: 'migrace-pg', prikaz: 'node', argumenty: ['supabase/tests/migrace-pg.cjs'], co: 'skutecny PostgreSQL: vlastni cluster v /tmp, vsechny 46 migrace v poradi, data odpovidajici beziicimu datovci, az pak tri nove, a 49 tvrzeni o chovani; padne, kdyz migrace neprosly, kdyz lov po presunu ztrati beh, cislo nebo stav, kdyz opakovani znovu zapne vypnuty Lov, kdyz rezervace neni na ucet, kdyz klic poctatosti nedodrzi jednu zakazku, kdyz mesicni strop kreditu neodmitne preskoreni nebo nebere cislo z li_settings, nebo kdyz funkce zustane pro public, anon nebo neznajiciho vlastnika' },
  { klic: 'li-worker-contract', prikaz: 'node', skript: 'supabase/tests/li-worker-contract.cjs', potrebuje: ['@electric-sql/pglite'], argumenty: ['supabase/tests/li-worker-contract.cjs'],
    co: 'izolovany PostgreSQL v PGlite: vlastnictvi uctu, RLS, jednoznačnost fronty, pujcna jednoho lovu, zastaveni, rezervace pred kliknutim, neodvisla zpucnity zprav, nejiste vysledky, idempotentni dokonceni a tydenni kadence; padne, kdyz test nebezi, kdyz si test drzi seznam migrace zastarale a necha vlastni migrace preskocit, nebo kdyz se chovani da obejit' },
  { klic: 'liquid-zapnuti', prikaz: 'node', argumenty: ['preview/liquid-zapnuti.cjs'],
    co: 'zivý přepínač Liquid Glass v Nastavení: klikne se na něj v prohlížeči, změní se podklad a rozostření docku, dá se vypnout, materiál se vrátí a volba přežije reload; padne, když je přepínač kosmetický, když sklo přepne i neumorfismus, nebo když se volba nezapíše na disk' },
  { klic: 'li-backend-discovery', prikaz: 'node', skript: 'supabase/tests/li-backend-discovery.cjs', potrebuje: ['@electric-sql/pglite'], argumenty: ['supabase/tests/li-backend-discovery.cjs'],
    co: 'izolovany PostgreSQL v PGlite: RPC zpetneho vyhledavani a odvozeneho outreachu odvozene ze zdroje; padne, kdyz se vysledek da ziskat z klienta, nebo kdyz se klic vraci bez vlastnictvi uctu' },
  { klic: 'li-backend-secrets', prikaz: 'node', skript: 'supabase/tests/li-backend-secrets.cjs', potrebuje: ['@electric-sql/pglite'], argumenty: ['supabase/tests/li-backend-secrets.cjs'],
    co: 'izolovany PostgreSQL v PGlite: zapisy tajemstvi jen vlastnikem, prohlizec nic neprecte, stav jen pravda nepravda, prazdna hodnota neprepise; padne, kdyz se klic vrati prohlizeci, nebo kdyz zapise kdokoli z allowlistu' },
  { klic: 'li-discovery-sestaveni', prikaz: 'node', skript: 'supabase/tests/li-discovery-sestaveni.cjs', argumenty: ['supabase/tests/li-discovery-sestaveni.cjs'],
    co: 'cisty klon: vyhodi gitignorovany worker.js, pusti build.mjs a overi, ze se zase vytvori, ze index.ts na nej ukazuje a ze porad stoji gitignore; padne, kdyz je z cisteho klonu Edge Function nenasaditelna, coz dosud nikdo neslozil' },
  { klic: "workspace-guard-safety", prikaz: "python3", argumenty: ["supabase/tests/workspaces/test_safety.py"], co: "source: ruceni bez PostgreSQL a bez site, bezpecnostni routovani guardu; padne, kdyz guard pusti zapis, ktery ma zustat jen cteni" },
  { klic: "retired-edge", prikaz: "deno", skript: "supabase/functions/lovec-hunt/nasucho_test.ts",
    argumenty: ["test", "--config", "supabase/functions/lovec-hunt/deno.json", "supabase/functions/lovec-hunt/nasucho_test.ts"],
    co: "native Deno: retired Edge bez allow flags; config u testu, ne v kořeni" },
  { klic: 'projdi', prikaz: 'node', argumenty: ['preview/projdi.js'],
    co: 'nula k opravě, nula chyb v konzoli, prázdná appka bez potíží' },
  { klic: 'elevace', prikaz: 'node', argumenty: ['preview/elevace.js'],
    co: 'stíny mimo žebřík' },
  { klic: 'check', prikaz: 'node', argumenty: ['preview/check.js'],
    co: 'nula problémových obrazovek, nula textu pod kontrastní laťkou' },
  { klic: 'prazdno', prikaz: 'node', argumenty: ['preview/prazdno.cjs'],
    co: 'sestavená appka: prázdné stavy obou smluv, jméno a pixelový kontrast akcí, začít proti čistému stavu' },
  { klic: 'vstupy', prikaz: 'node', argumenty: ['preview/vstupy.cjs'],
    co: 'krok 15 z docs/apple-plans/07-inputs.md: viditelný popisek u kazdeho pole a inputmode u penez a rucne psaneho data, nad preview/screens/*.html, preview/moduly/*.js a sestavenym index.html v obou kuzich; padne na poli bez popisku, na penezi nebo datu bez inputmode, na nepriznanem nalezu, na mrtvem radku rohatky i na prazdne rohatce, a ma vlastni negativni kontrolu' },
  { klic: 'shoda', prikaz: 'node', argumenty: ['preview/shoda.js', '--prisne'],
    co: 'přísná shoda kresby na 402 a na 1440' },
  { klic: 'shoda-skeu', prikaz: 'node', argumenty: ['preview/shoda.js', '--prisne', '--skeu'],
    co: 'přísná shoda skeuomorfní kresby' },
  { klic: 'skeu', prikaz: 'node', argumenty: ['preview/skeu-test.js'], co: 'skeuomorfní geometrie a stavy' },
  { klic: 'grafy', prikaz: 'node', argumenty: ['preview/grafy-test.js'], co: 'regrese grafů' },
  { klic: 'soucastky', prikaz: 'node', argumenty: ['preview/soucastky-test.js'], co: 'regrese součástek' },
  { klic: 'vzhled', prikaz: 'node', argumenty: ['preview/vzhled-test.js'], co: 'preference vzhledu' },
  { klic: 'shoda-test', prikaz: 'node', argumenty: ['preview/shoda-test.js'], co: 'přesnost měření shody' },
  { klic: 'kompozice-test', prikaz: 'node', argumenty: ['preview/kompozice-test.js'], co: 'regrese kompozice' },
  { klic: 'kompozice-motion', prikaz: 'node', argumenty: ['preview/kompozice-motion-test.cjs'], co: 'built: scroll-linked reveal and real 1px negative controls' },
  { klic: 'control-states', prikaz: 'node', argumenty: ['preview/control-states-test.js'], co: 'stavy ovladačů' },
  { klic: 'console-design', prikaz: 'node', argumenty: ['preview/console-design-test.js'], co: 'konzolový design' },
  { klic: 'typo', prikaz: 'node', argumenty: ['preview/typo-nasucho.js'], co: 'built: hierarchie, radek textu, vicecteny text, tabulkova cislice, adaptivni prostor' },
  { klic: 'ux-states', prikaz: 'node', argumenty: ['preview/ux-states-test.js', '--built'], co: 'UX nad sestaveným artefaktem' },
  { klic: 'pretek', prikaz: 'node', argumenty: ['preview/pretek.js'],
    co: 'nic nepřetéká, šest tříd nálezu ve čtyřech kombinacích' },
  /* ŠEST BRÁN PODLE PLÁNŮ APPLE (docs/apple-plans/README.md, Fáze C,
     bod 6). Jsou poslední z řady s prohlížečem a před třemi
     nejdražšími, protože každá z nich projede všechny obrazovky ve
     dvou kůžích na dvou šířkách, stejně jako kompozice.js, a stojí
     tedy víc než většina ostatních. Každá si nese svou vlastní
     negativní kontrolu, takže kdyby její měření přestalo něco
     hledat, spadne na kontrole dřív, než by začala hlásit prázdno
     jako shodu. Cesta, kterou sdílejí, je v
     preview/apple-gate-journey.cjs a je to ta samá, jakou používají
     preview/mezery.js a preview/kompozice.js. */
  { klic: 'layer', prikaz: 'node', argumenty: ['preview/apple-gate-layer.cjs'],
    co: 'sklo jen ve funkční vrstvě: padne, když skleněný prvek leží v obsahové vrstvě mimo přepínače a jezdce, když funkční nosič, který na obrazovce je, sklo nemá, nebo když je skleněné ovládání, které právě nikdo neaktivoval' },
  { klic: 'sklo-na-skle', prikaz: 'node', argumenty: ['preview/apple-gate-skle-na-skle.cjs'],
    co: 'skleněný prvek bez skleněného předka, i ve zavřeném menu: padne na účetním menu uvnitř lišty a na každém jiném skle na skle, a padne i tehdy, když se sklo vůbec neplatilo a brána neměřila' },
  { klic: 'material', prikaz: 'node', argumenty: ['preview/apple-gate-material.cjs'],
    co: 'čtyři standardní materiály v obsahové vrstvě, ne reliéf: padne, když čtyři materiály nejsou čtyři různé výplně, když plocha kreslí výplní mimo materiálový slovník, nebo když plocha nese inset stín' },
  { klic: 'prominence', prikaz: 'node', argumenty: ['preview/apple-gate-prominence.cjs'],
    co: 'počet výrazných tlačítek na obrazovce proti rohatce: padne, když přibyne nad zapsaný dnešní stav, a padne i s prázdnou rohatkou, protože neměřená kontrola nic netvrdí; katalog součástek a rozcestník náhledu se nepočítají' },
  { klic: 'hit', prikaz: 'node', argumenty: ['preview/apple-gate-hit.cjs'],
    co: 'Apple minimum dotykového cíle 28x28 bodů, měřeno na cíli včetně klikacího pseudoprvku, ne na kresbě: padne na každém ovládání pod 28, laťku 44 tady neměří, protože drží kompozice a skeu' },
  { klic: 'role', prikaz: 'node', argumenty: ['preview/apple-gate-role.cjs'],
    co: 'každé ovládání má roli a jméno, dialog mažící má vedle tlačítka zrušení: padne na ovládání bez role, na tlačítku jen s kresbou, na dialozi, kde maže, a když se výpočet jména rozjede s tím, co vidí prohlížeč' },
  { klic: 'ikony', prikaz: 'node', argumenty: ['preview/ikony-nasucho.js'],
    co: 'zdroj: znacky se kresli lokalne, ne z CDN; padne, kdyz se v repu objevi dalsi zdrojovy atribut, kdyz ikona chybi z CESTY v ikony.js, nebo kdyz se v HTML objevi cesta, ktera neni v repu' },
  { klic: 'd61', prikaz: 'node', argumenty: ['preview/apple-gate-d61.cjs'],
    co: 'Apple HIG D61: Liquid Glass zůstává na navigaci, obsah je bez rozostření, ASCII kresby se nevykreslí a omezená průhlednost použije neprůhlednou plochu' },
  { klic: 'hunter', prikaz: 'node', argumenty: ['hunter/nasucho.js'],
    co: 'Hunter nasucho, bez produkční sítě a zápisů' },
  { klic: 'mozek', prikaz: 'node', argumenty: ['hunter/mozek-nasucho.js'], co: 'pevný model a API kontrakt' },
  { klic: 'outreach', prikaz: 'node', argumenty: ['hunter/outreach-nasucho.js'], co: 'draft-only Outreach' },
  { klic: 'install', prikaz: 'node', argumenty: ['hunter/systemd/install-nasucho.js'], co: 'instalační guard bez host writes' },
  { klic: 'lihunt', prikaz: 'node', argumenty: ['lihunt/nasucho.js'],
    co: 'Lov hledani nasucho, 48 kontrol nad ulozenymi strankami: tri portaly, prevody, skore, vyrazeni, skladani davky a odmitnuti spatne davky; padne, kdyz zvednuty inzerat projde jako pouzitelny kandidat' },
  { klic: 'lihunt-testy', prikaz: 'node', argumenty: ['prime/testy.js', 'lihunt'],
    co: 'sada lihunt/*-test.cjs spustena po jednom, aby padlo jmenovalo soubor; padne, kdyz public http pusti presmerovani, ktery nepatri, plan schvali jinych balicek, website operator nebo research prijme neznamy pocet, rezervace mesicniho stropu nepredbehne placeny dotaz, nebo se spotreba zapise dvakrat' },
  { klic: 'tym', prikaz: 'node', argumenty: ['tym/nasucho.js'],
    co: 'sada tymu bez site a bez modelu' },
  { klic: 'seo', prikaz: 'node', argumenty: ['seo/nasucho.js'],
    co: 'SEO nasucho, bez modelu a bez sítě' },
  { klic: 'ios', prikaz: 'python3', argumenty: ['ios/Papayai/nasucho.py'],
    co: 'obal pro macOS je celý a nic neodkazuje do prázdna' },
  { klic: 'store', prikaz: 'python3', argumenty: ['ios/Papayai/store.py'],
    co: 'blokátory odeslání do App Store' },
  { klic: 'stul', prikaz: 'node', argumenty: ['preview/stul.js'],
    co: 'nula přetečení a nula rozdílů povrchu telefon proti stolu' },
  { klic: 'mezery', prikaz: 'node', argumenty: ['preview/mezery.js'],
    co: 'svislé díry a vodorovné využití proti zapsanému snímku' },
  { klic: 'kompozice', prikaz: 'node', argumenty: ['preview/kompozice.js'],
    co: 'deset pravidel kompozice proti rohatce' },
];

/* Rozsah hledače vymyšlených dat. Bez argumentů projde fikce.py celé
   preview, docs, lovec i tym a vrací dnes jedničku s 38 nálezy (naměřeno
   4. 9. 2026): jsou to vlastní vzory v build.py:82 a 113, próza
   v dokumentech (docs/41-vlna18.md:1491, jméno dráhy s iniciálou) a
   vzorky, na kterých stojí zkoušky Lovce (lovec/vzorek/odpovedi.js). Zákaz z
   CLAUDE.md míří na appku a galerii a přesně ten rozsah vynucuje
   build.py, takže obal měří totéž: sestavené soubory a zdroje, ze
   kterých se skládají. V tomhle rozsahu je dnes 0 nálezů, takže brána
   něco tvrdí. Kdyby se pouštěla bez argumentů, zastavila by každý
   autonomní běh hned na druhé bráně a zbylých třináct by se nikdy
   nespustilo.

   Jméno začínající podtržítkem se přeskakuje stejně jako ve fikce.py
   (nářadí vlny, ne appka) a adresáře lenis a motion taky (cizí knihovny). */
function souboryFikce() {
  const cile = [];
  for (const jmeno of ['index.html', 'nahled/index.html']) {
    if (fs.existsSync(path.join(KOREN, jmeno))) cile.push(jmeno);
  }

  const kam = ['preview', 'preview/screens', 'preview/moduly'];
  for (const adresar of kam) {
    let jmena = [];
    try {
      jmena = fs.readdirSync(path.join(KOREN, adresar));
    } catch (e) {
      continue;
    }
    for (const jmeno of jmena.sort()) {
      if (jmeno.startsWith('_')) continue;
      if (!/\.(js|html|css)$/.test(jmeno)) continue;
      cile.push(adresar + '/' + jmeno);
    }
  }
  return cile;
}

/* Rohatky. Vypisují se jmenovitě, ať je v kódu vidět, co se maže a proč,
   a ať to jde ověřit grepem. */
const ROHATKY = ['MEZERY_ZNOVU', 'KOMPOZICE_ZNOVU', 'PRETEK_ZNOVU', 'PROMINENCE_ZNOVU'];

/* Kde hledat modul pro ty tři SQL kontrakty. Nejdřív místní závislost
   v repu, pak izolovaný prefix z `supabase/tests/README.md`, aby do
   `package.json` nedostala knihovna, kterou potřebují jen tyto tři testy.
   Nenajde-li se nic, NODE_PATH zůstane jak byl: brána pak spadne na
   chybějící modul, což je správně. Nespustený test nic netvrdí a ticho
   přeskočit by bylo přesně to, co tyto tři brány mají chránit. */
const PGLITE_PREFIX = [KOREN, path.join(os.tmpdir(), 'papayai-li-db-test')];

function pgliteNodePath() {
  for (const prefix of PGLITE_PREFIX) {
    if (fs.existsSync(path.join(prefix, 'node_modules', '@electric-sql', 'pglite'))) {
      return path.join(prefix, 'node_modules');
    }
  }
  return null;
}

function prostrediBezRohatek() {
  const e = Object.assign({}, process.env);
  for (const jmeno of ROHATKY) delete e[jmeno];
  if (!e.PLAYWRIGHT_PATH) {
    try { e.PLAYWRIGHT_PATH = require.resolve('playwright', { paths: [KOREN] }); }
    catch (_) { /* A browser child still fails closed when its dependency is absent. */ }
  }
  const pglite = pgliteNodePath();
  if (pglite) e.NODE_PATH = e.NODE_PATH ? e.NODE_PATH + path.delimiter + pglite : pglite;
  return e;
}

/** Poslední neprázdný řádek textu. To je věta, kterou brána končí, tedy
    jediný řádek, který v tabulce dává smysl.

    Čte se ze standardního výstupu, ne ze slepeného souboru. Brány si na
    chybový výstup píšou i průběh (lovec/nasucho.js tam hlásí opakovaný
    dotaz: "mozek: odpověď neprošla tvarem, ptám se znovu"), a kdyby se
    tabulka brala z konce slepeného souboru, jmenovala by tenhle průběh
    místo závěru. */
function posledniRadek(telo) {
  const radky = String(telo || '').split('\n').map((r) => r.trim()).filter((r) => r !== '');
  if (!radky.length) return '(bez výstupu)';
  return radky[radky.length - 1];
}

/** Zkrácení na šířku sloupce. Delší věta se v tabulce zalomí a tabulka
    přestane být tabulkou; celý text zůstává v souboru. */
function nakratko(text, sirka) {
  const t = String(text).replace(/\s+/g, ' ');
  return t.length <= sirka ? t : t.slice(0, sirka - 3) + '...';
}

function doba(ms) {
  if (ms < 1000) return ms + ' ms';
  return (ms / 1000).toFixed(1) + ' s';
}

function main() {
  const argv = process.argv.slice(2);
  const list = argv.includes('--list'), preflight = argv.includes('--preflight');
  if (list && preflight) { console.error('brany: zvolte list nebo preflight.'); process.exit(64); }
  const zadane = argv.filter(arg => !['--list', '--preflight'].includes(arg));
  const vybrane = zadane.length
    ? BRANY.filter((b) => zadane.indexOf(b.klic) >= 0)
    : BRANY;

  const nezname = zadane.filter((k) => !BRANY.some((b) => b.klic === k));
  if (nezname.length) {
    console.error('brany: neznámá brána ' + JSON.stringify(nezname.join(', ')) +
      '. Klíče jsou: ' + BRANY.map((b) => b.klic).join(', '));
    process.exit(64);
  }

  const label = zadane.length ? 'SUBSET: dílčí ověření, nikoli úplná release sada.' : 'FULL manifest';
  if (list) {
    console.log('INVENTORY ONLY, žádná brána nebyla spuštěna. ' + label);
    for (const b of vybrane) console.log(b.klic + ': ' + b.prikaz + ' ' + b.argumenty.join(' ') + ' | ' + b.co);
    process.exit(0);
  }
  // Který argument je skript. Odhad podle pozice platí pro prosté
  // `node soubor` a `node --test soubor`, ne pro bránu, která má mezi
  // přepínači i cestu (deno --config config soubor); ta si skript řekne
  // sama polem skript.
  const script = b => b.skript || (b.prikaz === 'deno' || b.argumenty[0] === '--test' ? b.argumenty[1] : b.argumenty[0]);
  // Povinná chybějící brána nesmí vrátit zelenou. Kontrola celé vybrané
  // sady před buildem neplýtvá časem na artefakt, který nelze ověřit.
  const chybi = vybrane.filter((b) => !fs.existsSync(path.join(KOREN, script(b))));
  if (!vybrane.length || chybi.length) {
    console.error('brany: preflight selhal; nic se nespustilo.');
    for (const b of chybi) console.error('brany: chybí ' + script(b));
    process.exit(1);
  }

  if (preflight) {
    console.log('PREFLIGHT ONLY: vybrané gate soubory existují; žádná brána nebyla spuštěna. ' + label);
    console.log('Runtime prerequisites: node, python3; Deno test vyžaduje deno na PATH. Browser gates vyžadují PLAYWRIGHT_PATH nebo installed playwright. SQL kontrakty vyžadují @electric-sql/pglite: ' + (pgliteNodePath() || 'NENALEZENO, tyto tri brany spadnou') + '.');
    process.exit(0);
  }

  const kam = fs.mkdtempSync(path.join(os.tmpdir(), 'prime-brany-'));
  const prostredi = prostrediBezRohatek();
  const radky = [];
  let kodBehu = 0;

  console.log('Brány Papayai, výstupy v ' + kam);
  console.log(label);
  console.log('');

  for (const brana of vybrane) {
    const zacatek = Date.now();
    const soubor = path.join(kam, brana.klic + '.txt');
    const argumenty = brana.rozsah ? brana.argumenty.concat(brana.rozsah()) : brana.argumenty;
    const hotovo = spawnSync(brana.prikaz, argumenty, {
      cwd: KOREN,
      encoding: 'utf8',
      env: prostredi,
      shell: false,
      maxBuffer: 64 * 1024 * 1024,
    });

    const stdout = hotovo.stdout || '';
    const stderr = hotovo.stderr || '';
    fs.writeFileSync(soubor, stdout +
      (stderr ? '\n==== chybový výstup ====\n' + stderr : ''));

    /* Brána, kterou se nepodařilo spustit, nemá návratový kód. Bere se
       jako pád, protože nespuštěná brána nic netvrdí. */
    const kod = hotovo.error ? 1 : (hotovo.status === null ? 1 : hotovo.status);
    if (hotovo.error) fs.appendFileSync(soubor, '\nbrany: ' + hotovo.error.message + '\n');
    if (hotovo.signal) fs.appendFileSync(soubor, '\nbrany: signál ' + hotovo.signal + '\n');

    radky.push({
      klic: brana.klic,
      kod: String(kod),
      posledni: posledniRadek(stdout || stderr),
      doba: doba(Date.now() - zacatek),
    });

    console.log((kod === 0 ? '  ano  ' : '  NE   ') + brana.klic + '  kód ' + kod +
      '  ' + doba(Date.now() - zacatek) + '  ' + soubor);

    /* Konec u první nenulové. Další brány by měřily appku, o které se už
       ví, že neprošla, a v autonomním běhu by jen protáhly kolo. */
    if (kod !== 0) {
      kodBehu = kod;
      for (const zbyla of vybrane.slice(vybrane.indexOf(brana) + 1)) {
        radky.push({ klic: zbyla.klic, kod: '', posledni: 'nespuštěno', doba: '' });
      }
      break;
    }
  }

  console.log('');
  console.log('| brána | kód | poslední řádek | doba |');
  console.log('| --- | --- | --- | --- |');
  for (const r of radky) {
    console.log('| ' + r.klic + ' | ' + r.kod + ' | ' + nakratko(r.posledni, 70) +
      ' | ' + r.doba + ' |');
  }
  console.log('');
  console.log(kodBehu === 0
    ? 'Všechny spuštěné brány vrátily nulu.'
    : 'Běh zastavila brána s kódem ' + kodBehu + '. Celý výstup je v ' + kam + '.');

  process.exit(kodBehu);
}

main();
