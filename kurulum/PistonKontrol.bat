@echo off
rem PistonKontrol'u bu bilgisayarda kendi penceresinde acar. Cift tiklayin.
cd /d "%~dp0"
start "" /min powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0sunucu.ps1"
timeout /t 2 /nobreak >nul
set "URL=http://localhost:8765/"
rem Ayri tarayici profili: acik olan diger pencerelerden etkilenmez, kamera izni burada saklanir.
set "PROFIL=%LOCALAPPDATA%\PistonKontrol\tarayici"
rem Arka planda yavaslatma kapali: baska program one gelse de analiz ve kayit surer.
set "AYAR=--app=%URL% --user-data-dir="%PROFIL%" --no-first-run --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --enable-experimental-web-platform-features"
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" %AYAR%
) else if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" %AYAR%
) else if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
  start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" %AYAR%
) else (
  start "" %URL%
)
