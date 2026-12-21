import { describe, expect, it } from 'vitest';
import { EngineError } from '../model/errors';
import { A } from '../model/attrs';
import {
  applyImport, convertWage, formatImport, importTemplate, parseImport, toTotal, validateImport, IMPORT_COLUMNS, IMPORT_COLUMNS_V2, IMPORT_FORMAT, IMPORT_METRICS, IMPORT_VERSION,
  IMPORT_VERSION_2,
  type ImportFile, type ImportRow,
} from './importData';
import { syntheticImport, syntheticPack, SAMPLE_URL } from './importSample';
import { entryLabels, packMeasure } from './provenance';
import { packKeys, validatePack, PACK_IMPORT_FIELDS, PACK_ROLES, PACK_IMPORT_UNITS, type DataPack, type PackSquadPlayer } from './schema';

/**
 * V4 A2 — sürümlü içe aktarma. Bütün veriler sentetiktir (`importSample.ts`): gerçek kişi, kulüp ya da kaynak yoktur.
 */

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const file = (rows: ImportRow[]): ImportFile => ({ format: IMPORT_FORMAT, version: IMPORT_VERSION, rows });
const row = (more: Partial<ImportRow> = {}): ImportRow => ({
  player: 'syn:p01', season: 2025, metric: 'goals', value: 10, unit: 'total', source: 'syn-olcum', kind: 'provider', date: '2026-06-30', conf: 3,
  team: null, minutes: 1800, url: SAMPLE_URL, sourceName: null, ...more,
});
const byKey = (pack: DataPack, key: string): PackSquadPlayer => {
  for (const [entry, k] of packKeys(pack)) if (k === key) return entry;
  throw new Error(key);
};
const codes = (rows: ImportRow[], pack: DataPack = syntheticPack()): string[] => validateImport(rows, pack).map((i) => `${i.level}:${i.code}:${i.row}`);
const write = (pack: DataPack, rows: ImportRow[]) => applyImport(pack, file(rows), { dryRun: false });

describe('içe aktarma — biçim', () => {
  it('JSON ve CSV aynı sütunları taşır; gidiş-dönüş aynı satırları verir', () => {
    const sample = syntheticImport();
    for (const kind of ['json', 'csv'] as const) {
      const parsed = parseImport(formatImport(sample, kind, ['açıklama, virgüllü']), kind);
      expect(parsed.issues).toEqual([]);
      expect(parsed.file).toEqual(sample);
    }
    expect(formatImport(sample, 'csv').split('\n')[1]).toBe(IMPORT_COLUMNS.join(','));
  });

  it('boş şablon geçerlidir ve satır taşımaz', () => {
    for (const kind of ['json', 'csv'] as const) {
      const parsed = parseImport(importTemplate(kind, ['not']), kind);
      expect(parsed.issues).toEqual([]);
      expect(parsed.file!.rows).toEqual([]);
    }
  });

  it('biçim ve sürüm denetlenir: başka biçim, bilinmeyen sürüm, bilinmeyen ya da eksik sütun reddedilir', () => {
    expect(parseImport('{"format":"baska","version":1,"rows":[]}', 'json')).toEqual({ file: null, issues: [{ level: 'error', code: 'format', row: -1 }] });
    // V4.1: sürüm 2 tanımlıdır (sezon kayıtları); bilinmeyen sürüm (3) reddedilir.
    expect(parseImport('{"format":"tdimport","version":2,"rows":[]}', 'json').issues).toEqual([]);
    expect(parseImport('{"format":"tdimport","version":3,"rows":[]}', 'json').issues[0]).toMatchObject({ code: 'version', detail: '3' });
    expect(parseImport('bozuk', 'json').file).toBeNull();
    expect(parseImport('player,season\n', 'csv').issues[0]!.code).toBe('format');
    expect(parseImport('# tdimport,9\nplayer\n', 'csv').issues[0]!.code).toBe('version');
    const missing = parseImport('# tdimport,1\nplayer,season,metric,value,unit,source,kind,date\n', 'csv');
    expect(missing.file).toBeNull();
    expect(missing.issues).toEqual([{ level: 'error', code: 'columns', row: -1, detail: 'conf' }]);
    expect(parseImport(`# tdimport,1\n${IMPORT_COLUMNS.join(',')},gizli\n`, 'csv').issues[0]).toMatchObject({ code: 'columns', detail: 'gizli' });
    expect(parseImport('{"format":"tdimport","version":1,"rows":[{"player":"x","anahtar":"1"}]}', 'json').issues[0]).toMatchObject({ code: 'columns', row: 0, detail: 'anahtar' });
  });

  it('CSV: tırnaklı hücre, boş hücre ve sayıya çevrilemeyen değer', () => {
    const csv = `# tdimport,1\n# not\n${IMPORT_COLUMNS.join(',')}\nsyn:p01,2025,goals,on,total,syn-olcum,provider,2026-06-30,3,"Sentetik, A",1800,${SAMPLE_URL},"Ad ""takma"""\n`;
    const parsed = parseImport(csv, 'csv');
    expect(parsed.issues).toEqual([]);
    const r = parsed.file!.rows[0]!;
    expect(r.team).toBe('Sentetik, A');
    expect(r.sourceName).toBe('Ad "takma"');
    expect(Number.isNaN(r.value)).toBe(true);
    expect(codes([r])).toContain('error:badNumber:0');
  });

  it('ölçüt ve birim listeleri kapalıdır; her ölçüt paketin bir alanına yazar', () => {
    expect([...PACK_IMPORT_UNITS]).toEqual(['total', 'per90', 'percent', 'rating_1_20', 'eur_week', 'eur_year', 'year']);
    for (const m of IMPORT_METRICS) {
      // Sezon kaydı ölçütleri (sürüm 2) künye alanı değil, `seasons[]` kaydına yazar; sözlükleri `SEASON_METRICS`'tir.
      if (m.season !== undefined) expect(m.field).toBe(`seasons.${m.season}`);
      else expect(PACK_IMPORT_FIELDS, m.metric).toContain(m.field);
      for (const u of m.units) expect(PACK_IMPORT_UNITS).toContain(u);
    }
    const names = IMPORT_METRICS.map((m) => m.metric);
    for (const need of ['goals', 'shots', 'keyPasses', 'crosses', 'dribbles', 'tackles', 'interceptions', 'aerialWon', 'aerialLost', 'claims', 'passPct', 'savePct', 'attr.pace', 'wage', 'contractEnd']) {
      expect(names).toContain(need);
    }
  });
});

