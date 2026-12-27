import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { KITA_KUPALARI } from './gomuluAdlar';
import { closeDecision, openPending } from './karar';

const SHOTS = process.env.E2E_SCREENSHOT_DIR;

async function shot(page: Page, name: string): Promise<void> {
  if (!SHOTS) return;
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

/** Yeni oyun: ad + tohum → kulüp seçimi → oyun. `club` listedeki sıradır (itibara göre dizili). */
/** `world`: 'solo' yalnızca kulübün ülkesi (hızlı testler), 'all' bütün ülkeler (ötekiler hızlı sonuçla). */
async function startGame(page: Page, name: string, seed: string, club = 4, world: 'solo' | 'all' = 'solo'): Promise<void> {
  await page.goto('./');
  await page.getByTestId('menu-new').click();
  await page.getByTestId('manager-name').fill(name);
  await page.getByTestId('seed').fill(seed);
  await page.getByTestId('to-clubs').click();
  await page.getByTestId('club-choice').nth(club).click();
  if (world === 'solo') {
    await page.getByTestId('world-open').click();
    await page.getByTestId('world-off').click();
    await page.getByTestId('world-done').click();
  }
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('manager')).toHaveText(name);
}

/** Alt şeritteki tek düğme: ekrana göre "Devam et", "Maçı başlat", "Yeni sezona geç"… */
const mainButton = (page: Page) => page.locator('[data-testid="today"]').locator('xpath=../..').getByRole('button');

/** "Devam et"e basar ve tarih değişene kadar bekler. */
async function advance(page: Page): Promise<void> {
  const before = await page.getByTestId('today').textContent();
  await page.getByTestId('continue').click();
  await expect(page.getByTestId('today')).not.toHaveText(before ?? '', { timeout: 30_000 });
  await closeDecision(page);
  await expect(mainButton(page)).toBeEnabled();
}

type Stop = 'match' | 'season' | 'day';

/**
 * Oyunu bir adım ilerletir: maç günündeyse maçı hızlı sonuçla oynatır, sezon bittiyse durur,
 * değilse "Devam et"e basar. Dönen değer ne olduğunu söyler.
 */
async function step(page: Page): Promise<Stop> {
  const button = mainButton(page);
  await expect(button).toBeEnabled({ timeout: 30_000 });
  const id = await button.getAttribute('data-testid');
  if (id === 'season-next') return 'season';
  if (id === 'match-start') {
    await page.getByTestId('quick-result').click();
    await expect(page.getByTestId('report')).toBeVisible({ timeout: 30_000 });
    return 'match';
  }
  const label = ((await button.textContent()) ?? '').trim();
  if (label !== 'Devam et') {
    // Bekleyen maç ya da sezon özeti: düğme o ekrana götürür.
    await openPending(page);
    return 'day';
  }
  await advance(page);
  return 'day';
}

/** İlk resmî maça kadar ilerler (hazırlık maçları hızlı sonuçla geçilir) ve maç öncesi ekranında durur. */
async function toFirstMatch(page: Page): Promise<void> {
  for (let i = 0; i < 60; i++) {
    if ((await mainButton(page).getAttribute('data-testid')) === 'match-start') {
      await expect(page.getByTestId('pre-match')).toBeVisible();
      if ((await page.getByTestId('friendly-note').count()) === 0) return;
    } else if (((await mainButton(page).textContent()) ?? '').trim() !== 'Devam et') {
      // Maç günü, uygulama maç ekranına geçiyor: dönüşüm beklenir; yoksa `step` resmî maçı da oynardı (v41-kita.spec.ts ile aynı).
      await expect(mainButton(page)).toHaveAttribute('data-testid', 'match-start');
      continue;
    }
    await step(page);
  }
  throw new Error('maç gününe ulaşılamadı');
}

async function stateHash(page: Page): Promise<string> {
  await page.getByRole('link', { name: 'Kulüp' }).click();
  await page.getByTestId('tab-game').click();
  const hash = page.getByTestId('state-hash');
  await expect(hash).toHaveText(/^[0-9a-f]{32}$/);
  return (await hash.textContent()) ?? '';
}

async function expectNoHorizontalScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBe(0);
}

/** Görünen bütün düğme ve bağlantılar en az 44×44 px olmalı. */
async function expectTouchTargets(page: Page, where: string): Promise<void> {
  // Alt sayfanın açılış animasyonu sürerken ölçülen kutu kayan nokta yuvarlamasıyla 43,9999 px çıkabiliyor (v41-madde ile aynı): önce animasyon biter.
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity).map((a) => a.finished.catch(() => null))));
  const small = await page.evaluate(() =>
    [...document.querySelectorAll('button, a, select, input:not([type="file"])')]
      .map((el) => ({ rect: el.getBoundingClientRect(), text: (el.textContent ?? '').trim().slice(0, 30) || el.getAttribute('aria-label') || el.tagName }))
      .filter(({ rect }) => rect.width > 0 && rect.height > 0 && (rect.height < 44 || rect.width < 44))
      .map(({ rect, text }) => `${text} (${Math.round(rect.width)}×${Math.round(rect.height)})`),
  );
  expect(small, where).toEqual([]);
}

test('yeni oyun → kulüp seç → kaydet → yenile → yükle: durum birebir geri gelir', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Teknik Direktör' })).toBeVisible();
  await shot(page, '01-ana-menu');

  await page.getByTestId('menu-new').click();
  await page.getByTestId('manager-name').fill('Deniz');
  await page.getByTestId('seed').fill('E2E-TOHUM');
  await page.getByTestId('to-clubs').click();
  // Altı ülke seçilebilir; bu test yalnızca kendi ülkesiyle (küçük dünya) oynar.
  await expect(page.getByTestId('nation-choice')).toHaveCount(6);
  await page.getByTestId('world-open').click();
  await page.getByTestId('world-off').click();
  await page.getByTestId('world-done').click();
  // 18 + 18 kulüp, hepsi seçilebilir.
  await expect(page.getByTestId('club-choice')).toHaveCount(36);
  await shot(page, '02-kulup-secimi');
  await page.getByTestId('club-choice').nth(4).click();
  const clubName = (await page.getByTestId('club-choice-name').nth(4).textContent()) ?? '';
  await page.getByTestId('start-game').click();

  await expect(page.getByTestId('club-name')).toHaveText(clubName);
  await expect(page.getByTestId('today')).toHaveText('1 Temmuz 2026');
  await expect(page.getByTestId('today-detail')).toHaveText('Çarşamba · 2026/27');
  await expect(page.getByTestId('next-match')).toBeVisible();
  await shot(page, '03-ana-sayfa');

  // Türkçe hâl eki: motor yalnızca adı gönderir, eki çeviri katmanı getirir.
  const tabsBefore = await page.getByRole('navigation').boundingBox();
  await page.getByTestId('inbox-item').first().click();
  await expect(page.getByTestId('inbox-body')).toContainText("Deniz'e güveniyor");
  // Alt sayfa arkadaki ekranı kaydırmaz: sekme çubuğu yerinden oynamaz.
  await page.waitForTimeout(300);
  expect(await page.getByRole('navigation').boundingBox()).toEqual(tabsBefore);
  await page.getByRole('button', { name: 'Kapat' }).click();

  await advance(page);
  await expect(page.getByTestId('today')).not.toHaveText('1 Temmuz 2026');
  const today = (await page.getByTestId('today').textContent()) ?? '';

  const hash = await stateHash(page);
  await shot(page, '04-kulup-oyun');
  await page.getByTestId('save-new').click();
  await expect(page.getByTestId('notice')).toContainText('kaydedildi');

  // Sayfa yenilenince Worker'daki durum gider; oyun yalnızca kayıttan geri gelebilir.
  await page.reload();
  await expect(page.getByTestId('menu-continue')).toBeVisible();
  await page.getByTestId('menu-saves').click();
  await expect(page.getByTestId('slot')).toHaveCount(2); // elle kayıt + otomatik kayıt
  await page.getByTestId('slot').filter({ hasText: `Deniz · ${today}` }).first().click();
  await shot(page, '05-kayitlar');
  await page.getByTestId('slot-load').click();

  await expect(page.getByTestId('today')).toHaveText(today);
  await expect(page.getByTestId('club-name')).toHaveText(clubName);
  expect(await stateHash(page)).toBe(hash);
});

