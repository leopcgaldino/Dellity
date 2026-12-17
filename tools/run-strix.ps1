# Executa o Strix contra uma copia temporaria do projeto (o Strix monta o alvo
# como leitura/escrita). Requisitos:
#   - Docker instalado e rodando (Docker Desktop/WSL2 ou host Linux)
#   - Strix instalado e no PATH (https://strix.ai/install ou binario do release)
#   - STRIX_LLM e LLM_API_KEY definidos (ex.: openrouter/z-ai/glm-5.3)
# Uso, na raiz do repositorio:
#   $env:STRIX_LLM = "openrouter/z-ai/glm-5.3"; $env:LLM_API_KEY = "..."
#   .\tools\run-strix.ps1
$ErrorActionPreference = 'Stop'
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  throw 'Docker nao encontrado no PATH. Instale o Docker Desktop e inicie o daemon.'
}
& docker info *> $null
if ($LASTEXITCODE -ne 0) { throw 'Docker daemon nao esta rodando.' }
if (-not (Get-Command strix -ErrorAction SilentlyContinue)) {
  throw 'strix nao encontrado no PATH. Instale em https://strix.ai/install ou baixe o binario do release.'
}
if (-not $env:STRIX_LLM -or -not $env:LLM_API_KEY) {
  throw 'Defina STRIX_LLM e LLM_API_KEY antes de rodar (ex.: $env:STRIX_LLM="openrouter/z-ai/glm-5.3").'
}

$root = Split-Path -Parent $PSScriptRoot
$work = Join-Path $env:TEMP ('dellity-strix-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force -Path $work | Out-Null
$roboArgs = @($root, $work, '/MIR', '/NFL', '/NDL', '/NJH', '/NJS', '/NP', '/XD', '.git', 'node_modules', 'playstore', 'strix_runs')
& robocopy @roboArgs | Out-Null
if ($LASTEXITCODE -ge 8) { throw "Falha ao copiar o projeto para $work" }
$global:LASTEXITCODE = 0

$instruction = 'Audite o jogo web estatico Castelo Sombrio (HTML/JS/CSS/PWA + integracao Capacitor/AdMob): procure XSS/HTML injection em saves importados/nuvem, falhas de CSP/SRI, cache do service worker, seguranca das regras Firebase/Firestore, logica do limite mensal de Ambar e da recompensa de anuncio Ads. Valide os achados com PoC.'

Push-Location $root
try {
  & strix -n --target $work --scan-mode quick --instruction $instruction
  exit $LASTEXITCODE
} finally {
  Pop-Location
}
