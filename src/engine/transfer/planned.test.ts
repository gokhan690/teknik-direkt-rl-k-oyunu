import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { fromYmd } from '../core/gameDate';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { packKeys, packSquadTeams } from '../datapack/schema';
import { wageBill } from '../finance/finance';
import { L } from '../finance/ledger';
import type { MatchState } from '../match/types';
import { stateProblems } from '../model/integrity';
import type { Club, GameState, Player } from '../model/state';
import { deserializeGame, serializeGame } from '../save/save';
import { advance } from '../sim/advance';
import { createGame } from '../sim/newGame';
import { hashGame } from '../sim/queries';
import { finishUserMatch } from '../sim/userMatch';
import { newGame, resolveStop } from '../testkit';
import { isAvailable, squadOf } from '../world/lookup';
import { standardTerms } from './contract';
import { cashDeal } from './deal';
import { startLoan } from './market';
import { MED_FINDING, medicalReport } from './medical';
import { makeOffer, proposeContract, withdrawOffer } from './offers';
import { isPlanned, nextWindowDay, planMove } from './planned';

const AUG14 = fromYmd(2026, 8, 14);
const AUG15 = fromYmd(2026, 8, 15);

/** Maçta forma giyenleri gün gün toplayarak `day` gününe kadar oynar (kullanıcı maçı hızlı sonuçla geçer). */
function playTo(state: GameState, day: number, seen?: Map<number, { day: number; club: number }[]>): void {
  const onMatch = (ms: MatchState): void => {
    if (!seen) return;
    for (const mp of ms.players) {
      const list = seen.get(mp.id) ?? [];
      list.push({ day: state.today, club: ms.teams[mp.side]!.club });
      seen.set(mp.id, list);
    }
  };
  while (state.today < day) {
    const result = advance(state, { maxDays: 1, onMatch });
    if (result.stop === 'match') finishUserMatch(state);
    else resolveStop(state, result.stop);
  }
}

/** Kadrosu dolu (kadro planı kadar ya da daha kalabalık) bir YZ kulübü, onun bir saha oyuncusu ve başka bir YZ alıcı. */
function scenario(state: GameState): { seller: Club; buyer: Club; player: Player } {
  const user = state.user.clubId;
  const seller = state.clubs.find((c) => c.id !== user && c.squad.length >= BALANCE.world.squadSize)!;
  const buyer = state.clubs.find((c) => c.id !== user && c.id !== seller.id && c.comp === seller.comp && c.nation === seller.nation)!;
  const player = squadOf(state, seller).filter((p) => p.loan === null && p.nation === seller.nation && p.pos[0]! < 15).sort((a, b) => b.ca - a.ca)[6]!;
  return { seller, buyer, player };
}

