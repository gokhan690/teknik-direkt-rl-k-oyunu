import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { ageOn } from '../core/gameDate';
import type { Club, GameState, Player } from '../model/state';
import { groupOf } from '../player/groups';
import { newGame, play, playUntilSeason } from '../testkit';
import { candidateScore, sellerKeeps } from '../transfer/ai';
import { cashDeal } from '../transfer/deal';
import { clubKnowledge } from '../transfer/insight';
import { askingPrice, executeTransfer } from '../transfer/market';
import { POLICY } from '../transfer/policy';
import { aiTerms } from '../transfer/rivals';
import { replacementReadiness } from '../transfer/readiness';
import { financeView } from '../views/money';
import { squadOf } from '../world/lookup';
import { expectedIncome, rolloverFinance, setBudgets, wageBill } from './finance';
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
    playUntilSeason(g, g.season + 1);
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
    expect(g.inbox.some((m) => m.key === 'inbox.ownerTook')).toBe(true);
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
    expect(note.give).toBe(Math.round((note.floor - note.before) * F.ownerGive[0]!));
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
