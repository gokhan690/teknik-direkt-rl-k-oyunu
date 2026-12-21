/**
 * Oyun planları: her diziliş ve varyant için altı hazır plan (dengeli, atak, defans, rölanti, kontra, önde baskı).
 *
 * Plan bir tablo değil, bir kurucudur: ortak kurallar mevkinin türüne (stoper, bek, kanat beki, ön libero, merkez,
 * kenar orta saha, 10 numara, kanat, forvet), hangi yanda durduğuna (yüklenen kanat / uzak kanat) ve çevresinde
 * kimlerin olduğuna bakar; dizilişe özgü birkaç satır (`CHARACTER`) o dizilişin karakterini verir. 132 hazır
 * plan elle yazılmış 132 tablo değildir.
 *
 * Maç motoru plan adını bilmez: yalnızca planın taktiğe yazdığı görevleri, talimatları, hareketleri ve takım
 * ayarlarını okur. Bu yüzden hiçbir plana "adı için" gol, güç ya da galibiyet payı verilmez.
 *
 * Dengeli plan `createTactic` çıktısıyla aynıdır (varsayılan roller, bütün ayarlar ortada).
 */

import { P as P_i, POS_LINE as POS_LINE_i } from '../model/attrs';
import type { Duty, Tactic, TacticSlot } from '../model/state';
import { FORMATIONS as FORMATIONS_i, layoutOf as layoutOf_i, variantCount as variantCount_i, variantMove as variantMove_i, type FormationSlot } from './formations';
import { defaultDuty as defaultDuty_i, defaultRole as defaultRole_i, roleAllowed as roleAllowed_i, ROLES as ROLES_i } from './roles';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const P = P_i;
const POS_LINE = POS_LINE_i;
const FORMATIONS = FORMATIONS_i;
const layoutOf = layoutOf_i;
const variantCount = variantCount_i;
const variantMove = variantMove_i;
const defaultDuty = defaultDuty_i;
const defaultRole = defaultRole_i;
const roleAllowed = roleAllowed_i;
const ROLES = ROLES_i;

export const PLAN = { custom: -1, balanced: 0, attack: 1, defend: 2, hold: 3, counter: 4, press: 5 } as const;
export const PLAN_KEYS: readonly string[] = ['balanced', 'attack', 'defend', 'hold', 'counter', 'press'];
export const PLAN_COUNT = PLAN_KEYS.length;

/** Planın yazdığı takım ayarları (Tactic alan adlarıyla). */
export interface PlanDials {
  mentality: number;
  tempo: number;
  width: number;
  pressing: number;
  defLine: number;
  passing: number;
  focus: number;
  flank: number;
  counter: number;
  counterPress: number;
  offsideTrap: number;
  risk: number;
  outlet: number;
}

export const DIAL_KEYS: readonly (keyof PlanDials)[] = [
  'mentality', 'tempo', 'width', 'pressing', 'defLine', 'passing', 'focus', 'flank', 'counter', 'counterPress',
  'offsideTrap', 'risk', 'outlet',
];

export interface PlanSlot {
  role: number;
  duty: Duty;
  /** [şut, dripling, riskli pas] */
  ins: number[];
  /** [ileri koşu, genişlik, geri dönüş, pres] */
  mv: number[];
}

/** Planın kilit oyuncuları (mevki indeksleri; yoksa -1). */
export interface PlanActors {
  /** İlk presi yapan. */
  presser: number;
  /** Top kazanılınca ilk pasın hedefi. */
  target: number;
  /** Savunmanın arkasına ilk koşan (yoksa -1). */
  runner: number;
  /** Genişliği sağlayanlar (sol, sağ; yan başına en fazla bir oyuncu). */
  width: number[];
  /** Hücumda geride kalanlar (kaleci hariç). */
  rest: number[];
}

export interface PlanOutput {
  formation: number;
  variant: number;
  plan: number;
  mirror: number;
  dials: PlanDials;
  slots: PlanSlot[];
  actors: PlanActors;
  /** Planın en büyük riski (i18n: tactic.plan.risk.<anahtar>). */
  risk: string;
}

// ---------------------------------------------------------------------------------------------
// Takım ayarları

const DIALS: readonly PlanDials[] = [
  /* dengeli */ { mentality: 3, tempo: 2, width: 2, pressing: 2, defLine: 2, passing: 2, focus: 0, flank: 0, counter: 0, counterPress: 0, offsideTrap: 0, risk: 2, outlet: 0 },
  // Atak: daha çok adam ileride ve riskli pas; pres en yükseğe çıkmaz.
  /* atak */ { mentality: 4, tempo: 2, width: 2, pressing: 2, defLine: 2, passing: 2, focus: 0, flank: 0, counter: 0, counterPress: 0, offsideTrap: 0, risk: 3, outlet: 0 },
  // Defans: dar ve geride; rakip daha rahat basar.
  /* defans */ { mentality: 2, tempo: 2, width: 1, pressing: 1, defLine: 1, passing: 2, focus: 0, flank: 0, counter: 0, counterPress: 0, offsideTrap: 0, risk: 2, outlet: 0 },
  // Rölanti: yavaş tempo, kısa ve güvenli pas, az pres; hat geri çekilmez (0-0'da da oynanır).
  /* rölanti */ { mentality: 3, tempo: 1, width: 2, pressing: 1, defLine: 2, passing: 1, focus: 0, flank: 0, counter: 0, counterPress: 0, offsideTrap: 0, risk: 1, outlet: 0 },
  // Kontra: rakibi orta alanda karşılar, topu kazanınca dikine oynar.
  /* kontra */ { mentality: 2, tempo: 3, width: 2, pressing: 2, defLine: 2, passing: 2, focus: 0, flank: 0, counter: 1, counterPress: 0, offsideTrap: 0, risk: 3, outlet: 1 },
  // Önde baskı: yüksek hat, yoğun pres, top kaybında karşı baskı.
  /* önde baskı */ { mentality: 3, tempo: 2, width: 2, pressing: 3, defLine: 3, passing: 2, focus: 0, flank: 0, counter: 0, counterPress: 1, offsideTrap: 1, risk: 2, outlet: 0 },
];

const RISK: readonly string[] = ['even', 'behindBack', 'pinned', 'blunt', 'closed', 'broken'];

