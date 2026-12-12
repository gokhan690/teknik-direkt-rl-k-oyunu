/**
 * Kariyer başlangıcının kadroları. Paket kadroları kaynağın okunduğu günü gösterir; oyuncunun bu kulübe gelişi
 * (`move`) başlangıçtan sonraysa başlangıçta orada gösterilmez:
 * - eski kulübü paketteyse orada başlar (o kulübün kadrosu 26'yı aşarsa en zayıf adlı oyuncu üretilmez),
 * - serbest geldiyse kendi ülkesinin serbest oyuncularına girer,
 * - eski kulübü pakette değilse (yurt dışındaki yüklenmemiş bir kulüp) başlangıç dünyasında yer almaz.
 * Başlangıçta yürüyen kiralık (`loan`, açıklandığı gün başlangıçtan önce ve bitişi sonra) sahibi kulübe bağlanır.
 */

import { fromYmd, toYmd } from '../core/gameDate';
import type { DataPack, PackLoan, PackSquadPlayer } from '../datapack/schema';
import type { Day } from '../core/gameDate';
import { EXTERNAL_OWNER, type Club, type Player } from '../model/state';
import { roundMoney } from '../player/value';
import { toGameMoney } from './packData';

export interface PendingLoan {
  player: number;
  loan: PackLoan;
}

export interface StartRoster {
  /** Başlangıç günü (YYYY-AA-GG). */
  asOf: string;
  /** `ülke|kulüp` → başlangıçtaki adlı kadro. */
  squads: Map<string, PackSquadPlayer[]>;
  /** Serbest başlayan adlı oyuncular ve geldikleri kulübün ülkesi (paket indeksi). */
  free: { nation: number; entry: PackSquadPlayer }[];
  /** Başlangıç dünyasında yer almayan (eski kulübü pakette olmayan) oyuncu sayısı. */
  absent: number;
  /**
   * `ülke|kulüp` → paket kadrosunda olup başlangıçtan sonra gelen (başlangıçta orada olmayan) oyuncular. 1 Temmuz'da
   * kulübün kadrosunda onların yerinde, sonradan ayrılan (paketin okunduğu gün kadroda olmayan) oyuncular vardı:
   * dünya üretimi bu yuvaları kulübün kadro kademesine göre üretilmiş oyuncularla doldurur.
   */
  late: Map<string, PackSquadPlayer[]>;
  /** Üretim sırasında toplanan, başlangıçta yürüyen kiralıklar. */
  loans: PendingLoan[];
}

export function isoDay(day: Day): string {
  const { year, month, day: d } = toYmd(day);
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function startRoster(pack: DataPack, startDay: Day): StartRoster {
  const asOf = isoDay(startDay);
  const squads = new Map<string, PackSquadPlayer[]>();
  const late = new Map<string, PackSquadPlayer[]>();
  const where = new Map<string, string>();
  const free: StartRoster['free'] = [];
  const moved: { entry: PackSquadPlayer; from: string }[] = [];
  let absent = 0;
  pack.nations.forEach((nation, index) => {
    for (const league of nation.leagues) {
      for (const team of league.teams ?? []) {
        const key = `${nation.code}|${team.name}`;
        if (!where.has(team.name)) where.set(team.name, key);
        const list: PackSquadPlayer[] = [];
        const after: PackSquadPlayer[] = [];
        for (const entry of team.players) {
          const move = entry.move;
          if (!move || move.date <= asOf) {
            list.push(entry);
            continue;
          }
          after.push(entry);
          if (move.from !== undefined) moved.push({ entry, from: move.from });
          else if (move.free) free.push({ nation: index, entry });
          else absent++;
        }
        squads.set(key, list);
        late.set(key, after);
      }
    }
  });
  for (const { entry, from } of moved) {
    const key = where.get(from);
    if (key === undefined) absent++;
    else squads.get(key)!.push(entry);
  }
  return { asOf, squads, free, absent, late, loans: [] };
}

/** Başlangıçta yürüyen kiralığın kaydı (oyuncu kiralayan kulüpte üretildikten sonra çağrılır). */
export function startLoanActive(loan: PackLoan | undefined, asOf: string, today: Day): boolean {
  return loan !== undefined && loan.date <= asOf && fromYmd(loan.until, 6, 30) > today;
}

/**
 * Toplanan kiralıkları sahibi kulübe bağlar. Sahibi yüklenmemiş kulüpse (yurt dışı ya da açılmamış lig) oyuncu yine
 * kiralıktır: bonservisi kiralayan kulübe geçmez, kiralama bitince dünyadan ayrılır (`EXTERNAL_OWNER`).
 */
export function applyStartLoans(pack: DataPack, world: { clubs: Club[]; players: Player[] }, loans: readonly PendingLoan[]): void {
  for (const { player: id, loan } of loans) {
    const player = world.players.find((p) => p.id === id);
    if (!player || player.clubId === null) continue;
    const owner = loan.owner === undefined ? undefined : world.clubs.find((c) => c.name === loan.owner && c.id !== player.clubId);
    const buy = loan.buy === undefined ? null : toGameMoney(pack, { cur: loan.cur ?? 'EUR', src: loan.src, date: loan.date }, loan.buy);
    player.loan = {
      from: owner ? owner.id : EXTERNAL_OWNER, owner: owner ? null : (loan.owner ?? null), until: fromYmd(loan.until, 6, 30),
      share: loan.share ?? 100, option: buy === null ? 0 : roundMoney(buy),
    };
    if (owner) owner.loanedOut.push(player.id);
    // Sahibi dünyada olmayan kiralığın sözleşmesi sahibiyledir; kiralama bitmeden sona eremez (yoksa kiralayan kulüp
    // sezon sonunda oyuncuyu kendi oyuncusu gibi yeniler ya da serbest bırakırdı).
    else if (player.contract && player.contract.end < player.loan.until) player.contract.end = player.loan.until;
  }
}
