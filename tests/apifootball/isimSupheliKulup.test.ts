/**
 * V8.3 BETA şüpheli kulüp koruması (SENTETİK; gerçek ad yok; SORGU YOK): paket oyuncusu ≥ 15 olan kulüpte eşleşen oran < 0,5 ise kulübün adı, stadyumu ve hocası
 * YAZILMAZ (kurgusal kalır; neden `kulup-eslesmesi-supheli`); oyuncuların bireysel eşleşmeleri etkilenmez; rapor, özet ve konsol satırı bunu gösterir. Eşikler sınır değerleriyle sınanır.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { gecici, yukle } from './araclar';

/* eslint-disable @typescript-eslint/no-explicit-any */
const yaz = (p: string, v: unknown) => { mkdirSync(join(p, '..'), { recursive: true }); writeFileSync(p, typeof v === 'string' ? v : JSON.stringify(v)); };
const yanit = (response: unknown[]) => ({ response, results: response.length, paging: { current: 1, total: 1 } });
const harf = 'bcdfgklmnprstvz';
const unlu = 'aeiou';
/** Benzersiz uydurma soyad. */
const soyad = (n: number) => { let s = ''; let x = n * 7919 + 13; for (let i = 0; i < 3; i++) { s += harf[x % harf.length]! + unlu[Math.floor(x / 7) % unlu.length]!; x = Math.floor(x / 3) + 17 * (i + 1) + n; } return `${s[0]!.toUpperCase()}${s.slice(1)}`; };

interface KulupTanim { ad: string; takim: number; oyuncu: number; eslesen: number }

/** Disk dünyası: her kulüp doğrulanmış (kaynak oto + bağımsız onay), takım kaydı + hoca var; `eslesen` kadar oyuncu esleme.json'da. */
async function dunya(tanimlar: KulupTanim[]) {
  const klasor = gecici(); const isim = gecici();
  const { Depo } = await yukle('depo');
  const depo = new Depo(klasor, () => Date.UTC(2026, 6, 10));
  const kulupler: any[] = []; const kayitlar: [string, any][] = []; const esleme: any[] = []; const teams: any[] = []; let no = 0;
  for (const t of tanimlar) {
    const oyuncular: any[] = []; const apiOyuncu: any[] = [];
    for (let i = 0; i < t.oyuncu; i++) {
      no += 1;
      oyuncular.push({ key: `${t.ad.replace(/\W/g, '')}-${i}`, first: 'Ad', last: soyad(no), line: 'M', nat: 'TUR', born: 1990 + (no % 10), bd: '03-04', no: null, game: null });
      if (i < t.eslesen) {
        const apiId = 100000 + no;
        esleme.push({ oyunKimlik: `${t.ad.replace(/\W/g, '')}-${i}`, apiId, guven: 0.95, gerekce: { ad: 1, dogum: 1, mevki: 1, no: null, uyruk: 1 } });
        apiOyuncu.push({ player: { id: apiId, name: `A. ${soyad(no)}`, firstname: `Gercad${no}`, lastname: `Gercsoy${no}`, birth: { date: `${1990 + (no % 10)}-03-04` }, nationality: 'Turkey' }, statistics: [{ team: { id: t.takim, name: 'x' }, league: { id: 1001, name: 'Lig', country: 'Turkey', season: 2025 }, games: { minutes: 1800, position: 'Midfielder' } }] });
      }
    }
    const anahtar = `TUR|1|${t.ad}`;
    kulupler.push({ key: anahtar, name: t.ad, city: 'Sehir', rep: 5000, players: oyuncular });
    kayitlar.push([anahtar, { anahtar, ulkeKodu: 'TUR', kademe: 1, paketKulup: t.ad, sehir: 'Sehir', apiTakimId: t.takim, apiAd: `Gerckulup ${t.takim}`, ligId: 1001, durum: 'dogrulandi', kaynak: 'oto', kilitli: false, toplam: 0.9, kanit: { ad: 0.9 }, adaylar: [], onaylar: ['sehir'], neden: 'ad' }]);
    teams.push({ team: { id: t.takim, name: `Gerckulup ${t.takim}`, code: null, country: 'Turkey' }, venue: { id: t.takim, name: `Gercstadyum ${t.takim}`, city: 'Sehir' } });
    depo.hamYaz('players', { team: t.takim, season: 2025, page: 1 }, yanit(apiOyuncu));
    depo.hamYaz('coachs', { team: t.takim }, yanit([{ id: 500 + t.takim, name: `H. Hocaad${t.takim}`, firstname: `Hocaad${t.takim}`, lastname: `Hocasoy${t.takim}`, career: [{ team: { id: t.takim, name: 'x' }, start: '2020-07', end: null }] }]));
  }
  depo.hamYaz('teams', { league: 1001, season: 2025 }, yanit(teams));
  yaz(join(klasor, 'oyun-paketi.json'), { format: 'td-oyun-paketi-dok', startYear: 2026, startDay: { year: 2026, month: 7, day: 1 }, nations: [{ code: 'TUR', name: 'Sentetik', wealth: 1, leagues: [{ tier: 1, name: 'Lig', clubs: kulupler }] }] });
  yaz(join(klasor, 'kimlik-tablosu.json'), { surum: 1, kulupler: Object.fromEntries(kayitlar) });
  yaz(join(klasor, 'esleme.json'), { surum: 2, kulupler: [], oyuncular: esleme, eslesmeyenOyun: [], inceleme: [] });
  const env = { API_FOOTBALL_DIR: klasor, API_FOOTBALL_ISIM: isim } as unknown as NodeJS.ProcessEnv;
  return { klasor, isim, env };
}

