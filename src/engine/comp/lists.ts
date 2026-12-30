/**
 * Kayıt listelerinin yaşam döngüsü (V4.1 / A1.2, D9.1): lig listesi (liginde yetişmiş oyuncu kotalı liste kuralı
 * olan kulüplerde) ve kıta kupası listesi. Kurallar `comp/registration.ts` içindedir; burada listeler kurulur,
 * onarılır ve kullanıcının değişikliği doğrulanır. Rastgelelik yoktur.
 *
 * Günlük eşitleme (`syncRegistrations`): liste açıkken YZ kulübünün listesi baştan, geçerli olarak kurulur; kullanıcının
 * listesi korunur, ayrılanlar düşer, bugün ya da dün kulübe katılan oyuncu yer ve kota izin veriyorsa eklenir. Liste
 * kapalıyken yalnızca ayrılanlar düşer: kapanıştan sonra gelen oyuncu sonraki döneme kadar listeye giremez.
 */

import { EngineError as EngineError_i } from '../model/errors';
import type { Club, GameState } from '../model/state';
import { addInboxItem as addInboxItem_i } from '../sim/inbox';
import { isListYouth as isListYouth_i, squadOf as squadOf_i } from '../world/lookup';
import { buildList as buildList_i, countList as countList_i, euroContext as euroContext_i, euroListOpenIn as euroListOpenIn_i, leagueListOpen as leagueListOpen_i, leagueRuleOf as leagueRuleOf_i } from './registration';
import { contListRule as contListRule_i } from './ruleBook';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const EngineError = EngineError_i;
const addInboxItem = addInboxItem_i;
const isListYouth = isListYouth_i;
const squadOf = squadOf_i;
const buildList = buildList_i;
const countList = countList_i;
const euroContext = euroContext_i;
const euroListOpenIn = euroListOpenIn_i;
const leagueListOpen = leagueListOpen_i;
const leagueRuleOf = leagueRuleOf_i;
const contListRule = contListRule_i;

/** Kulübün lig listesini kurar ya da onarır; ligde liste kuralı yoksa listeyi kaldırır. */
export function refreshLeagueList(state: GameState, club: Club, rebuild: boolean): void {
  const rule = leagueRuleOf(state, club);
  if (!rule) {
    if (club.lg !== undefined) club.lg = undefined;
    return;
  }
  const squad = squadOf(state, club);
  club.lg = buildList(state, club.id, squad, rule, rebuild ? [] : (club.lg ?? []));
}

function joinedLately(state: GameState, club: Club): number[] {
  return squadOf(state, club).filter((p) => p.joined >= state.today - 1 && !isListYouth(state, p)).map((p) => p.id);
}

/** Kullanıcının listesi: korunur, ayrılanlar düşer; liste açıksa yeni gelenler yer ve kota izin verdiğince eklenir. */
function userList(state: GameState, club: Club, ids: readonly number[], open: boolean, rule: Parameters<typeof buildList>[3]): number[] {
  const squad = squadOf(state, club);
  const kept = ids.filter((id) => club.squad.includes(id));
  if (!open) return kept;
  const fresh = joinedLately(state, club).filter((id) => !kept.includes(id));
  if (fresh.length === 0) return kept;
  // Yeni gelenleri tek tek ekler: liste dolu ya da kota bozulacaksa eklenmez (kullanıcı nedeni ekranda görür).
  const out = [...kept];
  for (const id of fresh) {
    if (out.length >= rule.max) break;
    const next = squad.filter((p) => out.includes(p.id) || p.id === id);
    const count = countList(state, club.id, next.filter((p) => !isListYouth(state, p)), rule);
    if (count.total <= count.cap) out.push(id);
  }
  return out.sort((a, b) => a - b);
}

/** Listeden kadrodan ayrılanlar düşer (sıra korunur); ayrılan yoksa liste aynen kalır (kadro kümesi bir kez kurulur). */
function stillIn(squad: readonly number[], list: readonly number[]): number[] {
  const here = new Set(squad);
  return list.filter((id) => here.has(id));
}

/** Günlük: bütün kayıt listelerini eşitler (bkz. modül açıklaması). */
export function syncRegistrations(state: GameState): void {
  const user = state.user.clubId;
  const leagueOpen = leagueListOpen(state);
  let euro: ReturnType<typeof euroContext> | null = null;
  for (const club of state.clubs) {
    const rule = leagueRuleOf(state, club);
    if (!rule) {
      if (club.lg !== undefined) club.lg = undefined;
    } else if (club.lg === undefined || club.lg.length === 0) {
      refreshLeagueList(state, club, true);
    } else if (club.id === user) {
      const before = club.lg.length;
      club.lg = userList(state, club, club.lg, leagueOpen, rule);
      // Kullanıcının listesi ayrılanlar yüzünden kotayı bozarsa (ör. yetişmiş oyuncu satıldı) onarılır ve haber verilir.
      const fixed = buildList(state, club.id, squadOf(state, club), rule, club.lg);
      if (fixed.length < club.lg.length) {
        club.lg = fixed;
        addInboxItem(state, 'inbox.listTrimmed', { list: 0, before, after: fixed.length }, { t: 'club', id: club.id });
      }
    } else if (leagueOpen) {
      club.lg = buildList(state, club.id, squadOf(state, club), rule, []);
    } else {
      club.lg = stillIn(club.squad, club.lg);
    }
    if (club.euro.length === 0) continue;
    euro ??= euroContext(state);
    const open = euroListOpenIn(state, club, euro);
    if (club.id === user) {
      club.euro = userList(state, club, club.euro, open, contListRule(euro.cupOf.get(club.id)));
    } else if (open) {
      club.euro = buildList(state, club.id, squadOf(state, club), contListRule(euro.cupOf.get(club.id)), []);
    } else {
      club.euro = stillIn(club.squad, club.euro);
    }
  }
}

/**
 * Kullanıcı bir oyuncusunu lig listesine alır ya da çıkarır. Geçersiz liste gönderilemez: liste kapalıysa
 * (`leagueListClosed`), doluysa (`leagueListFull`) ya da oyuncu yetişmiş oyuncu kotasını bozacaksa (`leagueListLocal`)
 * reddedilir. Listeden çıkarmak kotayı hiçbir zaman bozmaz.
 */
export function setLeagueList(state: GameState, playerId: number, on: boolean): void {
  const bad = (reason: string): never => {
    throw new EngineError('game.badCommand', { reason });
  };
  const club = state.clubs[state.user.clubId]!;
  const rule = leagueRuleOf(state, club);
  if (!rule || club.lg === undefined) bad('noLeagueList');
  if (!leagueListOpen(state)) bad('leagueListClosed');
  if (!club.squad.includes(playerId)) bad('noPlayer');
  const list = club.lg!.filter((id) => club.squad.includes(id));
  const index = list.indexOf(playerId);
  if (!on) {
    if (index < 0) return;
    if (list.length <= 11) bad('leagueListMin');
    list.splice(index, 1);
    club.lg = list;
    return;
  }
  if (index >= 0) return;
  if (list.length >= rule!.max) bad('leagueListFull');
  const next = squadOf(state, club).filter((p) => list.includes(p.id) || p.id === playerId);
  const count = countList(state, club.id, next.filter((p) => !isListYouth(state, p) || p.id === playerId), rule!);
  if (count.total > count.cap) bad('leagueListLocal');
  list.push(playerId);
  club.lg = list.sort((a, b) => a - b);
}
