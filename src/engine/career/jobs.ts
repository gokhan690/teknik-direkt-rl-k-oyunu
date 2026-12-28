/**
 * İş piyasası: kullanıcının kulüp değiştirmesi. Boş koltuklara menajer itibarı yeterse geçilebilir;
 * kovulduktan sonra kapısı açık kulüplerden biri seçilmeden oyun ilerlemez.
 */

import { closeCareerSpell } from './records';
import { BALANCE } from '../balance';
import { EngineError } from '../model/errors';
import type { Club, GameState } from '../model/state';
import { addInboxItem } from '../sim/inbox';
import { addNews } from '../sim/news';
import { dismiss, isVacant } from './managers';
import { resetPressForNewClub } from './press';
import { mixedPieces } from '../tactics/tactic';

const B = BALANCE.board;

function bad(reason: string): never {
  throw new EngineError('game.badCommand', { reason });
}

/** Kullanıcının bu kulübün başına geçip geçemeyeceği. */
export function canTakeJob(state: GameState, club: Club): boolean {
  if (club.id === state.user.clubId) return false;
  // Arka plan ülkesinin kulübü yönetilemez: dünyada yalnızca kıta kupası rakibi olarak bulunur.
  if (state.world.background.includes(club.nation)) return false;
  if (state.user.fired) return state.user.offers.includes(club.id);
  return isVacant(state, club) && club.rep <= state.user.rep * B.jobRepRatio;
}

/** Kullanıcıya açık işler: kovulduysa kapısı açık kulüpler, değilse boş koltuklar (itibara göre sıralı). */
export function openJobs(state: GameState): Club[] {
  const ids = state.user.fired ? state.user.offers : state.jobs.map((j) => j.club);
  return ids
    .map((id) => state.clubs[id]!)
    .filter((c) => c.id !== state.user.clubId && !state.world.background.includes(c.nation) && (state.user.fired || isVacant(state, c)))
    .sort((a, b) => b.rep - a.rep || a.id - b.id);
}

/** Kullanıcı başka bir kulübün başına geçer. Eski kulübün koltuğu boşalır, yeni kulübün menajeri ayrılır. */
export function takeJob(state: GameState, clubId: number): void {
  const club = state.clubs[clubId];
  if (!club) bad('noClub');
  if (state.pending !== null && state.pending.kind !== 'fired') bad('busy');
  if (!canTakeJob(state, club)) bad('jobClosed');

  closeCareerSpell(state);
  const user = state.user;
  const old = state.clubs[user.clubId]!;
  if (club.manager !== null) dismiss(state, club);
  state.jobs = state.jobs.filter((j) => j.club !== club.id);
  user.clubId = club.id;
  user.since = state.today;
  user.fired = false;
  user.offers = [];
  old.manager = null;
  // Sahada gösterilen oyun hocayla birlikte gider: rakipler kullanıcıyı yeni kulübünde de son maçlarından tanır.
  club.shown = old.shown;
  old.shown = [];
  // İkinci diziliş, rakibe özel talimat ve duran top düzeni de kullanıcınındır: yeni hoca maç başına kendisi karar verir (`career/secondChoice.ts`).
  old.tactic.defShape = null;
  old.tactic.watch = [];
  old.tactic.pieces = mixedPieces();
  if (!state.jobs.some((j) => j.club === old.id)) state.jobs.push({ club: old.id, day: state.today });
  old.board.confidence = Math.max(old.board.confidence, 50);
  old.board.warned = false;
  // Güven gerekçeleri menajerin o kulüpteki dönemine aittir.
  old.board.notes = [];
  club.board.notes = [];
  club.board.confidence = Math.max(club.board.confidence, 60);
  club.board.warned = false;

  // Kullanıcıya bağlı yarım işler eski kulüpte kalır: teklifler, kısa liste, gözlemci görevleri.
  state.transfers.offers = [];
  state.transfers.shortlist = [];
  for (const p of state.players) delete p.keep;
  state.staffBids = [];
  state.scouting.missions = [];
  state.scouting.reports = [];
  state.live = null;
  state.lastMatch = null;
  state.pending = null;
  state.press = null;
  resetPressForNewClub(state);
  state.talk = { fixture: -1, used: 0 };
  addNews(state, 'news.userJob', { club: club.name, manager: state.meta.managerName }, { t: 'club', id: club.id });
  if (!state.world.active.includes(club.nation)) {
    state.world.active.push(club.nation);
    state.world.active.sort((a, b) => a - b);
  }
  for (const p of state.players) if (p.clubId === club.id) p.known = 100;
  for (const p of [...club.u19, ...club.reserve]) p.known = 100;
  addInboxItem(state, 'inbox.newJob', { club: club.name }, { t: 'club', id: club.id });
}
