/**
 * Alan doluluğu ölçümü (indirilen yerel veriden), pas isabeti biçimi, etkin köken sayısının ölçüme bağlılığı ve belge ↔ işlev tutarlılığı.
 * SENTETİK satırlar; gerçek ad yok; ağ ve sorgu yok. Gerçek veriyle sınanmamıştır.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { gecici, yukle } from './araclar';

const satir = (o: { dk?: number; poz?: string; acc?: number | null; pasTop?: number | null; calim?: boolean; key?: boolean } = {}) => ({
  team: { id: 1, name: 'Takim Ornek' }, league: { id: 1001, name: 'Lig Bir', season: 2024 },
  games: { appearences: 10, lineups: 10, minutes: o.dk ?? 900, position: o.poz ?? 'Midfielder', rating: '6.9' },
  goals: { total: 2, assists: 1, saves: o.poz === 'Goalkeeper' ? 20 : null, conceded: o.poz === 'Goalkeeper' ? 10 : null },
  shots: { total: 20, on: 8 }, passes: { total: o.pasTop === undefined ? 400 : o.pasTop, key: o.key === false ? null : 12, accuracy: o.acc === undefined ? 80 : o.acc },
  tackles: { total: 15, blocks: 3, interceptions: 8 }, duels: { total: 100, won: 55 },
  dribbles: o.calim === false ? { attempts: null, success: null, past: null } : { attempts: 20, success: 11, past: 4 },
  fouls: { drawn: 6, committed: 7 }, cards: { yellow: 1, yellowred: 0, red: 0 }, penalty: { scored: 0, missed: 0, saved: 0 },
});

afterEach(async () => { (await yukle('reyting')).dolulukAyarla(null); });

async function olcum(n: number, o: Parameters<typeof satir>[0]) {
  const D = await yukle('doluluk');
  const s = D.dolulukSayaci();
  for (let i = 0; i < n; i++) s.ekle(satir(o), { sinif: 'A', sezon: 2024 });
  return s.ozetle();
}

describe('alan doluluğu ölçümü', () => {
  it('satır oranı, dakika-ağırlıklı oran, saha/kaleci, lig sınıfı ve sezon kırılımı; sıfır dakikalı satır sayılmaz', async () => {
    const D = await yukle('doluluk');
    const s = D.dolulukSayaci();
    s.ekle(satir({ dk: 900 }), { sinif: 'A', sezon: 2024 });
    s.ekle(satir({ dk: 100, calim: false }), { sinif: 'B', sezon: 2023 });
    s.ekle(satir({ dk: 0 }), { sinif: 'A', sezon: 2024 }); // sayılmaz
    s.ekle(satir({ dk: 1800, poz: 'Goalkeeper' }), { sinif: 'A', sezon: 2024 });
    const d = s.ozetle();
    expect(d.olculdu).toBe(true);
    expect(d.gruplar.saha.satir).toBe(2);
    expect(d.gruplar.kaleci.satir).toBe(1);
    const c = d.gruplar.saha.alanlar['dribbles.attempts'];
    expect(c.dolu).toBe(1);
    expect(c.oran).toBe(0.5); // satır oranı
    expect(c.dakikaOrani).toBe(0.9); // 900 / 1000 dakika
    expect(d.gruplar.kaleci.alanlar['goals.saves'].oran).toBe(1);
    expect(d.gruplar.saha.alanlar['goals.saves'].oran).toBe(0); // sahada seyrek: kaleci alanı
    expect(Object.keys(d.siniflar).sort()).toEqual(['A', 'B']);
    expect(d.siniflar.B.saha.alanlar['dribbles.attempts'].oran).toBe(0);
    expect(Object.keys(d.sezonlar).sort()).toEqual(['2023', '2024']);
    // 0 değeri "dolu" sayılır; null/boş "yok" sayılır
    const z = D.satirDoluluk({ ...satir(), cards: { yellow: 0, red: null } });
    expect(z['cards.yellow']).toBe(true);
    expect(z['cards.red']).toBe(false);
  });

  it('çıktı ad içermez (takım, lig, oyuncu adı yok) ve json + okunur tablo yazılır', async () => {
    const D = await yukle('doluluk');
    const d = await olcum(5, {});
    const json = JSON.stringify(d);
    expect(json).not.toContain('Takim Ornek');
    expect(json).not.toContain('Lig Bir');
    const klasor = gecici();
    D.dolulukYaz(d, klasor);
    const yaz = readFileSync(join(klasor, 'doluluk.json'), 'utf8');
    const md = readFileSync(join(klasor, 'doluluk.md'), 'utf8');
    expect(yaz).not.toContain('Takim Ornek');
    expect(md).toContain('passes.accuracy');
    expect(md).toContain('dakika-ağırlıklı');
    expect(D.dolulukOku(klasor).satir).toBe(5);
    expect(D.dolulukMetni({ olculdu: false })).toContain('ölçülemedi');
  });

  it('dolulukHazirla: dosya yoksa ölçüm yüklenmez (yedek + "ölçülmedi" notu), varsa çalışma zamanına yüklenir', async () => {
    const D = await yukle('doluluk');
    const R = await yukle('reyting');
    const klasor = gecici();
    expect(D.dolulukHazirla(klasor)).toBeNull();
    expect(R.dolulukOlcumu()).toBeNull();
    D.dolulukYaz(await olcum(300, {}), klasor);
    expect(D.dolulukHazirla(klasor)?.satir).toBe(300);
    expect(R.dolulukOlcumu()?.satir).toBe(300);
  });
});

describe('passes.accuracy biçimi (yüzde mi, isabetli pas sayısı mı)', () => {
  it('yüzde / sayı / belirsiz / boş ayrılır; belirsiz değer kullanılmaz', async () => {
    const R = await yukle('reyting');
    expect(R.pasIsabetCoz(82, 500)).toMatchObject({ tur: 'yuzde', oran: 82 }); // 82 ≤ 500 ama %16 → sayı olamaz
    expect(R.pasIsabetCoz('82', 500)).toMatchObject({ tur: 'yuzde', oran: 82 });
    expect(R.pasIsabetCoz(410, 500)).toMatchObject({ tur: 'sayi', oran: 82 }); // 100'ü aşan değer yüzde olamaz
    expect(R.pasIsabetCoz(80, 90).tur).toBe('belirsiz'); // ikisi de makul
    expect(R.pasIsabetCoz(80, 90).oran).toBeNull();
    expect(R.pasIsabetCoz(5, 500).tur).toBe('belirsiz'); // ikisi de değil
    expect(R.pasIsabetCoz(80, null)).toMatchObject({ tur: 'belirsiz', oran: null });
    expect(R.pasIsabetCoz(80, 0).tur).toBe('belirsiz');
    expect(R.pasIsabetCoz(null, 500)).toEqual({ tur: null, oran: null });
    expect(R.pasIsabetCoz(-3, 500).tur).toBe('belirsiz');
  });

  it('hamSayilar belirsiz satırı pas isabeti paydasına katmaz; ölçüm biçim sayılarını verir', async () => {
    const R = await yukle('reyting');
    const a = R.hamSayilar(satir({ acc: 80, pasTop: 500 }));
    const b = R.hamSayilar(satir({ acc: 450, pasTop: 500 }));
    const c = R.hamSayilar(satir({ acc: 80, pasTop: 90 }));
    expect(a.pa_isabetli / a.pa_pas).toBeCloseTo(0.8, 6);
    expect(b.pa_isabetli / b.pa_pas).toBeCloseTo(0.9, 6);
    expect(c.pa_pas).toBe(0);
    expect(c.pa_belirsiz).toBe(1);
    const D = await yukle('doluluk');
    const s = D.dolulukSayaci();
    for (const x of [satir({ acc: 80 }), satir({ acc: 450, pasTop: 500 }), satir({ acc: 80, pasTop: 90 }), satir({ acc: null })]) s.ekle(x, { sinif: 'A', sezon: 2024 });
    expect(s.ozetle().pasIsabetBicimi).toMatchObject({ yuzde: 1, sayi: 1, belirsiz: 1, yok: 1 });
  });
});

describe('etkin köken: ölçülen doluluğa göre', () => {
  it('ölçüm yok: temkinli yedek, "ölçülmedi" notu; tasarım 8/16/30 ve etkin sayı AYRI etiketli', async () => {
    const R = await yukle('reyting');
    const sy = R.ozellikSayilari(null);
    expect(sy.olcumKaynagi).toBe('olculmedi-varsayilan');
    expect(sy.tasarim).toEqual({ olculen: 8, dolayli: 16, tahmin: 30 });
    expect(sy.etkin.olculen + sy.etkin.dolayli + sy.etkin.hesaplanamaz).toBe(54);
    expect(sy.etkin.olculen).toBeLessThan(sy.tasarim.olculen);
    const metin = R.kokenOzetSatirlari(sy).join('\n');
    expect(metin).toContain('TASARIM');
    expect(metin).toContain('ETKİN');
    expect(metin).toContain('ÖLÇÜLMEDİ');
  });

  it('pas isabeti ölçümde DOLU çıkarsa "passing" yeniden ölçülen olur; SEYREK çıkarsa kapanır (kilit pasla ikame EDİLMEZ); kendiliğinden açılma davranışı korunur', async () => {
    const R = await yukle('reyting');
    const dolu = await olcum(300, {});
    const seyrek = await olcum(300, { acc: null });
    expect(R.etkinKoken('passing', dolu)).toBe('olculen');
    expect(R.etkinKoken('passing', seyrek)).toBe('seyrek');
    expect(R.etkinKoken('technique', seyrek)).toBe('seyrek');
    expect(R.etkinKoken('technique', dolu)).toBe('dolayli');
    expect(R.etkinTanim('passing', seyrek).alternatif).toBe(false);
    expect(R.etkinTanim('ballControl', seyrek).alternatif).toBe(true); // çalım alanları dolu: düşük güvenilirlikli alternatif
    expect(R.etkinTanim('passing', dolu).doluluk.kaynak).toBe('olculdu'); // karar gerçek ölçüme dayanır
    expect(R.ozellikSayilari(dolu).etkin.olculen).toBeGreaterThan(R.ozellikSayilari(seyrek).etkin.olculen);
    // aynı sayı iki yerde de (tablo özeti ↔ işlev) tutarlı
    expect(R.kokenOzetSatirlari(R.ozellikSayilari(seyrek)).join('\n')).toContain(`ölçülen ${R.ozellikSayilari(seyrek).etkin.olculen}`);
  });

  it('çalım alanı seyrekse çalım tabanlı özellik kapanır ya da alternatife geçer; alternatif bile seyrekse "seyrek" kalır (aday üretilmez)', async () => {
    const R = await yukle('reyting');
    const hepsiSeyrek = await olcum(300, { acc: null, calim: false, key: false });
    const e = R.etkinTanim('ballControl', hepsiSeyrek);
    expect(['seyrek', 'tahmin']).toContain(e.koken);
    expect(e.alternatif).toBe(false);
    expect(R.etkinTanim('distribution', hepsiSeyrek).koken).toBe('seyrek'); // alternatifi yok: kapalı kalır
  });

  it('örnek yetersizse (200 satırın altı) ölçüm kullanılmaz: yedek', async () => {
    const R = await yukle('reyting');
    const az = await olcum(50, { acc: null });
    expect(R.ozellikSayilari(az).olcumKaynagi).toBe('olculmedi-varsayilan');
  });
});

describe('belge ↔ işlev tutarlılığı', () => {
  const belge = readFileSync(join(process.cwd(), 'docs', 'V41-API-FOOTBALL.md'), 'utf8');

  it('belgedeki özellik tablosu bloğu ölçüm yokken ozellikTablosu() çıktısıyla BİREBİR aynıdır (tek kaynak)', async () => {
    const R = await yukle('reyting');
    const m = belge.match(/<!-- OZELLIK-TABLOSU:BASLA -->\n([\s\S]*?)\n<!-- OZELLIK-TABLOSU:BITIS -->/);
    expect(m).not.toBeNull();
    expect(m![1]!.trim()).toBe(R.ozellikTablosu(null).trim());
  });

  it('belgedeki tasarım sayıları (8/16/30) işlevin döndürdüğü sayıdır; eski karışık sayılar etkin sayı gibi sunulmaz', async () => {
    const R = await yukle('reyting');
    const t = R.ozellikSayilari(null).tasarim;
    expect(belge).toContain(`**${t.olculen} ölçülen, ${t.dolayli} dolaylı, ${t.tahmin} ölçülemez**`);
    expect(belge).not.toMatch(/6 ölçülen, 23 dolaylı, 25/);
  });
});

describe('cli doluluk', () => {
  it('cli.mjs doluluk: veri yokken sorgu göndermeden "ölçülemedi" der (çıkış 0), json yazmaz', async () => {
    const { spawnSync } = await import('node:child_process');
    const klasor = gecici();
    const r = spawnSync(process.execPath, [join(process.cwd(), 'scripts', 'apifootball', 'cli.mjs'), 'doluluk'], { env: { ...process.env, API_FOOTBALL_DIR: klasor, API_FOOTBALL_KEY: '' }, encoding: 'utf8' });
    expect(r.status).toBe(0);
    expect(r.stdout + r.stderr).toContain('ölçülemedi');
  });
});
