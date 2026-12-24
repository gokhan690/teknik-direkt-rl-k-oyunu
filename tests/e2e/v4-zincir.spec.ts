import { expect, test, type Page } from '@playwright/test';
import { acceptCounterOffer, closeDecision, offerListed, openPending } from './karar';

/**
 * V4 kabul zinciri, tek kariyerde ve normal kullanıcı yolundan (360×740):
 * kariyer başlatma (gerçek takvim seçeneği, dünya sayımı) → başka kulübün oyuncusuna gözlemci → teklif (transfer
 * masası) → kulüp kabul edene kadar ilerleme (karşı teklif gelirse kabul) → sözleşme görüşmesi → imza → tescil
 * (dönem açıksa kadroda ve oynayabilir; kapalıysa planlı geçiş ve katılış / oynama tarihi) → ilk maç → basın → kayıt →
 * kayıttan yükleme → imzalanan oyuncu ve basın kaydı yerinde. Her ekranda yatay taşma yok.
 */

const mainButton = (page: Page) => page.locator('[data-testid="today"]').locator('xpath=../..').getByRole('button');

async function noOverflow(page: Page, where: string): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth), where).toBeLessThanOrEqual(360);
}

/**
 * Durum özeti (Kulüp → Oyun). Ekran sorguları önbellekten önce eski sürümü gösterip sonra tazelenir; özet iki okuma
 * arasında değişmeyene kadar beklenir (yoksa oyunun başında önbelleğe giren özet okunabilir).
 */
async function stateHash(page: Page): Promise<string> {
  const read = async () => ((await page.getByTestId('state-hash').textContent()) ?? '').trim();
  let last = '';
  let same = 0;
  await expect
    .poll(
      async () => {
        const now = await read();
        same = /^[0-9a-f]{32}$/.test(now) && now === last ? same + 1 : 0;
        last = now;
        return same >= 2;
      },
      { intervals: [500], timeout: 30_000 },
    )
    .toBe(true);
  return last;
}

/** "Devam et": tarih değişene kadar bekler (maç günü ya da bekleyen ekran varsa false döner). */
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

