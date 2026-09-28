> Aktuální rozdělení práce (19. září 2026): hledání přes Serper/Places,
> čtení profilů a analýza běží na backendu Papayai. Pomocník na PC pouze
> doručuje schválené zprávy a kontroluje odpovědi ve své LinkedIn relaci.
> Starší popis místního discovery níže je nahrazen
> [aktuálním nastavením](README-HELPER-SETUP.md).

# Pomocník LinkedIn na vlastním PC

Papayai řídí účty, schvalování a frontu v jedné Supabase databázi. Pomocník
na PC vlastníka vykonává úlohy v jeho místním přihlášeném prohlížeči.
Nejdřív aplikujte všechny SQL migrace v pořadí, včetně migrace s funkcemi
`li_bind_account`, `li_begin_job` a `li_finish_job`. Staré schéma živý běh odmítne.

## Instalace (PowerShell)

Na Windows lze vše připravit jedním [instalačním příkazem](README-HELPER-SETUP.md)
bez oprávnění správce. Níže je ruční postup.

Zkopírujte `pomocnik/` i sousední `zpravy/` a `lihunt/`; potřebujete Node 22 nebo novější.

```powershell
npm --prefix pomocnik ci
npm --prefix pomocnik exec playwright install chromium
$env:POMOCNIK_URL='https://VAS-PROJEKT.supabase.co'
$env:POMOCNIK_KLIC='VAS-VEREJNY-ANON-KLIC'
$env:POMOCNIK_UCET='ID-UCTU-Z-ACCOUNTS'
$env:POMOCNIK_EMAIL='VAS-EMAIL-DO-PAPAYAI'
$env:POMOCNIK_HESLO='VAS-HESLO-DO-PAPAYAI'
node pomocnik/prihlas.js
Remove-Item Env:POMOCNIK_HESLO
node pomocnik/linkedin-login.js
```

V otevřeném prohlížeči se osobně přihlaste k LinkedIn účtu, který odpovídá
zvolenému účtu v Papayai. Potom prohlížeč zavřete. Přihlašovací údaje LinkedIn
pomocník nezná; session zůstává v `pomocnik/profil/prohlizec/ID-UCTU/` na tomto PC.
Každý používá vlastní Papayai přihlášení. Přihlášení (a kontrolně živý start) atomicky přiřadí dosud
nepřiřazený účet tomuto uživateli; cizí přiřazený účet databáze odmítne.

## Kontrola a spuštění

```powershell
node pomocnik/nasucho.js
npm --prefix pomocnik test
node pomocnik/smycka.js
```

Výchozí režim jen čte frontu a zapisuje přítomnost pomocníka. Nespotřebuje
úlohy, nepřepíná jejich stavy, neplánuje follow-upy a neotevírá LinkedIn.
Ctrl+C ukončí proces. Živý režim spustíte explicitně:

```powershell
node pomocnik/smycka.js --live
```

První živou úlohu zadejte v Papayai pro domluveného testovacího příjemce,
s vypnutým autopilotem. Sledujte viditelný prohlížeč, potvrďte přijetí na
straně příjemce a stav `done` v Sends. Totéž ověřte pro zprávu a odpověď.
Selektory byly ověřeny na lokálních browserových fixtures; aktuální živé
LinkedIn UI s vaším účtem musí projít touto kontrolou. Nejednoznačné prvky,
odhlášení či změny UI jsou chyby, nikoli úspěšná odeslání.

## Vyhledávání a koncepty bez odesílání

Pro automatické vyhledání člověka, analýzu a přípravu návrhu v Papayai spusťte:

```powershell
node pomocnik/smycka.js --discover
```

Tento režim spouští pouze discovery řízené nastavením Papayai. Nevstupuje do
odesílací fronty a neotevírá LinkedIn ani při zapnutém odesílacím autopilotu.
V Papayai zapněte vyhledávání a vyberte tuto schránku jako vykonavatele;
autopilot pozvánek i zpráv může zůstat vypnutý. Zdroje, cíle a případné
vyhledávací API klíče se řídí návodem `lihunt/`. Stav pomocníka zobrazuje
„vyhledavani, bez odesilani“. Na Windows použijte instalátor s `-Vyhledavat`.

## Chování

- Jeden proces a jeden profil na PC. Nespouštějte současně login a smyčku.
- Ručně schválené zprávy nevyžadují autopilot a mohou odejít kdykoli, i o víkendu.
  Automatické pozvánky pro ověřené leady také mohou odejít kdykoli. Globální stopka,
  stav spojení a databázové limity se kontrolují před kliknutím v prohlížeči.
  Vyčerpané pozvánky neblokují zprávy.
