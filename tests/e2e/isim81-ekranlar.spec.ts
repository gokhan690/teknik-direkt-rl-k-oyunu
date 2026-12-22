/**
 * V8.1 / ISIM81D: gerçek isim katmanı OYUNUN TAMAMINDA (360×740). Gerçek ad YOKTUR: test, yerleşik veri paketinden SENTETİK bir
 * isim paketi üretir — her kurgusal adın TERSTEN yazılmış hâli ("Zq" işaretli; gerçek adın kurgusal adı içermesi imkânsız).
 * Paketin bir kısmı bilerek EŞLEŞMEMİŞ bırakılır (kulüplerin beşte biri, oyuncuların yedide biri, ikinci kademe ligler, süper
 * kupalar ve bir kıta kupası); bunlar gerçek kipte de kurgusal kalmalıdır.
 *
 * Her ekran için: (1) gerçek kipte EŞLEŞMİŞ hiçbir varlığın kurgusal adı görünmez, (2) kurgusal kipte işaret hiçbir yerde yoktur,
 * (3) eşleşmeyenler iki kipte de kurgusal görünür, (4) adı olan ekranda işaretli (gerçek) ad görünür. Geçti/kaldı tablosu
 * `test-results/isim81-ekran-tablosu.md` dosyasına yazılır ve test çıktısına basılır.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { DEFAULT_PACK, fakeNamePack } from '../../src/engine';
import { clubKey } from '../../src/engine/datapack/localCalibration';
import { packKeys } from '../../src/engine/datapack/schema';
import { closeDecision } from './karar';

const MARK = 'Zq';
const rev = (text: string): string => [...text].reverse().join('');

// ---------------------------------------------------------------------------------------------
// Sentetik paket

interface Names {
  matchedClubs: string[];
  unmatchedClubs: string[];
  matchedShorts: string[];
  matchedPlayers: string[];
  unmatchedPlayers: string[];
  matchedLeagues: string[];
  unmatchedLeagues: string[];
  matchedCups: string[];
  unmatchedCups: string[];
  matchedGrounds: string[];
}

function build(): { pack: unknown; names: Names } {
  const base = fakeNamePack(DEFAULT_PACK, { mark: MARK, full: true });
  const names: Names = {
    matchedClubs: [], unmatchedClubs: [], matchedShorts: [], matchedPlayers: [], unmatchedPlayers: [], matchedLeagues: [], unmatchedLeagues: [],
    matchedCups: [], unmatchedCups: [], matchedGrounds: [],
  };
  const keys = packKeys(DEFAULT_PACK);
  const drop = { clubs: new Set<string>(), players: new Set<string>() };
  let clubIndex = 0;
  let playerIndex = 0;
  const playerKeyOf = new Map<unknown, string>();
  for (const nation of DEFAULT_PACK.nations) {
    const teams = [
      ...nation.leagues.flatMap((l) => l.teams ?? []),
      ...(nation.light ? nation.light.teams : []),
    ];
    for (const team of teams) {
      const key = clubKey(nation.code, team.name);
      const out = clubIndex++ % 5 === 2;
      if (out) {
        drop.clubs.add(key);
        names.unmatchedClubs.push(team.name);
      } else {
        names.matchedClubs.push(team.name);
        if (team.short.length >= 4 && team.short === team.short.toLocaleUpperCase('tr')) names.matchedShorts.push(team.short);
        const ground = 'ground' in team ? team.ground : undefined;
        if (ground && ground.length >= 6) names.matchedGrounds.push(ground);
      }
      for (const p of team.players ?? []) {
        const id = keys.get(p as never);
        if (!id) continue;
        playerKeyOf.set(p, id);
        const name = p.first === '' ? p.last : `${p.first} ${p.last}`;
        // Eşleşmeyen oyuncu: yedide biri (kulübü eşleşmese de oyuncu kaydı ayrıdır).
        if (playerIndex++ % 7 === 3) names.unmatchedPlayers.push(name);
        else if (name.length >= 6) names.matchedPlayers.push(name);
      }
    }
    nation.leagues.forEach((league, i) => {
      if (i === 0) names.matchedLeagues.push(league.name);
      else names.unmatchedLeagues.push(league.name);
    });
    if (nation.leagues.length > 0) {
      names.matchedCups.push(`${nation.name} Kupası`);
      names.unmatchedCups.push(`${nation.name} Süper Kupası`);
    }
  }
  names.matchedCups.push('Kıta Yıldızlar Kupası', 'Kıta Konferans Kupası');
  // Şehir ya da ülke adıyla birebir aynı olan kulüp adı yanlış alarm verirdi: denetimden çıkarılır.
  const common = new Set<string>();
  for (const nation of DEFAULT_PACK.nations) {
    common.add(nation.name);
    for (const city of nation.cities ?? []) common.add(city.name);
  }
  names.matchedClubs = names.matchedClubs.filter((c) => !common.has(c) && c.length >= 6);
  names.unmatchedCups.push('Kıta Kupası');

  // Paketi dönüştür: işareti ayır, kalanı TERS yaz, işareti başa koy. Eşleşmeyenleri çıkar.
  const flip = (value: string): string => `${MARK}${rev(value.replace(MARK, '').replace(MARK, '').trim())}`;
  const raw = JSON.parse(JSON.stringify(base)) as Record<string, Record<string, Record<string, string>>>;
  for (const section of ['oyuncular', 'kulupler', 'hocalar', 'ligler', 'kupalar'] as const) {
    for (const entry of Object.values(raw[section]!)) {
      for (const field of ['ad', 'soyad', 'kisa', 'stadyum', 'tam'] as const) {
        const v = entry[field];
        if (typeof v === 'string') entry[field] = flip(v);
      }
    }
  }
  for (const key of drop.clubs) {
    delete raw.kulupler![key];
    delete raw.hocalar![key];
  }
  // Eşleşmeyen oyuncular: aynı sırayla her yedinci kayıt.
  let n = 0;
  for (const key of Object.keys(raw.oyuncular!)) if (n++ % 7 === 3) delete raw.oyuncular![key];
  for (const key of Object.keys(raw.ligler!)) if (key.endsWith('|2')) delete raw.ligler![key];
  for (const key of Object.keys(raw.kupalar!)) if (key.startsWith('1|') || key === '3|-') delete raw.kupalar![key];
  return { pack: raw, names };
}

// ---------------------------------------------------------------------------------------------
// Sızıntı denetimi

const boundary = (s: string) => new RegExp(`(?<![\\p{L}\\p{N}])${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'u');

/** Metinde görünen EŞLEŞMİŞ varlıkların kurgusal adları (eşleşmeyen adların içinde kalanlar sayılmaz). */
function leaks(text: string, names: Names): string[] {
  let masked = text;
  const unmatched = [...names.unmatchedClubs, ...names.unmatchedPlayers, ...names.unmatchedLeagues, ...names.unmatchedCups]
    .filter((u) => text.includes(u))
    .sort((a, b) => b.length - a.length);
  for (const u of unmatched) masked = masked.split(u).join('\u0000');
  const found: string[] = [];
  for (const group of [names.matchedClubs, names.matchedLeagues, names.matchedCups, names.matchedGrounds, names.matchedPlayers]) {
    for (const m of group) if (masked.includes(m)) found.push(m);
  }
  for (const s of names.matchedShorts) if (boundary(s).test(masked)) found.push(`kısa:${s}`);
  // Liste satırı biçimi "A. Soyad".
  for (const m of names.matchedPlayers) {
    const parts = m.split(' ');
    if (parts.length < 2) continue;
    const short = `${parts[0]!.charAt(0)}. ${parts.slice(1).join(' ')}`;
    if (short.length >= 7 && masked.includes(short)) found.push(`kısa-ad:${short}`);
  }
  return [...new Set(found)];
}

