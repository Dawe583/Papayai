<#
  Papayai LinkedIn Helper - beh na pozadi pres Planovac uloh.
  Spustit v PowerShellu JAKO SPRAVCE.

  Proc uloha a ne sluzba: pomocnik jednou bude otvirat prohlizec
  a ten potrebuje prihlasenou relaci vlastnika. Uloha se spousti
  pri prihlaseni a bezi jako dany clovek, ne jako SYSTEM.

  Priklad:
    .\Instaluj-Ulohu.ps1 -Ucet max

  Skript odstrani pripadnou starou NSSM sluzbu PapayaiHelper (at
  nebezi dvakrat), zkontroluje spoustec run-helper.bat a zalozi
  ulohu PapayaiHelper: start pri prihlaseni, restart do minuty
  pri padu, bez casoveho stropu. Hned ji take spusti.
#>

param(
  [string]$PomocnikDir = "",
  [string]$Ucet = ""
)

$ErrorActionPreference = 'Stop'
$taskName = 'PapayaiHelper'
$serviceName = 'PapayaiHelper'
if (!$PomocnikDir) { $PomocnikDir = Join-Path $env:USERPROFILE 'Documents\pomocnik' }
$batPath = Join-Path $PomocnikDir 'run-helper.bat'
$logOut = Join-Path $PomocnikDir 'logs\helper-stdout.log'

if (!(Test-Path (Join-Path $PomocnikDir 'smycka.js'))) {
  Write-Error ('Ve slozce neni smycka.js: ' + $PomocnikDir)
}
if (!(Test-Path $batPath)) {
  Write-Error ('Chybi spoustec run-helper.bat. Nejdriv spust .\install-helper.ps1 (ten ho vygeneruje a prihlasi).')
}
if (!$Ucet) { $Ucet = (Read-Host 'Ucet tohodle stroje (napr. max)').Trim() }
if ($Ucet -notmatch '^[a-z0-9_]{1,40}$') {
  Write-Error 'Ucet musi byt jedno slovo (pismena, cisla, podtrzitko).'
}

# Stara NSSM sluzba pryc, at frontu neberou dva behy. sc.exe je
# soucast Windows, nssm.exe k tomu netreba.
try { & sc.exe stop $serviceName 2>$null | Out-Null } catch { }
Start-Sleep -Seconds 2
try { & sc.exe delete $serviceName 2>$null | Out-Null } catch { }
Start-Sleep -Seconds 2

# Uloha: pri prihlaseni, restart do minuty pri padu, bez stropu.
$uzivatel = $env:USERNAME
$akce = New-ScheduledTaskAction -Execute 'cmd.exe' `
  -Argument ('/c "' + $batPath + '"') -WorkingDirectory $PomocnikDir
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $uzivatel
$nastaveni = New-ScheduledTaskSettingsSet -RestartCount 999 `
  -RestartInterval (New-TimeSpan -Minutes 1) -StartWhenAvailable `
  -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
  -ExecutionTimeLimit 0
$principal = New-ScheduledTaskPrincipal -UserId $uzivatel `
  -LogonType Interactive -RunLevel Limited
try {
  Unregister-ScheduledTask -TaskName $taskName -Confirm:$false `
    -ErrorAction SilentlyContinue | Out-Null
} catch { }
Register-ScheduledTask -TaskName $taskName -Action $akce `
  -Trigger $trigger -Settings $nastaveni -Principal $principal | Out-Null
Start-ScheduledTask -TaskName $taskName
Start-Sleep -Seconds 15

$stav = (Get-ScheduledTask -TaskName $taskName).State
Write-Host ''
Write-Host ('Uloha ' + $taskName + ': ' + $stav + ', ucet ' + $Ucet + '.')
Write-Host ('Denik: ' + $logOut)
Write-Host 'Stav:  Get-ScheduledTask -TaskName PapayaiHelper'
Write-Host 'Stop:  Stop-ScheduledTask -TaskName PapayaiHelper'
