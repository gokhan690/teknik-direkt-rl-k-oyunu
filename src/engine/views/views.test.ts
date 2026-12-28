import { describe, expect, it } from 'vitest';
import { advance } from '../sim/advance';
import { QUERY_TYPES, runQuery } from '../sim/queries';
import { finishUserMatch, startUserMatch, stepUserMatch } from '../sim/userMatch';
import { CUP } from '../comp/cup';
import { newGame, play, playToFirstMatch, playUntilSeason } from '../testkit';
import { wageBill } from '../finance/finance';
import { P, POS_COMPETENT } from '../model/attrs';
import type { Player } from '../model/state';
import { bestPosition } from '../player/rating';
import { userAcquisition } from '../transfer/acquisition';
import { askedYears } from '../transfer/contract';
import { makeOffer, toggleShortlist } from '../transfer/offers';
import { seasonSummaryView } from './comp';
import { repStars, toAttr, toOverall, toStars } from './common';

const game = (() => {
  const g = newGame('gorunum', 8);
  play(g, 75);
  return g;
})();

describe('antrenman ekranı', () => {
  it('sakat oyuncunun yükü "yüksek" değil "sakat" yazılır; ötekilerde 0–2 kalır', () => {
    const g = newGame('gorunum-yuk', 8);
    const p = g.players.find((x) => x.clubId === g.user.clubId)!;
    p.injury = { kind: 0, until: g.today + 100 };
    const rows = runQuery(g, 'training').players;
    expect(rows.find((r) => r.id === p.id)!.load).toBe(3);
    for (const r of rows) if (r.id !== p.id && g.players.find((x) => x.id === r.id)!.injury === null) expect(r.load).toBeLessThanOrEqual(2);
  });
});

describe('görünüm ölçekleri', () => {
  it('iç ölçekleri görünen ölçeklere çevirir ve sınırlar', () => {
    expect(toAttr(10)).toBe(1);
    expect(toAttr(135)).toBe(14);
    expect(toAttr(200)).toBe(20);
    expect(toAttr(999)).toBe(20);
    // Genel puan paket ölçeğindedir: iç = −62 + 2,5 × genel (paket 88 ↔ iç 158).
    expect(toOverall(158)).toBe(88);
    expect(toOverall(124)).toBe(74);
    expect(toOverall(-500)).toBe(1);
    expect(toOverall(999)).toBe(99);
    expect(toStars(30)).toBe(1);
    expect(toStars(180)).toBe(10);
    expect(repStars(7600)).toBe(8);
  });
});

