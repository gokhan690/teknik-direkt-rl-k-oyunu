/**
 * Milli takım hocalığı (şema 25): kullanıcının kulüp işinin yanında yürüyen ikinci görevi. Eleme grubundaki ülkelerden biri
 * itibarı yeten kullanıcıya görev teklif eder; kabul, ret ve ayrılma kullanıcınındır. Kulüpten kovulmak milli görevi bitirmez.
 *
 * Kadro 23 kişidir (en az üç kaleci). Kullanıcı dokunmazsa her maçtan önce yardımcı kurar; rakip milli takımın kadrosunu da aynı
 * kural kurar. Federasyonun güveni beklentiye göre değişir: beklenen puan, iki ülkenin en iyi 11'lerinin güç farkından hızlı modelin
 * kendi formülüyle hesaplanır; yani güçlü ülkede beraberlik kayıp, zayıf ülkede kazançtır.
 *
 * Kendi kulübünü kayırmanın bedeli vardır: kadroyu hak eden sağlam oyuncusunu çağırmayan ya da hak etmeyeni çağıran güven kaybeder.
 */

import { BALANCE } from '../balance';
import { clamp, exp } from '../core/detMath';
import { deriveRng } from '../core/rng';
import { P } from '../model/attrs';
import { EngineError } from '../model/errors';
import { INTL_ID } from '../model/friendly';
import type { GameState, IntlFixture, NationalJob, NationId, Player, PlayerId, Tactic } from '../model/state';
import { bestPosition } from '../player/rating';
import { addInboxItem } from '../sim/inbox';
import { addNews } from '../sim/news';
import { FORMATION_COUNT } from '../tactics/formations';
import { pickLineup, refillTactic, selectionScore } from '../tactics/select';
import { createTactic } from '../tactics/tactic';
import { intlNationCount } from '../world/pack';
import { findPlayer } from '../world/lookup';
import { toYmd } from '../core/gameDate';
import { FILLER_POS, fillerId, isFiller, missingLevel } from './filler';
import { callUp, compareRows, eleven, INTL_KIND, intlKind, intlNewSeason, intlRates, intlWinner, STAGE, strength } from './intl';

const I = BALANCE.intl;
const J = I.job;

/**
 * Federasyonun güven notları: `result` a = rakip ülke, b = attığımız × 100 + yediğimiz; `leftOut` a = çağrılmayan kendi oyuncusu
 * sayısı; `favour` a = hak etmeden çağrılan kendi oyuncusu sayısı; `rank` a = beklenen sıra, b = biten sıra; `title` ve `final` a = turnuva
 * (`INTL_KIND`).
 */
export const NATIONAL_NOTE = { result: 0, leftOut: 1, favour: 2, rank: 3, title: 4, final: 5 } as const;

/** Görevin bitiş nedeni (`NationalPast.reason`). */
export const NATIONAL_END = { resigned: 0, fired: 1, expired: 2 } as const;

function bad(reason: string): never {
  throw new EngineError('game.badCommand', { reason });
}

const isKeeper = (p: Player): boolean => p.pos[P.GK]! >= 15;

/** Milli maçta oynayabilir mi: yalnız sakatlık engeldir (kulüp cezası ve kayıt listesi milli takımı bağlamaz). */
export function nationalFit(state: GameState, p: Player): boolean {
  return p.injury === null || p.injury.until <= state.today;
}

// ---------------------------------------------------------------------------------------------
// Kadro

/** Kadronun mevki öbekleri ve en az oyuncu sayıları; kalan dört yer mevkisine bakılmadan en iyilerindir. */
const GROUPS: readonly { pos: readonly number[]; min: number }[] = [
  { pos: [P.GK], min: I.keepers },
  { pos: [P.DC], min: 4 },
  { pos: [P.DL, P.WBL], min: 2 },
  { pos: [P.DR, P.WBR], min: 2 },
  { pos: [P.DM, P.MC, P.AMC], min: 4 },
  { pos: [P.ML, P.AML], min: 1 },
  { pos: [P.MR, P.AMR], min: 1 },
  { pos: [P.ST], min: 2 },
];
/** Öbeğin öteki mevkisinden sayılmak için gereken yatkınlık. */
const COVER = 14;

