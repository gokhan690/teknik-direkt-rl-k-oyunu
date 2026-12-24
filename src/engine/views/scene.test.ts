/**
 * §12 kabul testleri — 2B maç görünümü ve taktik teşhis: oyuncu konumları motorun yerleşiminden gelir (plan
 * değişince sahada görünür), kritik anlarda koşanın / savunmacının konumu ve savunma hattı aynı olay kaydına
 * yazılır, uzatma dakikaları 90'a yığılmaz, değişiklik öncesi / sonrası girişler ayrılır. Senaryolar olağan oyun
 * akışından (yeni oyun → ilk maç → izlenen maç) ya da maç motorunun kendisinden üretilir.
 */

import { describe, expect, it } from 'vitest';
import { canonicalParse, canonicalStringify } from '../core/hash';
import { P } from '../model/attrs';
import type { GameState } from '../model/state';
import { playToEnd } from '../match/engine';
import { slotSpot } from '../match/spots';
import { ENTRY, EV, OUTCOME, type MatchEvent, type MatchState } from '../match/types';
import { setupMatch } from '../sim/matchday';
import { startUserMatch, stepUserMatch, userMatchPlan, userMatchShape } from '../sim/userMatch';
import { FORMATIONS } from '../tactics/formations';
import { PLAN } from '../tactics/plans';
import { newGame, playToFirstMatch } from '../testkit';
import { diagnose } from './diagnosis';
import { matchView, type MatchView } from './matchView';

const F433 = FORMATIONS.findIndex((f) => f.key === '4-3-3');

function toMinute(g: GameState, minute: number): void {
  const ms = g.live!;
  for (let guard = 0; guard < 40 && ms.sec < minute * 60 && ms.period !== 4; guard++) {
    stepUserMatch(g, Math.max(1, Math.min(600, minute * 60 - ms.sec)));
  }
}

function liveGame(seed: string): GameState {
  const g = newGame(seed, 5);
  playToFirstMatch(g);
  startUserMatch(g);
  return g;
}

const copy = (g: GameState): GameState => canonicalParse(canonicalStringify(g)) as GameState;

