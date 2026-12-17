# Regenera os bundles JS em vendor/ a partir dos pacotes usados pelo app Android:
#   vendor/capacitor-admob.js          (@capacitor-community/admob@9.1.0 + @capacitor/core@9.2.0)
#   vendor/capacitor-purchase.js       (capacitor-plugin-cdv-purchase@13.20.1)
#   vendor/capacitor-notifications.js  (@capacitor/local-notifications@9.0.0)
# Requer Node.js/npm no PATH. Rode a partir da raiz do repositorio:
#   .\tools\build-admob-bundle.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$vendor = Join-Path $root 'vendor'
$work = Join-Path $env:TEMP ('dellity-vendor-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force -Path $work | Out-Null
Push-Location $work
try {
  '{"name":"dellity-vendor-bundles","private":true}' | Set-Content package.json -Encoding ASCII
  & npm install --no-audit --no-fund --legacy-peer-deps "@capacitor/core@9.2.0" "@capacitor-community/admob@9.1.0" "capacitor-plugin-cdv-purchase@13.20.1" "@capacitor/local-notifications@9.0.0" "esbuild@0.28.2"
  if ($LASTEXITCODE -ne 0) { throw "npm install falhou" }
  New-Item -ItemType Directory -Force -Path $vendor | Out-Null

  "import { AdMob } from '@capacitor-community/admob';`nwindow.CasteloAdMobPlugin = AdMob;`n" | Set-Content entry-admob.js -Encoding UTF8
  & npx esbuild entry-admob.js --bundle --format=iife --minify --target=es2018 --legal-comments=inline "--banner:js=/* Bundle gerado de @capacitor-community/admob@9.1.0 + @capacitor/core@9.2.0 (MIT). Regenere com tools/build-admob-bundle.ps1. */" "--outfile=$vendor\capacitor-admob.js"
  if ($LASTEXITCODE -ne 0) { throw "esbuild admob falhou" }

  "import { store, ProductType, Platform, ErrorCode } from 'capacitor-plugin-cdv-purchase';`nwindow.CasteloPurchasePlugin = { store, ProductType, Platform, ErrorCode };`n" | Set-Content entry-purchase.js -Encoding UTF8
  & npx esbuild entry-purchase.js --bundle --format=iife --minify --target=es2018 --legal-comments=inline "--banner:js=/* Bundle gerado de capacitor-plugin-cdv-purchase@13.20.1 (MIT). Regenere com tools/build-admob-bundle.ps1. */" "--outfile=$vendor\capacitor-purchase.js"
  if ($LASTEXITCODE -ne 0) { throw "esbuild purchase falhou" }

  "import { LocalNotifications } from '@capacitor/local-notifications';`nwindow.CasteloLocalNotificationsPlugin = LocalNotifications;`n" | Set-Content entry-notify.js -Encoding UTF8
  & npx esbuild entry-notify.js --bundle --format=iife --minify --target=es2018 --legal-comments=inline "--banner:js=/* Bundle gerado de @capacitor/local-notifications@9.0.0 (MIT). Regenere com tools/build-admob-bundle.ps1. */" "--outfile=$vendor\capacitor-notifications.js"
  if ($LASTEXITCODE -ne 0) { throw "esbuild notifications falhou" }

  Write-Host "Bundles gerados em $vendor"
} finally {
  Pop-Location
}
