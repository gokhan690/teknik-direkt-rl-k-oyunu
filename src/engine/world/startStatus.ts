/**
 * V3 §6 — paketteki her adlı oyuncunun kariyer başlangıcındaki (1 Temmuz) yeri ve nedeni. Dünya üretiminin
 * kullandığı kadrolardan (`worldRoster`) okunur; ayrı bir kural yoktur, yani burada "başlangıçta" görünen oyuncu
 * üretilen dünyada da vardır (testler bunu sayıyla eşler). Denetim raporu (`npm run audit:data`) bu listeyi yazar.
 *
 * Nedenler:
 * - `squad`: paketteki kulübünün başlangıç kadrosunda.
 * - `oldClub`: kulübüne 1 Temmuz'dan sonra geldi; başlangıçta paketteki eski kulübünde (kadro planı dolu olsa da:
 *   V4'te geliş tarihi öne alınmaz).
 * - `free`: sonradan serbest olarak geldi; başlangıçta kendi ülkesinin serbest oyuncusu.
 * - `youth`: kadro planına sığmayan, başlangıçta U19 yaşındaki ekleme; kulübün U19 kadrosunda başlar.
 * - `reserve`: kulübünün gerçek oyuncusu ama kadro planı (`squadSize`) dolu olduğu için rezerv (kadro dışı) listede başlar (V4.1;
 *   önceden `capped`: dünyadan düşerdi). Sözleşmeli ve maaşlıdır; AI kulübü sezon devrinde eritir (`youth/reserve.ts`).
 * - `capped`: `BALANCE.world.startReserve` kapalıyken güç tahmini işaretli ekleme; kulübün kadro planı dolu olduğu için dışarıda.
 * - `abroad`: sonradan geldi; eski kulübü pakette yok (yurt dışında, yüklenmeyen bir kulüp): başlangıçta dünyada yok.
 *
 * `world` oyuncunun hangi dünyada bulunduğunu söyler: `league` ligi olan ülkelerin kulübünde ya da serbest
 * (altı ülkeli dünya), `pool` yalnızca kıta havuzu açıkken (hafif kıta kulübünde), `none` hiçbirinde.
 */

import type { Day } from '../core/gameDate';
import { isVerifiedSource, packBase, packKeys, packSquadTeams, type DataPack, type PackSquadPlayer } from '../datapack/schema';
import { dealCost } from './dealCost';
import { worldRoster } from './worldgen';

export const START_REASONS = ['squad', 'oldClub', 'free', 'youth', 'reserve', 'capped', 'abroad'] as const;
export type StartReason = (typeof START_REASONS)[number];

/**
 * Paketteki sözleşme kaydının başlangıçtaki durumu:
 * - `applied`: başlangıç dünyasında, doğrulanmış kaynaktan, başlangıçtan önce açıklanmış: sözleşmeye işlenir.
 * - `later`: başlangıçtan sonra açıklanmış (yaz dönemi imzası): başlangıçta tahminî sözleşme, kayıt künyede görünmez.
 * - `unverified`: kaynağı doğrulanmış sayılmıyor (basın): sözleşmeye işlenmez.
 * - `outside`: oyuncu altı ülkeli başlangıç dünyasında değil (`world` ≠ `league`).
 */
export const DEAL_STATES = ['applied', 'later', 'unverified', 'outside'] as const;
export type DealState = (typeof DEAL_STATES)[number];

/**
 * Açıklanmış ücretin durumu: `applied` sözleşmeye işlenen haftalık brüt; `noRate` ücret var ama kuru pakette yok;
 * `notApplied` sözleşmesi işlenmediği için (`DealState` ≠ `applied`) ücreti de işlenmeyen.
 */
export const WAGE_STATES = ['applied', 'noRate', 'notApplied'] as const;
export type WageState = (typeof WAGE_STATES)[number];

export interface StartStatus {
  key: string;
  /** Paketteki kulübü: ülke kodu, kulüp adı (benzetilmiş), hafif kıta kulübü mü. */
  nation: string;
  club: string;
  light: boolean;
  reason: StartReason;
  /** Başlangıçta bulunduğu kulüp (`ÜLKE|kulüp`); serbest ya da dünyada değilse null. `capped` için kesildiği kadro. */
  at: string | null;
  world: 'league' | 'pool' | 'none';
  deal: DealState | null;
  wage: WageState | null;
}

export function startStatus(pack: DataPack, startDay: Day): StartStatus[] {
  const base = packBase(pack);
  const roster = worldRoster(base, startDay);
  const keys = packKeys(base);
  const lightKey = new Set<string>();
  const teams = packSquadTeams(base.nations);
  for (const team of teams) if (team.light) lightKey.add(`${team.nation.code}|${team.name}`);
  const at = new Map<PackSquadPlayer, string>();
  for (const [club, list] of roster.squads) for (const entry of list) at.set(entry, club);
  const youth = new Map<PackSquadPlayer, string>();
  for (const [club, list] of roster.youth) for (const entry of list) youth.set(entry, club);
  const free = new Map<PackSquadPlayer, number>();
  for (const f of roster.free) free.set(f.entry, f.nation);
  const year = Number(roster.asOf.slice(0, 4));
  const out: StartStatus[] = [];
  for (const team of teams) {
    const own = `${team.nation.code}|${team.name}`;
    for (const entry of team.players) {
      const where = at.get(entry);
      const held = roster.reserve.get(entry);
      let reason: StartReason;
      let place: string | null = where ?? null;
      let world: StartStatus['world'];
      if (where !== undefined) {
        reason = where !== own ? 'oldClub' : 'squad';
        world = lightKey.has(where) ? 'pool' : 'league';
      } else if (held !== undefined) {
        reason = 'reserve';
        place = held;
        world = lightKey.has(held) ? 'pool' : 'league';
      } else if (youth.has(entry)) {
        reason = 'youth';
        place = youth.get(entry)!;
        world = 'league';
      } else if (roster.cut.has(entry)) {
        reason = 'capped';
        place = roster.cut.get(entry)!;
        world = 'none';
      } else if (free.has(entry)) {
        reason = 'free';
        // Ligi olan ülkenin serbest oyuncusu altı ülkeli dünyadadır; hafif kıta ülkesininki yalnız kıta havuzu açıkken
        // (V4 sayımı: havuzlu dünyada 7 adlı serbest oyuncu daha vardır; önceki sürüm bunları "dünyada yok" sayıyordu).
        world = base.nations[free.get(entry)!]!.leagues.length > 0 ? 'league' : 'pool';
      } else {
        reason = 'abroad';
        world = 'none';
      }
      let deal: DealState | null = null;
      let wage: WageState | null = null;
      const d = entry.deal;
      if (d) {
        deal = world !== 'league' ? 'outside' : d.date > roster.asOf ? 'later' : !isVerifiedSource(base, d.src) ? 'unverified' : 'applied';
        if (d.wage !== undefined || (d.wages?.length ?? 0) > 0) {
          wage = deal !== 'applied' ? 'notApplied' : dealCost(base, d, year).weekly === null ? 'noRate' : 'applied';
        }
      }
      out.push({ key: keys.get(entry) ?? '', nation: team.nation.code, club: team.name, light: team.light, reason, at: place, world, deal, wage });
    }
  }
  return out;
}
