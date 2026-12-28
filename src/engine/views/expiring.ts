/**
 * Biten sözleşmeler (Paket 3): kullanıcının kulübünde sözleşmesi bu sezonun sonunda biten oyuncular tek listede. Yalnız görünümdür:
 * hiçbir sözleşme kendiliğinden yenilenmez; yenileme ve bırakma kararı kullanıcınındır (`renewContract`, `useContractOption`).
 */

import { BALANCE } from '../balance';
import { fromYmd } from '../core/gameDate';
import type { GameState, SquadRole } from '../model/state';
import { renewalRole, shownRole, signingEstimate } from '../transfer/contract';
import { ownerOf } from '../transfer/owner';
import { squadOf } from '../world/lookup';
import { dateView, playerRow, type DateView, type PlayerRow } from './common';

export interface ExpiringRow {
  player: PlayerRow;
  /** Kadrodaki güç sırası (1 = en iyi). */
  rank: number;
  end: DateView;
  daysLeft: number;
  /** Bugünkü haftalık maaş ve yenileme için istenen haftalık karşılığın üst ucu. */
  wage: number;
  demand: number;
  role: SquadRole;
  /** Kulübün kullanabileceği uzatma opsiyonu (yıl; 0 yok). */
  option: number;
  /** Başka kulüple ön anlaşma imzaladı: yenilenemez. */
  leaving: boolean;
  /** Görüşme kısa süre önce koptu: şimdi yeni teklif yapılamaz. */
  cooldown: boolean;
}

export interface ExpiringView {
  rows: ExpiringRow[];
  /**
   * Kadro sayısı ve hiçbiri yenilenmezse sezon sonunda kalacak sayı: bu sezon biten kiralık gelenler ayrılır, sözleşmesi süren kiralık
   * gidenler döner. Yeni alımlar ve altyapıdan çıkanlar sayılmaz.
   */
  squad: number;
  after: number;
  /** `after` içinde: kirası sezon sonunda biten ve geri dönen kendi oyuncularımız; `gone`: kirası bitip kulübüne dönen konuklar. */
  back: number;
  gone: number;
}

/** Sözleşmesi bu sezonun son gününe kadar biten, kulübün kendi oyuncuları (kiralık gidenler dahil); güçlüden zayıfa. */
export function expiringView(state: GameState): ExpiringView {
  const club = state.clubs[state.user.clubId]!;
  const seasonEnd = fromYmd(state.season + 1, 6, 30);
  const strength = squadOf(state, club).map((p) => ({ p, ovr: playerRow(state, p).ovr })).sort((a, b) => b.ovr - a.ovr || b.p.ca - a.p.ca || a.p.id - b.p.id);
  const rank = new Map(strength.map((s, i) => [s.p.id, i + 1]));
  const rows: ExpiringRow[] = [];
  let after = 0;
  let back = 0;
  let gone = 0;
  for (const p of state.players) {
    const own = ownerOf(p) === club.id;
    const ends = p.contract !== null && p.contract.end <= seasonEnd;
    // Sezon sonunda kadroda olacak mı: kendi oyuncumuz (kiradaysa kirası bittiyse) ya da kirası süren kiralık.
    const here = p.loan !== null && p.loan.until > seasonEnd ? p.clubId === club.id : own;
    if (here && !(own && ends)) {
      after++;
      if (p.clubId !== club.id) back++;
    } else if (p.clubId === club.id && !own) gone++;
    if (!own || !p.contract || !ends) continue;
    const estimate = signingEstimate(state, p, club, renewalRole(state, p, club));
    rows.push({
      player: playerRow(state, p),
      rank: rank.get(p.id) ?? strength.length + 1,
      end: dateView(p.contract.end),
      daysLeft: p.contract.end - state.today,
      wage: p.contract.wage,
      demand: estimate.high,
      role: shownRole(p, state.today),
      option: p.contract.option,
      leaving: p.pre !== null,
      cooldown: state.transfers.offers.some(
        (o) => o.player === p.id && o.from === club.id && o.status === 'rejected' && o.talks !== null && o.talks.patience === 0 && state.today - o.day < BALANCE.contract.cooldownDays,
      ),
    });
  }
  rows.sort((a, b) => a.rank - b.rank || a.player.id - b.player.id);
  return { rows, squad: strength.length, after, back, gone };
}
