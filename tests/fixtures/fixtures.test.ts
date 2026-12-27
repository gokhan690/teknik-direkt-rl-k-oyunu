/**
 * Kayıt örnekleri: desteklenen her şema sürümünden bir kayıt dosyası depoda durur ve güncel motorla
 * açılabildiği burada doğrulanır. Şema sürümü artınca yeni örnek şu komutla üretilir:
 *
 *   WRITE_FIXTURE=1 npx vitest run tests/fixtures
 *
 * Örnekler küçük bir veri paketiyle (2 lig × 4 kulüp) üretilir; paket kayıtla birlikte taşınır.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  acknowledgeSeasonEnd, advance, createGame, decodeSaveFile, DEFAULT_PACK, deserializeGame, encodeSaveFile,
  EngineError, finishUserMatch, hashGame, makeOffer, markInboxRead, MED_CHOICE, medicalDecision, MIN_SUPPORTED_VERSION, proposeContract, runQuery,
  SCHEMA_VERSION, serializeGame, setPlayerFocus, setProgram, setTraining, setUserSecond, startScouting, stateProblems, toggleShortlist, type DataPack, type GameState,
} from '../../src/engine';
import { L } from '../../src/engine/finance/ledger';
import { startNational } from '../../src/engine/intl/job';

const dir = path.resolve(__dirname, 'saves');
const fileFor = (version: number) => path.join(dir, `v${version}.json`);
const supported = Array.from({ length: SCHEMA_VERSION - MIN_SUPPORTED_VERSION + 1 }, (_, i) => MIN_SUPPORTED_VERSION + i);

/** Tek ülkeli pakette başka ülke yoktur: adlı oyuncuların uyruk kodları silinir (hepsi ev ülkesinden sayılır). */
function homeOnly(teams: DataPack['nations'][number]['leagues'][number]['teams']): NonNullable<typeof teams> {
  return (teams ?? []).map((team) => ({
    ...team,
    players: team.players.map((p) => {
      const copy = { ...p };
      delete copy.nat;
      delete copy.nat2;
      return copy;
    }),
  }));
}

function miniPack(): DataPack {
  const nation = DEFAULT_PACK.nations[0]!;
  return {
    ...DEFAULT_PACK,
    id: 'ornek-mini',
    name: 'Örnek Mini Paket',
    nations: [{
      ...nation,
      firstNames: nation.firstNames.slice(0, 40),
      lastNames: nation.lastNames.slice(0, 40),
      blockedNames: [],
      blockedClubs: [],
      cities: nation.cities.slice(0, 8),
      clubWords: nation.clubWords.slice(0, 12),
      colors: nation.colors.slice(0, 8),
      leagues: [
        { ...nation.leagues[0]!, clubs: 4, relegated: 1, teams: homeOnly(nation.leagues[0]!.teams) },
        { ...nation.leagues[1]!, clubs: 4, promoted: 1, teams: homeOnly(nation.leagues[1]!.teams) },
      ],
    }],
  };
}

function play(game: GameState, days: number): void {
  const target = game.today + days;
  while (game.today < target) {
    const result = advance(game, { maxDays: target - game.today });
    if (result.stop === 'match') finishUserMatch(game);
    else if (result.stop === 'seasonEnd') acknowledgeSeasonEnd(game);
    // Kovulan hoca yeni iş seçene kadar gün ilerlemez: döngü sonsuza kadar beklemesin.
    else if (result.stop === 'fired') throw new Error(`hoca kovuldu (gün ${game.today})`);
  }
}

