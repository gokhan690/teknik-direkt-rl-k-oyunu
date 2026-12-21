/**
 * V4 A3 profil kapsamı: altı üst ligin her birinde en değerli 30, en güçlü 30 ve en yüksek ücretli 30 oyuncunun
 * birleşimi + Süper Lig'de her takımın muhtemel ilk 11'i + Avrupa havuzunun en değerli 50 oyuncusu (tekilleştirilmiş).
 * Dünya: tohum "istanbul", kulüp 0, altı ülke, Avrupa havuzu açık. Sayılar `docs/V4-VERI-DENETIM.md` A3 bölümüne girer.
 */
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ageOn } from '../../src/engine/core/gameDate';
import { P } from '../../src/engine/model/attrs';
import type { Player } from '../../src/engine/model/state';
import { archetypeOf } from '../../src/engine/player/archetypes';
import { bestPosition } from '../../src/engine/player/rating';
import { createGame } from '../../src/engine/sim/newGame';
import { createTactic } from '../../src/engine/tactics/tactic';
import { pickLineup } from '../../src/engine/tactics/select';

const OUT = process.env.KAPSAM_RAPOR;
const LIST = process.env.KAPSAM_LISTE;
const game = createGame({ seed: 'istanbul', managerName: 'Denetim', clubId: 0, nations: [0, 1, 2, 3, 4, 5], light: true });
const byId = new Map(game.players.map((p) => [p.id, p]));
const squadOf = (clubId: number): Player[] => game.clubs[clubId]!.squad.map((id) => byId.get(id)!);

interface Scoped { p: Player; why: Set<string>; club: number }

function scope(): Scoped[] {
  const out = new Map<number, Scoped>();
  const add = (p: Player, club: number, why: string): void => {
    const row = out.get(p.id) ?? { p, why: new Set<string>(), club };
    row.why.add(why);
    out.set(p.id, row);
  };
  const tops = game.comps.filter((c) => c.tier === 1 && c.nation >= 0 && c.nation <= 5 && c.clubs.length > 0);
  for (const comp of tops) {
    const players = comp.clubs.flatMap((id) => squadOf(id).map((p) => ({ p, club: id })));
    const keys: [string, (p: Player) => number][] = [['deger', (p) => p.value], ['guc', (p) => p.ca], ['ucret', (p) => p.contract?.wage ?? 0]];
    for (const [why, key] of keys) {
      for (const x of [...players].sort((a, b) => key(b.p) - key(a.p) || a.p.id - b.p.id).slice(0, 30)) add(x.p, x.club, why);
    }
    if (comp.nation === 0) {
      // Süper Lig: her takımın muhtemel ilk 11'i (kulübün kendi taktiğiyle, oyunun kadro seçicisi).
      for (const id of comp.clubs) {
        const tactic = createTactic(game.clubs[id]!.tactic.formation);
        pickLineup(tactic, squadOf(id), () => true, 0);
        for (const slot of tactic.slots) if (slot.player !== null) add(byId.get(slot.player)!, id, 'onbir');
      }
    }
  }
  // Avrupa havuzu: lig oynamayan (hafif) kulüplerin oyuncuları, değere göre ilk 50.
  const inTops = new Set(game.comps.filter((c) => c.nation >= 0 && c.nation <= 5).flatMap((c) => c.clubs));
  const pool = game.clubs.filter((c) => !inTops.has(c.id)).flatMap((c) => squadOf(c.id).map((p) => ({ p, club: c.id })));
  for (const x of pool.sort((a, b) => b.p.value - a.p.value || a.p.id - b.p.id).slice(0, 50)) add(x.p, x.club, 'havuz');
  return [...out.values()].sort((a, b) => a.p.id - b.p.id);
}

const LINE = (pos: number): string => (pos === P.GK ? 'kaleci' : pos <= P.WBR ? 'savunma' : pos <= P.MR ? 'orta saha' : 'hücum');

describe('profil kapsamı (A3)', () => {
  const list = scope();

  it('kapsam tekilleştirilmiştir; kaleciler ve savunmacılar içindedir', () => {
    expect(new Set(list.map((x) => x.p.id)).size).toBe(list.length);
    expect(list.length).toBeGreaterThan(300);
    const lines = new Map<string, number>();
    for (const x of list) lines.set(LINE(bestPosition(x.p.attrs, x.p.pos)), (lines.get(LINE(bestPosition(x.p.attrs, x.p.pos))) ?? 0) + 1);
    expect(lines.get('kaleci')!).toBeGreaterThanOrEqual(24);
    expect(lines.get('savunma')!).toBeGreaterThanOrEqual(80);

    // Sayım: incelenen (kapsam), veriyle desteklenen (kaynaklı künye alanı ya da istatistik), yalnız tahmin edilen (tarz).
    const named = list.filter((x) => x.p.data !== null);
    const withProf = named.filter((x) => x.p.data!.prof);
    const backed = withProf.filter((x) => x.p.data!.prof!.ev.some((e) => e !== 'style'));
    const report = {
      scope: list.length, generated: list.length - named.length, lines: Object.fromEntries(lines),
      why: Object.fromEntries(['deger', 'guc', 'ucret', 'onbir', 'havuz'].map((w) => [w, list.filter((x) => x.why.has(w)).length])),
      reviewed: withProf.length + named.filter((x) => !x.p.data!.prof).length,
      written: withProf.length, backed: backed.length, styleOnly: withProf.length - backed.length,
      fromStats: withProf.filter((x) => x.p.data!.prof!.basis === 'stats').length,
      // V4.1: kaynakta yazılı oyun tarzı (yüksek = en az bir alışkanlık yüksek güvenli) ve editör tahmini ayrı.
      cited: withProf.filter((x) => x.p.data!.prof!.basis === 'cited').length,
      citedHigh: withProf.filter((x) => x.p.data!.prof!.basis === 'cited' && x.p.data!.prof!.conf === 3).length,
      editor: withProf.filter((x) => x.p.data!.prof!.basis === 'editor').length,
      noEvidence: named.length - withProf.length,
      byArch: Object.fromEntries([...new Set(withProf.map((x) => x.p.data!.prof!.arch ?? '-'))].sort().map((a) => [a, withProf.filter((x) => (x.p.data!.prof!.arch ?? '-') === a).length])),
      quotaFilled: withProf.filter((x) => x.p.habits.length === 4 && x.p.data!.prof!.habits.length < 4).length,
    };
    // Profil yazılan oyuncuda kota doldurulmaz: alışkanlıklar yazılanla aynıdır.
    for (const x of withProf) expect(x.p.habits).toEqual(x.p.data!.prof!.habits);
    expect(report.quotaFilled).toBe(0);
    if (OUT) writeFileSync(OUT, JSON.stringify(report, null, 1));
    if (LIST) {
      const rows = list.filter((x) => x.p.data !== null).map((x) => {
        const pos = bestPosition(x.p.attrs, x.p.pos);
        return [x.p.data!.key, pos, x.p.foot, x.p.height, ageOn(x.p.birth, game.today), game.clubs[x.club]!.name, [...x.why].join('+'), archetypeOf(x.p.habits, pos) ?? ''].join('\t');
      });
      writeFileSync(LIST, rows.join('\n'));
    }
  });
});