/** Ülkenin çağrılabilir oyuncuları: kulüplü ve sağlam, en iyiden başlayarak. */
export function nationalPool(state: GameState, nation: NationId): Player[] {
  return state.players
    .filter((p) => p.nation === nation && p.clubId !== null && nationalFit(state, p))
    .sort((a, b) => b.ca - a.ca || a.id - b.id);
}

/** Yardımcının kadrosu: her öbekte en iyiler, sonra kalan en iyiler; oyuncusu yetmeyen ülkenin boş yeri geçici oyuncuyla dolar. */
export function pickNationalSquad(state: GameState, nation: NationId): Player[] {
  const pool = nationalPool(state, nation);
  const line = new Map<PlayerId, number>();
  const groupAt = (p: Player): number => {
    let g = line.get(p.id);
    if (g === undefined) {
      const best = isKeeper(p) ? P.GK : bestPosition(p.attrs, p.pos);
      g = GROUPS.findIndex((x) => x.pos.includes(best));
      line.set(p.id, g);
    }
    return g;
  };
  const used = new Set<PlayerId>();
  const picked: Player[][] = GROUPS.map(() => []);
  const take = (g: number, p: Player): void => {
    used.add(p.id);
    picked[g]!.push(p);
  };
  GROUPS.forEach((group, g) => {
    for (const p of pool) {
      if (picked[g]!.length >= group.min) break;
      if (groupAt(p) === g) take(g, p);
    }
  });
  GROUPS.forEach((group, g) => {
    if (g === 0) return;
    for (const p of pool) {
      if (picked[g]!.length >= group.min) break;
      if (!used.has(p.id) && !isKeeper(p) && group.pos.some((pos) => p.pos[pos]! >= COVER)) take(g, p);
    }
  });
  const spare = FILLER_POS.map((pos, index) => ({ pos, index }));
  const fill = (g: number): void => {
    const at = spare.findIndex((s) => GROUPS[g]!.pos.includes(s.pos));
    if (at < 0) return;
    const p = findPlayer(state, fillerId(nation, spare.splice(at, 1)[0]!.index));
    if (p) take(g, p);
  };
  GROUPS.forEach((group, g) => {
    for (let k = picked[g]!.length; k < group.min; k++) fill(g);
  });
  let count = used.size;
  for (const p of pool) {
    if (count >= I.squad) break;
    if (used.has(p.id) || isKeeper(p)) continue;
    take(groupAt(p), p);
    count++;
  }
  // Oyuncusu 23'e yetmeyen ülke: kalan yerler geçici saha oyuncularıyla, öbekler sırayla.
  for (let g = 1; count < I.squad; g = (g % (GROUPS.length - 1)) + 1) {
    const before = used.size;
    fill(g);
    count = used.size;
    if (used.size === before && !spare.some((s) => s.pos !== P.GK)) break;
  }
  return picked.flat();
}

/** Yardımcının taktiği: kadronun en iyi 11'ini en yüksek toplam puanla sahaya süren yaygın diziliş, dengeli plan. */
export function bestNationalTactic(squad: readonly Player[]): Tactic {
  const byId = new Map(squad.map((p) => [p.id, p]));
  let best: Tactic | null = null;
  let top = -1;
  for (let f = 0; f < FORMATION_COUNT; f++) {
    if (BALANCE.tactics.formationWeight[f]! < J.commonFormation) continue;
    const tactic = createTactic(f);
    pickLineup(tactic, squad, () => true, J.bench, false);
    let sum = 0;
    for (const slot of tactic.slots) {
      const p = slot.player === null ? undefined : byId.get(slot.player);
      if (p) sum += selectionScore(p, slot.pos);
    }
    if (sum > top) {
      top = sum;
      best = tactic;
    }
  }
  return best!;
}