test('aynı tohum + aynı kararlar ayrı bir cihazda aynı durum özetini verir', async ({ browser }) => {
  // Üç ayrı oyun, her birinde ilk resmî maçtan önce dört hazırlık maçı da oynanır.
  test.setTimeout(180_000);
  const play = async (seed: string): Promise<string> => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await startGame(page, 'Ada', seed);
    await toFirstMatch(page);
    await step(page); // ilk maç, hızlı sonuç
    await step(page);
    const hash = await stateHash(page);
    await context.close();
    return hash;
  };
  const first = await play('AYNI-TOHUM');
  expect(await play('AYNI-TOHUM')).toBe(first);
  expect(await play('BASKA-TOHUM')).not.toBe(first);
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
  expect(download.suggestedFilename()).toMatch(/^teknik-direktor-isil-oz-2026-07-\d\d\.tdsave$/);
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

  const check = async (where: string) => {
    // "Devam et" her ekranda piksel piksel aynı yerde.
    expect(await mainButton(page).boundingBox(), where).toEqual(continueBox);
    await expectNoHorizontalScroll(page);
    await expectTouchTargets(page, where);
  };

  for (const tab of ['Kadro', 'Müsabaka', 'Transfer', 'Kulüp', 'Ana Sayfa']) {
    await page.getByRole('link', { name: tab }).click();
    await expect(page.getByRole('link', { name: tab })).toHaveAttribute('aria-current', 'page');
    await check(tab);
  }

  // Kadro: sütun setleri, filtre alt sayfası, oyuncu detayı, taktik.
  await page.getByRole('link', { name: 'Kadro' }).click();
  await expect(page.getByTestId('player-row')).not.toHaveCount(0);
  await shot(page, '06-kadro');
  for (const set of ['Durum', 'İstatistik', 'Sözleşme']) {
    await page.getByTestId('column-sets').getByRole('radio', { name: set }).click();
    await check(`Kadro · ${set}`);
  }
  await page.getByTestId('open-filter').click();
  await check('Kadro · filtre');
  await shot(page, '07-kadro-filtre');
  await page.getByRole('button', { name: 'Kapat' }).click();
  await page.getByTestId('player-row').first().click();
  await expect(page.getByTestId('player-attrs')).toBeVisible();
  // Genel güç kartı: genel (1–99), gözlem durumu ve rol uyumu ayrı satırlarda.
  await expect(page.getByTestId('player-rating')).toBeVisible();
  await expect(page.getByTestId('player-rating-observe')).toBeVisible();
  await expect(page.getByTestId('player-rating-roles')).toBeVisible();
  await check('Oyuncu · özellikler');
  await shot(page, '08-oyuncu');
  // Karşılaştırma: kadrodan seçilen ikinci oyuncunun özellikleri yan yana gelir.
  const attrCount = await page.getByTestId('player-attrs').locator('section').first().locator('span.tabular-nums').count();
  await page.getByTestId('compare-open').click();
  await page.getByTestId('compare-candidate').first().click();
  await expect(page.getByTestId('compare-bar')).toContainText('ile karşılaştırılıyor');
  await expect(page.getByTestId('player-attrs').locator('section').first().locator('span.tabular-nums')).toHaveCount(attrCount * 2);
  await check('Oyuncu · karşılaştırma');
  await expect(page.getByTestId('compare-summary')).toBeVisible();
  await shot(page, '08b-karsilastirma');
  await page.getByTestId('compare-clear').click();
  await expect(page.getByTestId('compare-open')).toBeVisible();
  await page.getByTestId('tab-stats').click();
  await check('Oyuncu · istatistik');
  await page.getByTestId('tab-deal').click();
  await check('Oyuncu · sözleşme');
  await page.getByTestId('back').click();
  await page.getByTestId('tab-tactic').click();
  await expect(page.getByTestId('tactic-slot')).toHaveCount(11);
  await check('Taktik');
  await shot(page, '09-taktik');

  // Müsabaka: puan durumu, fikstür, istatistik.
  await page.getByRole('link', { name: 'Müsabaka' }).click();
  await expect(page.getByTestId('league-table').locator('li')).toHaveCount(18);
  await shot(page, '10-puan-durumu');
  await page.getByTestId('tab-fixtures').click();
  await check('Fikstür');
  await shot(page, '11-fikstur');
  await page.getByTestId('tab-stats').click();
  await check('İstatistik');

  // Transfer: arama, filtre, teklifler.
  await page.getByRole('link', { name: 'Transfer' }).click();
  await expect(page.getByTestId('search-count')).toBeVisible();
  await shot(page, '12-transfer');
  await page.getByTestId('search-filter').click();
  await check('Transfer · filtre');
  await page.getByRole('button', { name: 'Kapat' }).click();
  for (const tab of ['scout', 'offers', 'lists']) {
    await page.getByTestId(`tab-${tab}`).click();
    await check(`Transfer · ${tab}`);
  }
  await page.getByTestId('lists-part').getByRole('radio', { name: 'Geçmiş' }).click();
  await check('Transfer · geçmiş');

  // Kadro: antrenman ve altyapı (genç oyuncu sayfası dahil).
  await page.getByRole('link', { name: 'Kadro' }).click();
  await page.getByTestId('tab-training').click();
  await check('Antrenman');
  await page.getByTestId('training-player').first().click();
  await check('Antrenman · bireysel odak');
  await page.getByRole('button', { name: 'Kapat' }).click();
  await page.getByTestId('tab-youth').click();
  await check('Altyapı');
  await page.getByTestId('youth-row').first().click();
  await check('Altyapı · oyuncu');
  await page.getByRole('button', { name: 'Kapat' }).click();
  await page.getByTestId('youth-part').getByRole('radio', { name: 'U19 ligi' }).click();
  await check('Altyapı · U19 ligi');

  // Kulüp: genel, mali durum.
  await page.getByRole('link', { name: 'Kulüp' }).click();
  await check('Kulüp · genel');
  // Yönetim: beklenti, güven, iş ilanları.
  await page.getByTestId('tab-career').click();
  await expect(page.getByTestId('career')).toBeVisible();
  await expect(page.getByTestId('career-target')).toContainText('sıra');
  await expect(page.getByTestId('career-mood')).toContainText('%');
  // C13: sezon başı hedefleri (maaş bütçesi her kulüpte, kıta kupası varsa o da) ayrı bölümde görünür.
  await expect(page.getByTestId('career-wage-goal')).toBeVisible();
  await check('Kulüp · yönetim');
  await shot(page, '64-yonetim');
  await page.getByTestId('tab-finance').click();
  await expect(page.getByTestId('finance')).toBeVisible();
  await check('Kulüp · mali durum');
  await shot(page, '18-mali-ozet');
  // Kararlar: bilet fiyatı, sponsor, kredi.
  await page.getByTestId('finance-part').getByRole('radio', { name: 'Kararlar' }).click();
  await page.getByTestId('ticket-price').getByRole('radio').nth(3).click();
  await expect(page.getByTestId('ticket-price').getByRole('radio').nth(3)).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('debt')).toHaveText('0 €');
  await page.getByTestId('loan-take').click();
  await expect(page.getByTestId('debt')).not.toHaveText('0 €');
  await check('Kulüp · mali kararlar');
  await shot(page, '19-mali-kararlar');
  await page.getByTestId('loan-repay').click();
  await expect(page.getByTestId('debt')).toHaveText('0 €');
  // Tesisler: yatırım başlatılır.
  await page.getByTestId('tab-facilities').click();
  await expect(page.getByTestId('facilities')).toBeVisible();
  await page.getByTestId('facility-training').getByTestId('facility-start').click();
  await expect(page.getByTestId('facility-training').getByTestId('facility-running')).toBeVisible();
  await check('Kulüp · tesisler');
  await shot(page, '20-tesisler');
  await shot(page, '13-mali-durum');

  // Devam et'e basmak her sekmede zamanı ilerletir.
  await page.getByRole('link', { name: 'Transfer' }).click();
  await advance(page);
});

