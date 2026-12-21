# Teknik Direktör V8.2 - GERİ AL başlatıcısı: guncelle.ps1 -Komut geri-al çağrısıdır (parametreler aynen aktarılır). Anahtar sorulmaz/okunmaz.
param(
    [string]$Eski = '',
    [string]$Yedek = '',
    [switch]$Zorla,
    [switch]$Evet,
    [switch]$Acma
)
$ErrorActionPreference = 'Stop'
$hedef = [System.IO.Path]::Combine($PSScriptRoot, 'guncelle.ps1')
$a = @{ Komut = 'geri-al' }
if ($Eski -ne '') { $a.Eski = $Eski }
if ($Yedek -ne '') { $a.Yedek = $Yedek }
if ($Zorla) { $a.Zorla = $true }
if ($Evet) { $a.Evet = $true }
if ($Acma) { $a.Acma = $true }
& $hedef @a
exit $LASTEXITCODE
