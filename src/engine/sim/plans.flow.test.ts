import { describe, expect, it } from 'vitest';
import { P } from '../model/attrs';
import type { GameState } from '../model/state';
import { applyMatchPlan, applyMatchShape, isFinished, playToEnd, sendOff, stepMatch, substitute } from '../match/engine';
import { clockMinute, isPlaying, nextPeriod, PERIOD } from '../match/clock';
import type { MatchState } from '../match/types';
import { deserializeGame, serializeGame } from '../save/save';
import { FORMATIONS, layoutOf, variantCount } from '../tactics/formations';
import { PLAN, PLAN_COUNT } from '../tactics/plans';
import { tacticProblems } from '../tactics/tactic';
import { newGame, playToFirstMatch } from '../testkit';
import { setupMatch } from './matchday';
import { hashGame } from './queries';
import { quickStyle } from './quick';
import {
  autoPickUserLineup, finishUserMatch, setUserFormation, setUserPlan, startUserMatch, userMatchCover,
  userMatchPlan, userMatchShape, userSide, userSubstitute,
} from './userMatch';

function ready(seed: string): GameState {
  const g = newGame(seed);
  playToFirstMatch(g);
  return g;
}

function sideOf(g: GameState): number {
  if (g.pending?.kind !== 'match') throw new Error('maç yok');
  return userSide(g, g.fixtures[g.pending.fixture]!);
}

function roundTrip(g: GameState): GameState {
  return deserializeGame(JSON.parse(JSON.stringify(serializeGame(g))));
}

/** Sahadaki (atılmamış, oyundan çıkmamış) oyuncuların kimlikleri. */
function onPitch(ms: MatchState, side: number): number[] {
  return ms.teams[side]!.xi.filter((i) => i >= 0).map((i) => ms.players[i]!.id);
}

/** Maçı (devre arasını geçerek) verilen oyun saniyesine getirir. */
function until(ms: MatchState, sec: number): void {
  for (let i = 0; i < 20 && !(ms.sec >= sec && isPlaying(ms.period)) && !isFinished(ms); i++) stepMatch(ms, sec);
}

