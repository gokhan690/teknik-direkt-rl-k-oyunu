/**
 * Veri denetimi (V3 §5–6): `npm run audit:data` paketi denetler ve raporu `docs/VERI-DENETIM.md` dosyasına yazar.
 * Rapor; Önce/Sonra tablosunu, ülke ve kulüp başına kapsamı, sorun sayılarını (eksik oyuncu, uyuşmazlık, kopya,
 * eksik sözleşme, tahminî özellik) ve teyit edilemeyen alanları gösterir. Gerçek ad içermez: kulüpler paketteki
 * benzetilmiş adla, sorunlu kayıtlar paket kimliğiyle verilir.
 *
 * "Önce" sütunu V3 öncesi paketin (54a1f16) aynı tanımlarla ölçülmüş değeridir; "Sonra" her çalıştırmada bugünkü
 * paketten hesaplanır (altı ülkeli dünya, tohum 'istanbul', 1 Temmuz 2026).
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createGame, DEFAULT_PACK, runQuery, type GameState } from '../../src/engine';
import { AUDIT_ISSUES, auditPack, type AuditCounts, type PackAudit } from '../../src/engine/datapack/audit';
import { packCoverage, packKeys, PACK_FACTS, type PackSquadPlayer } from '../../src/engine/datapack/schema';
import { ageOn } from '../../src/engine/core/gameDate';
import { bestPosition, ratingAt } from '../../src/engine/player/rating';
import { toOverall } from '../../src/engine/views/common';
import { DEAL_STATES, START_REASONS, startStatus, WAGE_STATES, type StartReason, type StartStatus } from '../../src/engine/world/startStatus';
import { censusSection } from './sayim';

interface BeforeAfter {
  label: string;
  before: string;
  after: string;
}

const game: GameState = createGame({ seed: 'istanbul', managerName: 'Denetim', clubId: 0, nations: [0, 1, 2, 3, 4, 5] });
const audit: PackAudit = auditPack(DEFAULT_PACK, 15);

const pct = (n: number, of: number): string => (of > 0 ? `%${((100 * n) / of).toFixed(1).replace('.', ',')}` : '–');
const num = (n: number): string => n.toLocaleString('tr-TR');

/** Önce/Sonra: V3 öncesi değerler aynı ölçümle sabit; sonrası bugünkü paketten. */
function beforeAfter(): BeforeAfter[] {
  const byKey = new Map<string, PackSquadPlayer>();
  for (const [entry, key] of packKeys(DEFAULT_PACK)) byKey.set(key, entry);
  let packPlayers = 0;
  let deals = 0;
  let wages = 0;
  let measured = 0;
  let official = 0;
  let confirmed = 0;
  for (const p of game.players) {
    if (!p.data) continue;
    packPlayers++;
    if (p.data.deal?.verified) {
      deals++;
      if (p.data.deal.cost !== null) wages++;
    }
    if (p.data.measured.length > 0) measured++;
    official += p.data.facts.length;
    const entry = byKey.get(p.data.key);
    confirmed += p.data.facts.length + (entry?.press?.filter((f) => !p.data!.facts.some((x) => x.field === f)).length ?? 0);
  }
  const top = game.comps.find((c) => c.nation === 0 && c.tier === 1)!;
  let topNamed = 0;
  let topGenerated = 0;
  for (const id of top.clubs) {
    for (const pid of game.clubs[id]!.squad) {
      if (game.players.find((x) => x.id === pid)!.data) topNamed++;
      else topGenerated++;
    }
  }
  const cells = packPlayers * PACK_FACTS.length;
  const info = runQuery(game, 'dataInfo', {});
  const cover = packCoverage(DEFAULT_PACK);
  return [
    { label: 'Paket futbolcusu (başlangıç dünyasında, altı ülke)', before: '5.005', after: num(packPlayers) },
    { label: 'Paketteki adlı futbolcu (tümü; 288 kıta kulübü dahil)', before: '5.087', after: num(cover.players) },
    { label: 'Süper Lig paket futbolcusu (başlangıç kadrolarında)', before: '299', after: num(topNamed) },
    { label: 'Süper Lig üretilen futbolcu', before: '169', after: num(topGenerated) },
    { label: 'Kaynaklı sözleşme (resmî, başlangıçta)', before: '220', after: num(deals) },
    { label: 'Açıklanmış maaş (resmî)', before: '19', after: num(wages) },
    { label: 'Sayısal özellik verisi bulunan oyuncu', before: '0', after: num(measured) },
    { label: 'Temel veri doğrulama oranı (resmî kaynak)', before: '%1,7', after: `%${String(info.verifiedPct).replace('.', ',')}` },
    { label: 'Temel veri teyit oranı (resmî + basın)', before: '%1,7', after: pct(confirmed, cells) },
    { label: 'Ansiklopedi maddesine bağlı oyuncu', before: '0', after: num(cover.withWiki) },
    { label: 'Gücü dayanaklı tahmin (yöntem + güven işaretli)', before: '0', after: num(cover.estimated) },
    { label: 'Resmî alan hücresi (doğrulanmış, başlangıç dünyasında)', before: '592', after: num(official) },
  ];
}

