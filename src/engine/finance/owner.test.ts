import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { ageOn } from '../core/gameDate';
import type { Club, GameState, Player } from '../model/state';
import { groupOf } from '../player/groups';
import { newDebtFreeGame as newGame, play, playUntilSeason } from '../testkit';
import { aiSaleNeed, candidateScore, sellerKeeps } from '../transfer/ai';
import { startSeason } from '../comp/season';
import { cashDeal } from '../transfer/deal';
import { clubKnowledge } from '../transfer/insight';
import { askingPrice, executeTransfer } from '../transfer/market';
import { POLICY } from '../transfer/policy';
import { aiTerms } from '../transfer/rivals';
import { replacementReadiness } from '../transfer/readiness';
import { financeView } from '../views/money';
import { squadOf } from '../world/lookup';
import { expectedIncome, planIncome, relegationClause, rolloverFinance, setBudgets, wageBill } from './finance';
import { upkeep } from './facilities';
import { L, spend } from './ledger';
import { earnEuro, OWNER_REASON, ownerKind, sellNeeded } from './owner';

const F = BALANCE.finance;
const PO = BALANCE.transfer.policy;

function clone(g: GameState): GameState {
  return JSON.parse(JSON.stringify(g)) as GameState;
}


describe('kulüp sahibi: tutum', () => {
  it('sahip tipi tohumdan belirlenimci türer; üç tip de dünyada bulunur ve kulübe yazılır', () => {
    const g = newGame('sahip-tipi');
    const kinds = [0, 0, 0];
    for (const c of g.clubs) {
      expect(c.fin.owner).toBe(ownerKind(g.meta.seed, c.nation, c.id));
      kinds[c.fin.owner]!++;
    }
    expect(kinds.every((k) => k > 0)).toBe(true);
    expect(newGame('sahip-tipi').clubs.map((c) => c.fin.owner)).toEqual(g.clubs.map((c) => c.fin.owner));
  });
});

describe('A6: başarılı satış yapan kulüp kazancı ertesi sezon hisseder', () => {
  it('kullanıcı oyuncusunu satar: sahip satış kazancını çekmez, ertesi sezonun transfer bütçesi büyür', () => {
    const g = newGame('satis-kazanci', 0);
    const club = g.clubs[0]!;
    // Kadronun en zayıf oyuncusu: satış takımın sonuçlarını (ve kullanıcının işini) etkilemez.
    const star = squadOf(g, club).filter((p) => p.loan === null && p.pre === null).sort((a, b) => a.ca - b.ca || a.id - b.id)[0]!;
    // Kasayı sahibin tavanının üstüne taşıyacak büyüklükte bir satış (bütün akış motorun kendi işlemleriyle).
    const buyer = g.clubs.filter((c) => c.id !== club.id).sort((a, b) => b.rep - a.rep || a.id - b.id)[0]!;
    const fee = Math.round(expectedIncome(g, club) * 1.2);
    executeTransfer(g, star, buyer, cashDeal(fee), aiTerms(g, buyer, star, 3));
    const sales = club.fin.ledger[L.sales]!;
    expect(sales).toBeGreaterThanOrEqual(fee);
    // Kullanıcının kovulması senaryoyu keser; bu test sahibin kararını ölçer, yönetim güveni sabit tutulur.
    for (const target = g.season + 1; g.season < target; ) {
      club.board.confidence = 100;
      play(g, 7);
    }
    const note = club.fin.ownerNote!;
    expect(note.season).toBe(g.season);
    expect(note.reasons).toContain(OWNER_REASON.salesKept);
    // Satışın net kazancı (eskiden tavanın üstündeki her şey çekilirdi) kasada kaldı.
    expect(note.kept).toBe(Math.round(Math.min(note.before - note.cap, Math.max(0, note.sales - note.purchases))));
    expect(note.kept).toBeGreaterThan(0);
    expect(note.take).toBe(Math.round((note.before - note.cap - note.kept) * F.ownerTake[club.fin.owner]!));
    expect(club.fin.reinvest).toBe(note.kept);
    // Bütçe: eski tavan (beklenen gelirin payı) artı korunan kazancın payı.
    const e = expectedIncome(g, club);
    const cut = (club.fin.warned ? F.wageRulePenalty : 1) * F.stressBudget[club.fin.stress]!;
    expect(club.fin.transferBudget).toBeGreaterThan(Math.round(e * F.transferBudgetIncome * cut));
    // Kullanıcı kararın gerekçesini finans ekranında ve gelen kutusunda görür.
    expect(g.user.clubId).toBe(club.id);
    const view = financeView(g);
    expect(view.ownerNote).toMatchObject({ kept: note.kept, take: note.take });
    expect(view.reinvest).toBe(note.kept);
    expect(g.inbox.some((m) => m.key === (note.take > 0 ? 'inbox.ownerTook' : 'inbox.ownerKept'))).toBe(true);
  });
});

