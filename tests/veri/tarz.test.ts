/**
 * V4.1 V2c — oyun tarzı profili sayımı, yalnızca yerleşik paketin kendisinden (ara dosyalardan değil).
 *
 * Her oyuncu tek bir sınıfa girer (öncelik sırasıyla):
 *  - `cited`: kaynakta yazılı oyun tarzı (`prof.basis: 'cited'`), yüksek (en az bir alışkanlık güven 3) / orta güven;
 *  - `stats`: yeterli dakikalı istatistikten hesaplanan profil;
 *  - `editor`: editör değerlendirmesi (tahmin);
 *  - `none`: profil yok, alışkanlıklar tohumdan üretilir (tahmin).
 * "Tek tek incelendi" = kaynaklı profil + kaynağı okunup kanıt bulunamayan (`noStyle`). Ligler paketteki yerine göredir
 * (ülke kodu + kademe; hafif kıta kulüpleri `POOL`). Rapor: `TARZ_RAPOR=docs/v4-olcum/tarz.json npx vitest run tests/veri/tarz.test.ts`.
 */
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PACK } from '../../src/engine/datapack/defaultPack';
import { PACK_POSITIONS, type PackSquadPlayer } from '../../src/engine/datapack/schema';
import { HABIT_KEYS, HB } from '../../src/engine/model/habits';
import { archetypeOf, profileHabits } from '../../src/engine/player/archetypes';
import { profileMark } from '../../src/engine/world/packData';

const OUT = process.env.TARZ_RAPOR;
const TOP = ['TUR1', 'ENG1', 'GER1', 'ESP1', 'ITA1', 'FRA1'];
const WING = new Set(['AML', 'AMR', 'ML', 'MR']);

interface Row {
  players: number;
  reviewed: number;
  cited: number;
  citedHigh: number;
  citedMedium: number;
  stats: number;
  editor: number;
  editorReviewedNoEvidence: number;
  none: number;
  reviewedNoEvidence: number;
}

const row = (): Row => ({ players: 0, reviewed: 0, cited: 0, citedHigh: 0, citedMedium: 0, stats: 0, editor: 0, editorReviewedNoEvidence: 0, none: 0, reviewedNoEvidence: 0 });

function placed(): { p: PackSquadPlayer; league: string }[] {
  const out: { p: PackSquadPlayer; league: string }[] = [];
  for (const nation of DEFAULT_PACK.nations) {
    nation.leagues.forEach((league, i) => {
      for (const team of league.teams ?? []) for (const p of team.players) out.push({ p, league: `${nation.code}${i + 1}` });
    });
    for (const team of nation.light?.teams ?? []) for (const p of team.players ?? []) out.push({ p, league: 'POOL' });
  }
  return out;
}

describe('oyun tarzı profili sayımı (paketten)', () => {
  const list = placed();
  const leagues = new Map<string, Row>();
  const total = row();
  const habits = new Map<string, { high: number; medium: number }>();
  const arch = new Map<string, number>();
  const editorArch = new Map<string, number>();
  const a34 = { keepersCited: 0, sweeperDocumented: 0, lineKeeperStatement: 0, keeperCitedNoSweeper: 0, wingersCited: 0, cutsInside: 0, hugsLine: 0, invertedWinger: 0, touchlineWinger: 0 };

  for (const { p, league } of list) {
    const r = leagues.get(league) ?? row();
    leagues.set(league, r);
    const mark = profileMark(p);
    const kind = mark?.basis === 'cited' ? 'cited' : mark?.basis === 'stats' ? 'stats' : mark?.basis === 'editor' ? 'editor' : 'none';
    for (const x of [r, total]) {
      x.players++;
      if (kind === 'cited') {
        x.cited++;
        if (mark!.conf === 3) x.citedHigh++;
        else x.citedMedium++;
      } else x[kind]++;
      if (kind === 'cited' || p.noStyle) x.reviewed++;
      if (p.noStyle) {
        x.reviewedNoEvidence++;
        if (kind === 'editor') x.editorReviewedNoEvidence++;
      }
    }
    const pos = PACK_POSITIONS.indexOf(p.p ?? '');
    if (kind === 'cited') {
      const prof = p.prof!;
      prof.habits!.forEach((h, i) => {
        const c = habits.get(h) ?? { high: 0, medium: 0 };
        if (prof.hc![i] === 3) c.high++;
        else c.medium++;
        habits.set(h, c);
      });
      // Arketip oyunun kendi kuralıyla alışkanlıklardan okunur; kalecide "süpürme yok" çizgi kalecisi sayılmaz,
      // yalnız kaynağın açık ifadesi (`arch: 'lineKeeper'`) sayılır.
      let a = archetypeOf(mark!.habits, pos);
      if (a === 'lineKeeper' && prof.arch !== 'lineKeeper') a = null;
      arch.set(a ?? '-', (arch.get(a ?? '-') ?? 0) + 1);
      if (p.p === 'GK') {
        a34.keepersCited++;
        if (mark!.habits.includes(HB.sweeperKeeper)) a34.sweeperDocumented++;
        else if (prof.arch === 'lineKeeper') a34.lineKeeperStatement++;
        else a34.keeperCitedNoSweeper++;
      }
      if (WING.has(p.p ?? '')) {
        a34.wingersCited++;
        if (mark!.habits.includes(HB.cutsInside)) a34.cutsInside++;
        if (mark!.habits.includes(HB.hugsLine)) a34.hugsLine++;
        if (a === 'invertedWinger') a34.invertedWinger++;
        if (a === 'touchlineWinger') a34.touchlineWinger++;
      }
    } else if (kind === 'editor') {
      const a = p.prof!.arch ?? '-';
      editorArch.set(a, (editorArch.get(a) ?? 0) + 1);
    }
  }

  it('en az 1.000 oyuncu kaynaklı profil taşır; sınıflar ayrıktır ve toplamı tutar', () => {
    expect(total.cited).toBeGreaterThanOrEqual(1000);
    expect(total.cited + total.stats + total.editor + total.none).toBe(total.players);
    expect(total.citedHigh + total.citedMedium).toBe(total.cited);
    expect(total.reviewed).toBe(total.cited + total.reviewedNoEvidence);
    for (const lg of TOP) expect(leagues.get(lg)!.cited).toBeGreaterThan(0);
    // Kota yok: kaynaklı profilin alışkanlıkları yazılanların tamamıdır, dörtten fazla değildir.
    for (const { p } of list) {
      if (p.prof?.basis !== 'cited') continue;
      expect(profileHabits(p.prof.arch, p.prof.habits)).toHaveLength(p.prof.habits!.length);
      expect(p.prof.habits!.every((h) => (HABIT_KEYS as readonly string[]).includes(h))).toBe(true);
    }
  });

  it('rapor', () => {
    const sorted = <T,>(m: Map<string, T>): Record<string, T> => Object.fromEntries([...m.entries()].sort((a, b) => a[0].localeCompare(b[0])));
    const report = {
      total,
      top: Object.fromEntries(TOP.map((lg) => [lg, leagues.get(lg)!])),
      leagues: sorted(leagues),
      habits: Object.fromEntries([...habits.entries()].sort((a, b) => b[1].high + b[1].medium - a[1].high - a[1].medium || a[0].localeCompare(b[0]))),
      archetypes: sorted(arch),
      editorArchetypes: sorted(editorArch),
      a34,
    };
    expect(report.total.players).toBe(list.length);
    if (OUT) writeFileSync(OUT, JSON.stringify(report, null, 1));
  });
});
