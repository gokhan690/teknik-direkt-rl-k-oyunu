import { expect, test, type Page } from '@playwright/test';

/**
 * Uzun vadeli borcu olan kulüp: ödemesi gelir sınırında olan kulüpte ekran bunu söyler; ödenen anapara Gelir-gider
 * defterinde kendi satırında görünür ve net, kasadaki değişimle tutar.
 */

/** Yeni oyun: borcu gelirine göre en ağır kulüp (paketteki üçüncü kulüp; borcu seçim ekranında yazar). */
async function startIndebted(page: Page): Promise<void> {
  await page.goto('./');
  await page.getByTestId('menu-new').click();
  await page.getByTestId('manager-name').fill('Borç');
  await page.getByTestId('seed').fill('BORC-1');
  await page.getByTestId('to-clubs').click();
  const club = page.getByTestId('club-choice').nth(2);
  await expect(club.getByTestId('club-choice-debt')).toBeVisible();
  await club.click();
  await page.getByTestId('world-open').click();
  await page.getByTestId('world-off').click();
  await page.getByTestId('world-done').click();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('manager')).toHaveText('Borç');
}

const part = (page: Page, name: string) => page.getByTestId('finance-part').getByRole('radio', { name }).click();

test('borçlu kulüp: ödeme sınırı söylenir, ödenen anapara defterde görünür', async ({ page }) => {
  await startIndebted(page);
  await page.getByRole('link', { name: 'Kulüp' }).click();
  await page.getByTestId('tab-finance').click();
  await expect(page.getByTestId('long-debt')).toBeVisible();

  // Başlangıçta anapara ve kredi satırları boş.
  await part(page, 'Gelir-gider');
  await expect(page.getByTestId('ledger-principal')).toContainText('0 €');
  await expect(page.getByTestId('ledger-loan')).toContainText('0 €');

  // Ödeme gelir sınırında: ekran, borç hangi tutara inene kadar ödemenin değişmeyeceğini yazar.
  await part(page, 'Kararlar');
  const note = page.getByTestId('long-debt-capped');
  await expect(note).toContainText('kadar aylık ödeme azalmaz');
  await page.getByTestId('loan-repay').click();
  await expect(note).toBeVisible();
  await page.getByTestId('loan-take').click();
  await expect(page.getByTestId('debt')).not.toHaveText('0 €');

  // Erken ödeme ve çekilen kredi defterde kendi satırındadır.
  await part(page, 'Gelir-gider');
  await expect(page.getByTestId('ledger-principal').locator('span').nth(1)).not.toHaveText('0 €');
  await expect(page.getByTestId('ledger-loan').locator('span').nth(1)).not.toHaveText('0 €');
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(360);
});
