/** Puan durumu: sonuç işleme ve sıralama. */

import type { ClubId, CompId, Fixture, LeagueRules, TableRow } from '../model/state';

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

/**
 * İkili averaj: puanı eşit kulüpler, aralarındaki bütün lig maçları oynandıysa önce o maçlarda toplanan puana,
 * sonra o maçlardaki averaja göre sıralanır; hâlâ eşitlerse genel sıra (averaj, atılan gol …) geçerlidir.
 * Aralarındaki maçlar bitmediyse genel averaj sırası değişmez. Tablo `sortTable` ile sıralanmış olmalıdır.
 */
export function applyHeadToHead(table: TableRow[], rules: LeagueRules, fixtures: readonly Fixture[], comp: CompId): void {
  if (!rules.h2h) return;
  const group = new Map<ClubId, number>();
  const runs: [number, number][] = [];
  for (let i = 0; i < table.length; ) {
    let j = i + 1;
    while (j < table.length && table[j]!.pts === table[i]!.pts) j++;
    // Aralarındaki maçların bitmiş olması için her kulübün en az 2 × (n − 1) maç oynamış olması gerekir.
    let ready = j - i >= 2;
    for (let k = i; ready && k < j; k++) if (table[k]!.p < 2 * (j - i - 1)) ready = false;
    if (ready) {
      for (let k = i; k < j; k++) group.set(table[k]!.club, runs.length);
      runs.push([i, j]);
    }
    i = j;
  }
  if (runs.length === 0) return;
  const played = runs.map(() => 0);
  const mini = new Map<ClubId, [number, number]>();
  const add = (club: ClubId, pts: number, gd: number) => {
    const m = mini.get(club);
    if (m) {
      m[0] += pts;
      m[1] += gd;
    } else mini.set(club, [pts, gd]);
  };
  for (const f of fixtures) {
    if (f.comp !== comp || f.cup >= 0 || !f.played) continue;
    const g = group.get(f.home);
    if (g === undefined || group.get(f.away) !== g) continue;
    played[g]!++;
    const draw = f.hg === f.ag;
    add(f.home, draw ? rules.pointsDraw : f.hg > f.ag ? rules.pointsWin : 0, f.hg - f.ag);
    add(f.away, draw ? rules.pointsDraw : f.ag > f.hg ? rules.pointsWin : 0, f.ag - f.hg);
  }
  runs.forEach(([from, to], g) => {
    const n = to - from;
    if (played[g] !== n * (n - 1)) return;
    const part = table.slice(from, to).sort((a, b) => {
      const x = mini.get(a.club) ?? [0, 0];
      const y = mini.get(b.club) ?? [0, 0];
      return y[0] - x[0] || y[1] - x[1] || compareRows(a, b);
    });
    for (let k = 0; k < n; k++) table[from + k] = part[k]!;
  });
}

/** Kulübün tablodaki sırası (1 tabanlı); yoksa 0. */
export function positionOf(table: readonly TableRow[], club: ClubId): number {
  for (let i = 0; i < table.length; i++) if (table[i]!.club === club) return i + 1;
  return 0;
}
