/** Test yardımcıları: .mjs araçlarını türsüz yükler ve geçici veri klasörü kurar (hepsi sentetik). */
import { mkdtempSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Modul = Record<string, any>;

export const yukle = (ad: string): Promise<Modul> =>
  import(/* @vite-ignore */ new URL(`../../scripts/apifootball/${ad}.mjs`, import.meta.url).href) as Promise<Modul>;

export const TEST_ANAHTAR = 'TESTANAHTAR-gizli-9f3a7c';
export const TEST_EPOSTA = 'sahte.kisi@ornek.invalid';

export function gecici(): string {
  return mkdtempSync(join(tmpdir(), 'apifb-'));
}

/** Klasördeki bütün dosyaların (alt klasörler dahil) metin içeriği. */
export function hepsiniOku(klasor: string): { yol: string; icerik: string }[] {
  const out: { yol: string; icerik: string }[] = [];
  const gez = (d: string) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) gez(p);
      else out.push({ yol: p, icerik: readFileSync(p, 'utf8') });
    }
  };
  gez(klasor);
  return out;
}

const INCE_DOLGU: [string, string, number, string][] = [['GK', 'G', 1, 'GK'], ['CB', 'D', 4, 'DC'], ['FB', 'D', 3, 'DL'], ['DM', 'M', 2, 'DM'], ['CM', 'M', 3, 'MC'], ['WM', 'M', 3, 'ML'], ['AM', 'M', 2, 'AMC'], ['ST', 'F', 3, 'ST']];

/**
 * Sentetik pakete "eğri dolgusu" ekler: oyun özellik eğrileri (mevki × lig sınıfı çekirdek kadrosu) her grupta ≥ 40 oyuncu ister; küçük test paketleri
 * bu eşiğe ulaşmaz. Dolgu kulüpleri API'de karşılıksızdır (eşleşmez, hiçbir testin hedefi değildir) ve aynı ulusal ligdeki ayrı bir kulüp listesine eklenir.
 * Özellik değerleri dolgu indeksinden deterministik türetilir (60..180 arası, ince grup başına geniş yayılım). Tüm adlar uydurmadır.
 */
export function egriDolgusuEkle(dok: any, { ulke = 'TUR', kademe = 1, kulupSayisi = 44 } = {}): any {
  const n = dok.nations.find((x: any) => x.code === ulke);
  const lig = n.leagues.find((l: any) => l.tier === kademe);
  let no = 900000;
  for (let c = 0; c < kulupSayisi; c++) {
    const oyuncular: any[] = [];
    for (const [ince, kaba, adet, kod] of INCE_DOLGU) {
      for (let i = 0; i < adet; i++) {
        no += 1;
        const attrs = Array.from({ length: 53 }, (_, j) => 60 + ((no * 37 + j * 53 + c * 11 + i * 7) % 121));
        oyuncular.push({
          key: `dolgu:${ince.toLowerCase()}${c}-${i}`, first: 'Dolgu', last: `${ince}${c}x${i}`, line: kaba, pos: null, alt: [], nat: ulke, born: 1995, bd: '01-01', no: null,
          givenAttrs: [], profBasis: null, imported: [], hasStats: false, deal: false,
          game: { id: no, ca: 90 + ((no * 13) % 60) - i * 4, pa: 150, attrs, clubId: 0, birth: -9000, posFam: (dok.esit?.posKeys ?? []).map(() => 0), bestPos: kod, foot: 0, height: 180, weight: 75, injuryProne: 40, olculenPaket: [], habits: [], prof: null, wage: 20000, wageKaynak: 'tahmin', wageTahmin: 20000, value: 1000000, gridV: null, gridW: null },
        });
      }
    }
    lig.clubs.push({ key: `${ulke}|${kademe}|Dolgu Klup ${c}`, id: 880000 + c, gameId: 880000 + c, name: `Dolgu Klup ${c}`, city: 'Sehir', rep: 3000, players: oyuncular });
  }
  return dok;
}
