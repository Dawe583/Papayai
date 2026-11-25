# R3: ověření a brány - stav v hlavním strome (Papayai @ main, f2260ab0)

HEAD: f2260ab0, "Merge pull request #48 from Dawe583/feature/D87-whoop-fomo", 2026-11-19 13:32:39 +0100.
Všechny důkazy uvedené níže jsou přímými výstupy měření - neměřil jsem znovu nic víc, než to, co výstupy ukazují.

## 1. Aktuální stav ověření v hlavním strome

- Build: `npm run build` -> skript `node build.mjs` (package.json:7). esbuild sloučí `src/main.jsx` do `dist/app.js` a `dist/app.css`; dash-ban (zákaz pomlcek U+2010-2015 a U+2212) je buildový samotný - build.mjs:34-37. Výstupy pisou do `dist/`; `vercel.json` (vercel.json:4-7): buildCommand `npm run build`, outputDirectory `dist`.
- Brány: **žádné v hlavním strome**. `ls preview/` -> jen `__pycache__`, `_pomlcky.py`. `git ls-files | grep -E '(^|/)(build\.py|check\.js|projdi\.js|stul\.js|shoda\.js|mezery\.js|kompozice\.js|pretek\.js)$'` -> prázdný výstup (žádný branáva je v hlavním strome nikdy nenastal).
- Testy: žádné. `npm test` není ve package.json (skripty: jen build, dev, deploy).
- CI: žádné. `ls .github/workflows tasks prime docs` -> žádné adresáře (žádný `.github/workflows` v hlavním strome). V worktree sadě existuje `.github/workflows/web.yml`.
- Playwright: `ls node_modules | grep -iE 'playwright|pglite'` -> `playwright`, `playwright-core` (závislost v hlavním strome je přítomná, brány do ní ale nejsou připojené).

## 2. Brány - kde žijí a co měří

Sady bran existují jen v worktree, ne v hlavním strome. `find . -name build.py -o -name check.js -o -name projdi.js -o -name stul.js -o -name shoda.js -o -name mezery.js -o -name kompozice.js -o -name pretek.js` -> 6x `.worktrees/*/preview/` (automations-merge, feature-apple-hig-legacy, feature-D85-architecture, interactive-workspaces, issue-7-pglite, vision-ui-rebuild). V worktreech feature-D87-whoop-fomo (služební slavnost do main) a feature-D86-greenfield není vůbec adresář preview/ - jejich vlny neměly žádné branění.

Čteme jen hlavičky (první 40-70 řádků); v rámci tohoto reportu nedokážeme přečíst všechny osm bran plně. Celková velikost bran (wc -c): build.py 106,908 B; check.js 159,495 B; projdi.js 272,623 B; stul.js 62,827 B; shoda.js 57,715 B; mezery.js 56,753 B; kompozice.js 101,165 B; pretek.js 39,382 B. Všechny sedm souborů se tenkrát dvěma začátky prodlužují (např. shoda.js:1-55, mezery.js:1-50, kompozice.js:1-50, pretek.js:1-50, stul.js:1-55, check.js:1-60, projdi.js:1-60, build.py:1-120).

Pojmenované brany a co měří (čteno z hlaviček):

