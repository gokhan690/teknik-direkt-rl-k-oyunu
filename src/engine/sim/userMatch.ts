/**
 * Kullanıcının maçı: başlatma, adım adım oynatma, oyuncu değişikliği, taktik ve bitirme (hızlı sonuç
 * da buradan). Maç durumu `state.live` içinde durur; kayıt alınırsa maçın ortasından devam edilir.
 */

import { pressAfterMatch } from '../career/press';
import { applyRotation } from '../career/rotation';
import { closeRotationNote, openRotationNote } from '../career/rotationNote';
import { expectedIncome } from '../finance/finance';
import { EngineError } from '../model/errors';
import { applyIntlResult, setupIntlMatch } from '../intl/match';
import { fixtureById, isFriendly, isNational, nextMatchOf } from '../model/friendly';
import type { Fixture, GameState, Tactic } from '../model/state';
import { applyMatchPlan, applyMatchSecond, applyMatchShape, applyMatchTactic, isFinished, playToEnd, setMatchCover, stepMatch, substitute } from '../match/engine';
import { nextPeriod } from '../match/clock';
import { EV, type MatchReport, type MatchState } from '../match/types';
import { FORMATION_COUNT, variantCount } from '../tactics/formations';
import { applyFix, applyPlan, PLAN_COUNT, planConflicts, planStatus, type PlanConflict } from '../tactics/plans';
import { knownShape, setSecond } from '../tactics/secondShape';
import { pickLineup } from '../tactics/select';
import { changeFormation, cloneTactic, tacticProblems, WATCH, WATCH_MAX } from '../tactics/tactic';
import { findPlayer } from '../world/lookup';
import { applyFriendlyResult } from './friendly';
import { applyMatchResult, setupMatch } from './matchday';
import { intlFixtureOf, nationalTurn, ownTactic, ownTeam, teamPlayers, userSide } from './ownTeam';

export { userSide };

function bad(reason: string): never {
  throw new EngineError('game.badCommand', { reason });
}

function pendingFixture(state: GameState): Fixture {
  if (state.pending?.kind !== 'match' && state.pending?.kind !== 'intl') bad('noMatch');
  return fixtureById(state, state.pending.fixture)!;
}

