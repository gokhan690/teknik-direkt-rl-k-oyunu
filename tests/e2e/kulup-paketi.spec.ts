/**
 * Kulüp yönetimi: personel sözleşmesi ve sportif direktör, ülke + mevki + yaş süzgeçli gözlem, borcun yapılandırılması ve erken
 * ödemenin hedefi, mali ceza (uyarı, transfer yasağı, silinen puan). 360 px genişlikte koşar.
 */

import { expect, test, type Page } from '@playwright/test';
import { encodeSaveFile, serializeGame, type GameState } from '../../src/engine';
import { L } from '../../src/engine/finance/ledger';
import { ROLE } from '../../src/engine/staff/staff';
import { newGame, playUntilSeason } from '../../src/engine/testkit';

const SHOTS = process.env.E2E_SCREENSHOT_DIR;

async function shot(page: Page, name: string): Promise<void> {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, name).toBe(0);
  if (!SHOTS) return;
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
}

/** Görünen bütün düğmeler ve seçim kutuları en az 44 px (alt sayfanın açılış animasyonu bitince ölçülür). */
async function expectTouchTargets(page: Page, where: string): Promise<void> {
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity).map((a) => a.finished.catch(() => null))));
  const small = await page.evaluate(() =>
    [...document.querySelectorAll('button, a, select')]
      .map((el) => ({ rect: el.getBoundingClientRect(), text: (el.textContent ?? '').trim().slice(0, 30) }))
      .filter(({ rect }) => rect.width > 0 && rect.height > 0 && (rect.height < 44 || rect.width < 44))
      .map(({ rect, text }) => `${text} (${Math.round(rect.width)}×${Math.round(rect.height)})`),
  );
  expect(small, where).toEqual([]);
}

async function open(page: Page, game: GameState): Promise<void> {
  await page.goto('./#/saves');
  await page.getByTestId('import-input').setInputFiles({ name: 'kayit.tdsave', mimeType: 'application/json', buffer: Buffer.from(encodeSaveFile(serializeGame(game)), 'utf8') });
  await expect(page.getByTestId('notice')).toContainText('içe aktarıldı');
  await page.getByTestId('slot').first().click();
  await page.getByTestId('slot-load').click();
  await expect(page).toHaveURL(/#\/game\//);
}

const go = (page: Page, hash: string) => page.evaluate((h) => { window.location.hash = h; }, hash);

test('personel: sözleşme yenilenir, başka kulübün teklifi yanıtlanır, sportif direktör öneri hazırlar', async ({ page }) => {
  test.setTimeout(90_000);
  const game = newGame('personel-ekran', 4);
  const club = game.clubs[4]!;
  const [first, second] = club.staff.filter((s) => s.role === ROLE.coach);
  first!.until = game.season + 1;
  game.staffBids.push({ staff: second!.id, club: 5, fee: 40_000, wage: second!.wage + 500, until: game.today + 20 });
  await open(page, game);
  await go(page, '#/game/staff');
  const coaches = page.getByTestId(`staff-role-${ROLE.coach}`);
  const row = coaches.getByTestId('staff-row').filter({ hasText: `${first!.first} ${first!.last}` });
  await expect(row).toContainText(String(game.season + 1));
  await shot(page, 'k01-personel');

  await row.click();
  await expect(page.getByTestId('staff-attrs')).toBeVisible();
  await expectTouchTargets(page, 'personel sayfası');
  await shot(page, 'k02-sozlesme');
  await page.getByTestId('staff-renew-3').click();
  await expect(page.getByTestId('staff-sheet')).not.toContainText(`${game.season + 1}`);
  await page.keyboard.press('Escape');
  await expect(row).not.toContainText(String(game.season + 1));

  // Gelen teklif: maaşını eşitleyince kalır, teklif düşer.
  await coaches.getByTestId('staff-row').filter({ hasText: `${second!.first} ${second!.last}` }).click();
  await expect(page.getByTestId('staff-bid')).toContainText('bu kişiyi istiyor');
  await shot(page, 'k03-teklif');
  await page.getByTestId('staff-bid-match').click();
  await expect(page.getByTestId('staff-bid')).toHaveCount(0);
  await page.keyboard.press('Escape');

  // Sportif direktör işe alınır; önerileri ayrı ekranda, satın alma düğmesi yok.
  await page.getByTestId(`staff-find-${ROLE.director}`).click();
  await page.getByTestId('staff-candidate').first().click();
  await page.getByTestId('staff-hire-2').click();
  await page.getByTestId('staff-director').click();
  await expect(page.getByTestId('director')).toBeVisible();
  await expect(page.getByTestId('director-need').first()).toBeVisible();
  await expectTouchTargets(page, 'sportif direktör');
  await shot(page, 'k04-direktor');
});

test('gözlem: ülke, mevki ve yaş süzgeciyle arama başlar, ölçütleri görevde yazar', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, newGame('gozlem-ekran', 4));
  await go(page, '#/game/transfers?tab=scout');
  await expect(page.getByTestId('scouting')).toBeVisible();
  await page.getByTestId('scout-filter-open').click();
  // Ölçüt seçilmeden arama başlamaz.
  await expect(page.getByTestId('scout-filter-start')).toBeDisabled();
  const days = page.getByTestId('scout-filter-days');
  const anywhere = await days.textContent();
  const nation = page.getByTestId('scout-filter-nation');
  const name = (await nation.locator('option').nth(1).textContent()) ?? '';
  await nation.selectOption({ index: 1 });
  await expect(days).not.toHaveText(anywhere ?? '');
  await page.getByTestId('scout-filter-age').getByRole('radio', { name: '≤21' }).click();
  await expectTouchTargets(page, 'gözlem süzgeci');
  await shot(page, 'k05-gozlem-suzgeci');
  await page.getByTestId('scout-filter-start').click();
  await expect(page.getByTestId('scout-filter')).toHaveCount(0);
  await expect(page.getByTestId('scout-mission-filter')).toContainText(name);
  await expect(page.getByTestId('scout-mission-filter')).toContainText('21');
  await shot(page, 'k06-gozlem-gorevi');
});

