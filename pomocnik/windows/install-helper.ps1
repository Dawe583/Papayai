<#
  Papayai LinkedIn Helper - instalace sluzby na Windows (NSSM).
  Spustit v PowerShellu JAKO SPRAVCE.

  Priklad:
    .\install-helper.ps1 -Ucet max
    .\install-helper.ps1 -Ucet max -Klic "sb_publishable_..." -Zive

  Co skript dela:
  - zkontroluje Node.js, slozku pomocnika a NSSM (pripadne stahne),
  - zepta se na chybejici URL, verejny klic a ucet (nic se nikam
    nezapisuje krome mistni sluzby na tomhle pocitaci),
  - kdyz chybi prihlaseni k databazi, provede ho jednou pres
    pomocnik/prihlas.js (heslo se pouzije jen ted, ulozi se jen token),
  - vygeneruje MISTNI spoustec run-helper.bat (lezi vedle smycky,
    do repozitare nepatri) a nastavi na nej sluzbu PapayaiHelper,
  - sluzbu spusti. Bez prepinace -Zive jede nahled (dry run).

  KLIC je vzdy verejny klic projektu (anon), nikdy service role.
  HESLO do prostredi sluzby nepatri a skript ho tam nikdy nedava.
#>

param(
  [string]$PomocnikDir = "",
  [string]$NodePath = "C:\Program Files\nodejs\node.exe",
  [string]$Url = "https://bsjsrzrdryrltjoobqdv.supabase.co",
  [string]$Klic = "",
  [string]$Ucet = "",
  [switch]$Zive
)

$ErrorActionPreference = 'Stop'
$serviceName = 'PapayaiHelper'
if (!$PomocnikDir) { $PomocnikDir = Join-Path $env:USERPROFILE 'Documents\pomocnik' }
$batPath = Join-Path $PomocnikDir 'run-helper.bat'
$logDir = Join-Path $PomocnikDir 'logs'
$tokenPath = Join-Path $PomocnikDir 'profil\token.json'

function ZeptejSe($popis, $predvolba) {
  if ($predvolba) { return $predvolba }
  return (Read-Host $popis).Trim()
}

if (!(Test-Path $PomocnikDir)) {
  Write-Error ('Slozka neexistuje: ' + $PomocnikDir)
}
if (!(Test-Path (Join-Path $PomocnikDir 'smycka.js'))) {
  Write-Error ('Ve slozce neni smycka.js: ' + $PomocnikDir)
}
if (!(Test-Path $NodePath)) {
  Write-Error ('Node.js neni v: ' + $NodePath)
}
$Url = ZeptejSe 'Project URL (Enter = vychozi)' $Url
if ($Url -notmatch '^https://[^/]+$') {
  Write-Error 'URL musi byt https://xxx.supabase.co bez lomitka na konci.'
}
$Klic = ZeptejSe 'Verejny klic projektu (anon)' $Klic
if (!$Klic) { Write-Error 'Bez verejneho klice se pomocnik nepripoji.' }
$Ucet = ZeptejSe 'Ucet tohodle stroje (napr. max)' $Ucet
if ($Ucet -notmatch '^[a-z0-9_]{1,40}$') {
  Write-Error 'Ucet musi byt jedno slovo (pismena, cisla, podtrzitko).'
}

if (!(Get-Command nssm -ErrorAction SilentlyContinue)) {
  Write-Host 'NSSM chybi, stahuji...' -ForegroundColor Yellow
  $zip = Join-Path $env:TEMP 'nssm.zip'
  Invoke-WebRequest -Uri 'https://nssm.cc/release/nssm-2.24.zip' -OutFile $zip
  $cil = Join-Path $env:TEMP 'nssm'
  Expand-Archive -Path $zip -DestinationPath $cil -Force
  $exe = Get-ChildItem $cil -Recurse -Filter 'nssm.exe' | Select-Object -First 1
  Copy-Item $exe.FullName 'C:\Windows\nssm.exe' -Force
  Write-Host 'NSSM je v C:\Windows\nssm.exe' -ForegroundColor Green
}

