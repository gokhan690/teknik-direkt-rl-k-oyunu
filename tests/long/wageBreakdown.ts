/**
 * Maaş / gelir ayrıştırması (V4 B5): uzun koşunun her sezon sonunda ülke, lig kademesi, gelir çeyreği ve hafif havuz
 * için ücret ve gelir kalemlerini ayrı ölçer. Amaç V3'te ikinci on yılda görülen %41–42 maaş/gelir düşüşünün nedenini
 * ayırmak: ücret artışı, gelir artışı, kadro yaşlanması, yeni oyuncu ücretleri ve tek seferlik gelirler.
 *
 * Yalnız kararlı durum alanlarını okur (kulüp defteri, sözleşme, doğum günü, katılma günü, transfer geçmişi): aynı
 * dosya V3 ağacında da çalışır.
 *
 * Kalemler (her grup için):
 * - `income`: düzenli gelir (bilet + yayın + sponsor + ödül; kıta kupası ödülü dahil — mevcut oranın paydası);
 *   `euro` bunun kıta kupası kısmı; `oneOff` satış + diğer gelir (oranın paydasına girmez).
 * - `ledgerWages`: defterdeki ücret gideri (oyuncu + teknik ekip + maç ücreti ve gol primi); `ratio` = ledgerWages /
 *   income; `ratioCore` kıta kupası geliri düşülmüş paydayla.
 * - `bill`: sezon sonunda yürürlükteki oyuncu sözleşmelerinin yıllık karşılığı (haftalık ücret × 52, sözleşme
 *   sahibinde). Kökene göre: `inherited` (sezondan önce imzalanmış), `renewed` (bu sezon aynı kulüpte yenilenen),
 *   `signed` (bu sezon gelen), `youth` (bu sezon altyapıdan); kariyerin ilk günündeki sözleşmeler devreden sayılır;
 *   `fromStart` kariyerin ilk gününden kalan sözleşmeler,
 *   `disclosed` veri paketinde açıklanmış sözleşmeler.
 * - `leavers`: önceki sezon sonundaki grup ücretinden bu sezona sözleşmesiyle geçemeyen kısım (ayrılan, emekli olan,
 *   sözleşmesi biten, grubu değişen). Böylece Δbill = renewed + signed + youth − leavers + (inherited − önceki sezon
 *   devreden payın değişimi, kademeli ücret).
 * - Yaş: `age30` ve `u23` ücret payı, sözleşmeli oyuncuların yaş ortalaması; güç: sözleşmeli oyuncuların CA
 *   ortalaması ve kulüp başına en iyi 3 oyuncunun CA ortalaması.
 * - `wageGrowth`, `incomeGrowth`, `billGrowth`: aynı anahtarlı grubun önceki sezona göre değişimi (ilk sezonda null).
 */

import type { GameState } from '../../src/engine';
import type { Player } from '../../src/engine/model/state';
import { fromYmd } from '../../src/engine/core/gameDate';

const AGE_DAYS = 365.2425;
const r3 = (v: number) => Math.round(v * 1000) / 1000;

export interface WageGroup {
  key: string;
  clubs: number;
  income: number;
  euro: number;
  oneOff: number;
  ledgerWages: number;
  ratio: number;
  ratioCore: number;
  bill: number;
  inherited: number;
  renewed: number;
  signed: number;
  youth: number;
  fromStart: number;
  disclosed: number;
  leavers: number | null;
  signedN: number;
  renewedN: number;
  players: number;
  ageMean: number;
  age30: number;
  u23: number;
  caMean: number;
  caTop3: number;
  wageGrowth: number | null;
  incomeGrowth: number | null;
  billGrowth: number | null;
}

/** Önceki sezonun grup toplamları ve sözleşme sahipliği (devreden ücretin hangi gruptan geldiğini bulmak için). */
export interface WageMemo {
  groups: Map<string, { bill: number; income: number; ledgerWages: number }>;
  /** Oyuncu → önceki sezon sonunda sözleşmesinin bulunduğu grupların anahtarları. */
  keysOf: Map<number, string[]>;
}

interface ClubInfo {
  id: number;
  keys: string[];
  income: number;
  euro: number;
  oneOff: number;
  ledgerWages: number;
}

interface PlayerInfo {
  p: Player;
  wage: number;
  origin: 'inherited' | 'renewed' | 'signed' | 'youth';
  age: number;
}

function clubInfos(game: GameState): ClubInfo[] {
  const rows = game.clubs.map((club) => {
    const l = club.fin.ledger;
    const light = game.world.light.includes(club.nation);
    const code = game.nations[club.nation]!.code;
    const tier = game.comps[club.comp]?.tier ?? 0;
    return {
      id: club.id, light, keys: light ? ['light'] : ['league', code, `tier${tier}`, `${code}-${tier}`],
      income: l[0]! + l[1]! + l[2]! + l[3]!, euro: club.fin.euro, oneOff: l[4]! + l[5]!, ledgerWages: l[6]!,
    };
  });
  // Gelir çeyreği: lig kulüpleri düzenli gelire göre (mevcut ölçümle aynı sıralama).
  const league = rows.filter((r) => !r.light).sort((a, b) => b.income - a.income);
  const q = Math.ceil(league.length / 4);
  league.forEach((r, i) => r.keys.push(`q${Math.floor(i / q) + 1}`));
  return rows;
}

