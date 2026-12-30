/**
 * Oyuncu istatistiğinin yarışmaya ve kulübe göre ayrımı ile kart cezalarının kapsamı.
 *
 * Her maç, oyuncunun sezon toplamına (`stats`) ve o maçta forması giyilen kulüp + yarışma satırına (`lines`)
 * işlenir: 10 lig + 8 kupa golü atan oyuncunun lig satırı 10 gösterir. Kart birikimi ve ceza da kapsamına
 * göre ayrıdır: ligde görülen kart ligde, kupada görülen kupada cezaya döner.
 */

import { DISC_FRIENDLY, isFriendly, isNational, nextMatchOf } from '../model/friendly';
import type { CardRules, ClubId, Fixture, GameState, Player, PlayerStats } from '../model/state';
import { emptyStats as emptyStats_i } from './generate';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const emptyStats = emptyStats_i;

/** Yarışma kapsamı: 0 lig; kupalarda kupa türü + 1 (1 ulusal kupa, 2 süper kupa, 3–5 Avrupa kupaları, 6 play-off, 8–10 Avrupa dışı kıta kupaları). */
export const SCOPE_LEAGUE = 0;
export const SCOPE_COUNT = 11;

/** Ceza kapsamı (kart birikimi ve men cezası): 0 lig (yükselme play-off'u dahil), 1 ulusal kupalar, 2 kıta kupaları. */
export const DISC_COUNT = 3;
const DISC_OF_SCOPE: readonly number[] = [0, 1, 1, 2, 2, 2, 0, 0, 2, 2, 2];

export function fixtureScope(state: GameState, fixture: Fixture): number {
  return fixture.cup < 0 ? SCOPE_LEAGUE : state.cups[fixture.cup]!.kind + 1;
}

/** Fikstürün yarışma kimliği: ligde müsabaka, kupada (o sezonun) kupa kimliği. */
export function fixtureComp(fixture: Fixture): number {
  return fixture.cup < 0 ? fixture.comp : fixture.cup;
}

export function discOf(scope: number): number {
  return DISC_OF_SCOPE[scope] ?? 0;
}

/** Fikstürün ceza kapsamı; hazırlık maçında `DISC_FRIENDLY` (ceza işlemez, erimez). */
export function fixtureDisc(state: GameState, fixture: Fixture): number {
  // Milli maçta da kulüp cezası ve federasyon tescili aranmaz.
  if (isFriendly(fixture) || isNational(fixture)) return DISC_FRIENDLY;
  return discOf(fixtureScope(state, fixture));
}

/** O yarışmada (o sezon) kaç sarı kartın bir maç ceza getirdiği. */
export function yellowLimitOf(state: GameState, fixture: Fixture): number {
  return fixture.cup < 0 ? state.comps[fixture.comp]!.rules.yellowLimit : state.cups[fixture.cup]!.yellowLimit;
}

/** O yarışmanın (o sezon) kart kuralları: kırmızı kart cezası, taşınma, sıfırlanma. */
export function cardRulesOf(state: GameState, fixture: Fixture): CardRules {
  return fixture.cup < 0 ? state.comps[fixture.comp]!.rules.cards : state.cups[fixture.cup]!.cards;
}

/** Oyuncunun verilen kulüp + yarışma satırı; yoksa açılır. */
export function statLine(p: Player, club: ClubId, scope: number, comp: number): PlayerStats {
  for (const line of p.lines) if (line.club === club && line.scope === scope && line.comp === comp) return line.stats;
  const stats = emptyStats();
  p.lines.push({ club, scope, comp, stats });
  return stats;
}

/** Oyuncunun bir ligdeki (hangi kulüpte olursa olsun) bu sezonki toplamı; hiç oynamadıysa null. */
export function leagueStats(p: Player, comp: number): PlayerStats | null {
  let out: PlayerStats | null = null;
  for (const line of p.lines) {
    if (line.scope !== SCOPE_LEAGUE || line.comp !== comp) continue;
    if (out === null) out = { ...line.stats };
    else addStats(out, line.stats);
  }
  return out;
}

/**
 * Oyuncunun bir ligde bu sezon forma giydiği kulüpler, ilk maç sırasıyla. Ödül ve istatistik listeleri oyuncunun
 * bugünkü kulübüne değil buna bakar: sezon içinde başka lige giden ya da serbest kalan oyuncu, o ligdeki payını
 * oynadığı kulüp(ler)le birlikte korur.
 */
export function leagueClubs(p: Player, comp: number): ClubId[] {
  const out: ClubId[] = [];
  for (const line of p.lines) {
    if (line.scope !== SCOPE_LEAGUE || line.comp !== comp || line.stats.apps + line.stats.subs === 0) continue;
    if (!out.includes(line.club)) out.push(line.club);
  }
  return out;
}

/** Oyuncunun bu sezon (bütün yarışmalarda) forma giydiği kulüpler, ilk maç sırasıyla. */
export function seasonClubs(p: Player): ClubId[] {
  const out: ClubId[] = [];
  for (const line of p.lines) {
    if (line.stats.apps + line.stats.subs > 0 && !out.includes(line.club)) out.push(line.club);
  }
  return out;
}

