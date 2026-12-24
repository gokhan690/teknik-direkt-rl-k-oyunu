/**
 * C7 — 22 diziliş ailesi × 47 varyant × 6 plan = 282 birleşim: kurulum, kaydetme, yükleme ve maç bitirme.
 *
 * Her birleşim için:
 *  1. Kurulum, arayüzün kullandığı komutlarla yapılır (`setUserFormation` → `autoPickUserLineup` → `setUserPlan`):
 *     çözülmemiş çakışma yoktur, taktik yapısal olarak geçerlidir, ilk 11 oynayabilir 11 farklı oyuncudur ve taktik
 *     planın değiştirilmemiş çıktısıdır ("Özel" değil).
 *  2. Kayıt: oyun `serializeGame` → JSON metni → `deserializeGame` yolundan geçer; yüklenen taktik kaydedilenle alan
 *     alan aynıdır (diziliş, varyant, plan, roller, görevler, talimatlar, hareketler, ilk 11, yedekler).
 *  3. Maç: yüklenen oyunda kullanıcının sıradaki maçı sonuna kadar oynanır; maç raporunun başlangıç satırı seçilen
 *     planı, dizilişi ve varyantı taşır, kullanıcının 11 oyuncusu seçilen yerleşimin mevkilerinde maça başlamıştır.
 *
 * İki kip (hangisinin koştuğu test adında yazar):
 *  - Varsayılan (birim test koşusu): 282 birleşimin hepsi kurulur ve sahaya çıkar (maç kurulur, 11 ve yerleşim
 *    denetlenir). Kayıt/yükleme her ailede bir dosyayla örneklenir (bir kayıt ~0,8 sn sürer): dosya dört birleşim
 *    taşır (etkin taktik + üç kayıtlı düzen yuvası — `savePreset` / `loadPreset`, arayüzdeki "düzeni kaydet /
 *    yükle"); 22 dosyada 88 birleşim. Maç sonuna kadar her varyantta bir plan oynanır (47 maç; plan varyanttan
 *    varyanta döner, altı planın hepsi örneklenir).
 *  - `C7_TAM=1` (`npm run audit:shapes`; birim koşusuna girmez): her birleşim kendi kayıt dosyasında, etkin taktik
 *    olarak gidip gelir ve 282 maçın hepsi sonuna kadar oynanır.
 *
 * Her varyantta oyuncu rolü, top bizdeyken yerleşim, top rakipteyken blok ve top kaybı sonrası ilk karar açıktır:
 * rol ve görevler `buildPlan` çıktısında, yerleşim ve blok mevkinin hareketlerinde (`mv`: ileri koşu, genişlik, geri
 * dönüş, pres) ve takım ayarlarında, ilk karar planın kilit oyuncularında (`actors`: ilk presi yapan, top
 * kazanılınca ilk pasın hedefi, arkaya ilk koşan) yazılıdır; son test bunu 282 birleşimde denetler.
 */
import { afterAll, describe, expect, it } from 'vitest';
import { fixtureById } from '../../src/engine/model/friendly';
import type { GameState, Tactic } from '../../src/engine/model/state';
import { nextDisc } from '../../src/engine/player/stats';
import { deserializeGame, serializeGame } from '../../src/engine/save/save';
import {
  autoPickUserLineup, finishUserMatch, loadPreset, savePreset, setUserFormation, setUserLock, setUserPlan, setUserTactic, setUserVariant, startUserMatch, userSide,
} from '../../src/engine/sim/userMatch';
import { newGame, playToFirstMatch } from '../../src/engine/testkit';
import { canPlay } from '../../src/engine/world/lookup';
import { FORMATIONS, layoutOf, variantCount } from '../../src/engine/tactics/formations';
import { buildPlan, PLAN, PLAN_COUNT, PLAN_KEYS, planConflicts, planStatus } from '../../src/engine/tactics/plans';
import { roleAllowed } from '../../src/engine/tactics/roles';
import { cloneTactic, tacticProblems } from '../../src/engine/tactics/tactic';

const FULL = process.env.C7_TAM === '1';
/** Birim koşusunda bir kayıt dosyasının taşıdığı birleşim sayısı: etkin taktik + üç kayıtlı düzen. */
const PER_SAVE = 4;

interface Combo {
  formation: number;
  variant: number;
  plan: number;
}

/** Birim koşusunda maçı sonuna kadar oynanan birleşim: her varyantta bir plan, plan varyanttan varyanta döner. */
const played = (c: Combo): boolean => FULL || c.plan === (c.formation + c.variant) % PLAN_COUNT;

