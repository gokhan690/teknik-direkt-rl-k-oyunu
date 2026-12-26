import { expect, test, type Locator, type Page } from '@playwright/test';
import { closeDecision, openPending } from './karar';

/**
 * V4.1 ekranları (D11.5), 360×740, normal kullanıcı yolundan: rakip kartı ve tamamlanan rakip analizi, İngiltere
 * ligi kayıt listesi ve lig kural sayfası, transfer masasının engelli durumu ve maaş yükü satırı, kulübün son
 * gelenleri, oyuncu ekranındaki rol tipi (kaynak etiketi olmadan), karşılaştırmanın geçen sezon / dakika satırı. Her ekranda
 * `scrollWidth ≤ 360`; varsayılan dil Türkçe, son test İngilizce. Kıta kupası, Taktik nedenleri ve ertelenen maçlar
 * `v41-kita.spec.ts` içindedir; yeni oyun sayım kutusu `v4-sayim.spec.ts` içindedir.
 */

/** Yeni oyun: ad + tohum → (isteğe bağlı ülke) → kulüp → yalnız kulübün ülkesi → oyun. */
async function startGame(page: Page, name: string, seed: string, club = 4, nation?: RegExp): Promise<void> {
  await page.goto('./');
  await page.getByTestId('menu-new').click();
  await page.getByTestId('manager-name').fill(name);
  await page.getByTestId('seed').fill(seed);
  await page.getByTestId('to-clubs').click();
  if (nation) await page.getByTestId('nation-choice').filter({ hasText: nation }).click();
  await page.getByTestId('club-choice').nth(club).click();
  await page.getByTestId('world-open').click();
  await page.getByTestId('world-off').click();
  await page.getByTestId('world-done').click();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('manager')).toHaveText(name);
}

/** Alt şeritteki tek düğme: ekrana göre "Devam et", "Maçı başlat", "Yeni sezona geç"… */
const mainButton = (page: Page) => page.locator('[data-testid="today"]').locator('xpath=../..').getByRole('button');

/** Bir adım: maç günündeyse maçı hızlı sonuçla oynatır, değilse "Devam et" (smoke.spec.ts ile aynı). */
async function step(page: Page, cont = 'Devam et'): Promise<'match' | 'season' | 'day'> {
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
  if (label !== cont) {
    await openPending(page);
    return 'day';
  }
  const before = await page.getByTestId('today').textContent();
  await page.getByTestId('continue').click();
  await expect(page.getByTestId('today')).not.toHaveText(before ?? '', { timeout: 30_000 });
  await closeDecision(page);
  return 'day';
}

async function noOverflow(page: Page, where: string): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth), where).toBeLessThanOrEqual(360);
}

/** Açık alt sayfadaki görünen düğmeler en az 44×44 px ve her birinin erişilebilir adı var. */
async function expectSheetTargets(page: Page, where: string): Promise<void> {
  // Sayfa açılırken dönüşüm animasyonu sürer; o sırada ölçülen kutu geçici olarak küçük çıkar (44 yerine 43,x): bitmesi beklenir.
  await page.evaluate(() =>
    Promise.all([...document.querySelectorAll('[role="dialog"]')].flatMap((d) => d.getAnimations({ subtree: true })).map((a) => a.finished.catch(() => undefined))).then(() => undefined),
  );
  const bad = await page.evaluate(() =>
    [...document.querySelectorAll('[role="dialog"] button, [role="dialog"] summary')]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      })
      .map((el) => {
        const r = el.getBoundingClientRect();
        const name = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim();
        return r.width < 44 || r.height < 44 || name === '' ? `${Math.round(r.width)}×${Math.round(r.height)} "${name}"` : '';
      })
      .filter((x) => x !== ''),
  );
  expect(bad, where).toEqual([]);
}

/** Ana sayfadaki maç önü rakip kartından rakip analizini açar. */
async function openAnalysis(page: Page, home: string): Promise<Locator> {
  // Bağlantının adında okunmamış sayısı da olabilir ("2 Ana Sayfa"): ad içinde aranır.
  await page.getByRole('link', { name: home }).click();
  // Maç hazırlığı kapalı satırdadır; önce o açılır.
  const brief = page.getByTestId('brief-open');
  if ((await brief.getAttribute('aria-expanded')) !== 'true') await brief.click();
  await page.getByTestId('rival-analysis-open').click();
  const sheet = page.getByTestId('rival-analysis');
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('[data-testid="rival-finding"], [data-testid="rival-analysis-none"], [data-testid="rival-analysis-empty"]').first()).toBeVisible();
  return sheet;
}

