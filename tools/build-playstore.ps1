# Copia os arquivos web do jogo para playstore/www (usado pelo projeto Capacitor).
# Uso, na raiz do repositorio:
#   .\tools\build-playstore.ps1
# Depois: cd playstore; npx cap sync android
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$dest = Join-Path $root 'playstore\www'
New-Item -ItemType Directory -Force -Path $dest | Out-Null

# Copia tudo da raiz exceto pastas de build/docs/ferramentas.
$excludeDirs = @('.git', 'playstore', 'node_modules', 'tools', '.github')
$excludeFiles = @('*.md', 'firestore.rules', '.gitignore')
$roboArgs = @($root, $dest, '/MIR', '/NFL', '/NDL', '/NJH', '/NJS', '/NP', '/XD') + $excludeDirs + @('/XF') + $excludeFiles
& robocopy @roboArgs | Out-Null
# Robocopy usa codigos 0-7 como sucesso (1 = arquivos copiados).
if ($LASTEXITCODE -ge 8) { throw "robocopy falhou (codigo $LASTEXITCODE)" }
$global:LASTEXITCODE = 0
Write-Host "Arquivos web copiados para $dest"
