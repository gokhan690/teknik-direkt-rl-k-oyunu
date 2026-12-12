/**
 * §15 yıldız akışı: her sezon sonunda (30 Haziran) CA ≥ 150 kulüplü oyuncuların kaynağını ve akışını sayar.
 * Yeni yıldız (önceki sezon sonu < 150), düşen (hâlâ oynuyor, < 150), emekli olan / kulüpsüz kalan; yeni yıldızların
 * kaynağı: başlangıç dünyasında A takımda olan, başlangıçta U19'da olan, kariyer içinde üretilen genç. Ayrıca her
 * kuşağın (üretim yılı) PA ≥ 150 sayısı ve en yüksek CA'sı.
 * Ortam: UZUN_SEED, UZUN_SEASONS (10), UZUN_OUT.
 */

import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { acknowledgeSeasonEnd, advance, autoPickUserLineup, createGame, finishUserMatch, takeJob, type GameState } from '../../src/engine';
import { toYmd } from '../../src/engine/core/gameDate';

const STAR = 150;

it('yıldız akışı', () => {
  const seed = process.env.UZUN_SEED ?? 'istanbul';
  const seasons = Number(process.env.UZUN_SEASONS ?? 10);
  const game = createGame({ seed, managerName: 'Yildiz', clubId: 0, nations: [0, 1, 2, 3, 4, 5], active: [0] });
  // Kaynak: başlangıçta A takım / U19 (U19'dan çıkan yeni kimlik alır; doğum günü + ad ile eşlenir).
  const startIds = new Set(game.players.map((p) => p.id));
  const keyOf = (p: { first: string; last: string; birth: number }) => `${p.first}|${p.last}|${p.birth}`;
  const startU19 = new Set(game.clubs.flatMap((c) => c.u19.map(keyOf)));
  const origin = (p: GameState['players'][number]) => (startIds.has(p.id) ? 'A0' : startU19.has(keyOf(p)) ? 'U0' : 'gen');
  const birthYear = (p: { birth: number }) => toYmd(p.birth).year;
  let prev = new Map<number, number>(game.players.filter((p) => p.clubId !== null).map((p) => [p.id, p.ca]));
  const lines: string[] = [];
  const final = game.season + seasons;
  const report = () => {
    const signed = game.players.filter((p) => p.clubId !== null);
    const stars = signed.filter((p) => p.ca >= STAR);
    const now = new Map(signed.map((p) => [p.id, p.ca]));
    const alive = new Set(game.players.map((p) => p.id));
    const newStars = stars.filter((p) => (prev.get(p.id) ?? 0) < STAR);
    const prevStars = [...prev.entries()].filter(([, ca]) => ca >= STAR).map(([id]) => id);
    const dropped = prevStars.filter((id) => now.has(id) && now.get(id)! < STAR).length;
    const gone = prevStars.filter((id) => !alive.has(id)).length;
    const unsigned = prevStars.filter((id) => alive.has(id) && !now.has(id)).length;
    const byOrigin = (list: typeof stars) => ['A0', 'U0', 'gen'].map((o) => `${o}:${list.filter((p) => origin(p) === o).length}`).join(' ');
    // Üretilen gençlerin doğum yılına göre PA ≥ 150 sayısı ve en iyi CA (kulüplü + serbest; U19 hariç).
    const gen = game.players.filter((p) => origin(p) === 'gen');
    const cohorts = new Map<number, { n: number; pa150: number; best: number; ca130: number }>();
    for (const p of gen) {
      const y = birthYear(p);
      const c = cohorts.get(y) ?? { n: 0, pa150: 0, best: 0, ca130: 0 };
      c.n++;
      if (p.pa >= STAR) c.pa150++;
      if (p.ca >= 130) c.ca130++;
      c.best = Math.max(c.best, p.ca);
      cohorts.set(y, c);
    }
    const u19 = game.clubs.flatMap((c) => c.u19);
    const cohortText = [...cohorts.entries()].sort((a, b) => a[0] - b[0]).map(([y, c]) => `${y}:${c.n}/${c.pa150}/${c.ca130}/${c.best}`).join(' ');
    // Başlangıç A takımının (A0) PA ≥ 150 ve yaşı 23 altı oyuncularının CA - PA farkı.
    const gap = (list: typeof signed) => list.length === 0 ? 0 : list.reduce((s, p) => s + (p.pa - p.ca), 0) / list.length;
    const young = signed.filter((p) => p.pa >= STAR && (game.today - p.birth) / 365.2425 < 24);
    lines.push([
      `${game.season}`, `stars ${stars.length} [${byOrigin(stars)}]`, `new ${newStars.length} [${byOrigin(newStars)}]`,
      `dropped ${dropped} retired ${gone} unsigned ${unsigned}`,
      `u19 ${u19.length} pa150 ${u19.filter((p) => p.pa >= STAR).length} pa140 ${u19.filter((p) => p.pa >= 140).length}`,
      `young(PA150,<24) ${young.length} [${byOrigin(young)}] gap ${gap(young).toFixed(1)}`,
      `cohorts(yıl:n/pa150/ca130/best) ${cohortText}`,
    ].join(' | '));
    prev = now;
  };
  lines.push(`start | stars ${game.players.filter((p) => p.clubId !== null && p.ca >= STAR).length} | u19 pa150 ${game.clubs.flatMap((c) => c.u19).filter((p) => p.pa >= STAR).length}`);
  while (game.season < final) {
    const next = toYmd(game.today + 1);
    if (next.month === 7 && next.day === 1 && game.pending === null) report();
    const r = advance(game, { maxDays: 1 });
    if (r.stop === 'match') {
      autoPickUserLineup(game);
      finishUserMatch(game);
    }
    if (r.stop === 'fired') takeJob(game, game.user.offers.find((id) => game.world.active.includes(game.clubs[id]!.nation)) ?? game.user.offers[0]!);
    if (r.stop === 'seasonEnd') acknowledgeSeasonEnd(game);
  }
  const out = process.env.UZUN_OUT ?? `/tmp/uzun-yildiz-${seed}.txt`;
  writeFileSync(out, lines.join('\n') + '\n');
  console.log(lines.join('\n'));
});