/** Görevdeki milli takımın kadrosu (oyuncular). */
export function nationalSquad(state: GameState, job: NationalJob): Player[] {
  const out: Player[] = [];
  for (const id of job.squad) {
    const p = findPlayer(state, id);
    if (p) out.push(p);
  }
  return out;
}

/** İlk 11 ve kulübedeki boş ya da geçersiz yerleri doldurur; `keep` false ise 11 baştan seçilir (diziliş ve ayarlar kalır). */
function fitTactic(state: GameState, job: NationalJob, keep: boolean): void {
  const squad = nationalSquad(state, job);
  const fit = (p: Player) => nationalFit(state, p);
  if (!keep) {
    pickLineup(job.tactic, squad, fit, J.bench, false);
    return;
  }
  const ids = new Set(squad.filter(fit).map((p) => p.id));
  refillTactic(job.tactic, squad, fit, (id) => ids.has(id), J.bench);
}

/**
 * Kadro açıklama durağı: yardımcıya bırakılmış kadro baştan kurulur; kullanıcının kurduğu kadroda yalnız sakatlanan, kulüpsüz kalan ya da
 * futbolu bırakan oyuncunun yerine sıradaki en iyisi gelir. Sakatlıktan dönen oyuncu yerine geleni çıkarıp kadroya döner: kullanıcı
 * onu çıkarmamıştı (`cover`). İlk 11'in boşalan yerleri de dolar.
 */
export function refreshNational(state: GameState): void {
  const job = state.intl.job;
  if (!job) return;
  if (job.auto) {
    job.squad = pickNationalSquad(state, job.nation).map((p) => p.id);
    job.cover = [];
  } else {
    const pool = nationalPool(state, job.nation);
    const able = new Set(pool.map((p) => p.id));
    job.cover = job.cover.filter(({ out, into }) => {
      const at = job.squad.indexOf(into);
      if (at < 0 || job.squad.includes(out) || !findPlayer(state, out)) return false;
      if (!able.has(out)) return true;
      job.squad[at] = out;
      return false;
    });
    const lost = job.squad.filter((id) => !able.has(id) && !isFiller(id));
    if (lost.length > 0) {
      const assistant = pickNationalSquad(state, job.nation);
      const keep = job.squad.filter((id) => !lost.includes(id));
      const inside = new Set(keep);
      let keepers = 0;
      for (const id of keep) if (isKeeper(findPlayer(state, id)!)) keepers++;
      const add = (list: readonly Player[], ok: (p: Player) => boolean): void => {
        for (const p of list) {
          if (keep.length >= I.squad) return;
          if (inside.has(p.id) || !ok(p)) continue;
          if (isKeeper(p) && keepers >= I.keepers) continue;
          inside.add(p.id);
          keep.push(p.id);
          if (isKeeper(p)) keepers++;
        }
      };
      const all = [...pool, ...assistant.filter((p) => isFiller(p.id))];
      add(all, (p) => isKeeper(p) && keepers < I.keepers);
      add(assistant, (p) => !isKeeper(p) && !isFiller(p.id));
      add(all, (p) => !isKeeper(p));
      add(FILLER_POS.map((_, k) => findPlayer(state, fillerId(job.nation, k))!), () => true);
      const fresh = keep.filter((id) => !job.squad.includes(id));
      for (const id of lost) {
        const gone = findPlayer(state, id);
        const at = fresh.findIndex((x) => !gone || isKeeper(findPlayer(state, x)!) === isKeeper(gone));
        if (at < 0) continue;
        const into = fresh.splice(at, 1)[0]!;
        // Yedeğin yerine gelen, asıl sakatın yerini tutar: dönecek olan hep kullanıcının seçtiği oyuncudur.
        const chain = job.cover.find((x) => x.into === id);
        if (chain) chain.into = into;
        else if (gone && gone.clubId !== null) job.cover.push({ out: id, into });
      }
      job.squad = keep;
    }
  }
  fitTactic(state, job, !job.auto);
}

