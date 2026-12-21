/**
 * SENTETİK örnek (V4 A2): içe aktarma aracının testi ve belgesi için uydurulmuş küçük bir paket ve dosya.
 * Buradaki hiçbir ad, kimlik, kaynak ya da sayı gerçek bir kişiye, kulübe ya da kaynağa ait değildir; kapsam ölçümü
 * olarak sunulmaz. Oyun bu modülü kullanmaz (yalnızca testler ve `npm run import:data`).
 */

import { IMPORT_FORMAT, IMPORT_VERSION, type ImportFile, type ImportRow } from './importData';
import { PACK_FORMAT, PACK_VERSION, type DataPack, type PackSquadPlayer, type PackTeam } from './schema';

const two = (n: number): string => String(n).padStart(2, '0');

/** Örnek kaynak adresi: ayrılmış ".invalid" alan adı, hiçbir yere bağlanmaz. */
export const SAMPLE_URL = 'https://sentetik.invalid/kayit';

function team(letter: string, players: PackSquadPlayer[]): PackTeam {
  return { name: `Sentetik ${letter}`, short: `SN${letter}`, city: `Örnekkent ${letter}`, colors: ['#112233', '#ddeeff'], players };
}

/** Dört kulüplü tek ligli sentetik paket: kimlikli, kaynak kimlikli, madde numaralı oyuncular ve iki adaş. */
export function syntheticPack(): DataPack {
  const a: PackSquadPlayer[] = [
    { first: 'Örnek', last: 'Bir', pos: 'F', p: 'ST', born: 2000, ovr: 70, id: 'syn:p01', sid: 'syn:1001' },
    { first: 'Örnek', last: 'İki', pos: 'M', p: 'MC', born: 1999, ovr: 68, id: 'syn:p02', wiki: 900001 },
    { first: 'Örnek', last: 'Üç', pos: 'G', p: 'GK', born: 1995, ovr: 66, id: 'syn:p03' },
    // Kendi sözleşme kaydı olan oyuncu (lira, yıllık; resmî kaynak): içe aktarılan avro ücret bu kayda karıştırılmaz.
    { first: 'Örnek', last: 'Dört', pos: 'D', p: 'DC', born: 1997, ovr: 67, id: 'syn:p04', deal: { cur: 'TRY', wage: 5200000, until: 2028, src: 'syn-kap', date: '2026-06-01' } },
    // Avro, yıllık, resmî kaynaklı sözleşme: yeni tarihli resmî değer güncelleyebilir, eski tarihli ezemez.
    { first: 'Örnek', last: 'Beş', pos: 'D', p: 'DL', born: 1998, ovr: 65, id: 'syn:p05', deal: { cur: 'EUR', wage: 520000, until: 2027, src: 'syn-kap', date: '2026-06-01' } },
  ];
  const b: PackSquadPlayer[] = [
    // Adaşlar: kimliği verilmemiş, aynı ad ve doğum yılı. Türetilmiş kimlikle içe aktarma reddedilir.
    { first: 'Adaş', last: 'Örnek', pos: 'M', p: 'MC', born: 2001, ovr: 60, sid: 'syn:2001' },
    { first: 'Adaş', last: 'Örnek', pos: 'F', p: 'ST', born: 2001, ovr: 61 },
    { first: 'Örnek', last: 'Altı', pos: 'F', p: 'AMR', born: 2002, ovr: 64, id: 'syn:p06', stats: { min: 900, goals: 3 } },
  ];
  return {
    format: PACK_FORMAT, version: PACK_VERSION, id: 'sentetik', name: 'Sentetik örnek paket', dataVersion: 'sentetik.1', dataDate: '2026-07-01',
    sources: [
      { id: 'syn-kap', name: 'Sentetik resmî bildirim', kind: 'kap', url: SAMPLE_URL },
      { id: 'syn-basin', name: 'Sentetik basın', kind: 'press' },
    ],
    nations: [{
      code: 'SYN', name: 'Sentetik Ülke',
      firstNames: Array.from({ length: 20 }, (_, i) => `Ad${two(i + 1)}`), lastNames: Array.from({ length: 20 }, (_, i) => `Soyad${two(i + 1)}`),
      blockedNames: [], cities: ['A', 'B', 'C', 'D'].map((x) => ({ name: `Örnekkent ${x}`, pop: 100 })), clubPatterns: ['{city} Sentetik'],
      clubWords: [], blockedClubs: [], colors: [['#112233', '#ddeeff'], ['#334455', '#ffeedd']],
      leagues: [{ name: 'Sentetik Lig', short: 'SNL', clubs: 4, promoted: 0, relegated: 0, weekday: 6, repTop: 5000, repBottom: 4000, teams: [team('A', a), team('B', b), team('C', []), team('D', [])] }],
      wealth: 1, foreignLimit: 0,
    }],
  };
}

