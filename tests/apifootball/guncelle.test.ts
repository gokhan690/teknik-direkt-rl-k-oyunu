import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { gecici, TEST_ANAHTAR, yukle } from './araclar';
import { DOKUM, eskiKur, yaz, yeniKur, zamanVer } from './guncelleKur';

/* eslint-disable @typescript-eslint/no-explicit-any */
const kur = async () => {
  const g = await yukle('guncelle');
  const k = gecici();
  const eski = join(k, 'V8-eski');
  const yeni = join(k, 'V8.1-yeni');
  eskiKur(eski);
  yeniKur(yeni);
  return { g, k, eski, yeni };
};
const sessiz = () => {};
const hepsiGecer = async () => ({ kod: 0, cikti: 'tamam\n' });

describe('guncelle: eski klasör bulma', () => {
  it('tek aday: kardeş klasör bulunur, yeni klasörün kendisi aday sayılmaz', async () => {
    const { g, eski, yeni } = await kur();
    // yeni klasör de araç işareti taşır; yine de aday olmamalı
    yaz(yeni, 'veri-yerel/x.txt', 'x');
    const a = g.eskiAdaylar({ yeniKok: yeni, kokler: [] });
    expect(a.map((x: any) => x.yol)).toEqual([eski]);
  });

  it('birden çok aday: en son değiştirilen başta; iç içe açılmış klasör de bulunur', async () => {
    const { g, k, eski, yeni } = await kur();
    const ikinci = join(k, 'baska', 'V8-ic');
    eskiKur(ikinci);
    const ucuncu = join(k, 'V8-eski-3');
    eskiKur(ucuncu);
    zamanVer(join(eski, 'veri-ham/api-football/kota.json'), Date.now() - 5 * 86400000);
    zamanVer(join(ikinci, 'veri-ham/api-football/kota.json'), Date.now() - 4 * 86400000);
    for (const d of [eski, ikinci]) { zamanVer(join(d, 'veri-yerel'), Date.now() - 6 * 86400000); zamanVer(d, Date.now() - 6 * 86400000); zamanVer(join(d, 'veri-ham/api-football'), Date.now() - 6 * 86400000); zamanVer(join(d, 'veri-yerel/kalibrasyon'), Date.now() - 6 * 86400000); zamanVer(join(d, 'veri-ham/api-football/kuyruk.json'), Date.now() - 6 * 86400000); }
    const a = g.eskiAdaylar({ yeniKok: yeni, kokler: [join(k, 'baska')] });
    expect(a.length).toBe(3);
    expect(a[0].yol).toBe(ucuncu);
    expect(a.map((x: any) => x.yol)).toContain(ikinci);
  });

  it('hiç aday yok: yol sorulur; geçerli yol seçilir, geçersiz yol reddedilir, boş yanıt iptaldir', async () => {
    const { g, k, eski } = await kur();
    const log: string[] = [];
    const yanit = [join(k, 'yok'), eski];
    const sec = await g.eskiSec({ adaylar: [], soru: async () => yanit.shift(), log: (m: string) => log.push(m) });
    expect(sec).toBe(eski);
    expect(log.join('\n')).toMatch(/kendiliğinden bulunamadı/);
    expect(await g.eskiSec({ adaylar: [], soru: async () => '', log: sessiz })).toBeNull();
  });

  it('çok aday: numaralı liste, Enter = ilk (önerilen), numara ve 0 = başka yol', async () => {
    const { g, k, eski } = await kur();
    const diger = join(k, 'V8-b');
    eskiKur(diger);
    const adaylar = [{ yol: diger, degisim: 2, kaynak: 'kardeş klasör' }, { yol: eski, degisim: 1, kaynak: 'kardeş klasör' }];
    const log: string[] = [];
    expect(await g.eskiSec({ adaylar, soru: async () => '', log: (m: string) => log.push(m) })).toBe(diger);
    expect(log.join('\n')).toMatch(/ÖNERİLEN/);
    expect(await g.eskiSec({ adaylar, soru: async () => '2', log: sessiz })).toBe(eski);
    const y = [`0`, eski];
    expect(await g.eskiSec({ adaylar, soru: async () => y.shift(), log: sessiz })).toBe(eski);
    expect(await g.eskiSec({ adaylar, soru: async () => 'zzz', log: sessiz })).toBeNull();
  });

  it('arama kökleri: Masaüstü/İndirilenler/Belgeler ve OneDrive yönlendirmeleri', async () => {
    const { g, k } = await kur();
    const ev = join(k, 'ev');
    for (const d of ['Desktop', 'Downloads', 'OneDrive/Masaüstü', 'OneDrive - Firma/Belgeler', 'Başka']) yaz(ev, `${d}/.k`, '');
    const kokler: string[] = g.aramaKokleri({ ev, env: {} });
    const goreli = kokler.map((x) => x.slice(ev.length + 1));
    expect(goreli).toEqual(expect.arrayContaining(['Desktop', 'Downloads', join('OneDrive', 'Masaüstü'), join('OneDrive - Firma', 'Belgeler')]));
    expect(goreli).not.toContain('Başka');
  });
});

