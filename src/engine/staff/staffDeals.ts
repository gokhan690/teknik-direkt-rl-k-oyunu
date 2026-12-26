/**
 * Personel sözleşmeleri ve kulüpler arası geçiş. Kurallar bütün kulüplerde aynıdır:
 * - Sözleşme 30 Haziran'da biter; süren sözleşmeyi bozan kulüp tazminat (`buyoutOf`) öder, kişi itibarı kendi kulübüne yakın ya da
 *   daha yüksek kulübe gider. Yeni gelen (`settleWeeks`) kulüp değiştirmez; tazminat kulübünün ona ödediği maaşı aşmaz: bedelsiz
 *   alınan çalışanı satarak para kazanılmaz.
 * - İşine son verilen ya da ayrılacağını söyleyip giden kişi o sezon ve gelecek sezon boşta kalır, kullanıcıya dönmez (`offend`).
 * - Kullanıcı: işe alma, yenileme, başka kulüpten alma, işten çıkarma ve gelen teklifi yanıtlama komutlarıyla karar verir; hiçbir
 *   sözleşme kendiliğinden yenilenmez.
 * - YZ kulübü: biten sözleşmede düzeyine göre zayıf olanı bırakır, düzeyini aşan bazen kendisi ayrılır; büyük kulüp sezon
 *   başında küçük kulüpten daha iyisini tazminatıyla alabilir.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { ageOn as ageOn_i, fromYmd as fromYmd_i } from '../core/gameDate';
import { deriveRng as deriveRng_i } from '../core/rng';
import { earn as earn_i, L as L_i, spend as spend_i } from '../finance/ledger';
import { EngineError as EngineError_i } from '../model/errors';
import type { Club, GameState, Money, Staff, StaffBid } from '../model/state';
import { addInboxItem as addInboxItem_i } from '../sim/inbox';
import {
  aiSlots as aiSlots_i, fillStaff as fillStaff_i, joinClub as joinClub_i, ROLE as ROLE_i, ROLE_COUNT as ROLE_COUNT_i, staffLevel as staffLevel_i,
  staffOf as staffOf_i, staffTerm as staffTerm_i, staffWage as staffWage_i, toPool as toPool_i, topUpRole as topUpRole_i,
} from './staff';

const BALANCE = BALANCE_i;
const ageOn = ageOn_i;
const fromYmd = fromYmd_i;
const deriveRng = deriveRng_i;
const earn = earn_i;
const L = L_i;
const spend = spend_i;
const EngineError = EngineError_i;
const addInboxItem = addInboxItem_i;
const aiSlots = aiSlots_i;
const fillStaff = fillStaff_i;
const joinClub = joinClub_i;
const ROLE = ROLE_i;
const ROLE_COUNT = ROLE_COUNT_i;
const staffLevel = staffLevel_i;
const staffOf = staffOf_i;
const staffTerm = staffTerm_i;
const staffWage = staffWage_i;
const toPool = toPool_i;
const topUpRole = topUpRole_i;

const ST = BALANCE.staff;

/** Gelen teklife yanıt: bırak (tazminat gelir), önerilen maaşı ver ve tut, geri çevir (sözleşmesi bitince ayrılır). */
export const BID = { release: 0, match: 1, refuse: 2 } as const;

function bad(reason: string): never {
  throw new EngineError('game.badCommand', { reason });
}

const userClub = (state: GameState): Club => state.clubs[state.user.clubId]!;
const nameOf = (s: Staff): string => `${s.first} ${s.last}`;
const roundWage = (wage: number): Money => Math.max(ST.wageStep, Math.round(wage / ST.wageStep) * ST.wageStep);

/** Sözleşmenin kalan süresi (hafta, aşağı yuvarlanır). */
export function weeksLeft(state: GameState, s: Staff): number {
  return s.until <= 0 ? 0 : Math.max(0, Math.floor((fromYmd(s.until, 6, 30) - state.today) / 7));
}

/** İşten çıkarma tazminatı: kalan her sezon için `severanceWeeks` haftalık maaş; kalan süreyi aşmaz. */
export function severanceOf(state: GameState, s: Staff): Money {
  const seasons = Math.max(0, s.until - state.season);
  return s.wage * Math.min(weeksLeft(state, s), seasons * ST.severanceWeeks);
}

/** Kulübünde bugünkü maaşıyla ölçülen hafta (dünya kurulurken oradaysa sınırsız; bkz. `raiseWage`). */
function served(state: GameState, s: Staff): number {
  return s.since === 0 ? Infinity : Math.floor((state.today - s.since) / 7);
}

/** Yeni gelen çalışan kulüp değiştirmez. */
export function settled(state: GameState, s: Staff): boolean {
  return served(state, s) >= ST.settleWeeks;
}

