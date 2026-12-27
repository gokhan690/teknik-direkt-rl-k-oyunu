/**
 * Kıta kupalarının kuruluş planı (kıta havuzlu dünya, 2026/27 düzeni): hangi kulüp hangi kupaya hangi turdan girer,
 * her turda kaç eşleşme oynanır ve elenen nereye düşer. Saf hesaptır: kupayı kuran `comp/cup.ts` ile yeni oyun
 * ekranının önizlemesi (`europeShape`) aynı plandan okur.
 *
 * Düzen: üst kupada iki yol vardır (şampiyonlar ve lig sırası); play-off'tan önce üç ön eleme turu oynanır. Zayıf
 * ülkenin kulübü birinci, güçlü ülkeninki üçüncü turdan girer. Elenen, resmî düzendeki gibi bir alt kupaya düşer:
 * - üst kupa 1. tur → alt kupanın play-off'u; 2. tur → orta kupanın 3. turu; 3. tur şampiyonlar yolu → orta kupanın
 *   play-off'u, lig yolu → orta kupanın lig aşaması; play-off → orta kupanın lig aşaması;
 * - orta kupanın bütün ön turları → alt kupanın play-off'u; play-off → alt kupanın lig aşaması.
 *
 * Hesap tek bir sayımdan çıkar: her eşleşme bir kulüp eler, lig aşamasında `phaseSize` yer vardır. Kupaya giren (kendi
 * kulüpleri ve üstten düşenler) eksi yer sayısı kadar eşleşme oynanır; önce play-off dolar, artanı ön turlara yayılır.
 * Kulüp azsa ön turlar, sonra play-off kendiliğinden küçülür.
 */
import { BALANCE } from '../balance';
import type { ClubId } from '../model/state';

const C = BALANCE.cup;

/** Bir kupanın kurulabilmesi için en az takım. */
export const PLAN_MIN_CLUBS = 8;
/** Giriş basamağı: 4 lig aşaması, 3 play-off, 2 üçüncü tur, 1 ikinci tur, 0 birinci tur. */
export const LEVEL = { league: 4, playoff: 3 } as const;
/** Düşülen aşama (`EuroPre.to`): 1 lig aşaması, 0 play-off, −n o kupanın n'inci ön turu (fikstürün `round` ölçeği). */
export const DROP = { league: 1, playoff: 0 } as const;

/**
 * Erişim satırındaki harfin karşılığı: [kupa (0 üst, 1 orta, 2 alt), giriş basamağı]. Büyük harf doğrudan lig aşamasıdır.
 * M ve Q, unvan sahiplerinin boşalan yerinden doğrudan girenlerdir (gerçekte katsayısı en yüksek kulüp): unvan sahibi
 * ligden yer alamadıysa önce onlar ön elemeye döner. K / k / h / g / f ulusal kupa şampiyonunun yeridir.
 */
const LETTERS: Readonly<Record<string, readonly [number, number]>> = {
  A: [0, 4], M: [0, 4], Q: [0, 4], a: [0, 3], m: [0, 3], q: [0, 2], r: [0, 1], p: [0, 0],
  B: [1, 4], K: [1, 4], b: [1, 3], k: [1, 3], h: [1, 2], t: [1, 1], g: [1, 1], f: [1, 0],
  C: [2, 4], c: [2, 3],
};
/** Ulusal kupa şampiyonunun yerini gösteren harfler. */
export const CUP_WINNER_LETTERS = /[Kkhgf]/;

/** Erişim satırı harfinin kupası (0 üst, 1 orta, 2 alt; tanınmayan harf −1). */
export function accessCup(ch: string): number {
  return LETTERS[ch]?.[0] ?? -1;
}

/** Bir ülkenin erişim satırından bir kulübe düşen yer. */
export interface EuroSlot {
  club: ClubId;
  cup: number;
  level: number;
  /** Üst kupada şampiyonlar yolu (ülkesinin lig şampiyonu); öbürleri lig yolundadır. */
  champ: boolean;
  /** Unvan sahibine yer açılırken önce kim iner (büyük olan önce; 0 sıradan yer). */
  swing: number;
}

/** Satırın `index` numaralı harfinden doğan yer; kupa harfi değilse null. */
export function slotOf(ch: string, index: number, club: ClubId): EuroSlot | null {
  const at = LETTERS[ch];
  if (!at) return null;
  return { club, cup: at[0], level: at[1], champ: at[0] === 0 && index === 0, swing: ch === 'M' ? 2 : ch === 'Q' ? 1 : 0 };
}