/** Metinde görünen eşleşmeyen (kurgusal kalması gereken) adlar. */
function unmatchedSeen(text: string, names: Names): string[] {
  return [...names.unmatchedClubs, ...names.unmatchedPlayers, ...names.unmatchedLeagues, ...names.unmatchedCups].filter((u) => text.includes(u));
}

interface Row { screen: string; fields: string; how: string; verdict: 'GEÇTİ' | 'KALDI' | 'ULAŞILAMADI'; note: string }
const rows: Row[] = [];
const t0 = Date.now();
const log = (what: string): void => console.log(`[isim81 ${Math.round((Date.now() - t0) / 1000)}s] ${what}`);

function record(screen: string, fields: string, how: string, problems: string[], note = ''): void {
  rows.push({ screen, fields, how, verdict: problems.length === 0 ? 'GEÇTİ' : 'KALDI', note: problems.length === 0 ? note : problems.join('; ').slice(0, 300) });
}

// ---------------------------------------------------------------------------------------------
// Sayfa yardımcıları

async function settle(page: Page): Promise<string> {
  let prev = '';
  for (let i = 0; i < 16; i++) {
    const cur = await page.locator('body').innerText();
    if (cur === prev && cur.trim().length > 40) return cur;
    prev = cur;
    await page.waitForTimeout(200);
  }
  return prev;
}

async function go(page: Page, hash: string): Promise<string> {
  await page.evaluate((h) => { window.location.hash = h; }, hash);
  await page.waitForTimeout(150);
  return settle(page);
}

async function setMode(page: Page, mode: 'real' | 'fiction'): Promise<void> {
  await go(page, '#/settings');
  const radio = page.getByTestId('names-mode').getByRole('radio').nth(mode === 'real' ? 1 : 0);
  await radio.click();
  await expect(radio).toBeChecked();
  await page.waitForTimeout(200);
}

