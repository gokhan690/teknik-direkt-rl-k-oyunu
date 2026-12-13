/** Kadro, oyuncu detayı ve oyuncu arama görünümleri. */

import { ageOn } from '../core/gameDate';
import { EngineError } from '../model/errors';
import { POS_COUNT } from '../model/attrs';
import { BALANCE } from '../balance';
import { continentalCupOf, euroListOpen } from '../comp/cup';
import { wageBill } from '../finance/finance';
import { EXTERNAL_OWNER, type Club, type ContractTerms, type GameState, type Player, type PlayerSeasonLine, type PlayerStats } from '../model/state';
import { GROUP_OF_POS, groupOf } from '../player/groups';
import { bestPosition, ratingAt } from '../player/rating';
import { activeBan, SCOPE_LEAGUE } from '../player/stats';
import { marketContext, valueBand } from '../player/value';
import { ROLES, ROLES_BY_POS } from '../tactics/roles';
import { agentFee, isInterested, nextWageStep, openingAsk, reservationFor, standardTerms, wageDemandFor } from '../transfer/contract';
import { askingPrice, foreignCount, foreignLimit, hasForeignRoom, isWindowOpen, ownerOf } from '../transfer/market';
import { releaseCost } from '../transfer/offers';
import { findPlayer, squadOf } from '../world/lookup';
import {
  awayDays, clubRef, clubRefById, dateView, injuryView, playerRow, shownAttrs, toOverall, type ClubRef, type DateView,
  type InjuryView, type PlayerRow,
} from './common';
import { playerDataView, type PlayerDataView } from './data';
import { askView, type AskView } from './price';
import { fogFor } from './fog';
import { band as traitBand, personalityValues } from '../player/personality';

export interface SquadView {
  club: ClubRef;
  own: boolean;
  players: PlayerRow[];
  wageBill: number;
  wageBudget: number;
  /** Yabancı oyuncu sayısı ve ülkenin sınırı (0 = sınır yok). */
  foreign: number;
  foreignLimit: number;
}

export function squadView(state: GameState, clubId?: number): SquadView {
  const club = state.clubs[clubId ?? state.user.clubId];
  if (!club) throw new EngineError('game.badCommand', { reason: 'noClub' });
  const players = squadOf(state, club).map((p) => playerRow(state, p));
  // Varsayılan sıra: ilk 11, yedekler, kadro dışı; içinde mevki ve güç.
  players.sort((a, b) => a.lineup - b.lineup || a.positions[0]! - b.positions[0]! || b.ovr - a.ovr || a.id - b.id);
  return {
    club: clubRef(club),
    own: club.id === state.user.clubId,
    players,
    wageBill: wageBill(state, club),
    wageBudget: club.fin.wageBudget,
    foreign: foreignCount(state, club),
    foreignLimit: foreignLimit(state, club),
  };
}

export interface HistoryLineView extends PlayerSeasonLine {
  club: string;
}

/** Bu sezonun kulüp + yarışma satırı. */
export interface CompLineView {
  club: string;
  /** 0 lig; kupalarda kupa türü + 1. */
  scope: number;
  /** Ligde lig adı; kupada boş (ad, türden ve ülkeden çevrilir). */
  name: string;
  /** Ulusal kupalarda ülke adı; yoksa boş. */
  nationName: string;
  stats: PlayerStats;
}

export interface DealView {
  day: DateView;
  from: ClubRef | null;
  to: ClubRef | null;
  fee: number;
  kind: string;
  /** İşlem günündeki piyasa tahmini. */
  value: number;
  /** Kalemler: peşin ödenen, taksitli tutar ve taksit sayısı (ikisi `fee` toplamını verir); koşullu maç bonusu ve satış payı (%). */
  upfront: number;
  later: number;
  months: number;
  bonus: number;
  sellOn: number;
}

