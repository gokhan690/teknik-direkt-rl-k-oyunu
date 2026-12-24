/**
 * Oyuncu sıradaki maçta neden oynayamaz: maçtan önce, oyuncu başına neden kodları (metni arayüz verir).
 * `canPlay` yalnızca evet / hayır der; kullanıcı "neden" sorusunun cevabını buradan görür. Kodlar `canPlay` ile aynı
 * koşullardan türetilir (kayıt kuralları ikisinde de `comp/registration.ts`): boş liste dönüyorsa oyuncu oynayabilir,
 * dolu dönüyorsa oynayamaz (test bunu zorlar).
 */

import { REG_REASONS, regBlock, type RegReason } from '../comp/registration';
import { DISC_FRIENDLY } from '../model/friendly';
import type { Club, GameState, Player } from '../model/state';
import { findPlayer } from '../world/lookup';

/**
 * Neden kodları:
 * - `injured` sakat, `suspended` bu müsabakada cezalı, `away` milli takım izninde, `notEligible` federasyon tescili
 *   (oynama hakkı) henüz başlamadı (planlı transfer);
 * - kayıt listeleri (`REG_REASONS`): lig listesi (yalnızca liginde yetişmiş oyuncu kotalı liste varsa) ve kıta kupası
 *   listesi (yalnızca kıta maçında ve kulübün listesi kurulduysa; listesiz oynayabilen gençte yok). `*Off` listede
 *   değil, liste açık ve yer var; `*Full` liste dolu; `*Local` yer var ama yetişmiş oyuncu kotası izin vermiyor;
 *   `*Closed` liste kapalı; `euroLate` liste kapandıktan sonra kulübe katıldı (kayıt süresi geçti).
 */
export const BLOCK_REASONS = ['injured', 'suspended', 'away', 'notEligible', ...REG_REASONS] as const;
export type BlockReason = (typeof BLOCK_REASONS)[number];

/** Kıta kupası listesi nedeni (yoksa null): `disc` kıta kupası kapsamı (2) değilse ya da liste kurulmadıysa hep null. */
export function euroBlock(state: GameState, club: Club, p: Player, disc: number): RegReason | null {
  if (disc !== 2) return null;
  return regBlock(state, club, p, disc, (id) => findPlayer(state, id));
}

/**
 * Oyuncunun `disc` kapsamındaki (0 lig, 1 ulusal kupa, 2 kıta kupası) maçta oynamasına engel olan bütün nedenler;
 * engel yoksa boş. `canPlay(state, club, p, disc)` ancak ve ancak bu liste boşken doğrudur.
 */
export function blockReasons(state: GameState, club: Club, p: Player, disc: number): BlockReason[] {
  const out: BlockReason[] = [];
  if (p.injury !== null && p.injury.until > state.today) out.push('injured');
  if ((p.susp[disc] ?? 0) !== 0) out.push('suspended');
  if (p.away > state.today) out.push('away');
  if (disc !== DISC_FRIENDLY && p.eligible !== undefined && p.eligible > state.today) out.push('notEligible');
  const reg = regBlock(state, club, p, disc, (id) => findPlayer(state, id));
  if (reg) out.push(reg);
  return out;
}
