import { describe, expect, it } from 'vitest';
import { fromYmd, toYmd } from '../core/gameDate';
import { packSquadCoverage } from '../datapack/coverage';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import {
  isVerifiedSource, packKeys, packSquadTeams, sourceStatus, validatePack, type DataPack, type PackDeal, type PackSquadPlayer, type PackTeam,
} from '../datapack/schema';
import { EngineError } from '../model/errors';
import { stateProblems } from '../model/integrity';
import type { GameState } from '../model/state';
import { createGame } from '../sim/newGame';
import { runQuery } from '../sim/queries';
import { dealCost } from './dealCost';
import { startLoanActive } from './startRoster';
import { worldRoster } from './worldgen';

/**
 * A2 kabul testleri: kaynaklı paket kayıtları (KAP sözleşmeleri, kulüp sitesi kadroları, kiralıklar, 1 Temmuz sonrası
 * gelişler) şemada denetlenir, kariyer başlangıcına doğru uygulanır ve kulüp kulüp kapsam olarak raporlanır.
 * Önceki sürümde 5087 paket oyuncusunda 0 açıklanan sözleşme ve 0 doğrulanmış alan vardı.
 */

type Raw = DataPack;
const clone = () => JSON.parse(JSON.stringify(DEFAULT_PACK)) as Raw;
const tur = (pack: DataPack): PackTeam[] => pack.nations[0]!.leagues[0]!.teams!;
const teamNamed = (pack: DataPack, name: string): PackTeam => tur(pack).find((t) => t.name === name)!;

function pathOf(raw: unknown): string {
  try {
    validatePack(raw);
  } catch (e) {
    if (e instanceof EngineError && e.code === 'pack.invalid') return String(e.params.path);
    throw e;
  }
  return '';
}

const START = '2026-07-01';
/** Paketteki bütün adlı oyuncular: lig kulüpleri ve (V3) hafif kıta kulüpleri. */
const all = (pack: DataPack): { team: { name: string }; p: PackSquadPlayer }[] =>
  packSquadTeams(pack.nations).flatMap((team) => team.players.map((p) => ({ team, p })));

const game = createGame({ seed: 'kaynakli', managerName: 'Test Menajer', clubId: 0 });
const keys = packKeys(DEFAULT_PACK);
const byEntry = (g: GameState, entry: PackSquadPlayer) => g.players.find((p) => p.data?.key === keys.get(entry));

