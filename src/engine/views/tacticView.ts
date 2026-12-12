/** Taktik ekranının görünümü ve arayüzün ihtiyaç duyduğu sabit kataloglar (diziliş, rol, mevki adları). */

import { LEDGER_INCOME_COUNT, LEDGER_KEYS } from '../finance/ledger';
import { COACH, ENTRY, EV, OUTCOME, SHOT } from '../match/types';
import { ATTR_GROUPS, ATTR_KEYS, POS_COUNT, POS_KEYS, POS_LINE, POS_NATURAL } from '../model/attrs';
import type { GameState, Tactic } from '../model/state';
import { INJURIES } from '../player/injury';
import { ratingAt } from '../player/rating';
import { nextDisc } from '../player/stats';
import { FORMATIONS } from '../tactics/formations';
import { ROLES, ROLES_BY_POS } from '../tactics/roles';
import { cloneTactic, tacticProblems, type TacticProblem } from '../tactics/tactic';
import { benchFor, canPlay, findPlayer, squadOf } from '../world/lookup';
import { awayDays, injuryView, toOverall, type InjuryView } from './common';

/** Bu yatkınlığın altındaki oyuncu mevkiye yabancı sayılır (taktik ekranı uyarır). */
const POS_PLAYABLE = 12;

/** Oyun boyunca değişmeyen tablolar; arayüz bir kez ister. */
export interface CatalogView {
  attrs: string[];
  attrGroups: { group: string; from: number; to: number }[];
  positions: string[];
  /** Mevkinin hattı: 0 kaleci, 1 savunma, 2 orta saha, 3 hücum. */
  posLine: number[];
  formations: { key: string; slots: { pos: number; x: number }[] }[];
  roles: { key: string; positions: number[]; keyAttrs: number[] }[];
  rolesByPos: number[][];
  injuries: string[];
  ledger: string[];
  ledgerIncomeCount: number;
  /** Maç olayı türlerinin adları (EV sayısı → ad) ve şut türleri (SHOT sayısı → ad). */
  events: string[];
  shots: string[];
  /** Tehlikeli giriş türleri (ENTRY) ve YZ menajer hamleleri (COACH): sayı → ad. */
  entries: string[];
  coach: string[];
  /** Pozisyon sonuçları (OUTCOME): sayı → ad (0 boştur). */
  outcomes: string[];
}

/** `{ ad: sayı }` tablosunu sayıya göre sıralı ad dizisine çevirir. */
function namesByIndex(table: Readonly<Record<string, number>>): string[] {
  const out: string[] = [];
  for (const key of Object.keys(table).sort()) out[table[key]!] = key;
  return out;
}

export function catalogView(): CatalogView {
  return {
    attrs: [...ATTR_KEYS],
    attrGroups: ATTR_GROUPS.map((g) => ({ ...g })),
    positions: [...POS_KEYS],
    posLine: [...POS_LINE],
    formations: FORMATIONS.map((f) => ({ key: f.key, slots: f.slots.map((s) => ({ ...s })) })),
    roles: ROLES.map((r) => ({ key: r.key, positions: [...r.positions], keyAttrs: [...r.keyAttrs] })),
    rolesByPos: ROLES_BY_POS.map((list) => [...list]),
    injuries: INJURIES.map((i) => i.key),
    ledger: [...LEDGER_KEYS],
    ledgerIncomeCount: LEDGER_INCOME_COUNT,
    events: namesByIndex(EV),
    shots: namesByIndex(SHOT),
    entries: namesByIndex(ENTRY),
    coach: namesByIndex(COACH),
    outcomes: namesByIndex(OUTCOME),
  };
}

export interface TacticPlayerView {
  id: number;
  first: string;
  last: string;
  /** POS sırasıyla o mevkideki genel güç 1..99. */
  posOvr: number[];
  bestPos: number;
  cond: number;
  sharp: number;
  morale: number;
  injury: InjuryView | null;
  /** Milli takım izninden dönmesine kalan gün (izinde değilse 0). */
  away: number;
  susp: number;
  available: boolean;
}

export interface TacticView {
  tactic: Tactic;
  players: TacticPlayerView[];
  problems: TacticProblem[];
  benchSize: number;
  /** Yuva başına uyum: rolün anahtar özelliklerinin ortalaması (1..99; boş yuvada 0) ve mevki yatkınlığı (0 yabancı, 1 idare eder, 2 doğal). */
  fits: { role: number; fam: number }[];
  /** Kayıtlı düzen yuvaları: doluysa dizilişin adı, boşsa null. */
  presets: (string | null)[];
}

export function tacticPlayers(state: GameState, clubId: number): TacticPlayerView[] {
  const club = state.clubs[clubId]!;
  const disc = nextDisc(state, clubId);
  return squadOf(state, club).map((p) => {
    const posOvr: number[] = [];
    let best = 0;
    for (let pos = 0; pos < POS_COUNT; pos++) {
      posOvr.push(toOverall(ratingAt(p.attrs, p.pos, pos)));
      if (posOvr[pos]! > posOvr[best]!) best = pos;
    }
    return {
      id: p.id, first: p.first, last: p.last, posOvr, bestPos: best, cond: p.cond, sharp: p.sharp, morale: p.morale,
      injury: injuryView(state, p), away: awayDays(state, p), susp: p.susp[disc]!, available: canPlay(state, club, p, disc),
    };
  });
}

export function tacticView(state: GameState): TacticView {
  const club = state.clubs[state.user.clubId]!;
  const disc = nextDisc(state, club.id);
  const problems = tacticProblems(club.tactic, new Set(club.squad), (id) => {
    const p = findPlayer(state, id);
    return p !== undefined && canPlay(state, club, p, disc);
  });
  return {
    tactic: cloneTactic(club.tactic),
    players: tacticPlayers(state, club.id),
    problems,
    benchSize: benchFor(state, club, disc),
    fits: club.tactic.slots.map((slot) => {
      const p = slot.player === null ? undefined : findPlayer(state, slot.player);
      const keys = ROLES[slot.role]?.keyAttrs ?? [];
      if (!p || keys.length === 0) return { role: 0, fam: 2 };
      let sum = 0;
      for (const k of keys) sum += p.attrs[k]!;
      const fam = p.pos[slot.pos]!;
      return { role: toOverall(sum / keys.length), fam: fam >= POS_NATURAL ? 2 : fam >= POS_PLAYABLE ? 1 : 0 };
    }),
    presets: [0, 1, 2].map((i) => {
      const preset = state.user.presets[i];
      return preset ? FORMATIONS[preset.formation]?.key ?? '' : null;
    }),
  };
}
