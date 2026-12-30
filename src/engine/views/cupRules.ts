/**
 * Kupanın o sezon oyunda uygulanan kuralları ve her başlığın kaynak durumu (V4 / D9). Lig kurallarının karşılığı
 * (`views/comp.ts` → `CompRulesView`): kullanıcı her kuralın değerini ve kaynaktan doğrulanıp doğrulanmadığını görür.
 *
 * Kaynak (V4.1 / D9.1): kupa kurallarının künyesi `comp/ruleBook.ts` içindedir (nötr kaynak kimliği, okunma günü,
 * sezon, oyundaki uygulamanın gerçeğiyle aynı mı yoksa bilerek basitleştirilmiş mi). Künyesi olmayan başlık "tahmin"
 * (oyun varsayımı) görünür; kaynak uydurulmaz.
 */

import { BALANCE } from '../balance';
import { accessCup, CUP, fixtureIsActive, hasEuroPool, isContinental, nationRanking, playsExtraTime } from '../comp/cup';
import { contIndex, hasPlayoffRound, isEuropean, regionOf } from '../comp/regions';
import { contListRule, RULE_GUESS, RULE_UNKNOWN, ruleFact, ruleSource, type RuleFact, type RuleFamily } from '../comp/ruleBook';
import type { Cup, GameState } from '../model/state';

/**
 * Kaynağı izlenen kupa kural başlıkları: biçim (lig aşaması / gruplar / eleme, tur sayısı), katılım, lig aşaması
 * tablosunda eşitlik, turun belirlenmesi (toplam skor, uzatma, penaltılar, deplasman golü), değişiklik ve kulübe,
 * kıta listesi, kart cezası, ödüller.
 */
export const CUP_RULE_KEYS = ['format', 'access', 'tie', 'decider', 'subs', 'list', 'bans', 'prize'] as const;
export type CupRuleKey = (typeof CUP_RULE_KEYS)[number];

export interface CupRuleRow {
  key: CupRuleKey;
  /** Kuralın çeşidi (metni arayüz seçer): başlığa göre aşağıdaki `cupRulesView` açıklamasına bakın. */
  variant: string;
  /** Kuralın oyundaki sayısal değerleri (metne arayüz yerleştirir). */
  values: Record<string, number>;
  /** Doğrulama durumu: 0 kaynaklı, 1 tahmin (oyun varsayımı), 2 kaynağa ulaşılamadı. */
  status: number;
  /** Kaynaklı başlıkta nötr kaynak kimliği, okunma günü (YYYY-AA-GG) ve kuralın sezonu; tahminde boş / 0. */
  source: string;
  read: string;
  season: number;
  /** Oyundaki uygulama gerçek kuralla: 0 aynı, 1 bilerek basitleştirildi, 2 bilinmiyor (tahmin). */
  game: number;
}

/**
 * Kıta kupalarının oyundaki kapsamı (V4 / D9): hangi ülkeler katılım sırasında, hangileri erişim listesinin istediğinden
 * az kulüple temsil ediliyor ve hangi turlar gerçekten oynanıyor. Kapsam dürüstçe raporlanır; eksik ülke uydurulmaz.
 */
export interface EuropeCoverage {
  /** Oyunda yüklü, kıta kupası katılım sırasına giren ülke sayısı. */
  nations: number;
  /** Bu sezon kıta kupalarında en az bir kulübü bulunan ülke sayısı. */
  present: number;
  /** Gerçek erişim listesinde olup oyunda hiç bulunmayan ülke sayısı (`CONT_ASSOCIATIONS` − `nations`, en az 0). */
  absent: number;
  /**
   * Oynanan turlar, kupa sırasıyla: play-off (ön eleme) eşleşmesi, lig aşaması takımı, eleme turu sayısı; play-off'tan
   * önceki ön turların tur başına eşleşmesi (V4.1 / D9.2); kurası çekilmiş maçlardan kaçının kadrolu maç motoru yerine
   * hızlı benzetimle oynandığı (iki kulüp de etkin olmayan ülkeden) ve toplam.
   */
  cups: { kind: number; qualTies: number; teams: number; rounds: number; pre: number[]; quick: number; drawn: number }[];
  /**
   * Erişim listesinin ülke sırasına göre istediğinden az kulüple temsil edilen ülkeler: ülke, sıra (1'den), istenen
   * yer ve katılan kulüp sayısı (yetersiz kulüp ya da 36 takıma sığdırma yüzünden). Sıraya göre dizilidir.
   */
  short: { nation: number; name: string; rank: number; want: number; got: number }[];
}

