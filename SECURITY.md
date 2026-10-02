# Bezpečnost

Papayai je soukromý pracovní nástroj pro jednoho freelancera, ne
veřejný produkt. Stejně ale v repozitáři leží věci, které by komukoli
usnadnily zabití účtu, takže se hlásí stejně jako jiná chyba.

## Jak nahlásit soukromě

Veřejné issue na chybu v bezpečnosti nepatří. Použij soukromou cestu
a počkej na odpověď, než to zveřejníš:

- **GitLab (primární hlášení):** v projektu `sitespot1/dsakapp` otevři
  **Security & Compliance → Report a vulnerability**. Zpráva jde jen
  správci projektu, nikomu jinému, a má vlastní soukromý vlákno.
- **GitHub (záložní cesta):** repozitáři `Dawe583/dsakapp` otevři
  **Security → Advisories → Report a vulnerability**, tedy soukromé
  bezpečnostní doporučení, ne issue.

V obou případech sem napiš, kterou forge a kterou věc. Když hlásíš
přes GitHub, napiš to stejnou větu i sem, ať to nezůstane viset jen
na druhé straně.

Co psát do hlášení: co útočník získá, jak to zopakovat, a případně
rovnou nález na řádku. Chybě v bezpečnosti bez popisu reprodukce
nevadí, ale oddálí opravu.

## Co do repozitáře nikdy nepatří

Tohle není seznam tajemství, která tu leží. Tohle je seznam věcí,
které tu **nikdy** ležet nemají, a když některá z nich přibude, patří
to mezi bezpečnostní hlášení, ne mezi opravu příští vlny:

- **Klíče Supabase.** `HUNT_SUPABASE_KLIC` i service klíč k databázi
  jsou tajemství, které zapisuje. Anon klíč se v aplikaci objevuje
  záměrně, ale z bezpečnostního hlediska se do repozitáře stejně nedává
  ručně; je v `.env` a do provozu se dostává z okolí.
- **Podepisovací materiál iOS.** Certifikát, profil, heslo k účtu,
  Team ID. `.ipa` z `/balicky` je záměrně **nepodepsaný** a podepíše se
  až v telefonu přes SideStore nebo AltStore; právě proto tu není žádný
  klíč. Viz `.github/workflows/obal.yml`, hlavička, proč.
- **Klíče třetích služeb.** `SERPER_KEY`, `PLACES_KEY` v Lovu hledání
  a `TYM_TOKEN` u Týmu platí na cizí penězence. Když některý z nich
  vede, je to škoda na cizím účtu, ne jen na Davidově.
- **Tokeny s právem zapisu.** Jakýkoli token, který dovolí push, jsou
  právě tím, k čemu se použije při úniku repozitáře. Tokeny v práci
  čtou, zapis dostává jen práce, která nic nestaví.

Klíče žijí v proměnných prostředí: na GitHubu v repository secrets
(v `.github/workflows/*.yml`) a v proměnné `SEO_WEBY`, na GitLabu
v **Settings → CI/CD → Variables** projektového zrcadla.

## Co kryje brána CI

Brána běží na GitHubu v `.github/workflows/`, GitLab je zrcadlí a
nedoplňuje je. Co dnes opravdu běží a co chytí:

- **`lihunt.yml` — Lov hledání.** Kontrola stropu před sběrem, sběr z
  veřejných zdrojů s prodlevami a s `robots.txt`, audit webů firem,
  zkouška nasucho a zápis do databáze. Zachytí chybu schématu v dávce
  dřív, než se z ní stanou firmy v tabulce, a chytí to, že se zvedne
  měsíční strop.
- **`seo.yml` — SEO.** Týdenní sběr seznamu webů, deterministické
  kontroly bez modelu, ověření návrhu proti schématu a offline regresní
  test publisheru.
- **`tym.yml` — Tým.** Sběr z GitHub API, validace návrhu a commit,
  který se píše, jen když je co psát.
- **`obal.yml` — Obal.** Na macOS běžci: sestavení `.app`, podpis ad
  hoc s kontrolou, `.dmg` s ověřením po připojení a `.ipa` pro telefon.
  Tady je padáka: `.ipa` se nikdy nepodepisuje.

Na GitLabu se k tomu přidávají tři analyzery ze šablon GitLabu:
SAST, Dependency-Scanning a Secret-Detection. Jsou v `.gitlab-ci.yml`
jako `include`, ne jako kopie šablon. Do zrcadla jsou převedeny jen
ty práce, ktere jdou na Linuxu a nesahaji na GitHub tokeny ani
neprobehaji pushem na chranenou vetev, takže **obal, tym a zapis v
SEO na GitLabu chybi** a jejich kryti zajišťuje GitHub.

Dnes se na GitLabu nespustí ani jedna práce: účet hlásí, že před
spuštěním jobu je potřeba ověřit totožnost. Proto je živá brána GitHub
a GitLab se nesmí čekat jako druhá kontrola.