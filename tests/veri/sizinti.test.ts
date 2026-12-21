/**
 * V4 A2.4 — saklı özellikler, gerçek potansiyel ve gizli sınırlar hiçbir ekrandan, haberden ya da fiyattan sızmaz.
 *
 * Yöntem (nokta denetimi değil, sistematik tarama):
 * 1. Oynanmış bir kariyer kurulur (gözlemci görevleri, giden teklif, maçlar, basın toplantıları; birkaç hafta). Üç anda
 *    durum alınır: basın toplantısı beklerken, maç oynanırken (canlı maç) ve haftalar sonunda.
 * 2. Worker'ın açtığı bütün görünüm sorguları (`QUERY_TYPES`, tek tek argümanlarıyla) kullanıcının bakışından çağrılır.
 * 3. Aynı durumun kopyasında yalnız kullanıcının tam tanımadığı "sonda" oyuncuların saklı değerleri değiştirilir
 *    (başka kulübün oyuncusu, serbest oyuncu, başka kulübün U19 genci; bilgi < 40). Saklı değer bir görünüme giriyorsa
 *    o görünümün JSON'u değişir: tarama farkın yolunu raporlar. Sızan sahte bir görünüm testin içinde yakalanır
 *    (tarayıcının gerçekten sızıntı bulabildiğinin kanıtı).
 * 4. Gizli sınırlar (satıcının kabul sınırı, YZ kulübünün karşı teklif sınırı, oyuncunun görüşme açılışı) adlandırılmış
 *    RNG akışlarından çekilir; bu akışlar tuzlanınca hiçbir görünüm değişmemelidir. Rakip hocanın sıradaki maç için
 *    kurduğu düzen (kulübün taktik talimatları) değiştirilince de görünümler aynı kalmalıdır.
 * 5. Gelen kutusu ve haberler gerçek `tr.json`/`en.json` şablonlarıyla metne çevrilir ve metinler de karşılaştırılır.
 *
 * Bilerek görünen kanallar (tasarım): bilgi sisi altında aralık olarak gösterilen "sakatlığa yatkınlık" (54. özellik) ve
 * gerçek değerin çevresinde kulübün tahmini olan potansiyel yıldızları. Bunlar farkta görünür ama yalnız bu alanlarda
 * görünmelidir; aralık sonda oyuncuda hiçbir zaman tek değere inmez. Kişiliğe bağlı ücret talebi bir bulgudur (aşağıda).
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createInstance, type TFunction } from 'i18next';
import { describe, expect, it, vi } from 'vitest';
import type * as RngModule from '../../src/engine/core/rng';

/** Gizli sınır akışlarını tuzlayan anahtar: kapalıyken RNG birebir aynıdır (kariyer kurulumu etkilenmez). */
const salt = vi.hoisted(() => ({ on: false }));
vi.mock('../../src/engine/core/rng', async (importOriginal) => {
  const real = await importOriginal<typeof RngModule>();
  const SECRET = new Set(['offer', 'counter', 'talks']);
  return {
    ...real,
    deriveRng: (seed: string, ...keys: (string | number)[]) =>
      salt.on && typeof keys[0] === 'string' && SECRET.has(keys[0]) ? real.deriveRng(seed, ...keys, 'tuz') : real.deriveRng(seed, ...keys),
  };
});

import en from '../../src/app/i18n/en.json';
import tr from '../../src/app/i18n/tr.json';
import { inboxParams } from '../../src/app/i18n/inbox';
import {
  advance, answerPress, createGame, finishUserMatch, makeOffer, QUERY_TYPES, runQuery, startScouting, startUserMatch, stepUserMatch,
  type CatalogView, type GameState, type QueryType,
} from '../../src/engine';
import { BALANCE } from '../../src/engine/balance';
import { deriveRng } from '../../src/engine/core/rng';
import { paSpread } from '../../src/engine/transfer/insight';
import { H, HIDDEN_KEYS } from '../../src/engine/model/attrs';
import type { Player } from '../../src/engine/model/state';
import { acknowledgeSeasonEnd } from '../../src/engine/sim/userMatch';
import { knownOf } from '../../src/engine/views/fog';
import { playerView } from '../../src/engine/views/squad';
import { findPlayer } from '../../src/engine/world/lookup';

const M = 1_000_000;

