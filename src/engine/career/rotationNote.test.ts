/**
 * C12 kabul sınamaları — sık fikstürde yardımcı antrenörün notu ve rotasyonun karşılığı, oyunun normal akışında
 * (yeni oyun + gün ilerletme + rotasyon komutu + maç): kimin yükü arttı, dinlendirmenin faydası, yedeğin rol
 * farkı, sakatlıktan yeni dönenin maç eksiğinden gelen riski (yorgunluk riskinden ayrı) ve kararın sonucu
 * ertesi maçta.
 */

import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { deriveRng } from '../core/rng';
import { playToEnd } from '../match/engine';
import { EV } from '../match/types';
import type { GameState } from '../model/state';
import { restRisk } from '../comp/restRisk';
import { relapseFactor } from '../player/injury';
import { advance } from '../sim/advance';
import { setupMatch } from '../sim/matchday';
import { playQuick, quickSide } from '../sim/quick';
import { autoPickUserLineup, chooseRotation, finishUserMatch } from '../sim/userMatch';
import { newGame, newWorldGame } from '../testkit';
import { briefView } from '../views/brief';
import { findPlayer } from '../world/lookup';
import { fatigueRisk, rotationOf, STYLE, type Rotation } from './rotation';

const ALL = [0, 1, 2, 3, 4, 5];
const USER = 1;
const R = BALANCE.rotation;
const S = BALANCE.sim;

const clone = (g: GameState): GameState => JSON.parse(JSON.stringify(g)) as GameState;

function toStop(g: GameState): void {
  for (let guard = 0; guard < 400 && g.pending === null; guard++) advance(g, { maxDays: 30 });
}

/**
 * Kayıtlı senaryo: kullanıcının (kulüp 1) kısa aralıkla üç maçı var (pazar – hafta içi – pazar gibi): M1'de
 * rotasyon kararı önüne gelir, M2 hem o kararın karşılığıdır hem de M3 için yeni bir karardır. `before`, M1'den
 * önceki kullanıcı maçının bekleyen halidir (sakatlıktan dönüş senaryosu oradan başlar).
 */
interface Chain {
  before: GameState;
  g: GameState;
  first: Rotation;
}
let cached: Chain | null = null;
function chain(): Chain {
  if (cached) return cached;
  const g = newWorldGame('rotasyon', USER, ALL, [0]);
  let before = clone(g);
  for (let guard = 0; guard < 120; guard++) {
    toStop(g);
    if (g.pending?.kind !== 'match') break;
    autoPickUserLineup(g);
    const first = rotationOf(g);
    // Gerçek bir takas: yorgun girecek oyuncular var ve en az birinin sakatlık riski dinlenince düşüyor.
    if (first && first.gap >= 3 && first.options[1]!.rest.length >= 2 && first.rows.some((r) => r.riskPlays > r.riskRests)) {
      const c = clone(g);
      finishUserMatch(c);
      toStop(c);
      autoPickUserLineup(c);
      const second = c.pending?.kind === 'match' ? rotationOf(c) : null;
      if (second && second.next.id === first.following.id && second.gap >= 3) {
        cached = { before, g, first };
        return cached;
      }
    }
    before = clone(g);
    finishUserMatch(g);
  }
  throw new Error('üç maçlık sık fikstür senaryosu bulunamadı');
}

