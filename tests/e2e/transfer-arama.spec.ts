import { expect, test, type Page } from '@playwright/test';

/**
 * Transfer araması ve kadro süzgeci, 360×740: süzgeç, metin, sıralama, sütun seti ve kaydırma konumu oyuncuya ya da başka
 * ekrana gidip dönünce durur, yeni kariyerde sıfırlanır; on dört mevki tek tek ve çoklu seçilir. Oyuncu adları veriden okunur.
 */

async function startGame(page: Page, name: string, seed: string): Promise<void> {
  await page.getByTestId('menu-new').click();
  await page.getByTestId('manager-name').fill(name);
  await page.getByTestId('seed').fill(seed);
  await page.getByTestId('to-clubs').click();
  await page.getByTestId('club-choice').nth(4).click();
  await page.getByTestId('world-open').click();
  await page.getByTestId('world-off').click();
  await page.getByTestId('world-done').click();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('manager')).toHaveText(name, { timeout: 60_000 });
}

const tab = (page: Page, name: string) => page.getByRole('link', { name }).click();
const top = (page: Page) => page.locator('#game-main').evaluate((el) => Math.round(el.scrollTop));
const scroll = async (page: Page, y: number) => {
  await page.locator('#game-main').evaluate((el, to) => el.scrollTo(0, to), y);
  await expect.poll(() => top(page)).toBe(y);
};
const noOverflow = async (page: Page, where: string) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth), where).toBeLessThanOrEqual(360);

/** Aramanın görünen hâli: metin, sonuç sayısı, satırların tamamı, süzgeç düğmesi, açık süzgecin özet şeridi ve konum. */
const seen = async (page: Page) => ({
  text: await page.getByTestId('search-text').inputValue(),
  count: await page.getByTestId('search-count').textContent(),
  rows: await page.getByTestId('player-row').allInnerTexts(),
  filter: await page.getByTestId('search-filter').textContent(),
  strip: await page.getByTestId('filter-strip-open').allInnerTexts(),
  top: await top(page),
});

/** Listedeki satırların mevki sütunu: asıl mevkinin kısa adı ve altındaki öteki mevkiler. */
const cells = (page: Page) =>
  page.getByTestId('player-row').evaluateAll((rows) =>
    rows.map((row) => {
      const cell = row.querySelector('[data-testid="pos-cell"]')!;
      return { main: cell.firstElementChild!.textContent!, also: (cell.querySelector('[data-testid="pos-also"]')?.textContent ?? '').split(' ').filter(Boolean) };
    }),
  );

/** Sonuç sayısı değişene kadar bekler (arama Worker'da yürür). */
async function changes(page: Page, act: () => Promise<void>): Promise<void> {
  const before = await page.getByTestId('search-count').textContent();
  await act();
  await expect(page.getByTestId('search-count')).not.toHaveText(before ?? '', { timeout: 15_000 });
}

