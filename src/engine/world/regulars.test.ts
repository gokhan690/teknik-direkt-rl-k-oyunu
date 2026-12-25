import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import type { PackLine, PackSquadPlayer } from '../datapack/schema';
import { isRegular, preferRegulars, seasonApps } from './regulars';

const W = BALANCE.world;
const CLUB = 'Deneme SK';

function man(last: string, pos: PackLine, ovr: number, extra: Partial<PackSquadPlayer> = {}): PackSquadPlayer {
  return { first: 'A', last, pos, ovr, ...extra };
}
const rank = (a: PackSquadPlayer, b: PackSquadPlayer) => (b.ovr ?? 50) - (a.ovr ?? 50) || (a.last < b.last ? -1 : 1);

/** 26 kişilik kadro: 3 kaleci, 8 savunma, 9 orta saha, 6 hücum; güç 90'dan birer birer iner. */
function squad(): PackSquadPlayer[] {
  const lines: PackLine[] = ['G', 'D', 'D', 'D', 'D', 'M', 'M', 'M', 'F', 'F', 'F', 'D', 'D', 'M', 'M', 'M', 'F', 'D', 'M', 'F', 'D', 'M', 'G', 'M', 'F', 'G'];
  return lines.map((pos, i) => man(`K${String(i).padStart(2, '0')}`, pos, 90 - i));
}
const NAMES = squad().map((e) => e.last);
/** Kadrodakilerden yalnız `loose` adlıların bu sezonu ve kanıtı bilinmez; gerisi kanıtlıdır (yer vermez), maçı `apps` ile verilmedikçe. */
const swap = (kept: PackSquadPlayer[], out: PackSquadPlayer[], apps: Record<string, number>, loose: string[] = [], guarded: PackSquadPlayer[] = []) =>
  preferRegulars({
    kept, out, guarded, apps: (e) => apps[e.last] ?? null, proven: (e) => NAMES.includes(e.last) && !loose.includes(e.last), level: (e) => e.ovr ?? 50, rank,
  });
/** Kadrodan çıkanların adları. */
const gone = (kept: PackSquadPlayer[], next: PackSquadPlayer[]) => kept.filter((e) => !next.includes(e)).map((e) => e.last);

