/**
 * Maç günü: kadroların hazırlanması, maçın kurulması ve sonucun dünyaya işlenmesi.
 * Kullanıcının maçı da arka plandaki maçlar da buradan geçer.
 */

import { watchMatch } from '../scout/scouting';
import { BALANCE } from '../balance';
import { applyCupResult, applyLeagueResult, fixtureRules, isBigMatch, isNeutral, noteFirstLeg, tieContext, wipeYellowsAfter } from '../comp/cup';
import { stakeOutcome } from '../comp/tie';
import { coachOf } from '../career/managers';
import { planMatch } from '../career/matchPlan';
import { noteShown } from '../career/observe';
import { deriveRng } from '../core/rng';
import { earn, L, spend } from '../finance/ledger';
import { attendance, matchdayIncome } from '../finance/tickets';
import { POS_LINE } from '../model/attrs';
import type { Club, Fixture, GameState, Player, Tactic } from '../model/state';
import { createMatch, playToEnd } from '../match/engine';
import { matchRatings, minutesPlayed, positionPlayed } from '../match/rating';
import { planLog } from '../match/planLog';
import { penSideOfMatch } from '../match/shootout';
import { CT, EV, SHOT, type MatchReport, type MatchState, type ReportPlayer } from '../match/types';
import { injuryDays } from '../player/injury';
import { pickLineup } from '../tactics/select';
import { cloneTactic, tacticProblems } from '../tactics/tactic';
import { physioFactor } from '../staff/staff';
import { noteAppearance } from '../transfer/deal';
import { bookCards, cardRulesOf, fixtureComp, fixtureDisc, fixtureScope, recordMatch, serveBan, statLine, yellowLimitOf } from '../player/stats';
import { benchFor, canPlay, findPlayer, squadOf } from '../world/lookup';
import { addInboxItem } from './inbox';

const S = BALANCE.sim;

/** Maçtan önce kadroyu hazırlar. YZ kulübü baştan seçer; kullanıcının kadrosunda yalnızca geçersiz yerler doldurulur. */
export function prepareLineup(state: GameState, club: Club, disc = 0): void {
  const squad = squadOf(state, club);
  const bench = benchFor(state, club, disc);
  // Ceza kapsama göredir: ligde cezalı oyuncu kupada, kupada cezalı oyuncu ligde oynayabilir.
  const available = (p: Player) => canPlay(state, club, p, disc);
  if (club.id !== state.user.clubId) {
    pickLineup(club.tactic, squad, available, bench, false);
    return;
  }
  const ids = new Set(club.squad);
  const problems = tacticProblems(club.tactic, ids, (id) => {
    const p = findPlayer(state, id);
    return p !== undefined && available(p);
  });
  const benchInvalid = club.tactic.bench.some((id) => {
    const p = findPlayer(state, id);
    return !p || !ids.has(id) || !available(p);
  });
  if (problems.length > 0 || benchInvalid || club.tactic.bench.length === 0) {
    pickLineup(club.tactic, squad, available, bench, true);
  }
  // Kıta kupası için kurulan geniş kulübe lig maçına taşınmaz.
  if (club.tactic.bench.length > bench) club.tactic.bench.length = bench;
}

/**
 * Kullanıcının bu maçta sahaya çıkacağı taktik: "yalnızca bu maç" için kurulmuş plan varsa o, yoksa kalıcı
 * taktik. Tek maçlık plan kalıcı taktikle aynı dizilişteyse ilk 11, yedekler, kaptan ve duran top oyuncuları
 * kalıcı taktikten alınır (plan kurulduktan sonra yapılan kadro değişiklikleri geçerli kalsın); diziliş farklıysa
 * ve tek maçlık planın kadrosu artık geçerli değilse plan yok sayılır.
 */