const name = (c: Combo): string => `${FORMATIONS[c.formation]!.key}/${FORMATIONS[c.formation]!.variants[c.variant]!.key}/${PLAN_KEYS[c.plan]}`;

const world = newGame('c7-birlesim');
playToFirstMatch(world);
const done = new Set<string>();
let saves = 0;
let matches = 0;

/** Birleşimi arayüz komutlarıyla kurar ve kurulumun sağlam olduğunu denetler; kurulan taktiğin kopyasını döndürür. */
function setUp(g: GameState, c: Combo): Tactic {
  setUserFormation(g, c.formation, c.variant);
  autoPickUserLineup(g);
  const conflicts = setUserPlan(g, c.plan);
  const club = g.clubs[g.user.clubId]!;
  const tactic = club.tactic;
  const label = name(c);
  expect(conflicts, label).toEqual([]);
  expect(planConflicts(tactic), label).toEqual([]);
  expect([tactic.formation, tactic.variant, tactic.plan], label).toEqual([c.formation, c.variant, c.plan]);
  expect(planStatus(tactic), label).toEqual({ plan: c.plan, custom: false });
  // Geçerli ilk 11: yerleşimin mevkilerinde 11 farklı, kadroda ve oynayabilir oyuncu; kalede kaleci mevkisi.
  const disc = nextDisc(g, club.id);
  const byId = new Map(g.players.map((p) => [p.id, p]));
  expect(tacticProblems(tactic, new Set(club.squad), (id) => canPlay(g, club, byId.get(id)!, disc)), label).toEqual([]);
  expect(tactic.slots.map((s) => s.pos), label).toEqual(layoutOf(c).map((s) => s.pos));
  expect(new Set(tactic.slots.map((s) => s.player)).size, label).toBe(11);
  return cloneTactic(tactic);
}

/** Yüklenen oyunda maçı bitirir; raporun seçilen birleşimi ve ilk 11'i taşıdığını denetler. */
function finish(g: GameState, c: Combo, saved: Tactic): void {
  const label = name(c);
  const club = g.clubs[g.user.clubId]!;
  expect(club.tactic, label).toEqual(saved);
  expect(g.pending?.kind, label).toBe('match');
  const fixture = fixtureById(g, (g.pending as { fixture: number }).fixture)!;
  const side = userSide(g, fixture);
  // Sahadaki şekil: maç, kaydedilen yerleşim, roller, görevler, talimatlar ve oyuncularla başlar.
  const ms = startUserMatch(g);
  const onPitch = ms.teams[side]!.tactic;
  expect([onPitch.formation, onPitch.variant, onPitch.plan], label).toEqual([c.formation, c.variant, c.plan]);
  expect(onPitch.slots, label).toEqual(saved.slots);
  expect(ms.teams[side]!.xi.slice(0, 11).every((i) => i >= 0), label).toBe(true);
  if (!played(c)) {
    done.add(label);
    return;
  }
  matches++;
  const report = finishUserMatch(g);
  expect(g.pending, label).toBeNull();
  expect(g.live, label).toBeNull();
  expect(report.fixture, label).toBe(fixture.id);
  expect(report.score.every((n) => Number.isInteger(n) && n >= 0), label).toBe(true);
  // Başlama vuruşu satırları [dakika, taraf, plan, diziliş, varyant]: kullanıcının satırı seçilen birleşimdir.
  const kickoff = [0, 1].map((i) => report.plans.slice(i * 5, i * 5 + 5)).find((row) => row[1] === side);
  expect(kickoff, label).toEqual([0, side, c.plan, c.formation, c.variant]);
  // Sahaya çıkan 11: kaydedilen oyuncular, kaydedilen yerleşimin mevkilerinde.
  const starters = report.players.filter((p) => p.side === side && p.started);
  expect(starters.map((p) => p.id).sort((a, b) => a - b), label).toEqual(saved.slots.map((s) => s.player!).sort((a, b) => a - b));
  const posOf = new Map(saved.slots.map((s) => [s.player!, s.pos]));
  // Maç içinde yer değiştirmemiş oyuncunun raporundaki mevkisi başladığı mevkidir (kırmızı kart ve hoca hamlesi
  // sonrası kaydırılanlar başka mevkide bitirebilir: en az sekizi yerinde kalmalıdır).
  expect(starters.filter((p) => p.pos === posOf.get(p.id)).length, label).toBeGreaterThanOrEqual(8);
  expect(report.stats[side]!.passes, label).toBeGreaterThan(50);
  done.add(label);
}

