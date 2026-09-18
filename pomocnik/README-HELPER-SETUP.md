# Papayai LinkedIn Helper – běh na pozadí (24/7)

Jeden stroj obsluhuje právě jeden účet z `li_accounts`. Každý vlastník
tohle celé udělá na SVÉM počítači, se SVÝM účtem.

## Co je potřeba (jednou na stroj)

| Věc | Kde ji vzít |
| --- | --- |
| Project URL | `https://bsjsrzrdryrltjoobqdv.supabase.co` |
| Veřejný klíč (anon) | Supabase → Settings → API → anon public |
| Účet stroje | řádek v `li_accounts`, např. `max` |
| Email + heslo do Papayai | jen na jedno první přihlášení, pak už nikdy |

Klíč je vždy veřejný (anon), nikdy service role. Heslo se použije
jednou v `prihlas.js` a nikam se neukládá: dál se vozí refresh token
ze složky `profil/` (gitignore).

## Postup

1. Zkopírovat složku `pomocnik/`, Node 22.
2. Jednou se přihlásit: `node pomocnik/prihlas.js` s `POMOCNIK_URL`,
   `POMOCNIK_KLIC`, `POMOCNIK_EMAIL` a `POMOCNIK_HESLO` v prostředí
   toho jednoho příkazu. Podrobně viz `pomocnik/README.md`.
3. Zkouška logiky: `node pomocnik/nasucho.js` (vše musí projít).
4. Nainstalovat běh na pozadí podle systému níž. Bez `--live` jede
   náhled: čte frontu, nic nezapisuje, na LinkedIn nesahá.

## Windows (Plánovač úloh)

```powershell
# PowerShell JAKO SPRAVCE, ze slozky pomocnik/:
.\windows\install-helper.ps1 -Ucet max
.\windows\Instaluj-Ulohu.ps1 -Ucet max
```

První skript se zeptá na URL, klíč a účet, přihlášení zkontroluje
a vygeneruje místní spouštěč `run-helper.bat` (ten do repozitáře
nepatří). Druhý skript odstraní případnou starou NSSM službu a
založí úlohu `PapayaiHelper`: start při přihlášení, restart do
minuty při pádu. Úloha běží jako přihlášený člověk, ne jako SYSTEM:
NSSM proměnné procesu nepředával a prohlížeč jednou bude chtít
relaci vlastníka. Ostrý režim až přepínačem `-Zive` u prvního
skriptu, a ten až po portu kliku doma (smyčka ho do té doby odmítne).

Správa: `Get-ScheduledTask -TaskName PapayaiHelper`,
`Stop-ScheduledTask` / `Start-ScheduledTask -TaskName PapayaiHelper`,
deník v `logs/helper-stdout.log`.

## Linux (systemd)

```bash
sudo nano /etc/papayai-helper.env   # URL, KLIC, UCET, prava 600
sudo cp pomocnik/systemd/papayai-helper.service /etc/systemd/system/
sudo nano /etc/systemd/system/papayai-helper.service  # User, WorkingDirectory
sudo systemctl daemon-reload
sudo systemctl enable --now papayai-helper
journalctl -u papayai-helper -f
```

## macOS (launchd)

```bash
mkdir -p ~/Library/LaunchAgents logs
cp pomocnik/macos/com.papayai.helper.plist ~/Library/LaunchAgents/
nano ~/Library/LaunchAgents/com.papayai.helper.plist  # cesty, URL, KLIC, UCET
launchctl load ~/Library/LaunchAgents/com.papayai.helper.plist
tail -f ~/pomocnik/logs/helper-stdout.log
```

## Ověření

V deníku stojí `prihlasen, rezim nanecisto` a pak `max: fronta
prazdna, neslo by nic` (nebo výčet úloh). V appce hlásí účet svůj
stav přes `worker_seen_at` (Automatizace → Accounts).

## Časté problémy

| Hláska | Význam |
| --- | --- |
| `chybi POMOCNIK_URL nebo POMOCNIK_KLIC` | služba nedostala URL/klíč, opravit instalaci |
| `chybi POMOCNIK_UCET` | stroj neví, čí frontu brát, doplnit účet |
| `bez relace a bez POMOCNIK_EMAIL/HESLO` | chybí první přihlášení, spustit `prihlas.js` |
| `ucet max neni aktivni, cekam` | řádek v `li_accounts` chybí nebo je vypnutý |
| `zive klikani neni hotove` | port kliku doma ještě neproběhl, jede se náhled |

## Aktualizace po `git pull`

Zastavit službu, přetáhnout, `node pomocnik/nasucho.js`, spustit.
Token v `profil/` přežije, znovu se nepřihlašuje.