// ---------------------------------------------------------------------------------------------
// Kariyer ve anlar

interface Moment {
  name: string;
  state: GameState;
}

const clone = (g: GameState): GameState => structuredClone(g);

/** Oyuncu ya da U19 genci (U19 gençleri kulübün `u19` listesindedir, oyuncu listesinde değil). */
function locate(g: GameState, id: number): Player {
  const found = findPlayer(g, id) ?? g.clubs.flatMap((c) => c.u19).find((p) => p.id === id);
  if (!found) throw new Error(`oyuncu yok: ${id}`);
  return found;
}

function career(): Moment[] {
  const g = createGame({ seed: 'sizinti', managerName: 'Sızıntı', clubId: 0 });
  const user = g.user.clubId;
  const others = g.players.filter((p) => p.clubId !== null && p.clubId !== user).sort((a, b) => b.ca - a.ca || a.id - b.id);
  // Gözlemci: iki oyuncu (bilgileri artar, sonda dışında kalırlar ya da aradaki düzeyde kalırlar).
  for (const p of [others[30]!, others[60]!]) {
    try {
      startScouting(g, 0, p.id);
    } catch {
      /* gözlemci yoksa atla */
    }
  }
  // Giden teklif: orta değerli bir oyuncuya (masa, teklifler, gelen kutusu).
  const target = others.find((p) => p.value > 2 * M && p.value < 6 * M);
  if (target) {
    try {
      makeOffer(g, target.id, { terms: { fee: Math.round(target.value * 0.8) } });
    } catch {
      /* dönem ya da bütçe uygun değilse atla */
    }
  }
  const out: Moment[] = [];
  for (let guard = 0; guard < 200 && g.season === 2026 && out.length < 3; guard++) {
    if (g.press !== null && g.live === null) {
      if (!out.some((m) => m.name === 'basın')) out.push({ name: 'basın', state: clone(g) });
      answerPress(g, g.press.topics.map(() => 1));
      continue;
    }
    const r = advance(g, { maxDays: 7 });
    if (r.stop === 'match') {
      if (!out.some((m) => m.name === 'canlı maç') && g.today - g.meta.startDay > 30) {
        startUserMatch(g);
        stepUserMatch(g, 30 * 60);
        out.push({ name: 'canlı maç', state: clone(g) });
      }
      finishUserMatch(g);
    } else if (r.stop === 'seasonEnd') acknowledgeSeasonEnd(g);
    if (g.today - g.meta.startDay >= 63 && !out.some((m) => m.name === 'dokuzuncu hafta')) out.push({ name: 'dokuzuncu hafta', state: clone(g) });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Sondalar ve yamalar

/** Kullanıcının tam tanımadığı oyuncular (bilgi < 40: kişilik ve alışkanlık eşiklerinin altında). */
function probes(g: GameState): Player[] {
  const low = (p: Player) => knownOf(g, p) < Math.min(BALANCE.personality.knownToSee, BALANCE.habit.knownToSee, BALANCE.scouting.exact);
  const user = g.user.clubId;
  const club = g.players.filter((p) => p.clubId !== null && p.clubId !== user && low(p));
  const free = g.players.filter((p) => p.clubId === null && low(p));
  const youth = g.clubs.filter((c) => c.id !== user).flatMap((c) => c.u19).filter(low);
  // Haberde, gelen kutusunda ya da tekliflerde adı geçenler önce; sonra değerine göre dağılmış bir örnek.
  const named = new Set<number>();
  for (const item of [...g.inbox, ...g.news]) if (item.ref?.t === 'player') named.add(item.ref.id);
  for (const o of g.transfers.offers) named.add(o.player);
  const pick = (list: Player[], n: number) => {
    const first = list.filter((p) => named.has(p.id));
    const rest = list.filter((p) => !named.has(p.id)).sort((a, b) => b.value - a.value || a.id - b.id);
    const step = Math.max(1, Math.floor(rest.length / n));
    return [...first, ...rest.filter((_, i) => i % step === 0)].slice(0, n);
  };
  return [...pick(club, 40), ...pick(free, 12), ...pick(youth, 12)];
}

/** Saklı değeri başka bir değere çevirir (1..20 içinde, en az 7 uzağa). */
const flip = (v: number): number => (v <= 10 ? v + 9 : v - 9);

type Patch = (g: GameState, ids: number[]) => void;

const each = (g: GameState, ids: number[], fn: (p: Player) => void) => {
  for (const id of ids) fn(locate(g, id));
};

const PATCHES: Record<string, Patch> = {
  /** Sakatlığa yatkınlık dışındaki on üç saklı özellik (kişilik dahil). */
  saklı: (g, ids) => each(g, ids, (p) => {
    p.hidden = p.hidden.map((v, i) => (i === H.injuryProne ? v : flip(v)));
  }),
  /** Sakatlığa yatkınlık (ekranda sisli aralık olarak görünür). */
  sakatlık: (g, ids) => each(g, ids, (p) => {
    p.hidden[H.injuryProne] = flip(p.hidden[H.injuryProne]!);
  }),
  /** Gerçek potansiyel (bugünkü yeteneğin altına inmez). */
  potansiyel: (g, ids) => each(g, ids, (p) => {
    p.pa = p.pa - p.ca >= 30 ? p.ca + 2 : Math.min(200, p.pa + 30);
  }),
};

// ---------------------------------------------------------------------------------------------
// Bütün görünüm sorguları

interface Call {
  type: QueryType;
  args: object;
}

/** Sorgular ve argümanları: argüman alanlar dünyadaki kulüp, oyuncu, yarışma, kupa ve ülkelerden doldurulur. */
function calls(g: GameState, ids: number[]): Call[] {
  const out: Call[] = [];
  const user = g.user.clubId;
  const clubs = [...new Set([user, ...ids.map((id) => locate(g, id).clubId).filter((c): c is number => c !== null)])].sort((a, b) => a - b);
  const own = g.players.filter((p) => p.clubId === user).sort((a, b) => a.id - b.id);
  const terms = { wage: 20_000, years: 3, role: 2, signing: 0, appFee: 0, goalBonus: 0, clause: 0 };
  for (const type of QUERY_TYPES) {
    switch (type) {
      case 'debug':
        break; // Durum özeti (hash) bütün durumu kapsar; ayrı denetlenir.
      case 'squad':
      case 'club':
        for (const id of clubs) out.push({ type, args: type === 'squad' ? { clubId: id } : { id } });
        break;
      case 'fixtures':
        out.push({ type, args: {} });
        for (const id of clubs) out.push({ type, args: { clubId: id } });
        break;
      case 'player':
      case 'wageInfo':
        for (const id of [...ids, own[0]!.id]) out.push({ type, args: { id } });
        break;
      case 'compare':
        for (const id of ids) out.push({ type, args: { a: own[0]!.id, b: id } }, { type, args: { a: id, slot: 5 } });
        break;
      case 'desk':
        for (const id of ids) {
          out.push({ type, args: { player: id, terms: { fee: 3 * M, later: 0, months: 0, sellOn: 0, bonus: 0, share: 0, option: 0 } } });
          for (const o of g.transfers.offers.filter((x) => x.player === id && x.from === user)) out.push({ type, args: { player: id, terms: o.terms, offer: o.id } });
        }
        break;
      case 'contractCost':
        for (const id of ids) out.push({ type, args: { player: id, terms } });
        for (const o of g.transfers.offers.filter((x) => x.from === user)) out.push({ type, args: { player: o.player, offer: o.id, terms } });
        break;
      case 'search':
        for (const args of [
          { limit: 2000 }, { limit: 2000, sort: 'pot' }, { limit: 2000, sort: 'value' }, { limit: 2000, sort: 'age' }, { limit: 2000, scope: 'free' },
          { limit: 2000, affordable: true }, { limit: 2000, maxAge: 21, sort: 'pot' }, { limit: 2000, scope: 'listed' }, { limit: 2000, scope: 'shortlist' },
          { limit: 30 }, { limit: 30, sort: 'pot' },
        ]) out.push({ type, args });
        break;
      case 'planPreview':
        for (let plan = 0; plan < 6; plan++) out.push({ type, args: { plan } });
        break;
      case 'table':
      case 'stats':
        out.push({ type, args: {} });
        for (const c of g.comps) out.push({ type, args: { comp: c.id } });
        break;
      case 'cup':
        out.push({ type, args: {} });
        for (const c of g.cups) out.push({ type, args: { id: c.id } });
        break;
      case 'intl':
        out.push({ type, args: {} });
        for (const n of g.nations) out.push({ type, args: { nation: n.id } });
        break;
      case 'seasonSummary':
        out.push({ type, args: {} }, { type, args: { season: g.season } });
        break;
      default:
        out.push({ type, args: {} });
    }
  }
  return out;
}

/** Sorgunun JSON çıktısı; hata da bir çıktıdır (iki dünyada aynı olmalı). */
function run(g: GameState, call: Call): string {
  try {
    return JSON.stringify(runQuery(g, call.type, call.args as never)) ?? 'undefined';
  } catch (error) {
    return `hata:${error instanceof Error ? error.message : String(error)}`;
  }
}

/** İki JSON değerinin farklı olduğu yollar; dizi indeksleri `[]` olarak birleştirilir. */
function diffPaths(a: unknown, b: unknown, path: string, out: Set<string>): void {
  if (JSON.stringify(a) === JSON.stringify(b)) return;
  if (a !== null && b !== null && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b)) {
    if (Array.isArray(a) && Array.isArray(b)) {
      if (a.length !== b.length) out.add(`${path}.length`);
      for (let i = 0; i < Math.min(a.length, b.length); i++) diffPaths(a[i], b[i], `${path}[]`, out);
      return;
    }
    const ka = Object.keys(a as object);
    const kb = Object.keys(b as object);
    for (const k of new Set([...ka, ...kb])) diffPaths((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], `${path}.${k}`, out);
    return;
  }
  out.add(path);
}

interface Scan {
  calls: number;
  /** Farklı çıkan sorgu yolları (`tür.yol`) → kaç çağrıda. */
  diffs: Map<string, number>;
  /** Çıktısı farklı olan çağrılar. */
  changed: Call[];
}

function scan(a: GameState, b: GameState, list: Call[], view: (g: GameState, c: Call) => string = run): Scan {
  const diffs = new Map<string, number>();
  const changed: Call[] = [];
  for (const call of list) {
    const ja = view(a, call);
    const jb = view(b, call);
    if (ja === jb) continue;
    changed.push(call);
    const paths = new Set<string>();
    if (ja.startsWith('hata:') || jb.startsWith('hata:')) paths.add(`${call.type}:hata`);
    else diffPaths(JSON.parse(ja), JSON.parse(jb), call.type, paths);
    for (const p of paths) diffs.set(p, (diffs.get(p) ?? 0) + 1);
  }
  return { calls: list.length, diffs, changed };
}

/** Değişen her çağrının farklı yolları; `allowed` dışında kalanlar "yol (çağrı sayısı)" olarak, yol sırasıyla. */
function unexpectedPaths(a: GameState, b: GameState, s: Scan, allowed: (path: string, call: Call) => boolean): string[] {
  const out = new Map<string, number>();
  for (const call of s.changed) {
    const ja = run(a, call);
    const jb = run(b, call);
    const paths = new Set<string>();
    if (ja.startsWith('hata:') || jb.startsWith('hata:')) paths.add(`${call.type}:hata`);
    else diffPaths(JSON.parse(ja), JSON.parse(jb), call.type, paths);
    for (const path of paths) if (!allowed(path, call)) out.set(path, (out.get(path) ?? 0) + 1);
  }
  return [...out].sort((x, y) => (x[0] < y[0] ? -1 : 1)).map(([path, n]) => `${path} (${n})`);
}

// ---------------------------------------------------------------------------------------------
// Metinler

async function translators(): Promise<Record<'tr' | 'en', TFunction>> {
  const out = {} as Record<'tr' | 'en', TFunction>;
  for (const lng of ['tr', 'en'] as const) {
    const i18n = createInstance();
    await i18n.init({ resources: { tr: { translation: tr }, en: { translation: en } }, lng, fallbackLng: 'tr', interpolation: { escapeValue: false } });
    out[lng] = i18n.t.bind(i18n);
  }
  return out;
}

/** Gelen kutusu ve haber akışı, arayüzün kullandığı şablon ve parametre çevirisiyle (`InboxList`, `NewsList`). */
function texts(g: GameState, t: TFunction): string[] {
  const catalog = runQuery(g, 'catalog', {}) as CatalogView;
  const out: string[] = [];
  for (const item of runQuery(g, 'inbox', {})) {
    const params = inboxParams(t, item, catalog);
    out.push(t(`${item.key}.title`, params), t(`${item.key}.body`, params));
  }
  for (const item of runQuery(g, 'news', {})) out.push(t(item.key, inboxParams(t, item, catalog)));
  return out;
}

// ---------------------------------------------------------------------------------------------
// Beklenen farklar (tasarım kanalları ve raporlanan bulgular)

/**
 * Potansiyel değişince yalnız kulübün potansiyel tahmininden gelen alanlar değişebilir: liste satırının ve futbolcu
 * ekranının yıldız aralığı (`pot`, `potHi`), altyapı satırının yıldızı ve bu tahmine göre sıralanan listelerin sırası.
 * Değer, istenen bedel, ücret talebi ve diğer bütün alanlar potansiyeli okumaz.
 */
function potentialChannel(path: string, call: Call): boolean {
  if (/\.(pot|potHi)$/.test(path)) return true;
  // Tahmini potansiyele göre sıralanan arama: satır sırası değişir (her alan yer değiştirir).
  return call.type === 'search' && (call.args as { sort?: string }).sort === 'pot';
}

/** Sakatlığa yatkınlık: futbolcu ekranında 54. özellik sisli aralık; karşılaştırma ekranı aynı sisli tahmini okur. */
function injuryChannel(path: string, call: Call): boolean {
  return (call.type === 'player' && /^player\.(attrs|attrsHi)\[\]$/.test(path)) || (call.type === 'compare' && /\.(attrs|lo|hi|mid|shown\w*)\[\]$/.test(path));
}

/**
 * BULGU R1b-K1 (düzeltildi, V4.1 T1): görüşme öncesi gösterilen ücret talebi artık saklı kişiliği okumayan görünür bir
 * tahmindir (`demandEstimate` / `openingAskEstimate`, transfer/contract.ts); oyuncunun gerçek tabanı yalnız görüşmede
 * ortaya çıkar. Oyuncu ekranı, ücret bilgisi, transfer masası, karşılaştırma ve "bütçeme uyanlar" süzgeci aynı tahmini
 * ve aynı maliyet hesabını (`userAcquisition`, transfer/acquisition.ts) kullanır; bu yolların hiçbiri istisna değildir.
 */

// ---------------------------------------------------------------------------------------------

describe('saklı değer sızıntısı: bütün görünümler, bütün sorgular (V4 A2.4)', async () => {
  const moments = career();
  const t = await translators();

  it('kariyer üç anı içerir: basın bekliyor, canlı maç, dokuzuncu hafta', () => {
    expect(moments.map((m) => m.name).sort()).toEqual(['basın', 'canlı maç', 'dokuzuncu hafta'].sort());
    const last = moments.find((m) => m.name === 'dokuzuncu hafta')!.state;
    expect(last.inbox.length).toBeGreaterThan(5);
    expect(last.news.length).toBeGreaterThan(0);
    expect(last.transfers.offers.length).toBeGreaterThan(0);
  });

  it('tarayıcı sızıntı bulabilir: gizli değeri okuyan sahte görünüm ve gerçek potansiyele göre sıralayan sahte liste yakalanır', () => {
    const base = moments[0]!.state;
    const ids = probes(base).filter((p) => base.players.includes(p)).map((p) => p.id);
    const patched = clone(base);
    PATCHES.saklı!(patched, ids);
    // Doğrudan sızıntı: oyuncu ekranına "istikrarlı / değişken" notu ekleyen görünüm.
    const leaky = (g: GameState, c: Call) => {
      const id = (c.args as { id: number }).id;
      const p = locate(g, id);
      return JSON.stringify({ ...playerView(g, id), note: p.hidden[H.consistency]! >= 11 ? 'istikrarlı' : 'değişken' });
    };
    const direct = scan(base, patched, ids.map((id) => ({ type: 'player', args: { id } })), leaky);
    expect(direct.diffs.get('player.note')).toBeGreaterThan(0);
    // Türetilmiş sızıntı: sonda oyuncularını gerçek potansiyele göre sıralayan liste (iki sondanın potansiyeli yer değiştirir).
    const p2 = clone(base);
    const [x, y] = ids.map((id) => locate(p2, id)).sort((a, b) => b.pa - a.pa || a.id - b.id).filter((_, i, all) => i === 0 || i === all.length - 1);
    [x!.pa, y!.pa] = [y!.pa, x!.pa];
    const ordered = (g: GameState) => JSON.stringify(ids.map((id) => locate(g, id)).sort((a, b) => b.pa - a.pa || a.id - b.id).map((p) => p.id));
    expect(scan(base, p2, [{ type: 'search', args: {} }], (g) => ordered(g)).changed).toHaveLength(1);
  });

  for (const moment of moments) {
    describe(`an: ${moment.name}`, () => {
      const base = moment.state;
      const probeList = probes(base);
      const ids = probeList.map((p) => p.id);
      const list = calls(base, ids);

      it('sonda kümesi yeterli: başka kulüpten, serbest ve U19; hepsi az tanınıyor', () => {
        const user = base.user.clubId;
        expect(probeList.filter((p) => p.clubId !== null && p.clubId !== user && base.players.includes(p)).length).toBeGreaterThanOrEqual(30);
        expect(probeList.filter((p) => p.clubId === null).length).toBeGreaterThanOrEqual(5);
        expect(probeList.filter((p) => !base.players.includes(p)).length).toBeGreaterThanOrEqual(5);
        for (const p of probeList) expect(knownOf(base, p)).toBeLessThan(BALANCE.personality.knownToSee);
        // Bütün görünüm sorguları çağrılır (durum özeti hariç).
        expect(new Set(list.map((c) => c.type)).size).toBe(QUERY_TYPES.length - 1);
      });

      it('saklı özellikler (kişilik dahil) değişince hiçbir görünüm yolu değişmez', () => {
        const b = clone(base);
        PATCHES.saklı!(b, ids);
        const s = scan(base, b, list);
        const unexpected = unexpectedPaths(base, b, s, () => false);
        expect(unexpected, unexpected.join('\n')).toEqual([]);
        const tb = texts(b, t.tr);
        expect(tb).toEqual(texts(base, t.tr));
        expect(texts(b, t.en)).toEqual(texts(base, t.en));
      });

      it('sakatlığa yatkınlık yalnız sisli özellik aralığında görünür; sonda oyuncusunda aralık hiç tek değere inmez', () => {
        const b = clone(base);
        PATCHES.sakatlık!(b, ids);
        const s = scan(base, b, list);
        const unexpected = unexpectedPaths(base, b, s, injuryChannel);
        expect(unexpected, unexpected.join('\n')).toEqual([]);
        for (const p of probeList.filter((x) => base.players.includes(x))) {
          const id = p.id;
          const view = playerView(base, id);
          const i = view.attrs.length - 1;
          expect(view.attrsHi[i]! - view.attrs[i]!, `oyuncu ${id}`).toBeGreaterThan(0);
        }
      });

      it('gerçek potansiyel yalnız kulübün potansiyel tahmini alanlarında etki eder; değer, bedel ve ücret değişmez', () => {
        const b = clone(base);
        PATCHES.potansiyel!(b, ids);
        const s = scan(base, b, list);
        const unexpected = unexpectedPaths(base, b, s, potentialChannel);
        expect(unexpected, unexpected.join('\n')).toEqual([]);
        for (const p of probeList.filter((x) => base.players.includes(x))) {
          const id = p.id;
          const [va, vb] = [playerView(base, id), playerView(b, id)];
          expect(vb.value).toBe(va.value);
          // V4.1: değer açıklaması da yalnız görünen bilgiden doğar.
          expect(vb.valueWhy).toEqual(va.valueWhy);
          expect(vb.market?.asking ?? null).toBe(va.market?.asking ?? null);
          expect(vb.market?.wageDemand ?? null).toBe(va.market?.wageDemand ?? null);
        }
        expect(texts(b, t.tr)).toEqual(texts(base, t.tr));
      });

      it('gizli sınırlar (kabul sınırı, karşı teklif sınırı, görüşme açılışı) tuzlanınca hiçbir görünüm değişmez', () => {
        const before = list.map((c) => run(base, c));
        const draw = () => deriveRng(base.meta.seed, 'offer', base.transfers.nextOfferId, 0).float();
        const plain = draw();
        salt.on = true;
        try {
          // Tuz gerçekten gizli sınırın çekilişini değiştirir.
          expect(draw()).not.toBe(plain);
          const after = list.map((c) => run(base, c));
          const changed = list.filter((_, i) => before[i] !== after[i]).map((c) => JSON.stringify(c));
          expect(changed).toEqual([]);
        } finally {
          salt.on = false;
        }
      });

      it.runIf(moment.name !== 'canlı maç')('rakip hocanın sıradaki maç için kurduğu düzen (talimatlar, plan) görünümlere girmez', () => {
        const user = base.user.clubId;
        const next = base.fixtures.find((f) => !f.played && (f.home === user || f.away === user));
        expect(next).toBeDefined();
        const rival = next!.home === user ? next!.away : next!.home;
        const b = clone(base);
        const tactic = b.clubs[rival]!.tactic;
        tactic.mentality = tactic.mentality >= 3 ? 1 : 5;
        tactic.tempo = 4 - tactic.tempo;
        tactic.pressing = 4 - tactic.pressing;
        tactic.width = 4 - tactic.width;
        tactic.defLine = 4 - tactic.defLine;
        tactic.passing = 4 - tactic.passing;
        tactic.focus = (tactic.focus + 1) % 3;
        tactic.counter = 1 - tactic.counter;
        tactic.offsideTrap = 1 - tactic.offsideTrap;
        const s = scan(base, b, list);
        expect([...s.diffs.keys()]).toEqual([]);
      });

      it('çıktılarda saklı alan adı yok (anahtar taraması)', () => {
        const banned = new Set<string>(['hidden', 'pa', 'reserve', 'reservation', 'walkAway', ...HIDDEN_KEYS.filter((k) => k !== 'media')]);
        const hits = new Set<string>();
        const walk = (v: unknown, path: string) => {
          if (v === null || typeof v !== 'object') return;
          if (Array.isArray(v)) return v.forEach((x) => walk(x, `${path}[]`));
          for (const [k, x] of Object.entries(v)) {
            if (banned.has(k)) hits.add(`${path}.${k}`);
            walk(x, `${path}.${k}`);
          }
        };
        for (const call of list) {
          const json = run(base, call);
          if (!json.startsWith('hata:')) walk(JSON.parse(json), call.type);
        }
        expect([...hits]).toEqual([]);
      });
    });
  }

  it.runIf(process.env.SIZINTI_OLCUM)('ölçüm: sorgu ve sonda sayıları, kişiliğin ücret talebine etkisi, potansiyelin tahmine etkisi', () => {
    const base = moments.find((m) => m.name === 'dokuzuncu hafta')!.state;
    const probeList = probes(base);
    const ids = probeList.map((p) => p.id);
    const list = calls(base, ids);
    const seniors = probeList.filter((p) => base.players.includes(p));
    const demand = (g: GameState, id: number) => playerView(g, id).market?.wageDemand ?? 0;
    const ratio = (trait: number) => seniors.map((p) => {
      const lo = clone(base);
      const hi = clone(base);
      locate(lo, p.id).hidden[trait] = 1;
      locate(hi, p.id).hidden[trait] = 20;
      return demand(hi, p.id) / Math.max(1, demand(lo, p.id));
    }).sort((a, b) => a - b);
    const stats = (xs: number[]) => ({ min: xs[0], median: xs[xs.length >> 1], max: xs[xs.length - 1] });
    const flipped = clone(base);
    PATCHES.saklı!(flipped, ids);
    const change = seniors.map((p) => Math.abs(demand(flipped, p.id) / Math.max(1, demand(base, p.id)) - 1)).sort((a, b) => a - b);
    const potPatched = clone(base);
    PATCHES.potansiyel!(potPatched, ids);
    const potMoved = seniors.filter((p) => {
      const [a, b] = [playerView(base, p.id), playerView(potPatched, p.id)];
      return a.pot !== b.pot || a.potHi !== b.potHi;
    }).length;
    const exactPot = seniors.filter((p) => playerView(base, p.id).pot === playerView(base, p.id).potHi).length;
    const seen = (id: number) => list.some((c) => run(base, c).includes(`"id":${id},`));
    writeFileSync(process.env.SIZINTI_OLCUM!, `${JSON.stringify({
      moments: moments.map((m) => m.name),
      queryTypes: new Set(list.map((c) => c.type)).size,
      calls: list.length,
      probes: { total: probeList.length, club: probeList.filter((p) => p.clubId !== null && base.players.includes(p)).length, free: probeList.filter((p) => p.clubId === null).length, youth: probeList.filter((p) => !base.players.includes(p)).length },
      youthVisible: probeList.filter((p) => !base.players.includes(p) && seen(p.id)).length,
      wageDemandRatio20vs1: { moneyFocus: stats(ratio(H.moneyFocus)), loyalty: stats(ratio(H.loyalty)), ambition: stats(ratio(H.ambition)) },
      wageDemandChangeAllFlipped: stats(change),
      potentialPatch: { seniors: seniors.length, starRangeMoved: potMoved, exactStarRange: exactPot },
    }, null, 1)}\n`);
  });

  it('olay anahtarları: gelen kutusu ve haber yazan bütün çağrılar sabit anahtarlı; parametreleri saklı değer okumaz', () => {
    const files = (dir: string): string[] =>
      readdirSync(new URL(dir, import.meta.url), { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? files(`${dir}${e.name}/`) : e.name.endsWith('.ts') && !e.name.endsWith('.test.ts') ? [`${dir}${e.name}`] : []);
    const call = /\b(addInboxItem|addNews)\(\s*\w+\s*,\s*/g;
    const keys = new Set<string>();
    let sites = 0;
    const leaks: string[] = [];
    for (const file of files('../../src/engine/')) {
      const src = readFileSync(new URL(file, import.meta.url), 'utf8');
      for (const m of src.matchAll(call)) {
        sites++;
        const rest = src.slice(m.index! + m[0].length);
        for (const k of rest.slice(0, 200).match(/'(inbox|news)\.[\w.]+'/g) ?? []) keys.add(k.slice(1, -1));
        // Çağrının argümanları (kapanan paranteze kadar): saklı değer, gerçek potansiyel ya da gizli sınır okunmaz.
        let depth = 1;
        let i = 0;
        for (; i < rest.length && depth > 0; i++) depth += rest[i] === '(' ? 1 : rest[i] === ')' ? -1 : 0;
        if (/\.hidden\[|\btrait\(|\.pa\b|estimatePa\(|reserveOf\(|reservationFor\(/.test(rest.slice(0, i))) leaks.push(`${file}: ${rest.slice(0, 80)}`);
      }
    }
    expect(leaks).toEqual([]);
    expect(sites).toBeGreaterThan(90);
    expect(keys.size).toBeGreaterThan(90);
    // Her anahtarın iki dilde metni var (gelen kutusunda başlık + gövde, haberde tek satır).
    const has = (root: unknown, key: string) => key.split('.').reduce<unknown>((n, k) => (n && typeof n === 'object' ? (n as Record<string, unknown>)[k] : undefined), root) !== undefined;
    const missing = [...keys].filter((k) => !has(tr, k) || !has(en, k));
    expect(missing).toEqual([]);
  });

  it('durum özeti sorgusu yalnız özet ve sayılar taşır; kendi oyuncusu ve kendi U19 genci için de potansiyel tahmini tek değere inmez', () => {
    const g = moments[moments.length - 1]!.state;
    expect(Object.keys(runQuery(g, 'debug', {})).sort()).toEqual(['engineVersion', 'players', 'queuedEvents', 'schemaVersion', 'stateHash']);
    const club = g.clubs[g.user.clubId]!;
    const own = [...g.players.filter((p) => p.clubId === club.id), ...club.u19];
    expect(own.length).toBeGreaterThan(30);
    for (const p of own) expect(paSpread(g, club, p), `oyuncu ${p.id}`).toBeGreaterThan(0);
  });

  it('görünüm modülleri gizli sınırı hesaplayan fonksiyonları ve sınır akışlarını içe aktarmaz', () => {
    const dir = new URL('../../src/engine/views/', import.meta.url);
    const offenders: string[] = [];
    for (const name of readdirSync(dir)) {
      if (!name.endsWith('.ts') || name.endsWith('.test.ts')) continue;
      const src = readFileSync(new URL(name, dir), 'utf8');
      // Yorum satırları sayılmaz (açıklamada fonksiyonun adı geçebilir); yalnız içe aktarma ve çağrı.
      const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      if (/\breserveOf\b|deriveRng\([^)]*'(offer|counter|talks)'/.test(code)) offenders.push(name);
    }
    expect(offenders).toEqual([]);
  });
});
