param(
  [Parameter(Mandatory=$true)][ValidateSet('create','password','remove')][string]$Action,
  [Parameter(Mandatory=$true)][string]$Name
)
$scriptPath = Join-Path $PSScriptRoot 'manage-account.mjs'
$envFile = Join-Path $PSScriptRoot '.env'
if ($Action -eq 'remove') {
  & node "--env-file-if-exists=$envFile" $scriptPath $Action $Name
  exit $LASTEXITCODE
}
$password = Read-Host "Passwort für $Name" -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($password)
$oldEncoding = $OutputEncoding
try {
  $OutputEncoding = [System.Text.UTF8Encoding]::new($false)
  [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) | & node "--env-file-if-exists=$envFile" $scriptPath $Action $Name
  $result = $LASTEXITCODE
} finally {
  $OutputEncoding = $oldEncoding
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
  $password.Dispose()
}
exit $result

