/**
 * Katman ↔ oyun motoru uyumu (V82E). `katmanMotorUyumu` (saf JS) motorun `parseLocalLayer` kararıyla (atar / atmaz) BİREBİR aynı olmalıdır; motor
 * katmanı tek bir sınır ihlalinde bütünüyle reddeder ve oyun bunu sessizce yok sayar (gerçek tanıda 16 oyuncu-sezon yüzünden iki katman da oyunda yoktu).
 * Hepsi sentetik; gerçek ad/veri yok.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { parseLocalLayer } from '../../src/engine/datapack/localCalibration';
import { gecici, yukle } from './araclar';
import { sentetikKur } from './sentetikHam';

/* eslint-disable @typescript-eslint/no-explicit-any */
const BASLANGIC = 2026;
let I: any;

beforeAll(async () => {
  I = await yukle('iceaktar');
});

const h = (n: number) => `h${n.toString(16).padStart(16, '0')}`;
const aday = { finishing: { uygulanir: true, deger: 100 } };
const temel = (ek: Record<string, unknown> = {}, oyuncu: Record<string, unknown> = {}): any => ({
  surum: 1, tur: 'kalibrasyon-katmani', kimlikKipi: 'sha256-16', kip: 'temmuz-2026', baslangicYili: BASLANGIC,
  oyuncular: { [h(1)]: { ozellikler: aday, sure: [2025, 3000, 38, 6700], ...oyuncu } }, ...ek,
});
const guncelTemel = (ek: Record<string, unknown> = {}, oyuncu: Record<string, unknown> = {}): any => temel({ kip: 'guncel-2026-27', ...ek }, oyuncu);

function motorAtar(katman: unknown): boolean {
  try { parseLocalLayer(katman, BASLANGIC); return false; } catch { return true; }
}
function jsAtar(katman: unknown): boolean {
  return !I.katmanMotorUyumu(katman, BASLANGIC).kabul;
}