test('V4 zinciri: kariyer → gözlem → teklif → sözleşme → tescil → ilk maç → basın → kayıt → yükleme', async ({ page }) => {
  test.setTimeout(300_000);

  // 1. Kariyer başlatma: yalnız kendi ülkesi; gerçek takvim seçeneği görünür ve kullanılabilir (açılıp kapatılır,
  //    varsayılan kapalı kalır: başlangıçtan sonraki gerçek geçişler kariyere dayatılmaz).
  await page.goto('./');
  await page.getByTestId('menu-new').click();
  await page.getByTestId('manager-name').fill('Zincir');
  await page.getByTestId('seed').fill('V4-ZINCIR');
  await page.getByTestId('to-clubs').click();
  await page.getByTestId('club-choice').nth(4).click();
  const clubName = ((await page.getByTestId('club-choice-name').nth(4).textContent()) ?? '').trim();
  await page.getByTestId('world-open').click();
  const real = page.getByTestId('world-real-calendar');
  await expect(real).toBeVisible();
  await expect(real).not.toBeChecked();
  await real.check();
  await expect(real).toBeChecked();
  await real.uncheck();
  await expect(real).not.toBeChecked();
  await page.getByTestId('world-off').click();
  await noOverflow(page, 'yeni oyun · dünya');
  await page.getByTestId('world-done').click();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('manager')).toHaveText('Zincir');
  await expect(page.getByTestId('club-name')).toHaveText(clubName);
  await noOverflow(page, 'ana sayfa');

  // Dünya sayımı (V4 A2): paketteki adlı oyuncuların kaçı dünyada, kulüpteki adlı / üretilen dağılımı.
  await page.getByRole('link', { name: 'Kulüp' }).click();
  await page.getByTestId('tab-game').click();
  await expect(page.getByTestId('data-census')).toBeVisible();
  await expect(page.getByTestId('census-pack')).toHaveText(/^\d+$/);
  await expect(page.getByTestId('census-in-world')).toHaveText(/^\d+$/);
  await noOverflow(page, 'kulüp · veri sayımı');

  // 2. Gözlem: başka kulübün yerli oyuncusu (yabancı kontenjanına takılmasın), gözlemci gönderilir.
  //    "Bütçeye uyanlar" süzgeci piyasa değerine ve tahmini maaşa bakar; V4 masasındaki paket (istenen bonservis)
  //    ve beklenen ücret bunu aşabilir. Kullanıcının yapacağı gibi: listeden sırayla oyuncu açılır, teklif masası
  //    bütçe ve maaş için eksi göstermeyen ilk oyuncu seçilir.
  const search = async (): Promise<void> => {
    await page.getByRole('link', { name: 'Transfer' }).click();
    await page.getByTestId('search-filter').click();
    await page.getByTestId('filter-origin').getByRole('radio', { name: 'Yerli' }).click();
    await page.getByTestId('only-affordable').check();
    await page.getByRole('button', { name: 'Uygula' }).click();
    // Arama Worker'da yürür: satırlar sayılmadan önce sonuç sayısı beklenir.
    await expect(page.getByTestId('search-count')).toBeVisible({ timeout: 30_000 });
  };
  const negative = (text: string | null) => /[−-]\s*\d/.test(text ?? '');
  let playerUrl = '';
  for (let i = 0; i < 15 && playerUrl === ''; i++) {
    await search();
    const rows = page.getByTestId('player-row');
    if (i >= (await rows.count())) break;
    await rows.nth(i).click();
    await expect(page).toHaveURL(/\/game\/player\/\d+/);
    // Serbest oyuncuya masa yok (bonservis yok): başka kulübün oyuncusu aranır.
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
  await page.goto(playerUrl);
  await page.getByTestId('tab-attrs').click();
  await expect(page.getByTestId('scout-player')).toBeVisible();
  await expect(page.locator('h1').first()).not.toHaveText('');
  const playerName = ((await page.locator('h1').first().textContent()) ?? '').trim();
  const lastName = playerName.split(' ').pop()!;
  expect(playerName).not.toBe('');
  await page.getByTestId('scout-player').click();
  await expect(page.getByTestId('scout-running')).toBeVisible();
  await noOverflow(page, 'oyuncu · gözlem');

  // 3. Teklif: transfer masası görünür (değer, talep, ödeme takvimi, kalan bütçe); peşinat masadaki talebin üstüne
  //    çıkarılır (kullanıcının yapacağı gibi birkaç adım).
  //    Masa paket bütçeyi aşarsa motor teklifi reddeder: o zaman peşinat adım adım geri alınır.
  const offer = async (raise: number): Promise<void> => {
    await page.goto(playerUrl);
    await page.getByTestId('tab-deal').click();
    await page.getByTestId('make-offer').click();
    const desk = page.getByTestId('desk');
    await expect(desk).toBeVisible();
    await expect(desk.getByTestId('desk-value')).toBeVisible();
    await expect(desk.getByTestId('desk-ask')).toBeVisible();
    await expect(desk.getByTestId('desk-calendar-row').first()).toBeVisible();
    await expect(desk.getByTestId('desk-budget-left')).toBeVisible();
    // Masa Worker'da hesaplanır: kalan bütçe ancak takvimdeki peşinat formdakine eşitlenince okunur.
    const settled = async (): Promise<void> => {
      const fee = ((await page.getByTestId('offer-fee').textContent()) ?? '').trim();
      await expect(desk.getByTestId('desk-calendar-row').first()).toContainText(fee);
    };
    for (let i = 0; i < raise; i++) await page.getByTestId('offer-fee-plus').click();
    await settled();
    // Paket bütçeyi aşarsa (kalan bütçe eksi) peşinat geri alınır. Adımlar yuvarlak tutara oturur (6,7 → 7,0 → 7,2; geri 7,0 → 6,8 → 6,6):
    // dönüş birkaç adım uzun sürebilir.
    for (let i = 0; i < raise + 3 && negative(await desk.getByTestId('desk-budget-left').textContent()); i++) {
      await page.getByTestId('offer-fee-minus').click();
      await settled();
    }
    await noOverflow(page, 'teklif · transfer masası');
    await page.getByTestId('offer-submit').click();
    await expect(page).toHaveURL(/tab=offers/);
    await offerListed(page);
  };
  await offer(2);

  // 4. Kulüp yanıt verene kadar gün gün ilerle; karşı teklif gelirse kabul et, reddederse daha yüksek teklif yap.
  const card = page.getByTestId('outgoing-offer').first();
  let agreed = false;
  for (let i = 0; i < 12 && !agreed; i++) {
    await page.getByRole('link', { name: 'Transfer' }).click();
    // Önceki turun kartı ekrandan kalkmadan okunursa düğmeleri sayılırken kaybolur ve bekleyen teklif "ret" sanılırdı.
    await expect(card).toHaveCount(0);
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
    // Ret (kart sönük, düğmesi yok): daha yüksek yeni teklif.
    if ((await card.getByTestId('offer-withdraw').count()) === 0) await offer(4 + 2 * i);
    else if (!(await nextDay(page))) break;
  }
  expect(agreed, 'kulüp teklifi kabul etti').toBe(true);
  await expect(card.getByTestId('offer-ask')).toBeVisible();
  await noOverflow(page, 'teklifler');

  // 5. Sözleşme görüşmesi: reddedilirse oyuncunun istediği şartlar uygulanır ve yeniden önerilir.
  await card.getByTestId('offer-contract').click();
  for (let i = 0; i < 4; i++) {
    await page.getByTestId('contract-submit').click();
    const done = page.getByTestId('transfer-notice');
    const refused = page.getByTestId('contract-refused');
    await expect(done.or(refused).first()).toBeVisible();
    if (await done.isVisible()) break;
    // V4.1 (D10.2): şartlar uzlaştı ama sağlık kontrolünde bulgu çıktı: form kapanır, karar teklif kartında verilir.
    if ((await page.getByTestId('contract-close').count()) > 0) {
      await page.getByTestId('contract-close').click();
      await expect(card.getByTestId('offer-medical-report')).toBeVisible();
      await card.getByTestId('medical-sign').click();
      break;
    }
    await page.getByTestId('contract-apply-ask').click();
  }
  await expect(page.getByTestId('transfer-notice')).toContainText('imzayı attı');
  await noOverflow(page, 'sözleşme');

  // 6. Tescil: dönem kapalıysa planlı geçiş (katılış ve oynama günü görünür); açıksa oyuncu kadroda ve oynayabilir.
  const planned = page.getByTestId('planned-move');
  const isPlanned = (await planned.count()) > 0;
  test.info().annotations.push({ type: 'tescil', description: `${playerName}: ${isPlanned ? 'planlı geçiş' : 'kadroda, oynayabilir'}` });
  if (isPlanned) {
    await expect(planned.filter({ hasText: playerName })).toHaveCount(1);
    await expect(planned.first().getByTestId('planned-join')).toHaveText(/\d{4}/);
    await expect(planned.first().getByTestId('planned-eligible')).toBeVisible();
  } else {
    // Dönem açık: oyuncu bugün kulübümüzde (oyuncu ekranının alt başlığı kulübümüz) ve kadro listesinde.
    await page.goto(playerUrl);
    await expect(page.locator('h1').first()).toHaveText(playerName);
    await expect(page.locator('h1').first().locator('xpath=following-sibling::p')).toHaveText(clubName);
    await page.getByRole('link', { name: 'Kadro' }).click();
    await expect(page.getByTestId('player-row').filter({ hasText: lastName }).first()).toBeVisible();
    // Oynama hakkı: taktik ekranında "hakkı başlamadı" (tescil bekliyor) işareti yok.
    await page.getByTestId('tab-tactic').click();
    await expect(page.getByTestId('tactics')).toBeVisible();
    await expect(page.getByText('Hakkı başlamadı')).toHaveCount(0);
  }
  await noOverflow(page, 'tescil');

  // 7. İlk maç: maç gününe kadar ilerle; maç önü basın toplantısı (soru var) → yanıt → maç hızlı sonuçla.
  await page.getByRole('link', { name: 'Ana Sayfa' }).click();
  for (let i = 0; i < 60; i++) {
    if ((await mainButton(page).getAttribute('data-testid')) === 'match-start') {
      // Hazırlık maçlarında basın toplantısı yoktur: hızlı sonuçla geçilir, ilk resmî maçta durulur.
      await expect(page.getByTestId('pre-match')).toBeVisible();
      if ((await page.getByTestId('friendly-note').count()) === 0) break;
      await page.getByTestId('quick-result').click();
      await expect(page.getByTestId('report')).toBeVisible({ timeout: 60_000 });
      continue;
    }
    if (!(await nextDay(page))) {
      await openPending(page);
    }
  }
  await expect(mainButton(page)).toHaveAttribute('data-testid', 'match-start');
  await page.getByRole('link', { name: 'Ana Sayfa' }).click();
  await page.getByTestId('press-open').click();
  await expect(page.getByTestId('press')).toBeVisible();
  const questions = page.getByTestId('press-question');
  expect(await questions.count()).toBeGreaterThan(0);
  await expect(questions.first().getByTestId('press-journalist')).toBeVisible();
  await noOverflow(page, 'basın');
  await page.getByTestId('press-answer').click();
  await expect(page.getByTestId('press-outcome')).toBeVisible();
  await page.getByTestId('press-close').click();
  // Ana sayfadaki "Maça git" maç önü ekranına götürür; maç hızlı sonuçla oynanır.
  await mainButton(page).click();
  await expect(mainButton(page)).toHaveAttribute('data-testid', 'match-start');
  await page.getByTestId('quick-result').click();
  await expect(page.getByTestId('report')).toBeVisible({ timeout: 60_000 });
  await noOverflow(page, 'maç raporu');

  // Basın hafızası (kadro → dinamikler): gazeteciler (uzmanlık, güven, iddia isabeti) ve yanıt kaydı. Olaya bağlı
  // olmayan genel soru "son yanıtlar"a yazılmaz; bu yüzden kayıt satırı sayısı sıfır olabilir, ama bölümün tamamı
  // yüklemeden sonra aynı olmalıdır.
  await page.getByRole('link', { name: 'Kadro' }).click();
  await page.getByTestId('tab-dynamics').click();
  await expect(page.getByTestId('press-memory')).toBeVisible();
  const journalists = await page.getByTestId('press-journalist-row').count();
  expect(journalists).toBeGreaterThan(0);
  const memoryRows = await page.getByTestId('press-memory-row').count();
  const pressText = ((await page.getByTestId('press-memory').textContent()) ?? '').trim();
  await noOverflow(page, 'basın hafızası');

  // 8. Kayıt → sayfa yenilenir (Worker'daki durum gider) → kayıtlardan yükle.
  const today = ((await page.getByTestId('today').textContent()) ?? '').trim();
  await page.getByRole('link', { name: 'Kulüp' }).click();
  await page.getByTestId('tab-game').click();
  const hash = await stateHash(page);
  await page.getByTestId('save-new').click();
  await expect(page.getByTestId('notice')).toContainText('kaydedildi');
  await page.reload();
  await page.getByTestId('menu-saves').click();
  // Aynı gün maçtan önce alınan otomatik kayıt da listede: elle alınan kayıt seçilir.
  await page.getByTestId('slot').filter({ hasText: `Zincir · ${today}` }).filter({ hasNotText: 'Otomatik kayıt' }).first().click();
  await noOverflow(page, 'kayıtlar');
  await page.getByTestId('slot-load').click();
  await expect(page.getByTestId('today')).toHaveText(today);

  // 9. Yüklenen kariyerde: aynı durum özeti; imzalanan (ya da planlanan) oyuncu ve basın kaydı yerinde.
  await page.getByRole('link', { name: 'Kulüp' }).click();
  await page.getByTestId('tab-game').click();
  expect(await stateHash(page)).toBe(hash);
  if (isPlanned) {
    await page.getByRole('link', { name: 'Transfer' }).click();
    await page.getByTestId('tab-offers').click();
    await expect(page.getByTestId('planned-move').filter({ hasText: playerName })).toHaveCount(1);
  } else {
    await page.getByRole('link', { name: 'Kadro' }).click();
    await expect(page.getByTestId('player-row').filter({ hasText: lastName }).first()).toBeVisible();
  }
  await page.getByRole('link', { name: 'Kadro' }).click();
  await page.getByTestId('tab-dynamics').click();
  await expect(page.getByTestId('press-journalist-row')).toHaveCount(journalists);
  await expect(page.getByTestId('press-memory-row')).toHaveCount(memoryRows);
  await expect(page.getByTestId('press-memory')).toHaveText(pressText);
  await noOverflow(page, 'yüklenen kariyer');
});
