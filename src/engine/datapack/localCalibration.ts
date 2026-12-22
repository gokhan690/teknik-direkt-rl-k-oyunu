/**
 * Yerel kalibrasyon katmanı (V4.1 / Pro-2): kullanıcının kendi bilgisayarında ürettiği, AD İÇERMEYEN katmanı yeni kariyer
 * kurulurken adlı oyuncuların özelliklerine uygular. Katman dağıtım paketinin, `defaultPack`in ya da üretim derlemesinin
 * parçası DEĞİLDİR (lisans izni netleşmedi); yalnız geliştirme derlemesinde yerel dosyadan okunur (`src/worker/localLayer.ts`).
 *
 * Kurallar:
 * - Yalnız `uygulanir: true` adaylar uygulanır; adayı olmayan özellik olduğu gibi kalır (eksik veri sıfır sayılmaz).
 * - Oyuncu kimliği ve dizi sırası değişmez. CA hiçbir zaman PA'yı aşmaz. Gizli potansiyel (PA) CA'yla birlikte OTOMATİK kaymaz
 *   (kullanıcı kararı, 19 Aralık): ≥24 yaşta PA sabittir, değişiklikler tek bir çarpanla (binde bir adımla) küçültülerek CA ≤ PA kalır.
 *   ≤23 yaşta PA yalnız GÜÇLÜ kanıtla (düzenli oynama süresi + paket tahminine göre gözlenen CA kazancı; katmanda isteğe bağlı `sure`
 *   alanı varsa süre ondan okunur ve reyting sürekliliği kanıtı güçlendirir/zayıflatır) ve `BALANCE.calibPotential`
 *   tavanıyla yükselebilir; PA asla düşmez. Kanıt zayıfsa PA sabit kalır ve gencin gelişim alanı sıfırlanmaz: değişikliklerin payı,
 *   CA'yı yaşa göre beklenen en az alanın altında tutacak kadar küçülür, ama CA kalibrasyon öncesi CA'nın altına çekilmez
 *   (`calibratePlayer`, `potentialPlan`).
 * - CA, kayıtlı alan olduğu için kalibre özelliklerden motorun kendi fonksiyonuyla (`computeCa`) yeniden hesaplanır; maaş ve
 *   piyasa değeri katmandan alınmaz, dünya kurulurken bu CA'dan türetilir (doğrulanmış sözleşmeler değişmez).
 * - Katman yalnız yeni oyun kurulurken uygulanır; açılan kayıtta hiçbir şey yeniden uygulanmaz.
 */

import { BALANCE } from '../balance';
import { clamp } from '../core/detMath';
import { ageOn, daysInMonth, type Day } from '../core/gameDate';
import { groupOf } from '../player/groups';
import { EngineError } from '../model/errors';
import { ATTR_KEYS, ATTR_MAX, ATTR_MIN } from '../model/attrs';
import type { Player } from '../model/state';
import { computeCa } from '../player/rating';
import { sha256Hex } from '../core/sha256';

export const LAYER_VERSION = 1;
/** Katmanın kip adları: 1 Temmuz 2026 başlangıcı (yalnız 2025/26 ve öncesi veri) ve 2026/27 güncel kadro. */
export type CalibrationKip = 'temmuz-2026' | 'guncel-2026-27';
export const CALIBRATION_KIPS: readonly CalibrationKip[] = ['temmuz-2026', 'guncel-2026-27'];

const PLAYER_KEY = /^h[0-9a-f]{16}$/;
/** Bir katmanın taşıyabileceği en çok oyuncu kaydı (bozuk/aşırı büyük dosyaya karşı sınır). */
const MAX_PLAYERS = 200_000;

/** Paket oyuncu kimliği → katman anahtarı: SHA-256'nın ilk 16 onaltılık hanesi, `h` öneki (`katman-oku.mjs kimlikAnahtari`). */
export function playerKey(packId: string): string {
  return `h${sha256Hex(packId).slice(0, 16)}`;
}

/**
 * Paket kulübü → katman kulüp anahtarı: `ülke kodu|kulüp adı` metninin SHA-256'sının ilk 16 hanesi, `k` öneki. Aynı metin
 * dünya kurulumundaki kadro anahtarıdır (`StartRoster.squads`); katman kulüp adını açık yazmaz.
 */
export function clubKey(nationCode: string, clubName: string): string {
  return `k${sha256Hex(`${nationCode}|${clubName}`).slice(0, 16)}`;
}

