import { expect, test, type Page } from '@playwright/test';

/** Yeni oyun: ad + tohum → kulüp seçimi → yalnız kulübün ülkesi → oyun (smoke.spec.ts ile aynı yol). */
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

async function expectNoHorizontalScroll(page: Page): Promise<void> {
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(360);
}

test('transfer masası: başka kulübün oyuncusuna teklif hazırlarken değer, talep, takvim ve kalan bütçe görünür', async ({ page }) => {
  await startGame(page, 'Masa', 'MASA-1');

  // Normal kullanıcı yolu: Transfer → arama → başka kulübün (yerli) oyuncusu → Sözleşme/Transfer sekmesi → Teklif yap.
  await page.getByRole('link', { name: 'Transfer' }).click();
  await page.getByTestId('search-filter').click();
  await page.getByTestId('filter-origin').getByRole('radio', { name: 'Yerli' }).click();
  await page.getByRole('button', { name: 'Uygula' }).click();
  await page.getByTestId('player-row').first().click();
  await page.getByTestId('tab-deal').click();
  await page.getByTestId('make-offer').click();
  await expect(page.getByTestId('offer-fee')).toBeVisible();

  const desk = page.getByTestId('desk');
  await expect(desk).toBeVisible();
  await expect(desk.getByTestId('desk-value')).toBeVisible();
  await expect(desk.getByTestId('desk-ask')).toBeVisible();
  await expect(desk.getByTestId('desk-calendar-row').first()).toBeVisible();
  const left = desk.getByTestId('desk-budget-left');
  await expect(left).toBeVisible();
  await expect(desk.getByTestId('desk-reason')).not.toHaveCount(4);

  // Peşinatı artırınca kalan bütçe değişir (masa paket değiştikçe yeniden sorulur).
  const before = (await left.textContent()) ?? '';
  for (let i = 0; i < 3; i++) await page.getByTestId('offer-fee-plus').click();
  await expect(left).not.toHaveText(before);

  // Taksit eklenince takvimde taksit satırı da görünür.
  await page.getByTestId('offer-extras').click();
  await page.getByTestId('offer-later-plus').click();
  await expect.poll(async () => desk.getByTestId('desk-calendar-row').count()).toBeGreaterThan(1);

  await expectNoHorizontalScroll(page);
});

test('sonraki satış payı: genç oyuncuda pay seçilince karşılığı yazılır, masadaki oran yükselir; kaldırılınca eski hâline döner', async ({ page }) => {
  await startGame(page, 'Pay', 'MASA-1');
  await page.getByRole('link', { name: 'Transfer' }).click();
  await page.getByTestId('search-filter').click();
  await page.getByTestId('filter-origin').getByRole('radio', { name: 'Yerli' }).click();
  await page.getByRole('radio', { name: '≤21' }).click();
  await page.getByRole('button', { name: 'Uygula' }).click();
  await page.getByTestId('player-row').first().click();
  await page.getByTestId('tab-deal').click();
  await page.getByTestId('make-offer').click();

  const desk = page.getByTestId('desk');
  const vsAsk = desk.getByTestId('desk-vs-ask');
  await expect(vsAsk).toContainText(/\d/);
  const pct = async () => Number(/%\s*(\d+)/.exec((await vsAsk.textContent()) ?? '')?.[1]);
  const plainText = (await vsAsk.textContent()) ?? '';
  const plain = await pct();
  await page.getByTestId('offer-extras').click();
  const hint = page.getByTestId('sellon-hint');
  // Pay seçilmeden %10 örneği yazılır; seçilince seçilen payın karşılığı yazılır.
  await expect(hint).toContainText('%10');
  await expect(desk.getByTestId('desk-sellon')).toHaveCount(0);

  const share = (name: string) => page.getByTestId('offer-sellon').getByRole('radio', { name, exact: true }).click();
  await share('%20');
  await expect(hint).toContainText('%20');
  await expect(hint).toContainText('€');
  await expect(desk.getByTestId('desk-sellon')).toContainText('%20');
  await expect.poll(pct).toBeGreaterThan(plain);
  await expectNoHorizontalScroll(page);

  await share('Yok');
  await expect(vsAsk).toHaveText(plainText);
  await expect(desk.getByTestId('desk-sellon')).toHaveCount(0);
});