/**
 * Gerçek kıta kupası erişim listesine ülke sırasıyla giren federasyon sayısı (2026/27 düzeni). Bir kural değil,
 * kapsam karşılaştırması için sabit bilgidir: oyunda bundan az ülke varsa aradaki fark "temsil edilmeyen" sayılır.
 */
export const CONT_ASSOCIATIONS = 55;

/** Kıta kupalarının kapsam raporu; dünyada kıta kupası yoksa null. */
export function europeCoverage(state: GameState): EuropeCoverage | null {
  const cups = state.cups.filter(isEuropean).sort((a, b) => a.kind - b.kind);
  if (cups.length === 0) return null;
  const C = BALANCE.cup;
  const table: readonly string[] = hasEuroPool(state) ? C.accessFull : C.access;
  const entrants = new Set<number>();
  for (const cup of cups) {
    for (const id of cup.clubs) entrants.add(id);
    for (const id of cup.groups[0]?.clubs ?? []) entrants.add(id);
    for (const round of [...(cup.pre ?? []), ...(cup.qual ? [cup.qual] : [])]) {
      for (const tie of round.ties) {
        entrants.add(tie.home);
        entrants.add(tie.away);
      }
    }
  }
  const got = new Map<number, number>();
  for (const id of entrants) {
    const nation = state.clubs[id]?.nation;
    if (nation !== undefined) got.set(nation, (got.get(nation) ?? 0) + 1);
  }
  const ranking = nationRanking(state);
  const short: EuropeCoverage['short'] = [];
  ranking.forEach((nation, rank) => {
    const row = table[Math.min(rank, table.length - 1)]!;
    let want = 0;
    for (const ch of row) {
      const cup = accessCup(ch);
      if (cup >= 0 && cup < cups.length) want++;
    }
    const have = got.get(nation) ?? 0;
    if (have < want) short.push({ nation, name: state.nations[nation]!.name, rank: rank + 1, want, got: have });
  });
  return {
    nations: ranking.length,
    present: got.size,
    absent: Math.max(0, CONT_ASSOCIATIONS - ranking.length),
    cups: cups.map((cup) => {
      let teams = cup.groups[0]?.clubs.length ?? 0;
      if (teams === 0) for (const f of state.fixtures) if (f.cup === cup.id && f.round === 1) teams += 2;
      let quick = 0;
      let drawn = 0;
      for (const f of state.fixtures) {
        if (f.cup !== cup.id || f.home < 0 || f.away < 0) continue;
        drawn++;
        if (!fixtureIsActive(state, f)) quick++;
      }
      const qualTies = cup.qual ? cup.qual.fixtures.length / cup.qual.legs : 0;
      return { kind: cup.kind, qualTies, teams, rounds: cup.rounds.length, pre: (cup.pre ?? []).map((r) => r.size), quick, drawn };
    }),
    short,
  };
}

export interface CupRulesView {
  rows: CupRuleRow[];
  /** Kıta kupasında kupaların oyundaki kapsamı (ülkeler, oynanan turlar); ulusal kupada null. */
  coverage: EuropeCoverage | null;
  /** Kupanın ana kaynağı (biçim başlığının nötr kaynak kimliği) ve okunma günü; künye yoksa boş. */
  source: string;
  date: string;
}

/** Ekran başlığının künye tablosundaki karşılığı (`comp/ruleBook.ts`); karşılığı olmayan başlık tahmindir. */
const FAMILY_OF: Partial<Record<CupRuleKey, RuleFamily>> = { format: 'format', access: 'access', tie: 'tie', list: 'list', bans: 'cards' };

