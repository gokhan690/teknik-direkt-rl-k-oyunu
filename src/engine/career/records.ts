/**
 * Kariyer kayıtları: kullanıcının sezon geçmişi, dünya rekorları, ayın oyuncusu ve sezonun menajeri.
 * Rekorlar ve geçmiş sezon devrinde yazılır.
 */

import { BALANCE } from '../balance';
import { isFriendly } from '../model/friendly';
import type { CareerLine, Competition, GameState, Player, SeasonAward } from '../model/state';
import { seasonClubs } from '../player/stats';
import { addInboxItem } from '../sim/inbox';
import { addNews } from '../sim/news';
import { managerOf } from './managers';

const R = BALANCE.records;

function setRecord(state: GameState, key: string, value: number, name: string, club: string): void {
  if (value <= 0) return;
  const current = state.records.find((r) => r.key === key);
  if (current && current.value >= value) return;
  const entry = { key, value, name, club, season: state.season };
  if (current) Object.assign(current, entry);
  else state.records.push(entry);
}

const nameOf = (p: Player) => `${p.first} ${p.last}`;

const clubName = (state: GameState, p: Player) => (p.clubId === null ? '' : state.clubs[p.clubId]!.name);

/** Oyuncunun bu sezon forma giydiği kulüplerin adı (" / " ile); satırı yoksa bugünkü kulübü. */
function seasonClubNames(state: GameState, p: Player): string {
  const clubs = seasonClubs(p);
  return clubs.length === 0 ? clubName(state, p) : clubs.map((id) => state.clubs[id]!.name).join(' / ');
}

/** Milli maç ve milli gol rekorları (sezon sonunda ve turnuva finalinden sonra). */
export function updateIntlRecords(state: GameState): void {
  let caps: Player | null = null;
  let intGoals: Player | null = null;
  for (const p of state.players) {
    if (!caps || p.caps > caps.caps) caps = p;
    if (!intGoals || p.intGoals > intGoals.intGoals) intGoals = p;
  }
  if (caps) setRecord(state, 'caps', caps.caps, nameOf(caps), clubName(state, caps));
  if (intGoals) setRecord(state, 'intGoals', intGoals.intGoals, nameOf(intGoals), clubName(state, intGoals));
}

/** Sezon sonunda (istatistikler sıfırlanmadan) rekorları günceller. */
export function updateRecords(state: GameState): void {
  let goals: Player | null = null;
  let assists: Player | null = null;
  for (const p of state.players) {
    if (!goals || p.stats.goals > goals.stats.goals) goals = p;
    if (!assists || p.stats.assists > assists.stats.assists) assists = p;
  }
  // Sezon rekoru oyuncunun o sezon forma giydiği kulüp(ler)le yazılır: sezon içinde ayrılmış ya da serbest kalmış
  // olsa da rekor, golleri attığı kulüplerin adını taşır.
  if (goals) setRecord(state, 'seasonGoals', goals.stats.goals, nameOf(goals), seasonClubNames(state, goals));
  if (assists) setRecord(state, 'seasonAssists', assists.stats.assists, nameOf(assists), seasonClubNames(state, assists));
  updateIntlRecords(state);
  for (const comp of state.comps) {
    const top = comp.table[0];
    if (top) setRecord(state, 'seasonPoints', top.pts, state.clubs[top.club]!.name, comp.name);
  }
  for (const t of state.transfers.history) {
    if (t.kind === 'transfer' && t.to !== null) setRecord(state, 'fee', t.fee, t.name, state.clubs[t.to]!.name);
  }
}

/** Sezonun menajeri: yönetimin beklediği sıranın en çok üstüne çıkan kulübün menajeri. */
export function managerAward(state: GameState, comp: Competition): SeasonAward | null {
  let best = -1;
  let gain = 0;
  comp.table.forEach((row, index) => {
    const target = state.clubs[row.club]!.board.target;
    if (target === 0) return;
    const over = target - (index + 1);
    if (best < 0 || over > gain) {
      best = row.club;
      gain = over;
    }
  });
  if (best < 0) return null;
  const club = state.clubs[best]!;
  const manager = managerOf(state, club);
  const name = club.id === state.user.clubId ? state.meta.managerName : manager ? `${manager.first} ${manager.last}` : '';
  if (name === '') return null;
  return { kind: 'bestManager', comp: comp.id, player: -1, name, club: club.id, clubs: [club.id], value: gain };
}

/**
 * Kullanıcının bu sezon kulübüyle kazandığı kupalar: finali o göreve geldikten sonra oynananlar. Yükselme play-off'u kupa değildir
 * (tür 5); iki konferanslı ligin play-off'u lig şampiyonluğudur.
 */
