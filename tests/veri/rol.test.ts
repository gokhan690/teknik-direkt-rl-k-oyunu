/**
 * V4 A3 rol deneyi: aynı takım, aynı rakip, aynı güç ve aynı taktikle yalnızca BİR oyuncunun profili (rol arketipi)
 * değiştirilir; maçlar aynı tohumla iki kez oynanır (eşli tasarım). Ölçülen şey gol değil, o oyuncunun yaptığı iştir:
 * arkaya koşu, ceza sahasında topla buluşma, topla ilerleme, kilit pas, hava topu ve kaleci çıkışı.
 *
 * Normal test koşusunda az maçla yalnızca yönü sınar; `npm run audit:roles` bütün maçlarla ölçer ve
 * `docs/V4-MAC-ETKISI.md` içindeki rol bölümünün verisini yazar.
 */
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { playToEnd } from '../../src/engine/match/engine';
import { CT, MT, type MatchState } from '../../src/engine/match/types';
import { P } from '../../src/engine/model/attrs';
import { archetype, ARCHETYPES } from '../../src/engine/player/archetypes';
import { setupMatch } from '../../src/engine/sim/matchday';
import { newGame } from '../../src/engine/testkit';

const OUT = process.env.ROL_RAPOR;
const N = Number(process.env.ROL_MAC ?? (OUT ? 1200 : 150));

const g = newGame('rol-deneyi');
const allLeague = g.fixtures.filter((f) => f.cup < 0);
const league = allLeague.slice(0, N);
/**
 * Kaleci çıkışı ender bir olaydır (maç başına ~0,5): 150 eşli maçta farkın standart hatası farkın kendisi kadardır ve
 * yön tek tohumda rastlantıyla tersine dönebiliyordu (V4 kabul: 150 maçta −0,03). Kaleci çiftleri bu yüzden normal
 * koşuda da ligin bütün maçlarıyla (612 eşli maç) ölçülür; iddia ve yönü aynıdır.
 */
const keeperLeague = OUT ? league : allLeague.slice(0, Math.max(N, allLeague.length));

/** Ev sahibinin sahadaki oyuncusu: verilen mevkilerden ilkinde oynayan (yoksa −1). */
function slotOf(ms: MatchState, positions: readonly number[]): number {
  const t = ms.teams[0]!;
  for (let slot = 0; slot < t.xi.length; slot++) {
    if (t.xi[slot]! >= 0 && positions.includes(t.tactic.slots[slot]!.pos)) return slot;
  }
  return -1;
}

function setArch(ms: MatchState, slot: number, key: string): void {
  ms.players[ms.teams[0]!.xi[slot]!]!.habits = [...archetype(key)!.habits];
}

type Read = (ms: MatchState) => number;
/** Ölçülen oyuncu: maç başında o yuvada olan oyuncu (oyundan çıksa da sayaçları onda kalır). */
let pinned = -1;
const c = (counter: number): Read => (ms) => ms.players[pinned]?.c[counter] ?? 0;

interface Col { label: string; read: Read }
const PLAYER_COLS: Col[] = [
  { label: 'Arkaya koşu', read: c(CT.run) },
  { label: 'Koşuda top aldı', read: c(CT.runOk) },
  { label: 'Ceza sahasında pas aldı', read: c(CT.boxRecv) },
  { label: 'Topla ilerleme denemesi', read: c(CT.drib) },
  { label: 'Başarılı ilerleme', read: c(CT.dribOk) },
  { label: 'Kilit pas', read: c(CT.key) },
  { label: 'Hava topu', read: c(CT.aerial) },
  { label: 'Kazanılan hava topu', read: c(CT.aerialWon) },
  { label: 'Şut', read: c(CT.shot) },
  { label: 'Pas', read: c(CT.pass) },
];
const TEAM_COLS: Col[] = [
  { label: 'Takım: ceza sahasına giriş', read: (ms) => ms.teams[0]!.metric[MT.boxEntry]! },
  { label: 'Takım: xG', read: (ms) => ms.teams[0]!.stats.xg },
  { label: 'Takım: gol', read: (ms) => ms.score[0]! },
];
const KEEPER_COLS: Col[] = [
  { label: 'Kaleci çıkışı (kesilen ara pası)', read: c(CT.sweep) },
  { label: 'Rakibin arkaya koşuda top alması', read: (ms) => sumSide(ms, 1, CT.runOk) },
  { label: 'Rakibin arkaya koşu denemesi', read: (ms) => sumSide(ms, 1, CT.run) },
  { label: 'Kurtarış', read: c(CT.save) },
  { label: 'Yenen gol', read: (ms) => ms.score[1]! },
];

function sumSide(ms: MatchState, side: number, counter: number): number {
  let s = 0;
  for (const p of ms.players) if (p.side === side) s += p.c[counter]!;
  return s;
}

export interface PairRow { label: string; a: number; b: number; diff: number; ci: number; n: number }

/**
 * Eşli ölçüm: her maçta `positions` mevkisindeki oyuncu önce `a`, sonra `b` arketipiyle oynar. `prep` iki kolda da
 * aynı uygulanır (ör. yüksek savunma hattı). Dönen satırlar: iki kolun ortalaması, farkın ortalaması ve %95 güven aralığı.
 */
