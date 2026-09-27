# Vnější rizika a omezení — stav k 27. září 2026

Metoda: oficiální dokumentace (LinkedIn, Supabase, Apple, NVIDIA) přes `read` a textový render
`r.jina.ai`; `linkedin.com` a `build.nvidia.com/pricing` nejsou z tohohle stroje dosažitelné
přímým TLS (chyba 35), obsah byl ověřen renderem téže stránky. Tvrzení o repu ověřeno
`grep`/`bash`. Kde zdroj chybí, je to `NEVÍM`.

## 1. LinkedIn

**Co platí teď.** User Agreement účinné od **3. 11. 2025** —
https://www.linkedin.com/legal/user-agreement : 8.2.2 zákaz scrapingu profilů a dat, 8.2.3 obcházení limitů, 8.2.16 „unreasonable load".
- **8.2.4 zákaz „Copy, use, display or distribute any information … obtained from the Services, whether directly or through third parties (such as search tools or data aggregators or brokers), without the consent of the content owner".**
- **8.2.13 zákaz „Use bots or other unauthorized automated methods to access the Services, add or download contacts, send or redirect messages".**
- Help „Automated activity" — https://www.linkedin.com/help/linkedin/answer/a1340567 zakazuje software i rozšíření, která „scrape … or automate activity on LinkedIn's website", a omezení účtu popisuje jako reálný důsledek. Professional Community Policies — https://www.linkedin.com/legal/professional-community-policies : „Do not use the invitation feature to send promotional messages to people you don't know".

**Co z toho plyne.** 1) `lihunt/` se scrapingu vyhýba — hledání přes `POST https://google.serper.dev/search` s `site:linkedin.com/in` (`lihunt/sber.js:482,886,909`), text profilu přes Serper scraper `https://scrape.serper.dev` (`lihunt/profile-research.js:68`), záměr zapsaný v `lihunt/sber.js:5` a `lihunt/README.md:24-26`. Problém není 8.2.2, ale 8.2.4: obsah cizího profilu se ukládá do `li_leads` přes třetí stranu. Odmítnutí authwallu (`lihunt/profile-research.js:71`) není souhlas vlastníka obsahu.
2) `pomocnik/` je přesně 8.2.13: `pozvi` klikne Connect a „Send without a note" (`pomocnik/prohlizec.js:60-82`), `zprava` klikne Send (`pomocnik/prohlizec.js:96-119`), přes přihlášenou relaci (`pomocnik/prohlizec.js:40`, `linkedin-login.js:14-15`). `headless:false` právní charakter nemění. Riziko nese **Maxův osobní účet**.

