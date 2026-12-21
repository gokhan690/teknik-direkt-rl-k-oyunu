/** Reyting testlerinin ortak (SENTETİK) yardımcıları: ham istatistik, sezon kaydı ve gerçekçi biçimli oyun özellik havuzu. Gerçek ad/veri yoktur. */
/* eslint-disable @typescript-eslint/no-explicit-any */

export const BASLANGIC = new Date(Date.UTC(2026, 6, 1));
export const INCE_KOD: [string, string, number, string][] = [['GK', 'G', 1, 'GK'], ['CB', 'D', 4, 'DC'], ['FB', 'D', 3, 'DL'], ['DM', 'M', 2, 'DM'], ['CM', 'M', 3, 'MC'], ['WM', 'M', 3, 'ML'], ['AM', 'M', 2, 'AMC'], ['ST', 'F', 3, 'ST']];

export function ham(R: any, o: Record<string, any>) {
  const min = o.min as number;
  const s = {
    games: { minutes: min, appearences: Math.max(1, Math.round(min / 80)), lineups: Math.round(min / 90), position: o.poz ?? 'Attacker', rating: String(o.puan ?? 6.8) },
    goals: { total: o.gol ?? 0, assists: o.asist ?? 0, saves: o.kurt ?? 0, conceded: o.yen ?? 0 }, shots: { total: o.sut ?? 0, on: o.isabet ?? 0 },
    passes: { total: o.pas ?? 600, key: o.kilit ?? 0, accuracy: o.pasAcc ?? 78 }, tackles: { total: o.mud ?? 20, blocks: 0, interceptions: o.pasArasi ?? 5 },
    duels: { total: o.ikili ?? 200, won: o.ikiliK ?? 100 }, dribbles: { attempts: o.cal ?? 40, success: o.calB ?? 20 }, fouls: { drawn: o.faulA ?? 0, committed: o.faul ?? 20 },
    cards: { yellow: o.sari ?? 3, yellowred: 0, red: 0 }, penalty: { scored: o.penGol ?? 0, missed: o.penKac ?? 0, saved: 0 },
  };
  return R.hamSayilar(s);
}

/** Sezon kaydı: `golOr90` penaltısız gol/90; şut ve isabet ayrıca verilebilir. */
export function kayit(R: any, yil: number, min: number, golOr90: number, extra: Record<string, any> = {}, sinif = 'A', poz = 'Attacker', tur = 'lig') {
  const gol = Math.round((golOr90 * min) / 90);
  return { sezon: yil, ligId: 1, sinif, tur, grupApi: poz, takimId: 1, takimAdi: 'T', ham: ham(R, { min, gol, sut: Math.round((min / 90) * 3), isabet: Math.round((min / 90) * 1.2), poz, ...extra }) };
}

/**
 * Oyun özellik havuzu: her sınıf için `kulupSayisi` kulüp, kulüp başına çekirdek kadro (ince grup başına CEKIRDEK kadar oyuncu). Bir oyuncunun bütün özellikleri
 * `aralik[0] + (aralik[1] − aralik[0]) × q` (q kulüpler ve oyuncular arasında düzgün 0..1); böylece eğri düzgündür ve beklenen değer bilinir.
 */
export function havuz(aralik: Record<string, [number, number]> = { A: [60, 180] }, kulupSayisi = 60) {
  const out: any[] = [];
  for (const [sinif, [lo, hi]] of Object.entries(aralik)) {
    for (let c = 0; c < kulupSayisi; c++) {
      for (const [, kaba, adet, kod] of INCE_KOD) {
        for (let i = 0; i < adet; i++) {
          const q = ((c * 7 + i * 13 + kod.charCodeAt(0) * 3) % kulupSayisi) / (kulupSayisi - 1);
          const v = Math.round(lo + (hi - lo) * q);
          out.push({ line: kaba, bestPos: kod, sinif, kulupKey: `${sinif}${c}`, game: { attrs: Array.from({ length: 53 }, () => v), ca: Math.round(lo + (hi - lo) * q) } });
        }
      }
    }
  }
  return out;
}

export const duzOyun = (extra: Record<string, any> = {}) => ({ line: 'F', bestPos: 'ST', attrs: Array.from({ length: 53 }, () => 100), ca: 100, profBasis: null, givenAttrs: [], imported: [], olculenPaket: [], ...extra });
