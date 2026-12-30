/**
 * Canlı maç ekranı (Paket 7): skor ve gol bandı top fileye girince gelir, sekme değişince ve uygulama arkaya geçince kaybolmaz; son gol
 * ağır çekim yeniden izlenir ve o sırada maç bekler; duraklatınca çizim durur. 360 px genişlikte koşar.
 */

import { expect, test, type Page } from '@playwright/test';
import { closeDecision, openPending } from './karar';

const SHOTS = process.env.E2E_SCREENSHOT_DIR;
const shot = async (page: Page, name: string) => (SHOTS ? void (await page.screenshot({ path: `${SHOTS}/${name}.png` })) : undefined);
const mainButton = (page: Page) => page.locator('[data-testid="today"]').locator('xpath=../..').getByRole('button');
const pitch = (page: Page) => page.getByTestId('match-pitch');

async function toLive(page: Page, seed: string, speed: 1 | 2 | 4): Promise<void> {
  await page.goto('./');
  await page.getByTestId('menu-new').click();
  await page.getByTestId('manager-name').fill('Gol');
  await page.getByTestId('seed').fill(seed);
  await page.getByTestId('to-clubs').click();
  await page.getByTestId('club-choice').nth(4).click();
  await page.getByTestId('world-open').click();
  await page.getByTestId('world-off').click();
  await page.getByTestId('world-done').click();
  await page.getByTestId('start-game').click();
  for (let i = 0; i < 40; i++) {
    await expect(mainButton(page)).toBeEnabled({ timeout: 30_000 });
    if ((await mainButton(page).getAttribute('data-testid')) === 'match-start') break;
    if (((await mainButton(page).textContent()) ?? '').trim() !== 'Devam et') {
      await openPending(page);
      continue;
    }
    const before = await page.getByTestId('today').textContent();
    await page.getByTestId('continue').click();
    await expect(page.getByTestId('today')).not.toHaveText(before ?? '', { timeout: 30_000 });
    await closeDecision(page);
  }
  await page.getByTestId('match-start').click();
  await expect(page.getByTestId('live-match')).toBeVisible();
  await page.getByTestId('match-speed').getByRole('radio', { name: `${speed}×` }).click();
}

/** Sahada gol vuruşu başlayana kadar oynar; devre arasında ikinci yarıyı başlatır. */
async function untilGoal(page: Page): Promise<void> {
  const deadline = Date.now() + 100_000;
  while (Date.now() < deadline) {
    const act = await page.evaluate(() => document.querySelector<HTMLElement>('[data-testid="match-pitch"]')?.dataset.act ?? '');
    if (act === 'goal' || act === 'cheer') return;
    const half = page.getByTestId('match-second-half');
    if ((await half.count()) > 0) await half.click();
    await page.waitForTimeout(15);
  }
  throw new Error('maçta gol olmadı');
}

for (const speed of [1, 2, 4] as const) {
  test(`${speed}× hızda skor top fileye girince değişir, bant sekme değişince de durur`, async ({ page }) => {
    test.setTimeout(150_000);
    await toLive(page, 'GOL-VAR', speed);
    // Skor değiştiği anda sahada ne olduğunu ve bandın durup durmadığını sayfanın içinden kaydeder.
    await page.evaluate(() => {
      const log: { act: string; banner: boolean }[] = [];
      Object.assign(window, { __goals: log });
      const score = document.querySelector('[data-testid="score"]')!;
      new MutationObserver(() => {
        const act = document.querySelector<HTMLElement>('[data-testid="match-pitch"]')?.dataset.act ?? '';
        requestAnimationFrame(() => log.push({ act, banner: document.querySelector('[data-testid="goal-banner"]') !== null }));
      }).observe(score, { childList: true, characterData: true, subtree: true });
    });
    await untilGoal(page);
    await expect(page.getByTestId('goal-banner')).toBeVisible();
    await page.getByTestId('tab-stats').click();
    await expect(page.getByTestId('goal-banner')).toBeVisible();
    await expect(page.getByTestId('score')).not.toHaveText('0 – 0');
    const goals = await page.evaluate(() => (window as unknown as { __goals: { act: string; banner: boolean }[] }).__goals);
    expect(goals.length).toBeGreaterThan(0);
    // Top fileye varmadan (şut hazırlığı) skor değişmez.
    expect(['goal', 'cheer']).toContain(goals[0]!.act);
    expect(goals[0]!.banner).toBe(true);
    await expect(page.getByTestId('goal-banner')).toHaveCount(0, { timeout: 5_000 });
  });
}

test('gol sırasında uygulama arkaya geçerse bant dönüşte yine okunur ve maç beklemiştir', async ({ page }) => {
  test.setTimeout(150_000);
  await toLive(page, 'GOL-VAR', 2);
  await untilGoal(page);
  const hide = (hidden: boolean) =>
    page.evaluate((value) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => value });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  await hide(true);
  await page.waitForTimeout(3_500);
  await expect(page.getByTestId('goal-banner')).toBeVisible();
  const status = await page.getByTestId('match-status').textContent();
  await page.waitForTimeout(1_000);
  await expect(page.getByTestId('match-status')).toHaveText(status ?? '');
  await hide(false);
  await expect(page.getByTestId('goal-banner')).toBeVisible();
  await expect(page.getByTestId('goal-banner')).toHaveCount(0, { timeout: 5_000 });
  await expect(page.getByTestId('match-status')).not.toHaveText(status ?? '', { timeout: 10_000 });
});

test('son gol ağır çekim izlenir, maç bekler; duraklatınca çizim durur', async ({ page }) => {
  test.setTimeout(150_000);
  await toLive(page, 'GOL-VAR', 2);
  await expect(page.getByTestId('goal-replay')).toHaveCount(0);
  await untilGoal(page);
  await page.getByTestId('goal-replay').click();
  await expect(pitch(page)).toHaveAttribute('data-mode', 'replay');
  await expect(page.getByTestId('replay-tag')).toBeVisible();
  const height = await page.getByTestId('goal-replay').evaluate((node) => node.getBoundingClientRect().height);
  expect(height).toBeGreaterThanOrEqual(44);
  await page.waitForTimeout(600);
  const status = await page.getByTestId('match-status').textContent();
  await page.waitForTimeout(2_000);
  await shot(page, '90-gol-tekrari');
  await expect(page.getByTestId('match-status')).toHaveText(status ?? '');
  // Tekrar bitince maç kendiliğinden sürer.
  await expect(pitch(page)).toHaveAttribute('data-mode', 'live', { timeout: 8_000 });
  await expect(page.getByTestId('match-status')).not.toHaveText(status ?? '', { timeout: 10_000 });
  // Yarıda bırakılan tekrar ve sekme değişimi maçı kilitlemez.
  await page.getByTestId('goal-replay').click();
  await page.getByTestId('tab-stats').click();
  const after = await page.getByTestId('match-status').textContent();
  await expect(page.getByTestId('match-status')).not.toHaveText(after ?? '', { timeout: 10_000 });
  await page.getByTestId('tab-feed').click();
  await page.getByTestId('match-toggle').click();
  await expect(pitch(page)).toHaveAttribute('data-idle', '1', { timeout: 5_000 });
  await page.waitForTimeout(500);
  await expect(pitch(page)).toHaveAttribute('data-idle', '1');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});
