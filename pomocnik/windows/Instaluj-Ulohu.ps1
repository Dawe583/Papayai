<# Register only this current user's account-specific task. No admin or service removal. #>
[CmdletBinding(SupportsShouldProcess=$true)]
param([Parameter(Mandatory=$true)][string]$ConfigPath)
$ErrorActionPreference='Stop'
$ConfigPath=(Resolve-Path -LiteralPath $ConfigPath).Path
$config=Get-Content -LiteralPath $ConfigPath -Raw | ConvertFrom-Json
if ($config.Version -ne 1 -or $config.Ucet -cnotmatch '^[a-z0-9_]{1,40}$') { throw 'Neplatna konfigurace pomocnika.' }
$identity=[Security.Principal.WindowsIdentity]::GetCurrent()
$taskName='PapayaiHelper-'+$config.Ucet+'-'+$identity.User.Value
$runner=Join-Path $PSScriptRoot 'run-helper.js'
$description='Papayai helper; config: '+$ConfigPath
$existing=Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
if ($existing -and $existing.Description -ne $description) { throw 'Stejnojmenna uloha ma jinou konfiguraci. Nebude prepsana.' }
# Execute Node itself: Task Scheduler must own the worker process, not a shell parent.
$arguments='"'+$runner+'" --config "'+$ConfigPath+'"'
$action=New-ScheduledTaskAction -Execute $config.NodePath -Argument $arguments -WorkingDirectory $config.PomocnikDir
$trigger=New-ScheduledTaskTrigger -AtLogOn -User $identity.Name
$settings=New-ScheduledTaskSettingsSet -RestartCount 10 -RestartInterval (New-TimeSpan -Minutes 1) -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew
$principal=New-ScheduledTaskPrincipal -UserId $identity.Name -LogonType Interactive -RunLevel Limited
if ($PSCmdlet.ShouldProcess($taskName,'Register and start current-user Papayai helper task')) {
  if ($existing -and $existing.State -eq 'Running') { Stop-ScheduledTask -TaskName $taskName }
  Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Description $description -Force | Out-Null
  Start-ScheduledTask -TaskName $taskName
  Write-Host ('Uloha spustena: '+$taskName)
  Write-Host ('Rezim: '+$(if($config.Live){'ZIVY'}elseif($config.Discovery){'VYHLEDAVANI BEZ ODESILANI'}else{'NAHLED'}))
  Write-Host ('Denik: '+(Join-Path $config.PomocnikDir 'denik.log'))
  Write-Host ('Zastaveni: Stop-ScheduledTask -TaskName "'+$taskName+'"')
}
