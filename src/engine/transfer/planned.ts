/**
 * Planlı geçiş (V4): bugün anlaşılan, ileri bir günde gerçekleşen transfer ya da kiralama.
 *
 * Üç tarih ayrıdır: anlaşma (`agreed`), kulübe katılma (`join`) ve maçta oynama hakkı (`eligible`). Para, sözleşme
 * ve kadro değişikliği yalnız `join` günü sabahı, o günün maçlarından önce ve tam bir kez işler: geçiş işlenince
 * listeden çıkar, yani kayıt yüklemek, gün atlamak ya da aynı günü yeniden çalıştırmak onu ikinci kez işletemez.
 * `join` gününden önce oyuncu eski kulübünün oyuncusudur (maaşını o öder, maçına o çıkarır).
 *
 * İki kaynağı vardır:
 * - Oyun içi (`origin` 0): kullanıcı ya da YZ kulübü transfer dönemi kapalıyken bonservisinde ve sözleşmesinde anlaştığı
 *   oyuncuyu bir sonraki dönemin ilk günü kadrosuna katar (`agreeTransfer`). Anlaşma iki tarafı da bağlar: oyuncunun sözleşmesi
 *   katılma gününden önce bitse de serbest kalmaz, emekli olmaz, yenilenmez; anlaşılan bedelle geçer. Ne alıcı ne satıcı (kullanıcı da) sonradan vazgeçebilir. Para bir kez el değiştirir:
 *   bedel anlaşma günü alıcının transfer bütçesinden ayrılır (`reserved`), yabancı yeri, kadro yeri, kasa ve maaş boşluğu da o
 *   günden tutulur (`pending.ts`); kasadan katılma günü çıkar. 1 Temmuz'da katılanlar sezon devrinin başında, biten sözleşmeler,
 *   emeklilikler ve yeni bütçeler hesaplanmadan işlenir (`runSeasonMoves`): bedel ayrıldığı sezonun bütçesinden ödenir.
 * - Gerçek takvim (`origin` 1): veri paketindeki, kariyer başlangıcından sonraki tarihli geçişler. Yalnız
 *   `meta.realCalendar` açıkken kurulur; kullanıcının kulübünü ilgilendiren geçiş dayatılmaz (`seedRealMoves`).
 */

import { BALANCE as BALANCE_i } from '../balance';
import { fromYmd as fromYmd_i, toYmd as toYmd_i, type Day } from '../core/gameDate';
import { promoteReserve } from '../youth/reserve';
import { packKeys as packKeys_i, packSquadTeams as packSquadTeams_i, type DataPack, type PackSquadPlayer } from '../datapack/schema';
import type { Club, ContractTerms, DealTerms, GameState, Offer, PlannedMove, Player } from '../model/state';
import { roundMoney as roundMoney_i, valueOf as valueOf_i } from '../player/value';
import { addInboxItem as addInboxItem_i } from '../sim/inbox';
import { findPlayer as findPlayer_i, removePlayers as removePlayers_i } from '../world/lookup';
import { packOf as packOf_i } from '../world/pack';
import { toGameMoney as toGameMoney_i } from '../world/packData';
import { isoDay as isoDay_i } from '../world/startRoster';
import { sourcedTerms } from './layerMoves';
import { standardTerms as standardTerms_i } from './contract';
import { budgetCost as budgetCost_i, cashDeal as cashDeal_i, dropClauses as dropClauses_i, PAY as PAY_i, payClub as payClub_i, paySellOn as paySellOn_i } from './deal';
import { closeOffersFor as closeOffersFor_i, detachFromClub as detachFromClub_i, endLoan as endLoan_i, executeTransfer as executeTransfer_i, fullName as fullName_i, hasForeignRoom as hasForeignRoom_i, loansIn as loansIn_i, releasePlayer as releasePlayer_i, startLoan as startLoan_i } from './market';
import { ownerOf as ownerOf_i } from './owner';
import { annotateNews, whyFor } from './squadPlan';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const fromYmd = fromYmd_i;
const toYmd = toYmd_i;
const packKeys = packKeys_i;
const packSquadTeams = packSquadTeams_i;
const roundMoney = roundMoney_i;
const valueOf = valueOf_i;
const addInboxItem = addInboxItem_i;
const findPlayer = findPlayer_i;
const packOf = packOf_i;
const toGameMoney = toGameMoney_i;
const isoDay = isoDay_i;
const standardTerms = standardTerms_i;
const budgetCost = budgetCost_i;
const cashDeal = cashDeal_i;
const closeOffersFor = closeOffersFor_i;
const executeTransfer = executeTransfer_i;
const fullName = fullName_i;
const hasForeignRoom = hasForeignRoom_i;
const loansIn = loansIn_i;
const startLoan = startLoan_i;
const dropClauses = dropClauses_i;
const paySellOn = paySellOn_i;
const PAY = PAY_i;
const payClub = payClub_i;
const detachFromClub = detachFromClub_i;
const endLoan = endLoan_i;
const releasePlayer = releasePlayer_i;
const removePlayers = removePlayers_i;
const ownerOf = ownerOf_i;

