# Windows Görev Zamanlayıcısı görevini kurar: her gün belirli saatte + bilgisayar kapalıydıysa açılınca kaçırılanı çalıştırır.
# Kullanım (PowerShell): .\scripts\apifootball\windows\gorev-kur.ps1 -Saat "09:30"
# Görev yalnız `-Komut devam -Sessiz` çalıştırır: menü 3/4 ile BAŞLAMIŞ indirmeyi sürdürür; pilot raporu ve onay ifadesi olmadan tam indirme başlamaz.
# Anahtar bu betikte YOKTUR; gunluk-calistir.cmd, baslat.ps1 aracılığıyla şifreli (DPAPI) kayıtlı anahtarı okur (önce baslat.cmd ile kaydedin).
param([string]$Saat = "09:30", [string]$GorevAdi = "ApiFootballGunluk")

$cmd = Join-Path $PSScriptRoot "gunluk-calistir.cmd"
if (-not (Test-Path $cmd)) { throw "gunluk-calistir.cmd bulunamadı: $cmd" }
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw "Node.js kurulu değil (Node 20 ya da üstü)." }

$eylem = New-ScheduledTaskAction -Execute $cmd
$tetik = New-ScheduledTaskTrigger -Daily -At $Saat
$ayar = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Hours 3)
Register-ScheduledTask -TaskName $GorevAdi -Action $eylem -Trigger $tetik -Settings $ayar -Description "API-Football günlük veri toplama (paketin güvenli günlük sınırına kadar)" -Force | Out-Null
Write-Host "Görev kuruldu: $GorevAdi (her gün $Saat; kaçırılan çalıştırma bilgisayar açılınca telafi edilir)."
Write-Host "Denetim: Get-ScheduledTaskInfo -TaskName $GorevAdi ; log: veri-ham\api-football\gunluk.log"
