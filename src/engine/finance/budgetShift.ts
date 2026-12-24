/**
 * Transfer bütçesinden maaş bütçesine kaydırma. Çevrim, bütçe planının kendi ölçüsüdür: maaş bütçesi yıllık tutarın 52'de biridir
 * (`finance.ts setBudgets`), yani haftada 1 € maaş, bir yıllık karşılığı olan 52 € transfer bütçesine denktir. Sezonun kalan haftası
 * ölçü alınmaz: sözleşmeler sezonu aşar, bahar aylarında küçük bir bütçe parçası kulübe yıllarca kalacak büyük maaş yükü açardı.
 *
 * Kasaya para girmez ya da çıkmaz; yalnız kulübün kendi bütçesi yeniden dağıtılır. Kaydırılan haftalık tutar `fin.wageShift`'te
 * durur (sezon devrinde bütçeler yeniden kurulunca sıfırlanır): geri alma onu ve boş duran maaş payını aşamaz, böylece kaydırılan
 * payla imza atıp parayı transfer bütçesine geri almak mümkün değildir. Mali baskı ya da krizde bütçeler dondurulmuştur, kaydırılamaz.
 *
 * Kaydırma anında zaten var olan maaş bütçesi aşımını kapatan kısım `fin.shiftCovered`'da ayrıca tutulur: yönetimin sezon sonu ölçüsüne
 * girmez (`career/board.ts wageGoalOf`), yoksa sezonun son günü yapılan kaydırma bütçe cezasını prime çevirirdi.
 */

import { BALANCE } from '../balance';
import { fromYmd } from '../core/gameDate';
import type { Club, GameState } from '../model/state';
import { termsCost } from '../transfer/contractCost';
import { findPlayer } from '../world/lookup';
import { wageBill } from './finance';

const F = BALANCE.finance;

/** Haftalık maaşın transfer bütçesindeki karşılığı (hafta). */
export const SHIFT_WEEKS = 52;

/**
 * Maaşı henüz giderde olmayan ama payı ayrılmış haftalık yük: bu sezon katılacak planlı alımlar ve şartlarda anlaşılıp sağlık
 * raporu kararını bekleyen kendi teklifi (`offers.ts medicalDecision`).
 */
export function plannedWages(state: GameState, club: Club): number {
  const next = fromYmd(state.season + 1, 7, 1);
  let sum = 0;
  for (const m of state.transfers.moves) {
    if (m.to !== club.id || m.join >= next) continue;
    const player = findPlayer(state, m.player);
    if (!player) continue;
    if (m.kind === 'loan') sum += Math.round(((player.contract?.wage ?? 0) * m.deal.share) / 100);
    else if (m.terms) sum += termsCost(state, player, m.terms).weeklyLoad;
  }
  for (const o of state.transfers.offers) {
    if (o.from !== club.id || o.status !== 'agreed' || !o.med || !o.contract) continue;
    const player = findPlayer(state, o.player);
    if (!player) continue;
    // Kiralık oyuncusunun alım seçeneğinde bugünkü ücret payı zaten giderdedir.
    const now = player.clubId === club.id && player.contract ? Math.round((player.contract.wage * (player.loan ? player.loan.share : 100)) / 100) : 0;
    sum += Math.max(0, termsCost(state, player, o.contract).weeklyLoad - now);
  }
  return sum;
}

export interface ShiftLimits {
  /** Mali baskı ya da kriz: bütçeler dondurulmuş, kaydırma kapalı. */
  frozen: boolean;
  /** Maaş bütçesine en çok eklenebilecek haftalık tutar ve maaş bütçesinden en çok geri alınabilecek haftalık tutar. */
  toWage: number;
  toTransfer: number;
}

export function shiftLimits(state: GameState, club: Club): ShiftLimits {
  const fin = club.fin;
  if (fin.stress > 0) return { frozen: true, toWage: 0, toTransfer: 0 };
  const idle = Math.max(0, fin.wageBudget - wageBill(state, club) - plannedWages(state, club));
  return { frozen: false, toWage: Math.floor(Math.max(0, fin.transferBudget) / SHIFT_WEEKS), toTransfer: Math.min(fin.wageShift, idle) };
}

/** Bütçeyi kaydırır: `weekly` artıysa transferden maaşa, eksiyse geri. Sınır denetimi çağırandadır (`shiftLimits`). */
export function moveBudget(state: GameState, club: Club, weekly: number): void {
  const fin = club.fin;
  const used = wageBill(state, club) + plannedWages(state, club);
  // Önceki kaydırmanın kapattığı aşım, maaşlar düştüyse o kadar azalır; bugünkü aşımı kapatan yeni pay eklenir.
  const cured = Math.min(fin.shiftCovered, Math.max(0, used - (fin.wageBudget - fin.wageShift)));
  const gap = Math.max(0, used - fin.wageBudget);
  fin.transferBudget -= weekly * SHIFT_WEEKS;
  fin.wageBudget += weekly;
  fin.wageShift += weekly;
  fin.shiftCovered = Math.min(fin.wageShift, cured + Math.min(gap, Math.max(0, weekly)));
}

/**
 * Aynı kural YZ kulüplerinde: maaş payı tükenmiş ama transfer bütçesi duran sağlam kulüp, oyuncu ararken sezonda bir kez
 * harcanabilir bütçesinin `aiShiftShare` payını maaşa kaydırır (kullanıcının sınırlarıyla).
 */
export function aiShiftBudget(state: GameState, club: Club): number {
  const fin = club.fin;
  if (club.id === state.user.clubId || fin.wageShift > 0 || fin.stress > 0) return 0;
  if (fin.wageBudget - wageBill(state, club) >= fin.wageBudget * F.aiShiftRoom) return 0;
  const spendable = Math.min(fin.transferBudget, Math.max(0, fin.balance));
  const weekly = Math.min(shiftLimits(state, club).toWage, Math.floor((spendable * F.aiShiftShare) / SHIFT_WEEKS));
  if (weekly > 0) moveBudget(state, club, weekly);
  return weekly;
}
