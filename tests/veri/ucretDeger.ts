/**
 * Ücret ve piyasa değeri denetimi (V4.1 / W1). İki ölçüm:
 *
 * 1. Lig ücret yapısı (`wageLeagues`): her lig için yürürlükteki oyuncu sözleşmelerinin yıllık karşılığı (haftalık ücret
 *    × 52 + rolün beklediği maç ücreti ve gol primi) / kulüplerin beklenen yıllık geliri; kadro içi dağılım (en yüksek
 *    ücret / medyan ücret, ilk beşin payı) ve kulüpler arası yayılım (en yüksek / en düşük kulüp ücret toplamı).
 * 2. En değerli oyuncular (`valueAudit`): havuzun en değerli `n` oyuncusu; değer, ücret, güç, yaş, mevki, kalan sözleşme,
 *    sahibi kulübün açılış talebi ve tutumu, ücret/değer oranı, değer ve güç sırası. Satırlar açık kurallarla işaretlenir
 *    (`RULES`): kural bir formül hatasını gösterebilir; tek oyuncuyu düzelterek değil, hesaplama yöntemi düzeltilerek
 *    kapatılır.
 *
 * Yalnız oyun durumunu okur, durumu değiştirmez. Oyuncu adları paketin değiştirilmiş adlarıdır.
 */

import type { GameState } from '../../src/engine';
import type { Club, Player } from '../../src/engine/model/state';
import { ageOn } from '../../src/engine/core/gameDate';
import { groupOf } from '../../src/engine/player/groups';
import { shownOverall } from '../../src/engine/player/scale';
import { sellerStance } from '../../src/engine/transfer/pricing';
import { clubIncome } from '../../src/engine/transfer/wages';
import { weeklyEquivalent } from '../../src/engine/transfer/contract';
import { marketContext, valueParts } from '../../src/engine/player/value';

const r3 = (v: number) => Math.round(v * 1000) / 1000;