function userTacticFor(state: GameState, club: Club, disc: number): Tactic {
  const once = state.user.oneOff;
  const base = club.tactic;
  if (!once) return cloneTactic(base);
  const next = cloneTactic(once);
  if (next.formation === base.formation && next.variant === base.variant) {
    next.slots.forEach((slot, i) => (slot.player = base.slots[i]!.player));
    next.bench = [...base.bench];
    next.captain = base.captain;
    next.pens = base.pens;
    next.freeKicks = base.freeKicks;
    next.corners = base.corners;
    return next;
  }
  const ids = new Set(club.squad);
  const problems = tacticProblems(next, ids, (id) => {
    const p = findPlayer(state, id);
    return p !== undefined && canPlay(state, club, p, disc);
  });
  return problems.length > 0 ? cloneTactic(base) : next;
}

export function setupMatch(state: GameState, fixture: Fixture, verbose: boolean, auto: [boolean, boolean]): MatchState {
  const home = state.clubs[fixture.home]!;
  const away = state.clubs[fixture.away]!;
  const disc = fixtureDisc(state, fixture);
  prepareLineup(state, home, disc);
  prepareLineup(state, away, disc);
  // YZ menajer o maça özel plan kurar; kullanıcının taktiğine dokunulmaz.
  const homePlan = planMatch(state, home, away, true, fixture);
  const awayPlan = planMatch(state, away, home, false, fixture);
  const tieAgg = fixture.cup >= 0 ? tieContext(state, fixture) : null;
  // Kullanıcının tarafı: yardımcı hoca orada yalnızca zorunlu işleri yapar, oyun planına dokunmaz (bkz. aiTick).
  const hands = home.id === state.user.clubId ? 0 : away.id === state.user.clubId ? 1 : -1;
  if (hands >= 0) (hands === 0 ? homePlan : awayPlan).tactic = userTacticFor(state, hands === 0 ? home : away, disc);
  return createMatch({
    fixture: fixture.id,
    seed: state.meta.seed,
    season: state.season,
    clubs: [home.id, away.id],
    tactics: [homePlan.tactic, awayPlan.tactic],
    coaches: [coachOf(state, home), coachOf(state, away)],
    reads: [homePlan.read, awayPlan.read],
    logs: [homePlan.log, awayPlan.log],
    squads: [squadOf(state, home), squadOf(state, away)],
    subsAllowed: fixtureRules(state, fixture).subs,
    verbose,
    auto,
    drills: [home.regime.focus, away.regime.focus],
    neutral: isNeutral(state, fixture),
    big: isBigMatch(state, fixture),
    today: state.today,
    hands,
    // Turu belirleyen kupa maçı: toplam skor eşit biterse uzatma oynanır.
    ...(tieAgg ? { tieAgg } : {}),
  });
}

export function bump(list: number[], value: number, max: number): void {
  list.push(value);
  if (list.length > max) list.shift();
}

