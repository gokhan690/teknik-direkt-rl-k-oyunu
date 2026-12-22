/**
 * §15 uzun koşu: verilen tohumla N sezon ilerletir; her sezonun başında (1 Temmuz, devirden sonra) ve sonunda
 * (30 Haziran, devirden önce) dünyanın ekonomi / kadro / yarışma göstergelerini JSON olarak yazar.
 *
 * Ortam: UZUN_SEED, UZUN_SEASONS (10), UZUN_MODE (tr = altı ülke + yalnız TR tam motor; all = altı ülke tam; trcup = yalnız TR +
 * beş arka plan ülkesi; tronly = yalnız TR), UZUN_OUT (json yolu). Bot menajer `tests/balance/harness.ts` ile aynıdır
 * (kovulursa tam motorlu ülkedeki teklifi seçer). Hem birleşik ağaçta hem tabanda aynı dosya koşar; bu yüzden
 * durum alanlarına gevşek tiplerle erişilir.
 * Çalıştırma: `UZUN_SEED=istanbul UZUN_MODE=tr UZUN_OUT=/tmp/x.json npx vitest run --config vitest.lab.config.ts tests/lab/uzun.lab.ts`.
 */

import { writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { it } from 'vitest';
import {
  acknowledgeSeasonEnd, advance, autoPickUserLineup, createGame, encodeSaveFile, finishUserMatch, promoteUserYouth,
  releaseOwnPlayer, renewContract, runQuery, serializeGame, stateProblems, takeJob, type GameState,
} from '../../src/engine';
import { expectedIncome, wageBill } from '../../src/engine/finance/finance';
import { fromYmd, toYmd } from '../../src/engine/core/gameDate';
import { GROUP_MIN, groupCounts } from '../../src/engine/player/groups';

const AGE_DAYS = 365.2425;
const STAR = 150;

type AnyRec = Record<string, unknown>;
const med = (a: number[]) => {
  if (a.length === 0) return 0;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)]!;
};
const mean = (a: number[]) => (a.length === 0 ? 0 : a.reduce((s, v) => s + v, 0) / a.length);
const q = (a: number[], p: number) => {
  if (a.length === 0) return 0;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor(s.length * p))]!;
};

function manageSquad(game: GameState, promote: boolean): void {
  if (promote) {
    const size = runQuery(game, 'squad', {}).players.length;
    const ready = runQuery(game, 'youth').players.filter((p) => p.age >= 17 && !p.foreignFull).slice(0, Math.max(3, 23 - size));
    for (const row of ready) {
      try {
        promoteUserYouth(game, row.id);
      } catch {
        break;
      }
    }
  }
  const squad = runQuery(game, 'squad', {}).players.sort((a, b) => b.ovr - a.ovr);
  const club = game.clubs[game.user.clubId!]!;
  const heavy = () => wageBill(game, club) * 52 > 0.58 * expectedIncome(game, club);
  const core = new Set(squad.slice(0, 14).map((p) => p.id));
  const keep = new Set(squad.slice(0, 24).map((p) => p.id));
  for (const row of squad) {
    if (row.contractYear > game.season + 1) continue;
    if (!keep.has(row.id) && row.age > 22) continue;
    if (!core.has(row.id) && heavy()) continue;
    const view = runQuery(game, 'player', { id: row.id });
    try {
      const answer = renewContract(game, row.id, { ...view.renewal!.ask, years: row.age >= 31 ? 1 : 3 });
      if (!answer.accepted && answer.ask) renewContract(game, row.id, answer.ask);
    } catch {
      // bütçe yetmezse ayrılır
    }
  }
  for (const row of squad.slice(30).reverse()) {
    try {
      releaseOwnPlayer(game, row.id);
    } catch {
      break;
    }
  }
}

/** Ülke başına (kulübün ülkesi) sayaç. */
function byNation(game: GameState, list: { nation: number }[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const x of list) out[x.nation] = (out[x.nation] ?? 0) + 1;
  void game;
  return out;
}

