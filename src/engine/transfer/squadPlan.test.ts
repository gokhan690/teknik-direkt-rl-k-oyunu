import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import type { Club, GameState } from '../model/state';
import { groupOf } from '../player/groups';
import { advance } from '../sim/advance';
import { createGame } from '../sim/newGame';
import { newGame, resolveStop } from '../testkit';
import { clubView } from '../views/comp';
import { squadOf } from '../world/lookup';
import { formationSlots } from './fit';
import {
  annotateNews, coachOfClub, noteWhy, planNeed, ROLE, squadPlan, squadProblems, unpackWhy, WHY, WHY_STRIDE, whyFor,
} from './squadPlan';
import { deriveRng } from '../core/rng';

/** Ölçülen sayıları test çıktısına yazar (motor tiplerinde `console` yok). */
declare const console: { log: (...args: unknown[]) => void };

/** Diziliş indeksleri (`tactics/formations.ts`): 4-3-3 kanatlı, 3-5-2 kanatsız üç stoperli. */
const F433 = 2;
const F352 = 4;

function aiClubs(g: GameState): Club[] {
  return g.clubs.filter((c) => c.id !== g.user.clubId && c.manager !== null);
}

function summary(g: GameState, club: Club) {
  const plan = squadPlan(g, club);
  return {
    targets: plan.targets,
    level: plan.level,
    roles: [...plan.roles.entries()].sort((a, b) => a[0] - b[0]),
    surplus: plan.surplus.map((s) => [s.player.id, s.why]),
    needs: plan.needs,
  };
}

