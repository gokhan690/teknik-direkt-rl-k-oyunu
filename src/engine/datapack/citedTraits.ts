/**
 * Kaynakta yazılı güçlü ve zayıf yönler (V4.1 V3). Oyun tarzı metninin tek tek okunmasından çıkan sözcükler (`traits`)
 * oyuncu üretiminde özellik ipucudur: güçlü denen özellik oyuncunun kendi profilinin üstüne, zayıf denen altına itilir.
 * Genel güç değişmez (üretim, ipuçlarından sonra mevki puanını paketin güç düzeyine yeniden oturtur). Sayı yine
 * tahmindir; kaynak yalnız YÖNÜ destekler.
 *
 * Pakette kısa yazım (`PackSquadPlayer.ct`): `"<kaynak> <tarih> <okur>;<+sözcük …> <-sözcük …>;<dil>:<sürüm> …"`.
 * Örnek: `"vikipedi-tarz 2026-12-14 1;+pace +dribbling -aerial;en:1391412679 fr:242136778"`. Okur 2: oyuncu iki bağımsız
 * okurca okundu ve yalnız ikisinin de yazdığı yönler tutuldu. Atıf, okunan madde sürümleridir (gerçek ad taşımaz).
 *
 * Eşleme tablosu (`CITED_TRAIT_ATTRS`): her sözcük açık karşılığı olan görünen özelliklere gider; kaleci için ayrı
 * karşılık vardır. Karşılığı olmayan sözcük zorlanmaz ve pakete yazılmaz: `versatility` (gizli çok yönlülük ve mevki
 * ailesi), `twoFooted` (ayak künye alanıdır, özellik değil), `injuryProne` (gizli sakatlık yatkınlığı). Böylece gizli
 * özellikler bu yolla ne değişir ne de etiketlenir.
 */

import { A } from '../model/attrs';

/** Okumada kullanılan bütün sözcükler (sabit sözlük). */
export const CITED_VOCABULARY = [
  'pace', 'acceleration', 'strength', 'stamina', 'aerial', 'finishing', 'longShots', 'firstTouch', 'dribbling', 'technique',
  'passing', 'vision', 'crossing', 'freeKicks', 'penalties', 'tackling', 'marking', 'positioning', 'anticipation', 'workRate',
  'leadership', 'aggression', 'composure', 'versatility', 'twoFooted', 'reflexes', 'handling', 'oneOnOnes', 'commandOfArea',
  'distribution', 'penaltySaving', 'injuryProne', 'discipline',
] as const;

/** Karşılığı olmadığı için pakete yazılmayan sözcükler (gerekçe dosya başında). */
export const CITED_UNMAPPED: readonly string[] = ['versatility', 'twoFooted', 'injuryProne'];

/** Yalnız zayıf yön olarak anlamlı sözcük: `discipline` (metin "kart görür" der). */
export const CITED_MINUS_ONLY: readonly string[] = ['discipline'];

/**
 * Sözcük → özellikler: [saha oyuncusu, kaleci]. Boş liste: o oyuncu türünde karşılığı yok (yazılmaz).
 * Kalecide teknik saha sözcükleri (bitiricilik, top sürme…) karşılıksızdır; pas oyun kurmaya, ilk dokunuş ayakla oyuna,
 * yer tutma kaleci yer tutmasına, hava topu kaleci hava hâkimiyetine gider.
 */
export const CITED_TRAIT_ATTRS: Readonly<Record<string, readonly [readonly number[], readonly number[]]>> = {
  pace: [[A.pace], [A.pace]],
  acceleration: [[A.acceleration], [A.acceleration]],
  strength: [[A.strength], [A.strength]],
  stamina: [[A.stamina], [A.stamina]],
  aerial: [[A.heading, A.jumping], [A.aerial, A.commandCrosses]],
  finishing: [[A.finishing], []],
  longShots: [[A.longShots], []],
  firstTouch: [[A.firstTouch], [A.footwork]],
  dribbling: [[A.dribbling], []],
  technique: [[A.technique], []],
  passing: [[A.passing], [A.distribution]],
  vision: [[A.vision], [A.vision]],
  crossing: [[A.crossing], []],
  freeKicks: [[A.setPieces], []],
  penalties: [[A.penalties], []],
  tackling: [[A.tackling], []],
  marking: [[A.marking], []],
  positioning: [[A.positioning], [A.gkPositioning]],
  anticipation: [[A.anticipation], [A.anticipation]],
  workRate: [[A.workRate], [A.workRate]],
  leadership: [[A.leadership], [A.leadership]],
  aggression: [[A.aggression], [A.aggression]],
  composure: [[A.composure], [A.composure]],
  discipline: [[A.discipline], [A.discipline]],
  reflexes: [[], [A.reflexes]],
  handling: [[], [A.handling]],
  oneOnOnes: [[], [A.oneOnOnes]],
  commandOfArea: [[], [A.commandCrosses]],
  distribution: [[], [A.distribution]],
  penaltySaving: [[], [A.penaltySaving]],
};

