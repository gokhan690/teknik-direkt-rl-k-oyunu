import { describe, expect, it } from 'vitest';
import { hashValue } from '../core/hash';
import { playToEnd, stepMatch } from '../match/engine';
import { COACH, EV, type MatchState } from '../match/types';
import { P, POS_LINE } from '../model/attrs';
import { stateProblems } from '../model/integrity';
import type { Club, GameState, Manager } from '../model/state';
import { prepareLineup, setupMatch } from '../sim/matchday';
import { findSeed, newGame } from '../testkit';
import { coachTraits } from './coach';
import { coachOf, dismiss, fillVacancies, managerOf } from './managers';
import { planMatch, xiStrength } from './matchPlan';

/** Kullanıcının olmadığı ilk lig maçı (iki tarafta da YZ menajer). */
function aiFixture(g: GameState) {
  return g.fixtures.find((f) => f.comp >= 0 && f.home !== g.user.clubId && f.away !== g.user.clubId)!;
}

function setCoach(g: GameState, club: Club, traits: [number, number, number], style?: Partial<Manager>): Manager {
  const m = managerOf(g, club)!;
  [m.risk, m.patience, m.adapt] = traits;
  if (style) Object.assign(m, style);
  return m;
}

const coachEvents = (ms: MatchState, side: number, kind: number) =>
  ms.events.filter((e) => e.t === EV.coach && e.s === side && e.x === kind);

describe('menajer karakteri', () => {
  it('her menajerin risk, sabır ve uyum değeri 1..5 aralığında, tohuma bağlı ve birbirinden farklı', () => {
    const g = newGame('hoca-karakter');
    expect(g.managers.length).toBeGreaterThan(20);
    const seen = new Set<string>();
    for (const m of g.managers) {
      expect([m.risk, m.patience, m.adapt]).toEqual(coachTraits(g.meta.seed, m.id));
      for (const v of [m.risk, m.patience, m.adapt]) {
        expect(Number.isInteger(v)).toBe(true);
        expect(v).toBeGreaterThanOrEqual(1);
        expect(v).toBeLessThanOrEqual(5);
      }
      seen.add(`${m.risk}${m.patience}${m.adapt}`);
    }
    expect(seen.size).toBeGreaterThan(12);
    const again = newGame('hoca-karakter');
    expect(again.managers.map((m) => [m.risk, m.patience, m.adapt])).toEqual(g.managers.map((m) => [m.risk, m.patience, m.adapt]));
    expect(stateProblems(g)).toEqual([]);
  });

  it('karakter kulüp değiştiren menajerle birlikte taşınır', () => {
    const g = newGame('hoca-tasinir');
    const before = new Map(g.managers.map((m) => [m.id, { club: m.clubId, traits: [m.risk, m.patience, m.adapt] }]));
    const clubs = g.clubs.filter((c) => c.id !== g.user.clubId && c.manager !== null).slice(0, 6);
    for (const club of clubs) dismiss(g, club);
    // Boş koltuk iki hafta sonra dolar; bekleme süresi geçmiş sayılır.
    for (const job of g.jobs) job.day = g.today - 30;
    fillVacancies(g);
    let moved = 0;
    for (const m of g.managers) {
      const was = before.get(m.id);
      if (!was) continue;
      expect([m.risk, m.patience, m.adapt]).toEqual(was.traits);
      if (m.clubId !== null && m.clubId !== was.club) {
        moved++;
        // Yeni kulübünün maçını da aynı karakterle yönetir.
        expect(coachOf(g, g.clubs[m.clubId]!)).toEqual(was.traits);
      }
    }
    expect(moved).toBeGreaterThan(0);
  });

  it('kullanıcının kulübü için plan yapılmaz, taktik olduğu gibi kalır', () => {
    const g = newGame('hoca-kullanici', 3);
    const club = g.clubs[3]!;
    const rival = g.clubs[4]!;
    prepareLineup(g, club);
    prepareLineup(g, rival);
    const plan = planMatch(g, club, rival, true);
    expect(plan.notes).toEqual([]);
    expect(plan.tactic).toEqual(club.tactic);
    expect(coachOf(g, club)).toBeNull();
  });
});