function pair(
  positions: readonly number[], a: string, b: string, cols: Col[], prep?: (ms: MatchState, slot: number) => void, fixtures = league,
): PairRow[] {
  const diffs: number[][] = cols.map(() => []);
  const sums = cols.map(() => [0, 0]);
  for (const fixture of fixtures) {
    const vals: number[][] = [];
    for (const key of [a, b]) {
      const ms = setupMatch(g, fixture, false, [true, true]);
      const slot = slotOf(ms, positions);
      if (slot < 0) break;
      prep?.(ms, slot);
      setArch(ms, slot, key);
      pinned = ms.teams[0]!.xi[slot]!;
      playToEnd(ms);
      vals.push(cols.map((col) => col.read(ms)));
    }
    if (vals.length < 2) continue;
    cols.forEach((_, i) => {
      diffs[i]!.push(vals[0]![i]! - vals[1]![i]!);
      sums[i]![0]! += vals[0]![i]!;
      sums[i]![1]! += vals[1]![i]!;
    });
  }
  return cols.map((col, i) => {
    const d = diffs[i]!;
    const n = d.length;
    const mean = d.reduce((x, y) => x + y, 0) / Math.max(1, n);
    const variance = d.reduce((x, y) => x + (y - mean) * (y - mean), 0) / Math.max(1, n - 1);
    return { label: col.label, a: sums[i]![0]! / Math.max(1, n), b: sums[i]![1]! / Math.max(1, n), diff: mean, ci: 1.96 * Math.sqrt(variance / Math.max(1, n)), n };
  });
}

const STRIKER = [P.ST];
const WINGER = [P.AML, P.AMR, P.ML, P.MR];
const FULLBACK = [P.DL, P.DR, P.WBL, P.WBR];
const row = (rows: PairRow[], label: string): PairRow => rows.find((r) => r.label === label)!;
/** Fark, güven aralığının dışında mı (sıfırdan ayrılıyor mu)? */
const clear = (r: PairRow): boolean => Math.abs(r.diff) > r.ci;

describe('rol deneyi: yalnız profil değişir', () => {
  it('her arketip çifti en az bir işte güven aralığının dışında ayrışır', () => {
    const striker = pair(STRIKER, 'runnerStriker', 'linkStriker', [...PLAYER_COLS, ...TEAM_COLS]);
    const winger = pair(WINGER, 'invertedWinger', 'touchlineWinger', [...PLAYER_COLS, ...TEAM_COLS]);
    const fullback = pair(FULLBACK, 'overlappingFullback', 'invertedFullback', [...PLAYER_COLS, ...TEAM_COLS]);
    const high = (ms: MatchState): void => { ms.teams[0]!.tactic.defLine = 3; };
    const deep = (ms: MatchState): void => { ms.teams[0]!.tactic.defLine = 1; };
    const keeperHigh = pair([P.GK], 'sweeperKeeper', 'lineKeeper', KEEPER_COLS, high, keeperLeague);
    const keeperDeep = pair([P.GK], 'sweeperKeeper', 'lineKeeper', KEEPER_COLS, deep, keeperLeague);

    // Yön: arkaya koşan santrfor daha çok koşar ve hava topuna çıkar; bağlantı santrforu daha az.
    expect(row(striker, 'Arkaya koşu').diff).toBeGreaterThan(0);
    expect(clear(row(striker, 'Arkaya koşu'))).toBe(true);
    expect(row(striker, 'Hava topu').diff).toBeGreaterThan(0);
    // İçe kat eden kanat daha çok topla ilerler ve şut çeker.
    expect(row(winger, 'Topla ilerleme denemesi').diff).toBeGreaterThan(0);
    expect(clear(row(winger, 'Topla ilerleme denemesi')) || clear(row(winger, 'Şut'))).toBe(true);
    // Bekler en az bir işte ayrışır.
    expect(fullback.some(clear)).toBe(true);
    // Süpürücü kaleci daha çok ara pası keser; yüksek hatta kesilen top sayısı derin hattakinden çoktur.
    expect(row(keeperHigh, 'Kaleci çıkışı (kesilen ara pası)').diff).toBeGreaterThan(0);
    expect(row(keeperHigh, 'Kaleci çıkışı (kesilen ara pası)').a).toBeGreaterThan(row(keeperDeep, 'Kaleci çıkışı (kesilen ara pası)').a);
    // Deney tasarımı: yeterli maç ve bütün arketipler geçerli.
    for (const rows of [striker, winger, fullback, keeperHigh]) expect(rows[0]!.n).toBeGreaterThanOrEqual(Math.min(100, Math.floor(N * 0.5)));
    expect(ARCHETYPES.length).toBe(8);

    if (OUT) {
      writeFileSync(OUT, JSON.stringify({
        matches: league.length, seed: 'rol-deneyi',
        pairs: [
          { title: 'Santrfor: arkaya koşan − bağlantı', a: 'runnerStriker', b: 'linkStriker', rows: striker },
          { title: 'Kanat: içe kat eden − çizgi', a: 'invertedWinger', b: 'touchlineWinger', rows: winger },
          { title: 'Bek: bindiren − oyun kurucu', a: 'overlappingFullback', b: 'invertedFullback', rows: fullback },
          { title: 'Kaleci (yüksek savunma hattı): süpürücü − çizgi', a: 'sweeperKeeper', b: 'lineKeeper', rows: keeperHigh },
          { title: 'Kaleci (derin savunma hattı): süpürücü − çizgi', a: 'sweeperKeeper', b: 'lineKeeper', rows: keeperDeep },
        ],
      }, null, 1));
    }
  }, 1_800_000);
});
