/** Kadro, oyuncu detayı ve oyuncu arama görünümleri. */

import { isFiller } from '../intl/filler';
import { recallState, type RecallState } from '../youth/recall';
import { ageOn } from '../core/gameDate';
import { EngineError } from '../model/errors';
import { POS_COMPETENT, POS_COUNT } from '../model/attrs';
import { BALANCE } from '../balance';
import { continentalCupOf, euroListOpen, shownKind } from '../comp/cup';
import { contListRule } from '../comp/ruleBook';
import { wageBill } from '../finance/finance';
import { EXTERNAL_OWNER, type Club, type ContractTerms, type GameState, type Player, type PlayerSeasonLine, type PlayerStats, type SquadRole } from '../model/state';
import { GROUP_OF_POS, groupOf } from '../player/groups';
import { bestPosition, ratingAt } from '../player/rating';
import { activeBan, SCOPE_LEAGUE } from '../player/stats';
import { marketContext, valueBand, valueChangeOf, type ValueChange } from '../player/value';
import { ROLES, ROLES_BY_POS } from '../tactics/roles';
import { agentFee, isInterested, nextWageStep, renewalRole, shownRole, signingEstimate } from '../transfer/contract';
import { askingPrice, foreignCount, foreignLimit, hasForeignRoom, isWindowOpen, ownerOf } from '../transfer/market';
import { releaseCost } from '../transfer/offers';
import { rivalOpening } from '../transfer/rivals';
import { userAcquisition } from '../transfer/acquisition';
import { watcherIndex } from '../transfer/pricing';
import { findPlayer, squadOf } from '../world/lookup';
import { dealWageBasis, type WageBasis } from '../world/dealCost';
import {
  awayDays, clubRef, clubRefById, dateView, injuryView, joinName, playerRow, shownAttrs, toOverall, type ClubRef, type DateView,
  type InjuryView, type PlayerRow,
} from './common';
import { displayPlayerFull, searchAliases } from '../names/active';
import { playerDataView, playerLabelsView, type PlayerDataView, type PlayerLabelsView } from './data';
import type { DataLabel } from '../datapack/provenance';
import { archetypeOf } from '../player/archetypes';
import { askView, type AskView } from './price';
import { sellOnDues, type SellOnClauseView } from './sellOn';
import { dealActionView, type DealActionView } from './dealAction';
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
  /** Kulübün ülkesi (`PlayerRow.nation` ile aynı kod): başka ülkeden oyuncu yabancı sayılır. */
  nation: string;
  /**
   * Kadro planı (oyuncu) ve onu aşan geçici fazla (V4): sezon başında başka kulübe geçmek üzere olan ya da henüz
   * gönderilmemiş oyuncular. Tescil sayımlarından (yabancı sınırı, kıta listesi) ayrı bir sayıdır.
   */
  plan: number;
  surplus: number;
  /** A takım kadro üst sınırı (rezervden çıkarma bunun altında olmalı). */
  max: number;
  /** Rezerv (kadro dışı) oyuncular (yalnız kendi kulüp; `club.reserve`, A takıma çıkarılabilir). Anahtar `reserveList`: `reserve` adı sızıntı taramasında yasaktır. */
  reserveList: PlayerRow[];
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
    nation: state.nations[club.nation]?.code ?? '',
    plan: BALANCE.world.squadSize,
    max: BALANCE.transfer.squadMax,
    surplus: Math.max(0, club.squad.length - BALANCE.world.squadSize),
    reserveList: club.id === state.user.clubId ? [...club.reserve].sort((a, b) => b.ca - a.ca || a.id - b.id).map((p) => playerRow(state, p)) : [],
  };
}

export interface HistoryLineView extends PlayerSeasonLine {
  club: string;
}

