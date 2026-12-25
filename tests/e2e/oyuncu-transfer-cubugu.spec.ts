import { expect, test, type Page } from '@playwright/test';
import { closeDecision, openPending } from './karar';

/**
 * Oyuncu ekranının sabit transfer çubuğu (kullanıcı isteği: "transfer seçeneği oyuncuya girdiğimizde her sayfada olsun"):
 * üç sekmede ve sayfa kaydırılınca görünür, "Devam et" şeridine değmez, basılamayan düğme nedeniyle birlikte durur.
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
  await expect(page.getByTestId('manager')).toHaveText(name, { timeout: 60_000 });
}

const TABS = ['attrs', 'stats', 'deal'] as const;
const mainButton = (page: Page) => page.locator('[data-testid="today"]').locator('xpath=../..').getByRole('button');

/** Yerli oyuncu araması; `row`. satırdaki oyuncunun ekranı açılır (yabancı sınırı dolu başlayabilir, bu yüzden yerliler). */
async function openRival(page: Page, row: number): Promise<void> {
  await page.getByRole('link', { name: 'Transfer', exact: true }).click();
  await page.getByTestId('search-filter').click();
  await page.getByTestId('filter-origin').getByRole('radio', { name: 'Yerli' }).click();
  await page.getByRole('button', { name: 'Uygula' }).click();
  await expect(page.getByTestId('search-count')).toBeVisible({ timeout: 30_000 });
  await page.getByTestId('player-row').nth(row).click();
  await expect(page.getByTestId('player-action')).toBeVisible();
}

/** İçeriği en alta kaydırır; çubuğun, "Devam et" şeridinin ve son içeriğin yerini ölçer. */
async function measure(page: Page): Promise<{ bar: [number, number]; main: [number, number]; go: string; last: number; low: number; width: number }> {
  return page.evaluate(() => {
    const main = document.getElementById('game-main')!;
    main.scrollTo(0, main.scrollHeight);
    const bar = document.querySelector('[data-testid="player-action"]')!;
    const r = bar.getBoundingClientRect();
    const m = main.getBoundingClientRect();
    const go = document.querySelector('[data-testid="today"]')!.parentElement!.parentElement!.querySelector('button')!.getBoundingClientRect();
    return {
      bar: [r.top, r.bottom], main: [m.top, m.bottom], go: [go.left, go.top, go.width, go.height].map(Math.round).join(','),
      last: bar.previousElementSibling!.getBoundingClientRect().bottom,
      low: Math.min(...[...bar.querySelectorAll('button')].map((b) => Math.round(b.getBoundingClientRect().height))),
      width: document.documentElement.scrollWidth,
    };
  });
}

/** Üç sekmede, sayfa en alttayken: düğme görünür, çubuk "Devam et" şeridine oturur, içerik altında kalmaz. */
async function expectBarEverywhere(page: Page, button: string, go: string): Promise<void> {
  for (const tab of TABS) {
    await page.getByTestId(`tab-${tab}`).click();
    await expect(page.getByTestId(button)).toBeInViewport({ ratio: 1 });
    const at = await measure(page);
    await expect(page.getByTestId(button), tab).toBeInViewport({ ratio: 1 });
    expect(Math.abs(at.bar[1] - at.main[1]), `${tab}: çubuk şeridin hemen üstünde`).toBeLessThanOrEqual(1);
    expect(at.last, `${tab}: içerik çubuğun altında kalmaz`).toBeLessThanOrEqual(at.bar[0] + 1);
    expect(at.low, `${tab}: dokunma hedefi`).toBeGreaterThanOrEqual(44);
    expect(at.width, `${tab}: yatay taşma`).toBeLessThanOrEqual(360);
    expect(at.go, `${tab}: "Devam et" yerinde`).toBe(go);
  }
}

/** Bir adım: maç günündeyse maçı hızlı sonuçla oynatır, değilse "Devam et" (v41-ekranlar.spec.ts ile aynı). */
async function step(page: Page): Promise<void> {
  const button = mainButton(page);
  await expect(button).toBeEnabled({ timeout: 30_000 });
  if ((await button.getAttribute('data-testid')) === 'match-start') {
    await page.getByTestId('quick-result').click();
    await expect(page.getByTestId('report')).toBeVisible({ timeout: 30_000 });
    return;
  }
  if (((await button.textContent()) ?? '').trim() !== 'Devam et') {
    await openPending(page);
    await expect(page.getByTestId('match-start')).toBeVisible({ timeout: 30_000 });
    return;
  }
  const before = await page.getByTestId('today').textContent();
  await page.getByTestId('continue').click();
  await expect(page.getByTestId('today')).not.toHaveText(before ?? '', { timeout: 30_000 });
  await closeDecision(page);
}