/** Katmandaki doğum tarihi: yıl ve "AA-GG". */
export interface LayerBirth {
  readonly born: number;
  readonly bd: string;
}

export interface LocalCalibration {
  kip: CalibrationKip;
  /** Uygulanan içeriğin kısa özeti (16 onaltılık hane): aynı içerik = aynı özet; yeni oyun girdisinin parçasıdır. */
  digest: string;
  /** Oyuncu anahtarı → düz [özellik indeksi, değer, …] (indeks artan, değer ATTR sınırında). */
  players: ReadonlyMap<string, readonly number[]>;
  /**
   * İsteğe bağlı oynama kanıtı (`sure`; katman alanı yoksa null: davranış eskisi gibi, yalnız `Player.rec`): oyuncu anahtarı → düz dörtlüler
   * [sezon, dakika, maç, reyting×1000] (en yeni sezon önce, en çok `MAX_SURE_SEASONS`; −1 = bilinmiyor, sıfır DEĞİL). Yalnız özellik adayı olan oyuncuda tutulur.
   */
  sure: ReadonlyMap<string, readonly number[]> | null;
  /**
   * İsteğe bağlı doğum tarihleri (`dogum`; alan yoksa null): oyuncu anahtarı → yıl ve "AA-GG". Yalnız paketinde doğum yılı OLMAYAN oyuncuda
   * kullanılır (`world/packPlayer.ts namedBirth`); paketteki tarihin yerine geçmez. Doğrulanmış sayılmaz: künyede tahmin olarak kalır.
   */
  births: ReadonlyMap<string, LayerBirth> | null;
  /** Yalnız güncel kipte: oyuncu anahtarı → kulüp anahtarı (`k…` ya da `ülke|ad`) ya da null (oyun dünyasının dışına gitti). */
  squad: ReadonlyMap<string, string | null> | null;
  /**
   * Ayrı, isteğe bağlı EDİTÖR KULÜP AYARI (`kulupAyari` bölümü; API kalibrasyonundan bağımsız): oyuncu anahtarı → düz
   * { flat: [özellik indeksi, artış, …], pa: PA artışı (0 = yok) } (artış 1..`MAX_ADJUST_STEP`; isteğe bağlı `paArtisi` (YALNIZ açık seçenekle; varsayılan PA korunur): yalnız ayarlanan oyuncunun PA artışı, 1..`MAX_ADJUST_PA`, en çok gereken kadar, ham 10..200 ölçeğinde; ekran ölçeğinde artış/10). API kalibrasyonundan SONRA
   * uygulanır (`calibratePlayer`); yoksa null ve hiçbir şey değişmez (durum özeti dahil).
   */
  adjust: ReadonlyMap<string, { readonly flat: readonly number[]; readonly pa: number }> | null;
  /**
   * DOĞRULANMIŞ tarihli transferler (`tarihliIslemler`; yalnız `temmuz-2026` kipinde okunur). Alan yoksa null: davranış eskisi gibidir.
   * Başlangıçtan ÖNCEKİ işlemler başlangıç kadrosunda zaten uygulanmıştır; motor yalnız başlangıçtan sonrakileri kariyerde kendi gününde işler
   * (`transfer/layerMoves.ts`). Sıra (gün, oyuncu anahtarı, dosya sırası) ile sabitlenir.
   */
  moves: readonly LayerMove[] | null;
  /** Denetim için sayılar. */
  counts: { players: number; attrs: number; sure: number; squad: number; skipped: number; adjustPaIgnored: number; moves: number; movesSkipped: number; movesIgnoredCurrent: number };
}

/** Katmandaki tarihli işlem türleri: kalıcı transfer, kiralık, kiralıktan dönüş, serbest kalma (sözleşme bitişi / hedefsiz çıkış). */
export const LAYER_MOVE_KINDS = ['kalici', 'kiralik', 'kiralik-donus', 'serbest'] as const;
export type LayerMoveKind = (typeof LAYER_MOVE_KINDS)[number];

/**
 * Tek doğrulanmış tarihli işlem. `from`/`to` kulüp başvurusudur (`k…` özeti ya da `ülke|ad`); null = serbest ya da oyun dünyasının dışındaki kulüp.
 * `day` gerçek tarih (ISO), `fee` avro tam sayı (yalnız kaynakta açık yazılıysa; yoksa null: bedel işlem günü piyasa değerinden TAHMİN edilir).
 */
export interface LayerMove {
  readonly player: string;
  readonly day: string;
  readonly kind: LayerMoveKind;
  readonly from: string | null;
  readonly to: string | null;
  readonly fee: number | null;
}

