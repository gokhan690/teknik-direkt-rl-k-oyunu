/** Taktik ekranının görünümü ve arayüzün ihtiyaç duyduğu sabit kataloglar (diziliş, rol, mevki adları). */

import { continentalCupOf, euroListOpen } from '../comp/cup';
import { contListRule } from '../comp/ruleBook';
import { isIncome, LEDGER_KEYS } from '../finance/ledger';
import { COACH, ENTRY, EV, OUTCOME, SHOT } from '../match/types';
import { VAR } from '../match/var';
import { WEATHER } from '../match/weather';
import { ATTR_GROUPS, ATTR_KEYS, DISPLAY_INJURY, HIDDEN_KEYS, POS_COUNT, POS_KEYS, POS_LINE, POS_NATURAL } from '../model/attrs';
import { HABIT_KEYS } from '../model/habits';
import { clamp } from '../core/detMath';
import { nationalFit } from '../intl/job';
import { fixtureById } from '../model/friendly';
import type { GameState, Player, Tactic } from '../model/state';
import { nationalTurn, ownTactic, ownTeam, userSide } from '../sim/ownTeam';
import { INJURIES } from '../player/injury';
import { ratingAt } from '../player/rating';
import { nextDisc } from '../player/stats';
import { FORMATIONS, layoutOf } from '../tactics/formations';
import {
  actorsOf, buildPlan, PLAN_KEYS, planConflicts, planStatus, previewPlan, type PlanActors, type PlanConflict, type PlanPreview,
} from '../tactics/plans';
import { meanRun, runLevel, secondRuns } from '../tactics/secondShape';
import { slotShape } from '../tactics/shape';
import { GROUP_OF_POS } from '../player/groups';
import { ROLES, ROLES_BY_POS } from '../tactics/roles';
import { cloneTactic, tacticProblems, type TacticProblem } from '../tactics/tactic';
import { lineupSwaps, type SwapReason } from '../sim/matchday';
import { canPlay, findPlayer, squadOf } from '../world/lookup';
import { habitFit, habitStance, obeyShare } from '../match/habits';
import { awayDays, injuryView, joinName, toOverall, type InjuryView } from './common';
import { PERSONALITY_KEYS } from '../player/personality';
import { blockReasons, type BlockReason } from './eligibility';
import { nationRef, seenShift, type NationRef } from './national';

/** Bu yatkınlığın altındaki oyuncu mevkiye yabancı sayılır (taktik ekranı uyarır). */
const POS_PLAYABLE = 12;

/** Oyun boyunca değişmeyen tablolar; arayüz bir kez ister. */
export interface CatalogView {
  /** Özellik adları: 53 özellik + görünen 54. (`DISPLAY_INJURY`: gizli sakatlığa yatkınlık; yüksek değer kötüdür). */
  attrs: string[];
  attrGroups: { group: string; list: number[] }[];
  /** Yüksek değeri kötü olan (ters renkli) görünen özellikler. */
  invertedAttrs: number[];
  positions: string[];
  /** Mevkinin hattı: 0 kaleci, 1 savunma, 2 orta saha, 3 hücum. */
  posLine: number[];
  /** Mevkinin grubu (`GROUP_OF_POS`): 0 kaleci, 1 stoper, 2 bek, 3 merkez orta saha, 4 kanat, 5 forvet. */
  posGroup: number[];
  /**
   * Dizilişler. `variants`: varyantlar ([0] temel yerleşim; `code` varsa ekranda o gösterilir, ör. "6-8-8").
   * `twin`: yerleşimi bu dizilişe çok benzeyen başka bir diziliş (yoksa -1); ekran benzerliği açıkça söyler.
   */
  formations: { key: string; slots: { pos: number; x: number }[]; variants: { key: string; code: string | null; slots: { pos: number; x: number }[] }[]; twin: number }[];
  /** Oyun planlarının adları (PLAN sayısı → ad): dengeli, atak, defans, rölanti, kontra, önde baskı. */
  plans: string[];
  roles: { key: string; positions: number[]; keyAttrs: number[] }[];
  rolesByPos: number[][];
  injuries: string[];
  ledger: string[];
  /** Gelir ve gider kalemlerinin `ledger` içindeki sıraları (gösterim sırasıyla). */
  ledgerIn: number[];
  ledgerOut: number[];
  /** Maç olayı türlerinin adları (EV sayısı → ad) ve şut türleri (SHOT sayısı → ad). */
  events: string[];
  shots: string[];
  /** Tehlikeli giriş türleri (ENTRY) ve YZ menajer hamleleri (COACH): sayı → ad. */
  entries: string[];
  coach: string[];
  /** Hava (WEATHER) ve video hakem kararları (VAR): sayı → ad. */
  weathers: string[];
  videoCalls: string[];
  /** Pozisyon sonuçları (OUTCOME): sayı → ad (0 boştur). */
  outcomes: string[];
  /** Alışkanlık adları (HABIT_KEYS sırası) ve kişilik özellikleri (HIDDEN_KEYS sırası; V3). */
  habits: string[];
  traits: string[];
  /** Profilde gösterilen on iki kişilik özelliği (`PlayerView.personality` sırası; V3). */
  personality: string[];
}

