import { expect, test, type Page } from '@playwright/test';
import { acceptCounterOffer, closeDecision, offerListed } from './karar';

/**
 * V4.1 / D10.2: kullanıcının alımında sağlık kontrolü (360×740). Teklif kabul edilir, oyuncuyla şartlar uzlaşır; muayenede
 * bulgu çıkarsa sözleşme formu kapanır ve teklif kartında sağlık raporu görünür (bulgu, nitel açıklamalar, "imzadan önce
 * para el değiştirmez" satırı ve üç karar: yine de imzala / bedeli forma başı ödemeye çevir / vazgeç). Bu senaryo
 * vazgeçer: bildirim satırı yazılır, kart kapanır, bütçe değişmez. Muayene temiz çıkarsa imza hemen olur (rapor yok).
 * Hangi yolun izlendiği test notuna yazılır. Her ekranda yatay taşma yok; karar düğmeleri en az 44 px.
 */

const mainButton = (page: Page) => page.locator('[data-testid="today"]').locator('xpath=../..').getByRole('button');

async function noOverflow(page: Page, where: string): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth), where).toBeLessThanOrEqual(360);
}

async function nextDay(page: Page): Promise<boolean> {
  const button = mainButton(page);
  await expect(button).toBeEnabled({ timeout: 30_000 });
  const label = ((await button.textContent()) ?? '').trim();
  if (label !== 'Devam et') return false;
  const before = await page.getByTestId('today').textContent();
  await page.getByTestId('continue').click();
  await expect(page.getByTestId('today')).not.toHaveText(before ?? '', { timeout: 30_000 });
  await closeDecision(page);
  return true;
}

