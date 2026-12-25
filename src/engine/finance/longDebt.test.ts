/** Uzun vadeli (yapılandırılmış) borç: aylık ödeme, bütçe planı, kredi sınırı, sahibin kararı, erken ödeme, paketten yükleme. */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { validatePack, type DataPack } from '../datapack/schema';
import { EngineError } from '../model/errors';
import { stateProblems } from '../model/integrity';
import type { Club, GameState } from '../model/state';
import { deserializeGame, serializeGame } from '../save/save';
import { createGame, previewClubs } from '../sim/newGame';
import { newDebtFreeGame, newGame as packGame, play } from '../testkit';
import { clubView } from '../views/comp';
import { financeView } from '../views/money';
import { repayLoan, takeLoan } from './commands';
import { debtLimit, debtPayment, expectedIncome, monthlyFinance, rolloverFinance, setBudgets, wageBill } from './finance';
import { emptyLedger, L, ledgerExpense, ledgerIncome } from './ledger';
import { annualIncome } from './income';
import { longDebtCapped, longDebtDue, longDebtLoad, longDebtYear } from './longDebt';
import { OWNER_REASON, ownerInbox, settleOwner } from './owner';

const F = BALANCE.finance;
const E = 100_000_000;

/** Paketin bütün kulüpleri: ülke zenginliği ve kulüp kaydı. */
function packTeams(pack: DataPack) {
  return pack.nations.flatMap((n) => [...n.leagues.flatMap((l) => l.teams ?? []), ...(n.light?.teams ?? [])].map((team) => ({ wealth: n.wealth, team })));
}

/** Yerleşik paketin borçsuz kopyası: sınamalar pakete işlenmiş gerçek borçlara değil kendi yazdıkları borca bakar. */
function debtFreePack(): DataPack {
  const pack = JSON.parse(JSON.stringify(DEFAULT_PACK)) as DataPack;
  for (const { team } of packTeams(pack)) delete team.debt;
  return pack;
}
const PLAIN = debtFreePack();
const newGame = (seed: string): GameState => createGame({ seed, managerName: 'Test', clubId: 0, pack: PLAIN });

/** Aynı dünyanın iki kopyası: ikincisinde yalnız `id` kulübünün gelirinin `share` katı uzun vadeli borcu var. */
function pair(seed: string, id: number, share: number): { plain: GameState; g: GameState; a: Club; b: Club; e: number } {
  const plain = newGame(seed);
  const g = newGame(seed);
  const e = expectedIncome(g, g.clubs[id]!);
  g.clubs[id]!.fin.longDebt = Math.round(e * share);
  return { plain, g, a: plain.clubs[id]!, b: g.clubs[id]!, e };
}

/** Kulübün borç ve kasa dışındaki mali durumu (iki kopyayı karşılaştırmak için). */
function others(g: GameState, id: number): unknown {
  return JSON.parse(JSON.stringify(g.clubs.filter((c) => c.id !== id).map((c) => c.fin)));
}