/** `{ ad: sayı }` tablosunu sayıya göre sıralı ad dizisine çevirir. */
function namesByIndex(table: Readonly<Record<string, number>>): string[] {
  const out: string[] = [];
  for (const key of Object.keys(table).sort()) out[table[key]!] = key;
  return out;
}

export function catalogView(): CatalogView {
  return {
    attrs: [...ATTR_KEYS, 'injuryProne'],
    attrGroups: ATTR_GROUPS.map((g) => ({ group: g.group, list: [...g.list] })),
    invertedAttrs: [DISPLAY_INJURY],
    positions: [...POS_KEYS],
    posLine: [...POS_LINE],
    posGroup: [...GROUP_OF_POS],
    formations: FORMATIONS.map((f) => ({
      key: f.key,
      slots: f.slots.map((s) => ({ ...s })),
      variants: f.variants.map((v) => ({ key: v.key, code: v.code ?? null, slots: v.slots.map((s) => ({ ...s })) })),
      twin: f.twin ?? -1,
    })),
    plans: [...PLAN_KEYS],
    roles: ROLES.map((r) => ({ key: r.key, positions: [...r.positions], keyAttrs: [...r.keyAttrs] })),
    rolesByPos: ROLES_BY_POS.map((list) => [...list]),
    injuries: INJURIES.map((i) => i.key),
    ledger: [...LEDGER_KEYS],
    ledgerIn: LEDGER_KEYS.map((_, i) => i).filter(isIncome),
    ledgerOut: LEDGER_KEYS.map((_, i) => i).filter((i) => !isIncome(i)),
    events: namesByIndex(EV),
    shots: namesByIndex(SHOT),
    entries: namesByIndex(ENTRY),
    coach: namesByIndex(COACH),
    weathers: namesByIndex(WEATHER),
    videoCalls: namesByIndex(VAR),
    outcomes: namesByIndex(OUTCOME),
    habits: [...HABIT_KEYS],
    traits: [...HIDDEN_KEYS],
    personality: [...PERSONALITY_KEYS],
  };
}

export interface TacticPlayerView {
  id: number;
  first: string;
  last: string;
  /** POS sırasıyla o mevkideki genel güç 1..99. */
  posOvr: number[];
  /** POS sırasıyla mevkiye uygunluk: 0 yabancı, 1 idare eder, 2 doğal (`TacticView.fits` ile aynı ölçü). */
  fam: number[];
  bestPos: number;
  cond: number;
  sharp: number;
  morale: number;
  injury: InjuryView | null;
  /** Milli takım izninden dönmesine kalan gün (izinde değilse 0). */
  away: number;
  susp: number;
  available: boolean;
  /**
   * Sıradaki maçta oynayamıyorsa nedenleri (kod; bkz. `views/eligibility.ts`): sakat, bu müsabakada cezalı, milli
   * izinde, oynama hakkı başlamadı, kıta kupası listesinde değil (liste açık / dolu / kapalı / süre geçti).
   * Oynayabiliyorsa boş. `available` ile her zaman tutarlıdır.
   */
  blocks: BlockReason[];
}

