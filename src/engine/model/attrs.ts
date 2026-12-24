/**
 * Oyuncu özellikleri ve mevkiler: sabit sıralı diziler. Oyuncunun `attrs` dizisi ATTR sırasını,
 * `pos` dizisi POS sırasını izler. Sıra kayıt formatının parçasıdır; yeni özellik yalnızca sona eklenir.
 */

/** Özellik değerleri 10..200 arasında tam sayıdır (ekranda 1..20; ondalık gelişim için ×10). */
export const ATTR_MIN = 10;
export const ATTR_MAX = 200;

export const ATTR_KEYS = [
  // teknik
  'finishing', 'longShots', 'passing', 'crossing', 'dribbling', 'firstTouch', 'tackling', 'marking', 'heading',
  'setPieces',
  // zihinsel
  'decisions', 'composure', 'positioning', 'offTheBall', 'vision', 'workRate', 'teamwork', 'aggression',
  // fiziksel
  'pace', 'acceleration', 'stamina', 'strength', 'jumping', 'agility',
  // kaleci
  'reflexes', 'handling', 'oneOnOnes', 'aerial', 'distribution',
  // V3 (şema 18) — teknik
  'shotPower', 'ballControl', 'longPassing', 'throughBalls', 'penalties', 'corners', 'slidingTackle', 'technique',
  // fiziksel
  'balance', 'naturalFitness', 'physicality',
  // zihinsel
  'concentration', 'leadership', 'flair', 'bravery', 'anticipation', 'determination', 'discipline', 'pressure',
  // kaleci
  'commandCrosses', 'gkPositioning', 'rushingOut', 'footwork', 'penaltySaving',
] as const;

export type AttrKey = (typeof ATTR_KEYS)[number];
export const ATTR_COUNT = ATTR_KEYS.length;

/** Özellik adı → dizi indeksi. */
export const A = {
  finishing: 0, longShots: 1, passing: 2, crossing: 3, dribbling: 4, firstTouch: 5, tackling: 6, marking: 7,
  heading: 8, setPieces: 9,
  decisions: 10, composure: 11, positioning: 12, offTheBall: 13, vision: 14, workRate: 15, teamwork: 16,
  aggression: 17,
  pace: 18, acceleration: 19, stamina: 20, strength: 21, jumping: 22, agility: 23,
  reflexes: 24, handling: 25, oneOnOnes: 26, aerial: 27, distribution: 28,
  shotPower: 29, ballControl: 30, longPassing: 31, throughBalls: 32, penalties: 33, corners: 34, slidingTackle: 35,
  technique: 36,
  balance: 37, naturalFitness: 38, physicality: 39,
  concentration: 40, leadership: 41, flair: 42, bravery: 43, anticipation: 44, determination: 45, discipline: 46,
  pressure: 47,
  commandCrosses: 48, gkPositioning: 49, rushingOut: 50, footwork: 51, penaltySaving: 52,
} as const satisfies Record<AttrKey, number>;

/** Şema 17'deki özellik sayısı: eski kayıtlarda `attrs` bu uzunluktadır (göç yenilerini türetir). */
export const ATTR_COUNT_V17 = 29;

export type AttrGroup = 'technical' | 'mental' | 'physical' | 'goalkeeping';

/**
 * Ekranda gösterilen 54. özellik: gizli "sakatlığa yatkınlık" (`H.injuryProne`). Görünüm modellerinde özellik
 * dizisinin sonuna (bu indekse) eklenir; değer yüksekse kötüdür (ters renk).
 */
export const DISPLAY_INJURY = ATTR_COUNT;
export const DISPLAY_COUNT = ATTR_COUNT + 1;

/** Özellik grupları ve ekrandaki sıraları (18 teknik, 16 zihinsel, 10 fiziksel, 10 kalecilik = 54). */
export const ATTR_GROUPS: readonly { group: AttrGroup; list: readonly number[] }[] = [
  {
    group: 'technical',
    list: [
      A.finishing, A.longShots, A.shotPower, A.firstTouch, A.ballControl, A.dribbling, A.passing, A.longPassing,
      A.throughBalls, A.crossing, A.heading, A.penalties, A.setPieces, A.corners, A.marking, A.tackling,
      A.slidingTackle, A.technique,
    ],
  },
  {
    group: 'mental',
    list: [
      A.decisions, A.concentration, A.leadership, A.vision, A.flair, A.composure, A.positioning, A.offTheBall,
      A.workRate, A.teamwork, A.aggression, A.bravery, A.anticipation, A.determination, A.discipline, A.pressure,
    ],
  },
  {
    group: 'physical',
    list: [
      A.pace, A.acceleration, A.agility, A.balance, A.strength, A.stamina, A.jumping, A.naturalFitness, A.physicality,
      DISPLAY_INJURY,
    ],
  },
  {
    group: 'goalkeeping',
    list: [
      A.reflexes, A.oneOnOnes, A.handling, A.aerial, A.commandCrosses, A.gkPositioning, A.rushingOut, A.footwork,
      A.distribution, A.penaltySaving,
    ],
  },
];