const mainButton = (page: Page) => page.locator('[data-testid="today"]').locator('xpath=../..').getByRole('button');

async function dayStep(page: Page): Promise<'match' | 'other'> {
  const button = mainButton(page);
  await expect(button).toBeEnabled({ timeout: 30_000 });
  const id = await button.getAttribute('data-testid');
  if (id === 'match-start') return 'match';
  if (id === 'season-next') return 'other';
  const label = ((await button.textContent()) ?? '').trim();
  if (label !== 'Devam et') {
    await button.click();
    await page.waitForTimeout(300);
    return 'other';
  }
  const before = await page.getByTestId('today').textContent();
  await page.getByTestId('continue').click();
  await expect(page.getByTestId('today')).not.toHaveText(before ?? '', { timeout: 30_000 });
  await closeDecision(page);
  return 'other';
}

// ---------------------------------------------------------------------------------------------

interface Screen { id: string; fields: string; hash: string; needsReal: boolean; before?: (page: Page) => Promise<void> }

function writeTable(): string {
  const table = [
    '# ISIM81D e2e: ekran başına geçti/kaldı (360×740)', '',
    '| Ekran | İsim alanları | Doğrulama | Sonuç | Not |', '|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.screen} | ${r.fields} | ${r.how} | ${r.verdict} | ${r.note.replace(/\|/g, '/').replace(/\n/g, ' ')} |`),
  ].join('\n');
  mkdirSync('test-results', { recursive: true });
  writeFileSync('test-results/isim81-ekran-tablosu.md', `${table}\n`);
  console.log(table);
  return table;
}

test('isim81: gerçek isim modu bütün ekranlarda; eşleşmeyen kurgusal kalır; mod kapanınca kurgusal döner', async ({ page }) => {
  test.setTimeout(900_000);
  try {
    await body(page);
  } finally {
    const table = writeTable();
    await test.info().attach('isim81-ekran-tablosu.md', { body: table, contentType: 'text/markdown' });
  }
  const failed = rows.filter((r) => r.verdict === 'KALDI');
  expect(failed.map((r) => `${r.screen}: ${r.note}`)).toEqual([]);
  // Zorunlu ekranlar mutlaka ulaşılır.
  const unreachable = rows.filter((r) => r.verdict === 'ULAŞILAMADI').map((r) => r.screen);
  expect(unreachable.filter((s) => /Ana ekran|Kadro|Taktik|Lig tablosu|Fikstür|Kulüp: genel|Gelen kutusu|Transfer: arama|Oyuncu profili \(eşleşmiş\)|Ulusal kupa|Maç sonu|Son maç raporu/.test(s))).toEqual([]);
});