/** Kadroyu ve ilk 11'i yardımcıya bırakır (diziliş ve oyun ayarları kalır). */
export function assistantNational(state: GameState): void {
  const job = state.intl.job;
  if (!job) bad('noNational');
  if (state.live !== null) bad('matchInProgress');
  job.auto = true;
  refreshNational(state);
}

/** Kadrodan bir oyuncuyu çıkarıp yerine başkasını çağırır; kalecinin yerine yalnız kaleci gelir. */
export function swapNational(state: GameState, out: PlayerId, into: PlayerId): void {
  const job = state.intl.job;
  if (!job) bad('noNational');
  if (state.live !== null) bad('matchInProgress');
  const at = job.squad.indexOf(out);
  const p = findPlayer(state, into);
  const old = findPlayer(state, out);
  if (at < 0 || !p || p.nation !== job.nation || job.squad.includes(into)) bad('nationalSwap');
  if (!isFiller(into) && (p.clubId === null || !nationalFit(state, p))) bad('nationalSwap');
  if (old && isKeeper(old) !== isKeeper(p)) bad('nationalKeeper');
  job.squad[at] = into;
  job.cover = job.cover.filter((x) => x.into !== out && x.out !== into);
  job.auto = false;
  fitTactic(state, job, true);
}

// ---------------------------------------------------------------------------------------------
// Beklenti ve güven

/** Ülkenin bugünkü gücü: hızlı modelin en iyi 11'i. */
function power(state: GameState, nation: NationId): number {
  return strength(eleven(callUp(state, nation)), missingLevel(state, nation));
}

/** Eleme grubunda beklenen sıra: güç sırası, ama hiçbir ülkeden sonuncu olması beklenmez. */
export function nationalTarget(state: GameState, nation: NationId): number {
  const n = intlNationCount(state);
  const powers: { nation: number; power: number }[] = [];
  for (let i = 0; i < n; i++) powers.push({ nation: i, power: power(state, i) });
  powers.sort((a, b) => b.power - a.power || a.nation - b.nation);
  return Math.min(powers.findIndex((x) => x.nation === nation) + 1, Math.max(1, n - 1));
}

/** Beklenen puan (galibiyet 3, beraberlik 1; turnuva maçında tur atlamak 3): iki ülkenin en iyi 11'inin güç farkından. */
export function nationalExpected(state: GameState, f: IntlFixture, nation: NationId): number {
  const rates = intlRates(state, f, [eleven(callUp(state, f.home)), eleven(callUp(state, f.away))]);
  const mine = f.home === nation ? rates.home : rates.away;
  const theirs = f.home === nation ? rates.away : rates.home;
  let win = 0;
  let draw = 0;
  let a = exp(-mine);
  for (let g = 0; g <= 12; g++) {
    let b = exp(-theirs);
    for (let k = 0; k <= 12; k++) {
      if (g > k) win += a * b;
      else if (g === k) draw += a * b;
      b = (b * theirs) / (k + 1);
    }
    a = (a * mine) / (g + 1);
  }
  if (f.stage === STAGE.group) return 3 * win + draw;
  const edge = f.home === nation ? rates.diff : -rates.diff;
  return 3 * (win + draw * clamp(0.5 + edge / 4, 0, 1));
}

/** Kendi kulübünden, yardımcının kadrosunda orta sıranın üstünde olduğu hâlde çağrılmayan sağlam oyuncular. */
export function ownLeftOut(state: GameState, squad: readonly PlayerId[] = state.intl.job?.squad ?? []): Player[] {
  const job = state.intl.job;
  if (!job || state.user.fired) return [];
  const best = pickNationalSquad(state, job.nation);
  const median = [...best].sort((a, b) => b.ca - a.ca)[Math.floor(best.length / 2)]!.ca;
  // Sakatlıktan dönen seçilmiş oyuncu maç durağında kadroya kendiliğinden girer: çağrılmamış sayılmaz.
  return best.filter((p) => p.clubId === state.user.clubId && p.ca >= median && !squad.includes(p.id) && !job.cover.some((x) => x.out === p.id));
}

