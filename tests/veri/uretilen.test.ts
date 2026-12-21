/**
 * V4 A3: başlangıç kadrosunu tamamlayan üretilmiş (dolgu) oyuncuların denetimi. V3'te 25 adlı oyunculu bir kadroda
 * üretilen tek oyuncu kadronun ikinci en iyisi ve 21 M€ değerinde çıkıyordu (aynı dünya: tohum "istanbul", altı ülke).
 * Kural: belgelenmiş kadrosu olan kulüpte üretilen oyuncu yedek sırasındadır; fiyat tavanı yoktur.
 */
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ageOn } from '../../src/engine/core/gameDate';
import type { Player } from '../../src/engine/model/state';
import { bestPosition } from '../../src/engine/player/rating';
import { createGame } from '../../src/engine/sim/newGame';

const OUT = process.env.URETILEN_RAPOR;
const game = createGame({ seed: 'istanbul', managerName: 'Denetim', clubId: 0, nations: [0, 1, 2, 3, 4, 5] });
const byId = new Map(game.players.map((p) => [p.id, p]));

interface Row { club: string; nation: string; value: number; age: number; ca: number; pa: number; pos: number; rank: number; size: number; named: number; role: number; eleventh: number }

function rows(): Row[] {
  const out: Row[] = [];
  for (const club of game.clubs) {
    const squad = club.squad.map((id) => byId.get(id)!).sort((a: Player, b: Player) => b.ca - a.ca || a.id - b.id);
    const named = squad.filter((p) => p.data !== null);
    for (const p of squad) {
      if (p.data !== null) continue;
      out.push({
        club: club.name, nation: game.nations[club.nation]!.code, value: p.value, age: ageOn(p.birth, game.today), ca: p.ca, pa: Math.round(p.pa),
        pos: bestPosition(p.attrs, p.pos), rank: squad.indexOf(p) + 1, size: squad.length, named: named.length, role: p.contract?.role ?? -1,
        eleventh: named.length >= 11 ? named[10]!.ca : -1,
      });
    }
  }
  return out.sort((a, b) => b.value - a.value || a.club.localeCompare(b.club));
}

describe('üretilmiş dolgu oyuncuları', () => {
  const all = rows();
  const documented = all.filter((r) => r.named >= 11);

  it('belgelenmiş kadroda üretilen oyuncu ilk 11 düzeyinde ya da yıldız rolünde değildir', () => {
    expect(documented.length).toBeGreaterThan(50);
    for (const r of documented) {
      // Yeteneği, adlı oyuncuların on birincisini aşmaz (genç yuvasındaki gelişim payı ayrıdır: potansiyel sınırlanmaz).
      expect(r.ca, `${r.club} ${r.rank}/${r.size}`).toBeLessThanOrEqual(r.eleventh + 2);
      expect(r.role, r.club).toBeGreaterThanOrEqual(2);
    }
  });

  it('sabit fiyat tavanı yok: gelişime açık genç dolgu oyuncusu değerli olabilir', () => {
    // En değerli dolgu oyuncuları artık kadronun üst sırasındaki hazır oyuncular değil, gelişim payı olan gençlerdir.
    const top = all.slice(0, 10);
    expect(top.some((r) => r.pa - r.ca >= 15)).toBe(true);
    expect(all[0]!.value).toBeGreaterThan(2_000_000);
    if (OUT) writeFileSync(OUT, JSON.stringify({ total: all.length, over5: all.filter((r) => r.value >= 5e6).length, over10: all.filter((r) => r.value >= 1e7).length, top: all.slice(0, 25) }, null, 1));
  });
});
