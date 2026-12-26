/**
 * Ertelenen lig maçı (V4.1 / D9.4): bir kulübün kupa maçı (kıta kupası, ulusal kupa, play-off) lig maçıyla arasında
 * en kısa dinlenme süresini (`BALANCE.rest.minGap` gün) bırakmıyorsa — ya da aynı güne düşüyorsa — lig maçı iki kulüp
 * için de uygun ilk boş güne alınır. Uygun gün: iki kulübün de o gün maçı yok ve başka her maçıyla arasında en az
 * `minGap` gün var; ligin son haftasından önce ve en çok `maxShift` gün sonra. Uygun gün yoksa maç yerinde kalır; yalnız kulüp
 * iki gün üst üste oynayacaksa (kurası sonradan çekilen kupa turu ertelenmiş maçın yanına düşmüştür) arası `hardGap` güne razı olunur.
 *
 * Fikstür dizisi güne göre sıralıdır ve kimlik dizideki sıradır (`fixturesOn`, `nextFixtureOf` buna dayanır): ertelenen
 * maç yeni gününün yerine taşınır, aradaki maçların kimlikleri kayar ve bu kimliklere bağlı her kayıt (kupa turları,
 * eşleşmeler, bekleyen maç, basın, takım konuşması) yeni kimliğe çevrilir. Yalnızca en az iki gün sonraki maçlar
 * ertelenir: bugünün ve yarının maçına (basın toplantısı, takım konuşması açılmış olabilir) dokunulmaz.
 *
 * Maç bir kez oynanır; gelir ve ödül maç oynandığında bir kez yazılır (erteleme para yazmaz). Kulübe gelen kutusu
 * kaydıyla, kullanıcının liginde haber akışıyla bildirilir; puan tablosu ertelenen maçı "eksik maç" olarak gösterir.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { toYmd as toYmd_i, type Day } from '../core/gameDate';
import type { ClubId, Fixture, GameState } from '../model/state';
import { addInboxItem as addInboxItem_i } from '../sim/inbox';
import { addNews as addNews_i } from '../sim/news';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const toYmd = toYmd_i;
const addInboxItem = addInboxItem_i;
const addNews = addNews_i;

const R = BALANCE.rest;

/** Güne göre sıralı dizide `day` gününden sonraki ilk konum. */
function upperBound(list: readonly Fixture[], day: Day): number {
  let lo = 0;
  let hi = list.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (list[mid]!.day <= day) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Kimliği değişen fikstürlere bağlı kayıtları yeni kimliğe çevirir (`map`: eski → yeni). */
function remapFixtureRefs(state: GameState, map: ReadonlyMap<number, number>): void {
  if (map.size === 0) return;
  const m = (id: number): number => map.get(id) ?? id;
  for (const cup of state.cups) {
    const rounds = cup.qual ? [cup.qual, ...cup.rounds, ...(cup.pre ?? [])] : [...cup.rounds, ...(cup.pre ?? [])];
    for (const round of rounds) {
      round.fixtures = round.fixtures.map(m);
      for (const tie of round.ties) {
        tie.fixture = tie.fixture >= 0 ? m(tie.fixture) : tie.fixture;
        tie.second = tie.second >= 0 ? m(tie.second) : tie.second;
      }
    }
  }
  if (state.pending?.kind === 'match') state.pending = { kind: 'match', fixture: m(state.pending.fixture) };
  if (state.press) state.press.fixture = m(state.press.fixture);
  if (state.talk.fixture >= 0) state.talk.fixture = m(state.talk.fixture);
  if (state.live) state.live.fixture = m(state.live.fixture);
  for (const memo of [...state.media.log, ...state.media.follow]) if (memo.fixture >= 0) memo.fixture = m(memo.fixture);
}

/**
 * Fikstürü yeni gününe taşır: dizinin güne göre sıralılığı ve kimlik = sıra kuralı korunur. Asıl gün `orig` içinde
 * kalır (birden çok ertelemede ilk gün).
 */
export function relocateFixture(state: GameState, index: number, day: Day): Fixture {
  const list = state.fixtures;
  const f = list[index]!;
  if (f.orig === undefined) f.orig = f.day;
  f.day = day;
  list.splice(index, 1);
  const at = upperBound(list, day);
  list.splice(at, 0, f);
  const map = new Map<number, number>();
  for (let i = Math.min(index, at); i <= Math.max(index, at); i++) {
    const g = list[i]!;
    if (g.id !== i) {
      map.set(g.id, i);
      g.id = i;
    }
  }
  remapFixtureRefs(state, map);
  return f;
}

/** Kulübün `from`–`to` günleri arasındaki maç günleri (fikstür dizisi sıralı olduğundan ikili aramayla). */
function clubDays(state: GameState, from: Day, to: Day): Map<ClubId, Day[]> {
  const out = new Map<ClubId, Day[]>();
  const list = state.fixtures;
  for (let i = upperBound(list, from - 1); i < list.length && list[i]!.day <= to; i++) {
    const f = list[i]!;
    for (const club of [f.home, f.away]) {
      if (club < 0) continue;
      let days = out.get(club);
      if (!days) out.set(club, (days = []));
      days.push(f.day);
    }
  }
  return out;
}

/**
 * Kurası henüz çekilmemiş kupa turlarının günleri, kupadaki kulüp başına: ertelenen maç bu günlere konmaz (kulüp o
 * tura kalırsa aynı gün iki maçı olurdu).
 */
function openSlots(state: GameState, from: Day, to: Day): Map<ClubId, Set<Day>> {
  const out = new Map<ClubId, Set<Day>>();
  const list = state.fixtures;
  const seen = new Set<string>();
  for (let i = upperBound(list, from - 1); i < list.length && list[i]!.day <= to; i++) {
    const f = list[i]!;
    if (f.cup < 0 || f.home >= 0 || f.played) continue;
    const key = `${f.cup}:${f.day}`;
    if (seen.has(key)) continue;
    seen.add(key);
    for (const club of state.cups[f.cup]!.clubs) {
      let days = out.get(club);
      if (!days) out.set(club, (days = new Set()));
      days.add(f.day);
    }
  }
  return out;
}

/** Kurası çekilmemiş turların hiçbiri `day` gününe `clear` günden yakın değil mi (1: yalnız aynı gün dolu sayılır). */
function slotFree(slots: ReadonlySet<Day> | undefined, day: Day, clear: number): boolean {
  if (!slots) return true;
  for (let d = day - clear + 1; d < day + clear; d++) if (slots.has(d)) return false;
  return true;
}

/** Ligin son maç günü (lig maçları ertelenirken bunun önüne geçilmez). */
function lastLeagueDay(state: GameState, comp: number): Day {
  let last = 0;
  for (const f of state.fixtures) if (f.comp === comp && f.cup < 0 && f.orig === undefined && f.day > last) last = f.day;
  return last;
}

/** İki kulüp için `day` uygun mu: o gün maçı yok, başka her maçıyla arası en az `gap` gün (`skip`: taşınan maçın günü bir kez sayılmaz). */
function restOk(days: readonly Day[] | undefined, day: Day, skip: Day, gap: number = R.minGap): boolean {
  if (!days) return true;
  let skipped = false;
  for (const d of days) {
    if (d === skip && !skipped) {
      skipped = true;
      continue;
    }
    if (Math.abs(d - day) < gap) return false;
  }
  return true;
}

/** Maçın tarafı dinlenme kuralını bozan kulüp (bozan yoksa -1). */
function shortOn(days: ReadonlyMap<ClubId, Day[]>, f: Fixture): ClubId {
  for (const club of [f.home, f.away]) if (!restOk(days.get(club), f.day, f.day)) return club;
  return -1;
}

/**
 * Günlük: `today + 2` ile `today + horizon` arasındaki lig maçlarını denetler; dinlenme kuralını bozanları erteler.
 * Döndürdüğü sayı bugün ertelenen maçlardır.
 */
export function reviewRest(state: GameState): number {
  const from = state.today + 2;
  const to = state.today + R.horizon;
  let moved = 0;
  // Uygun günü olmayan maçlar bu taramada bir daha denenmez (her gün yeniden denenir: kayıttan bağımsız, belirlenimci).
  const stuck = new Set<Fixture>();
  // Erteleme diziyi değiştirdiği için her ertelemeden sonra tarama baştan kurulur (bir günde birkaç erteleme olur).
  for (let guard = 0; guard < 400; guard++) {
    const days = clubDays(state, from - R.minGap, to + R.maxShift + R.minGap);
    let target: Fixture | null = null;
    let short: ClubId = -1;
    for (let i = upperBound(state.fixtures, from - 1); i < state.fixtures.length && state.fixtures[i]!.day <= to; i++) {
      const f = state.fixtures[i]!;
      if (f.cup >= 0 || f.played || f.home < 0 || f.away < 0 || stuck.has(f)) continue;
      const club = shortOn(days, f);
      if (club < 0) continue;
      target = f;
      short = club;
      break;
    }
    if (!target) break;
    const last = lastLeagueDay(state, target.comp);
    const slots = openSlots(state, target.day, target.day + R.maxShift + R.hardGap);
    const sides = [target.home, target.away];
    const search = (gap: number, clear: number): Day => {
      for (let d = target.day + 1; d <= target.day + R.maxShift && d < last; d++) {
        if (sides.every((club) => restOk(days.get(club), d, target.day, gap) && slotFree(slots.get(club), d, clear))) return d;
      }
      return -1;
    };
    let day = search(R.minGap, 1);
    if (day < 0 && sides.some((club) => !restOk(days.get(club), target.day, target.day, R.hardGap))) day = search(R.hardGap, R.hardGap);
    if (day < 0) {
      stuck.add(target);
      continue;
    }
    const old = target.day;
    const f = relocateFixture(state, target.id, day);
    announce(state, f, old, short);
    moved++;
  }
  return moved;
}

function announce(state: GameState, f: Fixture, old: Day, short: ClubId): void {
  const comp = state.comps[f.comp]!;
  const a = toYmd(old);
  const b = toYmd(f.day);
  const params = {
    oldDay: a.day, oldMonth: a.month, oldYear: a.year, newDay: b.day, newMonth: b.month, newYear: b.year, comp: comp.name,
  };
  const user = state.user.clubId;
  if (f.home === user || f.away === user) {
    const opp = state.clubs[f.home === user ? f.away : f.home]!.name;
    addInboxItem(state, short === user ? 'inbox.leaguePostponed' : 'inbox.leaguePostponedOpp', { ...params, opp }, { t: 'club', id: user });
  } else if (state.clubs[user]?.comp === f.comp && f.day - old > 1) {
    // Ertesi güne kayma (perşembe kupa maçı → pazar) haber akışını doldurmaz; yalnızca gerçek ertelemeler haberdir.
    addNews(state, 'news.leaguePostponed', { ...params, home: state.clubs[f.home]!.name, away: state.clubs[f.away]!.name }, null);
  }
}

/** Kulübün ertelenmiş ve asıl günü geçmiş, henüz oynanmamış lig maçı sayısı (puan tablosundaki "eksik maç"). */
export function matchesInHand(state: GameState, club: ClubId, comp: number): number {
  let n = 0;
  for (const f of state.fixtures) {
    if (f.comp === comp && f.cup < 0 && !f.played && f.orig !== undefined && f.orig < f.day && f.orig <= state.today && (f.home === club || f.away === club)) n++;
  }
  return n;
}
