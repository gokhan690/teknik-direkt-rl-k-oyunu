import { expect, test, type Page } from '@playwright/test';

/**
 * Teklif karar sayfası ne kadar çabuk kapatılırsa kapatılsın, görülen teklifin iletisi okunmuş sayılır: okundu işareti
 * ekranın hızına bağlı kalırsa aynı kararlar iki cihazda farklı durum özeti verirdi.
 */

const mainButton = (page: Page) => page.locator('[data-testid="today"]').locator('xpath=../..').getByRole('button');

test('teklif sayfası açılır açılmaz kapatılsa da iletisi okunmuş sayılır', async ({ page }) => {
  // Sayfa belgeye girdiği anda, gelen kutusu yüklenmeden Escape basılır (kullanıcının yetişemeyeceği hız).
  await page.addInitScript(() => {
    const press = () => {
      if (document.querySelector('[data-testid="decision-sheet"]') === null) return;
      (window as unknown as { gorulen: number }).gorulen = 1;
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      setTimeout(press, 0); // tuş dinleyicisi bir sonraki işte bağlanabilir: sayfa kapanana kadar
    };
    document.addEventListener('DOMContentLoaded', () => new MutationObserver(press).observe(document.body, { childList: true, subtree: true }));
  });
  await page.goto('./');
  await page.getByTestId('menu-new').click();
  await page.getByTestId('manager-name').fill('Ada');
  await page.getByTestId('seed').fill('AYNI-TOHUM');
  await page.getByTestId('to-clubs').click();
  await page.getByTestId('club-choice').nth(4).click();
  await page.getByTestId('world-open').click();
  await page.getByTestId('world-off').click();
  await page.getByTestId('world-done').click();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('manager')).toHaveText('Ada', { timeout: 30_000 });

  const seen = () => page.evaluate(() => (window as unknown as { gorulen?: number }).gorulen === 1);
  for (let i = 0; i < 40 && !(await seen()); i++) {
    const button = mainButton(page);
    await expect(button).toBeEnabled({ timeout: 30_000 });
    if ((await button.getAttribute('data-testid')) === 'match-start') {
      await page.getByTestId('quick-result').click();
      await expect(page.getByTestId('report')).toBeVisible({ timeout: 30_000 });
      continue;
    }
    if (((await button.textContent()) ?? '').trim() !== 'Devam et') {
      await expect(button).toHaveAttribute('data-testid', 'match-start', { timeout: 30_000 });
      continue;
    }
    await page.getByTestId('continue').click();
    await expect(button).toBeEnabled({ timeout: 30_000 });
  }
  expect(await seen()).toBe(true);
  await expect(page.getByTestId('decision-sheet')).toHaveCount(0);

  // Karar bekleyen teklif gelen kutusunda durur; okunmamış ileti sayısına (alt başlık) katılmaz.
  await page.evaluate(() => { window.location.hash = '#/game/inbox'; });
  await page.getByTestId('inbox-item').first().waitFor();
  const fresh = page.getByTestId('inbox-item').filter({ hasText: 'teklif' }).filter({ has: page.locator('span.bg-accent') });
  await expect(fresh).toHaveCount(0);
  await expect(page.getByTestId('inbox-item').filter({ hasText: 'teklif' })).not.toHaveCount(0);
});