// ---------------------------------------------------------------------------------------------
// Yerleşimin okunması

const KIND = { gk: 0, cb: 1, fb: 2, wb: 3, dm: 4, cm: 5, wm: 6, am: 7, w: 8, st: 9 } as const;
const KIND_OF: readonly number[] = [
  KIND.gk, KIND.fb, KIND.cb, KIND.fb, KIND.wb, KIND.wb, KIND.dm, KIND.wm, KIND.cm, KIND.wm, KIND.w, KIND.am, KIND.w, KIND.st,
];

/** Yan: -1 sol, 0 orta, 1 sağ. */
function sideOf(x: number): number {
  return x < 0.45 ? -1 : x > 0.55 ? 1 : 0;
}

interface Ctx {
  layout: readonly FormationSlot[];
  kind: number[];
  side: number[];
  /** Yüklenen kanat: -1 sol, 1 sağ. */
  strong: number;
  n: number[];
}

function context(formation: number, variant: number, mirror: number): Ctx {
  const layout = layoutOf({ formation, variant });
  const kind = layout.map((s) => KIND_OF[s.pos]!);
  const n = new Array<number>(10).fill(0);
  for (const k of kind) n[k]!++;
  return { layout, kind, side: layout.map((s) => sideOf(s.x)), strong: mirror === 1 ? 1 : -1, n };
}

/** Aynı türden oyuncular arasında bu mevki yüklenen kanada mı yakın (ikili ve üçlülerde "yakın" olan)? */
function near(c: Ctx, slot: number): boolean {
  const s = c.side[slot]!;
  if (s !== 0) return s === c.strong;
  // Ortadaki oyuncu: aynı türden başka biri yüklenen kanatta duruyorsa "yakın" o sayılır.
  for (let i = 0; i < 11; i++) if (i !== slot && c.kind[i] === c.kind[slot] && c.side[i] === c.strong) return false;
  return true;
}

function has(c: Ctx, kind: number, side: number): boolean {
  for (let i = 0; i < 11; i++) if (c.kind[i] === kind && c.side[i] === side) return true;
  return false;
}

// ---------------------------------------------------------------------------------------------
// Ortak kurallar

/** Kısa yazım: roller (ilk uygun olan), görev, hareket [koşu, genişlik, geri dönüş, pres], talimat [şut, dripling, risk]. */
type Rule = readonly [roles: readonly number[], duty: Duty, mv: readonly number[], ins?: readonly number[]];

const MID = [1, 1, 1, 1] as const;
const STAY = [0, 1, 2, 1] as const;
const CALM = [1, 0, 0] as const;

