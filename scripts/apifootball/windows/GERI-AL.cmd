@echo off
rem Teknik Direktor V8.2 - GERI AL (cift tiklayin). Son guncellemenin yedegini geri yukler; ham veriye dokunmaz. API anahtari kullanilmaz.
chcp 65001 >nul
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0geri-al.ps1" %*
echo.
echo Cikmak icin bir tusa basin...
pause >nul