describe('guncelle: yedek ve kurulum', () => {
  it('yedek: araç, durum ve yerel dosyaları içerir; ham veri kopyalanmaz ve değişmez; sha doğrulanır', async () => {
    const { g, eski } = await kur();
    const once = g.hamOzeti(eski);
    const y = g.yedekAl({ kok: eski, simdi: Date.UTC(2026, 0, 5, 10, 0, 0) });
    expect(y.ad).toMatch(/^yedek-2026/);
    const rel = y.manifest.dosyalar.map((d: any) => d.rel);
    for (const gerek of ['scripts/apifootball/cli.mjs', 'veri-ham/api-football/kota.json', 'veri-ham/api-football/kuyruk.json', 'veri-ham/api-football/kimlik-tablosu.json', 'veri-yerel/kalibrasyon/kulup-ayari.json', 'veri-yerel/isimler/gercek-isimler.json', 'veri-yerel/raporlar/eski-rapor.html', 'package.json']) expect(rel, gerek).toContain(gerek);
    expect(rel.some((r: string) => r.includes('/ham/'))).toBe(false);
    expect(existsSync(join(y.yol, 'dosyalar/veri-ham/api-football/ham'))).toBe(false);
    expect(y.manifest.ham.adet).toBe(5);
    expect(g.hamOzeti(eski)).toEqual(once);
    const y2 = g.yedekAl({ kok: eski, simdi: Date.UTC(2026, 0, 5, 10, 0, 0) });
    expect(y2.ad).not.toBe(y.ad); // aynı saniye: sonek
    // ikinci yedek, ilk yedeği kapsamaz
    expect(y2.manifest.dosyalar.some((d: any) => d.rel.startsWith('yedek-'))).toBe(false);
    expect(g.yedekleriListele(eski).length).toBe(2);
  });

  it('kurulum: araç dosyaları aynalanır; veri-yerel, durum dosyaları ve ham veri değişmez; anahtar benzeri yol reddedilir', async () => {
    const { g, eski, yeni } = await kur();
    yaz(yeni, 'veri-yerel/kalibrasyon/kulup-ayari.json', '{"yeniden":"ezmesin"}');
    yaz(yeni, 'veri-ham/api-football/kota.json', '{"ezmesin":true}');
    const once = Object.fromEntries(g.KORUNAN_DOSYALAR.map((d: any) => [d.rel, existsSync(join(eski, d.rel)) ? readFileSync(join(eski, d.rel), 'utf8') : null]));
    const ham = g.hamOzeti(eski);
    const r = g.kur({ yeniKok: yeni, kok: eski });
    expect(readFileSync(join(eski, 'scripts/apifootball/cli.mjs'), 'utf8')).toBe('// yeni cli\n');
    expect(existsSync(join(eski, 'scripts/apifootball/guncelle.mjs'))).toBe(true);
    expect(existsSync(join(eski, 'scripts/apifootball/eski-arac.mjs'))).toBe(false);
    expect(r.silinen).toContain('scripts/apifootball/eski-arac.mjs');
    expect(readFileSync(join(eski, 'GUNCELLE.cmd'), 'utf8')).toContain('@echo off');
    expect(readFileSync(join(eski, 'package.json'), 'utf8')).toContain('8.1.0');
    expect(readFileSync(join(eski, 'veri-ham/api-football/oyun-paketi.json'), 'utf8')).toBe(DOKUM('yeni'));
    for (const [rel, icerik] of Object.entries(once)) expect(existsSync(join(eski, rel)) ? readFileSync(join(eski, rel), 'utf8') : null, rel).toBe(icerik);
    expect(g.hamOzeti(eski)).toEqual(ham);
    // yedek yolları ve anahtar dosyaları kurulum kümesine girse bile reddedilir
    yaz(yeni, 'scripts/apifootball/apikey.dpapi', 'x');
    expect(() => g.kur({ yeniKok: yeni, kok: eski })).toThrow(/Kurulum korumasi/);
  });

  it('kurulum: yeni klasör aynı klasörse (ZIP üstüne açılmış) kopyalama yapmaz', async () => {
    const { g, eski } = await kur();
    expect(g.kur({ yeniKok: eski, kok: eski }).yerinde).toBe(true);
  });
});

