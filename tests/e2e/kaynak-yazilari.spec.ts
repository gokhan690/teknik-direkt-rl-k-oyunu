import { expect, test, type Page } from '@playwright/test';
import { closeDecision } from './karar';

/**
 * Oyun ekranları bir bilginin nereden alındığını ya da ne kadar kesin olduğunu söylemez (kullanıcı kararı): kaynak adı ve
 * tarihi, kayıt kimliği, "tahmin / doğrulandı / açıklanmış" etiketi yok; bilginin kendisi durur. Kaynak ve lisans
 * teşekkürü yalnız Ayarlar'daki "Veri ve lisans" bölümündedir. 360×740, normal kullanıcı yolundan.
 */

const YASAK = {
  tr: /kayna[kğ]|tahmin|okundu|editör tahmin|model tahmin|doğruland|doğrulanma|açıklan(an|mış|mad)|parmak izi|ansiklopedi|varsayım|dönüştürül|istatistikten|belgelen|yönü yazılı|katsayı|ölçülmedi|paketten|paketteki|pakette /iu,
  en: /\bsourc(e|ed|es)\b|\bestimat|\bguess|\bdisclosed\b|\bverified\b|\bfingerprint\b|\bencyclopedia\b|\bassumption|\bconverted\b|\bcoefficient|\bnot measured\b|\bfrom (the )?pack\b/iu,
} as const;
/** Bilgi kaynağıyla ilgisi olmayan düğme (gelen kutusunu okundu işaretler). */
const SERBEST = new Set(['Tümünü okundu say', 'Mark all as read']);

async function startGame(page: Page, seed: string, club: number): Promise<void> {
  await page.goto('./');
  await page.getByTestId('menu-new').click();
  await page.getByTestId('manager-name').fill('Sade');
  await page.getByTestId('seed').fill(seed);
  await page.getByTestId('to-clubs').click();
  await page.getByTestId('club-choice').nth(club).click();
  await page.getByTestId('world-open').click();
  await page.getByTestId('world-off').click();
  await page.getByTestId('world-done').click();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('manager')).toHaveText('Sade', { timeout: 60_000 });
}

/** Sayfadaki bütün metin düğümleri, `title` ve `aria-label` değerleri; yasak sözcük geçenler hata olur. */
async function expectClean(page: Page, where: string, lang: keyof typeof YASAK = 'tr'): Promise<void> {
  const texts = await page.evaluate(() => {
    const out: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const parent = walker.currentNode.parentElement;
      const text = (walker.currentNode.textContent ?? '').trim();
      if (text && parent && parent.tagName !== 'SCRIPT' && parent.tagName !== 'STYLE') out.push(text);
    }
    for (const el of document.querySelectorAll('[title], [aria-label]')) out.push(el.getAttribute('title') ?? '', el.getAttribute('aria-label') ?? '');
    return out;
  });
  expect(texts.length, `${where}: ekran boş`).toBeGreaterThan(10);
  expect(texts.filter((text) => YASAK[lang].test(text) && !SERBEST.has(text)), where).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth), `${where}: taşma`).toBeLessThanOrEqual(360);
}

/** Kadroda biyografisi ve sözleşme ayrıntısı olan ilk oyuncuyu açar; yolda gördüğü her sözleşme sekmesini de tarar. */
async function openRichPlayer(page: Page, lang: keyof typeof YASAK = 'tr'): Promise<void> {
  await page.goto('./#/game/squad');
  const rows = page.getByTestId('player-row');
  await expect(rows.first()).toBeVisible();
  const total = await rows.count();
  for (let i = 0; i < total; i++) {
    await rows.nth(i).click();
    await page.getByTestId('tab-deal').click();
    await expect(page.getByTestId('wage-summary')).toBeVisible();
    await expectClean(page, `oyuncu ${i} · sözleşme`, lang);
    if ((await page.getByTestId('player-data-bio').count()) > 0 && (await page.getByTestId('player-data-deal').count()) > 0) return;
    await page.goBack();
    await expect(rows.first()).toBeVisible();
  }
  throw new Error('kadroda biyografisi ve sözleşme ayrıntısı olan oyuncu yok');
}