describe('uzun vadeli borç: ödeme planı', () => {
  it('paketteki hiçbir gerçek borç kendiliğinden büyümez ve hiçbir kulübü bütçesiz başlatmaz', () => {
    const g = createGame({ seed: 'paket-borc', managerName: 'Test', clubId: 0, nations: [0, 1, 2, 3, 4, 5] });
    const owing = g.clubs.filter((c) => c.fin.longDebt > 0);
    expect(owing.length).toBeGreaterThan(100);
    for (const c of owing) {
      const e = expectedIncome(g, c);
      expect(c.fin.longDebt / e, c.short).toBeLessThan(F.longDebtCap / F.longDebtRate);
      expect(longDebtDue(c.fin.longDebt, e).added, c.short).toBe(0);
      expect(c.fin.transferBudget, c.short).toBeGreaterThan(0);
    }
  });

  it('borç yoksa her şey 0; olağan borçta yıllık yük borcun faiz + anapara payıdır', () => {
    expect(longDebtDue(0, E)).toEqual({ interest: 0, principal: 0, added: 0 });
    expect(longDebtYear(0, E)).toEqual({ interest: 0, principal: 0 });
    expect(longDebtLoad(0, E)).toBe(0);
    const debt = E;
    const due = longDebtDue(debt, E);
    expect(due).toEqual({ interest: Math.round((debt * F.longDebtRate) / 12), principal: Math.round((debt * F.longDebtRepay) / 12), added: 0 });
    const load = longDebtLoad(debt, E) / debt;
    expect(load).toBeGreaterThan((F.longDebtRate + F.longDebtRepay) * 0.95);
    expect(load).toBeLessThan(F.longDebtRate + F.longDebtRepay);
  });

  it('yıllık ödeme gelir sınırını aşmaz; sığmayan faiz silinmez, borca eklenir', () => {
    const cap = Math.round((E * F.longDebtCap) / 12);
    // Faiz sınıra sığar, anapara kısalır.
    const heavy = longDebtDue(3 * E, E);
    expect(heavy.interest + heavy.principal).toBe(cap);
    expect(heavy.principal).toBeGreaterThan(0);
    expect(heavy.added).toBe(0);
    // Faiz tek başına sınırı aşar: borç büyür.
    const crushing = longDebtDue(8 * E, E);
    expect(crushing).toEqual({ interest: cap, principal: 0, added: Math.round((8 * E * F.longDebtRate) / 12) - cap });
    expect(crushing.added).toBeGreaterThan(0);
    expect(longDebtLoad(8 * E, E)).toBe(12 * cap);
  });

  it('olağan gidişte borç büyümez: paketteki en ağır borçta ve gelirin yarıya indiği yılda bile küçülür', () => {
    // Paketteki borçların başlangıç gelirine oranı (paket boşsa sınama yalnız uydurma oranlarla sürer).
    const oran = packTeams(DEFAULT_PACK).filter((x) => x.team.debt).map((x) => x.team.debt!.amount / annualIncome(x.team.rep!, x.wealth));
    const worst = Math.max(3, ...oran);
    expect(worst).toBeLessThan(3.5);
    for (const income of [E, E * 0.5]) {
      const due = longDebtDue(worst * E, income);
      expect(due.added).toBe(0);
      expect(due.principal).toBeGreaterThan(0);
    }
  });

  it('ödeme gelir sınırındayken erken ödeme yükü değiştirmez; eşik, ödemenin azalmaya başladığı borçtur', () => {
    const cap = Math.round((E * F.longDebtCap) / 12);
    const edge = longDebtCapped(3 * E, E);
    expect(edge).toBeGreaterThan(2 * E);
    expect(edge).toBeLessThan(3 * E);
    // Eşiğin üstünde aylık ödeme ve yıllık yük aynıdır, altında azalır (yuvarlama payı: birkaç avro).
    expect(longDebtLoad(2.7 * E, E)).toBe(longDebtLoad(3 * E, E));
    for (const [debt, same] of [[edge + 1000, true], [edge - 1000, false]] as const) {
      const due = longDebtDue(debt, E);
      expect(due.interest + due.principal === cap).toBe(same);
    }
    expect(longDebtCapped(edge - 1000, E)).toBe(0);
    expect(longDebtCapped(E, E)).toBe(0);
    expect(longDebtCapped(0, E)).toBe(0);
  });

  it('küçülen borç en az anapara sayesinde tam sıfıra iner', () => {
    let debt = Math.round(E * 0.02);
    let months = 0;
    while (debt > 0 && months < 120) {
      const due = longDebtDue(debt, E);
      debt += due.added - due.principal;
      months++;
    }
    expect(debt).toBe(0);
    expect(months).toBeLessThanOrEqual(49);
  });
});