test('transfer araması: süzgeç, metin, sonuçlar ve kaydırma oyuncuya girip dönünce durur; yeni kariyerde sıfırlanır', async ({ page }) => {
  await page.goto('./');
  await startGame(page, 'Arama', 'ARAMA-1');
  await tab(page, 'Transfer');
  await expect(page.getByTestId('player-row').first()).toBeVisible();
  const fresh = await seen(page);

  await page.getByTestId('search-filter').click();
  await changes(page, async () => {
    await page.getByTestId('pos-group-2').click();
    await page.getByTestId('pos-match').getByRole('radio', { name: 'Oynayabildikleri de' }).click();
    await page.getByRole('radio', { name: 'Yaş', exact: true }).click();
  });
  await page.getByRole('button', { name: 'Uygula' }).click();
  await changes(page, () => page.getByTestId('search-text').fill('ar'));
  await page.getByRole('radio', { name: 'Durum' }).click();
  await expect(page.getByTestId('search-filter')).toHaveText('Filtre · 2');
  // Açık süzgeç listenin üstünde yazılıdır.
  await expect(page.getByTestId('filter-strip-open')).toHaveText('Sıra: Yaş · SLB, SĞB, SLK, SĞK (oynayabilenler de)');
  await scroll(page, 240);
  const before = await seen(page);
  expect(before.rows.length).toBeGreaterThan(5);

  const same = async (where: string) => {
    await expect(page.getByTestId('player-row').first()).toBeVisible();
    await expect.poll(() => top(page), where).toBe(before.top);
    expect(await seen(page), where).toEqual(before);
    await expect(page.getByRole('radio', { name: 'Durum' }), where).toHaveAttribute('aria-checked', 'true');
  };

  // Oyuncuya gir, ekranın geri düğmesiyle dön. Oyuncu ekranı baştan açılır.
  await page.getByTestId('player-row').nth(5).click();
  await expect(page.getByTestId('player-pos')).toBeVisible();
  expect(await top(page)).toBe(0);
  await page.getByTestId('back').click();
  await same('geri düğmesi');

  // Telefonun geri hareketi ve başka sekmeye gidip alt çubuktan dönmek.
  await page.getByTestId('player-row').nth(6).click();
  await expect(page.getByTestId('player-pos')).toBeVisible();
  await page.goBack();
  await same('telefonun geri hareketi');
  await tab(page, 'Müsabaka');
  await expect(page.getByTestId('league-table')).toBeVisible();
  expect(await top(page)).toBe(0);
  await tab(page, 'Transfer');
  await same('alt çubuk');
  // Transferin başka sekmesinden aramaya dönüş (sekmeler listenin başındadır: konum zaten baştadır).
  await page.getByTestId('tab-lists').click();
  await expect(page.getByTestId('lists-part')).toBeVisible();
  await page.getByTestId('tab-search').click();
  await expect(page.getByTestId('player-row').first()).toBeVisible();
  expect(await seen(page), 'ekran içi sekme').toEqual({ ...before, top: 0 });

  // Süzgeç sayfasında seçimler işaretli durur; "temizle" hepsini kaldırır.
  await page.getByTestId('search-filter').click();
  for (const key of ['DL', 'DR', 'WBL', 'WBR']) await expect(page.getByTestId(`pos-${key}`)).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('filter-clear').click();
  await page.getByRole('button', { name: 'Uygula' }).click();
  await page.getByTestId('search-clear').click();
  await expect(page.getByTestId('search-text')).toHaveValue('');
  await expect(page.getByTestId('search-count')).toHaveText(fresh.count!, { timeout: 15_000 });
  await expect(page.getByTestId('search-filter')).toHaveText('Filtre');

  // Menüye dönüp yeni kariyer: önceki kariyerin metni ve süzgeci gelmez.
  await page.getByTestId('search-text').fill('ar');
  await tab(page, 'Kulüp');
  await page.getByTestId('tab-game').click();
  await page.getByTestId('to-menu').click();
  await startGame(page, 'İkinci', 'ARAMA-2');
  await tab(page, 'Transfer');
  await expect(page.getByTestId('player-row').first()).toBeVisible();
  await expect(page.getByTestId('search-text')).toHaveValue('');
  await expect(page.getByTestId('search-filter')).toHaveText('Filtre');
  expect(await top(page)).toBe(0);
});

