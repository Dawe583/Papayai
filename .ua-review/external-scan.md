# Externí feature scan: freelancer CRM/invoicing konkurence

Research z 28. 11. 2026. Zdroje: veřejné produktové stránky + legislativní analýzy.

## 1. Západní freelancer nástroje — moduly

| Funkce | Kdo ji má | Proč je hodnotná pro českého freelancera |
|---|---|---|
| Proposal → contract → invoice pipeline | Bonsai (kompletní převod nabídky v kontrakt a fakturu v jednom toku) | Papayai už má leady/nabídky/smlouvy odděleně; hodnota je v **navázání** řetězce, ne v jednotlivých modulech. [hellobonsai.com/software/freelancing](https://www.hellobonsai.com/software/freelancing) |
| E-sign kontraktů | Bonsai, Bloom, Fiverr Workspace (všechny nativně, bez externího DocuSign) | Český freelancer podepisuje převážně e-mailem; vestavěný jednoduchý e-sign audit trail je low-effort/high-perceived-value. [hellobonsai.com](https://www.hellobonsai.com/software/freelancing), [bloom.io](https://bloom.io/) |
| Client portal (branded hub: faktury, dokumenty, projekty, komunikace) | Bonsai, Bloom | Klient vidí stav zakázky a doklady bez e-mailových dotazů — silný diferenciátor, v ČR niche. [hellobonsai.com/client-portal](https://www.hellobonsai.com/client-portal) |
| Recurring invoices / retainer payments | Fiverr Workspace, Bonsai, iDoklad (pravidelné faktury) | IT freelance je retainer-heavy; automatická opakující se faktura + párování je core cash-flow feature. [workspace.fiverr.com/recurring-payments](https://workspace.fiverr.com/recurring-payments/) |
| Time tracking → invoice conversion | Harlow, Bonsai, Fiverr Workspace | Papayai time tracking nemá; hodinová sazba je typická pro IT kontrakty, převod záznamu do položek faktury šetří ruční práci. [meetharlow.com/features/time-tracking](https://meetharlow.com/features/time-tracking/) |
| Capacity/cash-flow forecasting | Cushion (jednoduché, zacílené čistě na freelancerské „feast or famine") | Papayai má cash forecast — validace, že je to uznávaný modul; Cushion ukazuje, že stačí jednoduchá vizualizace obsazenosti + příjmů. [cushionapp.com](http://cushionapp.com/) |
| Instant booking / scheduling | Bloom (kalendář, rezervace, doručení galerie) | Fotografové/kreativci; pro Papayai publikum (IT) málo relevantní — nulová priorita. [bloom.io](https://bloom.io/) |
| Tax estimation | Bonsai (US-centric quarterly tax) | US-specifické; český ekvivalent je paušální daň / OSSZ-VZP přehledy — viz sekce 2. |

Pozn.: Fiverr Workspace (dřív AND.CO) — plný back-office: kontrakty, faktury, platby, recurring, tasky. [help.fiverr.com](http://help.fiverr.com/hc/en-us/articles/4410092851345-Fiverr-Workspace)

## 2. Český OSVČ kontext — co je specifické

| Funkce | Kdo ji má | Proč je hodnotná |
|---|---|---|
| ISDOC / ISDOC.PDF export a import | Fakturoid (PDF s datovou vrstvou ISDOC), Money S3 | Český národní XML standard; automatické zpracování faktur u příjemce. Připravenost na e-invoicing budoucnost EU. [fakturoid.cz/podpora/faktury/isdoc](https://www.fakturoid.cz/podpora/faktury/isdoc) |
| Automatické párování plateb přes Fio banka API | Fakturoid (API pairing), iDoklad (bankovní notifikace v mobilu) | Papayai má CSV import — **API pairing je hlavní upgrade**: faktura se označí jako zaplacená sama, bez manuální práce. Fio API je zdarma a token se generuje v internetbankingu. [fakturoid.cz/podpora/parovani/fio-api](https://www.fakturoid.cz/podpora/parovani/fio-api), [idoklad.cz](https://www.idoklad.cz/vlastnosti/propojeni-s-dalsimi-sluzbami) |
| Kontrola úhrad / dlužníci | Money S3 (filtr uhrazených/neuhrazených, výpočet dlužníků) | Papayai aging to pokrývá — validace existujícího modulu. [money.cz/vlastnosti/danova-evidence-s3](https://money.cz/vlastnosti/danova-evidence-s3) |
| Paušální daň — sledování limitu pásma | Dokládek (ukazuje vyfakturováno vs. limit pásma) | 2026: 1. pásmo **9 162 Kč/měs** (sníženo zpětně od 1. 1. 2026), limity 1/1,5/2 mil. Kč podle výdajového paušálu. Klíčová bolest paušalisty: „nejsem nad limitem?" → widget „využití pásma" je unikátně česká killer feature. [dokladek.cz/pruvodce/pausalni-dan-2026](https://dokladek.cz/pruvodce/pausalni-dan-2026) |
| Přehledy OSSZ/VZP + daňová evidence | iDoklad, Money S3 (daňová evidence pro plátce i neplátce DPH) | Paušalisté přehledy nepodávají, nepaušalisté ano — evidence příjmů/výdajů jako podklad pro přehledy je realistický scope pro PWA (ne plné účetnictví). [idoklad.cz/blog](https://www.idoklad.cz/blog/osvc-kdo-to-je-a-jake-ma-povinnosti), [money-s3.cz/funkce/ucetnictvi](https://www.money-s3.cz/funkce/ucetnictvi) |
| EET / EET 2.0 | Money S3 (Pokladna a EET 2.0) | EET skončilo 1. 1. 2023, ale **vláda vrací EET 2.0 od 2027** (zákon prošel 3. čtením PS 15. 7. 2026, míří do Senátu). Týká se hlavně hotovostních tržeb — pro IT freelancera okrajové, ale pro služby/re-meslníky relevantní. Sledovat. [portal.pohoda.cz](https://portal.pohoda.cz/pro-podnikatele/eet/konec-elektronicke-evidence-trzeb-od-1-1-2023), [epostaci.cz](https://www.epostaci.cz/e-fakturace-v-cesku/) |

## 3. EU/ČR e-invoicing mandate — timeline (stav k 11/2026)

- **ČR tuzemská B2B e-fakturace: žádný zákon, návrh ani termín.** B2G povinnost platí jen na straně příjmu veřejné správy (EN 16931, zákon 134/2016 Sb., od 2016/2019). [epostaci.cz/e-fakturace-v-cesku](https://www.epostaci.cz/e-fakturace-v-cesku/) (datovaná analýza, stav 26. 8. 2026)
- **1. 7. 2030 — pevné EU datum:** směrnice ViDA (Rady (EU) 2025/516 z 11. 3. 2025) zavádí povinnou strukturovanou e-fakturaci + digitální reporting **přeshraničních** B2B transakcí v celé EU; nahradí souhrnné hlášení. Formát EN 16931. [ucto.cz/dph/vida-elektronicka-fakturace](https://ucto.cz/dph/vida-elektronicka-fakturace), [epostaci.cz](https://www.epostaci.cz/e-fakturace-v-cesku/)
- **1. 1. 2035** — deadline pro harmonizaci případných tuzemských režimů. ČR zatím nevybrala model (centrální platforma à la polský KSeF vs. decentralizovaný Peppol); ČR nemá ani národní Peppol Authority. Odhad Forvis Mazars: česká implementace nejdřív 2029 (jediný zdroj, orientační). [epostaci.cz](https://www.epostaci.cz/e-fakturace-v-cesku/)
- **Slovensko 1. 1. 2027** — povinná e-fakturace pro slovenské plátce DPH; dotkne se českých firem se slovenskou provozovnou. [epostaci.cz](https://www.epostaci.cz/e-fakturace-v-cesku/)
- **Dopad pro Papayai:** ISDOC export dnes = low-cost příprava; EN 16931/Peppol je horizon 2029–2030, ne akutní. Investor-facing claim „e-invoicing ready" je legitimní marketing, ale ne compliance nutnost.

## 4. Crypto portfolio tracker konkurence (stručně)

- **CoinGecko Portfolio** — zdarma, 10 000+ coinů, web+mobil, manuální tracking bez napojení burz. [coingecko.com/en/portfolio](https://www.coingecko.com/en/portfolio)
- **Delta (by eToro)** — multi-asset (crypto+akcie+ETF), sync burz/brokerů přes API, personalizované alerty; Pro ~$59,99/rok s advanced analytics. [delta.app/en/features](https://delta.app/en/features)
- **Trh je nasycený** (CoinMarketCap, Zerion, CoinStats…) — pro Papayai je crypto spíš retence bonus než diferenciátor; unikátní je kombinace „freelance cashflow + crypto holdings v jedné PWA". [altcoinreporter.com](https://altcoinreporter.com/best-free-crypto-portfolio-trackers-2026-coingecko-vs-coinmarketcap-vs-delta)

## Shrnutí příležitostí (priorita pro českého freelancera)

1. **Bankovní API párování plateb (Fio API)** — největší český gap vs. Fakturoid/iDoklad; nahradí CSV import.
2. **Paušální daň widget** (využití limitu pásma 2026/2027, částky 9 162/16 745/27 139 Kč) — unikátně české, žádný západní nástroj nemá.
3. **Time tracking → faktura** — standard u všech západních nástrojů, u Papayai chybí.
4. **ISDOC.PDF export** — levná příprava na ViDA 2030 + dnes užitečné pro korporátní klienty.
5. **Client portal / e-sign** — silný perceivovaný diferenciátor (Bonsai/Bloom), střední priorita.
6. EET 2.0 a domácí e-fakturační mandát jen **sledovat** (2027+), neimplementovat.
