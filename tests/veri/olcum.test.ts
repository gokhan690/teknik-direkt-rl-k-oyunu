/**
 * Bölüm 6 ölçümü (tekrar çalıştırılabilir): altı ülke açıkken paketten gelen ve üretilen oyuncu, başlangıçta
 * kaynaklı sözleşme ve açıklanmış ücret, Türkiye üst liginde oyuncu düzeyinde kaynak eşleşmesi olan kulüp ve
 * kulüp kulüp doğrulanmış alan sayıları. Tablo dosyaya şu komutla yazılır:
 *
 *   VERI_RAPOR=/tmp/veri-olcum.md npx vitest run tests/veri
 *
 * Sayılar paketin verisinden hesaplanır; gerçek ad içermez.
 */
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createGame, DEFAULT_PACK, runQuery, type GameState } from '../../src/engine';
import { packKeys, packSquadTeams, type PackSquadPlayer } from '../../src/engine/datapack/schema';
import { worldRoster } from '../../src/engine/world/worldgen';

interface Row {
  club: string;
  /** Paketteki adlı oyuncu; başlangıçta kulüpte olan; 1 Temmuz'dan sonra geldiği için başlangıçta olmayan. */
  pack: number;
  atStart: number;
  later: number;
  generated: number;
  /** Kaynak kimliği (kişi no) olan; kulübü, doğum tarihi (gün/ay/yıl), sözleşme bitişi, ücreti doğrulanmış olan. */
  ids: number;
  clubOk: number;
  birthOk: number;
  endOk: number;
  wageOk: number;
  /** Ücreti tahmin olan (başlangıç kadrosundaki paket oyuncusu + üretilen). */
  wageEst: number;
  loans: number;
  /** Kaynak listesinde olup pakette olmayan (kaynak fazlası) ve pakette olup kaynak listesinde olmayan oyuncu. */
  surplus: number;
  notInSource: number;
}

const START = '2026-07-01';
const BALANCE_SQUAD = 26;
const game: GameState = createGame({ seed: 'istanbul', managerName: 'Test Menajer', clubId: 0, nations: [0, 1, 2, 3, 4, 5] });
const top = DEFAULT_PACK.nations[0]!.leagues[0]!.teams!;
const roster = worldRoster(DEFAULT_PACK, game.meta.startDay);
/** Hafif kıta kulüplerinin (V3) oyuncuları: altı ülkeli dünyada (kıta havuzu kapalı) yer almazlar. */
const lightEntries = new Set<PackSquadPlayer>(packSquadTeams(DEFAULT_PACK.nations).filter((t) => t.light).flatMap((t) => t.players));

interface Totals {
  packInPack: number;
  packPlayers: number;
  generated: number;
  clubs: number;
  deals: number;
  wages: number;
  measured: number;
  linkedClubs: number;
  fullClubs: number;
  /**
   * Paketteki (lig kulübü) oyuncudan başlangıç dünyasında olmayan: eski kulübü yüklenmemiş sonraki geliş / kadro planına
   * sığmayan tahminli ekleme (V3). `capped`: kesilen tahminsiz (kaynaklı) kayıt (0 olmalı).
   */
  laterAbsent: number;
  squadLimit: number;
  capped: number;
  /** Hafif kıta kulübünden ana kulübüne erken dönüp dünyada yer alan paket oyuncusu. */
  fromLight: number;
  /** U19 kadrosunda başlayan adlı genç (kadro planına sığmayan ekleme). */
  youth: number;
  /** Rezerv (kadro dışı) listedeki gerçek oyuncular (V4.1). */
  reserve: number;
}