test('taktik ve transfer: diziliş değişir, serbest oyuncu kadroya katılır', async ({ page }) => {
  await startGame(page, 'Kaan', 'TRANSFER', 12);

  // Diziliş değişince sahada yine 11 oyuncu olur ve taktik geçerli kalır.
  await page.getByRole('link', { name: 'Kadro' }).click();
  await page.getByTestId('tab-tactic').click();
  const formation = page.getByTestId('formation');
  const before = await formation.inputValue();
  const other = await formation.locator('option').evaluateAll((options, current) => (options as HTMLOptionElement[]).map((o) => o.value).find((v) => v !== current), before);
  await formation.selectOption(other!);
  await expect(formation).toHaveValue(other!);
  await expect(page.getByTestId('tactic-slot')).toHaveCount(11);
  await expect(page.getByTestId('tactic-problems')).toHaveCount(0);

  await page.getByTestId('tab-players').click();
  await expect(page.getByTestId('squad-summary')).toHaveText(/^26 oyuncu/);

  // Serbest oyuncu: bonservis yok, doğrudan sözleşme. Küçük kulübün maaş bütçesi değeri yüksek serbestlere
  // yetmez; bütçeye uyanlar süzülür.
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
  await shot(page, '14-sozlesme');
  await page.getByTestId('contract-submit').click();
  // V4: serbest oyuncuya rakip kulüpler de paket sunar; formun ilk şartları rakibinkinden zayıfsa oyuncu nedenini ve
  // talebini söyler. Kullanıcı talebi forma uygular ve yeniden önerir (en çok üç tur; her ret sabrı bir azaltır).
  const notice = page.getByTestId('transfer-notice');
  const refused = page.getByTestId('contract-refused');
  await expect(notice.or(refused).first()).toBeVisible();
  for (let i = 0; i < 3 && (await notice.count()) === 0; i++) {
    const before = (await refused.textContent()) ?? '';
    await page.getByTestId('contract-apply-ask').click();
    await page.getByTestId('contract-submit').click();
    // Talep forma uygulanınca ret kutusu kapanır; gönderim sürerken kutu yoktur, textContent() orada bekleyip takılırdı.
    await expect
      .poll(async () => (await notice.count()) > 0 || ((await refused.count()) > 0 && ((await refused.textContent()) ?? '') !== before))
      .toBe(true);
  }
  await expect(page.getByTestId('transfer-notice')).toContainText('imzayı attı');

  await page.getByTestId('tab-lists').click();
  await page.getByTestId('lists-part').getByRole('radio', { name: 'Geçmiş' }).click();
  await expect(page.getByTestId('transfer-history').locator('li')).not.toHaveCount(0);
  await page.getByRole('link', { name: 'Kadro' }).click();
  await expect(page.getByTestId('squad-summary')).toHaveText(/^27 oyuncu/);

  // Kulüplü oyuncu: teklif türü ve şartlar seçilir; kiralama teklifi tekliflerde görünür.
  // Gerçek kadrolarda yabancı kontenjanı dolu başlayabilir: teklif yerli oyuncuya yapılır.
  await page.getByRole('link', { name: 'Transfer' }).click();
  await page.getByTestId('search-filter').click();
  // Süzgeç ekrandan çıkınca durur: önceki aramanın "Serbest" ve bütçe ölçütleri temizlenir.
  await page.getByTestId('filter-clear').click();
  await page.getByTestId('filter-origin').getByRole('radio', { name: 'Yerli' }).click();
  await page.getByRole('button', { name: 'Uygula' }).click();
  await page.getByTestId('player-row').first().click();
  await page.getByTestId('tab-deal').click();
  await page.getByTestId('make-offer').click();
  await expect(page.getByTestId('offer-fee')).toBeVisible();
  await page.getByTestId('offer-extras').click();
  await page.getByTestId('offer-later-plus').click();
  await shot(page, '15-teklif-sartlari');
  await page.getByTestId('offer-kind').getByRole('radio', { name: 'Kiralama' }).click();
  await shot(page, '16-kiralama-teklifi');
  await page.getByTestId('offer-submit').click();
  await expect(page).toHaveURL(/tab=offers/);
  await expect(page.getByTestId('outgoing-offer').first()).toContainText('Kiralama');
  await shot(page, '17-teklifler');
});

