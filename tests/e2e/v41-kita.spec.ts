import { expect, test, type Page } from '@playwright/test';
import { KITA_KUPALARI } from './gomuluAdlar';
import { closeDecision, openPending, upToDate } from './karar';

/**
 * V4.1 kıta kupası ve takvim ekranları (D11.5), 360×740, normal kullanıcı yolundan: kupa kural sayfası (kaynak ve
 * "Tahmin" yazısı olmadan) ve ön eleme kapsamı, lig aşamasından sonra kıta kayıt listesi ve Taktik ekranındaki
 * kıta listesi notu, ertelenen lig maçlarının puan tablosunda, fikstürde ve (kullanıcının maçıysa) gelen kutusunda
 * görünmesi. Altı ülkeli dünya, en güçlü kulüp (smoke.spec.ts kupa testiyle aynı başlangıç).
 */

async function startGame(page: Page, name: string, seed: string, club = 0): Promise<void> {
  await page.goto('./');
  await page.getByTestId('menu-new').click();
  await page.getByTestId('manager-name').fill(name);
  await page.getByTestId('seed').fill(seed);
  await page.getByTestId('to-clubs').click();
  await page.getByTestId('club-choice').nth(club).click();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('manager')).toHaveText(name);
}

const mainButton = (page: Page) => page.locator('[data-testid="today"]').locator('xpath=../..').getByRole('button');