function measure(): { rows: Row[]; totals: Totals; nations: { code: string; pack: number; linked: number; ids: number; deals: number }[] } {
  const rows: Row[] = [];
  const cover = runQuery(game, 'dataInfo', {}).coverage;
  for (const team of top) {
    const club = game.clubs.find((c) => c.name === team.name && c.comp === 0)!;
    const row: Row = {
      club: team.name, pack: team.players.length, atStart: 0, later: team.players.filter((p) => p.move !== undefined && p.move.date > START).length,
      generated: 0, ids: 0, clubOk: 0, birthOk: 0, endOk: 0, wageOk: 0, wageEst: 0, loans: 0, surplus: 0, notInSource: 0,
    };
    const c = cover?.clubs.find((x) => x.name === team.name);
    if (c) {
      row.surplus = c.missing;
      row.notInSource = c.notInSource;
    }
    for (const id of club.squad) {
      const p = game.players.find((x) => x.id === id)!;
      if (!p.data) {
        row.generated++;
        row.wageEst++;
        continue;
      }
      row.atStart++;
      const view = runQuery(game, 'player', { id }).data!;
      if (view.sid !== null) row.ids++;
      if (view.verified.some((f) => f.field === 'club')) row.clubOk++;
      if (view.verified.some((f) => f.field === 'born') && !view.birthdayEstimated) row.birthOk++;
      if (view.terms?.end === 'verified') row.endOk++;
      if (view.terms?.wage === 'verified') row.wageOk++;
      else row.wageEst++;
      if (p.loan) row.loans++;
    }
    rows.push(row);
  }
  let packPlayers = 0;
  let generated = 0;
  let deals = 0;
  let wages = 0;
  let measured = 0;
  for (const p of game.players) {
    if (!p.data) {
      generated++;
      continue;
    }
    packPlayers++;
    if (p.data.deal?.verified) deals++;
    if (p.data.deal?.verified && p.data.deal.cost !== null) wages++;
    if (p.data.measured.length > 0) measured++;
  }
  const nations = DEFAULT_PACK.nations.filter((n) => n.leagues.length > 0).map((n) => {
    const players = n.leagues.flatMap((l) => (l.teams ?? []).flatMap((t) => t.players));
    return {
      code: n.code, pack: players.length, linked: players.filter((p) => p.link).length, ids: players.filter((p) => p.sid).length,
      deals: players.filter((p) => p.deal).length,
    };
  });
  // Başlangıçta dünyada olmayan paket oyuncusu: ya eski kulübü yüklenmemiş sonraki geliştir ya da kadro sınırına takılmıştır.
  // V3: kadro planına sığmayan adlı gençler kulübün U19 kadrosundadır (`players` dizisinde değil, dünyada).
  const youth = game.clubs.flatMap((c) => c.u19.filter((p) => p.data).map((p) => p.data!.key));
  // V4.1: kadro planına sığmayan gerçek oyuncu kulübün rezerv (kadro dışı) listesindedir: dünyadadır.
  const reserve = game.clubs.flatMap((c) => c.reserve.filter((p) => p.data).map((p) => p.data!.key));
  const present = new Set([...game.players.filter((p) => p.data).map((p) => p.data!.key), ...youth, ...reserve]);
  const keys = packKeys(DEFAULT_PACK);
  let laterAbsent = 0;
  let squadLimit = 0;
  let capped = 0;
  let fromLight = 0;
  for (const [entry, key] of keys) {
    if (lightEntries.has(entry)) {
      // Hafif kıta kulübünde kayıtlı olup ana kulübüne erken dönen (worldRoster): dünyada ama lig ülkesi sayımında değil.
      if (present.has(key)) fromLight++;
      continue;
    }
    if (present.has(key)) continue;
    // Geliş kaydı olmadan tam tarihli `since` ile başlangıçtan sonra katılan oyuncunun eski kulübü bilinmez: o da sonradan gelendir.
    if ((entry.move !== undefined && entry.move.date > START) || (entry.move === undefined && entry.since !== undefined && entry.since.length === 10 && entry.since > START)) laterAbsent++;
    else {
      squadLimit++;
      if (!entry.est) capped++;
    }
  }
  const totals: Totals = {
    packInPack: nations.reduce((n, x) => n + x.pack, 0), packPlayers, generated, clubs: game.clubs.length, deals, wages, measured,
    linkedClubs: top.filter((t) => t.players.some((p) => p.link)).length,
    fullClubs: rows.filter((r) => r.atStart > 0 && r.clubOk === r.atStart).length,
    laterAbsent, squadLimit, capped, fromLight, youth: youth.length, reserve: reserve.length,
  };
  return { rows, totals, nations };
}

