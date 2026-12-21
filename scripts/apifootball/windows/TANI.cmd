@echo off
rem Teknik Direktor V8.2 - TANI PAKETI (cift tiklayin). Tani/denetim dosyalarini TEK ZIP'te toplar. Hicbir API sorgusu gonderilmez.
rem API anahtari bu dosyada YOKTUR; varsa yalnizca sizinti taramasi icin surec ortamina verilir, hicbir yere yazilmaz.
chcp 65001 >nul
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0tani.ps1" %*
echo.
echo Cikmak icin bir tusa basin...
pause >nul