describe('içe aktarma — birim çevrimi', () => {
  it('90 dakika başına → toplam: dakikayla çarpılır, en yakın tam sayı', () => {
    expect(toTotal(2.5, 1800)).toBe(50);
    expect(toTotal(0.42, 900)).toBe(4);
    expect(toTotal(0, 3000)).toBe(0);
  });

  it('ücret: yıllık → haftalık 52ye bölünür, haftalık → yıllık 52 ile çarpılır', () => {
    expect(convertWage(1040000, 'eur_year', 'week')).toBe(20000);
    expect(convertWage(1040000, 'eur_year', 'year')).toBe(1040000);
    expect(convertWage(12000, 'eur_week', 'year')).toBe(624000);
    expect(convertWage(12000, 'eur_week', 'week')).toBe(12000);
    expect(convertWage(1000001, 'eur_year', 'week')).toBe(19231);
  });

  it('pakete çevrilmiş değer yazılır, künyede dosyadaki özgün değer ve birim kalır', () => {
    const { pack } = write(syntheticPack(), [row({ metric: 'shots', value: 2.5, unit: 'per90' }), row({ player: 'syn:p02', metric: 'wage', value: 1040000, unit: 'eur_year', minutes: null })]);
    const p1 = byKey(pack, 'syn:p01');
    expect(p1.stats).toEqual({ min: 1800, shots: 50 });
    expect(p1.imp!['stats.shots']).toEqual({ src: 'syn-olcum', date: '2026-06-30', season: 2025, conf: 3, unit: 'per90', value: 2.5, min: 1800 });
    const p2 = byKey(pack, 'syn:p02');
    expect(p2.deal).toEqual({ cur: 'EUR', src: 'syn-olcum', date: '2026-06-30', wage: 20000, per: 'week' });
    expect(p2.imp!['deal.wage']).toMatchObject({ unit: 'eur_year', value: 1040000 });
  });
});