describe('uzun vadeli borç: kulüp maliyesi', () => {
  it('ay başında faiz ve anapara gider kalemlerine yazılır, anapara borçtan düşer; öteki kulüpler bit bit aynı kalır', () => {
    const { plain, g, a, b } = pair('uzun-borc', 0, 1);
    const debt = b.fin.longDebt;
    const due = longDebtDue(debt, expectedIncome(g, b));
    monthlyFinance(plain);
    monthlyFinance(g);
    expect(b.fin.ledger[L.interest]).toBe(a.fin.ledger[L.interest]! + due.interest);
    expect(b.fin.ledger[L.principal]).toBe(due.principal);
    expect(b.fin.longDebt).toBe(debt - due.principal);
    expect(b.fin.balance).toBe(a.fin.balance - due.interest - due.principal);
    // Banka kredisi değildir: kredi borcu ve kredi ödemesi değişmez.
    expect(b.fin.debt).toBe(0);
    expect(debtPayment(g, b)).toEqual({ interest: 0, principal: 0 });
    expect(others(g, 0)).toEqual(others(plain, 0));
  });

  it('on iki ayın ödemesi, planın söylediği tutardır', () => {
    const g = newGame('uzun-yil');
    const club = g.clubs[0]!;
    const e = expectedIncome(g, club);
    club.fin.longDebt = Math.round(e * 1.5);
    const before = club.fin.longDebt;
    const year = longDebtYear(before, e);
    const ref = newGame('uzun-yil');
    for (let i = 0; i < 12; i++) {
      monthlyFinance(g);
      monthlyFinance(ref);
    }
    expect(before - club.fin.longDebt).toBe(year.principal);
    expect(ref.clubs[0]!.fin.balance - club.fin.balance).toBeGreaterThanOrEqual(year.interest + year.principal);
  });

  it('bütçe planı yıllık yükü görür: transfer ve maaş bütçesi daralır, borç büyüdükçe (sınıra kadar) daha çok; borçsuz kulüp aynıdır', () => {
    const at = (share: number) => {
      const { g, b, e } = pair('uzun-butce', 0, share);
      // Maaş yükü sürdürülebilir bütçenin altında olsun ki bütçe yükten değil gelirden kurulsun.
      for (const p of g.players) if (p.clubId === b.id && p.contract) p.contract.wage = Math.round(p.contract.wage * 0.5);
      setBudgets(g, b);
      return { transfer: b.fin.transferBudget, wage: b.fin.wageBudget, limit: debtLimit(g, b), load: longDebtLoad(b.fin.longDebt, e), rest: others(g, 0) };
    };
    const rows = [0, 0.7, 1.4, 2.1].map(at);
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i]!.transfer).toBeLessThan(rows[i - 1]!.transfer);
      expect(rows[i]!.wage).toBeLessThan(rows[i - 1]!.wage);
      // Kredi sınırı büyük kulüpte 5 milyonluk adımla yuvarlanır: komşu iki satır aynı basamağa düşebilir, uçlar düşemez.
      expect(rows[i]!.limit).toBeLessThanOrEqual(rows[i - 1]!.limit);
      expect(rows[i]!.limit).toBeGreaterThan(rows[0]!.limit * 0.85);
      expect(rows[i]!.rest).toEqual(rows[0]!.rest);
      // Maaş bütçesinden kesilen, yükün `wageHeadroom` payı kadardır; fark en çok bir yuvarlama adımıdır (haftalık bütçe).
      const cut = rows[0]!.wage - rows[i]!.wage;
      expect(Math.abs(cut - (rows[i]!.load * F.wageHeadroom) / 52)).toBeLessThanOrEqual(50_000);
    }
    expect(rows[3]!.limit).toBeLessThan(rows[0]!.limit);
  });

  it('büyük borç tek başına baskı ya da kriz ilan ettirmez (kredi eşiği değildir)', () => {
    const { g, b } = pair('uzun-esik', 0, 3);
    rolloverFinance(g);
    expect(b.fin.stress).toBe(0);
    expect(b.fin.ownerNote!.reasons).not.toContain(OWNER_REASON.debt);
  });

  it('düzenli geliri giderini karşılamayan kulüpte borcun anaparası da hesaba katılır', () => {
    const at = (share: number) => {
      const { g, b, e } = pair('uzun-acik', 0, share);
      b.fin.ledger = emptyLedger();
      b.fin.ledger[L.tv] = Math.round(e);
      b.fin.ledger[L.operations] = Math.round(e * 1.1);
      b.fin.balance = Math.round(e * 0.12);
      rolloverFinance(g);
      return b.fin.stress;
    };
    // Kasa (%12) açığı (%10) taşır; anaparayla (%2,5) birlikte taşıyamaz: baskı bir sezon önceden ilan edilir.
    expect(at(0)).toBe(0);
    expect(at(1.25)).toBe(1);
  });

  it('sahip tavanı aşan kasayı cebine koymaz, borca yatırır: kasadan çıkan tutar borçsuz kulüptekiyle aynıdır', () => {
    const { plain, g, a, b, e } = pair('uzun-sahip', 0, 1);
    a.fin.balance = b.fin.balance = Math.round(e * 1.4);
    rolloverFinance(plain);
    rolloverFinance(g);
    const took = a.fin.ownerNote!.take;
    expect(took).toBeGreaterThan(0);
    expect(b.fin.ownerNote).toMatchObject({ take: 0, repaid: took });
    expect(b.fin.ownerNote!.reasons).toContain(OWNER_REASON.longDebt);
    expect(b.fin.longDebt).toBe(Math.round(e) - took);
    expect(b.fin.balance).toBe(a.fin.balance);
    // Borç fazladan küçükse kalan yine çekilir.
    const small = pair('uzun-sahip', 0, 0.01);
    small.b.fin.balance = Math.round(e * 1.4);
    rolloverFinance(small.g);
    expect(small.b.fin.longDebt).toBe(0);
    expect(small.b.fin.ownerNote!.take + small.b.fin.ownerNote!.repaid).toBe(took);
    // Çekilen ve borca yatırılan tutar defterde kendi kaleminde görünür.
    expect(b.fin.prev[L.principal]).toBe(took);
    expect(b.fin.prev[L.otherOut]).toBe(0);
    expect(small.b.fin.prev[L.principal]).toBe(small.b.fin.ownerNote!.repaid);
    // Kullanıcıya bildirilir.
    b.fin.ownerNote!.season = g.season;
    ownerInbox(g);
    expect(g.inbox.some((m) => m.key === 'inbox.ownerRepaid' && m.params.amount === took)).toBe(true);
  });
});

