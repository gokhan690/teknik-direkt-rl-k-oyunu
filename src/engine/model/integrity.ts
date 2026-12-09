/**
 * Durum bütünlüğü denetimi: kimlik ↔ indeks eşleşmeleri ve çapraz başvurular. Kayıt yüklenirken bozuk
 * dosyayı yakalamak ve testlerde simülasyonun durumu tutarlı bıraktığını doğrulamak için kullanılır.
 */

import type { GameState } from './state';

/** Bulunan sorunların listesi (boş = tutarlı). En fazla `limit` sorun döner. */
export function stateProblems(state: GameState, limit = 20): string[] {
  const out: string[] = [];
  const add = (text: string) => {
    if (out.length < limit) out.push(text);
  };
  const clubCount = state.clubs.length;
  const players = new Map<number, number | null>();
  let last = 0;
  for (const p of state.players) {
    if (!Number.isInteger(p.id) || p.id <= last) add(`oyuncu sırası: ${p.id}`);
    last = p.id;
    if (p.clubId !== null && (p.clubId < 0 || p.clubId >= clubCount)) add(`oyuncu ${p.id}: kulüp ${p.clubId}`);
    if ((p.clubId === null) !== (p.contract === null)) add(`oyuncu ${p.id}: sözleşme/kulüp uyumsuz`);
    players.set(p.id, p.clubId);
  }
  if (last >= state.nextPlayerId) add('nextPlayerId');
  const seen = new Set<number>();
  state.clubs.forEach((club, i) => {
    if (club.id !== i) add(`kulüp kimliği: ${club.id}`);
    const comp = state.comps[club.comp];
    if (!comp || !comp.clubs.includes(club.id)) add(`kulüp ${i}: müsabaka`);
    for (const id of club.squad) {
      if (players.get(id) !== i) add(`kulüp ${i}: kadrodaki oyuncu ${id}`);
      if (seen.has(id)) add(`oyuncu ${id} iki kadroda`);
      seen.add(id);
    }
    const inTactic = new Set<number>();
    for (const slot of club.tactic.slots) {
      if (slot.player === null) continue;
      if (players.get(slot.player) !== i || inTactic.has(slot.player)) add(`kulüp ${i}: taktikteki oyuncu ${slot.player}`);
      inTactic.add(slot.player);
    }
    for (const id of club.tactic.bench) {
      if (players.get(id) !== i || inTactic.has(id)) add(`kulüp ${i}: yedekteki oyuncu ${id}`);
      inTactic.add(id);
    }
  });
  for (const [id, clubId] of players) {
    if (clubId !== null && !seen.has(id)) add(`oyuncu ${id}: kadroda değil`);
  }
  state.comps.forEach((comp, i) => {
    if (comp.id !== i) add(`müsabaka kimliği: ${comp.id}`);
    if (comp.table.length !== comp.clubs.length) add(`müsabaka ${i}: tablo`);
    for (const id of comp.clubs) if (state.clubs[id]?.comp !== i) add(`müsabaka ${i}: kulüp ${id}`);
  });
  let day = 0;
  state.fixtures.forEach((f, i) => {
    if (f.id !== i) add(`fikstür kimliği: ${f.id}`);
    if (f.day < day) add(`fikstür sırası: ${i}`);
    day = f.day;
    if (!state.clubs[f.home] || !state.clubs[f.away] || !state.comps[f.comp]) add(`fikstür ${i}: başvuru`);
  });
  if (!state.clubs[state.user.clubId]) add('kullanıcı kulübü');
  if (state.pending?.kind === 'match' && !state.fixtures[state.pending.fixture]) add('bekleyen maç');
  if (state.live !== null && state.pending?.kind !== 'match') add('canlı maç bekleyen maç olmadan');
  return out;
}