const MOVE_DAY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_MOVES = 200_000;
const MAX_FEE = 2_000_000_000;

function validDay(text: string): boolean {
  if (!MOVE_DAY.test(text)) return false;
  const y = Number(text.slice(0, 4));
  const m = Number(text.slice(5, 7));
  const d = Number(text.slice(8, 10));
  if (m < 1 || m > 12 || d < 1) return false;
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const len = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]!;
  return d <= len;
}

const clubRef = (v: unknown): string | null | undefined =>
  v === null ? null : typeof v === 'string' && v.length > 0 && v.length <= 80 ? v : undefined;

/**
 * `tarihliIslemler` dizisini doğrular. Yalnız `guven: "dogrulanmis"` kayıtlar alınır; geçersiz ya da doğrulanmamış tek kayıt atlanır (sayılır),
 * dizi biçimi bozuksa hata verilir. Aynı oyuncu, gün, tür ve kulüp çifti bir kez sayılır (tekrar sessizce düşer).
 */
function parseMoves(raw: unknown): { list: LayerMove[]; skipped: number } {
  if (!Array.isArray(raw)) return bad('moves');
  if (raw.length > MAX_MOVES) return bad('movesTooMany');
  const list: LayerMove[] = [];
  const seen = new Set<string>();
  let skipped = 0;
  for (const rec of raw) {
    if (!isRecord(rec)) { skipped++; continue; }
    const player = rec.o;
    const day = rec.t;
    const kind = rec.tur;
    const from = clubRef(rec.cikan);
    const to = clubRef(rec.giren);
    const fee = rec.ucret === undefined || rec.ucret === null ? null : rec.ucret;
    if (
      typeof player !== 'string' || !PLAYER_KEY.test(player) || typeof day !== 'string' || !validDay(day) ||
      typeof kind !== 'string' || !(LAYER_MOVE_KINDS as readonly string[]).includes(kind) || from === undefined || to === undefined ||
      rec.guven !== 'dogrulanmis' || (fee !== null && (typeof fee !== 'number' || !Number.isInteger(fee) || fee < 0 || fee > MAX_FEE)) ||
      (kind === 'serbest' && to !== null) || (from === null && to === null)
    ) { skipped++; continue; }
    const id = `${player}|${day}|${kind}|${from ?? ''}|${to ?? ''}`;
    if (seen.has(id)) continue;
    seen.add(id);
    list.push({ player, day, kind: kind as LayerMoveKind, from, to, fee });
  }
  // Kanonik sıra: gün, oyuncu, tür, kulüpler (dosya sırasından ve JSON biçiminden bağımsız).
  list.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.player < b.player ? -1 : a.player > b.player ? 1 : a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : `${a.from ?? ''}>${a.to ?? ''}` < `${b.from ?? ''}>${b.to ?? ''}` ? -1 : 1));
  return { list, skipped };
}

/** Editör ayarında tek özellik için kabul edilen en büyük artış (ham ölçek; 1,5 ekran puanı). Daha büyük kayıt atlanır. */
export const MAX_ADJUST_STEP = 15;
const MAX_ADJUST_ATTRS = 8;
/** Editör ayarında oyuncu başına en büyük PA artışı (yalnız ayarlanan oyuncu; CA artışından fazlası uygulanmaz). */
export const MAX_ADJUST_PA = 15;
/**
 * PA artışı YALNIZ açık seçenekle (araçta `--pa-artir`) üretilen `paArtisi` alanıyla uygulanır. Varsayılan: potansiyel (PA) KORUNUR; CA artışı PA'da durur.
 * Eski ayar dosyalarında (V4.1 ilk sürüm) PA artışı `pa` alanındaydı ve varsayılandı; o alan artık UYGULANMAZ (sessizce uygulanmaz, `counts.adjustPaIgnored`
 * ile sayılır; araç dosyayı okurken kullanıcıyı uyarır). Aynı artış isteniyorsa ayar `--pa-artir` ile yeniden üretilir.
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function bad(reason: string): never {
  throw new EngineError('game.invalidOptions', { field: 'calibration', reason });
}

/** `sure` alanında en çok sezon sayısı (kayıt boyutu için sabit sınır; `priorRecord.REC_SEASONS` ile aynı). */
export const MAX_SURE_SEASONS = 3;
const SURE_MAX_MINUTES = 6000;
const SURE_MAX_MATCHES = 100;
const SURE_RATING_MIN = 1000;
const SURE_RATING_MAX = 10000;
const SURE_OLDEST = 10;