test('oyun ekranlarında bilginin kaynağı ve kesinlik derecesi yazmaz; bilginin kendisi durur', async ({ page }) => {
  test.setTimeout(240_000);
  await startGame(page, 'SADE-TR', 0);

  // Verisi zengin oyuncu: üç sekme. Tutar, tarih ve kariyer satırı durur.
  await openRichPlayer(page);
  await expect(page.getByTestId('player-value')).toContainText(/\d/);
  await expect(page.getByTestId('wage-current')).toContainText(/\d/);
  // Talep aralık olarak yazar; "en az" denmez (o ücretle ilk teklif çoğunlukla reddedilir).
  await expect(page.getByTestId('wage-demand')).toHaveText(/\d.* – .*\d/);
  await expect(page.getByTestId('wage-demand')).not.toContainText(/en az/i);
  await expect(page.getByTestId('player-data-deal')).toContainText(/\d/);
  await expect(page.getByTestId('player-data-bio')).toContainText(/\d/);
  for (const id of ['player-labels', 'player-data-record', 'player-data-sid', 'player-data-press', 'player-data-terms', 'player-value-estimate', 'contract-disclosed', 'wage-disclosed', 'wage-assumptions']) {
    await expect(page.getByTestId(id), id).toHaveCount(0);
  }
  // Kaynak bağlantısı da yok.
  await expect(page.locator('a[target="_blank"]')).toHaveCount(0);
  await page.getByTestId('tab-stats').click();
  await expectClean(page, 'oyuncu · istatistik');
  await page.getByTestId('tab-attrs').click();
  await expect(page.getByTestId('player-rating')).toBeVisible();
  for (const id of ['attr-measured', 'attr-cited', 'player-rating-pack', 'player-archetype-label', 'player-archetype-cited']) await expect(page.getByTestId(id), id).toHaveCount(0);
  await expectClean(page, 'oyuncu · özellikler');
  await page.getByTestId('compare-role-open').click();
  await page.getByTestId('compare-pick').first().click();
  await expect(page.getByTestId('compare-result')).toBeVisible();
  await expectClean(page, 'karşılaştırma');

  // Lig ve kupa kuralları: başlıklar ve değerleri durur, rozet ve kaynak satırı yok.
  await page.getByRole('link', { name: 'Müsabaka' }).click();
  await page.getByTestId('rules-open').click();
  await expect(page.getByTestId('rule-row')).toHaveCount(8);
  await expect(page.getByTestId('rule-status')).toHaveCount(0);
  await expect(page.getByTestId('rule-notes')).toContainText('çifte uyruklular');
  await expectClean(page, 'lig kuralları');
  await page.getByRole('button', { name: 'Kapat' }).click();
  await page.getByTestId('comp-picker').click();
  await page.getByTestId('cup-option').first().click();
  await page.getByTestId('cup-rules-open').click();
  await expect(page.getByTestId('cup-rule-row')).not.toHaveCount(0);
  await expect(page.getByTestId('cup-rule-status')).toHaveCount(0);
  await expectClean(page, 'kupa kuralları');
  await page.getByRole('button', { name: 'Kapat' }).click();

  // Başka kulübün oyuncusu ve pazarlık masası.
  await page.getByRole('link', { name: 'Transfer' }).click();
  await page.getByTestId('search-filter').click();
  await page.getByTestId('filter-origin').getByRole('radio', { name: 'Yerli' }).click();
  await page.getByRole('button', { name: 'Uygula' }).click();
  await expectClean(page, 'transfer · arama');
  await page.getByTestId('player-row').first().click();
  await expectClean(page, 'başka oyuncu · özellikler');
  await page.getByTestId('tab-deal').click();
  await expect(page.getByTestId('player-ask')).toBeVisible();
  await expectClean(page, 'başka oyuncu · transfer');
  await page.getByTestId('make-offer').click();
  await expect(page.getByTestId('desk-value')).toContainText(/\d/);
  await expectClean(page, 'pazarlık masası');

  // Öbür oyun ekranları; kulübün "oyun" sekmesindeki sürüm ve sayım satırları kaynak anlatmaz.
  for (const path of [
    'home', 'inbox', 'press', 'staff', 'records', 'expiring', 'squad?tab=tactic', 'squad?tab=dynamics', 'squad?tab=training', 'squad?tab=youth',
    'transfers?tab=scout', 'transfers?tab=offers', 'transfers?tab=lists', 'competition', 'club', 'club?tab=career', 'club?tab=finance', 'club?tab=facilities',
  ]) {
    await page.goto(`./#/game/${path}`);
    await page.waitForTimeout(300);
    await expectClean(page, path);
  }
  await page.goto('./#/game/club?tab=game');
  await expect(page.getByTestId('census-pack')).toHaveText(/^\d+$/);
  await expect(page.getByTestId('data-version')).not.toHaveText('…');
  await expect(page.getByTestId('data-measure')).toHaveCount(0);
  await expectClean(page, 'kulüp · oyun');
});

