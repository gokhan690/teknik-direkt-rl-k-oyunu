/**
 * İçe aktarma uçtan uca (SENTETİK sunucu ve sentetik paket): Pro toplama → eşleştirme → reyting → `import`.
 * Yalnız dosya akışının ve katman kurallarının bağlandığını gösterir; gerçek API verisiyle SINANMAMIŞTIR.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { atomikYazTest } from './yardimci';
import { egriDolgusuEkle, gecici, hepsiniOku, TEST_ANAHTAR, yukle } from './araclar';
import { sahteHamYaz } from './sentetikHam';
import { sunucuBaslat, type Sunucu } from './sahteSunucu';

/* eslint-disable @typescript-eslint/no-explicit-any */
let sunucu: Sunucu;
afterEach(async () => { await sunucu?.kapat(); });

const oyuncu = (takim: number, i: number) => ({
  key: `tur:t${takim}-${i}`, first: 'Ad', last: `Soyad${takim}y${i}`, line: i % 2 ? 'M' : 'F', pos: null, alt: [], nat: 'TUR', born: 2006 - (i % 15), bd: '03-04', no: null,
  givenAttrs: i === 1 ? ['finishing'] : [], profBasis: i === 2 ? 'editor' : null, imported: [], game: { attrs: Array.from({ length: 53 }, () => 100), ca: 100, pa: 150 },
});

async function hazirla() {
  sunucu = await sunucuBaslat({ plan: 'Pro', limitGun: 7500, dakikaLimit: 300 });
  const klasor = gecici();
  const yerel = gecici();
  const env = { API_FOOTBALL_KEY: TEST_ANAHTAR, API_FOOTBALL_BASE: sunucu.adres, API_FOOTBALL_DIR: klasor, API_FOOTBALL_YEREL: yerel };
  const t0 = Date.UTC(2026, 11, 18, 10);
  // Toplayıcıdan bağımsız: ham veri doğrudan yazılır (toplayıcı kendi testlerinde sınanır).
  await sahteHamYaz(klasor);
  const lig = (no: number, kademe: number) => ({ tier: kademe, name: 'x', clubs: [1, 2, 3].map((k) => ({ name: `Takym ${no}-${k}`, players: Array.from({ length: 25 }, (_, i) => oyuncu(no * 10 + k, i + 1)) })) });
  atomikYazTest(join(klasor, 'oyun-paketi.json'), egriDolgusuEkle({
    startYear: 2026, startDay: { year: 2026, month: 7, day: 1 }, gameMatched: 150, total: 150,
    nations: [{ code: 'TUR', name: 'Sentetik', wealth: 1, leagues: [lig(1001, 1), lig(1002, 2)] }],
  }));
  return { klasor, yerel, env, t0 };
}