describe('bu sezon düzenli oynayan oyuncu kadroya girer', () => {
  it('aynı hatta hiç oynamamış en zayıf yedeğin yerine geçer; kadro boyu değişmez', () => {
    const kept = squad();
    const regular = man('Genç', 'M', 55);
    const next = swap(kept, [regular], { Genç: 12, K21: 0, K18: 0, K23: W.regularApps });
    expect(next).toHaveLength(26);
    expect(next).toContain(regular);
    expect(gone(kept, next)).toEqual(['K21']); // iki "0 maç" arasında zayıf olan; düzenli oynayan K23 daha zayıf ama yer vermez
  });

  it('en güçlü `regularCore` oyuncu hiç oynamamış olsa da çıkmaz; kiralık yuvası da o sıraya sayılır', () => {
    const kept = squad();
    const regular = man('Genç', 'M', 65);
    const apps: Record<string, number> = { Genç: 12 };
    kept.forEach((e, i) => { apps[e.last] = i < W.regularCore ? 0 : 9; });
    expect(swap(kept, [regular], apps)).toEqual(kept);
    // Sıranın sonuncusu ancak ondan güçlü bir kiralık gelince çekirdek dışına düşer.
    expect(gone(kept, swap(kept, [regular], apps, [], [man('Kiralık', 'F', 80)]))).toEqual([kept[W.regularCore - 1]!.last]);
  });

  it('sıra: oynamayan ya da bilinmeyen, sonra çok daha az oynamış olan; kanıtlı oyuncu yerinde kalır', () => {
    const kept = squad();
    const regular = man('Genç', 'M', 55);
    expect(gone(kept, swap(kept, [regular], { Genç: 9, K18: 1, K23: 0 }))).toEqual(['K23']);
    expect(gone(kept, swap(kept, [regular], { Genç: 9, K23: 1 }, ['K21']))).toEqual(['K21']); // K23 daha zayıf ama bir maçı var
    expect(gone(kept, swap(kept, [regular], { Genç: 9, K18: W.benchApps }))).toEqual(['K18']);
    // Oynamış yedek, düzenli oynuyor olsa bile, ancak üç katı ve daha çok oynamış olana yer verir.
    const more = W.benchApps + 1;
    expect(swap(kept, [regular], { Genç: more * W.benchShare - 1, K18: more })).toEqual(kept);
    expect(gone(kept, swap(kept, [regular], { Genç: more * W.benchShare, K18: more }))).toEqual(['K18']);
    expect(swap(kept, [regular], { Genç: W.regularApps * W.benchShare - 1, K18: W.regularApps })).toEqual(kept);
    expect(gone(kept, swap(kept, [regular], { Genç: W.regularApps * W.benchShare, K18: W.regularApps }))).toEqual(['K18']);
  });

  it('dördüncü kaleci saha oyuncusuna yer verir, üç kaleci kalır', () => {
    const kept = [...squad().slice(0, 25), man('Yedek', 'G', 66), man('Dördüncü', 'G', 60)].filter((e) => e.last !== 'K24');
    const regular = man('Genç', 'M', 55);
    expect(kept.filter((e) => e.pos === 'G')).toHaveLength(W.lineMin.G + 1);
    expect(gone(kept, swap(kept, [regular], { Genç: 9, Dördüncü: 0, Yedek: 0 }))).toEqual(['Dördüncü']);
    expect(gone(kept, swap(kept, [regular, man('Öbür', 'M', 54)], { Genç: 9, Öbür: 8, Dördüncü: 0, Yedek: 0 }))).toEqual(['Dördüncü']);
  });

  it('kendi hattında yer veren yoksa başka hattın yedeği çıkar; o hat en az sayının altına inmez, kaleci ile saha oyuncusu yer değiştirmez', () => {
    const kept = squad(); // 3 kaleci, 8 savunma, 9 orta saha, 6 hücum
    const regular = man('Genç', 'D', 55);
    expect(gone(kept, swap(kept, [regular], { Genç: 9, K24: 0 }))).toEqual(['K24']);
    // Aynı hat önce gelir: başka hattaki yedek ancak `lineCost`tan çok zayıfsa öne geçer.
    expect(gone(kept, swap(kept, [regular], { Genç: 9, K24: 0, K20: 0 }))).toEqual(['K20']);
    // Savunma en az sayıda: orta sahaya gelen oyuncu için savunmacı çıkmaz.
    expect(kept.filter((e) => e.pos === 'D')).toHaveLength(W.lineMin.D);
    expect(swap(kept, [man('Orta', 'M', 55)], { Orta: 9, K20: 0 })).toEqual(kept);
    // İkinci hücumcu çıkarsa hücum en az sayının altına inerdi.
    expect(gone(kept, swap(kept, [regular, man('Öbür', 'D', 54)], { Genç: 9, Öbür: 8, K24: 0, K19: 0 }))).toEqual(['K24']);
    expect(swap(kept, [regular], { Genç: 9, K22: 0, K25: 0 })).toEqual(kept);
    expect(swap(kept, [man('Eldiven', 'G', 55)], { Eldiven: 9, K20: 0, K24: 0 })).toEqual(kept);
  });

  it('kendinden çok güçlü bir yedeğin yerini almaz; sınır oynadığı maç kadar genişler', () => {
    const kept = squad();
    const spare = kept.find((e) => e.last === 'K21')!;
    for (const apps of [W.regularApps, 12]) {
      expect(gone(kept, swap(kept, [man('Genç', 'M', spare.ovr! - W.regularGap - apps)], { Genç: apps, K21: 0 }))).toEqual(['K21']);
      expect(swap(kept, [man('Genç', 'M', spare.ovr! - W.regularGap - apps - 1)], { Genç: apps, K21: 0 })).toEqual(kept);
    }
  });

  it('az oynayan ya da maçı bilinmeyen oyuncu kimsenin yerini almaz; çok oynayan önce yerleşir', () => {
    const kept = squad();
    expect(swap(kept, [man('Az', 'M', 60), man('Yok', 'M', 61)], { Az: W.regularApps - 1, K21: 0 })).toEqual(kept);
    const next = swap(kept, [man('Beş', 'F', 70), man('On', 'F', 50)], { Beş: 5, On: 10, K24: 0, K16: 8, K19: 7 });
    expect(next.map((e) => e.last)).toContain('On');
    expect(next.map((e) => e.last)).not.toContain('Beş'); // tek boş yer vardı
    expect(isRegular(W.regularApps)).toBe(true);
    expect(isRegular(null)).toBe(false);
  });

  it('sonuç girdi sırasına bağlı değildir', () => {
    const kept = squad();
    const out = [man('Bir', 'M', 55), man('İki', 'M', 55), man('Üç', 'D', 50)];
    const apps = { Bir: 8, İki: 8, Üç: 6, K21: 0, K20: 0, K24: 0 };
    const a = swap(kept, out, apps).map((e) => e.last).sort();
    const b = swap([...kept].reverse(), [...out].reverse(), apps).map((e) => e.last).sort();
    expect(b).toEqual(a);
    expect(gone(kept, swap(kept, out, apps))).toHaveLength(3);
  });
});

