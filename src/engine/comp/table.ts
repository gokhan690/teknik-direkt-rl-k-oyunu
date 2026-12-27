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

/** Zincir 4: puan → galibiyet → averaj → atılan gol → kulüp kimliği. */
function compareWins(a: TableRow, b: TableRow): number {
  return b.pts - a.pts || b.w - a.w || compareRows(a, b);
}

export function sortTable(table: TableRow[], rules?: LeagueRules): void {
  table.sort(rules?.tie === 4 ? compareWins : compareRows);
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
  sortTable(table, rules);
}

/** Kuralın eşitlik bozma zinciri (0–4; `LeagueRules.tie`). Eski kayıtlarda alan yoktur: `h2h` alanından okunur. */
export function tieMode(rules: LeagueRules): number {
  return rules.tie ?? (rules.h2h ? 1 : 0);
}

/**
 * İkili averaj, ligin zincirine göre. Zincir 1'de puanı eşit kulüpler, 3'te puanı ve averajı eşit kulüpler,
 * 2'de puanı, averajı ve attığı gol, 4'te bunlarla birlikte galibiyeti de eşit kulüpler bir küme sayılır. Kümedeki kulüplerin aralarındaki bütün lig
 * maçları oynandıysa küme önce o maçlarda toplanan puana, sonra o maçlardaki averaja ve gole göre sıralanır
 * (üç ve daha çok kulüp tek küçük lig olarak; kural yeniden uygulanmaz); hâlâ eşitlerse genel sıra (averaj,
 * atılan gol …) geçerlidir. Aralarındaki maçlar bitmediyse genel sıra değişmez. Zincir 0'da ikili averaj yoktur.
 * Tablo `sortTable` ile sıralanmış olmalıdır.
 */
export function applyHeadToHead(table: TableRow[], rules: LeagueRules, fixtures: readonly Fixture[], comp: CompId): void {
  const mode = tieMode(rules);
  if (mode === 0) return;
  const same = (a: TableRow, b: TableRow): boolean =>
    a.pts === b.pts && (mode === 1 || a.gf - a.ga === b.gf - b.ga) && ((mode !== 2 && mode !== 4) || a.gf === b.gf) && (mode !== 4 || a.w === b.w);
  const group = new Map<ClubId, number>();
  const runs: [number, number][] = [];
  for (let i = 0; i < table.length; ) {
    let j = i + 1;
    while (j < table.length && same(table[j]!, table[i]!)) j++;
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
  const mini = new Map<ClubId, [number, number, number]>();
  const add = (club: ClubId, pts: number, gd: number, gf: number) => {
    const m = mini.get(club);
    if (m) {
      m[0] += pts;
      m[1] += gd;
      m[2] += gf;
    } else mini.set(club, [pts, gd, gf]);
  };
  for (const f of fixtures) {
    if (f.comp !== comp || f.cup >= 0 || !f.played) continue;
    const g = group.get(f.home);
    if (g === undefined || group.get(f.away) !== g) continue;
    played[g]!++;
    const draw = f.hg === f.ag;
    add(f.home, draw ? rules.pointsDraw : f.hg > f.ag ? rules.pointsWin : 0, f.hg - f.ag, f.hg);
    add(f.away, draw ? rules.pointsDraw : f.ag > f.hg ? rules.pointsWin : 0, f.ag - f.hg, f.ag);
  }
  runs.forEach(([from, to], g) => {
    const n = to - from;
    if (played[g] !== n * (n - 1)) return;
    const part = table.slice(from, to).sort((a, b) => {
      const x = mini.get(a.club) ?? [0, 0, 0];
      const y = mini.get(b.club) ?? [0, 0, 0];
      return y[0] - x[0] || y[1] - x[1] || y[2] - x[2] || compareRows(a, b);
    });
    for (let k = 0; k < n; k++) table[from + k] = part[k]!;
  });
}

/** Kulübün tablodaki sırası (1 tabanlı); yoksa 0. */
export function positionOf(table: readonly TableRow[], club: ClubId): number {
  for (let i = 0; i < table.length; i++) if (table[i]!.club === club) return i + 1;
  return 0;
}