describe('planlı geçiş (V4 A1)', () => {
  it('kritik: eski kulübü dolu oyuncu 15 Ağustos geçişinde 14 Ağustos eski, 15 Ağustos yeni kulübündedir', () => {
    const state = newGame('planli-gecis');
    const { seller, buyer, player } = scenario(state);
    expect(seller.squad.length).toBeGreaterThanOrEqual(BALANCE.world.squadSize);
    const fee = 1_500_000;
    const move = planMove(state, { player, to: buyer, kind: 'transfer', join: AUG15, deal: cashDeal(fee), terms: standardTerms(state, player, buyer, 3), origin: 1 });
    expect(move).toMatchObject({ agreed: state.today, join: AUG15, eligible: AUG15, from: seller.id, to: buyer.id });
    const seen = new Map<number, { day: number; club: number }[]>();
    playTo(state, AUG14, seen);
    // 14 Ağustos: eski kulübünde; para ve sözleşme henüz işlemedi.
    expect(player.clubId).toBe(seller.id);
    expect(seller.squad).toContain(player.id);
    expect(buyer.squad).not.toContain(player.id);
    expect(isPlanned(state, player.id)).toBe(true);
    const sales = seller.fin.ledger[L.sales]!;
    const purchases = buyer.fin.ledger[L.purchases]!;
    const oldWage = player.contract!.wage;
    const sellerBill = wageBill(state, seller);
    const buyerBill = wageBill(state, buyer);
    const records = state.transfers.history.filter((t) => t.player === player.id).length;
    playTo(state, AUG15, seen);
    // 15 Ağustos: yeni kulübünde; bedel, maaş ve kayıt tam bir kez.
    expect(player.clubId).toBe(buyer.id);
    expect(buyer.squad).toContain(player.id);
    expect(seller.squad).not.toContain(player.id);
    expect(isPlanned(state, player.id)).toBe(false);
    expect(seller.fin.ledger[L.sales]! - sales).toBe(fee);
    expect(buyer.fin.ledger[L.purchases]! - purchases).toBe(fee);
    expect(state.transfers.history.filter((t) => t.player === player.id)).toHaveLength(records + 1);
    expect(wageBill(state, seller)).toBe(sellerBill - oldWage);
    expect(wageBill(state, buyer)).toBe(buyerBill + player.contract!.wage);
    playTo(state, fromYmd(2026, 9, 20), seen);
    // Sonraki günlerde ikinci kez işlemez.
    expect(seller.fin.ledger[L.sales]! - sales).toBeLessThan(fee * 2);
    expect(state.transfers.history.filter((t) => t.player === player.id && t.kind === 'transfer' && t.to === buyer.id)).toHaveLength(1);
    // Hiçbir gün iki takımda oynamaz: 15'inden önce yalnız eski, sonra yalnız yeni kulübünün maçında.
    const apps = seen.get(player.id) ?? [];
    for (const app of apps) expect(app.club, `gün ${app.day}`).toBe(app.day < AUG15 ? seller.id : buyer.id);
    const days = new Map<number, Set<number>>();
    for (const app of apps) days.set(app.day, (days.get(app.day) ?? new Set()).add(app.club));
    for (const clubs of days.values()) expect(clubs.size).toBe(1);
    expect(stateProblems(state)).toEqual([]);
  });

  it('kayıt yükleme geçişi ne kaçırır ne ikinci kez işletir', () => {
    const base = newGame('planli-kayit');
    const { buyer, player } = scenario(base);
    planMove(base, { player, to: buyer, kind: 'transfer', join: AUG15, deal: cashDeal(900_000), terms: null, origin: 1 });
    playTo(base, AUG14);
    // 14 Ağustos'ta kaydet/yükle, sonra ilerle: kayıtsız koşuyla aynı durum.
    const before = deserializeGame(serializeGame(base));
    playTo(base, fromYmd(2026, 8, 20));
    playTo(before, fromYmd(2026, 8, 20));
    expect(hashGame(before)).toBe(hashGame(base));
    expect(before.players.find((p) => p.id === player.id)!.clubId).toBe(buyer.id);
    // Geçişten hemen sonra kaydet/yükle: plan listede yok, ikinci kez işlemez.
    const state = newGame('planli-kayit');
    const again = scenario(state);
    planMove(state, { player: again.player, to: again.buyer, kind: 'transfer', join: AUG15, deal: cashDeal(900_000), terms: null, origin: 1 });
    playTo(state, AUG15);
    const after = deserializeGame(serializeGame(state));
    expect(after.transfers.moves).toHaveLength(0);
    const paid = after.clubs[again.buyer.id]!.fin.ledger[L.purchases]!;
    playTo(after, fromYmd(2026, 8, 25));
    expect(after.players.find((p) => p.id === again.player.id)!.clubId).toBe(again.buyer.id);
    expect(after.transfers.history.filter((t) => t.player === again.player.id && t.kind === 'transfer')).toHaveLength(1);
    expect(after.clubs[again.buyer.id]!.fin.ledger[L.purchases]!).toBeGreaterThanOrEqual(paid);
  });

  it('oynama hakkı katılmadan sonra başlayabilir: oyuncu kadrodadır ama maça çıkamaz', () => {
    const state = newGame('planli-hak');
    const { buyer, player } = scenario(state);
    const eligible = fromYmd(2026, 9, 5);
    planMove(state, { player, to: buyer, kind: 'transfer', join: AUG15, eligible, deal: cashDeal(500_000), terms: null, origin: 0 });
    const seen = new Map<number, { day: number; club: number }[]>();
    playTo(state, AUG15, seen);
    expect(player.clubId).toBe(buyer.id);
    expect(player.eligible).toBe(eligible);
    expect(isAvailable(player, state.today)).toBe(false);
    playTo(state, eligible, seen);
    expect(player.eligible).toBeUndefined();
    expect(isAvailable(player, state.today) || player.injury !== null || player.susp[0]! > 0 || player.away > state.today).toBe(true);
    for (const app of seen.get(player.id) ?? []) if (app.club === buyer.id) expect(app.day).toBeGreaterThanOrEqual(eligible);
  });

  it('kiralıktaki oyuncunun planlı satışı: kiralık bir kez biter, oyuncu sahibinden yeni kulübüne geçer', () => {
    const state = newGame('planli-kiralik');
    const { seller, buyer, player } = scenario(state);
    const borrower = state.clubs.find((c) => c.id !== state.user.clubId && c.id !== seller.id && c.id !== buyer.id && c.nation === seller.nation)!;
    startLoan(state, player, borrower, { ...cashDeal(0), share: 100 });
    expect(seller.loanedOut).toContain(player.id);
    planMove(state, { player, to: buyer, kind: 'transfer', join: AUG15, deal: cashDeal(700_000), terms: null, origin: 1 });
    const sales = seller.fin.ledger[L.sales]!;
    playTo(state, AUG15);
    expect(player.clubId).toBe(buyer.id);
    expect(player.loan).toBeNull();
    expect(seller.loanedOut).not.toContain(player.id);
    expect(borrower.squad).not.toContain(player.id);
    expect(seller.fin.ledger[L.sales]! - sales).toBe(700_000);
    // Sezon sonuna kadar: kiralık dönüşü yeniden işlemez (oyuncu yeni kulübünde kalır ya da oradan olağan yolla ayrılır).
    playTo(state, fromYmd(2026, 9, 10));
    expect(state.transfers.history.filter((t) => t.player === player.id && t.kind === 'loanEnd')).toHaveLength(0);
    expect(stateProblems(state)).toEqual([]);
  });

  it('koşulu tutmayan geçiş düşer: oyuncu o güne kadar başka kulübe gittiyse para el değiştirmez', () => {
    const state = newGame('planli-dusen');
    const { seller, buyer, player } = scenario(state);
    planMove(state, { player, to: buyer, kind: 'transfer', join: AUG15, deal: cashDeal(800_000), terms: null, origin: 1 });
    // Oyuncu araya giren bir işlemle sahibinden ayrılır (test: doğrudan serbest bırakılır).
    seller.squad = seller.squad.filter((id) => id !== player.id);
    for (const slot of seller.tactic.slots) if (slot.player === player.id) slot.player = null;
    seller.tactic.bench = seller.tactic.bench.filter((id) => id !== player.id);
    player.clubId = null;
    player.contract = null;
    const purchases = buyer.fin.ledger[L.purchases]!;
    playTo(state, AUG15);
    expect(state.transfers.moves).toHaveLength(0);
    expect(player.clubId).not.toBe(buyer.id);
    expect(buyer.fin.ledger[L.purchases]!).toBe(purchases);
  });

  it('oyun içi: dönem kapalıyken anlaşılan transfer bir sonraki dönemin ilk günü gerçekleşir; bütçe bir kez düşer', () => {
    const state = newGame('planli-kullanici', 3);
    playTo(state, fromYmd(2026, 10, 5));
    expect(state.transfers.window).toBe(0);
    const club = state.clubs[state.user.clubId]!;
    club.fin.transferBudget = 40_000_000;
    club.fin.balance = Math.max(club.fin.balance, 60_000_000);
    club.fin.wageBudget *= 2;
    const target = state.players
      .filter((p) => p.clubId !== null && p.clubId !== club.id && p.loan === null && p.pre === null && p.nation === club.nation && p.value > 200_000 && p.value < 2_000_000 && p.injury === null && medicalReport(state, p).finding === MED_FINDING.clean)
      // Sağlık bulgusu olan oyuncunun imzası kullanıcının kararını bekler (gerçek kural); bu sınav temiz sağlıklı hedefle yapılır.
      .sort((a, b) => a.id - b.id)[0]!;
    const sellerId = target.clubId!;
    const offer = makeOffer(state, target.id, { terms: { fee: target.value * 4 } });
    playTo(state, state.today + 1);
    expect(offer.status).toBe('agreed');
    const budget = club.fin.transferBudget;
    let answer = proposeContract(state, offer.id, { ...standardTerms(state, target, club, 3), wage: Math.round(target.contract!.wage * 3) });
    for (let i = 0; i < 4 && !answer.accepted && answer.ask; i++) answer = proposeContract(state, offer.id, answer.ask);
    expect(answer.accepted).toBe(true);
    // Anlaşıldı ama oyuncu yerinde: plan kuruldu, bedel bütçeden ayrıldı.
    const join = nextWindowDay(state);
    expect(join).toBe(fromYmd(2027, 1, 1));
    expect(target.clubId).toBe(sellerId);
    const move = state.transfers.moves.find((m) => m.player === target.id)!;
    expect(move).toMatchObject({ origin: 0, join, eligible: join, from: sellerId, to: club.id, reserved: offer.terms.fee });
    expect(club.fin.transferBudget).toBe(budget - offer.terms.fee);
    const purchases = club.fin.ledger[L.purchases]!;
    playTo(state, join);
    expect(target.clubId).toBe(club.id);
    expect(club.fin.ledger[L.purchases]! - purchases).toBe(offer.terms.fee);
    expect(state.transfers.moves.some((m) => m.player === target.id)).toBe(false);
    expect(stateProblems(state)).toEqual([]);
  });

  it('anlaşma alıcıyı da bağlar: imzalanan alım geri çekilemez, bedeli ayrılmış kalır', () => {
    const state = newGame('planli-vazgec', 3);
    const club = state.clubs[state.user.clubId]!;
    club.fin.transferBudget = 5_000_000;
    const player = state.players.find((p) => p.clubId !== null && p.clubId !== club.id && p.loan === null && p.nation === club.nation)!;
    const offer = makeOffer(state, player.id, 1_000_000);
    const move = planMove(state, { player, to: club, kind: 'transfer', join: AUG15, deal: offer.terms, terms: null, origin: 0, reserve: true });
    offer.status = 'done';
    expect(club.fin.transferBudget).toBe(4_000_000);
    expect(() => withdrawOffer(state, offer.id)).toThrow();
    expect(() => makeOffer(state, player.id, 1)).toThrow();
    expect(state.transfers.moves).toEqual([move]);
    expect(club.fin.transferBudget).toBe(4_000_000);
  });
});

