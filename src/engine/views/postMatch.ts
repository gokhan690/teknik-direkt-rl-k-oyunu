/**
 * Maç sonu analizi (D11): kullanıcının maç içindeki her değişikliği (oyuncu değişikliği, plan, diziliş, mevki görevi,
 * takım ayarı) için değişiklikten önceki ve sonraki pencerede doğrudan ilgili bir sayının karşılaştırması.
 *
 * Sayılar yalnızca maçın olay kaydından gelir: izlenen maçta motor her tehlikeli girişi (`entry`, kanadı ve dakikasıyla),
 * her şutu ve kullanıcının her taktik değişikliğini (neyin değiştiği `tc` özetiyle) yazar. Ayrı bir sayaç ya da tahmin
 * yoktur. Pencere boyu `BALANCE.postMatch.window` dakikadır; maçın başı ya da sonu pencereyi kırpıyorsa gerçek
 * uzunluk verilir. İki pencerede toplam olay `minEvents` altındaysa ya da pencerelerden biri `minWindow` dakikadan kısaysa bulgu "örneklem küçük" diye işaretlenir: arayüz
 * bunu neden-sonuç gibi anlatmaz. Motor metin üretmez; bulgu anahtar + sayı taşır.
 */

import { BALANCE } from '../balance';
import { EV, OUTCOME, TC, TC_DIALS, type MatchEvent, type MatchReport } from '../match/types';
import { POS_KEYS, POS_LINE } from '../model/attrs';
import type { GameState } from '../model/state';

const PM = BALANCE.postMatch;

/** Bir ölçünün iki penceredeki sayısı. */
export interface PostMatchCount {
  before: number;
  after: number;
}

export interface PostMatchFinding {
  /** Değişikliğin dakikası. */
  minute: number;
  /**
   * Neyin değiştiği: `sub` oyuncu değişikliği, `plan`, `shape` (diziliş), `slot` (bir mevkinin görevi / talimatı),
   * `dial` (takım ayarı), `tactic` (ayrıntısı kaydedilmemiş taktik değişikliği; eski kayıt).
   */
  kind: 'sub' | 'plan' | 'shape' | 'slot' | 'dial' | 'tactic';
  /** İlgili mevki (POS anahtarı; `slot` ve mevkisi bilinen `sub` için), yoksa null. */
  pos: string | null;
  /** Takım ayarının adı (`dial`), yoksa null. */
  dial: string | null;
  /** Yeni değer: plan numarası, diziliş numarası ya da ayarın yeni değeri; yoksa -1. */
  value: number;
  /** Mevki görevinde yön: −1 geri çekildi, +1 ileri gönderildi, 0 belirsiz. */
  dir: number;
  /** Değişikliğin giren / çıkan oyuncusu (`sub`), yoksa -1. */
  playerIn: number;
  playerOut: number;
  /** Aynı anda yapılan öbür değişiklik sayısı (bulgu ilkini anlatır). */
  extra: number;
  /** Ölçülen yer: kullanıcının bakışıyla kanat (0 sol, 1 merkez, 2 sağ) ya da -1 bütün saha. */
  lane: number;
  /** Asıl ölçü: `against` rakibin tehlikeli girişi, `created` kullanıcının tehlikeli girişi. */
  metric: 'against' | 'created';
  /** Aynı yerdeki iki ölçü ve şutlar (kanatta: şutla biten giriş; bütün sahada: şut). */
  against: PostMatchCount;
  created: PostMatchCount;
  shotsAgainst: PostMatchCount;
  shotsFor: PostMatchCount;
  /** Pencerelerin gerçek uzunluğu (dk). */
  beforeMin: number;
  afterMin: number;
  /** Pencereler eşit uzunlukta değil (maçın başı / sonu kırptı). */
  uneven: boolean;
  /** Pencerelerden birine kullanıcının başka bir değişikliği de düşüyor (etkiler karışır). */
  overlap: boolean;
  /** Asıl ölçüde iki pencerede toplam olay `minEvents` altında ya da kısa pencere `minWindow` dakikadan kısa: kesin neden sayılmaz. */
  small: boolean;
}

export interface PostMatchView {
  /** Maçın ayrıntılı olay kaydı var mı (eski kayıtta ya da kayıtsız maçta yok: "bu maç için ayrıntı yok"). */
  available: boolean;
  /** Kullanıcının maç içinde yaptığı değişiklik anı sayısı (aynı dakikadakiler bir sayılır). */
  changes: number;
  findings: PostMatchFinding[];
  /** Gösterilmeyen değişiklik anı sayısı. */
  omitted: number;
  window: number;
  minEvents: number;
}