describe('maç planı senaryoları', () => {
  it('aynı rakip, iki hoca: gözü kara hoca açılır, temkinli hoca kapanır; maçlar da farklı oynanır', () => {
    // Denk iki takımın maçı: fark kadrodan değil hocadan gelsin.
    const seed = findSeed('plan-iki-hoca', (s) => {
      const world = newGame(s);
      const fx = aiFixture(world);
      prepareLineup(world, world.clubs[fx.home]!);
      prepareLineup(world, world.clubs[fx.away]!);
      return Math.abs(planMatch(world, world.clubs[fx.home]!, world.clubs[fx.away]!, true).edge) < 0.04;
    });
    const g = newGame(seed);
    const fixture = aiFixture(g);
    const home = g.clubs[fixture.home]!;
    const away = g.clubs[fixture.away]!;
    prepareLineup(g, home);
    prepareLineup(g, away);
    home.tactic.mentality = 3;

    setCoach(g, home, [5, 2, 4]);
    const bold = planMatch(g, home, away, true);
    const boldMatch = setupMatch(g, fixture, true, [true, true]);
    setCoach(g, home, [1, 5, 4]);
    const careful = planMatch(g, home, away, true);
    const carefulMatch = setupMatch(g, fixture, true, [true, true]);

    expect(bold.edge).toBe(careful.edge);
    expect(bold.tactic.mentality).toBeGreaterThan(careful.tactic.mentality);
    expect(boldMatch.teams[0].tactic.mentality).toBe(bold.tactic.mentality);
    expect(carefulMatch.teams[0].tactic.mentality).toBe(careful.tactic.mentality);
    expect(boldMatch.teams[0].coach).toEqual([5, 2, 4]);
    expect(carefulMatch.teams[0].coach).toEqual([1, 5, 4]);
    // Rakibin planı aynı kalır: fark yalnızca hocadan gelir.
    expect(boldMatch.teams[1].tactic).toEqual(carefulMatch.teams[1].tactic);
    playToEnd(boldMatch);
    playToEnd(carefulMatch);
    expect(hashValue(boldMatch.events)).not.toBe(hashValue(carefulMatch.events));
  });

  it('aynı hoca, iki rakip: güçlü rakibe kapanır, zayıf rakibe açılır', () => {
    const g = newGame('plan-iki-rakip');
    for (const club of g.clubs) prepareLineup(g, club);
    const league = g.clubs.filter((c) => c.comp === 0 && c.id !== g.user.clubId)
      .sort((a, b) => xiStrength(g, b.tactic) - xiStrength(g, a.tactic));
    const strong = league[0]!;
    const club = league[Math.floor(league.length / 2)]!;
    // Zayıf rakip ülkenin en zayıf 11'i (alt lig dâhil): paket kadrolarında üst ligin alt yarısı birbirine
    // yakın olduğundan ligin sonuncusu orta sıradaki takıma göre belirgin biçimde zayıf sayılmaz.
    const weak = g.clubs.filter((c) => c.nation === club.nation && c.id !== g.user.clubId)
      .sort((a, b) => xiStrength(g, a.tactic) - xiStrength(g, b.tactic) || a.id - b.id)[0]!;
    club.tactic.mentality = 3;
    setCoach(g, club, [3, 3, 5]);
    const vsStrong = planMatch(g, club, strong, true);
    const vsWeak = planMatch(g, club, weak, true);
    expect(vsStrong.edge).toBeLessThan(0);
    expect(vsWeak.edge).toBeGreaterThan(0);
    expect(vsStrong.tactic.mentality).toBeLessThan(vsWeak.tactic.mentality);
    expect(vsStrong.notes.some((n) => n.field === 'mentality' && n.why === 'weaker')).toBe(true);
    expect(vsWeak.notes.some((n) => n.field === 'mentality' && n.why === 'stronger')).toBe(true);
    // Uyumu düşük hoca iki rakibe de aynı planla çıkar.
    setCoach(g, club, [3, 3, 1]);
    expect(planMatch(g, club, strong, true).tactic).toEqual(planMatch(g, club, weak, true).tactic);
  });

  it('aynı hoca rakibin SAHADA GÖSTERDİĞİ oyuna göre plan değiştirir: kısa pasa pres, uzun topa geri hat, yoğun prese uzun top', () => {
    const g = newGame('plan-oyun');
    const fixture = aiFixture(g);
    const home = g.clubs[fixture.home]!;
    const away = g.clubs[fixture.away]!;
    prepareLineup(g, home);
    prepareLineup(g, away);
    // Denk kadro varsayımı için iki takım aynı ilk 11 gücüne çekilmez; koşullar `edge`e bakar, o yüzden zayıf
    // tarafı planlayan olarak seçeriz ki "kadro bunu kaldırır" koşulu sağlansın.
    const [club, rival] = xiStrength(g, home.tactic) >= xiStrength(g, away.tactic) ? [home, away] : [away, home];
    setCoach(g, club, [3, 3, 5]);
    Object.assign(club.tactic, { pressing: 2, defLine: 2, passing: 2 });
    // Rakibin son üç maçta sahada gösterdiği [diziliş, pres, pas]; talimatı ne olursa olsun plan buna bakar.
    const shown = (pressing: number, passing: number) => [0, pressing, passing, 0, pressing, passing, 0, pressing, passing];
    Object.assign(rival.tactic, { passing: 3, pressing: 3 });

    rival.shown = shown(2, 1);
    const vsShort = planMatch(g, club, rival, true);
    expect(vsShort.notes).toContainEqual({ field: 'pressing', from: 2, to: 3, why: 'shortPassing', n: 3, of: 3 });
    expect(vsShort.read).toEqual([1, 1, 0, 1]);
    expect(vsShort.log).toEqual([COACH.planPress, 3, 3]);

    rival.shown = shown(2, 3);
    Object.assign(rival.tactic, { passing: 1, pressing: 1 });
    const vsDirect = planMatch(g, club, rival, true);
    expect(vsDirect.notes).toContainEqual({ field: 'defLine', from: 2, to: 1, why: 'direct', n: 3, of: 3 });
    expect(vsDirect.tactic.offsideTrap).toBe(0);
    expect(vsDirect.notes.some((n) => n.why === 'shortPassing')).toBe(false);
    expect(vsDirect.read[0]).toBe(3);

    rival.shown = shown(3, 2);
    const vsPress = planMatch(g, club, rival, true);
    expect(vsPress.notes).toContainEqual({ field: 'passing', from: 2, to: 3, why: 'highPress', n: 3, of: 3 });

    // Belirgin bir eğilim görülmediyse (üç maç üç ayrı oyun) plan bu yüzden değişmez.
    rival.shown = [0, 1, 1, 0, 2, 2, 0, 3, 3];
    expect(planMatch(g, club, rival, true).notes.some((n) => ['shortPassing', 'direct', 'highPress'].includes(n.why))).toBe(false);
  });

  it('uyumlu hoca rakibin zayıf bekinin kanadına yüklenir ve bunu maçın başında duyurur', () => {
    const seed = findSeed('plan-zayif-bek', (s) => {
      const g = newGame(s);
      const fixture = aiFixture(g);
      const home = g.clubs[fixture.home]!;
      setCoach(g, home, [3, 3, 5]);
      return setupMatch(g, fixture, false, [true, true]).teams[0].tactic.flank !== 0;
    });
    const g = newGame(seed);
    const fixture = aiFixture(g);
    const home = g.clubs[fixture.home]!;
    const away = g.clubs[fixture.away]!;
    setCoach(g, home, [3, 3, 5]);
    const ms = setupMatch(g, fixture, true, [true, true]);
    const flank = ms.teams[0].tactic.flank;
    expect(ms.teams[0].baseFlank).toBe(flank);
    expect(planMatch(g, home, away, true).notes.some((n) => n.field === 'flank' && n.why === 'weakFlank')).toBe(true);
    stepMatch(ms, 60);
    const told = coachEvents(ms, 0, COACH.targetWeak);
    expect(told).toHaveLength(1);
    // Yüklenilen kanat 2 (sağ) ise hedef rakibin sol bekidir.
    const want = flank === 2 ? [P.DL, P.WBL] : [P.DR, P.WBR];
    const slot = away.tactic.slots.find((s) => s.player === told[0]!.p)!;
    expect(want).toContain(slot.pos);
    // Uyumsuz hoca aynı maçta kanat seçmez.
    setCoach(g, home, [3, 3, 1]);
    expect(setupMatch(g, fixture, false, [true, true]).teams[0].tactic.flank).toBe(0);
  });

  it('kanada yüklenen takımın hücumları o koridora kayar', () => {
    const share = (flank: number): number => {
      let right = 0;
      let all = 0;
      for (let i = 0; i < 6; i++) {
        const g = newGame(`kanat-payi-${i}`);
        const fixture = aiFixture(g);
        setCoach(g, g.clubs[fixture.home]!, [3, 3, 1]);
        setCoach(g, g.clubs[fixture.away]!, [3, 3, 1]);
        g.clubs[fixture.home]!.tactic.flank = flank;
        const ms = setupMatch(g, fixture, true, [true, true]);
        playToEnd(ms);
        // Deplasman takımının yediği tehlikeli girişler: ev sahibinin sağ kanadı, deplasmanın sol kanadıdır.
        all += ms.teams[1].danger[0]! + ms.teams[1].danger[2]!;
        right += ms.teams[1].danger[0]!;
      }
      return right / all;
    };
    const neutral = share(0);
    expect(share(2)).toBeGreaterThan(neutral + 0.1);
    expect(share(1)).toBeLessThan(neutral - 0.1);
  });
});

