# Flaş bellek paketi: <hedef>\program (uygulama dosyaları) + sunucu.ps1 + baslat.ps1 + PistonKontrol.bat + BENIOKU.txt
# Kullanım: powershell -ExecutionPolicy Bypass -File kurulum\paket-hazirla.ps1 -Hedef "C:\...\USB-PistonKontrol"
param([Parameter(Mandatory)][string]$Hedef)
$Kaynak = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$prog = Join-Path $Hedef 'program'
New-Item -ItemType Directory -Force $prog | Out-Null
$dosyalar = 'index.html','app.js','engine.js','rings.js','fixture.js','seat.js','context.js','ust.js','sequence.js','opencv.js','style.css','sw.js','manifest.webmanifest','icon-192.png','icon-512.png','apple-touch-icon.png','OPENCV-LICENSE.txt','yuz.js','yolo.js','yuz-modeli.onnx','YUZ-MODELI-LICENSE.txt'
foreach ($d in $dosyalar) { Copy-Item -Force (Join-Path $Kaynak $d) $prog }
New-Item -ItemType Directory -Force (Join-Path $prog 'yolo') | Out-Null
Copy-Item -Force (Join-Path $Kaynak 'yolo\*') (Join-Path $prog 'yolo')
Copy-Item -Force (Join-Path $PSScriptRoot 'sunucu.ps1') $Hedef
Copy-Item -Force (Join-Path $PSScriptRoot 'baslat.ps1') $Hedef
Copy-Item -Force (Join-Path $PSScriptRoot 'ustte.ps1') $Hedef
Copy-Item -Force (Join-Path $PSScriptRoot 'PistonKontrol.bat') $Hedef
Copy-Item -Force (Join-Path $PSScriptRoot 'BENIOKU.txt') $Hedef
# Lamba ayarı yerinde doldurulmuşsa üzerine yazılmaz.
if (-not (Test-Path (Join-Path $Hedef 'isik.json'))) { Copy-Item (Join-Path $PSScriptRoot 'isik.json') $Hedef }
Write-Host "Paket hazir: $Hedef"