describe('oyun planları: oyunda', () => {
  it('22 diziliş × tüm varyantlar × 6 plan: 11 ayrı oyuncu, tek kaleci, geçerli taktik, kayıt-yükleme, maç başlar', () => {
    const g = ready('plan-akis');
    const club = g.clubs[g.user.clubId]!;
    let built = 0;
    for (let f = 0; f < FORMATIONS.length; f++) {
      for (let v = 0; v < variantCount(f); v++) {
        setUserFormation(g, f, v);
        autoPickUserLineup(g);
        for (let p = 0; p < PLAN_COUNT; p++) {
          setUserPlan(g, p);
          const t = club.tactic;
          const ids = t.slots.map((s) => s.player);
          expect(new Set(ids).size, `${f}/${v}/${p}`).toBe(11);
          expect(t.slots.filter((s) => s.pos === P.GK)).toHaveLength(1);
          expect(t.plan).toBe(p);
          expect(t.variant).toBe(v);
          // Planın yerleşimi dizilişin varyantıdır: plan oyuncuyu başka mevkiye taşımaz.
          expect(t.slots.map((s) => s.pos)).toEqual(layoutOf(t).map((s) => s.pos));
          expect(tacticProblems(t, new Set(club.squad))).toEqual([]);
          built++;
        }
        // Kayıt-yükleme: taktik aynen döner; maç kurulur ve iki takım 11 kişiyle başlar.
        const back = roundTrip(g);
        expect(back.clubs[g.user.clubId]!.tactic).toEqual(club.tactic);
        const ms = startUserMatch(back);
        expect(onPitch(ms, sideOf(back))).toHaveLength(11);
        expect(ms.teams[sideOf(back)]!.tactic.plan).toBe(PLAN_COUNT - 1);
      }
    }
    expect(built).toBeGreaterThanOrEqual(22 * 6);
  }, 120000);

  it('atak planı 6-6-8 varyantında ön liberoları 10 numaraya taşımaz', () => {
    const g = ready('plan-akis-668');
    const f = FORMATIONS.findIndex((x) => x.key === '4-3-3');
    const v = FORMATIONS[f]!.variants.findIndex((x) => x.code === '6-6-8');
    expect(v).toBeGreaterThan(0);
    setUserFormation(g, f, v);
    autoPickUserLineup(g);
    const before = g.clubs[g.user.clubId]!.tactic.slots.map((s) => [s.pos, s.player]);
    setUserPlan(g, PLAN.attack);
    const t = g.clubs[g.user.clubId]!.tactic;
    expect(t.slots.map((s) => [s.pos, s.player])).toEqual(before);
    expect(t.slots.filter((s) => s.pos === P.DM)).toHaveLength(2);
    expect(t.slots.filter((s) => s.pos === P.AMC)).toHaveLength(0);
  });

  it('kullanıcı maçı yardımcıyla tamamlanınca plan, görevler ve ayarlar değişmez; değişiklik raporda dakikasıyla', () => {
    const g = ready('plan-akis-yardimci');
    const ms = startUserMatch(g);
    const side = sideOf(g);
    until(ms, 20 * 60);
    const at = clockMinute(ms.period, ms.sec, false)[0];
    userMatchPlan(g, PLAN.hold);
    const tactic = JSON.stringify({ ...ms.teams[side]!.tactic, slots: ms.teams[side]!.tactic.slots.map((s) => [s.role, s.duty, s.ins, s.mv]) });
    ms.auto = [true, true];
    playToEnd(ms);
    const after = ms.teams[side]!.tactic;
    expect(after.plan).toBe(PLAN.hold);
    expect(JSON.stringify({ ...after, slots: after.slots.map((s) => [s.role, s.duty, s.ins, s.mv]) })).toBe(tactic);
    const report = finishUserMatch(g);
    // [dakika, taraf, plan, diziliş, varyant]: başlama vuruşu iki satır, sonra kullanıcının 20. dakikadaki değişikliği.
    const rows: number[][] = [];
    for (let i = 0; i + 4 < report.plans.length; i += 5) rows.push(report.plans.slice(i, i + 5));
    const mine = rows.filter((r) => r[1] === side);
    expect(mine[0]![0]).toBe(0);
    expect(mine.some((r) => r[0] === at && r[2] === PLAN.hold)).toBe(true);
    // Yardımcı kullanıcının yerine plan değiştirmez: kullanıcının tarafında başka değişiklik satırı yok.
    expect(mine).toHaveLength(2);
    // Tek maçlık değişiklik kalıcı taktiğe yazılmaz.
    expect(g.clubs[g.user.clubId]!.tactic.plan).not.toBe(PLAN.hold);
  }, 60000);

  it('65. dakikada (kayıttan) yapılan değişiklik yalnızca sonraki olayları etkiler; kayıt geri yüklenince maç aynen sürer', () => {
    const g = ready('plan-akis-65');
    until(startUserMatch(g), 65 * 60);
    const saved = serializeGame(g);
    const a = deserializeGame(JSON.parse(JSON.stringify(saved)));
    const b = deserializeGame(JSON.parse(JSON.stringify(saved)));
    const c = deserializeGame(JSON.parse(JSON.stringify(saved)));
    expect(hashGame(a)).toBe(hashGame(b));
    const cut = a.live!.events.length;
    const at = clockMinute(b.live!.period, b.live!.sec, false)[0];
    userMatchPlan(b, PLAN.defend);
    for (const x of [a, b, c]) playToEnd(x.live!);
    // Değişmeyen iki kopya aynı maçı oynar; değişen kopyanın 65'e kadarki olayları aynıdır, sonrası ayrışır.
    expect(JSON.stringify(c.live!.events)).toBe(JSON.stringify(a.live!.events));
    expect(JSON.stringify(b.live!.events.slice(0, cut))).toBe(JSON.stringify(a.live!.events.slice(0, cut)));
    expect(JSON.stringify(b.live!.events)).not.toBe(JSON.stringify(a.live!.events));
    expect(b.live!.teams[sideOf(b)]!.changes.slice(0, 2)).toEqual([at, PLAN.defend]);
    // Kayıt devam eden maçın plan geçmişini ve ölçümlerini taşır.
    const d = roundTrip(b);
    expect(d.live!.teams[sideOf(d)]!.changes).toEqual(b.live!.teams[sideOf(b)]!.changes);
    expect(d.live!.teams[sideOf(d)]!.metric).toEqual(b.live!.teams[sideOf(b)]!.metric);
    expect(hashGame(d)).toBe(hashGame(b));
  }, 60000);

  it('kırmızı kart, oyuncu değişikliği ve diziliş değişimi: çıkan oyuncu dönmez, boşluk seçime göre kapanır', () => {
    // Tohum: kullanıcının forveti 30. dakikada sahada olmalı. Veri 2026.12.4 dünyasında `plan-akis-kirmizi`'de tek
    // forvet 30. dakikadan önce sakatlandı (oyuncu değişikliği yapılmadığı için yeri boş kaldı).
    const g = ready('plan-akis-kirmizi-2');
    const ms = startUserMatch(g);
    const side = sideOf(g);
    until(ms, 30 * 60);
    const team = ms.teams[side]!;
    // Bir forvet/hücumcu atılır: on kişi.
    const atk = team.tactic.slots.findIndex((s, i) => i > 0 && (s.pos === P.ST || s.pos === P.AMC || s.pos === P.AML || s.pos === P.AMR) && team.xi[i]! >= 0);
    const red = ms.players[team.xi[atk]!]!.id;
    sendOff(ms, side, atk, false);
    userMatchCover(g, 2);
    userMatchPlan(g, PLAN.defend);
    expect(onPitch(ms, side)).toHaveLength(10);
    // Oyuncu değişikliği: çıkan oyuncu bir daha dönmez.
    const outSlot = team.tactic.slots.findIndex((s, i) => i > 0 && s.pos !== P.GK && team.xi[i]! >= 0);
    const out = ms.players[team.xi[outSlot]!]!.id;
    const bench = ms.players.find((p) => p.side === side && p.onAt < 0 && p.offAt < 0 && !p.red);
    expect(bench).toBeDefined();
    userSubstitute(g, outSlot, bench!.id);
    // Diziliş değişimi (dokuz kişiye inmeden önce ve sonra): atılan ve çıkan oyuncu sahaya dönmez.
    userMatchShape(g, 0, 0);
    expect(onPitch(ms, side)).toHaveLength(10);
    expect(onPitch(ms, side)).not.toContain(red);
    expect(onPitch(ms, side)).not.toContain(out);
    expect(onPitch(ms, side)).toContain(bench!.id);
    // İkinci kırmızı: dokuz kişi, "hücumdan çek" seçimiyle; kaleci yerinde kalır.
    const second = team.tactic.slots.findIndex((s, i) => i > 0 && s.pos !== P.GK && team.xi[i]! >= 0);
    sendOff(ms, side, second, false);
    userMatchCover(g, 1);
    userMatchShape(g, 2, 0);
    expect(onPitch(ms, side)).toHaveLength(9);
    expect(team.xi[0]).toBeGreaterThanOrEqual(0);
    expect(team.tactic.slots[0]!.pos).toBe(P.GK);
    playToEnd(ms);
    expect(onPitch(ms, side)).not.toContain(red);
    expect(onPitch(ms, side)).not.toContain(out);
  }, 60000);
});

