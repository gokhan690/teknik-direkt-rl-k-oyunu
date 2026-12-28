/** Kabuk (her ekranda görünen üst bilgi), ana sayfa ve gelen kutusu görünümleri. */

import { hasVar } from '../comp/cup';
import { matchesInHand } from '../comp/postpone';
import { fromYmd } from '../core/gameDate';
import { wageBill } from '../finance/finance';
import { weatherOf } from '../match/weather';
import { POS_KEYS } from '../model/attrs';
import { clubMatches, fixtureById } from '../model/friendly';
import type { GameState, InboxParams, InboxRef } from '../model/state';
import { unreadCount } from '../sim/inbox';
import { fixtureDisc, nextOfficialDisc } from '../player/stats';
import { tacticProblems, type TacticProblem } from '../tactics/tactic';
import { ownerOf } from '../transfer/owner';
import { windowDaysLeft } from '../transfer/readiness';
import { canPlay, findPlayer, squadOf } from '../world/lookup';
import { clubRef, dateView, joinName, type ClubRef, type DateView } from './common';
import { fixtureView, type FixtureView, type TableRowView } from './comp';
import { strongestLeftOut } from './leftOut';

export interface ShellView {
  managerName: string;
  seed: string;
  date: DateView;
  daysPlayed: number;
  unread: number;
  /** Kullanıcının yanıtını bekleyen açık karar sayısı (`openDecisions`); okunmamış ileti sayısından bağımsızdır. */
  decisions: number;
  club: ClubRef;
  season: number;
  /** Kullanıcıdan beklenen iş: 'match' | 'intl' (yönettiği milli takımın maçı) | 'seasonEnd' | 'fired' | null. */
  pending: string | null;
  /** Maç başladı mı (yarıda bırakılmış olabilir). */
  live: boolean;
  /** 0 kapalı, 1 yaz, 2 kış. */
  window: number;
  balance: number;
}

/**
 * Kullanıcının yanıtını bekleyen teklifler: başka kulübün oyuncumuza yaptığı yanıtsız teklif, bizim teklifimize gelen karşı teklif ve
 * bedelde anlaşılıp sözleşme / sağlık raporu kararını bekleyen teklif. Durumdan sayılır (iletiden değil): teklif düşünce kendiliğinden azalır.
 * Kendi oyuncumuzla sözleşme yenileme görüşmesi teklif değildir: teklifler ekranında da yer almaz (`offersView`).
 */
export function openDecisions(state: GameState): Set<number> {
  const user = state.user.clubId;
  const out = new Set<number>();
  for (const o of state.transfers.offers) {
    if (o.kind === 'renew') continue;
    if (o.to === user && o.from !== user && o.status === 'pending') out.add(o.id);
    else if (o.from === user && (o.status === 'countered' || o.status === 'agreed')) out.add(o.id);
  }
  return out;
}

export function shellView(state: GameState): ShellView {
  const club = state.clubs[state.user.clubId]!;
  return {
    managerName: state.meta.managerName,
    seed: state.meta.seed,
    date: dateView(state.today),
    daysPlayed: state.today - state.meta.startDay,
    unread: unreadCount(state),
    decisions: openDecisions(state).size,
    club: clubRef(club),
    season: state.season,
    pending: state.pending?.kind ?? null,
    live: state.live !== null,
    window: state.transfers.window,
    balance: club.fin.balance,
  };
}

export interface InboxItemView {
  id: number;
  date: DateView;
  key: string;
  params: InboxParams;
  read: boolean;
  ref: InboxRef | null;
  /** İletinin konusu olan teklif hâlâ kullanıcının kararını bekliyor (teklif başına yalnız en yeni ileti işaretlenir). */
  decision: boolean;
}

export function inboxView(state: GameState, limit = 200): InboxItemView[] {
  const items: InboxItemView[] = [];
  const open = openDecisions(state);
  for (let i = state.inbox.length - 1; i >= 0 && items.length < limit; i--) {
    const item = state.inbox[i]!;
    items.push({
      id: item.id, date: dateView(item.day), key: item.key, params: { ...item.params }, read: item.read,
      ref: item.ref ? { ...item.ref } : null, decision: item.ref?.t === 'offer' && open.delete(item.ref.id),
    });
  }
  return items;
}