if (!(Test-Path $tokenPath)) {
  Write-Host 'Chybi prihlaseni k databazi, probehne jednou ted.' -ForegroundColor Yellow
  $email = (Read-Host 'Email do Papayai').Trim()
  $hesloSecure = Read-Host 'Heslo do Papayai' -AsSecureString
  $hesloPlain = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
    [Runtime.InteropServices.Marshal]::SecureStringToBSTR($hesloSecure))
  try {
    $env:POMOCNIK_URL = $Url
    $env:POMOCNIK_KLIC = $Klic
    $env:POMOCNIK_EMAIL = $email
    $env:POMOCNIK_HESLO = $hesloPlain
    & $NodePath (Join-Path $PomocnikDir 'prihlas.js')
    if ($LASTEXITCODE -ne 0) { throw 'prihlas.js skoncil chybou' }
  } finally {
    $env:POMOCNIK_EMAIL = $null
    $env:POMOCNIK_HESLO = $null
    $hesloPlain = $null
  }
  Write-Host 'Prihlaseno, token je v profil/token.json.' -ForegroundColor Green
}

$rezim = ''
if ($Zive) { $rezim = ' --live' }
$bat = '@echo off' + [Environment]::NewLine +
  'set POMOCNIK_URL=' + $Url + [Environment]::NewLine +
  'set POMOCNIK_KLIC=' + $Klic + [Environment]::NewLine +
  'set POMOCNIK_UCET=' + $Ucet + [Environment]::NewLine +
  'set NODE_ENV=production' + [Environment]::NewLine +
  'cd /d "' + $PomocnikDir + '"' + [Environment]::NewLine +
  '"' + $NodePath + '" smycka.js' + $rezim + [Environment]::NewLine
[IO.File]::WriteAllText($batPath, $bat, [Text.Encoding]::ASCII)
New-Item -ItemType Directory -Force -Path $logDir | Out-Null

# Zastaveni a smazani puvodni sluzby. Oboji smi selhat (sluzba
# vubec nemusi existovat): chyba se schvalne necha spadnout vedle,
# jinak by instalace skoncila driv, nez vubec zacala.
try { & nssm stop $serviceName 2>$null | Out-Null } catch { }
Start-Sleep -Seconds 2
try { & nssm remove $serviceName confirm 2>$null | Out-Null } catch { }
Start-Sleep -Seconds 2
& nssm install $serviceName $batPath
if ($LASTEXITCODE -ne 0) { Write-Error 'Sluzbu se nepodarilo zalozit (bezi prikaz jako spravce?).' }
& nssm set $serviceName AppDirectory $PomocnikDir
& nssm set $serviceName DisplayName 'Papayai LinkedIn Helper'
& nssm set $serviceName Description 'Fronta LinkedIn uloh z vlastni databaze, ucet tohoto stroje.'
& nssm set $serviceName Start SERVICE_AUTO_START
& nssm set $serviceName AppStdout (Join-Path $logDir 'helper-stdout.log')
& nssm set $serviceName AppStderr (Join-Path $logDir 'helper-stderr.log')
& nssm set $serviceName AppRotateFiles 1
& nssm set $serviceName AppRotateBytes 10485760
& nssm set $serviceName AppRestartDelay 10000
& nssm set $serviceName AppExit Default Restart
& nssm set $serviceName AppExit 0 Exit
& nssm set $serviceName AppExit 2 Exit
& nssm start $serviceName
if ($LASTEXITCODE -ne 0) { Write-Error 'Sluzbu se nepodarilo spustit. Denik: nssm get PapayaiHelper AppStderr' }
Write-Host ('Sluzba ' + $serviceName + ' bezi, ucet ' + $Ucet + ', rezim ' + ($(if ($Zive) { 'OSTRY' } else { 'nahled' })) + '.')
Write-Host 'Stav:    nssm status PapayaiHelper'
Write-Host ('Deník:   ' + (Join-Path $logDir 'helper-stdout.log'))
Write-Host 'Restart: nssm restart PapayaiHelper'