describe('guncelle: sorgusuz koruma', () => {
  it('alt süreç ortamında anahtar yok, sorgusuz işareti ve geçersiz taban adres var', async () => {
    const g = await yukle('guncelle');
    const e = g.altOrtam('/tmp/x', { API_FOOTBALL_KEY: TEST_ANAHTAR, api_football_key: TEST_ANAHTAR, YOL: '/bin' });
    expect(JSON.stringify(e)).not.toContain(TEST_ANAHTAR);
    expect(e.API_FOOTBALL_SORGUSUZ).toBe('1');
    expect(e.API_FOOTBALL_BASE).toMatch(/127\.0\.0\.1:9/);
    expect(e.YOL).toBe('/bin');
  });

  it('istemci: sorgusuz kipte fetch hiç çağrılmaz ve HATA fırlatılır; kip kapalıyken normal çalışır', async () => {
    const m = await yukle('istemci');
    let cagri = 0;
    const fetchImpl = async () => { cagri += 1; return { status: 200, headers: { get: () => null }, json: async () => ({ response: [] }) }; };
    const c = m.istemciYap({ anahtar: TEST_ANAHTAR, taban: 'https://ornek.invalid/', fetchImpl });
    const eski = process.env.API_FOOTBALL_SORGUSUZ;
    try {
      process.env.API_FOOTBALL_SORGUSUZ = '1';
      await expect(c.istek('leagues', {})).rejects.toBeInstanceOf(m.SorgusuzHata);
      expect(cagri).toBe(0);
      process.env.API_FOOTBALL_SORGUSUZ = '0';
      const r = await c.istek('leagues', {});
      expect(r.http).toBe(200);
      expect(cagri).toBe(1);
    } finally {
      if (eski === undefined) delete process.env.API_FOOTBALL_SORGUSUZ; else process.env.API_FOOTBALL_SORGUSUZ = eski;
    }
  });

  it('log temizleme: anahtar değeri günlüğe yazılmaz', async () => {
    const g = await yukle('guncelle');
    expect(g.logTemizle(`x ${TEST_ANAHTAR} y`, { API_FOOTBALL_KEY: TEST_ANAHTAR })).not.toContain(TEST_ANAHTAR);
  });
});