function snapshot(game: GameState, phase: 'start' | 'end') {
  const age = (birth: number) => (game.today - birth) / AGE_DAYS;
  const signed = game.players.filter((p) => p.clubId !== null);
  const clubNation = (p: { clubId: number | null }) => game.clubs[p.clubId!]!.nation;
  const wages = signed.map((p) => p.contract?.wage ?? 0);
  const values = signed.map((p) => p.value);
  const stars = signed.filter((p) => p.ca >= STAR);
  const clubNations = new Set(game.clubs.map((c) => c.nation));
  const fullNations = game.world.active;
  // Ücret dağılımı yetenek bandına göre (karşılaştırma bileşimden bağımsız olsun).
  const bands = [[0, 80], [80, 100], [100, 120], [120, 140], [140, 160], [160, 201]].map(([lo, hi]) => {
    const w = signed.filter((p) => p.ca >= lo! && p.ca < hi!).map((p) => p.contract?.wage ?? 0);
    return { lo, hi, n: w.length, med: med(w) };
  });
  const seasonStart = fromYmd(phase === 'start' ? game.season : game.season, 7, 1);
  const fresh = signed.filter((p) => p.contract && p.contract.start >= seasonStart);
  const clubs = game.clubs;
  const income = clubs.map((c) => {
    const l = c.fin.ledger;
    let s = 0;
    for (let i = 0; i < 6; i++) s += l[i] ?? 0;
    return s;
  });
  const conf = clubs.map((c) => c.board.confidence);
  const byId = new Map(game.players.map((p) => [p.id, p]));
  const squadOfClub = (c: (typeof clubs)[number]) => c.squad.map((id) => byId.get(id)!).filter(Boolean);
  const gaps = clubs.filter((c) => {
    const squad = squadOfClub(c);
    const counts = groupCounts(squad);
    return squad.length < 18 || counts.some((n, g) => n < GROUP_MIN[g]!);
  });
  const noGk = clubs.filter((c) => groupCounts(squadOfClub(c))[0] === 0);
  const youngMins = signed.filter((p) => age(p.birth) < 22).reduce((s, p) => s + p.stats.mins, 0);
  const allMins = signed.reduce((s, p) => s + p.stats.mins, 0);
  const owner = clubs.map((c) => c.fin.ownerNote as AnyRec | null).filter((n) => n && n.season === game.season) as AnyRec[];
  const hist = game.transfers.history;
  const tr = hist.filter((t) => t.kind === 'transfer');
  const free = hist.filter((t) => t.kind === 'free');
  const contCups = game.cups.filter((c) => c.nation < 0);
  const euro = contCups.map((c) => ({ kind: c.kind, n: c.clubs.length, byNation: byNation(game, c.clubs.map((id) => ({ nation: clubs[id]!.nation }))) }));
  // Yarışma tamamlanma (sezon sonu anlamlı).
  const compsDone = game.comps.map((c) => {
    const fx = game.fixtures.filter((f) => f.comp === c.id);
    const expected = c.rounds * Math.floor(c.clubs.length / 2);
    return { id: c.id, nation: c.nation, tier: c.tier, fx: fx.length, played: fx.filter((f) => f.played).length, expected,
      done: fx.length > 0 && fx.every((f) => f.played) && fx.length >= expected, u19: c.u19?.round ?? -1 };
  });
  const cupsDone = game.cups.map((c) => {
    const fx = game.fixtures.filter((f) => f.cup === c.id);
    return { id: c.id, kind: c.kind, nation: c.nation, clubs: c.clubs.length, fx: fx.length, played: fx.filter((f) => f.played).length,
      winner: c.winner, done: c.winner >= 0 && fx.every((f) => f.played) };
  });
  const intlFx = game.intl.fixtures;
  const intl = {
    fx: intlFx.length, played: intlFx.filter((f) => f.played).length, finals: intlFx.filter((f) => f.stage !== 0).length,
    finalsPlayed: intlFx.filter((f) => f.stage !== 0 && f.played).length, history: game.intl.history.length,
    lastWinner: game.intl.history[game.intl.history.length - 1] ?? null,
  };
  const pipeline = signed.filter((p) => age(p.birth) < 22 && p.pa >= STAR).length;
  const u19Pa = clubs.reduce((s, c) => s + c.u19.filter((p) => p.pa >= STAR).length, 0);
  return {
    phase, season: game.season, day: toYmd(game.today),
    players: game.players.length, signed: signed.length, free: game.players.length - signed.length,
    wageMed: med(wages), wageMean: mean(wages), wageP90: q(wages, 0.9), wageMax: Math.max(...wages),
    wageMedByNation: Object.fromEntries([0, 1, 2, 3, 4, 5].map((n) => [n, med(signed.filter((p) => clubNation(p) === n).map((p) => p.contract?.wage ?? 0))])),
    wageBands: bands,
    freshN: fresh.length, freshWageMed: med(fresh.map((p) => p.contract!.wage)),
    valueMed: med(values), valueMean: mean(values), valueMax: Math.max(...values), valueTotal: values.reduce((s, v) => s + v, 0),
    caMean: mean(signed.map((p) => p.ca)), ageMean: mean(signed.map((p) => age(p.birth))),
    stars: stars.length, starsOut: stars.filter((p) => !clubNations.has(p.nation)).length,
    signedOut: signed.filter((p) => !clubNations.has(p.nation)).length, starsByNation: byNation(game, stars.map((p) => ({ nation: clubNation(p) }))),
    starsAge: { u24: stars.filter((p) => age(p.birth) < 24).length, a24_29: stars.filter((p) => age(p.birth) >= 24 && age(p.birth) < 30).length,
      a30: stars.filter((p) => age(p.birth) >= 30).length },
    ca140: signed.filter((p) => p.ca >= 140).length, ca160: signed.filter((p) => p.ca >= 160).length,
    paStars: signed.filter((p) => p.pa >= STAR).length, pipeline, u19Pa,
    youngMinShare: allMins === 0 ? 0 : youngMins / allMins,
    young900: signed.filter((p) => age(p.birth) < 22 && p.stats.mins >= 900).length,
    transfers: tr.length, frees: free.length, fees: tr.reduce((s, t) => s + t.fee, 0), maxFee: Math.max(0, ...tr.map((t) => t.fee)),
    loans: hist.filter((t) => t.kind === 'loan').length, youthIn: hist.filter((t) => t.kind === 'youth').length,
    retired: hist.filter((t) => t.kind === 'retire').map((t) => t.player),
    released: hist.filter((t) => t.kind === 'release').length,
    balance: clubs.reduce((s, c) => s + c.fin.balance, 0), debt: clubs.reduce((s, c) => s + c.fin.debt, 0),
    debtClubs: clubs.filter((c) => c.fin.debt > 0).length, negCash: clubs.filter((c) => c.fin.balance < 0).length,
    income: income.reduce((s, v) => s + v, 0), wagesPaid: clubs.reduce((s, c) => s + (c.fin.ledger[6] ?? 0), 0),
    stress: [0, 1, 2].map((k) => clubs.filter((c) => c.fin.stress === k).length),
    confMean: mean(conf), confLow: conf.filter((c) => c < 30).length, userConf: clubs[game.user.clubId ?? 0]!.board.confidence,
    ownerTake: owner.reduce((s, n) => s + Number(n.take ?? 0), 0), ownerGive: owner.reduce((s, n) => s + Number(n.give ?? 0), 0),
    ownerLoan: owner.reduce((s, n) => s + Number(n.loan ?? 0), 0), ownerTakeClubs: owner.filter((n) => Number(n.take) > 0).length,
    ownerGiveClubs: owner.filter((n) => Number(n.give) > 0).length,
    gaps: gaps.length, noGk: noGk.length, squadMin: Math.min(...clubs.map((c) => c.squad.length)), squadMax: Math.max(...clubs.map((c) => c.squad.length)),
    euro, compsDone, cupsDone, intl, userClub: game.user.clubId, active: [...game.world.active], fullNations,
    problems: stateProblems(game, 5),
  };
}

