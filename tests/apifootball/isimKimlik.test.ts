/**
 * Lig / ulusal kupa / süper kupa KİMLİK eşleştirme (V8). SENTETİK; bütün adlar uydurmadır. Sorgu yoktur: saf işlevler, bellekte kurulan "disk" verisi.
 * Doğrulananlar: doğru eşleşme, belirsiz → yazılmaz, yanlış ülke/tür/kademe reddi, aynı lig iki kademeye düşmez, ulusal kupa ↔ süper kupa YAPIDAN ayrılır.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { yukle } from './araclar';

/* eslint-disable @typescript-eslint/no-explicit-any */
const meta = (id: number, ad: string, tur: 'League' | 'Cup', ulke: string, sezonlar: any[] = [{ year: 2025, start: '2025-08-01', end: '2026-05-30' }]) =>
  ({ league: { id, name: ad, type: tur }, country: { name: ulke }, seasons: sezonlar });
const liste = (lig: number, sezon: number, ...takim: number[]) => ({ istek: { params: { league: lig, season: sezon } }, response: takim.map((id) => ({ team: { id } })) });
const aralik = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const satir = (lig: number, ad: string, sezon: number, takim: number, mac = 5) => ({ statistics: [{ league: { id: lig, name: ad, country: 'Turkey', season: sezon }, team: { id: takim }, games: { appearences: mac } }] });
const oyunLigi = (anahtar: string, kod: string, kademe: number, ids: number[], guclu = true) => ({ anahtar, kod, kademe, kulupler: ids.map((id) => ({ apiTakimId: id, guclu })) });

async function disk(kur: (d: any) => void) {
  const m = await yukle('isim-kimlik');
  const d = m.diskToplayici();
  kur(d);
  return { m, sonuc: d.sonuc() };
}

describe('lig kimliği', () => {
  it('doğru eşleşme: ülke + tür + kademe kulüplerinin örtüşmesi → yüksek güven; ad API kaydından gelir', async () => {
    const { m, sonuc } = await disk((d) => {
      d.ligKaydi({ response: [meta(1001, 'Sentlig Bir', 'League', 'Turkey'), meta(1002, 'Sentlig Iki', 'League', 'Turkey')] });
      d.takimListesi(liste(1001, 2025, ...aralik(1, 10)));
      d.takimListesi(liste(1002, 2025, ...aralik(21, 30)));
    });
    const r = m.ligKimligiKur({ oyunLigleri: [oyunLigi('TUR|1', 'TUR', 1, aralik(1, 6)), oyunLigi('TUR|2', 'TUR', 2, aralik(21, 26))], disk: sonuc });
    expect(r.map((x: any) => [x.anahtar, x.durum, x.apiId, x.guven, x.ad])).toEqual([['TUR|1', 'dogrulandi', 1001, 'yuksek', 'Sentlig Bir'], ['TUR|2', 'dogrulandi', 1002, 'yuksek', 'Sentlig Iki']]);
  });
  it('belirsiz: iki aday lig aynı kulüpleri içeriyorsa YAZILMAZ (fark-yetersiz)', async () => {
    const { m, sonuc } = await disk((d) => {
      d.ligKaydi({ response: [meta(1001, 'Sentlig Bir', 'League', 'Turkey'), meta(1003, 'Sentlig Yedek', 'League', 'Turkey')] });
      d.takimListesi(liste(1001, 2025, ...aralik(1, 10)));
      d.takimListesi(liste(1003, 2025, ...aralik(1, 10)));
    });
    const [r] = m.ligKimligiKur({ oyunLigleri: [oyunLigi('TUR|1', 'TUR', 1, aralik(1, 6))], disk: sonuc });
    expect(r).toMatchObject({ durum: 'belirsiz', neden: 'fark-yetersiz', guven: 'dusuk' });
  });
  it('yanlış ülke ve yanlış tür aday olamaz', async () => {
    const { m, sonuc } = await disk((d) => {
      d.ligKaydi({ response: [meta(2001, 'Baska Ulke Ligi', 'League', 'Germany'), meta(206, 'Sentkupa', 'Cup', 'Turkey')] });
      d.takimListesi(liste(2001, 2025, ...aralik(1, 10)));
      d.takimListesi(liste(206, 2025, ...aralik(1, 10)));
    });
    const [r] = m.ligKimligiKur({ oyunLigleri: [oyunLigi('TUR|1', 'TUR', 1, aralik(1, 6))], disk: sonuc });
    expect(r).toMatchObject({ durum: 'belirsiz', neden: 'aday-yok', apiId: null });
  });
  it('yanlış kademe: iki oyun kademesi aynı API ligine düşerse ikisi de yazılmaz', async () => {
    const { m, sonuc } = await disk((d) => {
      d.ligKaydi({ response: [meta(1001, 'Sentlig Bir', 'League', 'Turkey')] });
      d.takimListesi(liste(1001, 2025, ...aralik(1, 10)));
    });
    const r = m.ligKimligiKur({ oyunLigleri: [oyunLigi('TUR|1', 'TUR', 1, aralik(1, 6)), oyunLigi('TUR|2', 'TUR', 2, aralik(1, 6))], disk: sonuc });
    for (const x of r) expect(x).toMatchObject({ durum: 'belirsiz', neden: 'ayni-lig-iki-kademe' });
  });
  it('kanıt ince ise yazılmaz: tek güçlü kulüp ya da kapsama düşük; takım listesi küçükse yazılmaz', async () => {
    const { m, sonuc } = await disk((d) => {
      d.ligKaydi({ response: [meta(1001, 'Sentlig Bir', 'League', 'Turkey'), meta(1005, 'Sentlig Kucuk', 'League', 'Turkey')] });
      d.takimListesi(liste(1001, 2025, ...aralik(1, 10)));
      d.takimListesi(liste(1005, 2025, ...aralik(41, 44)));
    });
    const r = m.ligKimligiKur({ oyunLigleri: [
      oyunLigi('TUR|1', 'TUR', 1, [1]), // tek kulüp
      { anahtar: 'TUR|2', kod: 'TUR', kademe: 2, kulupler: [...aralik(1, 2).map((id) => ({ apiTakimId: id, guclu: true })), ...aralik(50, 59).map(() => ({ apiTakimId: null, guclu: false }))] }, // kapsama 2/12
      oyunLigi('TUR|3', 'TUR', 3, aralik(41, 44)), // 4 takımlı lig: enAzTakim 8
    ], disk: sonuc });
    expect(r.map((x: any) => [x.anahtar, x.durum, x.neden])).toEqual([['TUR|1', 'belirsiz', 'yetersiz-kulup'], ['TUR|2', 'belirsiz', 'kapsama-dusuk'], ['TUR|3', 'belirsiz', 'takim-sayisi-az']]);
  });
  it('bütün nedenler kapalı kümededir ve ülke bilinmiyorsa kayıt ülke-bilinmiyor üretir', async () => {
    const { m, sonuc } = await disk(() => undefined);
    const [r] = m.ligKimligiKur({ oyunLigleri: [oyunLigi('ZZZ|1', 'ZZZ', 1, aralik(1, 4))], disk: sonuc });
    expect(r.neden).toBe('ulke-bilinmiyor');
    expect(m.LIG_NEDENLERI).toContain(r.neden);
  });
});