/** Biten maçın sonucunu dünyaya işler: fikstür, tablo, oyuncu istatistikleri, kondisyon, kart, sakatlık, gelir. */
export function applyMatchResult(
  state: GameState, fixture: Fixture, ms: MatchState, expectedIncome: (club: Club) => number,
): MatchReport {
  const home = state.clubs[fixture.home]!;
  const away = state.clubs[fixture.away]!;
  const [hg, ag] = ms.score;
  const userClub = state.user.clubId;
  const involvesUser = home.id === userClub || away.id === userClub;
  // Yalnızca bu maç için kurulan plan maçla birlikte biter.
  if (involvesUser) state.user.oneOff = null;

  fixture.played = true;
  fixture.hg = hg;
  fixture.ag = ag;
  fixture.att = attendance(state, home, away);
  fixture.goals = [];
  for (const e of ms.events) {
    if (e.t === EV.goal) fixture.goals.push(e.m, e.p, e.s + (e.x === SHOT.penalty ? 2 : 0));
  }
  applyLeagueResult(state, fixture);
  earn(home, L.tickets, matchdayIncome(state, home, fixture.att, expectedIncome(home)));
  // Penaltılara giderse maçı bitiren oyuncular atar, maçı bitiren kaleci bekler (rövanş berabere bitmese de
  // toplam skor eşit olabilir: atıcılar her kupa maçında maçı bitirenlerden kurulur). Uzatma golleri ayrıca yazılır.
  const extraGoals = ms.reg.length === 2 ? [hg - ms.reg[0]!, ag - ms.reg[1]!] : undefined;
  const pens = applyCupResult(state, fixture, fixture.cup >= 0 ? [penSideOfMatch(ms, 0), penSideOfMatch(ms, 1)] : undefined, extraGoals);
  // Sonucun takımlar için anlamı: turu belirleyen maçta tur atlayan kazanmış, elenen kaybetmiş sayılır.
  const stakes = [stakeOutcome(state, fixture, home.id), stakeOutcome(state, fixture, away.id)];
  // Çift maçlı eşleşmenin ilk maçıysa rövanş için ders çıkarılır (hangi kanattan ne kadar tehlike geldi).
  if (fixture.cup >= 0) noteFirstLeg(state, fixture, [ms.teams[0]!.danger, ms.teams[1]!.danger]);
  // Sahada gösterilen oyun herkesin gözü önündedir: rakip hocalar sonraki maç önü tahminini buradan kurar.
  noteShown(home, ms.teams[0]!);
  noteShown(away, ms.teams[1]!);

  const scope = fixtureScope(state, fixture);
  const compKey = fixtureComp(fixture);
  const disc = fixtureDisc(state, fixture);
  const yellowLimit = yellowLimitOf(state, fixture);
  // Kırmızı kart cezası ve taşınma kuralı maçın oynandığı yarışmanın o sezonki kuralıdır.
  const cards = cardRulesOf(state, fixture);
  // Maça çıkmayan cezalıların o kapsamdaki cezası bir maç azalır (yeni cezalar eklenmeden önce).
  const played = new Set<number>();
  for (const mp of ms.players) if (mp.onAt >= 0) played.add(mp.id);
  if (involvesUser) watchMatch(state, played);
  for (const club of [home, away]) {
    for (const id of club.squad) {
      const p = findPlayer(state, id);
      if (p && p.susp[disc]! > 0 && !played.has(id)) serveBan(p, disc);
    }
  }

  const { ratings, motm } = matchRatings(ms);
  const injuryRng = deriveRng(state.meta.seed, 'injury', state.season, fixture.id);
  const reportPlayers: ReportPlayer[] = [];
  ms.players.forEach((mp, index) => {
    const p = findPlayer(state, mp.id);
    if (!p) return;
    const mins = minutesPlayed(ms, mp);
    const started = mp.onAt === 0;
    const pos = positionPlayed(ms, index);
    const rating = ratings[index]!;
    if (mp.onAt >= 0) {
      // İstatistik hem sezon toplamına hem de o gün forması giyilen kulüp + yarışma satırına yazılır.
      // Gol yememe hanesi oyuncunun sahada olduğu süreye bakar: çıkan kaleciyi / savunmacıyı sonraki goller etkilemez.
      const clean = mp.c[CT.conceded] === 0 && mins >= 45 && pos >= 0 && POS_LINE[pos]! <= 1;
      const line = statLine(p, mp.side === 0 ? home.id : away.id, scope, compKey);
      // Birkaç dakika oynayan yedeğin puanı sezon ortalamasına ve form listesine yazılmaz (bkz. rating.minRated).
      const counted = mins >= BALANCE.rating.minRated;
      for (const st of [p.stats, line]) {
        recordMatch(st, started, mins, mp.c[CT.goal]!, mp.c[CT.assist]!, mp.c[CT.shot]!, mp.yellow, mp.red, counted ? rating : 0, clean);
        if (index === motm) st.motm++;
      }
      // Sözleşme primleri (kulübü öder) ve transfer anlaşmasındaki maç sayısı bonusu.
      const deal = p.contract;
      if (deal && p.clubId !== null) {
        const bonus = (started ? deal.appFee : 0) + deal.goalBonus * mp.c[CT.goal]!;
        if (bonus > 0) spend(state.clubs[p.clubId]!, L.wages, bonus);
      }
      noteAppearance(state, p);
      p.cond = Math.max(1, Math.round(mp.cond));
      if (mins >= S.heavyMins) p.played = fixture.day;
      p.sharp = Math.min(100, p.sharp + Math.round((S.sharpGain * Math.min(90, mins)) / 90));
      if (counted) bump(p.form, rating, 5);

      // Tur atlayan (penaltılarla ya da toplam skorla) kazanmış, elenen kaybetmiş sayılır.
      const outcome = stakes[mp.side]!;
      const delta = outcome === 2 ? S.moraleResult[0] : outcome === 1 ? S.moraleResult[1] : S.moraleResult[2];
      p.morale = Math.max(0, Math.min(100, p.morale + delta + (rating >= 75 ? 1 : rating < 60 ? -1 : 0)));

      // Kartlar ve ceza.
      const ban = bookCards(p, mp.yellow, mp.red, disc, yellowLimit, cards.redBan, cards.carryRed);
      if (ban === 2 && p.clubId === userClub) addInboxItem(state, 'inbox.suspended', { player: `${p.first} ${p.last}`, matches: p.susp[disc]! }, { t: 'player', id: p.id });
      if (ban === 1 && p.clubId === userClub) addInboxItem(state, 'inbox.suspendedYellows', { player: `${p.first} ${p.last}` }, { t: 'player', id: p.id });
      if (mp.injury >= 0) {
        const days = Math.max(1, Math.round(injuryDays(injuryRng, mp.injury) * (p.clubId === null ? 1 : physioFactor(state.clubs[p.clubId]!))));
        const until = state.today + days;
        if (!p.injury || p.injury.until < until) p.injury = { kind: mp.injury, until };
        if (p.clubId === userClub) {
          addInboxItem(state, 'inbox.injury', { player: `${p.first} ${p.last}`, kind: mp.injury, days }, { t: 'player', id: p.id });
        }
      }
    }
    if (involvesUser) {
      reportPlayers.push({
        id: p.id, name: `${p.first} ${p.last}`, side: mp.side, pos, started, mins: mp.onAt >= 0 ? mins : 0, rating,
        goals: mp.c[CT.goal]!, assists: mp.c[CT.assist]!, yellow: mp.yellow, red: mp.red, shots: mp.c[CT.shot]!,
        passes: mp.c[CT.pass]!, passOk: mp.c[CT.passOk]!, tackles: mp.c[CT.tackle]! + mp.c[CT.intercept]!,
        saves: mp.c[CT.save]!,
      });
    }
  });
  // Kartlar işlendikten sonra: bu maç kupanın kuralındaki turu bitirdiyse tek sarılar silinir.
  wipeYellowsAfter(state, fixture);

  const report: MatchReport = {
    fixture: fixture.id,
    comp: fixture.comp,
    round: fixture.round,
    day: fixture.day,
    clubs: [home.id, away.id],
    score: [hg, ag],
    stats: [{ ...ms.teams[0].stats }, { ...ms.teams[1].stats }],
    players: reportPlayers,
    events: involvesUser ? ms.events.map((e) => ({ ...e })) : [],
    motm: motm >= 0 ? ms.players[motm]!.id : -1,
    att: fixture.att,
    shootout: pens && involvesUser ? { score: [pens.score[0], pens.score[1]], kicks: pens.kicks.map((k) => ({ ...k })) } : null,
    reg: ms.reg.length === 2 ? [ms.reg[0]!, ms.reg[1]!] : [],
    plans: involvesUser ? planLog(ms) : [],
  };
  if (involvesUser) state.lastMatch = report;
  return report;
}

/** Arka plan maçı: kurar, sonuna kadar oynatır, sonucu işler. */
export function simulateFixture(state: GameState, fixture: Fixture, expectedIncome: (club: Club) => number): MatchState {
  const ms = setupMatch(state, fixture, false, [true, true]);
  playToEnd(ms);
  applyMatchResult(state, fixture, ms, expectedIncome);
  return ms;
}

/** Verilen günün fikstürlerinin `fixtures` dizisindeki aralığı [başlangıç, bitiş). Dizi güne göre sıralıdır. */
export function fixturesOn(state: GameState, day: number): [number, number] {
  const list = state.fixtures;
  let lo = 0;
  let hi = list.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (list[mid]!.day < day) lo = mid + 1;
    else hi = mid;
  }
  let end = lo;
  while (end < list.length && list[end]!.day === day) end++;
  return [lo, end];
}
