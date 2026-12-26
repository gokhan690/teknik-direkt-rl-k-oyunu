/**
 * Dünya sayımı: dünyadaki futbolcuların tek sorgudan sayımı. Başlangıç raporu (`npm run audit:data`) ve oyundaki
 * "Veri" ekranı aynı fonksiyonu okur; ayrı bir sayma kuralı yoktur.
 *
 * Her futbolcu tam bir kez sayılır: kiralık oyuncu yalnız forma giydiği kulüpte (`club`) sayılır, sahibinin
 * `loanedOut` listesi ayrıca toplanmaz. `loans` kiralıkların sayısıdır (bilgi satırı; toplama eklenmez).
 * Toplam = A takım + U19 + serbest; her biri adlı (pakette kaydı olan) ve üretilmiş olarak ayrılır.
 *
 * Dünyaya girmeyen paket kayıtları nedene göre ayrılır (`missing`): ülkesi ya da kıta havuzu bu dünyada yüklü değil,
 * kadro planına sığmayan tahminli ekleme (`capped`), eski kulübü pakette olmayan sonradan gelen (`abroad`) ve başlangıçta
 * bu dünyada olup sonradan ayrılan (`left`: emeklilik, yurt dışı; başlangıçta 0). Neden, dünya üretiminin kendi
 * kadrolarından okunan başlangıç durumundan (`world/startStatus.ts`) gelir. `pack = inWorld + Σ missing`.
 *
 * Yeni oyun ekranı aynı sayımı `censusPreview` ile, oyun kurulmadan önce aynı seçeneklerle kurulan dünyadan okur.
 */

import { BALANCE } from '../balance';
import type { Day } from '../core/gameDate';
import { packSquadTeams, type DataPack } from '../datapack/schema';
import { EXTERNAL_OWNER, type GameState, type Player } from '../model/state';
import { createGame, type NewGameOptions } from '../sim/newGame';
import { foreignCount, foreignLimit } from '../transfer/market';
import { packOf } from '../world/pack';
import { startStatus, type StartReason } from '../world/startStatus';

export interface CensusSplit {
  named: number;
  generated: number;
}

export interface CensusGroup {
  /** A takım kadrolarındaki futbolcular (kiralık gelenler dahil, kiralık gidenler gittikleri kulüpte). */
  club: CensusSplit;
  u19: CensusSplit;
  /** Rezerv (kadro dışı) listesindeki gerçek ve üretilmiş oyuncular. Anahtar `reserveGroup`: `reserve` adı saklı satıcı alanının adıdır ve sızıntı taramasında yasaktır. */
  reserveGroup: CensusSplit;
  /** Kiralık oynayanlar: sahibi dünyada olan ve dünyada olmayan (yurt dışı ya da yüklenmemiş kulüp). */
  loans: number;
  loansExternal: number;
  clubs: number;
}

/** Dünyaya girmeyen paket kaydının nedeni (sıra ekranda ve raporda aynı). */
export const CENSUS_MISSING = ['notLoaded', 'capped', 'abroad', 'left'] as const;
export type CensusMissing = (typeof CENSUS_MISSING)[number];

export interface CensusView {
  /** Paketteki adlı futbolcu kaydı (ligi olan ülkeler ve hafif kıta kulüpleri; her kişi bir kayıt). */
  pack: number;
  /** Paket kaydı olup bu dünyada bulunan (kulüpte, U19'da ya da serbest) futbolcu. */
  inWorld: number;
  /** Ligi oynanan ülkelerin kulüpleri ve hafif kıta kulüpleri. */
  league: CensusGroup;
  light: CensusGroup;
  free: CensusSplit;
  /** Dünyadaki bütün futbolcular (A takım + U19 + serbest). */
  total: number;
  /**
   * Geçici kadro fazlası (ligi oynanan kulüpler): kadro planını (`plan` oyuncu) aşan kulüp sayısı, aşan oyuncuların
   * toplamı ve tek kulüpteki en büyük fazla. Tescil listelerinden (kıta listesi, yabancı sınırı) ayrı bir sayımdır:
   * `foreignOver` yabancı sınırının üstünde başlayan kulüp sayısıdır.
   */
  surplus: { plan: number; clubs: number; players: number; max: number; foreignOver: number };
  /** Bekleyen planlı geçişler (anlaşıldı, katılış günü gelmedi). */
  planned: number;
  /** Bu dünyada olmayan paket kayıtları, `CENSUS_MISSING` sırasıyla nedene göre. */
  missing: number[];
}

function split(): CensusSplit {
  return { named: 0, generated: 0 };
}

function group(): CensusGroup {
  return { club: split(), u19: split(), reserveGroup: split(), loans: 0, loansExternal: 0, clubs: 0 };
}

function add(target: CensusSplit, player: Player): void {
  if (player.data) target.named++;
  else target.generated++;
}