describe('bu sezonun lig maçı', () => {
  it('sezon satırı ya da bu sezonun kulüp satırı okunur; ikisi varsa büyüğü', () => {
    const line = 'ansiklopedi-kariyer 2026-11-12 3;2026 lig 7 1;2025 lig 30 2';
    expect(seasonApps(man('A', 'M', 60, { sl: line }), CLUB, 2026)).toBe(7);
    expect(seasonApps(man('A', 'M', 60, { sl: line, car: [{ y: 2026, to: 2026, c: CLUB, a: 11, g: 1 }] }), CLUB, 2026)).toBe(11);
    expect(seasonApps(man('A', 'M', 60, { car: [{ y: 2026, to: 2026, c: CLUB, a: 0, g: 0 }] }), CLUB, 2026)).toBe(0);
  });

  it('ara transferde gelenin kariyer satırı geçen sezonun ikinci yarısını da içerir: sezon satırı geçerlidir, yoksa toplamın yarısı alınır', () => {
    const at = (a: number, extra: Partial<PackSquadPlayer>) => seasonApps(man('A', 'M', 60, { car: [{ y: 2026, c: CLUB, a, g: 0 }], ...extra }), CLUB, 2026);
    const line = (n: number) => ({ sl: `ansiklopedi-kariyer 2026-11-12 3;2026 lig ${n} 0` });
    const winter = { since: '2026-01-20' };
    expect(at(15, winter)).toBe(7);
    expect(at(15, { ...winter, ...line(4) })).toBe(4);
    expect(at(0, winter)).toBe(0);
    // Yazın gelende satır yalnız bu sezonundur.
    expect(at(15, { since: '2026-07-03' })).toBe(15);
    expect(at(15, { since: '2026-07-03', ...line(4) })).toBe(15);
    // Geliş günü bilinmese de bir yarı sezona sığmayan toplam bu sezonun olamaz.
    expect(at(W.halfApps, {})).toBe(W.halfApps);
    expect(at(28, {})).toBe(14);
    expect(at(28, line(16))).toBe(16);
    // Sezon satırı toplamla çelişecek kadar küçükse eskimiştir.
    expect(at(30, { ...winter, ...line(3) })).toBe(15);
  });

  it('eski kulübün ya da eski sezonun satırı sayılmaz; bilinmeyen sezon sıfır değildir', () => {
    expect(seasonApps(man('A', 'M', 60, { car: [{ y: 2026, to: 2026, c: 'Başka SK', a: 9, g: 0 }] }), CLUB, 2026)).toBeNull();
    expect(seasonApps(man('A', 'M', 60, { car: [{ y: 2023, to: 2026, c: CLUB, a: 80, g: 0 }] }), CLUB, 2026)).toBeNull();
    expect(seasonApps(man('A', 'M', 60), CLUB, 2026)).toBeNull();
  });
});
