/**
 * Yönetimin değerlendirmesi: sezon başı hedefleri ve güven değişimlerinin gerekçe kaydı. Lig sırası hedefi
 * `setTargets`'te konur; burada kıta kupasında beklenen aşama ile sezon sonu kıta kupası ve bütçe değerlendirmesi
 * hesaplanır. Güveni değiştiren her karar (aylık lig, sezon sonu lig / kıta kupası / kupa / bütçe, basın)
 * kullanıcının kulübünde gerekçesiyle `board.notes`'a yazılır; arayüz bunu "neden değişti" diye gösterir.
 */

import { BALANCE } from '../balance';
import { continentalCupOf, CUP, hasRelPlayoff, isContinental, playoffCupOf, relPlayoffPair, roundSize, STAGE_GROUP, STAGE_PHASE, STAGE_QUAL } from '../comp/cup';
import { hasPlayoffRound } from '../comp/regions';
import { clamp } from '../core/detMath';
import { wageBill, wageRatio } from '../finance/finance';
import { MAX_BOARD_NOTES, type Club, type Competition, type Cup, type GameState } from '../model/state';

const B = BALANCE.board;

/** Gerekçe türleri (`BoardNote.kind`). */
export const BOARD_NOTE = { leagueMonth: 0, leagueSeason: 1, europe: 2, cup: 3, budget: 4, press: 5, pledge: 6, promise: 7, cupUpset: 8 } as const;
/** Sezon sonu bütçe değerlendirmesinin sonucu. */
export const BUDGET = { kept: 0, over: 1, rule: 2 } as const;
/** Aşama kodu: kupayı kazanmak (öteki kodlar `cup.ts` tur kodlarıdır). */
export const STAGE_WINNER = 100;

/**
 * Lig sırasının tehlike kodu (`BoardNote.c`, lig notlarında): 0 yok, 1 son sıralar (düşmenin olmadığı lig), 2 düşme hattının altı,
 * 3 düşme hattının hemen üstü.
 */
export const ZONE = { none: 0, bottom: 1, relegation: 2, near: 3 } as const;

/**
 * Ligin tehlike bölgesi: sondan kaç sıra ve düşme gerçekten var mı. Düşen yer sayısı küme değişimiyle aynı kuraldır
 * (`comp/season.ts endSeason`); düşmenin olmadığı ligde son `bottomPlaces` sıradır (kısa ligde takım sayısının en çok dörtte biri).
 */
export function dangerZone(state: GameState, comp: Competition): { size: number; real: boolean } {
  const lower = state.comps.find((c) => c.nation === comp.nation && c.tier === comp.tier + 1);
  const down = lower ? Math.min(comp.rules.relegated, lower.rules.promoted) : 0;
  if (down > 0) return { size: down, real: true };
  return { size: Math.min(B.bottomPlaces, Math.floor(comp.clubs.length / 4)), real: false };
}

/** Sıranın tehlike kodu (`ZONE`). */
export function zoneOf(state: GameState, comp: Competition, pos: number): number {
  const { size, real } = dangerZone(state, comp);
  const line = comp.clubs.length - size;
  if (size > 0 && pos > line) return real ? ZONE.relegation : ZONE.bottom;
  return real && pos === line ? ZONE.near : ZONE.none;
}

/** Sezon sonunda kulüp tehlike bölgesinde mi kaldı: düşme play-off'unu kazanan kulüp ligde kaldığı için bölgede sayılmaz. */
export function seasonZone(state: GameState, comp: Competition, club: number, pos: number): number {
  const zone = zoneOf(state, comp, pos);
  if (zone !== ZONE.relegation && zone !== ZONE.bottom) return ZONE.none;
  if (hasRelPlayoff(state, comp)) {
    const pair = relPlayoffPair(state, comp);
    if (pair && pair[0] === club && playoffCupOf(state, comp)?.winner === club) return ZONE.none;
  }
  return zone;
}

/**
 * Aylık lig notu. Hedefte ya da en çok iki sıra üstünde küçük artı; bir-iki sıra altında değişim yok (beta: önceden altı da +1
 * alıyordu ve hedefin altında geçen sezonun aylık artıları sezon sonu cezasını silebiliyordu). Tehlike bölgesi ayrıca eksi yazar;
 * ilk notlarda sıra henüz oturmadığı için düşüş `earlyDrop` ile sınırlıdır.
 */