describe('§12 — oyuncu konumları motorun yerleşiminden: 4-3-3 Atak ile Rölanti sahada ayrışır', () => {
  /** Aynı anda (ilk düdükten önce) iki kopyada 4-3-3'e geçip biri Atak, biri Rölanti oynar. */
  function pair(seed: string): { atk: MatchView; hold: MatchView; gA: GameState; gH: GameState } {
    const g = liveGame(seed);
    userMatchShape(g, F433, 0);
    // Tek kopya yeter: asıl oyun (g) bundan sonra yalnız Rölanti kolu olarak kullanılır (tam durum kopyası pahalıdır).
    const gA = copy(g);
    const gH = g;
    userMatchPlan(gA, PLAN.attack);
    userMatchPlan(gH, PLAN.hold);
    return { atk: matchView(gA)!, hold: matchView(gH)!, gA, gH };
  }

  /** Kullanıcının oyuncusunun hücum yönündeki derinliği (0 kendi kalesi … 1000 rakip kale). */
  const depth = (view: MatchView, spot: number[]): number => (view.userSide === 0 ? spot[0]! : 1000 - spot[0]!);

  it('sahadaki her oyuncunun konumu, motorun o mevki için hesapladığı konumdur', () => {
    const { atk, gA } = pair('sahne-sekil');
    const ms = gA.live!;
    for (const p of atk.players) {
      if (p.slot < 0) {
        expect(p.spot).toBeUndefined();
        continue;
      }
      const tactic = ms.teams[p.side]!.tactic;
      expect(p.spot!.atk).toEqual(slotSpot(tactic, p.slot, p.side, true));
      expect(p.spot!.def).toEqual(slotSpot(tactic, p.slot, p.side, false));
    }
    expect(atk.lines[0]).toBeGreaterThan(0);
    expect(atk.lines[1]).toBeGreaterThan(500);
  });

  it('Atak: forvetler ve bekler (bindirme) daha önde; Rölanti: forvet geriye gelir, takım bloğu topa sahipken daha geride', () => {
    for (const seed of ['sahne-sekil', 'sahne-sekil-2', 'sahne-sekil-3']) {
      const { atk, hold } = pair(seed);
      const mine = (v: MatchView) => v.players.filter((p) => p.side === v.userSide && p.slot >= 0);
      const at = (v: MatchView, pos: number) => mine(v).filter((p) => p.pos === pos).map((p) => depth(v, p.spot!.atk));
      // Santrfor ve sol bek (4-3-3'te ikisi de tek): Atak'ta daha önde.
      expect(at(atk, P.ST)[0]!).toBeGreaterThan(at(hold, P.ST)[0]! + 40);
      expect(at(atk, P.DL)[0]!).toBeGreaterThan(at(hold, P.DL)[0]! + 100);
      const mean = (v: MatchView) => mine(v).reduce((s, p) => s + depth(v, p.spot!.atk), 0) / mine(v).length;
      expect(mean(atk)).toBeGreaterThan(mean(hold) + 30);
    }
  });

  it('aynı ilk yarıyı oynayan iki kopyada, ikinci yarıda Atak daha çok ceza sahası girişi ve koşu yapar (40 maç toplamı)', () => {
    let entriesA = 0;
    let entriesH = 0;
    let wideA = 0;
    let wideH = 0;
    // Örnek 40 maç: 20'lik dilimde fark kadrolara göre 0 ile 60 giriş arasında oynuyor (100 maçta 842'ye 634).
    for (let i = 0; i < 40; i++) {
      const g = liveGame(`sahne-ikinci-${i}`);
      for (let guard = 0; guard < 20 && g.live!.period < 2; guard++) stepUserMatch(g, 600);
      userMatchShape(g, F433, 0);
      // Tek kopya yeter: asıl oyun (g) bundan sonra yalnız Rölanti kolu olarak kullanılır (tam durum kopyası pahalıdır).
      const gA = copy(g);
      const gH = g;
      userMatchPlan(gA, PLAN.attack);
      userMatchPlan(gH, PLAN.hold);
      for (const [x, add] of [[gA, (n: number, w: number) => { entriesA += n; wideA += w; }], [gH, (n: number, w: number) => { entriesH += n; wideH += w; }]] as const) {
        toMinute(x, 95);
        const side = matchView(x)!.userSide;
        const mine = x.live!.events.filter((e) => e.t === EV.entry && e.s === side && e.m > 45);
        add(mine.length, mine.filter((e) => e.r === P.DL || e.r === P.DR).length);
      }
    }
    expect(entriesA).toBeGreaterThan(entriesH);
    expect(wideA).toBeGreaterThanOrEqual(wideH);
    // Süre (V4.1 / P1a): 20 yeni oyun + ilk maça kadar ilerleme + tam durum kopyası. Tek başına, yük ortalaması ~3 olan
    // 4 çekirdekte 9,3 sn (iki kopyayla 12,3 sn); birleşik koşuda yük altında 30–37 sn'ye çıkıp varsayılan 30 sn'yi aşıyordu. Örnek 40 maça çıkınca sınır da iki katı.
  }, 120_000);
});

