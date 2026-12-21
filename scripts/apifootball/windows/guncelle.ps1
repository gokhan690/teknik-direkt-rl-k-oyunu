# Teknik Direktör V8.2 - TEK TIKLA GÜNCELLEME ve GERİ ALMA başlatıcısı (Windows PowerShell 5.1 / PowerShell 7).
# GUNCELLE.cmd -> bu betik -Komut guncelle; GERI-AL.cmd -> geri-al.ps1 -> bu betik -Komut geri-al. Bütün mantık Node tarafındadır
# (scripts\apifootball\guncelle.mjs; Linux'ta test edilir); bu betik yalnız Node'u denetler, arama klasörlerini toplar ve Node'u çalıştırır.
# API ANAHTARI: bu betik anahtarı SORMAZ, OKUMAZ, ŞİFRELİ ANAHTAR DOSYASINA (%LOCALAPPDATA%\TeknikDirektorVeri) DOKUNMAZ; alt süreç ortamından anahtar çıkarılır
# ve API_FOOTBALL_SORGUSUZ=1 verilir (hiçbir API sorgusu gönderilemez).
#   -Eski <klasör>   güncellenecek (ya da geri alınacak) mevcut V8 klasörü; verilmezse kendiliğinden aranır
#   -Yedek <ad>      (geri al) belirli yedek klasörü; verilmezse en yenisi
#   -Zorla           (geri al) güncellemeden sonra değişmiş dosyaları da yedekle ezer
#   -Evet            soru sormadan (yalnız -Eski ile anlamlıdır)
#   -Acma            kontrol ekranını tarayıcıda açma
param(
    [string]$Komut = 'guncelle',
    [string]$Eski = '',
    [string]$Yedek = '',
    [switch]$Zorla,
    [switch]$Evet,
    [switch]$Acma
)

$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }
try { [Console]::InputEncoding = [System.Text.Encoding]::UTF8 } catch { }
$OutputEncoding = [System.Text.Encoding]::UTF8
# Konsol kod sayfası 65001 (UTF-8): Türkçe ve yabancı harfler Node çıktısında bozulmasın. (Hata verirse sessiz geçilir.)
try { $null = & "$env:SystemRoot\System32\chcp.com" 65001 } catch { }

function Yaz([string]$Metin, [string]$Renk = 'Gray') { Write-Host $Metin -ForegroundColor $Renk }

function Kok-Bul {
    # Bu betik <yeni kök>\scripts\apifootball\windows\ altındadır; kök = üç üst klasör (yeni ZIP'in açıldığı klasör).
    $aday = [System.IO.Path]::GetFullPath([System.IO.Path]::Combine($PSScriptRoot, '..', '..', '..'))
    $cli = [System.IO.Path]::Combine($aday, 'scripts', 'apifootball', 'cli.mjs')
    if (-not (Test-Path $cli)) {
        throw "Araç dosyaları bulunamadı: $cli. ZIP'i olduğu gibi (alt klasör yapısını bozmadan) bir klasöre açın."
    }
    return $aday
}

function Node-Denetle {
    $n = Get-Command node -ErrorAction SilentlyContinue
    if (-not $n) {
        Yaz 'Node.js bulunamadı. Bu araç Node.js 20 ya da üstünü gerektirir.' 'Yellow'
        Yaz '  1) https://nodejs.org adresinden "LTS" sürümünü indirip kurun (Next, Next, Finish).' 'Yellow'
        Yaz '  2) Ya da PowerShell''de:  winget install OpenJS.NodeJS.LTS' 'Yellow'
        Yaz '  Kurulumdan sonra bu pencereyi kapatıp GUNCELLE.cmd dosyasını yeniden çift tıklayın.' 'Yellow'
        return $false
    }
    $s = (& node -v).Trim()
    if ($s -match '^v(\d+)\.') {
        if ([int]$Matches[1] -lt 20) {
            Yaz "Node.js sürümünüz $s; 20 ya da üstü gerekir. https://nodejs.org adresinden LTS sürümünü kurun." 'Yellow'
            return $false
        }
    }
    return $true
}

