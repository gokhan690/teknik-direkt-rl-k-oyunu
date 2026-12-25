/** Transfer bütçesini maaş bütçesine kaydırma: oran, sınırlar, kötüye kullanım, sezon sonu değerlendirmesi, YZ'nin aynı kuralı. */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { BUDGET, budgetResult } from '../career/board';
import { fromYmd } from '../core/gameDate';
import type { EngineError } from '../model/errors';
import { stateProblems } from '../model/integrity';
import type { GameState, Player } from '../model/state';
import { deserializeGame, serializeGame } from '../save/save';
import { runQuery } from '../sim/queries';
import { newDebtFreeGame as newGame, play } from '../testkit';
import { userWageRoom } from '../transfer/acquisition';
import { cashDeal } from '../transfer/deal';
import { signingEstimate } from '../transfer/contract';
import { MED_FINDING, medicalReport } from '../transfer/medical';
import { MED_CHOICE, makeOffer, medicalDecision, proposeContract, releaseOwnPlayer } from '../transfer/offers';
import { planMove } from '../transfer/planned';
import { aiShiftBudget, plannedWages, SHIFT_WEEKS, shiftLimits } from './budgetShift';
import { shiftBudget } from './commands';
import { setBudgets, wageBill } from './finance';

function reason(run: () => void): string {
  try {
    run();
  } catch (error) {
    return String((error as EngineError).params?.reason);
  }
  return '';
}

/** Kullanıcının kulübünde boş maaş payı `room`, transfer bütçesi `budget`. */
function scene(room: number, budget: number, seed = 'kaydir', clubId = 20): GameState {
  const g = newGame(seed, clubId);
  const club = g.clubs[clubId]!;
  club.fin.wageBudget = wageBill(g, club) + room;
  club.fin.transferBudget = budget;
  club.board.wageGoal = club.fin.wageBudget;
  return g;
}

/** Yerli, sağlam serbest oyuncu: yükü `room`dan büyük olanların en ucuzu. */
function freeAgent(g: GameState, room: number): Player {
  const club = g.clubs[g.user.clubId]!;
  const list = g.players
    .filter((p) => p.clubId === null && p.nation === club.nation && p.injury === null && p.ca < 90)
    .map((p) => ({ p, load: signingEstimate(g, p, club).terms.wage }))
    .filter((x) => x.load > room)
    .sort((a, b) => a.load - b.load || a.p.id - b.p.id);
  return list[0]!.p;
}

describe('bütçe kaydırma: oran ve sınırlar', () => {
  it('52 € transfer bütçesi = haftada 1 € maaş; kasa ve toplam bütçe değişmez, artan kuruş transfer bütçesinde kalır', () => {
    const g = scene(1_600, 3_330_000);
    const fin = g.clubs[20]!.fin;
    const before = { balance: fin.balance, wage: fin.wageBudget, plan: fin.transferBudget + SHIFT_WEEKS * fin.wageBudget };
    shiftBudget(g, 520_030);
    expect(fin.wageBudget).toBe(before.wage + 10_000);
    expect(fin.transferBudget).toBe(3_330_000 - 520_000);
    expect(fin.wageShift).toBe(10_000);
    expect(fin.balance).toBe(before.balance);
    expect(fin.transferBudget + SHIFT_WEEKS * fin.wageBudget).toBe(before.plan);
    const view = runQuery(g, 'finance').shift;
    expect(view).toEqual({ weeks: 52, moved: 10_000, covered: 0, toWage: 2_810_000 - (2_810_000 % 52), toTransfer: 520_000, frozen: false });
    // Geri alma tam karşılığını döndürür.
    shiftBudget(g, 520_000, true);
    expect([fin.wageBudget, fin.transferBudget, fin.wageShift]).toEqual([before.wage, 3_330_000, 0]);
    expect(stateProblems(g, 5)).toEqual([]);
  });

  it('bütçeden fazlası, bir haftalık 1 € etmeyen tutar ve kaydırılmamış payın geri alınması reddedilir', () => {
    const g = scene(50_000, 100_000);
    expect(reason(() => shiftBudget(g, 100_000 + SHIFT_WEEKS))).toBe('budget');
    expect(reason(() => shiftBudget(g, SHIFT_WEEKS - 1))).toBe('amount');
    expect(reason(() => shiftBudget(g, -5))).toBe('amount');
    expect(reason(() => shiftBudget(g, Number.NaN))).toBe('amount');
    // Sezon başında tanınan boş maaş payı transfer bütçesine çevrilemez: yalnız kaydırılan pay geri döner.
    expect(shiftLimits(g, g.clubs[20]!)).toEqual({ frozen: false, toWage: 1923, toTransfer: 0 });
    expect(reason(() => shiftBudget(g, 52_000, true))).toBe('shiftUsed');
  });

  it('mali baskıda ve krizde bütçeler dondurulmuştur', () => {
    for (const stress of [1, 2]) {
      const g = scene(0, 1_000_000);
      g.clubs[20]!.fin.stress = stress;
      expect(reason(() => shiftBudget(g, 520_000))).toBe('budgetFrozen');
      expect(runQuery(g, 'finance').shift).toMatchObject({ frozen: true, toWage: 0, toTransfer: 0 });
    }
  });
});

