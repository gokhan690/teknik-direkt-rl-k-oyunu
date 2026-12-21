/**
 * Windows başlatıcı: STATİK denetim. PowerShell bu Linux ortamında çalıştırılamadı; bu testler yalnız sözdizimi dengesi,
 * güvenlik kuralları (anahtar akışı) ve dosya düzenini denetler. "Windows'ta denenmedi" olarak belgelenmiştir.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ARAC = new URL('../../scripts/apifootball/', import.meta.url).pathname;
const WIN = join(ARAC, 'windows');
const ps = readFileSync(join(WIN, 'baslat.ps1'));
const psMetin = ps.toString('utf8');
const cmd = readFileSync(join(WIN, 'baslat.cmd'), 'utf8');

/** Yorum ve metin sabitlerini ayıklar; geri kalan kodun parantez/küme dengesini sayar. */
function ayikla(kaynak: string): string {
  let cikti = '';
  let i = 0;
  while (i < kaynak.length) {
    const c = kaynak[i];
    if (c === '#') { while (i < kaynak.length && kaynak[i] !== '\n') i++; continue; }
    if (c === "'") { i++; while (i < kaynak.length) { if (kaynak[i] === "'" && kaynak[i + 1] === "'") { i += 2; continue; } if (kaynak[i] === "'") break; i++; } i++; cikti += 'S'; continue; }
    if (c === '"') { i++; while (i < kaynak.length && kaynak[i] !== '"') { if (kaynak[i] === '`') i++; i++; } i++; cikti += 'S'; continue; }
    cikti += c;
    i++;
  }
  return cikti;
}

