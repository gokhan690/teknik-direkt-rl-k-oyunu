/** Ana sponsor: süresi biten anlaşma için sezon sonunda üç teklif gelir; yeni sezonda biri yürürlüğe girer. */

import { BALANCE } from '../balance';
import { deriveRng } from '../core/rng';
import type { Club, GameState, Sponsor } from '../model/state';
import { roundMoney } from '../player/value';

const F = BALANCE.finance;

/** Kulübün bitirdiği sıraya göre (0 = şampiyon, size-1 = sonuncu) gelecek sezonlar için teklifler. */
export function sponsorOffers(state: GameState, club: Club, expected: number, index: number, size: number): Sponsor[] {
  const rng = deriveRng(state.meta.seed, 'sponsor', state.season, club.id);
  const standing = size > 1 ? 1 - (2 * index) / (size - 1) : 0;
  const base = expected * F.sponsorShare * (1 + F.sponsorPos * standing) * rng.range(0.97, 1.03);
  return F.sponsorOffers.map(([amount, years, bonus]) => ({
    amount: roundMoney(base * amount!),
    until: state.season + years!,
    bonus: roundMoney(base * bonus!),
  }));
}

/** Yeni sezonda bekleyen tekliflerden biri imzalanır. Dönen değer: kullanıcı seçmediği için otomatik mi seçildi. */
export function signPendingSponsor(state: GameState, club: Club): boolean {
  const offers = club.fin.sponsorOffers;
  if (offers.length === 0) return false;
  let pick = 0;
  let auto = false;
  if (offers.length > 1) {
    auto = club.id === state.user.clubId;
    pick = auto ? 1 : deriveRng(state.meta.seed, 'sponsorPick', state.season, club.id).int(0, offers.length - 1);
  }
  club.fin.sponsor = offers[Math.min(pick, offers.length - 1)]!;
  club.fin.sponsorOffers = [];
  return auto;
}