describe('bütçe kaydırma: kullanımı ve kötüye kullanımı', () => {
  it('maaş payına sığmayan serbest oyuncu kaydırmayla imzalanır; kullanılan pay geri alınamaz, maaş bütçesi delinemez', () => {
    const g = scene(1_600, 3_330_000);
    const club = g.clubs[20]!;
    const player = freeAgent(g, 1_800);
    const offer = makeOffer(g, player.id, 0);
    expect(offer.status).toBe('agreed');
    // Açılış talebinin biraz üstü: ret nedeni oyuncunun isteği değil, bütçe olsun.
    const est = signingEstimate(g, player, club);
    const terms = { ...est.terms, wage: Math.round(est.high * 1.3) };
    expect(proposeContract(g, offer.id, terms)).toMatchObject({ accepted: false, reason: 'wageBudget' });
    const need = Math.ceil(terms.wage * 1.6);
    shiftBudget(g, need * SHIFT_WEEKS);
    const answer = proposeContract(g, offer.id, terms);
    expect(answer.accepted, answer.reason).toBe(true);
    expect(player.clubId).toBe(club.id);
    const load = wageBill(g, club);
    expect(load).toBeLessThanOrEqual(club.fin.wageBudget);

    // Kaydır → imzala → geri kaydır: yalnız boş kalan pay döner, kullanılan pay dönmez.
    const idle = club.fin.wageBudget - load;
    const { toTransfer } = shiftLimits(g, club);
    expect(toTransfer).toBe(Math.min(need, idle));
    expect(toTransfer).toBeLessThan(need);
    expect(reason(() => shiftBudget(g, need * SHIFT_WEEKS, true))).toBe('shiftUsed');
    expect(reason(() => shiftBudget(g, (toTransfer + 1) * SHIFT_WEEKS, true))).toBe('shiftUsed');
    shiftBudget(g, toTransfer * SHIFT_WEEKS, true);
    expect(wageBill(g, club)).toBeLessThanOrEqual(club.fin.wageBudget);
    expect(club.fin.transferBudget + SHIFT_WEEKS * club.fin.wageShift).toBe(3_330_000);
    // Yönetimin sezon sonu ölçüsü kaydırılan payı içerir: bütçe korunmuş sayılır, kaydırma olmasaydı aşılmış olurdu.
    club.fin.ledger = club.fin.ledger.map((v, i) => (i === 0 ? 1e9 : v));
    expect(budgetResult(g, club)).toMatchObject({ status: BUDGET.kept });
    expect(club.board.wageGoal + club.fin.wageShift).toBe(wageBill(g, club));
    expect(runQuery(g, 'career').board.wages).toEqual({ goal: wageBill(g, club), bill: wageBill(g, club) });
    const shifted = club.fin.wageShift;
    club.fin.wageShift = 0;
    expect(budgetResult(g, club)).toMatchObject({ status: BUDGET.over });
    club.fin.wageShift = shifted;
    expect(stateProblems(g, 5)).toEqual([]);
    expect(deserializeGame(serializeGame(g)).clubs[20]!.fin).toEqual(club.fin);
  });

  it('sağlık raporu bekleyen anlaşmanın maaşı ayrılmıştır: geri alıp imzalamak maaş bütçesini delemez', () => {
    const g = scene(100, 3_330_000);
    const club = g.clubs[20]!;
    const room = () => club.fin.wageBudget - wageBill(g, club);
    // Şartlarda anlaşılınca raporu bulgulu çıkan yerli serbest oyuncu (kimliği kurala göre bulunur).
    const player = g.players.find((p) => p.clubId === null && p.nation === club.nation && p.injury === null && p.ca < 100 &&
      medicalReport(g, p).finding > MED_FINDING.clean && signingEstimate(g, p, club).terms.wage > 1_000)!;
    const offer = makeOffer(g, player.id, 0);
    const est = signingEstimate(g, player, club);
    const terms = { ...est.terms, wage: Math.round(est.high * 1.3) };
    const need = Math.ceil(terms.wage * 1.6);
    shiftBudget(g, need * SHIFT_WEEKS);
    expect(proposeContract(g, offer.id, terms)).toMatchObject({ accepted: false, reason: 'medical' });
    // Oyuncu henüz gelmedi ama payı ayrıldı: yalnız kalan boş pay geri alınır.
    const { toTransfer } = shiftLimits(g, club);
    expect(toTransfer).toBeLessThan(need);
    expect(reason(() => shiftBudget(g, need * SHIFT_WEEKS, true))).toBe('shiftUsed');
    if (toTransfer > 0) shiftBudget(g, toTransfer * SHIFT_WEEKS, true);
    // Vazgeçilen anlaşma payı serbest bırakır.
    const copy = deserializeGame(serializeGame(g));
    medicalDecision(copy, offer.id, MED_CHOICE.withdraw);
    expect(shiftLimits(copy, copy.clubs[20]!).toTransfer).toBe(copy.clubs[20]!.fin.wageShift);
    // Pay başka yoldan dolmuşsa imza geri çevrilir; karar açık kalır, oyuncu gelmez.
    const full = deserializeGame(serializeGame(g));
    full.clubs[20]!.fin.wageBudget = wageBill(full, full.clubs[20]!) + 100;
    expect(reason(() => medicalDecision(full, offer.id, MED_CHOICE.sign))).toBe('wageBudget');
    expect(full.transfers.offers.find((o) => o.id === offer.id)).toMatchObject({ status: 'agreed', med: expect.any(Array) });
    expect(full.players.find((p) => p.id === player.id)!.clubId).toBeNull();
    // Pay yerindeyken imza atılır ve bütçe aşılmaz.
    expect(medicalDecision(g, offer.id, MED_CHOICE.sign)).toBe('signed');
    expect(player.clubId).toBe(club.id);
    expect(room()).toBeGreaterThanOrEqual(0);
    expect(stateProblems(g, 5)).toEqual([]);
  });

  it('var olan bütçe aşımını kaydırmayla kapatmak yönetimin sezon sonu notunu değiştirmez; yeni imzanın kullandığı pay sayılır', () => {
    const g = scene(0, 5_200_000);
    const club = g.clubs[20]!;
    const goal = wageBill(g, club) - 1_000;
    club.fin.wageBudget = goal;
    club.board.wageGoal = goal;
    club.fin.balance = 1e9;
    club.fin.ledger = club.fin.ledger.map((v, i) => (i === 0 ? 1e9 : v));
    const plain = budgetResult(g, club);
    expect(plain).toMatchObject({ status: BUDGET.over, delta: BALANCE.board.budgetOver });
    // Aşım kadar, sonra iki katı kaydırma, sonra fazlasını geri alma: imza yoksa sonuç kaydırmasız hâlle hep aynıdır.
    for (const [amount, back, covered] of [[1_000, false, 1_000], [1_000, false, 1_000], [1_000, true, 1_000]] as const) {
      shiftBudget(g, amount * SHIFT_WEEKS, back);
      expect(budgetResult(g, club)).toEqual(plain);
      expect(runQuery(g, 'career').board.wages!.goal).toBe(goal);
      expect(club.fin.shiftCovered).toBe(covered);
    }
    // Aşım yokken kaydırılan ve yeni maaşın kullandığı pay ölçüye girer (yalnız kullanılan kadarı).
    const mate = g.players.find((p) => p.clubId === 20 && p.contract!.wage > 1_000 && p.loan === null)!;
    mate.contract!.wage -= 1_000;
    shiftBudget(g, 1_000 * SHIFT_WEEKS, true);
    expect([club.fin.wageShift, club.fin.shiftCovered, wageBill(g, club)]).toEqual([0, 0, goal]);
    shiftBudget(g, 2_000 * SHIFT_WEEKS);
    expect([club.fin.wageShift, club.fin.shiftCovered]).toEqual([2_000, 0]);
    mate.contract!.wage += 800;
    expect(runQuery(g, 'career').board.wages).toEqual({ goal: goal + 800, bill: goal + 800 });
    expect(budgetResult(g, club)).toEqual({ status: BUDGET.kept, pct: 100, delta: BALANCE.board.budgetKept });
    expect(deserializeGame(serializeGame(g)).clubs[20]!.fin).toEqual(club.fin);
    expect(stateProblems(g, 5)).toEqual([]);
  });

  it('pay oyuncu ayrılınca yeniden boşalırsa geri alınabilir ama kaydırılandan fazlası alınamaz', () => {
    const g = scene(0, 1_040_000);
    const club = g.clubs[20]!;
    shiftBudget(g, 520_000);
    const player = g.players.find((p) => p.clubId === 20 && p.contract!.wage > 0 && p.loan === null)!;
    club.fin.balance = 1e9;
    const wage = player.contract!.wage;
    releaseOwnPlayer(g, player.id);
    expect(club.fin.wageBudget - wageBill(g, club)).toBe(10_000 + wage);
    expect(shiftLimits(g, club).toTransfer).toBe(10_000);
  });

  it('bu sezon katılacak planlı alımın maaşı ayrılmıştır; gelecek sezonunki bugünkü payı tutmaz', () => {
    const g = scene(0, 1_040_000);
    const club = g.clubs[20]!;
    shiftBudget(g, 1_040_000);
    const player = g.players.find((p) => p.clubId === 21 && p.loan === null && p.contract)!;
    const terms = signingEstimate(g, player, club).terms;
    const join = fromYmd(g.season + 1, 1, 1);
    planMove(g, { player, to: club, kind: 'transfer', join, deal: cashDeal(0), terms, origin: 0 });
    const planned = plannedWages(g, club);
    expect(planned).toBeGreaterThanOrEqual(terms.wage);
    expect(shiftLimits(g, club).toTransfer).toBe(Math.max(0, 20_000 - planned));
    // Anlaşılmış alımın ücreti yeni sözleşmeler için kalan paydan da anlaşma günü düşülür (`contractCost.ts promisedWages`): aynı pay iki kez verilmez.
    expect(userWageRoom(g, player)).toBe(20_000 - planned);
    g.transfers.moves[0]!.join = fromYmd(g.season + 1, 7, 1);
    // Gelecek sezon katılacak oyuncunun ücreti yeni bütçeden ödenir: kaydırılan pay geri alınabilir, ama yeni sözleşme payı yine tutulur.
    expect(shiftLimits(g, club).toTransfer).toBe(20_000);
    expect(userWageRoom(g, player)).toBe(20_000 - planned);
  });

  it('sezon devrinde bütçeler yeniden kurulur, kaydırma kapanır', () => {
    const g = scene(0, 520_000);
    const club = g.clubs[20]!;
    shiftBudget(g, 520_000);
    const plain = scene(0, 520_000);
    setBudgets(g, club);
    setBudgets(plain, plain.clubs[20]!);
    expect(club.fin.wageShift).toBe(0);
    expect(club.fin.wageBudget).toBe(plain.clubs[20]!.fin.wageBudget);
    expect(club.fin.transferBudget).toBe(plain.clubs[20]!.fin.transferBudget);
  });
});