/** Kendi kulübünden, yardımcının en zayıf saha oyuncusundan bile belirgin biçimde zayıfken çağrılan oyuncular. */
export function ownFavoured(state: GameState, squad: readonly PlayerId[] = state.intl.job?.squad ?? []): Player[] {
  const job = state.intl.job;
  if (!job || state.user.fired) return [];
  const best = pickNationalSquad(state, job.nation);
  const inside = new Set(best.map((p) => p.id));
  const floor = [true, false].map((keeper) => Math.min(...best.filter((p) => isKeeper(p) === keeper).map((p) => p.ca)));
  return squad
    .filter((id) => !inside.has(id))
    .map((id) => findPlayer(state, id))
    .filter((p): p is Player => p !== undefined && p.clubId === state.user.clubId && p.ca < floor[isKeeper(p) ? 0 : 1]! - J.favourGap);
}

function note(state: GameState, job: NationalJob, kind: number, delta: number, a = 0, b = 0): void {
  job.confidence = clamp(job.confidence + delta, 0, 100);
  job.notes.push({ day: state.today, kind, delta, a, b });
  if (job.notes.length > J.notes) job.notes.splice(0, job.notes.length - J.notes);
}

/** Maçtan önce bakılanlar: beklenen puan ve kulüp kayırma (maç oyuncuların durumunu değiştirmeden önce hesaplanır). */
export interface NationalOutlook {
  expected: number;
  leftOut: Player[];
  favoured: Player[];
}

export function nationalOutlook(state: GameState, f: IntlFixture): NationalOutlook {
  return { expected: nationalExpected(state, f, state.intl.job!.nation), leftOut: ownLeftOut(state), favoured: ownFavoured(state) };
}

/** Milli maçın federasyondaki karşılığı: güven, karne, şampiyonluk, uyarı ve görevden alma. Sonuç `f` içine yazılmış olmalıdır. */
export function reviewNationalMatch(state: GameState, f: IntlFixture, outlook: NationalOutlook): void {
  const job = state.intl.job!;
  const home = f.home === job.nation;
  const gf = home ? f.hg : f.ag;
  const ga = home ? f.ag : f.hg;
  const won = intlWinner(f) === job.nation;
  const points = f.stage === STAGE.group ? (gf > ga ? 3 : gf === ga ? 1 : 0) : won ? 3 : 0;
  job.p++;
  if (gf > ga) job.w++;
  else if (gf === ga) job.d++;
  else job.l++;
  note(state, job, NATIONAL_NOTE.result, Math.round((points - outlook.expected) * J.perPoint), home ? f.away : f.home, gf * 100 + ga);
  if (outlook.leftOut.length > 0) {
    for (const p of outlook.leftOut) p.morale = Math.max(0, p.morale - J.leftOutMorale);
    note(state, job, NATIONAL_NOTE.leftOut, -Math.min(J.leftOutMax, J.leftOut * outlook.leftOut.length), outlook.leftOut.length);
  }
  if (outlook.favoured.length > 0) note(state, job, NATIONAL_NOTE.favour, -Math.min(J.favourMax, J.favour * outlook.favoured.length), outlook.favoured.length);
  if (f.stage === STAGE.final) {
    const kind = intlKind(state);
    const world = kind === INTL_KIND.world ? 1 : 0;
    if (won) job.titles++;
    note(state, job, won ? NATIONAL_NOTE.title : NATIONAL_NOTE.final, won ? J.title : J.final, kind);
    state.user.rep = clamp(state.user.rep + (won ? J.repTitle : J.repFinal)[world]!, 1, 10000);
  }
  if (job.confidence < J.fireAt && job.p >= J.grace) {
    state.user.rep = clamp(Math.round(state.user.rep * J.repFired), 1, 10000);
    endNational(state, NATIONAL_END.fired);
  } else if (job.confidence < J.warnAt && !job.warned) {
    job.warned = true;
    addInboxItem(state, 'inbox.intlWarning', { nation: state.nations[job.nation]!.name }, { t: 'intl', id: 1 });
  }
}