describe('maç içi tepkiler', () => {
  function reactive(seed: string, traits: [number, number, number] = [3, 3, 5]) {
    const g = newGame(seed);
    const fixture = aiFixture(g);
    setCoach(g, g.clubs[fixture.home]!, traits);
    setCoach(g, g.clubs[fixture.away]!, [3, 3, 1]);
    const ms = setupMatch(g, fixture, true, [true, true]);
    return { g, fixture, ms };
  }

  it('rakibin sarı kartlı bekinin üstüne oynar; bek çıkınca plana döner', () => {
    const { ms } = reactive('tepki-sari');
    const away = ms.teams[1];
    const slot = away.tactic.slots.findIndex((s, i) => i > 0 && (s.pos === P.DL || s.pos === P.WBL));
    expect(slot).toBeGreaterThan(0);
    const back = ms.players[away.xi[slot]!]!;
    const base = ms.teams[0].baseFlank;
    stepMatch(ms, 290);
    expect(ms.teams[0].tactic.flank).toBe(base);
    back.yellow = 1;
    stepMatch(ms, 610);
    // Rakibin sol beki bizim sağ kanadımızdadır.
    expect(ms.teams[0].tactic.flank).toBe(2);
    if (base !== 2) {
      const moves = coachEvents(ms, 0, COACH.targetBooked);
      expect(moves).toHaveLength(1);
      expect(moves[0]!.p).toBe(back.id);
    }
    back.yellow = 0;
    // Karar dilimi maç akışına (duran toplar, kadro) göre birkaç dakika kayabilir: plana dönüş en geç 25. dakikada.
    for (let sec = 910; sec <= 1500 && ms.teams[0].tactic.flank !== base; sec += 30) stepMatch(ms, sec);
    expect(ms.teams[0].tactic.flank).toBe(base);
  });

  it('uyumsuz hoca sarı kartlı beke tepki vermez', () => {
    const { ms } = reactive('tepki-sari', [3, 3, 1]);
    const away = ms.teams[1];
    const slot = away.tactic.slots.findIndex((s, i) => i > 0 && (s.pos === P.DL || s.pos === P.WBL));
    ms.players[away.xi[slot]!]!.yellow = 1;
    stepMatch(ms, 910);
    expect(ms.teams[0].tactic.flank).toBe(0);
    expect(coachEvents(ms, 0, COACH.targetBooked)).toHaveLength(0);
  });

  it('aynı kanattan üst üste tehlike gelince o kanadı kapatır', () => {
    const { ms } = reactive('tepki-kanat');
    const team = ms.teams[0];
    const slot = team.tactic.slots.findIndex((s, i) => i > 0 && (s.pos === P.DL || s.pos === P.WBL));
    expect(slot).toBeGreaterThan(0);
    team.tactic.slots[slot]!.duty = 2;
    const width = team.tactic.width;
    stepMatch(ms, 290);
    // Sol kanattan beş giriş daha yenmiş olsun (sayaç motorun kendi sayacıdır).
    team.danger = [team.danger[0]! + 5, team.danger[1]!, team.danger[2]!];
    stepMatch(ms, 610);
    const moves = coachEvents(ms, 0, COACH.guardFlank);
    expect(moves.length).toBeGreaterThanOrEqual(1);
    expect(moves[0]!.p).toBe(ms.players[team.xi[slot]!]!.id);
    expect(team.tactic.slots[slot]!.duty).toBe(0);
    expect(team.tactic.width).toBe(width);
    expect(team.seen[0]).toBeGreaterThanOrEqual(5);
  });

  it('ilk kırmızı kartta boşalan savunma ya da orta saha mevkisini doldurur', () => {
    let found: { ms: MatchState; side: number; at: number } | null = null;
    findSeed('tepki-kirmizi', (seed) => {
      const g = newGame(seed);
      for (const fixture of g.fixtures.slice(0, 9)) {
        if (fixture.home === g.user.clubId || fixture.away === g.user.clubId) continue;
        const ms = setupMatch(g, fixture, true, [true, true]);
        playToEnd(ms);
        const red = ms.events.findIndex((e) => e.t === EV.red || e.t === EV.secondYellow);
        if (red < 0) continue;
        const side = ms.events[red]!.s;
        if (coachEvents(ms, side, COACH.cover).length === 0) continue;
        found = { ms, side, at: red };
        return true;
      }
      return false;
    });
    const { ms, side, at } = found!;
    const cover = ms.events.findIndex((e, i) => i > at && e.t === EV.coach && e.s === side && e.x === COACH.cover);
    expect(cover).toBeGreaterThan(at);
    // Hamle en geç bir sonraki 5 dakikalık dilimde gelir.
    expect(ms.events[cover]!.m - ms.events[at]!.m).toBeLessThanOrEqual(6);
    const team = ms.teams[side]!;
    // Maç sonunda savunma ve orta saha hatlarında oyuncusuz mevki kalmaz ya da eksik en ilerideki hattadır.
    const emptyLines = team.tactic.slots.map((s, i) => (team.xi[i]! < 0 ? POS_LINE[s.pos]! : -1)).filter((l) => l >= 0);
    const coverer = ms.players.find((p) => p.id === ms.events[cover]!.p)!;
    expect(coverer.side).toBe(side);
    expect(emptyLines.every((l) => l >= 2)).toBe(true);
  });
});