export function addStats(into: PlayerStats, from: PlayerStats): void {
  into.apps += from.apps;
  into.subs += from.subs;
  into.mins += from.mins;
  into.goals += from.goals;
  into.assists += from.assists;
  into.yellows += from.yellows;
  into.reds += from.reds;
  into.ratingSum += from.ratingSum;
  into.rated += from.rated;
  into.motm += from.motm;
  into.cleanSheets += from.cleanSheets;
  into.shots += from.shots;
}

/** Tek maçın oyuncuya yazılan payı. */
export function recordMatch(
  st: PlayerStats, started: boolean, mins: number, goals: number, assists: number, shots: number, yellows: number, red: boolean,
  rating: number, cleanSheet: boolean,
): void {
  if (started) st.apps++;
  else st.subs++;
  st.mins += mins;
  st.goals += goals;
  st.assists += assists;
  st.shots += shots;
  st.yellows += yellows;
  if (red) st.reds++;
  // Puanlanmayan maç (`rating` 0: birkaç dakikalık oyun) ortalamaya girmez; `rated` puanlanan maç sayısıdır.
  if (rating > 0) {
    st.ratingSum += rating;
    st.rated++;
  }
  if (cleanSheet) st.cleanSheets++;
}

/**
 * Maçta görülen kartları cezaya çevirir (tam motor ve hızlı sonuç aynı kuralı kullanır): kırmızı kart doğrudan
 * ceza getirir, sarılar o kapsamda birikir ve yarışmanın o sezonki sınırına ulaşınca bir maç ceza olur. İkinci
 * sarıdan gelen kırmızıda iki sarı birikime yazılmaz; sarı kartı olan oyuncu doğrudan kırmızı görürse sarısı
 * birikimde kalır. Kırmızının kaç maç getirdiği (`redBan`) ve cezanın yeni sezona taşınıp taşınmayacağı (`carryRed`)
 * maçın oynandığı yarışmanın o sezonki kuralıdır: taşınacak pay `suspRed`e yazılır. Dönüş: 2 kırmızıdan ceza,
 * 1 sarı birikiminden ceza, 0 ceza yok.
 */
export function bookCards(
  p: Player, yellows: number, red: boolean, disc: number, yellowLimit: number, redBan: readonly number[], carryRed = true,
): number {
  let out = 0;
  if (red) {
    const ban = yellows >= 2 ? redBan[0]! : redBan[1]!;
    p.susp[disc]! += ban;
    if (carryRed) p.suspRed[disc]! += ban;
    out = 2;
    if (yellows !== 1) return out;
  }
  if (yellows > 0) {
    p.yellowAcc[disc]! += yellows;
    // Sınırı olmayan yarışmada (0) sarılar cezaya dönmez.
    if (yellowLimit > 0 && p.yellowAcc[disc]! >= yellowLimit) {
      p.yellowAcc[disc]! -= yellowLimit;
      p.susp[disc]! += 1;
      if (out === 0) out = 1;
    }
  }
  return out;
}

/**
 * Cezalı oyuncu, kulübünün o kapsamdaki bir maçını kaçırdı: cezası bir maç azalır. Başka kapsamdaki maç (ör. lig
 * cezalısı için Avrupa maçı) cezadan düşmez; çağıran yalnızca fikstürün kendi kapsamını verir. Önce sarı
 * birikiminden gelen ceza çekilmiş sayılır, kırmızıdan gelen pay en sona kalır.
 */
export function serveBan(p: Player, disc: number): void {
  if (p.susp[disc]! <= 0) return;
  p.susp[disc]!--;
  if (p.suspRed[disc]! > p.susp[disc]!) p.suspRed[disc] = p.susp[disc]!;
}

/** Kulübün oynanmamış ilk resmî maçı; kalmadıysa null. Fikstür dizisi güne göre sıralıdır (hazırlık maçı dahil: `nextMatchOf`). */
export function nextFixtureOf(state: GameState, clubId: ClubId): Fixture | null {
  for (const f of state.fixtures) {
    if (!f.played && (f.home === clubId || f.away === clubId)) return f;
  }
  return null;
}

/** Kulübün sıradaki maçının ceza kapsamı (maç kalmadıysa lig; hazırlık maçıysa `DISC_FRIENDLY`). */
export function nextDisc(state: GameState, clubId: ClubId | null): number {
  if (clubId === null) return 0;
  const next = nextMatchOf(state, clubId);
  return next ? fixtureDisc(state, next) : 0;
}

/** Kulübün sıradaki RESMÎ maçının ceza kapsamı (maç kalmadıysa lig). */
export function nextOfficialDisc(state: GameState, clubId: ClubId | null): number {
  if (clubId === null) return 0;
  const next = nextFixtureOf(state, clubId);
  return next ? fixtureDisc(state, next) : 0;
}

/**
 * Oyuncunun kulübünün sıradaki RESMÎ maçında geçerli men cezası (maç sayısı): listelerde ve oyuncu sayfasında gösterilir. Hazırlık
 * maçı cezayı gizlemez; o maçta kimin oynayabildiği `nextDisc` ile okunur.
 */
export function activeBan(state: GameState, p: Player): number {
  if (p.susp[0] === 0 && p.susp[1] === 0 && p.susp[2] === 0) return 0;
  return p.susp[nextOfficialDisc(state, p.clubId)]!;
}
