import { expect, test, type Page } from '@playwright/test';

/**
 * V4.1 / EKONOMI-2: sözleşme ekranında küme düşme maddesi (360×740). Serbest oyuncuya sözleşme formu açılır; madde seçeneği
 * görünür (Yok + dört oran, her düğme ≥ 44 px), seçim değişir, açıklama satırı vardır ve yatay taşma yoktur. Madde seçilip
 * önerilince oyuncunun yanıtı (kabul ya da ret, ret sebebi madde olabilir) görünür; kabul edilen maddeli sözleşme oyuncu
 * ekranında "düşerse ücret" satırıyla görünür.
 */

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

async function noOverflow(page: Page, where: string): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth), where).toBeLessThanOrEqual(360);
}

test('sözleşme formunda küme düşme maddesi seçeneği görünür, seçilir ve taşma yoktur', async ({ page }) => {
  test.setTimeout(180_000);
  await startGame(page, 'Madde', 'MADDE-1', 12);
  await page.getByRole('link', { name: 'Transfer' }).click();
  await page.getByTestId('search-filter').click();
  await page.getByRole('radio', { name: 'Serbest' }).click();
  await page.getByTestId('only-affordable').click();
  await page.getByRole('button', { name: 'Uygula' }).click();
  await expect(page.getByTestId('player-row').first()).toContainText('Serbest oyuncu');
  await page.getByTestId('player-row').first().click();
  await page.getByTestId('tab-deal').click();
  await page.getByTestId('make-offer').click();
  await expect(page).toHaveURL(/tab=offers/);
  await page.getByTestId('offer-contract').click();

  const group = page.getByTestId('contract-relcut');
  await expect(group).toBeVisible();
  const options = group.getByRole('radio');
  await expect(options).toHaveCount(5);
  // "Yok" başlangıçta seçili; her seçenek en az 44 px dokunma hedefi.
  await expect(options.nth(0)).toHaveAttribute('aria-checked', 'true');
  // Alt sayfanın açılış animasyonu (dönüşüm) sürerken ölçülen kutu kayan nokta yuvarlamasıyla 43,9999 px çıkabiliyor:
  // ölçümden önce bütün animasyonların bitmesi beklenir (eşik aynı: 44 px).
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
  for (let i = 0; i < 5; i++) {
    const box = (await options.nth(i).boundingBox())!;
    expect(box.height, `seçenek ${i} yükseklik`).toBeGreaterThanOrEqual(44);
    expect(box.width, `seçenek ${i} genişlik`).toBeGreaterThanOrEqual(44);
  }
  await expect(page.getByTestId('contract-relcut-hint')).toContainText('alt lige düşerse');
  await noOverflow(page, 'sözleşme formu · madde');

  // Seçim değişir.
  await options.nth(1).click();
  await expect(options.nth(1)).toHaveAttribute('aria-checked', 'true');
  await expect(options.nth(0)).toHaveAttribute('aria-checked', 'false');
  await noOverflow(page, 'sözleşme formu · madde seçili');

  // Öner: oyuncunun yanıtı görünür (kabul → bildirim, ret → ret kutusu; her ikisi de taşmadan).
  await page.getByTestId('contract-submit').click();
  const notice = page.getByTestId('transfer-notice');
  const refused = page.getByTestId('contract-refused');
  await expect(notice.or(refused).first()).toBeVisible();
  await noOverflow(page, 'sözleşme yanıtı');
});