/** Özelliğin grubu (ATTR sırasıyla). */
export const ATTR_GROUP_OF: readonly AttrGroup[] = (() => {
  const out = new Array<AttrGroup>(ATTR_COUNT).fill('technical');
  for (const g of ATTR_GROUPS) for (const i of g.list) if (i < ATTR_COUNT) out[i] = g.group;
  return out;
})();

/**
 * Yeni (şema 18) özelliklerin dayandığı özellikler: üretimde ve eski kayıt göçünde yeni özellik bunların
 * ortalamasına yakın çıkar (şut gücü uzaktan şut, bitiricilik ve güçle; top kontrolü ilk dokunuş ve driplingle…).
 */
export const ATTR_PARENTS: readonly (readonly number[])[] = (() => {
  const out: number[][] = Array.from({ length: ATTR_COUNT }, () => []);
  const set = (i: number, parents: number[]) => {
    out[i] = parents;
  };
  set(A.shotPower, [A.longShots, A.finishing, A.strength]);
  set(A.ballControl, [A.firstTouch, A.dribbling]);
  set(A.longPassing, [A.passing, A.vision]);
  set(A.throughBalls, [A.passing, A.vision]);
  set(A.penalties, [A.finishing, A.composure]);
  set(A.corners, [A.crossing, A.setPieces]);
  set(A.slidingTackle, [A.tackling, A.aggression]);
  set(A.technique, [A.firstTouch, A.dribbling, A.passing]);
  set(A.balance, [A.agility, A.strength]);
  set(A.naturalFitness, [A.stamina]);
  set(A.physicality, [A.strength, A.aggression]);
  set(A.concentration, [A.decisions, A.positioning]);
  set(A.leadership, [A.teamwork, A.decisions]);
  set(A.flair, [A.dribbling, A.vision]);
  set(A.bravery, [A.aggression, A.heading]);
  set(A.anticipation, [A.positioning, A.decisions]);
  set(A.determination, [A.workRate]);
  set(A.discipline, [A.teamwork, A.positioning]);
  set(A.pressure, [A.composure]);
  set(A.commandCrosses, [A.aerial, A.handling]);
  set(A.gkPositioning, [A.positioning, A.reflexes]);
  set(A.rushingOut, [A.oneOnOnes, A.acceleration]);
  set(A.footwork, [A.distribution, A.firstTouch]);
  set(A.penaltySaving, [A.reflexes, A.oneOnOnes]);
  return out;
})();

export const POS_KEYS = [
  'GK', 'DL', 'DC', 'DR', 'WBL', 'WBR', 'DM', 'ML', 'MC', 'MR', 'AML', 'AMC', 'AMR', 'ST',
] as const;

export type PosKey = (typeof POS_KEYS)[number];
export const POS_COUNT = POS_KEYS.length;

export const P = {
  GK: 0, DL: 1, DC: 2, DR: 3, WBL: 4, WBR: 5, DM: 6, ML: 7, MC: 8, MR: 9, AML: 10, AMC: 11, AMR: 12, ST: 13,
} as const satisfies Record<PosKey, number>;

/** Mevki yatkınlığı 0..20; bu değer ve üstü "doğal mevki" sayılır. */
export const POS_NATURAL = 18;
/** Bu değer ve üstü "oynayabilir" sayılır (oyuncu ekranının dili, mevki süzgeci ve listelerdeki öteki mevkiler). */
export const POS_COMPETENT = 14;
export const POS_MAX = 20;

/** Mevkinin hattı: 0 kaleci, 1 savunma, 2 orta saha, 3 hücum. Kadro dengesi ve listeleme için. */
export const POS_LINE: readonly number[] = [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3];

