import { expect, type Page } from '@playwright/test';

/** Alt şeritteki tek düğme: ekrana göre "Devam et", "Maçı başlat", "Yeni sezona geç"… */
const mainButton = (page: Page) => page.locator('[data-testid="today"]').locator('xpath=../..').getByRole('button');

/**
 * "Devam et"ten sonra: yeni teklif geldiyse karar sayfası kendiliğinden açılır ve ekranı örter. Teklif burada yanıtlanmaz, sayfa
 * kapatılır (karar gelen kutusunda ve Transferler ekranında bekler). Düğme etkinleştiğinde sayfa açılacaksa açılmıştır.
 */
export async function closeDecision(page: Page): Promise<void> {
  await expect(mainButton(page)).toBeEnabled({ timeout: 30_000 });
  const sheet = page.getByTestId('decision-sheet');
  if ((await sheet.count()) === 0) return;
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
}