const T = BALANCE.transfer;

/** Düşen geçişin nedeni (gelen kutusu parametresi): 0 oyuncu artık satıcıda değil, 1 yabancı sınırı, 2 kiralık sınırı, 3 oyuncu yok. */
export const MOVE_FAIL = { owner: 0, foreign: 1, loans: 2, gone: 3 } as const;

export interface MoveInput {
  player: Player;
  to: Club;
  kind: 'transfer' | 'loan';
  join: Day;
  eligible?: Day;
  deal: DealTerms;
  terms: ContractTerms | null;
  origin: number;
  est?: boolean;
  feeAtJoin?: boolean;
  until?: Day;
  /** Bedel anlaşma günü alıcının transfer bütçesinden ayrılsın mı (oyun içi anlaşma). */
  reserve?: boolean;
}

export function plannedFor(state: GameState, playerId: number): PlannedMove | undefined {
  return state.transfers.moves.find((m) => m.player === playerId);
}

/** Oyuncunun bekleyen planlı geçişi var mı (YZ kulüpleri böyle oyuncuya teklif yapmaz, onu satmaz, bırakmaz). */
export function isPlanned(state: GameState, playerId: number): boolean {
  const moves = state.transfers.moves;
  if (moves.length === 0) return false;
  for (const m of moves) if (m.player === playerId) return true;
  return false;
}

/** Transfer dönemi kapalıyken anlaşılan geçişin gerçekleşeceği gün: bir sonraki dönemin ilk günü. */
export function nextWindowDay(state: GameState): Day {
  if (state.transfers.window !== 0) return state.today;
  const { year, month } = toYmd(state.today);
  return month >= 9 ? fromYmd(year + 1, 1, 1) : fromYmd(year, 7, 1);
}

/** Geçişi planlar. Oyuncunun bekleyen başka planı varsa önce o düşer (bir oyuncunun tek planı olur). */
export function planMove(state: GameState, input: MoveInput): PlannedMove {
  const existing = plannedFor(state, input.player.id);
  if (existing) dropMove(state, existing);
  const reserved = input.reserve ? Math.min(input.to.fin.transferBudget, input.kind === 'loan' ? input.deal.fee : budgetCost(input.deal)) : 0;
  input.to.fin.transferBudget -= reserved;
  const move: PlannedMove = {
    id: state.transfers.nextMoveId++, player: input.player.id, from: ownerOf(input.player), to: input.to.id, kind: input.kind,
    agreed: state.today, join: input.join, eligible: Math.max(input.join, input.eligible ?? input.join), deal: input.deal,
    terms: input.terms, reserved, feeAtJoin: input.feeAtJoin === true, until: input.until ?? 0, origin: input.origin, est: input.est === true,
  };
  state.transfers.moves.push(move);
  if (input.origin === 0) {
    // Satışında anlaşılan oyuncu artık ne satış ne kiralık listesindedir; "satılık değil" işareti de kalkar.
    input.player.listed = false;
    input.player.forLoan = false;
    delete input.player.keep;
  }
  closeOffersFor(state, input.player.id);
  return move;
}

/**
 * Kulüplü oyuncunun bonservisinde ve sözleşmesinde anlaşma sağlandı: dönem açıksa oyuncu bugün geçer; kapalıysa eski kulübünde
 * kalır ve sıradaki dönemin ilk günü geçer (bedel bugünden ayrılır). Kullanıcı ve YZ kulüpleri aynı yolu kullanır. Dönen:
 * katılma günü (bugünse geçti).
 */
export function agreeTransfer(state: GameState, player: Player, to: Club, deal: DealTerms, terms: ContractTerms): Day {
  const join = nextWindowDay(state);
  if (join === state.today) executeTransfer(state, player, to, deal, terms);
  else planMove(state, { player, to, kind: 'transfer', join, deal, terms, origin: 0, reserve: true });
  return join;
}

/** Gelen kutusu iletisinde katılma günü (arayüz ortak tarih parametresine çevirir). */
export function joinParams(join: Day): { joinDay: number; joinMonth: number; joinYear: number } {
  const { day, month, year } = toYmd(join);
  return { joinDay: day, joinMonth: month, joinYear: year };
}