/** Gizli özellikler (1..20). Sıra kayıt formatının parçasıdır. */
export const HIDDEN_KEYS = [
  'consistency', 'bigMatches', 'injuryProne', 'professionalism', 'ambition', 'loyalty', 'temperament',
  'versatility',
  // V3 (şema 18) — kişilik: sportmenlik, adaptasyon, medyayla ilişki, takım arkadaşlarıyla uyum, yedek kalmaya
  // tolerans, para önceliği (yüksek: para, düşük: kariyer/forma).
  'sportsmanship', 'adaptability', 'media', 'harmony', 'benchTolerance', 'moneyFocus',
] as const;

/** Şema 17'deki gizli özellik sayısı. */
export const HIDDEN_COUNT_V17 = 8;

export type HiddenKey = (typeof HIDDEN_KEYS)[number];
export const HIDDEN_COUNT = HIDDEN_KEYS.length;

export const H = {
  consistency: 0, bigMatches: 1, injuryProne: 2, professionalism: 3, ambition: 4, loyalty: 5, temperament: 6,
  versatility: 7, sportsmanship: 8, adaptability: 9, media: 10, harmony: 11, benchTolerance: 12, moneyFocus: 13,
} as const satisfies Record<HiddenKey, number>;

/**
 * Mevki başına özellik ağırlıkları (ATTR sırası). Mevki puanı ve mevcut yetenek (CA) bu ağırlıklı
 * ortalamadan hesaplanır; oyuncu üretimi de aynı tabloyu profil olarak kullanır.
 */
function weights(entries: Partial<Record<AttrKey, number>>): number[] {
  const out = new Array<number>(ATTR_COUNT).fill(0);
  for (let i = 0; i < ATTR_COUNT; i++) out[i] = entries[ATTR_KEYS[i]!] ?? 0;
  return out;
}

const W_GK = weights({
  reflexes: 10, handling: 8, oneOnOnes: 7, aerial: 7, distribution: 3, positioning: 6, decisions: 4, composure: 3,
  agility: 5, jumping: 3, strength: 2, passing: 1, firstTouch: 1, pace: 1, acceleration: 2,
  gkPositioning: 6, commandCrosses: 4, rushingOut: 3, footwork: 2, penaltySaving: 1, concentration: 3, anticipation: 2,
  bravery: 2,
});
const W_DC = weights({
  tackling: 9, marking: 9, heading: 7, positioning: 9, strength: 7, jumping: 6, decisions: 5, composure: 4,
  pace: 5, acceleration: 3, passing: 3, firstTouch: 2, aggression: 3, teamwork: 3, workRate: 3, stamina: 3,
  agility: 2,
  slidingTackle: 4, anticipation: 5, concentration: 5, bravery: 4, physicality: 5, balance: 2, longPassing: 2,
  discipline: 2, leadership: 2,
});
const W_FB = weights({
  tackling: 7, marking: 6, positioning: 7, pace: 7, acceleration: 6, stamina: 6, crossing: 5, passing: 4,
  workRate: 5, teamwork: 4, decisions: 4, firstTouch: 3, dribbling: 3, heading: 2, strength: 3, agility: 3,
  composure: 2,
  slidingTackle: 3, anticipation: 4, concentration: 4, physicality: 2, balance: 2, discipline: 3, ballControl: 2,
  technique: 1,
});
const W_WB = weights({
  crossing: 7, pace: 7, acceleration: 6, stamina: 8, workRate: 7, tackling: 5, marking: 4, positioning: 5,
  dribbling: 5, passing: 4, teamwork: 4, firstTouch: 3, decisions: 4, offTheBall: 3, agility: 3, strength: 2,
  slidingTackle: 2, anticipation: 3, concentration: 3, naturalFitness: 3, balance: 2, ballControl: 2, technique: 2,
  discipline: 2,
});
const W_DM = weights({
  tackling: 8, positioning: 8, passing: 6, marking: 5, decisions: 6, workRate: 6, teamwork: 5, stamina: 6,
  strength: 5, composure: 4, firstTouch: 4, vision: 3, heading: 3, aggression: 3, pace: 3, acceleration: 2,
  slidingTackle: 3, anticipation: 6, concentration: 5, physicality: 4, longPassing: 4, discipline: 4, bravery: 2,
  balance: 2, ballControl: 2,
});
const W_MC = weights({
  passing: 9, vision: 6, decisions: 7, firstTouch: 6, workRate: 6, teamwork: 6, stamina: 6, tackling: 4,
  positioning: 4, composure: 5, offTheBall: 4, dribbling: 3, longShots: 3, strength: 3, pace: 3,
  acceleration: 3, agility: 2,
  longPassing: 5, throughBalls: 4, ballControl: 4, technique: 4, anticipation: 4, concentration: 3, discipline: 3,
  naturalFitness: 2, balance: 2, flair: 2, pressure: 2,
});
const W_WM = weights({
  crossing: 7, dribbling: 6, pace: 7, acceleration: 6, passing: 5, stamina: 6, workRate: 5, firstTouch: 5,
  teamwork: 4, offTheBall: 4, decisions: 4, agility: 4, tackling: 2, positioning: 2, vision: 3,
  ballControl: 4, technique: 3, flair: 3, balance: 3, naturalFitness: 3, anticipation: 2, corners: 1, discipline: 2,
});
const W_AMW = weights({
  dribbling: 8, pace: 8, acceleration: 7, crossing: 6, firstTouch: 6, offTheBall: 6, finishing: 5, agility: 6,
  passing: 4, vision: 4, composure: 4, decisions: 4, longShots: 2, stamina: 3, workRate: 2,
  ballControl: 5, technique: 5, flair: 5, balance: 4, anticipation: 3, shotPower: 2, pressure: 2,
});
const W_AMC = weights({
  passing: 7, vision: 8, firstTouch: 7, dribbling: 6, offTheBall: 6, composure: 6, decisions: 6, finishing: 5,
  longShots: 4, agility: 4, acceleration: 4, pace: 3, teamwork: 3, setPieces: 1,
  throughBalls: 6, ballControl: 5, technique: 6, flair: 6, anticipation: 4, balance: 3, shotPower: 2, pressure: 3,
  longPassing: 2,
});
const W_ST = weights({
  finishing: 10, offTheBall: 8, composure: 7, firstTouch: 6, heading: 5, pace: 6, acceleration: 6, strength: 5,
  dribbling: 4, decisions: 4, jumping: 3, longShots: 3, agility: 3, passing: 2, workRate: 2,
  shotPower: 5, ballControl: 4, technique: 4, anticipation: 6, balance: 3, physicality: 3, pressure: 3, bravery: 2,
  penalties: 1, determination: 2,
});

