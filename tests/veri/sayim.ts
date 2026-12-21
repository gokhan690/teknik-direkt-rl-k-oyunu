/**
 * Dünya sayımı raporu (V4 A1.1): `npm run audit:data` üç dünyanın sayımını oyundaki ekranlarla **aynı fonksiyondan**
 * (`worldCensus`, `src/engine/views/census.ts`) alır ve V3 tabanıyla (`tests/long/baseline/v3-census.json`) karşılaştırır.
 * Dünya adları uzun koşu testleriyle aynıdır (`tests/long/long.test.ts`): tek (yalnız Türkiye), alti (altı ülke),
 * havuz (altı ülke + kıta havuzu). Gerçek ad içermez; yalnız sayılar.
 */
import { readFileSync } from 'node:fs';
import { createGame, type GameState } from '../../src/engine';
import { CENSUS_MISSING, worldCensus, type CensusMissing, type CensusView } from '../../src/engine/views/census';

export const CENSUS_SEED = 'v4-ayar-1';
const SIX = [0, 1, 2, 3, 4, 5];

export const CENSUS_WORLDS = [
  { id: 'tek', name: 'Tek ülke', options: {} },
  { id: 'alti', name: 'Altı ülke', options: { nations: SIX } },
  { id: 'havuz', name: 'Altı ülke + kıta havuzu', options: { nations: SIX, light: true } },
] as const;

export type CensusWorldId = (typeof CENSUS_WORLDS)[number]['id'];

/** Yeni oyun seçenekleri (menajer adı hariç): yeni oyun ekranının `previewCensus` isteğiyle aynı alanlar. */
export function censusOptions(id: CensusWorldId): { seed: string; clubId: number; nations?: number[]; light?: boolean } {
  const o = CENSUS_WORLDS.find((w) => w.id === id)!.options as { nations?: readonly number[]; light?: boolean };
  return { seed: CENSUS_SEED, clubId: 0, ...(o.nations ? { nations: [...o.nations] } : {}), ...(o.light ? { light: true } : {}) };
}

export function censusGame(id: CensusWorldId): GameState {
  return createGame({ ...censusOptions(id), managerName: 'Denetim' });
}

/** Raporun sayımı: ekranlardaki gibi `worldCensus`. */
export function censusOf(id: CensusWorldId): CensusView {
  return worldCensus(censusGame(id));
}

type V3Census = Omit<CensusView, 'surplus' | 'planned' | 'missing'>;

export function v3Census(): Record<CensusWorldId, V3Census> {
  return JSON.parse(readFileSync(new URL('../long/baseline/v3-census.json', import.meta.url), 'utf8')) as Record<CensusWorldId, V3Census>;
}

const num = (n: number): string => n.toLocaleString('tr-TR');
const diff = (n: number): string => (n === 0 ? '0' : n > 0 ? `+${num(n)}` : `−${num(-n)}`);

/** Karşılaştırma satırları: etiket ve sayımdan değer okuyan fonksiyon (V3 dosyasında olmayan satırda V3 null). */
const ROWS: { label: string; of: (c: V3Census) => number; v4only?: boolean }[] = [
  { label: 'Paketteki adlı futbolcu kaydı', of: (c) => c.pack },
  { label: 'Dünyaya giren adlı futbolcu', of: (c) => c.inWorld },
  { label: 'Lig kulübü sayısı', of: (c) => c.league.clubs },
  { label: 'Lig kulübüne bağlı A takım — adlı', of: (c) => c.league.club.named },
  { label: 'Lig kulübüne bağlı A takım — üretilen', of: (c) => c.league.club.generated },
  { label: 'Lig kulübü U19 — adlı', of: (c) => c.league.u19.named },
  { label: 'Lig kulübü U19 — üretilen', of: (c) => c.league.u19.generated },
  { label: 'Kiralık (sahibi dünyada)', of: (c) => c.league.loans + c.light.loans },
  { label: 'Kiralık (sahibi dünya dışında)', of: (c) => c.league.loansExternal + c.light.loansExternal },
  { label: 'Hafif kıta kulübü sayısı', of: (c) => c.light.clubs },
  { label: 'Hafif kıta kulübü A takım — adlı', of: (c) => c.light.club.named },
  { label: 'Hafif kıta kulübü A takım — üretilen', of: (c) => c.light.club.generated },
  { label: 'Serbest — adlı', of: (c) => c.free.named },
  { label: 'Serbest — üretilen', of: (c) => c.free.generated },
  { label: 'Üretilen futbolcu (A takım + U19 + serbest)', of: (c) => c.league.club.generated + c.league.u19.generated + c.light.club.generated + c.light.u19.generated + c.free.generated },
  { label: 'Dünyadaki bütün futbolcular', of: (c) => c.total },
];

