# Teknik Direktör - API-Football veri toplama başlatıcısı (Windows PowerShell 5.1 / PowerShell 7).
# Çift tıklanan baslat.cmd bunu çağırır. Anahtar: ekrana yansımadan sorulur, isteğe bağlı olarak Windows DPAPI ile
# bu kullanıcıya özel şifrelenip depo DIŞINDA saklanır; Node sürecine yalnız ortam değişkeni (API_FOOTBALL_KEY) olarak verilir.
# Anahtar komut satırı argümanına, log dosyasına, ilerleme/rapor dosyalarına ya da bu betiğin çıktısına HİÇBİR ZAMAN yazılmaz.
#
# Etkileşimsiz kullanım (örn. Görev Zamanlayıcısı): baslat.ps1 -Komut run -Sessiz   (kayıtlı şifreli anahtar gerekir; soru sormaz)
#   -Komut: test | dogrula | kimlik | pilot | pilot-ek | pilot-tamamla | tam | devam | durum | esle | karsilastir | paket | kulup-inceleme | kulup-ice-aktar | kulup-ayari | lig-turleri | ayrilis-denetim | dusuk-dakika | ca-pa-dagilim | pilot-rapor | isim-modu | tani | plan-calistir | kulup-duzelt | anahtar-sil
#   -Kip baslangic|guncel: kadro seçimini (menü 8, 9, 14, 16, 17, 19) soru sormadan verir (boş = eski davranış: etkileşimsiz çalıştırmada başlangıç kadrosu, kip bayrağı yok).
#   -HocaKipi baslangic|guncel: menü 9 isim paketinde hoca kipini seçer ve KALICI olarak veri-yerel\isimler\tercih.json'a yazar (API_FOOTBALL_HOCA_KIPI); boş = kayıtlı tercih (yoksa başlangıç). İki paket (baslangic/guncel) her zaman üretilir.
#   -Isim gercek|kurgusal: bu çalıştırma için gerçek isim modunu zorlar (boş = yerel mod dosyası / paket varsa açık). Menü 20 modu kalıcı değiştirir (veri-yerel\isimler\mod.json).
#   -Sessiz yalnız soru sormayan, kapılı komutlarla kullanılır: test, durum, devam (devam yalnız BAŞLAMIŞ işi sürdürür; yeni iş ya da tam indirme başlatamaz).
param(
    [string]$Komut = '',
    [switch]$Sessiz,
    [string]$EnCok = '',
    [string]$EkKulup = '',
    [string]$Kip = '',
    [string]$HocaKipi = '',
    [string]$Isim = ''
)

$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }
try { [Console]::InputEncoding = [System.Text.Encoding]::UTF8 } catch { }
$OutputEncoding = [System.Text.Encoding]::UTF8
# Konsol kod sayfası 65001 (UTF-8): Türkçe ve yabancı harfler (ç ğ ı İ ö ş ü, ã ø ć) Node çıktısında ve girdisinde bozulmasın. (Hata verirse sessiz geçilir.)
try { $null = & "$env:SystemRoot\System32\chcp.com" 65001 } catch { }

$AnahtarKlasoru = Join-Path $env:LOCALAPPDATA 'TeknikDirektorVeri'
$AnahtarDosyasi = Join-Path $AnahtarKlasoru 'apikey.dpapi'
$script:OturumAnahtari = $null
$script:Kok = $null
if ($Isim -match '^(gercek|kurgusal)$') { $env:API_FOOTBALL_ISIM_MODU = $Isim.ToLowerInvariant() }
elseif ($Isim -ne '') { throw "Geçersiz -Isim: $Isim (gercek ya da kurgusal olmalı)." }

function Yaz([string]$Metin, [string]$Renk = 'Gray') { Write-Host $Metin -ForegroundColor $Renk }

function Kip-Normallestir([string]$Deger) {
    # -Kip değerini 'baslangic' ya da 'guncel' yapar; bilinmeyen değer hata verir (yanlış kadro sessizce seçilmez).
    switch -Regex ($Deger.Trim().ToLowerInvariant()) {
        '^(b|baslangic|başlangıç|temmuz)$' { return 'baslangic' }
        '^(g|guncel|güncel)$' { return 'guncel' }
        default { throw "Geçersiz kip: $Deger (baslangic ya da guncel olmalı)." }
    }
}

function Kadro-Sec([string]$Bos = 'başlangıç kadrosu') {
    # Menü 8, 9, 16, 17, 19 için BAŞLANGIÇ (B) / GÜNCEL (G) kadro seçimi. Döner: '' (kip bayrağı yok = eski davranış), 'baslangic' ya da 'guncel'.
    # -Kip verilmişse soru sorulmaz; -Sessiz ise bayrak eklenmez. Boş cevap = eski davranış ($Bos metni ne olduğunu söyler).
    if ($Kip -ne '') { return (Kip-Normallestir $Kip) }
    if ($Sessiz) { return '' }
    while ($true) {
        Yaz 'Hangi kadro için?' 'Cyan'
        Yaz '  B  BAŞLANGIÇ kadrosu: 1 Temmuz başlangıç kariyeri (reyting-sonuc.json)'
        Yaz '  G  GÜNCEL kadro: bugünkü kadro (reyting-sonuc-guncel.json; menü 7 ile üretilir)'
        $c = Read-Host -Prompt ("Kadro (B/G; boş = " + $Bos + ")")
        if ([string]::IsNullOrWhiteSpace($c)) { return '' }
        if ($c -match '^[Bb]') { return 'baslangic' }
        if ($c -match '^[Gg]') { return 'guncel' }
        Yaz 'B ya da G yazın (ya da boş bırakın).' 'Yellow'
    }
}

function Kip-Argumani([string[]]$Argumanlar, [string]$Kadro) {
    if ($Kadro -ne '') { return @($Argumanlar + @('--kip', $Kadro)) }
    return @($Argumanlar)
}

function Kip-Eki([string]$Kadro) { if ($Kadro -eq 'guncel') { return '-guncel' } else { return '' } }