function row(player: string, metric: string, value: number, unit: string, more: Partial<ImportRow> = {}): ImportRow {
  return {
    player, season: 2025, metric, value, unit, source: 'syn-olcum', kind: 'provider', date: '2026-06-30', conf: 3, team: null, minutes: null,
    url: SAMPLE_URL, sourceName: 'Sentetik ölçüm sağlayıcı', ...more,
  };
}

/** Sentetik içe aktarma dosyası: her ölçüt türünden birkaç satır (kimlik, kaynak kimliği ve madde numarasıyla eşleşme). */
export function syntheticImport(): ImportFile {
  return {
    format: IMPORT_FORMAT, version: IMPORT_VERSION,
    rows: [
      row('syn:p01', 'goals', 11, 'total', { minutes: 1800, team: 'Sentetik A' }),
      row('syn:p01', 'shots', 2.5, 'per90', { minutes: 1800, team: 'Sentetik A' }),
      row('syn:p01', 'passPct', 78.5, 'percent', { minutes: 1800, team: 'Sentetik A' }),
      row('syn:1001', 'attr.pace', 15, 'rating_1_20'),
      row('wiki:900001', 'keyPasses', 1.4, 'per90', { minutes: 2250 }),
      row('syn:p02', 'wage', 1040000, 'eur_year', { source: 'syn-kap', kind: 'kap', url: null, sourceName: null }),
      row('syn:p02', 'contractEnd', 2028, 'year', { source: 'syn-kap', kind: 'kap', url: null, sourceName: null }),
      row('syn:p03', 'savePct', 71, 'percent', { minutes: 2700 }),
      row('syn:p03', 'wage', 9000, 'eur_week', { source: 'syn-basin', kind: 'press', conf: 2, url: null, sourceName: null }),
    ],
  };
}

/** Örnek ve şablon dosyalarının başındaki açıklama satırları. */
export const SAMPLE_COMMENTS: readonly string[] = [
  'SENTETİK ÖRNEK: buradaki kimlikler, kaynaklar ve sayılar uydurmadır; gerçek veri değildir.',
  'Sentetik paketle çalışır (src/engine/datapack/importSample.ts); gerçek kapsam ölçümü olarak kullanılmaz.',
];
export const TEMPLATE_COMMENTS: readonly string[] = [
  'Boş şablon. Sütunlar: player (paket kimliği | kaynak kimliği alan:numara | wiki:<n>), season (başlangıç yılı),',
  'metric, value, unit (total|per90|percent|rating_1_20|eur_week|eur_year|year), source (kaynak kimliği),',
  'kind (kap|club|federation|provider|press|estimate), date (geçerlilik, YYYY-AA-GG), conf (1..3),',
  'team (isteğe bağlı, paketteki kulüp adı), minutes (istatistikte zorunlu), url (yeni resmî kaynakta zorunlu), sourceName.',
  'Ham veri, gerçek ad ve erişim anahtarı bu depoya eklenmez: doldurulmuş dosya depo dışında tutulur.',
];

/**
 * Sürüm 2 şablonunun açıklaması (V4.1): sezon kaydı ölçütleri ve ek sütunlar. Sürüm 1 sütunları aynen geçerlidir.
 */
export const TEMPLATE_COMMENTS_V2: readonly string[] = [
  ...TEMPLATE_COMMENTS,
  'Sürüm 2: metric ayrıca s.<ölçüt> (sezon kaydı; ör. s.apps, s.goals, s.passes; sözlük seasonStats.ts) alır.',
  'comp (yarışma: lig, kupa, avrupa, milli…; aynı sezonda ikinci kulüp lig2), level (yarışma düzeyi 1..99),',
  'poss (takımın topa sahip olma oranı 20..80), pos (oynadığı mevki). s. satırında minutes ya da aynı kayıtta s.apps',
  'gerekir; dakika yoksa motor maç sayısından tahmin eder ve kanıtı "dakika maçtan" diye işaretler.',
];
