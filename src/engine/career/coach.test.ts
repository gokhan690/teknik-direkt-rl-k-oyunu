import { describe, expect, it } from 'vitest';
import { hashValue } from '../core/hash';
import { playToEnd, sendOff, stepMatch } from '../match/engine';
import { REACT_COUNT } from '../match/reading';
import { COACH, EV, type MatchState } from '../match/types';
import { A, P, POS_LINE } from '../model/attrs';
import { stateProblems } from '../model/integrity';
import type { Club, GameState, Manager, Player } from '../model/state';
import { prepareLineup, setupMatch } from '../sim/matchday';
import { newGame } from '../testkit';
import { coachTraits } from './coach';
import { coachOf, dismiss, fillVacancies, managerOf } from './managers';
import { planMatch, xiStrength } from './matchPlan';
import { cloneTactic } from '../tactics/tactic';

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
    // Sabit, yazılı tohum listesi ve her dünyada ilk lig haftasının bütün YZ–YZ maçları; tohum ya da maç sonuca göre
    // seçilmez. Aynı başlangıçtan iki hoca (gözü kara / temkinli) aynı rakibe plan kurar.
    //  - Plan: kadro farkı iki hocada aynıdır ve gözü kara hoca her maçta daha açık başlar (önceki sürüm yalnızca denk iki
    //    takımın ilk maçına bakıyordu; mentalite itişi risk iştahıyla tam bir basamak ayrıştığından iddia her maçta
    //    sınanabilir).
    //  - Maç: V4.1 / M1b'den beri hoca maç önü yerleşimini ve ilk 11'ini de seçer; maça yazılan mentalite her maçta, maçın
    //    gerçek girdileriyle kurulan plandır. İki hocanın maçtaki kadro farkı aynıysa gözü kara hocanın maç mentalitesi
    //    yüksektir; farklıysa (iki hoca başka yerleşim / ilk 11 seçti) o maçta yalnızca tutarlılık denetlenir. Aynı kadro
    //    farkı kolunda en az üç maç zorunludur; dünya başına ilk böyle maç sonuna kadar oynatılır ve iki maç farklı oynanır.
    // Ölçüm (V4.1): 96 maçın 52'sinde kadro farkı aynı kaldı (12'si oynatıldı), 44'ünde hoca seçimi farkı değiştirdi.
    const SEEDS = Array.from({ length: 12 }, (_, i) => `plan-iki-hoca-${i + 1}`);
    let planned = 0;
    let kept = 0;
    let played = 0;
    for (const world of SEEDS) {
      const g = newGame(world);
      const first = aiFixture(g);
      const round = g.fixtures.filter((f) => f.comp === first.comp && f.day === first.day && f.home !== g.user.clubId && f.away !== g.user.clubId);
      let playedHere = false;
      for (const fixture of round) {
        const seed = `${world}/${fixture.id}`;
        const home = g.clubs[fixture.home]!;
        const away = g.clubs[fixture.away]!;
        prepareLineup(g, home);
        prepareLineup(g, away);
        home.tactic.mentality = 3;
        // V4.1 / M1b: maç kurulurken hoca maç önü yerleşimini seçer ve kalıcı taktiğe yazar (hocaya bağlıdır); iki hoca
        // aynı başlangıçtan kıyaslansın diye iki kulübün taktiği her hocadan önce geri yüklenir.
        const start = [cloneTactic(home.tactic), cloneTactic(away.tactic)] as const;
        const reset = () => {
          home.tactic = cloneTactic(start[0]);
          away.tactic = cloneTactic(start[1]);
        };

        setCoach(g, home, [5, 2, 4]);
        const bold = planMatch(g, home, away, true);
        const boldMatch = setupMatch(g, fixture, true, [true, true]);
        // Maçın gerçek girdileriyle (hocanın seçtiği yerleşim ve ilk 11 kalıcı taktiğe yazıldı) plan yeniden kurulur.
        const boldLive = planMatch(g, home, away, true, fixture);
        reset();
        setCoach(g, home, [1, 5, 4]);
        const careful = planMatch(g, home, away, true);
        const carefulMatch = setupMatch(g, fixture, true, [true, true]);
        const carefulLive = planMatch(g, home, away, true, fixture);
        reset();

        planned++;
        expect(bold.edge, seed).toBe(careful.edge);
        expect(bold.tactic.mentality, seed).toBeGreaterThan(careful.tactic.mentality);
        expect(boldMatch.teams[0].coach, seed).toEqual([5, 2, 4]);
        expect(carefulMatch.teams[0].coach, seed).toEqual([1, 5, 4]);
        // Maça yazılan mentalite, maçın girdileriyle kurulan plandır.
        expect(boldMatch.teams[0].tactic.mentality, seed).toBe(boldLive.tactic.mentality);
        expect(carefulMatch.teams[0].tactic.mentality, seed).toBe(carefulLive.tactic.mentality);
        if (boldLive.edge !== carefulLive.edge) continue;
        kept++;
        expect(boldMatch.teams[0].tactic.mentality, seed).toBeGreaterThan(carefulMatch.teams[0].tactic.mentality);
        // Rakibin planı aynı kalır: fark yalnızca hocadan gelir (rakip bizim açıklanan ilk 11'imizi okur; o da aynıysa).
        const lineup = (t: typeof start[0]) => [t.formation, t.variant, ...t.slots.map((sl) => sl.player)];
        if (hashValue(lineup(boldMatch.teams[0].tactic)) === hashValue(lineup(carefulMatch.teams[0].tactic))) {
          expect(boldMatch.teams[1].tactic, seed).toEqual(carefulMatch.teams[1].tactic);
        }
        if (playedHere) continue;
        playedHere = true;
        played++;
        playToEnd(boldMatch);
        playToEnd(carefulMatch);
        expect(hashValue(boldMatch.events), seed).not.toBe(hashValue(carefulMatch.events));
      }
    }
    expect(planned).toBeGreaterThanOrEqual(SEEDS.length * 3);
    expect(kept).toBeGreaterThanOrEqual(3);
    expect(played).toBeGreaterThanOrEqual(3);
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
    // Gözleme dayanan kayıt önce gelir. V4.1 maç önü analizi (C6.2) ardından kendi kayıtlarını ekleyebilir: yalnızca yük /
    // dinlenme ve hava topu türleri, her biri kendi notuyla (bu dünyada iki ilk 11'in hava farkı 3 puan: pas uzar).
    expect(vsShort.log.slice(0, 3)).toEqual([COACH.planPress, 3, 3]);
    const extra = vsShort.log.slice(3);
    expect(extra.length % 3).toBe(0);
    for (let i = 0; i < extra.length; i += 3) {
      expect([COACH.planLoad, COACH.planAir]).toContain(extra[i]);
      if (extra[i] === COACH.planAir) expect(vsShort.notes.some((n) => n.field === 'passing' && (n.why === 'aerial' || n.why === 'grounded'))).toBe(true);
      if (extra[i] === COACH.planLoad) expect(vsShort.notes.some((n) => n.why === 'load' || n.why === 'oppTired')).toBe(true);
    }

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
    // Sabit, yazılı tohum listesi; tohum sonuca göre (kanat seçildi mi) seçilmez. Her tohumda aynı maç uyumlu (5) ve
    // uyumsuz (1) hocayla kurulur. Uyumlu hoca kanat seçtiyse: seçim plan notunda "zayıf bek" gerekçesiyle yazılıdır,
    // maçın başında duyurulur, hedef rakibin o kanattaki bekidir ve bu bek, maçın ilk 11'inde öbür kanadın bekinden zayıftır
    // (savunma özellikleri, kondisyon ve mevki yatkınlığıyla). Seçmediyse: duyuru da yoktur. Uyumsuz hoca hiçbir tohumda
    // kanat seçmez. Plan, maçın gerçek girdileriyle (hocaların seçtiği yerleşim ve ilk 11) kurulur. İki kolda da en az üç
    // tohum zorunludur.
    const SEEDS = Array.from({ length: 16 }, (_, i) => `plan-zayif-bek-${i + 1}`);
    const defence = (p: Player, pos: number) => {
      const at = p.attrs;
      const skill = at[A.tackling]! * 0.35 + at[A.positioning]! * 0.25 + at[A.pace]! * 0.2 + at[A.marking]! * 0.2;
      return skill * (0.7 + 0.3 * (p.cond / 100)) * (0.6 + 0.4 * (Math.min(p.pos[pos]!, 20) / 20));
    };
    let chose = 0;
    let none = 0;
    for (const seed of SEEDS) {
      const build = (adapt: number) => {
        const g = newGame(seed);
        const fixture = aiFixture(g);
        const home = g.clubs[fixture.home]!;
        const away = g.clubs[fixture.away]!;
        setCoach(g, home, [3, 3, adapt]);
        const ms = setupMatch(g, fixture, true, [true, true]);
        const plan = planMatch(g, home, away, true, fixture);
        stepMatch(ms, 60);
        return { g, away, plan, ms, flank: ms.teams[0].tactic.flank, told: coachEvents(ms, 0, COACH.targetWeak) };
      };
      // Uyumsuz hoca aynı maçta kanat seçmez, duyurmaz.
      const off = build(1);
      expect(off.flank, seed).toBe(0);
      expect(off.told, seed).toHaveLength(0);

      const { g, away, plan, ms, flank, told } = build(5);
      expect(ms.teams[0].baseFlank, seed).toBe(flank);
      const noted = plan.notes.some((n) => n.field === 'flank' && n.why === 'weakFlank');
      if (flank === 0) {
        none++;
        expect(noted, seed).toBe(false);
        expect(told, seed).toHaveLength(0);
        continue;
      }
      if (!noted) {
        // Kanat başka bir gerekçeyle (ör. hafıza) seçildiyse bu iddianın konusu değildir; zayıf bek duyurusu da olmaz.
        expect(told, seed).toHaveLength(0);
        continue;
      }
      chose++;
      expect(told, seed).toHaveLength(1);
      // Yüklenilen kanat 2 (sağ) ise hedef rakibin sol bekidir.
      const want = flank === 2 ? [P.DL, P.WBL] : [P.DR, P.WBR];
      const other: number[] = flank === 2 ? [P.DR, P.WBR] : [P.DL, P.WBL];
      const slots = away.tactic.slots;
      const target = slots.find((sl) => sl.player === told[0]!.p)!;
      expect(want, seed).toContain(target.pos);
      const otherSlot = slots.find((sl) => other.includes(sl.pos) && sl.player !== null)!;
      expect(otherSlot, seed).toBeDefined();
      const playerOf = (id: number) => g.players.find((p) => p.id === id)!;
      expect(defence(playerOf(told[0]!.p), target.pos), seed).toBeLessThan(defence(playerOf(otherSlot.player!), otherSlot.pos));
    }
    // Ölçüm (V4.1): 16 tohumun 7'sinde zayıf bek kanadı seçildi, 9'unda kanat seçilmedi.
    expect(chose).toBeGreaterThanOrEqual(3);
    expect(none).toBeGreaterThanOrEqual(3);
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
    // Elle kurulmuş senaryo (M3b): bu test yalnızca sarı kart kuralına bakar. Maç içi gözlem tepkileri (kanat değiştirme,
    // kanat kapatma) kapatılır; yoksa maçın gidişatına göre hoca başka bir nedenle kanadı değiştirip "plana dönüş"ü bozar.
    ms.teams[0].react![8] = (1 << REACT_COUNT) - 1; // 8 = engine.ts REC.blocked
    ms.teams[0].seen = [9999, 9999, 9999];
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
    // Karar dilimi (300 sn) yaklaşırken senaryo kurulur: dilim geçilir, rakibin kimsede sarı kart kalmaz (maçın akışında
    // başka bir bek de kart görmüş olabilir ve başka kanada yükleniş doğurur) ve bir sonraki adımda karar verilir.
    stepMatch(ms, ms.nextTick);
    for (const p of ms.players) if (p.side === 1) p.yellow = 0;
    stepMatch(ms, ms.sec + 1);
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

  it('ilk kırmızı kartta boşalan savunma ya da orta saha mevkisini doldurur; kaleci kırmızısında kaleye biri geçer', () => {
    // M3b: elle kurulmuş senaryo (tohumdan ve maçın gidişatından bağımsız). Maç 30. dakikaya getirilir, ev sahibi (YZ, temkinli
    // hoca) takımından belirli bir mevkideki oyuncu doğrudan oyundan atılır; bir karar diliminden sonra hocanın tepkisine bakılır.
    // Savunma ve orta saha için boşluğu daha ileri hattan biri doldurur (aiCover); kaleci kırmızısında kalede biri durur.
    let outfield = 0;
    let keeper = 0;
    for (const seed of ['tepki-kirmizi-a', 'tepki-kirmizi-b', 'tepki-kirmizi-c', 'tepki-kirmizi-d']) {
      for (const line of [1, 2, 0]) {
        const { ms } = reactive(seed, [2, 3, 5]);
        stepMatch(ms, 1800);
        const team = ms.teams[0];
        const slot = team.tactic.slots.findIndex((s, i) => (i === 0 ? line === 0 : i > 0 && line > 0 && POS_LINE[s.pos]! === line) && team.xi[i]! >= 0);
        expect(slot, `${seed}, hat ${line}`).toBeGreaterThanOrEqual(0);
        const sent = ms.players[team.xi[slot]!]!;
        sendOff(ms, 0, slot, false);
        const at = ms.events.length;
        stepMatch(ms, ms.sec + 310);
        if (line === 0) {
          keeper++;
          // Kaleci kırmızısı: kalede biri var (yedek kaleci girer ya da bir saha oyuncusu kaleye geçer) ve atılan o değil.
          expect(team.xi[0]!).toBeGreaterThanOrEqual(0);
          expect(ms.players[team.xi[0]!]!.id).not.toBe(sent.id);
          continue;
        }
        outfield++;
        const cover = ms.events.findIndex((e, k) => k >= at && e.t === EV.coach && e.s === 0 && e.x === COACH.cover);
        expect(cover, `${seed}, hat ${line}: hoca boşluğu kapatmadı`).toBeGreaterThanOrEqual(0);
        const coverer = ms.players.find((p) => p.id === ms.events[cover]!.p)!;
        expect(coverer.side).toBe(0);
        expect(coverer.id).not.toBe(sent.id);
      }
    }
    expect(outfield).toBe(8);
    expect(keeper).toBe(4);
  });
});