describe('guncelle: ana akış', () => {
  it('başarılı akış: yedek + kurulum + adımlar; korunanlar özdeş; günlükler yazılır; anahtar günlüklerde yok', async () => {
    const { g, eski, yeni } = await kur();
    const cagrilar: string[] = [];
    let ac = '';
    const r = await g.guncelle({
      yeniKok: yeni, kok: eski, log: sessiz, env: { API_FOOTBALL_KEY: TEST_ANAHTAR },
      adimCalistir: async ({ id }: any) => { cagrilar.push(id); return { kod: 0, cikti: `${id} tamam ${TEST_ANAHTAR}\n` }; },
      kontrolYaz: async () => ({ dosya: join(eski, 'veri-yerel/raporlar/kontrol.html') }), ac: (d: string) => { ac = d; },
    });
    expect(r.model.hata).toBeNull();
    expect(r.basari).toBe(true);
    expect(r.model.sonuc).toBe('gecti');
    expect(r.model.korunan.hepsiEsit).toBe(true);
    expect(r.model.korunan.kimlik.once).toEqual({ var: true, dogrulandi: 2, toplam: 3 });
    expect(cagrilar).toContain('eslestir');
    expect(cagrilar).not.toContain('ayar'); // iç adım: alt süreç değil
    expect(r.model.adimlar.find((a: any) => a.id === 'plan-isim').durum).toBe('onay-bekliyor');
    expect(r.model.onayBekleyen.length).toBe(2);
    expect(ac).toMatch(/kontrol\.html$/);
    const gk = join(eski, r.model.logKlasoru);
    const dosyalar = readdirSync(gk);
    expect(dosyalar).toContain('00-genel.log');
    expect(dosyalar).toContain('ozet.json');
    for (const d of dosyalar) expect(readFileSync(join(gk, d), 'utf8'), d).not.toContain(TEST_ANAHTAR);
    expect(existsSync(join(eski, r.model.yedek.ad, 'yedek-bilgi.json'))).toBe(true);
    const bilgi = JSON.parse(readFileSync(join(eski, r.model.yedek.ad, 'yedek-bilgi.json'), 'utf8'));
    expect(Array.isArray(bilgi.sonra)).toBe(true);
  });

  it('kritik adım başarısız: kalan adımlar atlanır, sonuç KALDI, GERI-AL önerilir; kritik olmayan hata devam ettirir', async () => {
    const { g, eski, yeni } = await kur();
    const log: string[] = [];
    const r = await g.guncelle({
      yeniKok: yeni, kok: eski, log: (m: string) => log.push(m),
      adimCalistir: async ({ id }: any) => (id === 'reyting' ? { kod: 1, cikti: 'patladı\n' } : id === 'durum' ? { kod: 3, cikti: 'uyarı\n' } : { kod: 0, cikti: 'tamam\n' }),
    });
    expect(r.basari).toBe(false);
    expect(r.kod).toBe(1);
    const d = Object.fromEntries(r.model.adimlar.map((a: any) => [a.id, a.durum]));
    expect(d.durum).toBe('uyari');
    expect(d.eslestir).toBe('gecti');
    expect(d.reyting).toBe('kaldi');
    expect(d['ayrilis-baslangic']).toBe('atlandi');
    expect(d['plan-kimlik']).toBe('atlandi');
    expect(log.join('\n')).toMatch(/GERI-AL\.cmd/);
    expect(r.model.hata).toMatch(/başarısız/);
  });

  it('kurulum başarısız (yeni klasörde cli yok): hiçbir araç dosyası değişmez, adım çalışmaz', async () => {
    const { g, k, eski } = await kur();
    const bos = join(k, 'bos');
    yaz(bos, 'package.json', '{}');
    let calisti = false;
    const once = readFileSync(join(eski, 'scripts/apifootball/cli.mjs'), 'utf8');
    const r = await g.guncelle({ yeniKok: bos, kok: eski, log: sessiz, adimCalistir: async () => { calisti = true; return { kod: 0, cikti: '' }; } });
    expect(r.basari).toBe(false);
    expect(calisti).toBe(false);
    expect(readFileSync(join(eski, 'scripts/apifootball/cli.mjs'), 'utf8')).toBe(once);
  });

  it('korunan dosya adımlar sırasında değişirse güncelleme KALDI sayılır', async () => {
    const { g, eski, yeni } = await kur();
    const r = await g.guncelle({
      yeniKok: yeni, kok: eski, log: sessiz,
      adimCalistir: async ({ id }: any) => { if (id === 'eslestir') writeFileSync(join(eski, 'veri-ham/api-football/kimlik-tablosu.json'), '{"kulupler":{}}'); return { kod: 0, cikti: '' }; },
    });
    expect(r.basari).toBe(false);
    expect(r.model.korunan.kimlik.esit).toBe(false);
  });

  it('ham veri güncellemede değişmez (adet, boyut, iz) ve yeni kulup-inceleme.csv ihlal sayılmaz', async () => {
    const { g, eski, yeni } = await kur();
    const once = g.hamOzeti(eski);
    const r = await g.guncelle({
      yeniKok: yeni, kok: eski, log: sessiz,
      adimCalistir: async ({ id }: any) => { if (id === 'kulup-inceleme') writeFileSync(join(eski, 'veri-ham/api-football/kulup-inceleme.csv'), 'a;b\n'); return { kod: 0, cikti: '' }; },
    });
    expect(r.model.korunan.ham.esit).toBe(true);
    expect(g.hamOzeti(eski)).toEqual(once);
    expect(r.basari).toBe(true);
  });

  it('karar dosyası (kulup-inceleme.csv) varsa o adım çalıştırılmaz', async () => {
    const { g, eski, yeni } = await kur();
    yaz(eski, 'veri-ham/api-football/kulup-inceleme.csv', 'doldurulmus\n');
    const cagri: string[] = [];
    await g.guncelle({ yeniKok: yeni, kok: eski, log: sessiz, adimCalistir: async ({ id }: any) => { cagri.push(id); return { kod: 0, cikti: '' }; } });
    expect(cagri).not.toContain('kulup-inceleme');
    expect(readFileSync(join(eski, 'veri-ham/api-football/kulup-inceleme.csv'), 'utf8')).toBe('doldurulmus\n');
  });
});

