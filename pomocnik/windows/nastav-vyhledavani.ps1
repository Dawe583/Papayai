<# Prompts locally; no API key is accepted as a command-line argument or uploaded. #>
[CmdletBinding()]
param([string]$ProfileDir = '')
$ErrorActionPreference='Stop'
if (!$ProfileDir) { $ProfileDir=if($env:POMOCNIK_PROFIL){$env:POMOCNIK_PROFIL}else{Join-Path (Split-Path $PSScriptRoot -Parent) 'profil'} }
$ProfileDir=[IO.Path]::GetFullPath($ProfileDir)
[IO.Directory]::CreateDirectory($ProfileDir) | Out-Null
$keyFile=Join-Path $ProfileDir 'search-keys.json'
if (!(Test-Path -LiteralPath $keyFile)) { [IO.File]::WriteAllText($keyFile,'{}') }
# Lock down the still-empty file before writing credentials. Existing files are restricted too.
$identity=[Security.Principal.WindowsIdentity]::GetCurrent()
$acl=New-Object Security.AccessControl.FileSecurity
$acl.SetOwner($identity.User)
$acl.SetAccessRuleProtection($true,$false)
$rule=New-Object Security.AccessControl.FileSystemAccessRule($identity.User,'FullControl','Allow')
$acl.AddAccessRule($rule)
Set-Acl -LiteralPath $keyFile -AclObject $acl
$values=[ordered]@{}
try { $existing=Get-Content -LiteralPath $keyFile -Raw | ConvertFrom-Json } catch { throw 'search-keys.json neni platny JSON. Opravte nebo odlozte tento mistni soubor a spustte nastaveni znovu.' }
foreach($key in @('SERPER_KEY','PLACES_KEY')) {
  $saved=$existing.PSObject.Properties[$key]
  if($saved -and $saved.Value -is [string]) { $values[$key]=[string]$saved.Value }
  do {
  $accepted=$false
  $secure=Read-Host ($key+' (vlozte pravym tlacitkem nebo Shift+Insert; Enter ponecha puvodni; - odstrani)') -AsSecureString
  $pointer=[IntPtr]::Zero
  $plain=$null
  try {
    if($secure.Length -gt 0) {
      $pointer=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
      $plain=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer).Trim()
      if($plain -eq '-') { $values.Remove($key); $accepted=$true }
    } else {
      $plain=[string]$values[$key]
    }
    if(!$accepted) {
      if($plain.Length -lt 16 -or $plain.Length -gt 4096 -or $plain -match '\s' -or $plain -match '^\*+$') {
        Write-Host ('Neulozeno: zachyceno '+$plain.Length+' znaku. Vlozte cely API klic znovu, pravym tlacitkem nebo Shift+Insert.')
      } else {
        $values[$key]=$plain
        $accepted=$true
        Write-Host ('Prijato '+$plain.Length+' znaku. Platnost overi az vyhledavaci sluzba.')
      }
    }
  } finally {
    if($pointer -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
    $secure.Dispose(); $plain=$null
  }
  } while(!$accepted)
}
[IO.File]::WriteAllText($keyFile,($values | ConvertTo-Json),[Text.UTF8Encoding]::new($false))
Write-Host ('Ulozeno lokalne: '+$keyFile)
Write-Host 'Restartujte vlastni ulohu pomocnika. Klice se neposilaji do Papayai ani Supabase a nevypisuji se do deniku.'