const MISSING_LABEL: Record<CensusMissing, string> = {
  notLoaded: 'Ülkesi ya da kıta havuzu bu dünyada yüklü değil',
  capped: 'Kadro planına sığmayan tahminli ekleme (`capped`)',
  abroad: 'Sonradan geldi; eski kulübü pakette yok (`abroad`)',
  left: 'Başlangıçta bu dünyadaydı, sonra ayrıldı (başlangıçta 0 olmalı)',
};

function table(head: string[], rows: string[][]): string {
  return [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');
}

/** Rapor bölümü (Türkçe, Markdown satırları) ve makinece okunur JSON. */
export function censusSection(): { lines: string[]; json: Record<CensusWorldId, CensusView> } {
  const v3 = v3Census();
  const json = Object.fromEntries(CENSUS_WORLDS.map((w) => [w.id, censusOf(w.id)])) as Record<CensusWorldId, CensusView>;
  const out: string[] = [];
  out.push('## Dünya sayımı: rapor ve ekran aynı sorgu (V4 A1.1)', '');
  out.push(`Sayım oyundaki Kulüp → Oyun ekranının ve yeni oyun ekranının kullandığı \`worldCensus\` fonksiyonundan gelir`,
    `(\`src/engine/views/census.ts\`); bu rapor ayrı bir sayma kuralı kullanmaz. Tohum \`${CENSUS_SEED}\`, kulüp 0, 1 Temmuz 2026.`,
    'Her futbolcu bir kez sayılır: kiralık oyuncu yalnız forma giydiği kulüpte. Kiralık satırları bilgi satırıdır, toplama ayrıca',
    'eklenmez. V3 sütunu `tests/long/baseline/v3-census.json` dosyasıdır (V3 ağacında aynı sayım kuralıyla üretildi; tohumu dosyada',
    'yazılı değil). Adlı oyuncunun yerleşimi tohuma bağlı değildir; üretilen oyuncu sayıları tohuma bağlı olabilir.', '');
  for (const w of CENSUS_WORLDS) {
    const now = json[w.id];
    const before = v3[w.id];
    out.push(`### ${w.name} (\`${w.id}\`)`, '');
    out.push(table(['Ölçüt', 'V3', 'V4', 'Fark'], ROWS.map((r) => {
      const a = r.of(before);
      const b = r.of(now);
      return [r.label, num(a), num(b), diff(b - a)];
    })), '');
    out.push('Dünyaya girmeyen paket kayıtları (V3 dosyasında bu döküm yok):', '');
    out.push(table(['Neden', 'Kayıt'], [
      ...CENSUS_MISSING.map((k, i) => [MISSING_LABEL[k], num(now.missing[i]!)]),
      ['Toplam (paket − dünyaya giren)', num(now.missing.reduce((a, b) => a + b, 0))],
    ]), '');
    out.push(`Geçici kadro fazlası (tescilden ayrı): planı ${num(now.surplus.plan)} oyuncuyu aşan ${num(now.surplus.clubs)} kulüp, ${num(now.surplus.players)} oyuncu,`,
      `tek kulüpte en çok +${num(now.surplus.max)}; yabancı sınırının üstünde başlayan ${num(now.surplus.foreignOver)} kulüp. Bekleyen planlı geçiş: ${num(now.planned)}.`, '');
  }
  return { lines: out, json };
}