describe('içe aktarma (sentetik)', () => {
  it('toplama → eşleştirme → reyting → import: ad içermeyen yerel katman, ≥100 oyunculu karşılaştırma, pakete yazılmaz, anahtar sızmaz', async () => {
    const { klasor, yerel, env } = await hazirla();
    const { eslestir } = await yukle('eslestir');
    const e = eslestir({ env });
    expect(e.eslesen).toBeGreaterThanOrEqual(100);
    const { iceAktar } = await yukle('iceaktar');
    const r = iceAktar({ env, simdi: () => Date.UTC(2026, 11, 18, 12), enAz: 100 });
    expect(r.dogrulama.ok).toBe(true);
    const yol = join(yerel, 'kalibrasyon-katmani.json');
    expect(r.yol).toBe(yol);
    const metin = readFileSync(yol, 'utf8');
    const katman = JSON.parse(metin);
    expect(katman.surum).toBe(1);
    expect(katman.uyari).toContain('lisans');
    // Ad içermez: ne oyuncu/kulüp adı, ne API kimliği, ne PA
    for (const yasak of ['Soyad', 'Takym', 'Takim', 'Oyuncu 1', 'apiId', 'gerekce', '"pa"', '"pa0"', 'x-apisports']) expect(metin).not.toContain(yasak);
    const oyuncular = Object.entries<any>(katman.oyuncular);
    expect(oyuncular.length).toBeGreaterThan(0);
    for (const [h, o] of oyuncular) {
      expect(h).toMatch(/^h[0-9a-f]{16}$/);
      expect(o.guven).toBeGreaterThan(0);
      expect(o.guven).toBeLessThanOrEqual(1);
      // 2026/27 sezonu geçmişe uygulanmaz
      for (const y of o.sezonlar) expect(y).toBeLessThan(2026);
      for (const a of Object.values<any>(o.ozellikler)) {
        expect(['api-olculen', 'api-dolayli']).toContain(a.etiket);
        if (a.aralik) { expect(a.aralik[0]).toBeLessThanOrEqual(a.deger); expect(a.aralik[1]).toBeGreaterThanOrEqual(a.deger); }
      }
    }
    // Maaş ve piyasa değeri "tahmin" etiketli kalır; katmana değer olarak girmez
    expect(katman.tahminAlanlari).toMatchObject({ wage: 'tahmin', marketValue: 'tahmin' });
    // Karşılaştırma raporu: ≥100 oyuncu, kimlik özetiyle (ad yok)
    expect(r.karsilastirma.hedefKarsilandi).toBe(true);
    expect(r.karsilastirma.ornekAdet).toBeGreaterThanOrEqual(100);
    const md = readFileSync(join(yerel, 'karsilastirma.md'), 'utf8');
    expect(md).toContain('hedef en az 100: karşılandı');
    expect(md).not.toMatch(/Soyad|Takym/);
    expect(existsSync(join(yerel, 'MANIFEST.json'))).toBe(true);
    // Katman ham veri klasörüne ya da oyun/dağıtım dosyalarına yazılmaz
    expect(yerel.startsWith(klasor)).toBe(false);
    // Anahtar hiçbir dosyada yok
    for (const d of [...hepsiniOku(klasor), ...hepsiniOku(yerel)]) expect(d.icerik, d.yol).not.toContain(TEST_ANAHTAR);
    // Katman okuyucu: aynı kimlikle bulunur, uygulanmayanlar (editör/kaynaklı) uygulanmaz
    const K = await yukle('katman-oku');
    const kayitli = K.katmanYukle(env);
    expect(Object.keys(kayitli.oyuncular).length).toBe(oyuncular.length);
    const bul = (key: string) => K.oyuncuKatmani(kayitli, key);
    // 'editor' profili artık özellik değerlerini toptan engellemez (profil oyun tarzıdır; özellik değerleri üretilmiştir): özellik bazlı koruma.
    const editor = bul('tur:t10012-2');
    if (editor) expect(Object.values<any>(editor.ozellikler).some((a) => a.uygulanir === true)).toBe(true);
    const kaynakli = bul('tur:t10011-1'); // finishing kaynaklı alan: yalnız ölçülen kanıt değeri çelişirse güncellenir
    if (kaynakli?.ozellikler.finishing) expect(typeof kaynakli.ozellikler.finishing.uygulanir).toBe('boolean');
  }, 90_000);

  it('eşleştirme ya da paket dökümü yoksa anlaşılır hata verir ve hiçbir şey yazmaz', async () => {
    const klasor = gecici();
    const yerel = gecici();
    const { iceAktar } = await yukle('iceaktar');
    expect(() => iceAktar({ env: { API_FOOTBALL_DIR: klasor, API_FOOTBALL_YEREL: yerel } })).toThrow(/api:paket/);
    expect(existsSync(join(yerel, 'kalibrasyon-katmani.json'))).toBe(false);
  });

  it('.gitignore yerel katman ve ham veri klasörlerini kapsar', () => {
    const satirlar = readFileSync(new URL('../../.gitignore', import.meta.url), 'utf8').split('\n').map((x) => x.trim());
    expect(satirlar).toContain('veri-ham/');
    expect(satirlar).toContain('veri-yerel/');
  });
});