describe('guncelle: editör ayarı', () => {
  it('ayar dosyası yoksa etki yok; varsa güncelleme onu DEĞİŞTİRMEZ (SHA aynı) ve etki ekrana yazılır', async () => {
    const { g, k, eski, yeni } = await kur();
    expect((await g.ayarEtkisi({ kok: join(k, 'bos-klasor') })).var).toBe(false);
    const ayarYolu = join(eski, g.AYAR_YOLU);
    const once = readFileSync(ayarYolu, 'utf8');
    const r = await g.guncelle({ yeniKok: yeni, kok: eski, log: sessiz, adimCalistir: hepsiGecer });
    expect(readFileSync(ayarYolu, 'utf8')).toBe(once);
    expect(r.model.ayarEtkisi.once.var).toBe(true);
    expect(r.model.ayarEtkisi.sonra.sha256).toBe(r.model.ayarEtkisi.once.sha256);
    expect(g.ayarMetni(r.model.ayarEtkisi)).toMatch(/Ayar dosyası değiştirilmedi/);
  });

  it('ayarMetni: önce/sonra ilk-11 ortalaması ve DEĞİŞMEDİ/DEĞİŞTİ', async () => {
    const g = await yukle('guncelle');
    const k = (o: number) => ({ var: true, sha256: 'a'.repeat(64), kulupler: [{ anahtar: 'k1', ad: 'Uydurma SK', kip: { baslangic: { onbirOrtalama: o }, guncel: null } }] });
    expect(g.ayarMetni({ once: k(1.09), sonra: k(1.09) })).toMatch(/\+1,09 → sonra \+1,09 CA.*DEĞİŞMEDİ/);
    expect(g.ayarMetni({ once: k(1.09), sonra: k(1.2) })).toMatch(/DEĞİŞTİ/);
  });
});