test('tek tek mevki: çoklu seçim doğru oyuncuları getirir, satırda ve oyuncu ekranında mevkiler okunur; kadroda da aynı süzgeç', async ({ page }) => {
  await page.goto('./');
  await startGame(page, 'Mevki', 'ARAMA-3');
  await tab(page, 'Transfer');
  await expect(page.getByTestId('player-row').first()).toBeVisible();
  await page.getByTestId('search-filter').click();

  // On dört mevkinin hepsi ayrı düğmedir; her biri en az 44×44 px.
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
  const names: Record<string, string> = {
    GK: 'Kaleci', DC: 'Stoper', DL: 'Sol bek', DR: 'Sağ bek', WBL: 'Sol kanat bek', WBR: 'Sağ kanat bek', DM: 'Defansif orta saha', MC: 'Merkez orta saha',
    ML: 'Sol orta saha', MR: 'Sağ orta saha', AMC: 'Ofansif orta saha', AML: 'Sol açık', AMR: 'Sağ açık', ST: 'Santrfor',
  };
  for (const [key, name] of Object.entries(names)) {
    const button = page.getByTestId(`pos-${key}`);
    await expect(button).toHaveText(name);
    const box = (await button.boundingBox())!;
    expect(box.height, name).toBeGreaterThanOrEqual(44);
    expect(box.width, name).toBeGreaterThanOrEqual(44);
    expect(await button.evaluate((el) => el.scrollWidth <= el.clientWidth), name).toBe(true);
  }
  await noOverflow(page, 'mevki süzgeci');

  // Sol bek + defansif orta saha: yalnız asıl mevkisi bu ikisi olanlar; ikisi de listede.
  await changes(page, () => page.getByTestId('pos-DL').click());
  await changes(page, () => page.getByTestId('pos-DM').click());
  await page.getByRole('button', { name: 'Uygula' }).click();
  const main = await cells(page);
  expect(new Set(main.map((c) => c.main))).toEqual(new Set(['SLB', 'DOS']));
  const mainTotal = Number.parseInt((await page.getByTestId('search-count').textContent())!, 10);

  // Oynayabildikleri de: sonuç artar; her satırda aranan mevkilerden biri görünür, asıl mevkisi başka olan da gelir.
  await page.getByTestId('search-filter').click();
  await changes(page, () => page.getByTestId('pos-match').getByRole('radio', { name: 'Oynayabildikleri de' }).click());
  await page.getByRole('button', { name: 'Uygula' }).click();
  const any = await cells(page);
  expect(any.every((c) => [c.main, ...c.also].some((x) => x === 'SLB' || x === 'DOS'))).toBe(true);
  const other = any.findIndex((c) => c.main !== 'SLB' && c.main !== 'DOS');
  expect(other).toBeGreaterThanOrEqual(0);
  expect(Number.parseInt((await page.getByTestId('search-count').textContent())!, 10)).toBeGreaterThan(mainTotal);
  await noOverflow(page, 'arama satırları');

  // O oyuncunun ekranında asıl mevkisi ve oynayabildikleri tam adıyla yazar.
  await page.getByTestId('player-row').nth(other).click();
  await expect(page.getByTestId('player-pos')).toContainText(any[other]!.main);
  await expect(page.getByTestId('player-also')).toContainText(/Oynayabilir: .*(Sol bek|Defansif orta saha)/);
  await noOverflow(page, 'oyuncu başlığı');

  // Kadro: aynı süzgeç; sıralamayla birlikte oyuncuya girip dönünce durur.
  await tab(page, 'Kadro');
  await expect(page.getByTestId('player-row').first()).toBeVisible();
  const all = await cells(page);
  await page.getByTestId('open-filter').click();
  await page.getByTestId('pos-DC').click();
  await page.getByTestId('pos-GK').click();
  await page.getByTestId('sort-age').click();
  await page.getByRole('button', { name: 'Uygula' }).click();
  await expect(page.getByTestId('player-row')).toHaveCount(all.filter((c) => c.main === 'STP' || c.main === 'KL').length);
  const squad = await page.getByTestId('player-row').allInnerTexts();
  await page.getByTestId('player-row').nth(1).click();
  await expect(page.getByTestId('player-pos')).toBeVisible();
  await page.getByTestId('back').click();
  await expect(page.getByTestId('player-row').first()).toBeVisible();
  expect(await page.getByTestId('player-row').allInnerTexts()).toEqual(squad);
  await expect(page.getByTestId('open-filter')).toHaveText('Filtre · 2');
  await expect(page.getByTestId('filter-strip-open')).toHaveText('Sıra: Yaş · Kaleci, Stoper');
  await noOverflow(page, 'kadro');
  // Şeritteki "Temizle" tek dokunuşla bütün kadroyu geri getirir.
  await page.getByTestId('filter-strip-clear').click();
  await expect(page.getByTestId('player-row')).toHaveCount(all.length);
  await expect(page.getByTestId('filter-strip')).toHaveCount(0);

  // Süzgeç alttaki Rezerv listesine de uygulanır (`all` iki listeyi birden sayar); mevkide oynayabilenler tek dokunuşla eklenir.
  const reserve = page.getByTestId('squad-reserve').getByTestId('player-row');
  expect(await reserve.count(), 'rezervi olan kulüp').toBeGreaterThan(0);
  await page.getByTestId('open-filter').click();
  await page.getByTestId('pos-WBL').click();
  await page.getByRole('button', { name: 'Uygula' }).click();
  const wing = all.filter((c) => c.main === 'SLK').length;
  const wingAny = all.filter((c) => c.main === 'SLK' || c.also.includes('SLK')).length;
  expect(wingAny).toBeGreaterThan(wing);
  await expect(page.getByTestId('player-row')).toHaveCount(wing);
  await expect(page.getByTestId('squad-reserve')).toHaveCount(0);
  await expect(page.getByTestId('playable-more')).toHaveText(`Oynayabilen ${wingAny - wing} oyuncuyu da göster`);
  await page.getByTestId('playable-more').click();
  await expect(page.getByTestId('player-row')).toHaveCount(wingAny);
  await expect(page.getByTestId('playable-more')).toHaveCount(0);
  await page.getByTestId('filter-strip-clear').click();

  // Arama: süzgeç sonuçsuz bırakırsa nedeni ekranda yazar ve tek dokunuşla kalkar.
  await tab(page, 'Transfer');
  await expect(page.getByTestId('filter-strip-open')).toHaveText('Sol bek, Defansif orta saha (oynayabilenler de)');
  await page.getByTestId('search-filter').click();
  await page.getByTestId('pos-all').click();
  await page.getByTestId('pos-GK').click();
  await page.getByRole('radio', { name: '≤21' }).click();
  await page.getByRole('radio', { name: '85+' }).click();
  await page.getByRole('button', { name: 'Uygula' }).click();
  await expect(page.getByText('Bu aramaya uyan oyuncu yok.')).toBeVisible();
  await expect(page.getByTestId('filter-strip-open')).toHaveText('Yaş ≤21 · Güç 85+ · Kaleci (oynayabilenler de)');
  const clear = (await page.getByTestId('filter-strip-clear').boundingBox())!;
  expect(Math.min(clear.width, clear.height)).toBeGreaterThanOrEqual(44);
  await noOverflow(page, 'süzgeç şeridi');
  await page.getByTestId('filter-strip-clear').click();
  await expect(page.getByTestId('player-row').first()).toBeVisible();
  await expect(page.getByTestId('filter-strip')).toHaveCount(0);
  await expect(page.getByTestId('search-filter')).toHaveText('Filtre');

  // Asıl mevkisi sol kanat bek olan oyuncu yok denecek kadar azdır: liste bunu ve oynayabilenlerin sayısını söyler, tek dokunuşla getirir.
  await page.getByTestId('search-filter').click();
  await changes(page, () => page.getByTestId('pos-WBL').click());
  await page.getByRole('button', { name: 'Uygula' }).click();
  const few = Number.parseInt((await page.getByTestId('search-count').textContent())!, 10);
  const more = page.getByTestId('playable-more');
  await expect(more).toHaveText(/^Oynayabilen \d+ oyuncuyu da göster$/);
  const extra = Number.parseInt((await more.textContent())!.replace(/\D+/g, ''), 10);
  expect(extra).toBeGreaterThan(0);
  expect((await more.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await noOverflow(page, 'oynayabilenler düğmesi');
  await changes(page, () => more.click());
  await expect(page.getByTestId('search-count')).toHaveText(new RegExp(`^${few + extra} oyuncu`));
  expect((await cells(page)).every((c) => [c.main, ...c.also].includes('SLK'))).toBe(true);
  await expect(more).toHaveCount(0);
  await expect(page.getByTestId('filter-strip-open')).toHaveText('Sol kanat bek (oynayabilenler de)');
});

test('geri dönünce ekranın sekmesi ve bölümü kaydırmayla birlikte durur: oyuncu, karşılaştırma, haftalık fikstür, maliye', async ({ page }) => {
  await page.goto('./');
  await startGame(page, 'Sekme', 'ARAMA-5');
  const selected = (id: string) => expect(page.getByTestId(id)).toHaveAttribute('aria-selected', 'true');
  /** Alt çubuktan Transfer'e gidip telefonun geri hareketiyle döner; iki geçişte de yeni ekranın çizildiği beklenir. */
  const awayAndBack = async () => {
    await tab(page, 'Transfer');
    await expect(page.getByTestId('search-text')).toBeVisible();
    await page.goBack();
    await expect(page.getByTestId('search-text')).toHaveCount(0);
  };

  // Oyuncu: Sözleşme sekmesinin ortası.
  await tab(page, 'Kadro');
  await page.getByTestId('player-row').first().click();
  await page.getByTestId('tab-deal').click();
  await selected('tab-deal');
  await scroll(page, 300);
  await awayAndBack();
  await selected('tab-deal');
  await expect.poll(() => top(page)).toBe(300);

  // Karşılaştırma açıkken sayfa daha uzundur: seçilen oyuncu durmazsa konum başka yere düşer.
  await page.getByTestId('tab-attrs').click();
  await page.getByTestId('compare-open').click();
  await page.getByTestId('compare-candidate').first().click();
  await expect(page.getByTestId('compare-bar')).toBeVisible();
  await scroll(page, 400);
  await awayAndBack();
  await expect(page.getByTestId('compare-bar')).toBeAttached();
  await expect.poll(() => top(page)).toBe(400);
  // Kadrodan yeniden girilen oyuncu baştan açılır.
  await tab(page, 'Kadro');
  await page.getByTestId('player-row').first().click();
  await selected('tab-attrs');
  await expect(page.getByTestId('compare-bar')).toHaveCount(0);

  // Hafta hafta fikstür.
  await tab(page, 'Müsabaka');
  await page.getByTestId('tab-fixtures').click();
  await page.getByTestId('fixture-mode').getByRole('radio').nth(1).click();
  await page.getByRole('button', { name: 'Sonraki hafta' }).click();
  await expect(page.getByTestId('round-label')).toHaveText('2. hafta');
  await awayAndBack();
  await expect(page.getByTestId('round-label')).toHaveText('2. hafta');

  // Maliye: Kararlar bölümü.
  await tab(page, 'Kulüp');
  await page.getByTestId('tab-finance').click();
  const part = page.getByTestId('finance-part').getByRole('radio', { name: 'Kararlar' });
  await part.click();
  await awayAndBack();
  await expect(part).toHaveAttribute('aria-checked', 'true');
});

test('başka kulübün kadrosu: oyuncudan dönünce sekme ve konum durur; müsabaka alt çubuktan baştan açılır', async ({ page }) => {
  await page.goto('./');
  await startGame(page, 'Donus', 'ARAMA-4');
  await tab(page, 'Müsabaka');
  await page.getByTestId('table-row').first().click();
  await page.getByTestId('go-club').click();
  await page.getByTestId('tab-squad').click();
  await expect(page.getByTestId('player-row').first()).toBeVisible();
  // Dokunulacak satır önce görünür yere kaydırılır: konum tam çıkışta ölçülür.
  await page.getByTestId('player-row').nth(12).scrollIntoViewIfNeeded();
  await scroll(page, 330);
  await page.getByTestId('player-row').nth(12).click();
  await expect(page.getByTestId('player-pos')).toBeVisible();
  await page.getByTestId('back').click();
  await expect(page.getByTestId('tab-squad')).toHaveAttribute('aria-selected', 'true');
  await expect.poll(() => top(page)).toBe(330);

  // Müsabaka alt çubuktan açılınca yine puan durumuyla başlar.
  await tab(page, 'Müsabaka');
  await page.getByTestId('tab-stats').click();
  await tab(page, 'Ana Sayfa');
  await tab(page, 'Müsabaka');
  await expect(page.getByTestId('tab-table')).toHaveAttribute('aria-selected', 'true');
});