export interface PlayerView {
  id: number;
  first: string;
  last: string;
  age: number;
  birth: DateView;
  nation: string;
  nationName: string;
  height: number;
  weight: number;
  foot: number;
  club: ClubRef | null;
  own: boolean;
  /** Kullanıcının oyuncu hakkındaki bilgisi 0..100 ve süren gözlem görevi var mı. */
  known: number;
  scouted: boolean;
  /** Bireysel antrenman odağı (0 yok, 1 teknik, 2 zihinsel, 3 fiziksel). */
  focus: number;
  /** ATTR sırasıyla görünen özellikler 1..20; az tanınan oyuncuda `attrs`–`attrsHi` aralığı. */
  attrs: number[];
  attrsHi: number[];
  /** POS sırasıyla mevki yatkınlığı 0..20. */
  positions: number[];
  /** POS sırasıyla o mevkideki genel güç 1..99. */
  posOvr: number[];
  bestPos: number;
  /**
   * Asıl mevkinin rollerine uygunluk 1..99 (rolün kilit özelliklerinin ortalaması, genel güçle aynı ölçekte;
   * en uygun rol başta). Genel güç mevkiye, bu ise role bakar: aynı genel güçte iki oyuncu ayrı rollere uyar.
   * Sisli oyuncuda genel güçle aynı kadar kaydırılır.
   */
  roleFits: { role: string; fit: number }[];
  /**
   * Alışkanlıklar (HABIT_KEYS indeksleri, V3). Oyuncu yeterince tanınmıyorsa (`habit.knownToSee` altında) null.
   * `habitTrain`: kendi oyuncusunda süren alışkanlık çalışması.
   */
  habits: number[] | null;
  habitTrain: { habit: number; learn: boolean; progress: number } | null;
  /**
   * Kişilik (V3): `CatalogView.personality` sırasıyla on iki özelliğin bandı (0 düşük, 1 orta, 2 yüksek). Değerin
   * kendisi gizlidir; kendi oyuncusunda ve yeterince tanınan (`personality.knownToSee`) oyuncuda görünür, yoksa null.
   */
  personality: number[] | null;
  caps: number;
  intGoals: number;
  ovr: number;
  ovrHi: number;
  pot: number;
  potHi: number;
  cond: number;
  sharp: number;
  morale: number;
  /** Son maç puanları ×10. */
  form: number[];
  injury: InjuryView | null;
  /** Milli takım izninden dönmesine kalan gün (izinde değilse 0). */
  away: number;
  /** Sıradaki maçta geçerli ceza (maç sayısı). */
  susp: number;
  /** Kapsama göre kalan ceza: [lig, ulusal kupalar, kıta kupaları]. */
  bans: number[];
  /** Piyasa tahmini ve güven aralığı (genç ve az süre almış oyuncuda geniş). İstenen bedel ve gerçekleşen işlemler ayrıdır. */
  value: number;
  valueLo: number;
  valueHi: number;
  /** Gerçekleşen kulüp değişiklikleri, en yenisi başta: ödenen bedel ve o günkü piyasa tahmini. */
  deals: DealView[];
  /** Bu sezonun emsalleri: aynı mevki grubunda, yakın yaş ve güçte bonservisli transferler (en çok 3). */
  comparables: { name: string; age: number; fee: number; day: DateView }[];
  /** Veri künyesi: hangi alan doğrulanmış, hangisi tahmin; açıklanan sözleşme. Üretilen oyuncuda null. */
  data: PlayerDataView | null;
  listed: boolean;
  forLoan: boolean;
  /**
   * Yürürlükteki sözleşme: kadro, finans, transfer ve bütçe hesaplarının okuduğu kayıtla aynıdır. Kalemler ayrıdır:
   * `wage` bu sezonun haftalık brüt ücreti (kulübün maaş maliyeti), `steps` sezona göre tarife (boş = sabit ücret),
   * `next` gelecek sezon devrinde geçilecek ücret, `signing` imzada bir kez ödenen para (yeniden ödenmez), primler,
   * menajer ücreti (pay ve haftalık karşılığı; maaştan ayrı gider) ve kulübün uzatma opsiyonu (yıl).
   */
  contract: {
    wage: number; end: DateView; role: number; clause: number; signing: number; appFee: number; goalBonus: number;
    wageSeason: number;
    steps: { season: number; wage: number }[];
    next: { season: number; wage: number } | null;
    agentBp: number;
    agentFee: number;
    option: number;
    /** Sözleşme veri paketindeki açıklanan sözleşmenin kendisi mi; primler de açıklamadan mı (değilse oyunun tahmini). */
    disclosed: boolean;
    bonusDisclosed: boolean;
} | null;
  /**
   * Kiralıksa: sahibi kulüp, bitiş, kiralayanın maaş payı (%) ve satın alma opsiyonu (0 = yok). Sahibi dünyada
   * değilse `from` null, `owner` sahibin paketteki adıdır (bilinmiyorsa null).
   */
  loan: { from: ClubRef | null; owner: string | null; until: DateView; share: number; option: number } | null;
  /** Gelecek sezon için ön anlaşma imzaladığı kulüp. */
  pre: ClubRef | null;
  stats: PlayerStats;
  /** Bu sezonun dökümü: forması giyilen kulüp ve yarışma başına bir satır (lig önce). */
  lines: CompLineView[];
  history: HistoryLineView[];
  shortlisted: boolean;
  /** Kullanıcının bu oyuncu için süren teklifi (yoksa 0). */
  offerId: number;
  /** Transfer bilgileri (kendi oyuncusu değilse). */
  market: {
    asking: number;
    /** İstenen bedelin dökümü (tahmin × çarpanlar), satıcının yedek payı ve satmama nedeni. */
    price: AskView | null;
    /** Oyuncunun beklediği haftalık karşılık ve görüşmeyi açacağı tahmini talep. */
    wageDemand: number;
    ask: ContractTerms;
    interested: boolean;
    windowOpen: boolean;
    /** Sözleşmesi bitmek üzere: gelecek sezon için ön anlaşma yapılabilir. */
    canPre: boolean;
    /** Görüşmeden kalktı; bir süre yeniden görüşmez. */
    cooldown: boolean;
    /** Yabancı oyuncu sınırı dolu: bu oyuncu kadroya katılamaz. */
    foreignFull: boolean;
    /**
     * Kıta kupası kaydı: 0 engel yok (kulüp kupada değil, liste açık ve yer var ya da oyuncu genç), 1 liste dolu
     * (oyuncuyu kupada oynatmak için listeden biri çıkmalı), 2 liste kapalı (oyuncu gelecek transfer dönemine kadar
     * kıta kupasında oynayamaz).
     */
    euro: number;
  } | null;
  /** Kendi oyuncusu için: yenileme beklentisi ve fesih bedeli. */
  renewal: { demand: number; ask: ContractTerms; releaseCost: number; cooldown: boolean } | null;
}

