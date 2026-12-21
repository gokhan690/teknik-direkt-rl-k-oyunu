/**
 * Bölüm 8 — sezona göre değişen sözleşme ücreti ve sözleşme kalemleri. Akış normal oyun akışıdır: yeni oyun →
 * 1 Temmuz 2027 → 30 Ağustos 2027. Beklenen tutarlar örnek olarak koda yazılmaz; paketteki açıklanan sözleşmeden
 * (`dealCost`) hesaplanır.
 */
import { describe, expect, it } from 'vitest';
import { fromYmd, toYmd } from '../core/gameDate';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { packKeys, type PackSquadPlayer } from '../datapack/schema';
import { agentBill, monthlyFinance, setBudgets, wageBill } from '../finance/finance';
import { L } from '../finance/ledger';
import { EngineError } from '../model/errors';
import { stateProblems } from '../model/integrity';
import type { Contract, GameState, Player } from '../model/state';
import { deserializeGame, serializeGame } from '../save/save';
import { hashGame, runQuery } from '../sim/queries';
import { staffWages } from '../staff/staff';
import { newGame, play } from '../testkit';
import {
  agentFee, applySeasonWages, exerciseOption, lastSeasonOf, makeContract, nextWageStep, remainingWages, standardTerms, wageInSeason,
} from '../transfer/contract';
import { cashDeal } from '../transfer/deal';
import { executeTransfer, signRenewal } from '../transfer/market';
import { extendByOption, makeOffer, releaseCost, renewContract, simpleTerms } from '../transfer/offers';
import { dealCost, dealSteps } from '../world/dealCost';

const NAMES = ['Uğurcan Çakar', 'Eren Elmalu', 'Vagner Pinna', 'Arseniy Batagav', 'Noah Saviola'];
// Senaryo: kullanıcı Galatasaroy'u 30 Ağustos 2027'ye kadar yönetir. `sezon-ucreti` tohumunda başlangıç kadrosu
// değişince (sonradan gelenlerin yuvası üretilen oyuncuyla doluyor) kulüp ligi 3. bitirdi, hedef 1 olduğu için menajer
// kovulup başka kulübe geçti; tohum, kullanıcının kulüpte kaldığı bir sezon verecek biçimde yeniden seçildi.
const SEED = 'sezon-ucreti-1';

const keys = packKeys(DEFAULT_PACK);
const entryOf = (name: string): PackSquadPlayer => {
  for (const [entry] of keys) if (`${entry.first} ${entry.last}` === name) return entry;
  throw new Error(`pakette yok: ${name}`);
};
const entries = NAMES.map(entryOf);
const find = (g: GameState, entry: PackSquadPlayer): Player => g.players.find((p) => p.data?.key === keys.get(entry))!;
const named = (g: GameState, name: string): Player => find(g, entryOf(name));
const expected = (entry: PackSquadPlayer, season: number): number => dealCost(DEFAULT_PACK, entry.deal!, season).weekly!;
const clubId = (g: GameState, name: string): number => g.clubs.find((c) => c.name === name)!.id;
const base = newGame(SEED, 5);
const GS = clubId(base, 'Galatasaroy');
const TS = clubId(base, 'Trabzanspor');

function playTo(g: GameState, y: number, m: number, d: number): void {
  play(g, fromYmd(y, m, d) - g.today);
  expect(g.today).toBe(fromYmd(y, m, d));
}

/**
 * Kullanıcının kulübünde kalarak ilerler: bu testler ücretleri ölçer, yönetimin sabrını değil. Yönetim güveni haftada bir
 * tavana çekilir; böylece maç sonuçlarına bağlı bir kovulma senaryoyu bozmaz (maç motoru değiştikçe tohum aramak gerekmez).
 */
function stayTo(g: GameState, y: number, m: number, d: number): void {
  const end = fromYmd(y, m, d);
  while (g.today < end) {
    g.clubs[g.user.clubId]!.board.confidence = 100;
    play(g, Math.min(7, end - g.today));
  }
  expect(g.today).toBe(end);
}

