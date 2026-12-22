/**
 * Kulüp rengiyle görünüm (Paket 4): kulübün iki renginden vurgu, üst şerit ve ana düğme renkleri türetilir. Saf işlevdir (DOM yok);
 * uygulayan `GameLayout`tur. Kurallar:
 * - Vurgu rengi yazı olarak da kullanılır: bütün koyu zeminlerde ve kendi soluk zemini üstünde karşıtlığı en az 4,5'tir.
 * - Vurgu, tehlike ve uyarı renklerinden ayırt edilebilir kalır: kırmızı/turuncu hiç vurgu olmaz (şeride gider), sarı limona kayar.
 * - Uygun kulüp rengi yoksa vurgu beyazdır; o zaman ana düğme şeridin rengini alır.
 */

export interface ClubTheme {
  accent: string;
  accentStrong: string;
  onAccent: string;
  band: string;
  onBand: string;
  cta: string;
  ctaStrong: string;
  onCta: string;
}

export interface ThemeTokens {
  bg: string;
  surface: string;
  surface2: string;
  danger: string;
  warn: string;
}

/** `styles.css` içindeki zemin ve durum renkleri; eşitlikleri `clubTheme.test.ts` sınar. */
export const TOKENS: ThemeTokens = { bg: '#0b1016', surface: '#141c28', surface2: '#1e293a', danger: '#ff8a85', warn: '#f7b84b' };

export const WHITE = '#f4f7fb';
export const MIN_CONTRAST = 4.5;
/** Vurgu ile tehlike/uyarı rengi arasındaki en küçük algısal uzaklık (Oklab). */
export const MIN_DISTANCE = 0.09;
/** Soluk zemin (`bg-accent/20`) ve şerit üstündeki ikincil yazının (`text-on-band/80`) örtücülüğü. */
const TINT = 0.2;
const BAND_MUTED = 0.8;

type Triple = [number, number, number];
interface Lch {
  L: number;
  C: number;
  h: number;
}

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
const toLinear = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c: number): number => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const channels = (hex: string): Triple => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Triple;
const linearOf = (hex: string): Triple => channels(hex).map(toLinear) as Triple;
const toHex = (c: readonly number[]): string => `#${c.map((x) => Math.round(clamp01(x) * 255).toString(16).padStart(2, '0')).join('')}`;
const mul = (m: readonly number[], v: Triple): Triple => [0, 3, 6].map((i) => m[i]! * v[0] + m[i + 1]! * v[1] + m[i + 2]! * v[2]) as Triple;