describe('A6: kötü yönetilen kulüp', () => {
  let cached: GameState | null = null;
  let crisisId = -1;
  /** Sezonu kasası derin eksiyle kapatan temkinli sahipli bir YZ kulübü; yeni sezonun ilk günü. */
  function crisisGame(): { g: GameState; club: Club } {
    if (!cached) {
      const g = newGame('kriz', 0);
      play(g, 300);
      const club = g.clubs.find((c) => c.id !== 0 && c.fin.owner === 0)!;
      // Aşırı harcama: sezon boyunca kasanın kaldıramayacağı alımlar yapılmış gibi.
      spend(club, L.purchases, Math.round(club.fin.balance + expectedIncome(g, club) * 4));
      playUntilSeason(g, g.season + 1);
      cached = g;
      crisisId = club.id;
    }
    const g = clone(cached);
    return { g, club: g.clubs[crisisId]! };
  }

  it('sahip açığın bir kısmını kapatır, kalanı krediye döner; kulüp krize girer, bütçeler daralır', () => {
    const { g, club } = crisisGame();
    const note = club.fin.ownerNote!;
    expect(note.season).toBe(g.season);
    // Açık net konumdan (kasa − ödenecek + alınacak taksit) hesaplanır.
    // (Notta kasa ve taban yuvarlanmış tutulur: en çok 1 birimlik fark.)
    expect(Math.abs(note.give - (note.floor - (note.before - note.owed + note.due)) * F.ownerGive[0]!)).toBeLessThanOrEqual(1);
    expect(note.reasons).toContain(OWNER_REASON.covered);
    expect(note.loan).toBeGreaterThan(0);
    expect(club.fin.debt).toBeGreaterThan(0);
    expect(note.reasons).toContain(OWNER_REASON.noCredit);
    expect(club.fin.stress).toBe(2);
    expect(club.fin.mustSell).toBeGreaterThan(0);
    expect(note.reasons).toContain(OWNER_REASON.mustSell);
    // Kriz: transfer bütçesi kapalı, maaş bütçesi bugünkü yükün altında (yeni maaş yükü alınamaz).
    expect(club.fin.transferBudget).toBe(0);
    expect(club.fin.wageBudget).toBeLessThan(wageBill(g, club));
  });

  it('krizdeki YZ kulübü dönem açıkken oyuncu satar, satın almaz; satış borcu azalır', () => {
    const { g, club } = crisisGame();
    const before = sellNeeded(club);
    expect(before).toBeGreaterThan(0);
    const start = g.today;
    play(g, 40);
    const sold = g.transfers.history.filter((t) => t.from === club.id && t.kind === 'transfer' && t.day >= start);
    expect(sold.length).toBeGreaterThan(0);
    expect(club.fin.ledger[L.sales]!).toBeGreaterThan(0);
    expect(sellNeeded(club)).toBeLessThan(before);
    // Satın almaz: dönemde kulübe gelen transfer yok. (Satın alma kalemi eski anlaşmaların taksit ve
    // madde ödemelerini de içerir; onlar yeni alım değildir.)
    const bought = g.transfers.history.filter((t) => t.to === club.id && t.day >= start && (t.kind === 'transfer' || t.kind === 'loan'));
    expect(bought).toEqual([]);
    expect(club.squad.length).toBeGreaterThanOrEqual(BALANCE.transfer.squadMin);
  });
});

describe('A6: kıta kupası geliri', () => {
  it('ödül kalemine yazılır, ayrıca sayılır ve ertesi sezonun maaş bütçesine katılır', () => {
    const g = newGame('avrupa-geliri');
    const club = g.clubs[2]!;
    const prize = club.fin.ledger[L.prize]!;
    earnEuro(club, 40_000_000);
    expect(club.fin.ledger[L.prize]).toBe(prize + 40_000_000);
    expect(club.fin.euro).toBe(40_000_000);
    rolloverFinance(g);
    expect(club.fin.prevEuro).toBe(40_000_000);
    expect(club.fin.euro).toBe(0);
    const withEuro = club.fin.wageBudget;
    club.fin.prevEuro = 0;
    setBudgets(g, club);
    expect(withEuro).toBeGreaterThanOrEqual(club.fin.wageBudget);
    if (club.fin.stress === 0) expect(withEuro).toBeGreaterThan(club.fin.wageBudget);
  });
});

