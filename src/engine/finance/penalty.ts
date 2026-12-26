/**
 * Mali ceza (maaş/gelir kuralı): basamaklı ve bütün kulüplere aynı. Kural, biten sezonun maaş / işletme geliri oranının
 * `finance.wageRule` sınırını geçmemesidir; sezon devrinde ölçülür (`settlePenalty`).
 *
 * 1. aşım: uyarı ve kısılan transfer bütçesi (`wageRulePenalty`, bkz. `finance.ts setBudgets`).
 * 2. üst üste aşım ya da mali kriz: bir dönem transfer yasağı. Bonservisli ve kiralık alım kapalıdır; satış, yenileme, serbest
 *    oyuncu ve altyapı açıktır. Önceden imzalanmış anlaşmalar geçerlidir. Yasak dönem kapanınca biter (`closePenaltyWindow`).
 * 3. ve sonraki üst üste aşım: yasak ve yeni sezona eksi puanla başlama; puan aşımın büyüklüğü ve süresiyle artar.
 *
 * Sınırın altında biten sezon sayacı sıfırlar. Kimseye para eklenmez. Rastgelelik yoktur.
 */

import { BALANCE } from '../balance';
import { toYmd } from '../core/gameDate';
import type { Club, GameState } from '../model/state';
import { addInboxItem } from '../sim/inbox';
import { addNews } from '../sim/news';
import { staffWages } from '../staff/staff';
import { expectedIncome, prizeShareOf, tvMonth, wageBill } from './finance';
import { L } from './ledger';
import { attendance, matchdayIncome } from './tickets';

const F = BALANCE.finance;

/** Ceza basamağı: 0 yok, 1 uyarı, 2 transfer yasağı, 3 yasak ve puan silme. */
export const PENALTY = { none: 0, warn: 1, ban: 2, points: 3 } as const;

/** `breach` üst üste aşım sayısı ve mali duruma göre basamak. */
export function penaltyStep(breach: number, stress: number): number {
  if (breach >= 3) return PENALTY.points;
  if (breach === 2 || stress === 2) return PENALTY.ban;
  return breach === 1 ? PENALTY.warn : PENALTY.none;
}

/** Silinecek puan: aşımın her `penaltyStep` payı ve üçüncüden sonraki her sezon bir kademe (3, 6, 9). */
export function penaltyPoints(ratio: number, breach: number): number {
  if (breach < 3) return 0;
  const grade = 1 + Math.floor(Math.max(0, ratio - F.wageRule) / F.penaltyStep) + (breach - 3);
  return Math.min(F.penaltyPoints[1]!, F.penaltyPoints[0]! * grade);
}

/** Sezon devri: biten sezonun oranı ve yeni mali durumla kulübün cezası. Puan yeni tabloya `scheduleFixtures` içinde yazılır. */
export function settlePenalty(club: Club, ratio: number): void {
  const fin = club.fin;
  fin.breach = ratio > F.wageRule ? fin.breach + 1 : 0;
  fin.ban = penaltyStep(fin.breach, fin.stress) >= PENALTY.ban ? 1 : 0;
  fin.points = penaltyPoints(ratio, fin.breach);
}

/** Transfer dönemi kapandı: bu dönemin yasağı biter. */
export function closePenaltyWindow(state: GameState): void {
  for (const club of state.clubs) if (club.fin.ban > 0) club.fin.ban--;
}