describe('sorgular', () => {
  it('her sorgu düz veri döndürür (Worker sınırından taşınabilir)', () => {
    for (const type of QUERY_TYPES) {
      const args = type === 'player' ? { id: game.clubs[8]!.squad[0]! } : {};
      const result = runQuery(game, type, args as never);
      expect(JSON.parse(JSON.stringify(result ?? null)), type).toEqual(result ?? null);
    }
  });

  it('sorgular durumu değiştirmez', () => {
    const before = runQuery(game, 'debug').stateHash;
    for (const type of QUERY_TYPES) runQuery(game, type, (type === 'player' ? { id: game.players[0]!.id } : {}) as never);
    expect(runQuery(game, 'debug').stateHash).toBe(before);
  });

  it('kabuk ve ana sayfa: kulüp, tarih, sıradaki maç', () => {
    const shell = runQuery(game, 'shell');
    expect(shell.club.id).toBe(8);
    expect(shell.date.dayNumber).toBe(game.today);
    expect(shell.pending).toBeNull();
    const home = runQuery(game, 'home');
    expect(home.pos).toBeGreaterThanOrEqual(1);
    expect(home.table).toHaveLength(5);
    expect(home.table.some((r) => r.club.id === 8)).toBe(true);
    expect(home.next).not.toBeNull();
    expect(home.nextIn).toBeGreaterThanOrEqual(0);
    expect(home.last?.played).toBe(true);
    expect(home.wageBill).toBeGreaterThan(0);
  });

  it('kadro: ilk 11 başta, kendi kulübü işaretli; başka kulüp de sorgulanabilir', () => {
    const squad = runQuery(game, 'squad', {});
    expect(squad.own).toBe(true);
    expect(squad.players).toHaveLength(game.clubs[8]!.squad.length);
    expect(squad.players.slice(0, 11).every((p) => p.lineup === 0)).toBe(true);
    expect(squad.players[0]!.positions[0]).toBe(0);
    for (const p of squad.players) {
      expect(p.ovr).toBeGreaterThan(0);
      expect(p.ovr).toBeLessThan(100);
      expect(p.age).toBeGreaterThan(14);
    }
    const other = runQuery(game, 'squad', { clubId: 3 });
    expect(other.own).toBe(false);
    expect(other.club.id).toBe(3);
  });

  it('oyuncu detayı: özellikler 1–20, kendi oyuncusunda yenileme, başkasında pazar bilgisi', () => {
    const own = runQuery(game, 'player', { id: game.clubs[8]!.squad[0]! });
    expect(own.attrs).toHaveLength(54);
    for (const v of own.attrs) {
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(20);
    }
    expect(own.posOvr).toHaveLength(14);
    expect(own.own).toBe(true);
    expect(own.market).toBeNull();
    expect(own.renewal!.demand).toBeGreaterThan(0);
    const other = runQuery(game, 'player', { id: game.clubs[2]!.squad[0]! });
    expect(other.own).toBe(false);
    expect(other.market!.asking).toBeGreaterThan(0);
    expect(other.renewal).toBeNull();
    expect(() => runQuery(game, 'player', { id: 999999 })).toThrow(/badCommand/);
  });

  it('arama: süzgeçler ve sıralama', () => {
    const all = runQuery(game, 'search', {});
    expect(all.rows.length).toBe(50);
    expect(all.total).toBeGreaterThan(900);
    expect(all.rows.every((r) => r.club?.id !== 8)).toBe(true);
    // Sisli oyuncular aralığın ortasıyla sıralanır.
    const mid = (i: number) => all.rows[i]!.ovr + all.rows[i]!.ovrHi;
    for (let i = 1; i < all.rows.length; i++) expect(mid(i)).toBeLessThanOrEqual(mid(i - 1));

    const free = runQuery(game, 'search', { scope: 'free', limit: 100 });
    expect(free.rows.every((r) => r.club === null)).toBe(true);
    const keepers = runQuery(game, 'search', { group: 0, maxAge: 23, sort: 'age' });
    expect(keepers.rows.length).toBeGreaterThan(0);
    expect(keepers.rows.every((r) => r.positions[0] === 0 && r.age <= 23)).toBe(true);
    const cheap = runQuery(game, 'search', { maxValue: 200_000, sort: 'value' });
    expect(cheap.rows.every((r) => r.value <= 200_000)).toBe(true);

    const target = game.players.find((p) => p.clubId === 5)!;
    const byName = runQuery(game, 'search', { text: target.last.toLocaleUpperCase('tr') });
    expect(byName.rows.some((r) => r.id === target.id)).toBe(true);
    expect(runQuery(game, 'search', { text: 'zzzzqq' }).total).toBe(0);
  });

  it('arama: tek tek mevki; çoklu seçim, yalnız asıl mevki ya da oynayabildikleri', () => {
    const others = game.players.filter((p) => p.clubId !== 8);
    const best = new Map(others.map((p) => [p.id, bestPosition(p.attrs, p.pos)]));
    // Beklenen sayı sorgudan bağımsız, oyuncu kayıtlarından sayılır.
    const count = (ok: (p: Player) => boolean) => others.filter(ok).length;
    for (let pos = 0; pos < 14; pos++) {
      const main = runQuery(game, 'search', { positions: [pos], limit: 100 });
      expect(main.total, `mevki ${pos}`).toBe(count((p) => best.get(p.id) === pos));
      expect(main.rows.every((r) => r.positions[0] === pos)).toBe(true);
      const any = runQuery(game, 'search', { positions: [pos], playable: true, limit: 100 });
      expect(any.total, `mevki ${pos}, oynayabildikleri`).toBe(count((p) => best.get(p.id) === pos || p.pos[pos]! >= POS_COMPETENT));
      expect(any.rows.every((r) => r.positions[0] === pos || r.also.includes(pos))).toBe(true);
    }
    // Sol ve sağ taraf ayrıdır; çoklu seçim birleşimdir, sıra ve öteki süzgeçler değişmez.
    const left = runQuery(game, 'search', { positions: [P.DL] });
    const right = runQuery(game, 'search', { positions: [P.DR] });
    const both = runQuery(game, 'search', { positions: [P.DL, P.DR] });
    expect(left.total).toBeGreaterThan(0);
    expect(right.total).toBeGreaterThan(0);
    expect(both.total).toBe(left.total + right.total);
    expect(runQuery(game, 'search', { positions: [P.DR, P.DL] })).toEqual(both);
    const young = runQuery(game, 'search', { positions: [P.DL, P.DR], maxAge: 22, sort: 'age', limit: 100 });
    expect(young.total).toBe(count((p) => (best.get(p.id) === P.DL || best.get(p.id) === P.DR) && runQuery(game, 'player', { id: p.id }).age <= 22));
    // Boş liste süzmez; `playable` tek başına etkisizdir.
    expect(runQuery(game, 'search', { positions: [] }).total).toBe(others.length);
    expect(runQuery(game, 'search', { playable: true }).total).toBe(others.length);
  });

  it('satırdaki öteki mevkiler: asıl mevki yinelenmez, yatkınlık sırasında, oyuncu ekranıyla aynı', () => {
    const { rows } = runQuery(game, 'search', { limit: 100 });
    expect(rows.some((r) => r.also.length > 0)).toBe(true);
    for (const r of rows) {
      const fam = game.players.find((p) => p.id === r.id)!.pos;
      expect(r.also).not.toContain(r.positions[0]);
      expect(r.also.every((pos) => fam[pos]! >= POS_COMPETENT)).toBe(true);
      for (let i = 1; i < r.also.length; i++) expect(fam[r.also[i]!]!).toBeLessThanOrEqual(fam[r.also[i - 1]!]!);
      // Doğal mevkilerin hepsi görünür.
      expect(r.positions.slice(1).every((pos) => r.also.includes(pos))).toBe(true);
    }
    expect(runQuery(game, 'player', { id: rows[0]!.id }).also).toEqual(rows[0]!.also);
  });

  it('arama: "bütçeme uyanlar" transfer masasıyla aynı maliyeti süzer: satıcının talebi, ücret yükü, satılık olma', () => {
    // V4.1 (B5.3): süzgeç masa ile aynı hesabı kullanır (`userAcquisition`): bonservis satıcının kullanıcıya açılış talebi
    // (serbest oyuncuda yok), ücret açılış sözleşme talebinin görünür tahmininin maaş bütçesine haftalık yükü. Maaş
    // boşluğu, bonservisi bütçeye sığan oyuncuların yükünün ortancasına indirilir: iki süzgeç de işler.
    const local = JSON.parse(JSON.stringify(game)) as typeof game;
    const club = local.clubs[8]!;
    const others = local.players.filter((p) => p.clubId !== 8);
    const cost = new Map(others.map((p) => [p.id, userAcquisition(local, p)!]));
    const loads = others
      .filter((p) => p.clubId !== null && cost.get(p.id)!.fitsBudget)
      .map((p) => cost.get(p.id)!.load)
      .sort((a, b) => a - b);
    club.fin.wageBudget = wageBill(local, club) + loads[loads.length >> 1]!;
    const room = club.fin.wageBudget - wageBill(local, club);
    const budget = club.fin.transferBudget;
    const wageFits = (p: Player) => cost.get(p.id)!.load <= room;
    const fits = (p: Player) => cost.get(p.id)!.refuse === null && cost.get(p.id)!.ask <= budget && wageFits(p);

    const result = runQuery(local, 'search', { affordable: true, limit: 100 });
    expect(result.total).toBeGreaterThan(0);
    expect(result.total).toBe(others.filter(fits).length);
    const byId = new Map(local.players.map((p) => [p.id, p]));
    expect(result.rows.every((r) => fits(byId.get(r.id)!))).toBe(true);
    // Masa da aynı oyuncuyu aynı sayılarla gösterir: talep, ücret yükü, bütçe.
    const row = byId.get(result.rows[0]!.id)!;
    if (row.clubId !== null) {
      const desk = runQuery(local, 'desk', { player: row.id, terms: { fee: cost.get(row.id)!.ask, later: 0, months: 0, sellOn: 0, bonus: 0, share: 100, option: 0 } })!;
      expect(desk.ask).toBe(cost.get(row.id)!.ask);
      expect(desk.wage.load).toBe(cost.get(row.id)!.load);
      expect(desk.budget.fits).toBe(true);
      expect(desk.wage.fits).toBe(true);
    }

    // Ücret yükü maaş boşluğuna sığmayan oyuncu, bonservisi bütçeye sığsa da listeye girmez.
    expect(others.some((p) => p.clubId !== null && cost.get(p.id)!.ask <= budget && !wageFits(p))).toBe(true);
    const free = local.players.filter((p) => p.clubId === null);
    const freeResult = runQuery(local, 'search', { scope: 'free', affordable: true, limit: 100 });
    expect(freeResult.total).toBe(free.filter(wageFits).length);
    expect(free.some((p) => !wageFits(p))).toBe(true);
    // Değeri transfer bütçesini aşan serbest oyuncu, ücret yükü sığıyorsa listededir.
    const rich = free.find((p) => p.value > budget && wageFits(p));
    if (rich) expect(runQuery(local, 'search', { scope: 'free', affordable: true, text: `${rich.first} ${rich.last}` }).rows.some((r) => r.id === rich.id)).toBe(true);
  });

  it('taktik ve katalog', () => {
    const tactic = runQuery(game, 'tactic');
    expect(tactic.tactic.slots).toHaveLength(11);
    expect(tactic.players).toHaveLength(game.clubs[8]!.squad.length);
    expect(tactic.players[0]!.posOvr).toHaveLength(14);
    expect(tactic.benchSize).toBe(9);
    tactic.tactic.mentality = 1;
    expect(game.clubs[8]!.tactic.mentality).not.toBe(1);
    const catalog = runQuery(game, 'catalog');
    expect(catalog.attrs).toHaveLength(54);
    expect(catalog.positions).toHaveLength(14);
    expect(catalog.posGroup).toHaveLength(14);
    expect(catalog.formations.length).toBeGreaterThanOrEqual(9);
    expect(catalog.roles.length).toBe(21);
    expect(catalog.rolesByPos).toHaveLength(14);
    expect(catalog.ledgerIn.map((i) => catalog.ledger[i])).toContain('tv');
  });

  it('puan durumu, fikstür, istatistik, kulüp', () => {
    const table = runQuery(game, 'table', {});
    expect(table.rows).toHaveLength(18);
    expect(table.comp.id).toBe(game.clubs[8]!.comp);
    expect(table.comps).toHaveLength(2);
    expect(table.played).toBeGreaterThan(0);
    const top = runQuery(game, 'table', { comp: 0 });
    expect(top.relegated).toBe(3);
    expect(top.promoted).toBe(0);
    // İkinci ligde iki kulüp doğrudan çıkar, sonraki dördü play-off oynar; eşitlikte ikili averaj geçerlidir.
    expect(runQuery(game, 'table', { comp: 1 })).toMatchObject({ promoted: 2, playoff: 4, h2h: true });

    const mine = runQuery(game, 'fixtures', {});
    // 34 lig maçı + dört hazırlık maçı.
    expect(mine.list).toHaveLength(38);
    expect(mine.list.filter((f) => f.friendly)).toHaveLength(4);
    expect(mine.list.every((f) => f.home.id === 8 || f.away.id === 8)).toBe(true);
    const round = runQuery(game, 'fixtures', { comp: 0, round: 1 });
    expect(round.list).toHaveLength(9);
    expect(round.list.every((f) => f.played)).toBe(true);
    const next = runQuery(game, 'fixtures', { comp: 0 });
    expect(next.round).toBeGreaterThan(1);
    expect(next.list.some((f) => !f.played)).toBe(true);

    const stats = runQuery(game, 'stats', { comp: 0 });
    expect(stats.goals.length).toBeGreaterThan(5);
    for (let i = 1; i < stats.goals.length; i++) expect(stats.goals[i]!.value).toBeLessThanOrEqual(stats.goals[i - 1]!.value);
    expect(stats.ratings[0]!.value).toBeGreaterThan(60);

    const club = runQuery(game, 'club', {});
    expect(club.own).toBe(true);
    expect(club.finance).not.toBeNull();
    expect(club.top).toHaveLength(5);
    expect(club.last.length).toBeGreaterThan(0);
    const other = runQuery(game, 'club', { id: 1 });
    expect(other.finance).toBeNull();
    expect(other.squadSize).toBeGreaterThan(15);
  });

  it('teklifler ve finans', () => {
    const g = newGame('gorunum-teklif', 8);
    const target = g.players.find((p) => p.clubId === 3)!;
    g.clubs[8]!.fin.transferBudget = 100_000_000;
    target.nation = g.clubs[8]!.nation; // yabancı kontenjanı teklifi engellemesin
    makeOffer(g, target.id, 1000);
    toggleShortlist(g, target.id);
    const offers = runQuery(g, 'offers');
    expect(offers.outgoing).toHaveLength(1);
    expect(offers.outgoing[0]).toMatchObject({ player: target.id, status: 'pending', kind: 'transfer', total: 1000, talks: null });
    expect(offers.outgoing[0]!.terms.fee).toBe(1000);
    expect(offers).toMatchObject({ loanedOut: [], loansIn: 0 });
    expect(offers.outgoing[0]!.club!.id).toBe(3);
    expect(offers.shortlist.map((r) => r.id)).toEqual([target.id]);
    expect(offers.windowOpen).toBe(true);
    const view = runQuery(g, 'player', { id: target.id });
    expect(view.offerId).toBe(offers.outgoing[0]!.id);
    expect(view.market!.ask.wage).toBeGreaterThan(0);
    expect(view.contract).toMatchObject({ signing: 0 });
    expect(view.loan).toBeNull();
    const mine = runQuery(g, 'player', { id: g.clubs[8]!.squad[0]! });
    expect(mine.market).toBeNull();
    // W1b: yenileme tahmini de oyuncunun istediği süreyle (masa ve süzgeçle aynı hesap, `askedYears`).
    expect(mine.renewal!.ask.years).toBe(askedYears(g.players.find((p) => p.id === g.clubs[8]!.squad[0]!)!, g.today));

    const finance = runQuery(game, 'finance');
    expect(finance.ledger).toHaveLength(16);
    expect(finance.ticketPrices).toHaveLength(5);
    expect(finance.ticketPrices[4]!).toBeGreaterThan(finance.ticketPrices[0]!);
    expect(finance.seasonTickets).toBeGreaterThan(0);
    expect(finance.sponsor.amount).toBeGreaterThan(0);
    expect(finance.debtLimit).toBeGreaterThan(0);
    expect(finance.months.length).toBeGreaterThan(0);
    expect(finance.wageRatio).toBeGreaterThan(0);
    const facilities = runQuery(game, 'facilities');
    expect(facilities.rows.map((r) => r.kind)).toEqual([0, 1, 2]);
    expect(facilities.upkeep).toBeGreaterThan(0);
    expect(facilities.rows[2]!.level).toBe(runQuery(game, 'club', {}).stadium);
    for (const row of facilities.rows) expect(row.canStart ? row.cost : 0).toBeLessThanOrEqual(facilities.balance);
    expect(finance.income).toBeGreaterThan(0);
    expect(finance.expense).toBeGreaterThan(0);
    expect(finance.wageBill).toBeLessThanOrEqual(finance.wageBudget);
    expect(finance).toMatchObject({ installmentsOwed: 0, installmentsDue: 0 });
  });

  it('maç görünümü: canlı maç, olay dilimi ve rapor', () => {
    const g = newGame('gorunum-mac', 8);
    expect(runQuery(g, 'match', {})).toBeNull();
    expect(runQuery(g, 'report')).toBeNull();
    playToFirstMatch(g);
    expect(runQuery(g, 'shell').pending).toBe('match');
    startUserMatch(g);
    const before = runQuery(g, 'match', {})!;
    expect(before.period).toBe(0);
    expect(before.minute).toBe(0);
    expect(before.players.filter((p) => p.slot >= 0)).toHaveLength(22);
    // 2D saha için yatay konum: kaleci ortada, herkes saha içinde, yedekler 0,5.
    expect(before.players.filter((p) => p.slot === 0).map((p) => p.x)).toEqual([0.5, 0.5]);
    expect(before.players.every((p) => p.x >= 0 && p.x <= 1)).toBe(true);
    expect(before.players.filter((p) => p.slot >= 0).some((p) => p.x < 0.2)).toBe(true);
    expect(before.clubs[before.userSide]!.id).toBe(8);
    stepUserMatch(g, 1500);
    const mid = runQuery(g, 'match', { from: 5 })!;
    expect(mid.period).toBe(1);
    expect(mid.minute).toBe(26);
    expect(mid.events.length).toBe(mid.eventCount - 5);
    expect(mid.ball.zone).toBeGreaterThanOrEqual(0);
    expect(mid.ball.zone).toBeLessThan(18);
    stepUserMatch(g, 100000);
    const half = runQuery(g, 'match', {})!;
    expect(half.period).toBe(2);
    expect(half.minute).toBe(45);
    finishUserMatch(g);
    const report = runQuery(g, 'report')!;
    expect(report.clubs[report.userSide]!.id).toBe(8);
    expect(report.players.length).toBeGreaterThan(21);
    expect(report.events.length).toBeGreaterThan(10);
    expect(runQuery(g, 'match', {})).toBeNull();
  });

  it('sezon özeti: sezon bitmeden boş, bitince şampiyon ve ödüller', () => {
    expect(runQuery(game, 'seasonSummary', {})).toBeNull();
    const g = newGame('gorunum-sezon', 8);
    while (g.pending?.kind !== 'seasonEnd') {
      g.clubs[g.user.clubId!]!.board.confidence = 100; // kovulma sezon döngüsünü kilitlemesin
      const r = advance(g, { maxDays: 30 });
      if (r.stop === 'match') finishUserMatch(g);
    }
    const summary = runQuery(g, 'seasonSummary', {})!;
    const line0 = g.archive.at(-1)!.comps[0]!;
    expect(summary.season).toBe(2026);
    expect(summary.comps).toHaveLength(2);
    expect(summary.comps[0]!.relegated).toHaveLength(3);
    expect(summary.comps[1]!.promoted).toHaveLength(3);
    expect(summary.awards.filter((a) => a.kind === 'topScorer')).toHaveLength(2);
    expect(summary.userPos).toBeGreaterThanOrEqual(1);
    // Kendi ülkesinin ligi yalnız adıyla, başka ülkenin ligi ülke adıyla yazılır: aynı adlı iki lig ayrılır.
    const nationName = g.nations[g.comps[line0.comp]!.nation]!.name;
    expect(summary.comps[0]!.label).toBe(g.comps[line0.comp]!.name);
    const other = g.nations.findIndex((_, i) => i !== g.comps[line0.comp]!.nation);
    const away = { ...g, comps: g.comps.map((c) => (c.id === line0.comp ? c : { ...c, nation: other })), archive: [{ ...g.archive.at(-1)!, userComp: g.archive.at(-1)!.comps[1]!.comp }] };
    const foreign = seasonSummaryView(away)!.comps[0]!.label;
    expect(foreign.includes(nationName)).toBe(true);
    expect(foreign.endsWith(g.comps[line0.comp]!.name)).toBe(true);
    // Şampiyonluk kartı arşivden okunur: lig birincisi ve kupa galibi olan kulüpte dolu, ötekilerde boş; yükselme maçı kupa değildir.
    const line = g.archive.at(-1)!;
    const titles = (club: number, comp: number) => {
      const copy = { ...g, user: { ...g.user, history: [] }, archive: [{ ...line, userClub: club, userComp: comp }] };
      return seasonSummaryView(copy)!.userTitles;
    };
    const top = line.comps[0]!;
    expect(titles(top.order[0]!, top.comp).league).toBe(true);
    expect(titles(top.order[1]!, top.comp).league).toBe(false);
    for (const cup of line.cups) {
      const won = titles(cup.winner, g.clubs[cup.winner]!.comp).cups.filter((c) => c.kind === cup.kind);
      expect(won).toHaveLength(cup.kind === CUP.playoff ? 0 : 1);
    }
    expect(line.cups.some((c) => c.kind === CUP.national)).toBe(true);
    // Göreve gelmeden önce kulübün aldığı kupa kutlanmaz: kariyer satırı bir kupa diyorsa sonraki kupa gösterilir, süper kupa gösterilmez;
    // satırı başka kulüpte olan (son maçtan sonra gelen) hocaya hiçbiri gösterilmez.
    const [club, second] = [top.order[1]!, top.order[2]!];
    const cups = [CUP.national, CUP.super].map((kind) => ({ kind, nation: 0, winner: club, runnerUp: second }));
    const own = g.user.history.at(-1)!;
    const spell = (at: number, titlesWon: number) =>
      seasonSummaryView({ ...g, user: { ...g.user, history: [{ ...own, club: at, titles: titlesWon }] }, archive: [{ ...line, cups, userClub: club, userComp: top.comp }] })!
        .userTitles.cups.map((c) => c.kind);
    expect(spell(club, 2)).toEqual([CUP.super, CUP.national]);
    expect(spell(club, 1)).toEqual([CUP.national]);
    expect(spell(club, 0)).toEqual([]);
    expect(spell(second, 1)).toEqual([]);
    expect(runQuery(g, 'shell').pending).toBe('seasonEnd');
    playUntilSeason(g, 2027);
    expect(runQuery(g, 'seasonSummary', { season: 2026 })!.season).toBe(2026);
    expect(runQuery(g, 'club', {}).history).toHaveLength(1);
  }, 60000);
});
