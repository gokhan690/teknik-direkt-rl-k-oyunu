/**
 * Maç günü (şema v23): rakibin oyuncusuna özel talimat, korner ve frikik düzeni, maçın havası ve ses düğmesi. Talimat ve düzen maçtan
 * önce verilir, canlı maçta değiştirilir; canlı değişiklik kalıcı taktiğe geçmez. 360 px genişlikte koşar.
 */

import { expect, test, type Page } from '@playwright/test';
import { closeDecision, openPending } from './karar';

const SHOTS = process.env.E2E_SCREENSHOT_DIR;

async function shot(page: Page, name: string): Promise<void> {
  if (!SHOTS) return;
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

async function startGame(page: Page, name: string, seed: string): Promise<void> {
  await page.goto('./');
  await page.getByTestId('menu-new').click();
  await page.getByTestId('manager-name').fill(name);
  await page.getByTestId('seed').fill(seed);
  await page.getByTestId('to-clubs').click();
  await page.getByTestId('club-choice').nth(4).click();
  await page.getByTestId('world-open').click();
  await page.getByTestId('world-off').click();
  await page.getByTestId('world-done').click();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('manager')).toHaveText(name);
}

const mainButton = (page: Page) => page.locator('[data-testid="today"]').locator('xpath=../..').getByRole('button');

async function toFirstMatch(page: Page): Promise<void> {
  for (let i = 0; i < 40; i++) {
    const button = mainButton(page);
    await expect(button).toBeEnabled({ timeout: 30_000 });
    if ((await button.getAttribute('data-testid')) === 'match-start') return;
    if (((await button.textContent()) ?? '').trim() !== 'Devam et') {
      await openPending(page);
      continue;
    }
    const before = await page.getByTestId('today').textContent();
    await page.getByTestId('continue').click();
    await expect(page.getByTestId('today')).not.toHaveText(before ?? '', { timeout: 30_000 });
    await closeDecision(page);
  }
  throw new Error('maç gününe ulaşılamadı');
}

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const piece = (page: Page, key: string, label: string) => page.getByTestId(`piece-${key}`).getByRole('radio', { name: label, exact: true });

test('taktik: korner ve frikik düzeni seçilir, ekrandan çıkınca korunur', async ({ page }) => {
  test.setTimeout(90_000);
  await startGame(page, 'Duran', 'DURAN-TOP');
  await page.getByRole('link', { name: 'Kadro' }).click();
  await page.getByTestId('tab-tactic').click();
  for (const key of ['att', 'men', 'def', 'fk']) await expect(page.getByTestId(`piece-${key}`).getByRole('radio').first()).toHaveAttribute('aria-checked', 'true');
  await piece(page, 'att', 'Arka direk').click();
  await expect(piece(page, 'att', 'Arka direk')).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('piece-fk').getByRole('radio').nth(2).click();
  await expect(page.getByTestId('piece-fk').getByRole('radio').nth(2)).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('piece-dials').scrollIntoViewIfNeeded();
  expect(await overflow(page)).toBe(0);
  await shot(page, 'm01-duran-top');
  await page.getByRole('link', { name: 'Ana Sayfa' }).click();
  await page.getByRole('link', { name: 'Kadro' }).click();
  await page.getByTestId('tab-tactic').click();
  await expect(piece(page, 'att', 'Arka direk')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('piece-fk').getByRole('radio').nth(2)).toHaveAttribute('aria-checked', 'true');
});

test('maç günü: hava yazar, rakibe talimat verilir, canlı maçta talimat, duran top ve ses değişir', async ({ page }) => {
  test.setTimeout(180_000);
  await startGame(page, 'Maç Günü', 'MAC-GUNU');
  await toFirstMatch(page);
  const weather = page.getByTestId('match-weather');
  await expect(weather).toBeVisible();
  const kind = await weather.getAttribute('data-weather');
  expect(['clear', 'rain', 'snow', 'heat', 'wind']).toContain(kind);

  // En çok üç kişiye talimat: üç kişi dolunca dördüncüye verilemez, biri bırakılınca yer açılır.
  await expect(page.getByTestId('watch-order')).toHaveCount(0);
  await shot(page, 'm02-mac-oncesi');
  await page.getByTestId('watch-open').click();
  const targets = page.getByTestId('watch-target');
  await expect(targets).toHaveCount(10);
  const mode = (row: number, i: number) => targets.nth(row).getByRole('radio').nth(i);
  for (const [row, i] of [[0, 1], [1, 2], [2, 1]] as const) {
    await mode(row, i).click();
    await expect(mode(row, i)).toHaveAttribute('aria-checked', 'true');
  }
  await shot(page, 'm03-talimat');
  await mode(3, 1).click();
  await expect(mode(3, 0)).toHaveAttribute('aria-checked', 'true');
  await mode(2, 0).click();
  await expect(mode(2, 0)).toHaveAttribute('aria-checked', 'true');
  expect(await overflow(page)).toBe(0);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('watch-order')).toHaveCount(2);

  await page.getByTestId('match-start').click();
  await expect(page.getByTestId('live-match')).toBeVisible();
  // Hava maç başlayınca değişmez ve sahada da aynıdır.
  await expect(page.getByTestId('match-weather')).toHaveAttribute('data-weather', kind!);
  await expect(page.locator('canvas[data-weather]')).toHaveAttribute('data-weather', kind!);
  // Ses düğmesi açık başlar ve kapatılabilir.
  const sound = page.getByTestId('match-sound');
  await expect(sound).toHaveAttribute('aria-checked', 'true');
  await shot(page, 'm04-canli');
  await sound.click();
  await expect(sound).toHaveAttribute('aria-checked', 'false');
  await page.getByTestId('match-speed').getByRole('radio', { name: '4×' }).click();
  await expect(page.getByTestId('commentary').locator('li').nth(2)).toBeVisible({ timeout: 30_000 });
  await page.getByTestId('match-toggle').click();
  await page.getByTestId('tab-lineup').click();
  await page.getByTestId('plan-fold').click();
  await expect(page.getByTestId('watch-order')).toHaveCount(2);
  await page.getByTestId('watch-open').click();
  await page.keyboard.press('Escape');
  await page.getByTestId('live-pieces-open').click();
  await piece(page, 'att', 'Ön direk').click();
  await expect(piece(page, 'att', 'Ön direk')).toHaveAttribute('aria-checked', 'true');
  await shot(page, 'm05-canli-duran-top');
  expect(await overflow(page)).toBe(0);
});