/** Bu sezonun kulüp + yarışma satırı. */
export interface CompLineView {
  club: string;
  /** 0 lig; kupalarda gösterilen kupa türü (`shownKind`) + 1. */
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

/** Değer değişiminin açıklaması (`player/value.ts valueChangeOf`). */
export type ValueWhyView = ValueChange;

export interface PlayerView {
  id: number;
  first: string;
  last: string;
  /** Resmi tam ad: yalnız gerçek isim modunda ve paket verdiyse (profil ayrıntısında "Tam adı"). */
  fullName?: string;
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
  /** Aynı güçlerin üst ucu (genel güçle aynı genişlik, en çok 99); tanınan oyuncuda `posOvr` ile aynı. */
  posOvrHi: number[];
  bestPos: number;
  /** Asıl mevkisi dışında oynayabildiği mevkiler, yatkınlık sırasıyla (`PlayerRow.also`). */
  also: number[];
  /**
   * Asıl mevkinin rollerine uygunluk 1..99 (rolün kilit özelliklerinin ortalaması, genel güçle aynı ölçekte;
   * en uygun rol başta). Genel güç mevkiye, bu ise role bakar: aynı genel güçte iki oyuncu ayrı rollere uyar.
   * Sisli oyuncuda genel güçle aynı kadar kaydırılır; `hi` üst uçtur (en çok 99).
   */
  roleFits: { role: string; fit: number; hi: number }[];
  /**
   * Alışkanlıklar (HABIT_KEYS indeksleri, V3). Oyuncu yeterince tanınmıyorsa (`habit.knownToSee` altında) null.
   * `habitTrain`: kendi oyuncusunda süren alışkanlık çalışması.
   */
  habits: number[] | null;
  habitTrain: { habit: number; learn: boolean; progress: number } | null;
  /**
   * Rol tipi ve alışkanlıkların dayanağı (V4 A3); alışkanlıklar görünmüyorsa null. `arch`: taşıdığı alışkanlıklardan
   * okunan arketip (yoksa null). `label`: başlangıç alışkanlıklarının nereden geldiği (istatistikten hesap, editör
   * tahmini ya da model tahmini); `ev` kanıt türleri, `conf` güven (2 orta, 3 yüksek; model tahmininde null).
   * `changed`: başlangıç profili antrenmanla değişti.
   */
  profile: ProfileView | null;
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
  /**
   * V4.1: değer neden değişti — sezon başındaki kayda göre (sezon başından beri değişmediyse geçen sezonun değişimi),
   * işaretli para katkılı en çok birkaç etken ve kalanların toplamı. Anahtarlar `VALUE_PARTS`; kayıt yoksa null.
   */
  valueWhy: ValueWhyView | null;
  /** Gerçekleşen kulüp değişiklikleri, en yenisi başta: ödenen bedel ve o günkü piyasa tahmini. */
  deals: DealView[];
  /** Bugünkü sahibinden sonraki satışında başka kulübe gidecek paylar (yalnız kullanıcının kulübü taraf olduğunda). */
  sellOn: SellOnClauseView[];
  /** Bu sezonun emsalleri: aynı mevki grubunda, yakın yaş ve güçte bonservisli transferler (en çok 3). */
  comparables: { name: string; age: number; fee: number; day: DateView }[];
  /** Veri künyesi: hangi alan doğrulanmış, hangisi tahmin; açıklanan sözleşme. Üretilen oyuncuda null. */
  data: PlayerDataView | null;
  /** Alan bazında veri etiketleri (açıklanmış / istatistikten / editör / model / bilinmiyor); değer taşımaz. */
  labels: PlayerLabelsView;
  listed: boolean;
  keep: boolean;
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
    /** Küme düşme maddesi (V4.1 / EKONOMI-2): düşmede ücret indirimi yüzdesi; 0 = madde yok. */
    relCut: number;
    /** Sözleşme veri paketindeki açıklanan sözleşmenin kendisi mi; primler de açıklamadan mı (değilse oyunun tahmini). */
    disclosed: boolean;
    bonusDisclosed: boolean;
    /** Açıklanan ücretin dayanağı (V4.1 W2): kesin brüt, kurla çevrilmiş ya da varsayımlı; açıklanmış ücret yoksa null. Yalnız `exactGross` "gerçek" sayılır. */
    wageBasis: WageBasis | null;
} | null;
  /**
   * Kiralıksa: sahibi kulüp, bitiş, kiralayanın maaş payı (%) ve satın alma opsiyonu (0 = yok). Sahibi dünyada
   * değilse `from` null, `owner` sahibin paketteki adıdır (bilinmiyorsa null).
   */
  loan: { from: ClubRef | null; owner: string | null; until: DateView; share: number; option: number } | null;
  /** Kiraya verdiğin oyuncuyu geri çağırma: neden (kadroda kriz / az süre) ve engel; senin kiralığın değilse null. */
  recall: RecallState | null;
  /** Gelecek sezon için ön anlaşma imzaladığı kulüp. */
  pre: ClubRef | null;
  stats: PlayerStats;
  /** Bu sezonun dökümü: forması giyilen kulüp ve yarışma başına bir satır (lig önce). */
  lines: CompLineView[];
  history: HistoryLineView[];
  shortlisted: boolean;
  /** Kullanıcının bu oyuncu için süren teklifi (yoksa 0). */
  offerId: number;
  /** Oyuncu ekranının işlem çubuğu: bugün hangi transfer işlemi var, düğme kapalıysa neden. */
  deal: DealActionView;
  /** Transfer bilgileri (kendi oyuncusu değilse). */
  market: {
    asking: number;
    /** İstenen bedelin dökümü (tahmin × çarpanlar), satıcının yedek payı ve satmama nedeni. */
    price: AskView | null;
    /**
     * Görüşme öncesi ücret tahmini (W1b, `signingEstimate`; masa ve süzgeçle aynı): `wageDemand` üst uç (bu rolde ilk
     * turda imzalatan haftalık karşılık), `wageLow` taban (kişilik ortalama), `ask` üst uca yükseltilmiş standart şartlar,
     * `byRole` rol başına üst uç (`SquadRole` sırası; formda rol değişince gösterilen talep).
     */
    wageDemand: number;
    wageLow: number;
    ask: ContractTerms;
    byRole: number[];
    /**
     * Bedelde anlaşılan oyuncunun masasındaki canlı rakip paketler; yoksa null. `ask`: formun başlangıcı (oyuncunun o turdaki
     * talebi rakipleri geçmiyorsa onları geçen paket, `rivalOpening`); `beats` false: makul hiçbir paket yetmiyor.
     */
    rival: { clubs: number; ask: ContractTerms; beats: boolean } | null;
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
  /** Yenileme: `market` ile aynı tahmin (üst uç `demand`, taban `wageLow`, rol başına üst uç `byRole`). */
  renewal: { demand: number; wageLow: number; ask: ContractTerms; byRole: number[]; releaseCost: number; cooldown: boolean } | null;
}

/** Kıta kupası kaydı açısından bu alım: 0 engel yok, 1 liste dolu, 2 liste kapalı (bkz. `PlayerView.market.euro`). */
export function euroRegistration(state: GameState, club: Club, p: Player): number {
  const cup = continentalCupOf(state, club.id);
  if (club.euro.length === 0 || !cup) return 0;
  if (ageOn(p.birth, state.today) <= BALANCE.cup.listYouthAge) return 0;
  if (!euroListOpen(state, club)) return 2;
  return club.euro.filter((id) => club.squad.includes(id)).length >= contListRule(cup).max ? 1 : 0;
}

function compLines(state: GameState, p: Player): CompLineView[] {
  return p.lines
    .filter((line) => line.stats.apps + line.stats.subs > 0)
    .map((line) => {
      const cup = line.scope === SCOPE_LEAGUE ? undefined : state.cups[line.comp];
      return {
        club: clubRefById(state, line.club)?.name ?? '',
        scope: cup ? shownKind(state, cup) + 1 : line.scope,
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

/** Oyuncunun sonraki satışına bağlı paylar: kendi oyuncumuzda ödeyeceğimiz, eski oyuncumuzda alacağımız. */
function sellOnOf(state: GameState, p: Player, user: number): SellOnClauseView[] {
  const owner = ownerOf(p);
  if (owner === null) return [];
  const dues = sellOnDues(state, p.id, owner);
  return owner === user ? dues : dues.filter((d) => d.club.id === user);
}

/** Oyuncu ekranının verisi: oyuncu gitmişse (rezerve indi, futbolu bıraktı, oyundan ayrıldı) `view` null'dur. */
export interface PlayerPageView {
  view: PlayerView | null;
  /** Kullanıcının rezerv listesinde mi (rezerv oyuncusunun ayrı ekranı yoktur, işlemleri Kadro ekranındadır). */
  inReserve: boolean;
}

export function playerPageView(state: GameState, id: number): PlayerPageView {
  if (!isFiller(id) && findPlayer(state, id)) return { view: playerView(state, id), inReserve: false };
  return { view: null, inReserve: state.clubs[state.user.clubId]!.reserve.some((r) => r.id === id) };
}

export function playerView(state: GameState, id: number): PlayerView {
  const p = isFiller(id) ? undefined : findPlayer(state, id);
  if (!p) throw new EngineError('game.badCommand', { reason: 'noPlayer' });
  const row = playerRow(state, p);
  const userClub = state.clubs[state.user.clubId]!;
  const own = p.clubId === userClub.id;
  const owned = ownerOf(p) === userClub.id;
  const signing = owned ? null : signingEstimate(state, p, userClub);
  const talking = owned ? undefined : state.transfers.offers.find((o) => o.player === id && o.from === userClub.id && o.status === 'agreed');
  const renewing = owned ? signingEstimate(state, p, userClub, renewalRole(state, p, userClub)) : null;
  const cooldown = state.transfers.offers.some(
    (o) => o.player === id && o.from === userClub.id && o.status === 'rejected' && o.talks !== null && o.talks.patience === 0 &&
      state.today - o.day < BALANCE.contract.cooldownDays,
  );
  const c = p.contract;
  const posOvr: number[] = [];
  // Sisli oyuncuda mevki güçleri de genel güçle aynı kadar kaydırılır.
  const shift = toOverall(ratingAt(p.attrs, p.pos, row.positions[0]!)) - row.ovr;
  for (let pos = 0; pos < POS_COUNT; pos++) posOvr.push(Math.max(1, toOverall(ratingAt(p.attrs, p.pos, pos)) - shift));
  // Üst uç genel güç aralığının genişliği kadar yukarıdadır ve ölçeğin tepesini (99) aşmaz.
  const upper = (value: number) => Math.min(99, value + row.ovrHi - row.ovr);
  const fog = fogFor(state, p, 'attrs');
  const attrs: number[] = [];
  const attrsHi: number[] = [];
  for (const value of shownAttrs(p)) {
    const [lo, hi] = fog.range(value, fog.width, 1, 20);
    attrs.push(lo);
    attrsHi.push(hi);
  }
  const market = marketContext(state);
  const band = valueBand(p, state.today, market);
  const why = valueChangeOf(state, p, market);
  const offer = state.transfers.offers.find(
    (o) => o.player === id && o.from === userClub.id && o.kind !== 'renew' && (o.status === 'pending' || o.status === 'countered' || o.status === 'agreed'),
  );
  const price = owned ? null : askView(state, p);
  const canPre = c !== null && p.clubId !== null && p.loan === null && p.pre === null && c.option === 0 && c.end - state.today <= BALANCE.transfer.preContractDays;
  return {
    id: p.id,
    first: p.first,
    last: p.last,
    ...(displayPlayerFull(p.id) !== undefined ? { fullName: displayPlayerFull(p.id)! } : {}),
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
    posOvrHi: posOvr.map(upper),
    bestPos: row.positions[0]!,
    also: row.also,
    habits: own || row.known >= BALANCE.habit.knownToSee ? [...p.habits] : null,
    habitTrain: own && p.habitTrain ? { ...p.habitTrain, progress: Math.floor(p.habitTrain.progress) } : null,
    profile: own || row.known >= BALANCE.habit.knownToSee ? profileView(p, row.positions[0]!) : null,
    personality: own || row.known >= BALANCE.personality.knownToSee ? personalityValues(p).map((v) => traitBand(v)) : null,
    roleFits: (ROLES_BY_POS[row.positions[0]!] ?? [])
      .map((index) => {
        const role = ROLES[index]!;
        let sum = 0;
        for (const k of role.keyAttrs) sum += p.attrs[k]!;
        const fit = Math.max(1, toOverall(sum / role.keyAttrs.length) - shift);
        return { role: role.key, fit, hi: upper(fit) };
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
    valueWhy: why ? { ...why, reasons: why.reasons.map((r) => ({ key: r.key, amount: r.amount })) } : null,
    deals: p.deals
      .map((d) => ({
        day: dateView(d.day), from: clubRefById(state, d.from), to: clubRefById(state, d.to), fee: d.fee, kind: d.kind, value: d.value,
        upfront: d.fee - d.later, later: d.later, months: d.months, bonus: d.bonus, sellOn: d.sellOn,
      }))
      .reverse(),
    sellOn: sellOnOf(state, p, userClub.id),
    comparables: comparablesOf(state, p, toOverall(ratingAt(p.attrs, p.pos, bestPosition(p.attrs, p.pos)))),
    data: playerDataView(p, state),
    labels: playerLabelsView(p, state),
    listed: p.listed,
    keep: p.keep === true,
    forLoan: p.forLoan,
    contract: c
      ? {
          wage: c.wage, end: dateView(c.end), role: shownRole(p, state.today), clause: c.clause ?? 0, signing: c.signing, appFee: c.appFee, goalBonus: c.goalBonus,
          wageSeason: c.wageSeason, steps: c.steps.map((step) => ({ ...step })), next: nextWageStep(c, state.season),
          agentBp: c.agentBp, agentFee: agentFee(c), option: c.option, relCut: c.relCut, disclosed: c.disclosed && p.data?.deal?.cost != null,
          bonusDisclosed: c.disclosed && (p.data?.deal?.appFee != null || p.data?.deal?.goalBonus != null),
          wageBasis: c.disclosed && p.data?.deal?.cost != null ? dealWageBasis(p.data.deal) : null,
        }
      : null,
    loan: p.loan
      ? {
          from: p.loan.from === EXTERNAL_OWNER ? null : clubRefById(state, p.loan.from), owner: p.loan.owner, until: dateView(p.loan.until),
          share: p.loan.share, option: p.loan.option,
        }
      : null,
    recall: recallState(state, p),
    pre: p.pre ? clubRefById(state, p.pre.club) : null,
    stats: { ...p.stats },
    lines: compLines(state, p),
    history: p.history.map((h) => ({ ...h, club: clubRefById(state, h.clubId)?.name ?? '' })).reverse(),
    shortlisted: state.transfers.shortlist.includes(id),
    offerId: offer?.id ?? 0,
    deal: dealActionView(state, p, offer?.id ?? 0, price?.notForSale != null, canPre),
    market: owned
      ? null
      : {
          // Görünen "kulübün istediği" satıcının kullanıcıya açılış talebidir (V4 fiyat modeli); satıcısı yoksa durağan talep.
          asking: price?.price ?? askingPrice(state, p),
          price,
          // Görüşme öncesi tahmin (saklı kişilik ortalama sayılır; gerçek taban görüşmede ortaya çıkar, R1b-K1).
          // W1b: masa ve süzgeçle aynı tahmin (`signingEstimate`): taban (kişilik ortalama) ve üst uç; formun başlangıcı üst uç.
          wageDemand: signing!.high,
          wageLow: signing!.low,
          ask: signing!.terms,
          byRole: ROLE_LIST.map((r) => signingEstimate(state, p, userClub, r).high),
          rival: talking ? rivalOpening(state, talking, p, talking.talks?.ask ?? signing!.terms) : null,
          interested: isInterested(state, p, userClub),
          windowOpen: isWindowOpen(state),
          canPre,
          cooldown,
          foreignFull: !hasForeignRoom(state, userClub, p),
          euro: euroRegistration(state, userClub, p),
        },
    renewal: owned
      ? {
          demand: renewing!.high,
          wageLow: renewing!.low,
          ask: renewing!.terms,
          byRole: ROLE_LIST.map((r) => signingEstimate(state, p, userClub, r).high),
          releaseCost: releaseCost(state, p),
          cooldown,
        }
      : null,
  };
}

/** Sözleşme rolleri (`SquadRole`). */
const ROLE_LIST: SquadRole[] = [0, 1, 2, 3, 4];

export interface SearchArgs {
  text?: string;
  /** Mevki grubu: 0 kaleci, 1 stoper, 2 bek, 3 merkez orta saha, 4 kanat, 5 forvet. */
  group?: number;
  /** Tek tek mevkiler (POS indeksleri): asıl mevkisi bunlardan biri olanlar. Boş ya da yoksa süzülmez. */
  positions?: number[];
  /** `positions` ile: oynayabildiği mevkiler de sayılır (yatkınlık ≥ POS_COMPETENT). */
  playable?: boolean;
  maxAge?: number;
  minOvr?: number;
  maxValue?: number;
  /**
   * Bütçeme uyanlar: transfer masasıyla aynı maliyet hesabı (`userAcquisition`, transfer/acquisition.ts): satıcının
   * kullanıcıya açılış talebi transfer bütçesini (serbest oyuncuda bonservis yoktur), açılış sözleşme talebinin haftalık
   * yükü maaş boşluğunu aşmayan ve satılık olan (serbestse kulübe gelmeyi reddetmeyen) oyuncular.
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

/**
 * Arama katlaması: Türkçe yerel ayarla küçük harf, sonra aksan işaretleri atılır ve noktasız ı = i sayılır
 * ("serne" → "Serné", "ISIK" → "ışık"). Aranan metin ve aranan ad aynı katlamadan geçer.
 */
export const fold = (text: string): string =>
  text.toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}+/gu, '').replace(/ı/g, 'i').normalize('NFC');

/** Gösterilen ad (gerçek modda gerçek ad) ile gösterim bağlamının verdiği takma adlarda (kurgusal ad, resmi tam ad) arar. */
function matchesText(p: Player, text: string): boolean {
  if (fold(joinName(p.first, p.last)).includes(text)) return true;
  for (const alias of searchAliases(p.id)) if (fold(alias).includes(text)) return true;
  return false;
}

/** Asıl mevkisi (`playable` ise oynayabildiği mevkilerden biri) aranan mevkilerin içinde mi. */
function playsAt(p: Player, wanted: readonly number[], playable: boolean): boolean {
  return wanted.includes(bestPosition(p.attrs, p.pos)) || (playable && wanted.some((pos) => (p.pos[pos] ?? 0) >= POS_COMPETENT));
}

export function searchView(state: GameState, args: SearchArgs): SearchView {
  const user = state.user.clubId;
  const text = args.text ? fold(args.text.trim()) : '';
  const shortlist = new Set(state.transfers.shortlist);
  const club = state.clubs[user]!;
  const home = club.nation;
  // Satıcının kayıtlı talip sayımı için izleme dizini bir kez kurulur (her aday için kulüpler taranmaz).
  const watchers = args.affordable ? watcherIndex(state) : undefined;
  const wanted = args.positions && args.positions.length > 0 ? args.positions : null;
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
    if (wanted && !playsAt(p, wanted, args.playable === true)) continue;
    if (text.length > 0 && !matchesText(p, text)) continue;
    // Pahalı denetim en sonda: transfer masasıyla aynı maliyet hesabı.
    if (args.affordable) {
      if (p.clubId === null && !isInterested(state, p, club)) continue;
      const cost = userAcquisition(state, p, { watchers });
      if (!cost || cost.refuse !== null || !cost.fitsBudget || !cost.fitsWage) continue;
    }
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

/**
 * Alışkanlıkların dayanak etiketi: kaynakta yazılı oyun tarzı (`cited`), istatistikten hesap (`computed`), editör
 * tahmini (`editor`) ya da tohumdan üretilmiş model tahmini (`model`).
 */
export type ProfileLabel = 'cited' | Extract<DataLabel, 'computed' | 'editor' | 'model'>;

export interface ProfileView {
  arch: string | null;
  label: ProfileLabel;
  ev: string[];
  conf: number | null;
  changed: boolean;
  /** Yalnız kaynaklı profilde: yüksek güvenli alışkanlık sayısı, kariyer başındaki alışkanlık sayısı, atıflanan sürüm sayısı. */
  high?: number;
  total?: number;
  cites?: number;
}

/** Rol tipi ve alışkanlıkların dayanağı (alışkanlıkların görünür olduğu durumda çağrılır). */
function profileView(p: Player, pos: number): ProfileView {
  const mark = p.data?.prof;
  const changed = mark !== undefined && (mark.habits.length !== p.habits.length || mark.habits.some((h) => !p.habits.includes(h)));
  const view: ProfileView = {
    arch: archetypeOf(p.habits, pos),
    label: mark ? (mark.basis === 'stats' ? 'computed' : mark.basis === 'cited' ? 'cited' : 'editor') : 'model',
    ev: mark ? mark.ev.slice() : [],
    conf: mark ? mark.conf : null,
    changed,
  };
  if (mark?.basis === 'cited') {
    view.high = (mark.hc ?? []).filter((c) => c === 3).length;
    view.total = mark.habits.length;
    view.cites = mark.cites ?? 0;
  }
  return view;
}