describe('gerçek takvim seçeneği (V4 A1)', () => {
  const late = packSquadTeams(DEFAULT_PACK.nations).flatMap((team) => team.players.filter((p) => p.move && p.move.date > '2026-07-01').map((p) => ({ team, p })));
  const keys = packKeys(DEFAULT_PACK);

  it('kapalıyken (varsayılan) başlangıçtan sonraki gerçek geçişler kariyere dayatılmaz', () => {
    const state = newGame('takvim-kapali');
    expect(state.meta.realCalendar).toBe(false);
    expect(state.transfers.moves).toHaveLength(0);
  });

  it('kaynağın yayım tarihi yürürlük tarihi değildir: sonradan okunan kaynak geçmiş bir gerçeği belgeler, sonraki gerçek karar dayatılmaz', () => {
    const state = newGame('takvim-kaynak');
    const start = '2026-07-01';
    const byKey = new Map(state.players.filter((p) => p.data).map((p) => [p.data!.key, p]));
    const teams = packSquadTeams(DEFAULT_PACK.nations).filter((t) => !t.light && t.nation === DEFAULT_PACK.nations[0]);
    // (1) Kaynak başlangıçtan sonra okundu (ör. Aralık'ta okunan kadro listesi) ama oyuncunun kulübe gelişi
    // başlangıçtan önce: geçmiş bir gerçeği belgeler; oyuncu başlangıçta o kulüptedir ve alan kaynaklı görünür.
    let documented = 0;
    for (const team of teams) {
      for (const entry of team.players) {
        const fact = entry.facts?.club;
        if (!fact || fact.date === undefined || fact.date <= start || entry.move || (entry.since ?? '') > start || entry.loan) continue;
        const player = byKey.get(keys.get(entry)!);
        if (!player || player.clubId === null) continue;
        if (state.clubs[player.clubId]!.name !== team.name) continue;
        expect(player.data!.facts.some((f) => f.field === 'club')).toBe(true);
        documented++;
      }
    }
    expect(documented).toBeGreaterThan(100);
    // (2) Başlangıçtan sonraki gerçek geçiş (yürürlük tarihi sonra): oyuncu başlangıçta yeni kulübünde değildir ve
    // gerçek takvim kapalıyken oyun onu oraya kendiliğinden taşımaz. Kariyer kendi kararlarıyla ilerler.
    const arrivals = late.filter(({ team }) => !team.light && team.nation === DEFAULT_PACK.nations[0]).map(({ team, p }) => ({ team: team.name, player: byKey.get(keys.get(p)!) })).filter((x) => x.player !== undefined);
    expect(arrivals.length).toBeGreaterThan(5);
    for (const a of arrivals) expect(a.player!.clubId === null || state.clubs[a.player!.clubId]!.name !== a.team, a.team).toBe(true);
    playTo(state, fromYmd(2026, 7, 20));
    expect(state.transfers.moves.filter((m) => m.origin === 1)).toHaveLength(0);
    expect(state.transfers.history.every((t) => t.day > state.meta.startDay || t.kind !== 'transfer')).toBe(true);
  });

  it('açıkken geçişler kendi gününde gerçekleşir; kullanıcının kulübüne dayatılmaz', () => {
    const state = createGame({ seed: 'takvim-acik', managerName: 'Test Menajer', clubId: 0, realCalendar: true });
    const user = state.user.clubId;
    const moves = [...state.transfers.moves];
    expect(moves.length).toBeGreaterThan(0);
    for (const m of moves) {
      expect(m.origin).toBe(1);
      expect(m.to).not.toBe(user);
      expect(m.join).toBeGreaterThan(state.meta.startDay);
    }
    // Her planın oyuncusu pakette o kulübe sonradan gelen bir kayıttır ve başlangıçta orada değildir.
    const byKey = new Map(late.map(({ team, p }) => [keys.get(p)!, team.name]));
    for (const m of moves) {
      const player = state.players.find((p) => p.id === m.player)!;
      expect(byKey.get(player.data!.key)).toBe(state.clubs[m.to]!.name);
      expect(player.clubId).not.toBe(m.to);
    }
    const first = moves.reduce((a, b) => (a.join <= b.join ? a : b));
    const who = state.players.find((p) => p.id === first.player)!;
    playTo(state, first.join - 1);
    expect(who.clubId).not.toBe(first.to);
    playTo(state, first.join);
    // Koşulu tutan geçiş gerçekleşti; tutmayan (yabancı sınırı, satıcı kullanıcı) düştü ya da teklife döndü.
    const offered = state.transfers.offers.some((o) => o.player === who.id && o.from === first.to);
    expect(who.clubId === first.to || offered || !state.transfers.moves.some((m) => m.id === first.id)).toBe(true);
    playTo(state, fromYmd(2026, 9, 5));
    const arrived = moves.filter((m) => state.players.find((p) => p.id === m.player)?.clubId === m.to).length;
    expect(arrived).toBeGreaterThan(moves.length / 2);
    expect(state.transfers.moves.filter((m) => m.join <= state.today)).toHaveLength(0);
    expect(stateProblems(state)).toEqual([]);
  });
});
