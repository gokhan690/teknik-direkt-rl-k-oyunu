/**
 * Oyun planı ekranları (talimat bölüm 1 ve 4): taktik ekranında diziliş / varyant / plan, plan önizlemesi, faz
 * görünümleri, kilit, geri alma, kayıtlı düzenler (A/B/C) ve tek maçlık plan; canlı maçta tek dokunuşla plan,
 * diziliş değişikliği ve raporda değişiklik dakikası. 360 px genişlikte koşar (playwright.config.ts).
 */

import { expect, test, type Page } from '@playwright/test';
import { closeDecision, openPending } from './karar';

const SHOTS = process.env.E2E_SCREENSHOT_DIR;

async function shot(page: Page, name: string): Promise<void> {
  if (!SHOTS) return;
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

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

const mainButton = (page: Page) => page.locator('[data-testid="today"]').locator('xpath=../..').getByRole('button');

/** İlk maç gününe kadar "Devam et"e basar (maç öncesi ekranında durur). */
async function toFirstMatch(page: Page): Promise<void> {
  for (let i = 0; i < 40; i++) {
    const button = mainButton(page);
    await expect(button).toBeEnabled({ timeout: 30_000 });
    const id = await button.getAttribute('data-testid');
    if (id === 'match-start') return;
    const label = ((await button.textContent()) ?? '').trim();
    if (label !== 'Devam et') {
      await openPending(page);
      continue;
    }
    const before = await page.getByTestId('today').textContent();
    await page.getByTestId('continue').click();
    await expect(page.getByTestId('today')).not.toHaveText(before ?? '', { timeout: 30_000 });
    await closeDecision(page);
  }
  throw new Error('maç gününe ulaşılamadı');
}

async function expectPhoneRules(page: Page, where: string): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), where).toBe(0);
  // Alt sayfanın açılış animasyonu sürerken ölçülen kutu 44'ün azıcık altında çıkabilir (smoke.spec.ts ile aynı): önce animasyon biter.
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity).map((a) => a.finished.catch(() => null))));
  const small = await page.evaluate(() =>
    [...document.querySelectorAll('button, a, select, input:not([type="file"])')]
      .map((el) => ({ rect: el.getBoundingClientRect(), text: (el.textContent ?? '').trim().slice(0, 30) || el.getAttribute('aria-label') || el.tagName }))
      .filter(({ rect }) => rect.width > 0 && rect.height > 0 && (rect.height < 44 || rect.width < 44))
      .map(({ rect, text }) => `${text} (${Math.round(rect.width)}×${Math.round(rect.height)})`),
  );
  expect(small, where).toEqual([]);
}

/** Sahadaki 11 düğmenin erişilebilir adları (mevki: oyuncu). */
async function eleven(page: Page): Promise<string[]> {
  return page.getByTestId('tactic-slot').evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label') ?? ''));
}