describe('defter kasayı anlatır', () => {
  it('gelir − gider her ay ve her sezon kasadaki değişimdir: borç ödemesi, kredi, erken ödeme ve sahibin yatırdığı dahil', () => {
    // Paketin gerçek borçlarıyla kurulan dünya; kullanıcı borçlu bir kulübü yönetir.
    const g = packGame('defter-kasa', 1);
    const me = g.clubs[1]!;
    expect(me.fin.longDebt).toBeGreaterThan(0);
    const season = g.season;
    // İlk ay kapanışına kadar oynanır; sonrası kapanıştan kapanışa izlenir.
    play(g, 40);
    const from = g.clubs.map((c) => c.fin.months.length - 1);
    takeLoan(g, 3_000_000);
    repayLoan(g, 5_000_000);
    expect(me.fin.ledger[L.loan]).toBe(3_000_000);
    expect(me.fin.ledger[L.principal]).toBeGreaterThanOrEqual(5_000_000);
    // Biri sahibin tavanını aşan, biri tabanının altına inen iki borçlu kulüp de devirden geçsin.
    const rich = g.clubs[2]!;
    const poor = g.clubs[3]!;
    rich.fin.balance += 4 * expectedIncome(g, rich);
    poor.fin.balance -= 2 * expectedIncome(g, poor);
    const skip = new Set([2, 3]);
    let guard = 0;
    while (g.season === season && guard++ < 60) {
      g.clubs[g.user.clubId]!.board.confidence = 100;
      play(g, 7);
    }
    expect(g.season).toBe(season + 1);
    expect(rich.fin.ownerNote!.repaid).toBeGreaterThan(0);
    expect(rich.fin.prev[L.principal]).toBeGreaterThanOrEqual(rich.fin.ownerNote!.repaid);
    expect(poor.fin.ownerNote!.loan).toBeGreaterThan(0);
    expect(poor.fin.prev[L.loan]).toBeGreaterThanOrEqual(poor.fin.ownerNote!.loan);
    let checked = 0;
    g.clubs.forEach((c, id) => {
      const months = c.fin.months;
      // Kasası elle değiştirilen iki kulüpte o ayın farkı elle eklenen tutardır: sonraki aydan başlanır.
      for (let i = Math.max(1, from[id]! + (skip.has(id) ? 2 : 1)); i < months.length; i++) {
        expect(months[i]!.income - months[i]!.expense, `kulüp ${id} ay ${i}`).toBe(months[i]!.balance - months[i - 1]!.balance);
        checked++;
      }
    });
    expect(checked).toBeGreaterThan(g.clubs.length * 9);
    // Ekrandaki sezon neti de aynı toplamdır.
    const view = financeView(g);
    expect(view.prevIncome - view.prevExpense).toBe(ledgerIncome(me.fin.prev) - ledgerExpense(me.fin.prev));
    expect(view.prev[L.principal]).toBeGreaterThan(5_000_000);
  }, 120_000);
});