/** Sezon sonu ayrıştırması. `memo`: önceki sezonun çıktısı (ilk sezonda yok). */
export function wageBreakdown(game: GameState, memo: WageMemo | null): { groups: WageGroup[]; memo: WageMemo } {
  const clubs = clubInfos(game);
  const byId = new Map(clubs.map((c) => [c.id, c]));
  const seasonStart = fromYmd(game.season, 7, 1);
  const youthIds = new Set(game.transfers.history.filter((t) => t.kind === 'youth').map((t) => t.player));
  const players = new Map<string, PlayerInfo[]>();
  const keysOf = new Map<number, string[]>();
  for (const p of game.players) {
    const c = p.contract;
    if (!c) continue;
    const owner = p.loan ? p.loan.from : p.clubId;
    const info = owner !== null ? byId.get(owner) : undefined;
    if (!info) continue;
    const origin: PlayerInfo['origin'] =
      c.start < seasonStart || c.start === game.meta.startDay ? 'inherited' : youthIds.has(p.id) ? 'youth' : p.joined >= seasonStart ? 'signed' : 'renewed';
    const row: PlayerInfo = { p, wage: c.wage * 52, origin, age: (game.today - p.birth) / AGE_DAYS };
    keysOf.set(p.id, info.keys);
    for (const key of info.keys) {
      const list = players.get(key) ?? [];
      list.push(row);
      players.set(key, list);
    }
  }
  const keys: string[] = [];
  for (const c of clubs) for (const k of c.keys) if (!keys.includes(k)) keys.push(k);
  const order = (k: string) => (k === 'league' ? 0 : k === 'light' ? 1 : k.startsWith('tier') ? 2 : k.startsWith('q') ? 3 : k.includes('-') ? 5 : 4);
  keys.sort((a, b) => order(a) - order(b) || (a < b ? -1 : a > b ? 1 : 0));
  // Önceki sezon bu grupta olup bu sezona sözleşmesiyle devreden (inherited) ücret, önceki grubun anahtarına göre.
  const carried = new Map<string, number>();
  if (memo) {
    for (const list of [players.get('league') ?? [], players.get('light') ?? []]) {
      for (const row of list) {
        if (row.origin !== 'inherited') continue;
        for (const k of memo.keysOf.get(row.p.id) ?? []) carried.set(k, (carried.get(k) ?? 0) + row.wage);
      }
    }
  }
  const groups: WageGroup[] = [];
  const next = new Map<string, { bill: number; income: number; ledgerWages: number }>();
  for (const key of keys) {
    const cs = clubs.filter((c) => c.keys.includes(key));
    const list = players.get(key) ?? [];
    const sum = (f: (r: PlayerInfo) => number) => list.reduce((s, r) => s + f(r), 0);
    const income = cs.reduce((s, c) => s + c.income, 0);
    const euro = cs.reduce((s, c) => s + c.euro, 0);
    const ledgerWages = cs.reduce((s, c) => s + c.ledgerWages, 0);
    const bill = sum((r) => r.wage);
    const tops = cs.map((c) => {
      const cas = list.filter((r) => (r.p.loan ? r.p.loan.from : r.p.clubId) === c.id).map((r) => r.p.ca).sort((a, b) => b - a).slice(0, 3);
      return cas.length === 0 ? 0 : cas.reduce((s, v) => s + v, 0) / cas.length;
    });
    const prev = memo?.groups.get(key);
    groups.push({
      key, clubs: cs.length, income, euro, oneOff: cs.reduce((s, c) => s + c.oneOff, 0), ledgerWages,
      ratio: r3(ledgerWages / Math.max(1, income)), ratioCore: r3(ledgerWages / Math.max(1, income - euro)), bill,
      inherited: sum((r) => (r.origin === 'inherited' ? r.wage : 0)), renewed: sum((r) => (r.origin === 'renewed' ? r.wage : 0)),
      signed: sum((r) => (r.origin === 'signed' ? r.wage : 0)), youth: sum((r) => (r.origin === 'youth' ? r.wage : 0)),
      fromStart: sum((r) => (r.p.contract!.start === game.meta.startDay ? r.wage : 0)),
      disclosed: sum((r) => (r.p.contract!.disclosed ? r.wage : 0)),
      leavers: prev ? prev.bill - (carried.get(key) ?? 0) : null,
      signedN: list.filter((r) => r.origin === 'signed').length, renewedN: list.filter((r) => r.origin === 'renewed').length,
      players: list.length, ageMean: r3(list.length === 0 ? 0 : sum((r) => r.age) / list.length),
      age30: r3(sum((r) => (r.age >= 30 ? r.wage : 0)) / Math.max(1, bill)), u23: r3(sum((r) => (r.age < 23 ? r.wage : 0)) / Math.max(1, bill)),
      caMean: r3(list.length === 0 ? 0 : sum((r) => r.p.ca) / list.length), caTop3: r3(tops.length === 0 ? 0 : tops.reduce((s, v) => s + v, 0) / tops.length),
      wageGrowth: prev ? r3(ledgerWages / Math.max(1, prev.ledgerWages) - 1) : null,
      incomeGrowth: prev ? r3(income / Math.max(1, prev.income) - 1) : null,
      billGrowth: prev ? r3(bill / Math.max(1, prev.bill) - 1) : null,
    });
    next.set(key, { bill, income, ledgerWages });
  }
  return { groups, memo: { groups: next, keysOf } };
}