test('taktik: diziliş, varyant, plan önizlemesi, faz görünümü, kilit, geri alma, A/B/C düzenleri', async ({ page }) => {
  test.setTimeout(120_000);
  await startGame(page, 'Plan', 'PLAN-EKRAN');
  await page.getByRole('link', { name: 'Kadro' }).click();
  await page.getByTestId('tab-tactic').click();
  await expect(page.getByTestId('tactic-slot')).toHaveCount(11);

  // Ana menüde 22 diziliş kalır.
  await expect(page.getByTestId('formation').locator('option')).toHaveCount(22);
  await page.getByTestId('formation').selectOption({ label: '4-3-3' });
  await expect(page.getByTestId('plan-status')).toContainText('4-3-3 · 6-8-8');

  // Varyantlar 4-3-3 ailesi altında: 6-8-8, 8-8-10, 6-6-8; seçince mevki ve uyum değişir.
  await expect(page.getByTestId('variant-option')).toHaveCount(3);
  await expect(page.getByTestId('variant-option').nth(1)).toContainText('8-8-10');
  await expect(page.getByTestId('variant-option').nth(1).getByTestId('variant-fit')).toBeVisible();
  await page.getByTestId('variant-option').nth(2).click();
  await expect(page.getByTestId('plan-status')).toContainText('6-6-8');
  await expect(page.getByTestId('variant-option').nth(2)).toHaveAttribute('aria-checked', 'true');
  await shot(page, 'p01-varyant');

  // Atak: önizleme hangi görevlerin değiştiğini ve en büyük riski gösterir; uygulanınca kimse yer değiştirmez.
  const before = await eleven(page);
  await page.getByTestId('plan-option').nth(1).click();
  await expect(page.getByTestId('plan-sheet')).toBeVisible();
  await expect(page.getByTestId('plan-preview-count')).toBeVisible();
  await expect(page.getByTestId('plan-preview-risk')).toBeVisible();
  await expect(page.getByTestId('plan-actors').first()).toBeVisible();
  await expectPhoneRules(page, 'Plan önizlemesi');
  await shot(page, 'p02-onizleme');
  await page.getByTestId('plan-apply').click();
  await expect(page.getByTestId('plan-sheet')).toHaveCount(0);
  await expect(page.getByTestId('plan-status')).toHaveText('4-3-3 · 6-6-8 · Atak');
  expect(await eleven(page)).toEqual(before);

  // Faz görünümleri ve oyuncuya dokununca hücum hedefi / kapattığı bölge.
  await page.getByTestId('plan-phase').getByRole('radio', { name: 'Top bizde' }).click();
  await page.getByTestId('tactic-slot').nth(9).click();
  await expect(page.getByTestId('slot-info')).toBeVisible();
  // Dokununca "yerine kim" listesi açılır; hedef ve bölge yazısı ayarlar bölümünde, sahadaki işaretleri sayfa kapanınca görünür.
  await expect(page.getByTestId('slot-candidate').first()).toBeVisible();
  await page.getByTestId('slot-edit').click();
  await expect(page.getByTestId('slot-attack')).not.toHaveText('');
  await expect(page.getByTestId('slot-cover')).not.toHaveText('');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('phase-overlay')).toBeVisible();
  await shot(page, 'p03-top-bizde');
  for (const phase of ['Top rakipte', 'Geçiş', 'Diziliş']) {
    await page.getByTestId('plan-phase').getByRole('radio', { name: phase }).click();
    await expect(page.getByTestId('plan-phase').getByRole('radio', { name: phase })).toHaveAttribute('aria-checked', 'true');
  }
  await expectPhoneRules(page, 'Taktik · plan');

  // Kilit ve elle değişiklik: "Özel" görünür; geri al planı geri getirir.
  await page.getByTestId('tactic-slot').nth(9).click();
  await page.getByTestId('slot-lock-toggle').click();
  await expect(page.getByTestId('slot-locked')).toHaveCount(1);
  await page.getByTestId('slot-edit').click();
  await page.getByTestId('mv-run').locator('[aria-checked="false"]').first().click();
  await expect(page.getByTestId('plan-status')).toContainText('Özel');
  await page.keyboard.press('Escape');
  await page.getByTestId('plan-undo').click();
  await expect(page.getByTestId('plan-status')).toHaveText('4-3-3 · 6-6-8 · Atak');

  // Kayıtlı düzenler: A 4-3-3 Atak, B 4-3-3 Rölanti, C 5-4-1 Defans.
  const rows = page.getByTestId('preset-row');
  await rows.nth(0).getByTestId('preset-save').click();
  await expect(rows.nth(0).getByTestId('preset-state')).toHaveText('4-3-3 · 6-6-8 Atak');
  // Rölanti: kilitli görev korunur, önizlemede "değişmez" yazar; uygulanınca çakışma ve önerilen çözüm görünür.
  await page.getByTestId('plan-option').nth(3).click();
  await expect(page.getByTestId('plan-preview-locked')).toHaveCount(1);
  await page.getByTestId('plan-apply').click();
  await expect(page.getByTestId('plan-status')).toHaveText('4-3-3 · 6-6-8 · Rölanti · Özel');
  await expect(page.getByTestId('plan-conflict')).not.toHaveCount(0);
  await expect(page.getByTestId('plan-fix-text')).toBeVisible();
  await shot(page, 'p04a-cakisma');
  await page.getByTestId('plan-fix').first().click();
  await expect(page.getByTestId('plan-conflict')).toHaveCount(0);
  await expect(page.getByTestId('plan-status')).toHaveText('4-3-3 · 6-6-8 · Rölanti');
  await expect(page.getByTestId('slot-locked')).toHaveCount(0);
  await rows.nth(1).getByTestId('preset-save').click();
  await expect(rows.nth(1).getByTestId('preset-state')).toHaveText('4-3-3 · 6-6-8 Rölanti');
  await page.getByTestId('formation').selectOption({ label: '5-4-1' });
  await page.getByTestId('plan-option').nth(2).click();
  await page.getByTestId('plan-apply').click();
  await rows.nth(2).getByTestId('preset-save').click();
  await expect(rows.nth(2).getByTestId('preset-state')).toHaveText('5-4-1 Defans');

  // A yalnızca bu maç için: kalıcı taktik 5-4-1 kalır; tek maçlık plan kaldırılabilir.
  await rows.nth(0).getByTestId('preset-once').click();
  await expect(page.getByTestId('plan-once-note')).toContainText('4-3-3 · 6-6-8 Atak');
  await expect(page.getByTestId('plan-status')).toHaveText('5-4-1 · Defans');
  await shot(page, 'p04-duzenler');
  await page.getByTestId('plan-clear-once').click();
  await expect(page.getByTestId('plan-once-note')).toHaveCount(0);

  // 4-1-2-3 ile 4-3-3'ün benzerliği ekranda söylenir.
  await page.getByTestId('formation').selectOption({ label: '4-1-2-3' });
  await expect(page.getByTestId('plan-twin')).toContainText('4-3-3');
  await expectPhoneRules(page, 'Taktik · 4-1-2-3');
});