function reasonOf(run: () => unknown): string {
  try {
    run();
  } catch (e) {
    if (e instanceof EngineError) return String(e.params.reason);
    throw e;
  }
  return '';
}

const fixed = (g: GameState, wage: number, years = 3): Contract => makeContract(g, { ...simpleTerms(wage, years, 1) });

describe('sezona göre ücret: tarife hesabı (birim)', () => {
  const g = newGame('tarife', 0);
  const stepped = (steps: [number, number][], until = 2031): Contract => ({
    ...fixed(g, steps[0]![1]), end: fromYmd(until, 6, 30), steps: steps.map(([season, wage]) => ({ season, wage })), wageSeason: 2026,
  });

  it('sezonun basamağı: artış, düşüş, atlanan sezon, tarifenin sonrası ve öncesi', () => {
    const c = stepped([[2026, 20_000], [2027, 23_000], [2029, 18_000]]);
    expect([2024, 2026, 2027, 2028, 2029, 2035].map((s) => wageInSeason(c, s))).toEqual([20_000, 20_000, 23_000, 23_000, 18_000, 18_000]);
    // Sabit ücretli sözleşmede her sezon bugünkü ücrettir.
    expect([2026, 2030].map((s) => wageInSeason(fixed(g, 7_500), s))).toEqual([7_500, 7_500]);
  });

  it('sıradaki farklı ücret: yalnızca sözleşme o sezonda sürüyorsa', () => {
    const c = stepped([[2026, 20_000], [2027, 20_000], [2028, 17_000]]);
    expect(nextWageStep(c, 2026)).toEqual({ season: 2028, wage: 17_000 });
    expect(nextWageStep(c, 2028)).toBeNull();
    expect(lastSeasonOf(c)).toBe(2030);
    // 30 Haziran 2028'de biten sözleşme 2028/29 basamağına hiç ulaşmaz.
    expect(nextWageStep(stepped([[2026, 20_000], [2028, 17_000]], 2028), 2026)).toBeNull();
    expect(nextWageStep(fixed(g, 5_000), 2026)).toBeNull();
  });

  it('kalan ücret toplamı sezon sezon tarifeyle hesaplanır; sabit ücrette eski formülle aynıdır', () => {
    const flat = fixed(g, 7_000, 2);
    expect(remainingWages(g, flat)).toBeCloseTo((7_000 * (flat.end - g.today)) / 7, 6);
    const c = stepped([[2026, 7_000], [2027, 14_000]], 2028);
    const first = fromYmd(2027, 6, 30) - g.today;
    expect(remainingWages(g, c)).toBeCloseTo((7_000 * first + 14_000 * 366) / 7, 6);
  });

  it('menajer payı ücretten ayrı hesaplanır; opsiyon bitişi ileri alır ve bir kez kullanılır', () => {
    const c: Contract = { ...fixed(g, 15_000), agentBp: 480, option: 1 };
    expect(agentFee(c)).toBe(720);
    expect(agentFee(fixed(g, 15_000))).toBe(0);
    const end = toYmd(c.end);
    exerciseOption(c);
    expect(toYmd(c.end)).toEqual({ ...end, year: end.year + 1 });
    expect(c.option).toBe(0);
    exerciseOption(c);
    expect(toYmd(c.end).year).toBe(end.year + 1);
  });
});