/** Kupanın künye tablosundaki kodu: Avrupa kupalarında `contA`/`contB`/`contC`, ulusal kupada `cup:<ülke kodu>`; Avrupa dışı kıta kupasında yoktur. */
function ruleTarget(state: GameState, cup: Cup): string {
  if (isEuropean(cup)) return ['contA', 'contB', 'contC'][cup.kind - CUP.contA]!;
  if (cup.kind === CUP.national && cup.nation >= 0) return `cup:${state.nations[cup.nation]!.code}`;
  return '';
}

/** Başlığın künyesi; künye yoksa null. */
function ruleOf(state: GameState, cup: Cup, key: CupRuleKey): RuleFact | null {
  const family = FAMILY_OF[key];
  const target = ruleTarget(state, cup);
  return family && target ? ruleFact(target, family) : null;
}

/**
 * Kupanın kuralları, uygulanan değerleriyle. Çeşitler:
 * - `format`: `phase` (tek tablolu lig aşaması: takım, maç, doğrudan çıkan, play-off oynayan, elenen), `table` (play-off'suz lig aşaması), `groups`
 *   (dörderli gruplar), `knockout` (eleme; `legs` 2 ise finale kadar çift maç), `single` (tek maç);
 * - `access`: `ranking` (ülke sıralaması + lig sırası; `qual` ön eleme eşleşmesi), `region<tür>` (Avrupa dışı kupa: `n0`… ülke başına yer, `comp/regions.ts` sırasıyla);
 * - `tie`: `goalDiff` (averaj → atılan gol → galibiyet);
 * - `decider`: `extra` (toplam skor eşitse uzatma, sonra penaltılar), `pens` (doğrudan penaltılar) ya da `final` (uzatma yalnız finalde); `legs` 2
 *   ise toplam skora bakılır; deplasman golü kuralı hiçbir kupada yoktur;
 * - `subs`: `plain` (değişiklik, kulübe; `extra` uzatmadaki ek hak);
 * - `list`: `squad` (en çok oyuncu, listesiz oynayan gençlerin en erken doğum yılı), `region` (Avrupa dışı kupa: aynı değerler);
 * - `bans`: `wipe` (belirli turdan sonra tek sarılar silinir; `wipeTies` eşleşmeli tur) ya da `keep`;
 * - `prize`: `money` (ön eleme, katılım, galibiyet, beraberlik, tur, şampiyonluk) ya da `region<tür>` (katılım, galibiyet, `r0`… eleme turuna çıkma, şampiyonluk).
 */
