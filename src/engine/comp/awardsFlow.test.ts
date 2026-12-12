/**
 * B7 – normal oyun akışı: tam bir sezon gün gün oynanır (createGame + advance). Sezon ortasında gol kralı adayı
 * yabancı lige satılır, asist lideri serbest bırakılır; sezon sonunda eski lig ödülleri yine onlarındır ve eski
 * kulüpleriyle arşive girer. Aynı sezonda kullanıcının lig cezalısı Avrupa / kupa maçlarında cezasını düşürmez.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { stateProblems } from '../model/integrity';
import type { GameState, Player } from '../model/state';
import { fixtureDisc, leagueStats, SCOPE_LEAGUE } from '../player/stats';
import { advance } from '../sim/advance';
import { newWorldGame, resolveStop } from '../testkit';
import { standardTerms } from '../transfer/contract';
import { cashDeal } from '../transfer/deal';
import { executeTransfer, releasePlayer } from '../transfer/market';
import { playerOf } from '../world/lookup';
import { seasonSummaryView, statsView } from '../views/comp';
import { isContinental } from './cup';

interface Served {
  disc: number;
  before: number;
  after: number;
}

let g: GameState;
let season = 0;
let scorer: Player;
let scorerClub = 0;
let scorerGoals = 0;
let assister: Player;
let assisterClub = 0;
let assisterAssists = 0;
let banned: Player;
const served: Served[] = [];
let qualWiped: boolean | null = null;
/** Çeyrek final bitince: tur atlayanların işaretli oyuncularında kalan tek sarı sayıları. */
let quarterWiped: number[] | null = null;

/** Sezon ortasına gelince: gol kralı adayı yabancı lige gider, asist lideri serbest kalır. */
function shakeLeaders(): void {
  const comp = g.comps[0]!;
  const view = statsView(g, comp.id);
  const user = g.user.clubId;
  const top = view.goals.find((x) => x.club !== null && x.club.id !== user)!;
  scorer = playerOf(g, top.player);
  scorerClub = scorer.clubId!;
  // "Açık ara lider": gerçek maçlarda attıklarının üstüne, lig satırı 25 gole tamamlanır.
  const line = scorer.lines.find((l) => l.scope === SCOPE_LEAGUE && l.comp === comp.id && l.club === scorerClub)!;
  const extra = Math.max(0, 25 - line.stats.goals);
  line.stats.goals += extra;
  scorer.stats.goals += extra;
  scorerGoals = leagueStats(scorer, comp.id)!.goals;
  const abroad = g.clubs.find((c) => c.nation !== g.clubs[scorerClub]!.nation && g.comps[c.comp]!.tier === 1)!;
  executeTransfer(g, scorer, abroad, cashDeal(2_000_000), standardTerms(g, scorer, abroad, 3));

  const helper = view.assists.find((x) => x.player !== scorer.id && x.club !== null && x.club.id !== user)!;
  assister = playerOf(g, helper.player);
  assisterClub = assister.clubId!;
  const aLine = assister.lines.find((l) => l.scope === SCOPE_LEAGUE && l.comp === comp.id && l.club === assisterClub)!;
  aLine.stats.assists += 20;
  assister.stats.assists += 20;
  assisterAssists = leagueStats(assister, comp.id)!.assists;
  releasePlayer(g, assister);
}