describe('C8.2 — kadro planı', () => {
  it('plan durumdan belirlenimci türer ve her oyuncuya tek rol verir', () => {
    const a = newGame('t2-plan');
    const b = newGame('t2-plan');
    for (const club of aiClubs(a).slice(0, 6)) {
      expect(summary(a, club)).toEqual(summary(b, b.clubs[club.id]!));
      const plan = squadPlan(a, club);
      const squad = squadOf(a, club);
      expect(plan.roles.size).toBe(squad.length);
      for (const p of squad) expect(Object.values(ROLE)).toContain(plan.roles.get(p.id));
      // Fazlalık listesindeki herkes planda fazlalıktır.
      for (const s of plan.surplus) expect(plan.roles.get(s.player.id)).toBe(ROLE.surplus);
      // İhtiyaçlar önceliğe göre sıralı.
      for (let i = 1; i < plan.needs.length; i++) expect(plan.needs[i - 1]!.prio).toBeGreaterThanOrEqual(plan.needs[i]!.prio);
    }
  });

  it('derinlik hedefleri hocanın dizilişini izler: üç stoperli diziliş stoper, kanatlı diziliş kanat ister', () => {
    const g = newGame('t2-plan');
    const club = aiClubs(g)[0]!;
    const m = coachOfClub(g, club)!;
    m.formation = F433;
    m.alt = F433;
    const wide = squadPlan(g, club);
    m.formation = F352;
    m.alt = F352;
    const narrow = squadPlan(g, club);
    expect(formationSlots(F352)[1]).toBe(3);
    expect(formationSlots(F352)[4]).toBe(0);
    expect(narrow.targets[1]).toBe(wide.targets[1]! + 1); // stoper
    expect(narrow.targets[4]).toBeLessThan(wide.targets[4]!); // kanat
    expect(narrow.targets[5]).toBeGreaterThan(wide.targets[5]!); // iki forvet
    // Dört stoperi olan kadro, üç stoperli hocada stoper ihtiyacı duyar; dört bekli hocada duymaz.
    const cbs = squadOf(g, club).filter((p) => groupOf(p) === 1).length;
    if (cbs < narrow.targets[1]!) expect(narrow.needs.some((n) => n.group === 1)).toBe(true);
    if (cbs >= wide.targets[1]!) expect(wide.needs.some((n) => n.group === 1 && n.why !== WHY.upgrade && n.why !== WHY.ageing)).toBe(false);
  });

  it('hoca değişimi ihtiyaçları ve fazlalığı değiştirir; uymayanlar geçiş süresince kademeli fazlalığa döner', () => {
    const g = newGame('t2-hoca');
    // Kanadı kalabalık bir YZ kulübü: kanatlı hocadan kanatsız hocaya geçince kanatçılar fazlalaşır.
    const wings = (c: Club) => squadOf(g, c).filter((p) => groupOf(p) === 4).length;
    const club = [...aiClubs(g)].sort((a, b) => wings(b) - wings(a) || a.id - b.id)[0]!;
    expect(club).toBeDefined();
    const m = coachOfClub(g, club)!;
    m.formation = F433;
    m.alt = F433;
    m.since = g.meta.startDay;
    const before = squadPlan(g, club);
    const wingsBefore = before.surplus.filter((s) => groupOf(s.player) === 4).length;

    // Yeni hoca bugün geldi.
    m.formation = F352;
    m.alt = F352;
    // Kariyer başlangıcından sonraki atama sayılır (başlangıç günündeki atamalar ilk kadroların hocalarıdır).
    const origin = g.today;
    const start = origin + 1;
    g.today = start;
    m.since = start;
    const day0 = squadPlan(g, club);
    const coachSurplus = (plan: ReturnType<typeof squadPlan>) => plan.surplus.filter((s) => s.why === WHY.coachFit).length;
    // İlk gün tasfiye yok: yeni düzene uymayanlar incelemede bekler.
    expect(coachSurplus(day0)).toBe(0);
    expect(day0.review).toBeGreaterThan(0);
    // İhtiyaç değişti: üç stoper ve iki forvet.
    expect(day0.targets[1]).toBeGreaterThan(before.targets[1]!);
    const total = day0.review;

    const settle = BALANCE.squadPlan.settleDays;
    g.today = start + Math.floor(settle / 2);
    const mid = squadPlan(g, club);
    g.today = start + settle;
    const end = squadPlan(g, club);
    g.today = origin;
    console.log(`[T2 hoca] kanat fazlası önce=${wingsBefore} | yeni hoca 0. gün yeni-hoca fazlası=${coachSurplus(day0)} incelemede=${day0.review} `
      + `| ${Math.floor(settle / 2)}. gün ${coachSurplus(mid)}/${mid.review} | ${settle}. gün ${coachSurplus(end)}/${end.review} `
      + `| hedef önce=${before.targets.join(',')} sonra=${day0.targets.join(',')}`);
    // Kademeli: geçen sürenin payı kadarı (aşağı yuvarlanır) elden çıkabilir; süre dolmadan hepsi değil.
    expect(coachSurplus(mid)).toBe(Math.floor((total * Math.floor(settle / 2)) / settle));
    g.today = start + settle - 1;
    expect(coachSurplus(squadPlan(g, club))).toBeLessThan(total);
    g.today = origin;
    expect(coachSurplus(end)).toBe(total);
    expect(end.review).toBe(0);
    // Kanatçı fazlası arttı.
    expect(end.surplus.filter((s) => groupOf(s.player) === 4).length).toBeGreaterThan(wingsBefore);
  });

  it('ihtiyaç yoksa alım isteği eski fırsat davranışına döner; varsa en öncelikli ihtiyaç seçilir', () => {
    const g = newGame('t2-plan');
    const club = aiClubs(g)[1]!;
    const squad = squadOf(g, club);
    const plan = squadPlan(g, club);
    const rng = deriveRng(g.meta.seed, 'plan-test');
    const need = planNeed(rng, plan, squad);
    if (plan.needs.length > 0) expect(need).toEqual(plan.needs[0]);
    // Bir mevkiyi boşalt: asgari yok ihtiyacı en öne geçer.
    const keepers = squad.filter((p) => groupOf(p) === 0);
    const rest = squad.filter((p) => groupOf(p) !== 0);
    const noGk = squadPlan(g, club, [...rest, ...keepers.slice(0, 1)]);
    expect(noGk.needs[0]!.group).toBe(0);
    expect(noGk.needs[0]!.why).toBe(WHY.noCover);
  });

  it('gerekçe kaydı: satır yazılır, oyuncu-kulüp için okunur ve haber anahtarı gerekçeyle zenginleşir', () => {
    const g = newGame('t2-plan');
    const p = squadOf(g, g.clubs[2]!)[0]!;
    noteWhy(g, p.id, 2, 3, WHY.leaving, 1, WHY.peak);
    expect(g.transfers.why!.length).toBe(WHY_STRIDE);
    expect(whyFor(g, p.id, 3)).toMatchObject({ to: 3, buy: WHY.leaving, param: 1, sell: WHY.peak });
    expect(whyFor(g, p.id, 4)).toBeNull();
    // Alanı olmayan (serbest bırakma) gerekçe saklanmaz.
    noteWhy(g, p.id, 2, null, 0, 1, WHY.surplus);
    expect(g.transfers.why!.length).toBe(WHY_STRIDE);
    g.news.push({ id: 999_999, day: g.today, key: 'news.transfer', params: { player: p.id }, ref: { t: 'player', id: p.id } });
    annotateNews(g, p.id, WHY.leaving, 1, WHY.peak);
    const item = g.news[g.news.length - 1]!;
    expect(item.key).toBe('news.transferWhy');
    expect(item.params).toMatchObject({ rb: WHY.leaving, rg: 1, rs: WHY.peak });
  });

  it('YZ alımlarının gerekçesi saklanır; havuzlu dünyada hiçbir kulüp pencereyi olanaksız kadroyla kapatmaz', () => {
    // Havuzlu dünya (altı ülke + kıta havuzunun hafif kulüpleri, tam motor yalnız birinde): iki sezon boyunca her
    // pencere kapanışında denetlenir.
    const g = createGame({ seed: 't2-kadro', managerName: 'Test', clubId: 0, nations: [0, 1, 2, 3, 4, 5], active: [0], light: true });
    expect(g.world.light.length).toBeGreaterThan(0);
    const problems: string[] = [];
    let closes = 0;
    let wasOpen = g.transfers.window !== 0;
    const until = g.season + 2;
    while (g.season < until) {
      resolveStop(g, advance(g, { maxDays: 7 }).stop);
      const open = g.transfers.window !== 0;
      if (wasOpen && !open) {
        closes++;
        for (const c of g.clubs) {
          if (c.id === g.user.clubId) continue;
          const bad = squadProblems(g, c);
          if (bad.length > 0) problems.push(`${g.today}:${c.id}:${bad.join('/')}`);
        }
      }
      wasOpen = open;
    }
    const rows = g.transfers.why ?? [];
    const buys = new Map<number, number>();
    for (let i = 0; i < rows.length; i += WHY_STRIDE) {
      const b = unpackWhy(rows[i]!, rows[i + 1]!).buy;
      buys.set(b, (buys.get(b) ?? 0) + 1);
    }
    const tagged = g.news.filter((n) => n.key === 'news.transferWhy').length;
    console.log(`[T2 kadro] pencere kapanışı=${closes} kulüp=${g.clubs.length} sorun=${problems.length} ${problems.slice(0, 5).join(' ')} `
      + `| gerekçe satırı=${rows.length / WHY_STRIDE} alım gerekçeleri=${JSON.stringify([...buys.entries()].sort((a, b) => a[0] - b[0]))} `
      + `| gerekçeli haber=${tagged}`);
    expect(closes).toBeGreaterThanOrEqual(3);
    expect(problems).toEqual([]);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.length % WHY_STRIDE).toBe(0);
    // Kulüp ekranının "son gelenler" satırı gerekçeyi taşır.
    let shown = 0;
    for (const c of g.clubs.filter((x) => x.nation === g.clubs[g.user.clubId]!.nation && x.id !== g.user.clubId)) {
      for (const a of clubView(g, c.id).arrivals) {
        if (a.why > 0) {
          expect(whyFor(g, a.player, c.id)!.buy).toBe(a.why);
          shown++;
        }
      }
    }
    expect(shown).toBeGreaterThan(0);
    // Gerekçeler çeşitlidir: en az üç farklı alım gerekçesi.
    expect([...buys.keys()].filter((k) => k > 0 && k < 20).length).toBeGreaterThanOrEqual(3);
  }, 600_000);
});