export function leagueMonthDelta(target: number, pos: number, zone: number, played: number): number {
  const diff = target - pos;
  const base = diff >= 0 && diff <= 2 ? 1 : diff < 0 && diff >= -2 ? 0 : Math.round(diff * B.perPlace);
  const danger = zone === ZONE.bottom || zone === ZONE.relegation ? B.zoneDrop : zone === ZONE.near ? B.nearDrop : 0;
  return clamp(base - danger, -(played < B.fullGames ? B.earlyDrop : B.maxDrop), B.maxGain);
}

/** Sezon sonu lig notu: hedeften sapma, tehlike bölgesinde bitirdiyse ek ceza. */
export function leagueSeasonDelta(target: number, pos: number, zone: number): number {
  const danger = zone === ZONE.bottom || zone === ZONE.relegation ? B.zoneSeason : 0;
  return clamp(Math.round((target - pos) * B.seasonPerPlace) - danger, -B.seasonMax, B.seasonMax);
}

/**
 * Ulusal kupanın erken turlarında `from` (dahil) ile bugün arasında biten sürprizler: kulübün kademesi ile rakibinki farklıysa
 * -1 alt ligden takıma elendi, +1 üst ligden takımı eledi. Bir ayda ikisi de olduysa toplamı. `since` kulübün menajerinin göreve
 * başladığı gündür: göreve gelmeden önceki maç yeni menajerin hesabına yazılmaz.
 */
export function cupUpsets(state: GameState, from: number, since: (club: number) => number = () => 0): Map<number, number> {
  const out = new Map<number, number>();
  const tier = (club: number) => state.comps[state.clubs[club]!.comp]!.tier;
  for (const cup of state.cups) {
    if (cup.kind !== CUP.national) continue;
    for (const round of cup.rounds) {
      if (round.ties.length < B.cupEarlyTies) continue;
      for (const tie of round.ties) {
        const last = state.fixtures[tie.second >= 0 ? tie.second : tie.fixture];
        if (tie.winner < 0 || !last || last.day < from || last.day >= state.today) continue;
        const loser = tie.winner === tie.home ? tie.away : tie.home;
        if (tier(loser) >= tier(tie.winner)) continue;
        if (last.day >= since(loser)) out.set(loser, (out.get(loser) ?? 0) - 1);
        if (last.day >= since(tie.winner)) out.set(tie.winner, (out.get(tie.winner) ?? 0) + 1);
      }
    }
  }
  return out;
}

/** Kullanıcının kulübünde güven değişiminin gerekçesini yazar (güveni değiştirmez). Aynı günün basın notları birleşir. */
export function logBoard(state: GameState, club: Club, kind: number, delta: number, a = 0, b = 0, c = 0): void {
  if (club.id !== state.user.clubId) return;
  const notes = club.board.notes;
  const last = notes[notes.length - 1];
  if (kind === BOARD_NOTE.press && last && last.kind === kind && last.day === state.today) {
    last.delta += delta;
    if (last.delta === 0) notes.pop();
    return;
  }
  // Aylık lig değerlendirmesi değişim 0 olsa da yazılır (hedefin bir-iki sıra altı: "değişim yok" gerekçesi görünür).
  if (delta === 0 && kind !== BOARD_NOTE.europe && kind !== BOARD_NOTE.budget && kind !== BOARD_NOTE.leagueSeason && kind !== BOARD_NOTE.leagueMonth) return;
  notes.push({ day: state.today, kind, delta, a, b, c });
  if (notes.length > MAX_BOARD_NOTES) notes.splice(0, notes.length - MAX_BOARD_NOTES);
}

function cupOfKind(state: GameState, kind: number): Cup | undefined {
  return state.cups.find((c) => isContinental(c) && c.kind === kind);
}

/** Aşama ölçeğinin en üst basamağı (şampiyonluk). */
function topLevel(cup: Cup): number {
  return 2 + cup.rounds.length;
}