describe('Windows başlatıcı (statik)', () => {
  it('PowerShell betikleri UTF-8 BOM ile yazılmıştır (Windows PowerShell 5.1 Türkçe karakterleri doğru okur)', () => {
    for (const f of readdirSync(WIN).filter((x) => x.endsWith('.ps1'))) {
      const b = readFileSync(join(WIN, f));
      expect([...b.subarray(0, 3)], f).toEqual([0xef, 0xbb, 0xbf]);
    }
  });

  it('parantez, köşeli parantez ve küme parantezi dengelidir; metin sabitleri kapanır', () => {
    const kod = ayikla(psMetin);
    for (const [a, b] of [['(', ')'], ['[', ']'], ['{', '}']] as [string, string][]) expect(kod.split(a).length, a).toBe(kod.split(b).length);
    expect((psMetin.match(/^@['"]/gm) ?? []).length).toBe(0); // here-string kullanılmaz (CRLF/kapanış riskini azaltır)
  });

  it('menü: birebir 1-10 ve 0; her madde doğru komuta bağlı', () => {
    const etiketler = ['Bağlantı ve Pro üyelik testi', 'Lig ve kulüp doğrulama', 'Dört kulüplük pilot çalışma', 'Bütün veritabanını indir', 'İndirmeye kaldığı yerden devam et',
      'İlerleme ve kalan API hakkı', 'Oyuncuları eşleştir ve reytingleri hesapla', 'Eski ve yeni oyuncu özelliklerini karşılaştır', 'Oyuna aktarılacak veri paketini oluştur', 'Kayıtlı API anahtarını sil'];
    etiketler.forEach((e, i) => expect(psMetin, e).toMatch(new RegExp(`Yaz '\\s+${i + 1}  ${e}'`)));
    for (const m of ["'1' {", "'2' {", "'3' {", "'4' {", "'5' {", "'6' {", "'7' {", "'8' {", "'9' {", "'10' {", "'0' {"]) expect(psMetin).toContain(m);
    expect(psMetin).toContain("@('test')");
    expect(psMetin).toContain("@('dogrula')");
    expect(psMetin).toContain("@('run', '--pilot-oto')");
    expect(psMetin).toContain("@('run', '--tam')");
    expect(psMetin).toContain("@('run', '--devam')");
    expect(psMetin).toContain("@('status')");
    expect(psMetin).toContain("@('match', 'rate')");
    expect(psMetin).toContain("@('karsilastir')");
    expect(psMetin).toContain("@('import')");
    expect(psMetin).toContain("@('pilot-rapor')");
    expect(psMetin).toContain('Start-Process $yol'); // raporlar tarayıcıda açılır
    expect(psMetin).toContain('Anahtari-Sil');
  });

  it('-Sessiz yalnız sorusuz komutlarla anlamlıdır: devam yeni iş/tam indirme başlatamaz; zamanlanmış görev yalnız devam çalıştırır', () => {
    const gunluk = readFileSync(join(WIN, 'gunluk-calistir.cmd'), 'utf8');
    expect(gunluk).toContain('-Komut devam -Sessiz');
    expect(gunluk).not.toMatch(/--tam|-Komut tam|-Komut pilot/);
    const gorev = readFileSync(join(WIN, 'gorev-kur.ps1'), 'utf8');
    expect(gorev).toContain('gunluk-calistir.cmd');
    expect(gorev).not.toMatch(/--tam|--pilot-oto/);
    // devam, tam indirmeyi başlatmaz: kapı kosu.mjs içinde (kosu.test.ts); burada yalnız komut eşlemesi
    expect(psMetin).toMatch(/'devam' \{[^}]*'run', '--devam'/);
    expect(psMetin).not.toMatch(/'devam' \{[^}]*--tam/);
  });

  it('Node denetimi ve Türkçe yönlendirme vardır', () => {
    expect(psMetin).toContain('Get-Command node');
    expect(psMetin).toContain('Node.js bulunamadı');
    expect(psMetin).toContain('https://nodejs.org');
    expect(psMetin).toContain('winget install OpenJS.NodeJS.LTS');
    expect(psMetin).toMatch(/-lt 20/);
  });

  it('anahtar: ekrana yansımadan sorulur, DPAPI ile depo dışında saklanır, yalnız süreç ortamına verilir', () => {
    expect(psMetin).toContain('Read-Host -Prompt \'Anahtar\' -AsSecureString');
    expect(psMetin).toContain('ConvertFrom-SecureString');
    expect(psMetin).toContain('$env:LOCALAPPDATA');
    expect(psMetin).toContain('TeknikDirektorVeri');
    expect(psMetin).toContain('$env:API_FOOTBALL_KEY = ');
    expect(psMetin).toContain('Remove-Item -Path Env:\\API_FOOTBALL_KEY');
    // -AsPlainText yalnız doğrulanmış girdiden SecureString kurarken kullanılır
    for (const satir of psMetin.split(/\r?\n/).filter((x) => x.includes('-AsPlainText'))) expect(satir).toContain('ConvertTo-SecureString');
  });

  it('anahtar komut satırına, çıktıya, loga ya da dosyaya yazılmaz', () => {
    const satirlar = psMetin.split(/\r?\n/);
    for (const s of satirlar) {
      if (/^\s*#/.test(s)) continue;
      // Node çağrısının argümanlarında anahtar yok
      if (/&\s*node/.test(s)) expect(s).not.toMatch(/API_FOOTBALL_KEY|\$duz|\$g\b|Guvenli-Metin|anahtar/i);
      // Çıktı komutları anahtar değişkenlerini basmaz
      if (/\b(Write-Host|Write-Output|Yaz|Out-File|Add-Content|Tee-Object|Write-Error|Write-Warning|Write-Verbose)\b/.test(s)) expect(s).not.toMatch(/\$duz|\$env:API_FOOTBALL_KEY|Guvenli-Metin|\$script:OturumAnahtari|\$g\b/);
    }
    expect(psMetin).not.toMatch(/Start-Transcript|Add-Content|Out-File|Tee-Object|\| Set-Clipboard|ConvertTo-Json/);
    // Dosyaya yazan tek yer: şifreli (DPAPI) anahtar dosyası
    const yazanlar = satirlar.filter((s) => /Set-Content/.test(s));
    expect(yazanlar.length).toBe(1);
    expect(yazanlar[0]).toContain('ConvertFrom-SecureString');
    expect(yazanlar[0]).toContain('$AnahtarDosyasi');
    // Sabit gömülü anahtar benzeri değer yok
    for (const f of readdirSync(WIN)) expect(readFileSync(join(WIN, f), 'utf8'), f).not.toMatch(/[A-Fa-f0-9]{32}/);
  });

  it('baslat.cmd: yalnız ASCII, ExecutionPolicy yalnız bu süreç için, anahtar yok, çift tıklama sonrası pencere açık kalır', () => {
    expect([...cmd].every((c) => c.charCodeAt(0) < 128)).toBe(true);
    expect(cmd).toContain('baslat.ps1');
    expect(cmd).toContain('-ExecutionPolicy Bypass');
    expect(cmd).toContain('-NoProfile');
    expect(cmd).toContain('pause');
    expect(cmd).not.toMatch(/API_FOOTBALL_KEY\s*=/);
    const gunluk = readFileSync(join(WIN, 'gunluk-calistir.cmd'), 'utf8');
    expect(gunluk).toContain('-Komut devam -Sessiz');
    expect(gunluk).not.toMatch(/API_FOOTBALL_KEY\s*=/);
  });
});

describe('bağımsız çalışma', () => {
  it('araç yalnız Node yerleşikleri ve kendi klasörüyle çalışır: ek npm bağımlılığı ve klasör dışı içe aktarma yok', () => {
    for (const f of readdirSync(ARAC).filter((x) => x.endsWith('.mjs'))) {
      const m = readFileSync(join(ARAC, f), 'utf8');
      for (const [, kaynak = ""] of m.matchAll(/(?:from|import\()\s*['"]([^'"]+)['"]/g)) {
        expect(kaynak.startsWith('./') || kaynak.startsWith('node:'), `${f}: ${kaynak}`).toBe(true);
      }
    }
  });

  it('belge: "Hızlı kurulum (Windows, 5 adım)" bölümü en üsttedir ve ZIP/yalnız-klasör yolunu anlatır', () => {
    const d = readFileSync(new URL('../../docs/V41-API-FOOTBALL.md', import.meta.url), 'utf8');
    const i = d.indexOf('## Hızlı kurulum (Windows, 5 adım)');
    expect(i).toBeGreaterThan(0);
    expect(i).toBeLessThan(d.indexOf('## 1. Amaç'));
    expect(d).toContain('baslat.cmd');
    expect(d).toContain('`scripts\\apifootball`');
    expect(d).toContain('Windows\'ta denenmedi');
  });
});
