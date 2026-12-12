/**
 * Kullanıcının maçı: başlatma, adım adım oynatma, oyuncu değişikliği, taktik ve bitirme (hızlı sonuç
 * da buradan). Maç durumu `state.live` içinde durur; kayıt alınırsa maçın ortasından devam edilir.
 */

import { pressAfterMatch } from '../career/press';
import { applyRotation } from '../career/rotation';
import { closeRotationNote, openRotationNote } from '../career/rotationNote';
import { expectedIncome } from '../finance/finance';
import { EngineError } from '../model/errors';
import type { Fixture, GameState, Tactic } from '../model/state';
import { applyMatchTactic, isFinished, playToEnd, stepMatch, substitute } from '../match/engine';
import { nextPeriod } from '../match/clock';
import type { MatchReport, MatchState } from '../match/types';
import { FORMATION_COUNT } from '../tactics/formations';
import { pickLineup } from '../tactics/select';
import { changeFormation, cloneTactic, tacticProblems } from '../tactics/tactic';
import { nextDisc } from '../player/stats';
import { benchFor, canPlay, squadOf } from '../world/lookup';
import { applyMatchResult, setupMatch } from './matchday';

function bad(reason: string): never {
  throw new EngineError('game.badCommand', { reason });
}

function pendingFixture(state: GameState): Fixture {
  if (state.pending?.kind !== 'match') bad('noMatch');
  return state.fixtures[state.pending.fixture]!;
}

export function userSide(state: GameState, fixture: Fixture): number {
  return fixture.home === state.user.clubId ? 0 : 1;
}

/** Bekleyen maçı kurar (zaten kuruluysa dokunmaz). */
export function startUserMatch(state: GameState): MatchState {
  const fixture = pendingFixture(state);
  if (state.live === null) {
    const side = userSide(state, fixture);
    openRotationNote(state, fixture);
    state.live = setupMatch(state, fixture, true, [side !== 0, side !== 1]);
  }
  return state.live;
}

function live(state: GameState): MatchState {
  if (state.live === null) bad('noMatch');
  return state.live;
}

/** Maçı `seconds` saniye (maç saatiyle) ilerletir. Devre arasında, uzatma aralarında ve maç sonunda kendiliğinden durur. */
export function stepUserMatch(state: GameState, seconds: number): MatchState {
  const ms = live(state);
  if (!Number.isFinite(seconds) || seconds <= 0) bad('seconds');
  if (isFinished(ms)) return ms;
  const base = nextPeriod(ms.period)?.start ?? ms.sec;
  stepMatch(ms, base + seconds);
  return ms;
}

/** Oyuncu değişikliği: `outSlot` sahadaki mevki (0..10), `inPlayer` yedek oyuncunun kimliği. */
export function userSubstitute(state: GameState, outSlot: number, inPlayer: number): void {
  const ms = live(state);
  const side = userSide(state, pendingFixture(state));
  const index = ms.players.findIndex((p) => p.id === inPlayer && p.side === side);
  if (index < 0 || !substitute(ms, side, outSlot, index)) bad('substitution');
}

/** Maç içi taktik değişikliği (talimat, rol, diziliş, mevki değişimi). */
export function userMatchTactic(state: GameState, tactic: Tactic): void {
  const ms = live(state);
  const side = userSide(state, pendingFixture(state));
  if (!applyMatchTactic(ms, side, tactic)) bad('tactic');
}

/**
 * Maçı bitirir ve sonucu dünyaya işler. Maç başlamadıysa ya da yarıdaysa kalan kısım iki tarafı da
 * YZ yöneterek oynanır (hızlı sonuç).
 */
export function finishUserMatch(state: GameState): MatchReport {
  const fixture = pendingFixture(state);
  const ms = startUserMatch(state);
  if (!isFinished(ms)) {
    ms.auto = [true, true];
    playToEnd(ms);
  }
  const report = applyMatchResult(state, fixture, ms, (club) => expectedIncome(state, club));
  const side = userSide(state, fixture);
  const starters = new Set<number>();
  const sentOff: number[] = [];
  for (const p of ms.players) {
    if (p.side !== side) continue;
    if (p.onAt === 0) starters.add(p.id);
    if (p.red) sentOff.push(p.id);
  }
  pressAfterMatch(state, fixture, starters, sentOff);
  closeRotationNote(state, fixture, report);
  state.live = null;
  state.pending = null;
  return report;
}

/** Sezon sonu özetini kapatır. */
export function acknowledgeSeasonEnd(state: GameState): void {
  if (state.pending?.kind !== 'seasonEnd') bad('noSeasonEnd');
  state.pending = null;
}

// ---------------------------------------------------------------------------------------------
// Taktik komutları (maç dışı)