test('canlı maç: tek maçlık plan, tek dokunuşla plan, diziliş değişikliği, devrede plan, raporda dakika', async ({ page }) => {
  test.setTimeout(240_000);
  await startGame(page, 'Canlı Plan', 'PLAN-CANLI');
  await toFirstMatch(page);
  await expect(page.getByTestId('pre-plan')).toBeVisible();

  // Maç öncesi: yalnızca bu maç için Rölanti.
  await page.getByTestId('pre-plan-option').nth(3).click();
  await expect(page.getByTestId('plan-preview-risk')).toBeVisible();
  await page.getByTestId('plan-apply-once').click();
  await expect(page.getByTestId('pre-plan-once')).toContainText('Rölanti');
  await shot(page, 'p05-mac-oncesi-plan');

  await page.getByTestId('match-start').click();
  await expect(page.getByTestId('live-match')).toBeVisible();
  await page.getByTestId('match-speed').getByRole('radio', { name: '4×' }).click();
  await expect(page.getByTestId('commentary').locator('li').nth(3)).toBeVisible({ timeout: 30_000 });
  await page.getByTestId('match-toggle').click();
  await expect(page.getByTestId('match-toggle')).toHaveText('Devam ettir');

  // Duraklatılmışken tek dokunuşla Atak: değişen görevler ve dakika görünür.
  await page.getByTestId('tab-lineup').click();
  await page.getByTestId('plan-fold').click();
  await expect(page.getByTestId('live-plan-status')).toContainText('Rölanti');
  await page.getByTestId('live-plan-option').nth(1).click();
  await expect(page.getByTestId('live-plan-status')).toContainText('Atak');
  await expect(page.getByTestId('live-plan-diff')).toBeVisible();
  await expect(page.getByTestId('plan-changes')).toContainText('Atak');
  await page.getByTestId('live-plan-slot').nth(9).click();
  await expect(page.getByTestId('live-slot-info')).toBeVisible();
  await expectPhoneRules(page, 'Canlı plan');
  await shot(page, 'p06-canli-plan');

  // Diziliş değişikliği: sahadakiler yeni mevkilere dağılır.
  await page.getByTestId('live-shape-open').click();
  await page.getByTestId('live-formation').selectOption({ label: '4-4-2' });
  await page.getByTestId('live-shape-apply').click();
  await expect(page.getByTestId('live-plan-status')).toContainText('4-4-2');
  await expect(page.getByTestId('pitch-player')).toHaveCount(11);
  await expect(page.getByTestId('plan-changes')).toContainText('4-4-2');

  // Devre arası: plan tek dokunuşla (anlatım sekmesinde de).
  await page.getByTestId('match-toggle').click();
  await expect(page.getByTestId('match-second-half')).toBeVisible({ timeout: 90_000 });
  await page.getByTestId('tab-feed').click();
  await expect(page.getByTestId('live-plan-quick')).toBeVisible();
  await page.getByTestId('live-plan-option').nth(2).click();
  await expect(page.getByTestId('live-plan-quick')).toContainText('Defans');
  await shot(page, 'p07-devre-plan');
  await page.getByTestId('match-second-half').click();
  await expect(page.getByTestId('match-finish')).toBeVisible({ timeout: 90_000 });
  await page.getByTestId('match-finish').click();

  // Rapor: maça çıkılan plan ve değişikliklerin dakikası.
  await expect(page.getByTestId('report')).toBeVisible();
  await page.getByTestId('fold-plans').click();
  const changes = page.getByTestId('report-plan-changes');
  await expect(changes).toContainText('Başlangıç');
  await expect(changes).toContainText('Rölanti');
  await expect(changes).toContainText('Atak');
  await expect(changes).toContainText('4-4-2');
  await expect(changes).toContainText('Defans');
  await expect(page.getByTestId('report-rival-plans')).toBeVisible();
  await shot(page, 'p08-rapor-plan');
});