/** Kıta kupası kaydı açısından bu alım: 0 engel yok, 1 liste dolu, 2 liste kapalı (bkz. `PlayerView.market.euro`). */
export function euroRegistration(state: GameState, club: Club, p: Player): number {
  if (club.euro.length === 0 || !continentalCupOf(state, club.id)) return 0;
  if (ageOn(p.birth, state.today) <= BALANCE.cup.listYouthAge) return 0;
  if (!euroListOpen(state, club)) return 2;
  return club.euro.filter((id) => club.squad.includes(id)).length >= BALANCE.cup.listSize ? 1 : 0;
}

function compLines(state: GameState, p: Player): CompLineView[] {
  return p.lines
    .filter((line) => line.stats.apps + line.stats.subs > 0)
    .map((line) => {
      const cup = line.scope === SCOPE_LEAGUE ? undefined : state.cups[line.comp];
      return {
        club: clubRefById(state, line.club)?.name ?? '',
        scope: line.scope,
        name: line.scope === SCOPE_LEAGUE ? (state.comps[line.comp]?.name ?? '') : '',
        nationName: cup && cup.nation >= 0 ? state.nations[cup.nation]!.name : '',
        stats: { ...line.stats },
      };
    })
    .sort((a, b) => a.scope - b.scope);
}

/** Emsal transferler: bu sezon, aynı mevki grubu, en çok 3 yaş ve 5 güç puanı farkla, bonservisli. */
function comparablesOf(state: GameState, p: Player, ovr: number): PlayerView['comparables'] {
  const group = groupOf(p);
  const age = ageOn(p.birth, state.today);
  const found: PlayerView['comparables'] = [];
  for (let i = state.transfers.history.length - 1; i >= 0 && found.length < 3; i--) {
    const t = state.transfers.history[i]!;
    if (t.kind !== 'transfer' || t.fee <= 0 || t.player === p.id) continue;
    const other = findPlayer(state, t.player);
    if (!other || groupOf(other) !== group) continue;
    const otherAge = ageOn(other.birth, state.today);
    const otherOvr = toOverall(ratingAt(other.attrs, other.pos, bestPosition(other.attrs, other.pos)));
    if (Math.abs(otherAge - age) > 3 || Math.abs(otherOvr - ovr) > 5) continue;
    found.push({ name: t.name, age: otherAge, fee: t.fee, day: dateView(t.day) });
  }
  return found;
}

