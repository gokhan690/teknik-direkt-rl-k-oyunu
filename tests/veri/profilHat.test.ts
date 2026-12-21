/* eslint-disable @typescript-eslint/no-explicit-any -- tiplenmemiş .mjs hattı ile köprü */
/**
 * Profil üretim hattı (V4.1 VT, `scripts/profil/`) birim testleri. Bütün metinler SENTETİK ve uydurmadır: kişi/kulüp adları
 * gerçek değildir, ağ kullanılmaz (indirme katmanına sahte `fetch` verilir), ham veri klasörü geçici dizindir.
 */
import { mkdtempSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ARCHETYPES } from '../../src/engine/player/archetypes';
import { HABIT_CONFLICTS, HABIT_KEYS, KEEPER_HABITS } from '../../src/engine/model/habits';
import { POS_KEYS } from '../../src/engine/model/attrs';
import {
  bolumler, ciktiKaydi, cumleler, duzMetin, esle, esleTek, getir, guvenHesapla, hamDizin, HatHatasi, IZINLI, jsonOku, kanitla, kulupBenzer,
  okurBirlestir, okurDogrula, paketUygula, parmakIzi, siniflandir, sozluk, UA, uzaklik, type KaynakSatiri,
} from '../../scripts/profil/index.mjs';

const KURALLAR = jsonOku(new URL('../../scripts/profil/kurallar/siniflandirma.v1.json', import.meta.url).pathname);
const BUGUN = '2026-12-18';
const kaynak = (lang: string, text: string, revid = 1, ts: string | null = null): KaynakSatiri => ({ lang, revid, ts, heading: 'x', text });

describe('oyun sözlüğü motorla aynı', () => {
  const sz = sozluk();
  it('alışkanlık anahtarları, çelişkiler ve kaleci kuralı', () => {
    expect(sz.alisanliklar).toEqual([...HABIT_KEYS]);
    const cift = HABIT_CONFLICTS.map(([a, b]) => [HABIT_KEYS[a], HABIT_KEYS[b]]);
    expect(sz.celisenler).toEqual(cift);
    expect([...sz.kaleciIzinli].sort()).toEqual(KEEPER_HABITS.map((i) => HABIT_KEYS[i]).sort());
    expect(sz.kalecinin.every((h: string) => sz.kaleciIzinli.includes(h))).toBe(true);
  });
  it('arketipler motorun tanımıyla aynı', () => {
    for (const a of ARCHETYPES) {
      const t = sz.arketipler[a.key];
      expect(t, a.key).toBeDefined();
      expect([...t.alisanliklar].sort()).toEqual(a.habits.map((i) => HABIT_KEYS[i]).sort());
      expect([...t.mevkiler].sort()).toEqual(a.pos.map((i) => POS_KEYS[i]).sort());
    }
    expect(Object.keys(sz.arketipler)).toHaveLength(ARCHETYPES.length);
  });
});

describe('kural tablosu', () => {
  it('her kalıp derlenir, her alışkanlık sözlükte, sürümlü', () => {
    expect(KURALLAR.surum).toBe(1);
    const sz = sozluk();
    let n = 0;
    for (const [h, diller] of Object.entries<any>(KURALLAR.alisanliklar)) {
      expect(sz.alisanliklar).toContain(h);
      for (const [dil, d] of Object.entries<any>(diller)) {
        expect(['en', 'it', 'es', 'de', 'fr', 'pt', 'nl', 'tr']).toContain(dil);
        for (const p of [...d.a, ...d.z]) { new RegExp(p, 'i'); n++; }
      }
    }
    expect(n).toBeGreaterThan(1500);
    expect(Object.keys(KURALLAR.alisanliklar)).toHaveLength(36);
  });
});

