/* eslint-disable @typescript-eslint/no-explicit-any -- tiplenmemiş .mjs hattı ile köprü */
/**
 * Profil kökeni sınıfları (V4.1 VT): paketteki HER oyuncu birbirini dışlayan tek bir sınıfa girer ve sınıf toplamı paket oyuncu
 * sayısına eşittir. Önceki taslakta "kaynaklı 1.426 + tohumdan 7.314 + editör 34 = 8.774" ile paketteki 9.489 oyuncu arasında 715 fark
 * vardı: fark, kaynağı OKUNUP kanıt bulunamayan (`noStyle`) ve editör profili de olmayan oyunculardır. Bu dosya o toplamı ve belgedeki
 * (docs/V41-VERI-KAYNAK.md) tablonun paketle uyumunu zorlar.
 *
 * İkinci bölüm (yalnız ham veri klasöründe `model/` varsa çalışır; ham veri Git dışıdır): kayıtlı okur çıktılarından belirlenimci
 * birleştirme + nötr çıktı + paket uygulaması, paketteki 1.426 profili ve 741 işareti BİREBİR üretir.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PACK } from '../../src/engine/datapack/defaultPack';
import { packKeys, type PackSquadPlayer } from '../../src/engine/datapack/schema';
import { ciktiKaydi, jsonOku, jsonlOku, okurBirlestir, okurDogrula, parmakIzi } from '../../scripts/profil/index.mjs';

type Sinif = 'kaynakli-yuksek' | 'kaynakli-orta' | 'editor' | 'okundu-kanit-yok' | 'tohumdan' | 'diger';

function sinifOf(p: PackSquadPlayer): Sinif {
  const prof = p.prof;
  if (prof?.basis === 'cited') return prof.conf === 3 ? 'kaynakli-yuksek' : 'kaynakli-orta';
  if (prof?.basis === 'editor') return 'editor';
  if (prof !== undefined) return 'diger';
  return p.noStyle === true ? 'okundu-kanit-yok' : 'tohumdan';
}

function oyuncular(): PackSquadPlayer[] {
  const out: PackSquadPlayer[] = [];
  for (const nation of DEFAULT_PACK.nations) {
    for (const league of nation.leagues) for (const team of league.teams ?? []) out.push(...team.players);
    for (const team of nation.light?.teams ?? []) out.push(...(team.players ?? []));
  }
  return out;
}

const nokta = (n: number): string => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

describe('profil kökeni: ayrık sınıflar ve toplam', () => {
  const list = oyuncular();
  const say: Record<Sinif, number> = { 'kaynakli-yuksek': 0, 'kaynakli-orta': 0, editor: 0, 'okundu-kanit-yok': 0, tohumdan: 0, diger: 0 };
  for (const p of list) say[sinifOf(p)]++;

  it('her oyuncu tek sınıfta; toplam paket oyuncu sayısı; tanımsız sınıf yok', () => {
    expect(new Set(list).size).toBe(list.length);
    expect(Object.values(say).reduce((s, n) => s + n, 0)).toBe(list.length);
    expect(say.diger).toBe(0);
    // 2026.12.5: kaynaklı oyuncunun kaynaksız ikizi olan 56 kayıt çıktı (9489 → 9433). 2026.12.7: 12 kayıt daha çıktı, pakette olmayan 54 oyuncu eklendi (9475).
    // 2026.12.8: 62 oyuncu daha eklendi. 2026.12.9: altı yeni kulübün oyunda olmayan 113 oyuncusu eklendi.
    expect(list.length).toBe(9650);
  });

  it('715 fark = okunup kanıt bulunamayan, editör profili olmayan oyuncular', () => {
    const kullaniciToplami = (say['kaynakli-yuksek'] + say['kaynakli-orta']) + say.tohumdan + say.editor;
    expect(list.length - kullaniciToplami).toBe(say['okundu-kanit-yok']);
    expect(say['okundu-kanit-yok']).toBe(715);
    // `noStyle` bayrağı taşıyan toplam 741'dir: 26'sı editör profiliyle de anılır ve çakışık sayımı bozar.
    const noStyle = list.filter((p) => p.noStyle === true);
    expect(noStyle).toHaveLength(741);
    expect(noStyle.filter((p) => p.prof?.basis === 'editor')).toHaveLength(26);
    expect(noStyle.filter((p) => p.prof?.basis === 'cited')).toHaveLength(0);
    expect(list.filter((p) => p.prof?.basis === 'editor' && p.noStyle !== true)).toHaveLength(8);
  });

  it('sınıf sayıları belgedeki tabloyla aynı', () => {
    const doc = readFileSync(join(import.meta.dirname, '../../docs/V41-VERI-KAYNAK.md'), 'utf8');
    const kaynakli = say['kaynakli-yuksek'] + say['kaynakli-orta'];
    expect(kaynakli).toBe(1426);
    const satirlar = doc.split('\n');
    const hucre = (onek: string): string => {
      const s = satirlar.find((x) => x.startsWith(onek));
      expect(s, onek).toBeDefined();
      return s!.split('|')[2]!.trim();
    };
    expect(hucre('| Kaynaklı (cited) |')).toBe(nokta(kaynakli));
    expect(hucre('| - yüksek güven')).toBe(String(say['kaynakli-yuksek']));
    expect(hucre('| - orta güven')).toBe(String(say['kaynakli-orta']));
    expect(hucre('| Editör profili (tahmin) |')).toBe(String(say.editor));
    expect(hucre('| Okundu, kanıt yok (`noStyle`), editör profili YOK')).toBe(`**${say['okundu-kanit-yok']}**`);
    expect(hucre('| Okunmamış, tohumdan üretilmiş |')).toBe(nokta(say.tohumdan));
    expect(hucre('| **Toplam (yüksek')).toBe(`**${nokta(list.length)}**`);
  });
});

describe('belge sayıları paketle uyumlu (VT yeniden sayım)', () => {
  const list = oyuncular();
  const doc = readFileSync(join(import.meta.dirname, '../../docs/V41-VERI-KAYNAK.md'), 'utf8');
  const sayim = {
    yon: list.filter((p) => p.ct !== undefined).length,
    sezonSatiri: list.filter((p) => (p.sl !== undefined && p.sl !== '') || (p.seasons?.length ?? 0) > 0).length,
    maas: list.filter((p) => p.deal !== undefined && (p.deal.wage !== undefined || (p.deal.wages?.length ?? 0) > 0)).length,
    bitis: list.filter((p) => p.deal?.until !== undefined).length,
    bonservis: list.filter((p) => p.deal?.fee !== undefined).length,
    opsiyon: list.filter((p) => p.deal?.option !== undefined).length,
  };
  it('doğrudan özellik 0, piyasa değeri alanı 0', () => {
    expect(list.filter((p) => (p as unknown as Record<string, unknown>).attrs !== undefined)).toHaveLength(0);
    expect(list.filter((p) => 'marketValue' in p || 'mv' in p || 'value' in p)).toHaveLength(0);
  });
  it('yön 2.017, sezon satırı 4.984, maaş 49, bitiş 651, bonservis 20, opsiyon 21', () => {
    expect(sayim).toEqual({ yon: 2017, sezonSatiri: 4984, maas: 49, bitis: 651, bonservis: 20, opsiyon: 21 });
    for (const s of ['2.017 oyuncu', '4.984 oyuncu', '| 49 (%9,2)', '**651**', '20 / 21 / 6 / 2']) expect(doc, s).toContain(s);
  });
});

const HAM = process.env.PROFIL_HAM ?? join(import.meta.dirname, '../../veri-ham/profil');
const MODEL = join(HAM, 'model');
const modelVar = existsSync(join(MODEL, 'in')) && existsSync(join(MODEL, 'out'));

// Ham veri Git dışıdır: depoyu yeni klonlayanda bu bölüm atlanır ve bu kasıtlıdır (yeniden üretim "doğrulanamadı" sayılır).
describe.skipIf(!modelVar)('1.426 profilin kayıtlı okur çıktılarından birebir yeniden üretimi', () => {
  it('birleştirme + nötr çıktı + paket uygulaması paketteki profilleri aynen üretir', () => {
    const ikinciListe: string[] = existsSync(join(MODEL, 'ikinci.json')) ? jsonOku(join(MODEL, 'ikinci.json')).ikinci : [];
    const ikiSet = new Set(ikinciListe.map((x) => `b${String(x).replace(/^b/, '').padStart(2, '0')}`));
    const girdi = new Map<string, any>();
    const birinci = new Map<string, any>();
    const ikinci = new Map<string, any>();
    let doguHata = 0;
    for (const ad of readdirSync(join(MODEL, 'in')).filter((x) => x.endsWith('.jsonl')).sort()) {
      const ham = jsonlOku(join(MODEL, 'in', ad));
      const cikis = jsonlOku(join(MODEL, 'out', ad));
      doguHata += okurDogrula(ham, cikis).length;
      const adSade = ad.replace(/\.jsonl$/, '');
      if (!ikiSet.has(adSade)) for (const r of ham) girdi.set(r.key, r);
      for (const r of cikis) (ikiSet.has(adSade) ? ikinci : birinci).set(r.key, r);
    }
    expect(doguHata).toBe(0);
    const { sonuc } = okurBirlestir(girdi, birinci, ikinci);
    expect(sonuc).toHaveLength(2167);
    const elle = jsonOku(join(import.meta.dirname, '../../scripts/profil/kurallar/elle-atif.v1.json')).atiflar as Record<string, [string, number][]>;
    const cikti = sonuc.map((r: any) => ciktiKaydi(r, { tarih: '2026-12-14', elleAtif: elle }));
    const keys = packKeys(DEFAULT_PACK);
    const porsiyon = new Map<string, PackSquadPlayer>();
    for (const [p, k] of keys) porsiyon.set(k, p);
    // Parmak izi → paket oyuncusu (hattın kendi işleviyle).
    const hedef = new Map<string, PackSquadPlayer>();
    for (const [k, p] of porsiyon) hedef.set(parmakIzi(k), p);
    let ayni = 0;
    for (const c of cikti) {
      const p = hedef.get(c.fp)!;
      expect(p, 'parmak izi pakette').toBeDefined();
      if (c.tur === 'cited') {
        if (isDeepStrictEqual(JSON.parse(JSON.stringify(p.prof)), JSON.parse(JSON.stringify(c.prof))) && p.noStyle !== true) ayni++;
      } else if (p.noStyle === true) ayni++;
    }
    expect(ayni).toBe(cikti.length);
    expect(cikti.filter((c: any) => c.tur === 'cited')).toHaveLength(1426);
    expect(cikti.filter((c: any) => c.tur === 'noStyle')).toHaveLength(741);
  });
});
