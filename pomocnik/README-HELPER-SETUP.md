# Pomocník na Windows

Spusťte běžný PowerShell ze složky repozitáře, **bez správce**:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\pomocnik\windows\install-helper.ps1 -Ucet max -Browser msedge
```

`max` nahraďte ID své schránky v Accounts. Potřebujete Node 22 nebo novější,
nainstalovaný Edge a složky `pomocnik/` a `zpravy/` vedle sebe.
Instalátor používá současný repozitář; soubory nikam nekopíruje.

Skript nainstaluje závislosti přes `npm ci`, zeptá se na Project URL a veřejný
klíč stejné databáze jako Papayai a ověří uloženou relaci. Pokud chybí,
vyžádá si email a skrytě heslo. Přihlášení zároveň přiřadí zvolenou schránku
vašemu Papayai uživateli. Heslo se neukládá a po přihlášení se odstraní
z prostředí i dočasné paměti instalátoru.

Vytvoří a spustí úlohu `PapayaiHelper-<schránka>-<SID uživatele>` pro současného
uživatele při přihlášení k Windows. Úloha má běžná oprávnění, vyžaduje
přihlášenou desktopovou relaci a nedovolí dvě souběžná spuštění. Plánovač spouští přímo Node s JSON
konfigurací; neexistuje mezilehlý PowerShell proces, který by po zastavení
úlohy mohl nechat samotného pomocníka běžet.
Instalátor nestahuje NSSM, nevytváří službu a žádnou starou službu nemaže.
Je-li stará služba právě spuštěná, instalaci zastaví s pokynem ji vypnout.

**Výchozí režim je náhled:** fronta se pouze čte, do Papayai se zapisuje
přítomnost pomocníka. LinkedIn se neotevírá a zprávy se neposílají.
Veřejná konfigurace leží v `pomocnik/profil/windows-<schránka>.json`;
neobsahuje heslo. Spouštěč ji čte jako JSON, nikdy jako shellové příkazy.

## Vyhledávání a analýza v Papayai

Od 19. září 2026 běží vyhledávání, načtení profilů a příprava zpráv na
backendu Papayai. Počítač s pomocníkem nemusí být při hledání zapnutý.
V Automations otevřete Configure discovery backend: Serper, Google Places a
NVIDIA Build API klíč. Analýza používá pevně zvolený model `z-ai/glm-5.3-flash`.
Klíče se ukládají šifrovaně do Supabase Vault;
formulář vrací pouze stav nastavení, nikdy uloženou hodnotu.

V Save hunting settings zvolte služby, oblasti, interval, schránku a rozpočty.
Hunting zapíná hledání, Invites a Messages řídí automatické odesílání.
Pro ručně schvalované zprávy mohou oba odesílací autopiloty zůstat vypnuté.
Run discovery now vyžádá běh backendu. Plánovač kontroluje interval každých
pět minut; bez nakonfigurovaného modelu nic placeného nespouští.

Pomocník klíče vyhledávání ani modelu nepotřebuje a již je nenačítá.
Starý přepínač `--discover` pouze hlásí přítomnost bez odesílání.
Pro doručení ručně schválených zpráv použijte živý režim níže.
Každý kolega má vlastní účet Papayai, přiřazenou schránku a vlastní
přihlášení k LinkedInu. Pomocník nepřebírá frontu cizí schránky.

## Zapnutí živého režimu

Nejdřív připravte domluveného testovacího příjemce a projděte
[kontrolu živého odeslání](README.md). Pak spusťte stejný instalátor s `-Zive`:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\pomocnik\windows\install-helper.ps1 -Ucet max -Browser msedge -Zive
```

Otevře se samostatný profil prohlížeče pro tuto schránku. Přihlaste správný
LinkedIn účet, ověřte jeho identitu a okno zavřete. Instalátor teprve potom
spustí úlohu živě. Globální stopka, autopilot, schvalování a fronta zůstávají
v Papayai. Počítač musí být zapnutý a uživatel přihlášený.

Lze zvolit `-Browser chrome` nebo `-Browser chromium`; poslední volba
stahuje oficiální Chromium přes Playwright při zapnutí živého režimu. Pro změnu zpět na náhled spusťte
instalátor bez `-Zive`. Před aktualizací zastaví pouze vlastní úlohu stejné
instalace; cizí nebo jinak nastavené úlohy nepřepisuje. Po zastavení čeká
až 20 sekund na skutečné uvolnění profilu před obnovou přihlášení. Pokud
profil zůstane obsazený, instalaci přeruší a zámek neobchází.

## Správa a kontrola

```powershell
Get-ScheduledTask -TaskName 'PapayaiHelper-*'
# Presny nazev ulohy vypise instalator:
Stop-ScheduledTask -TaskName 'PRESNY-NAZEV'
Start-ScheduledTask -TaskName 'PRESNY-NAZEV'
Get-Content .\pomocnik\denik.log -Tail 30
```

Samotné lokální předpoklady lze ověřit bez instalace, zápisů, přihlášení
nebo vytváření úloh:

```powershell
.\pomocnik\windows\install-helper.ps1 -Ucet max -OveritJen
```

Po `git pull` znovu spusťte instalátor se stejným režimem. Tokeny a oddělené
LinkedIn profily v `profil/` zůstávají. Proměnná `POMOCNIK_PROFIL` může ukázat
na existující soukromý profil mimo repozitář; instalátor uloží tuto cestu do
místní konfigurace úlohy.

## Linux a macOS

Soubory v `systemd/` a `macos/` jsou šablony pro zkušené uživatele. Živý
prohlížeč potřebuje přihlášenou desktopovou relaci; systémová služba bez plochy
slouží pouze pro náhled. Pro živý běh spusťte `node pomocnik/smycka.js --live`
v uživatelské desktopové relaci podle [README](README.md).

Pomocník i přihlašovací skripty zamykají celý soukromý profil přes místní
OS zámek na loopback portu. Druhý proces skončí před čtením/obnovením tokenu.
Při násilném ukončení proces uvolní zámek automaticky; žádný PID soubor
nezůstane. Kolize s jinou místní službou se ohlásí jako obsazený zámek.
