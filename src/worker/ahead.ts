/**
 * Önden hazırlama: oyuncu ekranlara bakarken oyunun bir KOPYASINDA "Devam et"in günleri oynatılır. Oyuncu düğmeye basınca hazır günler hemen
 * devralınır, yalnız kalanlar beklenir.
 *
 * Sonuç, hazırlıksız ilerlemeyle birebir aynıdır: aynı motor adımı (`stepAdvance`) aynı durumun kopyasında çalışır (`ahead.test.ts`
 * sınar). Oyunu değiştiren her komut hazırlığı atar; kayda her zaman asıl oyun yazılır.
 */

import { beginAdvance, cloneSlices, seasonStartsNext, stepAdvance, type AdvanceRun, type GameState } from '../engine';

export interface Prepared {
  run: AdvanceRun;
  /** Hazır günlerin hesap süreleri (ms), hız göstergesi için. */
  dayMs: number[];
}

export class Ahead {
  private readonly clock: () => number;
  private source: GameState | null = null;
  private maxDays = 0;
  private copying: Generator<undefined, GameState, undefined> | null = null;
  private ready: Prepared | null = null;
  private done = false;

  constructor(clock: () => number) {
    this.clock = clock;
  }

  /** Hazırlanacak bir şey var mı: maç, sezon sonu özeti, kovulma gibi oyuncuyu bekleyen durakta gün ilerlemez. */
  static useful(game: GameState): boolean {
    return game.pending === null && game.live === null && !game.user.fired && !seasonStartsNext(game);
  }

  /** Bu oyun için iş kaldı mı. */
  pending(game: GameState): boolean {
    return this.source === game ? !this.done : Ahead.useful(game);
  }

  /**
   * Bir dilim çalışır: kopyalama en çok `budgetMs` sürer, sonra her dilim tek bir gündür. Hata olursa yarım gün devredilmez: hazırlık bu oyun için
   * biter, günler "Devam et"te asıl oyunda işlenir ve hata oyuncuya orada bildirilir.
   */
  step(game: GameState, maxDays: number, budgetMs: number): void {
    try {
      this.work(game, maxDays, budgetMs);
    } catch {
      this.copying = null;
      this.ready = null;
      this.done = true;
    }
  }

  private work(game: GameState, maxDays: number, budgetMs: number): void {
    if (this.source !== game || this.maxDays !== maxDays) this.begin(game, maxDays);
    if (this.done) return;
    if (this.copying !== null) {
      const from = this.clock();
      do {
        const next = this.copying.next();
        if (next.done === true) {
          this.copying = null;
          this.ready = { run: beginAdvance(next.value, maxDays), dayMs: [] };
          if (this.ready.run.stop !== null) this.done = true;
          return;
        }
      } while (this.clock() - from < budgetMs);
      return;
    }
    const { run, dayMs } = this.ready!;
    const from = this.clock();
    const more = stepAdvance(run);
    dayMs.push(this.clock() - from);
    // Sezon devri tek başına ağır bir gündür: arka planda başlatılmaz, yoksa o sırada gelen dokunuş uzun süre bekler.
    if (!more || seasonStartsNext(run.state)) this.done = true;
  }

  /** Hazır günleri devreder (en az bir gün hazırsa); hazırlık her durumda biter. */
  take(game: GameState, maxDays: number): Prepared | null {
    const ready = this.source === game && this.maxDays === maxDays && this.ready !== null && this.ready.run.days > 0 ? this.ready : null;
    this.drop();
    return ready;
  }

  /** Hazır (henüz devredilmemiş) dünya; okundu işareti gibi günlere etkisi olmayan küçük değişiklikler ona da yazılır. */
  world(game: GameState): GameState | null {
    return this.source === game && this.ready !== null ? this.ready.run.state : null;
  }

  drop(): void {
    this.source = null;
    this.copying = null;
    this.ready = null;
    this.done = false;
  }

  private begin(game: GameState, maxDays: number): void {
    this.drop();
    this.source = game;
    this.maxDays = maxDays;
    if (Ahead.useful(game)) this.copying = cloneSlices(game);
    else this.done = true;
  }
}