test('rakip kartı ve rakip analizi: dayanak, önlemin bedeli, diğer bulgular, kayıtlarda olmayanlar', async ({ page }) => {
  test.setTimeout(240_000);
  await startGame(page, 'Analiz', 'V41-RAKIP');

  // Rakibin en az birkaç maçı oynansın; bulgu çıkana kadar maç maç ilerle.
  let sheet: Locator | null = null;
  for (let i = 0; i < 160 && sheet === null; i++) {
    const stop = await step(page);
    if (stop === 'season') break;
    if (stop !== 'match') continue;
    const candidate = await openAnalysis(page, 'Ana Sayfa');
    if ((await candidate.getByTestId('rival-finding').count()) >= 2) sheet = candidate;
    else await page.keyboard.press('Escape');
  }
  expect(sheet).not.toBeNull();
  const analysis = sheet!;

  // Dayanak satırı: bakılan maç türleri sayıyla.
  await expect(analysis.getByTestId('rival-sources')).toHaveText(/\d+ maç/);
  const findings = analysis.getByTestId('rival-finding');
  const count = await findings.count();
  expect(count).toBeLessThanOrEqual(3);
  for (let i = 0; i < count; i++) {
    const row = findings.nth(i);
    await expect(row.getByTestId('rival-finding-obs')).toHaveText(/Dayanak: .*\d+/);
    const risk = row.getByTestId('rival-risk');
    // Bedelin cümlesi durur; hesabın iç dayanağı (katsayı, ölçüm) yazılmaz. Büyüklüğü bilinen bedelde sayı var.
    await expect(risk).toHaveText(/\S+: \S+/);
    await expect(risk).not.toContainText(/katsayı|ölçülmedi/i);
    if ((await risk.getAttribute('data-measured')) === '1') await expect(risk).toContainText(/\d/);
    // Tek ayara bağlanan önlemde "uygula" düğmesi, bağlanmayanda elle ayarlama notu.
    await expect(row.locator('[data-testid="rival-apply"], [data-testid="rival-manual"]')).toHaveCount(1);
    // Az örneklem işareti dayanak satırında.
    if ((await row.getAttribute('data-thin')) === '1') await expect(row.getByTestId('rival-finding-obs')).toContainText('kesin değil');
  }
  await noOverflow(page, 'rakip analizi');
  await expectSheetTargets(page, 'rakip analizi');

  // Kayıtlarda olmayanlar açıkça yazılır (uydurulmaz).
  const missing = analysis.getByTestId('rival-unavailable');
  await missing.locator('summary').click();
  // Korner golleri şema v23'ten beri kaydedilir: listede altı satır kaldı.
  await expect(missing.locator('li')).toHaveCount(6);
  await noOverflow(page, 'rakip analizi · kayıtlarda olmayanlar');

  // İlk üçe girmeyen bulgular ayrı alt sayfada; geri dönünce analiz yeniden görünür.
  const moreButton = analysis.getByTestId('rival-more-open');
  if ((await moreButton.count()) > 0) {
    await moreButton.click();
    const more = page.getByTestId('rival-more');
    await expect(more).toBeVisible();
    await expect(more.getByTestId('rival-finding').first()).toBeVisible();
    await noOverflow(page, 'rakip analizi · diğer bulgular');
    await expectSheetTargets(page, 'rakip analizi · diğer bulgular');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('rival-analysis')).toBeVisible();
  }
  await page.keyboard.press('Escape');

  // Rakip kartı: ayrıntı düğmesi açılıp kapanma durumunu bildirir; son yerleşim / dinlenme satırı görünür.
  const toggle = page.getByTestId('rival-toggle');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByTestId('rival-detail')).toBeVisible();
  await expect(page.getByTestId('rival-prep')).toBeVisible();
  await noOverflow(page, 'rakip kartı');
});

