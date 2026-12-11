/**
 * Hızlı sonuç modeli: tam motorla oynanmayan liglerin maçları. Olay zinciri yoktur; skor iki takımın gücünden
 * çıkar. Kadro dizilişe göre kurulur, yedekler gerçekçi dakikalarda girer; gol, asist, şut ve kartlar oynanan
 * mevkiye, oyuncunun becerisine ve sahada kaldığı süreye göre dağıtılır (tam motorlu liglerle karşılaştırılabilir
 * istatistik). Tablo, gelir, ceza ve sözleşme primleri tam motorla aynı yoldan işlenir.
 */

import { BALANCE } from '../balance';
import { applyCupResult, applyLeagueResult, fixtureRules, isNeutral } from '../comp/cup';
import { clamp, exp } from '../core/detMath';
import { poisson } from '../core/dist';
import { deriveRng, type Rng } from '../core/rng';
import { earn, L, spend } from '../finance/ledger';
import { attendance, matchdayIncome } from '../finance/tickets';
import { penSideOfPlayers } from '../match/shootout';
import { A, P, POS_LINE } from '../model/attrs';
import type { Club, Fixture, GameState, Player, PlayerStats } from '../model/state';
import { injuryDays, pickInjuryKind } from '../player/injury';
import { bookCards, fixtureComp, fixtureDisc, fixtureScope, recordMatch, statLine, yellowLimitOf } from '../player/stats';
import { physioFactor } from '../staff/staff';
import { selectionScore } from '../tactics/select';
import { noteAppearance } from '../transfer/deal';
import { canPlay, squadOf } from '../world/lookup';
import { bump } from './matchday';

const Q = BALANCE.quick;
const S = BALANCE.sim;
/** Eksik oyuncunun yerine sayılan güç. */
const MISSING_CA = 40;
const FULL_TIME = 90;
/** Bir mevkiye aday olmak için gereken en düşük yatkınlık (0..20). */
const MIN_FAMILIARITY = 10;

export interface QuickSide {
  /** İlk 11: [0] kaleci (varsa), sonra dizilişin mevki sırasıyla. */
  eleven: Player[];
  /** `eleven` ile aynı sırada: oyuncunun oynadığı mevki. */
  pos: number[];
  /** Yedek kulübesi: önce (varsa) kaleci, sonra en iyiler. */
  bench: Player[];
  strength: number;
}

/**
 * Sahaya çıkacak 11: kulübün dizilişindeki her mevkiye, oynayabilir oyunculardan o mevkide en iyi olan
 * (yorgunlar geriye düşer). Açgözlü atama: her adımda en yüksek puanlı (boş mevki, oyuncu) çifti yerleşir.
 */
export function quickSide(state: GameState, club: Club, benchSize = 9, disc = 0): QuickSide {
  const fit = squadOf(state, club).filter((p) => canPlay(state, club, p, disc));
  const slots = club.tactic.slots;
  // Puan tablosu: dizilişteki farklı mevkiler için bir kez hesaplanır (indeks = mevki).
  const scores: (number[] | undefined)[] = [];
  for (const slot of slots) {
    if (scores[slot.pos]) continue;
    const row = new Array<number>(fit.length);
    // Mevkiye hiç yatkın olmayanlar aday değildir (boş kalan yer en sonda güçle dolar): hesap da kısalır.
    for (let j = 0; j < fit.length; j++) row[j] = fit[j]!.pos[slot.pos]! >= MIN_FAMILIARITY ? selectionScore(fit[j]!, slot.pos) : -1;
    scores[slot.pos] = row;
  }
  const taken = new Array<boolean>(fit.length).fill(false);
  const chosen = new Array<number>(slots.length).fill(-1);
  for (let round = 0; round < slots.length; round++) {
    let bestSlot = -1;
    let bestPlayer = -1;
    let bestScore = -1;
    for (let i = 0; i < slots.length; i++) {
      if (chosen[i]! >= 0) continue;
      const pos = slots[i]!.pos;
      const row = scores[pos]!;
      for (let j = 0; j < fit.length; j++) {
        if (taken[j]) continue;
        if (row[j]! > bestScore) {
          bestScore = row[j]!;
          bestSlot = i;
          bestPlayer = j;
        }
      }
    }
    if (bestSlot < 0) break;
    chosen[bestSlot] = bestPlayer;
    taken[bestPlayer] = true;
  }
  // Uygun oyuncu kalmadıysa (ör. kaleci yok) boş mevkiler kalan en güçlülerle dolar.
  const rest = fit.map((_, j) => j).filter((j) => !taken[j]).sort((x, y) => fit[y]!.ca - fit[x]!.ca || fit[x]!.id - fit[y]!.id);
  for (let i = 0; i < slots.length && rest.length > 0; i++) {
    if (chosen[i]! >= 0) continue;
    chosen[i] = rest.shift()!;
    taken[chosen[i]!] = true;
  }
  const eleven: Player[] = [];
  const pos: number[] = [];
  for (let i = 0; i < slots.length; i++) {
    if (chosen[i]! < 0) continue;
    eleven.push(fit[chosen[i]!]!);
    pos.push(slots[i]!.pos);
  }
  const overall = (p: Player) => p.ca * (1 - Q.condWeight + (Q.condWeight * p.cond) / 100);
  const left = rest.map((j) => fit[j]!).sort((x, y) => overall(y) - overall(x) || x.id - y.id);
  const keeper = left.find((p) => p.pos[P.GK]! >= 15);
  const bench = keeper ? [keeper] : [];
  for (const p of left) {
    if (bench.length >= benchSize) break;
    if (p.pos[P.GK]! < 15) bench.push(p);
  }
  let sum = 0;
  for (let i = 0; i < 11; i++) sum += eleven[i]?.ca ?? MISSING_CA;
  return { eleven, pos, bench, strength: sum / 11 };
}