/** Örnek kayıt: sezon ortasına kadar oynanmış; transferler, sakatlıklar, okunmuş/okunmamış kayıtlar içerir. */
function buildSample(): GameState {
  const game = createGame({ seed: 'ornek-kayit', managerName: 'Örnek Menajer', clubId: 1, pack: miniPack() });
  play(game, 75);
  markInboxRead(game, 1);
  // Şekil karşılaştırması davranışa bağlı kalmasın diye isteğe bağlı alanlar elle doldurulur:
  // bir sakatlık, bir serbest oyuncu transferi (teklif + transfer geçmişi) ve kısa liste.
  const club = game.clubs[1]!;
  club.fin.wageBudget *= 2;
  game.players.find((p) => p.clubId === 1)!.injury = { kind: 1, until: game.today + 10 };
  const free = game.players.find((p) => p.clubId === null)!;
  const offer = makeOffer(game, free.id, 0);
  const ask = runQuery(game, 'player', { id: free.id }).market!.ask;
  const terms = { ...ask, wage: ask.wage * 2, signing: 1000, clause: 5_000_000 };
  // Sağlık kontrolü (V4.1): şartlar uzlaşınca muayene sonucu bulgu taşıyorsa imza kullanıcının kararını bekler;
  // örnek senaryo gerçek akışı izler ve oyuncuyu bulguya rağmen imzalatır.
  const answer = proposeContract(game, offer.id, terms);
  const signed = answer.accepted || (answer.reason === 'medical' && medicalDecision(game, offer.id, MED_CHOICE.sign) === 'signed');
  if (!signed) throw new Error('örnek transfer gerçekleşmedi');
  // Faz 2 alanları: bekleyen taksitli teklif (karşı teklifli), kiralık oyuncu, ön anlaşma, taksit ve maddeler.
  const others = game.players.filter((p) => p.clubId === 0);
  const deal = { fee: 1000, later: 1200, months: 12, sellOn: 10, bonus: 500, share: 100, option: 0 };
  game.transfers.offers.push({
    id: game.transfers.nextOfferId++, kind: 'transfer', player: others[0]!.id, from: 1, to: 0, terms: deal,
    counter: { ...deal, fee: 2000 }, rounds: 1, contract: null, talks: null, day: game.today, status: 'countered',
    rivals: [{ club: 2, terms: { ...terms, signing: 0, clause: 0 } }],
  });
  // Piyasa endeksi (v15): forvet pazarı ısınmış. Serbest transfer yukarıda oyuncunun işlem geçmişine yazıldı.
  game.transfers.heat[5] = 1.04;
  // Rakip kulübün izleme listesi (v15).
  game.clubs[2]!.watch.push({ player: others[0]!.id, know: 27 });
  const loaned = others[1]!;
  game.clubs[0]!.squad = game.clubs[0]!.squad.filter((id) => id !== loaned.id);
  game.clubs[0]!.tactic.bench = game.clubs[0]!.tactic.bench.filter((id) => id !== loaned.id);
  for (const slot of game.clubs[0]!.tactic.slots) if (slot.player === loaned.id) slot.player = null;
  game.clubs[0]!.loanedOut.push(loaned.id);
  loaned.clubId = 1;
  club.squad.push(loaned.id);
  loaned.loan = { from: 0, owner: null, until: game.today + 200, share: 60, option: 250_000 };
  others[2]!.pre = { club: 1, terms: { ...terms } };
  game.transfers.installments.push({ from: 1, to: 0, amount: 100, left: 6 });
  game.transfers.clauses.push({ kind: 0, player: others[3]!.id, payer: 0, to: 2, value: 10, left: 0 });
  toggleShortlist(game, game.players.find((p) => p.clubId === 0)!.id);
  // Şema v4: bekleyen sponsor teklifi, kredi ve süren tesis yatırımı.
  club.fin.sponsorOffers = [{ amount: 120_000, until: game.season + 2, bonus: 10_000 }];
  club.fin.debt = 50_000;
  club.projects.push({ kind: 0, done: game.today + 90 });
  // Şema v5: antrenman düzeni, bireysel odak, süren gözlem görevi ve yazılmış rapor.
  setTraining(game, 2, 1);
  setPlayerFocus(game, club.u19[0]!.id, 3);
  startScouting(game, 0, others[4]!.id);
  const mission = startScouting(game, 1, 0);
  game.scouting.missions.find((m) => m.id === mission)!.found.push(others[5]!.id);
  game.scouting.reports.push({ id: game.scouting.nextId++, day: game.today, kind: 3, target: -1, players: [others[6]!.id], filter: null });
  // Şema v24: süzgeçli gözlem görevi ve raporu.
  const wanted = { nation: -1, positions: [1, 4], maxAge: 23, maxValue: 5_000_000 };
  game.scouting.missions.push({ id: game.scouting.nextId++, kind: 4, target: -1, start: game.today, until: game.today + 20, found: [], filter: wanted });
  game.scouting.reports.push({ id: game.scouting.nextId++, day: game.today, kind: 4, target: -1, players: [others[6]!.id], filter: { ...wanted } });
  // Şema v9: boş bir koltuk (iş ilanı) ve kullanıcıya açık bir kapı.
  const seat = game.clubs[2]!;
  const boss = game.managers.find((m) => m.id === seat.manager);
  if (boss) boss.clubId = null;
  seat.manager = null;
  if (!game.jobs.some((j) => j.club === 2)) game.jobs.push({ club: 2, day: game.today });
  game.user.offers = [2];
  // Şema v10: bir haber, yanıtlanmamış maç önü toplantısı ve kayıtlı bir taktik düzeni.
  if (game.news.length === 0) game.news.push({ id: game.nextNewsId++, day: game.today, key: 'news.champion', params: { club: 'A', comp: 'B' }, ref: { t: 'club', id: 0 } });
  const upcoming = game.fixtures.find((f) => !f.played && (f.home === 1 || f.away === 1))!;
  game.press = { fixture: upcoming.id, phase: 0, topics: [0, 2], asks: [{ journalist: -1, player: -1, n: 0 }, { journalist: -1, player: -1, n: 0 }], fit: [], promised: 1 };
  game.user.presets[0] = JSON.parse(JSON.stringify(club.tactic)) as typeof club.tactic;
  // Şema v11: verilmiş bir söz, ayrılmak isteyen bir oyuncu ve yapılmış bir maç önü konuşması.
  const mine = game.players.filter((p) => p.clubId === club.id);
  mine[0]!.promise = { kind: 0, due: game.today + 60, base: mine[0]!.stats.apps };
  mine[0]!.talked = game.today;
  mine[1]!.wantAway = true;
  game.talk = { fixture: upcoming.id, used: 1 };
  // Şema v13: milli maç sayaçları, oynanmış bir milli maç, şampiyonluk geçmişi, rekor, ayın oyuncusu ve kariyer satırı.
  mine[2]!.caps = 3;
  mine[2]!.intGoals = 1;
  const intlFirst = game.intl.fixtures[0];
  if (intlFirst && !intlFirst.played) {
    intlFirst.played = true;
    intlFirst.hg = 2;
    intlFirst.ag = 1;
    game.intl.squads[intlFirst.home] = [mine[2]!.id];
    game.intl.called = true;
  }
  if (game.intl.history.length === 0) game.intl.history.push({ season: game.season - 1, winner: 0, runnerUp: 1 });
  if (game.records.length === 0) game.records.push({ key: 'seasonGoals', value: 21, name: 'A B', club: 'C', season: game.season - 1 });
  if (game.monthAwards.length === 0) game.monthAwards.push({ season: game.season, month: 9, comp: 0, player: mine[2]!.id, name: 'A B', club: club.id, value: 78 });
  if (game.user.history.length === 0) {
    game.user.history.push({ season: game.season - 1, club: club.id, clubName: club.name, compName: 'L', pos: 4, pts: 60, target: 6, titles: 0 });
  }
  // Şema v14: yeni takım talimatları (kulüpte ve kayıtlı düzende), mevki öğrenen oyuncu, haftalık antrenman özeti.
  club.tactic.counter = 1;
  club.tactic.timeWasting = 2;
  const preset = game.user.presets[0];
  if (preset) preset.offsideTrap = 1;
  const learner = mine.find((p) => p.pos[0]! < 18)!;
  learner.retrain = learner.pos.findIndex((fam, pos) => pos > 0 && fam < 18);
  if (game.user.trainLog.length === 0) game.user.trainLog.push({ id: learner.id, d: 2 });
  // Şema v19 (V4): planlı geçiş (dönem kapalıyken anlaşılan alım), ödeme defteri, satıcının açılış talebi ve gerekçesi,
  // taksitin oyuncusu, oynama hakkı bekleyen oyuncu, emsal sayısı, basın masası (transfer haberi ve açık söz).
  const mover = others[7]!;
  game.transfers.moves.push({
    id: game.transfers.nextMoveId++, player: mover.id, from: 0, to: 1, kind: 'transfer', agreed: game.today, join: game.today + 30,
    eligible: game.today + 30, deal: { ...deal, later: 0, months: 0 }, terms: { ...terms }, reserved: 1000, feeAtJoin: false, until: 0, origin: 0, est: false,
  });
  game.transfers.book = [{ day: game.today, payer: 1, payee: 0, player: free.id, kind: 0, amount: 1000 }];
  game.transfers.heatN = [30, 30, 30, 30, 30, 31];
  const countered = game.transfers.offers[game.transfers.offers.length - 1]!;
  countered.ask = 2500;
  countered.why = [0];
  game.transfers.installments[game.transfers.installments.length - 1]!.player = others[0]!.id;
  mine[3]!.eligible = game.today + 5;
  // Şema v20: "satılık değil" işareti ve satıcının talebi söylerken gördüğü talip sayısı.
  mine[3]!.listed = false;
  mine[3]!.keep = true;
  countered.bids = 1;
  // Şema v21: oyuncunun kendi piyasa payı (lig payının işareti `transfers.leagues` yeni oyunda yazılır).
  mine[4]!.worth = [-350, mine[4]!.ca];
  // Şema v22: top rakipteyken ikinci diziliş (kulüpte ve kayıtlı düzende) ve gün gün antrenman programı (işlenmiş günleriyle).
  setUserSecond(game, club.tactic.formation === 0 ? 12 : 0);
  if (preset) preset.defShape = JSON.parse(JSON.stringify(club.tactic.defShape)) as typeof club.tactic.defShape;
  // Şema v23: rakibe özel talimat ve duran top düzeni (kulüpte ve kayıtlı düzende).
  club.tactic.watch = [{ id: game.clubs.find((c) => c.id !== club.id)!.tactic.slots[9]!.player!, mode: 1 }];
  club.tactic.pieces = { att: 1, def: 2, men: 1, fk: 2 };
  if (preset) {
    preset.watch = club.tactic.watch.map((w) => ({ ...w }));
    preset.pieces = { ...club.tactic.pieces };
  }
  setProgram(game, 1);
  club.regime.done = [1, 0];
  const reporter = game.media.journalists[0]!;
  game.media.stories.push({
    id: game.media.nextDeskId++, player: others[0]!.id, dir: 0, club: 0, offer: countered.id, loan: false, stage: 2, was: 1, path: 7,
    day: game.today - 3, at: game.today, journalist: reporter.id, sure: false, news: -1, said: -1, asked: -1, guess: 1, rumour: 1, why: -1, closed: -1,
  });
  game.media.vows.push({
    id: game.media.nextDeskId++, kind: 0, journalist: reporter.id, player: mine[1]!.id, made: game.today, due: game.today + 60, target: 3,
    base: mine[1]!.stats.mins, left: 5, state: 0, excuse: -1, asked: 0, dodged: 0, reply: -1, settled: -1, done: false,
  });
  // Şema v20: uzun vadeli borç, sahibin borca yatırdığı tutar, defterin borç anaparası ve çekilen kredi kalemleri.
  const owing = game.clubs[2]!.fin;
  owing.longDebt = 1_234_567;
  owing.ledger[L.principal] = 4_321;
  owing.ledger[L.loan] = 60_000;
  owing.prev[L.principal] = 76_543;
  owing.ownerNote = {
    season: game.season, before: 900_000, cap: 823_457, floor: 10, take: 0, kept: 0, repaid: 76_543, give: 0, loan: 0, sales: 0, purchases: 0,
    euro: 0, wageRatio: 50, reasons: [12], owed: 0, due: 0,
  };
  // Şema v24: yapılandırılmış borç, mali ceza, ayrılacağını söylemiş personel ve personele gelen teklif.
  owing.longPlan = 1;
  owing.planSeason = game.season;
  owing.breach = 1;
  club.staff[0]!.leaving = true;
  game.staffBids.push({ staff: club.staff[1]!.id, club: 2, fee: 12_000, wage: club.staff[1]!.wage + 100, until: game.today + 10 });
  // Şema v25: süren milli takım görevi (kadrosu, taktiği ve güven kaydıyla), biten görev ve teklif bekleme günü.
  const job = startNational(game, 0);
  job.notes.push({ day: game.today, kind: 0, delta: -4, a: 1, b: 102 });
  game.intl.past.push({ nation: 0, from: game.today - 60, to: game.today - 5, p: 3, w: 1, d: 1, l: 1, titles: 0, reason: 0 });
  game.intl.quiet = game.today + 90;
  return game;
}

