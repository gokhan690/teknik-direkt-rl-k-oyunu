/**
 * Avrupa dışı kıta kupaları (Paket 8): Suudi, Brezilya ve ABD kulübüyle kupa, ilk maç gününden finale kadar ekrandan oynanır ("Devam et" ve
 * hızlı sonuç). Kupa ekranı her biçimi (tek tablo, dörderli gruplar, baştan eleme) gösterir; kural sayfası, gelen kutusu ve kupa sahibi
 * doğrudur. 360 px genişlikte koşar.
 */

import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { createGame, encodeSaveFile, OUTER_NATIONS, previewClubs, serializeGame, stateProblems, type GameState } from '../../src/engine';
import type { Cup } from '../../src/engine/model/state';
import { advance } from '../../src/engine/sim/advance';
import { resolveStop } from '../../src/engine/testkit';
import { closeDecision, openPending } from './karar';

const SHOTS = process.env.E2E_SCREENSHOT_DIR;
const [BRA, USA, KSA] = OUTER_NATIONS as [number, number, number];
const isimler = JSON.parse(readFileSync(new URL('../../src/worker/veri/isimler.json', import.meta.url), 'utf8')) as { kulupler: Record<string, { ad: string; kisa?: string }>; kupalar: Record<string, { ad: string }> };
/** Oyunda görünebilecek bütün gerçek kulüp adları (tam ve kısa). */
const kulupAdlari = new Set(Object.values(isimler.kulupler).flatMap((c) => (c.kisa ? [c.ad, c.kisa] : [c.ad])));
const mainButton = (page: Page) => page.locator('[data-testid="today"]').locator('xpath=../..').getByRole('button');

async function shot(page: Page, name: string): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth), name).toBeLessThanOrEqual(360);
  if (!SHOTS) return;
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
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

async function openCup(page: Page, name: string): Promise<void> {
  await page.goto('./#/game/competition');
  await page.getByTestId('comp-picker').click();
  await page.getByTestId('cup-option').filter({ hasText: name }).click();
  await expect(page.getByTestId('cup-view')).toBeVisible();
}

const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
/** Alt şeritteki tarihin ayı (1–12). */
async function monthOf(page: Page): Promise<number> {
  const text = (await page.getByTestId('today').textContent())!;
  const at = MONTHS.findIndex((name) => new RegExp(`\\d ${name.slice(0, 3)}`, 'u').test(text));
  expect(at, text).toBeGreaterThanOrEqual(0);
  return at + 1;
}

/** Bir adım: maç günüyse maç hızlı sonuçla oynanır, değilse "Devam et". Maç oynandıysa üst yazısını döndürür; yalnız maç ekranı açıldıysa `null`. */
async function step(page: Page): Promise<string | null> {
  const button = mainButton(page);
  await expect(button).toBeEnabled({ timeout: 30_000 });
  const id = await button.getAttribute('data-testid');
  if (id === 'match-start') {
    const meta = (await page.getByTestId('pre-match').textContent()) ?? '';
    await page.getByTestId('quick-result').click();
    await expect(page.getByTestId('report')).toBeVisible({ timeout: 30_000 });
    return meta;
  }
  if (((await button.textContent()) ?? '').trim() !== 'Devam et') {
    await openPending(page);
    return null;
  }
  const before = await page.getByTestId('today').textContent();
  await page.getByTestId('continue').click();
  await expect(page.getByTestId('today')).not.toHaveText(before ?? '', { timeout: 30_000 });
  await closeDecision(page);
  return '';
}

const KUPALAR = [
  { ad: 'Asya: tek tablo', nation: KSA, kind: 7, slug: 'asya', groups: 1, rounds: ['Çeyrek final', 'Yarı final', 'Final'], rule: 'uzatma' },
  { ad: 'Güney Amerika: dörderli gruplar', nation: BRA, kind: 8, slug: 'guney', groups: 4, rounds: ['Çeyrek final', 'Yarı final', 'Final'], rule: 'penaltı' },
  { ad: 'Kuzey Amerika: baştan eleme', nation: USA, kind: 9, slug: 'kuzey', groups: 0, rounds: ['Son 16', 'Çeyrek final', 'Yarı final', 'Final'], rule: 'uzatma' },
];

