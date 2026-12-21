/**
 * Hoca kök nedeni (V8.1): API'de işsiz kalmış eski hocanın kariyer satırında bitiş (`end`) çoğu kez hiç yazılmaz; eski kural yalnız AYNI kişinin sonraki işine
 * bakıyordu, aynı takıma sonradan başlayan BAŞKA hocayı dikkate almıyordu → her takımda "eski hoca + güncel hoca" iki aday → hepsi `hoca-belirsiz`.
 * SENTETİK; bütün adlar uydurmadır. Gerçek veride teyit EDİLMEDİ (gerçek `coachs` ham verisi bulutta yok); tanı CSV'si teyit içindir.
 */
import { describe, expect, it } from 'vitest';
import { yukle } from './araclar';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PAKET = { y: 2026, mo: 7, d: 1 };
const k = (takim: number, start: string | null, end: string | null) => ({ team: { id: takim, name: 'x' }, start, end });
const h = (id: number, ad: string, kariyer: any[], ek: any = {}) => ({ id, name: `${ad[0]}. Sentsoyad${id}`, firstname: ad, lastname: `Sentsoyad${id}`, career: kariyer, ...ek });
const yanit = (...r: any[]) => [{ response: r }];

describe('hoca kök nedeni: eski hocanın bitişsiz satırı', () => {
  const eskiVeYeni = () => yanit(
    h(1, 'Birinciad', [k(11, '2012-07', '2016-05')]), // bitişi yazılı eski hoca
    h(2, 'Ikinciad', [k(11, '2019-01', null)]), // işsiz kalmış, bitişi hiç yazılmamış (açık uç)
    h(3, 'Guncelad', [k(11, '2023-06', null)]), // güncel hoca
  );
  it('KIRMIZI (eski kural): iki aday görünür → hoca-belirsiz; YEŞİL (yeni kural): sonradan başlayan hoca eskinin satırını kapatır → tek aday', async () => {
    const m = await yukle('isim-paketi');
    const t = m.hocaTani(eskiVeYeni(), 11, PAKET);
    expect(t.eskiAday).toBe(2); // eski kural: kök neden yeniden üretildi
    expect(t.yeniAday).toBe(1);
    expect(t.sinif).toBe('acik-uc-cozuldu');
    expect(t.karar).toMatchObject({ ad: 'Guncelad' });
    expect(m.hocaSec(eskiVeYeni(), 11, PAKET)).toMatchObject({ ad: 'Guncelad' });
  });
  it('tanı satırları: her kariyer satırı için başlangıç, bitiş, etkin bitiş, takım kapanışı ve eski/yeni görevde bilgisi', async () => {
    const m = await yukle('isim-paketi');
    const t = m.hocaTani(eskiVeYeni(), 11, PAKET);
    const ikinci = t.satirlar.find((x: any) => x.hocaId === '2');
    expect(ikinci).toMatchObject({ baslangic: '2019-01', bitis: '', takimKapanisi: '2023-06', etkinBitis: '2023-06', gorevde: 'hayir', eskiGorevde: 'evet' });
    const guncel = t.satirlar.find((x: any) => x.hocaId === '3');
    expect(guncel).toMatchObject({ takimKapanisi: '', gorevde: 'evet', eskiGorevde: 'evet' });
    const birinci = t.satirlar.find((x: any) => x.hocaId === '1');
    expect(birinci).toMatchObject({ gorevde: 'hayir', eskiGorevde: 'hayir' });
  });
  it('daha geç başlayan hoca paket gününden SONRA başlıyorsa eskinin satırı kapanmaz (o gün hâlâ görevde)', async () => {
    const m = await yukle('isim-paketi');
    const r = m.hocaSec(yanit(h(2, 'Ikinciad', [k(11, '2019-01', null)]), h(3, 'Gelecekad', [k(11, '2026-09', null)])), 11, PAKET);
    expect(r).toMatchObject({ ad: 'Ikinciad' });
  });
  it('daha geç başlayan hoca paket gününden ÖNCE bitmişse de eskinin açık satırı onun başlangıcında kapanır → o gün görevde kimse yok (tahmin yok)', async () => {
    const m = await yukle('isim-paketi');
    const r = m.hocaSec(yanit(h(2, 'Ikinciad', [k(11, '2019-01', null)]), h(3, 'Araad', [k(11, '2024-01', '2025-06')])), 11, PAKET);
    expect(r).toEqual({ neden: 'o-tarihte-gorevde-degil', ayrinti: 'once-bitti' });
  });
  it('gerçek çakışma ve eşit başlangıç günü hâlâ hoca-belirsiz; sınıf gercek-cakisma', async () => {
    const m = await yukle('isim-paketi');
    const cakisma = yanit(h(1, 'Ikiad', [k(11, '2025-01', '2027-06')]), h(2, 'Ikibad', [k(11, '2025-03', '2027-01-01')]));
    expect(m.hocaSec(cakisma, 11, PAKET)).toEqual({ neden: 'hoca-belirsiz' });
    expect(m.hocaTani(cakisma, 11, PAKET).sinif).toBe('gercek-cakisma');
    const ayniGun = yanit(h(1, 'Ikiad', [k(11, '2025-03-05', null)]), h(2, 'Ikibad', [k(11, '2025-03-05', null)]));
    expect(m.hocaSec(ayniGun, 11, PAKET)).toEqual({ neden: 'hoca-belirsiz' });
  });
  it('hiç aday yok: kayıt yok → hoca-indirilmedi; yalnız eski görev → o-tarihte-gorevde-degil; satırlar yine tanıda görünür', async () => {
    const m = await yukle('isim-paketi');
    expect(m.hocaSec([], 11, PAKET)).toEqual({ neden: 'hoca-indirilmedi' });
    expect(m.hocaTani([], 11, PAKET)).toMatchObject({ sinif: 'hoca-indirilmedi', satirlar: [] });
    const t = m.hocaTani(yanit(h(1, 'Eskiad', [k(11, '2012-07', '2016-05')])), 11, PAKET);
    expect(t.karar).toEqual({ neden: 'o-tarihte-gorevde-degil', ayrinti: 'once-bitti' });
    expect(t.satirlar).toHaveLength(1);
  });
});