/** Bir mevkinin sahadaki yeri: koridor 0 (sol) … 2 (sağ), dilim 0 (kendi ceza sahası) … 5 (rakip ceza sahası). */
export type PitchSpot = [number, number];

/** Plan paneli: taktiğin hangi plana denk geldiği, üç faz görünümü, kilit oyuncular, en büyük risk, çakışmalar. */
export interface PlanPanelView {
  formation: number;
  variant: number;
  /** Taktiğin başlangıç planı (PLAN; hiç plan seçilmemiş eski taktikte -1) ve elle değiştirilip değiştirilmediği ("Özel"). */
  plan: number;
  custom: boolean;
  /** Güçlü kanat: 0 sol, 1 sağ (plan ayna görüntüsüyle kurulur). */
  mirror: number;
  /** Pas riski 1..3 ve kontrada ilk hedef (0 belirsiz, 1 arkaya, 2 ayağa). */
  risk: number;
  outlet: number;
  /**
   * Üç faz: top bizde (`own`), top rakipte (`opp`), top kaybı anı (`trans`). Her biri mevki sırasıyla sahadaki yer.
   * Motorun hesapladığı yerleşimin kendisidir (bkz. tactics/shape.ts).
   */
  phases: { own: PitchSpot[]; opp: PitchSpot[]; trans: PitchSpot[] };
  /**
   * Top rakipteyken ayrı diziliş (yoksa null). `pos`: asıl dizilişin her yerindeki oyuncunun oradaki mevkisi; `run`: o yere ek
   * koşusu, `load`: takımın toplamı (0 az, 1 orta, 2 çok).
   */
  second: { formation: number; variant: number; pos: number[]; run: number[]; load: number } | null;
  /**
   * Mevki başına: hücumda gittiği yer (`attack`), top kaybında kapatacağı bölge (`cover`), top kaybında açıkta
   * kalma payı (0 yerinde … 100 tamamen ileride) ve görev kilidi.
   */
  slots: { attack: PitchSpot; cover: PitchSpot; exposed: number; lock: boolean }[];
  /** Kilit oyuncular (mevki indeksleri): ilk presçi, top kazanınca ilk hedef, koşan, genişlik verenler, geride kalanlar. */
  actors: PlanActors;
  /** Planın en büyük riski (anahtar: even, behindBack, pinned, blunt, closed, broken). */
  topRisk: string;
  /** Çakışmalar (kilitli görev plana uymuyor, iki bek birlikte çıkıyor …) ve önerilen çözümleri. */
  conflicts: PlanConflict[];
  /**
   * Alışkanlık notları (V3): ilk 11'deki oyuncunun alışkanlığı talimatına ters (`clash`; `obey`: talimata uyma payı
   * %), talimatıyla aynı yönde (`agree`), takım planına uyuyor (`fit`) ya da ters düşüyor (`misfit`).
   */
  habitNotes: HabitNote[];
  /** Geri alınabilecek değişiklik var mı. */
  canUndo: boolean;
  /** Yalnızca sıradaki maç için kurulmuş plan (yoksa null). */
  oneOff: { plan: number; custom: boolean; formation: number; variant: number } | null;
}

export interface HabitNote {
  slot: number;
  habit: number;
  kind: 'clash' | 'agree' | 'fit' | 'misfit';
  obey: number;
}

/** Oyuncunun alışkanlıkları ve özellikleri (kadrodaki ya da maçtaki oyuncu). */
type HabitSource = (id: number) => { habits: readonly number[]; attrs: readonly number[] } | undefined;