describe('guncelle: geri alma', () => {
  const guncelleDeney = async () => {
    const x = await kur();
    const ham = x.g.hamOzeti(x.eski);
    const r = await x.g.guncelle({ yeniKok: x.yeni, kok: x.eski, log: sessiz, adimCalistir: async ({ id }: any) => { if (id === 'isim') yaz(x.eski, 'veri-yerel/isimler/gercek-isimler.json', '{"yeni":"paket"}'); return { kod: 0, cikti: '' }; } });
    return { ...x, ham, r };
  };

  it('geri alma: araç dosyaları ve yerel çıktılar yedeğe döner; güncellemenin yarattığı dosyalar kalkar; ham veri aynı; doğrulama temiz', async () => {
    const { g, eski, ham, r } = await guncelleDeney();
    const yedek = g.yedekleriListele(eski)[0];
    expect(yedek.ad).toBe(r.model.yedek.ad);
    const s = g.geriAl({ kok: eski, yedek });
    expect(s.bozuk).toEqual([]);
    expect(readFileSync(join(eski, 'scripts/apifootball/cli.mjs'), 'utf8')).toBe('// eski cli\n');
    expect(existsSync(join(eski, 'scripts/apifootball/eski-arac.mjs'))).toBe(true);
    expect(existsSync(join(eski, 'scripts/apifootball/guncelle.mjs'))).toBe(false);
    expect(readFileSync(join(eski, 'veri-yerel/isimler/gercek-isimler.json'), 'utf8')).toContain('Tam Uydurma Ad');
    expect(readFileSync(join(eski, 'veri-ham/api-football/oyun-paketi.json'), 'utf8')).toBe(DOKUM('eski'));
    expect(s.ham.esit).toBe(true);
    expect(g.hamOzeti(eski)).toEqual(ham);
    expect(s.dogrulanan).toBe(yedek.manifest.dosyaSayisi);
  });

  it('güncellemeden SONRA değişen durum dosyası (indirme ilerlemesi) ezilmez; --zorla ile ezilir', async () => {
    const { g, eski } = await guncelleDeney();
    const kuyruk = join(eski, 'veri-ham/api-football/kuyruk.json');
    writeFileSync(kuyruk, JSON.stringify({ istekler: { a: { durum: 'tamam' }, b: { durum: 'tamam' }, c: { durum: 'tamam' } } }));
    const yedek = g.yedekleriListele(eski)[0];
    const s = g.geriAl({ kok: eski, yedek });
    expect(s.korunan.map((x: any) => x.rel)).toContain('veri-ham/api-football/kuyruk.json');
    expect(readFileSync(kuyruk, 'utf8')).toContain('"c"');
    const z = g.geriAl({ kok: eski, yedek, zorla: true });
    expect(readFileSync(kuyruk, 'utf8')).not.toContain('"c"');
    expect(z.geriYazilan).toContain('veri-ham/api-football/kuyruk.json');
  });

  it('yarıda kalmış güncelleme (sonra kaydı yok): yedekteki her şey geri yazılır, araç klasöründeki fazlalıklar kalkar', async () => {
    const { g, eski, yeni } = await kur();
    const y = g.yedekAl({ kok: eski });
    g.kur({ yeniKok: yeni, kok: eski });
    const s = g.geriAl({ kok: eski, yedek: y });
    expect(s.bozuk).toEqual([]);
    expect(existsSync(join(eski, 'scripts/apifootball/guncelle.mjs'))).toBe(false);
    expect(readFileSync(join(eski, 'scripts/apifootball/cli.mjs'), 'utf8')).toBe('// eski cli\n');
  });

  it('çalışan betikler (guncelle/geri-al .cmd/.ps1) geri alma sırasında silinmez', async () => {
    const { g, eski } = await kur();
    const y = g.yedekAl({ kok: eski });
    yaz(eski, 'scripts/apifootball/windows/guncelle.ps1', 'calisiyor');
    const s = g.geriAl({ kok: eski, yedek: y });
    expect(existsSync(join(eski, 'scripts/apifootball/windows/guncelle.ps1'))).toBe(true);
    expect(s.korunan.some((x: any) => x.rel.endsWith('guncelle.ps1'))).toBe(true);
  });

  it('yedek olmayan klasörde geri alma reddedilir', async () => {
    const { g, eski } = await kur();
    expect(() => g.geriAl({ kok: eski, yedek: { yol: eski, manifest: { tur: 'baska' } } })).toThrow(/yedeği değil/);
  });
});

