import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

const SHOTS = process.env.E2E_SCREENSHOT_DIR;

async function shot(page: Page, name: string): Promise<void> {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

async function startGame(page: Page, name: string, seed: string): Promise<void> {
  await page.goto('./');
  await page.getByTestId('menu-new').click();
  await page.getByTestId('manager-name').fill(name);
  await page.getByTestId('seed').fill(seed);
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('manager')).toHaveText(name);
}

/** "Devam et"e basar ve tarih değişene kadar bekler. */
async function advance(page: Page): Promise<void> {
  const before = await page.getByTestId('today').textContent();
  await page.getByTestId('continue').click();
  await expect(page.getByTestId('today')).not.toHaveText(before ?? '');
  await expect(page.getByTestId('continue')).toBeEnabled();
}

async function stateHash(page: Page): Promise<string> {
  await page.getByRole('link', { name: 'Kulüp' }).click();
  const hash = page.getByTestId('state-hash');
  await expect(hash).toHaveText(/^[0-9a-f]{32}$/);
  return (await hash.textContent()) ?? '';
}

async function expectNoHorizontalScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBe(0);
}

test('yeni oyun → ilerle → kaydet → yenile → yükle: durum birebir geri gelir', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Teknik Direktör' })).toBeVisible();
  await shot(page, '01-ana-menu');

  await page.getByTestId('menu-new').click();
  await page.getByTestId('manager-name').fill('Deniz');
  await page.getByTestId('seed').fill('E2E-TOHUM');
  await shot(page, '02-yeni-oyun');
  await page.getByTestId('start-game').click();

  await expect(page.getByTestId('today')).toHaveText('1 Temmuz 2026');
  await expect(page.getByTestId('today-detail')).toHaveText('Çarşamba · 1. gün');
  await expect(page.getByTestId('inbox-item')).toHaveCount(1);

  // Türkçe hâl eki: motor yalnızca adı gönderir, eki çeviri katmanı getirir.
  const tabsBefore = await page.getByRole('navigation').boundingBox();
  await page.getByTestId('inbox-item').first().click();
  await expect(page.getByTestId('inbox-body')).toContainText("Deniz'e güveniyor");
  // Alt sayfa arkadaki ekranı kaydırmaz: sekme çubuğu yerinden oynamaz.
  await page.waitForTimeout(300);
  expect(await page.getByRole('navigation').boundingBox()).toEqual(tabsBefore);
  await shot(page, '03-gelen-kutusu-detay');
  await page.getByRole('button', { name: 'Kapat' }).click();

  // İlk durma noktası: 6 Temmuz Pazartesi (haftalık özet). İkincisi bir hafta sonra.
  await advance(page);
  await expect(page.getByTestId('today')).toHaveText('6 Temmuz 2026');
  await advance(page);
  await expect(page.getByTestId('today')).toHaveText('13 Temmuz 2026');
  await expect(page.getByTestId('inbox-item')).toHaveCount(3);
  await expect(page.getByTestId('unread')).toHaveText('2 okunmamış');
  await shot(page, '04-ana-sayfa');

  const hash = await stateHash(page);
  await shot(page, '05-kulup');
  await page.getByTestId('save-new').click();
  await expect(page.getByTestId('notice')).toContainText('kaydedildi');

  // Sayfa yenilenince Worker'daki durum gider; oyun yalnızca kayıttan geri gelebilir.
  await page.reload();
  await expect(page.getByTestId('menu-continue')).toBeVisible();
  await page.getByTestId('menu-saves').click();
  await expect(page.getByTestId('slot')).toHaveCount(2); // elle kayıt + otomatik kayıt
  await shot(page, '06-kayitlar');
  await page.getByTestId('slot').filter({ hasText: 'Deniz · 13 Temmuz 2026' }).first().click();
  await page.waitForTimeout(300);
  await shot(page, '07-kayit-alt-sayfa');
  await page.getByTestId('slot-load').click();

  await expect(page.getByTestId('today')).toHaveText('13 Temmuz 2026');
  expect(await stateHash(page)).toBe(hash);
});

test('aynı tohum + aynı kararlar ayrı bir cihazda aynı durum özetini verir', async ({ browser }) => {
  const hashes: string[] = [];
  for (let device = 0; device < 2; device++) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await startGame(page, 'Ada', 'AYNI-TOHUM');
    await advance(page);
    await advance(page);
    await advance(page);
    hashes.push(await stateHash(page));
    await context.close();
  }
  expect(hashes[0]).toBe(hashes[1]);

  const context = await browser.newContext();
  const page = await context.newPage();
  await startGame(page, 'Ada', 'BASKA-TOHUM');
  await advance(page);
  await advance(page);
  await advance(page);
  expect(await stateHash(page)).not.toBe(hashes[0]);
  await context.close();
});