/** Play-off'tan önceki bir ön tur: turda ilk kez giren kulüpler, eşleşme sayısı ve elenenin gideceği yer. */
export interface EuroPre {
  enter: ClubId[];
  size: number;
  /** Şampiyonlar yolunun eşleşmesi (turun ilk `champs` eşleşmesi); kalanı lig yoludur. Tek yollu turda `size`. */
  champs: number;
  /** Elenen nereye düşer: [kupa sırası, aşama] şampiyonlar yolu, ardından [kupa sırası, aşama] lig yolu (−1: elenir). */
  to: number[];
}

/** Bir kupanın planı. */
export interface EuroPlan {
  /** Doğrudan lig aşamasına giren ve play-off'a doğrudan giren kulüpler. */
  direct: ClubId[];
  qual: ClubId[];
  /** Şampiyonlar yolundakiler (play-off ve ön turlar); yol ayrımı yoksa boş. */
  champs: ClubId[];
  /** Play-off eşleşmesi ve lig aşamasındaki takım sayısı. */
  ties: number;
  size: number;
  pre: EuroPre[];
  /** Üst kupaların ön turlarından bu kupaya düşecek kulüp sayısı (kurası onları bekler). */
  arrivals: number;
}

/** Üstten gelenler: doğrudan lig aşamasına, play-off'a ve son ön tura düşenler. */
interface Incoming {
  league: number;
  po: number;
  pre: number;
}

/** Ön turların boyu: play-off'a doğrudan giren `own - n` kulüpten sonra kalan `n` kulüp ve üstten düşenler. */
interface PreFit {
  n: number;
  /** Tur başına eşleşme, oynanış sırasıyla (en çok üç tur). */
  sizes: number[];
}

/**
 * Play-off'ta `ties` eşleşme varken ön turların planı. `own` lig aşamasına doğrudan girmeyen kulüp, `poWant` play-off'a
 * doğrudan girmesi istenen kulüp sayısıdır (tutmuyorsa en yakın sayı seçilir). Bay geçen olmaz: turdaki herkes oynar.
 */
function fitPre(own: number, poWant: number, po: number, pre: number, ties: number): PreFit | null {
  const extra = own + po + pre - 2 * ties;
  const base = own - poWant;
  for (let d = 0; d <= own; d++) {
    for (const n of d === 0 ? [base] : [base - d, base + d]) {
      if (n < 0 || n > own) continue;
      const adv = 2 * ties - po - (own - n);
      if (adv < 1 || adv > extra) continue;
      const left = extra - adv;
      if (left === 0) return { n, sizes: [adv] };
      const second = Math.min(left, Math.floor((2 * left + 2) / 3), 2 * adv - pre);
      const first = left - second;
      if (second < 1 || first > 2 * second) continue;
      return { n, sizes: first > 0 ? [first, second, adv] : [second, adv] };
    }
  }
  return null;
}

/** Ön tur kulüpleri (güçlüden zayıfa) turlara dağılır: son tura en güçlüler, ilk tura en zayıflar girer. */
function spread(clubs: readonly ClubId[], sizes: readonly number[], arrivals: number): ClubId[][] {
  const out: ClubId[][] = sizes.map(() => []);
  let at = 0;
  for (let j = sizes.length - 1; j >= 0; j--) {
    const need = 2 * sizes[j]! - (j > 0 ? sizes[j - 1]! : 0) - (j === sizes.length - 1 ? arrivals : 0);
    out[j] = clubs.slice(at, at + need);
    at += need;
  }
  return out;
}

const ids = (slots: readonly EuroSlot[]): ClubId[] => slots.map((s) => s.club);