const KAPSAM: KulupTanim[] = [
  { ad: 'Klub Iyi', takim: 11, oyuncu: 16, eslesen: 12 }, // 0,75: yazılır
  { ad: 'Klub Supheli', takim: 12, oyuncu: 16, eslesen: 5 }, // 0,3125 < 0,5: ENGELLENİR
  { ad: 'Klub Sinir', takim: 13, oyuncu: 16, eslesen: 8 }, // tam 0,5: engellenmez (< 0,5 değil)
  { ad: 'Klub SinirAlti', takim: 14, oyuncu: 15, eslesen: 7 }, // 7/15 = 0,467 < 0,5 ve ≥ 15 oyuncu: ENGELLENİR
  { ad: 'Klub AzOyuncu', takim: 15, oyuncu: 14, eslesen: 0 }, // 14 < 15 oyuncu: oran 0 olsa da korunmaz (veri az)
];

describe('şüpheli kulüp koruması (isim-paketi)', () => {
  it('oran < 0,5 ve paket oyuncusu ≥ 15 olan kulüpte ad, stadyum ve hoca YAZILMAZ; diğerleri aynen yazılır; sınır değerleri', async () => {
    const d = await dunya(KAPSAM);
    const M = await yukle('isim-paketi');
    const r = M.isimPaketiKur({ env: d.env, simdi: () => Date.UTC(2026, 11, 20, 12) });
    const ka = (ad: string) => M.kulupAnahtari('TUR', ad);
    for (const ad of ['Klub Iyi', 'Klub Sinir', 'Klub AzOyuncu']) {
      expect(r.paket.kulupler[ka(ad)], ad).toMatchObject({ ad: expect.stringContaining('Gerckulup'), stadyum: expect.stringContaining('Gercstadyum') });
      expect(r.paket.hocalar[ka(ad)], ad).toBeTruthy();
    }
    for (const ad of ['Klub Supheli', 'Klub SinirAlti']) {
      expect(r.paket.kulupler[ka(ad)], ad).toBeUndefined();
      expect(r.paket.hocalar[ka(ad)], ad).toBeUndefined();
    }
    expect(JSON.stringify(r.paket)).not.toContain('Gercstadyum 12');
    expect(JSON.stringify(r.paket)).not.toContain('Hocaad12');
    expect(r.ozet.kulup.nedenler['kulup-eslesmesi-supheli']).toBe(2);
    expect(r.ozet.kulup.yazilan).toBe(3);
  });

  it('oyuncuların bireysel eşleşmeleri etkilenmez (şüpheli kulübün eşleşen oyuncuları yine gerçek adla yazılır)', async () => {
    const d = await dunya(KAPSAM);
    const M = await yukle('isim-paketi');
    const r = M.isimPaketiKur({ env: d.env, simdi: () => Date.UTC(2026, 11, 20, 12) });
    const supheli = r.satirlar.filter((s: any) => s.tur === 'oyuncu' && s.oyunKimlik.startsWith('KlubSupheli-'));
    expect(supheli).toHaveLength(5);
    expect(supheli.every((s: any) => s.durum === 'yazildi')).toBe(true);
    expect(r.ozet.oyuncu.yazilan).toBe(12 + 5 + 8 + 7 + 0);
  });

  it('rapor (isim-raporu.csv), özet (kulupSupheli: adet + liste) ve konsol satırı bunu gösterir', async () => {
    const d = await dunya(KAPSAM);
    const M = await yukle('isim-paketi');
    const u = M.isimUret({ env: d.env, simdi: () => Date.UTC(2026, 11, 20, 12) });
    expect(u.ozet.kulupSupheli.adet).toBe(2);
    expect(u.ozet.kulupSupheli.liste.map((x: any) => [x.paketAd, x.paketOyuncu, x.eslesen]).sort()).toEqual([['Klub Supheli', 16, 5], ['Klub SinirAlti', 15, 7]].sort());
    expect(u.ozet.kulupSupheli.liste[0]).toMatchObject({ ulke: 'TUR', kademe: 1 });
    expect(u.ozet.kulupSupheli.liste.every((x: any) => x.oran < 0.5)).toBe(true);
    const csv = readFileSync(join(d.isim, 'isim-raporu.csv'), 'utf8');
    const satirlar = csv.split(/\r?\n/).filter((s) => s.includes('kulup-eslesmesi-supheli'));
    expect(satirlar.filter((s) => s.startsWith('kulup;') || s.includes(';kulup;') || /^"?kulup/.test(s)).length).toBeGreaterThanOrEqual(2);
    expect(csv).toContain('eslesen=5/16+oran=0.313');
    const metin = M.isimOzetMetni(u.ozet);
    const ilgili = metin.split('\n').filter((s: string) => s.includes('ŞÜPHELİ KULÜP KORUMASI'));
    expect(ilgili).toHaveLength(1);
    expect(ilgili[0]).toContain('2 kulübün');
    // kulüp tanı CSV'si de nedeni ve çözüm yolunu içerir
    expect(readFileSync(join(d.isim, 'gercek-isimler-kulup-tani.csv'), 'utf8')).toContain('kulup-eslesmesi-supheli');
  });

  it('esleme.json yoksa oran bilinemez: koruma uygulanmaz (kulüp yazılır), özet adet 0', async () => {
    const d = await dunya([{ ad: 'Klub Iyi', takim: 11, oyuncu: 16, eslesen: 3 }]);
    (await import('node:fs')).rmSync(join(d.klasor, 'esleme.json'));
    const M = await yukle('isim-paketi');
    const r = M.isimPaketiKur({ env: d.env, simdi: () => Date.UTC(2026, 11, 20, 12) });
    expect(r.paket.kulupler[M.kulupAnahtari('TUR', 'Klub Iyi')]).toBeTruthy();
    expect(r.ozet.kulupSupheli.adet).toBe(0);
  });

  it('düşük güvenli eşleşmeler (< kabul eşiği) eşleşen sayılmaz: koruma devreye girer', async () => {
    const d = await dunya([{ ad: 'Klub Zayif', takim: 21, oyuncu: 16, eslesen: 12 }]);
    const e = JSON.parse(readFileSync(join(d.klasor, 'esleme.json'), 'utf8'));
    for (const o of e.oyuncular.slice(0, 8)) o.guven = 0.5; // 12 eşleşmeden 8'i yazılamayacak kadar zayıf → 4/16
    writeFileSync(join(d.klasor, 'esleme.json'), JSON.stringify(e));
    const M = await yukle('isim-paketi');
    const r = M.isimPaketiKur({ env: d.env, simdi: () => Date.UTC(2026, 11, 20, 12) });
    expect(r.paket.kulupler[M.kulupAnahtari('TUR', 'Klub Zayif')]).toBeUndefined();
    expect(r.ozet.kulupSupheli.adet).toBe(1);
  });
  it('kullanıcının elle onayladığı eşleşme (kaynak elle + kilitli + doğrulandı) korumayla ezilmez; yalnız sayılır', async () => {
    const d = await dunya([{ ad: 'Klub Onayli', takim: 31, oyuncu: 16, eslesen: 1 }, { ad: 'Klub Supheli', takim: 32, oyuncu: 16, eslesen: 1 }]);
    const t = JSON.parse(readFileSync(join(d.klasor, 'kimlik-tablosu.json'), 'utf8'));
    Object.assign(t.kulupler['TUR|1|Klub Onayli'], { kaynak: 'elle', kilitli: true, neden: 'elle' });
    writeFileSync(join(d.klasor, 'kimlik-tablosu.json'), JSON.stringify(t));
    const M = await yukle('isim-paketi');
    const r = M.isimPaketiKur({ env: d.env, simdi: () => Date.UTC(2026, 11, 20, 12) });
    expect(r.paket.kulupler[M.kulupAnahtari('TUR', 'Klub Onayli')]).toMatchObject({ ad: expect.stringContaining('Gerckulup') });
    expect(r.paket.kulupler[M.kulupAnahtari('TUR', 'Klub Supheli')]).toBeUndefined();
    expect(r.ozet.kulupSupheli).toMatchObject({ adet: 1, kullaniciOnayli: 1 });
  });
});