/** POS sırasıyla mevki ağırlıkları. */
export const POS_WEIGHTS: readonly (readonly number[])[] = [
  W_GK, W_FB, W_DC, W_FB, W_WB, W_WB, W_DM, W_WM, W_MC, W_WM, W_AMW, W_AMC, W_AMW, W_ST,
];

export const POS_WEIGHT_SUMS: readonly number[] = POS_WEIGHTS.map((w) => w.reduce((a, b) => a + b, 0));

/**
 * Bir mevkide doğal olan oyuncunun diğer mevkilere tipik yatkınlığı (0..20). Üretimde ikincil mevkiler
 * buradan türetilir; satır = doğal mevki, sütun = hedef mevki.
 */
export const POS_AFFINITY: readonly (readonly number[])[] = [
  /* GK  */ [20, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  /* DL  */ [0, 20, 9, 8, 16, 5, 7, 12, 5, 4, 7, 2, 2, 1],
  /* DC  */ [0, 8, 20, 8, 4, 4, 13, 2, 7, 2, 1, 1, 1, 3],
  /* DR  */ [0, 8, 9, 20, 5, 16, 7, 4, 5, 12, 2, 2, 7, 1],
  /* WBL */ [0, 16, 5, 5, 20, 7, 6, 15, 6, 5, 11, 3, 3, 1],
  /* WBR */ [0, 5, 5, 16, 7, 20, 6, 5, 6, 15, 3, 3, 11, 1],
  /* DM  */ [0, 6, 12, 6, 5, 5, 20, 4, 15, 4, 2, 6, 2, 2],
  /* ML  */ [0, 11, 2, 3, 14, 4, 5, 20, 10, 9, 16, 8, 7, 4],
  /* MC  */ [0, 4, 6, 4, 4, 4, 15, 8, 20, 8, 5, 14, 5, 4],
  /* MR  */ [0, 3, 2, 11, 4, 14, 5, 9, 10, 20, 7, 8, 16, 4],
  /* AML */ [0, 5, 1, 2, 9, 3, 2, 16, 7, 8, 20, 12, 12, 10],
  /* AMC */ [0, 1, 1, 1, 2, 2, 6, 8, 14, 8, 11, 20, 11, 11],
  /* AMR */ [0, 2, 1, 5, 3, 9, 2, 8, 7, 16, 12, 12, 20, 10],
  /* ST  */ [0, 1, 2, 1, 1, 1, 1, 4, 4, 4, 10, 12, 10, 20],
];
