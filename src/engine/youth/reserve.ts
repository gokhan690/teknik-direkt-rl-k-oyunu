/**
 * Rezerv (kadro dışı) listesi (V4.1). 1 Temmuz'da pakete göre kulüpte olan ama kadro planına sığmayan gerçek oyuncular kulübün
 * `reserve` listesinde başlar: U19 gibi `players` dizisinde ve `squad` içinde değildir (kadro sınırı, yabancı/kaleci sınırı, maç,
 * kayıt, piyasa onları görmez), ama sözleşmelidir ve maaşı ödenir (`finance.wageBill`). Kulüp A takıma çıkarabilir (`promoteReserve`,
 * U19 gibi yeni kimlik; `data.key` ve sözleşme korunur), kadrodan geri indirebilir (`demoteToReserve`) ya da serbest bırakır.
 *
 * Yaşam döngüsü (sezon devri, `reserveNewSeason`; hepsi kendi RNG akışı `reserve` ile, başka sistemi kaydırmaz):
 *  1. Sözleşmesi biten rezerv oyuncu serbest kalır (kullanıcıda gelen kutusuna yazılır).
 *  2. Yaşlı oyuncu emeklilik şansıyla (`retirementChance`) futbolu bırakır.
 *  3. YZ kulübü: rezerv listesi `BALANCE.world.reserveKeep` sınırına (ilk devirde 10, ikincide 4, sonra 0) iner; fazlası, kulübün
 *     gözünde en az işe yarayandan başlayarak serbest oyuncu havuzuna geçer (oradan her kulüp alabilir).
 *  4. Haftalık gelişim (`developReserve`) U19 ile aynı döngüde yürür.
 * Kadro açığı olan YZ kulübü önce rezervden tamamlar (`reserveFill`, `ensureSquad`'dan önce).
 */

import { BALANCE } from '../balance';
import { ageOn } from '../core/gameDate';
import { deriveRng, type Rng } from '../core/rng';
import { EngineError } from '../model/errors';
import type { Club, GameState, Player } from '../model/state';
import { pushDeal } from '../player/deals';
import { PROGRAM, programOf, weekFocus } from '../player/weekPlan';
import { developPlayer, retirementChance } from '../player/develop';
import { emptyStats } from '../player/generate';
import { coachRate, SKILL } from '../staff/staff';
import { GROUP_MIN, groupCounts, groupOf } from '../player/groups';
import { bestPosition } from '../player/rating';
import { P } from '../model/attrs';
import { valueOf } from '../player/value';
import { addInboxItem } from '../sim/inbox';
import { dropClauses, renameInDeals } from '../transfer/deal';
import { aiPotential } from '../transfer/insight';
import { detachFromClub, fullName, hasSquadPlace } from '../transfer/market';
import { isSoldAhead, stayingSquad } from '../transfer/pending';
import { addPlayer, removePlayers, squadOf } from '../world/lookup';
import { toYmd } from '../core/gameDate';

const T = BALANCE.transfer;
/** Haftalık gelişen en büyük rezerv yaşı. */
const YOUNG_RESERVE = 23;
const W = BALANCE.world;

function bad(reason: string): never {
  throw new EngineError('game.badCommand', { reason });
}

/** Rezerv listesindeki oyuncuların haftalık toplam ücreti (maaş yüküne eklenir). */
export function reserveWages(club: Club): number {
  let sum = 0;
  for (const p of club.reserve) if (p.contract) sum += p.contract.wage;
  return sum;
}

/** Rezervden A takıma çıkarır: yeni kimlik (kimlikler `players` içinde artan kalır), sözleşme ve `data.key` korunur. */
export function promoteReserve(state: GameState, club: Club, player: Player): Player {
  club.reserve = club.reserve.filter((p) => p !== player);
  // Sonraki satış payı ve maç bonusu oyuncunun eski kimliğine yazılıdır; rezerve inip çıkmak maddeyi düşürmez.
  const oldId = player.id;
  player.id = state.nextPlayerId++;
  renameInDeals(state, oldId, player.id);
  player.clubId = club.id;
  player.known = club.id === state.user.clubId ? 100 : player.known;
  addPlayer(state, player);
  club.squad.push(player.id);
  return player;
}