test('İngiltere ligi: kayıt listesi (kota, yetişmiş işareti, erişilebilir düğmeler) ve lig kural sayfası', async ({ page }) => {
  test.setTimeout(120_000);
  await startGame(page, 'Liste', 'V41-LISTE', 0, /^İngiltere$/);
  // Kayıt listeleri günlük eşitlemede kurulur (comp/lists.ts): ilk gün geçince liste vardır.
  await step(page);

  await page.getByRole('link', { name: 'Müsabaka' }).click();
  const list = page.getByTestId('league-list');
  await expect(list).toBeVisible();
  const header = list.getByRole('button').first();
  await expect(header).toHaveAttribute('aria-expanded', 'false');
  await header.click();
  await expect(header).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByTestId('league-list-row')).not.toHaveCount(0);
  await expect(list.getByTestId('reg-quota')).toBeVisible();
  // Liste düğmesinin adı oyuncunun adını taşır (yalnızca "listede" değil).
  const toggle = page.getByTestId('league-list-toggle').first();
  await expect(toggle).toHaveAttribute('aria-label', /\S+ \S+: /);
  await noOverflow(page, 'lig kayıt listesi');

  await page.getByTestId('rules-open').click();
  const rules = page.getByTestId('rules-sheet');
  await expect(rules).toBeVisible();
  await expect(rules.getByTestId('rule-row')).toHaveCount(8);
  // Kuralın kaynağı ve kesinliği yazılmaz.
  await expect(rules.getByTestId('rule-status')).toHaveCount(0);
  await expect(rules.getByTestId('rule-source')).toHaveCount(0);
  await expect(rules).not.toContainText(/kaynak|tahmin/i);
  // Listesi uygulanan ligde liste kuralı yazar (eskiden "ayrı kayıt listesi oyunda yok" diyordu); not gerçek kuraldan farkı söyler.
  await expect(rules).toContainText('en az 8 yer yetişmiş oyuncularındır');
  await expect(rules).not.toContainText('kayıt listesi oyunda yok');
  await expect(rules.getByTestId('rule-notes')).toContainText('kendi ülkesinde yetişmiş sayılır');
  await noOverflow(page, 'lig kural sayfası');
  await expectSheetTargets(page, 'lig kural sayfası');
  await page.keyboard.press('Escape');

  // Taktik ekranı: listede olmayan oyuncu varsa nedeni yazılı; "son gün tahmindir" notu yok.
  await page.getByRole('link', { name: 'Kadro' }).click();
  await page.getByTestId('tab-tactic').click();
  await expect(page.getByTestId('tactics')).toBeVisible();
  const blocked = page.getByTestId('blocked-toggle');
  if ((await blocked.count()) > 0) {
    await expect(blocked).toHaveAttribute('aria-expanded', /true|false/);
    if ((await blocked.getAttribute('aria-expanded')) === 'false') await blocked.click();
    await expect(page.getByTestId('blocked-row').first()).toBeVisible();
    await expect(page.getByTestId('blocked-reason').first()).not.toBeEmpty();
  }
  await expect(page.getByTestId('blocked-deadline-guess')).toHaveCount(0);
  await noOverflow(page, 'taktik · oynayamayanlar');
});

test('transfer masası: maaş yükü satırı, bütçe aşılınca teklif düğmesi kapanır ve neden yazılır; kulübün son gelenleri', async ({ page }) => {
  test.setTimeout(180_000);
  await startGame(page, 'Masa', 'V41-MASA');

  await page.getByRole('link', { name: 'Transfer' }).click();
  await page.getByTestId('search-filter').click();
  await page.getByTestId('filter-origin').getByRole('radio', { name: 'Yerli' }).click();
  await page.getByRole('button', { name: 'Uygula' }).click();
  await page.getByTestId('player-row').first().click();
  await page.getByTestId('tab-deal').click();
  await page.getByTestId('make-offer').click();
  const desk = page.getByTestId('desk');
  await expect(desk).toBeVisible();
  await expect(desk.getByTestId('desk-wage-load')).toBeVisible();
  await expect(desk.getByTestId('desk-wage-load')).toContainText(/\d/);
  await noOverflow(page, 'transfer masası');

  // Bonservisi bütçenin üstüne çıkar: gönder kapanır, engel nedeni görünür.
  const submit = page.getByTestId('offer-submit');
  const blocked = page.getByTestId('offer-blocked');
  const more = page.getByTestId('offer-fee').locator('xpath=..').getByRole('button', { name: 'Çok artır' });
  for (let i = 0; i < 80 && (await blocked.count()) === 0; i++) await more.click();
  await expect(blocked).toBeVisible();
  await expect(blocked).not.toBeEmpty();
  await expect(submit).toBeDisabled();
  await noOverflow(page, 'transfer masası · engelli');

  // Kulübün son gelenleri: birkaç gün ilerle, lig tablosundan kulüplere bak (YZ yaz döneminde transfer yapar).
  while ((await page.getByRole('dialog').count()) > 0) await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Ana Sayfa' }).click();
  for (let i = 0; i < 20; i++) await step(page);
  await page.getByRole('link', { name: 'Müsabaka' }).click();
  const rows = page.locator('[data-testid="table-row"], [data-testid="table-row-own"]');
  // Tablo ekran açılınca çizilir; sayımdan önce beklenmezse count() 0 döner ve döngü hiç çalışmazdı.
  await expect(rows.first()).toBeVisible();
  const total = await rows.count();
  expect(total).toBeGreaterThan(0);
  let found = false;
  for (let i = 0; i < total && !found; i++) {
    await rows.nth(i).click();
    await page.getByTestId('go-club').click();
    await expect(page.getByTestId('club-title')).toBeVisible();
    if ((await page.getByTestId('club-arrivals').count()) > 0) found = true;
    else await page.goBack();
  }
  expect(found).toBe(true);
  await expect(page.getByTestId('club-arrival-row').first()).toBeVisible();
  await noOverflow(page, 'kulüp · son gelenler');
});