test('İngilizce oyuncu ve kural ekranları da temiz; kaynak ve lisans teşekkürü yalnız Ayarlar’da', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('./');
  await page.getByTestId('menu-settings').click();
  const credit = page.getByTestId('settings-data');
  await expect(credit).toContainText('CC BY-SA 4.0');
  await expect(credit).toContainText('Vikipedi');
  const licence = page.getByTestId('settings-licence-link');
  const wiki = page.getByTestId('settings-wiki-link');
  await expect(licence).toHaveAttribute('href', 'https://creativecommons.org/licenses/by-sa/4.0/deed.tr');
  await expect(wiki).toHaveAttribute('href', 'https://tr.wikipedia.org/');
  for (const link of [licence, wiki]) expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  // Hakkında yazısı hemen altındaki veri bölümüyle çelişmez.
  await expect(page.locator('body')).not.toContainText(/kurgudur|tohumdan üretilir/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  // Gerçek isim anahtarı yerinde.
  await expect(page.getByTestId('names-mode')).toBeVisible();

  await page.getByTestId('settings-language').getByRole('radio', { name: 'English' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(credit).toContainText('CC BY-SA 4.0');
  await expect(licence).toHaveAttribute('href', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en');
  await expect(wiki).toHaveAttribute('href', 'https://en.wikipedia.org/');
  await startGame(page, 'SADE-EN', 0);
  await openRichPlayer(page, 'en');
  await page.getByTestId('tab-attrs').click();
  await expect(page.getByTestId('player-rating')).toBeVisible();
  await expectClean(page, 'player · attributes', 'en');
  await page.goto('./#/game/competition');
  await page.getByTestId('rules-open').click();
  await expect(page.getByTestId('rule-row')).toHaveCount(8);
  await expectClean(page, 'league rules', 'en');
});

test('rakip analizinde önlemin bedeli yazar, hesabın dayanağı (katsayı, ölçüm) yazmaz', async ({ page }) => {
  test.setTimeout(240_000);
  await startGame(page, 'SADE-RAKIP', 4);
  const main = page.locator('[data-testid="today"]').locator('xpath=../..').getByRole('button');
  const analysis = page.getByTestId('rival-analysis');
  let found = 0;
  for (let i = 0; i < 160 && found === 0; i++) {
    await expect(main).toBeEnabled({ timeout: 30_000 });
    const id = await main.getAttribute('data-testid');
    if (id === 'season-next') break;
    if (id !== 'match-start') {
      const before = `${page.url()} ${await page.getByTestId('today').textContent()}`;
      await main.click();
      await expect.poll(async () => `${page.url()} ${await page.getByTestId('today').textContent()}`, { timeout: 30_000 }).not.toBe(before);
      await closeDecision(page);
      continue;
    }
    await page.getByTestId('quick-result').click();
    await expect(page.getByTestId('report')).toBeVisible({ timeout: 30_000 });
    await page.getByRole('link', { name: 'Ana Sayfa' }).click();
    const brief = page.getByTestId('brief-open');
    if ((await brief.getAttribute('aria-expanded')) !== 'true') await brief.click();
    await page.getByTestId('rival-analysis-open').click();
    await expect(analysis.locator('[data-testid="rival-finding"], [data-testid="rival-analysis-none"], [data-testid="rival-analysis-empty"]').first()).toBeVisible();
    found = await analysis.getByTestId('rival-finding').count();
    if (found === 0) await page.keyboard.press('Escape');
  }
  expect(found, 'bulgusu olan rakip analizi').toBeGreaterThan(0);
  await expect(analysis.getByTestId('rival-risk').first()).toHaveText(/\S+: \S+/);
  await expect(analysis.getByTestId('rival-risk-basis')).toHaveCount(0);
  await expectClean(page, 'rakip analizi');
});