describe('YZ kulüpleri aynı kuralı kullanır', () => {
  it('payı tükenen sağlam kulüp sezonda bir kez, harcanabilir bütçesinin payı kadar kaydırır; bolluğu, baskısı ya da parası olmayan kaydırmaz', () => {
    const F = BALANCE.finance;
    const g = newGame('kaydir-yz', 0);
    const club = g.clubs[5]!;
    club.fin.wageBudget = wageBill(g, club);
    club.fin.transferBudget = 2_080_000;
    club.fin.balance = 1e8;
    const clone = (edit: (c: typeof club) => void) => {
      const copy = deserializeGame(serializeGame(g));
      edit(copy.clubs[5]!);
      return aiShiftBudget(copy, copy.clubs[5]!);
    };
    expect(clone((c) => (c.fin.stress = 1))).toBe(0);
    expect(clone((c) => (c.fin.balance = -1))).toBe(0);
    expect(clone((c) => (c.fin.wageBudget = Math.round(c.fin.wageBudget * 1.2)))).toBe(0);
    const weekly = aiShiftBudget(g, club);
    expect(weekly).toBe(Math.floor((2_080_000 * F.aiShiftShare) / SHIFT_WEEKS));
    expect([club.fin.wageShift, club.fin.transferBudget]).toEqual([weekly, 2_080_000 - weekly * SHIFT_WEEKS]);
    expect(aiShiftBudget(g, club)).toBe(0);
    // Kullanıcının kulübünde kararı kullanıcı verir.
    g.clubs[0]!.fin.wageBudget = wageBill(g, g.clubs[0]!);
    expect(aiShiftBudget(g, g.clubs[0]!)).toBe(0);
  });

  it('bir sezonda kaydıran YZ kulübü görülür, durum tutarlı kalır, devirde kaydırma sıfırlanır', () => {
    const g = newGame('kaydir-sezon', 0);
    // Devirde yeni bütçelerle birlikte geçen sezonun kaydırmaları kapanır (aynı gün yeni bütçesiyle ilk kez kaydıran başka kulüp olabilir).
    play(g, fromYmd(g.season + 1, 6, 30) - g.today);
    const shifted = g.clubs.filter((c) => c.fin.wageShift > 0);
    expect(shifted.length).toBeGreaterThan(0);
    const season = g.season;
    while (g.season === season) play(g, 1);
    expect(shifted.filter((c) => c.fin.wageShift > 0).map((c) => c.name)).toEqual([]);
    // Yeni sezonun yaz dönemi: transfer günlerinde payı tükenen kulüp kaydırır.
    play(g, 75);
    const moved = g.clubs.filter((c) => c.fin.wageShift > 0);
    expect(moved.length).toBeGreaterThan(0);
    expect(moved.some((c) => c.id === g.user.clubId)).toBe(false);
    expect(stateProblems(g, 5)).toEqual([]);
  }, 60_000);
});