describe('A6: aday sıralaması', () => {
  it('gözlemcinin tanıdığı oyuncu, az tanınan biraz daha iyi oyuncunun önüne geçebilir', () => {
    const g = newGame('gozlem-sirasi', 0);
    const club = g.clubs[4]!;
    const foreign = g.players.find((p) => p.clubId !== null && g.clubs[p.clubId]!.comp !== club.comp && p.clubId !== club.id)
      ?? g.players.find((p) => p.clubId !== null && p.clubId !== club.id)!;
    const ctx = (know: number) => ({ know, best: 0, shortage: true });
    const age = ageOn(foreign.birth, g.today);
    const price = askingPrice(g, foreign);
    const base = candidateScore(g, club, POLICY.steady, foreign, age, price, price * 2, 0, 0);
    // Bağlamsız çağrı eski puanı verir (geri uyumlu).
    expect(candidateScore(g, club, POLICY.steady, foreign, age, price, price * 2, 0, 0, undefined)).toBe(base);
    const unknownKnow = clubKnowledge(g, club, foreign);
    const unknownScore = candidateScore(g, club, POLICY.steady, foreign, age, price, price * 2, 0, 0, ctx(unknownKnow));
    // Gözlemci oyuncuyu izleme listesine aldı ve tanıdı.
    club.watch.push({ player: foreign.id, know: 80 });
    const watchedKnow = clubKnowledge(g, club, foreign);
    expect(watchedKnow).toBeGreaterThan(unknownKnow);
    const watchedScore = candidateScore(g, club, POLICY.steady, foreign, age, price, price * 2, 0, 0, ctx(watchedKnow));
    expect(watchedScore - unknownScore).toBeCloseTo(((watchedKnow - unknownKnow) / 100) * PO.unknown, 6);
    // Az tanınan aday, tanınandan bu farktan daha az iyiyse geride kalır.
    const better = { ...foreign, id: -1, ca: foreign.ca + 2 } as Player;
    const betterScore = candidateScore(g, club, POLICY.steady, better, age, price, price * 2, 0, 0, ctx(unknownKnow));
    if (((watchedKnow - unknownKnow) / 100) * PO.unknown > 2) expect(watchedScore).toBeGreaterThan(betterScore);
  });

  it('kalite takviyesinde mevkinin en iyisini geçme payı ödüllenir; sayıca eksikte bu pay yoktur', () => {
    const g = newGame('rol-ihtiyaci', 0);
    const club = g.clubs[5]!;
    const p = g.players.find((x) => x.clubId !== club.id && x.clubId !== null)!;
    const age = ageOn(p.birth, g.today);
    const score = (best: number, shortage: boolean) => candidateScore(g, club, POLICY.steady, p, age, 0, 0, 0, 0, { know: 100, best, shortage });
    expect(score(p.ca - 4, false) - score(p.ca, false)).toBeCloseTo(Math.min(PO.upgradeCap, 4 * PO.upgrade), 6);
    expect(score(p.ca - 4, true)).toBe(score(p.ca, true));
  });

  it('34 yaşındaki oyuncu, mevkide eksiği olan şampiyonluk kulübü için kısa vadeli çözüm olur; gelişim kulübü için olmaz', () => {
    const g = newGame('kisa-vade', 0);
    const club = g.clubs[1]!;
    const p = g.players.find((x) => x.clubId !== club.id && x.clubId !== null)!;
    const veteran = { ...p, birth: g.today - Math.round(34.5 * 365) } as Player;
    const age = ageOn(veteran.birth, g.today);
    expect(age).toBe(34);
    const score = (policy: number, shortage: boolean) =>
      candidateScore(g, club, policy as 0, veteran, age, 0, 0, 0, 0, { know: 100, best: veteran.ca, shortage });
    // Şampiyonluk kulübünde eksik mevki: yaş cezası kısalır.
    expect(score(POLICY.win, true)).toBeGreaterThan(score(POLICY.win, false));
    // Gelişim kulübü eksik de olsa yaşlı oyuncuya aynı tartıyla bakar.
    expect(score(POLICY.develop, true)).toBe(score(POLICY.develop, false));
  });
});

