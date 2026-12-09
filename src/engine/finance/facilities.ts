/** Tesis yatırımları: antrenman ve altyapı seviyesi, stadyum kapasitesi; bakım gideri. */

import { BALANCE } from '../balance';
import type { Rng } from '../core/rng';
import type { Club, GameState } from '../model/state';
import { roundMoney } from '../player/value';
import { L, spend } from './ledger';

const X = BALANCE.facility;

export const PROJECT = { training: 0, youth: 1, stadium: 2 } as const;
export const PROJECT_KINDS = [0, 1, 2] as const;

function levelOf(club: Club, kind: number): number {
  return kind === PROJECT.training ? club.training : club.youth;
}

/** Stadyum genişletmesinin ekleyeceği koltuk (üst sınırda 0). */
export function stadiumGain(club: Club): number {
  const gain = Math.max(X.stadiumMinSeats, Math.round((club.stadium * X.stadiumGrow) / 100) * 100);
  return Math.max(0, Math.min(gain, X.stadiumMax - club.stadium));
}

export function isRunning(club: Club, kind: number): boolean {
  return club.projects.some((p) => p.kind === kind);
}

export function canUpgrade(club: Club, kind: number): boolean {
  if (isRunning(club, kind)) return false;
  return kind === PROJECT.stadium ? stadiumGain(club) > 0 : levelOf(club, kind) < X.maxLevel;
}

export function upgradeCost(club: Club, kind: number, expected: number): number {
  if (kind === PROJECT.stadium) return roundMoney((expected * X.stadiumCost * stadiumGain(club)) / Math.max(1, club.stadium * X.stadiumGrow));
  return roundMoney(expected * (X.costBase + X.costStep * levelOf(club, kind)));
}

export function upgradeDays(club: Club, kind: number): number {
  return kind === PROJECT.stadium ? X.stadiumDays : X.days + X.daysStep * levelOf(club, kind);
}

/** Yatırımı başlatır: bedel peşin ödenir, iş süre sonunda biter. Koşullar çağıranın sorumluluğundadır. */
export function startProject(state: GameState, club: Club, kind: number, expected: number): void {
  spend(club, L.facilities, upgradeCost(club, kind, expected));
  club.projects.push({ kind, done: state.today + upgradeDays(club, kind) });
}

/** Süresi dolan yatırımları tamamlar; kullanıcının kulübünde bitenlerin türlerini döndürür. */
export function completeProjects(state: GameState): number[] {
  const finished: number[] = [];
  for (const club of state.clubs) {
    if (club.projects.length === 0) continue;
    const left = [];
    for (const project of club.projects) {
      if (project.done > state.today) {
        left.push(project);
        continue;
      }
      if (project.kind === PROJECT.stadium) club.stadium += stadiumGain(club);
      else if (project.kind === PROJECT.training) club.training = Math.min(X.maxLevel, club.training + 1);
      else club.youth = Math.min(X.maxLevel, club.youth + 1);
      if (club.id === state.user.clubId) finished.push(project.kind);
    }
    club.projects = left;
  }
  return finished;
}

/** Yıllık bakım gideri. */
export function upkeep(club: Club, expected: number): number {
  return (expected * X.upkeep * (club.training + club.youth)) / 20;
}

/** YZ kulübü: kasası doluysa ve tesisi itibarının gerisindeyse bir seviye yatırım yapar. */
export function aiInvest(state: GameState, rng: Rng, club: Club, expected: number): void {
  if (club.fin.balance < expected * X.aiCash) return;
  const deserved = Math.min(X.maxLevel, Math.round(club.rep / 1000));
  const kind = rng.chance(0.5) ? PROJECT.training : PROJECT.youth;
  if (levelOf(club, kind) >= deserved || !canUpgrade(club, kind)) return;
  startProject(state, club, kind, expected);
}
