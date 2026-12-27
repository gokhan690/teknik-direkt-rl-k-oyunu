/** Rakibe özel talimat paneli (şema v23): rakibin oyuncuları, verilen emirler ve emri sahada kimin üstlendiği. */

import { P, POS_LINE } from '../model/attrs';
import { fixtureById, teamNation } from '../model/friendly';
import type { GameState } from '../model/state';
import { shadowsOf } from '../match/watch';
import { ratingAt } from '../player/rating';
import { ownTactic, teamPlayers, userSide } from '../sim/ownTeam';
import { NO_RIVAL, rivalOf } from '../sim/userMatch';
import { bestNationalTactic } from '../intl/job';
import { WATCH_MAX } from '../tactics/tactic';
import { findPlayer } from '../world/lookup';
import { joinName, toOverall, type ClubRef } from './common';
import { teamRef } from './national';

export interface WatchTargetView {
  id: number;
  name: string;
  pos: number;
  /** Oynadığı mevkideki genel güç (1..99). */
  ovr: number;
  /** 0 emir yok, 1 yakın markaj, 2 üstüne bas. */
  mode: number;
  /** Maç sürerken emri üstlenen oyuncunun adı (emir yoksa, işlemiyorsa ya da maç başlamadıysa boş). */
  by: string;
}

export interface WatchView {
  opponent: ClubRef;
  /** Maç sürüyor mu: sürerken yalnız sahadakiler, başlamadıysa rakibin son ilk 11'i listelenir. */
  live: boolean;
  max: number;
  used: number;
  targets: WatchTargetView[];
}

/** Sıradaki ya da süren maçın rakibi için panel; rakip belli değilse null. Hücumcular başta, güçlü olan önde. */
export function watchView(state: GameState): WatchView | null {
  const rival = rivalOf(state);
  if (rival === NO_RIVAL) return null;
  const ms = state.live;
  const side = ms ? userSide(state, fixtureById(state, ms.fixture)!) : 0;
  const orders = ms ? ms.teams[side]!.tactic.watch : ownTactic(state).watch;
  const squad = ms ? [] : teamPlayers(state, rival);
  const reachable = (id: number) => (ms ? ms.players.some((p) => p.id === id && p.side !== side) : squad.includes(id));
  const targets: WatchTargetView[] = [];
  const add = (id: number, pos: number, mode: number, by: string): void => {
    const p = findPlayer(state, id);
    if (p && pos !== P.GK) targets.push({ id, name: joinName(p.first, p.last), pos, ovr: toOverall(ratingAt(p.attrs, p.pos, pos)), mode, by });
  };
  if (ms) {
    const own = ms.teams[side]!;
    const foe = ms.teams[1 - side]!;
    const shadows = shadowsOf(ms, side);
    foe.xi.forEach((index, slot) => {
      if (index < 0) return;
      const id = ms.players[index]!.id;
      const mode = orders.find((w) => w.id === id)?.mode ?? 0;
      const shadow = shadows.find((s) => s.target === slot);
      const man = shadow ? findPlayer(state, ms.players[own.xi[shadow.slot]!]!.id) : undefined;
      add(id, foe.tactic.slots[slot]!.pos, mode, man ? joinName(man.first, man.last) : '');
    });
  } else {
    // Milli takımın kalıcı taktiği yoktur: yardımcının sahaya süreceği 11 listelenir.
    const nation = teamNation(rival);
    const tactic = nation < 0 ? state.clubs[rival]!.tactic : bestNationalTactic(squad.flatMap((id) => findPlayer(state, id) ?? []));
    for (const slot of tactic.slots) {
      if (slot.player !== null) add(slot.player, slot.pos, orders.find((w) => w.id === slot.player)?.mode ?? 0, '');
    }
  }
  // Emir verilen ama ilk 11'de (canlı maçta sahada) olmayan oyuncu da listede kalır: emir görülsün, kaldırılabilsin.
  for (const w of orders) {
    if (targets.some((x) => x.id === w.id) || !reachable(w.id)) continue;
    const p = findPlayer(state, w.id);
    if (p) add(w.id, p.pos.indexOf(Math.max(...p.pos)), w.mode, '');
  }
  targets.sort((a, b) => POS_LINE[b.pos]! - POS_LINE[a.pos]! || b.ovr - a.ovr || a.id - b.id);
  return { opponent: teamRef(state, rival), live: ms !== null, max: WATCH_MAX, used: targets.filter((x) => x.mode !== 0).length, targets };
}