describe('§12 — kritik anlarda konum kaydı', () => {
  it('girişte koşanın ve eşleşen savunmacının konumu motorun o anki yerleşimidir; savunma hattı savunanın yarısındadır', () => {
    let checked = 0;
    for (let i = 0; i < 4; i++) {
      const g = liveGame(`sahne-kayit-${i}`);
      // Kayıtlı konum, o mevkinin şimdiki (44. dk) yerleşimiyle aynı olmalıdır; bu yüzden yalnızca 44. dakikaya dek
      // yerleşimi hiç değişmeyen takımın oyuncuları karşılaştırılır. Yerleşimi değiştiren olaylar: YZ hocanın maç içi
      // hamlesi, taktik, oyuncu değişikliği, kırmızı kart, sakatlık. Rakip hoca ilk yarıda da hamle yapabilir.
      toMinute(g, 44);
      const ms = g.live!;
      const shift = new Set<number>([EV.coach, EV.tactic, EV.sub, EV.red, EV.secondYellow, EV.injury]);
      const moved = new Set(ms.events.filter((x) => shift.has(x.t)).map((x) => x.s));
      for (const e of ms.events) {
        if (e.t !== EV.entry) continue;
        const def = 1 - e.s;
        expect(e.l).toBeDefined();
        // Savunma hattı savunan takımın kendi yarısındadır.
        expect(def === 0 ? e.l! < 500 : e.l! > 500).toBe(true);
        if (e.d !== undefined && !moved.has(def)) {
          const slot = slotOfId(ms, def, e.d);
          if (slot >= 0) {
            expect(e.dp).toEqual(slotSpot(ms.teams[def]!.tactic, slot, def, false));
            checked++;
          }
        }
        const runner = slotOfId(ms, e.s, e.p);
        if (runner >= 0 && !moved.has(e.s)) expect(e.rp).toEqual(slotSpot(ms.teams[e.s]!.tactic, runner, e.s, true));
      }
    }
    expect(checked).toBeGreaterThan(10);
  });

  it('kademe, ofsayt ve kaleci çıkışı da konumlarıyla kayıtlıdır; teşhis aynı kaydı okur', () => {
    let covers = 0;
    let offsides = 0;
    let claims = 0;
    for (let i = 0; i < 6; i++) {
      const g = liveGame(`sahne-an-${i}`);
      toMinute(g, 95);
      const view = matchView(g)!;
      const d = view.diagnosis;
      for (const c of d.covers) {
        expect(c.defFrom).toHaveLength(2);
        expect(c.runFrom).toHaveLength(2);
        expect(c.line).toBeGreaterThanOrEqual(0);
        covers++;
      }
      for (const o of d.offsides) {
        expect(o.runFrom).toHaveLength(2);
        expect(o.line).toBeGreaterThanOrEqual(0);
        offsides++;
      }
      for (const c of d.claims) {
        expect(c.keeperFrom).toHaveLength(2);
        // Kaleci topu kendi ceza sahasında alır.
        const band = Math.floor(c.to! / 3);
        expect(band === 0 || band === 5).toBe(true);
        claims++;
      }
      expect(d.offsides).toHaveLength(view.events.filter((e) => e.t === EV.offside).length);
    }
    expect(covers).toBeGreaterThan(0);
    expect(offsides).toBeGreaterThan(0);
    expect(claims).toBeGreaterThan(0);
  });

  it('konumu kaydedilmeyen oyuncu için görünümde konum yoktur (eski kayıt ya da izlenmeyen maç)', () => {
    const plain = (t: number, m: number, extra: Partial<MatchEvent> = {}): MatchEvent => ({ t, s: 1, m, a: 0, p: 10, q: 11, x: 0, z: 15, ...extra }) as MatchEvent;
    const d = diagnose([plain(EV.entry, 5, { d: 3 }), plain(EV.cover, 9), plain(EV.offside, 12), plain(EV.claim, 20)], 0, 45, [3, -1, 4]);
    const e = d.against[0]!.entries[0]!;
    expect(e.defender).toBe(3);
    expect(e.defFrom).toBeUndefined();
    expect(e.runFrom).toBeUndefined();
    expect(e.line).toBeUndefined();
    expect(d.covers[0]!.defFrom).toBeUndefined();
    expect(d.offsides[0]!.line).toBeUndefined();
    expect(d.claims[0]!.keeperFrom).toBeUndefined();
  });
});

function slotOfId(ms: MatchState, side: number, id: number): number {
  const team = ms.teams[side]!;
  for (let s = 0; s < team.xi.length; s++) {
    const index = team.xi[s]!;
    if (index >= 0 && ms.players[index]!.id === id) return s;
  }
  return -1;
}