/** Planı listeden çıkarır ve ayrılan bütçeyi geri yazar (gerçekleşen geçişte bedel `settleDeal` ile yeniden düşer). */
function dropMove(state: GameState, move: PlannedMove): void {
  state.transfers.moves = state.transfers.moves.filter((m) => m.id !== move.id);
  const buyer = state.clubs[move.to];
  // Ayrılan tutar yalnızca ayrıldığı sezon bütçesine geri yazılır (B4): sezon devrinde bütçe kasadan yeniden kurulur ve
  // harcanmamış para zaten yeni bütçenin içindedir; geri yazmak aynı parayı iki kez bütçeye koyardı.
  if (buyer && move.reserved > 0 && move.agreed >= buyer.fin.ledgerFrom) buyer.fin.transferBudget += move.reserved;
}

/** Tamamlanamayan anlaşma açıkça iptal edilir: ayrılan bütçe geri döner, para el değiştirmez, kullanıcının kulübü taraflardan biriyse haber gelir. */
function fail(state: GameState, move: PlannedMove, player: Player | undefined, cause: number): void {
  dropMove(state, move);
  const user = state.user.clubId;
  if (move.to !== user && move.from !== user) return;
  const name = player ? fullName(player) : state.transfers.history.find((t) => t.player === move.player)?.name ?? '';
  addInboxItem(state, move.from === user && move.origin === 0 ? 'inbox.saleFailed' : 'inbox.moveFailed', { player: name, club: state.clubs[move.to]!.name, cause }, player ? { t: 'player', id: player.id } : null);
}

/**
 * Sezon devrinin başında (`comp/season.ts startSeason`, kiralıklar döndükten sonra): katılma günü gelmiş bonservisli geçişler.
 * Biten sözleşmeler, emeklilikler, kadro budama ve yeni sezon bütçeleri bundan sonra gelir; yoksa anlaşılan oyuncu o gün serbest
 * kalabilir, emekli olabilir ya da kulübünce yenilenebilirdi. Dönen: yeni kulübüne geçen oyuncular.
 */
export function runSeasonMoves(state: GameState): ReadonlySet<number> {
  const user = state.user.clubId;
  const done = new Set<number>();
  for (const move of dueMoves(state)) {
    // Tarihli katman işlemleri ve kullanıcının oyuncusuna gelen gerçek takvim teklifi günün olağan sırasını bekler.
    if (move.kind !== 'transfer' || move.act !== undefined || (move.origin === 1 && move.from === user)) continue;
    processMove(state, move);
    const player = findPlayer(state, move.player);
    if (player?.clubId === move.to) done.add(player.id);
  }
  return done;
}

function dueMoves(state: GameState): PlannedMove[] {
  return state.transfers.moves.filter((m) => m.join <= state.today).sort((a, b) => a.join - b.join || a.id - b.id);
}

/** Bugün (ya da daha önce) katılma günü gelen planlı geçişleri işler. Günün maçlarından önce çağrılır. */
export function runPlannedMoves(state: GameState): boolean {
  const today = state.today;
  // Oynama hakkı başlayanların kısıtı kalkar.
  for (const p of state.players) if (p.eligible !== undefined && p.eligible <= today) p.eligible = undefined;
  if (state.transfers.moves.length === 0) return false;
  let news = false;
  for (const move of dueMoves(state)) if (processMove(state, move)) news = true;
  return news;
}