function Kok-Bul {
    # Bu betik <kök>\scripts\apifootball\windows\ altındadır; kök = üç üst klasör.
    $aday = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..\..'))
    $cli = Join-Path $aday 'scripts\apifootball\cli.mjs'
    if (-not (Test-Path $cli)) {
        throw "Araç dosyaları bulunamadı: $cli. 'scripts\apifootball' klasörünü olduğu gibi (alt klasör yapısını bozmadan) kopyalayın."
    }
    return $aday
}

function Node-Denetle {
    $n = Get-Command node -ErrorAction SilentlyContinue
    if (-not $n) {
        Yaz 'Node.js bulunamadı. Bu araç Node.js 20 ya da üstünü gerektirir.' 'Yellow'
        Yaz '  1) https://nodejs.org adresinden "LTS" sürümünü indirip kurun (Next, Next, Finish).' 'Yellow'
        Yaz '  2) Ya da PowerShell''de:  winget install OpenJS.NodeJS.LTS' 'Yellow'
        Yaz '  Kurulumdan sonra bu pencereyi kapatıp baslat.cmd dosyasını yeniden çift tıklayın.' 'Yellow'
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

function Anahtar-Kayitli-mi { return (Test-Path $AnahtarDosyasi) }

function Guvenli-Metin([System.Security.SecureString]$Guvenli) {
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Guvenli)
    try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
}

function Anahtar-Sor {
    Yaz ''
    Yaz 'API-Football anahtarınızı yapıştırıp Enter''a basın (yazılanlar ekranda görünmez):' 'Cyan'
    $guvenli = Read-Host -Prompt 'Anahtar' -AsSecureString
    $duz = (Guvenli-Metin $guvenli).Trim()
    if ($duz -notmatch '^\S{16,128}$') {
        $duz = $null
        throw 'Anahtar geçersiz görünüyor (boşluk içermeyen, en az 16 karakter olmalı). Panodan yeniden kopyalayın.'
    }
    $guvenli = ConvertTo-SecureString -String $duz -AsPlainText -Force
    $duz = $null
    Yaz ''
    Yaz 'Anahtar nasıl saklansın?' 'Cyan'
    Yaz '  [E] Şifreli kaydet: bu Windows kullanıcısına özel (DPAPI); depo DIŞINDA şu klasörde:'
    Yaz "      $AnahtarKlasoru"
    Yaz '  [H] Kaydetme: yalnız bu pencere açıkken kullan (kapatınca unutulur).'
    $c = Read-Host -Prompt 'Seçiminiz (E/H)'
    if ($c -match '^[EeYy]') {
        New-Item -ItemType Directory -Force -Path $AnahtarKlasoru | Out-Null
        $guvenli | ConvertFrom-SecureString | Set-Content -Path $AnahtarDosyasi -Encoding ASCII
        Yaz 'Anahtar şifreli olarak kaydedildi (yalnız bu Windows kullanıcısı çözebilir).' 'Green'
    }
    else {
        Yaz 'Anahtar yalnız bu oturumda tutulacak.' 'Green'
    }
    $script:OturumAnahtari = $guvenli
}

function Anahtari-Ortama-Ver {
    # Anahtarı yalnız bu sürecin ortam değişkenine koyar (Node çocuk süreci miras alır). Komut satırına yazılmaz.
    if ($script:OturumAnahtari) { $g = $script:OturumAnahtari }
    elseif (Anahtar-Kayitli-mi) {
        try { $g = (Get-Content -Path $AnahtarDosyasi -Raw).Trim() | ConvertTo-SecureString }
        catch { throw 'Kayıtlı anahtar çözülemedi (başka kullanıcı/bilgisayar olabilir). Menüden 10 ile silip yeniden girin.' }
    }
    elseif ($Sessiz) { throw 'Kayıtlı anahtar yok; etkileşimsiz çalıştırma için önce baslat.cmd ile anahtarı şifreli kaydedin.' }
    else { Anahtar-Sor; $g = $script:OturumAnahtari }
    $env:API_FOOTBALL_KEY = Guvenli-Metin $g
}

function Anahtari-Ortamdan-Sil { Remove-Item -Path Env:\API_FOOTBALL_KEY -ErrorAction SilentlyContinue }

function Anahtari-Sil {
    if (Test-Path $AnahtarDosyasi) { Remove-Item -Path $AnahtarDosyasi -Force; Yaz 'Kayıtlı şifreli anahtar silindi.' 'Green' }
    else { Yaz 'Kayıtlı anahtar yoktu.' 'Yellow' }
    $script:OturumAnahtari = $null
    Anahtari-Ortamdan-Sil
    Yaz 'Not: Anahtarı API-Football panosundan da yenilemek isterseniz https://dashboard.api-football.com adresini kullanın.' 'DarkGray'
}

function Node-Calistir([string[]]$Argumanlar, [bool]$AnahtarGerek = $true) {
    $cli = Join-Path $script:Kok 'scripts\apifootball\cli.mjs'
    if ($AnahtarGerek) { Anahtari-Ortama-Ver }
    Push-Location $script:Kok
    try {
        # Node konsolu DOĞRUDAN devralır (boru yok): E/H sorusu ve onay ifadesi anında görünür. (Eskiden çıktı `| Out-Host` ile
        # boruya alınıyordu; satır sonu olmayan soru metni PowerShell'de cevap yazılana kadar görünmüyordu.)
        $arg = @(('"' + $cli + '"')) + @($Argumanlar | ForEach-Object { '"' + ([string]$_).Replace('"', '\"') + '"' })
        $p = Start-Process -FilePath 'node' -ArgumentList $arg -NoNewWindow -Wait -PassThru
        $null = $p.Handle
        return [int]$p.ExitCode
    }
    finally {
        Pop-Location
        Anahtari-Ortamdan-Sil
    }
}

function Rapor-Ac([string]$Dosya) {
    $yol = Join-Path $script:Kok ('veri-ham\api-football\rapor\' + $Dosya)
    if (Test-Path $yol) { Yaz "Rapor açılıyor: $yol" 'Green'; Start-Process $yol }
    else { Yaz "Rapor dosyası bulunamadı: $yol" 'Yellow' }
}

function Esle-Reyting {
    foreach ($k in @('match', 'rate')) {
        Yaz "--- $k ---" 'Cyan'
        $kod = Node-Calistir @($k) $false
        if ($kod -ne 0) { Yaz "'$k' hata kodu $kod ile bitti." 'Red'; return $kod }
    }
    return 0
}

function Pilot-Calistir {
    # Dört kulüp kural ile seçilir; sorgu sayısı ve süre gösterilir, E/H sorulur (Node tarafında). Bittiyse eşleştir + reyting + rapor.
    $kod = Node-Calistir @('run', '--pilot-oto')
    if ($kod -ne 0) { Yaz 'Pilot tamamlanmadı (iptal, kota ya da kesinti): eşleştirme ve rapor atlandı. Menü 5 ile kaldığı yerden sürdürün.' 'Yellow'; return $kod }
    $kod = Esle-Reyting
    if ($kod -ne 0) { return $kod }
    # İsteğe bağlı: eşleşmiş oyuncuların diskte olmayan önceki sezonları. Kesin sorgu sayısı gösterilir, E/H sorulur (H = atla).
    $kod = Node-Calistir @('run', '--pilot-tamamla')
    if ($kod -eq 0) { $kod = Esle-Reyting; if ($kod -ne 0) { return $kod } }
    $kod = Node-Calistir @('pilot-rapor') $false
    if ($kod -ne 0) { return $kod }
    Rapor-Ac 'pilot.html'
    return 0
}

function Pilot-Ek-Calistir {
    # Menü 11: pilota 2-4 ek kulüp. Önce SORGUSUZ plan (hangi kulüpler, tahmini sorgu/süre/kapsam) gösterilir; E/H onayından sonra çalışır
    # (Node tarafı planı bir kez daha gösterip yine E/H sorar). Mevcut dört kulübün indirilmiş verisi yeniden sorulmaz. Hedef (en az 100) düşürülmez.
    $n = $EkKulup
    if ($n -notmatch '^[234]$') {
        Yaz ''
        Yaz 'Pilota kaç ek kulüp eklensin? (2, 3 ya da 4; en yüksek itibarlı sıradaki kulüpler seçilir ve plan ekranında ADLARIYLA gösterilir.)' 'Cyan'
        $n = Read-Host -Prompt 'Ek kulüp sayısı (2-4)'
    }
    if ($n -notmatch '^[234]$') { Yaz 'Geçersiz sayı: yalnız 2, 3 ya da 4.' 'Yellow'; return 1 }
    Yaz '--- plan (henüz hiçbir sorgu gönderilmedi) ---' 'Cyan'
    $kod = Node-Calistir @('plan', '--pilot-ek', $n) $false
    if ($kod -ne 0) { return $kod }
    Yaz 'Yukarıdaki kulüpler, tahmini sorgu sayısı, süre ve bugünkü hak sizin için uygunsa devam edin.' 'Yellow'
    $c = Read-Host -Prompt ('Pilota ' + $n + ' ek kulüp eklensin mi (E/H)')
    if ($c -notmatch '^[EeYy]') { Yaz 'İptal edildi; hiçbir sorgu gönderilmedi.' 'Green'; return 0 }
    $kod = Node-Calistir @('run', '--pilot-oto', '--pilot-ek', $n)
    if ($kod -ne 0) { Yaz 'Ek kulüp indirmesi tamamlanmadı (iptal, kota ya da kesinti): eşleştirme ve rapor atlandı. Menü 5 ile kaldığı yerden sürdürün.' 'Yellow'; return $kod }
    $kod = Esle-Reyting
    if ($kod -ne 0) { return $kod }
    $kod = Node-Calistir @('run', '--pilot-tamamla')
    if ($kod -eq 0) { $kod = Esle-Reyting; if ($kod -ne 0) { return $kod } }
    $kod = Node-Calistir @('pilot-rapor') $false
    if ($kod -ne 0) { return $kod }
    Rapor-Ac 'pilot.html'
    return 0
}

function Karsilastir {
    # Menü 8 (ve -Komut karsilastir): başlangıç ya da güncel kadro. Güncel kip karsilastirma-guncel.html yazar; başlangıç dosyası değişmez.
    $kadro = Kadro-Sec 'başlangıç kadrosu'
    $kod = Node-Calistir (Kip-Argumani @('karsilastir') $kadro) $false
    if ($kod -eq 0) { Rapor-Ac ('karsilastirma' + (Kip-Eki $kadro) + '.html') }
    return $kod
}

function Pilot-Rapor-Calistir {
    # Menü 19 (ve -Komut pilot-rapor): pilot raporunu YENİDEN üretir (sorgusuz, anahtarsız). Güncel kipte pilot-guncel.html yazılır; tam indirme kapısı olan pilot-ozet.json DEĞİŞMEZ.
    $kadro = Kadro-Sec 'başlangıç kadrosu'
    $kod = Node-Calistir (Kip-Argumani @('pilot-rapor') $kadro) $false
    if ($kod -eq 0) { Rapor-Ac ('pilot' + (Kip-Eki $kadro) + '.html') }
    return $kod
}

function Ca-Pa-Dagilim-Calistir {
    # Menü 18 (ve -Komut ca-pa-dagilim): CA/PA dağılım denetimi (sorgusuz; yaş x mevki toplu tablosu, ad/kulüp yok). Çıktı: veri-yerel\ca-pa-dagilim.csv ve .txt
    Yaz 'Yaş grubu x mevki grubu başına CA, PA, gelişim alanı (PA-CA), CA=PA oranı: paket / eski kural (V7) / B kuralı (V8, motorun uyguladığı). Sorgu göndermez; hiçbir değeri değiştirmez.' 'Cyan'
    $kod = Node-Calistir @('ca-pa-dagilim') $false
    if ($kod -eq 0) {
        $klasor = Join-Path $script:Kok 'veri-yerel'
        Yaz ('Çıktılar (toplu tablo; ad, kulüp ve oyuncu anahtarı yok): ' + (Join-Path $klasor 'ca-pa-dagilim.csv') + ' ve ca-pa-dagilim.txt') 'Green'
    }
    return $kod
}

function Yerel-Dosya-Goster([string]$Etiket, [string]$Yol) {
    if (Test-Path $Yol) {
        $f = Get-Item $Yol
        Yaz ('  [var]  ' + $Etiket + ': ' + $Yol + ' (' + [math]::Round($f.Length / 1024) + ' KB, ' + $f.LastWriteTime.ToString('yyyy-MM-dd HH:mm') + ')') 'Green'
    }
    else { Yaz ('  [yok]  ' + $Etiket + ': ' + $Yol + ' (henüz üretilmedi)') 'DarkGray' }
}

function Paket-Olustur {
    # Menü 9 / paket: önce AD İÇERMEYEN kalibrasyon katmanları (başlangıç + güncel; ikisi de HER ZAMAN yazılır), sonra (varsa veriyle) yerel gerçek isim paketi. Anahtar gerekmez; sorgu atılmaz.
    # Kadro seçimi yalnız import ÖZET satırlarını daraltır. Hoca görev tarihi: başlangıç ya da güncel. İki paket HER ZAMAN ayrı yazılır (gercek-isimler-baslangic.json / -guncel.json);
    # gercek-isimler.json = TERCİH ettiğiniz kipin kopyasıdır. Seçiminiz KALICIDIR (veri-yerel\isimler\tercih.json); boş Enter = kayıtlı tercih. Güncelleme tercihe dokunmaz.
    $kadro = Kadro-Sec 'ikisi de'
    $kod = Node-Calistir (Kip-Argumani @('import') $kadro) $false
    if ($kod -ne 0) { return $kod }
    $hoca = ''
    $tercihDosyasi = Join-Path $script:Kok 'veri-yerel\isimler\tercih.json'
    $kayitli = ''
    if (Test-Path $tercihDosyasi) { try { $kayitli = [string](Get-Content -Path $tercihDosyasi -Raw | ConvertFrom-Json).hocaKipi } catch { $kayitli = '' } }
    if ($HocaKipi -ne '') { $hoca = Kip-Normallestir $HocaKipi }
    elseif (-not $Sessiz) {
        Yaz ''
        Yaz 'Hoca adları hangi tarihe göre seçilsin? (iki paket de üretilir; bu seçim gercek-isimler.json olarak oyunda kullanılacak kipi belirler)' 'Cyan'
        Yaz '  B  BAŞLANGIÇ: oyunun başlangıç tarihinde (1 Temmuz) görevde olan hoca'
        Yaz '  G  GÜNCEL: hoca kaydının alındığı günde görevde olan hoca'
        Yaz ('  Kayıtlı tercih: ' + $(if ($kayitli -eq 'guncel') { 'GÜNCEL' } elseif ($kayitli -eq 'baslangic') { 'BAŞLANGIÇ' } else { 'yok (varsayılan: başlangıç)' }))
        $c = Read-Host -Prompt 'Hoca tarihi (B/G; boş = kayıtlı tercih)'
        if ($c -match '^[Gg]') { $hoca = 'guncel' }
        elseif ($c -match '^[Bb]') { $hoca = 'baslangic' }
    }
    Yaz '--- isim paketi ---' 'Cyan'
    $eskiHoca = $env:API_FOOTBALL_HOCA_KIPI
    # Açık seçim ortam değişkeniyle iletilir; isim komutu bunu tercih dosyasına KALICI yazar. Seçim yoksa değişken HİÇ kurulmaz: kayıtlı tercih kullanılır (oturumdaki eski değer de bu çalıştırma için temizlenir).
    if ($hoca -eq 'guncel') { $env:API_FOOTBALL_HOCA_KIPI = 'guncel'; Yaz 'Hoca kipi: GÜNCEL (tercih dosyasına kaydedilecek).' 'Yellow' }
    elseif ($hoca -eq 'baslangic') { $env:API_FOOTBALL_HOCA_KIPI = 'baslangic'; Yaz 'Hoca kipi: BAŞLANGIÇ (tercih dosyasına kaydedilecek).' 'Yellow' }
    else { Remove-Item -Path Env:\API_FOOTBALL_HOCA_KIPI -ErrorAction SilentlyContinue; Yaz ('Hoca kipi: kayıtlı tercih (' + $(if ($kayitli -eq 'guncel') { 'güncel' } else { 'başlangıç' }) + ').') 'Yellow' }
    try { $kod = Node-Calistir @('isim') $false }
    finally {
        if ($null -eq $eskiHoca) { Remove-Item -Path Env:\API_FOOTBALL_HOCA_KIPI -ErrorAction SilentlyContinue } else { $env:API_FOOTBALL_HOCA_KIPI = $eskiHoca }
    }
    if ($kod -ne 0) { Yaz 'İsim paketi üretilemedi (kalibrasyon katmanları yine de yazıldı). Ayrıntı yukarıda.' 'Yellow'; return $kod }
    $dosya = Join-Path $script:Kok 'veri-yerel\isimler\gercek-isimler.json'
    Yaz ('İsim paketi dosyası: ' + $dosya) 'Green'
    Yaz 'Bu dosya gerçek adlar içerir; yalnız kendi cihazınızda kullanın, paylaşmayın/depoya eklemeyin. Oyunda: Ayarlar → gerçek isim paketi yükle' 'Yellow'
    Yaz ''
    Yaz 'Üretilen yerel dosyalar (hepsi Git dışıdır; isim dosyaları GERÇEK AD içerir):' 'Yellow'
    $isim = Join-Path $script:Kok 'veri-yerel\isimler'
    $kal = Join-Path $script:Kok 'veri-yerel\kalibrasyon'
    $rapor = Join-Path $script:Kok 'veri-ham\api-football\rapor'
    Yerel-Dosya-Goster 'isim paketi — ETKİN kip (tercih; oyunda: Ayarlar > gerçek isim paketi yükle)' (Join-Path $isim 'gercek-isimler.json')
    Yerel-Dosya-Goster 'isim paketi — başlangıç hoca kipi' (Join-Path $isim 'gercek-isimler-baslangic.json')
    Yerel-Dosya-Goster 'isim paketi — güncel hoca kipi' (Join-Path $isim 'gercek-isimler-guncel.json')
    Yerel-Dosya-Goster 'hoca kipi tercihi (kalıcı; güncelleme dokunmaz)' (Join-Path $isim 'tercih.json')
    Yerel-Dosya-Goster 'isim raporu (satır satır neden/ayrıntı; hoca, kulüp, lig, kupa)' (Join-Path $isim 'isim-raporu.csv')
    Yerel-Dosya-Goster 'lig/kupa kimlik tablosu (kanıt ve güven)' (Join-Path $isim 'gercek-isimler-lig-kimligi.json')
    Yerel-Dosya-Goster 'oyuncu hunisi (eşleşme > isim > reyting > kalibrasyon, neden kodlarıyla)' (Join-Path $isim 'gercek-isimler-oyuncu-huni.csv')
    Yerel-Dosya-Goster 'kalibrasyon katmanı (başlangıç)' (Join-Path $kal 'kalibrasyon-katmani.json')
    Yerel-Dosya-Goster 'kalibrasyon katmanı (güncel)' (Join-Path $kal 'kalibrasyon-katmani-guncel.json')
    Yerel-Dosya-Goster 'kalibrasyon karşılaştırması' (Join-Path $kal 'karsilastirma.md')
    Yerel-Dosya-Goster 'mükerrer istatistik denetimi (menü 7 / import yazar)' (Join-Path $rapor 'mukerrer-denetim.csv')
    Yerel-Dosya-Goster 'mükerrer transfer grupları (menü 16 yazar)' (Join-Path $rapor 'ayrilis-mukerrer.csv')
    Yerel-Dosya-Goster 'tarihli ayrılış/geliş kaynak denetimi (menü 16 yazar)' (Join-Path $rapor 'ayrilis-denetim.csv')
    Yaz 'Konsoldaki "Hoca: N yazıldı; atlanan nedenleri: ..." satırı atlanan hocaları kodlarıyla gösterir: o-tarihte-gorevde-degil = seçilen tarihte görevde olan hoca yok (güncel hoca kipini deneyin), hoca-kariyerinde-takim-yok = hoca kayıtlarında bu takım geçmiyor.' 'Cyan'
    return 0
}

function Isim-Modu-Durumu {
    # Menü başlığı için tek satır: gerçek isim modu açık/kapalı + paket var/yok. Dosyaları doğrudan okur (Node başlatmaz); mantık isim-coz.mjs ile aynıdır:
    # ortam (-Isim / API_FOOTBALL_ISIM_MODU) > yerel mod.json > varsayılan (paket varsa açık).
    $klasor = if ($env:API_FOOTBALL_ISIM) { $env:API_FOOTBALL_ISIM } else { Join-Path $script:Kok 'veri-yerel\isimler' }
    $paket = Test-Path (Join-Path $klasor 'gercek-isimler.json')
    $mod = ''
    if ($env:API_FOOTBALL_ISIM_MODU -match '^(gercek|kurgusal)$') { $mod = $env:API_FOOTBALL_ISIM_MODU }
    else {
        $mf = Join-Path $klasor 'mod.json'
        if (Test-Path $mf) { try { $m = (Get-Content -Path $mf -Raw | ConvertFrom-Json).mod; if ($m -match '^(gercek|kurgusal)$') { $mod = $m } } catch { } }
    }
    $acik = $paket -and ($mod -ne 'kurgusal')
    return ('Gerçek isim modu: ' + $(if ($acik) { 'açık' } else { 'kapalı' }) + ' (paket ' + $(if ($paket) { 'var' } else { 'yok' }) + ')')
}

function Isim-Modu-Degistir {
    # Menü 20: gerçek isim modunu aç/kapat (yalnız yerel veri-yerel\isimler\mod.json yazılır). Paket yoksa Node açıklar ve değiştirmez.
    return (Node-Calistir @('isim-modu', 'degistir') $false)
}

function Kulup-Inceleme {
    # Sorgusuz: çözülmemiş kulüpler için Excel (CSV) + HTML inceleme dosyası üretir ve klasörü açar.
    $kod = Node-Calistir @('kulup-inceleme') $false
    if ($kod -eq 0) {
        $klasor = Join-Path $script:Kok 'veri-ham\api-football'
        $csv = Join-Path $klasor 'kulup-inceleme.csv'
        if (Test-Path $csv) { Yaz ('Karar sütununu doldurup kaydedin (CSV olarak, UTF-8 ya da ";" ayırıcılı); sonra menü 13.') 'Green'; Start-Process explorer.exe -ArgumentList ('/select,"' + $csv + '"') }
    }
    return $kod
}

function Kulup-Ice-Aktar {
    # Doldurulmuş karar dosyasını doğrular; özet gösterilir, E/H sorulur (Node tarafında). Onay olmadan hiçbir şey yazılmaz.
    $varsayilan = Join-Path $script:Kok 'veri-ham\api-football\kulup-inceleme.csv'
    $yolu = Read-Host -Prompt "Karar dosyası (boş = $varsayilan)"
    if ([string]::IsNullOrWhiteSpace($yolu)) { $yolu = $varsayilan }
    $yolu = $yolu.Trim('"')
    if (-not (Test-Path $yolu)) { Yaz "Dosya bulunamadı: $yolu" 'Yellow'; return 1 }
    return (Node-Calistir @('kulup-ice-aktar', $yolu) $false)
}

function Kulup-Ayari-Betik([string[]]$Argumanlar) {
    # kulup-ayari.mjs DOĞRUDAN çalışır (sorgusuz; anahtar gerekmez): yeni bayraklar (--kip, --kalibrasyon-denetle, --kalibrasyonsuz-evet) bu yoldan geçer.
    # Node konsolu devralır (boru yok): E/H ve D/İ/P soruları anında görünür.
    $betik = Join-Path $script:Kok 'scripts\apifootball\kulup-ayari.mjs'
    Push-Location $script:Kok
    try {
        $arg = @(('"' + $betik + '"')) + @($Argumanlar | ForEach-Object { '"' + ([string]$_).Replace('"', '\"') + '"' })
        $p = Start-Process -FilePath 'node' -ArgumentList $arg -NoNewWindow -Wait -PassThru
        $null = $p.Handle
        return [int]$p.ExitCode
    }
    finally { Pop-Location }
}

function Kulup-Ayari-Calistir {
    # Menü 14: AYRI editör kulüp ayarı (API kalibrasyonundan bağımsız, sorgusuz). Sıra: (1) kadro seçimi (başlangıç/güncel), (2) GERÇEK KALİBRASYON DENETİMİ:
    # katman yok/boş/sentetikse hiçbir hesap ya da dosya yazımından ÖNCE uyarı + E/H (hayır = hiçbir şey yazılmaz), (3) kulüp, hedef, PA ve ayrılış soruları,
    # (4) Node önce/sonra tablosunu ve (hedefe ulaşılamadıysa) ulaşılan/hedef/nedeni gösterir; D (ulaşılan kadarla devam) / İ (iptal) / P (isteğe bağlı PA artışı) ve E/H sorar.
    Yaz 'Seçilen kulübün ilk 11 ortalama CA değerini küçük miktarda artıran AYRI bir ayar dosyası üretir (kulup-ayari.json). API kalibrasyon katmanlarına dokunmaz; sorgu göndermez.' 'Cyan'
    Yaz 'Güçlendirme yalnız ilk 11 oyuncuya uygulanır; oyuncu başına artış sınırlıdır (birkaç oyuncuya yığılmaz). 1 Temmuz sonrası tarihli ayrılışı olan oyuncu güçlendirilmez. Önce menü 16 (ayrılış denetimi) çalıştırılmalıdır.' 'Cyan'
    $islem = Read-Host -Prompt 'Ayar uygula (U) ya da geri al (G)'
    if ($islem -match '^[Gg]') {
        $ad = Read-Host -Prompt 'Geri alınacak kulüp (gerçek ad, paket adı, kısaltma ya da başı; boş = bütün ayar dosyası silinir)'
        $a = @('kulup-ayari', '--kaldir')
        if (-not [string]::IsNullOrWhiteSpace($ad)) { $a += @('--kulup', $ad.Trim()) }
        return (Node-Calistir $a $false)
    }
    # (1) Kadro seçimi: varsayılan YOK (bilinçli seçim). B = 1 Temmuz başlangıç kariyeri, G = bugünkü kadro (tarihli ayrılış/gelişler uygulanmış).
    $kip = ''
    if ($Kip -ne '') { $kip = Kip-Normallestir $Kip }
    while ($kip -eq '') {
        Yaz 'Hangi kadro üzerinde çalışılsın?' 'Cyan'
        Yaz '  B  BAŞLANGIÇ kadrosu: 1 Temmuz başlangıç kariyeri (sonradan gelenler dahil değildir)'
        Yaz '  G  GÜNCEL kadro: bugünkü kadro (tarihli ayrılış/gelişler uygulanmış; güncel katman gerekir)'
        $kadro = Read-Host -Prompt 'Kadro (B/G)'
        if ($kadro -match '^[Bb]') { $kip = 'baslangic' }
        elseif ($kadro -match '^[Gg]') { $kip = 'guncel' }
        else { Yaz 'B ya da G yazın.' 'Yellow' }
    }
    $a = @('--kip', $kip)
    # (2) Gerçek API kalibrasyonu var mı? Node yalnız OKUR (çıkış kodu 0 = gerçek, 10 = yok/boş/sentetik); hesap ya da dosya yazımı yoktur.
    $kod = Kulup-Ayari-Betik @('--kalibrasyon-denetle', '--kip', $kip)
    if ($kod -eq 10) {
        $d = Read-Host -Prompt 'Gerçek API kalibrasyonu OLMADAN yine de devam edilsin mi? (E/H; H = hiçbir şey yazılmaz)'
        if ($d -notmatch '^[EeYy]') { Yaz 'İptal edildi; hesap yapılmadı, hiçbir dosya yazılmadı.' 'Yellow'; return 0 }
        $a += '--kalibrasyonsuz-evet'
    }
    elseif ($kod -ne 0) { Yaz 'Kalibrasyon denetimi çalışmadı; işlem durduruldu.' 'Red'; return $kod }
    # (3) Kulüp ve seçenekler
    $kulup = Read-Host -Prompt 'Kulüp adı (oyun paketindeki ad, gerçek ad, takma ad/kısaltma ya da adın başı; örn. Fener). Birden çok kulüp uyarsa numaralı liste gösterilir'
    if ([string]::IsNullOrWhiteSpace($kulup)) { Yaz 'Kulüp adı gerekli.' 'Yellow'; return 1 }
    $takma = Read-Host -Prompt 'Bu kulüp için kısa bir takma ad kaydedilsin mi (örn. FB; sonraki aramalarda bulunur; boş = hayır)'
    $hedef = Read-Host -Prompt 'Hedef CA artışı (2,0-3,0; boş = 2,5)'
    $a += @('--kulup', $kulup.Trim())
    if (-not [string]::IsNullOrWhiteSpace($takma)) { $a += @('--takma-ad-kaydet', $takma.Trim()) }
    if (-not [string]::IsNullOrWhiteSpace($hedef)) { $a += @('--hedef', $hedef.Trim()) }
    $pa = Read-Host -Prompt 'Potansiyel (PA) de artırılsın mı? (E/H; varsayılan H = PA DEĞİŞMEZ; E ise oyuncu başına en çok +3 PA). Hedefe ulaşılamazsa sonra yine sorulur'
    if ($pa -match '^[EeYy]') { $a += '--pa-artir' }
    $yok = Read-Host -Prompt 'Ayrılışı doğrulanmamış (tek kaynaklı/çelişkili) oyuncuları ayrılmamış say (boş = hiçbiri; anahtarları virgülle, anahtarlar kulup-ayari-kadro.csv içinde)'
    if (-not [string]::IsNullOrWhiteSpace($yok)) { $a += @('--ayrilisi-yok-say', $yok.Trim()) }
    # (4) Hesap + önce/sonra + ulaşılan/hedef + onay (Node sorar)
    $kod = Kulup-Ayari-Betik $a
    if ($kod -eq 0) { Rapor-Ac 'kulup-ayari.html' }
    return $kod
}

function Lig-Turleri-Calistir {
    # Menü 15: İSTEĞE BAĞLI, TEK sorgu (/leagues): yarışma türleri (League/Cup). Raporda "türü bilinmiyor" uyarısı varsa çalıştırın, sonra menü 7. Node önce maliyeti gösterir ve E/H sorar.
    Yaz 'Yarışma türlerini (lig/kupa) tek sorguyla alır. Raporda "yarışma türü bilinmiyor" uyarısı varsa gerekir; sonra menü 7 ile reytingi yeniden hesaplayın.' 'Cyan'
    return (Node-Calistir @('lig-turleri'))
}

function Ayrilis-Denetim-Calistir {
    # Menü 16: SORGUSUZ. Tarihli ayrılış/geliş kaydının kaynak doğrulaması (yerel veri): rapor/ayrilis-denetim.csv + .html. Gerçek kayıtlar yalnız bu bilgisayardaki veriyle görülür.
    Yaz 'Her tarihli ayrılış ve gelişin kaynağını (transfer kaydı, güncel kadro, paket) çapraz denetler; sorgu göndermez. Çıktı: veri-ham\api-football\rapor\ayrilis-denetim.csv' 'Cyan'
    # Kadro seçimi: B = eski denetim (ayrilis-denetim.*; menü 14 bunu okur). G = her olayın bugünkü kadro kaydındaki durumu eklenir; dosyalar -guncel ekiyle yazılır, menü 14'ün okuduğu dosya değişmez.
    $kadro = Kadro-Sec 'başlangıç kadrosu'
    $kod = Node-Calistir (Kip-Argumani @('ayrilis-denetim') $kadro) $false
    if ($kod -eq 0) { Rapor-Ac ('ayrilis-denetim' + (Kip-Eki $kadro) + '.html') }
    return $kod
}

function Dusuk-Dakika-Calistir {
    # Menü 17: SORGUSUZ. Son üç sezonun her birinde düşük dakikalı ama yüksek CA/değerli oyuncular ve neye dayandıkları: rapor/dusuk-dakika-denetim.csv.
    Yaz 'Düşük dakika denetimi (sorgusuz): rapor\dusuk-dakika-denetim.csv. Hiçbir değer değiştirilmez; yalnız dayanak raporlanır.' 'Cyan'
    # Kadro seçimi: B = reyting-sonuc.json (kariyer başlangıcından önceki son üç sezon). G = reyting-sonuc-guncel.json (süren 2026/27 dahil son üç sezon); çıktı -guncel ekiyle.
    $kadro = Kadro-Sec 'başlangıç kadrosu'
    return (Node-Calistir (Kip-Argumani @('dusuk-dakika') $kadro) $false)
}

function Tani-Calistir {
    # Menü 21: SORGUSUZ tanı paketi. Tanı/denetim dosyalarını TEK ZIP'te toplar (veri-yerel\tani\...zip); anahtar ve ham API yanıtı ZIP'e girmez. Anahtar bu menüden ortama VERİLMEZ (sorgusuz çalışır); anahtar değeriyle sızıntı taraması TANI.cmd'de yapılır.
    Yaz 'Tanı paketi (sorgusuz): tanı ve denetim dosyalarını tek ZIP olarak toplar; hiçbir API sorgusu gönderilmez. Ek sorgu gerektiren eksikler OZET.md içinde maliyet planı olarak listelenir (çalıştırılmaz).' 'Cyan'
    $kod = Node-Calistir @('tani') $false
    if ($kod -eq 0) {
        $klasor = Join-Path $script:Kok 'veri-yerel\tani'
        if (Test-Path $klasor) { Yaz ('ZIP klasörü: ' + $klasor) 'Green'; Start-Process explorer.exe -ArgumentList ('"' + $klasor + '"') }
    }
    return $kod
}

function Plan-Calistir-Calistir {
    # Menü 22: ONAYLI maliyet planı yürütücüsü. Tanı paketindeki maliyet planının (veri-yerel\tani\...\maliyet\plan.json) somut sorgularını çalıştırır; sorgu gönderen tek tanı sonrası adımdır.
    # Node önce sorgu sayısını, süreyi ve bugünkü kotayı yazar, sonra terminalde "PLAN <özetin ilk 8 karakteri>" ifadesini ister; yanlış ya da boş ifade = hiçbir sorgu gönderilmez.
    Yaz 'Maliyet planını çalıştırır (GERÇEK API hakkı harcar). Önce özet gösterilir; çalışması için terminalde plan onay ifadesini aynen yazmanız gerekir. Bitince GUNCELLE.cmd ile katmanları yeniden üretin.' 'Cyan'
    $a = Read-Host -Prompt 'Aşama (0 = örnek ölçüm, 1 = önerilen, 2; boş = 1)'
    if ($a -notmatch '^[012]$') { $a = '1' }
    $n = Read-Host -Prompt 'En çok kaç sorgu (boş = aşamanın tamamı)'
    $arg = @('plan-calistir', '--asama', $a, '--calistir')
    if ($n -match '^\d+$' -and [int]$n -gt 0) { $arg += @('--en-cok', $n) }
    return (Node-Calistir $arg)
}

function Kulup-Duzelt-Calistir {
    # Menü 23: SORGUSUZ kulüp eşleşme denetimi + ONAYLI düzeltme. Node denetimi hesaplar, şüpheli kulüpleri (kadrosu başka bir takımda görünenler) listeler, seçileni gösterir ve
    # YALNIZ terminalde "DUZELT <takım kimliği>" yazılırsa kulupler-elle.json ile kimlik tablosuna yazar (önce yedek alınır). Başka girdi = hiçbir dosya değişmez. Anahtar gerekmez.
    Yaz 'Kulüp eşleşme denetimi (sorgusuz): şüpheli çıkan kulüpler listelenir; düzeltme yalnız yazılı onayla yapılır (yedekli). Sonra menü 7, 9 ve 21.' 'Cyan'
    return (Node-Calistir @('kulup-duzelt') $false)
}

function Durum-Yaz { return (Node-Calistir @('status') $false) }

function Menu {
    while ($true) {
        Yaz ''
        Yaz '==== Teknik Direktör - API-Football veri toplama ====' 'Cyan'
        Yaz ('  Kayıtlı şifreli anahtar: ' + $(if (Anahtar-Kayitli-mi) { 'var' } else { 'yok' }))
        Yaz ('  ' + (Isim-Modu-Durumu))
        Yaz '   1  Bağlantı ve Pro üyelik testi'
        Yaz '   2  Lig ve kulüp doğrulama'
        Yaz '   3  Dört kulüplük pilot çalışma'
        Yaz '   4  Bütün veritabanını indir'
        Yaz '   5  İndirmeye kaldığı yerden devam et'
        Yaz '   6  İlerleme ve kalan API hakkı'
        Yaz '   7  Oyuncuları eşleştir ve reytingleri hesapla'
        Yaz '   8  Eski ve yeni oyuncu özelliklerini karşılaştır'
        Yaz '   9  Oyuna aktarılacak veri paketini oluştur'
        Yaz '  10  Kayıtlı API anahtarını sil'
        Yaz '  11  Pilota 2-4 ek kulüp ekle (önce plan ve sorgu maliyeti gösterilir)'
        Yaz '  12  Çözülmemiş kulüpler için inceleme dosyası üret (sorgusuz)'
        Yaz '  13  Doldurulmuş kulüp kararlarını içe aktar'
        Yaz '  14  Kulüp editör ayarı: ilk 11 küçük güçlendirme (ayrı katman, geri alınabilir, sorgusuz)'
        Yaz '  15  Yarışma türlerini tek sorguyla al (isteğe bağlı; "türü bilinmiyor" uyarısı için)'
        Yaz '  16  Tarihli ayrılış/geliş kaynak denetimi (sorgusuz; önce menü 7, kulüp ayarından önce)'
        Yaz '  17  Düşük dakikalı ama yüksek CA/değerli oyuncu denetimi (sorgusuz)'
        Yaz '  18  CA/PA dağılım denetimi: yaş x mevki (sorgusuz; ad yok)'
        Yaz '  19  Pilot raporunu yeniden üret (başlangıç ya da güncel kadro; sorgusuz)'
        Yaz '  20  Gerçek isim modunu aç/kapat (yerel; paket menü 9 ile üretilir)'
        Yaz '  21  Tanı paketi (sorgusuz): tanı ve denetim dosyalarını tek ZIP olarak topla'
        Yaz '  22  Maliyet planını çalıştır (onaylı; API hakkı harcar)'
        Yaz '  23  Kulüp eşleşmesini düzelt (denetimde şüpheli çıkanlar; yazılı onay)'
        Yaz '   0  Çıkış'
        $s = Read-Host -Prompt 'Seçiminiz'
        try {
            switch ($s) {
                '1' { [void](Node-Calistir @('test')) }
                '2' { [void](Node-Calistir @('dogrula')) }
                '3' { [void](Pilot-Calistir) }
                '4' { [void](Node-Calistir @('run', '--tam')) }
                '5' { [void](Node-Calistir @('run', '--devam')) }
                '6' { [void](Durum-Yaz) }
                '7' { [void](Esle-Reyting) }
                '8' { [void](Karsilastir) }
                '9' { [void](Paket-Olustur) }
                '10' { Anahtari-Sil }
                '11' { [void](Pilot-Ek-Calistir) }
                '12' { [void](Kulup-Inceleme) }
                '13' { [void](Kulup-Ice-Aktar) }
                '14' { [void](Kulup-Ayari-Calistir) }
                '15' { [void](Lig-Turleri-Calistir) }
                '16' { [void](Ayrilis-Denetim-Calistir) }
                '17' { [void](Dusuk-Dakika-Calistir) }
                '18' { [void](Ca-Pa-Dagilim-Calistir) }
                '19' { [void](Pilot-Rapor-Calistir) }
                '20' { [void](Isim-Modu-Degistir) }
                '21' { [void](Tani-Calistir) }
                '22' { [void](Plan-Calistir-Calistir) }
                '23' { [void](Kulup-Duzelt-Calistir) }
                '0' { return }
                default { Yaz 'Geçersiz seçim.' 'Yellow' }
            }
        }
        catch { Yaz ("Hata: " + $_.Exception.Message) 'Red' }
    }
}

# ---- giriş ----
try {
    $script:Kok = Kok-Bul
    if (-not (Node-Denetle)) { exit 3 }
    if ($Komut -ne '') {
        switch ($Komut) {
            'test' { exit (Node-Calistir @('test')) }
            'dogrula' { exit (Node-Calistir @('dogrula')) }
            'kimlik' { exit (Node-Calistir @('kimlik')) }
            'pilot' { exit (Pilot-Calistir) }
            'pilot-ek' { exit (Pilot-Ek-Calistir) }
            'pilot-tamamla' { exit (Node-Calistir @('run', '--pilot-tamamla')) }
            'tam' { exit (Node-Calistir @('run', '--tam')) }
            'devam' { $a = @('run', '--devam'); if ($Sessiz) { $a += '--evet' }; if ($EnCok -match '^\d+$') { $a += @('--en-cok', $EnCok) }; exit (Node-Calistir $a) }
            'durum' { exit (Durum-Yaz) }
            'esle' { exit (Esle-Reyting) }
            'karsilastir' { exit (Karsilastir) }
            'paket' { exit (Paket-Olustur) }
            'kulup-inceleme' { exit (Kulup-Inceleme) }
            'kulup-ice-aktar' { exit (Kulup-Ice-Aktar) }
            'kulup-ayari' { exit (Kulup-Ayari-Calistir) }
            'lig-turleri' { exit (Lig-Turleri-Calistir) }
            'ayrilis-denetim' { exit (Ayrilis-Denetim-Calistir) }
            'dusuk-dakika' { exit (Dusuk-Dakika-Calistir) }
            'ca-pa-dagilim' { exit (Ca-Pa-Dagilim-Calistir) }
            'pilot-rapor' { exit (Pilot-Rapor-Calistir) }
            'isim-modu' { exit (Isim-Modu-Degistir) }
            'tani' { exit (Tani-Calistir) }
            'plan-calistir' { exit (Plan-Calistir-Calistir) }
            'kulup-duzelt' { exit (Kulup-Duzelt-Calistir) }
            'anahtar-sil' { Anahtari-Sil; exit 0 }
            default { Yaz "Bilinmeyen komut: $Komut" 'Red'; exit 1 }
        }
    }
    Menu
}
catch {
    Yaz ("Hata: " + $_.Exception.Message) 'Red'
    exit 1
}