export function cupRulesView(state: GameState, cup: Cup): CupRulesView {
  const C = BALANCE.cup;
  const cont = isContinental(cup);
  const k = contIndex(cup.kind);
  const region = regionOf(cup);
  const rows: CupRuleRow[] = [];
  const add = (key: CupRuleKey, variant: string, values: Record<string, number>): void => {
    const f = ruleOf(state, cup, key);
    const src = f ? ruleSource(f.src) : null;
    rows.push({
      key, variant, values, status: f ? f.status : RULE_GUESS, source: src?.id ?? '', read: src?.read ?? '', season: src ? f!.season : 0,
      game: f ? f.game : RULE_UNKNOWN,
    });
  };
  const twoLegged = cup.rounds.some((r) => r.legs === 2) || (cup.qual?.legs ?? 1) === 2;
  const legs = twoLegged ? 2 : 1;
  const first = cup.rounds[0];
  const playoff = hasPlayoffRound(cup) && first ? (first.fixtures.length / first.legs) * 2 : 0;
  const teams = cup.groups[0]?.clubs.length ?? 0;
  if (cup.direct > 0) {
    // Lig aşaması kurası çekilmediyse takım sayısı yer tutucu maçlardan okunur.
    let slots = teams;
    if (slots === 0) for (const f of state.fixtures) if (f.cup === cup.id && f.round === 1) slots += 2;
    add('format', region ? 'table' : 'phase', {
      teams: slots, matches: cup.groupRounds, direct: cup.direct, playoff, out: Math.max(0, slots - cup.direct - playoff), rounds: cup.rounds.length, legs,
    });
  } else if (cup.groups.length > 0) add('format', 'groups', { groups: cup.groups.length, matches: cup.groupRounds, rounds: cup.rounds.length, legs });
  else {
    // Play-off'un kulüpleri lig bitince belli olur ama sayısı baştan bellidir: bay geçilmez, her tur kulüp sayısını yarıya indirir.
    const clubs = cup.kind === CUP.playoff && cup.clubs.length === 0 ? cup.rounds.reduce((n) => n * 2, 1) : cup.clubs.length;
    if (cup.rounds.length <= 1 && clubs <= 2) add('format', 'single', { clubs });
    else add('format', 'knockout', { clubs, rounds: cup.rounds.length, legs });
  }
  if (region) add('access', `region${region.kind}`, Object.fromEntries(region.slots.map(([, count], i) => [`n${i}`, count])));
  else if (cont) {
    const qual = cup.qual ? cup.qual.fixtures.length / cup.qual.legs : 0;
    const pre = cup.pre ?? [];
    if (pre.length > 0) add('access', 'rankingPre', { qual, clubs: cup.clubs.length, pre: pre.length, preTies: pre.reduce((n, r) => n + r.size, 0) });
    else add('access', 'ranking', { qual, clubs: cup.clubs.length });
  }
  if (cup.groupRounds > 0) add('tie', 'goalDiff', {});
  // Uzatma: finalde ve ilk eleme turunda ayrı ayrı bakılır (Güney Amerika kupasında yalnız finalde oynanır).
  const late = playsExtraTime(cup, cup.groupRounds + cup.rounds.length);
  const early = playsExtraTime(cup, cup.groupRounds + 1);
  add('decider', !late ? 'pens' : early ? 'extra' : 'final', { legs });
  // Ulusal kupada ev sahibinin liginin kuralı geçer (ligden lige değişebilir): burada kupanın ülkesinin birinci ligi.
  const league = cup.nation >= 0 ? state.comps.find((c) => c.nation === cup.nation && c.tier === 1) : undefined;
  add('subs', 'plain', {
    subs: cont ? C.contSubs : (league?.rules.subs ?? 5), bench: cont ? C.contBench : (league?.rules.bench ?? 9),
    extra: late ? C.extraSubs : 0,
  });
  if (cont) add('list', region ? 'region' : 'squad', { max: contListRule(cup).max, year: state.season - C.listYouthAge });
  // Ön elemesi olmayan kupada (Avrupa dışı üç kupa) "ön eleme bitince silinir" yazılmaz.
  const wipeQual = cup.cards.wipeAfterQual && !region;
  add('bans', cup.cards.wipeAfterTies > 0 || wipeQual ? 'wipe' : 'keep', {
    yellow: cup.yellowLimit, second: cup.cards.redBan[0] ?? 1, direct: cup.cards.redBan[1] ?? 2, wipeTies: cup.cards.wipeAfterTies,
    wipeQual: wipeQual ? 1 : 0, carry: cup.cards.carryRed ? 1 : 0,
  });
  if (region) {
    const reach = C.moneyReach[k - 3]!;
    add('prize', `region${region.kind}`, {
      entry: C.moneyEntry[k]!, win: C.moneyWin[k]!, winner: C.moneyWinner[k]!, ...Object.fromEntries(reach.map((amount, i) => [`r${i}`, amount])),
    });
  } else if (cont) {
    add('prize', 'money', {
      qual: C.moneyQual[k]!, entry: C.moneyEntry[k]!, win: C.moneyWin[k]!, draw: C.moneyDraw[k]!, round: C.moneyRound[k]!, winner: C.moneyWinner[k]!,
    });
  }
  const main = rows.find((r) => r.key === 'format' && r.source !== '');
  return { rows, coverage: isEuropean(cup) ? europeCoverage(state) : null, source: main?.source ?? '', date: main?.read ?? '' };
}
