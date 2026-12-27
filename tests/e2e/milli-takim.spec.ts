/**
 * Milli takım hocalığı (Paket 4): teklif ana ekranda ve gelen kutusunda görünür, kabul edilir; milli maç gününde kadro, ilk 11 ve taktik
 * milli takımındır; maç canlı oynanır, raporu ayrıdır; kulübün taktiği ve son maçı yerinde durur. 360 px genişlikte koşar.
 */

import { expect, test, type Page } from '@playwright/test';
import { createGame, encodeSaveFile, serializeGame, stateProblems, type GameState } from '../../src/engine';
import { addInboxItem } from '../../src/engine/sim/inbox';
import { toYmd } from '../../src/engine/core/gameDate';
import { advance } from '../../src/engine/sim/advance';
import { resolveStop } from '../../src/engine/testkit';
import { closeDecision } from './karar';

const SHOTS = process.env.E2E_SCREENSHOT_DIR;

async function shot(page: Page, name: string): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth), name).toBeLessThanOrEqual(360);
  if (!SHOTS) return;
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

async function open(page: Page, game: GameState): Promise<void> {
  await page.goto('./#/saves');
  await page.getByTestId('import-input').setInputFiles({ name: 'kayit.tdsave', mimeType: 'application/json', buffer: Buffer.from(encodeSaveFile(serializeGame(game)), 'utf8') });
  await expect(page.getByTestId('notice')).toContainText('içe aktarıldı');
  await page.getByTestId('slot').first().click();
  await page.getByTestId('slot-load').click();
  await expect(page).toHaveURL(/#\/game\//);
}

/** İlk milli maçtan bir gün önce, federasyonun teklifi masada olan kayıt. */
function beforeNational(): GameState {
  const game = createGame({ seed: 'milli-ekran', managerName: 'Milli Hoca', clubId: 0, light: true });
  const next = () => Math.min(...game.intl.fixtures.filter((f) => !f.played && (f.home === 0 || f.away === 0)).map((f) => f.day));
  for (let i = 0; i < 200 && game.today < next() - 1; i++) resolveStop(game, advance(game, { maxDays: 1 }).stop);
  const until = game.today + 20;
  game.intl.offer = { nation: 0, until };
  const date = toYmd(until);
  addInboxItem(game, 'inbox.intlOffer', { nation: game.nations[0]!.name, joinDay: date.day, joinMonth: date.month, joinYear: date.year }, { t: 'intl', id: 1 });
  expect(stateProblems(game)).toEqual([]);
  return game;
}

test('milli takım: teklif, kadro, taktik, canlı maç ve rapor', async ({ page }) => {
  test.setTimeout(150_000);
  await open(page, beforeNational());

  // Teklif gelmeden önce hangi ülkenin ne istediği, gelince teklif kartı.
  await expect(page.getByTestId('alerts')).toContainText('Türkiye milli takımı sana hocalık teklif etti');
  await shot(page, 'm01-ana-ekran-teklif');
  await page.goto('./#/game/inbox');
  await closeDecision(page);
  await page.getByTestId('inbox-item').filter({ hasText: 'Türkiye milli takımı seni istiyor' }).click();
  await page.getByRole('button', { name: 'Milli takımlara git' }).click();
  await expect(page.getByTestId('national-offer')).toBeVisible();
  await expect(page.getByTestId('national-need')).toHaveCount(6);
  await shot(page, 'm02-teklif');
  await page.getByTestId('national-accept').click();
  await expect(page.getByTestId('national-job')).toBeVisible();
  await expect(page.getByTestId('national-player')).toHaveCount(23);
  await expect(page.getByTestId('national-auto')).toContainText('yardımcın');
  await shot(page, 'm03-gorev');

  // Kadroda değişiklik: oyuncuya dokun, yerine birini çağır.
  const row = page.getByTestId('national-player').nth(8);
  const leaving = (await row.locator('span.truncate').first().textContent())!;
  await row.click();
  await expect(page.getByTestId('national-pick')).toContainText(leaving);
  await shot(page, 'm04-aday-listesi');
  const candidate = page.getByTestId('national-candidate').first();
  const coming = (await candidate.locator('span.truncate').first().textContent())!;
  await candidate.click();
  await expect(page.getByTestId('national-pick')).toHaveCount(0);
  await expect(page.getByTestId('national-squad')).toContainText(coming);
  await expect(page.getByTestId('national-squad')).not.toContainText(leaving);
  await expect(page.getByTestId('national-auto')).toContainText('sen kurdun');

  // Kulübün taktiği (milli maç gününden önce).
  await page.goto('./#/game/squad?tab=tactic');
  await expect(page.getByTestId('tactics')).toBeVisible();
  await expect(page.getByTestId('tactic-national')).toHaveCount(0);
  const clubPlan = await page.getByTestId('plan-status').textContent();
  const clubNames = await page.getByTestId('tactic-slot').allTextContents();

  // Ertesi gün milli maç durağı.
  await page.getByTestId('continue').click();
  await expect(page).toHaveURL(/#\/game\/match/, { timeout: 30_000 });
  await expect(page.getByTestId('pre-match')).toBeVisible();
  await expect(page.getByTestId('scoreboard')).toContainText('Milli maç · Eleme');
  await expect(page.getByTestId('scoreboard')).toContainText('Türkiye');
  await expect(page.getByTestId('team-talk')).toHaveCount(0);
  await expect(page.getByTestId('watch-panel')).toBeVisible();
  await shot(page, 'm05-mac-oncesi');
  await page.goto('./#/game/home');
  await expect(page.getByTestId('national-day')).toBeVisible();
  await expect(page.getByTestId('continue')).toContainText('Milli maça git');
  await shot(page, 'm06-ana-ekran-mac-gunu');

  // Taktik ekranı milli takımındır.
  await page.goto('./#/game/squad?tab=tactic');
  await expect(page.getByTestId('tactic-national')).toContainText('Türkiye');
  await expect(page.getByTestId('preset-once')).toHaveCount(0);
  await page.getByTestId('formation').selectOption({ index: 3 });
  await expect(page.getByTestId('plan-undo')).toBeEnabled();
  await shot(page, 'm07-taktik');

  // Canlı maç: başlat, durdur, değişiklik yap, bitir.
  await page.goto('./#/game/match');
  await page.getByTestId('match-start').click();
  await expect(page.getByTestId('match-status')).toBeVisible();
  await expect(page.getByTestId('scoreboard')).toContainText('Milli maç · Eleme');
  await page.waitForTimeout(1500);
  await shot(page, 'm08-canli');
  await page.getByTestId('quick-result').first().click();
  await page.getByTestId('quick-result').first().click();
  await expect(page.getByTestId('report')).toBeVisible({ timeout: 30_000 });
  await expect(page).toHaveURL(/intl=1/);
  await expect(page.getByTestId('scoreboard')).toContainText('Türkiye');
  await expect(page.getByTestId('team-talk')).toHaveCount(0);
  await shot(page, 'm09-rapor');

  // Görev ekranı sonucu ve güven kaydını gösterir; kulüp taktiği aynı durur.
  await page.goto('./#/game/national');
  await expect(page.getByTestId('national-record')).toContainText('1 maç');
  await expect(page.getByTestId('national-notes')).toBeVisible();
  await expect(page.getByTestId('national-report')).toBeVisible();
  await shot(page, 'm10-gorev-sonrasi');
  await page.goto('./#/game/squad?tab=tactic');
  await expect(page.getByTestId('tactic-national')).toHaveCount(0);
  await expect(page.getByTestId('plan-status')).toHaveText(clubPlan!);
  expect(await page.getByTestId('tactic-slot').allTextContents()).toHaveLength(clubNames.length);

  // Kariyer ekranında ayrı satır; görev bırakılabilir.
  await page.goto('./#/game/club?tab=career');
  await expect(page.getByTestId('career-national-open')).toContainText('Türkiye');
  await page.getByTestId('career-national-open').click();
  await page.getByTestId('national-resign').click();
  await page.getByTestId('national-resign-ok').click();
  await expect(page.getByTestId('national-past')).toHaveCount(1);
  await expect(page.getByTestId('national-need')).toHaveCount(6);
  await shot(page, 'm11-birakti');
});