export function playerView(state: GameState, id: number): PlayerView {
  const p = findPlayer(state, id);
  if (!p) throw new EngineError('game.badCommand', { reason: 'noPlayer' });
  const row = playerRow(state, p);
  const userClub = state.clubs[state.user.clubId]!;
  const own = p.clubId === userClub.id;
  const owned = ownerOf(p) === userClub.id;
  const cooldown = state.transfers.offers.some(
    (o) => o.player === id && o.from === userClub.id && o.status === 'rejected' && o.talks !== null && o.talks.patience === 0 &&
      state.today - o.day < BALANCE.contract.cooldownDays,
  );
  const c = p.contract;
  const posOvr: number[] = [];
  // Sisli oyuncuda mevki güçleri de genel güçle aynı kadar kaydırılır.
  const shift = toOverall(ratingAt(p.attrs, p.pos, row.positions[0]!)) - row.ovr;
  for (let pos = 0; pos < POS_COUNT; pos++) posOvr.push(Math.max(1, toOverall(ratingAt(p.attrs, p.pos, pos)) - shift));
  const fog = fogFor(state, p, 'attrs');
  const attrs: number[] = [];
  const attrsHi: number[] = [];
  for (const value of shownAttrs(p)) {
    const [lo, hi] = fog.range(value, fog.width, 1, 20);
    attrs.push(lo);
    attrsHi.push(hi);
  }
  const band = valueBand(p, state.today, marketContext(state));
  const offer = state.transfers.offers.find(
    (o) => o.player === id && o.from === userClub.id && o.kind !== 'renew' && (o.status === 'pending' || o.status === 'countered' || o.status === 'agreed'),
  );
  return {
    id: p.id,
    first: p.first,
    last: p.last,
    age: row.age,
    birth: dateView(p.birth),
    nation: row.nation,
    nationName: state.nations[p.nation]?.name ?? '',
    height: p.height,
    weight: p.weight,
    foot: p.foot,
    club: row.club,
    own,
    known: row.known,
    scouted: state.scouting.missions.some((m) => m.kind === 0 && m.target === id),
    focus: p.focus,
    attrs,
    attrsHi,
    positions: [...p.pos],
    posOvr,
    bestPos: row.positions[0]!,
    habits: own || row.known >= BALANCE.habit.knownToSee ? [...p.habits] : null,
    habitTrain: own && p.habitTrain ? { ...p.habitTrain, progress: Math.floor(p.habitTrain.progress) } : null,
    personality: own || row.known >= BALANCE.personality.knownToSee ? personalityValues(p).map((v) => traitBand(v)) : null,
    roleFits: (ROLES_BY_POS[row.positions[0]!] ?? [])
      .map((index) => {
        const role = ROLES[index]!;
        let sum = 0;
        for (const k of role.keyAttrs) sum += p.attrs[k]!;
        return { role: role.key, fit: Math.max(1, toOverall(sum / role.keyAttrs.length) - shift) };
      })
      .sort((a, b) => b.fit - a.fit || (a.role < b.role ? -1 : 1)),
    caps: p.caps,
    intGoals: p.intGoals,
    ovr: row.ovr,
    ovrHi: row.ovrHi,
    pot: row.pot,
    potHi: row.potHi,
    cond: p.cond,
    sharp: p.sharp,
    morale: p.morale,
    form: [...p.form],
    injury: injuryView(state, p),
    away: awayDays(state, p),
    susp: activeBan(state, p),
    bans: [...p.susp],
    value: p.value,
    valueLo: band[0],
    valueHi: band[1],
    deals: p.deals
      .map((d) => ({
        day: dateView(d.day), from: clubRefById(state, d.from), to: clubRefById(state, d.to), fee: d.fee, kind: d.kind, value: d.value,
        upfront: d.fee - d.later, later: d.later, months: d.months, bonus: d.bonus, sellOn: d.sellOn,
      }))
      .reverse(),
    comparables: comparablesOf(state, p, toOverall(ratingAt(p.attrs, p.pos, bestPosition(p.attrs, p.pos)))),
    data: playerDataView(p, state),
    listed: p.listed,
    forLoan: p.forLoan,
    contract: c
      ? {
          wage: c.wage, end: dateView(c.end), role: c.role, clause: c.clause ?? 0, signing: c.signing, appFee: c.appFee, goalBonus: c.goalBonus,
          wageSeason: c.wageSeason, steps: c.steps.map((step) => ({ ...step })), next: nextWageStep(c, state.season),
          agentBp: c.agentBp, agentFee: agentFee(c), option: c.option, disclosed: c.disclosed && p.data?.deal?.cost != null,
          bonusDisclosed: c.disclosed && (p.data?.deal?.appFee != null || p.data?.deal?.goalBonus != null),
        }
      : null,
    loan: p.loan
      ? {
          from: p.loan.from === EXTERNAL_OWNER ? null : clubRefById(state, p.loan.from), owner: p.loan.owner, until: dateView(p.loan.until),
          share: p.loan.share, option: p.loan.option,
        }
      : null,
    pre: p.pre ? clubRefById(state, p.pre.club) : null,
    stats: { ...p.stats },
    lines: compLines(state, p),
    history: p.history.map((h) => ({ ...h, club: clubRefById(state, h.clubId)?.name ?? '' })).reverse(),
    shortlisted: state.transfers.shortlist.includes(id),
    offerId: offer?.id ?? 0,
    market: owned
      ? null
      : {
          asking: askingPrice(state, p),
          price: askView(state, p),
          wageDemand: reservationFor(state, p, userClub, standardTerms(state, p, userClub, 3)),
          ask: openingAsk(state, p, userClub, 3),
          interested: isInterested(state, p, userClub),
          windowOpen: isWindowOpen(state),
          canPre: c !== null && p.loan === null && p.pre === null && c.option === 0 && c.end - state.today <= BALANCE.transfer.preContractDays,
          cooldown,
          foreignFull: !hasForeignRoom(state, userClub, p),
          euro: euroRegistration(state, userClub, p),
        },
    renewal: owned
      ? {
          demand: reservationFor(state, p, userClub, standardTerms(state, p, userClub, 3, c?.role)),
          ask: openingAsk(state, p, userClub, 3),
          releaseCost: releaseCost(state, p),
          cooldown,
        }
      : null,
  };
}