describe('A6: son gün satışı', () => {
  let cached: GameState | null = null;
  /** Yaz döneminin kapanmasına iki gün kala. */
  function deadlineGame(): GameState {
    if (!cached) {
      cached = newGame('songun-yz', 8);
      play(cached, 60);
    }
    return clone(cached);
  }

  it('YZ kulübü son gün yerine adam bulamayacağı as stoperini vermez; yedeği hazırsa ya da dönem başındaysa verir', () => {
    const g = deadlineGame();
    const club = g.clubs[3]!;
    const squad = squadOf(g, club);
    const starters = new Set(squad.filter((p) => replacementReadiness(g, club, p).starter).map((p) => p.id));
    const cb = squad.filter((p) => groupOf(p) === 1 && starters.has(p.id)).sort((a, b) => b.ca - a.ca || a.id - b.id)[0]!;
    // Yedekler zayıf, serbest piyasada stoper yok: as stoper açıkta kalır.
    for (const p of squad) if (!starters.has(p.id)) p.attrs = p.attrs.map((a) => Math.round(a * 0.6));
    for (const p of g.players) if (p.clubId === null && groupOf(p) === 1) p.attrs = p.attrs.map((a) => Math.round(a * 0.6));
    expect(replacementReadiness(g, club, cb).level).toBe(2);
    expect(sellerKeeps(g, cb)).toBe(true);
    // Kadronun alt sırasındaki oyuncu son gün de satılabilir.
    const bench = squad.filter((p) => !starters.has(p.id)).sort((a, b) => a.ca - b.ca)[0]!;
    expect(sellerKeeps(g, bench)).toBe(false);
    // Dönemin başında aynı stoper satılabilir (yerine adam almaya vakit var).
    const early = newGame('songun-yz', 8);
    expect(sellerKeeps(early, early.players.find((p) => p.id === cb.id)!)).toBe(false);
  });
});

describe('kulüp sahibi: mali denge yalnızca kasadan okunmaz', () => {
  /** Kasası tavanın biraz üstünde bir kulüp; aynı dünyanın iki kopyası, birinde gelecek sezonlara kalan taksitler. */
  function rich(): { g: GameState; club: Club } {
    const g = newGame('sahip-taksit', 3);
    const club = g.clubs.find((c) => c.id !== g.user.clubId)!;
    club.fin.owner = 0;
    club.fin.balance = Math.round(expectedIncome(g, club) * (F.ownerCap + 0.2));
    // Tesisleri en üst düzeyde: dolu kasalı YZ kulübü sezon devrinde sahipten önce tesis yatırımı yapabilir
    // (`aiInvest`, tohuma bağlı); test yalnız sahibin taksit hesabını ölçsün diye yatırım kapısı kapalı.
    club.training = BALANCE.facility.maxLevel;
    club.youth = BALANCE.facility.maxLevel;
    return { g, club };
  }

  it('ödenecek taksit kasadaki fazlayı çekilebilir saymaz; sahip yalnız taksit düşülmüş nakitten çeker', () => {
    const plain = rich();
    rolloverFinance(plain.g);
    const take = plain.club.fin.ownerNote!.take;
    expect(take).toBeGreaterThan(0);
    expect(plain.club.fin.ownerNote).toMatchObject({ owed: 0, due: 0 });
    expect(plain.club.fin.ownerNote!.reasons).not.toContain(OWNER_REASON.obligations);

    const owing = rich();
    const other = owing.g.clubs.find((c) => c.id !== owing.club.id)!.id;
    const owedTotal = Math.round(expectedIncome(owing.g, owing.club) * 0.1);
    owing.g.transfers.installments.push({ from: owing.club.id, to: other, amount: owedTotal / 4, left: 4 });
    rolloverFinance(owing.g);
    const note = owing.club.fin.ownerNote!;
    expect(note).toMatchObject({ owed: owedTotal, due: 0, before: plain.club.fin.ownerNote!.before });
    expect(note.reasons).toContain(OWNER_REASON.obligations);
    // Çekilen tutar, taksit borcu kadar fazla eksilmiş fazladan (temkinli sahip payıyla) hesaplanır.
    expect(note.take).toBe(Math.round((note.before - owedTotal - note.cap) * F.ownerTake[0]!));
    expect(note.take).toBeLessThan(take);
    // Finans ekranı aynı kararı tutar ve gerekçeyle gösterir.
    if (owing.club.id === owing.g.user.clubId) expect(financeView(owing.g).ownerNote).toMatchObject({ owed: owedTotal });
  });

  it('kasası tabanın altında ama alacağı taksitleri olan kulübün açığını sahip kapatmaz; taksitsiz aynı kasaya müdahale eder', () => {
    const base = (): { g: GameState; club: Club } => {
      const { g, club } = rich();
      club.fin.balance = Math.round(expectedIncome(g, club) * F.ownerFloor) - 1_000_000;
      return { g, club };
    };
    const seller = base();
    const buyerId = seller.g.clubs.find((c) => c.id !== seller.club.id)!.id;
    const dueTotal = Math.round(expectedIncome(seller.g, seller.club) * 0.5);
    seller.g.transfers.installments.push({ from: buyerId, to: seller.club.id, amount: dueTotal / 5, left: 5 });
    rolloverFinance(seller.g);
    expect(seller.club.fin.ownerNote).toMatchObject({ give: 0, loan: 0, due: dueTotal });
    expect(seller.club.fin.stress).toBe(0);
    expect(seller.club.fin.mustSell).toBe(0);

    const cashOnly = base();
    rolloverFinance(cashOnly.g);
    expect(cashOnly.club.fin.ownerNote!.reasons).toContain(OWNER_REASON.covered);
    expect(cashOnly.club.fin.ownerNote!.give).toBeGreaterThan(0);

    // Aynı kasa, üstüne ödenecek taksit: açık taksit kadar büyür, sahip daha çok koyar.
    const buyer = base();
    const sellerId = buyer.g.clubs.find((c) => c.id !== buyer.club.id)!.id;
    buyer.g.transfers.installments.push({ from: buyer.club.id, to: sellerId, amount: dueTotal / 5, left: 5 });
    rolloverFinance(buyer.g);
    expect(buyer.club.fin.ownerNote!.owed).toBe(dueTotal);
    expect(buyer.club.fin.ownerNote!.give + buyer.club.fin.ownerNote!.loan)
      .toBeGreaterThan(cashOnly.club.fin.ownerNote!.give + cashOnly.club.fin.ownerNote!.loan);
  });

  it('finans ekranı net konumu gösterir: kasa − kredi borcu − ödenecek + alınacak taksit', () => {
    const g = newGame('sahip-taksit', 3);
    const club = g.clubs[g.user.clubId]!;
    const other = g.clubs.find((c) => c.id !== club.id)!.id;
    club.fin.debt = 4_000_000;
    g.transfers.installments.push({ from: club.id, to: other, amount: 1_000_000, left: 3 });
    g.transfers.installments.push({ from: other, to: club.id, amount: 500_000, left: 2 });
    const view = financeView(g);
    expect(view).toMatchObject({ installmentsOwed: 3_000_000, installmentsDue: 1_000_000 });
    expect(view.netPosition).toBe(Math.round(club.fin.balance - 4_000_000 - 3_000_000 + 1_000_000));
  });
});

