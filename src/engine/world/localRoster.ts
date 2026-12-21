/**
 * Güncel kadro kipi (`guncel-2026-27` katmanının `kadro` tablosu): başlangıç kadrolarını (`StartRoster`) katmandaki kulüplere
 * göre yeniden dağıtır. Dünya üretimi kadro yuvalarını ve eksikleri zaten bu yapıdan kurar, yani yeni bir mekanizma yoktur:
 * - Oyuncu yeni kulübünün adlı kadrosuna girer; kadro planını aşarsa `worldRoster`ın kesimi (`pickNamed`) uygulanır.
 * - Eski kulübünde yuvası `late` (sonradan ayrılan) olarak işaretlenir: yuva, kulübün kadro kademesine göre tohumdan üretilen
 *   oyuncuyla dolar (kadro boyu ve tescil kuralları değişmez).
 * - `null` (oyun dünyasındaki kulüplerin dışına gitti): oyuncu dünyaya HİÇ girmez (serbest oyuncu yapılmaz: bir kulübü vardır,
 *   yalnız bu dünyada değildir; paketteki "eski kulübü yüklenmemiş" oyuncuyla aynı kural, `StartRoster.absent`).
 * Sıra: oyuncular paket kimliğine göre sıralı işlenir (paket sırasından bağımsız, deterministik). Başlangıçta kiralıkta olan
 * oyuncu ve çözülemeyen kulüp başvurusu atlanır (sayılır).
 */

import type { Day } from '../core/gameDate';
import { packSquadTeams, type DataPack, type PackSquadPlayer } from '../datapack/schema';
import { clubKey, playerKey, type LocalCalibration } from '../datapack/localCalibration';
import { startLoanActive, type StartRoster } from './startRoster';

export interface SquadMoveResult {
  moved: number;
  left: number;
  skipped: number;
}

export function applyLocalSquads(
  base: DataPack, roster: StartRoster, cal: LocalCalibration, keys: ReadonlyMap<PackSquadPlayer, string>, startDay: Day,
): SquadMoveResult {
  const result: SquadMoveResult = { moved: 0, left: 0, skipped: 0 };
  const table = cal.squad;
  if (table === null || table.size === 0) return result;

  // Kulüp başvurusu → kadro anahtarı (`ülke|kulüp`); hem özetli (`k…`) hem düz biçim kabul edilir.
  const byRef = new Map<string, string>();
  for (const team of packSquadTeams(base.nations)) {
    const key = `${team.nation.code}|${team.name}`;
    byRef.set(key, key);
    byRef.set(clubKey(team.nation.code, team.name), key);
  }

  interface Where {
    entry: PackSquadPlayer;
    hk: string;
    squad: string | null;
    late: string[];
    free: boolean;
  }
  const found = new Map<PackSquadPlayer, Where>();
  const where = (entry: PackSquadPlayer): Where | null => {
    let w = found.get(entry);
    if (w) return w;
    const hk = playerKey(keys.get(entry) ?? '');
    if (!table.has(hk)) return null;
    w = { entry, hk, squad: null, late: [], free: false };
    found.set(entry, w);
    return w;
  };
  for (const [club, list] of roster.squads) for (const e of list) { const w = where(e); if (w) w.squad = club; }
  for (const [club, list] of roster.late) for (const e of list) { const w = where(e); if (w) w.late.push(club); }
  for (const f of roster.free) { const w = where(f.entry); if (w) w.free = true; }

  const order = [...found.values()].sort((a, b) => {
    const ka = keys.get(a.entry) ?? '';
    const kb = keys.get(b.entry) ?? '';
    return ka < kb ? -1 : ka > kb ? 1 : 0;
  });
  const drop = (list: PackSquadPlayer[] | undefined, entry: PackSquadPlayer): PackSquadPlayer[] =>
    (list ?? []).filter((e) => e !== entry);
  for (const w of order) {
    const target = table.get(w.hk) ?? null;
    if (startLoanActive(w.entry.loan, roster.asOf, startDay)) {
      result.skipped++;
      continue;
    }
    const dest = target === null ? null : byRef.get(target);
    if (dest === undefined) {
      result.skipped++;
      continue;
    }
    if (dest !== null && w.squad === dest) continue; // zaten orada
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
  return result;
}
