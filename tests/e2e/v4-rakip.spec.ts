import { expect, test, type Locator, type Page } from '@playwright/test';
import { closeDecision, openPending } from './karar';

/** Yeni oyun: ad + tohum → kulüp seçimi → yalnız kulübün ülkesi → oyun (smoke.spec.ts ile aynı yol). */
async function startGame(page: Page, name: string, seed: string, club = 4): Promise<void> {
  await page.goto('./');
  await page.getByTestId('menu-new').click();
  await page.getByTestId('manager-name').fill(name);
  await page.getByTestId('seed').fill(seed);
  await page.getByTestId('to-clubs').click();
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

async function expectNoHorizontalScroll(page: Page): Promise<void> {
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(360);
}

/**
 * Alt sayfadaki görünen düğmeler en az 44×44 px. Sayfa açılırken dönüşüm (transform) animasyonu sürer; o sırada ölçülen
 * kutu geçici olarak küçük çıkar (kırılgan koşuda 44'e yuvarlanan 43,x). Bu yüzden önce animasyonların bitmesi beklenir.
 */
async function expectSheetTouchTargets(page: Page): Promise<void> {
  const small = await page.evaluate(async () => {
    const dialogs = [...document.querySelectorAll('[role="dialog"]')];
    await Promise.all(dialogs.flatMap((d) => d.getAnimations({ subtree: true })).map((a) => a.finished.catch(() => undefined)));
    return [...document.querySelectorAll('[role="dialog"] button')]
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.width > 0 && r.height > 0 && (r.width < 44 || r.height < 44))
      .map((r) => `${r.width.toFixed(2)}×${r.height.toFixed(2)}`);
  });
  expect(small).toEqual([]);
}

/** Taktik ekranındaki talimatın seçili seçeneği: Segment sırası kanat kapatma, yüklenilen kanat ve hücum yönünde 0'dan, ötekilerde 1'den başlar. */
function instructionOption(page: Page, field: string, value: number): Locator {
  const zeroBased = field === 'guard' || field === 'flank' || field === 'focus';
  return page.getByTestId(`instruction-${field}`).getByRole('radio').nth(zeroBased ? value : value - 1);
}

async function openTactics(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Kadro' }).click();
  await page.getByTestId('tab-tactic').click();
  await expect(page.getByTestId('tactics')).toBeVisible();
}

/** Ana sayfadaki maç önü rakip kartından rakip analizini açar (normal kullanıcı yolu). */
async function openAnalysis(page: Page): Promise<Locator> {
  await page.getByRole('link', { name: 'Ana Sayfa' }).click();
  // Maç hazırlığı kapalı satırdadır; önce o açılır.
  const brief = page.getByTestId('brief-open');
  if ((await brief.getAttribute('aria-expanded')) !== 'true') await brief.click();
  await page.getByTestId('rival-analysis-open').click();
  const sheet = page.getByTestId('rival-analysis');
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('[data-testid="rival-finding"], [data-testid="rival-analysis-none"], [data-testid="rival-analysis-empty"]').first()).toBeVisible();
  return sheet;
}

test('rakip analizi: bulgular gözlem sayısıyla gelir, önlem yalnızca "uygula" ile taktiğe yazılır', async ({ page }) => {
  test.setTimeout(180_000);
  await startGame(page, 'Rakip', 'RAKIP-1');

  // En az bir lig haftası oynansın (rakibin geçmişi olsun) ve analizde bulgu çıkana kadar maç maç ilerle.
  let played = 0;
  let sheet: Locator | null = null;
  for (let i = 0; i < 120 && sheet === null; i++) {
    const stop = await step(page);
    if (stop === 'season') break;
    if (stop !== 'match') continue;
    played++;
    const candidate = await openAnalysis(page);
    if ((await candidate.getByTestId('rival-finding').count()) > 0) sheet = candidate;
    else await page.keyboard.press('Escape');
  }
  expect(played).toBeGreaterThan(0);
  expect(sheet).not.toBeNull();
  const analysis = sheet!;

  // Her bulguda gözlem sayısı, önlem ve risk; en çok üç bulgu.
  const findings = analysis.getByTestId('rival-finding');
  const count = await findings.count();
  expect(count).toBeGreaterThan(0);
  expect(count).toBeLessThanOrEqual(3);
  for (let i = 0; i < count; i++) {
    const row = findings.nth(i);
    await expect(row.getByTestId('rival-finding-obs')).toHaveText(/\d+ maç/);
    await expect(row.getByTestId('rival-measure')).toBeVisible();
    await expect(row.getByTestId('rival-risk')).toBeVisible();
    // Tek ayarla uygulanabilen önlemde "uygula" düğmesi, uygulanamayanda elle yapılacağını söyleyen not vardır; ikisi birden ya da hiçbiri olmaz.
    await expect(row.getByTestId('rival-apply').or(row.getByTestId('rival-manual'))).toHaveCount(1);
  }
  expect(await findings.getByTestId('rival-apply').count()).toBeGreaterThan(0);
  // Takvim yükü: rakip lig maçı oynadıysa dinlenme günü yazar.
  await expect(analysis.getByTestId('rival-load')).toContainText(/\d+/);
  await expectNoHorizontalScroll(page);
  await expectSheetTouchTargets(page);

  // Uygulanacak önlem: yardımcının önerdiği (varsa), yoksa uygulanmamış ilk önlem.
  const suggested = findings.filter({ has: page.getByTestId('rival-suggest') });
  const target = ((await suggested.count()) > 0 ? suggested : findings).getByTestId('rival-apply').and(page.locator(':enabled')).first();
  await expect(target).toBeEnabled();
  const field = (await target.getAttribute('data-field')) ?? '';
  const value = Number(await target.getAttribute('data-value'));
  expect(field).not.toBe('');

  // Analizi açmak ve öneriyi görmek taktiği değiştirmez.
  await page.keyboard.press('Escape');
  await openTactics(page);
  await expect(instructionOption(page, field, value)).toHaveAttribute('aria-checked', 'false');

  // Kullanıcı açıkça "uygula"ya basınca yalnızca adı geçen ayar değişir.
  const again = await openAnalysis(page);
  const apply = again.locator(`[data-testid="rival-apply"][data-field="${field}"]`);
  await expect(apply).toBeEnabled();
  await apply.click();
  await expect(apply).toBeDisabled();
  await expectNoHorizontalScroll(page);
  await page.keyboard.press('Escape');
  await openTactics(page);
  await expect(instructionOption(page, field, value)).toHaveAttribute('aria-checked', 'true');
  await expectNoHorizontalScroll(page);
});
