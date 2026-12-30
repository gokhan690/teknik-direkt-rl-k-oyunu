/**
 * Avrupa dışı ligler (Paket 5): yeni oyunda kapalı gelir, kulübü seçilince ya da elle açılınca oyuna girer; iki konferanslı lig ayrı tablolarla
 * görünür ve şampiyonu play-off belirler; süren kariyerde bu liglerin kulübüne geçilebilir. 360 px genişlikte koşar.
 */

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { createGame, encodeSaveFile, OUTER_NATIONS, previewClubs, serializeGame, stateProblems, type GameState } from '../../src/engine';
import { dismiss } from '../../src/engine/career/managers';
import { CUP } from '../../src/engine/comp/cup';
import { advance } from '../../src/engine/sim/advance';
import { resolveStop } from '../../src/engine/testkit';
import { closeDecision } from './karar';

const SHOTS = process.env.E2E_SCREENSHOT_DIR;
const [BRA, USA] = OUTER_NATIONS as [number, number, number];
const isimler = JSON.parse(readFileSync(new URL('../../src/worker/veri/isimler.json', import.meta.url), 'utf8')) as { kulupler: Record<string, { ad: string }>; ligler: Record<string, { ad: string }>; kupalar: Record<string, { ad: string }> };
/** Kulübün ekrandaki (gerçek) adı: isim paketindeki anahtarı ülke kodu ve paket adından gelir. */
const gercekAd = (code: string, name: string) => isimler.kulupler[`k${createHash('sha256').update(`${code}|${name}`).digest('hex').slice(0, 16)}`]!.ad;
const kulupAdlari = new Set(Object.values(isimler.kulupler).map((c) => c.ad));

async function shot(page: Page, name: string): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth), name).toBeLessThanOrEqual(360);
  if (!SHOTS) return;
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

async function open(page: Page, game: GameState): Promise<void> {
  expect(stateProblems(game)).toEqual([]);
  await page.goto('./#/saves');
  await page.getByTestId('import-input').setInputFiles({ name: 'kayit.tdsave', mimeType: 'application/json', buffer: Buffer.from(encodeSaveFile(serializeGame(game)), 'utf8') });
  await expect(page.getByTestId('notice')).toContainText('içe aktarıldı');
  await page.getByTestId('slot').first().click();
  await page.getByTestId('slot-load').click();
  await expect(page).toHaveURL(/#\/game\//);
}

const play = (game: GameState, done: () => boolean) => {
  for (let guard = 0; guard < 400 && !done(); guard++) {
    game.clubs[game.user.clubId]!.board.confidence = 70;
    resolveStop(game, advance(game, { maxDays: 1 }).stop);
  }
  expect(done()).toBe(true);
};

test('yeni oyun: üç lig kapalı gelir; Suudi kulübü seçilince ligi açılır, kariyer gerçek adlarla başlar ve ilerler', async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('./');
  await page.getByTestId('menu-new').click();
  await page.getByTestId('manager-name').fill('Çöl Hocası');
  await page.getByTestId('seed').fill('DIS-LIG');
  await page.getByTestId('to-clubs').click();
  await expect(page.getByTestId('nation-choice')).toHaveCount(9);

  // Varsayılan dünya: Avrupa hızlı sonuçla açık, üç yeni lig kapalı.
  await page.getByTestId('club-choice').first().click();
  await page.getByTestId('world-open').click();
  const outside = page.getByTestId('world-outside-nations');
  await expect(outside).toContainText('Avrupa dışı ligler');
  await expect(outside.getByTestId('world-nation')).toHaveCount(3);
  for (let i = 0; i < 3; i++) await expect(outside.getByTestId('world-nation').nth(i).locator('[aria-checked="true"]')).toHaveText('Kapalı');
  await outside.scrollIntoViewIfNeeded();
  await shot(page, 'd01-ligler-kapali');
  await page.getByTestId('world-off').click();
  await page.getByTestId('world-done').click();

  await page.getByTestId('nation-choice').filter({ hasText: 'Suudi' }).click();
  await expect(page.getByTestId('club-choice')).toHaveCount(18);
  const names = await page.getByTestId('club-choice-name').allTextContents();
  expect(names.filter((n) => kulupAdlari.has(n.trim())).length).toBe(18);
  await page.getByTestId('club-choice').first().click();
  await shot(page, 'd02-suudi-kulupleri');
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('manager')).toHaveText('Çöl Hocası', { timeout: 60_000 });
  await expect(page.getByTestId('club-name')).toHaveText(names[0]!.trim());
  await shot(page, 'd03-suudi-ana-ekran');

  await page.goto('./#/game/competition');
  await expect(page.getByTestId('league-table').getByRole('listitem')).toHaveCount(18);
  await expect(page.getByTestId('comp-picker')).toContainText(isimler.ligler['KSA|1']!.ad);
  await expect(page.getByText('Düşme hattı')).toHaveCount(0);
  await shot(page, 'd04-suudi-tablo');
  await page.goto('./#/game/squad');
  await expect(page.getByTestId('player-row').first()).toBeVisible();
  await shot(page, 'd05-suudi-kadro');

  const before = await page.getByTestId('today').textContent();
  await page.getByTestId('continue').click();
  await expect(page.getByTestId('today')).not.toHaveText(before ?? '', { timeout: 30_000 });
});

