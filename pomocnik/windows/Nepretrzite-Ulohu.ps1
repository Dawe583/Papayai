<# Turn the helper into something that survives the night.

   WHY THIS EXISTS
   `Instaluj-Ulohu.ps1` registers one trigger, AtLogOn, and a principal
   with LogonType Interactive. Both are correct for a helper you start by
   hand, and both are wrong for one that has to send at 3am on a Sunday:
   the task only begins when a person logs in, and after a reboot nobody
   logs in, so nothing runs at all.

   WHAT IT CHANGES
   1. A repeating trigger every 15 minutes, so a process that died while
      nobody was watching comes back on its own. RestartCount only covers
      a crash within ten minutes of the start; it does not cover a clean
      exit, a reboot, or a machine that was simply off.
   2. WakeToRun, so a sleeping laptop wakes for the trigger.
   3. Standby and hibernate on AC set to never, and lid close set to do
      nothing. A locked screen is FINE and the screen may go off; standby
      is what kills it, and a closed lid is the same thing by another
      name.
   4. Reports what it changed and how to see the helper is alive.

   WHAT IT DELIBERATELY DOES NOT DO
   It does not switch the task to S4U or "run whether logged on or not".
   The browser is launched with a real window, because
   `prohlizec.js` uses headless:false and a person has to see a
   checkpoint when one appears. A non-interactive session has no desktop
   to draw on. So the session has to stay logged in. That is the price of
   a visible browser, and it is the right price here: a machine nobody
   logs into is a machine that cannot show a human the moment it needs
   one.

   Usage:  powershell -ExecutionPolicy Bypass -File .\Nepretrzite-Ulohu.ps1 -ConfigPath <cesta>
   Run it again after any change to the configuration.

   BEZ DOTAZU:  pridej -Ano. `-Confirm:$false` se pres `-File` nepodava
   jako prepinac a PowerShell to odmitne, takze pro bezny skript bez
   okna tohle jednoduchejsi.
#>
[CmdletBinding(SupportsShouldProcess=$true)]
param(
  [Parameter(Mandatory=$true)][string]$ConfigPath,
  [switch]$Ano
)

$ErrorActionPreference='Stop'
$ConfigPath=(Resolve-Path -LiteralPath $ConfigPath).Path
$config=Get-Content -LiteralPath $ConfigPath -Raw | ConvertFrom-Json
if ($config.Version -ne 1 -or $config.Ucet -cnotmatch '^[a-z0-9_]{1,40}$') { throw 'Neplatna konfigurace pomocnika.' }

$identity=[Security.Principal.WindowsIdentity]::GetCurrent()
$taskName='PapayaiHelper-'+$config.Ucet+'-'+$identity.User.Value
$runner=Join-Path $PSScriptRoot 'run-helper.js'
$description='Papayai helper; config: '+$ConfigPath

$existing=Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
if (-not $existing) { throw "Uloha $taskName zatim neni zaregistrovana. Spust napred Instaluj-Ulohu.ps1." }
if ($existing.Description -ne $description) { throw 'Stejnojmenna uloha ma jinou konfiguraci. Nebude prepsana.' }

$action=New-ScheduledTaskAction -Execute $config.NodePath `
  -Argument ('"'+$runner+'" --config "'+$ConfigPath+'"') -WorkingDirectory $config.PomocnikDir
# AtLogOn stays, because it is the only trigger that fires the moment a
# person arrives. The repeating one is what covers the hours nobody is
# watching. MultipleInstances IgnoreNew means a trigger that fires while
# the worker is already up is a no-op, not a second copy.
$atLogOn=New-ScheduledTaskTrigger -AtLogOn -User $identity.Name
# Deset let misto [TimeSpan]::MaxValue. MaxValue funguje, ale necha
# prazdny EndBoundary v XML a ruzne verze Windows s tim zachazeji
# ruzne. Deset let je prakticky trvale a predvidadatelne.
$start=(Get-Date).AddMinutes(1)
$repeat=New-ScheduledTaskTrigger -Once -At $start -RepetitionInterval (New-TimeSpan -Minutes 15) `
  -RepetitionDuration ([TimeSpan]::FromDays(3650))