- Rezervace proběhne těsně před odesláním. Potvrzená akce a posun leadu se
  zapisují atomicky až po pozorování výsledku v prohlížeči.
- Nejasný výsledek nebo pád procesu se automaticky neopakuje. Ověřte
  konverzaci/pozvánku ručně; místní doklady pokusů jsou v `profil/doklady/`.
  Novou úlohu zadávejte až po vyloučení již doručené zprávy.
- Odpovědi se párují podle odkazu na profil, nikdy pouze podle jména.
  Nalezená odpověď zastaví follow-upy a čeká na kontrolu v Replies.
- Checkpoint znamená stop a 24hodinovou pauzu uloženou i přes restart.
  Pomocník neobchází ověření, CAPTCHA ani omezení účtu.
- Přítomnost se hlásí i mimo pracovní dobu. Token Supabase se obnovuje při
  vypršení; chyby připojení ani ztracená odpověď na rezervaci neopakují klik.

Browserové testy mohou použít instalovaný Edge bez stahování Chromium:
`$env:POMOCNIK_TEST_BROWSER='msedge'; npm --prefix pomocnik test`.
Živý pomocník standardně používá vlastní Chromium profil.

Pokud stažení Chromium selže, lze použít nainstalovaný Edge nebo Chrome:
`$env:POMOCNIK_BROWSER='msedge'` (případně `chrome`). Nastavte stejnou hodnotu
pro přihlašovací skript i smyčku. I zde používá pomocník vlastní místní profil.

Každá schránka má samostatný profil prohlížeče. V přihlašovacím okně
ověřte, že zobrazený LinkedIn profil skutečně patří vybranému ID schránky;
Supabase vlastnictví samo neurčuje, kdo je přihlášený na LinkedInu.

## Odesílání bez dozoru přes noc a o víkendu

Výchozí úloha z `windows/Instaluj-Ulohu.ps1` má jediný spouštěč, přihlášení
do Windows, a principal `LogonType Interactive`. To je správné pro ruční
spuštění a špatné pro posílání ve tři ráno v neděli: po restartu počítače bez
přihlášení se úloha nespustí vůbec a do rána nic nepojde.

Pro nepřetržitý chod je tu `windows/Nepretrzite-Ulohu.ps1`:

```powershell
powershell -ExecutionPolicy Bypass -File pomocnik\windows\Nepretrzite-Ulohu.ps1 -ConfigPath <cesta>
```

Přidá spouštěč opakující se každých 15 minut, `WakeToRun` pro probuzení
a na napájení vypne standby, hibernaci a zavírání víka. Pustit znovu po
každé změně konfigurace.

Co je dovolené a co ne:

| Stav počítače | Funguje? |
| --- | --- |
| Zamčená obrazovka | ano, prohlížeč běží dál |
| Vypnutý displej | ano, jen světlo u stěny |
| Režim spánku (standby) | vypnuto tímto skriptem |
| Zavřené víko | vypnuto tímto skriptem |
| Odhlášení | **ne** |
| Vypnutý počítač | ne, spustí se při zapnutí a přihlášení |

Odhlášení záměrně nepodporujeme. `prohlizec.js` spouští prohlížeč s
oknem (`headless:false`), protože člověk musí vidět výzvu, když přijde.
Relace bez přihlášeného uživatele nemá plochu, na kterou by se to dalo
kreslit, a hrozilo by to, že se při výzvě zastaví něco, co nikdo neuvidí.

Jak poznat, že pomocník žije: v Papayai na Accounts se řádek `worker_seen_at`
posouvá každou minutu. Když stojí, počítač spí, je odhlášený, nebo proces
spadl a ještě se nerozběhl.

Pro existující instalaci lze nastavit `POMOCNIK_PROFIL` na její soukromou
složku profilu. Token, pozastavení, doklady i LinkedIn profily pak používají
tuto cestu; kód dál běží z aktuálního repozitáře.

Vyhledávací klíče pro naplánovanou Windows úlohu nastavte skrytým lokálním
[formulářem v PowerShellu](README-HELPER-SETUP.md):
`pomocnik/windows/nastav-vyhledavani.ps1`. Pomocník čte pouze `SERPER_KEY` a
`PLACES_KEY` ze souboru `search-keys.json` uvnitř svého profilu; prostředí má
přednost. Klíče se neukládají do Supabase ani nevypisují do logu.

Po neúspěšném vyhledávání pomocník čeká nejméně 15 minut. Pauzu ukládá do
soukromého profilu, takže ji restart neobejde. Přeskočení kvůli chybějící
lease není chyba a novou místní pauzu nezakládá. Stav discovery během pauzy
ukazuje čas dalšího pokusu; do deníku se chyba zapisuje pouze při selhání.