const goBox = (page: Page): Promise<string> =>
  mainButton(page).evaluate((b) => {
    const r = b.getBoundingClientRect();
    return [r.left, r.top, r.width, r.height].map(Math.round).join(',');
  });

test('başka kulübün oyuncusu: "Teklif yap" üç sekmede ve sayfa altındayken görünür, teklif formunu açar', async ({ page }) => {
  test.setTimeout(180_000);
  await startGame(page, 'Çubuk', 'CUBUK-1');
  const go = await goBox(page);
  // Satılık olmayan ya da kirada olan oyuncuda düğme kapalıdır: teklif yapılabilen ilk oyuncu bulunur, kapalı olanlarda neden yazar.
  let found = false;
  for (let row = 0; row < 10 && !found; row++) {
    await openRival(page, row);
    found = await page.getByTestId('make-offer').isEnabled();
    if (!found) await expect(page.getByTestId('player-action-reason')).not.toBeEmpty();
  }
  expect(found, 'teklif yapılabilen oyuncu').toBe(true);
  await expectBarEverywhere(page, 'make-offer', go);

  for (const tab of TABS) {
    await page.getByTestId(`tab-${tab}`).click();
    await measure(page);
    await page.getByTestId('make-offer').click();
    await expect(page.getByTestId('offer-fee')).toBeVisible();
    await expect(page.getByTestId('desk')).toBeVisible();
    await page.getByRole('button', { name: 'Kapat' }).click();
    await expect(page.getByTestId('offer-fee')).toHaveCount(0);
  }

  // Teklif gidince aynı yerde "Teklifi gör" durur ve tekliflere götürür.
  await page.getByTestId('make-offer').click();
  await page.getByTestId('offer-kind').getByRole('radio', { name: 'Kiralama' }).click();
  await page.getByTestId('offer-submit').click();
  await expect(page).toHaveURL(/tab=offers/);
  await page.getByTestId('outgoing-offer').first().getByRole('button').first().click();
  await expectBarEverywhere(page, 'view-offer', go);
  const at = await page.locator('#game-main').evaluate((el) => Math.round(el.scrollTop));
  expect(at).toBeGreaterThan(200);
  await page.getByTestId('view-offer').click();
  await expect(page).toHaveURL(/tab=offers/);
  // Geri dönünce aynı sekme aynı yerde açılır (sekme başa dönüp konum eskisinde kalıyordu).
  await expect(page.getByTestId('outgoing-offer').first()).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId('outgoing-offer')).toHaveCount(0);
  await expect(page.getByTestId('tab-deal')).toHaveAttribute('aria-selected', 'true');
  await expect.poll(() => page.locator('#game-main').evaluate((el) => Math.round(el.scrollTop))).toBe(at);
});

test('kendi oyuncusu: yenileme ve transfer işlemleri her sekmeden tek dokunuşla açılır', async ({ page }) => {
  test.setTimeout(180_000);
  await startGame(page, 'Çubuk', 'CUBUK-2');
  const go = await goBox(page);
  await page.getByRole('link', { name: 'Kadro', exact: true }).click();
  await page.getByTestId('player-row').nth(2).click();
  await expect(page.getByTestId('player-action')).toBeVisible();
  await expectBarEverywhere(page, 'renew', go);
  await expectBarEverywhere(page, 'own-transfer', go);

  await page.getByTestId('tab-stats').click();
  await page.getByTestId('renew').click();
  await expect(page.getByTestId('contract-submit')).toBeVisible();
  await page.getByRole('button', { name: 'Kapat' }).click();

  await page.getByTestId('tab-attrs').click();
  await measure(page);
  await page.getByTestId('own-transfer').click();
  await expect(page.getByTestId('own-transfer-sheet')).toBeVisible();
  await expect(page.getByTestId('own-offers-none')).toBeVisible();
  await page.getByTestId('sheet-listed').click();
  await expect(page.getByTestId('sheet-listed')).toHaveText('Satış listesinden çıkar');
  await page.getByTestId('sheet-for-loan').click();
  await expect(page.getByTestId('sheet-for-loan')).toHaveText('Kiralık listesinden çıkar');
  await page.keyboard.press('Escape');
  await expect(page.getByText('Satış listesinde', { exact: true })).toHaveCount(1);
  // Sözleşme sekmesindeki düğmeler aynı durumu gösterir.
  await page.getByTestId('tab-deal').click();
  await expect(page.getByTestId('toggle-listed')).toHaveText('Satış listesinden çıkar');
  await expect(page.getByTestId('toggle-for-loan')).toHaveText('Kiralık listesinden çıkar');
});