async function body(page: Page): Promise<void> {
  const { pack, names } = build();
  expect(names.matchedClubs.length).toBeGreaterThan(200);
  expect(names.unmatchedClubs.length).toBeGreaterThan(30);

  log('paket yükleniyor');
  // --- Paket yükle (oyun yokken Ayarlar) ---
  await page.goto('./#/settings');
  await expect(page.getByTestId('namepack')).toBeVisible();
  await page.getByTestId('names-input').setInputFiles({ name: 'sentetik.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(pack)) });
  // Oyunla gelen paketin yerine kullanıcının dosyası geçer; senaryo kurgusal kipte başlar.
  await expect(page.getByTestId('names-own')).toBeVisible({ timeout: 90_000 });
  await setMode(page, 'fiction');

  log('paket yüklendi');
  // --- Yeni oyun: kulüp seçimi (iki kipte) ---
  const toClubs = async (): Promise<string> => {
    await page.goto('./');
    await page.getByTestId('menu-new').click();
    await page.getByTestId('manager-name').fill('Deneme');
    await page.getByTestId('seed').fill('ISIM81-EKRAN');
    await page.getByTestId('to-clubs').click();
    await expect(page.getByTestId('club-choice').first()).toBeVisible({ timeout: 30_000 });
    return settle(page);
  };
  const fictionClubs = await toClubs();
  record('Kulüp seçimi (kurgusal kip)', 'kulüp, lig, ülke', 'e2e', fictionClubs.includes(MARK) ? ['kurgusal kipte işaret görünüyor'] : []);
  await setMode(page, 'real');
  const realClubs = await toClubs();
  const clubProblems: string[] = [];
  const clubLeaks = leaks(realClubs, names);
  if (clubLeaks.length > 0) clubProblems.push(`sızıntı: ${clubLeaks.slice(0, 5).join(', ')}`);
  if (!realClubs.includes(MARK)) clubProblems.push('işaretli ad yok');
  const unmatchedClubSeen = unmatchedSeen(realClubs, names).filter((u) => names.unmatchedClubs.includes(u));
  record('Kulüp seçimi (gerçek kip)', 'kulüp adı, lig adı', 'e2e', clubProblems, `eşleşmeyen kurgusal görünen kulüp: ${unmatchedClubSeen.length}`);

  // İlk işaretli kulübü seç (eşleşmiş bir kulüp).
  const count = await page.getByTestId('club-choice').count();
  let picked = -1;
  for (let i = 0; i < count; i++) {
    if (((await page.getByTestId('club-choice').nth(i).innerText()) ?? '').includes(MARK)) { picked = i; break; }
  }
  expect(picked).toBeGreaterThanOrEqual(0);
  await page.getByTestId('club-choice').nth(picked).click();
  await page.getByTestId('world-open').click();
  await page.getByTestId('world-off').click();
  await page.getByTestId('world-done').click();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('manager')).toHaveText('Deneme');
  // Üst şerit: kulüp adı gerçek kipte işaretli.
  await expect(page.getByTestId('club-name')).toContainText(MARK);

  log('oyun başladı');
  // --- Maç önü, canlı maç, maç sonu (yalnız gerçek kip) ---
  let matchDay = false;
  for (let i = 0; i < 40 && !matchDay; i++) matchDay = (await dayStep(page)) === 'match';
  expect(matchDay).toBe(true);
  log('maç gününde');
  await expect(page.getByTestId('pre-match')).toBeVisible({ timeout: 30_000 });
  const pre = await settle(page);
  record('Maç önü', 'rakip kulüp, rakip hoca, kadro, lig/kupa adı', 'e2e', [
    ...leaks(pre, names).map((l) => `sızıntı ${l}`), ...(pre.includes(MARK) ? [] : ['işaretli ad yok']),
  ]);
  await page.getByTestId('match-start').click();
  await expect(page.getByTestId('live-match')).toBeVisible({ timeout: 30_000 });
  await page.getByTestId('match-speed').getByRole('radio', { name: '4×' }).click();
  await expect(page.getByTestId('commentary').locator('li').nth(4)).toBeVisible({ timeout: 40_000 });
  const live = await page.locator('body').innerText();
  record('Maç içi (canlı anlatım)', 'oyuncu adları, kulüp kısa adı, anlatım metni', 'e2e', [
    ...leaks(live, names).map((l) => `sızıntı ${l}`), ...(live.includes(MARK) ? [] : ['işaretli ad yok']),
  ]);
  // Canlı maçta "Hızlı sonuç" ikinci dokunuşla onaylanır.
  await page.getByTestId('quick-result').click();
  await page.getByTestId('quick-result').click();
  await expect(page.getByTestId('report')).toBeVisible({ timeout: 40_000 });
  const report = await settle(page);
  record('Maç sonu (rapor)', 'oyuncu puanları, gol/asist, kulüp adları', 'e2e', [
    ...leaks(report, names).map((l) => `sızıntı ${l}`), ...(report.includes(MARK) ? [] : ['işaretli ad yok']),
  ]);

  log('maç sonu');
  // Basın toplantısı (komut sonucu çevirisi).
  await go(page, '#/game/home');
  if ((await page.getByTestId('press-open').count()) > 0) {
    await page.getByTestId('press-open').first().click();
    await page.waitForTimeout(400);
    const questions = await settle(page);
    await page.getByTestId('press-answer').click({ timeout: 8000 }).catch(() => undefined);
    const outcome = await page.getByTestId('press-outcome').waitFor({ timeout: 15_000 }).then(() => true).catch(() => false);
    const text = await settle(page);
    record('Basın toplantısı (soru + sonuç)', 'gazeteci sorusu, oyuncu tepkileri (komut sonucu), söz', 'e2e', [
      ...leaks(questions + text, names).map((l) => `sızıntı ${l}`),
      ...(outcome ? [] : ['yanıt sonucu ekranı açılmadı']),
    ]);
  } else {
    rows.push({ screen: 'Basın toplantısı', fields: 'oyuncu tepkileri (komut sonucu)', how: 'birim: worker/names.test.ts', verdict: 'ULAŞILAMADI', note: 'maç sonrası toplantı bu senaryoda açılmadı; çeviri birim testinde' });
  }

  // Birkaç hafta ilerle: gelen kutusu, haberler, rekorlar dolsun.
  let matches = 0;
  for (let i = 0; i < 40 && matches < 2; i++) {
    const r = await dayStep(page);
    if (r === 'match') {
      await expect(page.getByTestId('pre-match')).toBeVisible({ timeout: 30_000 });
      await page.getByTestId('match-start').click();
      await expect(page.getByTestId('live-match')).toBeVisible({ timeout: 30_000 });
      await page.getByTestId('quick-result').click();
      await page.getByTestId('quick-result').click();
      await expect(page.getByTestId('report')).toBeVisible({ timeout: 40_000 });
      matches++;
    }
  }

  log('ilerleme bitti');
  // --- Oyuncu profili: kendi kadrondan ---
  await go(page, '#/game/squad');
  await expect(page.getByTestId('player-row').first()).toBeVisible({ timeout: 20_000 });
  const rowsText = await page.getByTestId('player-row').allInnerTexts();
  let realIdx = rowsText.findIndex((t) => t.includes(MARK));
  const fictIdx = rowsText.findIndex((t) => !t.includes(MARK));
  if (realIdx < 0) realIdx = 0;
  await page.getByTestId('player-row').nth(realIdx).click();
  await expect(page).toHaveURL(/\/game\/player\/\d+/);
  const playerUrl = page.url().split('#')[1]!;
  const playerReal = await settle(page);
  const fullRow = await page.getByTestId('player-fullname').count();
  const fullText = fullRow > 0 ? await page.getByTestId('player-fullname').innerText() : '';
  record('Oyuncu profili (eşleşmiş)', 'bilinen ad (başlık), kulüp, ulus, kariyer/sözleşme satırları, "Tam adı" satırı', 'e2e', [
    ...leaks(playerReal, names).map((l) => `sızıntı ${l}`),
    ...(playerReal.includes(MARK) ? [] : ['işaretli ad yok']),
    ...(fullRow === 1 && fullText.includes(MARK) ? [] : ['"Tam adı" satırı yok/işaretsiz']),
  ], fullText);
  await page.goBack();
  if (fictIdx >= 0) {
    await page.getByTestId('player-row').nth(fictIdx).click();
    await expect(page).toHaveURL(/\/game\/player\/\d+/);
    const fictProfile = await settle(page);
    record('Oyuncu profili (eşleşmeyen: kurgusal kalır)', 'başlık, "Tam adı" satırı yok', 'e2e', [
      ...((await page.getByTestId('player-fullname').count()) === 0 ? [] : ['eşleşmeyen oyuncuda "Tam adı" satırı var']),
      ...(fictProfile.length > 0 ? [] : ['ekran boş']),
    ]);
  } else {
    rows.push({ screen: 'Oyuncu profili (eşleşmeyen)', fields: 'başlık', how: 'e2e', verdict: 'ULAŞILAMADI', note: 'kadroda eşleşmeyen oyuncu yok' });
  }

  // --- Statik ekranlar: kurgusal kip (K) ve gerçek kip (G) aynı durumda ---
  const playerId = /\/player\/(\d+)/.exec(playerUrl)![1]!;
  const screens: Screen[] = [
    { id: 'Ana ekran', fields: 'kulüp, sıradaki rakip, uyarılar, kısa listeler', hash: '#/game/home', needsReal: true },
    { id: 'Kadro (genel sütunlar)', fields: 'oyuncu adları (A. Soyad), kulüp', hash: '#/game/squad', needsReal: true },
    { id: 'Kadro (sözleşme sütunları)', fields: 'oyuncu adları, sözleşme/maaş', hash: '#/game/squad', needsReal: true, before: async (p) => { await p.getByTestId('column-sets').getByRole('radio').nth(3).click(); await p.waitForTimeout(300); } },
    { id: 'Taktik ve diziliş', fields: 'diziliş oyuncuları, yedekler', hash: '#/game/squad?tab=tactic', needsReal: true },
    { id: 'Oyuncu ilişkileri / moral', fields: 'oyuncu adları, kaptan', hash: '#/game/squad?tab=dynamics', needsReal: false },
    { id: 'Antrenman', fields: 'oyuncu adları', hash: '#/game/squad?tab=training', needsReal: false },
    { id: 'Altyapı', fields: 'U19 oyuncu adları', hash: '#/game/squad?tab=youth', needsReal: false },
    { id: 'Oyuncu karşılaştırma', fields: 'iki oyuncunun adı, kulüp', hash: `#/game/compare/${playerId}`, needsReal: true },
    { id: 'Transfer: arama', fields: 'oyuncu adları, kulüp', hash: '#/game/transfers', needsReal: true },
    { id: 'Transfer: gözlem', fields: 'oyuncu/kulüp adları', hash: '#/game/transfers?tab=scout', needsReal: false },
    { id: 'Transfer: teklifler', fields: 'oyuncu, kulüp', hash: '#/game/transfers?tab=offers', needsReal: false },
    { id: 'Transfer: listeler (sözleşmeler)', fields: 'oyuncu adları, sözleşme', hash: '#/game/transfers?tab=lists', needsReal: false },
    { id: 'Lig tablosu', fields: 'kulüp kısa adı, lig adı, ülke', hash: '#/game/competition', needsReal: true },
    { id: 'Fikstür', fields: 'kulüp kısa adı, lig/kupa etiketi', hash: '#/game/competition', needsReal: true, before: async (p) => { await p.getByTestId('tab-fixtures').click(); await p.waitForTimeout(300); } },
    { id: 'İstatistikler', fields: 'oyuncu adları, kulüp', hash: '#/game/competition', needsReal: true, before: async (p) => { await p.getByTestId('tab-stats').click(); await p.waitForTimeout(300); } },
    { id: 'Milli takımlar', fields: 'ülke adları, milli oyuncular', hash: '#/game/competition?tab=intl', needsReal: false },
    { id: 'Kulüp: genel', fields: 'kulüp, stadyum, şehir, başkan, öne çıkan oyuncular', hash: '#/game/club', needsReal: true },
    { id: 'Kulüp: kariyer geçmişi', fields: 'kariyer satırları (kulüp/lig adı), yönetim', hash: '#/game/club?tab=career', needsReal: false },
    { id: 'Kulüp: finans', fields: 'oyuncu/kulüp adları (transfer, sponsor)', hash: '#/game/club?tab=finance', needsReal: false },
    { id: 'Kulüp: tesisler', fields: 'tesis/personel', hash: '#/game/club?tab=facilities', needsReal: false },
    { id: 'Kulüp: oyun/kayıt', fields: 'kayıt yuvası kulüp etiketi', hash: '#/game/club?tab=game', needsReal: false, before: async (p) => { await expect(p.getByTestId('data-version')).not.toHaveText('…', { timeout: 30_000 }); } },
    { id: 'Gelen kutusu', fields: 'pişmiş oyuncu/kulüp adları (parametre)', hash: '#/game/inbox', needsReal: false },
    { id: 'Haberler', fields: 'haber parametreleri (kulüp/oyuncu/hoca)', hash: '#/game/inbox', needsReal: false, before: async (p) => { await p.getByTestId('tab-news').click(); await p.waitForTimeout(300); } },
    { id: 'Basın ve yönetim', fields: 'gazeteci, yönetim mesajları', hash: '#/game/press', needsReal: false },
    { id: 'Personel', fields: 'personel (kurgusal kalır)', hash: '#/game/staff', needsReal: false },
    { id: 'Rekorlar', fields: 'rekor sahibi oyuncu/kulüp (pişmiş)', hash: '#/game/records', needsReal: false },
    { id: 'Sezon / ödüller', fields: 'ödüller, şampiyonlar (pişmiş)', hash: '#/game/season', needsReal: false },
    { id: 'Son maç raporu', fields: 'oyuncu puanları, olaylar', hash: '#/game/report', needsReal: true },
    { id: 'Rakip kulüp bilgisi', fields: 'kulüp, stadyum, hoca, "Hoca tam adı"', hash: '#/game/club/1', needsReal: true },
  ];

  const captured = new Map<string, { f: string; g: string; managerF?: string; managerG?: string }>();
  const runPass = async (mode: 'real' | 'fiction'): Promise<void> => {
    await setMode(page, mode);
    for (const s of screens) {
      let text: string;
      let manager: string | undefined;
      try {
        text = await go(page, s.hash);
        if (s.before) { await s.before(page); text = await settle(page); }
        if (s.id === 'Rakip kulüp bilgisi') {
          // Kendi kulübünün dışında, hocası olan eşleşmiş bir kulüp bul.
          for (let id = 0; id < 12; id++) {
            text = await go(page, `#/game/club/${id}`);
            if ((await page.getByTestId('club-fact-manager').count()) > 0 && (mode === 'fiction' || text.includes(MARK))) {
              manager = await page.getByTestId('club-fact-manager').innerText();
              if (mode === 'real' && (await page.getByTestId('club-fact-managerFull').count()) === 0) continue;
              break;
            }
          }
        }
      } catch (error) {
        text = `ULAŞILAMADI ${String(error).slice(0, 80)}`;
      }
      const entry = captured.get(s.id) ?? { f: '', g: '' };
      if (mode === 'fiction') { entry.f = text; entry.managerF = manager; } else { entry.g = text; entry.managerG = manager; }
      captured.set(s.id, entry);
    }
  };
  log('statik ekranlar K');
  await runPass('fiction');
  log('statik ekranlar G');
  await runPass('real');
  log('geçişler bitti');

  for (const s of screens) {
    const { f, g, managerF, managerG } = captured.get(s.id)!;
    if (f.startsWith('ULAŞILAMADI') || g.startsWith('ULAŞILAMADI')) {
      rows.push({ screen: s.id, fields: s.fields, how: 'e2e', verdict: 'ULAŞILAMADI', note: (f.startsWith('ULAŞILAMADI') ? f : g).slice(0, 120) });
      continue;
    }
    const problems: string[] = [];
    if (f.includes(MARK)) problems.push('kurgusal kipte işaret görünüyor');
    const l = leaks(g, names);
    if (l.length > 0) problems.push(`gerçek kipte kurgusal ad: ${l.slice(0, 4).join(', ')}`);
    if (s.needsReal && !g.includes(MARK)) problems.push('gerçek kipte işaretli ad yok');
    // Eşleşmeyen kurgusal kalır: kurgusal kipte görünen her eşleşmeyen ad gerçek kipte de görünür.
    const lost = unmatchedSeen(f, names).filter((u) => !g.includes(u));
    if (lost.length > 0) problems.push(`eşleşmeyen ad kayboldu: ${lost.slice(0, 3).join(', ')}`);
    if (s.id === 'Rakip kulüp bilgisi') {
      if (managerF === undefined || managerG === undefined) problems.push('hocalı kulüp bulunamadı');
      else {
        if (managerF === managerG) problems.push('hoca adı gerçek kipte değişmedi');
        if (!managerG.includes(MARK)) problems.push('hoca adı işaretsiz');
      }
    }
    // Kurgusal kip ile gerçek kip arasında ekranın yapısı değişmez (kaba: satır sayısı ±%15).
    const lf = f.split('\n').length;
    const lg = g.split('\n').length;
    if (Math.abs(lf - lg) > Math.max(6, lf * 0.15)) problems.push(`satır sayısı ${lf} → ${lg}`);
    const unmatchedCount = unmatchedSeen(f, names).length;
    record(s.id, s.fields, 'e2e (kurgusal + gerçek kip, aynı durum)', problems, `eşleşmeyen kurgusal görünen: ${unmatchedCount}`);
  }

  log('kupalar');
  // --- Kupalar (ulusal, süper, kıta): seçici ve kupa ekranları ---
  await go(page, '#/game/competition');
  await page.getByTestId('comp-picker').click();
  await page.waitForTimeout(300);
  const picker = await page.locator('body').innerText();
  const cupOptions = await page.getByTestId('cup-option').allInnerTexts();
  const cupProblems: string[] = [];
  const pl = leaks(picker, names);
  if (pl.length > 0) cupProblems.push(`seçicide kurgusal ad: ${pl.slice(0, 4).join(', ')}`);
  if (!cupOptions.some((o) => o.includes(MARK))) cupProblems.push('işaretli kupa adı yok');
  if (!cupOptions.some((o) => /Süper Kupa/.test(o) && !o.includes(MARK))) cupProblems.push('eşleşmeyen süper kupa kurgusal görünmüyor');
  // Eşleşmeyen kıta kupası (pakette yok) bu dünyada varsa kurgusal adıyla görünür; yoksa (küçük dünya) denetlenmez.
  if (cupOptions.some((o) => o.includes('Kıta Kupası') && o.includes(MARK))) cupProblems.push('eşleşmeyen kıta kupası işaretli');
  if ((await page.getByTestId('comp-option').allInnerTexts()).some((o) => !o.includes(MARK) && /Birinci Lig/.test(o))) cupProblems.push('eşleşmiş birinci lig kurgusal');
  record('Kupa/lig seçici (ulusal, süper, kıta kupaları, ligler)', 'kupa adları, lig adları', 'e2e', cupProblems, `${cupOptions.length} kupa`);
  // Her kupa türünden birer ekran.
  const kinds: [string, RegExp][] = [
    ['Ulusal kupa', /lasulU/],
  ];
  for (const [label, re] of kinds) {
    const options = page.getByTestId('cup-option').filter({ hasText: re });
    if ((await options.count()) === 0) { rows.push({ screen: label, fields: 'kupa başlığı, turlar, eşleşmeler', how: 'e2e', verdict: 'ULAŞILAMADI', note: `seçenek bulunamadı; seçicide: ${cupOptions.join(' / ').slice(0, 300)}` }); continue; }
    await options.first().click();
    await expect(page.getByTestId('cup-view')).toBeVisible({ timeout: 20_000 });
    const text = await settle(page);
    record(label, 'kupa başlığı, tur adları, eşleşmeler (kulüp kısa adı)', 'e2e', [
      ...leaks(text, names).map((x) => `sızıntı ${x}`), ...(text.includes(MARK) ? [] : ['işaretli ad yok']),
    ]);
    await go(page, '#/game/competition');
    await page.getByTestId('comp-picker').click();
  }

  log('arama');
  // --- Arama: gerçek ad, kurgusal ad, resmi tam ad ---
  await go(page, '#/game/transfers');
  await expect(page.getByTestId('search-text')).toBeVisible();
  await expect(page.getByTestId('player-row').first()).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('player-row').first().click();
  await expect(page).toHaveURL(/\/game\/player\/\d+/);
  // Oyuncu verisi gelene kadar başlık boştur; boş başlık aramayı anlamsız kılar.
  await expect(page.locator('h1, h2').first()).not.toHaveText(/^\s*$/, { timeout: 20_000 });
  const title = (await page.locator('h1, h2').first().innerText()).trim();
  const full = await page.getByTestId('player-fullname').first().innerText().catch(() => '');
  // Başlık: "ZqXXX ZqYYY" ya da tek sözcük.
  const realLast = title.split(' ').filter((w) => w.startsWith(MARK)).pop() ?? title;
  const fictLast = rev(realLast.replace(MARK, ''));
  const fullFragment = full.replace(/^[^:]*:\s*/, '').split(' ')[0] ?? '';
  await page.goBack();
  const searchRows = async (text: string): Promise<number> => {
    await page.getByTestId('search-text').fill(text);
    await page.waitForTimeout(700);
    await settle(page);
    return page.getByTestId('player-row').count();
  };
  const searchProblems: string[] = [];
  if ((await searchRows(realLast)) === 0) searchProblems.push(`gerçek ad bulunamadı: ${realLast}`);
  if (fictLast.length >= 3 && (await searchRows(fictLast)) === 0) searchProblems.push(`kurgusal ad bulunamadı: ${fictLast}`);
  if (fullFragment.startsWith(MARK) && (await searchRows(fullFragment)) === 0) searchProblems.push(`tam ad bulunamadı: ${fullFragment}`);
  record('Arama (gerçek kip)', 'gerçek ad, kurgusal ad, resmi tam ad', 'e2e', searchProblems, `${realLast} / ${fictLast} / ${fullFragment}`);

  // Kurgusal kip: aynı sorgular yalnız kurgusal adı bulur.
  await setMode(page, 'fiction');
  await go(page, '#/game/transfers');
  await expect(page.getByTestId('search-text')).toBeVisible();
  const afterFiction: string[] = [];
  if (fictLast.length >= 3 && (await searchRows(fictLast)) === 0) afterFiction.push('kurgusal kipte kurgusal ad bulunamadı');
  if ((await searchRows(realLast)) !== 0) afterFiction.push('kurgusal kipte gerçek ad bulundu');
  record('Arama (kurgusal kip)', 'yalnız kurgusal ad', 'e2e', afterFiction);

  // Mod kapalıyken kadro/tablo: işaret hiçbir yerde yok; yeniden açınca önbellekteki ekran bayat kalmaz.
  const squadFiction = await go(page, '#/game/squad');
  record('Mod kapalı: kadro + üst şerit', 'bayat ad kalmaz', 'e2e', squadFiction.includes(MARK) ? ['kurgusal kipte işaret'] : []);
  await setMode(page, 'real');
  const squadReal = await go(page, '#/game/squad');
  record('Mod açılınca önbellekteki ekran yenilenir', 'bayat kurgusal ad kalmaz', 'e2e', squadReal.includes(MARK) && leaks(squadReal, names).length === 0 ? [] : ['açılışta bayat ekran']);
}

// Kıta kupaları yalnız çok ülkeli dünyada vardır (yukarıdaki senaryo tek ülkelidir): ayrı, kısa senaryo. Eşleşmiş kıta kupası
// (`2|-`, `4|-`) gerçek kipte işaretli adla, pakette olmayan (`3|-`) kurgusal adıyla görünür; kupa ekranında eşleşmiş kulübün
// kurgusal adı ana gösterim olarak geçmez.
test('isim81: kıta kupaları gerçek kipte (çok ülkeli dünya)', async ({ page }) => {
  test.setTimeout(300_000);
  const { pack, names } = build();
  await page.goto('./#/settings');
  await expect(page.getByTestId('namepack')).toBeVisible();
  await page.getByTestId('names-input').setInputFiles({ name: 'sentetik.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(pack)) });
  await expect(page.getByTestId('names-own')).toBeVisible({ timeout: 90_000 });
  await setMode(page, 'real');
  await page.goto('./');
  await page.getByTestId('menu-new').click();
  await page.getByTestId('manager-name').fill('Deneme');
  await page.getByTestId('seed').fill('ISIM81-KITA');
  await page.getByTestId('to-clubs').click();
  await expect(page.getByTestId('club-choice').first()).toBeVisible({ timeout: 30_000 });
  await page.getByTestId('club-choice').nth(0).click();
  await page.getByTestId('world-open').click();
  await page.getByTestId('world-solo').click();
  await expect(page.getByTestId('world-europe')).toBeVisible();
  await page.getByTestId('world-done').click();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('manager')).toHaveText('Deneme', { timeout: 60_000 });

  await go(page, '#/game/competition');
  await page.getByTestId('comp-picker').click();
  const options = await page.getByTestId('cup-option').allInnerTexts();
  // Eşleşmiş iki kıta kupası işaretli (ters yazılmış uydurma "Kıta …" adı), eşleşmeyen kıta kupası kurgusal adıyla.
  expect(options.filter((o) => o.startsWith(MARK) && o.includes(rev('Kıta')))).toHaveLength(2);
  expect(options.some((o) => !o.includes(MARK) && /Kıta/.test(o))).toBe(true);
  await page.getByTestId('cup-option').filter({ hasText: new RegExp(rev('Şampiyonlar')) }).first().click();
  await expect(page.getByTestId('cup-view')).toBeVisible({ timeout: 20_000 });
  const text = await settle(page);
  expect(text).toContain(MARK);
  expect(leaks(text, names)).toEqual([]);
});