/** Katılma günü gelen tek geçiş. Dönüş: kullanıcıyı ilgilendiren bir şey oldu mu. */
function processMove(state: GameState, move: PlannedMove): boolean {
  const today = state.today;
  const mine = move.to === state.user.clubId || move.from === state.user.clubId;
  const player = findPlayer(state, move.player);
  const to = state.clubs[move.to]!;
  if (!player) {
    fail(state, move, undefined, MOVE_FAIL.gone);
    return mine;
  }
  // Tarihli katman işlemi (kiralık dönüşü, dünyadan ayrılış, serbest kalma): kendi günü gelince işler; sahibi değiştiyse sessizce düşer.
  if (move.act !== undefined) {
    dropMove(state, move);
    return runActMove(state, move, player);
  }
  // Gerçek takvimde kullanıcının oyuncusu: geçiş dayatılmaz, alıcının teklifi olarak gelir; karar kullanıcınındır.
  if (move.origin === 1 && move.from === state.user.clubId) {
    dropMove(state, move);
    if (ownerOf(player) !== move.from || player.loan !== null) return false;
    const fee = move.feeAtJoin ? roundMoney(valueOf(state, player)) : move.deal.fee;
    const offer: Offer = {
      id: state.transfers.nextOfferId++, kind: move.kind, player: player.id, from: to.id, to: move.from, terms: { ...move.deal, fee },
      counter: null, rounds: 0, contract: move.kind === 'loan' ? null : standardTerms(state, player, to, 3), talks: null, rivals: [],
      day: today, status: 'pending',
    };
    state.transfers.offers.push(offer);
    addInboxItem(
      state, move.kind === 'loan' ? 'inbox.loanOfferReceived' : 'inbox.offerReceived',
      move.kind === 'loan' ? { player: fullName(player), club: to.name, share: move.deal.share } : { player: fullName(player), club: to.name, fee },
      { t: 'offer', id: offer.id },
    );
    return true;
  }
  // Anlaşma günündeki sahibi hâlâ sahibi olmalı (kiralıktaysa sahibine döner ve oradan gider); alıcı zaten sahibi olmamalı.
  if (ownerOf(player) !== move.from || player.clubId === to.id || (player.loan !== null && move.kind === 'loan')) {
    fail(state, move, player, MOVE_FAIL.owner);
    return mine;
  }
  if (!hasForeignRoom(state, to, player)) {
    fail(state, move, player, MOVE_FAIL.foreign);
    return mine;
  }
  if (move.kind === 'loan' && (loansIn(state, to) >= T.loansIn || move.from === null)) {
    fail(state, move, player, MOVE_FAIL.loans);
    return mine;
  }
  // Önce listeden çıkar: aşağıdaki işlem yarıda kalsa bile geçiş ikinci kez denenmez.
  dropMove(state, move);
  const deal = move.feeAtJoin ? { ...move.deal, fee: move.from === null ? 0 : roundMoney(valueOf(state, player)) } : move.deal;
  if (move.kind === 'loan') {
    startLoan(state, player, to, deal);
    if (move.until > 0 && player.loan) player.loan.until = move.until;
  } else {
    executeTransfer(state, player, to, deal, move.terms ?? standardTerms(state, player, to, 3));
  }
  if (move.eligible > today) player.eligible = move.eligible;
  // Anlaşma günü saklanan gerekçe, haber bugün çıktığı için şimdi eklenir.
  const why = move.origin === 0 && !mine ? whyFor(state, player.id, to.id) : null;
  if (why) annotateNews(state, player.id, why.buy, why.param, why.sell);
  return mine;
}

/**
 * Tarihli katman işlemi (`PlannedMove.act`). Kullanıcının kulübünü ilgilendiren işlem kurulmaz (`layerMoves.ts`), yine de burada da korunur.
 * - `return`: oyuncu hâlâ planlanan kiralamadaysa ve sahibi `move.to` ise kiralama biter (sahibine döner).
 * - `exit`: oyuncu hâlâ `move.from` kulübünün oyuncusuysa (kiralık değil) bedel satan kulübe yazılır ve oyuncu dünyadan ayrılır.
 * - `release`: oyuncu hâlâ `move.from` kulübünün oyuncusuysa serbest bırakılır (sözleşmesi biter).
 * Dönüş: kullanıcıyı ilgilendiren bir şey oldu mu.
 */
function runActMove(state: GameState, move: PlannedMove, player: Player): boolean {
  const user = state.user.clubId;
  if (move.from === user || move.to === user) return false;
  if (move.act === 'return') {
    if (player.loan === null || player.clubId !== move.from || player.loan.from !== move.to) return false;
    endLoan(state, player);
    return false;
  }
  if (move.from === null || ownerOf(player) !== move.from || player.loan !== null || player.clubId !== move.from) return false;
  if (move.act === 'release') {
    releasePlayer(state, player, 'release');
    return false;
  }
  const fee = move.feeAtJoin ? roundMoney(valueOf(state, player)) : move.deal.fee;
  payClub(state, null, move.from, PAY.abroad, fee, player.id);
  paySellOn(state, player.id, move.from, fee);
  state.transfers.history.push({ day: state.today, player: player.id, name: fullName(player), from: move.from, to: null, fee, kind: 'transfer' });
  detachFromClub(state, player);
  dropClauses(state, player.id, move.from);
  closeOffersFor(state, player.id);
  state.transfers.shortlist = state.transfers.shortlist.filter((id) => id !== player.id);
  removePlayers(state, new Set([player.id]));
  return false;
}

// ---------------------------------------------------------------------------------------------
// Gerçek takvim