function habitNotes(tactic: Tactic, source: HabitSource | undefined): HabitNote[] {
  const out: HabitNote[] = [];
  if (!source) return out;
  tactic.slots.forEach((ts, slot) => {
    const p = ts.player === null ? undefined : source(ts.player);
    if (!p) return;
    const obey = Math.round(obeyShare(p.attrs) * 100);
    for (const habit of p.habits) {
      const stance = habitStance(habit, ts);
      const fit = habitFit(habit, tactic, ts.pos);
      if (stance < 0) out.push({ slot, habit, kind: 'clash', obey });
      else if (stance > 0) out.push({ slot, habit, kind: 'agree', obey });
      if (fit > 0) out.push({ slot, habit, kind: 'fit', obey });
      else if (fit < 0) out.push({ slot, habit, kind: 'misfit', obey });
    }
  });
  const order = { clash: 0, misfit: 1, fit: 2, agree: 3 };
  return out.sort((a, b) => order[a.kind] - order[b.kind] || a.slot - b.slot || a.habit - b.habit);
}

/** Kayıtlı düzenin özeti: diziliş, varyant, plan ve elle değiştirilmiş mi. */
export interface PresetPlanView {
  formation: number;
  variant: number;
  plan: number;
  custom: boolean;
}

const round2 = (v: number): number => Math.round(v * 100) / 100;

function secondView(tactic: Tactic): PlanPanelView['second'] {
  const second = tactic.defShape;
  if (!second) return null;
  const layout = layoutOf(second);
  return {
    formation: second.formation, variant: second.variant, pos: second.map.map((slot) => layout[slot]!.pos),
    run: secondRuns(tactic, second).map((run) => runLevel(run)), load: runLevel(meanRun(tactic, second), true),
  };
}

/** Taktiğin plan paneli (kullanıcının kalıcı taktiği ya da maç içindeki taktiği için). */
export function planPanel(tactic: Tactic, canUndo = false, oneOff: Tactic | null = null, source?: HabitSource): PlanPanelView {
  const status = planStatus(tactic);
  const own: PitchSpot[] = [];
  const opp: PitchSpot[] = [];
  const trans: PitchSpot[] = [];
  const slots: PlanPanelView['slots'] = [];
  tactic.slots.forEach((slot, i) => {
    const shape = slotShape(tactic, i);
    const attack: PitchSpot = [round2(shape.ax), round2(shape.ay)];
    const cover: PitchSpot = [round2(shape.dx), round2(shape.dy)];
    own.push(attack);
    opp.push(cover);
    // Top kaybı anı: yerinde kalan oyuncu savunma yerine dönmüştür, açıkta kalan hâlâ ileridedir.
    trans.push([round2(shape.dx + (shape.ax - shape.dx) * shape.expo), round2(shape.dy + (shape.ay - shape.dy) * shape.expo)]);
    slots.push({ attack, cover, exposed: Math.round(shape.expo * 100), lock: slot.lock === 1 });
  });
  const base = status.plan >= 0 ? status.plan : 0;
  const once = oneOff ? planStatus(oneOff) : null;
  return {
    formation: tactic.formation,
    variant: tactic.variant,
    plan: status.plan,
    custom: status.custom,
    mirror: tactic.mirror,
    risk: tactic.risk,
    outlet: tactic.outlet,
    phases: { own, opp, trans },
    second: secondView(tactic),
    slots,
    actors: actorsOf(layoutOf(tactic), tactic.slots, base, tactic.mirror === 1 ? 1 : -1),
    topRisk: buildPlan(tactic.formation, tactic.variant, base, tactic.mirror).risk,
    conflicts: planConflicts(tactic),
    habitNotes: habitNotes(tactic, source),
    canUndo,
    oneOff: once && oneOff ? { plan: once.plan, custom: once.custom, formation: oneOff.formation, variant: oneOff.variant } : null,
  };
}

