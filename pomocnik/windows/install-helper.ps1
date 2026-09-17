<# 
  Papayai LinkedIn Helper - Windows Service Installation
  Spusť jako Administrator v PowerShellu
#>

$ErrorActionPreference = "Stop"

# ── NASTAV SI TOHLE PŘED SPUŠTĚNÍM ──────────────────────────────
$helperDir     = "C:\Users\$env:USERNAME\pomocnik"      # kam máš nakopírovanou složku pomocnik/
$nodePath      = "C:\Program Files\nodejs\node.exe"     # kde máš nainstalovaný Node.js
$serviceName   = "PapayaiHelper"
$displayName   = "Papayai LinkedIn Helper"
$description   = "Automatické odesílání LinkedIn zpráv a pozvánek z fronty v Supabase"
$supabaseUrl   = "https://bsjsrzrdryrltjoobqdv.supabase.co"
$supabaseKey   = $env:HUNT_SUPABASE_KLIC                # nastav v System Environment Variables
# ────────────────────────────────────────────────────────────────

if (-not (Test-Path $helperDir)) {
    Write-Error "Složka $helperDir neexistuje. Nakopíruj tam obsah repozitáře/pomocnik/"
    exit 1
}

if (-not (Test-Path $nodePath)) {
    Write-Error "Node.js nenalezen v $nodePath. Nainstaluj Node.js nebo uprav \$nodePath."
    exit 1
}

if (-not $supabaseKey) {
    Write-Error "Chybí HUNT_SUPABASE_KLIC v Environment Variables (System → Advanced → Environment Variables)."
    exit 1
}

Write-Host "Instaluji službu $serviceName..." -ForegroundColor Cyan

# Nainstaluj NSSM pokud chybí
if (-not (Get-Command nssm -ErrorAction SilentlyContinue)) {
    Write-Host "NSSM nenalezen, stahuji..." -ForegroundColor Yellow
    $nssmUrl = "https://nssm.cc/release/nssm-2.24.zip"
    $tempZip = "$env:TEMP\nssm.zip"
    Invoke-WebRequest -Uri $nssmUrl -OutFile $tempZip
    Expand-Archive -Path $tempZip -DestinationPath "$env:TEMP\nssm" -Force
    $nssmExe = Get-ChildItem "$env:TEMP\nssm" -Recurse -Filter "nssm.exe" | Select-Object -First 1
    Copy-Item $nssmExe.FullName "C:\Windows\nssm.exe" -Force
    Write-Host "NSSM nainstalován do C:\Windows\nssm.exe" -ForegroundColor Green
}

# Vytvoř službu
nssm install $serviceName $nodePath "`"smycka.js`" `--live`"
nssm set $serviceName AppDirectory $helperDir
nssm set $serviceName DisplayName $displayName
nssm set $serviceName Description $description
nssm set $serviceName Start SERVICE_AUTO_START
nssm set $serviceName AppStdout "$helperDir\logs\helper-stdout.log"
nssm set $serviceName AppStderr "$helperDir\logs\helper-stderr.log"
nssm set $serviceName AppRotateFiles 1
nssm set $serviceName AppRotateBytes 10485760

# Environment variables
nssm set $serviceName AppEnvironmentExtra NODE_ENV=production
nssm set $serviceName AppEnvironmentExtra HUNT_SUPABASE_URL=$supabaseUrl
nssm set $serviceName AppEnvironmentExtra HUNT_SUPABASE_KLIC=$supabaseKey

# Restart policy
nssm set $serviceName RestartDelay 10000
nssm set $serviceName AppExit Default Restart
nssm set $serviceName AppExit 0 Exit

# Vytvoř složku pro logy
New-Item -ItemType Directory -Force -Path "$helperDir\logs" | Out-Null

# Spusť službu
nssm start $serviceName

Write-Host "`n✅ Služba $serviceName nainstalována a spuštěna!" -ForegroundColor Green
Write-Host "`nPříkazy pro správu:" -ForegroundColor Cyan
Write-Host "  nssm status $serviceName"
Write-Host "  nssm stop $serviceName"
Write-Host "  nssm start $serviceName"
Write-Host "  nssm restart $serviceName"
Write-Host "  Get-Content $helperDir\logs\helper-stdout.log -Wait"
Write-Host "  Get-Content $helperDir\logs\helper-stderr.log -Wait"