describe('yardımcı antrenörün notu (sık fikstür)', () => {
  it('yük: ilk maçta oynayan, ikinci maçta kısa aralıkla üçüncü maçına çıkacak oyuncu olarak işaretlenir', () => {
    const { g, first } = chain();
    expect(first.gap).toBeLessThanOrEqual(R.gapDays);
    const c = clone(g);
    const starters = new Set(c.clubs[USER]!.tactic.slots.map((s) => s.player!));
    const report = finishUserMatch(c);
    const side = c.fixtures[first.next.id]!.home === USER ? 0 : 1;
    const heavy = new Set(report.players.filter((p) => p.side === side && p.mins >= 45).map((p) => p.id));
    toStop(c);
    autoPickUserLineup(c);
    const second = rotationOf(c)!;
    const between = second.next.day - first.next.day;
    let loaded = 0;
    for (const row of second.rows) {
      if (heavy.has(row.id)) {
        // İlk maçta oynadı: bu maçla birlikte `span` günde üç maç.
        expect(row.since).toBe(between);
        expect(row.run).toBe(3);
        expect(row.span).toBe(between + second.gap);
        loaded++;
      } else if (!starters.has(row.id) && !report.players.some((p) => p.side === side && p.id === row.id && p.mins > 0)) {
        expect(row.since).toBe(-1);
        expect(row.run).toBe(2);
        expect(row.span).toBe(second.gap);
      }
    }
    expect(loaded).toBeGreaterThanOrEqual(5);
    // Görünümde aynı bilgiler yer alır.
    const view = briefView(c).rotation!;
    expect(view.rows.filter((r) => r.since >= 0 && r.run === 3).length).toBe(second.rows.filter((r) => r.since >= 0).length);
  });

  it('dinlendirmenin faydası: dinlenirse sonraki maça daha diri girer ve yorgunluktan sakatlanma riski düşer', () => {
    const { first } = chain();
    let fresher = 0;
    let safer = 0;
    for (const row of first.rows) {
      expect(row.ifRests).toBeGreaterThanOrEqual(row.ifPlays);
      expect(row.riskRests).toBeLessThanOrEqual(row.riskPlays);
      expect(row.riskRests).toBeGreaterThanOrEqual(0);
      if (row.ifRests > row.ifPlays + 3) fresher++;
      if (row.riskPlays > row.riskRests) safer++;
    }
    expect(fresher).toBeGreaterThanOrEqual(4);
    expect(safer).toBeGreaterThanOrEqual(1);
    // "Yorgunları dinlendir" seçeneğindeki herkes oynarsa yorgun girecek olanlardır.
    for (const id of first.options[1]!.rest) expect(first.rows.find((r) => r.id === id)!.ifPlays).toBeLessThan(R.tiredAt);
    // Risk, motorun yorgunluk çarpanının maç boyunca ortalamasıdır: kondisyon 70'in altına inmiyorsa fazladan risk yoktur.
    expect(fatigueRisk(100, 25)).toBe(0);
    expect(fatigueRisk(80, 30)).toBeGreaterThan(0);
    expect(fatigueRisk(60, 30)).toBeGreaterThan(fatigueRisk(80, 30));
    expect(fatigueRisk(60, 0)).toBe(25);
  });

  it('yedeğin rol farkı: asıl mevkisi, mevkiye yatkınlığı ve asa göre üstün / eksik yanı verilir', () => {
    const { first } = chain();
    const covered = first.rows.filter((r) => r.cover !== null);
    expect(covered.length).toBeGreaterThanOrEqual(8);
    for (const row of covered) {
      expect(row.coverPos).toBeGreaterThanOrEqual(0);
      expect(row.coverFam).toBeGreaterThanOrEqual(0);
      expect(row.coverFam).toBeLessThanOrEqual(20);
      expect(row.plus).toBeLessThan(STYLE.length);
      expect(row.minus).toBeLessThan(STYLE.length);
      if (row.plus >= 0) expect(row.plus).not.toBe(row.minus);
    }
    // En az birkaç yedek asından belirgin biçimde farklı bir oyuncudur.
    expect(covered.filter((r) => r.plus >= 0 || r.minus >= 0).length).toBeGreaterThanOrEqual(3);
  });
});

