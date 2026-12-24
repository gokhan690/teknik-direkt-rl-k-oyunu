/**
 * Başlangıç kadrosunun kulübe katılım günü (yalnız yeni oyun): kariyer başında kadro "yeni gelen" sayılmasın.
 *
 * Sıra: paketteki tam gün (`move`, `since`; aynı kulüpte daha eski ve hâlâ açık bir kariyer satırı varsa o yıl: kiradan dönen,
 * sözleşmesi yenilenen ya da ikinci takımdan çıkan oyuncu yeni gelen değildir) → paketteki yıl (`since`, yoksa kariyer satırının bu kulüpteki yılı) → yaş ve
 * sözleşmeden türetilen yıl. Yıl bilinip gün bilinmiyorsa gün transfer dönemlerine dağıtılır. Gerçekte bu yaz gelen oyuncu
 * (tam tarihi başlangıçtan sonra ya da güncel kadroda paketteki kulübünden başka kulüpte) kariyerin ilk günü katılmış
 * sayılır: gerçekten yeni gelendir. Çekilişler çağıranın verdiği ayrı akıştandır (`katilim`); başka akış kaymaz.
 */

import { BALANCE } from '../balance';
import { ageOn, fromYmd, toYmd, type Day } from '../core/gameDate';
import type { Rng } from '../core/rng';
import { packJoin, type PackSquadPlayer } from '../datapack/schema';

const J = BALANCE.world.join;

/** `YYYY-AA-GG` → gün. */
function isoToDay(iso: string): Day {
  return fromYmd(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)), Number(iso.slice(8, 10)));
}

/** Yılı bilinen katılım: çoğunlukla yaz, kalanı kış dönemi; kariyer yılında (yaz başlangıçtan sonra) hep kış dönemi. */
function dayInYear(rng: Rng, year: number, startYear: number): Day {
  const summer = rng.float() < J.summer;
  const winterDay = rng.int(0, 30);
  const summerDay = rng.int(0, 61);
  return summer && year < startYear ? fromYmd(year, 7, 1) + summerDay : fromYmd(year, 1, 1) + winterDay;
}

/** Katılım, oyuncu `J.minAge` yaşına girmeden önce ve başlangıçtan sonra olamaz. */
function bounded(day: Day, birth: Day, today: Day): Day {
  const b = toYmd(birth);
  return Math.min(today, Math.max(day, fromYmd(b.year + J.minAge, b.month, Math.min(b.day, 28))));
}

/**
 * Verisi olmayan oyuncu: kaç yaz önce geldiği yaştan ve sözleşmenin kalan süresinden. İlk sözleşme en çok beş yıldır: kalan
 * süre ne kadar uzunsa geliş o kadar yakındır; `J.renewed` olasılıkla oyuncu sözleşmesini kulüpte yenilemiştir (sınır yalnız
 * yaş). Genç oyuncu altyapıdan gelir.
 */
export function rolledJoinDay(rng: Rng, birth: Day, contractEnd: Day | null, today: Day): Day {
  const startYear = toYmd(today).year;
  const age = ageOn(birth, today);
  const renewed = rng.float() < J.renewed;
  let back = 1;
  while (back < J.maxYears && rng.float() < J.stay) back++;
  const left = contractEnd === null ? 0 : Math.max(0, toYmd(contractEnd).year - startYear);
  if (!renewed) back = Math.min(back, Math.max(1, 5 - left));
  if (age <= J.academyAge) back = Math.max(back, age - J.minAge - 1);
  back = Math.max(1, Math.min(back, age - J.minAge));
  return bounded(dayInYear(rng, startYear - back, startYear), birth, today);
}

/**
 * Oyuncunun bu kulüpte hâlâ süren (bitişi yazılmamış, kiralık olmayan) en eski kariyer satırının yılı; yoksa null. Sonradan
 * adı bilinen başka kulüpte kiralık olmayan bir dönem varsa oyuncu ayrılıp dönmüştür: öncesi sayılmaz. (Adı verilmeyen kulüp
 * çoğunlukla kulübün ikinci takımıdır; ayrılan oyuncunun satırında bitiş yılı yazar.)
 */
function openSpellYear(entry: PackSquadPlayer, team: string): number | null {
  let year: number | null = null;
  for (const spell of entry.car ?? []) {
    if (spell.l !== undefined) continue;
    if (spell.c !== team) {
      if (spell.c !== undefined) year = null;
    } else if (spell.to === undefined && (year === null || spell.y < year)) year = spell.y;
  }
  return year;
}

/** Adlı oyuncunun `team` kulübüne katılım günü. `home`: oyuncu paketin bu kulüpteki kadrosundan. `loanDay`: süren kiralığın günü. */
export function namedJoinDay(
  rng: Rng, entry: PackSquadPlayer, team: string, home: boolean, birth: Day, contractEnd: Day | null, today: Day, loanDay?: string,
): Day {
  const startYear = toYmd(today).year;
  // Paketin başka kulüpte gösterdiği ve bu kulüpten gitmemiş oyuncu (güncel kadro): bu yaz gelmiştir.
  if (!home && entry.move?.from !== team) return today;
  if (home) {
    const { date } = packJoin(entry, startYear);
    const known = date ?? entry.since;
    // `since` kiradan dönüş ya da yenileme günü olabilir. Eski kulübü yazılı geliş kaydı ise gerçek transferdir.
    const open = entry.move?.from === undefined ? openSpellYear(entry, team) : null;
    if (open !== null && known !== undefined && open < Number(known.slice(0, 4))) return bounded(dayInYear(rng, open, startYear), birth, today);
    if (date !== null) return bounded(isoToDay(date), birth, today);
    if (entry.since !== undefined) return bounded(dayInYear(rng, Number(entry.since.slice(0, 4)), startYear), birth, today);
    if (loanDay !== undefined) return bounded(isoToDay(loanDay), birth, today);
  }
  // Kaynakta kiralık olmayan son kariyer satırı bu kulüpse katılış yılı odur (sonradan ayrılan oyuncunun eski kulübü dahil).
  let year = -1;
  for (const spell of entry.car ?? []) if (spell.c === team && spell.l === undefined && spell.y > year && spell.y <= startYear && (spell.to ?? startYear) >= startYear) year = spell.y;
  if (year >= 0) return bounded(dayInYear(rng, year, startYear), birth, today);
  return rolledJoinDay(rng, birth, contractEnd, today);
}