/** Pakete yazılabilen sözcükler (karşılığı olanlar), sözlük sırasıyla. */
export const CITED_TRAITS: readonly string[] = CITED_VOCABULARY.filter((w) => w in CITED_TRAIT_ATTRS);

/** Sözcüğün bu oyuncu türündeki özellikleri (karşılıksızsa boş). */
export function citedTraitAttrs(word: string, keeper: boolean): readonly number[] {
  return CITED_TRAIT_ATTRS[word]?.[keeper ? 1 : 0] ?? [];
}

/** Açılmış kaynaklı yönler. */
export interface CitedTraits {
  src: string;
  date: string;
  /** Okur sayısı (1 ya da 2). */
  readers: number;
  plus: string[];
  minus: string[];
  /** Okunan madde sürümleri: [dil, sürüm numarası]. */
  cite: [string, number][];
}

const CT_HEAD = /^([a-z0-9][a-z0-9-]{0,23}) (\d{4}-\d{2}-\d{2}) ([12])$/;
const CT_WORD = /^([+-])([A-Za-z]{2,16})$/;
const CT_CITE = /^([a-z]{2,3}):(\d{1,10})$/;

/**
 * Kısa yazımı açar ve doğrular. `keeper`: oyuncu kaleci mi (sözcüğün karşılığı olmalı). En az bir yön, sözcük
 * tekrarı yok, aynı sözcük iki yönde yok, `discipline` yalnız zayıf yön, 1–16 atıf (tekrarsız).
 */
export function decodeCited(text: unknown, keeper: boolean, path: string, fail: (path: string) => never): CitedTraits {
  if (typeof text !== 'string' || text.length > 600) fail(path);
  const parts = text.split(';');
  if (parts.length !== 3) fail(path);
  const head = CT_HEAD.exec(parts[0]!);
  if (!head) fail(`${path}.head`);
  const out: CitedTraits = { src: head[1]!, date: head[2]!, readers: Number(head[3]), plus: [], minus: [], cite: [] };
  const seen = new Set<string>();
  for (const token of parts[1]!.split(' ')) {
    const m = CT_WORD.exec(token);
    if (!m || !CITED_TRAITS.includes(m[2]!) || seen.has(m[2]!) || citedTraitAttrs(m[2]!, keeper).length === 0) fail(`${path}.traits`);
    if (m[1] === '+' && CITED_MINUS_ONLY.includes(m[2]!)) fail(`${path}.traits`);
    seen.add(m[2]!);
    (m[1] === '+' ? out.plus : out.minus).push(m[2]!);
  }
  if (seen.size > 16) fail(`${path}.traits`);
  const cites = new Set<string>();
  for (const token of parts[2]!.split(' ')) {
    const m = CT_CITE.exec(token);
    if (!m || cites.has(token) || Number(m[2]) < 1) fail(`${path}.cite`);
    cites.add(token);
    out.cite.push([m[1]!, Number(m[2])]);
  }
  if (out.cite.length > 16) fail(`${path}.cite`);
  return out;
}

/** Kısa yazımı üretir (girdi sırası korunur: önce güçlü, sonra zayıf yönler). */
export function encodeCited(ct: CitedTraits): string {
  const words = [...ct.plus.map((w) => `+${w}`), ...ct.minus.map((w) => `-${w}`)].join(' ');
  return `${ct.src} ${ct.date} ${ct.readers};${words};${ct.cite.map(([l, r]) => `${l}:${r}`).join(' ')}`;
}

const cache = new WeakMap<object, { text: string; keeper: boolean; out: CitedTraits }>();
const noFail = (path: string): never => {
  throw new Error(`kaynaklı yön bozuk: ${path}`);
};