/**
 * Oyuncu kaydının `sure` alanını doğrular: düz dörtlüler [sezon, dakika, maç, reyting×1000], en yeni önce, sezonlar kesin azalan, hepsi
 * kariyer başlangıcından ÖNCE (tamamlanmış sezon). Dakika/maç −1 = bilinmiyor; reyting −1 = bilinmiyor, aksi hâlde 1000..10000. Biçim ya da
 * sınır hatası katmanı reddeder (`game.invalidOptions`, reason `sure`): kanıtı sessizce yarım okumak PA kararını değiştirirdi.
 */
function parseSure(raw: unknown, startYear: number, key: string): readonly number[] {
  const fail = (): never => {
    throw new EngineError('game.invalidOptions', { field: 'calibration', reason: 'sure', player: key });
  };
  if (!Array.isArray(raw) || raw.length === 0 || raw.length % 4 !== 0 || raw.length > 4 * MAX_SURE_SEASONS) return fail();
  const out: number[] = [];
  let prev = startYear;
  for (let i = 0; i < raw.length; i += 4) {
    const [season, mins, apps, rating] = [raw[i], raw[i + 1], raw[i + 2], raw[i + 3]];
    if (![season, mins, apps, rating].every((v) => typeof v === 'number' && Number.isInteger(v))) return fail();
    const [y, m, a, r] = [season as number, mins as number, apps as number, rating as number];
    if (y >= prev || y < startYear - SURE_OLDEST) return fail();
    if (m < -1 || m > SURE_MAX_MINUTES || a < -1 || a > SURE_MAX_MATCHES) return fail();
    if (r !== -1 && (r < SURE_RATING_MIN || r > SURE_RATING_MAX)) return fail();
    out.push(y, m, a, r);
    prev = y;
  }
  return out;
}

/**
 * Katman dosyasını (ayrıştırılmış JSON) doğrular ve uygulanabilir biçime çevirir. Sürüm, kip, kimlik kipi ve başlangıç yılı
 * uyuşmazsa hata verir (sessizce yanlış uygulanmaz). Geçersiz tek kayıt atlanır (`counts.skipped`), katman reddedilmez.
 * `startYear`: kariyerin başlangıç yılı (katmanın `baslangicYili` alanı varsa ona eşit olmalıdır).
 */
/**
 * Editör kulüp ayarı bölümünü (`{ surum: 1, tur: 'kulup-ayari', oyuncular: { h…: { artis: { özellik: n } } } }`) doğrular.
 * Geçersiz tek kayıt atlanır; bölüm biçimi bozuksa hata verir. Hiç geçerli kayıt yoksa null.
 */
function parseAdjust(raw: unknown, startYear: number): { map: Map<string, { flat: readonly number[]; pa: number }> | null; paIgnored: number } {
  if (!isRecord(raw)) return bad('adjust');
  if (raw.surum !== LAYER_VERSION) return bad('adjustVersion');
  if (raw.tur !== undefined && raw.tur !== 'kulup-ayari') return bad('adjustType');
  if (raw.baslangicYili !== undefined && raw.baslangicYili !== startYear) return bad('adjustStartYear');
  const src = raw.oyuncular;
  if (!isRecord(src)) return { map: null, paIgnored: 0 };
  const keys = Object.keys(src).sort();
  if (keys.length > MAX_PLAYERS) return bad('adjustTooMany');
  const out = new Map<string, { flat: readonly number[]; pa: number }>();
  let paIgnored = 0;
  for (const key of keys) {
    const rec = src[key];
    const inc = isRecord(rec) && isRecord(rec.artis) ? rec.artis : null;
    if (!PLAYER_KEY.test(key) || inc === null) continue;
    const flat: number[] = [];
    for (let i = 0; i < ATTR_KEYS.length; i++) {
      const v = inc[ATTR_KEYS[i]!];
      if (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > MAX_ADJUST_STEP) continue;
      flat.push(i, v);
    }
    if (flat.length === 0 || flat.length / 2 > MAX_ADJUST_ATTRS) continue;
    const paRaw = (rec as Record<string, unknown>).paArtisi;
    const pa = typeof paRaw === 'number' && Number.isInteger(paRaw) && paRaw >= 1 && paRaw <= MAX_ADJUST_PA ? paRaw : 0;
    if ((rec as Record<string, unknown>).pa !== undefined) paIgnored++; // eski sürümün varsayılan PA artışı: uygulanmaz, sayılır
    out.set(key, { flat, pa });
  }
  return { map: out.size > 0 ? out : null, paIgnored };
}

