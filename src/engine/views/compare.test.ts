import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { packKeys, type DataPack } from '../datapack/schema';
import { P } from '../model/attrs';
import { HB } from '../model/habits';
import type { GameState, Player } from '../model/state';
import { hashGame } from '../sim/queries';
import { newGame } from '../testkit';
import { findPlayer, squadOf } from '../world/lookup';
import { compareView } from './compare';
import { packPrevSeason } from './data';

/** Kullanıcının taktiğinde sağ bek yeri ve iki kendi oyuncusu; taktik ayarları alışkanlık uyumunu belirli kılar. */
function setup(seed = 'karsilastirma-uyum'): { g: GameState; slot: number; a: Player; b: Player } {
  const g = newGame(seed);
  const club = g.clubs[g.user.clubId]!;
  const t = club.tactic;
  const slot = t.slots.findIndex((s) => s.pos === P.DR);
  expect(slot).toBeGreaterThan(0);
  // Hızlı tempo, dar oyun, yoğun pres, hücumcu zihniyet; kontra yok, pas olağan (oyun anlayışı dengeli: styleFit 0).
  Object.assign(t, { tempo: 3, width: 1, pressing: 3, mentality: 4, counter: 0, passing: 2, risk: 2, outlet: 0 });
  const ts = t.slots[slot]!;
  ts.ins = [1, 1, 1];
  ts.mv = [1, 1, 1, 1];
  const squad = squadOf(g, club).filter((p) => !t.slots.some((s, i) => i === slot && s.player === p.id));
  const [a, b] = [squad[3]!, squad[4]!];
  return { g, slot, a, b };
}

