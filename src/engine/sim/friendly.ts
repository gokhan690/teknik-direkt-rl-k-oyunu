/**
 * Hazırlık maçları: günün maçlarını oynatır ve etkisini oyunculara işler. Kullanıcının maçı bekletilir (tam motor); YZ
 * kulüplerinin maçları hızlı modelle geçer. Etki kuralı bütün kulüpler için aynıdır:
 *  - kondisyon yükü resmî maçtaki gibi, 45 dakikayı geçen oyuncuda ilk geceler yavaş toparlanma;
 *  - maç hazırlığı az artar (resmî maçınkinin `friendly.sharp` katı) ve kampın tavanını (`sim.prepCap`) geçemez;
 *  - sakatlık olabilir (resmî maçınkinin `friendly.injury` katı olasılıkla);
 *  - bilet geliri iki kulübe eşit bölünür.
 * Sayılmayanlar: tablo, istatistik, form listesi, kart ve ceza, moral, sözleşme primleri ve maç sayısı bonusları, menajer ve
 * yönetim kayıtları, basın, takım konuşması, rakip hocaların gözlemi ve hafızası, seyahat yükü.
 */

import { BALANCE } from '../balance';
import { matchDrain } from '../career/rotation';
import { deriveRng, type Rng } from '../core/rng';
import { expectedIncome } from '../finance/finance';
import { earn, L } from '../finance/ledger';
import { attendance, seatPrice } from '../finance/tickets';
import { matchRatings, minutesPlayed } from '../match/rating';
import type { MatchReport, MatchState, ReportPlayer } from '../match/types';
import { injuryDays } from '../player/injury';
import type { Club, Fixture, GameState, Player } from '../model/state';
import { recordInjury } from '../player/value';
import { physioFactor } from '../staff/staff';
import { cloneTactic } from '../tactics/tactic';
import { findPlayer } from '../world/lookup';
import { addInboxItem } from './inbox';
import { closeOneMatch, matchReport, reportPlayer } from './matchday';
import { quickMatch, quickMinutes } from './quick';

const F = BALANCE.friendly;
const S = BALANCE.sim;

/** Maçın bir oyuncudaki izi. `clock`: maç hazırlığı kazancında sayılan dakika, `mins`: istatistik dakikası (ağır maç eşiği). */
function applyLoad(state: GameState, p: Player, cond: number, clock: number, mins: number): void {
  // Kısa süre oynayan da en az bir puan yorulur (yuvarlama kaybı silmesin; hızlı motorla aynı kural).
  p.cond = Math.max(1, Math.min(p.cond - 1, Math.round(cond)));
  if (mins >= S.heavyMins) p.played = state.today;
  if (p.sharp < S.prepCap) p.sharp = Math.min(S.prepCap, p.sharp + Math.round((F.sharp * S.sharpGain * Math.min(90, clock)) / 90));
}

function applyInjury(state: GameState, rng: Rng, p: Player, kind: number): void {
  const days = Math.max(1, Math.round(injuryDays(rng, kind) * (p.clubId === null ? 1 : physioFactor(state.clubs[p.clubId]!))));
  const until = state.today + days;
  if (!p.injury || p.injury.until < until) {
    recordInjury(state, p, kind, until);
    p.injury = { kind, until };
  }
  if (p.clubId === state.user.clubId) addInboxItem(state, 'inbox.injury', { player: `${p.first} ${p.last}`, kind, days }, { t: 'player', id: p.id });
}

/** Skor, seyirci ve gelir. */
function settle(state: GameState, fixture: Fixture, score: readonly number[]): void {
  const home = state.clubs[fixture.home]!;
  const away = state.clubs[fixture.away]!;
  fixture.played = true;
  fixture.hg = score[0]!;
  fixture.ag = score[1]!;
  fixture.att = Math.round(attendance(state, home, away) * F.crowd);
  const share = Math.round((seatPrice(state, home, expectedIncome(state, home)) * fixture.att * F.price) / 2);
  earn(home, L.tickets, share);
  earn(away, L.tickets, share);
}

/** YZ kulüplerinin hazırlık maçı (hızlı model). Maç önü yerleşim denemesi kulübün kalıcı taktiğine yazılmaz. */
function quickFriendly(state: GameState, fixture: Fixture): void {
  const clubs: [Club, Club] = [state.clubs[fixture.home]!, state.clubs[fixture.away]!];
  const kept = clubs.map((c) => cloneTactic(c.tactic));
  const rng = deriveRng(state.meta.seed, 'friendlyMatch', state.season, fixture.id);
  const { match, sides } = quickMatch(state, fixture, rng);
  const hot = BALANCE.match.weather.tire[sides[0].sky ?? 0]!;
  settle(state, fixture, [match.goals[0].length, match.goals[1].length]);
  match.parts.forEach((parts, i) => {
    for (const x of parts) {
      const clock = Math.max(1, x.to - x.from);
      // Yük tam motorun hesabıyla: hızlı modelin kendi yükü daha ağırdır ve kullanıcının rakiplerini lige yorgun çıkarırdı.
      applyLoad(state, x.p, x.p.cond - (matchDrain(x.p, x.pos, clubs[i]!.tactic) * hot * clock) / 90, clock, quickMinutes(x));
      if (x.hurt >= 0) applyInjury(state, rng, x.p, x.hurt);
    }
  });
  clubs.forEach((c, i) => (c.tactic = kept[i]!));
}

/** Kullanıcının biten hazırlık maçını dünyaya işler; rapor oyuncuların maçtan önceki ve sonraki durumunu da taşır. */
export function applyFriendlyResult(state: GameState, fixture: Fixture, ms: MatchState): MatchReport {
  // Yalnızca bu maç için kurulan plan maçla birlikte biter.
  closeOneMatch(state);
  settle(state, fixture, ms.score);
  const { ratings, motm } = matchRatings(ms);
  const rng = deriveRng(state.meta.seed, 'injury', state.season, fixture.id);
  const players: ReportPlayer[] = [];
  const prep: number[] = [];
  ms.players.forEach((mp, index) => {
    const p = findPlayer(state, mp.id);
    if (!p) return;
    if (mp.onAt >= 0) {
      const mins = minutesPlayed(ms, mp);
      const before = [p.sharp, p.cond];
      applyLoad(state, p, mp.cond, mins, mins);
      if (p.clubId === state.user.clubId) prep.push(p.id, before[0]!, p.sharp, before[1]!, p.cond);
      if (mp.injury >= 0) applyInjury(state, rng, p, mp.injury);
    }
    players.push(reportPlayer(ms, index, p, ratings[index]!));
  });
  const report = matchReport(fixture, ms, players, motm, null, true);
  report.prep = prep;
  state.lastMatch = report;
  return report;
}

/** Günün hazırlık maçları. Kullanıcının maçı varsa bekletilir ve true döner. */
export function playFriendlies(state: GameState): boolean {
  const list = state.friendlies;
  const last = list[list.length - 1];
  if (!last || last.day < state.today) return false;
  const user = state.user.clubId;
  let waiting = false;
  for (const fixture of list) {
    if (fixture.day !== state.today || fixture.played) continue;
    if (fixture.home === user || fixture.away === user) {
      state.pending = { kind: 'match', fixture: fixture.id };
      waiting = true;
    } else quickFriendly(state, fixture);
  }
  return waiting;
}
