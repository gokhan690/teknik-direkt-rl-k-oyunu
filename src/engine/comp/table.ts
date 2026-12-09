/** Puan durumu: sonuç işleme ve sıralama. */

import type { ClubId, LeagueRules, TableRow } from '../model/state';

export function createTable(clubs: readonly ClubId[]): TableRow[] {
  return clubs.map((club) => ({ club, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, form: [] }));
}

/** Sıralama: puan → averaj → atılan gol → galibiyet → kulüp kimliği (kararlı). */
export function compareRows(a: TableRow, b: TableRow): number {
  return (
    b.pts - a.pts || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf || b.w - a.w || a.club - b.club
  );
}

export function sortTable(table: TableRow[]): void {
  table.sort(compareRows);
}

function pushForm(row: TableRow, result: number): void {
  row.form.push(result);
  if (row.form.length > 5) row.form.shift();
}

/** Maç sonucunu tabloya işler ve tabloyu yeniden sıralar. */
export function applyResult(
  table: TableRow[], rules: LeagueRules, home: ClubId, away: ClubId, hg: number, ag: number,
): void {
  const h = table.find((r) => r.club === home);
  const a = table.find((r) => r.club === away);
  if (!h || !a) throw new Error('kulüp tabloda yok');
  h.p++;
  a.p++;
  h.gf += hg;
  h.ga += ag;
  a.gf += ag;
  a.ga += hg;
  if (hg > ag) {
    h.w++;
    a.l++;
    h.pts += rules.pointsWin;
    pushForm(h, 3);
    pushForm(a, 0);
  } else if (hg < ag) {
    a.w++;
    h.l++;
    a.pts += rules.pointsWin;
    pushForm(h, 0);
    pushForm(a, 3);
  } else {
    h.d++;
    a.d++;
    h.pts += rules.pointsDraw;
    a.pts += rules.pointsDraw;
    pushForm(h, 1);
    pushForm(a, 1);
  }
  sortTable(table);
}

/** Kulübün tablodaki sırası (1 tabanlı); yoksa 0. */
export function positionOf(table: readonly TableRow[], club: ClubId): number {
  for (let i = 0; i < table.length; i++) if (table[i]!.club === club) return i + 1;
  return 0;
}