describe('sakatlıktan yeni dönen oyuncu: maç eksiği riski yorgunluk riskinden ayrıdır', () => {
  it('çarpan: dönüş gününde ve maç hazırlığı tabandayken en yüksek; gün ve maç hazırlığıyla söner', () => {
    expect(relapseFactor(0, 30, 500)).toBe(1);
    expect(relapseFactor(500, S.sharpFloor, 500)).toBeCloseTo(1 + S.backRisk, 6);
    expect(relapseFactor(500, 100, 500)).toBe(1);
    expect(relapseFactor(500, S.sharpFloor, 500 + S.backDays)).toBe(1);
    const mid = relapseFactor(500, S.sharpFloor, 500 + S.backDays / 3);
    expect(mid).toBeGreaterThan(1);
    expect(mid).toBeLessThan(1 + S.backRisk);
    expect(relapseFactor(500, 65, 503)).toBeLessThan(relapseFactor(500, 40, 503));
  });

  it('normal akış: iyileşen oyuncunun dönüş günü yazılır; yardımcı antrenör maç eksiği riskini ayrı gösterir', () => {
    const { before, first } = chain();
    // İlk 11'in bir oyuncusu kısa bir sakatlık geçirir ve maç eksiğiyle döner (uzun bir aradan sonraki gibi). Akış
    // değiştiği için (o maçı başkası oynar) 11 de değişebilir: dönüşte yine en güçlü 11'de olan ilk aday alınır.
    const flow = (id: number) => {
      const g = clone(before);
      const p = findPlayer(g, id)!;
      p.injury = { kind: 0, until: g.today + 1 };
      p.sharp = 55;
      autoPickUserLineup(g);
      if (g.pending?.kind === 'match' && g.pending.fixture !== first.next.id) finishUserMatch(g);
      toStop(g);
      autoPickUserLineup(g);
      return { g, p, rotation: rotationOf(g) };
    };
    const candidates = [...first.rows].filter((r) => r.pos !== 0).sort((a, b) => b.gap - a.gap);
    const found = candidates.map((r) => flow(r.id)).find((x) => x.rotation?.rows.some((r) => r.id === x.p.id));
    expect(found).toBeDefined();
    const { g, p } = found!;
    const rotation = found!.rotation!;
    expect(g.pending).toMatchObject({ kind: 'match', fixture: first.next.id });
    expect(p.injury).toBeNull();
    expect(p.back).toBeGreaterThan(before.today);
    expect(p.back).toBeLessThanOrEqual(g.today);
    expect(g.inbox.some((i) => i.key === 'inbox.recovered' && i.ref?.t === 'player' && i.ref.id === p.id)).toBe(true);
    const mine = rotation.rows.find((r) => r.id === p.id)!;
    expect(mine.back).toBe(rotation.next.day - p.back);
    expect(mine.back).toBeGreaterThanOrEqual(0);
    expect(mine.sharp).toBeLessThan(75);
    expect(mine.relapse).toBe(Math.round((relapseFactor(p.back, p.sharp, rotation.next.day) - 1) * 100));
    expect(mine.relapse).toBeGreaterThan(30);
    // Diğerleri: yeni dönmemiş oyuncuda maç eksiği riski yoktur.
    const others = rotation.rows.filter((r) => r.id !== p.id && r.back < 0);
    expect(others.length).toBeGreaterThanOrEqual(8);
    for (const other of others) expect(other.relapse).toBe(0);
    // Ayrım: aynı oyuncunun yorgunluk riski dönüş bilgisinden etkilenmez (dönüş silinince yalnızca `relapse` değişir).
    const c = clone(g);
    findPlayer(c, p.id)!.back = 0;
    const plain = rotationOf(c)!.rows.find((r) => r.id === p.id)!;
    expect(plain).toMatchObject({ back: -1, relapse: 0, riskPlays: mine.riskPlays, riskRests: mine.riskRests, ifPlays: mine.ifPlays });
    // Görünüm ve maç motoru aynı çarpanı kullanır.
    expect(briefView(g).rotation!.rows.find((r) => r.id === p.id)).toMatchObject({ back: mine.back, relapse: mine.relapse });
    const ms = setupMatch(g, g.fixtures[rotation.next.id]!, false, [true, true]);
    const mp = ms.players.find((x) => x.id === p.id)!;
    // Maç kurulumunda `relapse`, dönüş çarpanına ek olarak kısa dinlenme çarpanını (`comp/restRisk.ts`, V4.1 D9.4) da taşır:
    // kayıtlı senaryo 3 günlük aralıkta çıkarsa son maçta oynayanların çarpanı 1 değil 1,1'dir. Dönüş riskinin ayrılığı
    // aranan şey olduğundan beklenti, yalnız dinlenme çarpanıyla çarpılmış hâlidir (yeni dönmemiş oyuncuda dönüş payı yine 0).
    const rest = (id: number) => restRisk(g, USER, findPlayer(g, id)!, g.today);
    expect(mp.relapse).toBeCloseTo(relapseFactor(p.back, p.sharp, g.today) * rest(p.id), 6);
    const ids = new Set(others.map((r) => r.id));
    expect(ms.players.filter((x) => ids.has(x.id)).every((x) => x.relapse === rest(x.id))).toBe(true);
  });

  it('iki motorda da maç eksiğiyle dönenler daha çok sakatlanır; maç hazırlığı tam olan yeni dönmüş oyuncu sakatlanmaz fazladan', () => {
    const N = 160;
    const fullRun = (mark: (g: GameState) => void) => {
      const g = newGame('c12-donus');
      mark(g);
      let injuries = 0;
      for (let fixture = 0; fixture < N; fixture++) {
        const ms = setupMatch(g, g.fixtures[fixture]!, true, [true, true]);
        playToEnd(ms);
        injuries += ms.events.filter((e) => e.t === EV.injury).length;
      }
      return injuries / N;
    };
    const quickRun = (mark: (g: GameState) => void) => {
      const g = newGame('c12-donus');
      mark(g);
      let injuries = 0;
      const M = 1200;
      for (let i = 0; i < M; i++) {
        const sides = [quickSide(g, g.clubs[i % 18]!), quickSide(g, g.clubs[(i + 7) % 18]!)] as const;
        const m = playQuick(deriveRng('c12-donus', 'quick', i), sides, [null, null], 5, 0.11, null, g.today);
        injuries += m.parts[0]!.filter((x) => x.hurt >= 0).length + m.parts[1]!.filter((x) => x.hurt >= 0).length;
      }
      return injuries / M;
    };
    // Maç hazırlığı her iki kolda aynıdır; yalnızca "yeni döndü" bilgisi değişir.
    const mark = (sharp: number, back: boolean) => (g: GameState) => {
      for (const p of g.players) {
        p.sharp = sharp;
        p.back = back ? g.today - 2 : 0;
      }
    };
    const expected = relapseFactor(100, 40, 102);
    expect(expected).toBeGreaterThan(2);
    for (const run of [fullRun, quickRun]) {
      const base = run(mark(40, false));
      const back = run(mark(40, true));
      // Maç eksiğiyle dönenlerde sakatlık belirgin biçimde artar (çarpan ≈ 2,2; örneklem payıyla).
      expect(back / base).toBeGreaterThan(1 + (expected - 1) * 0.45);
      expect(back / base).toBeLessThan(expected * 1.5);
    }
    // Maç hazırlığı tam olan oyuncuda (maç eksiği yok) dönüş tek başına risk getirmez.
    expect(quickRun(mark(100, true))).toBe(quickRun(mark(100, false)));
    expect(fullRun(mark(100, true))).toBe(fullRun(mark(100, false)));
  });
});

