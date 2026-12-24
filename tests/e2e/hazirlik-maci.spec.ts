import { expect, test, type Page } from '@playwright/test';
import { closeDecision } from './karar';

/**
 * Hazırlık maçları: yeni kariyerde ilk maç hazırlık maçıdır (ana ekranda ve fikstürde yazar), oynanır, raporu oyunculara
 * etkisini gösterir; lig tablosu boş kalır.
 */

async function start(page: Page): Promise<void> {
  await page.goto('./');
  await page.getByTestId('menu-new').click();
  await page.getByTestId('manager-name').fill('Hazırlık');
  await page.getByTestId('seed').fill('HAZIRLIK-1');
  await page.getByTestId('to-clubs').click();
  await page.getByTestId('club-choice').nth(4).click();
  await page.getByTestId('world-open').click();
  await page.getByTestId('world-off').click();
  await page.getByTestId('world-done').click();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('manager')).toHaveText('Hazırlık', { timeout: 30_000 });
}

const mainButton = (page: Page) => page.locator('[data-testid="today"]').locator('xpath=../..').getByRole('button');

/** Maç günü gelene kadar ilerler ve maç önü ekranında durur. */
async function toMatch(page: Page): Promise<void> {
  for (let i = 0; i < 40; i++) {
    const button = mainButton(page);
    await expect(button).toBeEnabled({ timeout: 30_000 });
    if ((await button.getAttribute('data-testid')) === 'match-start') return;
    if (((await button.textContent()) ?? '').trim() !== 'Devam et') {
      // Maç günü: uygulama maç ekranına kendi geçer.
      await expect(button).toHaveAttribute('data-testid', 'match-start', { timeout: 30_000 });
      return;
    }
    const before = await page.getByTestId('today').textContent();
    await page.getByTestId('continue').click();
    await expect(page.getByTestId('today')).not.toHaveText(before ?? '', { timeout: 30_000 });
    await closeDecision(page);
  }
  throw new Error('maç gününe ulaşılamadı');
}

async function noSideScroll(page: Page): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
}

test('ilk hazırlık maçı görünür, oynanır, raporu vardır; lig tablosu boş kalır', async ({ page }) => {
  await start(page);
  await expect(page.getByTestId('next-match')).toContainText('Hazırlık maçı');

  // Sezon öncesi takvim: hazırlık maçları kulübün fikstürünün başındadır.
  await page.getByRole('link', { name: 'Müsabaka' }).click();
  await page.getByTestId('tab-fixtures').click();
  await expect(page.getByTestId('fixture-friendly')).toHaveCount(4);
  await expect(page.getByTestId('fixture-row').first()).toContainText('Hazırlık');
  await noSideScroll(page);

  await toMatch(page);
  await expect(page.getByTestId('pre-match')).toContainText('Hazırlık maçı');
  await expect(page.getByTestId('friendly-note')).toContainText('sakatlanabilir');
  await noSideScroll(page);

  // Canlı başlar, kalan kısmı hızlı sonuçla biter.
  await page.getByTestId('match-start').click();
  await expect(page.getByTestId('live-match')).toBeVisible();
  await page.getByTestId('quick-result').click();
  await page.getByTestId('quick-result').click(); // onay
  await expect(page.getByTestId('report')).toBeVisible({ timeout: 30_000 });
  const effect = page.getByTestId('report-friendly');
  await expect(effect).toContainText('sayılmaz');
  expect(await page.getByTestId('friendly-row').count()).toBeGreaterThanOrEqual(11);
  await expect(page.getByTestId('friendly-row').first()).toContainText('→');
  await noSideScroll(page);

  await page.getByRole('link', { name: 'Müsabaka' }).click();
  await page.getByTestId('tab-fixtures').click();
  await expect(page.getByTestId('fixture-row').first().getByTestId('fixture-friendly')).toBeVisible();
  await expect(page.getByTestId('fixture-row').first()).toContainText('–');
  await page.getByTestId('tab-table').click();
  const rows = page.getByTestId('league-table').locator('li');
  await expect(rows).toHaveCount(18);
  // Oynanan maç, averaj ve puan: hepsi sıfır.
  for (const text of await rows.allTextContents()) expect(text).toMatch(/000$/);
});