/** Kayıtsız yol: birleşim kurulur ve sahaya çıkar; örneklenen birleşimin maçı temiz bir kopyada sonuna kadar oynanır. */
function runLight(g: GameState, c: Combo): void {
  if (played(c)) {
    const copy = structuredClone(world);
    finish(copy, c, setUp(copy, c));
    return;
  }
  const saved = setUp(g, c);
  finish(g, c, saved);
  g.live = null;
}

function runBatch(batch: readonly Combo[]): void {
  const g = structuredClone(world);
  const saved: Tactic[] = [];
  batch.forEach((c, k) => {
    saved.push(setUp(g, c));
    // Son birleşim etkin taktik olarak kalır; öncekiler kayıtlı düzen yuvalarına yazılır.
    if (k < batch.length - 1) savePreset(g, k);
  });
  const text = JSON.stringify(serializeGame(g));
  const loaded = deserializeGame(JSON.parse(text));
  saves++;
  const last = batch.length - 1;
  for (let k = 0; k < last; k++) {
    expect(loaded.user.presets[k], name(batch[k]!)).toEqual(saved[k]);
    const copy = structuredClone(loaded);
    loadPreset(copy, k);
    finish(copy, batch[k]!, saved[k]!);
  }
  finish(loaded, batch[last]!, saved[last]!);
}

describe(`C7: 282 birleşim — kurulum, kayıt, yükleme, maç (${FULL ? 'tam kip: her birleşim ayrı kayıt ve maç' : 'ailede bir kayıt, varyantta bir maç'})`, () => {
  it('sayılar: 22 aile, 47 varyant, 6 plan, 282 birleşim', () => {
    let variants = 0;
    for (let f = 0; f < FORMATIONS.length; f++) variants += variantCount(f);
    expect(FORMATIONS.length).toBe(22);
    expect(variants).toBe(47);
    expect(PLAN_COUNT).toBe(6);
    expect(variants * PLAN_COUNT).toBe(282);
  });

  for (let f = 0; f < FORMATIONS.length; f++) {
    const combos: Combo[] = [];
    for (let v = 0; v < variantCount(f); v++) for (let p = 0; p < PLAN_COUNT; p++) combos.push({ formation: f, variant: v, plan: p });
    it(`${FORMATIONS[f]!.key}: ${combos.length} birleşim kurulur, sahaya çıkar; ${FULL ? 'hepsi kaydedilir, yüklenir ve maçı biter' : 'dördü kaydedilir ve yüklenir, her varyantın bir planı maçı bitirir'}`, () => {
      if (FULL) {
        for (const c of combos) runBatch([c]);
        return;
      }
      runBatch(combos.slice(0, PER_SAVE));
      const g = structuredClone(world);
      for (const c of combos.slice(PER_SAVE)) runLight(g, c);
    }, FULL ? 600_000 : 30_000);
  }

  it('her varyantta rol, yerleşim, blok ve top kaybı sonrası ilk karar açıktır (282 birleşim)', () => {
    for (let f = 0; f < FORMATIONS.length; f++) {
      for (let v = 0; v < variantCount(f); v++) {
        for (let p = 0; p < PLAN_COUNT; p++) {
          const label = name({ formation: f, variant: v, plan: p });
          const out = buildPlan(f, v, p);
          expect(out.slots, label).toHaveLength(11);
          for (const slot of out.slots) {
            expect(slot.mv, label).toHaveLength(4);
            expect(slot.ins, label).toHaveLength(3);
          }
          // İlk karar: ilk presi yapan ve top kazanılınca ilk pasın hedefi kalecinin dışında bir saha oyuncusudur.
          expect(out.actors.presser, label).toBeGreaterThan(0);
          expect(out.actors.target, label).toBeGreaterThan(0);
          // Top bizdeyken geride kalanlar (emniyet) ve genişliği verenler belli.
          expect(out.actors.rest.length, label).toBeGreaterThan(0);
          expect(out.actors.width.length, label).toBeGreaterThan(0);
          expect(typeof out.risk, label).toBe('string');
        }
      }
    }
  });

  afterAll(() => {
    // Hiçbir birleşim atlanmadı.
    expect(done.size).toBe(282);
    expect(matches).toBe(FULL ? 282 : 47);
    expect(saves).toBe(FULL ? 282 : 22);
    console.log(`C7 birleşim testi: ${done.size} birleşim, ${saves} kayıt/yükleme, ${matches} maç sonuna kadar (${FULL ? 'tam kip' : 'birim kipi'})`);
  });
});

