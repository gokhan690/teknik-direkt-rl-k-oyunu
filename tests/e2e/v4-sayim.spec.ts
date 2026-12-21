import { expect, test, type Page } from '@playwright/test';

/**
 * V4 A1.1 — dünya sayımı yeni oyun ekranında (360×740): kulüp seçilince seçilen dünyanın sayımı Worker'da hesaplanır
 * (hesaplanırken "hesaplanıyor" görünür), ayrıntı alt sayfasında kutu açılır; oyun başlayınca Kulüp → Oyun ekranındaki
 * sayım aynı sayıları gösterir. Dünya seçeneği değişince sayım yeniden hesaplanır.
 */

async function noOverflow(page: Page, where: string): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth), where).toBeLessThanOrEqual(360);
}

const COUNTS = ['census-pack', 'census-in-world', 'census-club', 'census-u19', 'census-free', 'census-loans', 'census-total', 'census-out'] as const;

async function readCounts(page: Page): Promise<string[]> {
  const out: string[] = [];
  for (const id of COUNTS) out.push(((await page.getByTestId(id).textContent()) ?? '').trim());
  return out;
}

test('yeni oyun ekranında dünya sayımı; oyundaki sayımla aynı', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('./');
  await page.getByTestId('menu-new').click();
  await page.getByTestId('manager-name').fill('Sayım');
  await page.getByTestId('seed').fill('V4-SAYIM');
  await page.getByTestId('to-clubs').click();

  // Kulüp seçilmeden sayım yok, yalnız ipucu.
  await expect(page.getByTestId('new-census-hint')).toBeVisible();
  await page.getByTestId('club-choice').nth(2).click();
  await expect(page.getByTestId('new-census-summary')).toBeVisible({ timeout: 60_000 });
  await noOverflow(page, 'yeni oyun · sayım özeti');

  // Dünya seçeneği değişince sayım yeniden hesaplanır: yalnız kendi ülkesi.
  const wide = ((await page.getByTestId('new-census-summary').textContent()) ?? '').trim();
  await page.getByTestId('world-open').click();
  await page.getByTestId('world-off').click();
  await page.getByTestId('world-done').click();
  const summary = page.getByTestId('new-census-summary');
  await expect
    .poll(async () => {
      if ((await summary.count()) === 0) return false;
      const now = ((await summary.textContent()) ?? '').trim();
      return now !== '' && now !== wide;
    }, { intervals: [300], timeout: 60_000 })
    .toBe(true);

  await page.getByTestId('new-census-open').click();
  await expect(page.getByTestId('new-census-box')).toBeVisible();
  for (const id of COUNTS) await expect(page.getByTestId(id)).toHaveText(/^[\d.,]+$/);
  for (let i = 0; i < 4; i++) await expect(page.getByTestId(`census-missing-${i}`)).toHaveText(/^[\d.,]+$/);
  await noOverflow(page, 'yeni oyun · sayım ayrıntısı');
  const before = await readCounts(page);
  await page.getByTestId('new-census-done').click();

  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('manager')).toHaveText('Sayım');
  await page.getByRole('link', { name: 'Kulüp' }).click();
  await page.getByTestId('tab-game').click();
  await expect(page.getByTestId('data-census')).toBeVisible();
  expect(await readCounts(page)).toEqual(before);
  await noOverflow(page, 'kulüp · veri sayımı');
});