/** Maçta süre alan oyuncu: oynadığı mevki ve sahada olduğu dakika aralığı [from, to). */
interface Part {
  p: Player;
  pos: number;
  from: number;
  to: number;
  started: boolean;
  yellow: number;
  red: boolean;
}

/** Oyuncu değişiklikleri ve kartlar: kimin hangi dakikalarda sahada olduğunu kurar. */
function planSide(rng: Rng, side: QuickSide, maxSubs: number): Part[] {
  const parts: Part[] = side.eleven.map((p, i) => ({ p, pos: side.pos[i]!, from: 0, to: FULL_TIME, started: true, yellow: 0, red: false }));
  const bench = [...side.bench];
  const subs = Math.min(rng.weightedIndex(Q.subsUsed), maxSubs, bench.length);
  const minutes: number[] = [];
  for (let i = 0; i < subs; i++) {
    minutes.push(rng.chance(Q.subHalfTime) ? 46 : clamp(Math.round(rng.normal(Q.subMinute[0]!, Q.subMinute[1]!)), 47, 89));
  }
  minutes.sort((a, b) => a - b);
  const weights = new Array<number>(Math.min(11, parts.length)).fill(0);
  for (const minute of minutes) {
    // Çıkan: hâlâ sahadaki ilk 11 oyuncuları içinden; ön hatlar ve yorgunlar daha sık değişir.
    const keeperCover = bench.some((b) => b.pos[P.GK]! >= 15);
    const outfieldCover = bench.some((b) => b.pos[P.GK]! < 15);
    let total = 0;
    for (let i = 0; i < 11 && i < parts.length; i++) {
      const x = parts[i]!;
      const open = x.to >= FULL_TIME && (x.pos === P.GK ? keeperCover : outfieldCover);
      weights[i] = open ? Q.subOffLine[POS_LINE[x.pos]!]! * (1 + (100 - x.p.cond) / 50) : 0;
      total += weights[i]!;
    }
    if (!(total > 0)) break;
    const off = parts[rng.weightedIndex(weights)]!;
    // Giren: kulübedeki oyunculardan o mevkide en iyisi (kaleciye kaleci, saha oyuncusuna saha oyuncusu).
    let best = -1;
    let bestScore = -1;
    for (let j = 0; j < bench.length; j++) {
      const b = bench[j]!;
      if ((b.pos[P.GK]! >= 15) !== (off.pos === P.GK)) continue;
      const score = selectionScore(b, off.pos);
      if (score > bestScore) {
        bestScore = score;
        best = j;
      }
    }
    if (best < 0) continue;
    off.to = minute;
    parts.push({ p: bench[best]!, pos: off.pos, from: minute, to: FULL_TIME, started: false, yellow: 0, red: false });
    bench.splice(best, 1);
  }
  // Kartlar: mevkiye, sertliğe ve sahada kalınan süreye göre. İkinci sarı ya da doğrudan kırmızı oyuncuyu çıkarır.
  for (const x of parts) {
    const share = (x.to - x.from) / FULL_TIME;
    const temper = 0.6 + (0.4 * x.p.attrs[A.aggression]!) / 120;
    if (rng.chance(Q.yellowPos[x.pos]! * share * temper)) {
      x.yellow = 1;
      if (rng.chance(Q.secondYellow)) {
        x.yellow = 2;
        x.red = true;
      }
    }
    if (!x.red && rng.chance(Q.red * share * temper)) x.red = true;
    if (x.red && x.to - x.from > 1) x.to = rng.int(x.from + 1, x.to);
  }
  return parts;
}

