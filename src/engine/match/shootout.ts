/**
 * Penaltı atışları. Atıcılar maç bittiğinde sahada olan oyunculardır; kaleyi maçı bitiren kaleci korur.
 * Bu yüzden penaltıcıyı oyundan almak ya da son dakikada kaleci değiştirmek sonucu etkiler. Her vuruş
 * atanın becerisi ile karşısındaki kalecinin becerisinden ayrı ayrı çözülür; atış sonucu maçın normal
 * skoruna eklenmez.
 */

import { BALANCE } from '../balance';
import { clamp } from '../core/detMath';
import type { Rng } from '../core/rng';
import { A, P } from '../model/attrs';
import type { Player, PlayerId } from '../model/state';
import type { MatchState, PenKick, Shootout } from './types';

const C = BALANCE.cup;

/** Atışlara katılan oyuncu: `skill` atıcı için vuruş, kaleci için kurtarış becerisidir (özellik ölçeği 10..200). */
export interface PenPlayer {
  id: PlayerId;
  skill: number;
}

/** Bir takımın atış sırası ve kalesindeki oyuncu (kalede kimse yoksa null). */
export interface PenSide {
  takers: PenPlayer[];
  keeper: PenPlayer | null;
}

/** Yorgun oyuncunun becerisi düşer (kondisyon 0..100). */
function tired(value: number, cond: number): number {
  return value * (1 - (C.penTired * (100 - clamp(cond, 0, 100))) / 100);
}

/** Penaltı vuruş becerisi: penaltı, soğukkanlılık, baskı altında performans ve bitiricilik. */
export function penTakerSkill(attrs: readonly number[], cond: number): number {
  return tired(attrs[A.penalties]! * 0.5 + attrs[A.composure]! * 0.2 + attrs[A.pressure]! * 0.2 + attrs[A.finishing]! * 0.1, cond);
}

/** Penaltı kurtarma becerisi: penaltı kurtarma, refleks, sezgi ve çeviklik. Kaleye geçen saha oyuncusunda düşüktür. */
export function penKeeperSkill(attrs: readonly number[], cond: number): number {
  return tired(attrs[A.penaltySaving]! * 0.5 + attrs[A.reflexes]! * 0.25 + attrs[A.anticipation]! * 0.15 + attrs[A.agility]! * 0.1, cond);
}

/** Atış sırası: belirlenmiş penaltıcı önce, sonra beceriye göre; kaledeki oyuncu en sona kalır. */
function order(list: { id: PlayerId; skill: number; inGoal: boolean }[], preferred: PlayerId | null): PenPlayer[] {
  const rank = (x: { id: PlayerId; inGoal: boolean }) => (x.id === preferred ? 0 : x.inGoal ? 2 : 1);
  return [...list]
    .sort((a, b) => rank(a) - rank(b) || b.skill - a.skill || a.id - b.id)
    .map((x) => ({ id: x.id, skill: x.skill }));
}

/** Biten maçtan: o an sahada olanlar atar, kalede o an kim varsa o bekler. */
export function penSideOfMatch(ms: MatchState, side: number): PenSide {
  const team = ms.teams[side]!;
  const list: { id: PlayerId; skill: number; inGoal: boolean }[] = [];
  let keeper: PenPlayer | null = null;
  for (let slot = 0; slot < team.xi.length; slot++) {
    const index = team.xi[slot]!;
    if (index < 0) continue;
    const mp = ms.players[index]!;
    list.push({ id: mp.id, skill: penTakerSkill(mp.attrs, mp.cond), inGoal: slot === 0 });
    if (slot === 0) keeper = { id: mp.id, skill: penKeeperSkill(mp.attrs, mp.cond) };
  }
  return { takers: order(list, team.tactic.pens), keeper };
}

/**
 * Olay zinciri olmayan maçlar için: maçı sahada bitiren oyunculardan. `keeper` maç bittiğinde kalede duran
 * oyuncudur (kaleci atılınca eldiveni giyen saha oyuncusu da olabilir); verilmezse listedeki kaleci, o da
 * yoksa son oyuncu kaleye geçer.
 */
export function penSideOfPlayers(eleven: readonly Player[], preferred: PlayerId | null, keeper?: Player | null): PenSide {
  if (eleven.length === 0) return { takers: [], keeper: null };
  const inGoal = (keeper && eleven.includes(keeper) ? keeper : undefined) ?? eleven.find((p) => p.pos[P.GK]! >= 15) ?? eleven[eleven.length - 1]!;
  const list = eleven.map((p) => ({ id: p.id, skill: penTakerSkill(p.attrs, p.cond), inGoal: p === inGoal }));
  return { takers: order(list, preferred), keeper: { id: inGoal.id, skill: penKeeperSkill(inGoal.attrs, inGoal.cond) } };
}

/** Tek vuruşun gol olma olasılığı. */
export function penChance(taker: PenPlayer | undefined, keeper: PenPlayer | null): number {
  const shot = taker ? taker.skill : C.penAttr;
  const save = keeper ? keeper.skill : C.penNoKeeper;
  return clamp(C.penBase + (shot - C.penAttr) * C.penPerAttr - (save - C.penKeeper) * C.penPerKeeper, C.penMin, C.penMax);
}

/**
 * Atışları oynatır: beşer vuruş (sonuç belli olunca kesilir), eşitlik sürerse birer vuruşla seri sonu.
 * Sıra dolunca baştan döner. `sides[0]` ev sahibidir ve ilk vuruşu yapar.
 */
export function runShootout(rng: Rng, sides: readonly [PenSide, PenSide]): Shootout {
  const score: [number, number] = [0, 0];
  const taken = [0, 0];
  const kicks: PenKick[] = [];
  const kick = (s: number) => {
    const mine = sides[s]!;
    const other = sides[1 - s]!;
    const taker = mine.takers.length > 0 ? mine.takers[taken[s]! % mine.takers.length] : undefined;
    const ok = rng.float() < penChance(taker, other.keeper);
    taken[s]!++;
    if (ok) score[s]!++;
    kicks.push({ s, p: taker ? taker.id : -1, k: other.keeper ? other.keeper.id : -1, ok });
  };
  // İlk beş: bir taraf kalan vuruşlarla yetişemeyecekse biter.
  const decided = () => score[0] > score[1] + (5 - taken[1]!) || score[1] > score[0] + (5 - taken[0]!);
  for (let round = 0; round < 5 && !decided(); round++) {
    kick(0);
    if (decided()) break;
    kick(1);
  }
  for (let guard = 0; score[0] === score[1] && guard < C.penMaxRounds; guard++) {
    kick(0);
    kick(1);
  }
  // Çok seyrek: seri sınırına kadar eşitlik bozulmadıysa ev sahibi tur atlar (belirlenimci bağ çözme).
  if (score[0] === score[1]) score[0]++;
  return { score, kicks };
}