/** Süren sözleşmeyi bozup kişiyi almanın bedeli (kulübüne ödenir). */
export function buyoutOf(state: GameState, s: Staff): Money {
  return Math.round(s.wage * Math.max(ST.buyoutMinWeeks, Math.min(weeksLeft(state, s) * ST.buyoutShare, served(state, s))));
}

/** Maaş artışı: geçen haftalar yeni maaşla yeniden ölçülür (`since` kayar), böylece tazminat ödenmiş maaşı yine aşmaz. */
function raiseWage(state: GameState, s: Staff, wage: Money): void {
  if (s.since > 0 && wage > s.wage) s.since = state.today - 7 * Math.floor((served(state, s) * s.wage) / wage);
  s.wage = wage;
}

/** `years` sezonluk sözleşmenin bitiş yılı: sezonun son haftalarında imzalanan sözleşme gelecek sezondan sayılır. */
export function termYear(state: GameState, years: number): number {
  const late = Math.floor((fromYmd(state.season + 1, 6, 30) - state.today) / 7) < ST.lateWeeks;
  return state.season + years + (late ? 1 : 0);
}

/** Boşa çıkan kişi kullanıcıya dargındır: bu sezon ve gelecek sezon boşta kalır (`fillStaff` onu seçmez, `hireStaff` reddeder). */
function offend(state: GameState, s: Staff): void {
  s.leaving = true;
  s.until = state.season + 2;
}

/** Boştaki kişinin (`now` 0) ya da yenileyen çalışanın `years` sezonluk sözleşme için istediği haftalık maaş. */
export function wageFor(s: Staff, years: number, now = 0): Money {
  return Math.max(now, roundWage(staffWage(s.role, s.skill) * ST.yearWage[years - 1]!));
}

/** Başka kulüpten gelen kişinin istediği maaş. */
export function poachWage(s: Staff): Money {
  return Math.max(s.wage, roundWage(staffWage(s.role, s.skill) * ST.poachWage));
}

/** Kişi, kulübünden `to` kulübüne geçer mi (itibar kuralı). */
export function wouldJoin(from: Club, to: Club): boolean {
  return to.rep >= from.rep * ST.joinRep;
}

function checkYears(years: number): void {
  if (!Number.isInteger(years) || years < 1 || years > ST.yearsMax) bad('staffYears');
}

const dropBids = (state: GameState, id: number): void => { state.staffBids = state.staffBids.filter((b) => b.staff !== id); };

/** Kullanıcı havuzdan birini `years` sezonluğuna işe alır. */
export function hireStaff(state: GameState, staffId: number, years = 1): void {
  checkYears(years);
  const club = userClub(state);
  const index = state.staffPool.findIndex((s) => s.id === staffId);
  if (index < 0) bad('noStaff');
  const s = state.staffPool[index]!;
  if (s.leaving) bad('staffRefuses');
  if (staffOf(club, s.role).length >= ST.slots[s.role]!) bad('staffFull');
  state.staffPool.splice(index, 1);
  joinClub(state, club, s, termYear(state, years), wageFor(s, years));
}

/** Kullanıcı bir çalışanın işine son verir: tazminat ödenir, kişi havuza döner. */
export function fireStaff(state: GameState, staffId: number): void {
  const club = userClub(state);
  const index = club.staff.findIndex((s) => s.id === staffId);
  if (index < 0) bad('noStaff');
  const s = club.staff.splice(index, 1)[0]!;
  const cost = severanceOf(state, s);
  if (cost > 0) spend(club, L.otherOut, cost);
  dropBids(state, s.id);
  toPool(state, s);
  offend(state, s);
}

/** Kullanıcı çalışanının sözleşmesini bu sezondan başlayarak `years` sezona uzatır; istenen maaş ödenir. */
export function renewStaff(state: GameState, staffId: number, years: number): void {
  checkYears(years);
  const s = userClub(state).staff.find((x) => x.id === staffId);
  if (!s) bad('noStaff');
  if (s.leaving) bad('staffLeaving');
  if (state.staffBids.some((b) => b.staff === s.id)) bad('staffBid');
  const until = termYear(state, years);
  if (until <= s.until) bad('staffYears');
  raiseWage(state, s, wageFor(s, years, s.wage));
  s.until = until;
}

/** Kullanıcı başka kulübün çalışanını tazminatını kasadan ödeyerek alır. */
export function poachStaff(state: GameState, staffId: number, years: number): void {
  checkYears(years);
  const club = userClub(state);
  const from = state.clubs.find((c) => c.id !== club.id && c.staff.some((s) => s.id === staffId));
  if (!from) bad('noStaff');
  const s = from.staff.find((x) => x.id === staffId)!;
  if (staffOf(club, s.role).length >= ST.slots[s.role]!) bad('staffFull');
  if (!wouldJoin(from, club) || !settled(state, s)) bad('staffRefuses');
  const fee = buyoutOf(state, s);
  if (fee > club.fin.balance) bad('cash');
  moveStaff(state, from, club, s, fee, termYear(state, years), poachWage(s));
  fillStaff(state, from, deriveRng(state.meta.seed, 'staffFill', state.today, from.id));
}

