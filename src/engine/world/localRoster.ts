/**
 * Güncel kadro kipi (`guncel-2026-27` katmanının `kadro` tablosu): başlangıç kadrolarını (`StartRoster`) katmandaki kulüplere
 * göre yeniden dağıtır. Dünya üretimi kadro yuvalarını ve eksikleri zaten bu yapıdan kurar, yani yeni bir mekanizma yoktur:
 * - Oyuncu yeni kulübünün adlı kadrosuna girer; kadro planını aşarsa `worldRoster`ın kesimi (`pickNamed`) uygulanır.
 * - Eski kulübünde yuvası `late` (sonradan ayrılan) olarak işaretlenir: yuva, kulübün kadro kademesine göre tohumdan üretilen
 *   oyuncuyla dolar (kadro boyu ve tescil kuralları değişmez).
 * - `null` (oyun dünyasındaki kulüplerin dışına gitti): oyuncu dünyaya HİÇ girmez (serbest oyuncu yapılmaz: bir kulübü vardır,
 *   yalnız bu dünyada değildir; paketteki "eski kulübü yüklenmemiş" oyuncuyla aynı kural, `StartRoster.absent`).
 * - Tabloda satırı OLMAYAN oyuncuda paketin kendi kaydı geçerlidir: paket kadrosu kaynağın okunduğu günü gösterir. `left` varsa
 *   oyuncu kulübünden ayrılmıştır (dünyaya girmez, `null` ile aynı); 1 Temmuz'dan sonra geldiyse (`move`, tam tarihli `since`)
 *   eski kulübünde ya da serbest değil, paketteki kulübünde başlar. 1 Temmuz kipinde (tablo yok) bu kurallar uygulanmaz.
 * Sıra: oyuncular paket kimliğine göre sıralı işlenir (paket sırasından bağımsız, deterministik). Başlangıçta kiralıkta olan
 * oyuncu (paket kaydına göre ayrılmış olan dışında) ve çözülemeyen kulüp başvurusu atlanır (sayılır). Tablonun günü biliniyorsa
 * (`LocalCalibration.asOf`) kiralık oyuncuda da tablo geçerlidir; kiralık kaydı ayrıca bağlanır (`startRoster.ts startLoanOf`).
 */

import type { Day } from '../core/gameDate';
import { packSquadTeams, type DataPack, type PackSquadPlayer } from '../datapack/schema';
import { clubKey, playerKey, type LocalCalibration } from '../datapack/localCalibration';
import { startLoanActive, type StartRoster } from './startRoster';

export interface SquadMoveResult {
  moved: number;
  left: number;
  skipped: number;
  /** `moved`/`left` içinde tablodan değil paketin `left`/geliş kaydından gelenler. */
  byPack: number;
}

export function applyLocalSquads(
  base: DataPack, roster: StartRoster, cal: LocalCalibration, keys: ReadonlyMap<PackSquadPlayer, string>, startDay: Day,
): SquadMoveResult {
  const result: SquadMoveResult = { moved: 0, left: 0, skipped: 0, byPack: 0 };
  const table = cal.squad;
  if (table === null || table.size === 0) return result;

  // Kulüp başvurusu → kadro anahtarı (`ülke|kulüp`); hem özetli (`k…`) hem düz biçim kabul edilir.
  const byRef = new Map<string, string>();
  const names = new Map<string, string>();
  /** Paketteki kulübü (kaynağın okunduğu gün): satırı olmayan oyuncunun güncel kulübü. */
  const packClub = new Map<PackSquadPlayer, string>();
  for (const team of packSquadTeams(base.nations)) {
    const key = `${team.nation.code}|${team.name}`;
    for (const e of team.players) packClub.set(e, key);
    for (const ref of [key, clubKey(team.nation.code, team.name)]) {
      byRef.set(ref, key);
      names.set(ref, team.name);
    }
  }

  interface Where {
    entry: PackSquadPlayer;
    hk: string;
    squad: string | null;
    late: string[];
    free: boolean;
    /** Satırı yok: paketin kendi kaydı uygulanır. */
    byPack: boolean;
  }
  const found = new Map<PackSquadPlayer, Where>();
  const where = (entry: PackSquadPlayer): Where => {
    let w = found.get(entry);
    if (w) return w;
    const hk = playerKey(keys.get(entry) ?? '');
    w = { entry, hk, squad: null, late: [], free: false, byPack: !table.has(hk) };
    found.set(entry, w);
    return w;
  };
  for (const [club, list] of roster.squads) for (const e of list) where(e).squad = club;
  for (const [club, list] of roster.late) for (const e of list) where(e).late.push(club);
  for (const f of roster.free) where(f.entry).free = true;

  const order = [...found.values()].sort((a, b) => {
    const ka = keys.get(a.entry) ?? '';
    const kb = keys.get(b.entry) ?? '';
    return ka < kb ? -1 : ka > kb ? 1 : 0;
  });
  const drop = (list: PackSquadPlayer[] | undefined, entry: PackSquadPlayer): PackSquadPlayer[] =>
    (list ?? []).filter((e) => e !== entry);
  for (const w of order) {
    const gone = w.byPack && w.entry.left !== undefined;
    const target = w.byPack ? (gone ? null : packClub.get(w.entry) ?? null) : table.get(w.hk) ?? null;
    if (w.byPack && !gone && w.squad === target) continue; // paketteki kulübünde
    if (!gone && cal.asOf === null && startLoanActive(w.entry.loan, roster.asOf, startDay)) {
      result.skipped++;
      continue;
    }
    const dest = target === null ? null : byRef.get(target);
    if (dest === undefined) {
      result.skipped++;
      continue;
    }
    if (dest !== null && w.squad === dest) continue; // zaten orada
    if (w.byPack) result.byPack++;
    // Eski kulüpteki yuva: sonradan ayrılan oyuncu gibi tohumdan üretilen oyuncuyla dolar.
    if (w.squad !== null) {
      roster.squads.set(w.squad, drop(roster.squads.get(w.squad), w.entry));
      roster.late.set(w.squad, [...(roster.late.get(w.squad) ?? []), w.entry]);
    }
    if (dest === null) {
      if (w.squad !== null || w.free) roster.absent++;
      result.left++;
    } else {
      // Yeni kulübün "sonradan gelen" listesinde de olabilir: orada ikinci kez üretilmesin.
      roster.late.set(dest, drop(roster.late.get(dest), w.entry));
      roster.squads.set(dest, [...(roster.squads.get(dest) ?? []), w.entry]);
      result.moved++;
    }
    if (w.free) roster.free = roster.free.filter((f) => f.entry !== w.entry);
  }
  if (cal.asOf !== null) {
    const home = new Set<PackSquadPlayer>();
    for (const [club, list] of roster.squads) for (const e of list) if (packClub.get(e) === club) home.add(e);
    roster.current = { asOf: cal.asOf, home, clubs: names };
  }
  return result;
}
