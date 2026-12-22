import { expect, test, type Page } from '@playwright/test';
import { closeDecision } from './karar';

/** V4 D11 ekranları: futbolcu karşılaştırması ve maç sonu analizi, normal kullanıcı yolundan (360×740). */

const SHOTS = process.env.E2E_SCREENSHOT_DIR;

async function shot(page: Page, name: string): Promise<void> {
  if (!SHOTS) return;
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
}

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

/** Alt şeritteki tek düğme: ekrana göre "Devam et", "Maçı başlat"… */
const mainButton = (page: Page) => page.locator('[data-testid="today"]').locator('xpath=../..').getByRole('button');

/** İlk maç gününe kadar "Devam et"; maç öncesi ekranında durur. */
async function toFirstMatch(page: Page): Promise<void> {
  for (let i = 0; i < 40; i++) {
    const button = mainButton(page);
    await expect(button).toBeEnabled({ timeout: 30_000 });
    const id = await button.getAttribute('data-testid');
    if (id === 'match-start') return;
    const label = ((await button.textContent()) ?? '').trim();
    if (label !== 'Devam et') {
      await button.click();
      await expect(page).toHaveURL(/\/game\/(match|season)/);
      continue;
    }
    const before = await page.getByTestId('today').textContent();
    await page.getByTestId('continue').click();
    await expect(page.getByTestId('today')).not.toHaveText(before ?? '', { timeout: 30_000 });
    await closeDecision(page);
  }
  throw new Error('maç gününe ulaşılamadı');
}

async function expectNoOverflow(page: Page): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
}

test('futbolcu karşılaştırması: kadro → oyuncu → karşılaştır → ikinci aday → iki sütun, yatay taşma yok', async ({ page }) => {
  test.setTimeout(120_000);
  await startGame(page, 'Karşılaştırma', 'D11-KARSI');
  await page.getByRole('link', { name: 'Kadro' }).click();
  await page.getByTestId('player-row').nth(3).click();
  await expect(page.getByTestId('player-attrs')).toBeVisible();
  await page.getByTestId('compare-role-open').click();
  await expect(page.getByTestId('compare')).toBeVisible();
  await expect(page.getByTestId('compare-picker')).toBeVisible();
  await expect(page.getByTestId('compare-pick').first()).toBeVisible();
  await expectNoOverflow(page);
  await page.getByTestId('compare-pick').first().click();
  await expect(page.getByTestId('compare-result')).toBeVisible();
  await expect(page.getByTestId('compare-head')).toBeVisible();
  for (const row of ['ovr', 'slot', 'role', 'habits', 'fit', 'mins-last', 'now', 'conf', 'cost']) {
    await expect(page.getByTestId(`compare-row-${row}`)).toBeVisible();
  }
  await expect(page.getByTestId('compare-moves')).toBeVisible();
  await expect(page.getByTestId('compare-why')).toBeVisible();
  await expectNoOverflow(page);
  await shot(page, 'd11-karsilastirma');
  // Mevki değiştirilebilir; sonuç yeniden hesaplanır, taşma yine yok.
  await page.getByTestId('compare-slot').selectOption({ index: 1 });
  await expect(page.getByTestId('compare-row-fit')).toBeVisible();
  await expectNoOverflow(page);
});

test('maç sonu analizi: ilk maç → maç içinde bir değişiklik → rapor → analiz bloğu', async ({ page }) => {
  test.setTimeout(240_000);
  await startGame(page, 'Maç Sonu', 'D11-MACSONU');
  await toFirstMatch(page);
  await page.getByTestId('match-start').click();
  await expect(page.getByTestId('live-match')).toBeVisible();
  await page.getByTestId('match-speed').getByRole('radio', { name: '4×' }).click();
  await expect(page.getByTestId('commentary').locator('li').nth(3)).toBeVisible({ timeout: 30_000 });
  await page.getByTestId('match-toggle').click();
  await expect(page.getByTestId('match-toggle')).toHaveText('Devam ettir');
  // Maç içi değişiklik: oyun anlayışı ofansif.
  await page.getByTestId('tab-lineup').click();
  await page.getByTestId('plan-fold').click();
  await page.getByTestId('match-mentality').getByRole('radio', { name: 'Ofansif' }).click();
  await expect(page.getByTestId('match-mentality').getByRole('radio', { name: 'Ofansif' })).toBeChecked();
  // Canlı maçta "Hızlı sonuç" ikinci dokunuşla onaylanır.
  await page.getByTestId('quick-result').click();
  await expect(page.getByTestId('live-match')).toBeVisible();
  await page.getByTestId('quick-result').click();
  await expect(page.getByTestId('report')).toBeVisible({ timeout: 60_000 });
  await page.getByTestId('fold-post-match').click();
  const block = page.getByTestId('post-match');
  await expect(block).toBeVisible();
  await expect(block.getByTestId('post-match-finding')).toHaveCount(1);
  await expect(block.getByTestId('post-match-finding').first()).toContainText('Oyun anlayışı');
  await expect(block.getByTestId('post-match-caution').first()).toBeVisible();
  await expectNoOverflow(page);
  await block.scrollIntoViewIfNeeded();
  await shot(page, 'd11-mac-sonu');
});
