import { expect, test, type Page } from '@playwright/test';
import { closeDecision, openPending } from './karar';

/**
 * Kadro işlemlerinin ekran karşılığı (360×740): sahada oyuncuya dokununca "yerine kim" listesi, maçta değişiklik listesi,
 * rezerve indirince hata yerine bilgi, gitmiş oyuncunun ekranı ve yabancı sınırı doluyken yer açma yolu.
 */

async function startGame(page: Page, name: string, seed: string, club: number): Promise<void> {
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
  await expect(page.getByTestId('manager')).toHaveText(name, { timeout: 60_000 });
}

const mainButton = (page: Page) => page.locator('[data-testid="today"]').locator('xpath=../..').getByRole('button');

/** İlk maç gününe kadar "Devam et"; maç öncesi ekranında durur. */
async function toFirstMatch(page: Page): Promise<void> {
  for (let i = 0; i < 60; i++) {
    const button = mainButton(page);
    await expect(button).toBeEnabled({ timeout: 30_000 });
    if ((await button.getAttribute('data-testid')) === 'match-start') return;
    if (((await button.textContent()) ?? '').trim() !== 'Devam et') {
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

/** Yatay taşma yok; (alt sayfa açıksa ondaki, değilse) ekrandaki düğmeler en az 44 px yüksek. */
async function expectPhoneRules(page: Page, where: string): Promise<void> {
  const at = await page.evaluate(async () => {
    const dialogs = [...document.querySelectorAll('[role="dialog"]')];
    await Promise.all(dialogs.flatMap((d) => d.getAnimations({ subtree: true })).map((a) => a.finished.catch(() => undefined)));
    const root = dialogs.at(-1) ?? document.getElementById('game-main')!;
    return {
      width: document.documentElement.scrollWidth,
      low: [...root.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().height > 0 && b.getBoundingClientRect().height < 44).map((b) => b.textContent),
    };
  });
  expect(at.width, `${where}: yatay taşma`).toBeLessThanOrEqual(360);
  expect(at.low, `${where}: dokunma hedefi`).toEqual([]);
}

/** Aday satırlarının sırası: mevki etiketi, uygunluk (0-2) ve o mevkideki güç. */
const candidates = (page: Page, testId: string) =>
  page.getByTestId(testId).evaluateAll((rows) =>
    rows.map((row) => ({
      pos: row.firstElementChild!.textContent,
      fam: Number(row.querySelector('[data-testid="candidate-fam"]')!.getAttribute('data-fam')),
      ovr: Number(row.querySelector('[data-testid="candidate-ovr"]')!.textContent),
    })),
  );

test('taktik: oyuncuya tek dokunuş "yerine kim" listesini açar, seçilen sahaya girer; mevki etiketleri örtülmez', async ({ page }) => {
  test.setTimeout(180_000);
  await startGame(page, 'Kadro', 'KADRO-1', 3);
  await page.getByRole('link', { name: 'Kadro', exact: true }).click();
  await page.getByTestId('tab-tactic').click();
  const slot = page.getByTestId('tactic-slot').nth(9);
  await expect(slot).toBeVisible();

  // Hiçbir oyuncunun mevki yazısı başka bir oyuncunun dairesinin altında kalmaz (dizilişte de top bizde / rakipte / geçişte de).
  const covered = () => page.getByTestId('tactic-slot').evaluateAll((slots) => {
    const rects = slots.map((s) => ({
      label: s.querySelector('[data-testid="slot-pos"], [data-testid="slot-misfit"], [data-testid="slot-missing"]')!.getBoundingClientRect(),
      circle: s.firstElementChild!.getBoundingClientRect(),
    }));
    return rects.filter(({ label }, i) =>
      rects.some(({ circle }, j) => i !== j && Math.min(label.right, circle.right) - Math.max(label.left, circle.left) > 1 && Math.min(label.bottom, circle.bottom) - Math.max(label.top, circle.top) > 1)).length;
  });
  for (const phase of ['Top bizde', 'Top rakipte', 'Geçiş', 'Diziliş']) {
    const radio = page.getByTestId('plan-phase').getByRole('radio', { name: phase });
    await radio.click();
    await expect(radio).toHaveAttribute('aria-checked', 'true');
    expect(await covered(), phase).toBe(0);
  }

  await slot.click();
  await expect(page.getByTestId('slot-candidates')).toBeVisible();
  await expectPhoneRules(page, 'yerine kim');
  const list = await candidates(page, 'slot-candidate');
  expect(list.length).toBeGreaterThan(15);
  expect(list.every((c) => c.ovr > 0 && c.fam >= 0 && c.fam <= 2)).toBe(true);
  // Şu an oynayan işaretlidir ve yeniden seçilemez.
  await expect(page.getByTestId('slot-candidate').and(page.locator(':disabled'))).toHaveCount(1);
  // İlk 11'de olmayan ilk aday seçilir: sayfa kapanır, sahadaki ad değişir.
  const pick = page.getByTestId('slot-candidate').filter({ hasNotText: 'İlk 11' }).and(page.locator(':enabled')).first();
  const name = ((await pick.locator('span.block').first().textContent()) ?? '').trim();
  await pick.click();
  await expect(page.getByTestId('slot-candidates')).toHaveCount(0);
  await expect(slot).toContainText(name.replace(/^\S+\. /, ''));
  // Ayarlar ikinci bölümde.
  await slot.click();
  await expect(page.getByTestId('slot-info')).toContainText(name);
  await page.getByTestId('slot-edit').click();
  await expect(page.getByTestId('role')).toBeVisible();
  await expect(page.getByTestId('slot-candidates')).toHaveCount(0);
  await expectPhoneRules(page, 'görev ve ayarlar');
});

test('rezerve indirince hata değil bilgi çıkar; eski adres rezervi gösterir, olmayan oyuncu açıkça söylenir', async ({ page }) => {
  test.setTimeout(180_000);
  await startGame(page, 'Kadro', 'KADRO-2', 3);
  await page.getByRole('link', { name: 'Kadro', exact: true }).click();
  const reserves = page.getByTestId('squad-reserve').getByTestId('player-row');
  await expect(page.getByTestId('squad-summary')).toHaveText(/^\d+ oyuncu/);
  const before = await reserves.count();
  await page.getByTestId('player-row').nth(14).click();
  await expect(page.getByTestId('player-action')).toBeVisible();
  const url = page.url();
  const name = ((await page.locator('h1').first().textContent()) ?? '').trim();
  await page.getByTestId('tab-deal').click();
  await page.getByTestId('demote-reserve').click();
  await expect(page.getByTestId('notice')).toHaveText(`${name} rezerve indirildi.`);
  await expect(page).toHaveURL(/\/game\/squad/);
  await expect(reserves).toHaveCount(before + 1);
  await expect(page.getByRole('alert')).toHaveCount(0);

  // Rezerv sayfası: transfer işleminin neden olmadığı yazar.
  await reserves.first().click();
  await expect(page.getByTestId('reserve-no-deal')).toContainText('satılamaz');
  await expectPhoneRules(page, 'rezerv');
  await page.keyboard.press('Escape');

  // Oyuncunun eski adresi "Yükleniyor…"da kalmaz.
  await page.goto(url);
  await expect(page.getByTestId('player-gone')).toContainText('rezerv');
  await expectPhoneRules(page, 'rezervdeki oyuncu');
  await page.getByTestId('player-gone-squad').click();
  await expect(page.getByTestId('squad-summary')).toBeVisible();
  await page.goto('./#/game/player/9999999');
  await expect(page.getByTestId('player-gone')).toBeVisible();
  await expect(page.getByTestId('player-gone-squad')).toHaveCount(0);
  await page.getByTestId('player-gone-back').click();
  await expect(page.getByTestId('squad-summary')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('maçta değişiklik: adayın o mevkideki gücü ve uygunluğu yazar, saha oyuncusu çıkarken kaleci sondadır', async ({ page }) => {
  test.setTimeout(300_000);
  await startGame(page, 'Kadro', 'KADRO-3', 3);
  await toFirstMatch(page);
  await page.getByTestId('match-start').click();
  const toggle = page.getByTestId('match-toggle');
  await expect(toggle).toHaveText('Duraklat');
  // Duraklat düğmesinde oynat üçgeni değil iki çubuk var.
  const icon = await toggle.locator('path').getAttribute('d');
  await toggle.click();
  await expect(toggle).not.toHaveText('Duraklat');
  expect(await toggle.locator('path').getAttribute('d')).not.toBe(icon);

  await page.getByTestId('tab-lineup').click();
  for (const slot of [3, 10]) {
    await page.getByTestId('pitch-player').nth(slot).click();
    await expect(page.getByTestId('sub-candidate').first()).toBeVisible();
    await expectPhoneRules(page, 'değişiklik listesi');
    const list = await candidates(page, 'sub-candidate');
    const keepers = list.map((c, i) => (c.pos === 'KL' ? i : -1)).filter((i) => i >= 0);
    expect(keepers.length).toBeGreaterThan(0);
    expect(keepers[0]).toBe(list.length - keepers.length);
    const field = list.filter((c) => c.pos !== 'KL');
    expect(field).toEqual([...field].sort((a, b) => b.fam - a.fam || b.ovr - a.ovr));
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('sub-candidate')).toHaveCount(0);
  }
  // Kaleci çıkarken yedek kaleci başta.
  await page.getByTestId('pitch-player').first().click();
  expect((await candidates(page, 'sub-candidate'))[0]!.pos).toBe('KL');
});

test('yabancı sınırı doluyken "Yer aç" Kadro ekranını yabancı süzgeciyle açar', async ({ page }) => {
  test.setTimeout(240_000);
  // Listenin 4. kulübü 16 yabancıyla başlar; 2. kulüpte A takımın yabancı sayısı 16'dan 15'e indiği için sınır artık dolu değildir.
  await startGame(page, 'Kadro', 'KADRO-4', 3);
  const full = async (): Promise<boolean> => {
    await page.getByRole('link', { name: 'Transfer', exact: true }).click();
    await page.getByTestId('search-filter').click();
    await page.getByTestId('filter-origin').getByRole('radio', { name: 'Yabancı' }).click();
    await page.getByRole('button', { name: 'Uygula' }).click();
    await expect(page.getByTestId('search-count')).toBeVisible({ timeout: 30_000 });
    for (let row = 0; row < 8; row++) {
      await page.getByTestId('player-row').nth(row).click();
      await expect(page.getByTestId('player-action')).toBeVisible();
      if ((await page.getByTestId('foreign-room').count()) > 0) return true;
      await page.goBack();
      await expect(page.getByTestId('search-count')).toBeVisible({ timeout: 30_000 });
    }
    return false;
  };
  expect(await full(), 'yabancı sınırı dolu kulüp').toBe(true);
  await expect(page.getByTestId('player-action-reason')).toContainText('rezerve indirirsen yer açılır');
  await expectPhoneRules(page, 'yabancı sınırı dolu');
  await page.getByTestId('foreign-room').click();
  await expect(page.getByTestId('filter-strip')).toContainText('Yalnızca yabancı oyuncular');
  const summary = (await page.getByTestId('squad-summary').textContent()) ?? '';
  const [, shown, total] = /Filtreye uyan (\d+) \(kadroda (\d+) oyuncu\)/.exec(summary) ?? [];
  const count = /yabancı (\d+)\/\d+/.exec(summary)?.[1];
  expect(shown, summary).toBe(count);
  expect(Number(total)).toBeGreaterThan(Number(shown));
  await page.getByTestId('filter-strip-clear').click();
  await expect(page.getByTestId('squad-summary')).toHaveText(new RegExp(`^${total} oyuncu`));
});