function median(list: readonly number[]): number {
  if (list.length === 0) return 0;
  const s = [...list].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 === 1 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/** Sözleşmenin haftalık karşılığı (maaş + rolün beklediği maç ücreti ve gol primi; imza parası yok). */
export function weeklyLoad(p: Player): number {
  const c = p.contract;
  if (!c) return 0;
  return weeklyEquivalent(p, { wage: c.wage, years: 1, role: c.role, signing: 0, appFee: c.appFee, goalBonus: c.goalBonus, clause: 0 });
}

function ownerClub(game: GameState, p: Player): Club | null {
  const id = p.loan ? p.loan.from : p.clubId;
  return id === null || id < 0 ? null : game.clubs[id] ?? null;
}

// ---------------------------------------------------------------------------------------------
// 1. Lig ücret yapısı

export interface LeagueWage {
  key: string;
  clubs: number;
  /** Beklenen yıllık gelir toplamı ve kulüp başına (avro). */
  income: number;
  incomeTop: number;
  /** Oyuncu sözleşmelerinin yıllık karşılığı / beklenen gelir. */
  ratio: number;
  /** Kulüplerin kendi oranlarının medyanı ve [en düşük, en yüksek]. */
  clubRatioMedian: number;
  clubRatioRange: [number, number];
  /** Kadro içi: kulüp başına en yüksek / medyan ücret ve ilk beşin payının lig medyanı. */
  topToMedian: number;
  top5Share: number;
  /** Kulüpler arası: en yüksek / en düşük kulüp ücret toplamı. */
  spread: number;
  /** Ortalama yıllık oyuncu ücreti (avro). */
  meanAnnual: number;
}

export function wageLeagues(game: GameState): LeagueWage[] {
  const byClub = new Map<number, number[]>();
  for (const p of game.players) {
    if (!p.contract) continue;
    const club = ownerClub(game, p);
    if (!club) continue;
    const list = byClub.get(club.id) ?? [];
    list.push(weeklyLoad(p) * 52);
    byClub.set(club.id, list);
  }
  const out: LeagueWage[] = [];
  for (const comp of game.comps) {
    const clubs = comp.clubs.map((id) => game.clubs[id]!);
    let income = 0;
    let bill = 0;
    let n = 0;
    let incomeTop = 0;
    const ratios: number[] = [];
    const tops: number[] = [];
    const shares: number[] = [];
    const bills: number[] = [];
    for (const club of clubs) {
      const inc = clubIncome(game, club);
      const wages = (byClub.get(club.id) ?? []).sort((a, b) => b - a);
      const sum = wages.reduce((s, w) => s + w, 0);
      income += inc;
      incomeTop = Math.max(incomeTop, inc);
      bill += sum;
      n += wages.length;
      bills.push(sum);
      ratios.push(sum / Math.max(1, inc));
      if (wages.length > 0) {
        tops.push(wages[0]! / Math.max(1, median(wages)));
        shares.push(wages.slice(0, 5).reduce((s, w) => s + w, 0) / Math.max(1, sum));
      }
    }
    out.push({
      key: `${game.nations[comp.nation]!.code}-${comp.tier}`, clubs: clubs.length, income: Math.round(income), incomeTop: Math.round(incomeTop),
      ratio: r3(bill / Math.max(1, income)), clubRatioMedian: r3(median(ratios)),
      clubRatioRange: [r3(Math.min(...ratios)), r3(Math.max(...ratios))], topToMedian: r3(median(tops)), top5Share: r3(median(shares)),
      spread: r3(Math.max(...bills) / Math.max(1, Math.min(...bills))), meanAnnual: Math.round(bill / Math.max(1, n)),
    });
  }
  return out;
}

/**
 * Açıklanmış sözleşmeleri çok olan kulüpler (veri paketinde doğrulanmış kaynaktan ücret tutarı açıklanmış sözleşme
 * sayısı ≥ `min`): açıklanan ücretlerin kendi içindeki dağılımı (en yüksek / medyan, ilk beşin payı) ve kadronun
 * bütününde (açıklanan + model) aynı ölçüler. Kadro içi dağılımın kaynaklı tek ölçüsüdür.
 */
export interface DisclosedClub {
  club: string;
  league: string;
  disclosed: number;
  squad: number;
  topToMedian: number;
  top5Share: number;
  squadTopToMedian: number;
  squadTop5Share: number;
}

export function disclosedClubs(game: GameState, min = 8): DisclosedClub[] {
  const out: DisclosedClub[] = [];
  for (const club of game.clubs) {
    const all: number[] = [];
    const open: number[] = [];
    for (const id of club.squad) {
      const p = game.players[id] && game.players[id]!.id === id ? game.players[id]! : game.players.find((x) => x.id === id);
      if (!p?.contract) continue;
      all.push(p.contract.wage);
      if (p.contract.disclosed) open.push(p.contract.wage);
    }
    if (open.length < min) continue;
    const stats = (list: number[]) => {
      const s = [...list].sort((a, b) => b - a);
      const sum = s.reduce((t, w) => t + w, 0);
      return [r3(s[0]! / Math.max(1, median(s))), r3(s.slice(0, 5).reduce((t, w) => t + w, 0) / Math.max(1, sum))] as const;
    };
    const [t1, s1] = stats(open);
    const [t2, s2] = stats(all);
    out.push({ club: club.name, league: keyOf(game, club), disclosed: open.length, squad: all.length, topToMedian: t1, top5Share: s1, squadTopToMedian: t2, squadTop5Share: s2 });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// 2. En değerli oyuncular

export interface AuditRow {
  rank: number;
  id: number;
  name: string;
  club: string;
  league: string;
  age: number;
  group: number;
  ovr: number;
  ca: number;
  value: number;
  /** Haftalık ücret (maaş) ve beklenen primlerle yıllık karşılık. */
  wage: number;
  annual: number;
  yearsLeft: number;
  asking: number;
  /** Açılış talebinin gerekçeleri (çarpan anahtarları) ve satmama nedeni. */
  stance: string;
  refuse: string;
  wageToValue: number;
  valueRank: number;
  strengthRank: number;
  /** Kulüpteki güç sırası ve ücret sırası (0 = en yüksek) ile kulüp kadrosunun boyu. */
  clubStrengthRank: number;
  clubWageRank: number;
  squad: number;
  /** Yıllık karşılığın kulübün beklenen gelirine oranı. */
  incomeShare: number;
  /** Aynı güçteki (±2 iç puan) ve yakın yaştaki (±2) oyuncuların değer medyanına oran. */
  peerRatio: number;
  /** Değer parçaları (1000·ln): gelişim, form, dakika, sözleşme, sakatlık, seviye, milli, piyasa. */
  parts: number[];
  flags: string[];
}

/**
 * İşaret kuralları (sınırlar burada, açık):
 * - `starLowWage`: havuzun en güçlü 20 oyuncusundan biri kulübünün ücret sıralamasında alt çeyrekte.
 * - `wageIncome`: tek oyuncunun yıllık karşılığı kulübün beklenen gelirinin %12'sini aşıyor.
 * - `peerValue`: değer, aynı güçte ve yakın yaştaki emsallerin medyanının 2,5 katından fazla ya da 1/2,5'inden az
 *   (emsal en az 8 oyuncu).
 * - `askBelowValue`: satmayan ya da kilit (ilk 4) yıldızın açılış talebi piyasa değerinin altında.
 * - `oldAsYoung`: 33 yaş ve üstü oyuncunun değeri, aynı güçteki 23–26 yaşındakilerin medyanının %60'ından fazla
 *   (emsal en az 5).
 * - `positionPremium`: kaleci ya da savunmacının değeri, aynı güç ve yaştaki orta saha/hücum emsallerinin medyanını
 *   %10'dan fazla aşıyor (modelin mevki çarpanları kaleci 0,7, stoper/bek 0,93, orta saha ve önü ≥ 1).
 * - `wageValue`: yıllık karşılık değerin %60'ından fazla ya da (değer ≥ 5 M) %3'ünden az.
 * - `wageValueAge`: `wageValue` ile aynı, ama üst sınır yaşa bağlı (`wageValueAge` tablosu). Varsayım: değer kalan
 *   satılabilir kariyeri, ücret bu sezonun emeğini ölçer; 28 yaş üstünde değer yaşla hızlı düşerken ücret kısa
 *   sözleşmelerle yavaş iner. 30+ yaşta sözleşme süresi 1–2 yıl, kalan değer çoğu kez 1–2 yıllık ücrete denktir; bu
 *   yüzden üst sınır 28–29 yaşta 0,8, 30–31'de 1,0, 32+ yaşta 1,5 alınır. Ölçüt kaynaklı değildir, açık bir varsayımdır;
 *   eski `wageValue` kuralı değişmeden yanında raporlanır.
 * - `rankGap`: 24 yaş ve üstünde değer sırası güç sırasından 5 kat ve 300 sıradan fazla iyi.
 */
export const RULES = ['starLowWage', 'wageIncome', 'peerValue', 'askBelowValue', 'oldAsYoung', 'positionPremium', 'wageValue', 'wageValueAge', 'rankGap'] as const;
export type Rule = (typeof RULES)[number];

export const LIMITS = {
  starTop: 20,
  wageIncome: 0.12,
  peerMax: 2.5,
  peerMin: 8,
  oldAge: 33,
  oldShare: 0.6,
  oldPeers: 5,
  positionTol: 1.1,
  wageValueMax: 0.6,
  wageValueMin: 0.03,
  /** Yaşa bağlı üst sınır: [en az yaş, sınır] (artan yaş sırası). */
  wageValueAge: [
    [0, 0.6],
    [28, 0.8],
    [30, 1.0],
    [32, 1.5],
  ] as readonly (readonly [number, number])[],
  rankGapFactor: 5,
  rankGapMin: 300,
} as const;

/** Yaşa bağlı ücret/değer üst sınırı (`LIMITS.wageValueAge`). */
export function wageValueCap(age: number): number {
  let cap = LIMITS.wageValueMax as number;
  for (const [from, v] of LIMITS.wageValueAge) if (age >= from) cap = v;
  return cap;
}

interface Pooled {
  p: Player;
  age: number;
  group: number;
  club: Club | null;
}

export interface ValueAudit {
  season: number;
  players: number;
  rows: AuditRow[];
  counts: Record<Rule, number>;
  /** İlk 100 ve ilk 1000 oyuncunun medyanları (değer, haftalık ücret, açılış talebi). */
  medians: { top: number; value: number; wage: number; asking: number }[];
}

function keyOf(game: GameState, club: Club | null): string {
  if (!club) return '-';
  const comp = game.comps[club.comp];
  const nation = game.nations[club.nation]!.code;
  return comp && comp.nation === club.nation && comp.clubs.includes(club.id) ? `${nation}-${comp.tier}` : `${nation}-x`;
}

export function valueAudit(game: GameState, n = 100, tops: readonly number[] = [100, 1000]): ValueAudit {
  const today = game.today;
  const pool: Pooled[] = [];
  for (const p of game.players) {
    if (p.clubId === null && !p.loan) continue;
    pool.push({ p, age: ageOn(p.birth, today), group: groupOf(p), club: ownerClub(game, p) });
  }
  const byValue = [...pool].sort((a, b) => b.p.value - a.p.value || a.p.id - b.p.id);
  const byCa = [...pool].sort((a, b) => b.p.ca - a.p.ca || a.p.id - b.p.id);
  const valueRank = new Map<number, number>();
  const caRank = new Map<number, number>();
  byValue.forEach((x, i) => valueRank.set(x.p.id, i + 1));
  byCa.forEach((x, i) => caRank.set(x.p.id, i + 1));
  // Emsal dizini: iç güç puanına göre kova.
  const byCaBucket = new Map<number, Pooled[]>();
  for (const x of pool) {
    const list = byCaBucket.get(x.p.ca) ?? [];
    list.push(x);
    byCaBucket.set(x.p.ca, list);
  }
  const peers = (x: Pooled, ageFrom: number, ageTo: number, groups?: readonly number[]) => {
    const out: number[] = [];
    for (let ca = x.p.ca - 2; ca <= x.p.ca + 2; ca++) {
      for (const y of byCaBucket.get(ca) ?? []) {
        if (y.p.id === x.p.id || y.age < ageFrom || y.age > ageTo) continue;
        if (groups && !groups.includes(y.group)) continue;
        out.push(y.p.value);
      }
    }
    return out;
  };
  const squads = new Map<number, Player[]>();
  for (const x of pool) {
    if (!x.club) continue;
    const list = squads.get(x.club.id) ?? [];
    list.push(x.p);
    squads.set(x.club.id, list);
  }
  const counts = Object.fromEntries(RULES.map((r) => [r, 0])) as Record<Rule, number>;
  const ctx = marketContext(game);
  const rows: AuditRow[] = [];
  for (let i = 0; i < Math.min(n, byValue.length); i++) {
    const x = byValue[i]!;
    const p = x.p;
    const squad = x.club ? squads.get(x.club.id) ?? [] : [];
    const stance = sellerStance(game, p, null);
    const annual = weeklyLoad(p) * 52;
    const income = x.club ? clubIncome(game, x.club) : 0;
    let clubStrengthRank = 0;
    let clubWageRank = 0;
    for (const q of squad) {
      if (q.id === p.id) continue;
      if (q.ca > p.ca) clubStrengthRank++;
      if (weeklyLoad(q) > weeklyLoad(p)) clubWageRank++;
    }
    const peerList = peers(x, x.age - 2, x.age + 2);
    const peerMed = median(peerList);
    const flags: string[] = [];
    const sRank = caRank.get(p.id)!;
    const vRank = valueRank.get(p.id)!;
    if (sRank <= LIMITS.starTop && squad.length >= 8 && clubWageRank >= Math.floor(squad.length * 0.75)) flags.push('starLowWage');
    if (income > 0 && annual > LIMITS.wageIncome * income) flags.push('wageIncome');
    if (peerList.length >= LIMITS.peerMin && (p.value > LIMITS.peerMax * peerMed || p.value * LIMITS.peerMax < peerMed)) flags.push('peerValue');
    const clubRank = clubStrengthRank;
    if (stance && (stance.refuse !== null || clubRank < 4) && stance.opening < p.value) flags.push('askBelowValue');
    if (x.age >= LIMITS.oldAge) {
      const young = peers(x, 23, 26);
      if (young.length >= LIMITS.oldPeers && p.value > LIMITS.oldShare * median(young)) flags.push('oldAsYoung');
    }
    if (x.group <= 2) {
      const att = peers(x, x.age - 2, x.age + 2, [3, 4, 5]);
      if (att.length >= LIMITS.oldPeers && p.value > LIMITS.positionTol * median(att)) flags.push('positionPremium');
    }
    const wv = annual / Math.max(1, p.value);
    if (wv > LIMITS.wageValueMax || (p.value >= 5_000_000 && wv < LIMITS.wageValueMin)) flags.push('wageValue');
    if (wv > wageValueCap(x.age) || (p.value >= 5_000_000 && wv < LIMITS.wageValueMin)) flags.push('wageValueAge');
    if (x.age >= 24 && sRank > LIMITS.rankGapFactor * vRank && sRank - vRank > LIMITS.rankGapMin) flags.push('rankGap');
    for (const f of flags) counts[f as Rule]++;
    rows.push({
      rank: i + 1, id: p.id, name: `${p.first} ${p.last}`.trim(), club: x.club?.name ?? '-', league: keyOf(game, x.club), age: x.age,
      group: x.group, ovr: shownOverall(p.ca), ca: p.ca, value: p.value, wage: p.contract?.wage ?? 0, annual: Math.round(annual),
      yearsLeft: p.contract ? r3((p.contract.end - today) / 365.25) : 0, asking: stance?.opening ?? 0,
      stance: stance ? stance.parts.map((part) => `${part.key}×${part.factor}`).join(' ') : '', refuse: stance?.refuse ?? '',
      wageToValue: r3(wv), valueRank: vRank, strengthRank: sRank, clubStrengthRank, clubWageRank, squad: squad.length,
      incomeShare: r3(annual / Math.max(1, income)), peerRatio: r3(p.value / Math.max(1, peerMed)),
      parts: valueParts(p, today, ctx).parts, flags,
    });
  }
  const medians = tops.map((top) => {
    const slice = byValue.slice(0, top);
    return {
      top,
      value: median(slice.map((x) => x.p.value)),
      wage: median(slice.map((x) => x.p.contract?.wage ?? 0)),
      asking: median(slice.map((x) => sellerStance(game, x.p, null)?.opening ?? 0)),
    };
  });
  return { season: game.season, players: pool.length, rows, counts, medians };
}

// ---------------------------------------------------------------------------------------------
// Rapor

const M = (v: number) => (v >= 1e6 ? `${(v / 1e6).toFixed(1)} M` : v >= 1e3 ? `${Math.round(v / 1e3)} B` : `${v}`);
const pct = (v: number) => `%${(v * 100).toFixed(1)}`;
const GROUPS = ['K', 'STP', 'BEK', 'OS', 'KNT', 'FV'];

export function leagueTable(rows: readonly LeagueWage[]): string {
  const head = '| Lig | Kulüp | Gelir toplamı | En büyük gelir | Ücret/gelir | Kulüp oranı medyan [min–maks] | En yüksek/medyan ücret | İlk 5 payı | Kulüpler arası (maks/min) | Ort. yıllık ücret |\n|---|---|---|---|---|---|---|---|---|---|';
  const body = rows.map((r) => `| ${r.key} | ${r.clubs} | ${M(r.income)} | ${M(r.incomeTop)} | ${pct(r.ratio)} | ${pct(r.clubRatioMedian)} [${pct(r.clubRatioRange[0])}–${pct(r.clubRatioRange[1])}] | ${r.topToMedian.toFixed(2)} | ${pct(r.top5Share)} | ${r.spread.toFixed(1)} | ${M(r.meanAnnual)} |`);
  return [head, ...body].join('\n');
}

export function auditTable(audit: ValueAudit): string {
  const head = '| # | Oyuncu | Kulüp | Lig | Yaş | Mevki | Genel | Değer | Haftalık | Yıllık | Kalan yıl | Açılış talebi | Tutum | Ücret/değer | Değer sırası | Güç sırası | İşaret |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|';
  const body = audit.rows.map((r) => `| ${r.rank} | ${r.name} | ${r.club} | ${r.league} | ${r.age} | ${GROUPS[r.group]} | ${r.ovr} | ${M(r.value)} | ${M(r.wage)} | ${M(r.annual)} | ${r.yearsLeft.toFixed(1)} | ${M(r.asking)} | ${r.refuse ? `satmaz:${r.refuse} ` : ''}${r.stance} | ${pct(r.wageToValue)} | ${r.valueRank} | ${r.strengthRank} | ${r.flags.join(', ')} |`);
  return [head, ...body].join('\n');
}

export function countsLine(audit: ValueAudit): string {
  return RULES.map((r) => `${r} ${audit.counts[r]}`).join(' · ');
}

export function mediansTable(list: readonly { label: string; audit: ValueAudit }[]): string {
  const head = '| Ölçüm | Sezon | İlk N | Değer medyanı | Haftalık ücret medyanı | Açılış talebi medyanı |\n|---|---|---|---|---|---|';
  const body = list.flatMap(({ label, audit }) => audit.medians.map((m) => `| ${label} | ${audit.season} | ${m.top} | ${M(m.value)} | ${M(m.wage)} | ${M(m.asking)} |`));
  return [head, ...body].join('\n');
}