export interface SearchArgs {
  text?: string;
  /** Mevki grubu: 0 kaleci, 1 stoper, 2 bek, 3 merkez orta saha, 4 kanat, 5 forvet. */
  group?: number;
  maxAge?: number;
  minOvr?: number;
  maxValue?: number;
  /**
   * Bütçeme uyanlar: değeri transfer bütçesini (serbest oyuncuda bonservis yoktur) ve kulübe göre haftalık maaş
   * beklentisi maaş payını (maaş bütçesi − maaş yükü) aşmayanlar.
   */
  affordable?: boolean;
  /** 'all' | 'free' | 'listed' | 'shortlist' */
  scope?: string;
  /** Uyruk: 'home' kulübün ülkesinden, 'foreign' yabancı. */
  origin?: string;
  /** 'ovr' | 'value' | 'age' | 'pot' */
  sort?: string;
  limit?: number;
}

export interface SearchView {
  rows: PlayerRow[];
  total: number;
  windowOpen: boolean;
}

const fold = (text: string) => text.toLocaleLowerCase('tr');

export function searchView(state: GameState, args: SearchArgs): SearchView {
  const user = state.user.clubId;
  const text = args.text ? fold(args.text.trim()) : '';
  const shortlist = new Set(state.transfers.shortlist);
  const club = state.clubs[user]!;
  const home = club.nation;
  const budget = Math.max(0, club.fin.transferBudget);
  const wageRoom = args.affordable ? club.fin.wageBudget - wageBill(state, club) : 0;
  const matches: Player[] = [];
  for (const p of state.players) {
    if (p.clubId === user) continue;
    if (args.scope === 'free' && p.clubId !== null) continue;
    if (args.scope === 'listed' && !p.listed) continue;
    if (args.scope === 'shortlist' && !shortlist.has(p.id)) continue;
    if (args.origin === 'home' && p.nation !== home) continue;
    if (args.origin === 'foreign' && p.nation === home) continue;
    if (args.maxValue !== undefined && p.value > args.maxValue) continue;
    if (args.maxAge !== undefined && ageOn(p.birth, state.today) > args.maxAge) continue;
    if (text.length > 0 && !fold(`${p.first} ${p.last}`).includes(text)) continue;
    // Pahalı denetim en sonda: maaş beklentisi kulübün ödeme gücüne ve oyuncunun şimdiki kulübüne göre hesaplanır.
    if (args.affordable && ((p.clubId !== null && p.value > budget) || wageDemandFor(state, p, club) > wageRoom)) continue;
    matches.push(p);
  }
  let rows = matches.map((p) => playerRow(state, p));
  if (args.group !== undefined) rows = rows.filter((r) => GROUP_OF_POS[r.positions[0]!] === args.group);
  if (args.minOvr !== undefined) rows = rows.filter((r) => r.ovrHi >= args.minOvr!);
  const sort = args.sort ?? 'ovr';
  rows.sort((a, b) => {
    if (sort === 'value') return b.value - a.value || a.id - b.id;
    if (sort === 'age') return a.age - b.age || b.ovr - a.ovr || a.id - b.id;
    if (sort === 'pot') return b.pot + b.potHi - a.pot - a.potHi || b.ovr - a.ovr || a.id - b.id;
    return b.ovr + b.ovrHi - a.ovr - a.ovrHi || a.value - b.value || a.id - b.id;
  });
  const limit = Math.max(1, Math.min(100, args.limit ?? 50));
  return { rows: rows.slice(0, limit), total: rows.length, windowOpen: isWindowOpen(state) };
}