describe('içe aktarma — doğrulama', () => {
  it('sentetik örnek hatasızdır', () => {
    expect(validateImport(syntheticImport().rows, syntheticPack())).toEqual([]);
  });

  it('oyuncu: ada göre eşleşmez; bilinmeyen, boş ve iki kayda uyan kimlik reddedilir', () => {
    expect(codes([row({ player: 'Örnek Bir' })])).toEqual(['error:unknownPlayer:0']);
    expect(codes([row({ player: '' })])).toEqual(['error:playerMissing:0']);
    expect(codes([row({ player: 'wiki:123' })])).toEqual(['error:unknownPlayer:0']);
    // Bir kaydın paket kimliği başka bir kaydın kaynak kimliğiyle aynıysa hangisi kastedildiği bilinemez.
    const pack = syntheticPack();
    pack.nations[0]!.leagues[0]!.teams![0]!.players[2]!.id = 'syn:1001';
    expect(codes([row({ player: 'syn:1001' })], pack)).toEqual(['error:ambiguousPlayer:0']);
  });

  it('adaşlar kendiliğinden birleştirilmez: türetilmiş kimlik reddedilir, kaynak kimliği kabul edilir', () => {
    expect(codes([row({ player: 'syn:adas-ornek:2001' })])).toEqual(['error:namesake:0']);
    expect(codes([row({ player: 'syn:adas-ornek:2001~2' })])).toEqual(['error:namesake:0']);
    expect(codes([row({ player: 'syn:2001' })])).toEqual([]);
    const { pack, report } = write(syntheticPack(), [row({ player: 'syn:2001' }), row({ player: 'syn:adas-ornek:2001~2' })]);
    expect(report.totals).toMatchObject({ added: 1, rejected: 1 });
    const namesakes = [...packKeys(pack).keys()].filter((p) => p.first === 'Adaş');
    expect(namesakes.map((p) => [p.sid, p.stats?.goals])).toEqual([[undefined, undefined], ['syn:2001', 10]]);
  });

  it('ölçüt, birim ve aralık', () => {
    expect(codes([row({ metric: 'xg' })])).toEqual(['error:unknownMetric:0']);
    expect(codes([row({ unit: 'percent' })])).toEqual(['error:badUnit:0']);
    expect(codes([row({ metric: 'attr.pace', unit: 'total' })])).toEqual(['error:badUnit:0']);
    expect(codes([row({ metric: 'attr.pace', unit: 'rating_1_20', value: 21 })])).toEqual(['error:outOfRange:0']);
    expect(codes([row({ metric: 'attr.pace', unit: 'rating_1_20', value: 12.5 })])).toEqual(['error:outOfRange:0']);
    expect(codes([row({ metric: 'passPct', unit: 'percent', value: 120 })])).toEqual(['error:outOfRange:0']);
    expect(codes([row({ value: -1 })])).toEqual(['error:outOfRange:0']);
    expect(codes([row({ value: 3.5 })])).toEqual(['error:outOfRange:0']);
    expect(codes([row({ value: null })])).toEqual(['error:outOfRange:0']);
    expect(codes([row({ metric: 'contractEnd', unit: 'year', value: 2024, minutes: null })])).toEqual(['error:outOfRange:0']);
    expect(codes([row({ season: 26 })])).toEqual(['error:badSeason:0']);
    expect(codes([row({ conf: 4 })])).toEqual(['error:badConf:0']);
    expect(codes([row({ conf: null })])).toEqual(['error:badConf:0']);
  });

  it('kaynak ve tarih zorunludur; pakette olan kaynağın türü tutmalı; yeni resmî kaynak bağlantı ister', () => {
    expect(codes([row({ source: '' })])).toEqual(['error:sourceMissing:0']);
    expect(codes([row({ kind: 'unreached' })])).toEqual(['error:badSourceKind:0']);
    expect(codes([row({ kind: 'söylenti' })])).toEqual(['error:badSourceKind:0']);
    expect(codes([row({ source: 'syn-kap', kind: 'press' })])).toEqual(['error:sourceKindMismatch:0']);
    expect(codes([row({ url: null })])).toEqual(['error:sourceUrlMissing:0']);
    expect(codes([row({ url: 'http://acik.invalid' })])).toEqual(['error:badUrl:0']);
    expect(codes([row({ kind: 'press', url: null })])).toEqual([]);
    expect(codes([row({ date: '' })])).toEqual(['error:dateMissing:0']);
    expect(codes([row({ date: '2026-02-30' })])).toEqual(['error:badDate:0']);
    expect(codes([row({ date: '30.06.2026' })])).toEqual(['error:badDate:0']);
  });

  it('dakika: istatistikte zorunlu; aynı sezonun satırları tek dakika toplamına dayanır', () => {
    expect(codes([row({ minutes: null })])).toEqual(['error:minutesMissing:0']);
    expect(codes([row({ minutes: null, unit: 'per90', value: 0.4 })])).toEqual(['error:minutesMissing:0']);
    expect(codes([row({ minutes: 0 })])).toEqual(['error:badMinutes:0']);
    expect(codes([row(), row({ metric: 'shots', minutes: 1700 })])).toEqual(['error:minutesConflict:0', 'error:minutesConflict:1']);
    expect(codes([row({ metric: 'attr.pace', unit: 'rating_1_20', minutes: null })])).toEqual([]);
  });

  it('takım uyuşmazlığı uyarıdır (satır işlenir); çelişen tekrar satır hatadır, birebir tekrar uyarıdır', () => {
    expect(codes([row({ team: 'Sentetik A' })])).toEqual([]);
    expect(codes([row({ team: 'Sentetik B' })])).toEqual(['warning:teamMismatch:0']);
    expect(write(syntheticPack(), [row({ team: 'Sentetik B' })]).report.totals.added).toBe(1);
    expect(codes([row(), row({ value: 11 })])).toEqual(['error:duplicateRow:0', 'error:duplicateRow:1']);
    // Aynı oyuncu iki ayrı kimlikle (paket kimliği ve kaynak kimliği) yazılsa da aynı kayıttır.
    expect(codes([row(), row({ player: 'syn:1001', value: 12 })])).toEqual(['error:duplicateRow:0', 'error:duplicateRow:1']);
    expect(codes([row(), row()])).toEqual(['warning:repeatedRow:1']);
    expect(codes([row(), row({ season: 2024, minutes: 900, date: '2025-06-30' })])).toEqual([]);
  });

  it('sözleşme: başka para birimindeki kayda avro ücret, resmî kayda basın değeri karıştırılmaz', () => {
    const wage = (more: Partial<ImportRow>) => row({ metric: 'wage', unit: 'eur_week', value: 9000, minutes: null, source: 'syn-kap', kind: 'kap', url: null, date: '2026-07-10', ...more });
    expect(codes([wage({ player: 'syn:p04' })])).toEqual(['error:dealCurrency:0']);
    expect(codes([wage({ player: 'syn:p05', source: 'syn-basin', kind: 'press' })])).toEqual(['error:dealSourceConflict:0']);
    expect(codes([wage({ player: 'syn:p05' })])).toEqual([]);
    const { report, pack } = write(syntheticPack(), [wage({ player: 'syn:p04' }), wage({ player: 'syn:p05', source: 'syn-basin', kind: 'press' })]);
    expect(report.totals.rejected).toBe(2);
    expect(pack).toEqual(syntheticPack());
  });
});