/**
 * Planı uygulamadan önceki önizleme: hangi mevkilerin görevi değişecek, hangi takım ayarları değişecek, kilit
 * oyuncular, en büyük risk ve çakışmalar. `inMatch`: maç içindeki taktik üzerinden (canlı maç varsa).
 */
export function planPreviewView(state: GameState, args: { plan: number; mirror?: number; outlet?: number; inMatch?: boolean }): PlanPreview | null {
  let tactic = ownTactic(state);
  if (args.inMatch) {
    const ms = state.live;
    if (ms === null) return null;
    const fixture = fixtureById(state, ms.fixture)!;
    tactic = ms.teams[userSide(state, fixture)]!.tactic;
  }
  if (!Number.isInteger(args.plan) || args.plan < 0 || args.plan >= PLAN_KEYS.length) return null;
  return previewPlan(tactic, args.plan, {
    ...(args.mirror === 0 || args.mirror === 1 ? { mirror: args.mirror } : {}),
    ...(args.outlet === 1 || args.outlet === 2 ? { outlet: args.outlet } : {}),
  });
}

export interface TacticView {
  tactic: Tactic;
  players: TacticPlayerView[];
  problems: TacticProblem[];
  benchSize: number;
  /** Yuva başına uyum: rolün anahtar özelliklerinin ortalaması (1..99; boş yuvada 0) ve mevki yatkınlığı (0 yabancı, 1 idare eder, 2 doğal). */
  fits: { role: number; fam: number }[];
  /** Kayıtlı düzen yuvaları: doluysa dizilişin adı, boşsa null. */
  presets: (string | null)[];
  /** Kayıtlı düzenlerin planı (yuva boşsa null): ör. A 4-3-3 Atak, B 4-3-3 Rölanti, C 5-4-1 Defans. */
  presetPlans: (PresetPlanView | null)[];
  /** Oyun planı paneli. */
  plan: PlanPanelView;
  /** Sıradaki maçın kapsamı: 0 lig, 1 ulusal kupa, 2 kıta kupası (ceza ve kıta listesi buna göre okunur). */
  scope: number;
  /**
   * Sıradaki maç kıta kupası maçıysa ve liste kurulduysa listenin durumu: kayıtlı oyuncu sayısı, üst sınır, liste
   * değişikliğe açık mı ve kupanın kimliği (liste ekranına gitmek için); aksi halde null.
   */
  euro: { count: number; max: number; open: boolean; cup: number } | null;
  /**
   * Maç günü (maç bekliyor, henüz başlamadı): seçili ilk 11'de oynayamayacak oyuncular ve yalnız bu maçlık yerlerine
   * girecekler. Kalıcı ilk 11 değişmez. Başka günlerde boş.
   */
  swaps: LineupSwapView[];
  /** Milli maç durağında ekran milli takımın taktiğini gösterir: ülkesi; kulüp taktiğinde null. */
  national: NationRef | null;
}

/** İlk 11'de bu maçlık değişiklik: oynayamayacak oyuncu, yerine giren ve nedeni. */
export interface LineupSwapView {
  out: number;
  outName: string;
  in: number;
  inName: string;
  reason: SwapReason;
}

export function swapViews(state: GameState, disc: number): LineupSwapView[] {
  const name = (id: number): string => {
    const p = findPlayer(state, id);
    return p ? joinName(p.first, p.last) : '';
  };
  return lineupSwaps(state, state.clubs[state.user.clubId]!, disc).map((s) => ({ out: s.out, outName: name(s.out), in: s.in, inName: name(s.in), reason: s.reason }));
}

/** Mevki yatkınlığı (0..20) → uygunluk: 0 yabancı, 1 idare eder, 2 doğal. */
export function famLevel(fam: number): number {
  return fam >= POS_NATURAL ? 2 : fam >= POS_PLAYABLE ? 1 : 0;
}