export interface HomeView {
  club: ClubRef;
  comp: string;
  /** Ligin genel tablosundaki sıra (yönetimin hedefi buna göredir). */
  pos: number;
  /** İki konferanslı ligde kulübün konferansı (0 ya da 1) ve oradaki sırası; tek tabloda null. */
  conf: { side: number; pos: number } | null;
  /** Kullanıcının çevresindeki puan durumu satırları ve ilk satırın sırası. */
  table: TableRowView[];
  tableFrom: number;
  next: FixtureView | null;
  /** Sıradaki maça kalan gün (maç günü 0). */
  nextIn: number;
  /** Sıradaki maçın havası (`CatalogView.weathers` sırası) ve maçta video hakem olup olmadığı; maç yoksa 0 / false. */
  weather: number;
  video: boolean;
  last: FixtureView | null;
  injured: number;
  suspended: number;
  lowCondition: number;
  problems: TacticProblem[];
  squadSize: number;
  balance: number;
  transferBudget: number;
  wageBudget: number;
  wageBill: number;
  inbox: InboxItemView[];
  /** Bekleyen gelen teklif sayısı. */
  offers: number;
  /** Transfer döneminin kapanmasına kalan gün (kapanış günü 0); dönem kapalıysa -1. */
  windowDays: number;
  /** Sözleşmesi bu sezonun sonunda biten, henüz ön anlaşma imzalamamış oyuncu sayısı (liste: `expiring` sorgusu). */
  expiring: number;
  /** Maç kadrosunun dışında kalan, ilk 11'deki birinden onun mevkisinde belirgin iyi oyuncu (`leftOut.ts`); yoksa null. */
  leftOut: { id: number; name: string; ovr: number; pos: string; xiName: string; xiOvr: number } | null;
  /** Milli maç durağı: yönetilen milli takımın bugünkü maçı ve havası; başka günlerde null. */
  national: { fixture: FixtureView; weather: number; video: boolean } | null;
  /** Yanıt bekleyen milli takım hocalığı teklifi: ülkesi ve kalan gün; yoksa null. */
  nationalOffer: { nation: string; days: number } | null;
}

export function homeView(state: GameState): HomeView {
  const club = state.clubs[state.user.clubId]!;
  const comp = state.comps[club.comp]!;
  // İki konferanslı ligde kulübün kendi konferansı gösterilir (play-off sırası odur).
  const own = comp.conf?.find((list) => list.includes(club.id));
  const rows = own ? comp.table.filter((r) => own.includes(r.club)) : comp.table;
  const index = rows.findIndex((r) => r.club === club.id);
  const overall = comp.table.findIndex((r) => r.club === club.id);
  const from = Math.max(0, Math.min(rows.length - 5, index - 2));
  const table = rows.slice(from, from + 5).map((r) => ({
    club: clubRef(state.clubs[r.club]!), p: r.p, w: r.w, d: r.d, l: r.l, gf: r.gf, ga: r.ga, pts: r.pts, ded: state.clubs[r.club]!.fin.points, form: [...r.form],
    inHand: matchesInHand(state, r.club, comp.id),
  }));
  let next = null;
  let last = null;
  for (const f of clubMatches(state, club.id)) {
    if (f.played) last = f;
    else if (next === null) next = f;
  }
  const squad = squadOf(state, club);
  let injured = 0;
  let suspended = 0;
  // Ceza, sıradaki resmî maçın yarışmasına göre sayılır (ligde cezalı oyuncu kupada oynayabilir); kadro sorunları sıradaki maça göredir.
  const banDisc = nextOfficialDisc(state, club.id);
  const disc = next ? fixtureDisc(state, next) : 0;
  let lowCondition = 0;
  const xi = new Set(club.tactic.slots.map((s) => s.player));
  for (const p of squad) {
    if (p.injury !== null && p.injury.until > state.today) injured++;
    if (p.susp[banDisc]! > 0) suspended++;
    if (xi.has(p.id) && p.cond < 80) lowCondition++;
  }
  const problems = tacticProblems(club.tactic, new Set(club.squad), (id) => {
    const p = findPlayer(state, id);
    return p !== undefined && canPlay(state, club, p, disc);
  });
  const left = strongestLeftOut(state, club, disc);
  const national = state.pending?.kind === 'intl' ? fixtureById(state, state.pending.fixture) : undefined;
  const offer = state.intl.offer;
  return {
    club: clubRef(club),
    comp: comp.name,
    pos: overall + 1,
    conf: own ? { side: comp.conf!.indexOf(own), pos: index + 1 } : null,
    table,
    tableFrom: from + 1,
    next: next ? fixtureView(state, next) : null,
    nextIn: next ? next.day - state.today : -1,
    weather: next ? weatherOf(state, next) : 0,
    video: next ? hasVar(state, next) : false,
    last: last ? fixtureView(state, last) : null,
    injured,
    suspended,
    lowCondition,
    problems,
    squadSize: squad.length,
    balance: club.fin.balance,
    transferBudget: club.fin.transferBudget,
    wageBudget: club.fin.wageBudget,
    wageBill: wageBill(state, club),
    inbox: inboxView(state, 4),
    offers: state.transfers.offers.filter((o) => o.to === club.id && o.status === 'pending').length,
    windowDays: windowDaysLeft(state),
    expiring: state.players.filter((p) => ownerOf(p) === club.id && p.contract !== null && p.pre === null && p.contract.end <= fromYmd(state.season + 1, 6, 30)).length,
    leftOut: left && {
      id: left.out.id, name: joinName(left.out.first, left.out.last), ovr: left.ovr, pos: POS_KEYS[left.pos]!,
      xiName: joinName(left.xi.first, left.xi.last), xiOvr: left.xiOvr,
    },
    national: national ? { fixture: fixtureView(state, national), weather: weatherOf(state, national), video: true } : null,
    nationalOffer: offer ? { nation: state.nations[offer.nation]!.name, days: Math.max(0, offer.until - state.today) } : null,
  };
}