1. `build.py` - Sestavení aplikace a náhledu. Sleduje `preview/screens/*.html` fragments, dash ban, inventivní-data scan (VYMYSLENA_TVARY, build.py:67-100: tvarů "Client A", "Faktura 2026/123", ICO, telefon, městský název, "H. Mereni", adresa dedikovaná atd., POVOLENE: david@dsak.tech, Dawe583@users.noreply.github.com - build.py:104-117), `node --check` pro JS, kontrola menu drift. Sám se chová jako brána per AGENTS.md D85 (preview/build.py:2268-2291 dash ban).
2. `_pomlcky.py` - Čistý scanner zakazovaných Unicode pomlcek. V hlavním strome: `preview/_pomlcky.py`, čteno celý. ZAKAZANE regex `[\\u2010-\\u2015\\u2212]`; PRIPONY (skupiny) = .css, .html, .js, .json, .md, .py, .sql, .txt, .xml, .yml, .yaml; PRESKOCIT = .git, node_modules, graphify-out, .venv, __pycache__; výstup formát `%s:%d U+%04X`; exit 2 cesta neexistuje, exit 1 počet nalezů, exit 0 čisto.
3. `check.js` - Závěrečná kontrola galerie: přetečení řádků pod lištou, místo nad lištou, rozpočet vystouplých ploch (jeden vystupující přístroj max, 18 procent), kontrast textu proti panelu v obou skinech (check.js:1-60). Měří galerii `nahled/index.html` (řádky na 302x648 rámečku), poznává směr výjimek (VYJIMKY, check.js:131-145).
4. `projdi.js` - Průchod živou appkou, tři režimy: zkušební data (vyrobData(), spuštěné za běhu, žádná data v repo od 3. září 2026), GitHub data přes /tym.json a /seo.json přes malý http server, prázdné okno. 42 pohledů (41 registrovaných + statický index), kontrola dělení nul a čtení z prázdných polí, CRM stavy vlny 18. Režimy vynutitelné příkazy `python3 preview/build.py && node preview/projdi.js` a `node preview/projdi.js noc` / `den kasa` (projdi.js:57-59).
5. `stul.js` - Stolní měřicí brána, sourozenec check.js: pět šířek 1024, 1194, 1280, 1440, 1920 při výšce 900, v obou skinech, 30 obrazovek, 11 měřených sloupců (pretec, plocha, stage, obsah, nejsirsi, bezcara, proza, elevaci, bleedL, bleedR + 2 dalších). Měření: velikosti rolů, plocha jako border, kontrast textu a vystouplých ploch. Neměří nic na stole - je to jediné místo v repo, kde se stůl měří.
6. `shoda.js` - Brána shody telefon a stůl: většinu nejběžnějšího telefonu (iPhone 16 Pro, 402x874) vs počítače (MacBook Pro 15, 1440x900), porovnává počet komponent podle těchto početů komponent. Dvě šířky, ne pět. Strojový zápis: PRISNE, shoda.js:303 - s `--prisne` je každý rozdíl vada a návratový kód 1 (shoda.js:188, 274-275).
7. `mezery.js` - Brána mezer a přetečení: tři šířky 402, 1440, 1920, dvě skiny, měří svislé díry v hlavní dráze, obsah proti šířce plochy, číslované sachová.
8. `kompozice.js` - Desátá brána: deset pravidel (mezery, osy, hustota, rovnost krajů) podle zadání oddíl 7.2; měří 3 šířky x 2 skiny x 34+ obrazovek, 14 čísel na obrazovku.
9. `pretek.js` - Brána přetékání textu vlny 18: třídy A (částečné oříznutí bez výpustky a line-clamp), B (vytekl inkoust přes border box), C (inkoust v oblouku rohu), D (mimo okno bez roleru nad sebou), E (kontejner širší než 8 B body), F (nesoustředný pár, stín a rádius na dítě mimo pilulky). Měří inkoust přes Range nad textovými uzly, plocha 0 neviditelného textu nehlásí.

Ceny běhů (z AGENTS.md D85): measured singles: stul ≈ 343,9 s, kompozice ≈ 261 s, full pretek ≈ 557 s. "Never run two gates at once, they are not deterministic."

## 3. Stav buildu a dist

- `npm run build` (hlavní strom): **exit 1**. Úplný výstup v `/tmp/papayai-build.log` (33 řádků):
  - `✘ [ERROR] Could not resolve "@supabase/supabase-js"` v `src/data/client.js:2:29`
  - `Error: Build failed with 1 error:` + výpis výjimky `at failureErrorWithLog (/Users/dawe/Developer/Claude-Projects/Papayai/node_modules/esbuild/lib/main.js:1467:25)` ... `Node.js v24.20.0`
- Důvod chyby: `node_modules/@supabase` vůbec neexistuje, `npm ls @supabase/supabase-js` -> `(empty)`. Ale package-lock.json obsahuje `"@supabase/supabase-js": "2.49.0"` (grep -m2). Šlo tedy o neinstalovanou závislost (`npm install` řeší).
- První pokus trval cca 1 s a je stejná chyba jako v druhém běhu - celý výstup je v /tmp/papayai-build.log. Druhý běh: `npm run build >/tmp/papayai-build.log 2>&1; echo "npm_exit=$?"` -> `npm_exit=1`.
- dist/ (poslední zapsaný stav, `stat -f '%m %N'` + `ls -la`):
  - `app.css` 40,369 B, mtime 1795091580, ls: Nov 19 13:33
  - `app.js` 539,651 B, mtime 1795091580, ls: Nov 19 13:33
  - `index.html` 341 B, mtime 1795044482, ls: Nov 19 00:28
  - Pozor: `index.html` je starší než `app.js`/`app.css`. build.mjs zapisuje index.html jako poslední (build.mjs:54), takže po úspěšném buildu by měl být nejnovější. Odlišit nedovedu jinak než řečené: dist není ověřen, je škvíla ze starší doby.

## 4. Stav datových adresářů (hunter, seo, tym)

- `hunter/data`: Oct 4 14:31 (mozek-nasucho/, nasucho-http.jsonl 48,252 B, surove.json 17,348 B, nasucho-utok.json 424 B); Nové soubory: nasucho-nalezy.json, nasucho-prazdno.json, nasucho-prazdny-navrh.json (Sep 21 15:55), nasucho-prime.jsonl 0 B (Sep 20 23:58).
- `seo/data`: extrakt.json 99,819 B, navrh.json 51,257 B, navrh.mereni.json 2,304 B - vše Oct 4 14:32.
- `tym/data`: nasucho-navrh.json 9,116 B, nasucho-prazdny.json 1,145 B, nasucho-tym.json 9,116 B, nasucho-utok.json 9,189 B - vše Oct 4 14:32.