# --- Treti spoustec, pripojeni k siti. ----------------------------------
#
# Takto se to delalo poprvne a nefungovalo to: `Register-ScheduledTask`
# s objektem `MSFT_TaskEventTrigger` vytvorenym pres `New-CimInstance
# -ClientOnly` odmita na tomhle stroji, a to pokažde a u vsech variant:
#
#   Zadaný dotaz není platný   (HRESULT 0x80073a99)
#
# Vyzkoušeno a odmítnuto: NetworkProfile s ID 10000 i 1, s `QueryList`,
# bez `CDATA`, i standardni probuzeni ze spanku
# `Microsoft-Windows-Kernel-Power` / EventID 42. Nechyba v dotazu, ale
# v tom, jak CIM objekt serializuje.
#
# FUNCIONUJE to p pres XML a `schtasks /create /xml`. Proto nejdrive
# cmdletem zapise spoustece, ktere umi (prihlaseni a opakovani), a pak
# z exportovaneho XML vlozi event spoustec a zaregistruje to zpet. Tim
# se nemeni nic jineho, protoze XML bereme z prave vytvorene ulohy.
#
# Reseni bez event spoustece take neni spatne: opakovani po 15 minutach
# pokryje probuzeni i pripojeni site, jen s cekanim do patnacti minut.
# Tahle varianta to ale udela okamzite.
$eventClass=Get-CimClass -ClassName MSFT_TaskEventTrigger -Namespace 'Root/Microsoft/Windows/TaskScheduler'
$onNetwork=New-CimInstance -CimClass $eventClass -ClientOnly
$onNetwork.Enabled=$true
$onNetwork.Subscription='<EventTrigger><Subscription xmlns="http://schemas.microsoft.com/windows/2004/10/event/query"><Query Id="0" Path="Microsoft-Windows-NetworkProfile/Operational"><![CDATA[ *[System[Provider[@Name=''Microsoft-Windows-NetworkProfile''] and EventID=10000]] ]]></Query></Subscription></EventTrigger>'
$settings=New-ScheduledTaskSettingsSet `
  -RestartCount 10 -RestartInterval (New-TimeSpan -Minutes 1) `
  -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
  -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew `
  -WakeToRun -DontStopOnIdleEnd
$principal=New-ScheduledTaskPrincipal -UserId $identity.Name -LogonType Interactive -RunLevel Limited

if ($Ano -or $PSCmdlet.ShouldProcess($taskName,'Add wake and repeat triggers so the helper survives unattended')) {
  if ($existing.State -eq 'Running') { Stop-ScheduledTask -TaskName $taskName }
  # Krok 1: spoustece, ktere cmdlet umi. Zadny event, zadny CIM.
  Register-ScheduledTask -TaskName $taskName -Action $action -Trigger @($atLogOn,$repeat) `
    -Settings $settings -Principal $principal -Description $description -Force | Out-Null

  # Krok 2: pridat pripojeni k siti pres XML, protoze CIM cesta nejde.
  # XML se bere z prave vytvorene ulohy, takze akce, principal, nastaveni
  # i popis zustavaji presne tak, jak je ma.
  $xml=Export-ScheduledTask -TaskName $taskName
  $vlozit='<EventTrigger><Enabled>true</Enabled><Subscription>&lt;QueryList&gt;&lt;Query Id="0" Path="Microsoft-Windows-NetworkProfile/Operational"&gt;&lt;Select Path="Microsoft-Windows-NetworkProfile/Operational">*[System[Provider[@Name=''Microsoft-Windows-NetworkProfile''] and EventID=10000]]&lt;/Select&gt;&lt;/Query&gt;&lt;/QueryList&gt;</Subscription></EventTrigger>'
  if($xml.Contains('</Triggers>') -and -not $xml.Contains('EventTrigger')){
    $xml=$xml.Replace('</Triggers>',$vlozit+'</Triggers>')
    $xmlFile=Join-Path ([IO.Path]::GetTempPath()) ('papayai-uloha-'+$Ucet+'.xml')
    [System.IO.File]::WriteAllText($xmlFile,$xml,[System.Text.Encoding]::Unicode)
    $out=& schtasks /create /tn $taskName /xml $xmlFile /f 2>&1
    if($LASTEXITCODE -ne 0){ throw 'Event spoustec se nepovedl: '+($out -join ' ') }
    Remove-Item -LiteralPath $xmlFile -ErrorAction SilentlyContinue
  }

  Start-ScheduledTask -TaskName $taskName

  # Standby and hibernate are what stop it. A display that goes dark does
  # not, and leaving the display on all night is just light on the wall.
  & powercfg /change standby-timeout-ac 0 | Out-Null
  & powercfg /change hibernate-timeout-ac 0 | Out-Null
  & powercfg /setacvalueindex SCHEME_CURRENT SUB_BUTTONS LIDACTION 0 | Out-Null
  & powercfg /setactive SCHEME_CURRENT | Out-Null

  $hotova=(Get-ScheduledTask -TaskName $taskName)
  $state=$hotova.State
  Write-Host ('Uloha: '+$taskName+'  stav: '+$state)
  Write-Host ('Spoustece: '+$hotova.Triggers.Count)
  $hotova.Triggers | ForEach-Object { Write-Host ('  - '+$_.CimClass.CimClassName+'  enabled='+$_.Enabled) }
  Write-Host 'Probuzeni: zapnuto. Standby a hibernace pri zapojeni: vypnute. Zavirani vika: nic nedela.'
  Write-Host 'ZAMK obrazovky JE v poradku. ODHLASENI NE, a uspavani take ne.'
  Write-Host ''
  Write-Host 'Zkouska, ze se to opravdu spusti samo:'
  Write-Host '  netsh interface set interface="Wi-Fi" admin=disabled   # zhasni sit'
  Write-Host '  netsh interface set interface="Wi-Fi" admin=enabled    # rozsviti ji zpet'
  Write-Host '  za 20 sekund ma uloha bezet; stav ukaze:'
  Write-Host ('  Get-ScheduledTask -TaskName "'+$taskName+'" | Select-Object State')
  Write-Host ''
  Write-Host ('Zastaveni: Stop-ScheduledTask -TaskName "'+$taskName+'"')
} else {
  Write-Host ('Zmeny neprovedeny, jen popis: '+$taskName)
}