describe('sezona göre ücret: normal oyun akışı', () => {
  it('örnek oyuncular pakette sezon sezon ücretle durur; başlangıç sözleşmesi tarifeyi taşır', () => {
    for (const e of entries) {
      expect(expected(e, 2027)).not.toBe(expected(e, 2026));
      const c = find(base, e).contract!;
      expect(c.wage).toBe(expected(e, 2026));
      expect(c.steps).toEqual(dealSteps(DEFAULT_PACK, e.deal!));
      expect(c.steps.map((s) => s.season)).toEqual(e.deal!.wages!.map((w) => w.season));
      expect(c).toMatchObject({ wageSeason: 2026, disclosed: true });
    }
    // Düşüş de artış da örneklerde var.
    expect(expected(entryOf('Noah Saviola'), 2027)).toBeLessThan(expected(entryOf('Noah Saviola'), 2026));
    expect(expected(entryOf('Uğurcan Çakar'), 2027)).toBeGreaterThan(expected(entryOf('Uğurcan Çakar'), 2026));
  });

  it('1 Temmuz 2027 ve 30 Ağustos 2027: aynı kulüp ve aynı sözleşme sürüyorsa yeni sezonun ücreti yürürlüktedir', () => {
    const g = newGame(SEED, 5);
    const before = entries.map((e) => ({ wage: find(g, e).contract!.wage, club: find(g, e).clubId, start: find(g, e).contract!.start }));
    let checked = 0;
    let moved = 0;
    for (const [y, m, d] of [[2027, 7, 1], [2027, 8, 30]] as const) {
      playTo(g, y, m, d);
      entries.forEach((e, i) => {
        const p = find(g, e);
        // Önkoşul durumdan okunur: aynı kulüp (kiradaysa asıl kulüp) ve aynı sözleşme (başlangıç günü aynı).
        const same = p.contract !== null && p.contract.start === before[i]!.start && (p.loan ? p.loan.from : p.clubId) === before[i]!.club;
        if (!same) {
          // Tamamlayıcı doğru: oyuncu olağan bir YZ transferiyle gittiyse yeni sözleşme geçerlidir; eski açıklanan
          // sözleşmenin tarifesi geri gelmez, ücret yeni sözleşmenin ücretidir.
          moved++;
          expect(p.contract, `${e.first} ${e.last} ${y}-${m}-${d} sözleşmesiz`).not.toBeNull();
          expect(p.contract!.start, `${e.first} ${e.last} ${y}-${m}-${d} yeni sözleşme`).not.toBe(before[i]!.start);
          expect(p.contract!.steps).toEqual([]);
          expect(p.contract!.disclosed).toBe(false);
          expect(p.contract!.wage).toBe(wageInSeason(p.contract!, 2027));
          return;
        }
        checked++;
        expect(p.contract!.wage, `${e.first} ${e.last} ${y}-${m}-${d}`).toBe(expected(e, 2027));
        expect(p.contract!.wage).not.toBe(before[i]!.wage);
        expect(p.contract!.wageSeason).toBe(2027);
      });
    }
    // Her (oyuncu, tarih) çifti ya önkoşulu sağlar ya da tamamlayıcı doğruyla sınanır; hiçbiri sınanmadan kalmaz ve test
    // boşa çıkmaz: on çiftin en az sekizi önkoşulu sağlar.
    expect(checked + moved).toBe(10);
    expect(checked).toBeGreaterThanOrEqual(8);
    expect(stateProblems(g)).toEqual([]);
  }, 120000);

  it('sabit ücretli sözleşme sezon devrinde değişmez; ücret yalnızca tarifesi olan sözleşmede değişir', () => {
    const g = newGame(SEED, 5);
    playTo(g, 2027, 6, 30);
    const snap = new Map(g.players.filter((p) => p.contract).map((p) => [p.id, { ...p.contract!, steps: p.contract!.steps.length }]));
    playTo(g, 2027, 7, 1);
    let fixedKept = 0;
    let moved = 0;
    for (const p of g.players) {
      const was = snap.get(p.id);
      if (!was || !p.contract || p.contract.start !== was.start) continue;
      if (was.steps === 0) {
        // Küme düşme maddesi (V4.1 / EKONOMI-2): kulübü düşen oyuncunun maddesi işlemişse (madde tüketilmiştir) ücret maddedeki oranda iner.
        const cut = was.relCut > 0 && p.contract.relCut === 0 ? Math.round((was.wage * (100 - was.relCut)) / 100) : was.wage;
        expect(p.contract.wage, `${p.first} ${p.last}`).toBe(cut);
        fixedKept++;
      } else {
        expect(p.contract.wage).toBe(wageInSeason(p.contract, 2027));
        if (p.contract.wage !== was.wage) moved++;
      }
      expect(p.contract.wageSeason).toBe(2027);
    }
    expect(fixedKept).toBeGreaterThan(300);
    expect(moved).toBeGreaterThanOrEqual(5);
    // Tek tutarla açıklanan (sabit) doğrulanmış sözleşme: aynı sözleşme sürüyorsa ücret aynıdır.
    const singa = named(g, 'Wilfried Singa');
    if (singa.contract!.disclosed) expect(singa.contract!.wage).toBe(expected(entryOf('Wilfried Singa'), 2026));
  }, 120000);

  it('kaydı yeniden yüklemek ücreti ikinci kez değiştirmez', () => {
    const g = newGame(SEED, 5);
    playTo(g, 2027, 7, 1);
    const wages = entries.map((e) => find(g, e).contract!.wage);
    // Önkoşulun durumdan okunacağı anlık görüntü: kulüp (kiradaysa asıl kulüp) ve sözleşme başlangıcı.
    const snap = entries.map((e) => ({ club: find(g, e).loan ? find(g, e).loan!.from : find(g, e).clubId, start: find(g, e).contract!.start }));
    const loaded = deserializeGame(serializeGame(g));
    expect(hashGame(loaded)).toBe(hashGame(g));
    expect(entries.map((e) => find(loaded, e).contract!.wage)).toEqual(wages);
    // Aynı sezon için ikinci kez çağrılırsa hiçbir sözleşme değişmez (yüklenen kayıtta da).
    expect(applySeasonWages(loaded)).toEqual({ changed: 0, userCount: 0, userDelta: 0 });
    expect(applySeasonWages(g)).toEqual({ changed: 0, userCount: 0, userDelta: 0 });
    expect(hashGame(loaded)).toBe(hashGame(g));
    const twice = deserializeGame(serializeGame(deserializeGame(serializeGame(loaded))));
    playTo(twice, 2027, 8, 30);
    playTo(g, 2027, 8, 30);
    let same = 0;
    entries.forEach((e, i) => {
      const p = find(twice, e);
      const kept = p.contract !== null && p.contract.start === snap[i]!.start && (p.loan ? p.loan.from : p.clubId) === snap[i]!.club;
      if (kept) {
        // Aynı kulüp ve aynı sözleşme: kayıttan yüklemek ücreti kaydırmaz.
        same++;
        expect(p.contract!.wage, `${e.first} ${e.last}`).toBe(wages[i]);
      } else {
        // 30 Ağustos'a kadar olağan bir YZ transferi oyuncuyu götürdüyse yeni sözleşmenin ücreti geçerlidir.
        expect(p.contract!.start).not.toBe(snap[i]!.start);
        expect(p.contract!.steps).toEqual([]);
        expect(p.contract!.wage).toBe(wageInSeason(p.contract!, 2027));
      }
    });
    expect(same).toBeGreaterThanOrEqual(4);
    expect(hashGame(twice)).toBe(hashGame(g));
  }, 120000);
});