describe('mali baskıdaki YZ kulübü maaş yükünü düşürür', () => {
  it('baskı altında kasası eksi kulübün satış ihtiyacı eksi kasa kadardır; baskı yoksa yalnız kriz borcu sayılır', () => {
    const g = newGame('baski-satis');
    const club = g.clubs.find((c) => c.id !== g.user.clubId)!;
    club.fin.balance = -500_000;
    club.fin.mustSell = 0;
    club.fin.stress = 0;
    expect(aiSaleNeed(club)).toBe(0);
    club.fin.stress = 1;
    expect(aiSaleNeed(club)).toBe(500_000);
    club.fin.stress = 2;
    club.fin.mustSell = 2_000_000;
    expect(aiSaleNeed(club)).toBe(Math.max(sellNeeded(club), 500_000));
    club.fin.balance = 100_000;
    club.fin.stress = 1;
    club.fin.mustSell = 0;
    expect(aiSaleNeed(club)).toBe(0);
  });

  describe('yenileme zammı ve maaş bütçesi', () => {
    const base = newGame('baski-yenileme');
    const club = base.clubs.find((c) => c.id !== base.user.clubId && c.nation === 0)!;
    // Kadronun en iyisi (her durumda tutulmak istenen), ücreti piyasa beklentisinin çok altında: yenileme zam ister.
    const star = squadOf(base, club).filter((p) => p.loan === null && p.pre === null).sort((a, b) => b.ca - a.ca || a.id - b.id)[0]!;
    const setup = (stress: number, share: number): GameState => {
      const g = clone(base);
      const c = g.clubs[club.id]!;
      const p = g.players.find((x) => x.id === star.id)!;
      p.contract!.end = g.today - 1;
      p.contract!.option = 0;
      p.contract!.wage = Math.max(BALANCE.player.minWage, Math.round(p.contract!.wage / 5));
      c.fin.stress = stress;
      // Bütçe yükün `share` katı. 0,5'te (kriz payı gibi) sezon devrinde emeklilik ve kiralık dönüşleri yükü biraz
      // azaltsa da zam sığmaz.
      c.fin.wageBudget = Math.round(wageBill(g, c) * share);
      return g;
    };

    it('baskıdaki kulüp maaş bütçesine sığmayan zammı vermez: sözleşmesi biten oyuncu serbest kalır', () => {
      const tight = setup(1, 0.5);
      startSeason(tight);
      expect(tight.players.find((x) => x.id === star.id)?.clubId ?? null).not.toBe(club.id);
    });

    it('bütçesinde yer olan baskısız kulüp oyuncusunu yeniler', () => {
      const calm = setup(0, 2);
      startSeason(calm);
      expect(calm.players.find((x) => x.id === star.id)!.clubId).toBe(club.id);
    });
  });

  it('V4.1 / P1c: yükü bütçesini zaten aşan baskısız kulüp de sığmayan zammı vermez', () => {
    // Eskiden bütçe yalnız baskıda bağlıyordu; bütçe artık yükün altına inebilir (`finance.ts setBudgets wageGlide`).
    const g = newGame('baski-yenileme');
    const c = g.clubs.find((x) => x.id !== g.user.clubId && x.nation === 0)!;
    const p = squadOf(g, c).filter((x) => x.loan === null && x.pre === null).sort((a, b) => b.ca - a.ca || a.id - b.id)[0]!;
    p.contract!.end = g.today - 1;
    p.contract!.option = 0;
    p.contract!.wage = Math.max(BALANCE.player.minWage, Math.round(p.contract!.wage / 5));
    c.fin.stress = 0;
    c.fin.wageBudget = Math.round(wageBill(g, c) * 0.5);
    startSeason(g);
    expect(g.players.find((x) => x.id === p.id)?.clubId ?? null).not.toBe(c.id);
  });
});