async function step(page: Page): Promise<'match' | 'season' | 'day'> {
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

async function openCup(page: Page, name: string): Promise<void> {
  await page.getByRole('link', { name: 'Müsabaka' }).click();
  await page.getByTestId('comp-picker').click();
  await page.getByTestId('cup-option').filter({ hasText: name }).click();
  await expect(page.getByTestId('cup-view')).toBeVisible();
}

test('kıta kupası: kural sayfası ve kapsam, kıta listesi, Taktik notu, ertelenen maçlar', async ({ page }) => {
  test.setTimeout(420_000);
  await startGame(page, 'Kıta', 'E2E-KUPA');

  // Kupa kural sayfası: başlıklar ve ön eleme kapsamı; kuralın kaynağı, okuma günü ve kesinliği yazılmaz.
  await openCup(page, KITA_KUPALARI[0]!);
  await page.getByTestId('cup-rules-open').click();
  const sheet = page.getByTestId('cup-rules-sheet');
  await expect(sheet).toBeVisible();
  expect(await sheet.getByTestId('cup-rule-row').count()).toBeGreaterThan(0);
  for (const id of ['cup-rule-status', 'cup-rule-row-source', 'cup-rule-source']) await expect(sheet.getByTestId(id)).toHaveCount(0);
  await expect(sheet).not.toContainText(/kaynak|tahmin|okundu/i);
  // Oyunun gerçekten farklı uyguladığı başlıkta kısa fark cümlesi durur.
  await expect(sheet.locator('[data-testid="cup-rule-diff"][data-rule="tie"]')).toContainText('Gerçekten farkı');
  await expect(sheet.getByTestId('cup-coverage')).toBeVisible();
  expect(await sheet.getByTestId('cup-coverage-cup').count()).toBeGreaterThan(0);
  await noOverflow(page, 'kupa kural sayfası');
  await page.keyboard.press('Escape');

  // Lig aşamasının kurası ve kıta listesi eylülde; oraya kadar oyna.
  for (let i = 0; i < 90 && !(await page.getByTestId('today').textContent())?.includes('Eylül'); i++) await step(page);
  await openCup(page, KITA_KUPALARI[0]!);
  const euro = page.getByTestId('euro-list');
  await expect(euro).toBeVisible();
  await euro.getByRole('button').first().click();
  await expect(page.getByTestId('euro-list-row')).not.toHaveCount(0);
  await expect(page.getByTestId('euro-list-toggle').first()).toHaveAttribute('aria-label', /\S+ \S+: /);
  await noOverflow(page, 'kıta kayıt listesi');

  // Taktik ekranı: sıradaki maç kıta maçıyken kıta listesinin durumu (açık / kapalı, kaç kişi) yazılı. Not yalnızca
  // sıradaki maç kıta kupasındayken çıkar; ona kadar gün gün ilerle.
  for (let i = 0; i < 30; i++) {
    await page.getByRole('link', { name: 'Kadro' }).click();
    await page.getByTestId('tab-tactic').click();
    await upToDate(page.getByTestId('tactics'));
    if ((await page.getByTestId('blocked-euro').count()) > 0) break;
    // Maç günü ilk adım maç öncesi ekranına götürür; maçı aynı turda oynat ki gün ilerlesin. Maç ekranı yüklenince ana düğme
    // 'match-start' olur: URL değişir değişmez okunursa eski düğme görülür, maç oynanmadan Kadro'ya dönülür ve döngü aynı
    // günde takılırdı (kırılgan koşuda 30 tur 5 Eylül'de kaldı). Bu yüzden düğmenin dönüşmesi beklenir.
    const pendingMatch = ((await mainButton(page).textContent()) ?? '').trim() !== 'Devam et';
    await step(page);
    if (pendingMatch) {
      await expect(mainButton(page)).toHaveAttribute('data-testid', 'match-start');
      await step(page);
    }
  }
  await expect(page.getByTestId('blocked-euro')).toBeVisible();
  await expect(page.getByTestId('blocked-euro')).toContainText(/\d/);
  if ((await page.getByTestId('blocked-toggle').count()) > 0) {
    await page.getByTestId('blocked-toggle').click();
    await expect(page.getByTestId('blocked-reason').first()).not.toBeEmpty();
  }
  await noOverflow(page, 'taktik · kıta listesi');

  // Ertelenen lig maçları: puan tablosunda eksik maç işareti ve açıklaması.
  await page.getByRole('link', { name: 'Müsabaka' }).click();
  await page.getByTestId('comp-picker').click();
  await page.getByTestId('comp-option').first().click();
  // Ertelenen maç oynanınca işaret kalkar: tablo ekranında kalıp gün gün ilerlenir (alt şerit her ekranda).
  // Her adımda tablonun o güne ait hali beklenir; işaret ile açıklaması tek bakışta, birlikte okunur.
  const inHand = async (): Promise<{ marks: number; note: number }> => {
    await upToDate(page.getByTestId('league-table'));
    return page.evaluate(() => ({
      marks: document.querySelectorAll('[data-testid="table-inhand"]').length,
      note: document.querySelectorAll('[data-testid="table-inhand-note"]').length,
    }));
  };
  let seen = await inHand();
  for (let i = 0; i < 45 && seen.marks === 0; i++) {
    // İşaret yoksa açıklaması da olmaz.
    expect(seen.note).toBe(0);
    await step(page);
    // Maç, sezon sonu ve haberler başka ekrana götürür ("Devam et" kendisi geçer): maç oynanır, tabloya dönülür.
    if (!page.url().includes('/game/competition')) {
      if (/\/game\/match/.test(page.url()) && (await page.getByTestId('report').count()) === 0) await step(page);
      await page.getByRole('link', { name: 'Müsabaka' }).click();
      await page.getByRole('tab', { name: 'Puan durumu' }).click();
    }
    seen = await inHand();
  }
  expect(seen.marks).toBeGreaterThan(0);
  expect(seen.note).toBe(1);
  await expect(page.getByTestId('table-inhand')).toHaveCount(seen.marks);
  await expect(page.getByTestId('table-inhand-note')).toBeVisible();
  await noOverflow(page, 'puan tablosu · eksik maç');

  // Fikstür (hafta hafta): ertelenen maç "Yeni tarih" işaretiyle; ekran okuyucuya asıl günü söylenir.
  await page.getByRole('tab', { name: 'Fikstür' }).click();
  await page.getByTestId('fixture-mode').getByRole('radio').nth(1).click();
  await expect(page.getByTestId('round-label')).toBeVisible();
  // Haftanın maçları Worker'dan gelir: liste gelmeden bakılırsa aranan hafta "Yükleniyor…" sanılıp atlanır.
  const list = page.getByTestId('fixture-list');
  await expect(list).toBeVisible();
  const postponed = page.getByTestId('fixture-postponed');
  // Ertelenen maç asıl haftasında listelenir: önce geriye, bulunamazsa ileriye bakılır.
  for (const name of ['Önceki hafta', 'Sonraki hafta']) {
    for (let i = 0; i < 45 && (await postponed.count()) === 0; i++) {
      const move = page.getByRole('button', { name });
      if (await move.isDisabled()) break;
      await move.click();
      await expect(list).toBeVisible();
    }
  }
  expect(await postponed.count()).toBeGreaterThan(0);
  await expect(postponed.first()).toContainText('Yeni tarih');
  await expect(postponed.first()).toContainText(/asıl günü/);
  await noOverflow(page, 'fikstür · ertelenen maç');

  // Kullanıcının kendi maçı ertelendiyse gelen kutusunda "Lig maçın ertelendi" kaydı vardır.
  await page.getByTestId('fixture-mode').getByRole('radio').nth(0).click();
  const mine = await page.getByTestId('fixture-postponed').count();
  test.info().annotations.push({ type: 'ertelenen-kullanici-maci', description: String(mine) });
  if (mine > 0) {
    await page.goto('./#/game/inbox');
    await expect(page.getByTestId('inbox-item').filter({ hasText: 'Lig maçın ertelendi' }).first()).toBeVisible();
    await noOverflow(page, 'gelen kutusu · erteleme');
  }
});