describe('sahibin kararının iletileri', () => {
  /** Kasası tavanın `over` × gelir üstünde, satış kazancı `sales` × gelir, borcu `share` × gelir olan kullanıcı kulübünün iletileri. */
  function letters(share: number, over: number, sales: number): { keys: string[]; params: Record<string, unknown>[] } {
    const { g, b, e } = pair('uzun-ileti', 0, share);
    b.fin.balance = Math.round(e * (F.ownerCap + over));
    b.fin.ledger = emptyLedger();
    b.fin.ledger[L.sales] = Math.round(e * sales);
    g.inbox = [];
    settleOwner(g, b, debtLimit(g, b), 0.5);
    ownerInbox(g);
    return { keys: g.inbox.map((m) => m.key), params: g.inbox.map((m) => m.params) };
  }

  it('hiçbir ileti "0 çekti" ya da "0 kaldı" demez; borca yatırılanla çekilen birbirini yalanlamaz', () => {
    // Borçlu kulüp, satış kazancı var: fazla borca gider, kazanç kasada kalır.
    expect(letters(3, 0.4, 0.2).keys.sort()).toEqual(['inbox.ownerKept', 'inbox.ownerRepaid']);
    // Borçsuz kulüp: satış kazancıyla ve kazançsız.
    expect(letters(0, 0.4, 0.2).keys).toEqual(['inbox.ownerTook']);
    expect(letters(0, 0.4, 0).keys).toEqual(['inbox.ownerDrew']);
    // Fazla satış kazancından küçük: çekilen de yatırılan da yok.
    expect(letters(3, 0.1, 0.5).keys).toEqual(['inbox.ownerKept']);
    // Borç fazladan küçük: bir kısmı borca, kalanı sahibe.
    expect(letters(0.05, 0.4, 0).keys.sort()).toEqual(['inbox.ownerDrew', 'inbox.ownerRepaid']);
    for (const [share, over, sales] of [[3, 0.4, 0.2], [0, 0.4, 0.2], [0, 0.4, 0], [3, 0.1, 0.5], [0.05, 0.4, 0]] as const) {
      for (const p of letters(share, over, sales).params) for (const v of Object.values(p)) expect(v).toBeGreaterThan(0);
    }
  });
});

describe('uzun vadeli borç: erken ödeme', () => {
  const reason = (fn: () => void): string => {
    try {
      fn();
    } catch (err) {
      return err instanceof EngineError ? String(err.params?.reason) : 'x';
    }
    return '';
  };

  it('"Borç öde" önce krediyi, kalanıyla uzun vadeli borcu azaltır; borçtan ve kasadan fazlası ödenmez', () => {
    const { g, b, e } = pair('uzun-erken', 0, 0.5);
    b.fin.balance = Math.round(e);
    takeLoan(g, 1_000_000);
    const long = b.fin.longDebt;
    const cash = b.fin.balance;
    repayLoan(g, 400_000);
    expect(b.fin).toMatchObject({ debt: 600_000, longDebt: long, balance: cash - 400_000 });
    repayLoan(g, 1_000_000);
    expect(b.fin).toMatchObject({ debt: 0, longDebt: long - 400_000, balance: cash - 1_400_000 });
    b.fin.balance = 10;
    expect(reason(() => repayLoan(g, 1_000_000))).toBe('cash');
    b.fin.balance = Math.round(e);
    repayLoan(g, 1e12);
    expect(b.fin).toMatchObject({ debt: 0, longDebt: 0, balance: Math.round(e) - (long - 400_000) });
    expect(reason(() => repayLoan(g, 1))).toBe('noDebt');
  });

  it('ödeme sınırdaysa ekran eşiği verir; eşiğin altına inince uyarı kalkar ve yük azalır', () => {
    const { g, b, e } = pair('uzun-sinir', 0, 3);
    b.fin.balance = Math.round(2 * e);
    const before = financeView(g);
    expect(before.longCapped).toBe(longDebtCapped(b.fin.longDebt, e));
    expect(before.longCapped).toBeGreaterThan(0);
    repayLoan(g, Math.round(e * 0.2));
    const still = financeView(g);
    expect([still.longYear, still.debtLimit, still.longCapped]).toEqual([before.longYear, before.debtLimit, before.longCapped]);
    // Ekranın söylediği kadar daha ödenince ödeme azalmaya başlar.
    repayLoan(g, still.longDebt - still.longCapped + 1000);
    const after = financeView(g);
    expect(after.longCapped).toBe(0);
    expect(after.longYear).toBeLessThan(before.longYear);
  });

  it('erken ödeme yıllık yükü azaltır, bütçeyi açar', () => {
    const { g, b, e } = pair('uzun-erken', 0, 1);
    const before = financeView(g).longYear;
    b.fin.balance = Math.round(e);
    repayLoan(g, Math.round(e * 0.3));
    const after = financeView(g).longYear;
    expect(before - after).toBeGreaterThan(e * 0.3 * (F.longDebtRate + F.longDebtRepay) * 0.9);
  });
});