/** Doğrudan yer sayısı `count` olacak biçimde ayırır: fazlası play-off'a ya da üçüncü tura iner, eksiği sıradakiyle dolar. */
function splitDirect(own: readonly EuroSlot[], count: number): { direct: EuroSlot[]; rest: EuroSlot[] } {
  const direct = own.filter((s) => s.level === LEVEL.league);
  const rest = own.filter((s) => s.level !== LEVEL.league);
  while (direct.length > count) {
    let at = direct.length - 1;
    for (let i = 0; i < direct.length; i++) if (direct[i]!.swing > direct[at]!.swing) at = i;
    const slot = direct.splice(at, 1)[0]!;
    rest.push({ ...slot, level: slot.cup === 0 && !slot.champ ? LEVEL.playoff - 1 : LEVEL.playoff });
    // İnen kulüp basamağının başına geçer (ülkesi o basamaktakilerden yukarıdadır).
    rest.unshift(rest.pop()!);
  }
  rest.sort((a, b) => b.level - a.level);
  while (direct.length < count && rest.length > 0) direct.push(rest.shift()!);
  return { direct, rest };
}

/** Üst kupanın iki yolu: play-off eşleşmelerinin paylaşımı ve ön turlar; iki yol kurulamıyorsa null. */
function twoPaths(rest: readonly EuroSlot[], ties: number): { qual: EuroSlot[]; pre: EuroPre[] } | null {
  const champs = rest.filter((s) => s.champ);
  const league = rest.filter((s) => !s.champ);
  const fit = (path: readonly EuroSlot[], share: number, poWant: number): PreFit | null =>
    path.length === 2 * share ? { n: 0, sizes: [] } : fitPre(path.length, Math.min(poWant, path.length), 0, 0, share);
  for (let d = 0; d < ties; d++) {
    for (const share of d === 0 ? [C.leagueTies] : [C.leagueTies - d, C.leagueTies + d]) {
      if (share < 1 || share >= ties || 2 * share > league.length || 2 * (ties - share) > champs.length) continue;
      const a = fit(champs, ties - share, C.poDirect[0]!);
      const b = fit(league, share, 0);
      if (!a || !b) continue;
      const rounds = Math.max(a.sizes.length, b.sizes.length);
      const enterA = spread(ids(champs.slice(champs.length - a.n)), a.sizes, 0);
      const enterB = spread(ids(league.slice(league.length - b.n)), b.sizes, 0);
      const pre: EuroPre[] = [];
      for (let j = 0; j < rounds; j++) {
        const x = j - (rounds - a.sizes.length);
        const y = j - (rounds - b.sizes.length);
        const own = x >= 0 ? a.sizes[x]! : 0;
        pre.push({ enter: [...(x >= 0 ? enterA[x]! : []), ...(y >= 0 ? enterB[y]! : [])], size: own + (y >= 0 ? b.sizes[y]! : 0), champs: own, to: [] });
      }
      return { qual: [...champs.slice(0, champs.length - a.n), ...league.slice(0, league.length - b.n)], pre };
    }
  }
  return null;
}

/** Tek yollu kupa ya da turlar. */
function onePath(rest: readonly EuroSlot[], poWant: number, inc: Incoming, ties: number): { qual: EuroSlot[]; pre: EuroPre[] } | null {
  const fit = fitPre(rest.length, Math.min(poWant, rest.length), inc.po, inc.pre, ties);
  if (!fit) return null;
  const enter = spread(ids(rest.slice(rest.length - fit.n)), fit.sizes, inc.pre);
  return { qual: rest.slice(0, rest.length - fit.n), pre: fit.sizes.map((size, j) => ({ enter: enter[j]!, size, champs: size, to: [] })) };
}

/** Kupanın planı verilen kulüplerle tutuyorsa kurar; tutmuyorsa null (çağıran bir kulüp eksiltip yeniden dener). */
function tryCup(k: number, own: readonly EuroSlot[], inc: Incoming): EuroPlan | null {
  const arrivals = inc.po + inc.pre;
  const total = own.length + arrivals;
  let size = Math.min(C.phaseSize, inc.league + total);
  size -= size % 2;
  const seats = size - inc.league;
  if (size < PLAN_MIN_CLUBS || seats < 0) return null;
  const out = total - seats;
  const ties = Math.min(out, C.poTies[k]!, seats);
  // Eleme gerekmiyor: herkes (üstten düşenler dahil) doğrudan lig aşamasındadır.
  if (out === 0) return { direct: ids(own), qual: [], champs: [], ties: 0, size, pre: [], arrivals };
  if (ties === 0 || seats - ties > own.length) return null;
  const { direct, rest } = splitDirect(own, seats - ties);
  const plan = (qual: readonly EuroSlot[], pre: EuroPre[], paths: boolean): EuroPlan => ({
    direct: ids(direct), qual: ids(qual), champs: paths ? ids(rest.filter((s) => s.champ)) : [], ties, size, pre, arrivals,
  });
  if (out === ties) return plan(rest, [], k === 0);
  // Alt kupada ön tur yoktur: dünyadaki kulüpler oradan önceki turlara yetmez (gerçekte üç tur daha oynanır).
  if (k === 2) return null;
  if (k === 0) {
    const two = twoPaths(rest, ties);
    if (two) return plan(two.qual, two.pre, true);
  }
  const one = onePath(rest, C.poDirect[k]!, inc, ties);
  return one ? plan(one.qual, one.pre, false) : null;
}

