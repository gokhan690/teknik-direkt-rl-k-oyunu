@echo off
rem Teknik Direktor - API-Football veri toplama baslaticisi (cift tiklayin).
rem Anahtar bu dosyada YOKTUR; PowerShell betigi sorar ve yalnizca surec ortamina verir.
chcp 65001 >nul
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0baslat.ps1" %*
echo.
echo Cikmak icin bir tusa basin...
pause >nul