/** Kadrodaki oyuncuyu rezerve indirir (kimliği korunur: bir daha `players` içine yeni kimlikle döner). Kiralık, listeli ve taktikteki oyuncu da inebilir. */
export function demoteToReserve(state: GameState, club: Club, player: Player): void {
  detachFromClub(state, player);
  removePlayers(state, new Set([player.id]));
  state.transfers.shortlist = state.transfers.shortlist.filter((id) => id !== player.id);
  for (const slot of club.tactic.slots) if (slot.player === player.id) slot.player = null;
  club.tactic.bench = club.tactic.bench.filter((id) => id !== player.id);
  player.clubId = club.id;
  player.listed = false;
  player.forLoan = false;
  delete player.keep;
  club.reserve.push(player);
}

/** Rezerv oyuncuyu serbest oyuncu havuzuna bırakır (yeni kimlikle `players` içine girer). */
export function releaseReserve(state: GameState, club: Club, player: Player, kind: 'release' | 'retire' = 'release'): void {
  club.reserve = club.reserve.filter((p) => p !== player);
  state.transfers.history.push({ day: state.today, player: player.id, name: fullName(player), from: club.id, to: null, fee: 0, kind });
  dropClauses(state, player.id, null);
  if (kind === 'retire') return;
  player.id = state.nextPlayerId++;
  player.clubId = null;
  player.contract = null;
  player.joined = state.today;
  player.listed = false;
  player.forLoan = false;
  pushDeal(state, player, club.id, null, 0, 'release');
  player.value = valueOf(state, player);
  addPlayer(state, player);
}

function userReserve(state: GameState, playerId: number): { club: Club; player: Player } {
  const club = state.clubs[state.user.clubId]!;
  const player = club.reserve.find((p) => p.id === playerId);
  if (!player) bad('noPlayer');
  return { club, player };
}

/** Kullanıcı rezerv oyuncuyu A takıma çıkarır; yeni kimliği döndürür. */
export function promoteUserReserve(state: GameState, playerId: number): number {
  const { club, player } = userReserve(state, playerId);
  if (club.squad.length >= T.squadMax) bad('squadFull');
  if (!hasSquadPlace(state, club, player)) bad('foreignFull');
  return promoteReserve(state, club, player).id;
}

/** Kullanıcı kadrodaki oyuncuyu rezerve indirir (kiralıktaki ve kiralık gönderilen oyuncu inemez; satışında anlaşılanlar gidince de kadro en az 16 kişi kalmalı). */
export function demoteUserToReserve(state: GameState, playerId: number): void {
  const club = state.clubs[state.user.clubId]!;
  const player = squadOf(state, club).find((p) => p.id === playerId);
  if (!player) bad('noPlayer');
  if (player.loan !== null || club.loanedOut.includes(player.id)) bad('onLoan');
  if (stayingSquad(state, club).length <= 16) bad('squadSmall');
  // Satışında anlaşılan oyuncu katılma gününe kadar kadroda kalır.
  if (isSoldAhead(state, player.id)) bad('planned');
  demoteToReserve(state, club, player);
}

/** Kullanıcı rezerv oyuncuyu serbest bırakır. */
export function releaseUserReserve(state: GameState, playerId: number): void {
  const { club, player } = userReserve(state, playerId);
  releaseReserve(state, club, player);
}

/**
 * Haftalık: genç (23 yaş ve altı) rezerv oyuncular kulübün antrenman tesisiyle gelişir (U19 ile aynı döngü, kendi RNG akışı). Daha büyüklerin
 * haftalık değişimi küçüktür ve haftalık süreyi şişirirdi (ölçüm: tüm rezerv ≈ +%8); onlar sezon devrinde yaşlanır, antrenman almaz.
 */