test('kulüp borcu: vade uzatılır, sezonda bir kez; erken ödemenin hedefi seçilir ve etkisi önceden yazar', async ({ page }) => {
  test.setTimeout(90_000);
  const game = newGame('borc-ekran', 4);
  const fin = game.clubs[4]!.fin;
  fin.longDebt = 40_000_000;
  fin.debt = 3_000_000;
  fin.balance = 20_000_000;
  await open(page, game);
  await go(page, '#/game/club?tab=finance');
  await page.getByTestId('finance-part').getByRole('radio', { name: 'Kararlar' }).click();
  await expect(page.getByTestId('debt-plan-0')).toContainText('bugünkü plan');
  await expect(page.getByTestId('debt-plan-pick-0')).toHaveCount(0);
  await expectTouchTargets(page, 'ödeme planları');
  await shot(page, 'k07-borc-planlari');
  await page.getByTestId('debt-plan-pick-1').click();
  await expect(page.getByTestId('debt-plan-sheet')).toBeVisible();
  await shot(page, 'k08-vade-uzatma');
  await page.getByTestId('debt-plan-confirm').click();
  await expect(page.getByTestId('debt-plan-sheet')).toHaveCount(0);
  await expect(page.getByTestId('debt-plan-1')).toContainText('bugünkü plan');
  // Aynı sezonda ikinci değişiklik yok.
  await expect(page.getByTestId('debt-plan-pick-0')).toBeDisabled();
  await expect(page.getByTestId('debt-plan-pick-2')).toBeDisabled();

  // Erken ödeme: yalnız uzun vadeli borca gider, banka kredisi durur.
  const preview = page.getByTestId('repay-preview');
  await expect(preview).toBeVisible();
  const both = await preview.textContent();
  const debt = await page.getByTestId('debt').textContent();
  await page.getByTestId('repay-target').getByRole('radio').nth(2).click();
  await expect(preview).not.toHaveText(both ?? '');
  await page.getByTestId('loan-repay').click();
  await expect(page.getByTestId('debt')).toHaveText(debt ?? '');
  await shot(page, 'k09-erken-odeme');
});

test('mali ceza: gelen kutusu ve Mali ekranı uyarır; yasakta alım kapalıdır, silinen puan tabloda ayrı yazar', async ({ page }) => {
  test.setTimeout(150_000);
  // İki sezon üst üste maaşı gelirini aşan kulüp: üçüncü aşımın cezası devirde kendi kuralıyla kesilir.
  const game = newGame('ceza-ekran', 4);
  const club = game.clubs[4]!;
  club.fin.breach = 2;
  club.fin.balance = 80_000_000;
  const next = game.season + 1;
  while (game.season < next) {
    club.fin.ledger[L.wages] = 900_000_000;
    club.board.confidence = 70;
    playUntilSeason(game, next);
  }
  expect([club.fin.breach, club.fin.ban, club.fin.points]).toEqual([3, 1, 9]);
  await open(page, game);
  await go(page, '#/game/club?tab=finance');
  await expect(page.getByTestId('penalty-ban')).toBeVisible();
  await expect(page.getByTestId('penalty-points')).toContainText('9');
  await expectTouchTargets(page, 'mali ceza');
  await shot(page, 'k10-mali-ceza');

  await go(page, '#/game/competition');
  await expect(page.getByTestId('table-deducted')).toHaveCount(1);
  await expect(page.getByTestId('table-deducted')).toContainText('−9');
  await shot(page, 'k11-silinen-puan');

  await go(page, '#/game/transfers');
  await expect(page.getByTestId('transfer-ban').first()).toBeVisible();
  await shot(page, 'k12-transfer-yasagi');
  const target = game.players.find((p) => p.clubId !== null && p.clubId !== club.id && p.loan === null && p.pre === null)!;
  await go(page, `#/game/player/${target.id}`);
  await expect(page.getByText('Transfer yasağı', { exact: false }).first()).toBeVisible();
  await shot(page, 'k13-yasakli-oyuncu');
});