**Zda se to v repu liší — ano, proti sobě.** `docs/09-agent.md:391-392` má červené pásno „zadrátované do kódu": „Červené, nikdy. Cokoli za přihlášením, cokoli s anti-bot ochranou, LinkedIn, Facebook." `pomocnik/prohlizec.js` je porušuje. `docs/36-leadautomatizace.md:238-242` („postavit LinkedIn robota do téhož repozitáře … je to jeho zrušení") mluví o **Cestě 1** (GitHub Actions), ne o pomocníkovi. **Nikde v repu není zapsáno, že pomocník je vědomá výjimka** — chybějící rozhodnutí vlastníka, ne chyba kódu. `docs/linkedin-automation-verification.md:63-66` přiznává, že reálné odeslání ani odpověď nebyly ověřeny, takže riziko je zatím nulové.

## 2. Supabase a Postgres

**Co platí teď.**
- RLS — https://supabase.com/docs/guides/database/postgres/row-level-security : „Set `search_path = ''` on every `security definer` function and schema-qualify the names inside it"; „A `security definer` function in an exposed schema is callable over the Data API with the creator's privileges. **Never create one in a schema listed under "Exposed schemas"**"; „Adding policies doesn't remove them" (defaultní granty `anon`/`authenticated` je nutné `revoke` + zúžit); view obcházejí RLS, bezpečně přes `with(security_invoker = true)`; „The JWT-based `service_role` key is a legacy alternative. Prefer a secret key."
- API keys — https://supabase.com/docs/guides/getting-started/api-keys : **„Supabase is deprecating the `anon` and `service_role` keys by the end of 2026"** (zbývá asi čtvrtletí); secret key „Never put one in a browser, a shipped application, or source control" a nikdy „Over chat, email, or SMS"; v Edge Function `JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS'))['default']`, zatímco `SUPABASE_SERVICE_ROLE_KEY` je „on the deprecated path".
- PAT mimo CI — https://supabase.com/docs/reference/cli/supabase-login : `supabase login` padá na plaintext `~/.supabase/access-token`; „in a CI environment, you may skip login by specifying the `SUPABASE_ACCESS_TOKEN` environment variable".

**Co z toho plyne.** Repo už dělá správnou věc: těla jsou v `private` schématu, veřejné funkce invoker (`20260907211436_quant_security_integrity_hardening.sql:126-131,215-216`); `public.prirad_vlastnika` je `security definer` + `revoke` od `public,anon,authenticated`, `grant` jen `service_role` (`20260926180000_vlastnictvi_dat.sql:463-466,540-543`) — tím je věta „nikdy SECURITY DEFINER v exponovaném schématu" neutralizovaná. Zbývá legacy key cesta: `supabase/functions/li-discovery/index.ts:9`, `hunter/databaze.js:5,11`, `lihunt/zapis.js:68,70,86`.

## 3. Edge limity

**Co platí teď** (https://supabase.com/docs/guides/functions/limits): Maximum Memory 256 MB; **wall clock Free 150 s / Paid 400 s**; **Maximum CPU Time 2 s**; **Request idle timeout 150 s** (504); velikost funkce 20 MB přes CLI / 5 MB serverově; porty 25 a 587 zakázané.

**Co z toho plyne.** `supabase/functions/li-discovery/index.ts:119` má `setTimeout(..., 145000)` s komentářem „Hosted Edge Functions must answer within 150 s". **Správné a konzervativní**: idle timeout 150 s platí na všech plánech, takže 145 s sedí i na placeném (wall clock 400 s se jí netýká). `li_nvidia_exchange` obchází strop přes `pg_net` s timeoutem 600 000 ms (`20260919260000_li_nvidia_long_queue.sql:3,21-27`) — nutné a v pořádku.

## 4. iOS a App Store

**Co platí teď.** Review Guidelines — https://developer.apple.com/app-store/review/guidelines/ : **2.5.14** „must request explicit user consent and provide a clear visual and/or audible indication when recording … This includes any use of the device camera, microphone"; **4.2** „should include features, content, and UI that elevate it beyond a repackaged website"; **5.1.1(i)** odkaz na zásady v metadatech i v appce, **(iii) Data Minimization**. Privacy manifest — https://developer.apple.com/documentation/bundleresources/privacy-manifest_files : povinné `NSPrivacyTracking`, `NSPrivacyTrackingDomains`, `NSPrivacyCollectedDataTypes`, `NSPrivacyAccessedAPITypes`. SDK seznam s povinným manifestem a podpisem — https://developer.apple.com/support/third-party-SDK-requirements/

**Zda se to v repu liší.** Mikrofon **hotový**: `NSMicrophoneUsageDescription` (`ios/Papayai/Papayai/Info.plist:46-47`) + `requestMediaCapturePermissionFor` (`ios/Papayai/Papayai/PapayaiApp.swift:384-393`) — ale **`docs/29-appstore.md` mikrofon nezmíněno vůbec** (grep `mikrofon` = 0), plán 2.5.14 nepokrývá. Privacy manifest **hotový a bránou ověřený** (`PrivacyInfo.xcprivacy:10-13,25-26,39-65`, `ios/Papayai/store.py` oddíl 6–7); žádné SDK ze seznamu Apple v projektu není (`ios/Papayai/Papayai.xcodeproj/project.pbxproj:27-28` prázdná `PBXFrameworksBuildPhase.files`, `:75-76` prázdné `dependencies`, 0 výskytů `XCRemoteSwiftPackageReference`). Podpis **otevřený**: `CODE_SIGN_STYLE = Automatic`, `DEVELOPMENT_TEAM = ""` (`ios/Papayai/Papayai.xcodeproj/project.pbxproj:229-230,258-259`), žádný entitlements soubor (glob `**/*.entitlements` = 0) — to je NAT-06, `tasks/todo.md:1307-1315`, **blocked**. 4.2 je nevěřitelné a `docs/29-appstore.md:103-104` to přiznává sám („Záruku nedá nikdo"). `NEVÍM`, zda Apple pro tento typ vyžaduje `WKAppBoundDomains` — v repu to slovo není ani jednou a bez entitlements souboru to nelze deklarovat.

## 5. Modely a rozpočet

**Co platí teď.** https://build.nvidia.com/nvidia/nemotron-3.5-lightning-30b-a3b (aktualizováno 2026-08-11): 30B / 3B active, kontext až 1M, licence OpenMDW 1.1, **verze `1.0-preview` (08/11/2026)**, „governed by the NVIDIA API Trial Terms of Service". FAQ téže stránky: „free to prototype with"; „The free tier runs on rate limits — up to **40 requests per minute (RPM)** for most models, with **no per-token billing**". **NVIDIA API Trial ToS, revize September 19, 2025** — https://assets.ngc.nvidia.com/products/api-catalog/legal/NVIDIA%20API%20Trial%20Terms%20of%20Service.pdf
- **1.2** trial jen „for limited trial purposes only and **without use of the API Service or Generated Content in production**".
- **1.3 (Pre-Release)** „not intended for use in production or business-critical systems"; „NVIDIA may also choose to **abandon development and terminate the availability of a pre-release service at any time without liability**".
- **4.3** „you will not upload any **personal information relating to an identifiable individual** … unless expressly permitted by an API Service" (totéž 2.6(a)).
- **8** „may at any time change, discontinue, or deprecate any part, or all, of the API Service"; **11.2** právo užívat „terminates automatically"; 12 No Warranties; **13.2 limit odpovědnosti 10 USD**.

**Co z toho plyne.** 1) **Nula ceny není nula spotřeby** — `docs/rebuild/1.0.1-operations-audit.md:185` to už píše („Nevykazovat nulovou cenu jako nulovou spotřebu nebo SLA"), repo zde předbíhá oficiální text; číslo **40 RPM** v repu není. 2) **Bod 4.3 je nejzávažnější a nikde v repu není řešen**: `lihunt/profile-research.js` posílá do `integrate.api.nvidia.com` text LinkedIn profilu reálné osoby (`lihunt/profile-research.js:38,68,110,118`); totéž `li_nvidia_exchange` (`20260919260000_li_nvidia_long_queue.sql:12,18-20`). 3) **Bod 1.2 + 1.3 se dotýká `hunter/mozek.js`**, drží pevně jeden preview model (`hunter/mozek.js:12-13`) s nulovým fallbackem; `docs/13-prime-agent.md:21-23` už zaznamenalo `deepseek-ai/deepseek-v4-flash-0731` → HTTP 410, konec `2026-09-21T08:00:00Z` — bod 8 v praxi, šest dní před dneškem. 4) `NEVÍM`: NVIDIA nemá `build.nvidia.com/docs/model-deprecation-policy` (404 při ověření 27. 9. 2026), výpovědní lhůta před odpojením modelu tedy prokazatelně není.

## Rizika vyřešená v repu správně
- Žádné scraping ani autentizované relace v `lihunt/` a `hunter/` (0 výskytů `li_at`, `csrfToken`, `voyager`, `JSESSIONID` v repu); fail-closed odmítnutí authwallu.
- Žádné tajemství v repu: `.env` obsahuje jen `SUPABASE_ACCESS_TOKEN`, `VERCEL_TOKEN`, `SUPABASE_PROJECT_REF`; `.env*` je v `.gitignore:58`; grep `sbp_[A-Za-z0-9]{20,}` / `eyJ[A-Za-z0-9_-]{40,}` / `nvapi-…` přes trackované soubory = **0 hitů**. API klíče žijí v Supabase Vaultu (`20260919220000_li_backend_secrets.sql:8-10,12-13`).
- `public.prirad_vlastnika` revoke od public/anon/authenticated, grant jen service_role (`20260926180000_vlastnictvi_dat.sql:540-543`); `li_claim_hunt` odňatý i service_role.
- 145 s je správná rezerva proti limitu 150 s; NVIDIA jde přes `pg_net`, ne přes Edge Function. `hunter/bezmodelu.js:11-13` výslovně odmítá být produkčním fallbackem.

## Rizika otevřená
1. `pomocnik/prohlizec.js` proti `docs/09-agent.md:391-392` — chybí rozhodnutí vlastníka.
2. Uchovávání obsahu cizích profilů (LinkedIn 8.2.4) a posílání osobních údajů do NVIDIA free trial (ToS 4.3).
3. Legacy `service_role` / `SUPABASE_SERVICE_ROLE_KEY` — deprecated do konce 2026.
4. Podpis a entitlements pro iOS — NAT-06 blocked.
5. `docs/29-appstore.md` nezná Guideline 2.5.14 (mikrofon) ani 4.2 jako rozhodnutí.
6. `docs/16-backlog.md` ani `tasks/todo.md` neobsahují bod o riziku účtu LinkedIn ani o NVIDIA ToS 4.3. **Oba jsou v tomto dokumentu vymyšlené, v repu opory nemají.**

## Tři věci, které je potřeba udělat
1. **Rozhodnutí člověka.** Je `pomocnik/` vědomá výjimka z červeného pásma `docs/09-agent.md:391-392`, a má se to zapsat do `docs/09-agent.md` a `docs/16-backlog.md`? Dokud to není, každá práce na Lovu staví na chybějícím rozhodnutí a nese cizí osobní účet.
2. **Bez člověka — práce.** Přesun z legacy klíčů na `sb_secret_…` + `SUPABASE_SECRET_KEYS` v `supabase/functions/li-discovery/index.ts:9`, `hunter/databaze.js:5,11` a `lihunt/zapis.js:68,70,86`. Dokumentace to vyžaduje do konce 2026, rozhodnutí není potřeba.
3. **Bez člověka — práce.** Doplnit Guideline 2.5.14 do `docs/29-appstore.md` (mikrofon: `Info.plist:46-47` + `PapayaiApp.swift:384-393`) a srovnat tvrzení `PrivacyInfo.xcprivacy:28-38` / `docs/29-appstore.md:144-146` („localStorage a IndexedDB se do štítků nehlásí") s `docs/rebuild/1.0.1-operations-audit.md:240`, který to popírá. Vlastníkem je NAT-05 (`tasks/todo.md:1293-1301`), kde už stojí.

## Ověřeno vs domněnka
**Ověřeno v repu** `cesta:řádek`: všechny citace výše. **Ověřeno externě URL a datem**: všechny věty v „Co platí teď". **Domněnka, ne ověřeno**: že `lihunt/` ukládá jen text zachycený Serperem (závisí na tom, co vrátí `scrape.serper.dev` v den běhu); že `pomocnik/` nikdy nešel do produkčního odesílání (tvrdí `docs/linkedin-automation-verification.md:63-66`, externě neověřitelné); že Apple pro tento typ `WKAppBoundDomains` nevyžaduje.