test('oyuncu ekranında rol tipi kaynak etiketi olmadan; karşılaştırmada dakika ve geçen sezon satırı', async ({ page }) => {
  await startGame(page, 'Kaynak', 'V41-KAYNAK');

  await page.getByRole('link', { name: 'Kadro' }).click();
  await page.getByTestId('player-row').nth(3).click();
  await expect(page.getByTestId('player-attrs')).toBeVisible();
  await expect(page.getByTestId('player-archetype-name')).toBeVisible();
  await expect(page.getByTestId('player-archetype-name')).not.toBeEmpty();
  await expect(page.getByTestId('player-archetype-label')).toHaveCount(0);
  await noOverflow(page, 'oyuncu · rol tipi');

  await page.getByTestId('compare-role-open').click();
  await page.getByTestId('compare-pick').first().click();
  await expect(page.getByTestId('compare-result')).toBeVisible();
  const mins = page.getByTestId('compare-row-mins-last');
  await expect(mins).toBeVisible();
  // Geçen sezon (lig) satırı yalnızca paket kaydı varsa çıkar, kaynağını yazmaz; yoksa dakika "bilinmiyor" ya da sayıdır.
  await expect(page.getByTestId('compare-prev-source')).toHaveCount(0);
  if ((await page.getByTestId('compare-row-prev').count()) > 0) await expect(page.getByTestId('compare-row-prev')).toContainText(/\d/);
  else await expect(mins).toContainText(/Bilinmiyor|bilinmiyor|\?|\d/);
  await noOverflow(page, 'karşılaştırma');
});

test('İngilizce: rakip analizi, kural sayfası ve transfer masası taşmadan açılır', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('./');
  await page.getByTestId('menu-settings').click();
  await page.getByTestId('settings-language').getByRole('radio', { name: 'English' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await startGame(page, 'English', 'V41-EN');

  // İlk maçlar oynanana kadar ilerle; analiz alt sayfası (en uzun İngilizce metinler) taşmaz.
  // (dört hazırlık maçı + üç resmî maç: hazırlık maçları analize girmez).
  let played = 0;
  for (let i = 0; i < 120 && played < 7; i++) {
    const stop = await step(page, 'Continue');
    if (stop === 'match') played++;
    if (stop === 'season') break;
  }
  expect(played).toBeGreaterThan(0);
  const sheet = await openAnalysis(page, 'Home');
  if ((await sheet.getByTestId('rival-finding').count()) > 0) {
    await expect(sheet.getByTestId('rival-risk').first()).toHaveText(/\S+: \S+/);
    await expect(sheet).not.toContainText(/coefficient|not measured/i);
  }
  await sheet.getByTestId('rival-unavailable').locator('summary').click();
  await noOverflow(page, 'opponent analysis (en)');
  await expectSheetTargets(page, 'opponent analysis (en)');
  await page.keyboard.press('Escape');

  await page.getByRole('link', { name: 'Comps' }).click();
  await page.getByTestId('rules-open').click();
  await expect(page.getByTestId('rules-sheet')).toBeVisible();
  await expect(page.getByTestId('rule-status')).toHaveCount(0);
  await expect(page.getByTestId('rules-sheet')).not.toContainText(/source|estimate|guess/i);
  await noOverflow(page, 'rules sheet (en)');
  await page.keyboard.press('Escape');

  await page.getByRole('link', { name: 'Transfers' }).click();
  await page.getByTestId('search-filter').click();
  await page.getByTestId('filter-origin').getByRole('radio', { name: 'Home' }).click();
  await page.getByRole('button', { name: 'Apply' }).click();
  // Satılık olmayan ya da kiradaki oyuncuda düğme kapalıdır ve nedeni yazar: teklif yapılabilen ilk oyuncuya girilir.
  const offer = page.getByTestId('make-offer');
  for (let row = 0; row < 10; row++) {
    await page.getByTestId('player-row').nth(row).click();
    await page.getByTestId('tab-deal').click();
    await expect(offer).toBeVisible();
    if (await offer.isEnabled()) break;
    await expect(page.getByTestId('player-action-reason')).not.toBeEmpty();
    await noOverflow(page, 'player bar (en)');
    await page.goBack();
  }
  await offer.click();
  await expect(page.getByTestId('desk-wage-load')).toBeVisible();
  await noOverflow(page, 'transfer desk (en)');
});