export function cupsWon(state: GameState): number {
  const club = state.clubs[state.user.clubId]!;
  const comp = state.comps[club.comp]!;
  let won = 0;
  for (const cup of state.cups) {
    if (cup.winner !== club.id || (cup.kind === 5 && !comp.conf)) continue;
    let last = -1;
    for (const f of state.fixtures) if (f.cup === cup.id && f.played && f.day > last) last = f.day;
    if (last < 0 || last >= state.user.since) won++;
  }
  return won;
}

/** Kullanıcı göreve geldiğinden beri kulübünün bu sezon oynadığı resmî maç var mı (`league`: yalnız kendi liginin maçları). */
function managedMatch(state: GameState, league: boolean): boolean {
  const { clubId, since } = state.user;
  const comp = state.clubs[clubId]!.comp;
  return state.fixtures.some(
    (f) => f.played && f.day >= since && (f.home === clubId || f.away === clubId) && (league ? f.comp === comp : !isFriendly(f)),
  );
}

/** Süren sezonun özeti yazıldı mı: son maçtan yeni sezona kadar (1 Temmuz) sezon numarası aynı kalır. */
export const seasonClosed = (state: GameState): boolean => state.archive[state.archive.length - 1]?.season === state.season;

/**
 * Kullanıcının kulüpteki döneminin satırı: kulüpten ayrılırken ve sezon bitince yazılır. O kulüple hiç resmî maça çıkmamış hocaya
 * satır yazılmaz; özeti yazılmış sezonun satırı da değişmez.
 */
export function closeCareerSpell(state: GameState): void {
  if (!seasonClosed(state) && managedMatch(state, false)) writeCareerLine(state);
}

/**
 * Kullanıcının bu kulüpteki sezon satırı. Aynı sezon ve kulüp için ikinci satır açılmaz: sezon içinde eski kulübüne dönen hocanın
 * satırı güncellenir, bu dönemde kazandıkları eskisine eklenir (dönem başına bir kez çağrılır: `closeCareerSpell`).
 */
export function writeCareerLine(state: GameState): void {
  const user = state.user;
  const club = state.clubs[user.clubId]!;
  const comp = state.comps[club.comp]!;
  const index = comp.table.findIndex((r) => r.club === club.id);
  const first = !comp.conf && index === 0 && comp.table[0]!.p > 0 && comp.table[0]!.p >= (comp.clubs.length - 1) * 2;
  // Lig bittikten sonra gelen hoca şampiyonluğu kazanmış sayılmaz.
  const champion = first && managedMatch(state, true) ? 1 : 0;
  const titles = champion + cupsWon(state);
  const line: CareerLine = {
    season: state.season, club: club.id, clubName: club.name, compName: comp.name, pos: index + 1,
    pts: index >= 0 ? comp.table[index]!.pts : 0, target: club.board.target, titles,
  };
  const old = user.history.find((h) => h.season === state.season && h.club === club.id);
  if (old) {
    Object.assign(old, line, { titles: old.titles + titles });
    return;
  }
  user.history.push(line);
  if (user.history.length > R.careerKept) user.history.shift();
}

/** Ay başı: kullanıcının liginde son maçlarının puan ortalaması en yüksek oyuncu ayın oyuncusu seçilir. */
export function monthAward(state: GameState, month: number): void {
  const club = state.clubs[state.user.clubId]!;
  const comp = state.comps[club.comp]!;
  const row = comp.table.find((r) => r.club === club.id);
  // Lig oynanmıyorsa (yaz arası) ödül verilmez.
  if (!row || row.p === 0 || month === 7 || month === 8) return;
  const inComp = new Set(comp.clubs);
  let best: Player | null = null;
  let bestAvg = 0;
  for (const p of state.players) {
    if (p.clubId === null || !inComp.has(p.clubId) || p.form.length < R.monthMinGames) continue;
    let sum = 0;
    for (const f of p.form) sum += f;
    const avg = sum / p.form.length;
    if (avg > bestAvg) {
      bestAvg = avg;
      best = p;
    }
  }
  if (!best || best.clubId === null) return;
  // Geçen ayın ödülü: ay 1 → 12.
  const awardMonth = month === 1 ? 12 : month - 1;
  if (state.monthAwards.some((a) => a.season === state.season && a.month === awardMonth)) return;
  state.monthAwards.push({ season: state.season, month: awardMonth, comp: comp.id, player: best.id, name: nameOf(best), club: best.clubId, value: Math.round(bestAvg) });
  if (state.monthAwards.length > R.monthKept) state.monthAwards.shift();
  addNews(state, 'news.playerOfMonth', { player: nameOf(best), club: state.clubs[best.clubId]!.name, comp: comp.name }, { t: 'player', id: best.id });
  if (best.clubId === club.id) addInboxItem(state, 'inbox.playerOfMonth', { player: nameOf(best) }, { t: 'player', id: best.id });
}