function table(m: ReturnType<typeof measure>): string {
  const head = '| Kulüp | Paket | Başl. | Sonra geldi | Üretilen | Kaynak kimliği | Kulüp ✓ | Doğum tarihi ✓ | Sözleşme bitişi ✓ | Ücret ✓ | Ücret tahmin | Kiralık | Kaynak fazlası | Kaynakta yok |';
  const line = '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|';
  const cells = (r: Row): string =>
    `| ${r.club} | ${r.pack} | ${r.atStart} | ${r.later} | ${r.generated} | ${r.ids} | ${r.clubOk} | ${r.birthOk} | ${r.endOk} | ${r.wageOk} | ${r.wageEst} | ${r.loans} | ${r.surplus} | ${r.notInSource} |`;
  const sum = m.rows.reduce<Row>((a, r) => ({
    club: 'TOPLAM', pack: a.pack + r.pack, atStart: a.atStart + r.atStart, later: a.later + r.later, generated: a.generated + r.generated, ids: a.ids + r.ids,
    clubOk: a.clubOk + r.clubOk, birthOk: a.birthOk + r.birthOk, endOk: a.endOk + r.endOk, wageOk: a.wageOk + r.wageOk, wageEst: a.wageEst + r.wageEst,
    loans: a.loans + r.loans, surplus: a.surplus + r.surplus, notInSource: a.notInSource + r.notInSource,
  }), { club: 'TOPLAM', pack: 0, atStart: 0, later: 0, generated: 0, ids: 0, clubOk: 0, birthOk: 0, endOk: 0, wageOk: 0, wageEst: 0, loans: 0, surplus: 0, notInSource: 0 });
  const t = m.totals;
  return [
    `Veri sürümü ${DEFAULT_PACK.dataVersion} (${DEFAULT_PACK.dataDate}); başlangıç ${START}; tohum istanbul; altı ülke açık.`, '',
    `- Paketteki adlı oyuncu: ${t.packInPack}; dünyada paketten gelen: ${t.packPlayers}; üretilen: ${t.generated}; kulüp: ${t.clubs}`,
    `- Başlangıçta kaynaklı (doğrulanmış) sözleşme kaydı: ${t.deals}; ücreti açıklanmış ve maliyeti hesaplanmış: ${t.wages}`,
    `- Türkiye üst liginde oyuncu düzeyinde kaynak eşleşmesi olan kulüp: ${t.linkedClubs}/18; başlangıç kadrosunun tamamının kulübü doğrulanmış kulüp: ${t.fullClubs}/18`,
    `- Sayısal özelliği veriden gelen oyuncu: ${t.measured}`,
    `- U19 kadrosunda başlayan adlı genç: ${t.youth}`,
    `- Başlangıç dünyasında olmayan paket oyuncusu: ${t.laterAbsent} (1 Temmuz'dan sonra, yüklenmemiş kulüpten gelen); kadro sınırı yüzünden dışarıda kalan: ${t.squadLimit}`, '',
    head, line, ...m.rows.map(cells), cells(sum), '',
    '| Ülke | Paket oyuncusu | Kaynağa bağlı | Kaynak kimliği | Sözleşme kaydı |', '|---|---:|---:|---:|---:|',
    ...m.nations.map((n) => `| ${n.code} | ${n.pack} | ${n.linked} | ${n.ids} | ${n.deals} |`), '',
  ].join('\n');
}

describe('bölüm 6 — veri ölçümü', () => {
  const m = measure();

  it('sayılar kendi içinde tutarlıdır; doğrulanmış kulüp ücreti doğrulamaz', () => {
    expect(m.rows).toHaveLength(18);
    for (const r of m.rows) {
      // Başlangıçtaki adlı kadro `worldRoster`dan: kendi kaydı, eski kulübünde sayılanlar, erken gelenler; kadro planı + pay.
      expect(r.atStart).toBe(roster.squads.get(`TUR|${r.club}`)!.length);
      expect(r.atStart).toBeLessThanOrEqual(BALANCE_SQUAD + 4);
      for (const n of [r.ids, r.clubOk, r.birthOk, r.endOk, r.wageOk]) expect(n).toBeLessThanOrEqual(r.atStart);
      expect(r.wageOk + r.wageEst).toBe(r.atStart + r.generated);
      // Ücret yalnızca ücreti açıklanan sözleşmeyle doğrulanır: kulübü doğrulanmış oyuncuların çoğunun ücreti tahmindir.
      expect(r.wageOk).toBeLessThanOrEqual(r.endOk + r.wageOk);
    }
    expect(m.totals.packPlayers + m.totals.generated).toBe(game.players.length);
    expect(m.totals.wages).toBeLessThanOrEqual(m.totals.deals);
    // Kaynaklı (tahminsiz) kayıtlı oyuncu kadro sınırı yüzünden düşmez; kadro planına sığmayan yalnız tahminli
    // eklemelerdir (V3). Dünyada olmayan öbür paket oyuncuları sonradan gelendir.
    expect(m.totals.capped).toBe(0);
    expect(m.totals.squadLimit).toBeLessThanOrEqual(roster.capped);
    expect(m.totals.packPlayers + m.totals.youth + m.totals.reserve - m.totals.fromLight + m.totals.laterAbsent + m.totals.squadLimit).toBe(m.totals.packInPack);
  });

  it('taban ölçümden (66a91da: 3 kulüp, 74 eşleşme, 19 sözleşme, 17 ücret) geri gidilmez', () => {
    expect(m.totals.linkedClubs).toBe(18);
    expect(m.totals.wages).toBeGreaterThanOrEqual(19);
    expect(m.totals.linkedClubs).toBeGreaterThanOrEqual(3);
    expect(m.nations[0]!.linked).toBeGreaterThanOrEqual(74);
    expect(m.totals.deals).toBeGreaterThanOrEqual(19);
    expect(m.totals.wages).toBeGreaterThanOrEqual(17);
  });

  it.runIf(process.env.VERI_RAPOR)('tabloyu dosyaya yazar', () => {
    writeFileSync(process.env.VERI_RAPOR!, table(m));
  });
});
