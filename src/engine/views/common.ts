/** Görünüm modellerinin (DTO) ortak parçaları. Arayüz oyun durumunu değil yalnızca bu düz verileri görür. */

import { ageOn, toYmd, weekdayOf, type Day, type Weekday, type Ymd } from '../core/gameDate';
import { H } from '../model/attrs';
import type { Club, GameState, Player } from '../model/state';
import { bestPosition, naturalPositions, otherPositions, ratingAt } from '../player/rating';
import { ovrToCa, shownOverall } from '../player/scale';
import { activeBan } from '../player/stats';
import { estimatePa } from '../transfer/insight';
import { fogFor, knownOf } from './fog';

export interface DateView extends Ymd {
  dayNumber: Day;
  weekday: Weekday;
}

export function dateView(day: Day): DateView {
  return { ...toYmd(day), dayNumber: day, weekday: weekdayOf(day) };
}

export interface ClubRef {
  id: number;
  name: string;
  short: string;
  code: string;
  colors: [string, string];
}

export function clubRef(club: Club): ClubRef {
  return { id: club.id, name: club.name, short: club.short, code: club.code, colors: [...club.colors] };
}

export function clubRefById(state: GameState, id: number | null): ClubRef | null {
  const club = id === null ? undefined : state.clubs[id];
  return club ? clubRef(club) : null;
}

/** İç ölçek (10..200) → görünen özellik (1..20). */
export function toAttr(value: number): number {
  return Math.max(1, Math.min(20, Math.round(value / 10)));
}

/** Ekrandaki 54 özellik (1..20): 53 özellik + gizli sakatlığa yatkınlık (`DISPLAY_INJURY`, yüksek değer kötü). */
export function shownAttrs(p: Player): number[] {
  const out = p.attrs.map(toAttr);
  out.push(p.hidden[H.injuryProne]!);
  return out;
}

/**
 * Mevki puanı (10..200) → görünen genel güç (1..99). Paket puanıyla aynı ölçektir (`player/scale.ts`):
 * paketinde 88 yazan oyuncu kariyerde de 88 görünür.
 */
export function toOverall(rating: number): number {
  return shownOverall(rating);
}

/** Potansiyel → yarım yıldız sayısı (1..10). */
export function toStars(ability: number): number {
  return Math.max(1, Math.min(10, Math.round((ability - 30) / 15)));
}

/** İtibar (1..10000) → yarım yıldız sayısı (1..10). */
export function repStars(rep: number): number {
  return Math.max(1, Math.min(10, Math.round(rep / 1000)));
}

export interface InjuryView {
  kind: number;
  /** Kalan gün. */
  days: number;
}

/** Liste satırı: kadro, arama ve kısa liste aynı satırı kullanır. */
export interface PlayerRow {
  id: number;
  first: string;
  last: string;
  age: number;
  nation: string;
  /** Doğal mevkiler (POS indeksleri), en iyisi başta. */
  positions: number[];
  /** Asıl mevkisi (`positions[0]`) dışında oynayabildiği mevkiler, yatkınlık sırasıyla (doğal olanlar dahil). */
  also: number[];
  /** Kullanıcının oyuncu hakkındaki bilgisi 0..100. */
  known: number;
  /** En iyi mevkideki genel güç 1..99; az tanınan oyuncuda `ovr`–`ovrHi` aralığı. */
  ovr: number;
  ovrHi: number;
  /** Potansiyel, yarım yıldız 1..10; az tanınan oyuncuda `pot`–`potHi` aralığı. */
  pot: number;
  potHi: number;
  cond: number;
  sharp: number;
  morale: number;
  injury: InjuryView | null;
  /** Milli takım izninden dönmesine kalan gün (izinde değilse 0). */
  away: number;
  susp: number;
  value: number;
  wage: number;
  /** Sözleşmenin bittiği yıl (yoksa 0). */
  contractYear: number;
  listed: boolean;
  /** Kullanıcının "satılık değil" işareti (yalnız kendi oyuncusunda). */
  keep: boolean;
  forLoan: boolean;
  /** Bu kulüpte kiralık mı. */
  onLoan: boolean;
  club: ClubRef | null;
  apps: number;
  goals: number;
  assists: number;
  /** Ortalama maç puanı ×10 (oynamadıysa 0). */
  avg: number;
  /** Kadrodaki yeri: 0 ilk 11, 1 yedek, 2 kadro dışı. */
  lineup: number;
}

export function injuryView(state: GameState, p: Player): InjuryView | null {
  if (p.injury === null || p.injury.until <= state.today) return null;
  return { kind: p.injury.kind, days: p.injury.until - state.today };
}

/** Milli takım izninden dönmesine kalan gün (izinde değilse 0). */
export function awayDays(state: GameState, p: Player): number {
  return p.away > state.today ? p.away - state.today : 0;
}

/** Ad + soyad; tek sözcüklü adda (ad boş) ara boşluk bırakmaz. Görünüm katmanındaki oyuncu/hoca adları için. */
export function joinName(first: string, last: string): string {
  return first === '' ? last : `${first} ${last}`;
}

export function fullName(p: Player): string {
  return p.first === '' ? p.last : `${p.first} ${p.last}`; // tek sözcüklü gerçek ad (isim paketi): ara boşluk yok
}

export function playerRow(state: GameState, p: Player): PlayerRow {
  const best = bestPosition(p.attrs, p.pos);
  const naturals = naturalPositions(p.pos).filter((x) => x !== best);
  const club = p.clubId === null ? null : state.clubs[p.clubId]!;
  let lineup = 2;
  if (club) {
    if (club.tactic.slots.some((s) => s.player === p.id)) lineup = 0;
    else if (club.tactic.bench.includes(p.id)) lineup = 1;
  }
  const s = p.stats;
  const fog = fogFor(state, p, 'row');
  const [ovr, ovrHi] = fog.range(toOverall(ratingAt(p.attrs, p.pos, best)), fog.width * 2, 1, 99);
  // Potansiyel kulübün tahminidir (gizli değer hiçbir zaman tam okunmaz); bilgi sisi bu tahminin çevresine kurulur.
  const seen = estimatePa(state, state.clubs[state.user.clubId]!, p);
  const [potLo, potHi] = fog.range(toStars(seen), Math.ceil(fog.width / 2) + (fog.raw ? 1 : 0), 1, 10);
  // Aralığın altı, ekranda yazan en düşük güncel gücün yıldızından aşağı inmez: 83 güçteki oyuncunun potansiyeli 2 yıldız olamaz.
  const pot = Math.max(potLo, Math.min(toStars(seen), toStars(ovrToCa(ovr))));
  return {
    id: p.id,
    first: p.first,
    last: p.last,
    age: ageOn(p.birth, state.today),
    nation: state.nations[p.nation]?.code ?? '',
    positions: [best, ...naturals],
    also: otherPositions(p.pos, best),
    known: knownOf(state, p),
    ovr,
    ovrHi,
    pot,
    potHi,
    cond: p.cond,
    sharp: p.sharp,
    morale: p.morale,
    injury: injuryView(state, p),
    away: awayDays(state, p),
    susp: activeBan(state, p),
    value: p.value,
    wage: p.contract?.wage ?? 0,
    contractYear: p.contract ? toYmd(p.contract.end).year : 0,
    listed: p.listed,
    keep: p.keep === true,
    forLoan: p.forLoan,
    onLoan: p.loan !== null,
    club: club ? clubRef(club) : null,
    apps: s.apps + s.subs,
    goals: s.goals,
    assists: s.assists,
    avg: s.rated > 0 ? Math.round(s.ratingSum / s.rated) : 0,
    lineup,
  };
}