test('antrenman, altyapı ve gözlem: düzen değişir, genç A takıma çıkar, gözlemci görevi başlar', async ({ page }) => {
  await startGame(page, 'Deniz', 'ALTYAPI-1');

  // Antrenman: yoğunluk ve odak; etkiler yüzdeyle görünür.
  await page.getByRole('link', { name: 'Kadro' }).click();
  // Başlangıç kadrosu gerçek kadrodan gelir (V3: kulübe göre değişir); genç çıkınca bir artar.
  await expect(page.getByTestId('squad-summary')).toContainText('oyuncu');
  const before = /^(\d+) oyuncu/.exec((await page.getByTestId('squad-summary').textContent()) ?? '');
  expect(before).not.toBeNull();
  const squadNow = Number(before![1]);
  await page.getByTestId('tab-training').click();
  await expect(page.getByTestId('training-effects')).toContainText('%100');
  await page.getByTestId('training-intensity').getByRole('radio', { name: 'Ağır' }).click();
  await expect(page.getByTestId('training-intensity').getByRole('radio', { name: 'Ağır' })).toBeChecked();
  await expect(page.getByTestId('training-effects')).toContainText('%112');
  await page.getByTestId('training-focus-6').click();
  await expect(page.getByTestId('training-focus-6')).toBeChecked();
  await expect(page.getByTestId('training-load').first()).toContainText('Yük');
  // Bireysel odak ve mevki öğrenme: saha oyuncusu (listenin sonu) yeni bir mevki çalışır.
  await page.getByTestId('training-player').last().click();
  await page.getByTestId('training-player-focus').getByRole('radio', { name: 'Teknik' }).click();
  await page.getByTestId('training-retrain').selectOption({ index: 1 });
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('training-player').last()).toContainText('/20');
  await shot(page, '21-antrenman');

  // Altyapı: U19 kadrosu, lig tablosu; bir genç A takıma çıkarılır.
  await page.getByTestId('tab-youth').click();
  await expect(page.getByTestId('youth-summary')).toContainText('12 / 22');
  await expect(page.getByTestId('youth-row')).toHaveCount(12);
  await shot(page, '22-altyapi');
  await page.getByTestId('youth-part').getByRole('radio', { name: 'U19 ligi' }).click();
  await expect(page.getByTestId('youth-table').locator('li')).toHaveCount(18);
  await page.getByTestId('youth-part').getByRole('radio', { name: 'Oyuncular' }).click();
  // Yıldız sırasına göre ilk çıkarılabilir genci bul.
  const rows = page.getByTestId('youth-row');
  for (let i = 0; i < 12; i++) {
    await rows.nth(i).click();
    if (await page.getByTestId('youth-promote').isEnabled()) break;
    await page.getByRole('button', { name: 'Kapat' }).click();
  }
  await shot(page, '23-genc-oyuncu');
  await page.getByTestId('youth-promote').click();
  await expect(page).toHaveURL(/\/game\/player\/\d+/);
  await expect(page.getByTestId('player-focus')).toBeVisible();
  await page.getByRole('link', { name: 'Kadro' }).click();
  await expect(page.getByTestId('squad-summary')).toHaveText(new RegExp(`^${squadNow + 1} oyuncu`));
  await page.getByTestId('tab-youth').click();
  await expect(page.getByTestId('youth-row')).toHaveCount(11);

  // Bilgi sisi: az tanınan oyuncunun özellikleri aralık; gözlemci gönderilir.
  await page.getByRole('link', { name: 'Transfer' }).click();
  await page.getByTestId('player-row').first().click();
  await expect(page.getByTestId('player-fog')).toBeVisible();
  await expect(page.getByTestId('player-ovr')).toContainText('–');
  await shot(page, '24-bilgi-sisi');
  await page.getByTestId('scout-player').click();
  await expect(page.getByTestId('scout-running')).toBeVisible();

  // Gözlem ekranı: görevler, lig taraması, iptal.
  await page.getByRole('link', { name: 'Transfer' }).click();
  await page.getByTestId('tab-scout').click();
  await expect(page.getByTestId('scout-mission')).toHaveCount(1);
  await page.getByTestId('scout-league').click();
  await page.getByTestId('scout-comp').last().click();
  await expect(page.getByTestId('scout-mission')).toHaveCount(2);
  await page.getByTestId('scout-young').click();
  await expect(page.getByTestId('scout-count')).toContainText('3 / 3');
  await expect(page.getByTestId('scout-free')).toBeDisabled();
  await shot(page, '25-gozlem');
  await page.getByTestId('scout-cancel').last().click();
  await expect(page.getByTestId('scout-mission')).toHaveCount(2);
  await expect(page.getByTestId('scout-free')).toBeEnabled();

  // Görevler bitince rapor yazılır.
  for (let i = 0; i < 16 && (await page.getByTestId('scout-report').count()) < 2; i++) {
    // Araya giren hazırlık maçında ilk adım maç önü ekranına götürür; maç aynı turda oynanır (v41-kita.spec.ts ile aynı).
    const pendingMatch = ((await mainButton(page).textContent()) ?? '').trim() !== 'Devam et';
    await step(page);
    if (pendingMatch) {
      await expect(mainButton(page)).toHaveAttribute('data-testid', 'match-start');
      await step(page);
    }
    await page.getByRole('link', { name: 'Transfer' }).click();
    await page.getByTestId('tab-scout').click();
    await expect(page.getByTestId('scouting')).toBeVisible();
  }
  await expect(page.getByTestId('scout-report')).toHaveCount(2);
  await expect(page.getByTestId('scout-report-player').first()).toBeVisible();
  await shot(page, '26-gozlem-raporu');
});