// V83C: kupa kapsaması yalnız TAM kapsamlı (kimlik/takım bazlı) satırlarla ölçülür; bu sentetik satırlar tam kapsamlıdır (eskiden her satır paydaya giriyordu).
const TAM = { tamKapsam: true };
describe('ulusal kupa ve süper kupa kimliği', () => {
  const kur = (ek: (d: any) => void = () => undefined) => disk((d) => {
    d.ligKaydi({ response: [
      meta(1001, 'Sentlig Bir', 'League', 'Turkey'),
      meta(206, 'Sentulusal Kupa', 'Cup', 'Turkey', [{ year: 2025, start: '2025-08-20', end: '2026-05-25' }]),
      meta(551, 'Sentsuper Kupa', 'Cup', 'Turkey', [{ year: 2025, start: '2025-08-03', end: '2025-08-03' }]),
    ] });
    for (const t of aralik(1, 6)) d.oyuncuKaydi(satir(1001, 'Sentlig Bir', 2025, t, 30), TAM);
    for (const t of aralik(1, 6)) d.oyuncuKaydi(satir(206, 'Sentulusal Kupa', 2025, t, 3), TAM);
    for (const t of [1, 2]) d.oyuncuKaydi(satir(551, 'Sentsuper Kupa', 2025, t, 1), TAM);
    ek(d);
  });
  const ulke = { kod: 'TUR', takimlar: new Set(aralik(1, 6)) };

  it('doğru ayrım: uzun süreli ve geniş katılımlı → ulusal kupa (0|TUR); tek günlük, 2 katılımcı → süper kupa (1|TUR); ad kullanılmaz', async () => {
    const { m, sonuc } = await kur();
    const r = m.kupaKimligiKur({ ulkeler: [ulke], disk: sonuc });
    expect(r.map((x: any) => [x.anahtar, x.durum, x.apiId, x.guven])).toEqual([['0|TUR', 'dogrulandi', 206, 'yuksek'], ['1|TUR', 'dogrulandi', 551, 'yuksek']]);
    expect(r.find((x: any) => x.anahtar === '0|TUR').ad).toBe('Sentulusal Kupa'); // ad API kaydından
    expect(r.some((x: any) => String(x.anahtar).startsWith('5|'))).toBe(false); // play-off asla otomatik
  });
  it('adı değiştirilse sonuç değişmez (yapı belirler)', async () => {
    // Aynı kimliklerin adları ters çevrilir (süreler aynı kalır); ilk kayıtta görülen ad korunsa bile karar adla değil yapıyla verilir.
    const { m, sonuc } = await disk((d) => {
      d.ligKaydi({ response: [meta(206, 'Super Gibi Gorunen Ad', 'Cup', 'Turkey', [{ year: 2025, start: '2025-08-20', end: '2026-05-25' }]), meta(551, 'Ulusal Gibi Gorunen Ad', 'Cup', 'Turkey', [{ year: 2025, start: '2025-08-03', end: '2025-08-03' }])] });
      for (const t of aralik(1, 6)) { d.oyuncuKaydi(satir(1001, 'x', 2025, t, 30), TAM); d.oyuncuKaydi(satir(206, 'Super Gibi Gorunen Ad', 2025, t, 3), TAM); }
      for (const t of [1, 2]) d.oyuncuKaydi(satir(551, 'Ulusal Gibi Gorunen Ad', 2025, t, 1), TAM);
    });
    const r = m.kupaKimligiKur({ ulkeler: [ulke], disk: sonuc });
    expect(r.map((x: any) => [x.anahtar, x.apiId])).toEqual([['0|TUR', 206], ['1|TUR', 551]]);
  });
  it('belirsiz: aynı yapıda iki ulusal kupa adayı → ikisi de yazılmaz (birden-cok-aday)', async () => {
    const { m, sonuc } = await kur((d) => {
      d.ligKaydi({ response: [meta(207, 'Sentikinci Kupa', 'Cup', 'Turkey', [{ year: 2025, start: '2025-09-01', end: '2026-04-30' }])] });
      for (const t of aralik(1, 6)) d.oyuncuKaydi(satir(207, 'Sentikinci Kupa', 2025, t, 2), TAM);
    });
    const r = m.kupaKimligiKur({ ulkeler: [ulke], disk: sonuc });
    expect(r.find((x: any) => x.anahtar === '0|TUR')).toMatchObject({ durum: 'belirsiz', neden: 'birden-cok-aday', apiId: null });
    expect(r.find((x: any) => x.anahtar === '1|TUR')).toMatchObject({ durum: 'dogrulandi', apiId: 551 });
  });
  it('yanlış ülke: başka ülkenin kupası aday olmaz; tür Lig ise aday olmaz', async () => {
    const { m, sonuc } = await disk((d) => {
      d.ligKaydi({ response: [meta(300, 'Baska Ulke Kupa', 'Cup', 'Germany'), meta(1001, 'Sentlig Bir', 'League', 'Turkey')] });
      for (const t of aralik(1, 6)) { d.oyuncuKaydi(satir(300, 'Baska Ulke Kupa', 2025, t), TAM); d.oyuncuKaydi(satir(1001, 'Sentlig Bir', 2025, t), TAM); }
    });
    const r = m.kupaKimligiKur({ ulkeler: [ulke], disk: sonuc });
    // Ülkenin yarışma listesi var ama kısa (süper kupa) yarışma yok → süper kupa için V83C nedeni; ulusal kupa için katılım kanıtı yok.
    expect(r.map((x: any) => [x.anahtar, x.durum, x.apiId, x.neden])).toEqual([['0|TUR', 'belirsiz', null, 'katilim-kaniti-yok'], ['1|TUR', 'belirsiz', null, 'kisa-yarisma-yok']]);
  });
  it('katılım kanıtı yoksa (yalnız lig-bazlı indirme) yazılmaz ve neden kodlanır; süre bilgisi yoksa sure-diskte-yok', async () => {
    const a = await disk(() => undefined);
    const m = a.m;
    for (const x of m.kupaKimligiKur({ ulkeler: [ulke], disk: a.sonuc })) expect(x).toMatchObject({ durum: 'belirsiz', neden: 'katilim-kaniti-yok' });
    const b = await disk((d) => {
      d.ligKaydi({ response: [meta(206, 'Sentulusal Kupa', 'Cup', 'Turkey', [])] });
      for (const t of aralik(1, 6)) d.oyuncuKaydi(satir(206, 'Sentulusal Kupa', 2025, t), TAM);
    });
    for (const x of m.kupaKimligiKur({ ulkeler: [ulke], disk: b.sonuc })) expect(m.KUPA_NEDENLERI).toContain(x.neden);
    expect(m.kupaKimligiKur({ ulkeler: [ulke], disk: b.sonuc })[0].neden).toBe('sure-diskte-yok');
  });
  it('süper kupa katılımcısı eşiği aşarsa çelişki', async () => {
    const { m, sonuc } = await disk((d) => {
      d.ligKaydi({ response: [meta(551, 'Sentsuper Kupa', 'Cup', 'Turkey', [{ year: 2025, start: '2025-08-03', end: '2025-08-03' }])] });
      for (const t of aralik(1, 6)) d.oyuncuKaydi(satir(551, 'Sentsuper Kupa', 2025, t), TAM);
    });
    expect(m.kupaKimligiKur({ ulkeler: [ulke], disk: sonuc }).find((x: any) => x.anahtar === '1|TUR')).toMatchObject({ durum: 'belirsiz', neden: 'katilimci-celiski' });
  });
});

describe('kimlik modülleri', () => {
  it('ağ koduna ve dosya okumaya bağlı değildir (saf)', () => {
    for (const ad of ['isim-kimlik', 'isim-kulup']) {
      const kaynak = readFileSync(new URL(`../../scripts/apifootball/${ad}.mjs`, import.meta.url), 'utf8');
      expect(kaynak, ad).not.toMatch(/fetch\(|readFileSync|node:fs|node:http|istemci/);
    }
  });
});