describe('katmanMotorUyumu: motorun parseLocalLayer kararıyla çapraz doğrulama', () => {
  const vakalar: [string, unknown][] = [
    ['geçerli taban', temel()],
    ['geçerli taban (güncel kip, kadro {})', guncelTemel({ kadro: {} })],
    ['nesne değil: null', null], ['nesne değil: dizi', []], ['nesne değil: metin', 'x'], ['nesne değil: sayı', 5],
    ['sürüm 2', temel({ surum: 2 })], ['sürüm yok', temel({ surum: undefined })],
    ['tür yanlış', temel({ tur: 'baska' })], ['tür yok (geçerli)', temel({ tur: undefined })],
    ['kimlik kipi yanlış', temel({ kimlikKipi: 'sha1' })], ['kimlik kipi yok (geçerli)', temel({ kimlikKipi: undefined })],
    ['başlangıç yılı farklı', temel({ baslangicYili: 2025 })], ['başlangıç yılı yok (geçerli)', temel({ baslangicYili: undefined })],
    ['kip yanlış', temel({ kip: 'x' })], ['kip null (varsayılan temmuz: geçerli)', temel({ kip: null })], ['kip yok (geçerli)', temel({ kip: undefined })],
    ['oyuncular dizi', temel({ oyuncular: [] })], ['oyuncular null', temel({ oyuncular: null })], ['oyuncular metin', temel({ oyuncular: 'x' })], ['oyuncular yok (geçerli)', temel({ oyuncular: undefined })],
    ['sure yok (geçerli)', temel({}, { sure: undefined })],
    ['sure null', temel({}, { sure: null })], ['sure metin', temel({}, { sure: 'x' })], ['sure nesne', temel({}, { sure: {} })], ['sure boş dizi', temel({}, { sure: [] })],
    ['sure 3 elemanlı', temel({}, { sure: [2025, 1, 1] })], ['sure 3 sezon (geçerli)', temel({}, { sure: [2025, 1, 1, 1, 2024, 1, 1, 1, 2023, 1, 1, 1] })],
    ['sure 4 sezon', temel({}, { sure: [2025, 1, 1, 1, 2024, 1, 1, 1, 2023, 1, 1, 1, 2022, 1, 1, 1] })],
    ['dakika 6000 (geçerli)', temel({}, { sure: [2025, 6000, 38, 6700] })], ['dakika 6001', temel({}, { sure: [2025, 6001, 38, 6700] })],
    ['dakika −1 (geçerli)', temel({}, { sure: [2025, -1, -1, -1] })], ['dakika −2', temel({}, { sure: [2025, -2, 10, 6700] })], ['dakika 0 (geçerli)', temel({}, { sure: [2025, 0, 0, -1] })],
    ['maç 100 (geçerli)', temel({}, { sure: [2025, 3000, 100, 6700] })], ['maç 101', temel({}, { sure: [2025, 3000, 101, 6700] })], ['maç −2', temel({}, { sure: [2025, 3000, -2, 6700] })],
    ['reyting 999', temel({}, { sure: [2025, 3000, 30, 999] })], ['reyting 1000 (geçerli)', temel({}, { sure: [2025, 3000, 30, 1000] })], ['reyting 10000 (geçerli)', temel({}, { sure: [2025, 3000, 30, 10000] })],
    ['reyting 10001', temel({}, { sure: [2025, 3000, 30, 10001] })], ['reyting 0', temel({}, { sure: [2025, 3000, 30, 0] })], ['reyting −1 (geçerli)', temel({}, { sure: [2025, 3000, 30, -1] })], ['reyting −2', temel({}, { sure: [2025, 3000, 30, -2] })],
    ['sezon = başlangıç yılı', temel({}, { sure: [2026, 3000, 30, 6700] })], ['sezon > başlangıç yılı', temel({}, { sure: [2027, 3000, 30, 6700] })],
    ['en eski sezon (başlangıç−10, geçerli)', temel({}, { sure: [2016, 3000, 30, 6700] })], ['başlangıç−11', temel({}, { sure: [2015, 3000, 30, 6700] })],
    ['sezonlar eşit', temel({}, { sure: [2025, 1, 1, 1, 2025, 1, 1, 1] })], ['sezonlar artan', temel({}, { sure: [2024, 1, 1, 1, 2025, 1, 1, 1] })],
    ['kesirli sayı', temel({}, { sure: [2025, 3000.5, 30, 6700] })], ['metin sayı', temel({}, { sure: ['2025', 3000, 30, 6700] })], ['null değer', temel({}, { sure: [2025, null, 30, 6700] })],
    ['sınır dışı sure ama özellik adayı yok (motor yine okur)', temel({}, { ozellikler: {}, sure: [2025, 7740, 86, 6700] })],
    ['sınır dışı sure, kayıt anahtarı bozuk (motor atlar)', { ...temel(), oyuncular: { 'x-bozuk': { ozellikler: aday, sure: [2025, 7740, 86, 6700] } } }],
    ['sınır dışı sure, ozellikler nesne değil (motor atlar)', temel({}, { ozellikler: 5, sure: [2025, 7740, 86, 6700] })],
    ['oyuncu kaydı nesne değil (motor atlar)', { ...temel(), oyuncular: { [h(2)]: 'x' } }],
    ['kadro dizi (güncel)', guncelTemel({ kadro: [] })], ['kadro null (güncel)', guncelTemel({ kadro: null })], ['kadro geçerli (güncel)', guncelTemel({ kadro: { [h(1)]: { kulup: null } } })],
    ['kadro dizi ama temmuz (motor okumaz: geçerli)', temel({ kadro: [] })],
    ['tarihliIslemler metin', temel({ tarihliIslemler: 'x' })], ['tarihliIslemler nesne', temel({ tarihliIslemler: {} })], ['tarihliIslemler null (geçerli)', temel({ tarihliIslemler: null })],
    ['tarihliIslemler çöp kayıtlı dizi (kayıt atlanır: geçerli)', temel({ tarihliIslemler: [1, 'x', {}, null] })], ['tarihliIslemler metin ama güncel kip (motor yine ayrıştırır)', guncelTemel({ tarihliIslemler: 'x' })],
    ['kulupAyari dizi', temel({ kulupAyari: [] })], ['kulupAyari metin', temel({ kulupAyari: 'x' })], ['kulupAyari null (geçerli)', temel({ kulupAyari: null })],
    ['kulupAyari sürüm 2', temel({ kulupAyari: { surum: 2, oyuncular: {} } })], ['kulupAyari sürüm yok', temel({ kulupAyari: { oyuncular: {} } })], ['kulupAyari tür yanlış', temel({ kulupAyari: { surum: 1, tur: 'x', oyuncular: {} } })],
    ['kulupAyari başlangıç yılı farklı', temel({ kulupAyari: { surum: 1, baslangicYili: 2020, oyuncular: {} } })], ['kulupAyari geçerli', temel({ kulupAyari: { surum: 1, tur: 'kulup-ayari', baslangicYili: BASLANGIC, oyuncular: { [h(1)]: { artis: { finishing: 3 } } } } })],
    ['kulupAyari oyuncular nesne değil (motor null sayar: geçerli)', temel({ kulupAyari: { surum: 1, oyuncular: 5 } })],
  ];

  it.each(vakalar)('%s', (_ad, katman) => {
    expect(jsAtar(katman), 'JS doğrulayıcı kararı motorunkiyle aynı olmalı').toBe(motorAtar(katman));
  });

  it('çok oyuncu (üst sınır 200 000): ikisi de reddeder, sınırda ikisi de kabul eder', () => {
    const cok: Record<string, unknown> = {};
    for (let i = 0; i < 200_001; i++) cok[h(i + 1)] = { ozellikler: {} };
    expect(motorAtar(temel({ oyuncular: cok }))).toBe(true);
    expect(jsAtar(temel({ oyuncular: cok }))).toBe(true);
    delete cok[h(200_001)];
    expect(motorAtar(temel({ oyuncular: cok }))).toBe(false);
    expect(jsAtar(temel({ oyuncular: cok }))).toBe(false);
  }, 60_000);

  it('ihlal ayrıntısı: oyuncu h… özeti, alan, neden ve sezon; bütün sezon ihlalleri listelenir; ad yok', () => {
    const k = temel({}, { sure: [2025, 7740, 86, 6700, 2024, 3000, 30, 6700, 2023, 6500, 20, 500] });
    const u = I.katmanMotorUyumu(k, BASLANGIC);
    expect(u.kabul).toBe(false);
    expect(u.oyuncuSayisi).toBe(1);
    expect(u.ihlaller.map((x: any) => [x.oyuncu, x.alan, x.sezon])).toEqual([[h(1), 'sure.dakika', 2025], [h(1), 'sure.dakika', 2023], [h(1), 'sure.reyting', 2023]]);
    expect(u.sezonSayisi).toBe(3);
    expect(I.motorUyumuMetni(u)).toMatch(/REDDEDER/);
    expect(I.motorUyumuMetni(I.katmanMotorUyumu(temel(), BASLANGIC))).toMatch(/kabul eder/);
  });
});