function countsRow(c: AuditCounts): string[] {
  return [
    num(c.players), pct(c.wiki, c.players), pct(c.birthday, c.players), pct(c.height, c.players), pct(c.foot, c.players), pct(c.shirt, c.players),
    pct(c.career, c.players), pct(c.intl, c.players), num(c.deals), num(c.wages), num(c.loans), num(c.later), num(c.left), num(c.estimated),
  ];
}

const COUNT_HEAD = ['Oyuncu', 'Madde', 'Doğum günü', 'Boy', 'Ayak', 'Forma', 'Kariyer', 'Milli', 'Sözleşme', 'Ücret', 'Kiralık', 'Sonra gelen', 'Sonra giden', 'Güç tahmini'];

function table(head: string[], rows: string[][]): string {
  return [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');
}

interface TopRow {
  nation: string;
  named: number;
  generated: number;
  /** Değeri kaynaklı olan (yalnız ücret listesinde: açıklanmış maaş). */
  sourced: number;
  best: number;
  last: number;
  age: number;
}

type TopBy = 'ca' | 'value' | 'wage';

/**
 * V3 §6 — lig başına ilk 30: altı ülkenin birinci liginde bugünkü yeteneğe (CA), piyasa değerine ya da haftalık brüt
 * ücrete göre en üstteki 30 oyuncunun kaçı paketten (gerçek kadro); en üst ve 30. değer.
 */
function topThirty(by: TopBy): TopRow[] {
  const key = (p: (typeof game.players)[number]): number => (by === 'ca' ? p.ca : by === 'value' ? p.value : (p.contract?.wage ?? 0));
  return game.comps.filter((c) => c.tier === 1 && c.nation >= 0 && c.clubs.length > 0).map((comp) => {
    const players = comp.clubs.flatMap((id) => game.clubs[id]!.squad.map((pid) => game.players.find((p) => p.id === pid)!))
      .sort((a, b) => key(b) - key(a) || a.id - b.id).slice(0, 30);
    const shown = (i: number) => {
      const p = players[i]!;
      return by === 'ca' ? toOverall(ratingAt(p.attrs, p.pos, bestPosition(p.attrs, p.pos))) : key(p);
    };
    const named = players.filter((p) => p.data !== null).length;
    return {
      nation: game.nations[comp.nation]!.code,
      named,
      generated: players.length - named,
      sourced: players.filter((p) => p.data?.deal?.verified && p.data.deal.cost !== null).length,
      best: shown(0),
      last: shown(players.length - 1),
      age: players.reduce((sum, p) => sum + ageOn(p.birth, game.today), 0) / players.length,
    };
  });
}

/** V3 §6 — paketteki her oyuncunun başlangıç durumu (dünya üretiminin kadrolarından; `startStatus`). */
const status: StartStatus[] = startStatus(DEFAULT_PACK, game.meta.startDay);

const REASON_LABEL: Record<StartReason, string> = {
  squad: 'Paketteki kulübünün kadrosunda',
  oldClub: 'Sonradan geldi; başlangıçta paketteki eski kulübünde',
  free: 'Sonradan serbest geldi; başlangıçta serbest oyuncu',
  youth: 'Kadro planına sığmayan genç ekleme; kulübünün U19 kadrosunda başlar',
  reserve: 'Kadro planına sığmayan gerçek oyuncu; kulübünün rezerv (kadro dışı) listesinde başlar, sözleşmeli ve maaşlıdır',
  capped: 'Kadro planına sığmayan, gücü tahminli ekleme; başlangıç dünyasında yok',
  abroad: 'Sonradan geldi; eski kulübü pakette yok (yurt dışı); başlangıç dünyasında yok',
};

interface Reconcile {
  pack: number;
  leagueEntries: number;
  lightEntries: number;
  /** Altı ülkeli dünyada A takımda ya da serbest / rezervde / U19'da / yalnız kıta havuzu açıkken / hiçbir dünyada. */
  senior: number;
  reserve: number;
  youth: number;
  pool: number;
  none: number;
  deals: Record<(typeof DEAL_STATES)[number], number>;
  wages: Record<(typeof WAGE_STATES)[number], number>;
  dealCount: number;
  wageCount: number;
}

function reconcile(): Reconcile {
  const count = <K extends string>(keys: readonly K[], pick: (s: StartStatus) => K | null): Record<K, number> => {
    const out = Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>;
    for (const s of status) {
      const k = pick(s);
      if (k !== null) out[k]++;
    }
    return out;
  };
  return {
    pack: status.length,
    leagueEntries: status.filter((s) => !s.light).length,
    lightEntries: status.filter((s) => s.light).length,
    senior: status.filter((s) => s.world === 'league' && s.reason !== 'youth' && s.reason !== 'reserve').length,
    reserve: status.filter((s) => s.world === 'league' && s.reason === 'reserve').length,
    youth: status.filter((s) => s.reason === 'youth').length,
    pool: status.filter((s) => s.world === 'pool').length,
    none: status.filter((s) => s.world === 'none').length,
    deals: count(DEAL_STATES, (s) => s.deal),
    wages: count(WAGE_STATES, (s) => s.wage),
    dealCount: status.filter((s) => s.deal !== null).length,
    wageCount: status.filter((s) => s.wage !== null).length,
  };
}

/** Süper Lig başlangıç kadroları: kulüp başına kadro boyu, adlı/üretilen ve 26'yı aşan kulüplerde aşımın nedeni. */
function topSquads(): { club: string; size: number; named: number; generated: number; own: number; back: number; early: number }[] {
  const top = game.comps.find((c) => c.nation === 0 && c.tier === 1)!;
  return top.clubs.map((id) => {
    const club = game.clubs[id]!;
    const here = status.filter((s) => s.at === `TUR|${club.name}` && s.world === 'league' && s.reason !== 'youth' && s.reason !== 'reserve' && s.reason !== 'capped');
    const named = club.squad.filter((pid) => game.players.find((p) => p.id === pid)!.data).length;
    return {
      club: club.name, size: club.squad.length, named, generated: club.squad.length - named,
      own: here.filter((s) => s.reason === 'squad').length, back: here.filter((s) => s.reason === 'oldClub').length,
      // V4 A1: öne çekme istisnası kalktı; hiçbir oyuncu yeni kulübünde erken başlamaz.
      early: 0,
    };
  });
}

function startCsv(): string {
  const head = 'kimlik;ulke;kulup;kulup_turu;neden;baslangic_kulubu;dunya;sozlesme;ucret';
  const rows = status.map((s) => [s.key, s.nation, s.club, s.light ? 'kita' : 'lig', s.reason, s.at ?? '', s.world, s.deal ?? '', s.wage ?? ''].join(';'));
  return `${[head, ...rows].join('\n')}\n`;
}

const money = (n: number): string => `€${(n / 1e6).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} mn`;
const weekly = (n: number): string => `€${(n / 1e3).toLocaleString('tr-TR', { maximumFractionDigits: 0 })} bin`;

function startSection(): string[] {
  const r = reconcile();
  const out: string[] = [];
  out.push('## Başlangıç dünyası: kim neden var (§6)', '');
  out.push('Paketteki her oyuncunun 1 Temmuz 2026 başlangıcındaki yeri ve nedeni dünya üretiminin kendi kadrolarından okunur', '(`startStatus`); oyuncu oyuncu liste `docs/BASLANGIC-DURUMU.csv` dosyasındadır (kimlik, kulüp, neden, başladığı kulüp,', 'hangi dünyada, sözleşme ve ücret durumu). Testler bu listenin üretilen dünyayla birebir aynı olduğunu doğrular.', '');
  const reasonRow = (k: StartReason) => {
    const of = status.filter((s) => s.reason === k);
    return [REASON_LABEL[k], `\`${k}\``, num(of.filter((s) => !s.light).length), num(of.filter((s) => s.light).length),
      num(of.filter((s) => s.world === 'league').length), num(of.filter((s) => s.world === 'pool').length), num(of.filter((s) => s.world === 'none').length)];
  };
  out.push(table(['Neden', 'Kod', 'Lig kulübü kaydı', 'Kıta kulübü kaydı', 'Altı ülkeli dünyada', 'Yalnız kıta havuzunda', 'Hiçbir dünyada'],
    [...START_REASONS.map(reasonRow), ['Toplam', '', num(r.leagueEntries), num(r.lightEntries), num(r.senior + r.reserve + r.youth), num(r.pool), num(r.none)]]), '');
  out.push('Farkların açıklaması:', '');
  out.push(`- **${num(r.pack)} paket oyuncusu ↔ ${num(r.senior)} başlangıç oyuncusu.** Paketin ${num(r.lightEntries)} kaydı 288 kıta kulübündedir;`,
    '  bu kulüpler yalnızca kıta havuzu açık kariyerde yüklenir. Kalan ' + `${num(r.leagueEntries)} lig kulübü kaydından ve kıta kulübünden ana kulübüne dönenlerden`,
    `  ${num(r.senior)} oyuncu altı ülkeli dünyada A takımda ya da serbesttir, ${num(r.reserve)} oyuncu kulübünün rezerv listesindedir, ${num(r.youth)} genç U19 kadrosundadır. Kıta havuzu açılınca`,
    `  ${num(r.pool)} oyuncu daha gelir. ${num(r.none)} kayıt hiçbir başlangıç dünyasında yoktur: kadro planına sığmayan tahminli eklemeler`,
    '  (`capped`) ve 1 Temmuz\'dan sonra pakette olmayan bir kulüpten gelenler (`abroad`); paket onları taşır, kariyer ilerledikçe gelmezler.');
  out.push(`- **${num(r.dealCount)} sözleşme ↔ ${num(r.deals.applied)} başlangıçta işlenen.** ${num(r.deals.later)} sözleşme başlangıçtan sonra açıklandı`,
    `  (yaz dönemi imzası: başlangıçta tahminî sözleşme), ${num(r.deals.outside)} sözleşmenin oyuncusu altı ülkeli dünyada değil, ${num(r.deals.unverified)}`,
    '  sözleşmenin kaynağı doğrulanmış sayılmıyor.');
  out.push(`- **${num(r.wageCount)} açıklanmış ücret ↔ ${num(r.wages.applied)} başlangıçta işlenen.** ${num(r.wages.notApplied)} ücretin sözleşmesi başlangıçta`,
    `  işlenmiyor (yukarıdaki nedenler), ${num(r.wages.noRate)} ücretin kuru pakette yok.`);
  const squads = topSquads();
  const total = squads.reduce((n, x) => n + x.size, 0);
  const over = squads.filter((x) => x.size > 26);
  out.push(`- **Süper Lig kadro toplamı ${num(total)}** (önce 468 = 18 × 26). Kadro planı 26'dır; kulübün paketteki kaynaklı kadrosu ya da`,
    '  1 Temmuz\'da eski kulübünde sayılan oyuncular planı aşarsa adlı oyuncu düşürülmez, kadro uzar (en çok `startSlack` + 1).',
    `  Aşan kulüpler: ${over.map((x) => `${x.club} ${x.size} (kendi ${x.own}, eski kulübünde sayılan ${x.back}, erken gelen ${x.early})`).join('; ') || 'yok'}.`, '');
  out.push(table(['Kulüp', 'Kadro', 'Adlı', 'Üretilen', 'Kendi kaydı', 'Eski kulübünde sayılan', 'Erken gelen'], squads.map((x) => [
    x.club, num(x.size), num(x.named), num(x.generated), num(x.own), num(x.back), num(x.early),
  ])), '');
  return out;
}

function report(rows: BeforeAfter[], census: ReturnType<typeof censusSection>): string {
  const out: string[] = [];
  out.push('# Veri denetimi (V3)', '');
  out.push(`Paket sürümü: ${audit.version} · kariyer başlangıcı 1 Temmuz 2026 · komut: \`npm run audit:data\``, '');
  out.push('Kulüp adları oyundaki benzetilmiş adlardır; sorunlu kayıtlar paket kimliğiyle verilir. Gerçek ad yoktur.', '');
  out.push('## Önce / Sonra', '');
  out.push(table(['Ölçüt', 'Önce (54a1f16)', 'Sonra'], rows.map((r) => [r.label, r.before, r.after])), '');
  out.push('Resmî hücreler Türkiye\'den gelir: federasyonun futbolcu bilgileri sayfası (kişi numarasıyla: doğum tarihi, kulüp, sözleşme',
    'başlangıcı ve bitişi) ve KAP özel durum açıklamaları (sözleşme kalemleri, açıklanan ücret). Avrupa\'daki oyuncular için resmî kaynak',
    'işlenmedi; teyitleri basın düzeyindedir (ansiklopedi maddesi, ayrı satırda). Resmî oran yavaş artar, çünkü paydası (adlı oyuncu) da büyüdü.', '');
  out.push('## Ülke başına', '');
  out.push('Yüzdeler alanın dolu olduğu oyuncu oranıdır; alanın kaynağı (resmî, basın, tahmin) "Sorunlar" bölümündeki teyit tablosunda.', '');
  out.push(table(['Ülke', 'Lig kulübü', 'Kıta kulübü', ...COUNT_HEAD, 'Kaynakta olup pakette olmayan'], audit.nations.map((n) => [
    n.nation, num(n.clubs), num(n.lightClubs), ...countsRow(n), num(n.missing),
  ])), '');
  out.push(table(['Toplam', ...COUNT_HEAD], [['', ...countsRow(audit.totals)]]), '');
  out.push(...startSection());
  out.push(...census.lines);
  out.push('## Lig başına ilk 30', '');
  out.push('Altı ülkenin birinci liginde en üstteki 30 oyuncu: kaçı paketteki gerçek kadrodan, kaçı üretilmiş. Güç sırası bugünkü', 'yeteneğe (CA) göre, genel güç 1–99. Değer ve ücret oyunun başlangıç değerlemesidir; yalnız açıklanmış maaşlar kaynaklıdır.', '');
  out.push('### Güce göre', '');
  out.push(table(['Lig', 'Paketten', 'Üretilen', 'En yüksek genel güç', '30. oyuncu', 'Yaş ortalaması'], topThirty('ca').map((r) => [
    r.nation, num(r.named), num(r.generated), num(r.best), num(r.last), r.age.toFixed(1).replace('.', ','),
  ])), '');
  out.push('### Piyasa değerine göre', '');
  out.push(table(['Lig', 'Paketten', 'Üretilen', 'En değerli', '30. oyuncu', 'Yaş ortalaması'], topThirty('value').map((r) => [
    r.nation, num(r.named), num(r.generated), money(r.best), money(r.last), r.age.toFixed(1).replace('.', ','),
  ])), '');
  out.push('### Haftalık brüt ücrete göre', '');
  out.push(table(['Lig', 'Paketten', 'Üretilen', 'Açıklanmış maaş', 'En yüksek ücret', '30. oyuncu'], topThirty('wage').map((r) => [
    r.nation, num(r.named), num(r.generated), num(r.sourced), weekly(r.best), weekly(r.last),
  ])), '');
  out.push('## Sorunlar', '');
  const labels: Record<(typeof AUDIT_ISSUES)[number], string> = {
    duplicate: 'Kopya kayıt (aynı kişi iki kulüpte)',
    shirtClash: 'Aynı kulüpte aynı forma numarası',
    careerClub: 'Kariyerin süren kulübü paketteki kulüple çelişiyor',
    staleCareer: 'Maddedeki kariyer 2024 öncesinde bitiyor (eski madde ya da adaş: elle bakılmalı)',
    ageRange: 'Olağandışı doğum yılı (1980 öncesi, 2011 sonrası)',
    noContract: 'Sözleşmesi kaynaklı değil (bitiş ve ücret tahmin)',
    estimatedAttrs: 'Özellikleri ölçülmemiş (tahmin)',
    unmatched: 'Hiçbir kaynakla eşleşmeyen kayıt',
    namesake: 'Adaş (aynı ad ve soyad; kayıtlar birleştirilmez, ayrı kimlik taşır)',
    birthClash: 'Doğum yılıyla çelişen kariyer (A takım kariyeri ya da katılış 14 yaşından önce)',
    joinClash: 'Katılış tarihi çelişiyor (geliş kaydı ile biyografi 45 günden fazla ayrışıyor)',
    nearCopy: 'Aynı kulüpte benzer adlı kaynaksız kayıt (kopya olabilir: elle bakılmalı)',
    joinUnknown: 'Katılış günü bilinmiyor (2026 içinde; başlangıçta kulübünde sayıldı — tahmin)',
  };
  out.push(table(['Sorun', 'Sayı'], AUDIT_ISSUES.map((k, i) => [labels[k], num(audit.issueCounts[i]!)])), '');
  const samples = audit.issues.filter((x) => x.kind !== 'noContract' && x.kind !== 'estimatedAttrs' && x.kind !== 'joinUnknown');
  if (samples.length > 0) {
    out.push('Örnekler (tür başına en çok 15):', '');
    out.push(table(['Sorun', 'Ülke', 'Kulüp', 'Paket kimliği'], samples.map((x) => [x.kind, x.nation, x.club, `\`${x.key}\``])), '');
  }
  out.push('Ansiklopedi maddesi olan oyuncularda kaynakla teyit edilemeyen alanlar (madde başka değer veriyor ya da alanı vermiyor):', '');
  out.push(table(['Alan', 'Teyitsiz'], PACK_FACTS.map((f, i) => [f, f === 'name' ? 'sayılmaz (ad bilerek benzetilmiş)' : num(audit.unconfirmed[i]!)])), '');
  out.push('## Kulüp başına', '');
  for (const n of audit.nations) {
    out.push(`### ${n.nation}`, '');
    const clubs = audit.clubs.filter((c) => c.nation === n.nation);
    out.push(table(['Kulüp', 'Tür', ...COUNT_HEAD, 'Kaynak listesi', 'Eksik'], clubs.map((c) => [
      c.club, c.light ? 'kıta' : 'lig', ...countsRow(c), c.listed === null ? '–' : num(c.listed), c.missing === null ? '–' : num(c.missing),
    ])), '');
  }
  return `${out.join('\n')}\n`;
}

describe('veri denetimi', () => {
  const rows = beforeAfter();

  it('Önce/Sonra ölçümü geri gitmez; denetim sayıları tutarlıdır', () => {
    const value = (label: string) => Number(rows.find((r) => r.label.startsWith(label))!.after.replace(/\./g, ''));
    expect(value('Paket futbolcusu')).toBeGreaterThanOrEqual(5005);
    expect(value('Süper Lig paket futbolcusu')).toBeGreaterThanOrEqual(299);
    expect(value('Süper Lig üretilen')).toBeLessThanOrEqual(169);
    expect(value('Kaynaklı sözleşme')).toBeGreaterThanOrEqual(220);
    expect(value('Açıklanmış maaş')).toBeGreaterThanOrEqual(19);
    expect(audit.issueCounts[AUDIT_ISSUES.indexOf('duplicate')]).toBe(0);
    expect(audit.totals.players).toBe(packCoverage(DEFAULT_PACK).players);
  });

  it('lig başına ilk 30 (güç, değer, ücret): altı ligin hepsinde en az 27si paketteki gerçek kadrodan', () => {
    for (const by of ['ca', 'value', 'wage'] as const) {
      const top = topThirty(by);
      expect(top).toHaveLength(6);
      for (const row of top) {
        expect(row.generated, `${by} ${row.nation}`).toBeLessThanOrEqual(3);
        expect(row.best, `${by} ${row.nation}`).toBeGreaterThan(row.last);
      }
    }
  });

  it('başlangıç durumu hesabı kapanır: her kayıt bir nedende, sözleşme ve ücret farkı açıklanır', () => {
    const r = reconcile();
    expect(r.leagueEntries + r.lightEntries).toBe(r.pack);
    // Her kalem oyun durumundaki karşılığıyla eşlenir: A takım + serbest (`players`), rezerv listeleri, U19 listeleri.
    expect(r.senior + r.reserve + r.youth + r.pool + r.none).toBe(r.pack);
    expect(r.senior).toBe(game.players.filter((p) => p.data).length);
    expect(r.reserve).toBe(game.clubs.reduce((n, c) => n + c.reserve.filter((p) => p.data).length, 0));
    expect(r.reserve).toBeGreaterThan(0);
    expect(r.youth).toBe(game.clubs.reduce((n, c) => n + c.u19.filter((p) => p.data).length, 0));
    expect(DEAL_STATES.reduce((n, k) => n + r.deals[k], 0)).toBe(r.dealCount);
    // U19'da başlayan adlı gençlerin de sözleşme kaydı olabilir (federasyon kaydı, 2026.12.3).
    const everyone = [...game.players, ...game.clubs.flatMap((c) => [...c.u19, ...c.reserve])];
    expect(r.deals.applied).toBe(everyone.filter((p) => p.data?.deal?.verified).length);
    expect(WAGE_STATES.reduce((n, k) => n + r.wages[k], 0)).toBe(r.wageCount);
    expect(r.wages.applied).toBe(everyone.filter((p) => p.data?.deal?.verified && p.data.deal.cost !== null).length);
    expect(r.dealCount).toBe(audit.totals.deals);
    expect(r.wageCount).toBe(audit.totals.wages);
    for (const x of topSquads()) expect(x.named + x.generated).toBe(x.size);
  });

  it.runIf(process.env.DENETIM_RAPOR)('raporu dosyaya yazar', () => {
    // V4 A1.1: üç dünyanın sayımı ekranlarla aynı fonksiyondan (`worldCensus`); JSON makinece karşılaştırma için.
    const census = censusSection();
    writeFileSync(process.env.DENETIM_RAPOR!, report(rows, census));
    writeFileSync(join(dirname(process.env.DENETIM_RAPOR!), 'sayim.json'), `${JSON.stringify(census.json, null, 1)}\n`);
    writeFileSync(join(dirname(process.env.DENETIM_RAPOR!), 'BASLANGIC-DURUMU.csv'), startCsv());
  });
});