/** Değerin şekli: anahtar yolları ve türleri (dizilerde eleman şekillerinin birleşimi). */
function shapeOf(value: unknown, pathKey: string, out: Set<string>): void {
  if (value === null) out.add(`${pathKey}:null`);
  else if (Array.isArray(value)) {
    out.add(`${pathKey}:array`);
    for (const item of value) shapeOf(item, `${pathKey}[]`, out);
  } else if (typeof value === 'object') {
    out.add(`${pathKey}:object`);
    // Gelen kutusu parametreleri ve veri paketi serbest biçimlidir.
    if (pathKey.endsWith('.params')) return;
    for (const key of Object.keys(value)) shapeOf((value as Record<string, unknown>)[key], `${pathKey}.${key}`, out);
  } else out.add(`${pathKey}:${typeof value}`);
}

function shape(game: GameState): string[] {
  const out = new Set<string>();
  shapeOf({ ...game, pack: null, live: null, lastMatch: null, pending: null }, '', out);
  return [...out].filter((line) => !line.endsWith(':null')).sort();
}

describe('kayıt örnekleri', () => {
  it.runIf(process.env.WRITE_FIXTURE)('güncel şema sürümünün örneğini yazar', () => {
    const file = fileFor(SCHEMA_VERSION);
    if (existsSync(file)) throw new Error(`${file} zaten var; var olan örnek asla değiştirilmez.`);
    writeFileSync(file, encodeSaveFile(serializeGame(buildSample())) + '\n');
  });

  it('her şema sürümü için bir örnek dosya var', () => {
    const versions = readdirSync(dir)
      .map((name) => /^v(\d+)\.json$/.exec(name)?.[1])
      .filter((v): v is string => v !== undefined)
      .map(Number)
      .sort((a, b) => a - b);
    expect(versions).toEqual(Array.from({ length: SCHEMA_VERSION }, (_, i) => i + 1));
  });

  it.each(supported)('v%i örneği güncel motorla açılır ve oynanır', (version) => {
    const envelope = decodeSaveFile(readFileSync(fileFor(version), 'utf8'));
    expect(envelope.schemaVersion).toBe(version);
    const game = deserializeGame(envelope);
    expect(game.meta).toMatchObject({ seed: 'ornek-kayit', managerName: 'Örnek Menajer' });
    expect(game.inbox.length).toBeGreaterThan(0);
    expect(stateProblems(game)).toEqual([]);

    // Yüklenen oyun sezon devrini de geçerek oynanabilir ve yeniden kaydedilebilir.
    const season = game.season;
    while (game.season === season) play(game, 30);
    expect(stateProblems(game)).toEqual([]);
    const again = deserializeGame(serializeGame(game));
    expect(hashGame(again)).toBe(hashGame(game));
  }, 60000);

  it('v14 dünya kaydı (altı ülke, eski dört gruplu kıta kupaları) açılır; sezon eski düzende biter, yenisi yeni düzende kurulur', () => {
    // Dosya, v14 şemasının son commit'indeki motorla üretildi (altı ülke, ülke başına 6 + 4 kulüp, 75. gün): kıta
    // kupaları grup aşamasının ortasında. Var olan örnek asla değiştirilmez.
    const envelope = decodeSaveFile(gunzipSync(readFileSync(path.join(dir, 'v14-world.json.gz'))).toString('utf8'));
    expect(envelope.schemaVersion).toBe(14);
    const game = deserializeGame(envelope);
    expect(game.meta).toMatchObject({ seed: 'ornek-dunya', managerName: 'Örnek Menajer' });
    expect(stateProblems(game)).toEqual([]);
    const continental = () => game.cups.filter((c) => c.nation < 0);
    // Süren kupalar eski düzeninde kalır: dört grup, tek maçlı eleme, ön eleme ve kıta listesi yok.
    expect(continental().map((c) => [c.groups.length, c.direct, c.qual, c.rounds.every((r) => r.legs === 1)])).toEqual([[4, 0, null, true], [4, 0, null, true]]);
    expect(game.clubs.every((c) => c.euro.length === 0)).toBe(true);
    for (const cup of continental()) expect(runQuery(game, 'cup', { id: cup.id }).phase).toBe(false);
    const season = game.season;
    const manager = { ...game.user, history: [...game.user.history] };
    // Sınanan kupa düzeni ve kariyer geçmişidir, sezonun nasıl bittiği değil: altı takımlı ligde şampiyonluk hedefini kaçıran
    // hoca kovulup yolu değiştirmesin diye yönetimin güveni her hafta sabit tutulur.
    const trusted = () => {
      game.clubs[game.user.clubId]!.board.confidence = 60;
    };
    while (game.season === season) {
      trusted();
      play(game, 7);
      expect(stateProblems(game)).toEqual([]);
    }
    const archive = game.archive[game.archive.length - 1]!;
    for (const cup of archive.cups.filter((c) => c.nation < 0)) expect(cup.winner).toBeGreaterThanOrEqual(0);
    expect(archive.cups.filter((c) => c.nation < 0)).toHaveLength(2);
    // Menajer profili ve kariyer geçmişi korunur; biten sezon geçmişe eklenir.
    expect(game.meta.managerName).toBe('Örnek Menajer');
    expect(game.user.history.slice(0, manager.history.length)).toEqual(manager.history);
    expect(game.user.history.length).toBe(manager.history.length + 1);
    // Yeni sezonda kıta kupaları yeni düzende kurulur: tek lig aşaması, çift maçlı turlar, tek maçlı final.
    expect(continental().length).toBeGreaterThanOrEqual(2);
    for (const cup of continental()) {
      expect(cup.groups.length).toBeLessThanOrEqual(1);
      expect(cup.direct).toBeGreaterThan(0);
      expect(cup.rounds.map((r) => r.legs)).toEqual([...cup.rounds.slice(1).map(() => 2), 1]);
    }
    trusted();
    play(game, 120);
    expect(stateProblems(game)).toEqual([]);
    const again = deserializeGame(serializeGame(game));
    expect(hashGame(again)).toBe(hashGame(game));
  }, 120000);

  it('desteklenmeyen eski sürümler anlaşılır hatayla reddedilir', () => {
    for (let version = 1; version < MIN_SUPPORTED_VERSION; version++) {
      const envelope = decodeSaveFile(readFileSync(fileFor(version), 'utf8'));
      try {
        deserializeGame(envelope);
        expect.unreachable();
      } catch (e) {
        expect(e).toBeInstanceOf(EngineError);
        expect((e as EngineError).code).toBe('save.tooOld');
      }
    }
  });

  it('güncel sürümün örneği, bugün üretilen kayıtla aynı şekildedir', () => {
    // Bu test kırılırsa durum şekli değişmiş demektir: SCHEMA_VERSION artırılmalı, migration yazılmalı
    // ve yeni sürümün örneği üretilmelidir. (Denge ayarı gibi davranış değişiklikleri şekli değiştirmez.)
    const stored = deserializeGame(decodeSaveFile(readFileSync(fileFor(SCHEMA_VERSION), 'utf8')));
    // Bir dizi iki örnekten birinde boşsa (ör. o tohumda hiç penaltı atışı olmadıysa) öğe yolları karşılaştırılmaz.
    const now = shape(buildSample());
    const then = shape(stored);
    const emptyIn = (list: string[], other: string[]) =>
      other.filter((path) => path.endsWith(':array')).map((path) => `${path.slice(0, -6)}[]`).filter((prefix) => !list.some((x) => x.startsWith(prefix)));
    const skip = [...emptyIn(now, then), ...emptyIn(then, now)];
    const comparable = (list: string[]) => list.filter((path) => !skip.some((prefix) => path.startsWith(prefix)));
    expect(comparable(now)).toEqual(comparable(then));
  });
});