test('ABD: iki konferansın tablosu ayrı, genel tablo ayrıca; şampiyonu play-off belirler', async ({ page }) => {
  test.setTimeout(180_000);
  const club = previewClubs('dis-abd').find((c) => c.nation === USA)!.id;
  const game = createGame({ seed: 'dis-abd', managerName: 'Okyanus Hocası', clubId: club, nations: [USA], light: false });
  // Konferans play-off'unun ilk turu oynanmış kayıt.
  play(game, () => game.cups.some((c) => c.kind === CUP.playoff && c.rounds[0]!.ties.some((tie) => tie.winner >= 0)));
  await open(page, game);
  await closeDecision(page);
  // Ana ekran konferans sırasını ve genel sırayı ayrı ayrı yazar; yönetimin hedefi genel tabloya göredir.
  await page.goto('./#/game/home');
  await expect(page.getByText(/^(Doğu|Batı) \d+\. · Genel \d+\. sıra$/)).toBeVisible();
  await page.getByText(/^(Doğu|Batı) \d+\. · Genel/).scrollIntoViewIfNeeded();
  await shot(page, 'd12-abd-ana-ekran');
  await page.goto('./#/game/club?tab=career');
  await expect(page.getByTestId('career-target')).toContainText('Genel tabloda');
  await shot(page, 'd13-abd-kariyer');
  await page.goto('./#/game/competition');
  const rows = page.getByTestId('league-table').getByRole('listitem');
  await expect(rows).toHaveCount(15);
  await expect(page.getByTestId('zone-title')).toBeVisible();
  await expect(page.getByTestId('table-conf').getByRole('radio')).toHaveText(['Doğu', 'Batı', 'Genel']);
  await expect(page.getByTestId('table-row-own')).toHaveCount(1);
  await shot(page, 'd06-abd-konferans');
  await page.getByTestId('table-conf').getByRole('radio', { name: 'Genel' }).click();
  await expect(rows).toHaveCount(30);
  await expect(page.getByTestId('zone-title')).toHaveCount(0);
  await shot(page, 'd07-abd-genel');
  await page.getByTestId('comp-picker').click();
  await page.getByTestId('cup-option').filter({ hasText: isimler.kupalar['6|USA']!.ad }).click();
  await expect(page.getByTestId('cup-view')).toBeVisible();
  await expect(page.getByTestId('cup-round').first().getByTestId('cup-tie')).toHaveCount(8);
  await shot(page, 'd08-abd-playoff');
  await page.getByTestId('cup-rules-open').click();
  await expect(page.getByTestId('cup-rules-sheet')).toBeVisible();
  await shot(page, 'd09-abd-playoff-kural');
});

test('ABD: sezon sonu ekranı şampiyonu play-off kazananı olarak gösterir', async ({ page }) => {
  test.setTimeout(180_000);
  const club = previewClubs('dis-abd').find((c) => c.nation === USA)!.id;
  const game = createGame({ seed: 'dis-abd', managerName: 'Okyanus Hocası', clubId: club, nations: [USA], light: false });
  play(game, () => game.season > game.archive.length && game.archive.length === 1);
  const champion = game.clubs[game.archive[0]!.comps[0]!.champ!]!;
  await open(page, game);
  await closeDecision(page);
  await page.goto('./#/game/season');
  await expect(page.getByTestId('season-champion')).toContainText(gercekAd('USA', champion.name));
  await page.getByTestId('season-champion').scrollIntoViewIfNeeded();
  await shot(page, 'd14-abd-sezon-sonu');
});

test('iş değiştirme: Türk kulübünün hocası Brezilya kulübüne geçer; ligi, kupası ve sıradaki maçı yenisidir', async ({ page }) => {
  test.setTimeout(150_000);
  const game = createGame({ seed: 'dis-is', managerName: 'Gezgin Hoca', clubId: 0, nations: [0, BRA], active: [0], light: false });
  play(game, () => game.today >= game.meta.startDay + 120);
  // Brezilya'da boş koltuk: hocası ayrılmış kulüp (motorun kendi kuralıyla, itibarı yeten).
  const target = game.clubs.filter((c) => c.nation === BRA && c.rep <= game.user.rep).sort((a, b) => b.rep - a.rep)[0]!;
  dismiss(game, target);
  await open(page, game);
  await closeDecision(page);
  await page.goto('./#/game/club?tab=career');
  const row = page.getByTestId('job-row').filter({ hasText: gercekAd('BRA', target.name) });
  await row.first().click();
  await expect(page.getByTestId('job-sheet')).toBeVisible();
  await shot(page, 'd10-brezilya-isi');
  await page.getByTestId('job-take').click();
  await expect(page.getByTestId('job-sheet')).toHaveCount(0);
  await page.goto('./#/game/competition');
  await expect(page.getByTestId('league-table').getByRole('listitem')).toHaveCount(20);
  await expect(page.getByTestId('table-row-own')).toHaveCount(1);
  await expect(page.getByTestId('comp-picker')).toContainText('Brezilya');
  await shot(page, 'd11-brezilya-tablo');
  const before = await page.getByTestId('today').textContent();
  await page.getByTestId('continue').click();
  await expect(page.getByTestId('today')).not.toHaveText(before ?? '', { timeout: 30_000 });
});