test('canlı maç: anlatım akar, oyuncu değişir, devre arası ve maç sonu gelir', async ({ page }) => {
  test.setTimeout(180_000);
  await startGame(page, 'Efe', 'CANLI-MAC');
  await toFirstMatch(page);
  await expect(page.getByTestId('pre-match')).toBeVisible();
  await shot(page, '15-mac-oncesi');
  // Maç önü takım konuşması: bir kez yapılır.
  await expect(page.getByTestId('team-talk-tone')).toHaveCount(4);
  await shot(page, '72-takim-konusmasi');
  await page.getByTestId('team-talk-tone').nth(1).click();
  await expect(page.getByTestId('team-talk-outcome')).toBeVisible();
  await expect(page.getByTestId('team-talk-tone')).toHaveCount(0);

  await page.getByTestId('match-start').click();
  await expect(page.getByTestId('live-match')).toBeVisible();
  await page.getByTestId('match-speed').getByRole('radio', { name: '4×' }).click();
  await expect(page.getByTestId('commentary').locator('li')).not.toHaveCount(0);
  // 2D saha: 22 nokta çizilir ve tuval boş değildir.
  const pitch = page.getByTestId('match-pitch');
  await expect(pitch).toBeVisible();
  await expect(pitch).toHaveAttribute('data-dots', '22');
  const painted = await pitch.evaluate((node) => {
    const canvas = node as HTMLCanvasElement;
    const data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
    const colors = new Set<number>();
    for (let i = 0; i < data.length; i += 4 * 37) colors.add((data[i]! << 16) | (data[i + 1]! << 8) | data[i + 2]!);
    return colors.size;
  });
  expect(painted).toBeGreaterThan(4);
  await shot(page, '70-2d-saha');
  await expect(page.getByTestId('commentary').locator('li').nth(3)).toBeVisible({ timeout: 20_000 });
  await shot(page, '16-canli-mac');

  // Maç sürerken "Devam et" şeridi aynı yerde kalır; düğme duraklatır.
  await expect(page.getByTestId('match-toggle')).toHaveText('Duraklat');
  await page.getByTestId('match-toggle').click();
  await expect(page.getByTestId('match-toggle')).toHaveText('Devam ettir');
  const status = await page.getByTestId('match-status').textContent();
  await page.waitForTimeout(1200);
  await expect(page.getByTestId('match-status')).toHaveText(status ?? '');

  // Oyuncu değişikliği ve oyun anlayışı.
  await page.getByTestId('tab-lineup').click();
  await page.getByTestId('plan-fold').click();
  await page.getByTestId('match-mentality').getByRole('radio', { name: 'Ofansif' }).click();
  await expect(page.getByTestId('match-mentality').getByRole('radio', { name: 'Ofansif' })).toBeChecked();
  const outName = ((await page.getByTestId('pitch-player').nth(9).locator('span').nth(1).textContent()) ?? '').trim();
  await page.getByTestId('pitch-player').nth(9).click();
  await page.getByTestId('sub-candidate').first().click();
  await expect(page.getByTestId('pitch-player').nth(9)).not.toContainText(outName);
  await shot(page, '17-mac-kadro');
  await page.getByTestId('tab-stats').click();
  await expect(page.getByTestId('match-stats')).toBeVisible();
  await page.getByTestId('tab-feed').click();
  await expect(page.getByTestId('commentary')).toContainText(outName);

  await page.getByTestId('match-toggle').click();
  await expect(page.getByTestId('match-second-half')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId('match-status')).toHaveText('Devre arası');
  await expect(page.getByTestId('team-talk-tone')).toHaveCount(4);
  await page.getByTestId('team-talk-tone').nth(1).click();
  await expect(page.getByTestId('team-talk-outcome')).toBeVisible();
  await expect(page.getByTestId('team-talk-tone')).toHaveCount(0);
  await page.getByTestId('match-second-half').click();
  await expect(page.getByTestId('match-finish')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId('match-status')).toHaveText('Maç bitti');
  const score = await page.getByTestId('score').textContent();
  await page.getByTestId('match-finish').click();

  await expect(page.getByTestId('report')).toBeVisible();
  await expect(page.getByTestId('score')).toHaveText(score ?? '');
  await shot(page, '18-mac-raporu');
  await expect(page.getByTestId('team-talk-tone')).toHaveCount(4);
  await page.getByTestId('team-talk-tone').nth(1).click();
  await expect(page.getByTestId('team-talk-outcome')).toBeVisible();
  await expect(page.getByTestId('team-talk-tone')).toHaveCount(0);
  await page.getByTestId('tab-ratings').click();
  await expect(page.getByTestId('report-ratings').locator('li')).not.toHaveCount(0);
  // C11: maç tanısı telefonda okunur (yatay kaydırma yok, kanat tablosu ve uyarı görünür).
  await page.getByTestId('tab-diag').click();
  await expect(page.getByTestId('diagnosis')).toBeVisible();
  await expect(page.getByTestId('diagnosis-alert')).toBeVisible();
  await expect(page.getByTestId('diagnosis-against')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expectTouchTargets(page, 'Maç tanısı');
  await shot(page, '18b-mac-tanisi');
  await expect(page.getByTestId('continue')).toHaveText('Devam et');
});

test('tam sezon: 34 hafta oynanır, sezon özeti gelir, yeni sezon başlar', async ({ page }) => {
  test.setTimeout(600_000);
  // Kullanıcı hiçbir şeye dokunmadan oynar (hızlı sonuç); yönetim hedefi tutmayan kulüpte görevden alınabilir (tasarım gereği,
  // advance 'fired' durağı: tarih ilerlemez, düğme "Yeni kulüp seç" olur). Bu test sezon akışını sınar, işten çıkarmayı değil:
  // tohum aynı, kulüp bu tohumda pasif sezonu görevden alınmadan bitiren sıraya (1) alındı. Önceki seçim (0) V4.1 sonrası 3. bitirip
  // hedefi (1.) tutturamadı, güven 24'e düştü ve 24 Mayıs'ta kovuldu.
  await startGame(page, 'Sezon', 'TAM-SEZON', 1);

  // Hazırlık maçı sayısı kulübün ilk resmî maçına bağlıdır (3 ya da 4): fikstürden okunur, aralık buna göre kurulur.
  await page.getByRole('link', { name: 'Müsabaka' }).click();
  await page.getByTestId('tab-fixtures').click();
  await expect(page.getByTestId('fixture-row').first()).toBeVisible();
  const friendlies = await page.getByTestId('fixture-friendly').count();
  expect(friendlies).toBeGreaterThanOrEqual(3);
  expect(friendlies).toBeLessThanOrEqual(4);
  await page.getByRole('link', { name: 'Ana Sayfa' }).click();

  let matches = 0;
  for (let i = 0; i < 400; i++) {
    const stop = await step(page);
    if (stop === 'match') matches++;
    if (stop === 'season') break;
  }
  // 34 lig maçı + kupa maçları (en az bir tur, en çok altı) + hazırlık maçları.
  expect(matches).toBeGreaterThanOrEqual(35 + friendlies);
  expect(matches).toBeLessThanOrEqual(40 + friendlies);

  await expect(page.getByTestId('season-summary')).toBeVisible();
  await expect(page.getByTestId('season-user')).toBeVisible();
  await expect(page.getByTestId('season-summary')).toContainText('2026/27 sezonu');
  await expect(page.getByTestId('season-summary')).toContainText('Gol kralı');
  await shot(page, '19-sezon-ozeti');
  await expectNoHorizontalScroll(page);

  // Sezon bitmeden puan durumunda herkes 34 maç oynamış olmalı.
  await page.getByRole('link', { name: 'Müsabaka' }).click();
  await expect(page.getByTestId('table-row-own')).toContainText('34');
  await shot(page, '20-sezon-sonu-puan');

  await mainButton(page).click();
  await page.getByTestId('season-next').click();
  await expect(page.getByTestId('home')).toBeVisible();
  await expect(page.getByTestId('continue')).toHaveText('Devam et');

  // Yeni sezon 1 Temmuz'da açılır: fikstür çekilir, sezon etiketi değişir.
  for (let i = 0; i < 12 && !(await page.getByTestId('today').textContent())?.includes('Temmuz 2027'); i++) await step(page);
  await expect(page.getByTestId('today-detail')).toContainText('2027/28');
  await page.getByRole('link', { name: 'Ana Sayfa' }).click();
  await expect(page.getByTestId('next-match')).toBeVisible();

  // Yeni sezonda puan durumu sıfırdan başlar.
  await page.getByRole('link', { name: 'Müsabaka' }).click();
  await expect(page.getByTestId('league-table').locator('li')).toHaveCount(18);
  await advance(page);

  // Biten sezon kariyer geçmişine yazılmıştır; rekorlar ve ayın oyuncuları dolmuştur.
  await page.goto('/#/game/records');
  await expect(page.getByTestId('records-line')).toHaveCount(1);
  expect(await page.getByTestId('records-record').count()).toBeGreaterThanOrEqual(4);
  expect(await page.getByTestId('records-award').count()).toBeGreaterThanOrEqual(6);
  await expectNoHorizontalScroll(page);
  await shot(page, '79-kariyer-rekorlar');
  // Milli takımlar iki sezonluk döngüde oynar: ilk sezon sonunda şampiyon yoktur, eleme tablosu sürmektedir.
  await page.goto('/#/game/competition?tab=intl');
  await expect(page.getByTestId('intl-cycle')).toBeVisible();
  expect(await page.getByTestId('intl-row').count()).toBeGreaterThanOrEqual(2);
  await expect(page.getByTestId('intl-champion')).toHaveCount(0);
  await expect(page.getByTestId('intl-no-history')).toBeVisible();
  await shot(page, '80-milli-dongu');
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
  // Sürüm satırı derleme kimliğini taşır: telefonda hangi derlemenin açık olduğu görünür.
  await expect(page.getByTestId('app-version')).toHaveText(/^Sürüm \d+\.\d+\.\d+ · \S+ · \d{2}\.\d{2}\.\d{4}$/);

  await page.getByTestId('menu-new').click();
  await page.getByTestId('manager-name').fill('Çevrimdışı');
  await page.getByTestId('to-clubs').click();
  await page.getByTestId('club-choice').first().click();
  await page.getByTestId('start-game').click();
  await advance(page);
  await expect(page.getByTestId('today')).not.toHaveText('1 Temmuz 2026');
  await context.setOffline(false);
});

test('kupalar: müsabaka seçici ligleri ve kupaları listeler; kıta kupasının ön elemesi ve eleme turları görünür', async ({ page }) => {
  test.setTimeout(240_000);
  // Altı ülkeli dünya, en güçlü kulüp: süper kupa ve kıta kupasına katılır.
  await startGame(page, 'Kupa', 'E2E-KUPA', 0, 'all');
  // Sıradaki maç hazırlık maçıdır; süper kupa ilk resmî maç olarak fikstürde durur.
  await expect(page.getByTestId('next-match')).toContainText('Hazırlık maçı');
  await shot(page, '60-super-kupa-ana-sayfa');

  await page.getByRole('link', { name: 'Müsabaka' }).click();
  await page.getByTestId('tab-fixtures').click();
  await expect(page.getByTestId('fixture-row').filter({ hasText: 'Süper Kupa' })).toHaveCount(1);
  await page.getByTestId('tab-table').click();
  await page.getByTestId('comp-picker').click();
  // Altı ülkenin ikişer ligi + kıta havuzundaki 27 ülkenin birinci ligi.
  await expect(page.getByTestId('comp-option')).toHaveCount(39);
  // Ülke başına kupa, süper kupa ve yükselme play-off'u (6 × 3), üç kıta kupası.
  await expect(page.getByTestId('cup-option')).toHaveCount(21);
  await expect(page.getByTestId('cup-option').filter({ hasText: "yükselme play-off'u" })).toHaveCount(6);
  await shot(page, '61-musabaka-secici');

  // Kıta kupası (2026/27 düzeni, Paket 4): üst kupada play-off'tan önce üç numaralı ön tur (temmuz ve ağustos başı;
  // ilkinin kurası çekilmiştir), ardından ağustos ön elemesi; 36 takımlı lig aşaması ön elemeden sonra kurulur; play-off,
  // son 16, çeyrek, yarı final ve final kurayı bekler. Toplam dokuz tur.
  await page.getByTestId('cup-option').filter({ hasText: KITA_KUPALARI[0]! }).click();
  await expect(page.getByTestId('cup-view')).toBeVisible();
  await expect(page.getByTestId('cup-round')).toHaveCount(9);
  await expect(page.getByTestId('cup-round').first()).toContainText('1. ön tur');
  expect(await page.getByTestId('cup-round').first().getByTestId('cup-tie').count()).toBeGreaterThan(0);
  await expect(page.getByTestId('cup-phase-wait')).toBeVisible();
  await expect(page.getByTestId('cup-group')).toHaveCount(0);
  await expect(page.getByTestId('cup-round').nth(1)).toContainText('2. ön tur');
  await expect(page.getByTestId('cup-round').nth(2)).toContainText('3. ön tur');
  await expect(page.getByTestId('cup-round').nth(3)).toContainText("Ön eleme play-off'u");
  await expect(page.getByTestId('cup-round').nth(4)).toContainText('Play-off turu');
  await expect(page.getByTestId('cup-round').nth(4)).toContainText('Kura henüz çekilmedi');
  await expect(page.getByTestId('cup-round').nth(5)).toContainText('Son 16');
  await expect(page.getByTestId('cup-round').last()).toContainText('Final');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  // Ülke sıralaması: oynanan altı ülke + kıta havuzunun 27 ülkesi.
  await expect(page.getByTestId('nation-rank-row')).toHaveCount(33);
  await shot(page, '62-kita-kupasi');
  // Kıta kupası kadro listesi lig aşamasının kurasıyla kurulur: sezon başında henüz yoktur.
  await expect(page.getByTestId('euro-list')).toHaveCount(0);

  await page.getByTestId('comp-picker').click();
  await page.getByTestId('cup-option').filter({ hasText: /^Türkiye Kupası$/ }).click();
  await expect(page.getByTestId('cup-round')).toHaveCount(6);
  await expect(page.getByTestId('cup-round').first()).toContainText('Ön eleme');
  await expect(page.getByTestId('nation-ranking')).toHaveCount(0);
  await expect(page.getByTestId('cup-tie')).toHaveCount(4);
  await shot(page, '63-ulusal-kupa');

  // Lige dönüş.
  await page.getByTestId('comp-picker').click();
  await page.getByTestId('comp-option').first().click();
  await expect(page.getByTestId('league-table').locator('li')).toHaveCount(18);

  // Hazırlık maçları geçilince sıradaki maç süper kupadır: kupa ve tur, ana ekranda ve maç önünde yazar.
  await toFirstMatch(page);
  await expect(page.getByTestId('pre-match')).toContainText('Türkiye Süper Kupası · Final');
  await page.getByRole('link', { name: 'Ana Sayfa' }).click();
  await expect(page.getByTestId('next-match')).toContainText('Türkiye Süper Kupası · Final');

  // B9: ön elemeler ağustosta biter, lig aşamasının kurası çekilir ve kıta listesi kurulur. Eylül'e kadar oynanır;
  // liste telefonda açılır, oyuncu listeye alınıp çıkarılabilir.
  for (let i = 0; i < 80 && !(await page.getByTestId('today').textContent())?.includes('Eylül'); i++) await step(page);
  await page.getByRole('link', { name: 'Müsabaka' }).click();
  await page.getByTestId('comp-picker').click();
  await page.getByTestId('cup-option').filter({ hasText: KITA_KUPALARI[0]! }).click();
  await expect(page.getByTestId('cup-group')).toHaveCount(1);
  await expect(page.getByTestId('euro-list')).toBeVisible();
  await page.getByTestId('euro-list').getByRole('button').first().click();
  await expect(page.getByTestId('euro-list-row')).not.toHaveCount(0);
  const toggle = page.getByTestId('euro-list-toggle').first();
  const before = await toggle.getAttribute('aria-pressed');
  await toggle.click();
  await expect(toggle).not.toHaveAttribute('aria-pressed', before ?? '');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expectTouchTargets(page, 'Kıta kupası kadro listesi');
  await shot(page, '62b-kita-kadro-listesi');
});

test('basın, haberler ve taktik derinliği: oyuncu talimatı, kayıtlı düzen, maç önü toplantısı', async ({ page }) => {
  test.setTimeout(90_000);
  await startGame(page, 'Basın', 'BASIN');
  // Oyuncu talimatı ve hücum yönü.
  await page.getByRole('link', { name: 'Kadro' }).click();
  await page.getByTestId('tab-tactic').click();
  // İlk dokunuş oyuncuyu seçer (plan bilgisi), "Görev ve oyuncu" talimat sayfasını açar.
  await page.getByTestId('tactic-slot').nth(9).click();
  await page.getByTestId('slot-edit').click();
  await page.getByTestId('ins-shoot').getByRole('radio', { name: 'Çok' }).click();
  await expect(page.getByTestId('ins-shoot').getByRole('radio', { name: 'Çok' })).toHaveAttribute('aria-checked', 'true');
  await shot(page, '65-oyuncu-talimati');
  await page.keyboard.press('Escape');
  await page.getByTestId('instruction-counter').getByRole('radio', { name: 'Açık' }).click();
  await expect(page.getByTestId('instruction-counter').getByRole('radio', { name: 'Açık' })).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('instruction-timeWasting').getByRole('radio', { name: 'Biraz' }).click();
  await page.getByTestId('instruction-focus').getByRole('radio', { name: 'Kanatlar' }).click();
  await expect(page.getByTestId('instruction-focus').getByRole('radio', { name: 'Kanatlar' })).toHaveAttribute('aria-checked', 'true');
  // Kayıtlı düzen: kaydet → talimatı değiştir → yükle.
  const row = page.getByTestId('preset-row').first();
  await expect(row.getByTestId('preset-state')).toHaveText('Boş');
  await row.getByTestId('preset-save').click();
  await expect(row.getByTestId('preset-state')).not.toHaveText('Boş');
  await page.getByTestId('instruction-focus').getByRole('radio', { name: 'Merkez' }).click();
  await row.getByTestId('preset-load').click();
  await expect(page.getByTestId('instruction-focus').getByRole('radio', { name: 'Kanatlar' })).toHaveAttribute('aria-checked', 'true');
  await expectNoHorizontalScroll(page);
  await expectTouchTargets(page, 'Taktik · düzenler');
  await shot(page, '66-duzenler');

  // Maç günü: basın toplantısı.
  await page.getByRole('link', { name: 'Ana Sayfa' }).click();
  await toFirstMatch(page);
  await page.getByRole('link', { name: 'Ana Sayfa' }).click();
  await page.getByTestId('press-open').click();
  await expect(page.getByTestId('press-question')).toHaveCount(2);
  await page.getByTestId('press-tone').first().getByRole('radio', { name: 'İddialı' }).click();
  await expectNoHorizontalScroll(page);
  await expectTouchTargets(page, 'Basın');
  await shot(page, '67-basin');
  await page.getByTestId('press-answer').click();
  await expect(page.getByTestId('press-outcome')).toBeVisible();
  await expect(page.getByTestId('press-morale')).toHaveText(/^\+\d$/);
  await page.getByTestId('press-close').click();
  await expect(page.getByTestId('press-open')).toHaveCount(0);

  // Haberler sekmesi.
  await page.getByTestId('to-inbox').click();
  await page.getByTestId('tab-news').click();
  await expect(page.getByTestId('news-item').or(page.getByTestId('news-empty')).first()).toBeVisible();
  await shot(page, '68-haberler');

  // Kadro dinamikleri: atmosfer, hiyerarşi, etkenler ve birebir görüşme.
  await page.goto('/#/game/squad?tab=dynamics');
  await expect(page.getByTestId('dynamics')).toBeVisible();
  await expect(page.getByTestId('dyn-atmosphere')).not.toHaveText('');
  await expect(page.getByTestId('dyn-row').nth(10)).toBeVisible();
  await expect(page.getByTestId('dyn-group').first()).toBeVisible();
  await expectNoHorizontalScroll(page);
  await shot(page, '71-dinamikler');
  await page.getByTestId('dyn-row').first().click();
  await expect(page.getByTestId('dyn-sheet')).toBeVisible();
  await page.getByTestId('talk-topic-0').click();
  await expect(page.getByTestId('talk-outcome')).toBeVisible();
  await expect(page.getByTestId('talk-delta')).not.toHaveText('');
  await shot(page, '73-gorusme');
  await page.getByTestId('talk-close').click();
  // Aynı oyuncuyla hemen yeniden görüşülmez.
  await page.getByTestId('dyn-row').first().click();
  await expect(page.getByTestId('dyn-sheet')).toBeVisible();
  await expect(page.getByTestId('talk-topic-0')).toHaveCount(0);

  // Personel: etkiler görünür, antrenör işe alınır ve işine son verilir.
  await page.goto('/#/game/club?tab=facilities');
  await page.getByTestId('staff-open').click();
  await expect(page.getByTestId('staff')).toBeVisible();
  await expect(page.getByTestId('staff-effect-growth')).toContainText('%');
  const staffCount = await page.getByTestId('staff-row').count();
  expect(staffCount).toBeGreaterThanOrEqual(6);
  await expectNoHorizontalScroll(page);
  await shot(page, '74-personel');
  await page.getByTestId('staff-find-1').click();
  await expect(page.getByTestId('staff-candidate').first()).toBeVisible();
  await shot(page, '75-personel-adaylar');
  await page.getByTestId('staff-candidate').first().click();
  await expect(page.getByTestId('staff-hire-sheet')).toBeVisible();
  await page.getByTestId('staff-hire-1').click();
  await expect(page.getByTestId('staff-row')).toHaveCount(staffCount + 1);
  await page.keyboard.press('Escape');
  await page.getByTestId('staff-role-1').getByTestId('staff-row').first().click();
  await page.getByTestId('staff-fire').click();
  await expect(page.getByTestId('staff-row')).toHaveCount(staffCount);

  // Milli takımlar: tablo, fikstür ve ülke seçerek aday kadro.
  await page.goto('/#/game/competition');
  await page.getByTestId('tab-intl').click();
  await expect(page.getByTestId('intl')).toBeVisible();
  await expect(page.getByTestId('intl-row')).toHaveCount(6);
  await expectNoHorizontalScroll(page);
  await shot(page, '76-milli-tablo');
  await page.getByTestId('intl-part-fixtures').click();
  await expect(page.getByTestId('intl-fixture')).toHaveCount(18);
  await shot(page, '77-milli-maclar');
  await page.getByTestId('intl-part-squad').click();
  await expect(page.getByTestId('intl-player')).toHaveCount(23);
  await page.getByTestId('intl-nation').nth(3).click();
  await expect(page.getByTestId('intl-nation').nth(3)).toHaveAttribute('aria-pressed', 'true');
  // Tek ülkeli dünyada başka ülkenin yalnızca burada oynayan oyuncuları vardır (uyruklar pakettekiyle aynı).
  expect(await page.getByTestId('intl-player').count()).toBeGreaterThanOrEqual(1);
  await expectNoHorizontalScroll(page);
  await shot(page, '78-milli-kadro');

  // Kariyer ve rekorlar: ilk sezonda geçmiş boştur, ekran açılır.
  await page.goto('/#/game/club?tab=career');
  await page.getByTestId('records-open').click();
  await expect(page.getByTestId('records')).toBeVisible();
  await expect(page.getByTestId('records-no-history')).toBeVisible();
  await expectNoHorizontalScroll(page);
});

test('ayarlar ve editör: İngilizce, yazı boyutu, renk paleti, rehber; düzenlenen paketle yeni oyun', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('menu-settings').click();
  await page.getByTestId('settings-language').getByRole('radio', { name: 'English' }).click();
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.getByTestId('settings-zoom').getByRole('radio').nth(2).click();
  await page.getByTestId('settings-palette').getByRole('radio').nth(1).click();
  await expect(page.locator('html')).toHaveAttribute('data-palette', 'cb');
  await expectNoHorizontalScroll(page);
  await shot(page, '81-ayarlar-ingilizce');

  // Tercihler kalıcıdır: sayfa yenilenince dil, ölçek ve palet korunur.
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-palette', 'cb');
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--ui-zoom').trim())).toBe('1.2');

  // Editör: lig adı değiştirilir, paket doğrulanıp kaydedilir.
  await page.goto('./#/editor');
  await expect(page.getByTestId('editor')).toBeVisible();
  await page.getByTestId('editor-pack-name').fill('Deneme paketi');
  await page.getByTestId('editor-nation-row').first().click();
  await page.getByTestId('editor-league-name').first().fill('Deneme Ligi');
  await expectNoHorizontalScroll(page);
  await shot(page, '82-editor-ulke');
  // Tek sayıda kulüp geçersizdir: paket reddedilir, kaydedilmez.
  await page.getByTestId('editor-league-clubs').first().fill('17');
  await page.getByTestId('editor-save').click();
  await expect(page.getByRole('alert')).toContainText('nations[0].leagues[0].clubs');
  await page.getByTestId('editor-league-clubs').first().fill('18');
  await page.getByTestId('editor-save').click();
  await expect(page.getByTestId('editor-notice')).toContainText('222');
  await page.getByTestId('editor-back').click();
  await expect(page.getByTestId('editor-use')).toBeChecked();
  await shot(page, '83-editor');

  // Yeni oyun düzenlenen paketten kurulur; arayüz İngilizce ve büyük yazıyla taşmaz.
  await page.goto('./#/new');
  await expect(page.getByTestId('new-pack')).toContainText('Deneme paketi');
  await page.getByTestId('manager-name').fill('Alex');
  await page.getByTestId('seed').fill('editor');
  await page.getByTestId('to-clubs').click();
  await expect(page.getByText('Deneme Ligi').first()).toBeVisible();
  await page.getByTestId('club-choice').nth(2).click();
  await page.getByTestId('world-open').click();
  await page.getByTestId('world-off').click();
  await page.getByTestId('world-done').click();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('manager')).toHaveText('Alex');
  await expect(page.getByTestId('guide')).toContainText('Welcome');
  await expect(page.getByTestId('continue')).toHaveText('Continue');
  await expectNoHorizontalScroll(page);
  // Büyük yazıda da alt sekme çubuğu ekranın dibindedir (arayüz yüksekliği dolduruyor).
  const gap = await page.evaluate(() => window.innerHeight - document.querySelector('nav')!.getBoundingClientRect().bottom);
  expect(Math.abs(gap)).toBeLessThanOrEqual(2);
  await shot(page, '84-ingilizce-ana-sayfa');
  await page.getByTestId('guide-close').click();
  await expect(page.getByTestId('guide')).toHaveCount(0);
  for (const tab of ['Squad', 'Comps', 'Transfers', 'Club']) {
    await page.getByRole('link', { name: tab }).click();
    await expectNoHorizontalScroll(page);
  }
  await page.getByRole('link', { name: 'Squad' }).click();
  await shot(page, '85-ingilizce-kadro');
});