describe('oyun planları: uzatma ve kaleci değişikliği', () => {
  it('uzatmada plan ve diziliş değişir; değişiklik 90 sonrası dakikayla kaydedilir, maç biter', () => {
    const g = newGame('plan-akis-uzatma');
    let seen = 0;
    for (let fixture = 0; fixture < 40 && seen < 2; fixture++) {
      const ms = setupMatch(g, g.fixtures[fixture]!, false, [true, true]);
      ms.tieAgg = [0, 0];
      stepMatch(ms, Infinity);
      stepMatch(ms, Infinity);
      if (ms.period !== PERIOD.extraBreak) continue;
      seen++;
      stepMatch(ms, nextPeriod(ms.period)!.start + 60);
      const want = ms.teams[0]!.tactic.plan === PLAN.hold ? PLAN.defend : PLAN.hold;
      expect(applyMatchPlan(ms, 0, want)).toBe(true);
      expect(applyMatchShape(ms, 1, 2, 2)).toBe(true);
      const minute = clockMinute(ms.period, ms.sec, true)[0];
      expect(minute).toBeGreaterThan(90);
      expect(ms.teams[0]!.changes.slice(-4, -2)).toEqual([minute, want]);
      expect(ms.teams[1]!.changes.slice(-2)).toEqual([2, 2]);
      playToEnd(ms);
      expect(isFinished(ms)).toBe(true);
    }
    expect(seen).toBe(2);
  }, 60000);

  it('kaleci değişince plan ve diziliş değişikliği yeni kaleciyi kalede tutar', () => {
    const g = newGame('plan-akis-kaleci');
    const ms = setupMatch(g, g.fixtures[0]!, false, [false, true]);
    until(ms, 50 * 60);
    const team = ms.teams[0]!;
    const keeper = ms.players.findIndex((p) => p.side === 0 && p.slot === -1 && p.onAt < 0 && p.fam[P.GK]! >= 15);
    expect(keeper).toBeGreaterThanOrEqual(0);
    expect(substitute(ms, 0, 0, keeper)).toBe(true);
    expect(applyMatchPlan(ms, 0, PLAN.press)).toBe(true);
    expect(applyMatchShape(ms, 0, 4, 0)).toBe(true);
    expect(team.xi[0]).toBe(keeper);
    expect(team.tactic.slots[0]!.pos).toBe(P.GK);
    playToEnd(ms);
    expect(team.xi[0]).toBe(keeper);
  }, 60000);
});

describe('oyun planları: hızlı sonuç karşılığı', () => {
  it('plan, hızlı motorda biçim karşılığına dönüşür (atak açık, rölanti kapalı, önde baskı pres, kontra bekler)', () => {
    const g = newGame('plan-hizli');
    const club = g.clubs[g.user.clubId]!;
    const style = (p: number) => {
      setUserPlan(g, p);
      return quickStyle(club.tactic);
    };
    const balanced = style(PLAN.balanced);
    const attack = style(PLAN.attack);
    const hold = style(PLAN.hold);
    const press = style(PLAN.press);
    const counter = style(PLAN.counter);
    const defend = style(PLAN.defend);
    expect(attack.open).toBeGreaterThan(balanced.open);
    expect(hold.open).toBeLessThan(balanced.open);
    expect(hold.pace).toBeLessThan(balanced.pace);
    expect(defend.open).toBeLessThan(balanced.open);
    expect(press.press).toBeGreaterThan(balanced.press);
    expect(counter.counter).toBe(1);
    expect(balanced.counter).toBe(0);
  });
});