/** "YYYY-AA-GG" → doğum kaydı; biçimi bozuk, takvimde olmayan ya da futbolcu yaşına (15–45) uymayan tarih null döner. */
function parseBirth(v: unknown, startYear: number): LayerBirth | null {
  const m = typeof v === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(v) : null;
  if (m === null) return null;
  const born = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (born < startYear - 45 || born > startYear - 15 || month < 1 || month > 12 || day < 1 || day > daysInMonth(born, month)) return null;
  return { born, bd: `${m[2]}-${m[3]}` };
}

export function parseLocalLayer(raw: unknown, startYear: number): LocalCalibration {
  if (!isRecord(raw)) return bad('notObject');
  if (raw.surum !== LAYER_VERSION) return bad('version');
  if (raw.tur !== undefined && raw.tur !== 'kalibrasyon-katmani') return bad('type');
  if (raw.kimlikKipi !== undefined && raw.kimlikKipi !== 'sha256-16') return bad('keyMode');
  if (raw.baslangicYili !== undefined && raw.baslangicYili !== startYear) return bad('startYear');
  // Kipi olmayan (eski) katman 1 Temmuz kipi sayılır.
  const kip = (raw.kip ?? 'temmuz-2026') as CalibrationKip;
  if (!CALIBRATION_KIPS.includes(kip)) return bad('kip');
  const src = raw.oyuncular;
  if (src !== undefined && !isRecord(src)) return bad('players');
  const keys = Object.keys(src ?? {}).sort();
  if (keys.length > MAX_PLAYERS) return bad('tooMany');

  const players = new Map<string, readonly number[]>();
  const sure = new Map<string, readonly number[]>();
  let attrs = 0;
  let skipped = 0;
  for (const key of keys) {
    const rec = (src as Record<string, unknown>)[key];
    const cand = isRecord(rec) && isRecord(rec.ozellikler) ? rec.ozellikler : null;
    if (!PLAYER_KEY.test(key) || cand === null) {
      skipped++;
      continue;
    }
    // Oynama kanıtı yalnız varsa okunur; biçimi bozuksa katman reddedilir (özellik adayı olmasa bile).
    const evidence = (rec as Record<string, unknown>).sure === undefined ? null : parseSure((rec as Record<string, unknown>).sure, startYear, key);
    const flat: number[] = [];
    // Sıra ATTR_KEYS sırasıdır (nesne anahtar sırasına güvenilmez).
    for (let i = 0; i < ATTR_KEYS.length; i++) {
      const a = cand[ATTR_KEYS[i]!];
      if (!isRecord(a) || a.uygulanir !== true || typeof a.deger !== 'number' || !Number.isFinite(a.deger)) continue;
      // `olcek: "1-20"` işaretli aday ekran ölçeğindedir (×10); varsayılan ölçek 10..200.
      const value = a.olcek === '1-20' ? a.deger * 10 : a.deger;
      flat.push(i, clamp(Math.round(value), ATTR_MIN, ATTR_MAX));
    }
    if (flat.length === 0) continue;
    players.set(key, flat);
    if (evidence) sure.set(key, evidence);
    attrs += flat.length / 2;
  }

  let births: Map<string, LayerBirth> | null = null;
  if (raw.dogum !== undefined) {
    if (!isRecord(raw.dogum)) return bad('births');
    births = new Map();
    for (const key of Object.keys(raw.dogum).sort()) {
      const birth = parseBirth(raw.dogum[key], startYear);
      if (!PLAYER_KEY.test(key) || birth === null) skipped++;
      else births.set(key, birth);
    }
    if (births.size === 0) births = null;
  }

  let squad: Map<string, string | null> | null = null;
  if (kip === 'guncel-2026-27' && raw.kadro !== undefined) {
    if (!isRecord(raw.kadro)) return bad('squad');
    squad = new Map();
    for (const key of Object.keys(raw.kadro).sort()) {
      const rec = raw.kadro[key];
      const club = isRecord(rec) ? rec.kulup : undefined;
      if (!PLAYER_KEY.test(key) || !(club === null || (typeof club === 'string' && club.length > 0 && club.length <= 80))) {
        skipped++;
        continue;
      }
      squad.set(key, club);
    }
  }

  // Tarihli işlemler yalnız 1 Temmuz kipinde okunur: güncel kadro kipinde kadro zaten güncel olduğundan işlem ikinci kez uygulanmaz.
  let moves: LayerMove[] | null = null;
  let movesSkipped = 0;
  let movesIgnoredCurrent = 0;
  if (raw.tarihliIslemler !== undefined && raw.tarihliIslemler !== null) {
    const parsed = parseMoves(raw.tarihliIslemler);
    movesSkipped = parsed.skipped;
    if (kip === 'guncel-2026-27') movesIgnoredCurrent = parsed.list.length;
    else if (parsed.list.length > 0) moves = parsed.list;
  }

  const parsedAdjust = raw.kulupAyari === undefined || raw.kulupAyari === null ? { map: null, paIgnored: 0 } : parseAdjust(raw.kulupAyari, startYear);
  const adjust = parsedAdjust.map;

  // Özet: uygulanan içeriğin kanonik metni (JSON boşluğundan, ek alanlardan ve anahtar sırasından bağımsız).
  const parts: string[] = [kip];
  for (const [key, flat] of players) parts.push(`${key}:${flat.join(',')}`);
  parts.push('K');
  if (squad) for (const [key, club] of squad) parts.push(`${key}>${club ?? ''}`);
  // Editör ayarı yalnız varsa özete girer: ayar yokken özet (ve durum özeti) eskisiyle bit bit aynıdır.
  if (adjust) {
    parts.push('A');
    for (const [key, a] of adjust) parts.push(`${key}+${a.flat.join(',')}${a.pa > 0 ? `|${a.pa}` : ''}`);
  }
  // Oynama kanıtı yalnız varsa özete girer: alan yokken özet (ve durum özeti) eskisiyle bit bit aynıdır.
  if (sure.size > 0) {
    parts.push('S');
    for (const [key, ev] of sure) parts.push(`${key}~${ev.join(',')}`);
  }
  // Doğum tarihleri yalnız varsa özete girer: alan yokken özet (ve durum özeti) eskisiyle bit bit aynıdır.
  if (births) {
    parts.push('D');
    for (const [key, b] of births) parts.push(`${key}=${b.born}-${b.bd}`);
  }
  // Tarihli işlemler yalnız varsa özete girer: alan yokken özet (ve durum özeti) eskisiyle bit bit aynıdır.
  if (moves) {
    parts.push('M');
    for (const m of moves) parts.push(`${m.player}@${m.day}:${m.kind}:${m.from ?? ''}>${m.to ?? ''}:${m.fee ?? ''}`);
  }
  const digest = sha256Hex(parts.join(';')).slice(0, 16);
  return {
    kip, digest, players, sure: sure.size > 0 ? sure : null, births, squad, adjust, moves,
    counts: { players: players.size, attrs, sure: sure.size, squad: squad?.size ?? 0, skipped, adjustPaIgnored: parsedAdjust.paIgnored, moves: moves?.length ?? 0, movesSkipped, movesIgnoredCurrent },
  };
}