function generic(c: Ctx, slot: number, plan: number, outlet: number): Rule | null {
  const k = c.kind[slot]!;
  const s = c.side[slot]!;
  const strong = near(c, slot);
  const n = c.n;
  const centre = s === 0;
  // Yanında kenar hücumcusu olmayan dar dizilişlerde genişlik beklerden gelir.
  const narrow = n[KIND.wm]! + n[KIND.w]! === 0;
  const back3 = n[KIND.cb]! >= 3;
  // Arkasında bek ya da kanat beki var mı (yoksa o yanda genişlik bu oyuncudadır, içe daralamaz).
  const covered = has(c, KIND.fb, s) || has(c, KIND.wb, s);
  switch (plan) {
    case PLAN.attack:
      switch (k) {
        case KIND.fb:
          if (strong) return [[5], 2, [2, 2, 1, 1]];
          // Uzak bek dengeyi kurar; dar dizilişte genişliği o verir ama koşmaz.
          return narrow || back3 ? [[5], 1, [1, 2, 1, 1]] : [[4], 0, STAY];
        case KIND.wb:
          return strong ? [[5], 2, [2, 2, 1, 1]] : [[5], 1, [1, 2, 1, 1]];
        case KIND.dm:
          if (n[KIND.dm] === 1) return [[6], 0, STAY];
          // Çift ön libero: yüklenen kanattaki bekin arkasını kapatır, öbürü oyunu bağlar.
          return strong ? [[6], 0, STAY] : [[7], 1, MID];
        case KIND.cm:
          if (n[KIND.cm] === 1) return n[KIND.dm]! > 0 ? [[10], 2, [2, 1, 1, 1], [2, 1, 1]] : [[9], 1, MID];
          if (n[KIND.cm]! >= 3 && centre) return [[7], 0, STAY];
          if (strong) return n[KIND.dm]! > 0 || n[KIND.cm]! >= 3 ? [[9], 1, MID] : [[9], 1, [0, 1, 2, 1]];
          return [[10], 2, [2, 1, 1, 1], [2, 1, 1]];
        case KIND.wm:
          // Yanında kanat forveti varsa (3-4-3) ya da arkasında bek yoksa genişlik onundur.
          if (has(c, KIND.w, s) || !(has(c, KIND.fb, s) || has(c, KIND.wb, s))) return [[13, 12], strong ? 2 : 1, strong ? [2, 2, 1, 1] : [1, 2, 1, 1]];
          return strong ? [[12], 2, [2, 0, 1, 1]] : [[13, 12], 2, [1, 2, 1, 1]];
        case KIND.w:
          // Arkasından bindiren biri varsa içe girer; uzak kanatta bek dengede kalıyorsa çizgide kalır.
          if (has(c, KIND.wm, s) || has(c, KIND.wb, s) || strong) return [[14], 2, [2, 0, 1, 1], [2, 1, 1]];
          return [[13], 2, [1, 2, 1, 1]];
        case KIND.am:
          if (n[KIND.am] === 1) return n[KIND.st]! >= 2 ? [[11], 1, MID, [1, 1, 2]] : [[16], 2, [2, 1, 1, 1], [2, 1, 1]];
          return strong ? [[16], 2, [2, 1, 1, 1], [2, 1, 1]] : [[11], 1, MID, [1, 1, 2]];
        case KIND.st:
          if (n[KIND.st] === 1) return [[17], 2, MID, [2, 1, 1]];
          return strong ? [[18], 1, [0, 1, 1, 1]] : [[17], 2, [2, 1, 0, 1], [2, 1, 1]];
        default:
          return null;
      }
    case PLAN.defend:
      switch (k) {
        case KIND.fb:
          // Bekler birlikte çıkmaz.
          return strong ? [[4], 1, [1, 1, 2, 1]] : [[4], 0, STAY];
        case KIND.wb:
          return [[5], 0, strong ? [1, 1, 2, 1] : STAY];
        case KIND.dm:
          return n[KIND.dm] === 1 || strong ? [[6], 0, STAY] : [[8], 0, STAY];
        case KIND.cm:
          if (n[KIND.cm]! >= 3 && centre) return [[8], 0, STAY];
          return strong ? [[8, 9], 0, STAY] : [[9], n[KIND.cm] === 1 ? 0 : 1, STAY];
        case KIND.wm:
          // Geri üçlüde kenarlar savunma hattına iner.
          return back3 && !has(c, KIND.wb, s) && !has(c, KIND.fb, s) ? [[12], 0, [0, 2, 2, 1]] : [[12], 1, STAY];
        case KIND.w:
          return [[13], 1, STAY];
        case KIND.am:
          // Santrfor arkası rakibin oyun kurucusunu karşılar.
          return [[15], 1, n[KIND.am] === 1 ? [0, 1, 1, 2] : [0, 0, 1, 2]];
        case KIND.st:
          // Çıkış oyuncusu: yukarıda kalır, topu tutar.
          if (n[KIND.st] === 1 || strong) return [[18], 1, [0, 1, 0, 0]];
          return [[20], 1, [0, 1, 2, 1]];
        default:
          return null;
      }
    case PLAN.hold:
      switch (k) {
        case KIND.cb:
          return back3 || strong ? [[3], 0, MID, CALM] : [[2], 0, MID, CALM];
        case KIND.fb:
          // Bekler sırayla çıkış verir.
          return [[4], 1, strong ? [1, 1, 1, 0] : [0, 1, 1, 0], [0, 0, 0]];
        case KIND.wb:
          return [[5], 1, strong ? [1, 1, 1, 0] : [0, 1, 1, 0], [0, 0, 0]];
        case KIND.dm:
          return n[KIND.dm] === 1 || strong ? [[7], 0, [0, 1, 1, 0], [0, 0, 0]] : [[6], 0, [0, 1, 1, 0], [0, 0, 0]];
        case KIND.cm:
          if (n[KIND.cm] === 1) return [[9], 1, [0, 1, 1, 0], [0, 0, 0]];
          if (n[KIND.cm]! >= 3 && centre) return [[7], 0, [0, 1, 1, 0], [0, 0, 0]];
          // Yakın merkez ön liberonun yanına iner.
          return strong ? [n[KIND.dm]! > 0 || n[KIND.cm]! >= 3 ? [9] : [7], n[KIND.dm]! > 0 || n[KIND.cm]! >= 3 ? 1 : 0, [0, 1, 2, 0], [0, 0, 0]] : [[9], 1, [0, 1, 1, 0], [0, 0, 0]];
        case KIND.wm:
          return [[12], 1, [0, 1, 1, 0], CALM];
        case KIND.w:
          return [[13], 1, [0, 1, 1, 0], CALM];
        case KIND.am:
          return n[KIND.am] === 1 || strong ? [[11], 1, [0, 1, 2, 0], CALM] : [[15], 1, [0, 1, 1, 0], CALM];
        case KIND.st:
          // Santrfor duvar olur; ikili forvette biri yukarıda uzun pas seçeneği kalır.
          if (n[KIND.st] === 1) return [[20], 1, [0, 1, 1, 0], CALM];
          return strong ? [[20], 1, [0, 1, 2, 0], CALM] : [[17], 1, [1, 1, 0, 0], CALM];
        default:
          return null;
      }
    case PLAN.counter:
      switch (k) {
        case KIND.fb:
          return strong ? [[4], 1, [1, 1, 2, 1]] : [[4], 0, STAY];
        case KIND.wb:
          return [[5], 1, [1, 1, 2, 1]];
        case KIND.dm:
          return n[KIND.dm] === 1 || !strong ? [[6], 0, STAY] : [[8], 0, STAY];
        case KIND.cm:
          if (n[KIND.cm] === 1) return [[9], 1, [1, 1, 2, 1], [1, 1, 2]];
          if (n[KIND.cm]! >= 3 && centre) return [[9], 0, STAY];
          // Yakın merkez ilk pası alır ve ileri oynar; öbürü topu kapar.
          return strong ? [[9], 1, STAY, [1, 1, 2]] : [n[KIND.cm]! >= 3 ? [10] : [8], 1, [1, 1, 2, 1]];
        case KIND.wm:
          return strong ? [[13, 12], 2, [2, 2, 2, 1], [1, 2, 1]] : [[12], 1, [1, covered ? 0 : 1, 2, 1]];
        case KIND.w:
          // Hızlı kanat bekin arkasına koşar, öbürü arka direğe girer.
          return strong ? [[13], 2, [2, 2, 1, 1], [1, 2, 1]] : [[14], 2, [2, 0, 1, 1], [2, 1, 1]];
        case KIND.am:
          if (n[KIND.am] === 1) return [[15], 2, [2, 1, 1, 1], [1, 1, 2]];
          return strong ? [[11], 1, [0, 1, 1, 1], [1, 1, 2]] : [[16], 2, [2, 1, 1, 1]];
        case KIND.st:
          if (outlet !== 2) {
            // Arkaya: hızlı forvet boşluğa koşar.
            if (n[KIND.st] === 1 || strong) return [[17], 2, [2, 1, 0, 1], [2, 1, 1]];
            return [[20], 1, MID];
          }
          // Ayağa: sırtı dönük forvet topu tutar, yanındaki koşar.
          if (n[KIND.st] === 1 || strong) return [[18], 1, [0, 1, 0, 1]];
          return [[17], 2, [2, 1, 0, 1], [2, 1, 1]];
        default:
          return null;
      }
    case PLAN.press:
      switch (k) {
        case KIND.gk:
          return [[1], 0, MID];
        case KIND.fb:
          return strong ? [[5], 1, [1, 1, 1, 2]] : [[4], 1, MID];
        case KIND.wb:
          return [[5], 1, [1, 1, 1, 2]];
        case KIND.dm:
          // 6 numara ikinci topu izler.
          return n[KIND.dm] === 1 || !strong ? [[8], 0, [0, 1, 1, 1]] : [[8], 1, [1, 1, 1, 2]];
        case KIND.cm:
          if (n[KIND.cm]! >= 3 && centre) return [[9], 0, [0, 1, 1, 1]];
          if (n[KIND.cm] === 1) return [[8], 1, [1, 1, 1, 2]];
          // Yakın 8 kısa merkez pasını kapatır.
          if (strong) return [[8], 1, [1, 1, 1, 2]];
          return n[KIND.dm]! > 0 || n[KIND.cm]! >= 3 ? [[10], 1, [1, 1, 1, 2]] : [[9], 0, [0, 1, 1, 1]];
        case KIND.wm:
          return [[12], 1, strong || !covered ? [1, 1, 1, 2] : [1, 0, 1, 2]];
        case KIND.w:
          // Yakın kanat beke çıkar, uzak kanat içe daralır.
          return strong ? [[13], 2, [1, 1, 1, 2]] : [[14], 2, [1, 0, 1, 2]];
        case KIND.am:
          return [[15], 2, [1, 1, 1, 2]];
        case KIND.st:
          // Santrfor pası bir kenara yönlendirir: ilk pres ondadır.
          if (n[KIND.st] === 1 || !strong) return [[17], 2, [1, 1, 1, 2]];
          return [[20], 1, [1, 1, 1, 2]];
        default:
          return null;
      }
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------------------------
// Dizilişe özgü karakter

/**
 * Dizilişin karakter satırları: plan → mevki indeksi (temel yerleşimde, yüklenen kanat solken) → kural. `d`
 * varsa takım ayarlarına eklenir. Ayna seçilince mevki indeksi karşı yandaki eşine çevrilir. Mevkinin rolü
 * varyantta oynanamıyorsa satır atlanır ve ortak kural geçerli kalır.
 */
type Character = Readonly<Record<number, { s?: Readonly<Record<number, Rule>>; d?: Partial<PlanDials> }>>;

const A = PLAN.attack;
const D = PLAN.defend;
const H = PLAN.hold;

const CHARACTER: readonly Character[] = [
  /* 0 4-4-2: biri tutan biri koşan iki forvet / iki kompakt dörtlü / ikinci forvet geriye gelir. Ortak kurallar yeter. */ {},
  /* 1 4-2-3-1: 10 santrforun yanına koşar / iki ön libero merkezi korur / 10 ön liberolara yaklaşır. */ {
    // M3b: defans planında tek 10 numara savunma görevine geçer (ortak kural destek görevi veriyordu): ölçülen geriye gelme
    // yalnızca 0,10 dilimdi (iddia 0,12); savunma görevi onu ön liberolara gerçekten yaklaştırır.
    [D]: { s: { 8: [[15], 0, [0, 1, 1, 2]] } },
  },
  /* 2 4-3-3: ortak kurallar bu dizilişin altı örneğinden çıkarıldı. */ {},
  /* 3 4-1-4-1 */ {
    // Merkezler bağlantıyı koruyup topu ters kanada çevirir: ikisi de yerinde kalır, takım geniş oynar.
    [H]: { s: { 7: [[9], 1, [0, 1, 1, 0], [0, 0, 0]], 8: [[9], 1, [0, 1, 1, 0], [0, 0, 0]] }, d: { width: 3 } },
  },
  /* 4 3-5-2: kanat bekleri çizgide, forvetler birbirini tamamlar / beşli hat / üç stoper ve 6 üzerinden dolaşım. */ {},
  /* 5 5-3-2 */ {
    // Dar üçlü: merkezler içeride kalır.
    [D]: { s: { 6: [[9], 0, [0, 0, 2, 1]], 8: [[9], 1, [0, 0, 2, 1]] } },
    // Forvetlerden biri top saklar.
    [H]: { s: { 9: [[18], 1, [0, 1, 1, 0], CALM] } },
  },
  /* 6 4-4-1-1: ikinci forvet derine koşar / santrfor arkası rakip 6'yı kapatır / orta sahaya yardım eder. */ {},
  /* 7 3-4-3: kanatlar içe, dış orta sahalar genişlik / kenarlar savunma hattına / geri üçlü ve merkez ikilisi. */ {},
  /* 8 4-3-1-2 */ {
    // 10 numara iki forvetin koşularını besler: ikisi de koşar.
    [A]: { s: { 9: [[17], 2, [2, 1, 0, 1], [2, 1, 1]], 10: [[19], 2, [2, 1, 0, 1], [2, 1, 1]] } },
    // Merkez üçlü yana kayar: dış merkezler kanadı kapatır.
    [D]: { s: { 5: [[9], 0, [0, 2, 2, 1]], 7: [[9], 1, [0, 2, 2, 1]] } },
  },
  /* 9 4-1-2-1-2 */ {
    // Elmas içinde kısa pasla baskıdan çıkılır: takım dar durur.
    [H]: { d: { width: 1 } },
  },
  /* 10 4-2-2-2 */ {
    // İki hücumcu orta saha iç koridorlara girer; genişlik beklerden.
    [A]: { s: { 7: [[14], 2, [2, 0, 1, 1], [2, 1, 1]], 8: [[14], 2, [1, 0, 1, 1], [1, 1, 2]], 4: [[5], 1, [1, 2, 1, 1]] } },
    // Çift ön libero beklerin arkasını kapatır.
    [D]: { s: { 5: [[6], 0, [0, 2, 2, 1]], 6: [[6], 0, [0, 2, 2, 1]] } },
    // İki hücumcudan biri pas almak için geriye gelir.
    [H]: { s: { 7: [[14], 1, [0, 0, 2, 0], CALM] } },
  },
  /* 11 4-3-2-1: iki 10'dan biri koşar biri kurar / iki 10 merkeze pası kapatır / iç koridorlarda kısa bağlantı. */ {
    [H]: { s: { 8: [[11], 1, [0, 1, 1, 0], CALM], 9: [[11], 1, [0, 1, 1, 0], CALM] } },
  },
  /* 12 4-5-1 */ {
    // Uzak kanat tek forvete yaklaşır; o yanda genişliği bek verir.
    [A]: { s: { 9: [[13, 12], 2, [2, 0, 1, 1], [2, 1, 1]], 4: [[5], 1, [1, 2, 1, 1]], 5: [[13, 12], 2, [1, 2, 1, 1]], 1: [[5], 1, [1, 1, 1, 1]] } },
  },
  /* 13 4-1-2-3 */ {
    // 6 sabit kalır, iki 8 sırayla destek verir (4-3-3'teki "biri bağlar biri koşar" ayrımı yok).
    [A]: { s: { 6: [[10], 1, MID, [1, 1, 1]], 7: [[10], 1, MID, [1, 1, 1]] } },
    // 8'ler 6'nın çevresini kapatır.
    [D]: { s: { 6: [[9], 0, [0, 0, 2, 1]], 7: [[9], 0, [0, 0, 2, 1]] } },
    // Oyun 6 üzerinden yeniden kurulur: 8'ler yerinde kalır.
    [H]: { s: { 6: [[9], 1, [0, 1, 1, 0], [0, 0, 0]], 7: [[9], 1, [0, 1, 1, 0], [0, 0, 0]] } },
  },
  /* 14 4-2-4 */ {
    // Ön dörtlüde koşular kademeli başlar; iki merkez yerinde kalır.
    [A]: {
      s: {
        5: [[9], 0, STAY], 6: [[9], 1, [0, 1, 1, 1]], 7: [[14], 2, [2, 0, 1, 1], [2, 1, 1]], 8: [[13], 2, [1, 2, 1, 1]],
        9: [[18], 1, [0, 1, 1, 1]], 10: [[17], 2, [2, 1, 0, 1], [2, 1, 1]], 4: [[4], 0, STAY],
      },
    },
    // Bir forvet ve bir kanat merkeze yardım eder; iki merkez yalnız bırakılmaz.
    [H]: { s: { 7: [[14], 1, [0, 0, 2, 0], CALM], 9: [[20], 1, [0, 1, 2, 0], CALM] } },
  },
  /* 15 4-1-3-2: merkez forvetlere yaklaşır / kanatlar geri, 6 merkezde / bir forvet merkeze yaklaşır. */ {},
  /* 16 3-4-2-1 */ {
    // İki iç hücumcu santrfor çevresine koşar.
    [A]: { s: { 8: [[16], 2, [2, 1, 1, 1], [2, 1, 1]], 9: [[16, 15], 2, [2, 1, 1, 1], [2, 1, 1]] } },
  },
  /* 17 3-4-1-2 */ {
    // Kanat beklerinden biri kısa pas açısı verir.
    [H]: { s: { 4: [[5], 1, [0, 1, 2, 0], [0, 0, 0]] } },
  },
  /* 18 3-1-4-2: bir 8 ceza alanına koşar, 6 derinde / 6 savunmanın önünde, dış oyuncular kanatta / geri üçlü ve 6. */ {},
  /* 19 5-4-1 */ {
    // Bir kanat beki öne çıkar, aynı yandaki kanat içeri girer; uzak kanat beki hatta kalır.
    [A]: { s: { 5: [[5], 0, STAY], 6: [[12], 2, [2, 0, 1, 1], [2, 1, 1]] } },
    // Yakın kanat ile bek pas üçgeni kurar.
    [H]: { s: { 1: [[5], 1, [0, 1, 1, 0], [0, 0, 0]], 6: [[12], 1, [0, 0, 1, 0], CALM] } },
  },
  /* 20 5-2-3 */ {
    // Kanat forvetleri merkez ikilisine destek verir.
    [D]: { s: { 8: [[13], 1, [0, 0, 2, 1]], 9: [[13], 1, [0, 0, 2, 1]] } },
    // Bir kanat forveti derine gelir.
    [H]: { s: { 8: [[14], 1, [0, 0, 2, 0], CALM] } },
  },
  /* 21 5-2-1-2 (yerleşimi 3-4-1-2 ile aynıdır; fark kanat beklerinin beşli hatta kalmasındadır) */ {
    // 10 numara ile bir kanat beki hücumu destekler; öbür kanat beki geride kalır.
    [A]: { s: { 5: [[5], 0, STAY], 8: [[15, 16], 2, [2, 1, 1, 1], [2, 1, 1]] } },
    // Merkez ikili alanı korur: ikisi de yerinde, kanat bekleri hatta.
    [D]: { s: { 1: [[5], 0, STAY], 6: [[8], 0, STAY], 7: [[9], 0, STAY] } },
    // 10 numara geriye gelip kısa pas seçeneği olur; kanat bekleri yerinde kalır.
    [H]: { s: { 1: [[5], 1, [0, 1, 1, 0], [0, 0, 0]], 8: [[11, 15], 1, [0, 1, 2, 0], CALM] } },
    // Beşli hat bozulmaz: uzak kanat beki çıkmaz.
    [PLAN.counter]: { s: { 5: [[5], 0, STAY] } },
    // Kanat bekleri prese çıkmaz, hat beşli kalır.
    [PLAN.press]: { s: { 1: [[5], 1, MID], 5: [[5], 1, MID] } },
  },
];

const MIRROR_POS: readonly number[] = [P.GK, P.DR, P.DC, P.DL, P.WBR, P.WBL, P.DM, P.MR, P.MC, P.ML, P.AMR, P.AMC, P.AML, P.ST];

/** Mevkinin karşı yandaki eşi (yerleşim simetrik değilse kendisi). */
function mirrorSlot(layout: readonly FormationSlot[], slot: number): number {
  const s = layout[slot]!;
  const pos = MIRROR_POS[s.pos]!;
  for (let i = 0; i < layout.length; i++) {
    const o = layout[i]!;
    if (o.pos === pos && Math.abs(o.x - (1 - s.x)) < 0.011) return i;
  }
  return slot;
}

function pickRole(roles: readonly number[], pos: number): number {
  for (const r of roles) if (roleAllowed(r, pos)) return r;
  return -1;
}

// ---------------------------------------------------------------------------------------------
// Kurucu

const outputs = new Map<number, PlanOutput>();

/**
 * Hazır planın çıktısı. `outlet` yalnızca kontrada anlam taşır (1 arkaya, 2 ayağa); verilmezse planın
 * varsayılanı kullanılır. Çıktı değiştirilmemelidir (önbellekten döner).
 */
export function buildPlan(formation: number, variant: number, plan: number, mirror = 0, outlet = -1): PlanOutput {
  if (!FORMATIONS[formation] || plan < 0 || plan >= PLAN_COUNT) throw new Error(`geçersiz plan: ${formation}/${variant}/${plan}`);
  const v = variant >= 0 && variant < variantCount(formation) ? variant : 0;
  const m = mirror === 1 ? 1 : 0;
  const dials: PlanDials = { ...DIALS[plan]! };
  if (plan === PLAN.counter && (outlet === 1 || outlet === 2)) dials.outlet = outlet;
  const key = ((((formation * 8 + v) * 8 + plan) * 2 + m) * 4) + dials.outlet;
  const cached = outputs.get(key);
  if (cached) return cached;

  const c = context(formation, v, m);
  const base = layoutOf({ formation, variant: 0 });
  const slots: PlanSlot[] = c.layout.map((ls, slot) => {
    const rule = generic(c, slot, plan, dials.outlet);
    const out: PlanSlot = { role: defaultRole(ls.pos), duty: defaultDuty(ls.pos), ins: [1, 1, 1], mv: [1, 1, 1, 1] };
    if (rule) {
      const role = pickRole(rule[0], ls.pos);
      if (role >= 0) {
        out.role = role;
        out.duty = rule[1];
        out.mv = [...rule[2]];
        if (rule[3]) out.ins = [...rule[3]];
      }
    }
    return out;
  });
  const character = CHARACTER[formation]![plan];
  if (character?.s) {
    for (const [index, rule] of Object.entries(character.s)) {
      // Satır temel yerleşime göre yazılır: ayna seçildiyse karşı yandaki eşe uygulanır.
      const slot = m === 1 ? mirrorSlot(base, Number(index)) : Number(index);
      const pos = c.layout[slot]!.pos;
      // Varyant bu mevkinin yerini değiştirdiyse satır o varyant için yazılmamıştır.
      if (pos !== base[slot]!.pos) continue;
      const role = pickRole(rule[0], pos);
      if (role < 0) continue;
      slots[slot] = { role, duty: rule[1], mv: [...rule[2]], ins: rule[3] ? [...rule[3]] : [1, 1, 1] };
    }
  }
  // Dar / geniş varyant: kayan oyuncunun hareketi bütün planlarda varyantındır (bkz. `variantMove`).
  for (let slot = 1; slot < slots.length; slot++) {
    const move = variantMove(formation, v, slot);
    if (move) slots[slot]!.mv[move[0]] = move[1];
  }
  if (character?.d) Object.assign(dials, character.d);
  if (plan === PLAN.attack || plan === PLAN.counter) dials.flank = 0;

  const out: PlanOutput = {
    formation, variant: v, plan, mirror: m, dials, slots,
    actors: actorsOf(c.layout, slots, plan, c.strong),
    risk: RISK[plan]!,
  };
  outputs.set(key, out);
  return out;
}

/** Yerleşim ve mevki ayarlarından kilit oyuncular (hazır plan ve özel taktik için aynı kural). */
export function actorsOf(layout: readonly FormationSlot[], slots: readonly PlanSlot[], plan: number, strong = -1): PlanActors {
  const kind = layout.map((s) => KIND_OF[s.pos]!);
  const side = layout.map((s) => sideOf(s.x));
  const best = (score: (slot: number) => number): number => {
    let pick = -1;
    let top = -Infinity;
    for (let slot = 1; slot < 11; slot++) {
      const v = score(slot);
      if (v > top) {
        top = v;
        pick = slot;
      }
    }
    return top === -Infinity ? -1 : pick;
  };
  const strongBonus = (slot: number): number => (side[slot] === strong ? 0.3 : side[slot] === 0 ? 0.2 : 0);
  // İlk pres: en çok basan, en ilerideki oyuncu.
  const presser = best((slot) => slots[slot]!.mv[3]! * 10 + POS_LINE[layout[slot]!.pos]! * 3 + (kind[slot] === KIND.st ? 1 : 0) + strongBonus(slot));
  // İlk pas: plana göre aranan tür.
  const order: readonly number[] =
    plan === PLAN.defend ? [KIND.st, KIND.am, KIND.cm]
    : plan === PLAN.hold ? [KIND.dm, KIND.cm, KIND.am]
    : plan === PLAN.press ? [KIND.am, KIND.cm, KIND.dm]
    : [KIND.cm, KIND.am, KIND.dm, KIND.wm];
  let target = -1;
  for (const k of order) {
    target = best((slot) => {
      if (kind[slot] !== k) return -Infinity;
      const s = slots[slot]!;
      // Defansta yukarıda kalan forvet, rölantide geriye gelen, kontrada riskli pas talimatlı oyuncu aranır.
      const fit = plan === PLAN.defend ? -s.mv[2]! * 2 - s.mv[0]! : plan === PLAN.hold ? s.mv[2]! - s.mv[0]! : s.ins[2]! - s.mv[0]!;
      return fit + strongBonus(slot);
    });
    if (target >= 0) break;
  }
  // İlk koşu: ileri hatta en çok koşan (koşan yoksa -1).
  const runner = best((slot) => {
    const s = slots[slot]!;
    if (POS_LINE[layout[slot]!.pos]! < 3 || s.mv[0]! < 2 || slot === target) return -Infinity;
    return s.duty + (kind[slot] === KIND.st ? 0.5 : 0) + strongBonus(slot);
  });
  const width: number[] = [];
  for (const sd of [-1, 1]) {
    const w = best((slot) => {
      if (side[slot] !== sd || kind[slot] === KIND.cb) return -Infinity;
      const s = slots[slot]!;
      const x = Math.abs(layout[slot]!.x - 0.5);
      if (x < 0.25 || s.mv[1] === 0 || ROLES[s.role]!.inside >= 0.5) return -Infinity;
      return s.mv[1]! * 4 + x * 4 + POS_LINE[layout[slot]!.pos]! * 0.5 + s.mv[0]! * 0.5;
    });
    if (w >= 0) width.push(w);
  }
  const rest: number[] = [];
  for (let slot = 1; slot < 11; slot++) {
    const s = slots[slot]!;
    // Stoperler hep geridedir; bek koşmuyorsa, diğerleri savunma görevindeyse geride sayılır.
    const stays = kind[slot] === KIND.fb ? s.duty <= 1 && s.mv[0]! <= 1 && s.mv[2]! >= 1 : s.duty === 0 && s.mv[0]! <= 1;
    if (kind[slot] === KIND.cb || (stays && POS_LINE[layout[slot]!.pos]! <= 2)) rest.push(slot);
  }
  return { presser, target, runner, width, rest };
}

// ---------------------------------------------------------------------------------------------
// Uygulama, durum, çakışmalar

function sameSlot(a: PlanSlot, b: PlanSlot): boolean {
  return a.role === b.role && a.duty === b.duty && a.ins.every((v, i) => v === b.ins[i]) && a.mv.every((v, i) => v === b.mv[i]);
}

export interface PlanStatus {
  /** Taktiğin başlangıç planı (-1 = plansız). */
  plan: number;
  /** Taktik planın çıktısından ayrılmış mı ("Özel"). */
  custom: boolean;
}

/** Taktik başlangıç planının çıktısıyla aynı mı? Değilse plan adıyla birlikte "Özel" gösterilir. */
export function planStatus(tactic: Tactic): PlanStatus {
  if (tactic.plan < 0 || tactic.plan >= PLAN_COUNT || !FORMATIONS[tactic.formation]) return { plan: -1, custom: true };
  const out = buildPlan(tactic.formation, tactic.variant, tactic.plan, tactic.mirror, tactic.outlet);
  const t = tactic as unknown as Record<string, number>;
  const d = out.dials as unknown as Record<string, number>;
  for (const key of DIAL_KEYS) if (t[key] !== d[key]) return { plan: tactic.plan, custom: true };
  for (let i = 0; i < 11; i++) if (!sameSlot(tactic.slots[i]!, out.slots[i]!)) return { plan: tactic.plan, custom: true };
  return { plan: tactic.plan, custom: false };
}

export type ConflictKind = 'lock' | 'backs' | 'rest' | 'width' | 'outlet';

export interface PlanConflict {
  kind: ConflictKind;
  /** İlgili mevkiler. */
  slots: number[];
  /** Önerilen çözüm: bu mevkiye bu ayar (yoksa null). Kilit çakışmasında planın o mevkiye yazacağı ayardır. */
  fix: ({ slot: number } & PlanSlot) | null;
}

/**
 * Taktiğin yapısal çakışmaları: iki bek birlikte çıkıyor, geride üç kişiden az kalıyor, bir yanda genişlik yok,
 * (defans ve kontrada) yukarıda çıkış oyuncusu yok. Hazır planların hiçbiri bu çakışmaları üretmez; kilitli ya da
 * elle değiştirilmiş mevkiler üretebilir. Her çakışma bir çözüm önerir.
 */
export function planConflicts(tactic: Tactic): PlanConflict[] {
  const layout = layoutOf(tactic);
  const slots = tactic.slots;
  const out: PlanConflict[] = [];
  const kind = layout.map((s) => KIND_OF[s.pos]!);
  const side = layout.map((s) => sideOf(s.x));
  const fixed = (slot: number, change: Partial<PlanSlot>): { slot: number } & PlanSlot => {
    const s = slots[slot]!;
    return { slot, role: s.role, duty: s.duty, ins: [...s.ins], mv: [...s.mv], ...change };
  };
  const actors = actorsOf(layout, slots, tactic.plan, tactic.mirror === 1 ? 1 : -1);

  // Kilit: planın yazacağı ayar kilitli mevkide uygulanamadı.
  if (tactic.plan >= 0 && tactic.plan < PLAN_COUNT) {
    const want = buildPlan(tactic.formation, tactic.variant, tactic.plan, tactic.mirror, tactic.outlet);
    for (let i = 0; i < 11; i++) {
      if (slots[i]!.lock === 1 && !sameSlot(slots[i]!, want.slots[i]!)) out.push({ kind: 'lock', slots: [i], fix: { slot: i, ...want.slots[i]!, ins: [...want.slots[i]!.ins], mv: [...want.slots[i]!.mv] } });
    }
  }
  // İki bek birlikte çıkıyor (dörtlü savunmada).
  const backs: number[] = [];
  for (let i = 1; i < 11; i++) if (kind[i] === KIND.fb) backs.push(i);
  const forward = backs.filter((i) => slots[i]!.duty === 2 || slots[i]!.mv[0] === 2);
  if (backs.length === 2 && forward.length === 2 && layout.filter((s) => s.pos === P.DC).length < 3) {
    const far = side[backs[0]!] === (tactic.mirror === 1 ? 1 : -1) ? backs[1]! : backs[0]!;
    out.push({ kind: 'backs', slots: backs, fix: fixed(far, { duty: 0, mv: [0, slots[far]!.mv[1]!, 2, slots[far]!.mv[3]!] }) });
  }
  // Geride üç kişiden az kalıyor.
  if (actors.rest.length < 3) {
    let pick = -1;
    for (let i = 1; i < 11; i++) {
      if (actors.rest.includes(i) || POS_LINE[layout[i]!.pos]! > 2) continue;
      if (pick < 0 || POS_LINE[layout[i]!.pos]! < POS_LINE[layout[pick]!.pos]!) pick = i;
    }
    out.push({ kind: 'rest', slots: [...actors.rest], fix: pick < 0 ? null : fixed(pick, { duty: 0, mv: [0, slots[pick]!.mv[1]!, 2, slots[pick]!.mv[3]!] }) });
  }
  // Bir yanda genişlik yok.
  for (const sd of [-1, 1]) {
    if (actors.width.some((w) => side[w] === sd)) continue;
    let pick = -1;
    for (let i = 1; i < 11; i++) {
      if (side[i] !== sd || kind[i] === KIND.cb) continue;
      if (pick < 0 || Math.abs(layout[i]!.x - 0.5) > Math.abs(layout[pick]!.x - 0.5)) pick = i;
    }
    if (pick >= 0 && Math.abs(layout[pick]!.x - 0.5) >= 0.25) {
      const role = ROLES[slots[pick]!.role]!.inside >= 0.5 ? pickRole([13, 12, 5, 4], layout[pick]!.pos) : slots[pick]!.role;
      out.push({ kind: 'width', slots: [pick], fix: fixed(pick, { role: role < 0 ? slots[pick]!.role : role, mv: [slots[pick]!.mv[0]!, 2, slots[pick]!.mv[2]!, slots[pick]!.mv[3]!] }) });
    }
  }
  // Defans ve kontrada yukarıda çıkış oyuncusu yok.
  if (tactic.plan === PLAN.defend || tactic.plan === PLAN.counter) {
    let outlet = false;
    let top = -1;
    for (let i = 1; i < 11; i++) {
      if (POS_LINE[layout[i]!.pos]! < 3) continue;
      if (slots[i]!.mv[2]! <= (kind[i] === KIND.st ? 1 : 0)) outlet = true;
      if (top < 0 || kind[i] === KIND.st) top = i;
    }
    if (!outlet && top >= 0) out.push({ kind: 'outlet', slots: [top], fix: fixed(top, { mv: [slots[top]!.mv[0]!, slots[top]!.mv[1]!, 0, slots[top]!.mv[3]!] }) });
  }
  return out;
}

export interface ApplyOptions {
  mirror?: number;
  outlet?: number;
  /** Takım ayarları da yazılsın mı (varsayılan evet). YZ hocası ayarları kendi anlayışına göre tutar. */
  dials?: boolean;
  /** Kilitli mevkiler de yazılsın mı (varsayılan hayır). */
  force?: boolean;
}

/**
 * Planı taktiğe uygular (taktiği değiştirir). İlk 11, yedekler, kaptan, duran top oyuncuları, kanat kapatma,
 * zaman geçirme ve kilitli mevkiler korunur; hiçbir oyuncu yer değiştirmez. Kalan çakışmaları döndürür.
 */
export function applyPlan(tactic: Tactic, plan: number, options: ApplyOptions = {}): PlanConflict[] {
  const mirror = options.mirror ?? tactic.mirror;
  const out = buildPlan(tactic.formation, tactic.variant, plan, mirror, options.outlet ?? (tactic.plan === plan ? tactic.outlet : -1));
  tactic.plan = plan;
  tactic.mirror = out.mirror;
  if (options.dials !== false) {
    const t = tactic as unknown as Record<string, number>;
    const d = out.dials as unknown as Record<string, number>;
    for (const key of DIAL_KEYS) t[key] = d[key]!;
  } else {
    tactic.risk = out.dials.risk;
    tactic.outlet = out.dials.outlet;
  }
  tactic.slots.forEach((slot: TacticSlot, i) => {
    if (slot.lock === 1 && options.force !== true) return;
    const p = out.slots[i]!;
    slot.role = p.role;
    slot.duty = p.duty;
    slot.ins = [...p.ins];
    slot.mv = [...p.mv];
  });
  return planConflicts(tactic);
}

/** Önerilen çözümü uygular (kilitliyse kilidi de açar). */
export function applyFix(tactic: Tactic, fix: { slot: number } & PlanSlot): void {
  const slot = tactic.slots[fix.slot];
  if (!slot || !roleAllowed(fix.role, slot.pos)) return;
  slot.role = fix.role;
  slot.duty = fix.duty;
  slot.ins = [...fix.ins];
  slot.mv = [...fix.mv];
  slot.lock = 0;
}

export interface PlanChange {
  slot: number;
  /** [önce, sonra] */
  role: [number, number];
  duty: [number, number];
  ins: [number[], number[]];
  mv: [number[], number[]];
  /** Mevki kilitli olduğu için değişmeyecek. */
  locked: boolean;
}

export interface PlanPreview {
  plan: number;
  /** Değişecek mevkiler (değişmeyenler listede yoktur). */
  changes: PlanChange[];
  /** Değişecek takım ayarları: [alan, önce, sonra]. */
  dials: [string, number, number][];
  actors: PlanActors;
  risk: string;
  conflicts: PlanConflict[];
}

/** Planı uygulamadan önce neyin değişeceği: görevler, ayarlar, kilit oyuncular, en büyük risk ve çakışmalar. */
export function previewPlan(tactic: Tactic, plan: number, options: ApplyOptions = {}): PlanPreview {
  const next: Tactic = { ...tactic, slots: tactic.slots.map((s) => ({ ...s, ins: [...s.ins], mv: [...s.mv] })), bench: tactic.bench };
  const conflicts = applyPlan(next, plan, options);
  const want = buildPlan(next.formation, next.variant, plan, next.mirror, next.outlet);
  const changes: PlanChange[] = [];
  tactic.slots.forEach((before, i) => {
    const after = want.slots[i]!;
    if (sameSlot(before, after)) return;
    changes.push({
      slot: i, role: [before.role, after.role], duty: [before.duty, after.duty], ins: [[...before.ins], [...after.ins]],
      mv: [[...before.mv], [...after.mv]], locked: before.lock === 1 && options.force !== true,
    });
  });
  const dials: [string, number, number][] = [];
  const a = tactic as unknown as Record<string, number>;
  const b = next as unknown as Record<string, number>;
  for (const key of DIAL_KEYS) if (a[key] !== b[key]) dials.push([key, a[key]!, b[key]!]);
  return { plan, changes, dials, actors: actorsOf(layoutOf(next), next.slots, plan, next.mirror === 1 ? 1 : -1), risk: want.risk, conflicts };
}

/**
 * Takım ayarlarından plan tahmini (YZ hocası kendi anlayışıyla kurduğu ayarların hangi plana denk geldiğini
 * böyle bulur; rakibin gizli seçimine bakılmaz). Öncelik: kontra, önde baskı, atak, defans, rölanti, dengeli.
 */
export function planOfDials(t: Pick<Tactic, 'mentality' | 'tempo' | 'pressing' | 'defLine' | 'passing' | 'counter'>): number {
  if (t.counter === 1 && t.mentality <= 3) return PLAN.counter;
  if (t.pressing === 3 && t.defLine >= 2 && t.mentality >= 3) return PLAN.press;
  if (t.mentality >= 4) return PLAN.attack;
  if (t.mentality <= 2) return PLAN.defend;
  if (t.passing === 1 && t.tempo === 1) return PLAN.hold;
  return PLAN.balanced;
}