test('transfer dönemi kapalıyken bonservis konuşulur ve katılma günü yazar; kiralama kapalıdır ve nedeni yazar', async ({ page }) => {
  test.setTimeout(420_000);
  await startGame(page, 'Çubuk', 'CUBUK-3');
  const closed = page.locator('header').getByText('Dönem kapalı');
  for (let i = 0; i < 150 && (await closed.count()) === 0; i++) await step(page);
  await expect(closed).toBeVisible();

  const offer = page.getByTestId('make-offer');
  const reason = page.getByTestId('player-action-reason');
  const join = page.getByTestId('player-action-join');
  let found = false;
  for (let row = 0; row < 10 && !found; row++) {
    await openRival(page, row);
    if ((await offer.count()) === 0) continue;
    // Serbest oyuncuyla sözleşme konuşulur, katılma günü beklenmez.
    if (((await offer.textContent()) ?? '').includes('Sözleşme')) {
      await expect(join).toHaveCount(0);
      continue;
    }
    // Kapalı düğme hâlâ gizlenmez, nedeni yazar; açık düğmenin altında katılma günü yazar.
    found = await offer.isEnabled();
    if (found) await expect(join).toBeVisible();
    else await expect(reason).not.toBeEmpty();
  }
  expect(found, 'dönem kapalıyken bonservisi konuşulan oyuncu').toBe(true);
  // Yaz dönemi kapandı: sıradaki dönem kışın ilk günü açılır.
  const day = /1 Ocak \d{4}/;
  for (const tab of TABS) {
    await page.getByTestId(`tab-${tab}`).click();
    await measure(page);
    await expect(offer).toBeEnabled();
    await expect(offer).toBeInViewport({ ratio: 1 });
    await expect(join).toBeInViewport({ ratio: 1 });
    await expect(join).toContainText('Dönem kapalı');
    await expect(join).toContainText(day);
  }
  await expect(page.getByTestId('window-closed')).toContainText(day);

  await offer.click();
  await expect(page.getByTestId('desk')).toBeVisible();
  await expect(page.getByRole('dialog')).toContainText(day);
  await page.getByTestId('offer-kind').getByRole('radio', { name: 'Kiralama' }).click();
  await expect(page.getByTestId('offer-submit')).toBeDisabled();
  await expect(page.getByTestId('offer-blocked')).toContainText('Transfer dönemi kapalı');
  await expect(page.getByTestId('offer-blocked')).toContainText(day);
  await page.getByTestId('offer-kind').getByRole('radio', { name: 'Bonservis' }).click();
  // İstenen bedel kulübün bütçesini aşıyorsa teklif bütçeye indirilir: gönderimi kapatan dönem değil, yalnız bütçedir.
  await expect(page.getByTestId('desk').getByTestId('desk-budget-left')).toBeVisible();
  const less = page.getByTestId('offer-fee').locator('xpath=..').getByRole('button', { name: 'Çok azalt' });
  // Düğme, masa o anki şartları denetleyene kadar kapalı bekler (`aria-busy`): karar yalnız denetim bitince okunur.
  const submit = page.getByTestId('offer-submit');
  for (let i = 0; i < 80; i++) {
    await expect(submit).toHaveAttribute('aria-busy', 'false');
    if (await submit.isEnabled()) break;
    await expect(page.getByTestId('offer-blocked')).not.toContainText('dönem');
    await less.click();
  }
  await expect(page.getByTestId('offer-submit')).toBeEnabled();
  await page.getByTestId('offer-submit').click();
  await expect(page).toHaveURL(/tab=offers/);
  await expect(page.getByTestId('outgoing-offer')).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
