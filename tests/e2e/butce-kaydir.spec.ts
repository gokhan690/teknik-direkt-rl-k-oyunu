import { expect, test, type Page } from '@playwright/test';

/**
 * Bütçe kaydırma (Kulüp > Finans > Kararlar): transfer bütçesinin bir kısmı maaş bütçesine geçer, boş maaş payı artar ve maaşı
 * bütçeye sığmadığı için önerisi geri çevrilen serbest oyuncuyla sözleşme görüşülebilir hâle gelir. Kullanılmayan pay geri alınır.
 */

/** Yeni oyun: 1. Lig'in küçük kulübü, tek ülke. */
async function startSmall(page: Page): Promise<void> {
  await page.goto('./');
  await page.getByTestId('menu-new').click();
  await page.getByTestId('manager-name').fill('Bütçe');
  await page.getByTestId('seed').fill('BUTCE-1');
  await page.getByTestId('to-clubs').click();
  await page.getByTestId('club-choice').nth(31).click();
  await page.getByTestId('world-open').click();
  await page.getByTestId('world-off').click();
  await page.getByTestId('world-done').click();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('manager')).toHaveText('Bütçe', { timeout: 60_000 });
}

/**
 * Aramadaki satırlar (yerli serbest oyuncular, yalnız bütçeye uyanlar). Boş maaş payı en ucuz oyuncunun ücretinin altına inince liste
 * boşalır: o zaman ekran bunu açıkça yazar ve sonuç boş dizidir.
 */
async function affordable(page: Page): Promise<string[]> {
  const row = page.getByTestId('player-row').first();
  const empty = page.getByText('Bu aramaya uyan oyuncu yok.');
  await expect(row.or(empty).first()).toBeVisible();
  if (await empty.isVisible()) return [];
  await expect(row).toContainText('Serbest oyuncu');
  return page.getByTestId('player-row').evaluateAll((rows) => rows.map((r) => r.textContent ?? ''));
}

const text = async (page: Page, id: string) => ((await page.getByTestId(id).textContent()) ?? '').trim();

async function openDecisions(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Kulüp' }).click();
  await page.getByTestId('tab-finance').click();
  await page.getByTestId('finance-part').getByRole('radio', { name: 'Kararlar' }).click();
  await expect(page.getByTestId('budget-shift')).toBeVisible();
}

/**
 * Açık oyuncu sayfasından serbest oyuncuyla sözleşme: öneri, gerekirse oyuncunun istediği şartlar, imza. Öneri hiçbir turda maaş
 * bütçesinden geri çevrilmez.
 */
async function sign(page: Page, row: number): Promise<void> {
  await page.getByTestId('player-row').nth(row).click();
  await page.getByTestId('tab-deal').click();
  await page.getByTestId('make-offer').click();
  await page.getByTestId('offer-contract').click();
  await page.getByTestId('contract-submit').click();
  const notice = page.getByTestId('transfer-notice');
  const refused = page.getByTestId('contract-refused');
  await expect(notice.or(refused).first()).toBeVisible();
  for (let i = 0; i < 3 && (await notice.count()) === 0; i++) {
    const last = (await refused.textContent()) ?? '';
    expect(last).not.toContain('Maaş bütçesi');
    await page.getByTestId('contract-apply-ask').click();
    await page.getByTestId('contract-submit').click();
    await expect.poll(async () => (await notice.count()) > 0 || ((await refused.count()) > 0 && ((await refused.textContent()) ?? '') !== last)).toBe(true);
  }
  await expect(notice).toContainText('imzayı attı');
}

test('transfer bütçesi maaşa kaydırılır: boş maaş payı artar, bütçeye sığmayan serbest oyuncuyla sözleşme yapılabilir', async ({ page }) => {
  test.setTimeout(120_000);
  await startSmall(page);
  await page.getByRole('link', { name: 'Transfer' }).click();
  await page.getByTestId('search-filter').click();
  await page.getByRole('radio', { name: 'Serbest' }).click();
  await page.getByTestId('filter-origin').getByRole('radio', { name: 'Yerli' }).click();
  await page.getByTestId('only-affordable').click();
  await page.getByRole('button', { name: 'Uygula' }).click();
  const first = await affordable(page);

  // Kararlar: borç/kredi ve bütçe kaydırma yan yana; oran açıkça yazar.
  await openDecisions(page);
  await expect(page.getByTestId('loan-take')).toBeVisible();
  const room = await text(page, 'shift-room');
  const budget = await text(page, 'shift-budget');
  await expect(page.getByTestId('shift-rate')).toContainText('transfer bütçesi = haftada');
  await expect(page.getByTestId('shift-back')).toHaveCount(0);
  await page.getByTestId('shift-to-wage').click();
  await expect(page.getByTestId('shift-moved')).toBeVisible();
  await expect(page.getByTestId('shift-room')).not.toHaveText(room);
  await expect(page.getByTestId('shift-budget')).not.toHaveText(budget);

  // Kullanılmayan pay geri alınır: iki bütçe de eski değerine döner.
  await page.getByTestId('shift-back').click();
  await expect(page.getByTestId('shift-room')).toHaveText(room);
  await expect(page.getByTestId('shift-budget')).toHaveText(budget);
  await expect(page.getByTestId('shift-back')).toHaveCount(0);

  // Sezon başında kulübe gelmek isteyen serbest oyuncuların ücreti boş maaş payına sığar (istemeyenler bu süzgeçte hiç görünmez).
  // Pay, listenin başındaki oyuncularla imzalanarak kullanılır: kalan paya sığmayanlar listeden düşer.
  await page.getByRole('link', { name: 'Transfer' }).click();
  let before = await affordable(page);
  expect(before).toEqual(first);
  let signed = 0;
  while (signed < 4 && first.length - before.length - signed < 3) {
    const top = before[0]!;
    await sign(page, 0);
    signed++;
    await page.getByRole('link', { name: 'Transfer' }).click();
    await expect.poll(async () => (await affordable(page)).includes(top)).toBe(false);
    before = await affordable(page);
  }
  expect(first.length - before.length - signed).toBeGreaterThanOrEqual(3);

  // Birkaç kez kaydırınca artık bütçeye sığmayan serbest oyuncular yeniden listeye girer (liste güce göre sıralı).
  await openDecisions(page);
  for (let i = 0; i < 3; i++) {
    const last = await text(page, 'shift-room');
    await page.getByTestId('shift-to-wage').click();
    await expect(page.getByTestId('shift-room')).not.toHaveText(last);
  }
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(360);
  // Süzgeç ekrandan çıkınca durur: aynı arama yeni bütçeyle yeniden sorulur.
  await page.getByRole('link', { name: 'Transfer' }).click();
  await expect.poll(async () => (await affordable(page)).some((row) => !before.includes(row))).toBe(true);
  const fresh = (await affordable(page)).findIndex((row) => !before.includes(row));

  // Kaydırmadan önce bütçeye sığmayan oyuncu: masada sözleşme önerisi artık bütçeden geri çevrilmez ve imza atılır.
  await sign(page, fresh);
});
