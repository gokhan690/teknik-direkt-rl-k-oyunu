/**
 * Kulüp rengiyle görünüm uçtan uca (360×740): kariyer açılınca üst şerit ve vurgu kulübün rengini alır, alt sayfalar da alır;
 * renk körü paletinde vurgu paletin rengidir; menüye dönünce varsayılan renkler geri gelir.
 */

import { expect, test, type Page } from '@playwright/test';

const token = (page: Page, name: string): Promise<string> =>
  page.evaluate((n) => getComputedStyle(document.getElementById('root')!).getPropertyValue(`--color-${n}`).trim(), name);
const background = (page: Page, testId: string): Promise<string> =>
  page.getByTestId(testId).evaluate((el) => getComputedStyle(el).backgroundColor);
const rgb = (hex: string): string => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;

test('kulüp rengi: şerit, ana düğme ve alt sayfa kulübün rengini alır, menüde varsayılana döner', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./');
  const plain = { accent: await token(page, 'accent'), band: await token(page, 'band') };
  await page.getByTestId('menu-new').click();
  await page.getByTestId('manager-name').fill('Renk');
  await page.getByTestId('seed').fill('RENK-1');
  await page.getByTestId('to-clubs').click();
  await page.getByTestId('club-choice').filter({ hasText: 'Fenerbahç' }).first().click();
  await page.getByTestId('world-open').click();
  await page.getByTestId('world-off').click();
  await page.getByTestId('world-done').click();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('manager')).toHaveText('Renk');

  const club = { accent: await token(page, 'accent'), band: await token(page, 'band'), cta: await token(page, 'cta') };
  expect(club.accent).not.toBe(plain.accent);
  expect(club.band).not.toBe(plain.band);
  await expect(page.locator('header').filter({ has: page.getByTestId('club-name') })).toHaveCSS('background-color', rgb(club.band));
  expect(await background(page, 'continue')).toBe(rgb(club.cta));

  // Kadro listesi "İlk 11" ve "Yedekler" başlıklarıyla ayrılır; başka sıralamada başlık yoktur. Alt sayfa da kulüp rengini görür.
  await page.getByRole('link', { name: 'Kadro' }).click();
  await expect(page.getByTestId('player-group').nth(0)).toContainText('İlk 11');
  await expect(page.getByTestId('player-group').nth(1)).toContainText('Yedekler');
  await page.getByTestId('open-filter').click();
  const sheet = page.getByRole('dialog');
  await expect(sheet).toBeVisible();
  expect(await sheet.evaluate((el) => getComputedStyle(el).getPropertyValue('--color-accent').trim())).toBe(club.accent);
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);

  // Renk körü paletinde şerit kulübün renginde kalır, vurgu paletin rengine döner.
  await page.evaluate(() => {
    location.hash = '#/settings';
  });
  await page.getByTestId('settings-palette').getByRole('radio').nth(1).click();
  await page.evaluate(() => {
    location.hash = '#/game/club?tab=game';
  });
  await expect(page.getByTestId('club-name')).toBeVisible();
  expect(await token(page, 'band')).toBe(club.band);
  expect(await token(page, 'accent')).toBe('#56b4e9');

  await page.getByTestId('to-menu').click();
  await expect(page.getByTestId('menu-new')).toBeVisible();
  expect(await token(page, 'band')).toBe(plain.band);
});
