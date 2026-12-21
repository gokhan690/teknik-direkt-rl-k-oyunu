# Teknik Direktör V8.2 - TANI PAKETİ başlatıcısı (Windows PowerShell 5.1 / PowerShell 7).
# TANI.cmd -> bu betik -> node scripts\apifootball\cli.mjs tani. Bütün mantık Node tarafındadır (tani-paketi.mjs; Linux'ta test edilir).
# SORGUSUZ: API_FOOTBALL_SORGUSUZ=1 verilir; hiçbir API sorgusu gönderilemez.
# API ANAHTARI: bu betik anahtarı SORMAZ. Şifreli kayıtlı anahtar varsa (baslat.ps1'in %LOCALAPPDATA%\TeknikDirektorVeri kaydı; yalnız OKUNUR, değiştirilmez)
# YALNIZ sızıntı taraması için alt süreç ortamına verilir: ZIP'e anahtar girmediğini denetlemek içindir. Hiçbir dosyaya, loga ya da çıktıya yazılmaz.
#   -Acma   ZIP'in bulunduğu klasörü Gezgin'de açma
param(
    [switch]$Acma
)

$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }
try { [Console]::InputEncoding = [System.Text.Encoding]::UTF8 } catch { }
$OutputEncoding = [System.Text.Encoding]::UTF8
try { $null = & "$env:SystemRoot\System32\chcp.com" 65001 } catch { }

$AnahtarDosyasi = Join-Path (Join-Path $env:LOCALAPPDATA 'TeknikDirektorVeri') 'apikey.dpapi'
$script:Kok = $null

function Yaz([string]$Metin, [string]$Renk = 'Gray') { Write-Host $Metin -ForegroundColor $Renk }

function Kok-Bul {
    # Bu betik <kök>\scripts\apifootball\windows\ altındadır; kök = üç üst klasör (V8.1 klasör yapısı: GUNCELLE'nin kurduğu yer).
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
        Yaz '  Kurulumdan sonra bu pencereyi kapatıp TANI.cmd dosyasını yeniden çift tıklayın.' 'Yellow'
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

function Guvenli-Metin([System.Security.SecureString]$Guvenli) {
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Guvenli)
    try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
}

function Anahtari-Tarama-Icin-Ver {
    # Kayıtlı şifreli anahtar yoksa sessizce geçer (soru SORMAZ, kayıt YAZMAZ). Anahtar yalnız bu sürecin ortamına konur.
    if (-not (Test-Path $AnahtarDosyasi)) { return }
    try {
        $g = (Get-Content -Path $AnahtarDosyasi -Raw).Trim() | ConvertTo-SecureString
        $env:API_FOOTBALL_KEY = Guvenli-Metin $g
    }
    catch { Remove-Item -Path Env:\API_FOOTBALL_KEY -ErrorAction SilentlyContinue }
}

function Zip-Yolu([string[]]$Satirlar) {
    foreach ($s in $Satirlar) {
        if ($s -match '^Tan\S+ paketi haz\S+:\s*(.+\.zip)\s*$') { return $Matches[1] }
    }
    return $null
}

try {
    $script:Kok = Kok-Bul
    if (-not (Node-Denetle)) { exit 3 }
    Yaz ''
    Yaz '==== Teknik Direktör V8.2 - tanı paketi ====' 'Cyan'
    Yaz 'Tanı ve denetim dosyaları tek ZIP''te toplanır. API sorgusu GÖNDERİLMEZ; anahtar ve ham API yanıtı ZIP''e girmez.' 'Gray'
    $cli = [System.IO.Path]::Combine($script:Kok, 'scripts', 'apifootball', 'cli.mjs')
    $env:API_FOOTBALL_SORGUSUZ = '1'
    Anahtari-Tarama-Icin-Ver
    Push-Location $script:Kok
    $cikti = @()
    try {
        # Çıktı satır satır toplanır (ZIP yolunu bulmak için) ve aynı anda ekrana yazılır.
        $ErrorActionPreference = 'Continue'
        $cikti = @(& node $cli tani 2>&1 | ForEach-Object { $s = [string]$_; Write-Host $s; $s })
        $kod = $LASTEXITCODE
    }
    finally {
        $ErrorActionPreference = 'Stop'
        Pop-Location
        Remove-Item -Path Env:\API_FOOTBALL_KEY -ErrorAction SilentlyContinue
    }
    Yaz ''
    if ($kod -ne 0) { Yaz ("Başarısız (çıkış kodu $kod). Ayrıntı yukarıda.") 'Red'; exit $kod }
    $zip = Zip-Yolu $cikti
    if ($zip -and (Test-Path $zip)) {
        Yaz 'Bitti. ZIP''i paylaşın; yükleyemezseniz ZIP içindeki OZET.md içeriğini kopyalayıp yapıştırın.' 'Green'
        if (-not $Acma) { Start-Process explorer.exe -ArgumentList ('/select,"' + $zip + '"') }
    }
    else { Yaz 'Bitti, ancak ZIP yolu bulunamadı; ayrıntı yukarıda.' 'Yellow' }
    exit 0
}
catch {
    Yaz ("Hata: " + $_.Exception.Message) 'Red'
    exit 1
}