/**
 * Doğrulanmış yazımı hızlı açar (oyun içi okuma; doğrulama paket yüklenirken `decodeCited` ile yapılır). Biçim dışı
 * görünürse null döner ve tam doğrulamaya düşülür.
 */
function quickCited(text: string): CitedTraits | null {
  const parts = text.split(';');
  if (parts.length !== 3) return null;
  const head = parts[0]!.split(' ');
  if (head.length !== 3) return null;
  const out: CitedTraits = { src: head[0]!, date: head[1]!, readers: Number(head[2]), plus: [], minus: [], cite: [] };
  for (const token of parts[1]!.split(' ')) (token[0] === '+' ? out.plus : out.minus).push(token.slice(1));
  for (const token of parts[2]!.split(' ')) {
    const at = token.indexOf(':');
    out.cite.push([token.slice(0, at), Number(token.slice(at + 1))]);
  }
  return out;
}

/** Paket oyuncusunun kaynaklı yönleri (yoksa null). Oyuncu başına önbelleğe alınır. */
export function packCited(entry: { ct?: string; pos: string }): CitedTraits | null {
  if (entry.ct === undefined) return null;
  const keeper = entry.pos === 'G';
  const hit = cache.get(entry);
  if (hit && hit.text === entry.ct && hit.keeper === keeper) return hit.out;
  const out = quickCited(entry.ct) ?? decodeCited(entry.ct, keeper, 'ct', noFail);
  cache.set(entry, { text: entry.ct, keeper, out });
  return out;
}

/** Kaynaklı yönlerin özellikleri: güçlü ve zayıf (tekrarsız, yazım sırasıyla). Aynı özellik iki yönde olamaz. */
export function citedAttrs(ct: CitedTraits | null, keeper: boolean): { plus: number[]; minus: number[] } {
  const plus: number[] = [];
  const minus: number[] = [];
  if (!ct) return { plus, minus };
  for (const w of ct.plus) for (const a of citedTraitAttrs(w, keeper)) if (!plus.includes(a)) plus.push(a);
  for (const w of ct.minus) for (const a of citedTraitAttrs(w, keeper)) if (!minus.includes(a) && !plus.includes(a)) minus.push(a);
  return { plus, minus };
}

/** Özellik başına kaynaklı yön (`ATTR_KEYS` sırasıyla; 1 güçlü, −1 zayıf, 0 yok). Etiket ve ölçüm içindir. */
export function citedDirections(ct: CitedTraits | null, keeper: boolean, count: number): number[] {
  const out = new Array<number>(count).fill(0);
  const { plus, minus } = citedAttrs(ct, keeper);
  for (const a of plus) out[a] = 1;
  for (const a of minus) out[a] = -1;
  return out;
}

/**
 * Kaynaklı sözcüğün özellik ailesi (`datapack/statMethods.ts` dokuz ailesi; kapsam raporu için). Kalecide kaleci
 * karşılığına giden sözcükler (yer tutma, hava topu, pas, ilk dokunuş) kalecilik ailesindedir.
 */
const WORD_FAMILY: Readonly<Record<string, string>> = {
  pace: 'pace', acceleration: 'pace', strength: 'physical', stamina: 'physical', aerial: 'aerial', finishing: 'finishing',
  longShots: 'finishing', penalties: 'finishing', firstTouch: 'dribbling', dribbling: 'dribbling', technique: 'dribbling',
  passing: 'passing', vision: 'passing', crossing: 'passing', freeKicks: 'passing', tackling: 'defending', marking: 'defending',
  positioning: 'defending', anticipation: 'mental', workRate: 'mental', leadership: 'mental', aggression: 'mental',
  composure: 'mental', discipline: 'mental', reflexes: 'goalkeeping', handling: 'goalkeeping', oneOnOnes: 'goalkeeping',
  commandOfArea: 'goalkeeping', distribution: 'goalkeeping', penaltySaving: 'goalkeeping',
};
const KEEPER_FAMILY: readonly string[] = ['positioning', 'aerial', 'passing', 'firstTouch'];

export function citedFamily(word: string, keeper: boolean): string | null {
  if (keeper && KEEPER_FAMILY.includes(word)) return 'goalkeeping';
  return WORD_FAMILY[word] ?? null;
}
