/**
 * Kayıt listesi görünümleri (V4.1 / A1.2, D9.1): kıta kupası listesi ve (liginde yetişmiş oyuncu kotalı liste kuralı
 * olan kulüpte) lig listesi. Her oyuncu satırı yetişme düzeyini ve bunun bilinmeyen geçmişe dayanan bir varsayımdan
 * mı çıktığını taşır; liste satırı yetişmiş sayılarını ve bileşimin taşıyabileceği en çok oyuncuyu gösterir. Kurallar
 * `comp/registration.ts` içindedir; ekran bu görünümü okur, değişiklik `setEuroList` / `setLeagueList` komutlarıyla.
 */

import { ageOn } from '../core/gameDate';
import { BALANCE } from '../balance';
import { POS_COUNT } from '../model/attrs';
import type { Club, GameState } from '../model/state';
import { contCupOf, countList, euroListOpen, isListYouth, leagueListOpen, leagueRuleOf, REG_CONT, REG_LEAGUE, trainedFor } from '../comp/registration';
import { contListRule, type ListRule } from '../comp/ruleBook';
import { ratingAt } from '../player/rating';
import { squadOf } from '../world/lookup';
import { toOverall } from './common';

export interface RegListRow {
  id: number;
  first: string;
  last: string;
  age: number;
  ovr: number;
  listed: boolean;
  /** Listeye yazılmadan oynayabilen genç. */
  youth: boolean;
  /** Yetişme düzeyi: 0 yok, 1 federasyonda (ülkede), 2 kulüpte; `est` kariyer öncesi geçmiş varsayımla sayıldıysa. */
  trained: number;
  est: boolean;
}

export interface RegListView {
  /** 0 lig listesi, 2 kıta kupası listesi (`REG_LEAGUE`, `REG_CONT`). */
  kind: number;
  /** Şu an değiştirilebilir mi. */
  open: boolean;
  count: number;
  max: number;
  /** Kota: en az yetişmiş oyuncu ve bunun en az kulüpte yetişmiş payı (0 ise kota yok). */
  local: number;
  clubMin: number;
  /** Listedeki (genç olmayan) oyuncuların yetişme dağılımı ve bu bileşimle yazılabilecek en çok oyuncu. */
  clubTrained: number;
  assocTrained: number;
  cap: number;
  /** Kural kaynaklı mı (0) yoksa oyun varsayımı mı (1). */
  status: number;
  youthAge: number;
  /** Listesiz oynayabilen gençlerin en erken doğum yılı (1 Ocak). */
  youthYear: number;
  players: RegListRow[];
}

function view(state: GameState, club: Club, kind: number, rule: ListRule, ids: readonly number[], open: boolean): RegListView {
  const squad = squadOf(state, club);
  const players = squad.map((p): RegListRow => {
    let best = 0;
    for (let pos = 0; pos < POS_COUNT; pos++) best = Math.max(best, toOverall(ratingAt(p.attrs, p.pos, pos)));
    const trained = rule.local > 0 ? trainedFor(state, p, club.id) : { level: 0, est: false };
    return {
      id: p.id, first: p.first, last: p.last, age: ageOn(p.birth, state.today), ovr: best, listed: ids.includes(p.id),
      youth: isListYouth(state, p), trained: trained.level, est: trained.est,
    };
  });
  players.sort((a, b) => b.ovr - a.ovr || a.id - b.id);
  const listed = squad.filter((p) => ids.includes(p.id) && !isListYouth(state, p));
  const count = countList(state, club.id, listed, rule);
  return {
    kind, open, count: players.filter((p) => p.listed).length, max: rule.max, local: rule.local, clubMin: rule.club,
    clubTrained: count.club, assocTrained: count.assoc, cap: Math.min(rule.max, count.cap), status: rule.status,
    youthAge: BALANCE.cup.listYouthAge, youthYear: state.season - BALANCE.cup.listYouthAge, players,
  };
}

/** Kullanıcının kıta kupası listesi; liste kurulmadıysa null. */
export function euroRegView(state: GameState): RegListView | null {
  const club = state.clubs[state.user.clubId]!;
  if (club.euro.length === 0) return null;
  return view(state, club, REG_CONT, contListRule(contCupOf(state, club.id)), club.euro, euroListOpen(state, club));
}

/** Kullanıcının lig listesi; liginde liste kuralı yoksa ya da liste kurulmadıysa null. */
export function leagueRegView(state: GameState): RegListView | null {
  const club = state.clubs[state.user.clubId]!;
  const rule = leagueRuleOf(state, club);
  if (!rule || !club.lg || club.lg.length === 0) return null;
  return view(state, club, REG_LEAGUE, rule, club.lg, leagueListOpen(state));
}
