/**
 * Avrupa ön elemesi (Paket 4): Türk kulübü üçüncü ön turu oynar. Kupa ekranı hangi turdan girileceğini kuradan önce söyler,
 * iki yollu turda yollar ayrı başlıktadır, maç günü tur adı yazar, elenen kulübe nereye geçtiği bildirilir. 360 px genişlikte koşar.
 */

import { expect, test, type Page } from '@playwright/test';
import { createGame, encodeSaveFile, serializeGame, stateProblems, type GameState } from '../../src/engine';
import { CUP } from '../../src/engine/comp/cup';
import type { Cup } from '../../src/engine/model/state';
import { advance } from '../../src/engine/sim/advance';
import { resolveStop } from '../../src/engine/testkit';
import { KITA_KUPALARI } from './gomuluAdlar';
import { closeDecision } from './karar';

const SHOTS = process.env.E2E_SCREENSHOT_DIR;

async function shot(page: Page, name: string): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth), name).toBeLessThanOrEqual(360);
  if (!SHOTS) return;
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
}

async function open(page: Page, game: GameState): Promise<void> {
  await page.goto('./#/saves');
  await page.getByTestId('import-input').setInputFiles({ name: 'kayit.tdsave', mimeType: 'application/json', buffer: Buffer.from(encodeSaveFile(serializeGame(game)), 'utf8') });
  await expect(page.getByTestId('notice')).toContainText('içe aktarıldı');
  await page.getByTestId('slot').first().click();
  await page.getByTestId('slot-load').click();
  await expect(page).toHaveURL(/#\/game\//);
}

async function openCup(page: Page, name: string): Promise<void> {
  await page.getByRole('link', { name: 'Müsabaka' }).click();
  await page.getByTestId('comp-picker').click();
  await page.getByTestId('cup-option').filter({ hasText: name }).click();
  await expect(page.getByTestId('cup-view')).toBeVisible();
}

const world = (clubId: number): GameState =>
  createGame({ seed: 'on-eleme-ekran', managerName: 'Ön Eleme', clubId, background: [1, 2, 3, 4, 5], light: true });
const cupOf = (g: GameState, kind: number): Cup => g.cups.find((c) => c.kind === kind && c.nation < 0)!;

test('üçüncü ön tur: giriş turu kuradan önce yazar, maç oynanır, elenen alt kupaya geçer', async ({ page }) => {
  test.setTimeout(150_000);
  const any = world(0);
  const club = cupOf(any, CUP.contB).pre![2]!.enter.find((id) => any.clubs[id]!.nation === 0)!;
  const game = world(club);

  // Sezon başı: orta kupada kulüp üçüncü ön turdan girer, kurası daha çekilmemiştir.
  await open(page, game);
  await openCup(page, KITA_KUPALARI[1]!);
  const rounds = page.getByTestId('cup-round');
  await expect(rounds.nth(2)).toContainText('3. ön tur');
  await expect(rounds.nth(2).getByTestId('cup-enter')).toBeVisible();
  await expect(page.getByTestId('cup-enter')).toHaveCount(1);
  await shot(page, 'o01-giris-turu');
  // Kural sayfası: üç ön tur ve gerçekten farkı.
  await page.getByTestId('cup-rules-open').click();
  await expect(page.locator('[data-testid="cup-rule-diff"][data-rule="access"]')).toContainText('az kulüp');
  await shot(page, 'o02-kural');
  await page.keyboard.press('Escape');

  // Rövanş gününe kadar oynanır; ilk maç ağır yenilgi sayılır ki elenme kesin olsun.
  const cup = cupOf(game, CUP.contB);
  const tieNow = () => cup.pre![2]!.ties.find((t) => t.home === club || t.away === club);
  for (let i = 0; i < 80; i++) {
    const tie = tieNow();
    const next = game.fixtures[tie?.second ?? -1];
    const result = advance(game, { maxDays: 1 });
    if (result.stop === 'match' && next && next.day === game.today) break;
    resolveStop(game, result.stop);
  }
  const tie = tieNow()!;
  const first = game.fixtures[tie.fixture]!;
  expect(first.played).toBe(true);
  Object.assign(first, first.home === club ? { hg: 0, ag: 7 } : { hg: 7, ag: 0 });
  first.goals = [];
  expect(stateProblems(game)).toEqual([]);
  await open(page, game);
  await expect(page.getByTestId('next-match')).toContainText('3. ön tur');
  await openCup(page, KITA_KUPALARI[1]!);
  await expect(rounds.nth(2).getByTestId('cup-tie')).toHaveCount(13);
  await shot(page, 'o03-ucuncu-tur');
  // Üst kupa: şampiyonlar yolu ile lig yolu ayrı başlıkta.
  await openCup(page, KITA_KUPALARI[0]!);
  await expect(rounds.nth(2).getByTestId('cup-path')).toHaveText(['Şampiyonlar yolu', 'Lig yolu']);
  await expect(rounds.nth(2).getByTestId('cup-tie')).toHaveCount(10);
  await shot(page, 'o04-yollar');

  // Rövanş hızlı sonuçla biter: haber, alt kupada hangi aşamadan devam edileceğini söyler.
  await page.goto('./#/game/match');
  await page.getByTestId('quick-result').click();
  await expect(page.getByTestId('report')).toBeVisible({ timeout: 30_000 });
  await page.goto('./#/game/inbox');
  await closeDecision(page);
  const news = page.getByTestId('inbox-item').filter({ hasText: 'ön elemede elendin' }).first();
  await expect(news).toBeVisible();
  await news.click();
  await expect(page.getByText(`Yola ${KITA_KUPALARI[2]!} ile devam edeceksin. Oynayacağın aşama: Ön eleme play-off'u.`)).toBeVisible();
  await shot(page, 'o05-alt-kupa');
  await page.getByRole('button', { name: 'Kupaya git' }).click();
  await expect(page.getByTestId('cup-view')).toBeVisible();
  await expect(rounds.first()).toContainText("Ön eleme play-off'u");
  await expect(rounds.first().getByTestId('cup-tie')).toHaveCount(24);
});
