$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$publish = Join-Path $root 'dist/win-x64'
$zip = Join-Path $root 'dist/PetCursor-Windows-x64.zip'

dotnet publish "$PSScriptRoot/CatCursor.csproj" -c Release -r win-x64 --self-contained -p:PublishSingleFile=true -o $publish
if ($LASTEXITCODE -ne 0) { throw 'Windows publish failed' }

Compress-Archive -LiteralPath "$publish/PetCursor.exe","$root/LICENSE","$root/README.md" -DestinationPath $zip -Force
Get-FileHash -LiteralPath $zip -Algorithm SHA256
Write-Host "Built: $zip"