/** Maçı sahada bitiren oyuncular (kaleci dahil): penaltı atışlarına bunlar çıkar. */
function finishers(parts: readonly Part[]): Player[] {
  return parts.filter((x) => x.to >= FULL_TIME && !x.red).map((x) => x.p);
}

/** Beceri çarpanı: ortalamada 1, üstünde doğrusal artar, altında 1/(1+x) ile azalır (hep pozitif, ucuz). */
const skillFactor = (skill: number, scale: number) => {
  const x = (skill - Q.skillMid) / scale;
  return x >= 0 ? 1 + x : 1 / (1 - x);
};
const scorerSkill = (p: Player) => skillFactor(0.5 * p.attrs[A.finishing]! + 0.25 * p.attrs[A.offTheBall]! + 0.25 * p.attrs[A.composure]!, Q.goalSkill);
const creatorSkill = (p: Player) => skillFactor(0.4 * p.attrs[A.passing]! + 0.35 * p.attrs[A.vision]! + 0.25 * p.attrs[A.crossing]!, Q.assistSkill);

/** `outcome`: 2 kazandı, 1 berabere, 0 kaybetti (kupada penaltılar dahil). */
/** Maçın yarışma bilgisi: istatistik satırı ve kart cezası buna göre işlenir. */
interface MatchScope {
  scope: number;
  comp: number;
  disc: number;
  yellowLimit: number;
}

function playSide(
  state: GameState, rng: Rng, club: Club, side: QuickSide, parts: readonly Part[], goals: number, conceded: number, outcome: number, ms: MatchScope,
): void {
  if (parts.length === 0) return;
  const scored = new Array<number>(parts.length).fill(0);
  const assisted = new Array<number>(parts.length).fill(0);
  const finish = parts.map((x) => scorerSkill(x.p));
  const goalW = parts.map((x, i) => Q.goalPos[x.pos]! * finish[i]!);
  const assistW = parts.map((x) => Q.assistPos[x.pos]! * creatorSkill(x.p));
  const weights = new Array<number>(parts.length);
  for (let g = 0; g < goals; g++) {
    // Golün dakikası: o dakikada sahada olanlar atabilir. İkinci yarıda biraz daha çok gol olur.
    const minute = rng.chance(Q.secondHalfGoals) ? rng.int(45, FULL_TIME - 1) : rng.int(0, 44);
    let total = 0;
    for (let i = 0; i < parts.length; i++) {
      const x = parts[i]!;
      weights[i] = minute >= x.from && minute < x.to ? goalW[i]! : 0;
      total += weights[i]!;
    }
    if (!(total > 0)) continue;
    const scorer = rng.weightedIndex(weights);
    scored[scorer]!++;
    if (!rng.chance(Q.assistRate)) continue;
    total = 0;
    for (let i = 0; i < parts.length; i++) {
      const x = parts[i]!;
      weights[i] = i !== scorer && minute >= x.from && minute < x.to ? assistW[i]! : 0;
      total += weights[i]!;
    }
    if (total > 0) assisted[rng.weightedIndex(weights)]!++;
  }
  const delta = S.moraleResult[2 - outcome]!;
  let best: Player | null = null;
  let bestLine: PlayerStats | null = null;
  let bestRating = 0;
  for (let i = 0; i < parts.length; i++) {
    const x = parts[i]!;
    const p = x.p;
    const mins = Math.max(1, x.to - x.from);
    const share = mins / FULL_TIME;
    const rating = clamp(
      Math.round(
        rng.normal(Q.rating + ((p.ca - side.strength) * Q.ratingPerCa + (goals - conceded) * Q.ratingPerGoalDiff) * share, Q.ratingSpread * (0.5 + 0.5 * share)) +
          scored[i]! * Q.ratingGoal + assisted[i]! * Q.ratingAssist - (x.red ? Q.ratingRed : 0),
      ),
      40, 100,
    );
    // Şut: beklenen sayı rastgele yuvarlanır (ortalama korunur); iyi bitirici biraz daha çok şut çeker.
    const shots = Math.max(scored[i]!, Math.floor(Q.shotPos[x.pos]! * share * (0.75 + 0.25 * finish[i]!) + rng.float()));
    const clean = conceded === 0 && mins >= 45 && POS_LINE[x.pos]! <= 1;
    // Sezon toplamına ve o gün forması giyilen kulüp + yarışma satırına birlikte yazılır.
    const line = statLine(p, club.id, ms.scope, ms.comp);
    recordMatch(p.stats, x.started, mins, scored[i]!, assisted[i]!, shots, x.yellow, x.red, rating, clean);
    recordMatch(line, x.started, mins, scored[i]!, assisted[i]!, shots, x.yellow, x.red, rating, clean);
    if (rating > bestRating) {
      best = p;
      bestLine = line;
      bestRating = rating;
    }
    const deal = p.contract;
    if (deal) {
      const bonus = (x.started ? deal.appFee : 0) + deal.goalBonus * scored[i]!;
      if (bonus > 0) spend(club, L.wages, bonus);
    }
    noteAppearance(state, p);
    p.cond = Math.max(1, p.cond - Math.max(1, Math.round(rng.int(Q.cond[0]!, Q.cond[1]!) * share)));
    if (mins >= S.heavyMins) p.played = state.today;
    p.sharp = Math.min(100, p.sharp + Math.round(S.sharpGain * share));
    bump(p.form, rating, 5);
    p.morale = clamp(p.morale + delta + (rating >= 75 ? 1 : rating < 60 ? -1 : 0), 0, 100);
    bookCards(p, x.yellow, x.red, ms.disc, ms.yellowLimit, S.redBan);
    if (rng.float() < Q.injury * share) {
      const kind = pickInjuryKind(rng);
      const until = state.today + Math.max(1, Math.round(injuryDays(rng, kind) * (p.clubId === null ? 1 : physioFactor(state.clubs[p.clubId]!))));
      if (!p.injury || p.injury.until < until) p.injury = { kind, until };
    }
  }
  if (best) best.stats.motm++;
  if (bestLine) bestLine.motm++;
}

