import { expect, test, type Page } from '@playwright/test';

/** "Satılık değil" işareti: oyuncu ekranından konur, kadroda görünür, satış listesine koyunca kalkar; karar sayfasında kısayolu vardır. */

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
  await expect(page.getByTestId('manager')).toHaveText(name, { timeout: 60_000 });
}

const mainButton = (page: Page) => page.locator('[data-testid="today"]').locator('xpath=../..').getByRole('button');
const squadLink = (page: Page) => page.getByRole('link', { name: 'Kadro', exact: true });
const keptRows = (page: Page) => page.getByTestId('player-row').filter({ hasText: 'Satılık değil' });
const width = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth);

test('işaretle → kadroda işaret görünür → satış listesine koyunca kalkar', async ({ page }) => {
  test.setTimeout(180_000);
  await startGame(page, 'Kilit', 'KILIT-1');
  await squadLink(page).click();
  await expect(page.getByTestId('player-row').first()).toBeVisible();
  await expect(keptRows(page)).toHaveCount(0);
  await page.getByTestId('player-row').nth(2).click();
  await page.getByTestId('own-transfer').click();
  const keep = page.getByTestId('sheet-keep');
  await expect(keep).toHaveText('Satılık değil de');
  await keep.scrollIntoViewIfNeeded();
  expect((await keep.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await keep.click();
  await expect(keep).toHaveText('Satılık değil işaretini kaldır');
  await expect(keep).toHaveAttribute('aria-pressed', 'true');
  expect(await width(page)).toBeLessThanOrEqual(360);
  await page.keyboard.press('Escape');
  await expect(page.getByText('Satılık değil', { exact: true })).toHaveCount(1);

  await squadLink(page).click();
  await expect(keptRows(page)).toHaveCount(1);
  expect(await width(page)).toBeLessThanOrEqual(360);

  await keptRows(page).click();
  await page.getByTestId('own-transfer').click();
  await page.getByTestId('sheet-listed').click();
  await expect(page.getByTestId('sheet-listed')).toHaveText('Satış listesinden çıkar');
  await expect(page.getByTestId('sheet-keep')).toHaveText('Satılık değil de');
  await page.keyboard.press('Escape');
  await squadLink(page).click();
  await expect(page.getByTestId('player-row').first()).toBeVisible();
  await expect(keptRows(page)).toHaveCount(0);
});

test('karar sayfası: "Reddet ve satılık değil yap" teklifi reddeder ve oyuncuyu işaretler', async ({ page }) => {
  test.setTimeout(300_000);
  await startGame(page, 'Kilit', 'KILIT-2');
  // Teklif çabuk gelsin diye üç oyuncu satış listesine konur.
  for (const row of [1, 3, 5]) {
    await squadLink(page).click();
    await page.getByTestId('player-row').nth(row).click();
    await page.getByTestId('own-transfer').click();
    await page.getByTestId('sheet-listed').click();
    await expect(page.getByTestId('sheet-listed')).toHaveText('Satış listesinden çıkar');
    await page.keyboard.press('Escape');
  }
  const sheet = page.getByTestId('decision-sheet');
  for (let i = 0; i < 40 && (await sheet.count()) === 0; i++) {
    const button = mainButton(page);
    await expect(button).toBeEnabled({ timeout: 30_000 });
    if ((await button.getAttribute('data-testid')) === 'match-start') {
      await page.getByTestId('quick-result').click();
      await expect(page.getByTestId('report')).toBeVisible({ timeout: 30_000 });
      continue;
    }
    await button.click();
    await expect(button).toBeEnabled({ timeout: 30_000 });
  }
  await expect(sheet).toBeVisible();
  const reject = page.getByTestId('offer-reject-keep');
  await reject.scrollIntoViewIfNeeded();
  expect((await reject.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect(await width(page)).toBeLessThanOrEqual(360);
  await reject.click();
  await expect(page.getByText(/Teklif reddedildi; .+ artık satılık değil\./)).toBeVisible();
  for (let i = 0; i < 5 && (await sheet.count()) > 0; i++) await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
  await squadLink(page).click();
  await expect(keptRows(page)).toHaveCount(1);
  await expect(keptRows(page).getByText('Satış listesinde')).toHaveCount(0);
});