export function developReserve(state: GameState, rng: Rng): void {
  const plan = { rate: 1, team: 0, own: 0 };
  for (const club of state.clubs) {
    plan.rate = coachRate(club, SKILL.coach.youth);
    const week = programOf(state, club) === PROGRAM.basic ? null : club.regime.done;
    plan.team = club.regime.focus;
    for (const p of club.reserve) {
      if (week) plan.team = weekFocus(week, p.id, Math.floor(state.today / 7));
      if (ageOn(p.birth, state.today) > YOUNG_RESERVE) continue;
      plan.own = p.focus;
      developPlayer(rng, p, state.today, club.training, plan);
    }
  }
}

/** Kulübün gözünde oyuncunun işe yararlığı (düşüğü önce gider): bugünkü güç + genç potansiyeli − yaşlılık. */
function worth(state: GameState, club: Club, p: Player): number {
  const age = ageOn(p.birth, state.today);
  return p.ca + (age <= 21 ? Math.min(25, (aiPotential(state, club, p) - p.ca) * 0.6) : 0) - (age >= 32 ? (age - 31) * 3 : 0);
}

/**
 * Sezon devri, AI kulübü: kadro açığı varsa (kadro planının 2 altı ya da bir mevki grubu asgarinin altı) en iyi uyan rezerv oyuncu
 * A takıma çıkar. `ensureSquad`'dan önce çağrılır: acil genç üretilmeden önce gerçek oyuncu tercih edilir.
 */
export function reserveFill(state: GameState, club: Club): number {
  if (club.id === state.user.clubId || club.reserve.length === 0) return 0;
  let moved = 0;
  for (let guard = 0; guard < 8 && club.reserve.length > 0; guard++) {
    const squad = squadOf(state, club);
    const counts = groupCounts(squad);
    let group = -1;
    for (let g = 0; g < 6; g++) if (counts[g]! < GROUP_MIN[g]!) { group = g; break; }
    if (group < 0 && squad.length >= W.squadSize - 2) break;
    let best: Player | null = null;
    for (const p of club.reserve) {
      if (group >= 0 && groupOf(p) !== group) continue;
      if (!hasSquadPlace(state, club, p)) continue;
      if (!best || p.ca > best.ca || (p.ca === best.ca && p.id < best.id)) best = p;
    }
    if (!best) break;
    promoteReserve(state, club, best);
    moved++;
  }
  return moved;
}

/** Sezon devri: sözleşme bitişi, emeklilik, yaşlanma sayaçları ve YZ kulübü için liste küçültme (bkz. dosya başı). */
export function reserveNewSeason(state: GameState): void {
  const rng = deriveRng(state.meta.seed, 'reserve', state.season);
  const user = state.user.clubId;
  const passed = state.season - toYmd(state.meta.startDay).year;
  const limit = passed <= 0 ? Infinity : passed <= W.reserveKeep.length ? W.reserveKeep[passed - 1]! : 0;
  for (const club of state.clubs) {
    if (club.reserve.length === 0) continue;
    for (const p of [...club.reserve]) {
      p.stats = emptyStats();
      p.lines = [];
      if (p.contract && p.contract.end < state.today) {
        if (club.id === user) addInboxItem(state, 'inbox.contractExpired', { player: fullName(p) });
        releaseReserve(state, club, p);
        continue;
      }
      const age = ageOn(p.birth, state.today);
      if (rng.float() < retirementChance(age, bestPosition(p.attrs, p.pos) === P.GK)) releaseReserve(state, club, p, 'retire');
    }
    if (club.id === user || club.reserve.length <= limit) continue;
    const order = [...club.reserve].sort((a, b) => worth(state, club, b) - worth(state, club, a) || a.id - b.id);
    for (const p of order.slice(limit)) releaseReserve(state, club, p);
  }
}