/** Kupayı en az kulübü dışarıda bırakarak kurar. `inc` üstten düşenleri nasıl aldığını da söyler (güncellenir). */
function planCup(k: number, slots: readonly EuroSlot[], inc: Incoming): EuroPlan | null {
  if (inc.league + slots.length + inc.po + inc.pre < PLAN_MIN_CLUBS) return null;
  const own = [...slots].sort((a, b) => b.level - a.level);
  const ways: Incoming[] = [inc];
  // Son ön tura düşecekler orada yer bulamazsa play-off'a, orada da bulamazsa kupaya giremez (elenirler).
  if (inc.pre > 0) ways.push({ league: inc.league, po: inc.po + inc.pre, pre: 0 });
  const attempt = (list: readonly Incoming[]): EuroPlan | null => {
    for (let cut = 0; cut <= own.length; cut++) {
      for (const way of list) {
        const plan = tryCup(k, own.slice(0, own.length - cut), way);
        if (!plan) continue;
        inc.po = way.po;
        inc.pre = way.pre;
        return plan;
      }
    }
    return null;
  };
  return attempt(ways) ?? (inc.po + inc.pre > 0 ? attempt([{ league: inc.league, po: 0, pre: 0 }]) : null);
}

/**
 * Üç kupanın planı, üstten alta. Kurulamayan kupada durur (alttakiler de kurulmaz). `slots` ülke sırasıyla dizilidir:
 * aynı basamakta üst sıradaki ülkenin kulübü önce gelir.
 */
export function planEurope(slots: readonly EuroSlot[]): EuroPlan[] {
  const out: EuroPlan[] = [];
  const inc: Incoming[] = [0, 1, 2].map(() => ({ league: 0, po: 0, pre: 0 }));
  /** Kurulan kupaya üstten düşenlerin istenen yerleri: [hangi kupa, tur, yol, istenen yer]. */
  const want: { from: EuroPre; path: number; cup: number; place: 'pre' | 'po' | 'league' }[] = [];
  const asked = [0, 1, 2].map(() => 0);
  for (let k = 0; k < 3; k++) {
    asked[k] = inc[k]!.po + inc[k]!.pre;
    const plan = planCup(k, slots.filter((s) => s.cup === k), inc[k]!);
    if (!plan) break;
    out.push(plan);
    plan.pre.forEach((round, j) => {
      const left = plan.pre.length - 1 - j;
      const league = round.size - round.champs;
      const drop = (path: number, count: number, cup: number, place: 'pre' | 'po' | 'league'): void => {
        want.push({ from: round, path, cup, place });
        inc[cup]![place] += count;
      };
      if (k === 0 && left === 0) {
        drop(0, round.champs, 1, 'po');
        drop(1, league, 1, 'league');
      } else if (k === 0 && left === 1) {
        drop(0, round.champs, 1, 'pre');
        drop(1, league, 1, 'pre');
      } else {
        drop(0, round.champs, 2, 'po');
        drop(1, league, 2, 'po');
      }
    });
    if (k < 2) inc[k + 1]!.league += plan.ties;
  }
  for (const w of want) {
    const lower = out[w.cup];
    const refused = lower !== undefined && w.place !== 'league' && asked[w.cup]! > 0 && inc[w.cup]!.po + inc[w.cup]!.pre === 0;
    let stage: number = DROP.league;
    if (lower && w.place === 'pre' && inc[w.cup]!.pre > 0 && lower.pre.length > 0) stage = -lower.pre.length;
    else if (lower && w.place !== 'league' && lower.ties > 0) stage = DROP.playoff;
    w.from.to[w.path * 2] = lower && !refused ? w.cup : -1;
    w.from.to[w.path * 2 + 1] = stage;
  }
  return out;
}