describe('yeni sözleşme ve transfer sonrası eski tarife geri gelmez', () => {
  it('yenileme (kullanıcı komutu): yeni sözleşme sabit ücretlidir ve açıklanan sözleşme yürürlükten kalkar', () => {
    const g = newGame(SEED, TS);
    const pinna = named(g, 'Vagner Pinna');
    play(g, 20);
    const low = renewContract(g, pinna.id, simpleTerms(1, 3, pinna.contract!.role));
    expect(renewContract(g, pinna.id, low.ask!).accepted).toBe(true);
    const signed = pinna.contract!.wage;
    const start = pinna.contract!.start;
    expect(start).toBe(g.today);
    expect(pinna.contract).toMatchObject({ steps: [], disclosed: false, agentBp: 0, option: 0, wageSeason: 2026 });
    // Açıklanan sözleşme artık yürürlükte değil: künyedeki açıklama geçmiş bilgisidir.
    const view = runQuery(g, 'player', { id: pinna.id });
    expect(view.data!.dealWage).toMatchObject({ inForce: false, weekly: signed, disclosed: null });
    expect(view.contract).toMatchObject({ wage: signed, steps: [], next: null, disclosed: false });
    for (const [y, m, d] of [[2027, 7, 1], [2027, 8, 30]] as const) {
      playTo(g, y, m, d);
      // Sonradan başka kulübe gitse de eski tarife hiçbir sözleşmede yeniden belirmez.
      expect(pinna.contract!.steps).toEqual([]);
      expect(pinna.contract!.disclosed).toBe(false);
      if (pinna.contract!.start === start) expect(pinna.contract!.wage).toBe(signed);
    }
  }, 120000);

  it('sezon devrinden hemen önce imzalanan yenileme: 1 Temmuz ve 30 Ağustos 2027\'de imzalanan ücret sürer', () => {
    const g = newGame(SEED, 5);
    playTo(g, 2027, 6, 20);
    const batagav = named(g, 'Arseniy Batagav');
    expect(batagav.clubId).toBe(TS);
    // Eski sözleşmenin tarifesi 1 Temmuz'da artış öngörüyordu.
    expect(nextWageStep(batagav.contract!, 2026)).toEqual({ season: 2027, wage: expected(entryOf('Arseniy Batagav'), 2027) });
    const club = g.clubs[TS]!;
    signRenewal(g, batagav, club, standardTerms(g, batagav, club, 3, batagav.contract!.role));
    const signed = batagav.contract!.wage;
    const start = batagav.contract!.start;
    expect(batagav.contract).toMatchObject({ steps: [], disclosed: false, wageSeason: 2026 });
    playTo(g, 2027, 7, 1);
    expect(batagav.contract).toMatchObject({ start, wage: signed, steps: [], wageSeason: 2027 });
    playTo(g, 2027, 8, 30);
    expect(batagav.contract!.steps).toEqual([]);
    if (batagav.contract!.start === start) expect(batagav.contract!.wage).toBe(signed);
  }, 120000);

  it('transfer: yeni kulübün sözleşmesi geçerlidir; eski kulübün tarifesi sezon devrinde uygulanmaz', () => {
    const g = newGame(SEED, 5);
    play(g, 10);
    const saviola = named(g, 'Noah Saviola');
    const buyer = g.clubs[GS]!;
    executeTransfer(g, saviola, buyer, cashDeal(1_000_000), standardTerms(g, saviola, buyer, 4));
    const signed = saviola.contract!.wage;
    expect(saviola.contract).toMatchObject({ steps: [], disclosed: false, agentBp: 0 });
    expect(signed).not.toBe(expected(entryOf('Noah Saviola'), 2027));
    playTo(g, 2027, 7, 1);
    if (saviola.clubId === GS && saviola.contract!.steps.length === 0) expect(saviola.contract!.wage).toBe(signed);
    expect(saviola.contract?.disclosed ?? false).toBe(false);
    // Hiçbir yeni sözleşme başkasının tarifesini taşımaz: tarife yalnızca kariyer başındaki açıklanan sözleşmededir.
    for (const p of g.players) {
      if (p.contract && p.contract.steps.length > 0) expect(p.contract.start).toBe(g.meta.startDay);
      if (p.contract?.disclosed) expect(p.contract.start).toBe(g.meta.startDay);
    }
  }, 120000);
});

