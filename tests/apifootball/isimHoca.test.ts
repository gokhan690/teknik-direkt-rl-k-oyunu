/**
 * Teknik direktör aktarımı (V8): indirilen hoca kaydının pakete GEÇMEMESİ hatasının sentetik yeniden üretimi. Bütün adlar uydurmadır.
 * Her senaryo, eski mantıkta hocanın yazılamamasına (belirsiz / tarih yok / eşleşmedi) yol açan gerçek bir ham veri biçimidir.
 */
import { describe, expect, it } from 'vitest';
import { yukle } from './araclar';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PAKET = { y: 2026, mo: 7, d: 1 };
const h = (id: number, ad: string, kariyer: any[]) => ({ id, name: `${ad[0]}. Sentsoyad${id}`, firstname: ad, lastname: `Sentsoyad${id}`, career: kariyer });
const k = (takim: number | string, start: string | null, end: string | null) => ({ team: { id: takim, name: 'x' }, start, end });
const yanit = (...r: any[]) => [{ response: r }];

describe('hocaSec: eski mantıkta hocayı düşüren ham veri biçimleri', () => {
  it('A) eski hocanın unutulmuş açık uçlu satırı: sonradan başka takıma geçmiş olan kişi iki işi birden tutamaz → tek aday', async () => {
    const m = await yukle('isim-paketi');
    const r = m.hocaSec(yanit(
      h(1, 'Eskiad', [k(11, '2018-01', null), k(99, '2022-01', null)]), // bitişi yazılmamış ama 2022'de başka takıma geçmiş
      h(2, 'Gerad', [k(11, '2022-01', null)]),
    ), 11, PAKET);
    expect(r).toMatchObject({ ad: 'Gerad' });
  });
  it('B) takım kimliği metin olarak gelirse de eşleşir', async () => {
    const m = await yukle('isim-paketi');
    expect(m.hocaSec(yanit(h(3, 'Metinad', [k('11', '2024-06', null)])), 11, PAKET)).toMatchObject({ ad: 'Metinad' });
  });
  it('C) yalnız yıl yazılı başlangıç (önceki yıl) görevde sayılır', async () => {
    const m = await yukle('isim-paketi');
    expect(m.hocaSec(yanit(h(4, 'Yilad', [k(11, '2024', null)])), 11, PAKET)).toMatchObject({ ad: 'Yilad' });
  });
  it('D) görev paket tarihinden sonra başlıyorsa neden ayrıntılı: sonra-basladi; önce bitmişse once-bitti', async () => {
    const m = await yukle('isim-paketi');
    expect(m.hocaSec(yanit(h(5, 'Gelad', [k(11, '2026-09', null)])), 11, PAKET)).toEqual({ neden: 'o-tarihte-gorevde-degil', ayrinti: 'sonra-basladi' });
    expect(m.hocaSec(yanit(h(6, 'Gitad', [k(11, '2020-01', '2024-05')])), 11, PAKET)).toEqual({ neden: 'o-tarihte-gorevde-degil', ayrinti: 'once-bitti' });
  });
  it('E) kariyerde bu takım hiç yok: tarih sorunu değil, takım kimliği uyuşmazlığı (hoca-kariyerinde-takim-yok)', async () => {
    const m = await yukle('isim-paketi');
    expect(m.hocaSec(yanit(h(7, 'Baskaad', [k(77, '2020-01', null)])), 11, PAKET)).toEqual({ neden: 'hoca-kariyerinde-takim-yok' });
  });
  it('F) iki açık uçlu aday, biri AÇIKÇA daha geç başlıyor (V8.1): eski hocanın bitişsiz satırı yeni başlangıçla kapanır → tek aday (eskiden hoca-belirsiz)', async () => {
    const m = await yukle('isim-paketi');
    expect(m.hocaSec(yanit(h(8, 'Ikiad', [k(11, '2025-01', null)]), h(9, 'Ikibad', [k(11, '2025-02', null)])), 11, PAKET)).toMatchObject({ ad: 'Ikibad' });
  });
  it('F2) aynı başlangıç günü eşitliği belirsiz kalır (tahmin edilmez); yalnız yıl/ay aynıysa da açıkça sonra sayılmaz', async () => {
    const m = await yukle('isim-paketi');
    expect(m.hocaSec(yanit(h(8, 'Ikiad', [k(11, '2025-01-10', null)]), h(9, 'Ikibad', [k(11, '2025-01-10', null)])), 11, PAKET)).toEqual({ neden: 'hoca-belirsiz' });
    expect(m.hocaSec(yanit(h(8, 'Ikiad', [k(11, '2025-01', null)]), h(9, 'Ikibad', [k(11, '2025-01-20', null)])), 11, PAKET)).toEqual({ neden: 'hoca-belirsiz' });
    expect(m.hocaSec(yanit(h(8, 'Ikiad', [k(11, '2024', null)]), h(9, 'Ikibad', [k(11, '2024', null)])), 11, PAKET)).toEqual({ neden: 'hoca-belirsiz' });
  });
  it('F3) gerçek çakışma: sonra başlayan hocanın açık tarihli bitişi paket gününden SONRA ise iki aday da görevde → belirsiz', async () => {
    const m = await yukle('isim-paketi');
    expect(m.hocaSec(yanit(h(8, 'Ikiad', [k(11, '2025-01', null)]), h(9, 'Ikibad', [k(11, '2025-02', '2027-01-01')])), 11, PAKET)).toEqual({ neden: 'hoca-belirsiz' });
    // iki açık bitiş tarihi de çakışıyor
    expect(m.hocaSec(yanit(h(8, 'Ikiad', [k(11, '2025-01', '2027-06')]), h(9, 'Ikibad', [k(11, '2025-02', '2027-01-01')])), 11, PAKET)).toEqual({ neden: 'hoca-belirsiz' });
  });
  it('G) kariyeri boş kayıt: tarih-yok (yazılmaz)', async () => {
    const m = await yukle('isim-paketi');
    expect(m.hocaSec(yanit(h(10, 'Bosad', [])), 11, PAKET)).toEqual({ neden: 'tarih-yok' });
  });
});