describe('A2 — paket şeması: kaynak, durum, eşleşme', () => {
  it('yerleşik paket doğrulamadan geçer; her doğrulanmış kaynağın https adresi (ya da parmak izi) ve okunma tarihi vardır', () => {
    expect(pathOf(clone())).toBe('');
    const verified = (DEFAULT_PACK.sources ?? []).filter((s) => ['kap', 'club', 'federation', 'provider'].includes(s.kind));
    expect(verified.length).toBeGreaterThan(40);
    for (const s of verified) {
      // Adı kişi ya da kulüp adı taşıyan bağlantı paketlenmez (K1): yerine özgün bağlantının parmak izi tutulur.
      if (s.url === undefined) expect(s.fp).toMatch(/^[0-9a-f]{64}$/);
      else expect(s.url).toMatch(/^https:\/\//);
      expect(s.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(sourceStatus(DEFAULT_PACK, s.id)).toBe('official');
    }
    // Ulaşılamayan kaynak ayrı durumdadır; doğrulanmış sayılmaz.
    const unreached = (DEFAULT_PACK.sources ?? []).filter((s) => s.kind === 'unreached');
    expect(unreached.length).toBeGreaterThan(0);
    for (const s of unreached) expect(sourceStatus(DEFAULT_PACK, s.id)).toBe('unreached');
  });

  it('gerçek kaynağı (adresi) olmayan kayıt doğrulandı etiketi taşıyamaz', () => {
    const pack = clone();
    const kap = pack.sources!.find((s) => s.kind === 'kap')!;
    delete kap.url;
    expect(pathOf(pack)).not.toBe('');
    const http = clone();
    http.sources!.find((s) => s.kind === 'club')!.url = 'http://example.org/kadro';
    expect(pathOf(http)).not.toBe('');
    // Basın ve tahmin kaynakları adressiz olabilir ama doğrulanmış sayılmaz.
    const press = clone();
    press.sources!.push({ id: 'haber', name: 'Basın haberi', kind: 'press' });
    expect(pathOf(press)).toBe('');
    expect(sourceStatus(press, 'haber')).toBe('press');
  });

  it('bir oyuncu iki kulüpte olamaz: kulübü doğrulanmış oyuncu başka kulüpte ikinci kez geçemez', () => {
    const pack = clone();
    const gs = teamNamed(pack, 'Galatasaroy');
    const proven = gs.players.find((p) => p.facts?.club !== undefined)!;
    const copy = JSON.parse(JSON.stringify(proven)) as PackSquadPlayer;
    delete copy.facts;
    delete copy.deal;
    delete copy.link;
    teamNamed(pack, 'Fenerbahça').players.push(copy);
    expect(pathOf(pack)).not.toBe('');
    // Yerleşik pakette aynı kişi (ad + doğum yılı + uyruk) iki kulüpte yoktur.
    const seen = new Map<string, string>();
    for (const { team, p } of all(DEFAULT_PACK)) {
      if (p.facts?.club === undefined) continue;
      const person = `${p.nat ?? ''}|${p.first}|${p.last}|${p.born ?? ''}`;
      expect(seen.get(person) ?? team.name).toBe(team.name);
      seen.set(person, team.name);
    }
  });

  it('eşleşme kulüp ve adla birlikte mevki grubunu ya da doğum yılını taşır; kiralık sahibi ve geliş kulübü oyuncunun kendi kulübü olamaz', () => {
    const linked = all(DEFAULT_PACK).filter(({ p }) => p.link);
    // Taban pakette 74 eşleşme vardı (üç kulüp); federasyon kişi kayıtlarıyla işlenen her oyuncu sayıyı artırır.
    expect(linked.length).toBeGreaterThanOrEqual(74);
    for (const { p } of linked) {
      // Federasyon listesinde mevki yoktur: orada ölçüt kulüp + ad + doğum yılı + kişi numarasıdır.
      expect(p.link!.by).toEqual(expect.arrayContaining(['club', 'name']));
      expect(p.link!.by.includes('line') || p.link!.by.includes('born')).toBe(true);
      if (p.link!.by.includes('id')) expect(p.sid).toMatch(/^[a-z]+:\w+$/);
      // Doğum yılı kaynakta biliniyorsa eşleşme ölçütüne girer ve doğrulanmış alan olarak yazılır.
      if (p.link!.by.includes('born')) expect(p.facts?.born).toBeDefined();
    }
    const weak = clone();
    teamNamed(weak, 'Galatasaroy').players.find((p) => p.link)!.link!.by = ['club', 'name'];
    expect(pathOf(weak)).not.toBe('');
    const loan = clone();
    const loaned = all(loan).find(({ p }) => p.loan?.owner !== undefined)!;
    loaned.p.loan!.owner = loaned.team.name;
    expect(pathOf(loan)).not.toBe('');
    const move = clone();
    const mover = all(move).find(({ p }) => p.move?.from !== undefined)!;
    mover.p.move!.from = mover.team.name;
    expect(pathOf(move)).not.toBe('');
    const both = clone();
    const free = all(both).find(({ p }) => p.move?.free === true)!;
    free.p.move!.from = 'Arsenel';
    expect(pathOf(both)).not.toBe('');
  });

  it('kadro kaynağının eksik sayısı hat dağılımıyla tutarlıdır', () => {
    const pack = clone();
    const squad = teamNamed(pack, 'Galatasaroy').squad!;
    squad.missingByLine = { ...squad.missingByLine, G: (squad.missingByLine?.G ?? 0) + 1 };
    expect(pathOf(pack)).not.toBe('');
  });
});

describe('A2 — açıklanan sözleşmenin bütçe maliyeti', () => {
  const pack = clone();
  pack.rates = { ...pack.rates, TRY: 50 };
  const src = pack.sources!.find((s) => s.kind === 'kap')!.id;
  const deal = (d: Partial<PackDeal>): PackDeal => ({ cur: 'TRY', src, date: '2026-06-01', ...d });

  it('brüt kurla, net stopajla brütlenerek, belirtilmeyen brüt sayılarak çevrilir; kuru yoksa çevrilmez', () => {
    expect(dealCost(pack, deal({ wage: 52_000_000, net: false }), 2026)).toMatchObject({ weekly: 20_000, method: 'gross' });
    expect(dealCost(pack, deal({ wage: 52_000_000, net: true }), 2026)).toMatchObject({ weekly: 25_000, method: 'netGrossUp' });
    expect(dealCost(pack, deal({ wage: 52_000_000 }), 2026)).toMatchObject({ weekly: 20_000, method: 'unstated' });
    expect(dealCost({ ...pack, rates: { TRY: 50 } }, deal({ wage: 52_000_000, cur: 'GBP' }), 2026)).toMatchObject({ weekly: null, method: 'noRate' });
    expect(dealCost(pack, deal({ wage: 52_000_000, src: 'yok' }), 2026)).toMatchObject({ weekly: null, method: 'none' });
  });

  it('sezon sezon açıklanan ücrette o sezonun tutarı, haftalık açıklananda 52 katı alınır', () => {
    const wages = [{ season: 2026, wage: 52_000_000 }, { season: 2027, wage: 104_000_000 }];
    expect(dealCost(pack, deal({ wages, net: false }), 2026).weekly).toBe(20_000);
    expect(dealCost(pack, deal({ wages, net: false }), 2027).weekly).toBe(40_000);
    expect(dealCost(pack, deal({ wages, net: false }), 2030).weekly).toBe(40_000);
    expect(dealCost(pack, deal({ wage: 1_000_000, per: 'week', net: false }), 2026).weekly).toBe(20_000);
  });
});

describe('A2 — 1 Temmuz 2026 başlangıcı', () => {
  const roster = worldRoster(DEFAULT_PACK, fromYmd(2026, 7, 1));
  const later = all(DEFAULT_PACK).filter(({ p }) => p.move && p.move.date > START);

  it('başlangıçtan sonra gelen oyuncu yeni kulübünde başlamaz: eski kulübünde, serbest ya da (eski kulübü pakette yoksa) dünyada yoktur', () => {
    // Taban pakette 13 geliş (1 serbest, 8 dünyada yok) vardı; sayılar paketin verisinden türetilir.
    expect(later.length).toBeGreaterThanOrEqual(13);
    expect(roster.free).toHaveLength(later.filter(({ p }) => p.move!.from === undefined && p.move!.free).length);
    expect(roster.free.length).toBeGreaterThanOrEqual(1);
    // Geliş kaydı olmadan başlangıçtan sonra katılan (tam tarihli `since`) oyuncunun eski kulübü bilinmez: o da dünyada yoktur.
    const sinceOnly = all(DEFAULT_PACK).filter(({ p }) => !p.move && p.since !== undefined && p.since.length === 10 && p.since > START);
    expect(sinceOnly.length).toBeGreaterThan(0);
    for (const { p } of sinceOnly) expect([...roster.squads.values()].some((list) => list.includes(p))).toBe(false);
    expect(roster.absent).toBe(later.filter(({ p }) => p.move!.from === undefined && !p.move!.free).length + sinceOnly.length);
    expect(roster.absent).toBeGreaterThanOrEqual(8);
    // Başlangıç kulübü `worldRoster`dan: eski kulübü dolu olsa da geliş öne alınmaz (V4); kadro planına sığmayan
    // tahminli ekleme (`capped`) dünyada yoktur.
    const at = new Map<PackSquadPlayer, string>();
    for (const [key, list] of roster.squads) for (const e of list) at.set(e, key.slice(key.indexOf('|') + 1));
    const six = createGame({ seed: 'temmuz', managerName: 'Test Menajer', clubId: 0, nations: [0, 1, 2, 3, 4, 5], light: true });
    let atOld = 0;
    for (const { team, p } of later) {
      const player = byEntry(six, p);
      const club = player?.clubId === null || player === undefined ? null : six.clubs[player.clubId]!.name;
      expect(club, team.name).not.toBe(team.name);
      if (p.move!.from !== undefined) {
        expect(club).toBe(at.has(p) ? p.move!.from : null);
        if (at.has(p)) atOld++;
      } else if (p.move!.free) expect(player!.clubId).toBeNull();
      else expect(player).toBeUndefined();
      // Başlangıçtan sonra açıklanan sözleşme ne künyede ne sözleşmede görünür.
      if (player) expect(player.data!.deal).toBeNull();
    }
    expect(atOld).toBeGreaterThan(0);
    expect(stateProblems(six)).toEqual([]);
  });

  it('başlangıçtan önce açıklanan doğrulanmış sözleşme ölçeklenmez: ücret açıklanan tutarın bütçe maliyetidir', () => {
    let applied = 0;
    for (const { p } of all(DEFAULT_PACK)) {
      if (!p.deal || p.deal.date > START || (p.move && p.move.date > START)) continue;
      const player = byEntry(game, p);
      // Federasyon kaydı (2026.12.3) yedek ve genç oyunculara da sözleşme kaydı getirdi: kadro planına sığmayan, U19'da
      // başlayan ya da sonradan ayrılan oyuncu A takımda yoktur; bu durum başlangıç kadrosunun kaydında görünür.
      if (!player) {
        const inU19 = game.clubs.some((c) => [...c.u19, ...c.reserve].some((x) => x.data?.key === keys.get(p)));
        expect(roster.cut.has(p) || inU19 || p.left !== undefined).toBe(true);
        continue;
      }
      const cost = dealCost(DEFAULT_PACK, p.deal, 2026);
      expect(player.data!.deal!.verified).toBe(true);
      expect(player.data!.deal!.cost).toBe(cost.weekly);
      if (cost.weekly !== null) {
        expect(player.contract!.wage).toBe(cost.weekly);
        applied++;
      }
      if (p.deal.until !== undefined) expect(toYmd(player.contract!.end).year).toBe(p.deal.until);
    }
    expect(applied).toBeGreaterThanOrEqual(15);
  });

  it('başlangıçta yürüyen kiralık sahibine bağlanır; başlangıçtan sonra başlayan kiralık bağlanmaz', () => {
    const pack = clone();
    pack.id = 'test-kiralik';
    const gs = teamNamed(pack, 'Galatasaroy');
    const p = gs.players.find((x) => !x.move && !x.loan)!;
    const src = pack.sources!.find((s) => s.kind === 'kap')!.id;
    p.loan = { owner: 'Trabzanspor', until: 2027, share: 50, src, date: '2026-06-15' };
    const g = createGame({ seed: 'kiralik', managerName: 'Test Menajer', clubId: 0, pack });
    const player = g.players.find((x) => x.data?.key === packKeys(pack).get(p))!;
    const owner = g.clubs.find((c) => c.name === 'Trabzanspor')!;
    expect(g.clubs[player.clubId!]!.name).toBe('Galatasaroy');
    expect(player.loan).toMatchObject({ from: owner.id, until: fromYmd(2027, 6, 30), share: 50 });
    expect(owner.loanedOut).toContain(player.id);
    expect(stateProblems(g)).toEqual([]);
    // Yerleşik pakette başlangıçta yürüyen kiralıklar veriden sayılır (eskiden sabit 0'dı: federasyon kayıtlarıyla
    // 1 Temmuz'da başlayan kiralıklar geldi). Sonradan başlayan kiralık başlangıçta bağlanmaz. Kariyer yalnız
    // Türkiye'yi yükler.
    let running = 0;
    for (const [key, list] of roster.squads) {
      if (!key.startsWith('TUR|')) continue;
      for (const x of list) if (startLoanActive(x.loan, START, fromYmd(2026, 7, 1))) running++;
    }
    expect(running).toBeGreaterThanOrEqual(10);
    const loans = game.players.filter((x) => x.loan !== null);
    expect(loans).toHaveLength(running);
    // Sahibi yüklü olmayan kiralığın bonservisi kiralayan kulübe geçmez.
    for (const x of loans) if (x.loan!.from < 0) expect(game.clubs.some((c) => c.loanedOut.includes(x.id))).toBe(false);
  });
});

describe('A2 — kulüp kulüp kadro kapsamı', () => {
  it('kapsam kaynaktaki, eşleşen, eksik ve sonradan gelen oyuncuyu sayar; gerçek ad içermez', () => {
    const report = packSquadCoverage(DEFAULT_PACK, START);
    // V3: her kulübün kadro kaynağı var; Süper Lig'in 18'i doğrulanmış (resmî), ötekiler basın (ansiklopedi) kaynağı.
    expect(report.clubs).toHaveLength(packSquadTeams(DEFAULT_PACK.nations).filter((t) => t.squad).length);
    expect(report.clubs.filter((c) => c.sourced)).toHaveLength(18);
    for (const c of report.clubs) expect(c.sourced || c.press, c.team).toBe(true);
    const gs = report.clubs.find((c) => c.team === 'Galatasaroy')!;
    // Taban paket: 7 eksik. V3'te kaynakta olup pakette olmayan oyuncular eklendi (eksik 2'ye indi).
    expect(gs).toMatchObject({ sourced: true, date: '2026-12-11', atStart: false, listed: 32, missing: 2, later: 5 });
    expect(gs.withWiki).toBeGreaterThan(25);
    // Taban: 25 eşleşme, 12 sözleşme kaydı (7'si başlangıçta geçerli). Federasyon kayıtları bunlara ücretsiz
    // (yalnız bitişi bilinen) sözleşme kaydı ekler. 2026.12.3: KAP bildirimlerinden 4 ücretli sözleşme daha (7 → 11).
    expect(gs.matched).toBeGreaterThanOrEqual(25);
    expect(gs.deals).toBeGreaterThanOrEqual(12);
    expect(gs.dealsAtStart).toBeGreaterThanOrEqual(7);
    expect(gs.wages).toBe(11);
    expect(Object.values(gs.missingByLine).reduce((a, b) => a + b, 0)).toBe(gs.missing);
    // Kaynaklı kulüpte eşleşme = doğrulanmış bağlantı. Federasyon kişi kaydı (2026.12.3) birinci lig dışındaki kulüplerin
    // oyuncularına da doğrulanmış bağlantı getirir; o kulüplerin kadro kaynağı basın düzeyinde kalır.
    const sourcedTeams = new Set(report.clubs.filter((c) => c.sourced).map((c) => c.team));
    const linked = all(DEFAULT_PACK).filter(({ p }) => p.link && isVerifiedSource(DEFAULT_PACK, p.link.src));
    expect(report.clubs.filter((c) => c.sourced).reduce((n, c) => n + c.matched, 0)).toBe(linked.filter(({ team }) => sourcedTeams.has(team.name)).length);
    for (const { team, p } of linked) if (!sourcedTeams.has(team.name)) expect(p.link!.src, team.name).toBe('tff-oyuncu');
    expect(report.nations.find((n) => n.nation === 'TUR')).toMatchObject({ clubs: 36, sourcedClubs: 18, pressClubs: 18 });
    for (const n of report.nations.filter((x) => x.nation !== 'TUR')) expect(n).toMatchObject({ sourcedClubs: 0, pressClubs: n.clubs });
    expect(JSON.stringify(report)).not.toMatch(/first|last/);
  });

  it('veri künyesi kariyerin kadro kapsamını gösterir; kaynağı olmayan yüklü ülke tahmin olarak listelenir', () => {
    const info = runQuery(game, 'dataInfo', {});
    expect(info.coverage.clubs).toHaveLength(18);
    expect(info.coverage.none).toEqual([]);
    expect(info.coverage.press).toEqual([]);
    const gs = info.coverage.clubs.find((c) => c.name === 'Galatasaroy')!;
    const squad = game.clubs[gs.club]!.squad;
    expect(gs.generated).toBe(squad.filter((id) => game.players.find((p) => p.id === id)!.data === null).length);
    expect(info.coverage.clubs.reduce((n, c) => n + c.generated, 0)).toBeGreaterThan(0);
    // Kaynaktaki 11 ücretli sözleşmeden biri sonradan ayrılan oyuncunun (başlangıç dünyasında yok).
    expect(gs.wages).toBe(10);
    expect(gs.atStart).toBe(false);
    const wide = createGame({ seed: 'kapsam', managerName: 'Test Menajer', clubId: 0, background: [1, 2] });
    // V3: kaynağı hiç olmayan yüklü ülke kalmadı; İngiltere ve Almanya kadroları basın kaynağıyla karşılaştırıldı.
    const wideCoverage = runQuery(wide, 'dataInfo', {}).coverage;
    expect(wideCoverage.none).toEqual([]);
    expect(wideCoverage.press.map((n) => n.code)).toEqual(['ENG', 'GER']);
  });
});