test('yalnız kendi ülkem + kıta kupası rakipleri: kıta kupaları kurulur; lig kuralları görünür', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('menu-new').click();
  await page.getByTestId('manager-name').fill('Avrupa');
  await page.getByTestId('seed').fill('E2E-KUPA');
  await page.getByTestId('to-clubs').click();
  await page.getByTestId('club-choice').nth(0).click();
  // Öbür beş ülke "Kupa" kipinde: yalnızca kıta kupasına girecek kulüpleri oluşturulur.
  await page.getByTestId('world-open').click();
  await page.getByTestId('world-solo').click();
  await expect(page.getByTestId('world-nation').getByRole('radio', { name: 'Kupa', checked: true })).toHaveCount(5);
  await expect(page.getByTestId('world-europe')).toContainText('Kıta kupaları oynanır');
  await expectNoHorizontalScroll(page);
  await shot(page, '90-dunya-kupa-kipi');
  await page.getByTestId('world-done').click();
  await expect(page.getByTestId('world-open')).toContainText('5 kupa ülkesi');
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('manager')).toHaveText('Avrupa');

  await page.getByRole('link', { name: 'Müsabaka' }).click();
  // Türkiye'de puan eşitliğinde önce ikili averaja bakılır.
  await expect(page.getByTestId('table-tiebreak')).toContainText('önce ikili averaja');
  await page.getByTestId('rules-open').click();
  await expect(page.getByTestId('rules-sheet')).toBeVisible();
  await expect(page.getByTestId('rule-row')).toHaveCount(8);
  await expect(page.getByTestId('rule-row').nth(4)).toContainText('en çok 16 yabancı');
  await expect(page.getByTestId('rule-notes')).toContainText('en çok 14 oyuncu yazılır');
  // Kuralın nereden alındığı ve ne kadar kesin olduğu yazılmaz.
  await expect(page.getByTestId('rule-status')).toHaveCount(0);
  await expect(page.getByTestId('rule-source')).toHaveCount(0);
  await expect(page.getByTestId('rules-sheet')).not.toContainText(/kaynak|tahmin/i);
  await expectNoHorizontalScroll(page);
  await shot(page, '91-lig-kurallari');
  await page.getByRole('button', { name: 'Kapat' }).click();

  // Müsabaka seçici: iki Türkiye ligi, kupa kipindeki beş ülkenin birinci ligi ve kıta havuzunun 27 ligi;
  // Türkiye'nin kupaları ve üç kıta kupası.
  await page.getByTestId('comp-picker').click();
  await expect(page.getByTestId('comp-option')).toHaveCount(34);
  for (const ad of KITA_KUPALARI) await expect(page.getByTestId('cup-option').filter({ hasText: ad })).toHaveCount(1);
  await page.getByTestId('cup-option').filter({ hasText: KITA_KUPALARI[0]! }).click();
  await expect(page.getByTestId('cup-view')).toBeVisible();
  // Paket 4: üst kupanın ilk ön turu (2 eşleşme, preRounds.test.ts) ilk sırada durur; play-off'u dördüncüdür.
  await expect(page.getByTestId('cup-round').first()).toContainText('1. ön tur');
  await expect(page.getByTestId('cup-round').first().getByTestId('cup-tie')).toHaveCount(2);
  await expect(page.getByTestId('cup-round').nth(2)).toContainText('3. ön tur');
  await expect(page.getByTestId('cup-round').nth(3)).toContainText("Ön eleme play-off'u");
  await expect(page.getByTestId('nation-rank-row')).toHaveCount(33);
  await expectNoHorizontalScroll(page);
  await shot(page, '92-kita-kupasi-arka-plan');
});