// ---------------------------------------------------------------------------------------------
// Teklif, kabul, ayrılık

/** Ülkenin aradığı menajer itibarı: en iyi 11'inin oynadığı kulüplerin ortalama itibarına bağlıdır. */
export function nationalNeed(state: GameState, nation: NationId): number {
  const xi = eleven(callUp(state, nation));
  if (xi.length === 0) return 10000;
  let sum = 0;
  for (const p of xi) sum += state.clubs[p.clubId!]!.rep;
  return Math.round((sum / xi.length) * J.repShare);
}

/** Kullanıcının itibarı bu ülkeye yeter mi (kulüp işlerindeki payla). */
export function nationalOpen(state: GameState, nation: NationId): boolean {
  return nationalNeed(state, nation) <= state.user.rep * BALANCE.board.jobRepRatio;
}

/** Beklentisinin en az iki basamak gerisindeki ülke yeni hoca arar. */
function inCrisis(state: GameState, nation: NationId): boolean {
  const order = [...state.intl.table].sort(compareRows);
  const pos = order.findIndex((r) => r.nation === nation) + 1;
  return order[pos - 1]!.p >= J.minGames && pos - nationalTarget(state, nation) >= 2;
}

/** Ay başı: görevi ve bekleyen teklifi olmayan kullanıcıya milli takım teklifi gelebilir. Geldiyse true. */
export function nationalOfferMonth(state: GameState): boolean {
  const intl = state.intl;
  const n = intlNationCount(state);
  if (intl.job || intl.offer || state.user.fired || n < 2 || intl.table.length !== n) return false;
  if (state.today < intl.quiet || state.today - state.meta.startDay < J.firstDay) return false;
  // Kendi adlandırılmış akışı: teklif çekilişi hiçbir sistemin sonucunu kaydırmaz.
  const rng = deriveRng(state.meta.seed, 'intljob', state.today);
  const fresh = intl.cycle === state.season && intl.table.every((r) => r.p === 0);
  if (!rng.chance(fresh ? J.offerSummer : J.offerChance)) return false;
  const nations: number[] = [];
  const weights: number[] = [];
  const home = state.clubs[state.user.clubId]!.nation;
  for (let i = 0; i < n; i++) {
    if (!nationalOpen(state, i)) continue;
    nations.push(i);
    weights.push((i === home ? J.homeWeight : 1) * (inCrisis(state, i) ? J.crisisWeight : 1));
  }
  if (nations.length === 0) return false;
  const nation = nations[rng.weightedIndex(weights)]!;
  intl.offer = { nation, until: state.today + J.offerDays };
  const until = toYmd(intl.offer.until);
  addInboxItem(
    state, 'inbox.intlOffer', { nation: state.nations[nation]!.name, joinDay: until.day, joinMonth: until.month, joinYear: until.year }, { t: 'intl', id: 1 },
  );
  return true;
}

/** Süresi geçen teklif düşer. */
export function lapseNationalOffer(state: GameState): void {
  const offer = state.intl.offer;
  if (!offer || state.today <= offer.until) return;
  state.intl.offer = null;
  state.intl.quiet = state.today + J.quietDays;
}

export function startNational(state: GameState, nation: NationId): NationalJob {
  const squad = pickNationalSquad(state, nation);
  const job: NationalJob = {
    nation, since: state.today, confidence: J.confidence, warned: false, target: nationalTarget(state, nation), auto: true,
    squad: squad.map((p) => p.id), cover: [], tactic: bestNationalTactic(squad), undo: [], p: 0, w: 0, d: 0, l: 0, titles: 0, notes: [],
  };
  state.intl.offer = null;
  state.intl.job = job;
  state.intl.report = null;
  const params = { nation: state.nations[nation]!.name };
  addNews(state, 'news.userIntlJob', { ...params, manager: state.meta.managerName }, null);
  addInboxItem(state, 'inbox.intlJob', { ...params, target: job.target }, { t: 'intl', id: 1 });
  return job;
}