describe('rotasyonun karşılığı ertesi maçta görünür (normal akış)', () => {
  /** M1'de `level` kararıyla oynar, M2'yi en iyi 11'le oynar; M2 sonrası durumu döndürür. */
  function playPair(level: number) {
    const { g, first } = chain();
    const c = clone(g);
    chooseRotation(c, level);
    const started = new Set(c.clubs[USER]!.tactic.slots.map((s) => s.player!));
    finishUserMatch(c);
    // Karar kaydedildi; karşılığı henüz yok (sonraki maç oynanmadı).
    expect(c.user.rotation.filter((n) => !n.done).map((n) => [n.match, n.following])).toEqual([[first.next.id, first.following.id]]);
    toStop(c);
    expect(c.pending).toMatchObject({ kind: 'match', fixture: first.following.id });
    // Sonraki maç oynanmadan bu kararın karşılığı gösterilmez (varsa önceki kararınki durur).
    expect(briefView(c).payoff?.match.id).not.toBe(first.next.id);
    autoPickUserLineup(c);
    const condAtStart = new Map(first.rows.map((r) => [r.id, Math.round(findPlayer(c, r.id)!.cond)]));
    const report = finishUserMatch(c);
    return { c, first, started, condAtStart, report };
  }

  it('dinlendirilenler ile oynatılanlar: sonraki maça giriş kondisyonu, dakikalar ve puanlar yan yana', () => {
    const { c, first, started, condAtStart, report } = playPair(2);
    const payoff = briefView(c).payoff!;
    expect(payoff).not.toBeNull();
    expect(payoff.match.id).toBe(first.next.id);
    expect(payoff.following.id).toBe(first.following.id);
    const side = c.fixtures[first.following.id]!.home === USER ? 0 : 1;
    expect(payoff.score).toEqual([report.score[side], report.score[1 - side]]);
    // Satırlar: karar anındaki en güçlü 11; dinlendirilen = ilk maça 11'de başlamayan.
    expect(payoff.rows.map((r) => r.id).sort((a, b) => a - b)).toEqual(first.rows.map((r) => r.id).sort((a, b) => a - b));
    const rested = payoff.rows.filter((r) => r.rested);
    expect(rested.map((r) => r.id).sort((a, b) => a - b)).toEqual(first.rows.filter((r) => !started.has(r.id)).map((r) => r.id).sort((a, b) => a - b));
    expect(rested.length).toBe(first.options[2]!.rest.length);
    expect(payoff.rested.count).toBe(rested.length);
    expect(payoff.played.count).toBe(payoff.rows.length - rested.length);
    for (const row of payoff.rows) {
      // Gerçekleşen: sonraki maçın başındaki kondisyon ve o maçtaki dakika / puan.
      expect(row.cond).toBe(condAtStart.get(row.id));
      const played = report.players.find((p) => p.side === side && p.id === row.id);
      expect(row.nextMins).toBe(played ? played.mins : 0);
      expect(row.rating).toBe(played ? played.rating : 0);
      const plan = first.rows.find((r) => r.id === row.id)!;
      expect(row).toMatchObject({ ifPlays: plan.ifPlays, ifRests: plan.ifRests });
      // Dinlendirilen oyuncu tahmin edildiği gibi diri girer (ilk maçta yedekten girip oynadıysa tahmin tutmaz).
      if (row.rested && row.mins === 0) expect(Math.abs(row.cond - row.ifRests)).toBeLessThanOrEqual(2);
    }
    // Faydası: dinlendirilenler, oynasalardı girecekleri kondisyondan belirgin biçimde yüksek kondisyonla girdi.
    expect(payoff.restedIfPlayed).toBeGreaterThan(0);
    expect(payoff.rested.cond).toBeGreaterThan(payoff.restedIfPlayed + 3);
    // Sonraki maçta oynayan dinlendirilmişlerin puanı da görünür.
    expect(payoff.rested.rated).toBeGreaterThan(0);
    expect(payoff.rested.rating).toBeGreaterThan(40);
  });

  it('aynı oyuncular: dinlendirilince sonraki maça, oynatılınca girdiklerinden daha diri girerler', () => {
    const second = playPair(2);
    const strong = playPair(0);
    const restedIds = briefView(second.c).payoff!.rows.filter((r) => r.rested && r.mins === 0).map((r) => r.id);
    expect(restedIds.length).toBeGreaterThanOrEqual(3);
    const mean = (m: Map<number, number>) => restedIds.reduce((s, id) => s + m.get(id)!, 0) / restedIds.length;
    expect(mean(second.condAtStart)).toBeGreaterThan(mean(strong.condAtStart) + 3);
    // En güçlü 11'le çıkınca dinlendirilen yoktur; karşılık yine görünür (herkes "oynatılan").
    const payoff = briefView(strong.c).payoff!;
    expect(payoff.rested.count).toBe(0);
    expect(payoff.played.count).toBe(payoff.rows.length);
    expect(payoff.restedIfPlayed).toBe(0);
  });

  it('zincir: ikinci maç yeni bir kararın ilk maçıdır; karşılık birkaç gün görünür, sonra kalkar', () => {
    const { c, first } = playPair(1);
    // M2 oynanırken M3 için yeni not açıldı: bir görülmüş, bir bekleyen not.
    expect(c.user.rotation.length).toBe(2);
    expect(c.user.rotation.filter((n) => n.done).map((n) => n.following)).toEqual([first.following.id]);
    const open = c.user.rotation.find((n) => !n.done)!;
    expect(open.match).toBe(first.following.id);
    // Kayıt turu notları korur.
    expect(clone(c).user.rotation).toEqual(c.user.rotation);
    // M3 oynanınca karşılık yeni karara geçer.
    toStop(c);
    expect(c.pending).toMatchObject({ kind: 'match', fixture: open.following });
    finishUserMatch(c);
    const next = briefView(c).payoff!;
    expect(next.match.id).toBe(first.following.id);
    expect(next.following.id).toBe(open.following);
    // Üzerinden `payoffDays` günden fazla geçince kart kalkar.
    const day = c.fixtures[open.following]!.day;
    for (let guard = 0; guard < 40 && c.today - day <= R.payoffDays; guard++) {
      if (c.pending?.kind === 'match') {
        const f = c.fixtures[c.pending.fixture]!;
        finishUserMatch(c);
        // Araya giren yeni bir karşılık varsa o gösterilir; bu sınama için zincir burada biter.
        if (briefView(c).payoff?.following.id === f.id) return;
      } else advance(c, { maxDays: 1 });
    }
    expect(c.today - day).toBeGreaterThan(R.payoffDays);
    expect(briefView(c).payoff).toBeNull();
  });
});
