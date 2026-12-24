import { expect, type Locator, type Page } from '@playwright/test';

/** Alt şeritteki tek düğme: ekrana göre "Devam et", "Maçı başlat", "Yeni sezona geç"… */
const mainButton = (page: Page) => page.locator('[data-testid="today"]').locator('xpath=../..').getByRole('button');

/**
 * Maç ya da sezon ekranı açılırken alt şeritteki düğme önce eski halinde ("Maça git") durur, ekranın verisi gelince o ekranın
 * düğmesine ("Maçı başlat") dönüşür. Arada okunursa eski düğme görülür, tıklama ise yenisine düşer ve maç yanlışlıkla
 * başlar. Bu yüzden adım atan yardımcılar ekranın kendi düğmesi gelene kadar burada bekler.
 */
async function settled(page: Page): Promise<void> {
  if (!/\/game\/(match|season)/.test(page.url())) return;
  await expect(mainButton(page)).not.toHaveAttribute('data-testid', 'continue', { timeout: 30_000 });
}

/** Bekleyen maçın ya da sezon özetinin ekranını alt şeritteki düğmeyle açar ("Maça git"). */
export async function openPending(page: Page): Promise<void> {
  // Uygulama maç ekranına kendi de geçer ve düğme arada "Maçı başlat"a dönüşebilir: yalnız eski düğmeye ("Maça git") basılır.
  await page.getByTestId('continue').click({ timeout: 5_000 }).catch(() => undefined);
  await expect(page).toHaveURL(/\/game\/(match|season)/);
  await settled(page);
}

/**
 * "Devam et"ten sonra: yeni teklif geldiyse karar sayfası kendiliğinden açılır ve ekranı örter. Teklif burada yanıtlanmaz, sayfa
 * kapatılır (karar gelen kutusunda ve Transferler ekranında bekler). Düğme etkinleştiğinde sayfa açılacaksa açılmıştır.
 */
export async function closeDecision(page: Page): Promise<void> {
  await expect(mainButton(page)).toBeEnabled({ timeout: 30_000 });
  const sheet = page.getByTestId('decision-sheet');
  if ((await sheet.count()) === 0) return settled(page);
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
}

/**
 * Teklif gönderildikten sonra: liste bir an önceki halini (yanıtlanmış eski teklif) gösterir. Yeni teklifin kartı gelmeden
 * okunursa "açık teklif yok" sanılıp ikinci kez teklif verilmeye çalışılırdı; oyuncu ekranında o düğme artık yoktur.
 */
export async function offerListed(page: Page): Promise<void> {
  await expect(page.getByTestId('outgoing-offer').first().getByTestId('offer-withdraw')).toBeVisible();
}

/** Karşı teklifi kabul eder ve kartın yeni durumunu bekler (beklenmezse aynı düğmeye ikinci kez basılır). */
export async function acceptCounterOffer(card: Locator): Promise<void> {
  await card.getByTestId('counter-accept').click();
  await expect(card.getByTestId('counter-accept')).toHaveCount(0);
}

/**
 * Bir ekrana dönülünce ya da oyun ilerleyince ekran, yenisi gelene kadar önceki günün verisini gösterir (`aria-busy`). Ekranda
 * sayılan bir şeye bakarak karar veren döngü önce bunu bekler; beklemezse eski işareti görüp durur, işaret bir an sonra silinir.
 */
export async function upToDate(view: Locator): Promise<void> {
  await expect(view).toHaveAttribute('aria-busy', 'false', { timeout: 30_000 });
}
