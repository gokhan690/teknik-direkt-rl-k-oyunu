/**
 * Rezerv (kadro dışı) listesi uçtan uca (360×740): oyuncu sayfasından rezerve indir → Kadro ekranında Rezerv bölümü görünür →
 * satıra dokun, A takıma çıkar → oyuncu sayfası açılır, Rezerv bölümü kaybolur.
 */

import { expect, test, type Page } from '@playwright/test';

async function startGame(page: Page, name: string, seed: string): Promise<void> {
  await page.goto('./');
  await page.getByTestId('menu-new').click();
  await page.getByTestId('manager-name').fill(name);
  await page.getByTestId('seed').fill(seed);
  await page.getByTestId('to-clubs').click();
  await page.getByTestId('club-choice').nth(4).click();
  await page.getByTestId('world-open').click();
  await page.getByTestId('world-off').click();
  await page.getByTestId('world-done').click();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('manager')).toHaveText(name);
}

test('rezerv: indir, listede gör, A takıma çıkar', async ({ page }) => {
  test.setTimeout(120_000);
  await startGame(page, 'Rezerv', 'REZERV-1');
  await page.getByRole('link', { name: 'Kadro' }).click();
  await expect(page.getByTestId('player-row')).not.toHaveCount(0);
  // Kulüp başlangıçta zaten rezerv listesiyle gelebilir: satırlar A takım (liste başı) ve Rezerv bölümü olarak ayrı sayılır.
  const reserveRows = page.getByTestId('squad-reserve').getByTestId('player-row');
  const all = page.getByTestId('player-row');
  const total = await all.count();
  const reserveBefore = await reserveRows.count();
  const squadBefore = total - reserveBefore;
  expect(squadBefore).toBeGreaterThan(11);
  // A takımın son satırı (Rezerv bölümü A takım listesinden sonra gelir).
  await all.nth(squadBefore - 1).click();
  await expect(page.getByTestId('player-attrs')).toBeVisible();
  // "Rezerve indir" düğmesi Sözleşme sekmesindedir (kendi oyuncusunun işlem düğmeleri orada).
  await page.getByTestId('tab-deal').click();
  await page.getByTestId('demote-reserve').click();
  // Kadro ekranına dönülür: A takım bir azaldı, Rezerv bölümü bir arttı, toplam satır aynı.
  await expect(page.getByTestId('squad-reserve')).toBeVisible();
  await expect(reserveRows).toHaveCount(reserveBefore + 1);
  await expect(all).toHaveCount(total);
  await reserveRows.first().click();
  await expect(page.getByTestId('reserve-sheet')).toBeVisible();
  await page.getByTestId('reserve-promote').click();
  await expect(page.getByTestId('player-attrs')).toBeVisible();
  await page.getByRole('link', { name: 'Kadro' }).click();
  // A takıma çıkan oyuncu rezervden gitti: Rezerv bölümü ilk sayıya döndü, A takım ilk sayıya döndü.
  await expect(all).toHaveCount(total);
  if (reserveBefore === 0) await expect(page.getByTestId('squad-reserve')).toHaveCount(0);
  else await expect(reserveRows).toHaveCount(reserveBefore);
});