/** Tazminat el değiştirir, kişi yeni kulübüne geçer. */
function moveStaff(state: GameState, from: Club, to: Club, s: Staff, fee: Money, until: number, wage: Money): void {
  from.staff = from.staff.filter((x) => x.id !== s.id);
  spend(to, L.otherOut, fee);
  earn(from, L.otherIn, fee);
  joinClub(state, to, s, until, wage);
}

/** Kulübün bu görevdeki en zayıfı; boş yer varsa null (`need` kişi tutulur). */
function weakest(club: Club, role: number, need: number): Staff | null | undefined {
  const list = staffOf(club, role);
  if (list.length < need) return null;
  let low: Staff | undefined;
  for (const s of list) if (!low || s.skill < low.skill) low = s;
  return low;
}

/** Ay başı: itibarı daha yüksek bir kulüp, kullanıcının kulübüne göre iyi olan bir çalışana teklif verebilir (ayda en çok bir). */
export function staffBidMonth(state: GameState): void {
  const club = userClub(state);
  const rng = deriveRng(state.meta.seed, 'staffBid', state.today);
  for (const s of club.staff) {
    const over = s.skill - staffLevel(club.rep);
    if (over < 1 || s.leaving || !settled(state, s) || state.staffBids.some((b) => b.staff === s.id)) continue;
    if (rng.float() >= Math.min(ST.bidMax, over * ST.bidChance)) continue;
    const fee = buyoutOf(state, s);
    const suitors = state.clubs.filter((c) => {
      if (c.id === club.id || c.rep <= club.rep || c.fin.balance < fee || aiSlots(c, s.role) === 0) return false;
      const low = weakest(c, s.role, aiSlots(c, s.role));
      return low === null || (low !== undefined && s.skill >= low.skill + ST.aiPoachGain);
    });
    if (suitors.length === 0) continue;
    const to = suitors[rng.int(0, suitors.length - 1)]!;
    const bid: StaffBid = { staff: s.id, club: to.id, fee, wage: poachWage(s), until: state.today + ST.bidDays };
    state.staffBids.push(bid);
    addInboxItem(state, 'inbox.staffBid', { name: nameOf(s), role: s.role, club: to.name, amount: bid.fee, days: ST.bidDays }, { t: 'staff', id: 0 });
    return;
  }
}

/** Hafta başı: süresi geçen teklif geri çevrilmiş sayılır. */
export function lapseStaffBids(state: GameState): void {
  if (state.staffBids.length === 0) return;
  for (const bid of [...state.staffBids]) {
    if (state.today <= bid.until) continue;
    refuse(state, bid);
    const s = userClub(state).staff.find((x) => x.id === bid.staff);
    if (s) addInboxItem(state, 'inbox.staffBidLapsed', { name: nameOf(s), role: s.role }, { t: 'staff', id: 0 });
  }
}

function refuse(state: GameState, bid: StaffBid): void {
  dropBids(state, bid.staff);
  const s = userClub(state).staff.find((x) => x.id === bid.staff);
  if (s) s.leaving = true;
}

/** Kullanıcı gelen teklifi yanıtlar (`BID`). */
export function answerStaffBid(state: GameState, staffId: number, choice: number): void {
  const bid = state.staffBids.find((b) => b.staff === staffId);
  const club = userClub(state);
  const s = club.staff.find((x) => x.id === staffId);
  if (!bid || !s) bad('noStaff');
  if (choice === BID.refuse) refuse(state, bid);
  else if (choice === BID.match) {
    dropBids(state, staffId);
    raiseWage(state, s, Math.max(s.wage, bid.wage));
    s.until = Math.max(s.until, state.season + 2);
  } else if (choice === BID.release) {
    dropBids(state, staffId);
    const to = state.clubs[bid.club]!;
    const low = weakest(to, s.role, aiSlots(to, s.role));
    if (low) {
      to.staff = to.staff.filter((x) => x.id !== low.id);
      toPool(state, low);
    }
    moveStaff(state, club, to, s, bid.fee, staffTerm(state.meta.seed, s.id, state.season), bid.wage);
  } else bad('staffBid');
}

/** Transfer dönemi açılınca: sportif direktör varsa önerilerinin hazır olduğunu bildirir. */
export function directorReport(state: GameState): void {
  if (staffOf(userClub(state), ROLE.director).length > 0) addInboxItem(state, 'inbox.directorReport', { window: state.transfers.window }, { t: 'staff', id: 1 });
}