/** Fikstürü hızlı sonuçla oynatır ve sonucu dünyaya işler. */
export function quickFixture(state: GameState, fixture: Fixture, expectedIncome: (club: Club) => number): void {
  const home = state.clubs[fixture.home]!;
  const away = state.clubs[fixture.away]!;
  const rng = deriveRng(state.meta.seed, 'quick', state.season, fixture.id);
  const rules = fixtureRules(state, fixture);
  // Maça çıkmayan cezalıların cezası bir maç azalır (kadro seçilmeden önce bakılır: cezalı zaten seçilemez).
  const ms: MatchScope = {
    scope: fixtureScope(state, fixture), comp: fixtureComp(fixture), disc: fixtureDisc(state, fixture), yellowLimit: yellowLimitOf(state, fixture),
  };
  const disc = ms.disc;
  const banned = [home, away].flatMap((club) => squadOf(state, club).filter((p) => p.susp[disc]! > 0));
  const h = quickSide(state, home, rules.bench, disc);
  const a = quickSide(state, away, rules.bench, disc);
  const diff = ((h.strength - a.strength) * Q.strength) / 2;
  const edge = isNeutral(state, fixture) ? 0 : Q.home / 2;
  const hg = poisson(rng, Q.goals * exp(diff + edge));
  const ag = poisson(rng, Q.goals * exp(-diff - edge));
  fixture.played = true;
  fixture.hg = hg;
  fixture.ag = ag;
  fixture.att = attendance(state, home, away);
  fixture.goals = [];
  applyLeagueResult(state, fixture);
  earn(home, L.tickets, matchdayIncome(state, home, fixture.att, expectedIncome(home)));
  const hp = planSide(rng, h, rules.subs);
  const ap = planSide(rng, a, rules.subs);
  // Penaltılara giderse maçı sahada bitirenler atar.
  const pens = applyCupResult(
    state, fixture,
    fixture.cup >= 0 && hg === ag ? [penSideOfPlayers(finishers(hp), home.tactic.pens), penSideOfPlayers(finishers(ap), away.tactic.pens)] : undefined,
  );
  const homeOutcome = pens ? (pens.score[0] > pens.score[1] ? 2 : 0) : hg > ag ? 2 : hg === ag ? 1 : 0;
  playSide(state, rng, home, h, hp, hg, ag, homeOutcome, ms);
  playSide(state, rng, away, a, ap, ag, hg, 2 - homeOutcome, ms);
  for (const p of banned) p.susp[disc]!--;
}