describe('oynamaKanitiAyrinti: motor sınırını aşan sezon bilinmiyor (−1) yazılır', () => {
  const satir = (sezon: number, tur: string, min: number, mac: number, puan: number | null, ek: Record<string, unknown> = {}) => ({ sezon, tur, min, mac, puan, kullanildi: true, ...ek });

  it('7.740 dk / 86 maç (dakika sınırı aşılır, maç aşılmaz): sezon [yıl, −1, −1, −1]; kırpma ve uydurma yok; ham değerler sinirDisi listesinde', () => {
    const r = I.oynamaKanitiAyrinti([satir(2025, 'lig', 4000, 50, 7.0), satir(2025, 'kupa', 3740, 36, 7.0), satir(2024, 'lig', 2000, 25, 6.8)], BASLANGIC);
    expect(r.sure).toEqual([2025, -1, -1, -1, 2024, 2000, 25, 6800]);
    expect(r.sinirDisi).toEqual([{ sezon: 2025, dakika: 7740, mac: 86, reyting: 7000, neden: ['dakika'] }]);
    expect(I.oynamaKaniti([satir(2025, 'lig', 7740, 86, 7.0)], BASLANGIC)).toEqual([2025, -1, -1, -1]);
  });

  it('sınır değerleri: 6000 dk ve 100 maç aynen yazılır; 6001 dk ve 101 maç sınır dışıdır; yalnız maç aşıyorsa da sezon −1', () => {
    expect(I.oynamaKaniti([satir(2025, 'lig', 6000, 100, 6.5)], BASLANGIC)).toEqual([2025, 6000, 100, 6500]);
    expect(I.oynamaKaniti([satir(2025, 'lig', 6001, 60, 6.5)], BASLANGIC)).toEqual([2025, -1, -1, -1]);
    const m = I.oynamaKanitiAyrinti([satir(2025, 'lig', 5000, 101, 6.5)], BASLANGIC);
    expect(m.sure).toEqual([2025, -1, -1, -1]);
    expect(m.sinirDisi[0].neden).toEqual(['mac']);
  });

  it('reyting 1000..10000 dışı sezonu da bilinmiyor yapar (10,5 puan); reytingsiz sezon yalnız reytingi −1 olarak kalır', () => {
    expect(I.oynamaKaniti([satir(2025, 'lig', 1500, 20, 10.5)], BASLANGIC)).toEqual([2025, -1, -1, -1]);
    expect(I.oynamaKaniti([satir(2025, 'lig', 1500, 20, null)], BASLANGIC)).toEqual([2025, 1500, 20, -1]);
  });

  it('başlangıçtan 10 yıldan eski sezon dörtlüye girmez (motor reddederdi) ve sayılır; en eski kabul edilen sezon girer', () => {
    const r = I.oynamaKanitiAyrinti([satir(2025, 'lig', 900, 10, 6.5), satir(2016, 'lig', 900, 10, 6.5), satir(2015, 'lig', 900, 10, 6.5), satir(2010, 'lig', 900, 10, 6.5)], BASLANGIC);
    expect(r.sure).toEqual([2025, 900, 10, 6500, 2016, 900, 10, 6500]);
    expect(r.eskiSezon).toBe(2);
    const yalnizEski = I.oynamaKanitiAyrinti([satir(2012, 'lig', 900, 10, 6.5)], BASLANGIC);
    expect(yalnizEski.sure).toBeNull();
    expect(yalnizEski.eskiSezon).toBe(1);
  });

  it('üretilen her dörtlü motor doğrulayıcıdan geçer (sınır dışı + eski sezon + normal sezon karışık)', () => {
    const sure = I.oynamaKaniti([satir(2025, 'lig', 9000, 120, 11), satir(2024, 'lig', 1000, 12, 6.6), satir(2020, 'lig', 1000, 12, 6.6), satir(2009, 'lig', 1000, 12, 6.6)], BASLANGIC);
    expect(parseLocalLayer(temel({}, { sure }), BASLANGIC).counts.sure).toBe(1);
    expect(sure.slice(0, 4)).toEqual([2025, -1, -1, -1]);
  });
});

