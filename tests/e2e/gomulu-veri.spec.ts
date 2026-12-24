/**
 * Oyunla gelen gerçek isimler ve güncel kadro (360×740): hiçbir dosya yüklenmeden yeni kariyer gerçek adlarla ve 2026/27 kadrosuyla açılır,
 * ayar yenilemeden sonra korunur, çevrimdışı da çalışır. Beklenen adlar gömülü dosyadan okunur (teste ad yazılmaz).
 */
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const oku = (ad: string) => JSON.parse(readFileSync(new URL(`../../src/worker/veri/${ad}.json`, import.meta.url), 'utf8')) as { kulupler?: Record<string, { ad: string }>; oyuncular: Record<string, { ad?: string; soyad?: string }> };
const isimler = oku('isimler');
const kulupAdlari = new Set(Object.values(isimler.kulupler!).map((c) => c.ad));
const soyadlar = new Set(Object.values(isimler.oyuncular).map((p) => p.soyad ?? p.ad ?? ''));

const secili = (page: Page) => page.getByTestId('start-variant').locator('[aria-checked="true"]');
/** Satırdaki kısa ad ("A. Soyad" ya da tek sözcük) pakette var mı? */
const gercekMi = (kisa: string) => soyadlar.has(kisa) || soyadlar.has(kisa.replace(/^\S+\.\s+/, ''));

async function kulupler(page: Page): Promise<string[]> {
  await page.goto('./');
  await page.getByTestId('menu-new').click();
  await page.getByTestId('manager-name').fill('Gömülü');
  await page.getByTestId('seed').fill('GOMULU');
  await page.getByTestId('to-clubs').click();
  await expect(page.getByTestId('start-variant')).toBeVisible({ timeout: 30_000 });
  return (await page.getByTestId('club-choice').allInnerTexts()).map((s) => s.split('\n')[0]!.trim());
}

async function kadro(page: Page): Promise<string[]> {
  await page.evaluate(() => { window.location.hash = '#/game/squad'; });
  await expect(page.getByTestId('player-row').first()).toBeVisible({ timeout: 30_000 });
  // Ad kendi hücresinden okunur: satırın ilk hücresinde mevki ve "Oynayabilir: …" satırları da vardır (satır sırası oyuncuya göre değişir).
  return (await page.getByTestId('player-row-name').allInnerTexts()).map((s) => s.replace(/\s+/g, ' ').trim());
}

test('oyunla gelen isimler ve güncel kadro: dosya yüklemeden gerçek adlar, varsayılan güncel kadro, çevrimdışı açılış', async ({ page, context }) => {
  test.setTimeout(180_000);
  const adlar = await kulupler(page);
  expect(adlar.filter((a) => kulupAdlari.has(a)).length / adlar.length).toBeGreaterThan(0.95);
  await expect(secili(page)).toHaveText('2026/27 güncel kadro');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);

  const basla = async (): Promise<string[]> => {
    await page.getByTestId('club-choice').nth(1).click();
    await page.getByTestId('world-open').click();
    await page.getByTestId('world-off').click();
    await page.getByTestId('world-done').click();
    await page.getByTestId('start-game').click();
    await expect(page.getByTestId('manager')).toHaveText('Gömülü', { timeout: 60_000 });
    return kadro(page);
  };
  const guncel = await basla();
  await expect(page.getByTestId('club-name')).toHaveText(adlar[1]!);
  expect(guncel.filter(gercekMi).length / guncel.length).toBeGreaterThan(0.9);

  // 1 Temmuz seçilirse başka bir kadro kurulur (güncel kadro gerçekten uygulanmış).
  await kulupler(page);
  await page.getByTestId('start-variant').getByRole('radio').first().click();
  expect(await basla()).not.toEqual(guncel);

  // Kurgusal kip seçilebilir ve yenilemeden sonra korunur.
  const kip = page.getByTestId('names-mode').getByRole('radio');
  await page.evaluate(() => { window.location.hash = '#/settings'; });
  await expect(page.getByTestId('names-builtin')).toBeVisible();
  await kip.nth(0).click();
  await expect(kip.nth(0)).toBeChecked();
  await page.reload();
  await expect(page.getByTestId('names-builtin')).toBeVisible({ timeout: 30_000 });
  await expect(kip.nth(0)).toBeChecked();
  await kip.nth(1).click();
  await expect(kip.nth(1)).toBeChecked();

  // Veri parçaları önbellekte: ağ kesikken yeni kariyer yine gerçek adlarla ve güncel kadroyla açılır.
  await page.waitForFunction(async () => {
    const urls: string[] = [];
    for (const key of await caches.keys()) urls.push(...(await (await caches.open(key)).keys()).map((r) => r.url));
    return ['isimler-', 'guncel-kadro-'].every((ad) => urls.some((u) => u.includes(ad)));
  }, undefined, { timeout: 30_000 });
  await context.setOffline(true);
  expect(await kulupler(page)).toEqual(adlar);
  await expect(secili(page)).toHaveText('2026/27 güncel kadro');
});