function starsDetail(game: GameState) {
  const m = new Map<number, { ca: number; age: number; nation: number }>();
  for (const p of game.players) {
    if (p.clubId === null || p.ca < STAR - 10) continue;
    m.set(p.id, { ca: p.ca, age: (game.today - p.birth) / AGE_DAYS, nation: game.clubs[p.clubId]!.nation });
  }
  return m;
}

it('uzun koşu', () => {
  const seed = process.env.UZUN_SEED ?? 'istanbul';
  const seasons = Number(process.env.UZUN_SEASONS ?? 10);
  const mode = process.env.UZUN_MODE ?? 'tr';
  const out = process.env.UZUN_OUT ?? `/tmp/uzun-${seed}-${mode}.json`;
  const world: AnyRec =
    mode === 'all' ? { nations: [0, 1, 2, 3, 4, 5], active: [0, 1, 2, 3, 4, 5] }
      : mode === 'pool' ? { nations: [0, 1, 2, 3, 4, 5], active: [0], light: true }
      : mode === 'trcup' ? { nations: [0], active: [0], background: [1, 2, 3, 4, 5] }
        : mode === 'tronly' ? { nations: [0], active: [0] }
          : { nations: [0, 1, 2, 3, 4, 5], active: [0] };
  const tc = performance.now();
  const game = createGame({ seed, managerName: 'Uzun Kosu', clubId: 0, ...world });
  const createMs = performance.now() - tc;
  const rec: AnyRec[] = [];
  const sizes: AnyRec[] = [{ season: game.season, at: 'start', bytes: Buffer.byteLength(encodeSaveFile(serializeGame(game)), 'utf8') }];
  rec.push(snapshot(game, 'start'));
  const weekMs: number[] = [];
  const rollMs: number[] = [];
  const seasonMs: number[] = [];
  let weekAcc = 0;
  let days = 0;
  let rollover = false;
  let renewedIn = -1;
  let fired = 0;
  let prevStars = starsDetail(game);
  const starFlow: AnyRec[] = [];
  const finalSeason = game.season + seasons;
  let seasonT = 0;
  while (game.season < finalSeason) {
    // 30 Haziran: devirden hemen önce sezon sonu ölçümü (süreye dahil değil).
    const next = toYmd(game.today + 1);
    if (next.month === 7 && next.day === 1 && game.pending === null) {
      const end = snapshot(game, 'end');
      (end as AnyRec).fired = fired;
      (end as AnyRec).archive = game.archive[game.archive.length - 1] ?? null;
      rec.push(end);
      prevStars = starsDetail(game);
      seasonMs.push(seasonT);
      seasonT = 0;
    }
    const t0 = performance.now();
    const before = game.season;
    const result = advance(game, { maxDays: 1 });
    if (game.season !== before) rollover = true;
    if (result.stop === 'match') {
      autoPickUserLineup(game);
      finishUserMatch(game);
    }
    const dt = performance.now() - t0;
    weekAcc += dt;
    seasonT += dt;
    if (result.daysAdvanced > 0) {
      days++;
      if (days % 7 === 0) {
        (rollover ? rollMs : weekMs).push(weekAcc);
        weekAcc = 0;
        rollover = false;
      }
    }
    if (result.stop === 'fired') {
      fired++;
      const offers = game.user.offers;
      takeJob(game, offers.find((id) => game.world.active.includes(game.clubs[id]!.nation)) ?? offers[0]!);
    }
    if (result.stop === 'seasonEnd') acknowledgeSeasonEnd(game);
    if (game.season !== before) {
      // Devirden sonra: yeni sezon başı ölçümü + yıldız akışı (emeklilik, düşüş, yeni yıldız).
      const start = snapshot(game, 'start');
      const retiredIds = new Set((start.retired as number[]));
      const now = starsDetail(game);
      const prevStarList = [...prevStars.entries()].filter(([, v]) => v.ca >= STAR);
      const retiredStars = prevStarList.filter(([id]) => retiredIds.has(id));
      const goneOther = prevStarList.filter(([id]) => !retiredIds.has(id) && !game.players.some((p) => p.id === id && p.clubId !== null));
      starFlow.push({
        season: game.season,
        retiredStars: retiredStars.length, retiredStarAges: retiredStars.map(([, v]) => Math.round(v.age)),
        retiredAll: retiredIds.size, unsignedStars: goneOther.length,
      });
      rec.push(start);
      sizes.push({ season: game.season, at: 'start', bytes: Buffer.byteLength(encodeSaveFile(serializeGame(game)), 'utf8') });
      void now;
    }
    const month = runQuery(game, 'shell').date.month;
    if ((month === 4 || month === 7) && renewedIn !== game.season * 100 + month) {
      renewedIn = game.season * 100 + month;
      manageSquad(game, month === 7);
    }
  }
  // Sezon içi yıldız geçişi: sezon sonu yıldızları ile bir önceki sezon sonu arasındaki fark ayrıca hesaplanır (betik).
  const sorted = [...weekMs].sort((a, b) => a - b);
  const timing = {
    createMs, weeks: weekMs.length, avgWeek: mean(weekMs), p95: q(sorted, 0.95), maxWeek: Math.max(...weekMs),
    rollAvg: mean(rollMs), rollMax: Math.max(...rollMs), seasonMs,
  };
  writeFileSync(out, JSON.stringify({ seed, mode, seasons, timing, sizes, starFlow, rec }, null, 0));
  console.log(`${seed} ${mode}: hafta ort ${timing.avgWeek.toFixed(1)} ms, p95 ${timing.p95.toFixed(0)}, en yavaş ${timing.maxWeek.toFixed(0)}, devir ${timing.rollMax.toFixed(0)}`);
});