/** Sözleşmesi bu sezonun sonunda biten çalışan sayısı (kullanıcının kulübü). */
export function expiringStaff(state: GameState): number {
  let n = 0;
  for (const s of userClub(state).staff) if (s.until <= state.season + 1) n++;
  return n;
}

/**
 * Sezon başı: yaşı gelenler emekli olur, biten sözleşmeler ve kulüpler arası geçişler işlenir, YZ kulüpleri boş görevlerini
 * itibar sırasıyla havuzun en iyileriyle doldurur, havuz tamamlanır. Kullanıcının kulübünde kimse kendiliğinden alınmaz.
 */
export function staffNewSeason(state: GameState): void {
  const rng = deriveRng(state.meta.seed, 'staff', state.season);
  const user = state.user.clubId;
  for (const club of state.clubs) {
    const stay: Staff[] = [];
    for (const s of club.staff) {
      if (ageOn(s.birth, state.today) < ST.retireAge) stay.push(s);
      else if (club.id === user) addInboxItem(state, 'inbox.staffRetired', { name: nameOf(s), role: s.role }, { t: 'staff', id: 0 });
    }
    club.staff = stay;
  }
  state.staffPool = state.staffPool.filter((s) => ageOn(s.birth, state.today) < ST.retireAge);
  for (const s of state.staffPool) {
    if (!s.leaving || s.until > state.season) continue;
    s.leaving = false;
    s.until = 0;
  }
  seasonDeals(state);
  const order = [...state.clubs].sort((a, b) => b.rep - a.rep || a.id - b.id);
  for (const club of order) if (club.id !== user) fillStaff(state, club, rng);
  for (let role = 0; role < ROLE_COUNT; role++) topUpRole(state, rng, role);
}

/** Biten sözleşmeler, sonra büyük YZ kulüplerinin küçük kulüplerden alımları. */
function seasonDeals(state: GameState): void {
  const rng = deriveRng(state.meta.seed, 'staffDeals', state.season);
  const user = state.user.clubId;
  // Eski sezonun teklifleri düşer: çalışan zaten ayrıldıysa ya da kulüp değiştiyse anlamsızdır.
  state.staffBids = [];
  for (const club of state.clubs) {
    const level = staffLevel(club.rep);
    const stay: Staff[] = [];
    for (const s of club.staff) {
      if (s.until > state.season) {
        stay.push(s);
        continue;
      }
      if (club.id === user) {
        addInboxItem(state, 'inbox.staffLeft', { name: nameOf(s), role: s.role }, { t: 'staff', id: 0 });
        const upset = s.leaving;
        toPool(state, s);
        if (upset) offend(state, s);
        continue;
      }
      const roll = rng.float();
      if (aiSlots(club, s.role) === 0 || (s.skill < level - ST.aiGap && roll < ST.aiRelease) || (s.skill > level + ST.aiGap && roll < ST.aiAmbition)) toPool(state, s);
      else {
        s.until = staffTerm(state.meta.seed, s.id, state.season);
        s.leaving = false;
        stay.push(s);
      }
    }
    club.staff = stay;
  }
  aiPoach(state, rng);
}

function aiPoach(state: GameState, rng: { float(): number; int(min: number, max: number): number }): void {
  const user = state.user.clubId;
  const byRole: { s: Staff; club: Club }[][] = Array.from({ length: ROLE_COUNT }, () => []);
  for (const club of state.clubs) if (club.id !== user) for (const s of club.staff) byRole[s.role]!.push({ s, club });
  for (const list of byRole) list.sort((a, b) => b.s.skill - a.s.skill || a.s.id - b.s.id);
  const moved = new Set<number>();
  const order = state.clubs.filter((c) => c.id !== user).sort((a, b) => b.rep - a.rep || a.id - b.id);
  for (const club of order) {
    const roll = rng.float();
    const role = rng.int(0, ROLE_COUNT - 1);
    if (roll >= ST.aiPoach || aiSlots(club, role) === 0) continue;
    const low = weakest(club, role, aiSlots(club, role));
    if (!low || moved.has(low.id)) continue;
    const pick = byRole[role]!.find((x) => !moved.has(x.s.id) && x.club.rep < club.rep * ST.joinRep && settled(state, x.s) && x.club.staff.includes(x.s));
    if (!pick || pick.s.skill < low.skill + ST.aiPoachGain) continue;
    const fee = buyoutOf(state, pick.s);
    if (fee > club.fin.balance) continue;
    club.staff = club.staff.filter((x) => x.id !== low.id);
    toPool(state, low);
    moveStaff(state, pick.club, club, pick.s, fee, staffTerm(state.meta.seed, pick.s.id, state.season), staffWage(role, pick.s.skill));
    moved.add(pick.s.id);
    moved.add(low.id);
  }
}