describe('futbolcu karşılaştırması (D11)', () => {
  it('yer seçeneği oradaki oyuncuyu da taşır: aynı mevkideki iki yer birbirinden ayrılır', () => {
    const { g, slot, a, b } = setup('karsilastirma-yer');
    const tactic = g.clubs[g.user.clubId]!.tactic;
    const view = compareView(g, { a: a.id, b: b.id, slot })!;
    expect(view.slots).toHaveLength(tactic.slots.length);
    view.slots.forEach((s, i) => {
      const id = tactic.slots[i]!.player;
      expect(s.player).toBe(id === null ? '' : findPlayer(g, id)!.last);
    });
    const names = view.slots.map((s) => `${s.pos}|${s.role}|${s.player}`);
    expect(new Set(names).size).toBe(names.length);
  });

  it('genel gücü düşük ama plana uyan aday: uyumu yüksek çıkar, gerekçe gerçek farkı (alışkanlıklar) gösterir', () => {
    const { g, slot, a, b } = setup();
    // Aynı mevki, B her özellikte 2 puan (iç ölçek) güçlü; A'nın alışkanlıkları plana uyar, B'ninkiler ters düşer.
    for (const p of [a, b]) {
      p.pos.fill(0);
      p.pos[P.DR] = 20;
    }
    a.attrs = a.attrs.map(() => 120);
    b.attrs = b.attrs.map(() => 122);
    a.habits = [HB.oneTouch, HB.pressesHard];
    b.habits = [HB.holdsBall, HB.switchesPlay];
    const v = compareView(g, { a: a.id, b: b.id, slot })!;
    expect(v.pos).toBe('DR');
    const [va, vb] = [v.a, v.b!];
    expect(vb.ovr).toBeGreaterThan(va.ovr);
    expect(va.fit).toBeGreaterThan(vb.fit);
    expect(v.stronger).toBe(1);
    expect(v.fitter).toBe(0);
    expect([va.fits, va.misfits, vb.fits, vb.misfits]).toEqual([2, 0, 0, 2]);
    expect(va.habitPm).toBeGreaterThan(0);
    expect(vb.habitPm).toBeLessThan(0);
    expect(v.why[0]!.key).toBe('habits');
    expect(v.why[0]!.params).toMatchObject({ fitsW: 2, misfitsL: 2 });
    // Gerekçeler uyum farkını açıklar: uyum = genel güç − mevki kaybı + alışkanlık + oyun anlayışı.
    const explained = v.why.filter((r) => r.key !== 'role').reduce((sum, r) => sum + r.pts, 0);
    expect(va.fit - vb.fit).toBe(va.ovr - vb.ovr + explained);
    // Güçlü hareketlerde plana uyan alışkanlık, zayıflarda ters düşen.
    expect(va.strong.some((m) => m.kind === 'habit' && m.why === 'fit')).toBe(true);
    expect(vb.weak.some((m) => m.kind === 'habit' && m.why === 'misfit')).toBe(true);
  });

  it('başka mevkinin güçlü oyuncusu: gerekçe mevki kaybıdır (genel güç bu mevkide düşer)', () => {
    const { g, slot, a, b } = setup();
    a.pos.fill(0);
    a.pos[P.DR] = 20;
    b.pos.fill(0);
    b.pos[P.MC] = 20;
    b.pos[P.DR] = 4;
    a.attrs = a.attrs.map(() => 120);
    b.attrs = b.attrs.map(() => 135);
    a.habits = [];
    b.habits = [];
    const v = compareView(g, { a: a.id, b: b.id, slot })!;
    expect(v.b!.ovr).toBeGreaterThan(v.a.ovr);
    expect(v.fitter).toBe(0);
    const pos = v.why.find((r) => r.key === 'position')!;
    expect(pos).toBeDefined();
    expect(pos.pts).toBe(v.b!.ovr - v.b!.slotOvr - (v.a.ovr - v.a.slotOvr));
    expect(v.why[0]!.key).toBe('position');
  });

  it('uyum farkı genel güçle aynı yöndeyse gerekçe listesi boş; adaylar aynı mevki grubu önce gelir', () => {
    const { g, slot, a, b } = setup();
    for (const p of [a, b]) {
      p.pos.fill(0);
      p.pos[P.DR] = 20;
      p.habits = [];
    }
    a.attrs = a.attrs.map(() => 140);
    b.attrs = b.attrs.map(() => 110);
    const v = compareView(g, { a: a.id, b: b.id, slot })!;
    expect(v.fitter).toBe(0);
    expect(v.stronger).toBe(0);
    expect(v.why).toEqual([]);
    const firstOther = v.candidates.findIndex((c) => !c.same);
    if (firstOther >= 0) expect(v.candidates.slice(firstOther).every((c) => !c.same)).toBe(true);
  });

  it('bilgi sisi: az tanınan başka kulüp oyuncusunda alışkanlık hesaba girmez, aralık verilir, güven düşük; maliyet talepten', () => {
    const { g, slot, a } = setup();
    const other = g.players.find((p) => p.clubId !== null && p.clubId !== g.user.clubId && p.habits.length > 0 && p.contract !== null)!;
    other.known = 10;
    const v = compareView(g, { a: a.id, b: other.id, slot })!;
    const vb = v.b!;
    expect(vb.own).toBe(false);
    expect(vb.habitsKnown).toBe(false);
    expect(vb.arch).toBeNull();
    expect([vb.fits, vb.misfits, vb.clashes, vb.habitPm]).toEqual([0, 0, 0, 0]);
    expect(vb.strong.every((m) => m.kind === 'attr') && vb.weak.every((m) => m.kind === 'attr')).toBe(true);
    expect(vb.fitHi).toBeGreaterThan(vb.fit);
    expect(vb.strong.some((m) => m.hi > m.value)).toBe(true);
    expect(vb.conf).toBe(0);
    expect(vb.confBy).toBe('scout');
    expect(vb.cost!.basis).toBe('demand');
    expect(vb.cost!.total).toBe(vb.cost!.wages + vb.cost!.fee + vb.cost!.other);
    // Kendi oyuncusu: kesin değer, yürürlükteki sözleşme.
    const va = v.a;
    expect([va.fit, va.ovr]).toEqual([va.fitHi, va.ovrHi]);
    expect(va.cost!.basis).toBe('contract');
    expect(va.cost!.fee).toBe(0);
    expect(va.cost!.wages).toBeGreaterThanOrEqual(findPlayer(g, a.id)!.contract!.wage * 52);
    expect(va.cost!.total).toBe(va.cost!.wages + va.cost!.other);
    expect(BALANCE.compare.confApps[0]).toBeLessThan(BALANCE.compare.confApps[1]);
  });

  it('geçersiz oyuncu null; ikinci aday yoksa yalnız adaylar ve ilk oyuncu', () => {
    const { g, a } = setup();
    expect(compareView(g, { a: -5 })).toBeNull();
    const v = compareView(g, { a: a.id })!;
    expect(v.b).toBeNull();
    expect(v.why).toEqual([]);
    expect(v.candidates.length).toBeGreaterThan(10);
    expect(v.slots).toHaveLength(11);
    // Sorgu durumu değiştirmez (sis aralıkları kendi adlandırılmış akışından).
    const other = g.players.find((p) => p.clubId !== null && p.clubId !== g.user.clubId)!;
    const before = hashGame(g);
    compareView(g, { a: a.id, b: other.id });
    expect(hashGame(g)).toBe(before);
  });

  it('V1b: kariyerin ilk sezonunda geçen sezon satırı kariyerin paketindeki kaynaklı lig kaydından okunur; dakika bilinmiyorsa null', () => {
    const { g, slot, a, b } = setup();
    expect(a.history.some((h) => h.season === g.season - 1)).toBe(false);
    // Özel paket yolu: kariyerin paketi kayıttadır; a paketteki bir kayda bağlanır ve o kayda sentetik bir lig satırı
    // yazılır (sayılar uydurmadır). Satır oyuncunun kaydında tutulmaz, görünüm sorgu anında paketten okur (V3).
    const pack = JSON.parse(JSON.stringify(DEFAULT_PACK)) as DataPack;
    g.pack = pack;
    const [entry, key] = [...packKeys(pack)][0]!;
    const src = pack.sources![0]!;
    entry.sl = undefined;
    entry.seasons = [{ season: g.season - 1, comp: 'lig', src: src.id, date: '2026-11-30', conf: 3, m: { apps: 31, goals: 7 } }];
    a.data = { key, facts: [], deal: null, bdEst: true, measured: [] };
    b.data = null;
    const v = compareView(g, { a: a.id, b: b.id, slot })!;
    expect(v.a.prev).toEqual({ season: g.season - 1, apps: 31, goals: 7, mins: null, source: src.name, date: '2026-11-30', conf: 3 });
    expect(v.a.minsLast).toBeNull();
    // Paket bağı olmayan (üretilmiş) oyuncunun satırı yoktur.
    expect(v.b!.prev).toBeNull();
    // Başka sezonun satırı gösterilmez; oyunda geçen sezon oynandıysa (geçmiş satırı var) paket satırı kullanılmaz.
    entry.seasons = [{ ...entry.seasons[0]!, season: g.season - 2 }];
    expect(compareView(g, { a: a.id, b: b.id, slot })!.a.prev).toBeNull();
    entry.seasons = [{ ...entry.seasons[0]!, season: g.season - 1 }];
    expect(compareView(g, { a: a.id, b: b.id, slot })!.a.prev).not.toBeNull();
    a.history.push({ season: g.season - 1, clubId: a.clubId, scope: 0, apps: 12, goals: 1, assists: 0, avg: 68, comp: -1, mins: 900, starts: 10 });
    const after = compareView(g, { a: a.id, b: b.id, slot })!.a;
    expect(after.prev).toBeNull();
    expect([after.appsLast, after.minsLast]).toEqual([12, 900]);
  });

  it('V3: yerleşik paketle başlayan kariyerde geçen sezon satırı paketten gelir, kayda yazılmaz', () => {
    const { g } = setup();
    const named = g.players.filter((p) => p.data !== null);
    const lines = named.map((p) => packPrevSeason(g, p, g.season - 1)).filter((x) => x !== null);
    expect(lines.length).toBeGreaterThan(0);
    for (const p of named) expect('prev' in p.data!).toBe(false);
    // Sonraki sezonların satırı paketten verilmez (o sezonları oyun oynar).
    expect(named.every((p) => packPrevSeason(g, p, g.season) === null)).toBe(true);
  });
});