interface StartRow {
  key: string;
  reason: StartReason;
  /** Başlangıçta bulunduğu yerin ülke kodu (serbest ya da dünyada değilse paketteki kulübünün ülkesi). */
  nation: string;
}

/** Başlangıç durumu paket ve başlangıç günü başına bir kez hesaplanır (sayım her ekran açılışında istenir). */
const statusCache = new WeakMap<DataPack, Map<Day, StartRow[]>>();

function startRows(pack: DataPack, startDay: Day): StartRow[] {
  let byDay = statusCache.get(pack);
  if (!byDay) {
    byDay = new Map();
    statusCache.set(pack, byDay);
  }
  let out = byDay.get(startDay);
  if (!out) {
    out = startStatus(pack, startDay).map((s) => ({ key: s.key, reason: s.reason, nation: s.at === null ? s.nation : s.at.slice(0, s.at.indexOf('|')) }));
    byDay.set(startDay, out);
  }
  return out;
}

function missingOf(state: GameState, pack: DataPack): number[] {
  const present = new Set<string>();
  for (const p of state.players) if (p.data) present.add(p.data.key);
  for (const club of state.clubs) for (const p of [...club.u19, ...club.reserve]) if (p.data) present.add(p.data.key);
  const loaded = new Set<string>();
  for (const club of state.clubs) loaded.add(state.nations[club.nation]!.code);
  const out = CENSUS_MISSING.map(() => 0);
  for (const row of startRows(pack, state.meta.startDay)) {
    if (present.has(row.key)) continue;
    let why: CensusMissing;
    if (row.reason === 'capped' || row.reason === 'abroad') why = row.reason;
    else if (loaded.has(row.nation)) why = 'left';
    else why = 'notLoaded';
    out[CENSUS_MISSING.indexOf(why)]!++;
  }
  return out;
}

export function worldCensus(state: GameState): CensusView {
  const pack = packOf(state);
  let packCount = 0;
  for (const team of packSquadTeams(pack.nations)) packCount += team.players.length;
  const league = group();
  const light = group();
  const free = split();
  const lightNation = new Set(state.world.light);
  const of = (clubId: number) => (lightNation.has(state.clubs[clubId]!.nation) ? light : league);
  for (const p of state.players) {
    if (p.clubId === null) {
      add(free, p);
      continue;
    }
    const g = of(p.clubId);
    add(g.club, p);
    if (p.loan) {
      if (p.loan.from === EXTERNAL_OWNER) g.loansExternal++;
      else g.loans++;
    }
  }
  for (const club of state.clubs) {
    const g = of(club.id);
    g.clubs++;
    for (const p of club.u19) add(g.u19, p);
    for (const p of club.reserve) add(g.reserveGroup, p);
  }
  const named = league.club.named + league.u19.named + league.reserveGroup.named + light.club.named + light.u19.named + light.reserveGroup.named + free.named;
  const generated = league.club.generated + league.u19.generated + league.reserveGroup.generated + light.club.generated + light.u19.generated + light.reserveGroup.generated + free.generated;
  const surplus = { plan: BALANCE.world.squadSize, clubs: 0, players: 0, max: 0, foreignOver: 0 };
  for (const club of state.clubs) {
    if (lightNation.has(club.nation)) continue;
    const over = club.squad.length - surplus.plan;
    if (over > 0) {
      surplus.clubs++;
      surplus.players += over;
      if (over > surplus.max) surplus.max = over;
    }
    const limit = foreignLimit(state, club);
    if (limit > 0 && foreignCount(state, club) > limit) surplus.foreignOver++;
  }
  return {
    pack: packCount, inWorld: named, league, light, free, total: named + generated, surplus, planned: state.transfers.moves.length,
    missing: missingOf(state, pack),
  };
}

/**
 * Yeni oyun ekranının sayımı: verilen seçeneklerle (tohum, kulüp, ülkeler, kıta havuzu, paket) dünya oyunda nasıl
 * kurulacaksa öyle kurulur ve `worldCensus` ile sayılır. Oyun başlatıldığında `dataInfo` aynı sayıları verir.
 * Menajer adı verildiyse kurulan dünya `keep` ile çağırana da verilir: aynı seçeneklerle başlatılan oyun onu yeniden kurmaz (bkz. worker/host.ts).
 */
export function censusPreview(options: Omit<NewGameOptions, 'managerName'> & { managerName?: string }, keep?: (world: GameState) => void): CensusView {
  const world = createGame({ ...options, managerName: options.managerName ?? PREVIEW_MANAGER });
  if (options.managerName !== undefined) keep?.(world);
  return worldCensus(world);
}

/** Adsız ön izleme dünyasının menajer adı: sayıma girmez (oyuncu ve kulüp üretimi menajer adını okumaz). */
const PREVIEW_MANAGER = '-';