const SHOT_EVENTS = new Set<number>([EV.goal, EV.shotSaved, EV.shotOff, EV.shotBlocked, EV.post]);
const SHOT_OUTCOMES = new Set<number>([OUTCOME.goal, OUTCOME.saved, OUTCOME.off, OUTCOME.blocked]);
/** Savunma yönlü takım ayarları: değişince rakibin girişlerine bakılır; öbürlerinde kendi girişlerimize. */
const DEFENSIVE_DIALS = new Set<string>(['pressing', 'defLine', 'offsideTrap', 'counterPress', 'guard']);

/** Mevkinin kanadı (kendi bakışıyla): L sol, R sağ, öbürleri merkez. */
export function posLane(pos: number): number {
  const key = POS_KEYS[pos] ?? '';
  return key.endsWith('L') ? 0 : key.endsWith('R') ? 2 : 1;
}

/** Bir değişiklik anı: aynı dakikada art arda gelen kullanıcı olayları birleşir. */
interface Moment {
  minute: number;
  /** Anın ilk ve son olayının sırası. */
  first: number;
  last: number;
  events: MatchEvent[];
}

/** Anın asıl değişikliği: neyin değiştiği, hangi yere ve hangi ölçüye bakılacağı. */
function describe(moment: Moment, positions: Map<number, number>): Omit<PostMatchFinding, 'minute' | 'against' | 'created' | 'shotsAgainst' | 'shotsFor' | 'beforeMin' | 'afterMin' | 'uneven' | 'overlap' | 'small'> {
  const items: Omit<PostMatchFinding, 'minute' | 'against' | 'created' | 'shotsAgainst' | 'shotsFor' | 'beforeMin' | 'afterMin' | 'uneven' | 'overlap' | 'small' | 'extra'>[] = [];
  const blank = { pos: null, dial: null, value: -1, dir: 0, playerIn: -1, playerOut: -1, lane: -1, metric: 'against' as const };
  for (const e of moment.events) {
    if (e.t === EV.sub) {
      const pos = positions.get(e.p);
      if (pos !== undefined && pos >= 0) {
        const line = POS_LINE[pos]!;
        items.push({ ...blank, kind: 'sub', pos: POS_KEYS[pos]!, playerIn: e.p, playerOut: e.q, lane: posLane(pos), metric: line <= 1 ? 'against' : 'created' });
      } else items.push({ ...blank, kind: 'sub', playerIn: e.p, playerOut: e.q });
      continue;
    }
    const tc = e.tc;
    if (!tc || tc.length < 4) {
      items.push({ ...blank, kind: 'tactic', value: e.x > 0 ? e.x - 1 : -1 });
      continue;
    }
    for (let i = 0; i + 3 < tc.length; i += 4) {
      const [kind, a, b, c] = [tc[i]!, tc[i + 1]!, tc[i + 2]!, tc[i + 3]!];
      if (kind === TC.plan) items.push({ ...blank, kind: 'plan', value: a });
      else if (kind === TC.shape) items.push({ ...blank, kind: 'shape', value: a });
      else if (kind === TC.slot) {
        const line = POS_LINE[a] ?? 1;
        items.push({ ...blank, kind: 'slot', pos: POS_KEYS[a] ?? null, dir: c, lane: posLane(a), metric: line <= 1 ? 'against' : 'created' });
      } else if (kind === TC.dial) {
        const dial = TC_DIALS[a] ?? null;
        // Kanat kapatma ve yüklenilen kanat bir kanada bakar (1 sol, 2 sağ; 0 kapatıldı: önceki kanat).
        const side = dial === 'guard' || dial === 'flank' ? (c > 0 ? c : b) : 0;
        const lane = side === 1 ? 0 : side === 2 ? 2 : -1;
        items.push({ ...blank, kind: 'dial', dial, value: c, lane, metric: dial !== null && DEFENSIVE_DIALS.has(dial) ? 'against' : 'created' });
      }
    }
  }
  // Önce plan ve diziliş (bütün takımı değiştirir), sonra mevki, ayar ve oyuncu değişikliği.
  const order = ['plan', 'shape', 'slot', 'dial', 'sub', 'tactic'];
  items.sort((x, y) => order.indexOf(x.kind) - order.indexOf(y.kind));
  const head = items[0] ?? { ...blank, kind: 'tactic' as const };
  return { ...head, extra: Math.max(0, items.length - 1) };
}