export function tacticPlayers(state: GameState, clubId: number): TacticPlayerView[] {
  const club = state.clubs[clubId]!;
  const disc = nextDisc(state, clubId);
  return squadOf(state, club).map((p) => playerOf(state, p, p.susp[disc] ?? 0, canPlay(state, club, p, disc), blockReasons(state, club, p, disc)));
}

/** `shift`: ekranda yazan güç ile gerçek güç arasındaki fark (bilgi sisi; kendi oyuncusunda 0). */
function playerOf(state: GameState, p: Player, susp: number, available: boolean, blocks: BlockReason[], shift = 0): TacticPlayerView {
  const posOvr: number[] = [];
  let best = 0;
  for (let pos = 0; pos < POS_COUNT; pos++) {
    posOvr.push(clamp(toOverall(ratingAt(p.attrs, p.pos, pos)) + shift, 1, 99));
    if (posOvr[pos]! > posOvr[best]!) best = pos;
  }
  return {
    id: p.id, first: p.first, last: p.last, posOvr, fam: p.pos.map(famLevel), bestPos: best, cond: p.cond, sharp: p.sharp, morale: p.morale,
    injury: injuryView(state, p), away: awayDays(state, p), susp, available, blocks,
  };
}

/** Milli takımın aday kadrosu: tek engel sakatlıktır, başka kulüplerin oyuncuları tanındığı kadar görünür. */
function nationalPlayers(state: GameState, squad: readonly Player[]): TacticPlayerView[] {
  return squad.map((p) => {
    const fit = nationalFit(state, p);
    return { ...playerOf(state, p, 0, fit, fit ? [] : ['injured'], seenShift(state, p)), away: 0 };
  });
}

export function tacticView(state: GameState): TacticView {
  const club = state.clubs[state.user.clubId]!;
  const job = nationalTurn(state);
  const team = ownTeam(state);
  const { tactic } = team;
  const disc = job ? 0 : nextDisc(state, club.id);
  const problems = tacticProblems(tactic, team.ids, (id) => {
    const p = findPlayer(state, id);
    return p !== undefined && team.can(p);
  });
  const euroCup = job ? undefined : continentalCupOf(state, club.id);
  return {
    tactic: cloneTactic(tactic),
    players: job ? nationalPlayers(state, team.squad) : tacticPlayers(state, club.id),
    problems,
    benchSize: team.bench,
    fits: tactic.slots.map((slot) => {
      const p = slot.player === null ? undefined : findPlayer(state, slot.player);
      const keys = ROLES[slot.role]?.keyAttrs ?? [];
      if (!p || keys.length === 0) return { role: 0, fam: 2 };
      let sum = 0;
      for (const k of keys) sum += p.attrs[k]!;
      // Başka kulübün oyuncusunda rol uyumu da ekrandaki güç kadar sislidir.
      return { role: toOverall(sum / keys.length) + (job ? seenShift(state, p) : 0), fam: famLevel(p.pos[slot.pos]!) };
    }),
    presets: [0, 1, 2].map((i) => {
      const preset = state.user.presets[i];
      return preset ? FORMATIONS[preset.formation]?.key ?? '' : null;
    }),
    presetPlans: [0, 1, 2].map((i) => {
      const preset = state.user.presets[i];
      if (!preset) return null;
      const status = planStatus(preset);
      return { formation: preset.formation, variant: preset.variant, plan: status.plan, custom: status.custom };
    }),
    plan: planPanel(tactic, team.undo.length > 0, job ? null : state.user.oneOff, (id) => findPlayer(state, id)),
    scope: disc,
    euro: euroCup && club.euro.length > 0 && disc === 2
      ? { count: club.euro.filter((id) => club.squad.includes(id)).length, max: contListRule(euroCup).max, open: euroListOpen(state, club), cup: euroCup.id }
      : null,
    swaps: state.pending?.kind === 'match' && state.live === null ? swapViews(state, disc) : [],
    national: job ? nationRef(state, job.nation) : null,
  };
}