describe('C7: diziliş, varyant ve plan ayrı kavramlardır', () => {
  const F433 = FORMATIONS.findIndex((f) => f.key === '4-3-3');
  const TEN = FORMATIONS[F433]!.variants.findIndex((v) => v.key === 'ten');
  const ready = (): GameState => {
    const g = structuredClone(world);
    setUserFormation(g, F433, 0);
    autoPickUserLineup(g);
    setUserPlan(g, PLAN.attack);
    return g;
  };
  const tacticOf = (g: GameState): Tactic => g.clubs[g.user.clubId]!.tactic;

  it('plan diziliş değiştirmeden değişir: aile, varyant, mevkiler ve 11 yerinde kalır', () => {
    const g = ready();
    const before = tacticOf(g).slots.map((s) => [s.pos, s.player]);
    for (let p = 0; p < PLAN_COUNT; p++) {
      setUserPlan(g, p);
      const t = tacticOf(g);
      expect([t.formation, t.variant, t.plan]).toEqual([F433, 0, p]);
      expect(t.slots.map((s) => [s.pos, s.player])).toEqual(before);
    }
  });

  it('varyant değişince plan sessizce değişmez: elle değiştirilmemiş plan yeni yerleşime yeniden yazılır', () => {
    const g = ready();
    setUserVariant(g, TEN);
    const t = tacticOf(g);
    expect([t.formation, t.variant, t.plan]).toEqual([F433, TEN, PLAN.attack]);
    expect(planStatus(t)).toEqual({ plan: PLAN.attack, custom: false });
    // Aile değişince de plan adı kalır.
    setUserFormation(g, FORMATIONS.findIndex((f) => f.key === '3-5-2'), 0);
    expect(planStatus(tacticOf(g))).toEqual({ plan: PLAN.attack, custom: false });
  });

  it('elle değiştirilmiş plan: varyant değişince adı kalır ("Özel"), elle verilen talimat yerinde kalan mevkide korunur', () => {
    const g = ready();
    const edited = cloneTactic(tacticOf(g));
    // Sol bekin (mevki 1, varyantta değişmez) şut talimatı elle değiştirilir.
    edited.slots[1]!.ins = [edited.slots[1]!.ins[0] === 2 ? 0 : 2, edited.slots[1]!.ins[1]!, edited.slots[1]!.ins[2]!];
    setUserTactic(g, edited);
    expect(planStatus(tacticOf(g))).toEqual({ plan: PLAN.attack, custom: true });
    setUserVariant(g, TEN);
    const t = tacticOf(g);
    expect(t.plan).toBe(PLAN.attack);
    expect(planStatus(t)).toEqual({ plan: PLAN.attack, custom: true });
    expect(t.slots[1]!.ins).toEqual(edited.slots[1]!.ins);
  });

  it('kilitli rol ve talimat mevkisi değişse de sessizce sıfırlanmaz', () => {
    const g = ready();
    const edited = cloneTactic(tacticOf(g));
    // 4-3-3'te mevki 5 ön libero; "8-8-10" varyantında 10 numara olur. Mevki 6 (merkez) varyantta da merkezdir.
    expect(layoutOf({ formation: F433, variant: TEN })[5]!.pos).not.toBe(edited.slots[5]!.pos);
    edited.slots[5]!.mv = [2, 0, 2, 0];
    edited.slots[5]!.ins = [0, 0, 0];
    edited.slots[6]!.ins = [2, 2, 2];
    setUserTactic(g, edited);
    setUserLock(g, 5, true);
    setUserLock(g, 6, true);
    const role6 = tacticOf(g).slots[6]!.role;
    setUserVariant(g, TEN);
    const t = tacticOf(g);
    expect(t.slots[5]!.pos).not.toBe(edited.slots[5]!.pos);
    expect([t.slots[5]!.lock, t.slots[5]!.mv, t.slots[5]!.ins, t.slots[5]!.duty]).toEqual([1, [2, 0, 2, 0], [0, 0, 0], edited.slots[5]!.duty]);
    // Ön libero rolü 10 numarada oynanamıyorsa rol yeni mevkinin varsayılanına döner; oynanabiliyorsa taşınır.
    expect(roleAllowed(t.slots[5]!.role, t.slots[5]!.pos)).toBe(true);
    if (roleAllowed(edited.slots[5]!.role, t.slots[5]!.pos)) expect(t.slots[5]!.role).toBe(edited.slots[5]!.role);
    expect([t.slots[6]!.lock, t.slots[6]!.ins, t.slots[6]!.role]).toEqual([1, [2, 2, 2], role6]);
    expect(tacticProblems(t)).toEqual([]);
    expect(t.plan).toBe(PLAN.attack);
  });
});