/** Lig aşamasındaki takım sayısı; kura çekilmediyse yer tutucu maçlardan okunur. */
function phaseTeams(state: GameState, cup: Cup): number {
  const drawn = cup.groups.reduce((n, g) => n + g.clubs.length, 0);
  if (drawn > 0) return drawn;
  let slots = 0;
  for (const f of state.fixtures) if (f.cup === cup.id && f.round === 1) slots += 2;
  return slots;
}

/** O basamağa (ya da ötesine) kalan takım sayısı: 1 lig aşaması, 2+i eleme turu i, en üstü şampiyon. */
function reach(state: GameState, cup: Cup, level: number): number {
  if (level <= 1) return phaseTeams(state, cup);
  if (level >= topLevel(cup)) return 1;
  const round = cup.rounds[level - 2]!;
  const ties = round.fixtures.length / round.legs;
  // Play-off turunu oynayanlar ve o turu oynamadan geçenler birlikte "lig aşamasını geçenler"dir.
  return level === 2 && hasPlayoffRound(cup) ? ties * 2 + cup.direct : ties * 2;
}

function inQualifying(cup: Cup, club: number): boolean {
  if (cup.wait?.includes(club) || cup.pre?.some((r) => r.enter.includes(club))) return true;
  return cup.qual !== null && cup.qual.ties.some((t) => t.home === club || t.away === club);
}

/**
 * Sezon başı beklentisi: kulübün kupadaki itibar sırası, bir basamağa kalan takım sayısının `euroShare` katı
 * içindeyse o basamak beklenir. En düşük beklenti kulübün kupaya girdiği basamaktır.
 */
export function europeGoal(state: GameState, cup: Cup, club: number): number {
  const ranked = [...cup.clubs].sort((a, b) => state.clubs[b]!.rep - state.clubs[a]!.rep || a - b);
  const rank = ranked.indexOf(club) + 1;
  // Baştan elemeli kupada (Kuzey Amerika) lig aşaması basamağı yoktur: herkes ilk eleme turundan girer.
  const entry = inQualifying(cup, club) ? 0 : cup.groupRounds === 0 ? 2 : 1;
  for (let level = topLevel(cup); level > entry; level--) {
    if (rank <= reach(state, cup, level) * B.euroShare) return level;
  }
  return entry;
}

/** Kulübün kupada ulaştığı basamak (sezon içinde: şu ana kadar). */
export function europeReached(cup: Cup, club: number): number {
  if (cup.winner === club) return topLevel(cup);
  for (let i = cup.rounds.length - 1; i >= 0; i--) {
    if (cup.rounds[i]!.ties.some((t) => t.home === club || t.away === club)) return 2 + i;
  }
  if (cup.direct > 0 && cup.byes.includes(club)) return 3;
  return cup.groups.some((g) => g.clubs.includes(club)) ? 1 : 0;
}

/** Kulüp bu kupadan elendi mi: eşleşme kaybetti, lig aşamasından çıkamadı ya da kupa başka kulüple bitti. */
export function europeOut(cup: Cup, club: number): boolean {
  if (cup.winner === club) return false;
  if (cup.winner >= 0) return true;
  const all = [...(cup.pre ?? []), ...(cup.qual ? [cup.qual] : []), ...cup.rounds];
  if (all.some((r) => r.ties.some((t) => (t.home === club || t.away === club) && t.winner >= 0 && t.winner !== club))) return true;
  // Lig aşaması bitip eleme kurası çekildiyse kurada da doğrudan çıkanlarda da olmayan kulüp elenmiştir.
  const drawn = cup.rounds[0]?.ties ?? [];
  return drawn.length > 0 && cup.groups.some((g) => g.clubs.includes(club)) && !cup.byes.includes(club)
    && !cup.rounds.some((r) => r.ties.some((t) => t.home === club || t.away === club));
}

/** Basamağın arayüz kodu: ön eleme, lig aşaması, tur kodu (`roundSize`) ya da şampiyonluk. */
export function stageCode(cup: Cup, level: number): number {
  if (level <= 0) return STAGE_QUAL;
  if (level === 1) return cup.direct > 0 ? STAGE_PHASE : STAGE_GROUP;
  if (level >= topLevel(cup)) return STAGE_WINNER;
  return roundSize(cup, level - 2);
}