export interface CalibrationResult {
  /** Uygulanan (değişen) özellik sayısı. */
  changed: number;
  /** Değişikliklerin uygulanan payı, binde (1000 = tamamı; CA ≤ PA için küçültüldüyse daha az). */
  share: number;
}

/**
 * Kalibrasyondan önce PA'ya bakan kural (`BALANCE.calibPotential`). `ca0`/`pa0`: kalibrasyon öncesi, `caFull`: değişikliklerin
 * TAMAMI uygulansa hesaplanan CA. `age`: yaş (bilinmiyorsa null → ≥24 gibi: PA sabit). Dönen `limit`, CA için üst sınırdır
 * (PA artışı dahil); `pa`, kalibrasyondan sonraki PA'dır (asla `pa0`ın altında değil).
 *  - ≥24 yaş ya da yaş bilinmiyor: limit = PA, PA sabit (B kuralı).
 *  - ≤23 yaş, güçlü kanıt: PA = en çok min(kalibre CA + beklenen kalan gelişim × kanıt, PA + maxRaise); artış yoksa PA sabit.
 *  - ≤23 yaş, zayıf kanıt: PA sabit; limit = max(eski CA, PA − en az alan) (alan zaten küçükse eski CA korunur).
 */
export function potentialPlan(
  player: Pick<Player, 'rec' | 'pos' | 'attrs'> & { id: number }, ca0: number, pa0: number, caFull: number, age: number | null, sure?: readonly number[],
): { limit: number; pa: number; strength: number } {
  const P = BALANCE.calibPotential;
  if (age === null || age > P.youngMax) return { limit: pa0, pa: pa0, strength: 0 };
  const group = groupOf(player as Player);
  const effAge = group === 0 ? age - BALANCE.develop.keeperAgeShift : age;
  const idx = effAge - P.roomFromAge;
  const room = idx < 0 ? P.room[0]! : idx >= P.room.length ? 0 : P.room[idx]!;
  const strength = evidenceStrength(player.rec, caFull - ca0, sure);
  if (strength >= P.strongMin) {
    const target = caFull + Math.floor((room * strength) / 1000);
    const pa = Math.max(pa0, Math.min(target, pa0 + P.maxRaise));
    return { limit: pa, pa, strength };
  }
  const keep = Math.floor((room * P.weakRoomShare) / 1000);
  return { limit: Math.max(ca0, pa0 - keep), pa: pa0, strength };
}

