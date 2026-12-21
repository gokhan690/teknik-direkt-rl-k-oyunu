# Görevi kaldırır. Kullanım: .\scripts\apifootball\windows\gorev-kaldir.ps1
param([string]$GorevAdi = "ApiFootballGunluk")
Unregister-ScheduledTask -TaskName $GorevAdi -Confirm:$false
Write-Host "Görev kaldırıldı: $GorevAdi"
