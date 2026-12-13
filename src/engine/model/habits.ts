/**
 * Oyuncu alışkanlıkları (V3, şema 18): oyuncunun sahada tercih ettiği hareketler. Sıra kayıt formatının
 * parçasıdır; yeni alışkanlık yalnızca sona eklenir. Oyuncu en çok `HABIT_MAX` alışkanlık taşır; çelişen iki
 * alışkanlık (`HABIT_CONFLICTS`) birlikte bulunmaz. Etkileri maç motorunda (`match/habits.ts`), kazanılıp
 * bırakılmaları antrenmandadır (`player/habits.ts`).
 */

export const HABIT_KEYS = [
  'cutsInside', // 0 içeri kat eder
  'hugsLine', // 1 çizgiye iner, orta açar
  'runsBehind', // 2 savunma arkasına koşar
  'backToGoal', // 3 sırtı dönük oynar, top saklar
  'shootsFromDistance', // 4 uzaktan şut dener
  'shootsEarly', // 5 ilk fırsatta şut çeker
  'chipsKeeper', // 6 aşırtma dener
  'oneTouch', // 7 tek pas oynar
  'riskyPasses', // 8 riskli ara pası dener
  'dictatesTempo', // 9 oyunun temposunu belirler
  'buildsFromBack', // 10 topla geriden çıkar
  'overlaps', // 11 sık bindirme yapar
  'lateRuns', // 12 ceza sahasına geç koşar
  'tightMarking', // 13 yakın markaj yapar
  'slidingTackles', // 14 kayarak müdahaleyi tercih eder
  'changesDirection', // 15 sık yön değiştirir
  'tightDribble', // 16 dar alanda dripling yapar
  'holdsBall', // 17 topu ayağında tutar
  'switchesPlay', // 18 uzun pasla oyun yönünü değiştirir
  'sweeperKeeper', // 19 kaleci savunma arkasını süpürür
  'pressesHard', // 20 rakibe yoğun baskı uygular
  'staysBack', // 21 hücuma çıkmaz, geride kalır
  'getsForward', // 22 fırsat buldukça hücuma katılır
  'divesIn', // 23 aceleci, sert müdahaleye girer
  'runsWithBall', // 24 topla ileri taşır
  'playsSimple', // 25 basit ve güvenli oynar
  'crossesEarly', // 26 erken orta açar
  'attacksAerial', // 27 hava toplarına iddialı gider
  'triesTricks', // 28 gösteriş hareketleri dener
  'placesShots', // 29 plase vuruşu tercih eder
  'powerShots', // 30 sert vuruşu tercih eder
  'dropsDeep', // 31 topu almak için geriye gelir
  'driftsWide', // 32 kanatlara açılır
  'quickDistribution', // 33 kaleci topu hızlı oyuna sokar
  'punchesBall', // 34 kaleci yumruklamayı tercih eder
  'arguesWithReferee', // 35 hakemle tartışır
] as const;

export type HabitKey = (typeof HABIT_KEYS)[number];
export const HABIT_COUNT = HABIT_KEYS.length;

export const HB = {
  cutsInside: 0, hugsLine: 1, runsBehind: 2, backToGoal: 3, shootsFromDistance: 4, shootsEarly: 5, chipsKeeper: 6,
  oneTouch: 7, riskyPasses: 8, dictatesTempo: 9, buildsFromBack: 10, overlaps: 11, lateRuns: 12, tightMarking: 13,
  slidingTackles: 14, changesDirection: 15, tightDribble: 16, holdsBall: 17, switchesPlay: 18, sweeperKeeper: 19,
  pressesHard: 20, staysBack: 21, getsForward: 22, divesIn: 23, runsWithBall: 24, playsSimple: 25, crossesEarly: 26,
  attacksAerial: 27, triesTricks: 28, placesShots: 29, powerShots: 30, dropsDeep: 31, driftsWide: 32,
  quickDistribution: 33, punchesBall: 34, arguesWithReferee: 35,
} as const satisfies Record<HabitKey, number>;

/** Bir oyuncunun taşıyabileceği en çok alışkanlık. */
export const HABIT_MAX = 4;

/** Birlikte bulunamayan alışkanlık çiftleri. */
export const HABIT_CONFLICTS: readonly (readonly [number, number])[] = [
  [HB.cutsInside, HB.hugsLine],
  [HB.staysBack, HB.getsForward],
  [HB.staysBack, HB.overlaps],
  [HB.holdsBall, HB.oneTouch],
  [HB.playsSimple, HB.riskyPasses],
  [HB.playsSimple, HB.triesTricks],
  [HB.placesShots, HB.powerShots],
  [HB.runsBehind, HB.dropsDeep],
  [HB.runsBehind, HB.backToGoal],
  [HB.shootsEarly, HB.holdsBall],
  [HB.driftsWide, HB.cutsInside],
  [HB.quickDistribution, HB.buildsFromBack],
];

/** Kaleciye özgü alışkanlıklar (saha oyuncusunda bulunmaz) ve saha oyuncusuna özgü olanlar. */
export const KEEPER_HABITS: readonly number[] = [HB.sweeperKeeper, HB.quickDistribution, HB.punchesBall, HB.buildsFromBack, HB.arguesWithReferee];

export function habitsConflict(a: number, b: number): boolean {
  for (const [x, y] of HABIT_CONFLICTS) if ((x === a && y === b) || (x === b && y === a)) return true;
  return false;
}