for (const kupa of KUPALAR) {
  test(`${kupa.ad} · kupa ilk maçtan finale ekrandan oynanır`, async ({ page }) => {
    test.setTimeout(420_000);
    const name = isimler.kupalar[`${kupa.kind}|-`]!.ad;
    const choices = previewClubs('kita-ekran').filter((c) => c.nation === kupa.nation);
    const make = (clubId: number) => createGame({ seed: 'kita-ekran', managerName: 'Kıta Hocası', clubId, nations: [kupa.nation], light: false });
    const cupOf = (g: GameState): Cup => g.cups.find((c) => c.kind === kupa.kind)!;
    const probe = make(choices[0]!.id);
    const club = cupOf(probe).clubs.filter((id) => probe.clubs[id]!.nation === kupa.nation).sort((a, b) => probe.clubs[b]!.rep - probe.clubs[a]!.rep)[0]!;
    // Seçim listesindeki kimlik paketin, oyundaki kimlik o dünyanın sırasıdır: kulüp adıyla bulunur.
    const game = make(choices.find((c) => c.name === probe.clubs[club]!.name)!.id);
    const cup = cupOf(game);
    const days = game.fixtures.filter((f) => f.cup === cup.id).map((f) => f.day);
    // Kupanın ilk maç gününden önceki haftaya motorla gelinir; gerisi ekrandan oynanır.
    const start = Math.min(...days) - 5;
    for (let guard = 0; guard < 400 && game.today < start; guard++) resolveStop(game, advance(game, { maxDays: 1 }).stop);
    // Burada kupa denetlenir, kovulma değil: yönetimin güveni tam başlar, yoksa ligdeki gidişat kupa bitmeden görevi bitirebilir.
    game.clubs[game.user.clubId]!.board.confidence = 100;
    await open(page, game);
    await closeDecision(page);

    // Kupa başlarken: biçim ve rakipler gerçek adlarıyla.
    await openCup(page, name);
    await expect(page.getByTestId('cup-group')).toHaveCount(kupa.groups);
    if (kupa.groups === 0) await expect(page.getByTestId('cup-round').first().getByTestId('cup-tie')).toHaveCount(8);
    else await expect(page.getByTestId('cup-group').getByRole('listitem')).toHaveCount(16);
    const shown = await page.getByTestId('cup-view').innerText();
    const known = shown.split('\n').map((line) => line.trim()).filter((line) => kulupAdlari.has(line));
    expect(new Set(known).size, 'kupadaki gerçek kulüp adı').toBe(16);
    await shot(page, `k-${kupa.slug}-1-basi`);
    await page.getByTestId('cup-rules-open').click();
    await expect(page.getByTestId('cup-rules-sheet')).toBeVisible();
    await expect(page.getByTestId('cup-rules-sheet')).toContainText(kupa.rule);
    await expect(page.getByTestId('cup-coverage')).toHaveCount(0);
    await shot(page, `k-${kupa.slug}-2-kural`);
    await page.keyboard.press('Escape');

    // Final gününe kadar "Devam et"; kendi maçları hızlı sonuçla.
    let own = 0;
    let guard = 0;
    const done = async () => {
      await openCup(page, name);
      return (await page.getByTestId('cup-winner').count()) > 0;
    };
    for (; guard < 260; guard++) {
      const meta = await step(page);
      // Bekleyen maçın ekranı yeni açıldı: başka ekrana geçmeden önce maç oynanır.
      if (meta === null) continue;
      if (meta.includes(name)) own++;
      const month = await monthOf(page);
      // Finalin olduğu aydan önce ekrana bakmaya gerek yoktur.
      if (month >= 5 && month < 8 && (await done())) break;
    }
    expect(guard, 'kupa bitmedi').toBeLessThan(260);
    expect(own, 'oynanan kupa maçı').toBeGreaterThanOrEqual(kupa.groups === 0 ? 2 : kupa.kind === 7 ? 8 : 6);

    // Kupa bitti: her turun eşleşmesi ve sahibi görünür, sahibi gerçek adıyla yazar.
    const rounds = page.getByTestId('cup-round');
    await expect(rounds).toHaveCount(kupa.rounds.length);
    for (let i = 0; i < kupa.rounds.length; i++) await expect(rounds.nth(i)).toContainText(kupa.rounds[i]!);
    await expect(rounds.last().getByTestId('cup-tie')).toHaveCount(1);
    const winner = (await page.getByTestId('cup-winner').innerText()).trim();
    expect([...kulupAdlari].some((ad) => winner.includes(ad)), winner).toBe(true);
    await shot(page, `k-${kupa.slug}-3-bitti`);

    // Gelen kutusunda kupanın haberi vardır ve metninde boş yer tutucu kalmamıştır.
    await page.goto('./#/game/inbox');
    const news = page.getByTestId('inbox-item').filter({ hasText: name });
    await expect(news.first()).toBeVisible();
    expect(await news.first().innerText()).not.toMatch(/\{\{|inbox\./);
    await shot(page, `k-${kupa.slug}-4-haber`);
  });
}