## 5. GAPS - chybějící brány/testy pro nové functionality

Hlavní strom:
1. Build je rozbitý: @supabase/supabase-js není v node_modules -> `npm run build` exit 1, dist je neaktuální. (Měřeno: npm_exit=1, výstup v /tmp/papayai-build.log.)
2. Branění v hlavním strome je nulové (0 bran, 0 npm test, 0 CI). Memory konvence "Gates: build.py, check.js, projdi.js, stul.js, shoda.js, mezery.js, kompozice.js, pretek.js --prisne" je pro hlavní strom zastaralá: brány žijí jen v worktree sadech.
3. Novější vlny nemají pokrytí: feature-D87-whoop-fomo (služební slavnost do main) a feature-D86-greenfield - prázdné preview/, nemají žádné branění.
4. Žádná brána pro nové stavy jako CRM vlna 18, ios ani support pásmo podobně jako projdi.js z worktree sady.

Worktree sada (feature-D85): 95 bran v prime/brany.js (BRANY:67-215; `node prime/brany.js --list`), 21 pro preview/ Playwright přímo, 6 Apple gates share apple-gate-journey.cjs (AGENTS.md D85). Dvojtý sestavovací systém (esbuild -> dist/, python3 preview/build.py -> /index.html + /nahled/index.html + sw.js) bez zcela společného bodu.

## 6. Doporučení budoucí strategie verifikace

1. Hned: `npm install` (package-lock má @supabase/supabase-js 2.49.0), potom `npm run build` -> ověřit exit 0. Dist se zaktualizuje.
2. Standardizovat branění do hlavního strome: přenést worktree sadu (prime/brany.js + brany v preview/), nebo rozhodnout pro jeden systém (např. python preview/build.py + prime/brany.js) a zrušit esbuild/dist/ cestu. Musí být manifest v hlavním strome.
3. Přidat do package.json: `npm test` skript (vzhled-test.js per AGENTS.md D85) a CI workflow (jako .github/workflows/web.yml v worktree sadě).
4. Čerpat z AGENTS.md D85 "What counts as done": `node prime/brany.js` exit 0 dvakrát po sobě, konvence "Every claim carries file:line", nejsou v kódu rozhazovány nepojmenované meze, žádné rozdíly v "kódu předešlých bran".
5. Měření bran: cca 300-600 s per brána (stul 344 s, kompozice 261 s, přek 557 s), celý set před novým složením cca 30 minut.
6. Nové functionality -> přidávat bránu do BRANY (AGENTS.md D85: "Brány se přidávají, ne povoluji"), brána nemusí být spuštěna vám, ale musí existovat v manifestu.

## 7. Evidence (příkazy a výstupy, změřené dnes)

- `npm run build` (hlavní strom): `npm_exit=1`, celý výstup /tmp/papayai-build.log (33 řádků): `✘ [ERROR] Could not resolve "@supabase/supabase-js"` src/data/client.js:2:29, `Error: Build failed with 1 error`, Node.js v24.20.0, stack v node_modules/esbuild/lib/main.js:1467,926,924,951.
- `ls node_modules/@supabase` -> prázdný výstup. `npm ls @supabase/supabase-js` -> `papayai@2.0.0` + `(empty)`.
- `grep -m2 '"@supabase/supabase-js"' package-lock.json` -> `"@supabase/supabase-js": "2.49.0"` (dvakrát, ve závislostích).
- `git ls-files | grep -E '(^|/)(build\.py|check\.js|projdi\.js|stul\.js|shoda\.js|mezery\.js|kompozice\.js|pretek\.js)$'` -> prázdný výstup.
- `find . -name build.py -o -name check.js -o -name projdi.js -o -name stul.js -o -name shoda.js -o -name mezery.js -o -name kompozice.js -o -name pretek.js` -> 6x `.worktrees/*/preview/*` (výše vyjmenovány).
- `ls .github/workflows tasks prime docs` -> prázdné výstupy (žádné adresáře).
- `ls node_modules | grep -iE 'playwright|pglite'` -> `playwright`, `playwright-core`.
- `stat -f '%m %N' dist/*` + `ls -la dist/`:
  - `dist/app.css` 40369, mtime 1795091580, Nov 19 13:33
  - `dist/app.js` 539651, mtime 1795091580, Nov 19 13:33
  - `dist/index.html` 341, mtime 1795044482, Nov 19 00:28
- `ls -la hunter/ hunter/data seo/data tym/data` -> data adresáře a souborové velikosti (v ýše uvedených odstavcích).
- Stav ostatních bran nebyl spuštěn (read-only omezení). Při reálném běhu by se měly spustit: check.js, projdi.js, stul.js, shoda.js, mezery.js, kompozice.js, pretek.js a jejich časy zaznamenat.