/** Maçın son dakikası (bitiş düdüğü; yoksa son olay). */
function endMinute(events: readonly MatchEvent[], extraTime: boolean): number {
  for (let i = events.length - 1; i >= 0; i--) if (events[i]!.t === EV.fullTime) return events[i]!.m;
  return events.length > 0 ? Math.max(extraTime ? 120 : 90, events[events.length - 1]!.m) : extraTime ? 120 : 90;
}

/**
 * Maç raporundan maç sonu analizi. Rapor yoksa null.
 * @param userClub kullanıcının kulübü (tarafı rapordan bulunur)
 */
export function postMatchOf(report: MatchReport | null, userClub: number): PostMatchView | null {
  if (report === null) return null;
  const userSide = report.clubs[0] === userClub ? 0 : 1;
  const events = report.events;
  const available = events.some((e) => e.t === EV.entry);
  const base: PostMatchView = { available, changes: 0, findings: [], omitted: 0, window: PM.window, minEvents: PM.minEvents };
  if (!available) return base;
  const laneOf = (z: number): number => (userSide === 0 ? z % 3 : 2 - (z % 3));
  // Kullanıcının değişiklik anları.
  const moments: Moment[] = [];
  events.forEach((e, index) => {
    // Taktik olayı yalnızca kullanıcının komutundan doğar; oyuncu değişikliğini yardımcı da yapabilir (kullanıcınınki işaretli).
    if (e.s !== userSide || !(e.t === EV.tactic || (e.t === EV.sub && e.u === 1))) return;
    const prev = moments[moments.length - 1];
    if (prev && prev.minute === e.m) {
      prev.last = index;
      prev.events.push(e);
    } else moments.push({ minute: e.m, first: index, last: index, events: [e] });
  });
  if (moments.length === 0) return base;
  const end = endMinute(events, report.reg.length === 2);
  const positions = new Map<number, number>();
  for (const p of report.players) if (p.side === userSide) positions.set(p.id, p.pos);
  const W = PM.window;
  const all: PostMatchFinding[] = moments.map((moment, n) => {
    const head = describe(moment, positions);
    // Dakikalar 1'den sayılır: 5. dakikadaki değişiklikten önce 4 tam dakika vardır.
    const from = Math.max(1, moment.minute - W);
    const to = Math.min(end, moment.minute + W);
    const zero = (): PostMatchCount => ({ before: 0, after: 0 });
    const against = zero();
    const created = zero();
    const shotsAgainst = zero();
    const shotsFor = zero();
    events.forEach((e, index) => {
      const before = index < moment.first && e.m >= from;
      const after = index > moment.last && e.m < to + (to === end ? 1 : 0);
      if (!before && !after) return;
      const key: keyof PostMatchCount = before ? 'before' : 'after';
      const own = e.s === userSide;
      if (e.t === EV.entry) {
        if (head.lane >= 0 && laneOf(e.z) !== head.lane) return;
        (own ? created : against)[key]++;
        if (head.lane >= 0 && e.o !== undefined && SHOT_OUTCOMES.has(e.o)) (own ? shotsFor : shotsAgainst)[key]++;
      } else if (head.lane < 0 && SHOT_EVENTS.has(e.t)) (own ? shotsFor : shotsAgainst)[key]++;
    });
    const beforeMin = moment.minute - from;
    const afterMin = to - moment.minute;
    const prev = moments[n - 1];
    const next = moments[n + 1];
    const overlap = (prev !== undefined && prev.minute > from) || (next !== undefined && next.minute < to);
    const main = head.metric === 'against' ? against : created;
    return {
      minute: moment.minute, ...head, against, created, shotsAgainst, shotsFor, beforeMin, afterMin,
      uneven: beforeMin !== afterMin, overlap,
      small: main.before + main.after < PM.minEvents || Math.min(beforeMin, afterMin) < PM.minWindow,
    };
  });
  // Gösterilecekler: önce örneklemi yeterli olanlar, sonra dakika sırası; ekranda dakika sırasıyla.
  const picked = all
    .map((f, i) => ({ f, i }))
    .sort((x, y) => Number(x.f.small) - Number(y.f.small) || x.i - y.i)
    .slice(0, PM.maxFindings)
    .sort((x, y) => x.i - y.i)
    .map((x) => x.f);
  return { ...base, changes: moments.length, findings: picked, omitted: all.length - picked.length };
}

/** Son maçın analizi (sorgu). */
export function postMatchView(state: GameState): PostMatchView | null {
  return postMatchOf(state.lastMatch, state.user.clubId);
}