/** Devirden sonra kullanıcıya kendi cezası, ülkesindeki öbür kulüplerin cezası haber olarak. */
export function penaltyNews(state: GameState, ratio: number): void {
  const user = state.clubs[state.user.clubId]!;
  const { breach, ban, points } = user.fin;
  const link = { t: 'finance', id: 0 } as const;
  const params = { ratio, limit: Math.round(F.wageRule * 100) };
  if (points > 0) addInboxItem(state, 'inbox.penaltyPoints', { ...params, points }, link);
  else if (breach === 2) addInboxItem(state, 'inbox.penaltyBan', params, link);
  else if (ban > 0) addInboxItem(state, 'inbox.penaltyCrisis', {}, link);
  if (breach === 1) addInboxItem(state, 'inbox.wageRule', params, link);
  for (const club of state.clubs) {
    if (club === user || club.nation !== user.nation || club.fin.ban <= 0) continue;
    // Kuralı aşmadan mali krizle gelen yasağın haberi ayrıdır.
    const key = club.fin.points > 0 ? 'news.penaltyPoints' : club.fin.breach > 0 ? 'news.penaltyBan' : 'news.penaltyCrisis';
    addNews(state, key, { club: club.name, points: club.fin.points }, { t: 'club', id: club.id });
  }
}

export interface RatioForecast {
  /** Sezon sonu maaş / işletme geliri tahmini. */
  ratio: number;
  /** Sınırda bitmek için bugünden sezon sonuna kadar gereken haftalık maaş azalması; aşım beklenmiyorsa 0. */
  cut: number;
}

/** Sezon defterine daha işlenecek aylık ödeme sayısı: sıradaki ay başından sezonun son ay başına (1 Haziran) kadar. */
function monthsLeft(state: GameState): number {
  const next = state.queue.find((e) => e.type === 'month');
  if (!next) return 0;
  const { year, month } = toYmd(next.day);
  return Math.max(0, Math.min(12, (state.season + 1 - year) * 12 + 6 - month + 1));
}

/**
 * Bu gidişle sezon hangi oranla biter: ödenmiş maaş + kalan aylar bugünkü yükle; gelirde bugüne kadar gelen, kalan ayların sponsor ve
 * yayın payı, kalan ev sahibi lig maçlarının kapısı (bugünkü form ve bilet fiyatıyla) ve ödenmediyse bugünkü sıranın ödülü. Kalan kupa
 * geliri sayılmaz (belirsizdir). Yalnız gösterim ve uyarı içindir; ceza biten sezonun defterinden kesilir.
 */
export function ratioForecast(state: GameState, club: Club): RatioForecast {
  const fin = club.fin;
  const led = fin.ledger;
  const e = expectedIncome(state, club);
  const left = monthsLeft(state);
  const monthly = Math.round(((wageBill(state, club) + staffWages(club)) * 52) / 12);
  const wages = led[L.wages]! + monthly * left;
  let gate = 0;
  for (const f of state.fixtures) {
    if (f.home !== club.id || f.cup >= 0 || f.comp !== club.comp || f.played) continue;
    gate += matchdayIncome(state, club, attendance(state, club, state.clubs[f.away]!), e);
  }
  // Lig ödülü sezonun son maçından sonra ödenir; tablo yeni sezona kadar durur.
  const paid = state.archive[state.archive.length - 1]?.season === state.season;
  const income = led[L.tickets]! + led[L.tv]! + led[L.sponsor]! + led[L.prize]! + gate + (tvMonth(state, club) + fin.sponsor.amount / 12) * left
    + (paid ? 0 : prizeShareOf(state, club));
  const ratio = income <= 0 ? 0 : wages / income;
  const over = wages - income * F.wageRule;
  return { ratio, cut: over > 0 && left > 0 ? Math.ceil((over / left) * 12 / 52) : 0 };
}

/**
 * Ara dönem açılışında uyarı: gidiş sınırı aşıyorsa sezon sonunda hangi basamağın geleceği ve haftalık maaşın ne kadar inmesi
 * gerektiği. Ceza gelmeden önce satışla kurtulma fırsatı kalsın diye dönem açılırken verilir.
 */
export function penaltyRisk(state: GameState): void {
  const club = state.clubs[state.user.clubId]!;
  const { ratio, cut } = ratioForecast(state, club);
  if (ratio <= F.wageRule) return;
  const next = penaltyStep(club.fin.breach + 1, 0);
  addInboxItem(state, `inbox.penaltyRisk${next}`, { ratio: Math.round(ratio * 100), limit: Math.round(F.wageRule * 100), amount: cut }, { t: 'finance', id: 0 });
}