beforeAll(() => {
  g = newWorldGame('odul-akis', 0, [0, 1, 2, 3, 4, 5], [0]);
  season = g.season;
  const club = g.clubs[g.user.clubId]!;
  // Kadronun son oyuncusu: iki maçlık kırmızı kart cezası ligde.
  banned = playerOf(g, club.squad[club.squad.length - 1]!);
  banned.susp = [2, 0, 0];
  banned.suspRed = [2, 0, 0];
  let shaken = false;
  const contA = g.cups.find((c) => isContinental(c) && c.qual !== null)!;
  const marked = contA.qual!.ties.flatMap((t) => [t.home, t.away]).map((id) => playerOf(g, g.clubs[id]!.squad[g.clubs[id]!.squad.length - 1]!));
  for (const p of marked) p.yellowAcc[2] = 1;
  const quarterMarked: Player[] = [];
  while (g.season === season) {
    const result = advance(g, { maxDays: 7 });
    if (result.stop === 'match' && g.pending?.kind === 'match') {
      const fixture = g.fixtures[g.pending.fixture]!;
      const disc = fixtureDisc(g, fixture);
      const before = banned.susp[0]!;
      // Lig cezası bittiyse, ilk Avrupa maçından önce yeni bir lig cezası verilir (Avrupa maçı düşürmemeli).
      if (before === 0 && disc === 2 && !served.some((s) => s.disc === 2)) {
        banned.susp[0] = 1;
        banned.suspRed[0] = 1;
      }
      const had = banned.susp[0]!;
      resolveStop(g, result.stop);
      served.push({ disc, before: had, after: banned.susp[0]! });
    } else resolveStop(g, result.stop);
    if (qualWiped === null && contA.qual!.ties.every((t) => t.winner >= 0)) qualWiped = marked.every((p) => p.yellowAcc[2] === 0);
    // Çeyrek final kurası çekilince her kulübün (sakat, oynayamayan) bir oyuncusuna iki sarı yazılır.
    const quarter = contA.rounds.find((r) => r.ties.length === 4);
    if (quarter && quarterMarked.length === 0 && quarter.ties.every((t) => t.winner < 0)) {
      for (const t of quarter.ties) {
        for (const id of [t.home, t.away]) {
          const p = playerOf(g, g.clubs[id]!.squad[g.clubs[id]!.squad.length - 1]!);
          p.injury = { kind: 0, until: g.today + 400 };
          p.yellowAcc[2] = 2;
          quarterMarked.push(p);
        }
      }
    }
    if (quarter && quarterWiped === null && quarterMarked.length > 0 && quarter.ties.every((t) => t.winner >= 0)) {
      const winners = new Set(quarter.ties.map((t) => t.winner));
      quarterWiped = quarterMarked.filter((p) => p.clubId !== null && winners.has(p.clubId)).map((p) => p.yellowAcc[2]!);
    }
    if (!shaken && g.season === season && g.comps[0]!.table[0]!.p >= 20) {
      shaken = true;
      shakeLeaders();
    }
  }
}, 300_000);

describe('B7 – sezon akışında ödüller', () => {
  it('yabancı lige giden gol kralı eski ligin ödülünü eski kulübüyle alır', () => {
    const archive = g.archive.find((a) => a.season === season)!;
    const award = archive.awards.find((a) => a.kind === 'topScorer' && a.comp === 0)!;
    expect(award.player).toBe(scorer.id);
    expect(award.value).toBe(scorerGoals);
    expect(award.value).toBeGreaterThanOrEqual(25);
    expect(award.club).toBe(scorerClub);
    expect(award.clubs).toEqual([scorerClub]);
    const shown = seasonSummaryView(g, season)!.awards.find((a) => a.kind === 'topScorer' && a.comp === 0)!;
    expect(shown.clubName).toBe(g.clubs[scorerClub]!.name);
  });

  it('serbest kalan asist lideri ödülü yine kazanır', () => {
    const archive = g.archive.find((a) => a.season === season)!;
    const award = archive.awards.find((a) => a.kind === 'topAssist' && a.comp === 0)!;
    expect(award.player).toBe(assister.id);
    expect(award.clubs[0]).toBe(assisterClub);
    expect(award.value).toBeGreaterThanOrEqual(assisterAssists);
  });

  it('geçmiş satırları kulüp + yarışma + dakika taşır; eski ligdeki satır eski kulüptedir', () => {
    const lines = scorer.history.filter((h) => h.season === season);
    const old = lines.find((h) => h.scope === SCOPE_LEAGUE && h.comp === 0)!;
    expect(old.clubId).toBe(scorerClub);
    expect(old.goals).toBe(scorerGoals);
    expect(old.mins).toBeGreaterThan(0);
    expect(old.starts).toBeGreaterThan(0);
    for (const h of lines) {
      expect(h.comp).toBeGreaterThanOrEqual(0);
      expect(h.mins).toBeGreaterThan(0);
      expect(h.mins).toBeLessThanOrEqual(h.apps * 130);
    }
    expect(stateProblems(g)).toEqual([]);
  });
});

describe('B7 – sezon akışında cezalar', () => {
  it('kullanıcının lig cezalısı: ceza yalnızca lig maçlarında düşer, kupa ve Avrupa maçında düşmez', () => {
    const whileBanned = served.filter((s) => s.before > 0);
    expect(whileBanned.some((s) => s.disc === 2)).toBe(true);
    expect(whileBanned.some((s) => s.disc === 0)).toBe(true);
    for (const s of whileBanned) expect(s.after).toBe(s.disc === 0 ? s.before - 1 : s.before);
    // Süper kupa (ulusal kupa kapsamı) sezonun ilk maçıdır: iki maçlık lig cezası ondan sonra da iki maçtır.
    expect(served[0]).toMatchObject({ before: 2, after: served[0]!.disc === 0 ? 1 : 2 });
  });

  it('kıta kupasında tek sarılar ön eleme bitince ve çeyrek finalden sonra silinir', () => {
    expect(qualWiped).toBe(true);
    expect(quarterWiped).not.toBeNull();
    expect(quarterWiped!.length).toBeGreaterThanOrEqual(3);
    expect(quarterWiped!.every((n) => n === 0)).toBe(true);
  });
});