test('V4.1 sağlık kontrolü: şartlar uzlaşınca muayene, rapor kartta, vazgeçince para el değiştirmez', async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto('./');
  await page.getByTestId('menu-new').click();
  await page.getByTestId('manager-name').fill('Saglik');
  await page.getByTestId('seed').fill('V41-SAGLIK');
  await page.getByTestId('to-clubs').click();
  await page.getByTestId('club-choice').nth(2).click();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('manager')).toHaveText('Saglik');

  // Bütçeye uyan, başka kulübün yerli oyuncusu (zincir senaryosundaki gibi).
  const negative = (text: string | null) => /[−-]\s*\d/.test(text ?? '');
  const search = async (): Promise<void> => {
    await page.getByRole('link', { name: 'Transfer' }).click();
    await page.getByTestId('search-filter').click();
    await page.getByTestId('filter-origin').getByRole('radio', { name: 'Yerli' }).click();
    await page.getByTestId('only-affordable').check();
    await page.getByRole('button', { name: 'Uygula' }).click();
    // Arama Worker'da yürür: satırlar sayılmadan önce sonuç sayısı beklenir.
    await expect(page.getByTestId('search-count')).toBeVisible({ timeout: 30_000 });
  };
  let playerUrl = '';
  // Listenin başı serbest oyunculardan oluşabilir (masa yok): satır metninden atlanır, en çok 15 masa denenir.
  let tried = 0;
  for (let i = 0; i < 60 && tried < 15 && playerUrl === ''; i++) {
    await search();
    const rows = page.getByTestId('player-row');
    if (i >= (await rows.count())) break;
    if (((await rows.nth(i).textContent()) ?? '').includes('Serbest oyuncu')) continue;
    tried++;
    await rows.nth(i).click();
    await expect(page).toHaveURL(/\/game\/player\/\d+/);
    await expect(page.locator('h1').first()).not.toHaveText('');
    if ((await page.locator('h1').first().locator('xpath=following-sibling::p').textContent())?.trim() === 'Serbest oyuncu') continue;
    const url = page.url();
    await page.getByTestId('tab-deal').click();
    // Satılık olmayan ya da kirada olan oyuncuda düğme kapalıdır ve nedeni yazar: sıradaki oyuncuya bakılır.
    if (await page.getByTestId('make-offer').isDisabled()) {
      await expect(page.getByTestId('player-action-reason')).not.toBeEmpty();
      continue;
    }
    await page.getByTestId('make-offer').click();
    const desk = page.getByTestId('desk');
    await expect(desk.getByTestId('desk-budget-left')).toBeVisible();
    const fits = !negative(await desk.getByTestId('desk-budget-left').textContent()) && !negative(await desk.getByTestId('desk-wage-left').textContent());
    await page.getByRole('button', { name: 'Kapat' }).click();
    if (fits) playerUrl = url;
  }
  expect(playerUrl, 'bütçeye uyan oyuncu').not.toBe('');

  const offer = async (raise: number): Promise<void> => {
    await page.goto(playerUrl);
    await page.getByTestId('tab-deal').click();
    await page.getByTestId('make-offer').click();
    const desk = page.getByTestId('desk');
    await expect(desk.getByTestId('desk-budget-left')).toBeVisible();
    // Masa Worker'da hesaplanır: kalan bütçe ancak takvimdeki peşinat formdakine eşitlenince okunur (v4-zincir.spec.ts ile aynı).
    const settled = async (): Promise<void> => {
      const fee = ((await page.getByTestId('offer-fee').textContent()) ?? '').trim();
      await expect(desk.getByTestId('desk-calendar-row').first()).toContainText(fee);
    };
    for (let i = 0; i < raise; i++) await page.getByTestId('offer-fee-plus').click();
    await settled();
    for (let i = 0; i < raise + 3 && negative(await desk.getByTestId('desk-budget-left').textContent()); i++) {
      await page.getByTestId('offer-fee-minus').click();
      await settled();
    }
    await page.getByTestId('offer-submit').click();
    await expect(page).toHaveURL(/tab=offers/);
    await offerListed(page);
  };
  await offer(2);

  const card = page.getByTestId('outgoing-offer').first();
  let agreed = false;
  for (let i = 0; i < 12 && !agreed; i++) {
    await page.getByRole('link', { name: 'Transfer' }).click();
    await page.getByTestId('tab-offers').click();
    await expect(card).toBeVisible();
    if ((await card.getByTestId('offer-contract').count()) > 0) {
      agreed = true;
      break;
    }
    if ((await card.getByTestId('counter-accept').count()) > 0) {
      await acceptCounterOffer(card);
      continue;
    }
    if ((await card.getByTestId('offer-withdraw').count()) === 0) await offer(4 + 2 * i);
    else if (!(await nextDay(page))) break;
  }
  expect(agreed, 'kulüp teklifi kabul etti').toBe(true);

  // Sözleşme görüşmesi: şartlar uzlaşana kadar oyuncunun istediği uygulanır.
  await card.getByTestId('offer-contract').click();
  let medical = false;
  for (let i = 0; i < 4; i++) {
    await page.getByTestId('contract-submit').click();
    const done = page.getByTestId('transfer-notice');
    const refused = page.getByTestId('contract-refused');
    await expect(done.or(refused).first()).toBeVisible();
    if (await done.isVisible()) break;
    if ((await page.getByTestId('contract-close').count()) > 0) {
      // Şartlar uzlaştı, muayenede bulgu çıktı.
      medical = true;
      await noOverflow(page, 'sözleşme · sağlık raporu');
      await page.getByTestId('contract-close').click();
      break;
    }
    await page.getByTestId('contract-apply-ask').click();
  }

  if (!medical) {
    test.info().annotations.push({ type: 'sağlık', description: 'muayene temiz çıktı; rapor adımı görünmedi, imza hemen oldu' });
    await expect(page.getByTestId('transfer-notice')).toContainText('imzayı attı');
    return;
  }
  test.info().annotations.push({ type: 'sağlık', description: 'muayenede bulgu çıktı; rapor kartta, vazgeçildi' });
  const report = card.getByTestId('offer-medical-report');
  await expect(report).toBeVisible();
  await expect(report).toContainText('Sağlık raporu');
  await expect(report).toContainText('para el değiştirmez');
  // Raporda sözleşme düğmesi yok; karar düğmeleri dokunma hedefi en az 44 px.
  await expect(card.getByTestId('offer-contract')).toHaveCount(0);
  for (const id of ['medical-sign', 'medical-withdraw']) {
    const box = await card.getByTestId(id).boundingBox();
    expect(box?.height ?? 0, id).toBeGreaterThanOrEqual(44);
  }
  await noOverflow(page, 'teklifler · sağlık raporu');
  await card.getByTestId('medical-withdraw').click();
  await expect(page.getByTestId('transfer-notice')).toContainText('vazgeçtin');
  await expect(card.getByTestId('offer-medical-report')).toHaveCount(0);
  await expect(card.getByTestId('offer-withdraw')).toHaveCount(0);
});