describe('sentetik sınır dışı sezonlu reyting sonucu → iceaktar katmanı → motor KABUL eder', () => {
  const kk = (id: string) => `h${createHash('sha256').update(id).digest('hex').slice(0, 16)}`;
  const sonucSatiri = (id: string, istatistik: unknown[], aday = true) => ({
    oyunKimlik: id, kategori: 'normal', apiGuncelTakim: null,
    reyting: { durum: 'tamam', adaylar: aday ? { finishing: { deger: 120, onceki: 100, koken: 'olculen', uygulanir: true } } : {}, ca: null, grup: 'F', dakika: 3000, sezonlar: [2025], eskiVeri: false },
    istatistik,
  });
  const st = (sezon: number, tur: string, min: number, mac: number, puan: number | null) => ({ sezon, tur, min, mac, puan, kullanildi: true });

  it('katmanUret: sınır dışı sezon −1; özette oyuncu/sezon sayısı; motor parseLocalLayer atmaz ve o sezonu −1 taşır', () => {
    const sonuc = [
      sonucSatiri('t:a:1', [st(2025, 'lig', 4300, 50, 7.0), st(2025, 'kupa', 3440, 36, 7.0), st(2024, 'lig', 2100, 26, 6.9)]), // 7.740 dk / 86 maç
      sonucSatiri('t:a:2', [st(2025, 'lig', 2500, 30, 6.6), st(2018, 'lig', 1800, 22, 6.4), st(2013, 'lig', 1800, 22, 6.4)]), // normal + eski sezon
      sonucSatiri('t:a:3', [st(2025, 'lig', 6500, 70, 6.6)], false), // aday yok: katmana girmez, sayılmaz
    ];
    const katman = I.katmanUret({ sonuc, baslangicYili: BASLANGIC, baslangicGunu: '2026-07-01', tarih: '2026-12-21T00:00:00.000Z' });
    expect(katman.oyuncular[kk('t:a:1')].sure).toEqual([2025, -1, -1, -1, 2024, 2100, 26, 6900]);
    expect(katman.oyuncular[kk('t:a:2')].sure).toEqual([2025, 2500, 30, 6600, 2018, 1800, 22, 6400]);
    expect(katman.oyuncular[kk('t:a:3')]).toBeUndefined();
    expect(katman.ozet.sureSinirDisi).toEqual({ oyuncu: 1, sezon: 1 });
    expect(katman.ozet.sureEskiSezon).toBe(1);
    expect(I.katmanDogrula(katman, null).ok).toBe(true);
    expect(I.katmanMotorUyumu(katman, BASLANGIC).kabul).toBe(true);
    const cal = parseLocalLayer(JSON.parse(JSON.stringify(katman)), BASLANGIC); // motor atmaz
    expect(cal.sure?.get(kk('t:a:1'))).toEqual([2025, -1, -1, -1, 2024, 2100, 26, 6900]);
    expect(cal.counts.players).toBe(2);
  });

  it('eski davranış (kırpmasız) katman motorca reddedilirdi: aynı veriyi sınırsız yazan katman JS ve motor tarafından birlikte reddedilir', () => {
    const eski = temel({}, { sure: [2025, 7740, 86, 7000] });
    expect(motorAtar(eski)).toBe(true);
    expect(jsAtar(eski)).toBe(true);
  });
});

describe('iceAktar: uçtan uca sentetik veri; katman yazılır, motor uyumu raporlanır', () => {
  it('iki katman da motorca kabul edilir; sonuç motorUyumu / ozet.sureSinirDisi taşır', async () => {
    const klasor = gecici();
    const yerel = gecici();
    const env = { API_FOOTBALL_DIR: klasor, API_FOOTBALL_YEREL: yerel };
    await sentetikKur(klasor, { ekSezon2026: true });
    const { eslestir } = await yukle('eslestir');
    eslestir({ env });
    const r = I.iceAktar({ env, simdi: () => Date.UTC(2026, 11, 21, 12), enAz: 5 });
    expect(r.motorUyumu.kabul).toBe(true);
    expect(r.motorUyumuGuncel.kabul).toBe(true);
    expect(r.ozet.sureSinirDisi).toEqual({ oyuncu: 0, sezon: 0 });
    for (const ad of ['kalibrasyon-katmani.json', 'kalibrasyon-katmani-guncel.json']) {
      const katman = JSON.parse(readFileSync(join(yerel, ad), 'utf8'));
      expect(() => parseLocalLayer(katman, katman.baslangicYili)).not.toThrow();
    }
  }, 120000);
});