const luminance = (hex: string): number => {
  const [r, g, b] = linearOf(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** WCAG karşıtlık oranı (1..21). */
export function contrast(a: string, b: string): number {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** `fg` renginin `alpha` örtücülükle `bg` üstünde görünen hâli. */
export function over(fg: string, bg: string, alpha: number): string {
  const b = channels(bg);
  return toHex(channels(fg).map((x, i) => x * alpha + b[i]! * (1 - alpha)));
}

const RGB_TO_LMS = [0.4122214708, 0.5363325363, 0.0514459929, 0.2119034982, 0.6806995451, 0.1073969566, 0.0883024619, 0.2817188376, 0.6299787005];
const LMS_TO_LAB = [0.2104542553, 0.793617785, -0.0040720468, 1.9779984951, -2.428592205, 0.4505937099, 0.0259040371, 0.7827717662, -0.808675766];
const LAB_TO_LMS = [1, 0.3963377774, 0.2158037573, 1, -0.1055613458, -0.0638541728, 1, -0.0894841775, -1.291485548];
const LMS_TO_RGB = [4.0767416621, -3.3077115913, 0.2309699292, -1.2684380046, 2.6097574011, -0.3413193965, -0.0041960863, -0.7034186147, 1.707614701];

const labOf = (hex: string): Triple => mul(LMS_TO_LAB, mul(RGB_TO_LMS, linearOf(hex)).map(Math.cbrt) as Triple);

export function lch(hex: string): Lch {
  const [L, a, b] = labOf(hex);
  return { L, C: Math.hypot(a, b), h: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 };
}

/** Ekranda gösterilemeyen renkte doygunluk, açıklık ve ton aynı kalacak biçimde azaltılır. */
export function fromLch({ L, C, h }: Lch): string {
  const rad = (h * Math.PI) / 180;
  for (let c = C; ; c -= 0.004) {
    const chroma = Math.max(0, c);
    const lms = mul(LAB_TO_LMS, [L, chroma * Math.cos(rad), chroma * Math.sin(rad)]).map((x) => x * x * x) as Triple;
    const out = mul(LMS_TO_RGB, lms);
    if (c <= 0 || out.every((x) => x >= -0.0005 && x <= 1.0005)) return toHex(out.map((x) => toGamma(clamp01(x))));
  }
}

/** İki rengin algısal uzaklığı (Oklab). */
export function distance(a: string, b: string): number {
  const p = labOf(a);
  const q = labOf(b);
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

export type ColorKind = 'white' | 'dark' | 'warm' | 'gold' | 'hue';

/** Rengin sınıfı: beyaz/gri, siyah/koyu gri, sıcak (kırmızı, bordo, turuncu, pembe), sarı, öteki. */
export function kindOf(hex: string): ColorKind {
  const { L, C, h } = lch(hex);
  if (C < 0.05) return L >= 0.75 ? 'white' : 'dark';
  if (h >= 60 && h <= 115 && L >= 0.75) return 'gold';
  return h <= 75 || h >= 345 ? 'warm' : 'hue';
}

/** Vurgu rengi bütün kullanıldığı zeminlerde okunur ve durum renklerinden ayrılır mı? */
export function accentPasses(accent: string, t: ThemeTokens = TOKENS): boolean {
  const readable = [t.bg, t.surface, t.surface2, over(accent, t.surface2, TINT)].every((ground) => contrast(accent, ground) >= MIN_CONTRAST);
  return readable && [t.danger, t.warn].every((status) => distance(accent, status) >= MIN_DISTANCE);
}

function accentFrom(source: string, t: ThemeTokens): string | null {
  const kind = kindOf(source);
  if (kind === 'warm' || kind === 'dark') return null;
  if (kind === 'white') return WHITE;
  const c = lch(source);
  // Sarı, kehribar uyarı renginden limona doğru uzaklaştırılır.
  const h = kind === 'gold' ? Math.max(c.h, 101) : c.h;
  for (let L = Math.max(c.L, kind === 'gold' ? 0.9 : 0.72); L <= 0.951; L += 0.01) {
    const accent = fromLch({ L, C: Math.min(c.C, 0.19), h });
    if (accentPasses(accent, t)) return accent;
  }
  return null;
}

const isLight = (hex: string): boolean => lch(hex).L > 0.62;

export function clubTheme(colors: readonly [string, string], t: ThemeTokens = TOKENS): ClubTheme {
  const kinds = colors.map(kindOf);
  const order = kinds[1] === 'gold' && kinds[0] !== 'gold' ? [1, 0] : [0, 1];
  let used = -1;
  let accent = WHITE;
  for (const i of order) {
    const found = accentFrom(colors[i]!, t);
    if (found === null) continue;
    used = i;
    accent = found;
    break;
  }
  // Şerit: vurguda kullanılmayan kulüp rengi; o açık renkliyse ikisinin koyusu.
  let base: string;
  if (used < 0) base = colors[kinds.findIndex((k) => k === 'warm' || k === 'hue')] ?? colors[0];
  else {
    base = colors[1 - used]!;
    if (isLight(base)) base = isLight(colors[used]!) && lch(colors[0]).L < lch(colors[1]).L ? colors[0] : isLight(colors[used]!) ? colors[1] : colors[used]!;
  }
  const { L: baseL, C, h } = lch(base);
  let L = Math.min(baseL, isLight(base) ? 0.45 : 0.62);
  let band = fromLch({ L, C, h });
  while (contrast(over(WHITE, band, BAND_MUTED), band) < MIN_CONTRAST && L > 0) {
    L -= 0.01;
    band = fromLch({ L, C, h });
  }
  const a = lch(accent);
  const accentStrong = fromLch({ L: a.L - 0.06, C: a.C, h: a.h });
  // Vurgusu beyaz, şeridi renkli kulüpte (kırmızı-beyaz gibi) ana düğme kulübün rengini şeritten alır.
  const fromBand = accent === WHITE && lch(band).C >= 0.05;
  const b = lch(band);
  return {
    accent,
    accentStrong,
    onAccent: t.bg,
    band,
    onBand: WHITE,
    cta: fromBand ? band : accent,
    ctaStrong: fromBand ? fromLch({ L: b.L - 0.06, C: b.C, h: b.h }) : accentStrong,
    onCta: fromBand ? WHITE : t.bg,
  };
}