describe('içe aktarma — uygulama', () => {
  it('deneme modu varsayılandır: paket değişmez, rapor yazma moduyla aynı sayıları verir', () => {
    const pack = syntheticPack();
    const before = clone(pack);
    const dry = applyImport(pack, syntheticImport());
    expect(dry.report.dryRun).toBe(true);
    expect(dry.pack).toBe(pack);
    expect(pack).toEqual(before);
    const real = applyImport(pack, syntheticImport(), { dryRun: false });
    expect(real.report.dryRun).toBe(false);
    expect({ ...real.report, dryRun: true }).toEqual(dry.report);
    expect(dry.report.totals).toEqual({ added: 9, updated: 0, unchanged: 0, skippedOlder: 0, rejected: 0 });
    expect(dry.report.sourcesAdded).toEqual(['syn-olcum']);
    expect(dry.report.players).toBe(3);
    expect(dry.report.metrics.find((m) => m.metric === 'wage')!.counts.added).toBe(2);
  });

  it('yazma modu girdiyi değiştirmez; sonuç paket doğrulamadan geçer ve doğrulama onu değiştirmez', () => {
    const pack = syntheticPack();
    const before = clone(pack);
    const { pack: out } = applyImport(pack, syntheticImport(), { dryRun: false });
    expect(pack).toEqual(before);
    expect(out).not.toBe(pack);
    expect(validatePack(clone(out))).toEqual(out);
    expect(out.sources!.map((s) => s.id)).toEqual(['syn-kap', 'syn-basin', 'syn-olcum']);
  });

  it('aynı dosya iki kez işlenince sonuç değişmez', () => {
    const once = applyImport(syntheticPack(), syntheticImport(), { dryRun: false });
    const twice = applyImport(once.pack, syntheticImport(), { dryRun: false });
    expect(twice.pack).toEqual(once.pack);
    expect(twice.report.totals).toEqual({ added: 0, updated: 0, unchanged: 9, skippedOlder: 0, rejected: 0 });
    expect(twice.report.sourcesAdded).toEqual([]);
    // CSV ve JSON'dan okunan aynı dosya aynı paketi verir.
    const viaCsv = applyImport(syntheticPack(), parseImport(formatImport(syntheticImport(), 'csv'), 'csv').file!, { dryRun: false });
    expect(viaCsv.pack).toEqual(once.pack);
  });

  it('satır sırası sonucu değiştirmez', () => {
    const rows = syntheticImport().rows;
    const forward = write(syntheticPack(), rows).pack;
    const backward = write(syntheticPack(), [...rows].reverse()).pack;
    expect(byKey(backward, 'syn:p01').stats).toEqual(byKey(forward, 'syn:p01').stats);
    expect(byKey(backward, 'syn:p02').deal).toEqual(byKey(forward, 'syn:p02').deal);
    expect(byKey(backward, 'syn:p03').imp).toEqual(byKey(forward, 'syn:p03').imp);
  });

  it('eski kaynak yenisini ezemez: önce geçerlilik tarihi, eşitse güven düzeyi', () => {
    const attr = (more: Partial<ImportRow>) => row({ metric: 'attr.pace', unit: 'rating_1_20', minutes: null, value: 15, ...more });
    const base = write(syntheticPack(), [attr({})]).pack;
    const older = write(base, [attr({ value: 9, date: '2025-12-31' })]);
    expect(older.report.totals).toMatchObject({ skippedOlder: 1, updated: 0 });
    expect(older.pack).toEqual(base);
    const weaker = write(base, [attr({ value: 9, conf: 2, source: 'syn-basin', kind: 'press', url: null })]);
    expect(weaker.report.totals.skippedOlder).toBe(1);
    expect(byKey(weaker.pack, 'syn:p01').attrs).toEqual({ pace: 15 });
    // Tam eşitlikte (aynı tarih, aynı güven, farklı değer) paketteki kalır ve uyarı verilir.
    const tie = write(base, [attr({ value: 9 })]);
    expect(tie.report.totals.skippedOlder).toBe(1);
    expect(tie.report.issues).toEqual([{ level: 'warning', code: 'tie', row: 0 }]);
    const newer = write(base, [attr({ value: 16, date: '2026-09-01', conf: 1 })]);
    expect(newer.report.totals.updated).toBe(1);
    expect(byKey(newer.pack, 'syn:p01').attrs).toEqual({ pace: 16 });
    expect(byKey(newer.pack, 'syn:p01').imp!['attrs.pace']).toMatchObject({ date: '2026-09-01', conf: 1, value: 16 });
    // Yeniden sonra eski dosya yeniden işlenirse yine ezemez.
    expect(write(newer.pack, [attr({})]).pack).toEqual(newer.pack);
    // Aynı tarihte daha güvenilir kaynak günceller.
    const lowFirst = write(syntheticPack(), [attr({ value: 9, conf: 1 })]).pack;
    expect(byKey(write(lowFirst, [attr({ value: 15, conf: 3 })]).pack, 'syn:p01').attrs).toEqual({ pace: 15 });
  });

  it('paketin kendi sözleşme kaydı da korunur: eski tarihli değer ezemez, yeni tarihli resmî değer kaydın döneminde yazılır', () => {
    const wage = (more: Partial<ImportRow>) => row({ player: 'syn:p05', metric: 'wage', unit: 'eur_week', value: 12000, minutes: null, source: 'syn-kap', kind: 'kap', url: null, ...more });
    const old = write(syntheticPack(), [wage({ date: '2026-05-01' })]);
    expect(old.report.totals.skippedOlder).toBe(1);
    expect(old.pack).toEqual(syntheticPack());
    const fresh = write(syntheticPack(), [wage({ date: '2026-08-01' }), wage({ date: '2026-08-01', metric: 'contractEnd', unit: 'year', value: 2029 })]);
    expect(fresh.report.totals.updated).toBe(2);
    // Kayıt yıllık tutulduğu için haftalık 12.000 → yıllık 624.000 yazılır; kaydın kaynağı ve tarihi yerinde kalır.
    expect(byKey(fresh.pack, 'syn:p05').deal).toEqual({ cur: 'EUR', wage: 624000, until: 2029, src: 'syn-kap', date: '2026-06-01' });
    expect(byKey(fresh.pack, 'syn:p05').imp!['deal.wage']).toMatchObject({ unit: 'eur_week', value: 12000, date: '2026-08-01' });
  });

  it('istatistik bloğu sezon ve dakikayla bir bütündür: yeni sezon bloğu yeniler, eski sezon yeniyi ezemez', () => {
    const s25 = [row({ value: 11 }), row({ metric: 'shots', value: 60 })];
    const s24 = [row({ season: 2024, minutes: 900, date: '2025-06-30', value: 4 }), row({ season: 2024, minutes: 900, date: '2025-06-30', metric: 'tackles', value: 20 })];
    const first = write(syntheticPack(), s24).pack;
    expect(byKey(first, 'syn:p01').stats).toEqual({ min: 900, goals: 4, tackles: 20 });
    const second = write(first, s25);
    // Eski sezonun müdahale sayısı yeni sezonun dakikasıyla karıştırılmaz: blok bütün olarak yenilenir.
    expect(byKey(second.pack, 'syn:p01').stats).toEqual({ min: 1800, goals: 11, shots: 60 });
    expect(Object.keys(byKey(second.pack, 'syn:p01').imp!).sort()).toEqual(['stats.goals', 'stats.min', 'stats.shots']);
    expect(second.report.metrics.find((m) => m.metric === 'goals')!.counts.updated).toBe(1);
    const back = write(second.pack, s24);
    expect(back.report.totals).toMatchObject({ skippedOlder: 2, added: 0, updated: 0 });
    expect(back.pack).toEqual(second.pack);
    // İki sezon tek dosyada: sonuç aynı, ikinci işleyişte değişmez.
    const both = write(syntheticPack(), [...s25, ...s24]);
    expect(byKey(both.pack, 'syn:p01').stats).toEqual({ min: 1800, goals: 11, shots: 60 });
    expect(write(both.pack, [...s25, ...s24]).pack).toEqual(both.pack);
    // Aynı sezonun güncel dakikası (sezon içi yeni okuma) da bloğu yeniler.
    const mid = write(second.pack, [row({ minutes: 2000, date: '2026-07-15', value: 12 })]);
    expect(byKey(mid.pack, 'syn:p01').stats).toEqual({ min: 2000, goals: 12 });
  });

  it('paketin künyesiz (eski) istatistiği içe aktarılan blokla değiştirilir; rol ve lig düzeyi korunur', () => {
    const pack = syntheticPack();
    byKey(pack, 'syn:p06').stats = { min: 900, goals: 3, lvl: 70, role: PACK_ROLES[0]! };
    validatePack(clone(pack));
    const { pack: out, report } = write(pack, [row({ player: 'syn:p06', value: 7, minutes: 2100 })]);
    expect(report.totals.updated).toBe(1);
    expect(byKey(out, 'syn:p06').stats).toEqual({ min: 2100, lvl: 70, role: PACK_ROLES[0], goals: 7 });
  });

  it('hatalı satır reddedilir, kalanlar işlenir; ölçüt başına sayılır', () => {
    const { report, pack } = write(syntheticPack(), [row(), row({ player: 'yok', metric: 'shots' }), row({ metric: 'xg' })]);
    expect(report.totals).toEqual({ added: 1, updated: 0, unchanged: 0, skippedOlder: 0, rejected: 2 });
    expect(report.metrics).toEqual([
      { metric: '?', counts: { added: 0, updated: 0, unchanged: 0, skippedOlder: 0, rejected: 1 } },
      { metric: 'goals', counts: { added: 1, updated: 0, unchanged: 0, skippedOlder: 0, rejected: 0 } },
      { metric: 'shots', counts: { added: 0, updated: 0, unchanged: 0, skippedOlder: 0, rejected: 1 } },
    ]);
    expect(byKey(pack, 'syn:p01').stats).toEqual({ min: 1800, goals: 10 });
  });
});