describe('kadro, finans, transfer, bütçe ve oyuncu profili aynı yürürlükteki sözleşmeyi okur', () => {
  it('kullanıcının kulübünde iki tarihte bütün görünümler yeni ücreti gösterir; imza parası yeniden ödenmez', () => {
    const g = newGame(SEED, GS);
    const club = g.clubs[GS]!;
    const mine = entries.filter((e) => find(g, e).clubId === GS);
    expect(mine.length).toBe(2);
    // İlk sezonda imza paralı bir yenileme: imza parası imza günü bir kez ödenir.
    play(g, 15);
    const other = g.players.find((p) => p.clubId === GS && !p.loan && !p.contract!.disclosed && p.contract!.role >= 2)!;
    const ask = renewContract(g, other.id, simpleTerms(1, 3, other.contract!.role)).ask!;
    const paid = club.fin.ledger[L.signing]!;
    expect(renewContract(g, other.id, { ...ask, signing: 250_000 }).accepted).toBe(true);
    expect(club.fin.ledger[L.signing]! - paid).toBe(250_000);
    expect(other.contract!.signing).toBe(250_000);
    const signingAfterDeal = club.fin.ledger[L.signing]!;
    stayTo(g, 2027, 6, 30);
    const signingAtSeasonEnd = club.fin.ledger[L.signing]!;
    const before = new Map(mine.map((e) => [e, find(g, e).contract!.wage]));
    expect(signingAtSeasonEnd).toBe(signingAfterDeal);

    for (const [y, m, d] of [[2027, 7, 1], [2027, 8, 30]] as const) {
      stayTo(g, y, m, d);
      expect(g.user.clubId).toBe(GS);
      const squad = runQuery(g, 'squad', {});
      const finance = runQuery(g, 'finance', {});
      const offers = runQuery(g, 'offers', {});
      for (const e of mine) {
        const p = find(g, e);
        expect(p.clubId).toBe(GS);
        expect(p.contract!.disclosed).toBe(true);
        const wage = expected(e, 2027);
        const view = runQuery(g, 'player', { id: p.id });
        // Oyuncu profili.
        expect(view.contract).toMatchObject({ wage, wageSeason: 2027, disclosed: true });
        expect(view.contract!.steps).toEqual(p.contract!.steps);
        expect(view.data!.dealWage).toMatchObject({ weekly: wage, inForce: true, season: 2027 });
        expect(view.data!.dealWage!.disclosed).toBe(e.deal!.wages!.find((w) => w.season === 2027)!.wage);
        expect(view.data!.deal).toMatchObject({ cur: 'TRY', rate: DEFAULT_PACK.rates!.TRY, rateDate: DEFAULT_PACK.ratesDate });
        // Yenileme talebi ayrı bir sayıdır ve yürürlükteki ücretten türer (eski sezonun ücretinden değil).
        expect(view.renewal!.demand).toBeGreaterThanOrEqual(Math.round(wage * 0.9));
        // Kadro satırı.
        expect(squad.players.find((r) => r.id === p.id)!.wage).toBe(wage);
      }
      // Finans, transfer ve kadro ekranı aynı maaş yükünü gösterir; yük sözleşmelerin toplamıdır.
      const bill = wageBill(g, club);
      let sum = 0;
      for (const p of g.players) if (p.clubId === GS && p.contract && !p.loan) sum += p.contract.wage;
      // Rezerv (kadro dışı) oyuncuların ücreti de yüke girer.
      for (const p of club.reserve) if (p.contract) sum += p.contract.wage;
      expect(finance.wageBill).toBe(bill);
      expect(offers.wageBill).toBe(bill);
      expect(squad.wageBill).toBe(bill);
      if (club.loanedOut.length === 0 && !g.players.some((p) => p.clubId === GS && p.loan)) expect(bill).toBe(sum);
      // Bütçe yükün altında kalmaz; doğrulanmış ücret bütçeye uydurulmaz.
      expect(finance.wageBudget).toBeGreaterThanOrEqual(bill);
      // İmza parası yeni sezonda yeniden ödenmedi: geçen sezonun defterinde durur.
      expect(club.fin.ledger[L.signing]).toBe(0);
      expect(club.fin.prev[L.signing]).toBe(signingAtSeasonEnd);
      expect(finance.ledger[L.signing]).toBe(0);
    }
    // Kullanıcı ücret değişiminden haberdar edilir: sayı ve haftalık yük farkı sözleşmelerden hesaplanır.
    const note = runQuery(g, 'inbox', {}).find((i) => i.key === 'inbox.seasonWages')!;
    // Güce göre kesilen başlangıç kadrosunda (V4.1) kulübün açıklanmış ücretli öteki oyuncuları da kadrodadır; bildirim onları da sayar.
    const extra = g.players.filter((p) => p.clubId === GS && p.contract?.disclosed && p.data && !mine.some((e) => find(g, e) === p))
      .map((p) => [...keys].find(([, k]) => k === p.data!.key)![0]).filter((e) => e.deal !== undefined && (e.deal.wages?.length ?? 0) > 1 && expected(e, 2027) !== expected(e, 2026));
    let delta = 0;
    for (const e of [...mine, ...extra]) delta += expected(e, 2027) - (before.get(e) ?? expected(e, 2026));
    expect(note.params).toEqual({ count: mine.length + extra.length, amount: delta });
    expect(delta).toBeGreaterThan(0);
  }, 120000);

  it('sezon devri günü maaş ödemesi yeni sezonun yüküyle yazılır', () => {
    const g = newGame(SEED, GS);
    stayTo(g, 2027, 7, 1);
    expect(g.user.clubId).toBe(GS);
    const club = g.clubs[GS]!;
    // 1 Temmuz: sezon devri (defter sıfırlanır) ardından ay başı ödemesi; kullanıcının kulübünde gün içinde başka sözleşme değişmez.
    expect(club.fin.ledger[L.wages]).toBe(Math.round(((wageBill(g, club) + staffWages(club)) * 52) / 12));
  }, 120000);

  it('bütçe baskısı doğrulanmış ücreti kesmez: maaş bütçesi yükün altına inse de sözleşme tarifesinde kalır', () => {
    const g = newGame(SEED, 5);
    playTo(g, 2027, 7, 1);
    const club = g.clubs[TS]!;
    club.fin.stress = 2;
    setBudgets(g, club);
    expect(club.fin.wageBudget).toBeLessThan(wageBill(g, club));
    play(g, 45);
    for (const e of entries) {
      const p = find(g, e);
      if (p.contract?.disclosed) expect(p.contract.wage).toBe(wageInSeason(p.contract, 2027));
    }
  }, 120000);
});

