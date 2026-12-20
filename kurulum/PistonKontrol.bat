@echo off
rem PistonKontrol'u bu bilgisayarda kendi penceresinde acar. Cift tiklayin.
rem Asil isi baslat.ps1 yapar: sunucuyu acar, hazir olmasini bekler, Edge penceresini acar.
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0baslat.ps1"
set "KOD=%errorlevel%"
rem 2 = baslat.ps1 sorunu kendi uyari penceresinde gosterdi. Baska hata kodu: betik hic calisamadi.
if "%KOD%"=="0" exit /b 0
if "%KOD%"=="2" exit /b 2
echo.
echo PistonKontrol baslatilamadi (hata kodu %KOD%).
echo Bilgisayarin guvenlik ayarlari ya da virus programi PowerShell betigini engelliyor olabilir.
echo BENIOKU.txt dosyasindaki "SORUN GIDERME" bolumune bakin.
echo.
pause
