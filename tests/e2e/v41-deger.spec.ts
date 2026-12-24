import { expect, test, type Page } from '@playwright/test';

/** V4.1 (W1): oyuncu ekranının sözleşme sekmesinde "değer neden değişti" bloğu (360×740); değerin tahmin olduğu yazılmaz. */

/** Yeni oyun: ad + tohum → kulüp seçimi → yalnızca kendi ülkesi → oyun (smoke.spec.ts ile aynı yol). */
async function startGame(page: Page, name: string, seed: string, club = 4): Promise<void> {
  await page.goto('./');
  await page.getByTestId('menu-new').click();
  await page.getByTestId('manager-name').fill(name);
  await page.getByTestId('seed').fill(seed);
  await page.getByTestId('to-clubs').click();
  await page.getByTestId('club-choice').nth(club).click();
  await page.getByTestId('world-open').click();
  await page.getByTestId('world-off').click();
  await page.getByTestId('world-done').click();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('manager')).toHaveText(name);
}

test('oyuncu → sözleşme sekmesi: değer ve değer açıklaması görünür, tahmin etiketi yok; yatay taşma yok', async ({ page }) => {
  test.setTimeout(120_000);
  await startGame(page, 'Değer', 'V41-DEGER');
  await page.getByRole('link', { name: 'Kadro' }).click();
  await page.getByTestId('player-row').nth(2).click();
  await page.getByTestId('tab-deal').click();
  await expect(page.getByTestId('player-value')).toBeVisible();
  const why = page.getByTestId('player-value-why');
  await expect(why).toBeVisible();
  // Yeni oyunda değer sezon başındaki kayıtla aynıdır: dayanak satırı ve "değişmedi" yazar.
  await expect(page.getByTestId('player-value-why-basis')).toBeVisible();
  await expect(why).toContainText('değişmedi');
  await expect(page.getByTestId('player-value-estimate')).toHaveCount(0);
  await expect(why).not.toContainText(/tahmin|kaynak/i);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