/**
 * Gerçek takvim seçeneği: paketteki, başlangıçtan sonraki tarihli gelişleri planlı geçiş olarak kurar. Yalnız iki
 * ucu da bu dünyada olan geçişler kurulur: oyuncu başlangıçta eski kulübünde (ya da serbest) ve yeni kulübü yüklü.
 * Yurt dışından gelen (eski kulübü pakette olmayan) oyuncu başlangıç dünyasında olmadığı için kurulmaz.
 * Kullanıcının kulübü alıcıysa geçiş kurulmaz (kullanıcı kendi transferini kendi yapar); satıcıysa geçiş günü
 * dayatılmaz, alıcının teklifi olarak gelir (`runRealOffers`).
 * Bedeli pakette açıklanmamış geçişin bedeli geçiş günü oyuncunun piyasa değerinden hesaplanır (`feeAtJoin`, tahmin).
 * `skip`: paket kimlikleri; katmanın doğrulanmış tarihli işlemi (`layerMoves.ts`) ya da güncel kadro tablosu olan oyuncu burada kurulmaz
 * (aynı geçiş iki kez işlenmez, güncel kadroya yansımış geçiş kuyruğa girmez).
 */
export function seedRealMoves(state: GameState, skip?: ReadonlySet<string>): number {
  if (!state.meta.realCalendar) return 0;
  const pack: DataPack = packOf(state);
  const asOf = isoDay(state.meta.startDay);
  const keys = packKeys(pack);
  const byKey = new Map<string, Player>();
  for (const p of state.players) if (p.data) byKey.set(p.data.key, p);
  // Rezerv (kadro dışı) oyuncu da gerçek geçişin tarafı olabilir: geçişi kurulacaksa önce kendi kulübünün kadrosuna alınır (`promoteReserve`).
  const reserve = new Map<string, Club>();
  for (const c of state.clubs) for (const p of c.reserve) if (p.data) { byKey.set(p.data.key, p); reserve.set(p.data.key, c); }
  const clubs = new Map<string, Club>();
  for (const c of state.clubs) clubs.set(`${state.nations[c.nation]!.code}|${c.name}`, c);
  const late: { entry: PackSquadPlayer; to: Club }[] = [];
  for (const team of packSquadTeams(pack.nations)) {
    const to = clubs.get(`${team.nation.code}|${team.name}`);
    if (!to) continue;
    for (const entry of team.players) if (entry.move && entry.move.date > asOf) late.push({ entry, to });
  }
  let count = 0;
  for (const { entry, to } of late) {
    const key = keys.get(entry) ?? '';
    if (skip?.has(key)) continue; // katmanın doğrulanmış işlemi ya da güncel kadro tablosu bu oyuncuyu zaten belirliyor: ikinci kez işlenmez
    let player = byKey.get(key);
    if (!player || player.clubId === to.id || to.id === state.user.clubId) continue;
    const held = reserve.get(key);
    if (held) player = promoteReserve(state, held, player);
    const move = entry.move!;
    const [y, m, d] = move.date.split('-').map(Number) as [number, number, number];
    const join = fromYmd(y, m, d);
    const loan = entry.loan !== undefined && entry.loan.owner !== undefined && entry.loan.owner === move.from;
    const fee = entry.deal?.fee;
    const known = fee === undefined ? null : toGameMoney(pack, { cur: entry.deal!.feeCur ?? entry.deal!.cur, src: entry.deal!.src, date: entry.deal!.date }, fee);
    const loanFee = loan && entry.loan!.fee !== undefined ? toGameMoney(pack, { cur: entry.loan!.cur ?? 'EUR', src: entry.loan!.src, date: entry.loan!.date }, entry.loan!.fee) : null;
    const buy = loan && entry.loan!.buy !== undefined ? toGameMoney(pack, { cur: entry.loan!.cur ?? 'EUR', src: entry.loan!.src, date: entry.loan!.date }, entry.loan!.buy) : null;
    const deal: DealTerms = loan
      ? { ...cashDeal(loanFee === null ? 0 : roundMoney(loanFee)), share: entry.loan!.share ?? 100, option: buy === null ? 0 : roundMoney(buy) }
      : cashDeal(known === null ? 0 : roundMoney(known));
    planMove(state, {
      player, to, kind: loan ? 'loan' : 'transfer', join, deal, terms: loan ? null : sourcedTerms(state, entry, player, to), origin: 1,
      feeAtJoin: !loan && known === null && player.clubId !== null, est: !loan && known === null && player.clubId !== null,
      until: loan ? fromYmd(entry.loan!.until, 6, 30) : 0,
    });
    count++;
  }
  return count;
}