/**
 * Potansiyel kanıtının gücü, binde 0..1000 = süre sürekliliği × gelişim kazancı (× reyting sürekliliği çarpanı, yalnız `sure` varsa).
 * Süre kaynağı: katmanın `sure` alanı (dörtlüler [sezon, dakika, maç, reyting]; en az bir sezonun dakikası biliniyorsa), yoksa `rec` (üçlüler
 * [sezon, dakika, maç]). Son sezonlar ağırlıklı ortalama dakika/`fullMin`; en az `minSeasons` düzenli (≥`regularMin` dakika) sezon yoksa 0.
 * Bilinmeyen dakika (−1) kanıt sayılmaz, dakika maçtan tahmin edilmez. Gelişim: kalibrasyonun paket tahminine göre CA kazancı/`gainFull`
 * (kazanç yoksa 0). `sure` yokken sonuç yalnız `rec`ten gelir ve eski davranışla birebir aynıdır.
 */
export function evidenceStrength(rec: readonly number[] | undefined, gain: number, sure?: readonly number[]): number {
  const P = BALANCE.calibPotential;
  if (gain <= 0) return 0;
  const fromSure = sure !== undefined && hasKnownMinutes(sure);
  const src = fromSure ? sure : rec;
  if (src === undefined) return 0;
  const stride = fromSure ? 4 : 3;
  let sum = 0;
  let weights = 0;
  let regular = 0;
  for (let i = 0, s = 0; i + stride - 1 < src.length && s < P.seasonWeights.length; i += stride, s++) {
    const mins = src[i + 1]!;
    if (mins < 0) continue;
    const w = P.seasonWeights[s]!;
    sum += w * Math.min(mins, P.fullMin) * 1000 / P.fullMin;
    weights += w;
    if (mins >= P.regularMin) regular++;
  }
  if (regular < P.minSeasons || weights === 0) return 0;
  const minutes = Math.floor(sum / weights);
  const growth = Math.min(1000, Math.floor((gain * 1000) / P.gainFull));
  const base = Math.floor((minutes * growth) / 1000);
  if (!fromSure || base === 0) return base;
  return Math.min(1000, Math.floor((base * performanceFactor(sure)) / 1000));
}

function hasKnownMinutes(sure: readonly number[]): boolean {
  for (let i = 0; i + 3 < sure.length; i += 4) if (sure[i + 1]! >= 0) return true;
  return false;
}

/**
 * Reyting sürekliliğinin kanıt çarpanı (binde; 1000 = nötr). `sure` dörtlülerinden reytingi bilinen ve en az `perfMinMinutes` dakikalı
 * sezonlar: yeterli sezon (`perfMinSeasons`) yoksa nötr (bilinmeyen reyting ceza değildir). Düzey = ağırlıklı ortalama reyting;
 * kararlılık = sezonlar arası en büyük−en küçük fark; performans = düzey × kararlılık (binde); çarpan = 1000 + (performans − nötr) × salınım / 500.
 */
export function performanceFactor(sure: readonly number[]): number {
  const P = BALANCE.calibPotential;
  let sum = 0;
  let weights = 0;
  let seasons = 0;
  let low = Infinity;
  let high = -Infinity;
  for (let i = 0, s = 0; i + 3 < sure.length && s < P.seasonWeights.length; i += 4, s++) {
    const rating = sure[i + 3]!;
    if (rating < 0 || sure[i + 1]! < P.perfMinMinutes) continue;
    const w = P.seasonWeights[s]!;
    sum += w * rating;
    weights += w;
    seasons++;
    low = Math.min(low, rating);
    high = Math.max(high, rating);
  }
  if (seasons < P.perfMinSeasons || weights === 0) return 1000;
  const level = clamp(Math.floor(((Math.floor(sum / weights) - P.ratingLow) * 1000) / (P.ratingHigh - P.ratingLow)), 0, 1000);
  const spread = high - low;
  const steady = spread <= P.spreadFull ? 1000 : spread >= P.spreadZero ? 0 : Math.floor(((P.spreadZero - spread) * 1000) / (P.spreadZero - P.spreadFull));
  const performance = Math.floor((level * steady) / 1000);
  return 1000 + Math.floor(((performance - P.perfNeutral) * P.perfSwing) / 500);
}