describe('menajer ücreti ve uzatma opsiyonu ayrı işlenir', () => {
  it('menajer ücreti maaş yüküne girmez; ayrı gider kalemi olarak ay başında yazılır', () => {
    const g = newGame(SEED, 5);
    const club = g.clubs[TS]!;
    const batagav = named(g, 'Arseniy Batagav');
    expect(batagav.contract!.agentBp).toBe(480);
    expect(agentFee(batagav.contract!)).toBe(Math.round((batagav.contract!.wage * 4.8) / 100));
    let sumWages = 0;
    let sumAgents = 0;
    for (const p of [...g.players, ...club.reserve]) {
      if (p.clubId !== TS || !p.contract) continue;
      sumWages += p.contract.wage;
      sumAgents += agentFee(p.contract);
    }
    expect(sumAgents).toBeGreaterThan(0);
    expect(agentBill(g, club)).toBe(sumAgents);
    expect(wageBill(g, club)).toBe(sumWages);
    const wagesBefore = club.fin.ledger[L.wages]!;
    const agentsBefore = club.fin.ledger[L.agent]!;
    monthlyFinance(g);
    expect(club.fin.ledger[L.agent]! - agentsBefore).toBe(Math.round((sumAgents * 52) / 12));
    expect(club.fin.ledger[L.wages]! - wagesBefore).toBe(Math.round(((sumWages + staffWages(club)) * 52) / 12));
    // Menajer payı olmayan kulüpte kalem sıfır kalır.
    const none = g.clubs.find((c) => agentBill(g, c) === 0)!;
    expect(none.fin.ledger[L.agent]).toBe(0);
    expect(runQuery(g, 'player', { id: batagav.id }).contract).toMatchObject({ agentBp: 480, agentFee: agentFee(batagav.contract!) });
  });

  it('kullanıcı opsiyonu kullanır: aynı sözleşme uzar, tarife sürer, imza parası ödenmez; opsiyon bir kez kullanılır', () => {
    const g = newGame(SEED, TS);
    const club = g.clubs[TS]!;
    const batagav = named(g, 'Arseniy Batagav');
    const c = batagav.contract!;
    expect(c.option).toBe(1);
    const end = toYmd(c.end).year;
    const signing = club.fin.ledger[L.signing]!;
    const start = c.start;
    extendByOption(g, batagav.id);
    expect(toYmd(batagav.contract!.end).year).toBe(end + 1);
    expect(batagav.contract).toMatchObject({ option: 0, start, disclosed: true, wage: expected(entryOf('Arseniy Batagav'), 2026) });
    expect(batagav.contract!.steps.length).toBeGreaterThan(1);
    expect(club.fin.ledger[L.signing]).toBe(signing);
    expect(reasonOf(() => extendByOption(g, batagav.id))).toBe('noOption');
    expect(runQuery(g, 'player', { id: batagav.id }).contract!.option).toBe(0);
    playTo(g, 2027, 7, 1);
    expect(batagav.clubId).toBe(TS);
    expect(batagav.contract!.wage).toBe(expected(entryOf('Arseniy Batagav'), 2027));
  }, 120000);

  it('YZ kulübü tutmak istediği oyuncuda opsiyonu kullanır; opsiyonu duran oyuncuyla ön anlaşma yapılamaz', () => {
    const g = newGame(SEED, 5);
    const eski = named(g, 'Mustafa Eskihelleç');
    const c = eski.contract!;
    expect(c).toMatchObject({ option: 1, disclosed: true });
    expect(toYmd(c.end)).toEqual({ year: 2027, month: 6, day: 30 });
    const start = c.start;
    playTo(g, 2027, 2, 10);
    expect(eski.clubId).toBe(TS);
    expect(eski.contract!.start).toBe(start);
    expect(runQuery(g, 'player', { id: eski.id }).market!.canPre).toBe(false);
    expect(reasonOf(() => makeOffer(g, eski.id, { kind: 'pre' }))).toBe('clubOption');
    playTo(g, 2027, 7, 1);
    // Kulüp oyuncuyu tuttu (aynı sözleşme): bitiş bir yıl ileri gitmiş, opsiyon tükenmiş, ücret son basamakta kalmıştır.
    expect(eski.clubId).toBe(TS);
    expect(eski.contract!.start).toBe(start);
    expect(toYmd(eski.contract!.end).year).toBe(2028);
    expect(eski.contract!.option).toBe(0);
    expect(eski.contract!.wage).toBe(wageInSeason(eski.contract!, 2027));
    expect(eski.contract!.wage).toBe(expected(entryOf('Mustafa Eskihelleç'), 2026));
    expect(stateProblems(g)).toEqual([]);
  }, 120000);

  it('fesih bedeli kalan sürenin tarifesinden hesaplanır', () => {
    const g = newGame(SEED, TS);
    const pinna = named(g, 'Vagner Pinna');
    const cost = releaseCost(g, pinna);
    pinna.contract = { ...pinna.contract!, steps: [] };
    // Artan tarifede kalan ücret, bugünkü ücretin kalan süreyle çarpımından büyüktür.
    expect(cost).toBeGreaterThan(releaseCost(g, pinna));
  });
});
