/**
 * İsim modu (kurgusal / gerçek) uçtan uca (360×740). UYDURMA bir isim paketi (adların önünde "Zz" işareti, `fakeNamePack`)
 * Ayarlar'dan yüklenir; gerçek ad hiçbir yerde yoktur. Gerçek isim kipinde squad, oyuncu sayfası, lig, transfer,
 * gelen kutusu ve maç raporunda işaretli adlar görünür; kurgusal kipe dönünce işaret hiçbir ekranda kalmaz.
 * Kip ve paket sayfa yenilenince korunur; paket kaldırılınca oyunla gelen isimlere dönülür (oyunla gelen veri: `gomulu-veri.spec.ts`).
 */

import { expect, test, type Page } from '@playwright/test';
import { DEFAULT_PACK, fakeNamePack } from '../../src/engine';
import { closeDecision, openPending } from './karar';

const MARK = 'Zz';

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

async function bodyText(page: Page): Promise<string> {
  return (await page.locator('body').innerText()) ?? '';
}

/** Ayarlar'a gidip (yerel yönlendirme) bloğu açar. */
async function openSettings(page: Page): Promise<void> {
  await page.evaluate(() => { window.location.hash = '#/settings'; });
  await expect(page.getByTestId('namepack')).toBeVisible();
}

test('isim modu: uydurma paket yükle → gerçek kip her ekranda → kurgusala dön → yenile → kaldır', async ({ page }) => {
  test.setTimeout(240_000);
  const pack = JSON.stringify(fakeNamePack(DEFAULT_PACK, { mark: MARK }));

  await startGame(page, 'Isim', 'ISIM-MODU');

  // Başlangıçta oyunla gelen paket etkindir: gerçek kip seçili, kaldırma düğmesi yok.
  await openSettings(page);
  await expect(page.getByTestId('names-builtin')).toBeVisible();
  await expect(page.getByTestId('names-mode').getByRole('radio').nth(1)).toBeChecked();
  await expect(page.getByTestId('names-remove')).toHaveCount(0);
  expect(await bodyText(page)).not.toContain(MARK);

  // Paketi yükle.
  await page.getByTestId('names-input').setInputFiles({ name: 'uydurma.json', mimeType: 'application/json', buffer: Buffer.from(pack) });
  await expect(page.getByTestId('names-own')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId('names-counts')).toBeVisible();
  await expect(page.getByTestId('names-world')).toBeVisible();

  // Dokunma hedefleri (gizli dosya girdisi hariç) en az 44 px.
  const small = await page.evaluate(() =>
    [...document.querySelectorAll('[data-testid="namepack"] button, [data-testid="namepack"] [role="radio"]')]
      .map((el) => ({ r: el.getBoundingClientRect(), id: el.getAttribute('data-testid') ?? el.textContent ?? '' }))
      .filter(({ r }) => r.width > 0 && r.height > 0 && (r.height < 44 || r.width < 44))
      .map(({ r, id }) => `${id} ${Math.round(r.width)}x${Math.round(r.height)}`));
  expect(small).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);

  // Gerçek kipe geç (yüklenen dosya o anki kipi değiştirmez: zaten gerçek).
  await page.getByTestId('names-mode').getByRole('radio').nth(1).click();
  await expect(page.getByTestId('names-mode').getByRole('radio').nth(1)).toBeChecked();

  // Oyuna dön: ana ekran / kadro / oyuncu sayfası.
  await page.evaluate(() => { window.location.hash = '#/game/squad'; });
  await expect(page.getByTestId('squad-summary')).toBeVisible();
  await expect.poll(async () => (await bodyText(page)).includes(MARK), { timeout: 15_000 }).toBe(true);
  // Üst şeritteki kulüp adı da (önbellek dışı) gerçek kipte değişir.
  await expect(page.locator('header').first()).toContainText(MARK);
  const firstRow = page.getByTestId('player-row').first();
  await firstRow.click();
  await expect(page).toHaveURL(/\/game\/player\/\d+/);
  await expect.poll(async () => (await bodyText(page)).includes(MARK), { timeout: 15_000 }).toBe(true);
  await page.goBack();

  // Lig tablosu ve transfer ekranı.
  await page.evaluate(() => { window.location.hash = '#/game/competition'; });
  await expect.poll(async () => (await bodyText(page)).includes(MARK), { timeout: 15_000 }).toBe(true);
  await page.evaluate(() => { window.location.hash = '#/game/transfers'; });
  await expect.poll(async () => (await bodyText(page)).includes(MARK), { timeout: 15_000 }).toBe(true);

  // Bir maç oyna: rapor ve gelen kutusu işaretli adlar taşır.
  for (let i = 0; i < 40; i++) {
    const button = mainButton(page);
    await expect(button).toBeEnabled({ timeout: 30_000 });
    if ((await button.getAttribute('data-testid')) === 'match-start') break;
    const before = await page.getByTestId('today').textContent();
    const label = ((await button.textContent()) ?? '').trim();
    if (label !== 'Devam et') { await openPending(page); continue; }
    await page.getByTestId('continue').click();
    await expect(page.getByTestId('today')).not.toHaveText(before ?? '', { timeout: 30_000 });
    await closeDecision(page);
  }
  await page.getByTestId('quick-result').click();
  await expect(page.getByTestId('report')).toBeVisible({ timeout: 30_000 });
  expect(await bodyText(page)).toContain(MARK);

  // Kurgusal kipe dön: hiçbir ekranda işaret kalmaz.
  await openSettings(page);
  await page.getByTestId('names-mode').getByRole('radio').nth(0).click();
  await expect(page.getByTestId('names-mode').getByRole('radio').nth(0)).toBeChecked();
  expect(await bodyText(page)).not.toContain(MARK);
  await page.evaluate(() => { window.location.hash = '#/game/squad'; });
  await expect(page.getByTestId('squad-summary')).toBeVisible();
  await expect.poll(async () => (await bodyText(page)).includes(MARK), { timeout: 15_000 }).toBe(false);

  // Gerçek kipe geri, sayfayı yenile: kip ve paket korunur.
  await openSettings(page);
  await page.getByTestId('names-mode').getByRole('radio').nth(1).click();
  await expect(page.getByTestId('names-mode').getByRole('radio').nth(1)).toBeChecked();
  await page.reload();
  await openSettings(page);
  await expect(page.getByTestId('names-mode').getByRole('radio').nth(1)).toBeChecked({ timeout: 30_000 });
  await expect(page.getByTestId('names-counts')).toBeVisible();

  // Dosyayı kaldır (onaylı): oyunla gelen isimlere dönülür.
  await page.getByTestId('names-remove').click();
  await page.getByTestId('names-remove-yes').click();
  await expect(page.getByTestId('names-builtin')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('names-mode').getByRole('radio').nth(1)).toBeChecked();
  expect(await bodyText(page)).not.toContain(MARK);
});
