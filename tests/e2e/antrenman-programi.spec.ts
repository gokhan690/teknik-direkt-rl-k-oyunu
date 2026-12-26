/**
 * Gün gün antrenman programı ve kiralığı geri çağırma: hazır haftalar, tek günün işini değiştirme, maç gününün takvimden gelmesi,
 * yardımcı hocanın programı, haftalık düzene dönüş. 360 px genişlikte koşar.
 */

import { expect, test, type Page } from '@playwright/test';
import { encodeSaveFile, serializeGame } from '../../src/engine';
import { groupOf } from '../../src/engine/player/groups';
import { advance } from '../../src/engine/sim/advance';
import { newGame, resolveStop } from '../../src/engine/testkit';
import { startLoan } from '../../src/engine/transfer/market';
import { squadOf } from '../../src/engine/world/lookup';

const SHOTS = process.env.E2E_SCREENSHOT_DIR;

async function shot(page: Page, name: string): Promise<void> {
  if (!SHOTS) return;
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
}

test('antrenman: gün gün program kurulur, hazır hafta ve yardımcı hoca çalışır, haftalık düzene dönülür', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('./');
  await page.getByTestId('menu-new').click();
  await page.getByTestId('manager-name').fill('Program');
  await page.getByTestId('seed').fill('ANTRENMAN-PROGRAM');
  await page.getByTestId('to-clubs').click();
  await page.getByTestId('club-choice').nth(4).click();
  await page.getByTestId('world-open').click();
  await page.getByTestId('world-off').click();
  await page.getByTestId('world-done').click();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('manager')).toHaveText('Program');
  await page.getByRole('link', { name: 'Kadro' }).click();
  await page.getByTestId('tab-training').click();
  const mode = page.getByTestId('training-program');
  const effects = page.getByTestId('training-effects');
  await expect(mode.getByRole('radio', { name: 'Haftalık' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('training-intensity')).toBeVisible();
  const weekly = await effects.textContent();

  await mode.getByRole('radio', { name: 'Gün gün' }).click();
  await expect(page.getByTestId('training-day')).toHaveCount(7);
  await expect(page.getByTestId('training-intensity')).toHaveCount(0);
  await page.getByTestId('training-preset-0').click();
  await shot(page, 'a01-gun-gun');

  // Ağır gün: gelişim ve sakatlık yüzdesi değişir.
  const before = await effects.textContent();
  const jobs = page.locator('[data-testid^="training-job-"]');
  const count = await jobs.count();
  for (let i = 0; i < count; i++) await jobs.nth(i).selectOption({ label: 'Fizik' });
  await expect(effects).not.toHaveText(before ?? '');
  for (let i = 0; i < count; i++) await expect(jobs.nth(i).locator('option:checked')).toHaveText('Fizik');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  await shot(page, 'a02-agir');

  await mode.getByRole('radio', { name: 'Yardımcı' }).click();
  await expect(page.locator('[data-testid^="training-job-"]')).toHaveCount(0);
  await expect(page.getByTestId('training-day')).toHaveCount(7);
  await shot(page, 'a03-yardimci');

  await mode.getByRole('radio', { name: 'Haftalık' }).click();
  await expect(page.getByTestId('training-week')).toHaveCount(0);
  await expect(effects).toHaveText(weekly ?? '');
});

/** Kış dönemi: kullanıcının kiraya verdiği, gittiği kulüpte hiç oynamamış oyuncunun olduğu kayıt. */
function winterSave(): { text: string; player: number } {
  const g = newGame('geri-cagir-ekran', 4);
  const club = g.clubs[4]!;
  const squad = squadOf(g, club);
  const count = (group: number) => squad.filter((q) => groupOf(q) === group).length;
  const p = squad.filter((q) => groupOf(q) > 0 && q.loan === null && q.contract !== null).sort((a, b) => count(groupOf(b)) - count(groupOf(a)) || a.ca - b.ca || a.id - b.id)[0]!;
  const to = g.clubs.find((c) => c.id !== club.id && c.comp === club.comp)!;
  startLoan(g, p, to, { fee: 0, later: 0, months: 0, sellOn: 0, bonus: 0, share: 100, option: 0 });
  for (let guard = 0; guard < 80 && g.transfers.window !== 2; guard++) resolveStop(g, advance(g, { maxDays: 7 }).stop);
  const out = g.players.find((q) => q.id === p.id)!;
  out.stats.mins = 0;
  for (const line of out.lines) line.stats.mins = 0;
  return { text: encodeSaveFile(serializeGame(g)), player: p.id };
}