/** Sezon fikstürü kurulunca: her kulübün kıta kupası ve o kupada beklenen aşama (kupası olmayanda -1). */
export function setEuropeGoals(state: GameState): void {
  for (const club of state.clubs) {
    club.board.euroCup = -1;
    club.board.euroGoal = -1;
  }
  for (const cup of state.cups) {
    if (!isContinental(cup)) continue;
    for (const id of cup.clubs) {
      const board = state.clubs[id]!.board;
      board.euroCup = cup.kind;
      board.euroGoal = europeGoal(state, cup, id);
    }
  }
}

export interface EuropeResult {
  /** Beklenen ve (başlanan kupanın ölçeğinde) ulaşılan basamak. */
  goal: number;
  level: number;
  /** Arayüz kodları: hedef başlanan kupada, ulaşılan aşama bitirilen kupada. */
  goalStage: number;
  reachedStage: number;
  startKind: number;
  finalKind: number;
  delta: number;
}

/**
 * Kıta kupası değerlendirmesi. Ön elemede elenip alt kupaya düşen kulübün orada ulaştığı basamak bir eksik sayılır
 * (alt kupanın lig aşaması, üst kupanın ön elemesinde kalmakla aynıdır).
 */
export function europeResult(state: GameState, club: Club): EuropeResult | null {
  const board = club.board;
  if (board.euroCup < 0 || board.euroGoal < 0) return null;
  const start = cupOfKind(state, board.euroCup);
  if (!start) return null;
  const final = continentalCupOf(state, club.id) ?? start;
  const reached = europeReached(final, club.id);
  const level = final.kind === start.kind ? reached : Math.max(0, reached - 1);
  return {
    goal: board.euroGoal, level, goalStage: stageCode(start, board.euroGoal), reachedStage: stageCode(final, reached),
    startKind: start.kind, finalKind: final.kind,
    delta: clamp((level - board.euroGoal) * B.euroPerStage, -B.euroMax, B.euroMax),
  };
}

/**
 * Yönetimin sezon sonunda ölçü aldığı haftalık maaş bütçesi: sezon başında tanınan + transfer bütçesinden kaydırılıp yeni maaş yükünde
 * kullanılan pay; bilinmiyorsa 0. Boş duran pay ve kaydırma anında zaten var olan aşımı kapatan pay (`fin.shiftCovered`) sayılmaz.
 */
export function wageGoalOf(state: GameState, club: Club): number {
  const { wageBudget, wageShift, shiftCovered } = club.fin;
  if (club.board.wageGoal <= 0) return 0;
  const used = Math.min(wageShift, wageBill(state, club) - (wageBudget - wageShift));
  return club.board.wageGoal + Math.max(0, used - shiftCovered);
}

export interface BudgetResult {
  /** `BUDGET` kodu. */
  status: number;
  /** Maaş/gelir kuralı çiğnendiyse oran, yoksa maaş faturasının sezon başı bütçesine oranı (yüzde). */
  pct: number;
  delta: number;
}

/**
 * Sezon sonu bütçe değerlendirmesi: maaş/gelir kuralı çiğnendiyse en ağır ceza; maaş faturası sezon başında
 * tanınan bütçeyi (sezon içinde transfer bütçesinden kaydırılıp yeni maaşa giden payla) aştıysa ya da kasa eksiye düştüyse ceza; bütçenin içinde kalındıysa prim.
 */
export function budgetResult(state: GameState, club: Club): BudgetResult | null {
  const goal = wageGoalOf(state, club);
  if (goal <= 0) return null;
  const ratio = wageRatio(club.fin.ledger);
  if (ratio > BALANCE.finance.wageRule) return { status: BUDGET.rule, pct: Math.round(ratio * 100), delta: B.budgetRule };
  const pct = Math.round((wageBill(state, club) * 100) / goal);
  if (pct > 100 || club.fin.balance < 0) return { status: BUDGET.over, pct, delta: B.budgetOver };
  return { status: BUDGET.kept, pct, delta: B.budgetKept };
}