function Arama-Kokleri {
    # Masaüstü / Belgeler / İndirilenler (OneDrive yönlendirmeleri dahil: Windows'un bildirdiği GERÇEK yollar). Node ayrıca ortak adları ve OneDrive* klasörlerini kendisi de dener.
    $liste = New-Object System.Collections.Generic.List[string]
    foreach ($ad in @('Desktop', 'MyDocuments')) {
        try { $y = [Environment]::GetFolderPath($ad); if ($y) { $liste.Add($y) } } catch { }
    }
    try {
        $kayit = Get-ItemProperty -Path 'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders' -ErrorAction Stop
        $d = $kayit.'{374DE290-123F-4565-9164-39C4925E467B}'
        if ($d) { $liste.Add([Environment]::ExpandEnvironmentVariables($d)) }
    } catch { }
    foreach ($ad in @('OneDrive', 'OneDriveConsumer', 'OneDriveCommercial')) {
        $v = [Environment]::GetEnvironmentVariable($ad)
        if ($v) { $liste.Add($v) }
    }
    return (($liste | Where-Object { $_ } | Select-Object -Unique) -join ';')
}

function Node-Calistir([string[]]$Argumanlar) {
    $cli = [System.IO.Path]::Combine($script:Kok, 'scripts', 'apifootball', 'cli.mjs')
    # SORGUSUZ: anahtar ortamdan çıkarılır, sorgusuz koruma açılır (Node alt süreçleri de aynı korumayla çalışır).
    Remove-Item -Path Env:\API_FOOTBALL_KEY -ErrorAction SilentlyContinue
    $env:API_FOOTBALL_SORGUSUZ = '1'
    Push-Location $script:Kok
    try {
        # Node konsolu DOĞRUDAN devralır (boru yok): numaralı klasör listesi ve E/H soruları anında görünür.
        $arg = @(('"' + $cli + '"')) + @($Argumanlar | ForEach-Object { '"' + ([string]$_).Replace('"', '\"') + '"' })
        $p = Start-Process -FilePath 'node' -ArgumentList $arg -NoNewWindow -Wait -PassThru
        $null = $p.Handle
        return [int]$p.ExitCode
    }
    finally { Pop-Location }
}

try {
    $script:Kok = Kok-Bul
    if (-not (Node-Denetle)) { exit 3 }
    if ($Komut -ne 'guncelle' -and $Komut -ne 'geri-al') { Yaz "Bilinmeyen komut: $Komut (guncelle ya da geri-al)" 'Red'; exit 1 }
    $a = @($Komut, '--yeni', $script:Kok)
    $kokler = Arama-Kokleri
    if ($kokler) { $a += @('--ara', $kokler) }
    if ($Eski -ne '') { $a += @('--eski', $Eski.Trim('"').TrimEnd('\')) }
    if ($Yedek -ne '') { $a += @('--yedek', $Yedek) }
    if ($Zorla) { $a += '--zorla' }
    if ($Evet) { $a += '--evet' }
    if ($Acma) { $a += '--acma' }
    Yaz ''
    if ($Komut -eq 'guncelle') {
        Yaz '==== Teknik Direktör V8.2 - tek tıkla güncelleme ====' 'Cyan'
        Yaz 'Mevcut V8 klasörünüz aranır, yedeklenir; yeni araç dosyaları kurulur; yerel raporlar yeniden üretilir. API sorgusu GÖNDERİLMEZ, anahtar sorulmaz.' 'Gray'
    }
    else {
        Yaz '==== Teknik Direktör V8.2 - GERİ AL ====' 'Cyan'
        Yaz 'Son güncellemenin yedeği geri yüklenir. Ham veriye dokunulmaz.' 'Gray'
    }
    $kod = Node-Calistir $a
    Yaz ''
    if ($kod -eq 0) { Yaz 'Bitti.' 'Green' }
    elseif ($kod -eq 2) { Yaz 'İptal edildi ya da klasör seçilmedi; hiçbir dosya değiştirilmedi.' 'Yellow' }
    else { Yaz ("Başarısız (çıkış kodu $kod). Ayrıntı yukarıda ve veri-yerel\guncelleme\ klasöründeki loglarda. Eski dosyalara dönmek için GERI-AL.cmd çalıştırın.") 'Red' }
    exit $kod
}
catch {
    Yaz ("Hata: " + $_.Exception.Message) 'Red'
    exit 1
}
