# Papayai LinkedIn Helper – Nastavení jako služba (24/7 běh)

Tato složka obsahuje konfigurační soubory pro spuštění helpera (`smycka.js --live`) jako **služby na pozadí**, která:
- **Auto-startuje po rebootu** počítače
- **Auto-restartuje** při pádu (Restart=always)
- **Loguje** do systemd/journald / Event Viewer / launchd logů
- **Nenačítá terminál** – běží plně na pozadí

---

## 📁 Soubory

| OS | Soubor | Cíl |
|----|--------|-----|
| **Linux** | `systemd/papayai-helper.service` | `/etc/systemd/system/papayai-helper.service` |
| **Windows** | `windows/install-helper.ps1` | Spustit jako Administrator |
| **macOS** | `macos/com.papayai.helper.plist` | `~/Library/LaunchAgents/com.papayai.helper.plist` |

---

## 🔧 Před instalací – NASTAV SI

Všude si uprav:
| Proměnná | Tvoje hodnota |
|----------|---------------|
| **Uživatel / cesta k domovskému adresáři** | `david` → tvůj login |
| **Cesta ke složce `pomocnik/`** | `/home/david/pomocnik` / `C:\Users\TvojeJmeno\pomocnik` / `/Users/david/pomocnik` |
| **Cesta k Node.js** | `/usr/bin/node` / `C:\Program Files\nodejs\node.exe` / `/usr/local/bin/node` |
| **HUNT_SUPABASE_KLIC** | Service Role Key z Supabase (Settings → API → service_role) |

> **Windows:** `HUNT_SUPABASE_KLIC` nastav v **System Environment Variables** (Win+R → `sysdm.cpl` → Advanced → Environment Variables → System variables → New).

---

## 🐧 LINUX (systemd)

```bash
# 1. Zkopíruj a uprav
sudo cp pomocnik/systemd/papayai-helper.service /etc/systemd/system/
sudo nano /etc/systemd/system/papayai-helper.service
#   → uprav User=, WorkingDirectory=, HUNT_SUPABASE_KLIC=

# 2. Povol a spusť
sudo systemctl daemon-reload
sudo systemctl enable papayai-helper
sudo systemctl start papayai-helper

# 3. Kontrola
sudo systemctl status papayai-helper
journalctl -u papayai-helper -f        # logy v reálném čase
```

**Příkazy pro správu:**
```bash
sudo systemctl restart papayai-helper   # restart
sudo systemctl stop papayai-helper      # zastav
sudo systemctl disable papayai-helper   # vypni auto-start
journalctl -u papayai-helper --since "1 hour ago"
```

---

## 🪟 WINDOWS (NSSM)

```powershell
# 1. Otevři PowerShell jako ADMINISTRÁTOR
# 2. Uprav parametry v horní části skriptu (cesty, klíče)
# 3. Spusť
Set-ExecutionPolicy -ExecutionPolicy Bypass -Scope Process -Force
.\pomocnik\windows\install-helper.ps1
```

**Příkazy pro správu:**
```powershell
nssm status PapayaiHelper
nssm stop PapayaiHelper
nssm start PapayaiHelper
nssm restart PapayaiHelper
Get-Content C:\Users\TvojeJmeno\pomocnik\logs\helper-stdout.log -Wait
Get-Content C:\Users\TvojeJmeno\pomocnik\logs\helper-stderr.log -Wait
```

**Logy:** `C:\Users\TvojeJmeno\pomocnik\logs\helper-*.log`

---

## 🍎 macOS (launchd)

```bash
# 1. Zkopíruj a uprav
mkdir -p ~/Library/LaunchAgents
cp pomocnik/macos/com.papayai.helper.plist ~/Library/LaunchAgents/
nano ~/Library/LaunchAgents/com.papayai.helper.plist
#   → uprav WorkingDirectory, ProgramArguments[1], EnvironmentVariables

# 2. Načti a spusť
launchctl load ~/Library/LaunchAgents/com.papayai.helper.plist
launchctl start com.papayai.helper

# 3. Kontrola
launchctl list | grep papayai
tail -f ~/pomocnik/logs/helper-stdout.log
```

**Příkazy pro správu:**
```bash
launchctl stop com.papayai.helper
launchctl start com.papayai.helper
launchctl kickstart -k gui/$(id -u)/com.papayai.helper   # restart
launchctl unload ~/Library/LaunchAgents/com.papayai.helper.plist   # vypni auto-start
```

**Logy:** `~/pomocnik/logs/helper-*.log` + `log show --predicate 'process == "node"' --last 1h`

---

## ✅ OVĚŘENÍ, ŽE TO FUNGUJE

Po instalaci na každém OS:

```bash
# 1. Služba běží?
# Linux:
systemctl is-active papayai-helper
# Windows:
nssm status PapayaiHelper
# macOS:
launchctl list | grep papayai

# 2. Logy ukazují, že se připojuje k Supabase?
# Hledá v logu: "Connected to Supabase", "Polling jobs...", "No pending jobs"

# 3. V Papayai UI (Automatizace → Přehled → Helper Status) vidíš "Online" + timestamp < 2 min
```

---

## 🔄 AKTUALIZACE HELPERA (po `git pull`)

```bash
# Linux
cd ~/pomocnik && git pull && npm ci --production && sudo systemctl restart papayai-helper

# Windows (PowerShell Admin)
cd C:\Users\TvojeJmeno\pomocnik; git pull; npm ci --production; nssm restart PapayaiHelper

# macOS
cd ~/pomocnik && git pull && npm ci --production && launchctl kickstart -k gui/$(id -u)/com.papayai.helper
```

---

## 🆘 ČASTÉ PROBLÉMY

| Problém | Řešení |
|---------|--------|
| Služba nespustí | Zkontroluj `journalctl -u papayai-helper -n 50` / Event Viewer / `log show` |
| "HUNT_SUPABASE_KLIC not set" | Nastav env proměnnou (Linux: v `.service`, Win: System Env, macOS: v `.plist` nebo `launchctl setenv`) |
| Playwright nenajde Chromium | `npx playwright install chromium` v adresáři `pomocnik/` |
| LinkedIn vyžaduje 2FA | Přihlaš se ručně v Chrome profilu, který helper používá |
| Helper nevidí úlohy | Zkontroluj v Supabase: `li_jobs` má `status=pending` a `account='tve_uce'` |

---

## 📞 POTŘEBUJEŠ POMOC?

1. Podívej se do logů (viz výše)
2. Zkontroluj, že v Papayai Settings → LinkedIn Automation máš nastavené:
   - Project URL: `https://bsjsrzrdryrltjoobqdv.supabase.co`
   - Anon Key: `sb_publishable_...`
   - Autopilot: zapnuté dle potřeby
   - Podpisy: vyplněné pro všechny 3 účty
3. V Papayai → Automatizace → Přehled → Helper Status uvidíš stav všech 3 helperů