/** Kullanıcının taktiğini değiştirir. Yapısal olarak geçersiz taktik reddedilir; sakat/cezalı oyuncu uyarıdır. */
export function setUserTactic(state: GameState, tactic: Tactic): void {
  if (state.live !== null) bad('matchInProgress');
  const club = state.clubs[state.user.clubId]!;
  const problems = tacticProblems(tactic, new Set(club.squad)).filter((p) => p !== 'empty');
  if (problems.length > 0) throw new EngineError('game.badCommand', { reason: `tactic.${problems[0]!}` });
  const next = cloneTactic(tactic);
  const inTeam = new Set<number>(next.bench);
  for (const slot of next.slots) if (slot.player !== null) inTeam.add(slot.player);
  const check = (id: number | null) => (id !== null && club.squad.includes(id) ? id : null);
  next.pens = check(next.pens);
  next.freeKicks = check(next.freeKicks);
  next.corners = check(next.corners);
  next.captain = check(next.captain);
  club.tactic = next;
}

/**
 * Dizilişi değiştirir: ilk 11'deki oyuncular yeni mevkilere en uygun biçimde yeniden dağıtılır, roller
 * yeni mevkilerin varsayılanına döner; yedekler ve talimatlar korunur.
 */
export function setUserFormation(state: GameState, formation: number): void {
  if (state.live !== null) bad('matchInProgress');
  if (!Number.isInteger(formation) || formation < 0 || formation >= FORMATION_COUNT) bad('tactic.formation');
  const club = state.clubs[state.user.clubId]!;
  const tactic = club.tactic;
  if (tactic.formation === formation) return;
  const eleven = new Set<number>();
  for (const slot of tactic.slots) if (slot.player !== null) eleven.add(slot.player);
  const bench = [...tactic.bench];
  changeFormation(tactic, formation);
  const pool = squadOf(state, club).filter((p) => eleven.has(p.id));
  pickLineup(tactic, pool, () => true, 0, false);
  tactic.bench = bench;
}

/**
 * Rotasyon kararı (bkz. career/rotation.ts): 0 en güçlü 11, 1 yorgunları dinlendir, 2 ikinci 11. Sıradaki maçın
 * kadrosunu buna göre kurar.
 */
export function chooseRotation(state: GameState, level: number): void {
  if (state.live !== null) bad('matchInProgress');
  if (!Number.isInteger(level) || !applyRotation(state, level)) bad('rotation');
}

/** İlk 11 ve yedekleri otomatik seçer (diziliş ve talimatlar korunur). */
export function autoPickUserLineup(state: GameState): void {
  if (state.live !== null) bad('matchInProgress');
  const club = state.clubs[state.user.clubId]!;
  const disc = nextDisc(state, club.id);
  pickLineup(club.tactic, squadOf(state, club), (p) => canPlay(state, club, p, disc), benchFor(state, club, disc), false);
}


// ---------------------------------------------------------------------------------------------
// Kayıtlı taktik düzenleri

export const PRESET_SLOTS = 3;

function presetSlot(slot: number): number {
  if (!Number.isInteger(slot) || slot < 0 || slot >= PRESET_SLOTS) bad('preset');
  return slot;
}

/** Şimdiki taktiği (diziliş, roller, talimatlar, ilk 11) bir yuvaya kaydeder. */
export function savePreset(state: GameState, slot: number): void {
  const index = presetSlot(slot);
  while (state.user.presets.length < PRESET_SLOTS) state.user.presets.push(null);
  state.user.presets[index] = cloneTactic(state.clubs[state.user.clubId]!.tactic);
}

/** Kayıtlı düzeni yükler; artık kadroda olmayan ya da oynayamayan oyuncuların yeri otomatik dolar. */
export function loadPreset(state: GameState, slot: number): void {
  if (state.live !== null) bad('matchInProgress');
  const preset = state.user.presets[presetSlot(slot)];
  if (!preset) bad('preset');
  const club = state.clubs[state.user.clubId]!;
  const next = cloneTactic(preset);
  const inSquad = new Set(club.squad);
  for (const s of next.slots) if (s.player !== null && !inSquad.has(s.player)) s.player = null;
  next.bench = next.bench.filter((id) => inSquad.has(id));
  const check = (id: number | null) => (id !== null && inSquad.has(id) ? id : null);
  next.pens = check(next.pens);
  next.freeKicks = check(next.freeKicks);
  next.corners = check(next.corners);
  next.captain = check(next.captain);
  const disc = nextDisc(state, club.id);
  pickLineup(next, squadOf(state, club), (p) => canPlay(state, club, p, disc), benchFor(state, club, disc), true);
  club.tactic = next;
}