test('dışa aktar → sil → içe aktar: kayıt dosyadan geri gelir', async ({ page }) => {
  await startGame(page, 'Işıl Öz', 'AKTARIM');
  await advance(page);
  const hash = await stateHash(page);
  await page.getByTestId('save-new').click();
  await expect(page.getByTestId('notice')).toBeVisible();
  await page.getByTestId('manage-saves').click();

  const slot = page.getByTestId('slot').filter({ hasText: 'Işıl Öz' }).first();
  await slot.click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByTestId('slot-export').click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('teknik-direktor-isil-oz-2026-07-06.tdsave');
  const bytes = await readFile(await download.path());
  expect(bytes[0]).toBe(0x1f); // gzip
  expect(bytes.length).toBeLessThan(20 * 1024 * 1024);

  // Bütün yuvaları sil.
  while ((await page.getByTestId('slot').count()) > 0) {
    const count = await page.getByTestId('slot').count();
    await page.getByTestId('slot').first().click();
    await page.getByTestId('slot-delete').click();
    await page.getByTestId('slot-delete-confirm').click();
    await expect(page.getByTestId('slot')).toHaveCount(count - 1);
  }
  await expect(page.getByText('Henüz kayıt yok.')).toBeVisible();

  await page.getByTestId('import-input').setInputFiles({ name: 'kayit.tdsave', mimeType: 'application/gzip', buffer: bytes });
  await expect(page.getByTestId('notice')).toContainText('içe aktarıldı');
  await expect(page.getByTestId('slot')).toHaveCount(1);

  // Bozuk dosya anlaşılır hata verir, yuva oluşturmaz.
  await page.getByTestId('import-input').setInputFiles({ name: 'bozuk.tdsave', mimeType: 'application/gzip', buffer: Buffer.from('bu bir kayıt değil') });
  await expect(page.getByRole('alert')).toContainText('Teknik Direktör kaydı değil');
  await page.getByRole('alert').getByRole('button', { name: 'Kapat' }).click();
  await expect(page.getByTestId('slot')).toHaveCount(1);

  await page.getByTestId('slot').first().click();
  await page.getByTestId('slot-load').click();
  expect(await stateHash(page)).toBe(hash);
});

test('telefon arayüzü kuralları: yatay kaydırma yok, Devam et sabit, dokunma hedefleri ≥ 44 px', async ({ page }) => {
  await startGame(page, 'Çok Uzun Menajer Adı Yaz', 'KURALLAR');
  await expectNoHorizontalScroll(page);

  const continueBox = await page.getByTestId('continue').boundingBox();
  expect(continueBox).not.toBeNull();
  expect(continueBox!.height).toBeGreaterThanOrEqual(44);

  for (const tab of ['Kadro', 'Müsabaka', 'Transfer', 'Kulüp', 'Ana Sayfa']) {
    await page.getByRole('link', { name: tab }).click();
    await expect(page.getByRole('link', { name: tab })).toHaveAttribute('aria-current', 'page');
    // "Devam et" her sekmede piksel piksel aynı yerde.
    expect(await page.getByTestId('continue').boundingBox()).toEqual(continueBox);
    await expectNoHorizontalScroll(page);
    if (tab === 'Kadro') await shot(page, '08-kadro-yakinda');

    // Görünen bütün düğme ve bağlantılar en az 44 px yüksekliğinde.
    const small = await page.evaluate(() =>
      [...document.querySelectorAll('button, a')]
        .map((el) => ({ rect: el.getBoundingClientRect(), text: (el.textContent ?? '').trim() }))
        .filter(({ rect }) => rect.width > 0 && (rect.height < 44 || rect.width < 44))
        .map(({ rect, text }) => `${text} (${Math.round(rect.width)}×${Math.round(rect.height)})`),
    );
    expect(small).toEqual([]);
  }

  // Devam et'e basmak her sekmede zamanı ilerletir.
  await page.getByRole('link', { name: 'Transfer' }).click();
  await advance(page);
});

test('çevrimdışı açılır ve oynanır (PWA)', async ({ page, context }) => {
  await page.goto('./');
  // Servis çalışanı kurulup sayfayı devralana kadar bekle.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise<void>((resolve) => navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true }));
    }
  });

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Teknik Direktör' })).toBeVisible();

  await page.getByTestId('menu-new').click();
  await page.getByTestId('manager-name').fill('Çevrimdışı');
  await page.getByTestId('start-game').click();
  await advance(page);
  await expect(page.getByTestId('today')).toHaveText('6 Temmuz 2026');
  await context.setOffline(false);
});
