/**
 * İki diziliş: taktik ekranında "Top bizde / Top rakipte" seçimi, savunmadaki yerlerin değişmesi, iki oyuncunun yer değiştirmesi,
 * tek dizilişe dönüş ve canlı maçta ikinci diziliş. 360 px genişlikte koşar.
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

/** Sahadaki 11 düğmenin erişilebilir adları (mevki: oyuncu). */
const eleven = (page: Page) => page.getByTestId('tactic-slot').evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label') ?? ''));

test('taktik: top rakipteyken ayrı diziliş seçilir, iki oyuncu yer değiştirir, tek dizilişe dönülür', async ({ page }) => {
  test.setTimeout(90_000);
  await startGame(page, 'İkili', 'IKI-DIZILIS');
  await page.getByRole('link', { name: 'Kadro' }).click();
  await page.getByTestId('tab-tactic').click();
  await page.getByTestId('formation').selectOption({ label: '4-3-3' });
  const own = await eleven(page);
  const second = page.getByTestId('second-formation');
  await expect(second).toHaveValue('-1');
  await expect(page.getByTestId('second-card')).toHaveCount(0);

  // İkinci diziliş seçilince saha "Top rakipte" görünümüne geçer: kanat forvetleri orta sahanın kenarına iner, on bir aynı kalır.
  await second.selectOption({ label: '4-5-1' });
  await expect(page.getByTestId('second-card')).toContainText('4-5-1');
  await expect(page.getByTestId('second-load')).not.toHaveText('');
  const opp = await eleven(page);
  expect(opp).not.toEqual(own);
  const names = (list: string[]) => list.map((x) => x.split(': ')[1]).sort();
  expect(names(opp)).toEqual(names(own));
  expect(opp.filter((x, i) => x !== own[i]).length).toBeGreaterThanOrEqual(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  await shot(page, 'i01-top-rakipte');

  // İki oyuncuya sırayla dokununca savunmadaki yerleri değişir; top bizdeyken yerleri aynı kalır.
  const slots = page.getByTestId('tactic-slot');
  await slots.nth(8).click();
  await expect(page.getByTestId('second-swap')).toContainText('seçildi');
  await slots.nth(1).click();
  await expect(page.getByTestId('second-swap')).toContainText('sırayla');
  await expect.poll(async () => (await eleven(page))[8]!.split(':')[0]).toBe(opp[1]!.split(':')[0]);
  expect((await eleven(page))[1]!.split(':')[0]).toBe(opp[8]!.split(':')[0]);
  await shot(page, 'i02-yer-degisti');
  await page.getByTestId('plan-phase').getByRole('radio', { name: 'Diziliş' }).click();
  expect(await eleven(page)).toEqual(own);

  // Tek dizilişe dönüş: kart kapanır.
  await second.selectOption({ label: 'Aynı diziliş' });
  await expect(page.getByTestId('second-card')).toHaveCount(0);
  await expect(second).toHaveValue('-1');
  expect(await eleven(page)).toEqual(own);
});

test('canlı maç: top rakipteyken diziliş maç içinde değişir, maç sonunda kalıcı taktik aynı kalır', async ({ page }) => {
  test.setTimeout(180_000);
  await startGame(page, 'İkili Canlı', 'IKI-CANLI');
  await toFirstMatch(page);
  await page.getByTestId('match-start').click();
  await expect(page.getByTestId('live-match')).toBeVisible();
  await page.getByTestId('match-speed').getByRole('radio', { name: '4×' }).click();
  await expect(page.getByTestId('commentary').locator('li').nth(2)).toBeVisible({ timeout: 30_000 });
  await page.getByTestId('match-toggle').click();
  await page.getByTestId('tab-lineup').click();
  await page.getByTestId('plan-fold').click();
  const second = page.getByTestId('live-second');
  await expect(second).toHaveValue('-1');
  const label = await second.locator('option', { hasText: /^4-5-1$/ }).count() ? '4-5-1' : '4-4-2';
  await second.selectOption({ label });
  await expect(page.getByTestId('second-load')).toBeVisible();
  await expect(second.locator('option:checked')).toHaveText(label);
  await shot(page, 'i03-canli');
  await second.selectOption({ label: 'Aynı diziliş' });
  await expect(page.getByTestId('second-load')).toHaveCount(0);
});
