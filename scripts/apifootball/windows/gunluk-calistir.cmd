@echo off
rem API-Football gunluk DEVAM (yalniz baslamis indirmeyi surdurur; yeni is ya da tam indirme baslatamaz). Gunluk toplama (Windows Gorev Zamanlayicisi icin). Anahtari YAZMAZ: baslat.ps1 sifreli (DPAPI) kayitli anahtari okur.
rem Once baslat.cmd ile anahtari "Sifreli kaydet" secenegiyle bir kez kaydedin. Cikti Git disi log dosyasina eklenir: veri-ham\api-football\gunluk.log
setlocal
cd /d "%~dp0\..\..\.."
if not exist "veri-ham\api-football" mkdir "veri-ham\api-football"
set "LOG=veri-ham\api-football\gunluk.log"
echo ===== %DATE% %TIME% ===== >> "%LOG%"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0baslat.ps1" -Komut devam -Sessiz >> "%LOG%" 2>&1
echo cikis kodu: %ERRORLEVEL% >> "%LOG%"
endlocal