/** Bekleyen maçı kurar (zaten kuruluysa dokunmaz). */
export function startUserMatch(state: GameState): MatchState {
  const fixture = pendingFixture(state);
  if (state.live === null) {
    const side = userSide(state, fixture);
    if (isNational(fixture)) {
      state.live = setupIntlMatch(state, intlFixtureOf(state, fixture), true, [side !== 0, side !== 1]);
      return state.live;
    }
    const rival = state.clubs[side === 0 ? fixture.away : fixture.home]!;
    // Hazırlık maçında rakibin denediği yerleşim kalıcı taktiğine yazılmaz (YZ–YZ hazırlık maçındaki gibi).
    const kept = isFriendly(fixture) ? cloneTactic(rival.tactic) : null;
    if (kept === null) openRotationNote(state, fixture);
    state.live = setupMatch(state, fixture, true, [side !== 0, side !== 1]);
    if (kept) rival.tactic = kept;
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
  // Maç sonu analizi kullanıcının kendi değişikliğini yardımcınınkinden ayırır (D11; sonucu etkilemez).
  const last = ms.events[ms.events.length - 1];
  if (last && last.t === EV.sub && last.s === side) last.u = 1;
}

/** Maç içi taktik değişikliği (talimat, rol, diziliş, mevki değişimi). */
export function userMatchTactic(state: GameState, tactic: Tactic): void {
  const ms = live(state);
  const side = userSide(state, pendingFixture(state));
  if (!applyMatchTactic(ms, side, tactic)) bad('tactic');
}

/**
 * Maç içinde tek dokunuşla oyun planı. Oyuncular yer değiştirmez, kilitli görevler korunur. `permanent` ise
 * plan kulübün kalıcı taktiğine de yazılır (ilk 11'e dokunmadan); değilse yalnızca bu maç için geçerlidir.
 * `mirror` (0/1) ve `outlet` (1 arkaya, 2 ayağa) verilmezse (-1) taktikteki değer korunur.
 */
export function userMatchPlan(state: GameState, plan: number, permanent = false, mirror = -1, outlet = -1): void {
  const ms = live(state);
  const side = userSide(state, pendingFixture(state));
  if (!applyMatchPlan(ms, side, plan, mirror, outlet)) bad('plan');
  if (permanent) {
    pushUndo(state);
    applyPlan(ownTactic(state), plan, planOptions(mirror, outlet));
  }
}

/**
 * Maç içinde diziliş / varyant değişikliği: sahadaki oyuncular yeni mevkilere uyumlarına göre dağıtılır; oyundan
 * çıkan ya da atılan oyuncu geri dönmez (yedekten oyuncu almak için değişiklik hakkı gerekir: `userSubstitute`).
 * `permanent` ise kulübün kalıcı taktiği de aynı dizilişe geçer.
 */
export function userMatchShape(state: GameState, formation: number, variant = 0, permanent = false): void {
  const ms = live(state);
  const side = userSide(state, pendingFixture(state));
  if (!applyMatchShape(ms, side, formation, variant)) bad('tactic.formation');
  if (permanent) {
    pushUndo(state);
    reshape(state, formation, variant);
  }
}

/**
 * Maç içinde top rakipteyken alınacak diziliş (`formation` -1: tek diziliş). Oyuncular yer değiştirmez; yalnız savunma
 * yerleri değişir. `permanent` ise kulübün kalıcı taktiğine de yazılır.
 */
export function userMatchSecond(state: GameState, formation: number, variant = 0, permanent = false): void {
  const ms = live(state);
  const side = userSide(state, pendingFixture(state));
  if (!applyMatchSecond(ms, side, formation, variant)) bad('tactic.formation');
  if (permanent) {
    pushUndo(state);
    setSecond(ownTactic(state), formation < 0 ? null : { formation, variant });
  }
}

/** Rakip belli değil (`rivalOf`): hiçbir takımın kimliği değildir (sıfırın altındaki öteki kimlikler milli takımlardır). */
export const NO_RIVAL = -1_000_000;

/** Kullanıcının sıradaki (ya da süren) maçtaki rakibinin takım kimliği; milli maçta rakip milli takım (`nationTeam`). */
export function rivalOf(state: GameState): number {
  if (state.pending?.kind === 'intl') {
    const f = pendingFixture(state);
    return userSide(state, f) === 0 ? f.away : f.home;
  }
  const me = state.user.clubId;
  const fixture = state.pending?.kind === 'match' ? pendingFixture(state) : nextMatchOf(state, me);
  return !fixture || fixture.home < 0 || fixture.away < 0 ? NO_RIVAL : fixture.home === me ? fixture.away : fixture.home;
}

/**
 * Rakibe özel talimat: rakibin bir oyuncusuna adam verir (`mode` 1 yakın markaj, 2 üstüne bas, 0 emri kaldır). Maç sürerken yalnız o
 * maçın taktiğine, maç dışında sıradaki maç için kulübün taktiğine yazılır; maç bitince emirler silinir. En çok `WATCH_MAX` oyuncu.
 */
export function setUserWatch(state: GameState, player: number, mode: number): void {
  const rival = rivalOf(state);
  if (rival === NO_RIVAL || ![0, WATCH.mark, WATCH.press].includes(mode)) bad('watch');
  const ms = state.live;
  const side = ms ? userSide(state, pendingFixture(state)) : -1;
  const tactic = ms ? ms.teams[side]!.tactic : ownTactic(state);
  // Başka rakipten kalan emir sayılmaz.
  const squad = ms ? [] : teamPlayers(state, rival);
  const known = (id: number) => (ms ? ms.players.some((p) => p.id === id && p.side !== side) : squad.includes(id));
  if (mode !== 0 && (!known(player) || !findPlayer(state, player))) bad('watch');
  const at = tactic.watch.findIndex((w) => w.id === player);
  const next = tactic.watch.filter((w) => known(w.id) && w.id !== player);
  if (mode !== 0) {
    if (next.length >= WATCH_MAX) bad('watchFull');
    next.splice(at < 0 ? next.length : Math.min(at, next.length), 0, { id: player, mode });
  }
  if (!ms) {
    tactic.watch = next;
    return;
  }
  const changed = cloneTactic(tactic);
  changed.watch = next;
  if (!applyMatchTactic(ms, side, changed)) bad('tactic');
}

/** Eksik kalınca boşalan bölge: 1 hücumdan çek, 2 orta sahadan çek, 3 boş bırak, 0 yardımcıya bırak. */
export function userMatchCover(state: GameState, mode: number): void {
  const ms = live(state);
  const side = userSide(state, pendingFixture(state));
  if (!setMatchCover(ms, side, mode)) bad('cover');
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
  if (isNational(fixture)) {
    const report = applyIntlResult(state, fixture, intlFixtureOf(state, fixture), ms);
    state.live = null;
    state.pending = null;
    return report;
  }
  if (isFriendly(fixture)) {
    const report = applyFriendlyResult(state, fixture, ms);
    state.live = null;
    state.pending = null;
    return report;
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
  const team = ownTeam(state);
  const problems = tacticProblems(tactic, team.ids).filter((p) => p !== 'empty');
  if (problems.length > 0) throw new EngineError('game.badCommand', { reason: `tactic.${problems[0]!}` });
  const next = cloneTactic(tactic);
  const check = (id: number | null) => (id !== null && team.ids.has(id) ? id : null);
  next.pens = check(next.pens);
  next.freeKicks = check(next.freeKicks);
  next.corners = check(next.corners);
  next.captain = check(next.captain);
  // Bekleyen tek maçlık plan varken değiştirilen duran top ayarı o maça da işler (son seçim geçerlidir).
  const once = team.intl ? null : state.user.oneOff;
  if (once) for (const key of ['att', 'def', 'men', 'fk'] as const) if (next.pieces[key] !== team.tactic.pieces[key]) once.pieces[key] = next.pieces[key];
  // Milli takımda ilk 11'e ya da kulübeye dokunan kullanıcı seçimi üstlenir: yardımcı sonraki maçta baştan kurmaz.
  const job = nationalTurn(state);
  if (job && (next.slots.some((s, i) => s.player !== job.tactic.slots[i]?.player) || next.bench.join() !== job.tactic.bench.join())) job.auto = false;
  pushUndo(state);
  team.tactic = next;
}

/** Geri alınabilecek en çok taktik değişikliği. */
export const UNDO_MAX = 5;

/** Kalıcı taktiği değiştirmeden önce çağrılır: şimdiki hâli geri alma yığınına koyar. */
function pushUndo(state: GameState): void {
  const undo = nationalTurn(state)?.undo ?? state.user.undo;
  undo.push(cloneTactic(ownTactic(state)));
  if (undo.length > UNDO_MAX) undo.splice(0, undo.length - UNDO_MAX);
}

/**
 * Son taktik değişikliğini geri alır. Geri dönülen taktikte artık kadroda olmayan oyuncunun yeri boşalır (ilk 11
 * otomatik dolmaz: kullanıcı görür ve kendi doldurur).
 */
export function undoUserTactic(state: GameState): void {
  if (state.live !== null) bad('matchInProgress');
  const team = ownTeam(state);
  const prev = team.undo.pop();
  if (!prev) bad('undo');
  const inSquad = team.ids;
  for (const s of prev.slots) if (s.player !== null && !inSquad.has(s.player)) s.player = null;
  prev.bench = prev.bench.filter((id) => inSquad.has(id));
  const check = (id: number | null) => (id !== null && inSquad.has(id) ? id : null);
  prev.pens = check(prev.pens);
  prev.freeKicks = check(prev.freeKicks);
  prev.corners = check(prev.corners);
  prev.captain = check(prev.captain);
  // Rakibe özel talimat taktik değişikliği değildir: geri alma onu bozmaz.
  prev.watch = team.tactic.watch;
  team.tactic = prev;
}

function planOptions(mirror: number, outlet: number): { mirror?: number; outlet?: number } {
  return { ...(mirror === 0 || mirror === 1 ? { mirror } : {}), ...(outlet === 1 || outlet === 2 ? { outlet } : {}) };
}

/**
 * Oyun planını uygular (bkz. tactics/plans.ts): ilk 11, yedekler, kaptan, duran top oyuncuları ve kilitli
 * görevler korunur, hiçbir oyuncu yer değiştirmez. `once` ise plan yalnızca sıradaki maç için kurulur (kalıcı
 * taktik değişmez; maç bitince kendiliğinden silinir), değilse kalıcı taktiğe yazılır. Kalan çakışmaları
 * (kilitli görev plana uymuyor vb.) önerilen çözümleriyle döndürür.
 */
export function setUserPlan(state: GameState, plan: number, once = false, mirror = -1, outlet = -1): PlanConflict[] {
  if (state.live !== null) bad('matchInProgress');
  if (!Number.isInteger(plan) || plan < 0 || plan >= PLAN_COUNT) bad('plan');
  const tactic = ownTactic(state);
  // Milli takımın taktiği kulübünkinden ayrıdır; tek maçlık plan yalnız kulüpte vardır.
  if (once && !nationalTurn(state)) {
    const next = cloneTactic(tactic);
    const left = applyPlan(next, plan, planOptions(mirror, outlet));
    state.user.oneOff = next;
    return left;
  }
  pushUndo(state);
  if (!nationalTurn(state)) state.user.oneOff = null;
  return applyPlan(tactic, plan, planOptions(mirror, outlet));
}

/** Yalnızca sıradaki maç için kurulan planı siler (kalıcı taktikle çıkılır). */
export function clearUserOneOff(state: GameState): void {
  if (state.live !== null) bad('matchInProgress');
  state.user.oneOff = null;
}

/** Planı öbür kanada çevirir (0 güçlü kanat sol, 1 sağ): plan aynı kalır, görevler ayna görüntüsüyle yazılır. */
export function setUserMirror(state: GameState, mirror: number): PlanConflict[] {
  if (state.live !== null) bad('matchInProgress');
  if (mirror !== 0 && mirror !== 1) bad('plan');
  const tactic = ownTactic(state);
  pushUndo(state);
  if (tactic.plan < 0) {
    tactic.mirror = mirror;
    return planConflicts(tactic);
  }
  return applyPlan(tactic, tactic.plan, { mirror });
}

/** Bir mevkinin görevini kilitler ya da kilidini açar: kilitli görev plan değişince korunur. Kaleci kilitlenmez. */
export function setUserLock(state: GameState, slot: number, lock: boolean): PlanConflict[] {
  if (state.live !== null) bad('matchInProgress');
  const tactic = ownTactic(state);
  const target = tactic.slots[slot];
  if (!Number.isInteger(slot) || slot <= 0 || !target) bad('lock');
  target.lock = lock ? 1 : 0;
  return planConflicts(tactic);
}

/** Bir plan çakışmasının önerilen çözümünü uygular (`index`: `planConflicts` sırası); kilit varsa açılır. */
export function fixUserPlan(state: GameState, index: number): PlanConflict[] {
  if (state.live !== null) bad('matchInProgress');
  const tactic = ownTactic(state);
  const conflict = planConflicts(tactic)[index];
  if (!conflict || !conflict.fix) bad('fix');
  pushUndo(state);
  applyFix(tactic, conflict.fix);
  return planConflicts(tactic);
}

/**
 * Dizilişi (ve varyantı) değiştirir: ilk 11'deki oyuncular yeni mevkilere en uygun biçimde yeniden dağıtılır;
 * yedekler ve talimatlar korunur. Taktik bir planın değiştirilmemiş hâliyse aynı plan yeni dizilişe yeniden
 * kurulur; elle değiştirilmişse ("Özel") mevkisi değişen yerler yeni mevkinin varsayılan rolüne döner.
 */
function reshape(state: GameState, formation: number, variant: number): void {
  const { tactic, squad } = ownTeam(state);
  if (tactic.formation === formation && tactic.variant === variant) return;
  const status = planStatus(tactic);
  const eleven = new Set<number>();
  for (const slot of tactic.slots) if (slot.player !== null) eleven.add(slot.player);
  const bench = [...tactic.bench];
  changeFormation(tactic, formation, variant);
  const pool = squad.filter((p) => eleven.has(p.id));
  pickLineup(tactic, pool, () => true, 0, false);
  tactic.bench = bench;
  // Plan dizilişle birlikte değişmez (C7): elle değiştirilmemiş plan yeni yerleşime yeniden yazılır (kilitli yerler
  // korunur, ayarlara dokunulmaz); elle değiştirilmiş planın adı kalır, durum "Özel" olarak görünür.
  if (status.plan >= 0 && !status.custom) applyPlan(tactic, status.plan, { dials: false });
  else tactic.plan = status.plan;
}

export function setUserFormation(state: GameState, formation: number, variant = 0): void {
  if (state.live !== null) bad('matchInProgress');
  if (!Number.isInteger(formation) || formation < 0 || formation >= FORMATION_COUNT) bad('tactic.formation');
  if (!Number.isInteger(variant) || variant < 0 || variant >= variantCount(formation)) bad('tactic.variant');
  const tactic = ownTactic(state);
  if (tactic.formation === formation && tactic.variant === variant) return;
  pushUndo(state);
  reshape(state, formation, variant);
}

/** Dizilişin varyantını değiştirir (diziliş aynı kalır); bkz. `setUserFormation`. */
export function setUserVariant(state: GameState, variant: number): void {
  setUserFormation(state, ownTactic(state).formation, variant);
}

/**
 * Top rakipteyken alınacak ikinci diziliş (`formation` -1: tek diziliş). Oyuncular en yakın yere kendiliğinden oturur;
 * yerleri `swapUserSecond` değiştirir. İlk 11, roller ve talimatlar aynı kalır.
 */
export function setUserSecond(state: GameState, formation: number, variant = 0): void {
  if (state.live !== null) bad('matchInProgress');
  if (formation !== -1 && !knownShape(formation, variant)) bad('tactic.formation');
  const tactic = ownTactic(state);
  const now = tactic.defShape;
  if (now ? now.formation === formation && now.variant === variant : formation < 0) return;
  pushUndo(state);
  setSecond(tactic, formation < 0 ? null : { formation, variant });
}

/** İkinci dizilişte iki oyuncunun yerini değiştirir (`a` ve `b` asıl dizilişteki yerler; kaleci değişmez). */
export function swapUserSecond(state: GameState, a: number, b: number): void {
  if (state.live !== null) bad('matchInProgress');
  const second = ownTactic(state).defShape;
  const inside = (i: number) => Number.isInteger(i) && i >= 1 && i <= 10;
  if (!second || !inside(a) || !inside(b) || a === b) bad('tactic.formation');
  pushUndo(state);
  [second.map[a], second.map[b]] = [second.map[b]!, second.map[a]!];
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
  const team = ownTeam(state);
  pickLineup(team.tactic, team.squad, team.can, team.bench, false);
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
  // Düzenler kulübündür: milli maç gününde ekrandaki taktik milli takımındır, kayıtlı kulüp düzeninin üstüne yazılmaz.
  if (nationalTurn(state)) bad('nationalPreset');
  while (state.user.presets.length < PRESET_SLOTS) state.user.presets.push(null);
  const saved = cloneTactic(ownTactic(state));
  // Rakibe özel talimat sıradaki maça aittir; düzenle birlikte saklanmaz.
  saved.watch = [];
  state.user.presets[index] = saved;
}

/**
 * Kayıtlı düzeni yükler; artık kadroda olmayan oyuncuların yeri otomatik dolar. Sakat ya da cezalı oyuncu yerinde
 * kalır: maç günü yalnız o maçın kopyasında değiştirilir (bkz. `matchday.ts` `fillForMatch`). `once` ise düzen yalnızca
 * sıradaki maç için kurulur (kalıcı taktik değişmez; `setUserPlan(once)` ile aynı tek maçlık yuva). Kalıcı yüklemede
 * varsa tek maçlık plan silinir (kalıcı plan seçimiyle aynı kural).
 */
export function loadPreset(state: GameState, slot: number, once = false): void {
  if (state.live !== null) bad('matchInProgress');
  const preset = state.user.presets[presetSlot(slot)];
  if (!preset) bad('preset');
  const team = ownTeam(state);
  const next = cloneTactic(preset);
  const inSquad = team.ids;
  for (const s of next.slots) if (s.player !== null && !inSquad.has(s.player)) s.player = null;
  next.bench = next.bench.filter((id) => inSquad.has(id));
  const check = (id: number | null) => (id !== null && inSquad.has(id) ? id : null);
  next.pens = check(next.pens);
  next.freeKicks = check(next.freeKicks);
  next.corners = check(next.corners);
  next.captain = check(next.captain);
  const starters = new Set(next.slots.map((s) => s.player));
  pickLineup(next, team.squad, (p) => starters.has(p.id) || team.can(p), team.bench, true);
  if (once && !team.intl) {
    state.user.oneOff = next;
    return;
  }
  pushUndo(state);
  if (!team.intl) state.user.oneOff = null;
  next.watch = team.tactic.watch;
  team.tactic = next;
}