describe('guncelle: komut satırı', () => {
  it('guncelle: --eski ile, onay sorarak ve iptalde hiçbir şey değiştirmeden çalışır; çıkış kodları 0/2', async () => {
    const { g, k, eski, yeni } = await kur();
    const log: string[] = [];
    // iptal
    let kod = await g.komutSatiri('guncelle', ['--yeni', yeni, '--eski', eski, '--acma'], { log: (m: string) => log.push(m), soru: async () => 'h', adimCalistir: hepsiGecer });
    expect(kod).toBe(2);
    expect(readFileSync(join(eski, 'scripts/apifootball/cli.mjs'), 'utf8')).toBe('// eski cli\n');
    expect(existsSync(join(eski, 'veri-yerel/guncelleme'))).toBe(false);
    // geçersiz klasör
    kod = await g.komutSatiri('guncelle', ['--yeni', yeni, '--eski', join(k, 'yok')], { log: sessiz, soru: async () => 'e' });
    expect(kod).toBe(2);
    // başarılı (kontrol ekranı gerçek modülle yazılır)
    kod = await g.komutSatiri('guncelle', ['--yeni', yeni, '--eski', eski, '--evet', '--acma'], { log: (m: string) => log.push(m), adimCalistir: hepsiGecer });
    expect(kod).toBe(0);
    const html = readFileSync(join(eski, 'veri-yerel/raporlar/kontrol.html'), 'utf8');
    expect(html).toContain('GÜNCELLEME GEÇTİ');
    expect(log.join('\n')).toMatch(/GÜNCELLEME TAMAM/);
  });

  it('guncelle: --eski verilmezse kardeş klasörü bulur (tek aday)', async () => {
    const { g, yeni, eski } = await kur();
    const log: string[] = [];
    const kod = await g.komutSatiri('guncelle', ['--yeni', yeni, '--evet', '--acma'], { log: (m: string) => log.push(m), kokler: [], adimCalistir: hepsiGecer });
    expect(kod).toBe(0);
    expect(log.join('\n')).toContain(eski);
  });

  it('guncelle: başarısız adımda çıkış kodu 1 ve kontrol ekranı KALDI yazar; geri-al ile eski hâle dönülür', async () => {
    const { g, eski, yeni } = await kur();
    let kod = await g.komutSatiri('guncelle', ['--yeni', yeni, '--eski', eski, '--evet', '--acma'], { log: sessiz, adimCalistir: async ({ id }: any) => (id === 'katman' ? { kod: 1, cikti: 'x' } : { kod: 0, cikti: '' }) });
    expect(kod).toBe(1);
    expect(readFileSync(join(eski, 'veri-yerel/raporlar/kontrol.html'), 'utf8')).toContain('GÜNCELLEME KALDI');
    kod = await g.komutSatiri('geri-al', ['--eski', eski, '--evet', '--acma'], { log: sessiz });
    expect(kod).toBe(0);
    expect(readFileSync(join(eski, 'scripts/apifootball/cli.mjs'), 'utf8')).toBe('// eski cli\n');
    expect(readFileSync(join(eski, 'veri-yerel/raporlar/geri-al.html'), 'utf8')).toContain('GERİ ALMA GEÇTİ');
  });

  it('geri-al: yedek yoksa 2; belirli yedek adı verilebilir; bilinmeyen yedek 2', async () => {
    const { g, eski, yeni } = await kur();
    expect(await g.komutSatiri('geri-al', ['--eski', eski, '--evet'], { log: sessiz })).toBe(2);
    await g.komutSatiri('guncelle', ['--yeni', yeni, '--eski', eski, '--evet', '--acma'], { log: sessiz, adimCalistir: hepsiGecer });
    expect(await g.komutSatiri('geri-al', ['--eski', eski, '--yedek', 'olmayan', '--evet'], { log: sessiz })).toBe(2);
    const ad = g.yedekleriListele(eski)[0].ad;
    expect(await g.komutSatiri('geri-al', ['--eski', eski, '--yedek', ad, '--evet', '--acma'], { log: sessiz })).toBe(0);
  });
});