/**
 * Adlı oyuncuya katman adaylarını uygular (paket kimliği `packId`). Özellik dizisi yeni bir dizi olarak atanır; CA yeniden
 * hesaplanır; kimlik, mevki yatkınlığı ve gizli özellikler değişmez. PA yalnız ≤23 yaşta güçlü kanıtla yükselir (`potentialPlan`;
 * `today` yoksa yaş bilinmez ve PA sabit kalır). Katmanda kaydı olmayan oyuncuya dokunulmaz.
 */
export function calibratePlayer(player: Player, packId: string, cal: LocalCalibration, today?: Day): CalibrationResult | null {
  const key = playerKey(packId);
  const flat = cal.players.get(key);
  const adj = cal.adjust?.get(key);
  if (flat === undefined && adj === undefined) return null;
  let changed = 0;
  let share = 1000;
  if (flat !== undefined) {
    const move = (old: readonly number[], s: number): number[] => {
      const next = old.slice();
      for (let j = 0; j < flat.length; j += 2) {
        const i = flat[j]!;
        next[i] = clamp(old[i]! + Math.round(((flat[j + 1]! - old[i]!) * s) / 1000), ATTR_MIN, ATTR_MAX);
      }
      return next;
    };
    const plan = potentialPlan(player, player.ca, player.pa, computeCa(move(player.attrs, 1000), player.pos), today === undefined ? null : ageOn(player.birth, today), cal.sure?.get(key));
    const r = applyCapped(player, move, plan.limit);
    changed = r.changed;
    share = r.share;
    player.pa = plan.pa; // asla düşmez; ≥24 yaşta ve zayıf kanıtta aynı
  }
  // Editör kulüp ayarı API kalibrasyonundan SONRA, kalibre değerlerin üstüne eklenir; ayrı bir PA payıyla (CA ≤ PA) sınırlanır.
  if (adj !== undefined) {
    const at = (old: readonly number[], sh: number): number[] => {
      const next = old.slice();
      for (let j = 0; j < adj.flat.length; j += 2) {
        const i = adj.flat[j]!;
        next[i] = clamp(old[i]! + Math.round((adj.flat[j + 1]! * sh) / 1000), ATTR_MIN, ATTR_MAX);
      }
      return next;
    };
    // PA artışı yalnız gerekli kadar ve CA artışından fazla olmamak üzere uygulanır; PA hiçbir zaman düşmez.
    let limit = player.pa;
    if (adj.pa > 0) limit = player.pa + Math.min(adj.pa, Math.max(0, computeCa(at(player.attrs, 1000), player.pos) - player.pa));
    const r = applyCapped(player, at, limit);
    if (player.ca > player.pa) player.pa = player.ca; // yalnız gereken kadar (limit ≥ CA)
    changed += r.changed;
  }
  return { changed, share };
}

/** `at(eskiÖzellikler, pay)` adayı verir; CA ≤ PA olan en büyük pay (binde) seçilir ve oyuncuya yazılır (PA yükseltilmez). */
function applyCapped(player: Player, at: (old: readonly number[], share: number) => number[], limit: number = player.pa): CalibrationResult {
  const old = player.attrs;
  let share = 1000;
  let next = at(old, share);
  if (computeCa(next, player.pos) > limit) {
    // PA aşılamaz: CA ≤ PA olan en büyük pay (ikili arama; pay 0 = özellikler değişmez, yetenek zaten PA'yı aşmıyordu).
    let lo = 0;
    let hi = 1000;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (computeCa(at(old, mid), player.pos) <= limit) lo = mid;
      else hi = mid;
    }
    share = lo;
    next = at(old, share);
  }
  let changed = 0;
  for (let i = 0; i < next.length; i++) if (next[i] !== old[i]) changed++;
  if (changed > 0) {
    player.attrs = next;
    player.ca = computeCa(next, player.pos);
  }
  return { changed, share };
}