describe('V4.1 / EKONOMI: bütçe gerçek gelire dayanır, açık erken görülür', () => {
  function aiClub(seed: string): { g: GameState; club: Club; e: number } {
    const g = newGame(seed, 3);
    const club = g.clubs.find((c) => c.id !== g.user.clubId && c.rep > 4000)!;
    club.training = BALANCE.facility.maxLevel;
    club.youth = BALANCE.facility.maxLevel;
    return { g, club, e: expectedIncome(g, club) };
  }

  it('planlanan gelir: tam sezon değilse beklenen; tamsa beklenenin ve geçen sezonun (kıta kupası hariç) küçüğü', () => {
    const { club, e } = aiClub('plan-gelir');
    const fin = club.fin;
    fin.prev = new Array<number>(fin.ledger.length).fill(0);
    fin.prev[L.tickets] = e * 0.1;
    fin.prev[L.tv] = e * 0.2;
    fin.prev[L.sponsor] = e * 0.2;
    fin.prev[L.prize] = e * 0.2 + 5_000_000;
    fin.prevEuro = 5_000_000;
    expect(planIncome(fin, e, false)).toBe(e);
    expect(planIncome(fin, e, true)).toBeCloseTo(e * 0.7, 0);
    fin.prev[L.tv] = e * 2;
    expect(planIncome(fin, e, true)).toBe(e);
    fin.prev.fill(0);
    expect(planIncome(fin, e, true)).toBe(e);
  });

  it('beklentinin çok altında kazanan kulübün maaş bütçesi düşer; bütçe sabit giderler düşülmüş gelirin payını aşmaz', () => {
    const full = aiClub('plan-butce');
    const low = aiClub('plan-butce');
    for (const x of [full, low]) {
      x.club.fin.stress = 0;
      x.club.fin.warned = false;
      x.club.fin.prevEuro = 0;
      x.club.fin.balance = 0;
      x.club.fin.prev = new Array<number>(x.club.fin.ledger.length).fill(0);
    }
    full.club.fin.prev[L.tv] = full.e * 1.1;
    low.club.fin.prev[L.tv] = low.e * 0.55;
    // Maaş yükü bütçenin altında kalsın ki bütçe taşınan yükten değil hedeften çıksın.
    for (const x of [full, low]) for (const p of squadOf(x.g, x.club)) if (p.contract) p.contract.wage = 1_000;
    setBudgets(full.g, full.club, true);
    setBudgets(low.g, low.club, true);
    expect(low.club.fin.wageBudget).toBeLessThan(full.club.fin.wageBudget);
    const fixed = full.e * F.operationsShare + upkeep(full.club, full.e);
    expect(full.club.fin.wageBudget * 52).toBeLessThanOrEqual((full.e - fixed) * F.wageHeadroom * 1.01);
    expect(low.club.fin.wageBudget * 52).toBeLessThanOrEqual((low.e * 0.55 - fixed) * F.wageHeadroom * 1.01);
  });

  it('düzenli gelirin giderleri karşılamadığı sezonda kasa bir sezon daha açığı taşıyamıyorsa baskı ve kriz erken ilan edilir; açık yoksa değil', () => {
    const run = (operating: number, balanceShare: number) => {
      const { g, club, e } = aiClub('acik-erken');
      club.fin.owner = 0;
      club.fin.ledger.fill(0);
      club.fin.ledger[L.tickets] = e;
      club.fin.ledger[L.operations] = e * 0.5;
      club.fin.ledger[L.wages] = e * 0.5 - operating;
      club.fin.balance = Math.round(e * balanceShare);
      rolloverFinance(g);
      return club;
    };
    const e0 = aiClub('acik-erken').e;
    // Açık yok: kasa düşük olsa da erken ilan yok.
    const ok = run(e0 * 0.05, 0.1);
    expect(ok.fin.ownerNote!.reasons).not.toContain(OWNER_REASON.deficit);
    // Açık var, kasa bir sezonluk açığı taşıyor: ilan yok.
    const covered = run(-e0 * 0.1, 0.5);
    expect(covered.fin.ownerNote!.reasons).not.toContain(OWNER_REASON.deficit);
    // Açık var, kasa küçük: mali baskı.
    const pressure = run(-e0 * 0.1, 0.05);
    expect(pressure.fin.ownerNote!.reasons).toContain(OWNER_REASON.deficit);
    expect(pressure.fin.stress).toBeGreaterThanOrEqual(1);
    // Açık büyük, kasa taban üstünde ama açık bir sezon daha sürerse tabanın altına inecek: kriz.
    const crisis = run(-e0 * 0.3, 0.05);
    expect(crisis.fin.stress).toBe(2);
    expect(crisis.fin.mustSell).toBeGreaterThan(0);
  });

  it('küme düşme maddesi: yalnız maddesi olan sözleşme maddedeki oranla iner (basamak ve primler dahil); maddesiz, kaynaklı ve düşmeyen kulüp etkilenmez; madde tüketilir', () => {
    const { g, club } = aiClub('dusme-maddesi');
    const lower = g.comps.find((c) => c.nation === g.comps[club.comp]!.nation && c.tier === g.comps[club.comp]!.tier + 1)!;
    const upperId = club.comp;
    const squad = squadOf(g, club).filter((p) => p.contract && !p.loan);
    squad.forEach((p) => { p.contract!.disclosed = false; p.contract!.relCut = 0; });
    squad[0]!.contract!.relCut = 20;
    squad[0]!.contract!.steps = [{ season: g.season, wage: squad[0]!.contract!.wage }, { season: g.season + 1, wage: squad[0]!.contract!.wage * 2 }];
    squad[1]!.contract!.relCut = 40;
    const w0 = squad[0]!.contract!.wage;
    const w0b = squad[0]!.contract!.steps[1]!.wage;
    const w1 = squad[1]!.contract!.wage;
    const w2 = squad[2]!.contract!.wage;
    // Düşmeyen kulüp (geçmiş satırı aynı kademede): kesinti yok.
    club.history.push({ season: g.season - 1, comp: upperId, pos: 5, pts: 50 });
    expect(relegationClause(g, club)).toEqual({ count: 0, weekly: 0 });
    expect(squad[0]!.contract!.wage).toBe(w0);
    // Düştü.
    club.history[club.history.length - 1]!.pos = 19;
    club.comp = lower.id;
    const out = relegationClause(g, club);
    expect(out.count).toBe(2);
    expect(squad[0]!.contract!.wage).toBe(Math.round(w0 * 0.8));
    expect(squad[0]!.contract!.steps[1]!.wage).toBe(Math.round(w0b * 0.8));
    expect(squad[1]!.contract!.wage).toBe(Math.round(w1 * 0.6));
    expect(squad[2]!.contract!.wage).toBe(w2);
    expect(out.weekly).toBe(w0 - Math.round(w0 * 0.8) + w1 - Math.round(w1 * 0.6));
    // Madde tüketildi: ikinci çağrıda ücret değişmez.
    expect(relegationClause(g, club).count).toBe(0);
  });

  it('küme düşme maddesi kullanıcının kulübünde de aynı kuralla işler (kullanıcı ayrımı yok)', () => {
    const run = (asUser: boolean) => {
      const { g, club } = aiClub('dusme-simetri');
      if (asUser) g.user.clubId = club.id;
      const lower = g.comps.find((c) => c.nation === g.comps[club.comp]!.nation && c.tier === g.comps[club.comp]!.tier + 1)!;
      const squad = squadOf(g, club).filter((p) => p.contract && !p.loan);
      squad.forEach((p) => { p.contract!.disclosed = false; p.contract!.relCut = 0; });
      squad[0]!.contract!.relCut = 30;
      const before = squad[0]!.contract!.wage;
      club.history.push({ season: g.season - 1, comp: club.comp, pos: 19, pts: 20 });
      club.comp = lower.id;
      const out = relegationClause(g, club);
      return { out, before, after: squad[0]!.contract!.wage };
    };
    const ai = run(false);
    const user = run(true);
    expect(user.out.count).toBe(1);
    expect(user.after).toBe(Math.round(user.before * 0.7));
    expect(user).toEqual(ai);
  });

  it('sezon devrinde kullanıcının kulübü düşerse işleyen madde sayısı ve haftalık tasarruf bildirim için döner', () => {
    const { g, club } = aiClub('dusme-bildirim');
    g.user.clubId = club.id;
    const lower = g.comps.find((c) => c.nation === g.comps[club.comp]!.nation && c.tier === g.comps[club.comp]!.tier + 1)!;
    const squad = squadOf(g, club).filter((p) => p.contract && !p.loan);
    squad.forEach((p) => { p.contract!.disclosed = false; p.contract!.relCut = 0; });
    squad[0]!.contract!.relCut = 10;
    squad[1]!.contract!.relCut = 20;
    const saved = squad[0]!.contract!.wage - Math.round(squad[0]!.contract!.wage * 0.9) + squad[1]!.contract!.wage - Math.round(squad[1]!.contract!.wage * 0.8);
    club.history.push({ season: g.season - 1, comp: club.comp, pos: 19, pts: 20 });
    club.comp = lower.id;
    club.rep = 3000;
    const notes = rolloverFinance(g);
    expect(notes.relegation).toEqual({ count: 2, weekly: saved });
    expect(squad[0]!.contract!.relCut).toBe(0);
  });

  it('kiralıkta madde sözleşmenin sahibi kulübe aittir: sahibi düşen kulübün kiralıktaki oyuncusunun ücreti iner, kiralayan kulübünki etkilenmez', () => {
    const { g, club } = aiClub('dusme-kiralik');
    const lower = g.comps.find((c) => c.nation === g.comps[club.comp]!.nation && c.tier === g.comps[club.comp]!.tier + 1)!;
    const other = g.clubs.find((c) => c.id !== club.id && c.id !== g.user.clubId)!;
    const p = squadOf(g, club).find((x) => x.contract && !x.loan)!;
    p.contract!.disclosed = false;
    p.contract!.relCut = 25;
    const before = p.contract!.wage;
    // Oyuncu başka kulüpte kiralık: kadrosu kiralayanda, sözleşmesi sahibinde.
    club.squad = club.squad.filter((id) => id !== p.id);
    other.squad.push(p.id);
    p.clubId = other.id;
    p.loan = { from: club.id, owner: null, until: g.today + 100, share: 50, option: 0 };
    club.history.push({ season: g.season - 1, comp: club.comp, pos: 19, pts: 20 });
    club.comp = lower.id;
    expect(relegationClause(g, other).count).toBe(0);
    expect(p.contract!.wage).toBe(before);
    expect(relegationClause(g, club).count).toBe(1);
    expect(p.contract!.wage).toBe(Math.round(before * 0.75));
  });

  it('alt lige düşen kulübün kasası, küçülen yeni gelire göre değil bitmiş sezonun gerçek gelirine göre sahibin tavanına bakar', () => {
    const run = (relegated: boolean) => {
      const { g, club } = aiClub('dusme-tavan');
      club.fin.owner = 0;
      const upperId = club.comp;
      const lower = g.comps.find((c) => c.nation === g.comps[upperId]!.nation && c.tier === g.comps[upperId]!.tier + 1)!;
      const bigEarned = expectedIncome(g, club);
      club.fin.ledger.fill(0);
      club.fin.ledger[L.tickets] = bigEarned;
      // Kontrol: aynı küçük gelirli kulüp ama geçen sezon da alt ligdeydi (düşme yok).
      club.history.push({ season: g.season - 1, comp: relegated ? upperId : lower.id, pos: 19, pts: 20 });
      club.comp = lower.id;
      club.rep = 3000;
      const e = expectedIncome(g, club);
      // Kasa, yeni gelirin tavanını aşar; eski (kazanılan) gelirin tavanını aşmaz.
      club.fin.balance = Math.round(Math.min(bigEarned * F.ownerCap * 0.8, e * F.ownerCap + 50_000_000));
      return { g, club, e, bigEarned };
    };
    const stay = run(false);
    expect(stay.club.fin.balance).toBeGreaterThan(stay.e * F.ownerCap);
    rolloverFinance(stay.g);
    expect(stay.club.fin.ownerNote!.take).toBeGreaterThan(0);
    const down = run(true);
    rolloverFinance(down.g);
    expect(down.club.fin.ownerNote!.take).toBe(0);
  });
});
