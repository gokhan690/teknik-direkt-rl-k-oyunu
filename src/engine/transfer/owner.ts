/** Oyuncunun sahibi: kiralamada sözleşmenin sahibi kulüp; sahibi dünyada olmayan kiralıklar ayrı ele alınır. */

import { EXTERNAL_OWNER, type Player } from '../model/state';

/**
 * Oyuncunun sahibi kulüp (kiralıksa kiralayan değil, sözleşmesinin sahibi). Sahibi dünyada olmayan kiralıkta null:
 * bonservisi hiçbir yüklü kulübün değildir (kiralayan kulüp onu satamaz, yenileyemez, kiraya veremez).
 */
export function ownerOf(player: Player): number | null {
  if (!player.loan) return player.clubId;
  return player.loan.from === EXTERNAL_OWNER ? null : player.loan.from;
}

/** Oyuncunun sözleşme hesaplarında esas alınan kulübü: sahibi; sahibi dünyada değilse oynadığı kulüp. */
export function contractClubOf(player: Player): number | null {
  return player.loan && player.loan.from !== EXTERNAL_OWNER ? player.loan.from : player.clubId;
}

/** Oyuncu, sahibi dünyada olmayan bir kiralık mı? */
export function isExternalLoan(player: Player): boolean {
  return player.loan !== null && player.loan.from === EXTERNAL_OWNER;
}