export function acceptNational(state: GameState): void {
  const offer = state.intl.offer;
  if (!offer || state.intl.job) bad('noNationalOffer');
  if (state.live !== null) bad('matchInProgress');
  startNational(state, offer.nation);
}

export function refuseNational(state: GameState): void {
  if (!state.intl.offer) bad('noNationalOffer');
  state.intl.offer = null;
  state.intl.quiet = state.today + J.quietDays;
}

/** Görevi bitirir ve geçmişe yazar. */
export function endNational(state: GameState, reason: number): void {
  const intl = state.intl;
  const job = intl.job;
  if (!job) return;
  intl.past.push({ nation: job.nation, from: job.since, to: state.today, p: job.p, w: job.w, d: job.d, l: job.l, titles: job.titles, reason });
  intl.job = null;
  intl.quiet = state.today + J.quietDays;
  const params = { nation: state.nations[job.nation]!.name };
  if (reason === NATIONAL_END.fired) addInboxItem(state, 'inbox.intlFired', params, { t: 'intl', id: 1 });
  else if (reason === NATIONAL_END.expired) addInboxItem(state, 'inbox.intlExpired', params, { t: 'intl', id: 1 });
}

export function resignNational(state: GameState): void {
  if (!state.intl.job) bad('noNational');
  // Bugünün milli maçı oynanmadan görev bırakılmaz (aynı günkü kulüp maçından sonra sıraya girecek olan da).
  if (state.live !== null || nationalDue(state)) bad('busy');
  endNational(state, NATIONAL_END.resigned);
}

/**
 * Sezon başı: biten eleme döngüsünde görevdeki menajerin sırası beklentiyle karşılaştırılır; güveni yetiyorsa sözleşmesi yeni döngü
 * için uzar, yetmiyorsa görevi biter. Ardından yeni sezonun milli fikstürü kurulur.
 */
export function nationalNewSeason(state: GameState): void {
  const { job, cycle, table } = state.intl;
  const ending = job !== null && state.season - cycle >= I.cycle;
  const pos = ending ? [...table].sort(compareRows).findIndex((r) => r.nation === job.nation) + 1 : 0;
  intlNewSeason(state);
  if (!ending) return;
  if (pos > 0 && job.p >= J.minGames) note(state, job, NATIONAL_NOTE.rank, (job.target - pos) * J.perRank, job.target, pos);
  if (job.confidence < J.renewAt) {
    endNational(state, NATIONAL_END.expired);
    return;
  }
  job.target = nationalTarget(state, job.nation);
  job.warned = false;
  addInboxItem(state, 'inbox.intlRenewed', { nation: state.nations[job.nation]!.name, target: job.target }, { t: 'intl', id: 1 });
}

// ---------------------------------------------------------------------------------------------
// Maç durağı

/** Yönetilen milli takımın bugün (ya da daha önce) oynanması gereken maçı. */
export function nationalDue(state: GameState): IntlFixture | undefined {
  const job = state.intl.job;
  if (!job) return undefined;
  return state.intl.fixtures.find((f) => !f.played && f.day <= state.today && (f.home === job.nation || f.away === job.nation));
}

/** Bekleyen iş yoksa milli maçı bekleyen maç yapar: kadro tazelenir, oyun durur. */
export function openNationalMatch(state: GameState): boolean {
  if (state.pending !== null || state.user.fired) return false;
  const f = nationalDue(state);
  if (!f) return false;
  refreshNational(state);
  state.pending = { kind: 'intl', fixture: INTL_ID + f.id };
  return true;
}