describe('içe aktarma — paket şeması ve etiketler', () => {
  const pathOf = (raw: unknown): string => {
    try {
      validatePack(raw);
    } catch (e) {
      if (e instanceof EngineError && e.code === 'pack.invalid') return String(e.params.path);
      throw e;
    }
    return '';
  };

  it('künye (`imp`) şemada denetlenir: bilinmeyen alan, pakette olmayan değer ve listede olmayan kaynak reddedilir', () => {
    const good = applyImport(syntheticPack(), syntheticImport(), { dryRun: false }).pack;
    expect(pathOf(clone(good))).toBe('');
    expect(pathOf(syntheticPack())).toBe('');
    const mark = { src: 'syn-kap', date: '2026-06-30', season: 2025, conf: 3, unit: 'rating_1_20', value: 12 };
    const withImp = (imp: Record<string, unknown>, attrs?: Record<string, number>): unknown => {
      const pack = clone(syntheticPack()) as unknown as { nations: { leagues: { teams: { players: Record<string, unknown>[] }[] }[] }[] };
      Object.assign(pack.nations[0]!.leagues[0]!.teams[0]!.players[0]!, { imp, ...(attrs ? { attrs } : {}) });
      return pack;
    };
    expect(pathOf(withImp({ 'attrs.pace': mark }, { pace: 12 }))).toBe('');
    expect(pathOf(withImp({ 'attrs.pace': mark }))).toContain('.imp.attrs.pace');
    expect(pathOf(withImp({ 'gizli.alan': mark }))).toContain('.imp.gizli.alan');
    expect(pathOf(withImp({ 'attrs.pace': { ...mark, unit: 'metre' } }, { pace: 12 }))).toContain('.unit');
    expect(pathOf(withImp({ 'attrs.pace': { ...mark, conf: 5 } }, { pace: 12 }))).toContain('.conf');
    expect(pathOf(withImp({ 'attrs.pace': { ...mark, src: 'yok' } }, { pace: 12 }))).toContain('.imp');
  });

  it('etiketler: resmî ölçüm açıklanmış, istatistikten çıkan hesaplanmış, basın değeri editör tahmini, kalan model tahmini', () => {
    const pack = applyImport(syntheticPack(), syntheticImport(), { dryRun: false }).pack;
    const p1 = entryLabels(pack, byKey(pack, 'syn:p01'));
    expect(p1.attrs[A.pace]).toBe('disclosed');
    // 1800 dakikalık gol sayısından bitiricilik: hesaplanmış bir yorumdur, ölçüm değildir.
    expect(p1.attrs[A.finishing]).toBe('computed');
    expect(p1.attrs[A.strength]).toBe('model');
    expect(p1.fields).toMatchObject({ club: 'editor', born: 'editor', birthday: 'model', height: 'model', wage: 'model', contractEnd: 'model', potential: 'model' });
    expect(entryLabels(pack, byKey(pack, 'syn:p02')).fields).toMatchObject({ wage: 'derived', contractEnd: 'disclosed' });  // net/brüt belirtilmemiş: kesin brüt değil (V4.1 W2)
    expect(entryLabels(pack, byKey(pack, 'syn:p03')).fields).toMatchObject({ wage: 'editor', contractEnd: 'model' });
    // Geçerlilik tarihi kariyer başlangıcından sonra olan sözleşme başlangıçta yürürlükte değildir.
    expect(entryLabels(pack, byKey(pack, 'syn:p02'), '2026-06-01').fields.wage).toBe('model');
    // Elle yazılmış özellik (künyesiz) editör tahminidir; az dakikalı istatistik hesaplanmış sayılmaz.
    const raw = syntheticPack();
    byKey(raw, 'syn:p01').attrs = { pace: 14 };
    expect(entryLabels(raw, byKey(raw, 'syn:p01')).attrs[A.pace]).toBe('editor');
    expect(entryLabels(raw, byKey(raw, 'syn:p06')).attrs[A.finishing]).toBe('computed');
    byKey(raw, 'syn:p06').stats = { min: 300, goals: 3 };
    expect(entryLabels(raw, byKey(raw, 'syn:p06')).attrs[A.finishing]).toBe('model');
  });

  it('ölçüm: içe aktarılan değerler sayılara yansır', () => {
    const before = packMeasure(syntheticPack(), '2026-07-01');
    expect(before).toMatchObject({ players: 8, cells: 64, official: 0, press: 0, estimate: 64, contractEnds: 2, wages: 0, directAttrs: 0, withStats: 1, computedAttrs: 1, imported: 0 });
    const after = packMeasure(applyImport(syntheticPack(), syntheticImport(), { dryRun: false }).pack, '2026-07-01');
    expect(after).toMatchObject({ players: 8, contractEnds: 3, wages: 0, directAttrs: 1, withStats: 4, imported: 3 });
    for (const rowOf of after.labels) expect(rowOf.counts.reduce((a, b) => a + b, 0), rowOf.field).toBeGreaterThan(0);
  });
});