describe('uzun vadeli borç: paket, görünüm ve kayıt', () => {
  it('borçsuz test oyunu, borçları silinmiş paketle kurulan dünyanın aynısıdır', () => {
    const a = newDebtFreeGame('borcsuz-dunya');
    const b = newGame('borcsuz-dunya');
    expect(JSON.stringify([a.clubs, a.players, a.comps])).toBe(JSON.stringify([b.clubs, b.players, b.comps]));
  });

  /** Yerleşik paketin kopyası: ilk ligin ilk kulübüne ve bir hafif ülkenin ilk kulübüne borç yazılır (uydurma tutar). */
  function debtPack(): DataPack {
    const pack = debtFreePack();
    pack.nations[0]!.leagues[0]!.teams![0]!.debt = { amount: 123_456_789, src: 'derleme', date: '2026-05-31' };
    return pack;
  }

  it('paketteki borç doğrulanır: tam sayı avro, geçerli tarih, listede olan kaynak', () => {
    const pack = debtPack();
    const team = () => pack.nations[0]!.leagues[0]!.teams![0]!;
    expect(validatePack(pack).nations[0]!.leagues[0]!.teams![0]!.debt).toEqual({ amount: 123_456_789, src: 'derleme', date: '2026-05-31' });
    for (const bad of [
      { amount: 1.5, src: 'derleme', date: '2026-05-31' }, { amount: 0, src: 'derleme', date: '2026-05-31' }, { amount: 5, src: 'yok', date: '2026-05-31' },
      { amount: 5, src: 'derleme', date: '2026' },
    ]) {
      team().debt = bad;
      expect(() => validatePack(pack)).toThrow(EngineError);
    }
    delete team().debt;
    const light = pack.nations.find((n) => n.light)!.light!.teams[0]!;
    light.debt = { amount: 7, src: 'derleme', date: '2026-05-31' };
    expect(validatePack(pack).nations.find((n) => n.light)!.light!.teams[0]!.debt!.amount).toBe(7);
  });

  it('kıta havuzundaki hafif kulübün borcu da yüklenir', () => {
    const pack = debtPack();
    const light = pack.nations.find((n) => n.leagues.length === 0 && n.light && n.coefRank !== undefined)!.light!.teams[0]!;
    light.debt = { amount: 7_654_321, src: 'derleme', date: '2026-05-31' };
    const g = createGame({ seed: 'uzun-hafif', managerName: 'Test', clubId: 0, pack, light: true });
    expect(g.clubs.filter((c) => c.fin.longDebt === 7_654_321).map((c) => c.short)).toEqual([light.short]);
  });

  it('kariyer başında yüklenir; ilk transfer bütçesi daralır; ekranlar gösterir; kaydedilip açılınca korunur', () => {
    const pack = debtPack();
    const g = createGame({ seed: 'uzun-paket', managerName: 'Test', clubId: 0, pack });
    const plain = newGame('uzun-paket');
    const club = g.clubs[0]!;
    const e = expectedIncome(g, club);
    expect(club.fin.longDebt).toBe(123_456_789);
    expect(g.clubs.slice(1).every((c) => c.fin.longDebt === plain.clubs[c.id]!.fin.longDebt)).toBe(true);
    expect(club.fin.transferBudget).toBeLessThan(plain.clubs[0]!.fin.transferBudget);
    expect(club.fin.wageBudget).toBe(plain.clubs[0]!.fin.wageBudget);
    expect(club.fin.wageBudget).toBeGreaterThan(wageBill(g, club));
    const view = financeView(g);
    const due = longDebtDue(123_456_789, e);
    expect(view).toMatchObject({
      debt: 0, longDebt: 123_456_789, longInterest: due.interest, longPrincipal: due.principal, longAdded: 0, longYear: longDebtLoad(123_456_789, e), longRate: Math.round(F.longDebtRate * 1000) / 10,
      longCap: Math.round(F.longDebtCap * 1000) / 10,
    });
    expect(view.netPosition).toBe(Math.round(view.balance - 123_456_789 - view.installmentsOwed + view.installmentsDue));
    expect(clubView(g, 0).longDebt).toBe(123_456_789);
    expect(previewClubs('uzun-paket', pack)[0]!.longDebt).toBe(123_456_789);
    play(g, 40);
    expect(club.fin.longDebt).toBeLessThan(123_456_789);
    expect(stateProblems(g)).toEqual([]);
    expect(deserializeGame(serializeGame(g)).clubs[0]!.fin.longDebt).toBe(club.fin.longDebt);
    club.fin.longDebt = -1;
    expect(stateProblems(g).length).toBeGreaterThan(0);
  });
});