describe('hoca kimlikleri: aynı kişinin birden çok kaydı', () => {
  const dogum = { birth: { date: '1970-05-04' } };
  it('farklı kimlikli ama ad + soyad + doğum günü AYNI kayıtlar tek kişi sayılır → tek aday', async () => {
    const m = await yukle('isim-paketi');
    const a = { id: 1, name: 'A. Cd', firstname: 'Abcd', lastname: 'Cdef', career: [k(11, '2024-01', null)], ...dogum };
    const b = { id: 2, name: 'A. Cd', firstname: 'Abcd', lastname: 'Cdef', career: [k(11, '2024-01', null)], ...dogum };
    expect(m.hocaSec(yanit(a, b), 11, PAKET)).toMatchObject({ ad: 'Abcd', soyad: 'Cdef' });
  });
  it('doğum günü yoksa ad benzerliğiyle BİRLEŞTİRİLMEZ (iki aday → belirsiz); farklı doğum günü de birleşmez', async () => {
    const m = await yukle('isim-paketi');
    const a = { id: 1, name: 'A. Cd', firstname: 'Abcd', lastname: 'Cdef', career: [k(11, '2024-01', null)] };
    const b = { id: 2, name: 'A. Cd', firstname: 'Abcd', lastname: 'Cdef', career: [k(11, '2024-01', null)] };
    expect(m.hocaSec(yanit(a, b), 11, PAKET)).toEqual({ neden: 'hoca-belirsiz' });
    expect(m.hocaSec(yanit({ ...a, birth: { date: '1970-05-04' } }, { ...b, birth: { date: '1971-05-04' } }), 11, PAKET)).toEqual({ neden: 'hoca-belirsiz' });
  });
  it('aynı yanıt iki kez okunsa (aynı kimlik, iki dosya) çift aday doğmaz', async () => {
    const m = await yukle('isim-paketi');
    const c = h(1, 'Tekrarad', [k(11, '2024-01', null)]);
    expect(m.hocaSec([{ response: [c] }, { response: [c] }], 11, PAKET)).toMatchObject({ ad: 'Tekrarad' });
  });
});

describe('hoca adı: bilinen ad + resmi tam ad (`tam`)', () => {
  it('hoca kaydında tam ad yalnız bilinen addan farklıysa yazılır', async () => {
    const m = await yukle('isim-paketi');
    const c = { id: 1, name: 'Ab Cdef', firstname: 'Abel Gomes', lastname: 'Cdef Hijk', career: [k(11, '2024-01', null)] };
    expect(m.hocaSec(yanit(c), 11, PAKET)).toEqual({ ad: 'Ab', soyad: 'Cdef', tam: 'Abel Gomes Cdef Hijk' });
    const ayni = { id: 2, name: 'Abel Cdef', firstname: 'Abel', lastname: 'Cdef', career: [k(11, '2024-01', null)] };
    expect(m.hocaSec(yanit(ayni), 11, PAKET)).toEqual({ ad: 'Abel', soyad: 'Cdef' });
  });
});