describe('adım 2: metin ve kanıt cümlesi', () => {
  const viki = `{{Infobox}}Giriş.
== Oyun tarzı ==
Zorvan Kelt kanat oyuncusudur.<ref>kaynak</ref> Genellikle [[Sağ kanat|sağ kanatta]] oynar ve '''içeri kat eder'''.
=== Özellikler ===
* Hızlıdır.
== Kariyer ==
Başka metin.`;
  it('başlık eşleşir, alt başlık korunur, şablon/ref/biçim temizlenir', () => {
    const b = bolumler('tr', viki);
    expect(b).toHaveLength(1);
    expect(b[0]!.baslik).toBe('Oyun tarzı');
    expect(b[0]!.metin).toContain('[Özellikler]');
    expect(b[0]!.metin).not.toMatch(/ref|\[\[|'''/);
    expect(b[0]!.metin).not.toContain('Başka metin');
  });
  it('duzMetin tabloyu ve dosya bağlantısını atar', () => {
    expect(duzMetin('a [[File:x.jpg|thumb|b]]\n{|\n| x\n|}\nc')).toBe('a \nc');
  });
  it('cumleler bölüm işaretini atar, kısa parçaları eler', () => {
    expect(cumleler('[Stil]\nBu bir deneme cümlesidir. İkinci cümle de burada.\nKısa.')).toHaveLength(2);
  });
  it('kıyas cümlesi kanıt sayılmaz', () => {
    const k = kanitla(kaynak('en', 'He cuts inside onto his stronger foot often. He has been compared to another winger who cuts inside.'), KURALLAR);
    expect(k.cutsInside?.acik).toBe(1);
  });
});

describe('adım 5: güven hesabı', () => {
  const ayar = { eskiYil: 5 };
  it('iki dilde açık = yüksek; tek açık = orta; tek zayıf = yok', () => {
    expect(guvenHesapla([{ lang: 'en', revid: 1, acik: 1, zayif: 0 }, { lang: 'it', revid: 2, acik: 1, zayif: 0 }], ayar, BUGUN).conf).toBe(3);
    expect(guvenHesapla([{ lang: 'en', revid: 1, acik: 1, zayif: 0 }], ayar, BUGUN).conf).toBe(2);
    expect(guvenHesapla([{ lang: 'en', revid: 1, acik: 0, zayif: 1 }], ayar, BUGUN).conf).toBe(0);
    expect(guvenHesapla([{ lang: 'en', revid: 1, acik: 0, zayif: 1 }, { lang: 'fr', revid: 2, acik: 0, zayif: 1 }], ayar, BUGUN).conf).toBe(2);
  });
  it('tek kaynakta iki açık kalıp yüksek', () => {
    expect(guvenHesapla([{ lang: 'en', revid: 1, acik: 2, zayif: 0 }], ayar, BUGUN).conf).toBe(3);
  });
  it('bütün kaynaklar eskiyse yüksek orta olur; zaman damgası yoksa uygulanmaz', () => {
    const eski = [{ lang: 'en', revid: 1, ts: '2015-01-01T00:00:00Z', acik: 2, zayif: 0 }];
    expect(guvenHesapla(eski, ayar, BUGUN).conf).toBe(2);
    expect(guvenHesapla([{ ...eski[0]!, ts: '2026-01-01T00:00:00Z' }], ayar, BUGUN).conf).toBe(3);
    expect(guvenHesapla([{ ...eski[0]!, ts: null }], ayar, BUGUN).conf).toBe(3);
  });
});

describe('adım 4: sınıflama kuralları', () => {
  const metinEn = 'The winger often cuts inside onto his stronger foot and is known for dribbling in tight spaces. He is an inverted winger.';
  const metinIt = 'Ala che rientra sul piede forte e dribbla nello stretto con grande frequenza.';
  const girdi = (pos: string, ...k: KaynakSatiri[]) => ({ key: 'tst:zorvan-kelt:2000', pos, idConf: 'high', sources: k });
  it('iki dilde aynı kanıt yüksek güven ve arketip verir', () => {
    const r = siniflandir(girdi('AMR', kaynak('en', metinEn, 10), kaynak('it', metinIt, 20)), KURALLAR, BUGUN);
    const adlar = r.habits.map((h) => h.h);
    expect(adlar).toContain('cutsInside');
    expect(adlar).toContain('tightDribble');
    expect(r.arch).toBe('invertedWinger');
    expect(r.habits.find((h) => h.h === 'cutsInside')!.conf).toBe(3);
    expect(r.habits.find((h) => h.h === 'cutsInside')!.src).toEqual([['en', 10], ['it', 20]]);
  });
  it('mevkiye uymayan alışkanlık yazılmaz (santrfor içeri kat etmez)', () => {
    const r = siniflandir(girdi('ST', kaynak('en', metinEn, 10), kaynak('it', metinIt, 20)), KURALLAR, BUGUN);
    expect(r.habits.map((h) => h.h)).not.toContain('cutsInside');
    expect(r.elenen.some((e) => e.h === 'cutsInside' && e.neden === 'mevkiye uymuyor')).toBe(true);
  });
  it('kaleci dışı oyuncu kaleci alışkanlığı taşımaz; kaleci yalnız izinli alışkanlık taşır', () => {
    const sweeper = 'The goalkeeper plays as a sweeper-keeper and often comes off his line to clear balls.';
    expect(siniflandir(girdi('GK', kaynak('en', sweeper, 1), kaynak('it', 'Portiere moderno che esce dall\'area spesso, come un libero.', 2)), KURALLAR, BUGUN).habits.map((h) => h.h)).toContain('sweeperKeeper');
    const dc = siniflandir(girdi('DC', kaynak('en', sweeper, 1), kaynak('it', 'Portiere moderno che esce dall\'area spesso, come un libero.', 2)), KURALLAR, BUGUN);
    expect(dc.habits.map((h) => h.h)).not.toContain('sweeperKeeper');
    const gk = siniflandir(girdi('GK', kaynak('en', metinEn, 1), kaynak('it', metinIt, 2)), KURALLAR, BUGUN);
    expect(gk.habits).toEqual([]);
  });
  it('düşük kimlik güveni alışkanlık yazdırmaz', () => {
    const r = siniflandir({ ...girdi('AMR', kaynak('en', metinEn, 10), kaynak('it', metinIt, 20)), idConf: 'low' }, KURALLAR, BUGUN);
    expect(r.habits).toEqual([]);
    expect(r.flag).toBe('identityDoubt');
  });
  it('en çok dört, çelişkisiz, belirlenimci', () => {
    const uzun = [metinEn, 'He dribbles at speed, shoots from distance with powerful shots, presses relentlessly and drops deep between the lines to link play.'].join(' ');
    const a = siniflandir(girdi('AMR', kaynak('en', uzun, 1), kaynak('it', metinIt, 2)), KURALLAR, BUGUN);
    const b = siniflandir(girdi('AMR', kaynak('en', uzun, 1), kaynak('it', metinIt, 2)), KURALLAR, BUGUN);
    expect(a).toEqual(b);
    expect(a.habits.length).toBeLessThanOrEqual(4);
    const adlar = a.habits.map((h) => h.h);
    for (const [x, y] of sozluk().celisenler) expect(adlar.includes(x) && adlar.includes(y)).toBe(false);
  });
});

describe('adım 3: eşleştirme', () => {
  const oge = (qid: string, dob: string[], footballer = true, clubs?: string[]) => ({ qid, dob, footballer, clubs });
  it('doğum tarihi tam eşleşme yüksek; yalnız yıl orta; gün farkı düşük; çelişki red', () => {
    expect(esleTek({ key: 'a', born: 2000, bd: '04-05' }, oge('Q1', ['2000-04-05']))).toMatchObject({ kabul: true, conf: 'high' });
    expect(esleTek({ key: 'a', born: 2000 }, oge('Q1', ['2000-04-05']))).toMatchObject({ kabul: true, conf: 'medium' });
    expect(esleTek({ key: 'a', born: 2000, bd: '04-06' }, oge('Q1', ['2000-04-05']))).toMatchObject({ kabul: true, conf: 'low' });
    expect(esleTek({ key: 'a', born: 2001, bd: '04-05' }, oge('Q1', ['2000-04-05']))).toMatchObject({ kabul: true, conf: 'low' });
    expect(esleTek({ key: 'a', born: 1995, bd: '04-05' }, oge('Q1', ['2000-04-05'])).kabul).toBe(false);
    expect(esleTek({ key: 'a', born: 2000 }, oge('Q1', ['2000-04-05'], false)).kabul).toBe(false);
    expect(esleTek({ key: 'a' }, oge('Q1', [])).conf).toBe('low');
  });
  it('adaşlar otomatik birleştirilmez: aynı kimliği iki oyuncu isterse ikisi de reddedilir', () => {
    const baglar = new Map([['a', 'Q1'], ['b', 'Q1'], ['c', 'Q2']]);
    const og = new Map([['Q1', oge('Q1', ['2000-04-05'])], ['Q2', oge('Q2', ['1999-01-02'])]]);
    const { kabul, red } = esle([{ key: 'a', born: 2000, bd: '04-05' }, { key: 'b', born: 2000, bd: '04-05' }, { key: 'c', born: 1999, bd: '01-02' }], baglar, og);
    expect([...kabul.keys()]).toEqual(['c']);
    expect(red.get('a')).toContain('adaş');
    expect(red.get('b')).toContain('adaş');
  });
  it('kulüp desteği: değiştirilmiş (bir iki harf) ad benzer sayılır, ad tek başına kabul sağlamaz', () => {
    expect(uzaklik('kitten', 'sitting')).toBe(3);
    expect(kulupBenzer('Vexara United', ['Vexera United'])).toBe(true);
    expect(kulupBenzer('Vexara United', ['Dolmar Rovers'])).toBe(false);
    expect(esleTek({ key: 'a', born: 2000, bd: '04-05', club: 'Vexara United' }, oge('Q1', ['2000-04-05'], true, ['Vexera United'])).kulupDestek).toBe(true);
    expect(esleTek({ key: 'a', born: 1980, club: 'Vexara United' }, oge('Q1', ['2000-04-05'], true, ['Vexara United'])).kabul).toBe(false);
  });
});

describe('model okuma sözleşmesi: doğrulama ve belirlenimci birleştirme', () => {
  const src = (lang: string, revid: number) => ({ lang, revid, heading: 'h', text: 't' });
  const giris = (key: string, pos: string, idConf = 'high') => ({ key, pos, idConf, priority: 1, league: 'T1', sources: [src('en', 1), src('it', 2)] });
  const okur = (key: string, habits: { h: string; conf: number; src: { lang: string; revid: number }[] }[], extra: Record<string, unknown> = {}) =>
    ({ key, habits, traits: { plus: [], minus: [] }, flag: null, note: 'kısa not', ...extra });
  const h = (name: string, conf: number, ...srcs: [string, number][]) => ({ h: name, conf, src: srcs.map(([lang, revid]) => ({ lang, revid })) });

  it('geçerli çıktı hatasızdır; kuralları bozan çıktı yakalanır', () => {
    const g = [giris('k1', 'AMR')];
    expect(okurDogrula(g, [okur('k1', [h('cutsInside', 3, ['en', 1])])])).toEqual([]);
    expect(okurDogrula(g, [okur('k1', [h('cutsInside', 3, ['en', 9])])]).join()).toContain('girdide olmayan kaynağa');
    expect(okurDogrula(g, [okur('k1', [h('cutsInside', 3, ['en', 1]), h('hugsLine', 3, ['en', 1])])]).join()).toContain('çelişkili');
    expect(okurDogrula(g, [okur('k1', [h('nonsense', 3, ['en', 1])])]).join()).toContain('bilinmeyen alışkanlık');
    expect(okurDogrula(g, [okur('k1', [h('cutsInside', 1, ['en', 1])])]).join()).toContain('conf');
    expect(okurDogrula([giris('k1', 'ST')], [okur('k1', [h('sweeperKeeper', 3, ['en', 1])])]).join()).toContain('kaleci dışı');
    expect(okurDogrula([giris('k1', 'GK')], [okur('k1', [h('cutsInside', 3, ['en', 1])])]).join()).toContain('kaleci');
    expect(okurDogrula(g, [okur('k1', [h('cutsInside', 3, ['en', 1])], { flag: 'identityDoubt' })]).join()).toContain('identityDoubt');
    expect(okurDogrula(g, [okur('k1', [h('cutsInside', 3, ['en', 1])], { arch: 'invertedWinger' })]).join()).toContain('tightDribble');
    expect(okurDogrula(g, [okur('k1', [], { note: 'çok uzun '.repeat(15) })]).join()).toContain('note');
    expect(okurDogrula(g, []).join()).toContain('satır sayısı');
  });

  it('birleştirme: orta güvenli sert alışkanlık ikinci okur olmadan düşer; ikinci okurun yüksek güvenlisi eklenir; arketip kuraldan', () => {
    const girdi = new Map([['k1', giris('k1', 'AMR')], ['k2', giris('k2', 'AMR')], ['k3', giris('k3', 'MC', 'low')]]);
    const birinci = new Map<string, any>([
      ['k1', okur('k1', [h('cutsInside', 3, ['en', 1]), h('tightDribble', 2, ['it', 2]), h('attacksAerial', 2, ['en', 1])])],
      ['k2', okur('k2', [h('shootsFromDistance', 3, ['en', 1])])],
      ['k3', okur('k3', [h('dictatesTempo', 3, ['en', 1])])],
    ]);
    const ikinci = new Map<string, any>([['k1', okur('k1', [h('tightDribble', 3, ['it', 2]), h('pressesHard', 3, ['en', 1])])]]);
    const { sonuc, sayac } = okurBirlestir(girdi, birinci, ikinci);
    const k1 = sonuc.find((r) => r.key === 'k1')!;
    expect(k1.habits.map((x) => x.h)).toEqual(['cutsInside', 'tightDribble', 'pressesHard']);
    expect(k1.habits.find((x) => x.h === 'tightDribble')).toMatchObject({ conf: 2, readers: 2 });
    expect(k1.arch).toBe('invertedWinger');
    expect(sayac.addedBySecond).toBe(1);
    expect(sayac['dropUnconfirmed:strict']).toBe(1);
    expect(sonuc.find((r) => r.key === 'k2')!.habits).toHaveLength(1);
    expect(sonuc.find((r) => r.key === 'k3')!.habits).toEqual([]);
    expect(sayac.dropLowId).toBe(1);
  });
});

describe('adım 6: nötr çıktı ve paket uygulaması', () => {
  const kayit = (key: string, habits: any[], arch: string | null = null) => ({ key, pos: 'AMR', habits, arch, traits: { plus: [], minus: [] }, flag: null });
  it('çıktıda ad yok: parmak izi 24 onaltılık hane, anahtar geri çıkarılamaz', () => {
    const c = ciktiKaydi(kayit('tst:zorvan-kelt:2000', [{ h: 'cutsInside', conf: 3, readers: 1, src: [['en', 5]] }]), { tarih: '2026-12-14' });
    expect(c.fp).toMatch(/^[0-9a-f]{24}$/);
    expect(c.fp).toBe(parmakIzi('tst:zorvan-kelt:2000'));
    expect(JSON.stringify(c)).not.toMatch(/zorvan|kelt/i);
    expect(c).toMatchObject({ tur: 'cited', prof: { basis: 'cited', ev: ['text'], conf: 3, src: 'vikipedi-tarz', hc: [3], cite: [['en', 5]] } });
  });
  it('okur sayısı yalnız iki okurlu varsa yazılır; kanıtsız oyuncu noStyle; atıfsız profil hata', () => {
    expect(ciktiKaydi(kayit('x', [{ h: 'cutsInside', conf: 2, readers: 1, src: [['en', 5]] }]), { tarih: 'd' }).prof).not.toHaveProperty('hr');
    expect(ciktiKaydi(kayit('x', [{ h: 'cutsInside', conf: 2, readers: 2, src: [['en', 5]] }]), { tarih: 'd' }).prof).toHaveProperty('hr', [2]);
    expect(ciktiKaydi(kayit('x', []), { tarih: 'd' })).toEqual({ fp: parmakIzi('x'), tur: 'noStyle' });
    expect(() => ciktiKaydi(kayit('x', [], 'lineKeeper'), { tarih: 'd' })).toThrow(/atıfsız/);
    expect(ciktiKaydi(kayit('x', [], 'lineKeeper'), { tarih: 'd', elleAtif: { [parmakIzi('x')]: [['en', 7]] } }).prof).toMatchObject({ arch: 'lineKeeper', cite: [['en', 7]] });
  });
  it('paketUygula: eski cited/noStyle silinir, editör profili kaynaklıyla yer değiştirir, bilinmeyen parmak izi raporlanır', () => {
    const a: any = { first: 'A' }, b: any = { first: 'B', prof: { basis: 'editor' } }, c: any = { first: 'C', prof: { basis: 'cited', habits: ['x'] }, noStyle: true }, d: any = { first: 'D', prof: { basis: 'editor' } };
    const paket = { sources: [{ id: 'vikipedi-tarz', old: true }, { id: 'baska' }] };
    const anahtar = new Map<any, string>([[a, 'ka'], [b, 'kb'], [c, 'kc'], [d, 'kd']]);
    const cikti = [
      ciktiKaydi(kayit('ka', [{ h: 'hugsLine', conf: 2, readers: 1, src: [['en', 1]] }]), { tarih: 'T' }),
      ciktiKaydi(kayit('kb', [{ h: 'hugsLine', conf: 2, readers: 1, src: [['en', 2]] }]), { tarih: 'T' }),
      ciktiKaydi(kayit('kd', []), { tarih: 'T' }),
      ciktiKaydi(kayit('yok', []), { tarih: 'T' }),
    ];
    const rapor = paketUygula(paket, anahtar, cikti, { kaynak: { id: 'vikipedi-tarz', yeni: true } });
    expect(rapor).toMatchObject({ cited: 2, noStyle: 1, editorYerineGecen: 1, editorKalan: 1 });
    expect(rapor.bilinmeyen).toHaveLength(1);
    expect(a.prof.basis).toBe('cited');
    expect(c.prof).toBeUndefined();
    expect(c.noStyle).toBeUndefined();
    expect(d.prof.basis).toBe('editor');
    expect(d.noStyle).toBe(true);
    expect(paket.sources[0]).toEqual({ id: 'vikipedi-tarz', yeni: true });
  });
});

describe('adım 1: ağ katmanı ve ham veri klasörü', () => {
  const geciciDizin = () => mkdtempSync(join(tmpdir(), 'profil-test-'));
  it('izinli olmayan ana makine reddedilir; izinli liste yalnız ansiklopedi + Vikiveri', async () => {
    expect([...IZINLI].every((x) => /^(en|it|es|de|fr|pt|nl|tr)\.wikipedia\.org$|^www\.wikidata\.org$/.test(x))).toBe(true);
    const d = geciciDizin();
    try {
      await expect(getir('https://example.com/x', {}, { ham: d, fetchFn: (() => { throw new Error('çağrılmamalı'); }) as unknown as typeof fetch })).rejects.toThrow(/İzinli olmayan/);
    } finally { rmSync(d, { recursive: true }); }
  });
  it('genel User-Agent, 429 sonrası yeniden deneme, ikinci çağrı önbellekten', async () => {
    const d = geciciDizin();
    const istekler: { ua: string; url: string }[] = [];
    let n = 0;
    const sahte = (async (url: string, init: RequestInit) => {
      istekler.push({ ua: String((init.headers as Record<string, string>)['User-Agent']), url: String(url) });
      n++;
      if (n === 1) return new Response('{}', { status: 429, headers: { 'retry-after': '0' } });
      return new Response(JSON.stringify({ query: { ok: true } }), { status: 200 });
    }) as unknown as typeof fetch;
    try {
      const a = await getir('https://en.wikipedia.org/w/api.php', { action: 'query' }, { ham: d, fetchFn: sahte, aralikMs: 0 });
      expect(a.query.ok).toBe(true);
      expect(n).toBe(2);
      const b = await getir('https://en.wikipedia.org/w/api.php', { action: 'query' }, { ham: d, fetchFn: sahte, aralikMs: 0 });
      expect(b.query.ok).toBe(true);
      expect(n).toBe(2);
      expect(istekler.every((i) => i.ua === UA)).toBe(true);
      expect(UA).not.toMatch(/@|teknik|direkt/i);
    } finally { rmSync(d, { recursive: true }); }
  }, 20000);
  it('ham veri klasörü yoksa anlaşılır hata verir ve kendiliğinden oluşturmaz', () => {
    const eski = process.env.PROFIL_HAM;
    const yok = join(tmpdir(), `profil-yok-${Date.now()}`);
    process.env.PROFIL_HAM = yok;
    try {
      expect(() => hamDizin()).toThrow(HatHatasi);
      expect(() => hamDizin()).toThrow(/Ham veri klasörü yok.*Git dışı.*hazirla/s);
      const d = hamDizin({ olustur: true });
      expect(d).toBe(yok);
      mkdirSync(join(d, 'x'), { recursive: true });
      writeFileSync(join(d, 'x', 'y'), '1');
    } finally {
      rmSync(yok, { recursive: true, force: true });
      if (eski === undefined) delete process.env.PROFIL_HAM; else process.env.PROFIL_HAM = eski;
    }
  });
});
