<# Installs a current-user interactive scheduled task. Never installs a service.
   From repository root: .\pomocnik\windows\install-helper.ps1 -Ucet max -Browser msedge
   Add -Zive only after the controlled recipient test described in ../README.md.
   -OveritJen validates local prerequisites without writes, login, downloads or tasks. #>
[CmdletBinding()]
param(
  [string]$PomocnikDir = '',
  [string]$NodePath = '',
  [string]$Url = '',
  [string]$Klic = '',
  [string]$Ucet = '',
  [ValidateSet('chromium','msedge','chrome')][string]$Browser = 'msedge',
  [switch]$Zive,
  [switch]$Vyhledavat,
  [switch]$OveritJen
)
$ErrorActionPreference = 'Stop'
$scriptRoot = if ($PSScriptRoot) { $PSScriptRoot } else { Split-Path -Parent $MyInvocation.MyCommand.Path }
if (!$PomocnikDir) { $PomocnikDir = Split-Path $scriptRoot -Parent }
if ($Vyhledavat) { throw 'Vyhledavani a analyzu nastavte v Papayai > Automations. Pomocnik uz vyhledavani nespousti; pro dorucovani schvalenych zprav pouzijte -Zive.' }
if ($Zive -and $Vyhledavat) { throw 'Vyberte jen -Vyhledavat (bez odesilani) nebo -Zive.' }
$PomocnikDir = (Resolve-Path -LiteralPath $PomocnikDir).Path
if (!$NodePath) { $NodePath = (Get-Command node -CommandType Application -ErrorAction Stop | Select-Object -First 1).Source }
$NodePath = (Resolve-Path -LiteralPath $NodePath).Path
foreach ($file in @('smycka.js','prihlas.js','over-prihlaseni.js','linkedin-login.js','package-lock.json','windows\run-helper.js','windows\Instaluj-Ulohu.ps1')) {
  if (!(Test-Path -LiteralPath (Join-Path $PomocnikDir $file) -PathType Leaf)) { throw ('Chybi soubor: '+$file) }
}
$nodeVersion = & $NodePath -p 'process.versions.node'
$major = [int](([string]$nodeVersion).Split('.')[0])
if ($LASTEXITCODE -ne 0 -or [int]$major -lt 22) { throw 'Je potreba Node.js 22 nebo novejsi.' }
$npm = Get-Command npm.cmd -CommandType Application -ErrorAction Stop | Select-Object -First 1
if ($OveritJen) {
  if ($Ucet -and $Ucet -cnotmatch '^[a-z0-9_]{1,40}$') { throw 'Neplatne ID schranky.' }
  Write-Output 'Overeno: Node, npm a soubory pomocnika. Zadna instalace ani prihlaseni neprobehly.'
  return
}
if (!$Url) { $Url = (Read-Host 'Project URL ze stejne Supabase jako Papayai').Trim() }
$projectUri = $null
if (![Uri]::TryCreate($Url,[UriKind]::Absolute,[ref]$projectUri) -or $projectUri.Scheme -ne 'https' -or $projectUri.UserInfo -or $projectUri.Query -or $projectUri.Fragment -or $projectUri.AbsolutePath -ne '/') { throw 'Project URL musi byt HTTPS adresa projektu bez dalsi cesty.' }
$Url = $Url.TrimEnd('/')
if (!$Klic) { $Klic = (Read-Host 'Verejny anon/publishable klic (nikdy service role)').Trim() }
if (!$Klic) { throw 'Verejny klic chybi.' }
if (!$Ucet) { $Ucet = (Read-Host 'ID schranky z Accounts v Papayai').Trim() }
if ($Ucet -cnotmatch '^[a-z0-9_]{1,40}$') { throw 'ID schranky: mala pismena, cisla a podtrzitko, nejvyse 40 znaku.' }
$legacy = Get-Service -Name PapayaiHelper -ErrorAction SilentlyContinue
if ($legacy -and $legacy.Status -eq 'Running') { throw 'Bezi stara sluzba PapayaiHelper. Nejprve ji zastavte ve Sprave sluzeb; tento instalator zadne sluzby nemaze.' }
& $npm.Source --prefix $PomocnikDir ci
if ($LASTEXITCODE -ne 0) { throw 'npm ci selhalo.' }
if ($Zive -and $Browser -eq 'chromium') {
  & $NodePath (Join-Path $PomocnikDir 'node_modules\playwright\cli.js') install chromium
  if ($LASTEXITCODE -ne 0) { throw 'Stazeni Chromium selhalo. Pouzijte -Browser msedge nebo chrome, je-li nainstalovany.' }
}
# Profil patri jednomu uctu: vlastni token, vlastni data prohlizece a
# vlastni zamek. Spilena slozka by treti pomocnik zastavila na znamku
# a vsechny ucty by si prepisovaly jeden token.json. Promenna
# POMOCNIK_PROFIL proto urcuje jen koren, kmen pta schranku.
$profileRoot=if($env:POMOCNIK_PROFIL){[IO.Path]::GetFullPath($env:POMOCNIK_PROFIL)}else{Join-Path $PomocnikDir 'profil'}
$profileDir=Join-Path $profileRoot $Ucet
$configPath=Join-Path $profileRoot ('windows-'+$Ucet+'.json')
$ownTaskName='PapayaiHelper-'+$Ucet+'-'+[Security.Principal.WindowsIdentity]::GetCurrent().User.Value
$ownTask=Get-ScheduledTask -TaskName $ownTaskName -ErrorAction SilentlyContinue
if ($ownTask -and $ownTask.Description -ne ('Papayai helper; config: '+$configPath)) { throw 'Existujici stejnojmenna uloha patri jine instalaci a nebude zmenena.' }
$taskWasRunning=$ownTask -and $ownTask.State -eq 'Running'
$installed=$false
$configWritten=$false
$oldConfig=if(Test-Path -LiteralPath $configPath){[IO.File]::ReadAllBytes($configPath)}else{$null}
if ($taskWasRunning) { Stop-ScheduledTask -TaskName $ownTaskName }
$envNames = @('POMOCNIK_URL','POMOCNIK_KLIC','POMOCNIK_UCET','POMOCNIK_BROWSER','POMOCNIK_EMAIL','POMOCNIK_HESLO','POMOCNIK_PROFIL')
$previous = @{}
foreach ($name in $envNames) { $previous[$name] = [Environment]::GetEnvironmentVariable($name,'Process') }
try {
  $env:POMOCNIK_URL=$Url; $env:POMOCNIK_KLIC=$Klic; $env:POMOCNIK_UCET=$Ucet
  $env:POMOCNIK_PROFIL=$profileDir
  $env:POMOCNIK_BROWSER = if ($Zive -and $Browser -eq 'chromium') { '' } else { $Browser }
  & $NodePath (Join-Path $PomocnikDir 'over-prihlaseni.js') --wait-profile-ms 20000
  if ($LASTEXITCODE -notin @(0,3)) { throw 'Overeni vlastnictvi selhalo; zkontrolujte schema, pripojeni a ID schranky.' }
  if ($LASTEXITCODE -eq 3) {
    $env:POMOCNIK_EMAIL=(Read-Host 'Email do Papayai').Trim()
    $password = Read-Host 'Heslo do Papayai' -AsSecureString
    $pointer = [IntPtr]::Zero
    try {
      $pointer=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($password)
      $env:POMOCNIK_HESLO=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
      & $NodePath (Join-Path $PomocnikDir 'prihlas.js')
      if ($LASTEXITCODE -ne 0) { throw 'Prihlaseni/prirazeni schranky selhalo; uloha nebyla vytvorena.' }
    } finally {
      $env:POMOCNIK_HESLO=$null; $env:POMOCNIK_EMAIL=$null
      if ($pointer -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
      if ($password) { $password.Dispose() }
    }
  }
  if ($Zive) {
    Write-Host ('Prihlaste LinkedIn profil odpovidajici schrance '+$Ucet+', overte jej a zavrete okno prohlizece.')
    & $NodePath (Join-Path $PomocnikDir 'linkedin-login.js')
    if ($LASTEXITCODE -ne 0) { throw 'Prihlaseni LinkedIn selhalo; uloha nebyla vytvorena.' }
  }
  [IO.Directory]::CreateDirectory($profileDir) | Out-Null
  $config=[ordered]@{Version=1;ProfileDir=$profileDir;NodePath=$NodePath;PomocnikDir=$PomocnikDir;Url=$Url;Klic=$Klic;Ucet=$Ucet;Browser=$Browser;Live=[bool]$Zive;Discovery=[bool]$Vyhledavat}
  [IO.File]::WriteAllText($configPath,($config | ConvertTo-Json),[Text.UTF8Encoding]::new($false))
  $configWritten=$true
  & (Join-Path $PSScriptRoot 'Instaluj-Ulohu.ps1') -ConfigPath $configPath
  $installed=$true
} finally {
  if (!$installed -and $configWritten -and $null -ne $oldConfig) { [IO.File]::WriteAllBytes($configPath,$oldConfig) }
  if ($taskWasRunning -and !$installed) { Start-ScheduledTask -TaskName $ownTaskName -ErrorAction Continue }
  foreach ($name in $envNames) { [Environment]::SetEnvironmentVariable($name,$previous[$name],'Process') }
}