test('kiralık: az oynayan oyuncu kışın oyuncu ekranından geri çağrılır', async ({ page }) => {
  test.setTimeout(120_000);
  const { text, player } = winterSave();
  await page.goto('./#/saves');
  await page.getByTestId('import-input').setInputFiles({ name: 'kayit.tdsave', mimeType: 'application/json', buffer: Buffer.from(text, 'utf8') });
  await expect(page.getByTestId('notice')).toContainText('içe aktarıldı');
  await page.getByTestId('slot').first().click();
  await page.getByTestId('slot-load').click();
  await expect(page).toHaveURL(/#\/game\//);
  await page.evaluate((id) => {
    window.location.hash = `#/game/player/${id}`;
  }, player);
  // Düğme alt çubukta, oyuncu ekranının her sekmesinde durur.
  await expect(page.getByTestId('recall')).toBeEnabled();
  await page.getByTestId('tab-stats').click();
  await expect(page.getByTestId('recall')).toBeEnabled();
  await expect(page.getByTestId('recall-note')).toContainText('şimdi dönebilir');
  await shot(page, 'g01-geri-cagir');
  await page.getByTestId('recall').click();
  await shot(page, 'g02-onay');
  await page.getByTestId('recall-confirm').click();
  await expect(page.getByTestId('recall')).toHaveCount(0);
  await expect(page.getByTestId('own-transfer')).toBeEnabled();
  await expect(page.getByRole('status').filter({ hasText: 'kadrona döndü' })).toBeVisible();
});

/** Kış dönemi: oyuncu bu kış bedelle kiraya verildi, sonra kadrodaki aynı mevkidekiler sakatlandı (`injured`) ya da sağlam. */
function sameWinterSave(injured: boolean): { text: string; player: number } {
  const g = newGame('geri-cagir-ekran-2', 4);
  for (let guard = 0; guard < 80 && g.transfers.window !== 2; guard++) resolveStop(g, advance(g, { maxDays: 7 }).stop);
  const club = g.clubs[4]!;
  const squad = squadOf(g, club);
  for (const q of squad) q.injury = null;
  const count = (group: number) => squad.filter((q) => groupOf(q) === group).length;
  const p = squad.filter((q) => groupOf(q) > 0 && q.loan === null && q.contract !== null).sort((a, b) => count(groupOf(b)) - count(groupOf(a)) || a.ca - b.ca || a.id - b.id)[0]!;
  const to = g.clubs.find((c) => c.id !== club.id && c.comp === club.comp)!;
  startLoan(g, p, to, { fee: 400_000, later: 0, months: 0, sellOn: 0, bonus: 0, share: 100, option: 0 });
  if (injured) for (const q of squadOf(g, club)) if (groupOf(q) === groupOf(p)) q.injury = { kind: 1, until: g.today + 30 };
  return { text: encodeSaveFile(serializeGame(g)), player: p.id };
}

test('kiralık: aynı kış kiraya verilen oyuncu yalnız kadroda eksik varken döner, kira bedelinin geri ödeneceği yazar', async ({ page }) => {
  test.setTimeout(120_000);
  for (const injured of [false, true]) {
    const { text, player } = sameWinterSave(injured);
    await page.goto('./#/saves');
    await page.getByTestId('import-input').setInputFiles({ name: 'kayit.tdsave', mimeType: 'application/json', buffer: Buffer.from(text, 'utf8') });
    await expect(page.getByTestId('slot')).toHaveCount(injured ? 2 : 1);
    await page.getByTestId('slot').first().click();
    await page.getByTestId('slot-load').click();
    await expect(page).toHaveURL(/#\/game\//);
    await page.evaluate((id) => {
      window.location.hash = `#/game/player/${id}`;
    }, player);
    if (!injured) {
      await expect(page.getByTestId('recall')).toBeDisabled();
      await expect(page.getByTestId('recall-note')).toContainText('Bu kış kiraya verdin');
      await shot(page, 'g03-bu-kis');
      continue;
    }
    await expect(page.getByTestId('recall')).toBeEnabled();
    await page.getByTestId('recall').click();
    await expect(page.getByTestId('recall-refund')).toContainText('geri ödenir');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    await shot(page, 'g04-iade');
    await page.getByTestId('recall-confirm').click();
    await expect(page.getByRole('status').filter({ hasText: 'kadrona döndü' })).toBeVisible();
  }
});
