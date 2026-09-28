<# Restart this user's helper and confirm it is alive.

   WHY THIS IS A SCRIPT AND NOT ONE COMMAND
   `Stop-ScheduledTask` returns before the Node process actually dies, and
   the profile is held by an OS-owned lock (a loopback port derived from
   the profile path, see `zamek.js`). Start the task straight after a stop
   and the new process fails with EADDRINUSE, then the task sits in a
   failed state until someone looks at it. So: stop, wait for the lock,
   start, wait for the first heartbeat, report.

   The task runs the code straight out of the repository
   (`<repo>\pomocnik\windows\run-helper.js` with the repository as working
   directory), so a restart is enough to pick up new code. There is no
   deployed copy to refresh.

   Only the CURRENT user's task is touched. Another account on this
   machine, another user, and the old Windows service are all left alone.

   Usage:  powershell -ExecutionPolicy Bypass -File .\Restart-Ulohu.ps1 [-Ucet max]
#>
[CmdletBinding()]
param(
  [string]$Ucet = 'max',
  [int]$CekejProfiluMs = 20000,
  [int]$CekejStartuSekund = 90
)
$ErrorActionPreference = 'Stop'

if ($Ucet -cnotmatch '^[a-z0-9_]{1,40}$') { throw 'ID schranky: male pismena, cisla a podtrzitko, nejvys 40 znaku.' }

$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$taskName = 'PapayaiHelper-' + $Ucet + '-' + $identity.User.Value
$task = Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
if (-not $task) { throw "Uloha $taskName neni zaregistrovana pro tohoto uzivatele. Spust napred install-helper.ps1." }

$runner = Join-Path $PSScriptRoot 'run-helper.js'
$helperDir = Split-Path $PSScriptRoot -Parent
$configPath = ($task.Actions | Select-Object -First 1).Arguments
if ($configPath -notmatch '--config\s+"?([^"]+)"?') { $configPath = '' }
$configFile = if ($Matches[1]) { $Matches[1] } else { '' }
if ($configFile -and -not (Test-Path -LiteralPath $configFile)) { throw "Konfigurace chybi: $configFile" }
$profileDir = if ($configFile) { (Get-Content -LiteralPath $configFile -Raw | ConvertFrom-Json).ProfileDir } else { Join-Path $helperDir 'profil' }
$env:POMOCNIK_PROFIL = $profileDir

Write-Host ('Uloha   : ' + $taskName)
Write-Host ('Stav ted: ' + $task.State)
Write-Host ('Profil  : ' + $profileDir)
Write-Host ('Kod     : ' + $helperDir + '  (ukazatel primo do repozitare)')
Write-Host ''

# 1. Zastavit, pokud bezi.
if ($task.State -eq 'Running') {
  Write-Host 'Zastavuji...'
  Stop-ScheduledTask -TaskName $taskName
}

# 2. Pockat, az proces opusti zamek profilu. `over-prihlaseni.js` umi
#    cekat na port, ktery profil drzi, a rict 3, kdyz relace vyprsela.
#
#    Tenhle skript NENI spusteny ulohou, takze si prostredni nesahne na
#    POMOCNIK_UCET, POMOCNIK_URL ani POMOCNIK_KLIC. Bez nich
#    `over-prihlaseni.js` skonci na "Neplatne POMOCNIK_UCET" a mysli
#    bychom, ze je token rozbity. Bereme je z konfigurace, stejne jako
#    `run-helper.js`, a nikdy je nevypisujeme.
$node = (Get-Command node -ErrorAction SilentlyContinue).Source
if (-not $node) { $node = 'C:\Program Files\nodejs\node.exe' }
if (-not (Test-Path -LiteralPath $node)) { throw 'Node nebyl nalezena. Nastavte PATH nebo upravte skript.' }

if ($configFile) {
  $cfg = Get-Content -LiteralPath $configFile -Raw | ConvertFrom-Json
  $env:POMOCNIK_UCET = [string]$cfg.Ucet
  $env:POMOCNIK_URL = [string]$cfg.Url
  $env:POMOCNIK_KLIC = [string]$cfg.Klic
  $env:POMOCNIK_BROWSER = if ([string]$cfg.Browser -eq 'chromium') { '' } else { [string]$cfg.Browser }
} else {
  $env:POMOCNIK_UCET = $Ucet
}

$preflight = Start-Process -FilePath $node -ArgumentList @(
    (Join-Path $helperDir 'over-prihlaseni.js'), '--wait-profile-ms', $CekejProfiluMs
  ) -WorkingDirectory $helperDir -NoNewWindow -PassThru -Wait
if ($preflight.ExitCode -eq 3) {
  throw 'Relace do Papyayi vyprsela. Spust prihlas.js a pak to opakuj.'
}
if ($preflight.ExitCode -ne 0) {
  throw "Overeni relace selhalo (kod $($preflight.ExitCode)). Bez tokenu se pustit neda."
}

# 3. Spustit.
Write-Host 'Spoustim...'
Start-ScheduledTask -TaskName $taskName

# 4. Pockat na prvni tluceni srdce. Bez toho by skript odesel spoklasne
#    i u ulohy, ktera hned spadla.
$deadline = (Get-Date).AddSeconds($CekejStartuSekund)
$zije = $false
while ((Get-Date) -lt $deadline) {
  Start-Sleep -Seconds 2
  $stav = (Get-ScheduledTask -TaskName $taskName).State
  if ($stav -eq 'Running') { $zije = $true; break }
  if ($stav -eq 'Ready' -or $stav -eq 'Disabled') { break }
}
$stav = (Get-ScheduledTask -TaskName $taskName).State
Write-Host ''
Write-Host ('Stav po startu: ' + $stav)

$denik = Join-Path $profileDir 'denik.log'
if (Test-Path -LiteralPath $denik) {
  Write-Host ''
  Write-Host 'Posledni radky deniku:'
  Get-Content -LiteralPath $denik -Tail 8 | ForEach-Object { '  ' + $_ }
}

if (-not $zije) {
  Write-Host ''
  Write-Host 'ULOHA NECEKUJE. Treba ji rucne zkontrolovat:'
  Write-Host ('  Get-ScheduledTaskInfo -TaskName "' + $taskName + '" | Select-Object LastRunTime,LastTaskResult')
  Write-Host ('  node "' + (Join-Path $helperDir 'linkedin-login.js') + '"   # prihlaseni do LinkedInu')
  exit 1
}
Write-Host ''
Write-Host 'Bezi. Zda je opravdu prihlaseny, ukaze Accounts v Papyayi: worker_seen_at se posouva kazdou minutu.'
exit 0
