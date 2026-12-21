@echo off
rem Teknik Direktor V8.2 - TEK TIKLA GUNCELLEME (cift tiklayin). Mevcut V8 klasorunu bulur, yedekler, yeni arac dosyalarini kurar, yerel raporlari yeniden uretir.
rem API anahtari bu dosyada YOKTUR ve kullanilmaz; hicbir API sorgusu gonderilmez.
chcp 65001 >nul
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0guncelle.ps1" %*
echo.
echo Cikmak icin bir tusa basin...
pause >nul
