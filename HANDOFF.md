# Úkol: Auth — odstranit demo výběr 3 účtů a vynutit reálné přihlášení

Pracuješ v worktree `/tmp/wt-auth` (Papayai, finance PWA, single-file vanilla JS app). Načti si `AGENTS.md` v kořeni repozitáře (a `docs/16-backlog.md` pro kontext dle potřeby).

## Kontext appky
- Real Supabase auth se MI fungující email+heslo: `preview/ucet.js` (modul `window.Etalon.ucet`, metody `prihlas/mam/kdo/zmenHeslo`), obrazovka `preview/screens/34-prihlaseni.html`. Token relace sedí v localStorage.
- Brána v `preview/app.js`: `BRANA` + `prvniPohled(prvni, zHashe)` → když `BRANA && U() && !U().mam()` vrací `'prihlaseni'`. Komentář v `preview/sklad.js` (kolem řádku 215) říká, že BRANA je zatím `false`, protože chybí jeden reálný přihlašovací test.
- **DEMO PŘEPÍNAČ = lokální identita "kdo je u zařízení"**: `nastaveni.ja` (data.js `ja()`, výchozí `david`), `nastaveni.lide` = `[{id:'max',jm:'Max'},{id:'david',jm:'David'},{id:'oliver',jm:'Oliver'}]`. Kdokoli si na přístroji přepne identitu bez reálného authu. Místa: `preview/screens/13-nastaveni.html` (radio `data-akce="ja" data-kdo="max|david|oliver"`), `preview/moduly/50-system.js` (`data-akce="ja"` picker), `preview/moduly/74-ucet.js` a `preview/moduly/10-cas.js` (volič `kdo`), plus medailon.

## Cíl (přesně)
1. ODSTRAŇ demo výběr ze 3 účtů (David/Max/Oliver) jako lokální přepínač identity — žádná cesta, kde si kdokoli zvolí identitu bez reálného přihlášení. Odstraň radio picker na Settings a ostatní lokální "kdo je u zařízení" ovladače, pokud slouží jen demo přepínání.
2. Identita = přihlášený Supabase uživatel. `ja()`/data attribution se řídí přihlášeným účtem, ne lokálním `nastaveni.ja`.
3. VYNUT PŘIHLÁŠENÍ: když se appka otevře a není platná relace, směřuje na Přihlášení a NEPUSTÍ dál. Po odhlášení jde zpět na Přihlášení. Bránu zapni tak, aby platila pro všechny, kdo nejsou přihlášeni.

## Omezení
- Nespouštěj celé brány. Jen `python3 preview/build.py > /tmp/b-auth.txt 2>&1; echo $?` musí být 0 (a hlídej, že nenastane `chybí fragmenty` apod.).
- Nesahej na ikony ani grafy. Pracuj výhradně v `/tmp/wt-auth`.
- Commitni v worktree s identitou Dawe583 (`git -C /tmp/wt-auth config user.name Dawe583; ... email 62934141+Dawe583@users.noreply.github.com`).
- **POCTIVOST:** reálný live Supabase test tu nejde (nemám klíče). Nastav kód tak, aby brána byla zapnutá a fungovala, a na konci napiš přesně, co ještě potřebuje Davidův přihlašovací test / jaké klíče (Supabase URL + anon key) si uživatel musí doplnit.

## Akceptance
- build EXIT 0.
- Bez přihlášení se appka otevře na Přihlášení a nepustí dál.
- Žádný ovladač neumožní lokálně vybrat David/Max/Olliera.
- Identita v datech = přihlášený uživatel.

Na konci odevzdej: seznam změněných souborů, co přesně bylo odstraněno, a co zbývá k ověření na Davidově přístroji.