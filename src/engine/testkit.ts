/** Testler için ortak yardımcılar (yalnızca *.test.ts dosyaları kullanır). */

import { BALANCE } from './balance';
import { takeJob } from './career/jobs';
import type { DataPack } from './datapack/schema';
import { expectedIncome } from './finance/finance';
import { FRIENDLY_ID } from './model/friendly';
import type { GameState } from './model/state';
import { roundMoney } from './player/value';
import { advance, type StopReason } from './sim/advance';
import { createGame } from './sim/newGame';
import { acknowledgeSeasonEnd, finishUserMatch } from './sim/userMatch';
import { applyCeilings } from './transfer/economy';

export function newGame(seed = 'test', clubId = 0): GameState {
  return createGame({ seed, managerName: 'Test Menajer', clubId });
}

/**
 * Bütün kulüpleri borçsuz başlayan oyun: kredi, sahip ve bütçe kurallarını tek başına sınayan testler içindir. Paketteki gerçek
 * borçlar (`PackTeam.debt`) silinmiş paketle kurulan dünyanın aynısıdır (`finance/longDebt.test.ts` bunu denetler).
 */
export function newDebtFreeGame(seed = 'test', clubId = 0): GameState {
  const state = newGame(seed, clubId);
  for (const club of state.clubs) {
    if (club.fin.longDebt === 0) continue;
    club.fin.longDebt = 0;
    club.fin.transferBudget = roundMoney(expectedIncome(state, club) * BALANCE.finance.transferBudgetShare);
  }
  // Oyun kurulurken YZ kulüplerine uygulanan kimlik tavanı, borcun daralttığı bütçe geri verilince yeniden uygulanır.
  applyCeilings(state);
  return state;
}

/** Çok ülkeli oyun: `nations` yüklenir, `active` olanlar tam motorla oynanır (kulüp kimliği bütün paketteki sıradır). */
export function newWorldGame(seed: string, clubId: number, nations: number[], active?: number[]): GameState {
  return createGame({ seed, managerName: 'Test Menajer', clubId, nations, active });
}

/** Kullanıcı maçlarını hızlı sonuçla geçerek `days` gün ilerler. */
export function play(state: GameState, days: number): void {
  const target = state.today + days;
  while (state.today < target) {
    const result = advance(state, { maxDays: target - state.today });
    resolveStop(state, result.stop);
  }
}

export function resolveStop(state: GameState, stop: StopReason): void {
  if (stop === 'match' || stop === 'intl') finishUserMatch(state);
  else if (stop === 'seasonEnd') acknowledgeSeasonEnd(state);
  else if (stop === 'fired') takeJob(state, state.user.offers[0]!);
}

/** Verilen sezon başlayana kadar oynar. */
export function playUntilSeason(state: GameState, season: number): void {
  while (state.season < season) {
    const result = advance(state, { maxDays: 30 });
    resolveStop(state, result.stop);
  }
}

/** İlk kullanıcı maçına kadar ilerler (maç bekler durumda bırakır); hazırlık maçları hızlı sonuçla geçilir. */
export function playToFirstMatch(state: GameState): void {
  for (let guard = 0; guard < 400; guard++) {
    if (state.pending?.kind === 'match' && state.pending.fixture >= FRIENDLY_ID) finishUserMatch(state);
    if (state.pending !== null) return;
    advance(state, { maxDays: 30 });
  }
}

/**
 * Kayıtlı senaryo araması: `prefix`, `prefix-1`, `prefix-2`… tohumlarını sırayla dener ve koşulu sağlayan ilkini
 * döndürür. Denge katsayıları değişince belirli bir tohumdaki maç başka bitebilir; senaryo testleri (ör. "kupa
 * finali berabere biter") tohumu elle yazmak yerine böyle bulur. Arama belirlenimcidir.
 */
export function findSeed(prefix: string, ok: (seed: string) => boolean, tries = 80): string {
  for (let i = 0; i < tries; i++) {
    const seed = i === 0 ? prefix : `${prefix}-${i}`;
    if (ok(seed)) return seed;
  }
  throw new Error(`findSeed: '${prefix}' için ${tries} denemede uygun tohum yok`);
}

/**
 * Paketin kaynağa bağlı bütün kayıtlarını çıkarır (kadro kaynağı, kulüp borcu, doğrulanmış alanlar, sözleşme, geliş, kiralık, ayrılış,
 * eşleştirme ve ansiklopedi biyografisi): kendi kaynaklarını tanımlayan testler yalnız kendi kayıtlarını ölçer.
 */
export function stripSourced(pack: DataPack): void {
  for (const nation of pack.nations) {
    for (const team of [...nation.leagues.flatMap((l) => l.teams ?? []), ...(nation.light?.teams ?? [])]) {
      delete team.squad;
      delete team.debt;
      for (const p of team.players ?? []) {
        for (const k of ['facts', 'deal', 'link', 'move', 'loan', 'left', 'bio', 'wiki', 'no', 'since', 'car', 'intl', 'nat2', 'press', 'seasons', 'sl', 'ct'] as const) delete p[k];
        // Kaynağa bağlı profil (istatistik ya da kaynakta yazılı oyun tarzı) da kaynaklı kayıttır; editör profili kalır.
        if (p.prof?.src !== undefined) delete p.prof;
      }
    }
  }
}
