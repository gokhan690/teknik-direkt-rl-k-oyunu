import { existsSync, readdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { eskiKur, yaz as yazApi } from '../apifootball/guncelleKur';
import { gecici, yaz, yukleArac, yukleBeta } from './araclar';

/* eslint-disable @typescript-eslint/no-explicit-any */
const V = 'veri-ham/api-football';

/** Araç kökü (sentetik): sürüm + cli işareti. */
function aracKur(surum = '8.3.0'): string {
  const arac = join(gecici('beta-arac-'), 'arac'); // gerçek yerleşim: araç, beta kökünün alt klasörüdür (kardeş taraması izole kalır)
  yaz(arac, 'package.json', JSON.stringify({ version: surum }));
  yaz(arac, 'scripts/apifootball/cli.mjs', '// sentetik\n');
  return arac;
}

/** Sahte alt süreç + sahte guncelle: çağrı sırasını ve o andaki yedek durumunu kaydeder. */
function sahteler(veri: string, { kimlikKod = 0, otoKod = 0, otoCikti = '', gunc = 'tamam', kimlikDegis = false }: { kimlikKod?: number; otoKod?: number; otoCikti?: string; gunc?: 'tamam' | 'kaldi' | 'uyari' | 'hata'; kimlikDegis?: boolean } = {}) {
  const olaylar: string[] = [];
  const yedekSayisi = () => readdirSync(veri).filter((a) => a.startsWith('yedek-')).length;
  const cli = async ({ komut }: { komut: string[] }) => {
    olaylar.push(`cli:${komut.join(' ')}|yedek=${yedekSayisi()}`);
    if (komut[0] === 'kimlik') {
      if (kimlikDegis) {
        const p = join(veri, ...V.split('/'), 'kimlik-tablosu.json');
        const t = JSON.parse(readFileSync(p, 'utf8'));
        t.kulupler.k1.apiTakimId = 222;
        t.kulupler.k3.apiTakimId = 333;
        writeFileSync(p, JSON.stringify(t));
      }
      return { kod: kimlikKod, cikti: 'kimlik çıktısı' };
    }
    return { kod: otoKod, cikti: otoCikti };
  };
  const cagrilar: any[] = [];
  const guncelle = async (a: any) => {
    olaylar.push(`guncelle|yedek=${yedekSayisi()}`);
    cagrilar.push(a);
    if (gunc === 'hata') throw new Error('guncelle patladı');
    if (gunc === 'kaldi') return { basari: false, model: { hata: '"x" başarısız oldu', adimlar: [{ id: 'eslestir', durum: 'kaldi' }] }, kod: 1 };
    return { basari: true, model: { adimlar: gunc === 'uyari' ? [{ id: 'durum', durum: 'uyari' }] : [{ id: 'durum', durum: 'gecti' }] }, kod: 0 };
  };
  return { olaylar, cli, guncelle, cagrilar };
}

async function ortam(opts: Parameters<typeof sahteler>[1] = {}) {
  const h = await yukleBeta('hazirla');
  const arac = await yukleArac('guncelle');
  const kokler = gecici('beta-kok-');
  const veri = join(kokler, 'teknik-direktor-api-araci-v8');
  eskiKur(veri);
  const aracKok = aracKur();
  const ayar = join(gecici('beta-ayar-'), 'ayar.json');
  const s = sahteler(veri, opts);
  const satirlar: string[] = [];
  const cagri = (ek: any = {}, bagEk: any = {}) => h.hazirla({
    aracKok, betaKok: join(kokler, 'teknik-direktor-beta'), ayarDosyasi: ayar, log: (m: string) => satirlar.push(m), soru: null,
    bag: { arac, kokler: [kokler], cli: s.cli, guncelle: s.guncelle, kontrolYaz: null, ...bagEk }, ...ek,
  });
  return { h, arac, kokler, veri, aracKok, ayar, s, satirlar, cagri };
}

describe('hazirla: veri klasörünü bulma', () => {
  it('tek aday: seçilir ve ayar.json yazılır; ikinci çağrıda ayar.json kullanılır', async () => {
    const o = await ortam();
    const r = await o.cagri({ hazirlama: true });
    expect(r.veriKoku).toBe(o.veri);
    expect(JSON.parse(readFileSync(o.ayar, 'utf8')).veri).toBe(o.veri);
    const h2 = await o.h.hazirla({ aracKok: o.aracKok, betaKok: null, ayarDosyasi: o.ayar, hazirlama: true, bag: { arac: o.arac, kokler: [] } });
    expect(h2.veriKoku).toBe(o.veri);
  });

  it('hiç aday yok: kurgusal veriyle açılır + --veri ipucu; çağrı yapılmaz', async () => {
    const o = await ortam();
    const bos = gecici('beta-bos-');
    const r = await o.cagri({}, { kokler: [bos] });
    expect(r.veriKoku).toBeNull();
    expect(r.durum).toBe('veri-yok');
    expect(o.satirlar.join('\n')).toMatch(/kurgusal verilerle açılacak/);
    expect(o.satirlar.join('\n')).toContain('BASLAT.cmd --veri');
    expect(o.s.olaylar).toEqual([]);
  });

  it('--veri geçerli klasörü seçer; geçersizse uyarır ve başka klasör SEÇMEZ', async () => {
    const o = await ortam();
    const r = await o.cagri({ veriArg: `"${o.veri}"`, hazirlama: true });
    expect(r.veriKoku).toBe(o.veri);
    const kotu = await o.cagri({ veriArg: gecici('beta-kotu-'), hazirlama: true });
    expect(kotu.veriKoku).toBeNull();
    expect(kotu.uyarilar.join(' ')).toMatch(/benzemiyor/);
  });

  it('kimlik tablosu olmayan V8 klasörü uygun aday sayılmaz', async () => {
    const o = await ortam();
    const { rmSync } = await import('node:fs');
    rmSync(join(o.veri, ...V.split('/'), 'kimlik-tablosu.json'));
    const r = await o.cagri({ hazirlama: true });
    expect(r.veriKoku).toBeNull();
  });

  it('birden çok aday: açıkça en dolu olan otomatik seçilir', async () => {
    const o = await ortam();
    const diger = join(o.kokler, 'teknik-direktor-api-araci-v8-eski');
    eskiKur(diger);
    for (let i = 0; i < 20; i++) yazApi(o.veri, `${V}/ham/lig/ek${i}.json`, '{}');
    const r = await o.cagri({ hazirlama: true });
    expect(r.veriKoku).toBe(o.veri);
    expect(o.satirlar.join('\n')).toMatch(/en dolu/);
  });

  it('birden çok aday, belirsiz: numaralı soru sorulur', async () => {
    const o = await ortam();
    const diger = join(o.kokler, 'teknik-direktor-api-araci-v8-ikinci');
    eskiKur(diger);
    const t = Date.now() / 1000;
    for (const d of [o.veri, diger]) utimesSync(join(d, ...V.split('/'), 'kota.json'), t, t); // eşit zaman + eşit ham sayısı
    const sorular: string[] = [];
    const r = await o.cagri({ hazirlama: true, soru: async (m: string) => { sorular.push(m); return '2'; } });
    expect(sorular.length).toBe(1);
    expect(sorular[0]).toMatch(/Numara/);
    expect([o.veri, diger]).toContain(r.veriKoku);
    expect(o.satirlar.join('\n')).toMatch(/Birden çok/);
  });

  it('acikOndekiAday: birim', async () => {
    const h = await yukleBeta('hazirla');
    const a = { yol: 'a' };
    const b = { yol: 'b' };
    const ham = (n: Record<string, number>) => (y: string) => n[y]!;
    const kota = (n: Record<string, number>) => (y: string) => n[y]!;
    expect(h.acikOndekiAday([a, b], { hamAdet: ham({ a: 10, b: 1 }), kotaZaman: kota({ a: 5, b: 5 }) })).toBe(a);
    expect(h.acikOndekiAday([a, b], { hamAdet: ham({ a: 5, b: 5 }), kotaZaman: kota({ a: 5, b: 5 }) })).toBeNull();
    expect(h.acikOndekiAday([a, b], { hamAdet: ham({ a: 5, b: 5 }), kotaZaman: kota({ a: 9, b: 5 }) })).toBe(a);
    expect(h.acikOndekiAday([a, b], { hamAdet: ham({ a: 6, b: 5 }), kotaZaman: kota({ a: 1, b: 9 }) })).toBeNull();
  });
});

describe('hazirla: damga', () => {
  it('ilk çalışma damga yazar; ikincisi atlar; --yeniden-hazirla zorlar; araç sürümü değişince yeniden koşar; --hazirlama atlar', async () => {
    const o = await ortam();
    const r1 = await o.cagri();
    expect(r1.durum).toBe('hazir');
    const damga = JSON.parse(readFileSync(join(o.veri, 'veri-yerel/beta/hazirlik.json'), 'utf8'));
    expect(damga).toMatchObject({ betaSurumu: '1', aracSurumu: '8.3.0', sonuc: 'tamam', kimlikDegisti: 0 });
    expect(typeof damga.zaman).toBe('string');
    const n1 = o.s.olaylar.length;
    expect(n1).toBe(3);

    const r2 = await o.cagri();
    expect(r2.durum).toBe('hazir');
    expect(o.s.olaylar.length).toBe(n1); // atlandı
    expect(o.satirlar.join('\n')).toMatch(/güncel .*atlandı/);

    await o.cagri({ yenidenHazirla: true });
    expect(o.s.olaylar.length).toBe(n1 * 2);

    writeFileSync(join(o.aracKok, 'package.json'), JSON.stringify({ version: '8.3.1' }));
    await o.cagri();
    expect(o.s.olaylar.length).toBe(n1 * 3);

    const r5 = await o.cagri({ yenidenHazirla: true, hazirlama: true });
    expect(r5.durum).toBe('atlandi');
    expect(o.s.olaylar.length).toBe(n1 * 3);
  });

  it('önceki hazırlık başarısızsa bir sonraki açılışta yeniden denenir', async () => {
    const o = await ortam({ gunc: 'kaldi' });
    const r1 = await o.cagri();
    expect(r1.durum).toBe('basarisiz');
    expect(JSON.parse(readFileSync(join(o.veri, 'veri-yerel/beta/hazirlik.json'), 'utf8')).sonuc).toBe('basarisiz');
    const n = o.s.olaylar.length;
    await o.cagri();
    expect(o.s.olaylar.length).toBe(n * 2);
  });
});

describe('hazirla: adım sırası ve güvenceler', () => {
  it('sıra: yedek → kimlik → kulup-duzelt --otomatik → guncelle; yedek HER adımdan önce var', async () => {
    const o = await ortam();
    const r = await o.cagri();
    expect(o.s.olaylar).toEqual(['cli:kimlik --en-cok 0|yedek=1', 'cli:kulup-duzelt --otomatik|yedek=1', 'guncelle|yedek=1']);
    expect(r.yedekAd).toMatch(/^yedek-/);
    expect(existsSync(join(o.veri, r.yedekAd))).toBe(true);
    expect(o.satirlar.join('\n')).toContain(r.yedekAd); // yedek adı kullanıcıya gösterilir
    for (const n of ['1/4', '2/4', '3/4', '4/4']) expect(o.satirlar.some((s: string) => s.startsWith(n)), n).toBe(true);
  });

  it('guncelle: yeni araç kökü = araç kökü, veri = veri klasörü, etkileşimsiz (ac boş işlev)', async () => {
    const o = await ortam();
    await o.cagri();
    const a = o.s.cagrilar[0];
    expect(a.yeniKok).toBe(o.aracKok);
    expect(a.kok).toBe(o.veri);
    expect(typeof a.ac).toBe('function');
    expect(() => a.ac('x')).not.toThrow();
    expect(a.adimCalistir).toBeUndefined(); // gerçek alt süreç (anahtarsız) kullanılır
  });

  it('yedek alınamazsa HİÇBİR adım koşmaz ve dosya değişmez', async () => {
    const o = await ortam();
    const bozuk = { ...o.arac, yedekAl: () => { throw new Error('disk dolu'); } };
    const r = await o.cagri({}, { arac: bozuk });
    expect(o.s.olaylar).toEqual([]);
    expect(r.durum).toBe('uyari');
    expect(r.uyarilar.join(' ')).toMatch(/Yedek alınamadı/);
    expect(JSON.parse(readFileSync(join(o.veri, 'veri-yerel/beta/hazirlik.json'), 'utf8')).sonuc).toBe('basarisiz');
  });

  it('kimlik adımı başarısız ya da kulup-duzelt yok: uyarıyla sürer, guncelle yine çalışır', async () => {
    const o = await ortam({ kimlikKod: 1, otoKod: 1, otoCikti: 'Bilinmeyen komut: kulup-duzelt' });
    const r = await o.cagri();
    expect(o.s.olaylar.at(-1)).toMatch(/^guncelle/);
    expect(r.durum).toBe('uyari');
    const rapor = readFileSync(r.rapor, 'utf8');
    expect(rapor).toMatch(/Atlandı \(komut bu araç sürümünde yok\)/);
    expect(rapor).toMatch(/Kimlik yeniden değerlendirme.*uyari/);
  });

  it('guncelle başarısız: Türkçe açıklama + GERI-AL; durum basarisiz, rapor yazılır (oyun yine açılabilir)', async () => {
    const o = await ortam({ gunc: 'kaldi' });
    const r = await o.cagri();
    expect(r.durum).toBe('basarisiz');
    expect(r.veriKoku).toBe(o.veri);
    expect(r.uyarilar.join('\n')).toMatch(/GERI-AL\.cmd/);
    expect(r.uyarilar.join('\n')).toContain(r.yedekAd);
    expect(existsSync(r.rapor)).toBe(true);
  });

  it('guncelle istisna fırlatırsa yakalanır (hazırla düşmez)', async () => {
    const o = await ortam({ gunc: 'hata' });
    const r = await o.cagri();
    expect(r.durum).toBe('basarisiz');
    expect(r.uyarilar.join(' ')).toMatch(/guncelle patladı/);
  });

  it('guncelle uyarılı biterse sonuç "uyari" (yeniden denenmez)', async () => {
    const o = await ortam({ gunc: 'uyari' });
    const r = await o.cagri();
    expect(r.durum).toBe('uyari');
    expect(JSON.parse(readFileSync(join(o.veri, 'veri-yerel/beta/hazirlik.json'), 'utf8')).sonuc).toBe('uyari');
    const n = o.s.olaylar.length;
    await o.cagri();
    expect(o.s.olaylar.length).toBe(n);
  });
});

describe('hazirla: kimlik değişikliği raporu', () => {
  it('değişen kulüpler yalnız kimlik + anahtarla listelenir; ad yok', async () => {
    const o = await ortam({ kimlikDegis: true });
    const r = await o.cagri();
    expect(r.kimlikFarki).toEqual([{ anahtar: 'k1', once: null, sonra: 222 }, { anahtar: 'k3', once: null, sonra: 333 }]);
    const rapor = readFileSync(r.rapor, 'utf8');
    expect(rapor).toContain('Değişen kulüp sayısı: 2');
    expect(rapor).toContain('k1: — → 222');
    expect(rapor).toContain('k3: — → 333');
    expect(rapor).not.toContain('Uydurma'); // isim paketindeki ad rapora girmez
    expect(JSON.parse(readFileSync(join(o.veri, 'veri-yerel/beta/hazirlik.json'), 'utf8')).kimlikDegisti).toBe(2);
    expect(rapor).toContain(r.yedekAd);
    expect(rapor).toMatch(/Gerçek isim paketi: var/);
  });

  it('kimlikFarki / kimlikOzeti: birim', async () => {
    const h = await yukleBeta('hazirla');
    const once = { sha256: 'a', harita: { x: 1, y: null, z: 5 } };
    const sonra = { sha256: 'b', harita: { x: 2, y: null, w: 7 } };
    expect(h.kimlikFarki(once, sonra)).toEqual([{ anahtar: 'w', once: null, sonra: 7 }, { anahtar: 'x', once: 1, sonra: 2 }, { anahtar: 'z', once: 5, sonra: null }]);
    expect(h.kimlikFarki(null, sonra)).toEqual([]);
    const veri = gecici('beta-kimlik-');
    expect(h.kimlikOzeti(veri)).toBeNull();
    yaz(veri, `${V}/kimlik-tablosu.json`, JSON.stringify({ kulupler: { b: { apiTakimId: 9, apiAd: 'GERCEK AD' }, a: { apiTakimId: null } } }));
    const oz = h.kimlikOzeti(veri);
    expect(oz.harita).toEqual({ a: null, b: 9 });
    expect(JSON.stringify(oz)).not.toContain('GERCEK AD');
  });
});

describe('hazirla: alt süreç ortamı (betaCli)', () => {
  it('anahtar değişkenleri YOK, API_FOOTBALL_SORGUSUZ=1, taban adres geçersiz, stdin kapalı', async () => {
    const h = await yukleBeta('hazirla');
    const arac = await yukleArac('guncelle');
    const aracKok = gecici('beta-env-');
    const veri = gecici('beta-env-veri-');
    yaz(aracKok, 'scripts/apifootball/cli.mjs', `
      const e = process.env;
      const anahtarlar = Object.keys(e).filter((k) => /apikey|api_key/i.test(k));
      let stdinKapali = false;
      process.stdin.on('end', () => { stdinKapali = true; });
      process.stdin.resume();
      setTimeout(() => console.log(JSON.stringify({ anahtarlar, sorgusuz: e.API_FOOTBALL_SORGUSUZ, taban: e.API_FOOTBALL_BASE, dir: e.API_FOOTBALL_DIR, cwd: process.cwd(), arg: process.argv.slice(2), stdinKapali })), 150);
    `);
    const onceki = { k: process.env.API_FOOTBALL_KEY, y: process.env.MY_APIKEY_X, s: process.env.API_FOOTBALL_SORGUSUZ };
    process.env.API_FOOTBALL_KEY = 'TESTANAHTAR-gizli-9f3a7c';
    process.env.MY_APIKEY_X = 'baska-gizli-1234567';
    delete process.env.API_FOOTBALL_SORGUSUZ;
    try {
      const r = await h.betaCli({ arac, aracKok, veri, komut: ['kimlik', '--en-cok', '0'] });
      expect(r.kod).toBe(0);
      const c = JSON.parse(r.cikti.trim());
      expect(c.anahtarlar).toEqual([]);
      expect(r.cikti).not.toContain('TESTANAHTAR');
      expect(c.sorgusuz).toBe('1');
      expect(c.taban).toBe('http://127.0.0.1:9/');
      expect(c.dir).toBe(join(veri, 'veri-ham', 'api-football'));
      expect(c.arg).toEqual(['kimlik', '--en-cok', '0']);
      expect(c.stdinKapali).toBe(true);
    } finally {
      for (const [ad, d] of [['API_FOOTBALL_KEY', onceki.k], ['MY_APIKEY_X', onceki.y], ['API_FOOTBALL_SORGUSUZ', onceki.s]] as const) { if (d === undefined) delete process.env[ad]; else process.env[ad] = d; }
    }
  });

  it('cli.mjs yoksa 127 koduyla döner; zaman aşımında yalnız çocuk süreç durdurulur', async () => {
    const h = await yukleBeta('hazirla');
    const arac = await yukleArac('guncelle');
    const bos = gecici('beta-env2-');
    expect((await h.betaCli({ arac, aracKok: bos, veri: bos, komut: ['x'] })).kod).toBe(127);
    const aracKok = gecici('beta-env3-');
    yaz(aracKok, 'scripts/apifootball/cli.mjs', 'setTimeout(() => {}, 60000);');
    const r = await h.betaCli({ arac, aracKok, veri: aracKok, komut: [], zamanAsimiMs: 300 });
    expect(r.cikti).toMatch(/Zaman aşımı/);
    expect(r.kod).not.toBe(0);
  });
});