describe('içe aktarma sürüm 2 — sezon kaydı', () => {
  const file2 = (rows: ImportRow[]): ImportFile => ({ format: IMPORT_FORMAT, version: IMPORT_VERSION_2, rows });
  const srow = (more: Partial<ImportRow> = {}): ImportRow => row({ metric: 's.goals', value: 6, comp: 'lig', level: 72, poss: 55, pos: 'ST', ...more });
  const write2 = (pack: DataPack, rows: ImportRow[]) => applyImport(pack, file2(rows), { dryRun: false });
  const season = (): ImportRow[] => [
    srow({ metric: 's.shots', value: 40 }),
    srow({ metric: 's.goals', value: 6 }),
    srow({ metric: 's.npxg', value: 5.4 }),
  ];

  it('sürüm 1 dosyası aynen okunur; sürüm 2 ek sütunları taşır ve gidiş-dönüş aynıdır', () => {
    const v1 = syntheticImport();
    expect(parseImport(formatImport(v1, 'csv'), 'csv').file).toEqual(v1);
    const v2 = file2(season());
    for (const kind of ['json', 'csv'] as const) {
      const parsed = parseImport(formatImport(v2, kind), kind);
      expect(parsed.issues).toEqual([]);
      expect(parsed.file).toEqual(v2);
    }
    expect(formatImport(v2, 'csv').split('\n')[1]).toBe(IMPORT_COLUMNS_V2.join(','));
    expect(parseImport(importTemplate('csv', [], IMPORT_VERSION_2), 'csv').file).toEqual(file2([]));
  });

  it('sezon ölçütü sürüm 1 satırında kullanılamaz', () => {
    expect(codes([row({ metric: 's.goals', value: 3 })])).toEqual(['error:metricVersion:0']);
  });

  it('s. satırları tek sezon kaydı olur; ondalık xG korunur; aynı dosya ikinci kez işlenince değişmez', () => {
    const once = write2(syntheticPack(), season());
    expect(once.report.issues).toEqual([]);
    expect(once.report.totals.added).toBe(3);
    const rec = byKey(once.pack, 'syn:p01').seasons!;
    expect(rec).toEqual([{ season: 2025, comp: 'lig', min: 1800, lvl: 72, poss: 55, pos: 'ST', src: 'syn-olcum', date: '2026-06-30', conf: 3, m: { shots: 40, goals: 6, npxg: 5.4 } }]);
    expect(validatePack(once.pack)).toEqual(once.pack);
    const twice = write2(once.pack, season());
    expect(twice.pack).toEqual(once.pack);
    expect(twice.report.totals.unchanged).toBe(3);
  });

  it('eski damgalı kayıt yenisini ezemez; yeni damga kaydın tamamını yeniler', () => {
    const base = write2(syntheticPack(), season()).pack;
    const older = write2(base, [srow({ metric: 's.goals', value: 9, date: '2025-06-30' })]);
    expect(older.report.totals.skippedOlder).toBe(1);
    expect(older.pack).toEqual(base);
    const newer = write2(base, [srow({ metric: 's.goals', value: 8, date: '2026-07-15', minutes: 2000 })]);
    expect(byKey(newer.pack, 'syn:p01').seasons![0]).toMatchObject({ min: 2000, date: '2026-07-15', m: { goals: 8 } });
    expect(byKey(newer.pack, 'syn:p01').seasons![0]!.m.shots).toBeUndefined();
    expect(newer.report.totals.updated).toBe(1);
  });

  it('aynı damga ve kaynakta eksik ölçüt eklenir, çelişen değer uyarıyla atlanır', () => {
    const base = write2(syntheticPack(), season()).pack;
    const more = write2(base, [srow({ metric: 's.touches', value: 900 }), srow({ metric: 's.goals', value: 7 })]);
    const m = byKey(more.pack, 'syn:p01').seasons![0]!.m;
    expect(m).toMatchObject({ shots: 40, touches: 900, goals: 6 });
    expect(more.report.issues.map((i) => i.code)).toEqual(['tie']);
  });

  it('kayıt denetimi: alt ölçüt üstünü aşamaz, dakika ya da maç sayısı gerekir, kayıt bilgileri tutarlı olmalı', () => {
    expect(codes([srow({ metric: 's.shots', value: 5 }), srow({ metric: 's.shotsOn', value: 9 })]).every((c) => c.startsWith('error:partExceeds'))).toBe(true);
    expect(codes([srow({ minutes: null })])).toEqual(['error:minutesMissing:0']);
    expect(codes([srow({ minutes: null }), srow({ metric: 's.apps', value: 20, minutes: null })])).toEqual([]);
    expect(codes([srow(), srow({ metric: 's.shots', value: 30, poss: 60 })])).toEqual(['error:recordConflict:0', 'error:recordConflict:1']);
    expect(codes([srow({ comp: 'Lig A' })])).toEqual(['error:badComp:0']);
    expect(codes([srow({ level: 120 })])).toEqual(['error:badLevel:0']);
    expect(codes([srow({ poss: 90 })])).toEqual(['error:badPoss:0']);
    expect(codes([srow({ pos: 'XX' })])).toEqual(['error:badPos:0']);
  });

  it('farklı yarışmalar ayrı kayıttır; kayıtlar sezon ve yarışmaya göre sıralanır', () => {
    const out = write2(syntheticPack(), [srow({ comp: 'kupa', season: 2024, date: '2025-06-30' }), srow({ season: 2024, date: '2025-06-30' }), srow()]);
    expect(byKey(out.pack, 'syn:p01').seasons!.map((x) => `${x.season}/${x.comp}`)).toEqual(['2024/kupa', '2024/lig', '2025/lig']);
  });
});