describe('§12 — uzatma devrelerinde olay ve tekrar dakikaları', () => {
  /** Turu belirleyen kupa maçı gibi oynanan, uzatmaya giden izlenen maçlar. */
  const extra: MatchState[] = (() => {
    const g = newGame('sahne-uzatma');
    const out: MatchState[] = [];
    for (let fixture = 0; fixture < 60 && out.length < 5; fixture++) {
      const ms = setupMatch(g, g.fixtures[fixture]!, true, [true, true]);
      ms.tieAgg = [0, 0];
      playToEnd(ms);
      if (ms.reg.length === 2) out.push(ms);
    }
    return out;
  })();

  it('uzatmada başlayan her pozisyonun sonucu 91–120 arasıdır; top kayıpları 90. dakikaya yazılmaz', () => {
    expect(extra.length).toBeGreaterThanOrEqual(3);
    let late = 0;
    let lostLate = 0;
    for (const ms of extra) {
      let inExtra = false;
      for (const e of ms.events) {
        if (e.t === EV.extraStart) inExtra = true;
        if (!inExtra) continue;
        expect(e.m).toBeGreaterThan(90);
        if (e.om === undefined) continue;
        late++;
        expect(e.om).toBeGreaterThanOrEqual(e.m);
        expect(e.om).toBeLessThanOrEqual(120);
        if (e.o === OUTCOME.lost) lostLate++;
      }
    }
    expect(late).toBeGreaterThan(0);
    expect(lostLate).toBeGreaterThan(0);
  });

  it('teşhis uzatma girişlerini ayrı sayar; 105 ve 120 civarındaki top kayıpları kendi dakikasında kalır', () => {
    for (const ms of extra) {
      const d = diagnose(ms.events, 0, 120, [-1, -1, -1]);
      const all = [...d.against, ...d.created];
      const entries = all.flatMap((f) => f.entries);
      const inExtra = ms.events.filter((e) => e.t === EV.entry && e.m > 90).length;
      expect(all.reduce((s, f) => s + f.extra, 0)).toBe(inExtra);
      for (const e of entries) {
        expect(e.half === 2).toBe(e.m > 90);
        if (e.half === 2 && e.outcomeAt !== undefined) expect(e.outcomeAt).toBeGreaterThan(90);
      }
    }
  });

  it('devre ve maç sonu düdüğü açık pozisyonu kapatır (uzatmaya geçişte de)', () => {
    for (const ms of extra) {
      const end = ms.events.findIndex((e) => e.t === EV.normalEnd);
      const open = ms.events.slice(0, end).filter((e) => (e.t === EV.entry || e.t === EV.corner || e.t === EV.freeKick) && e.o === undefined);
      // Olay kaydı kapanmadan kalan pozisyon yalnızca sonraki giriş geldiğinde (top hücumda kalırken) olur; uzatmaya taşmaz.
      for (const e of open) expect(e.m).toBeLessThanOrEqual(90);
      const last = ms.events.slice(0, end).filter((e) => e.t === EV.entry).pop();
      if (last && last.o === OUTCOME.whistle) expect(last.om).toBe(90);
    }
  });
});

describe('§12 — bek görevini değiştirince sonraki bölümün girişleri ayrılır', () => {
  it('değişiklikten sonraki her yenen giriş işaretlidir; iki kanattaki sayım değişiklik karşılaştırmasıyla tutar', () => {
    const left = (m: number, extra: Partial<MatchEvent> = {}) => ({ t: EV.entry, s: 1, m, a: 0, p: 10, q: 11, x: ENTRY.through, z: 15, ...extra }) as MatchEvent;
    const right = (m: number) => ({ t: EV.entry, s: 1, m, a: 0, p: 10, q: 11, x: 0, z: 17 }) as MatchEvent;
    const turn = [{ t: EV.halfTime, s: 0, m: 45, a: 0, p: -1, q: -1, x: 0, z: 0 }, { t: EV.tactic, s: 0, m: 45, a: 0, p: -1, q: -1, x: 0, z: 0 }] as MatchEvent[];
    const d = diagnose([left(5), left(12), left(33), right(40), ...turn, left(50), right(55), right(61), right(70)], 0, 90, [3, -1, 4]);
    // İlk yarıda sol bekin arkasından üç giriş: üçünün de kaydı (tekrarı) listede.
    expect(d.alert).toMatchObject({ lane: 0, count: 4, behind: 4 });
    const flank = d.against[0]!.entries;
    expect(flank.filter((e) => e.half === 0).map((e) => e.m)).toEqual([5, 12, 33]);
    expect(flank.filter((e) => e.afterChange).map((e) => e.m)).toEqual([50]);
    expect(d.against[2]!.entries.filter((e) => e.afterChange).map((e) => e.m)).toEqual([55, 61, 70]);
    expect(d.change).toMatchObject({ lane: 0, before: 3, after: 1, other: { lane: 2, before: 1, after: 3 } });
    // Değişiklik yoksa işaret yoktur.
    expect(diagnose([left(5), left(50)], 0, 90, [3, -1, 4]).against[0]!.entries.every((e) => e.afterChange === undefined)).toBe(true);
  });
});
