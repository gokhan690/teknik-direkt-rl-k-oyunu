import type { TFunction } from 'i18next';
import { nationName } from './nations';
import { isContinentalKind, realCupName } from './realNames';

const STAGES = new Set([1, 2, 4, 8, 16, 32]);

/** Kupanın adı: ulusal kupalarda ülke adıyla, kıta kupalarında sabit. */
export function cupName(t: TFunction, cup: { kind: number; nationName: string }): string {
  return realCupName(cup.kind, cup.nationName) ?? t(`cup.name.${cup.kind}`, { nation: nationName(t, cup.nationName) });
}

/**
 * Kupanın kısa etiketi: kıta kupalarının kısa adları ("Yıldızlar K." gibi) kurgusal özel addır; gerçek isim modunda gerçek
 * ad bilindiğinde onun yerine gerçek ad (satırda sığmazsa kırpılır) gösterilir. Ulusal/süper kupa kısa adı ("Kupa", "Süper Kupa") genel sözcüktür.
 */
export function cupShort(t: TFunction, kind: number): string {
  return (isContinentalKind(kind) ? realCupName(kind, '') : undefined) ?? t(`cup.short.${kind}`);
}

/**
 * Fikstür satırının dar sütunu için etiket: gerçek kıta kupası adının ayırt eden sözcüğü. Avrupa kupalarında üç ve daha çok sözcüklü adın sondan
 * ikincisi (baştaki kurum adı ve sondaki "lig" üç kupada da aynıdır, kırpılınca kupalar karışır); öbür kıtalarda ikinci sözcük (baştaki kurum ya
 * da "kupa" sözcüğüdür). Ötekilerde kısa etiketin kendisi.
 */
export function cupTag(t: TFunction, kind: number): string {
  const name = cupShort(t, kind);
  const words = name.split(' ');
  if (kind >= 7) return realCupName(kind, '') !== undefined && words.length > 1 ? words[1]! : name;
  return isContinentalKind(kind) && words.length > 2 ? words[words.length - 2]! : name;
}

/**
 * Tur adı: 0 grup aşaması, -1 ön eleme, -2 play-off turu, -3 kıta ön elemesi, -4 lig aşaması, -10 ve altı kıta
 * kupasının ön turları (-10 birinci, -11 ikinci …); aksi halde turdaki eşleşme sayısı (1 final, 2 yarı final …).
 */
export function cupStage(t: TFunction, left: number): string {
  if (left <= -10) return t('cup.stage.pre', { n: -9 - left });
  if (left === 0) return t('cup.stage.group');
  if (left === -2) return t('cup.stage.playoff');
  if (left === -3) return t('cup.stage.qual');
  if (left === -4) return t('cup.stage.league');
  if (left < 0) return t('cup.stage.prelim');
  return STAGES.has(left) ? t(`cup.stage.${left}`) : t('cup.stage.other');
}

/** Oyundaki uygulaması gerçeğinden farklı kupa kuralı: başlık → çeşit → fark cümlesi. */
const RULE_DIFF: Record<string, Record<string, string>> = { format: { knockout: 'semi' }, access: { rankingPre: 'qual' }, tie: { goalDiff: 'tie' } };

/**
 * Kupa kural satırının "gerçekten farkı" cümlesi; fark yoksa (`game` 1 değilse) null. `access.ranking` satırının değer
 * metni farkı zaten söyler ("ara eleme turları oyunda yoktur"), ikinci kez yazılmaz.
 */
export function cupRuleDiff(t: TFunction, row: { key: string; variant: string; game: number }): string | null {
  const key = row.game === 1 ? RULE_DIFF[row.key]?.[row.variant] : undefined;
  return key === undefined ? null : t(`cup.rules.diff.${key}`);
}

interface Meta {
  friendly?: boolean;
  comp: string;
  round: number;
  cup: { kind: number; nationName: string; left: number; leg?: number; first?: number[] } | null;
  /** Yönetilen milli takımın maçı: aşama ve turnuva. */
  intl?: { stage: number; kind: number } | null;
}

/** Maçın üst bilgisi: "Hazırlık maçı", "Milli maç · Eleme", "Lig · 5. hafta", "Kupa · Çeyrek final" ya da "Kupa · Çeyrek final · rövanş (ilk maç 1–2)". */
export function matchMeta(t: TFunction, fx: Meta): string {
  if (fx.friendly) return t('fixtures.friendly');
  if (fx.intl) return `${fx.intl.stage === 0 ? t('intl.match') : t(`intl.kind.${fx.intl.kind}`)} · ${t(`intl.stage.${fx.intl.stage}`)}`;
  if (!fx.cup) return t('home.nextMeta', { comp: fx.comp, round: fx.round });
  const base = `${cupName(t, fx.cup)} · ${cupStage(t, fx.cup.left)}`;
  if (fx.cup.leg === 1) return `${base} · ${t('cup.leg.first')}`;
  if (fx.cup.leg !== 2) return base;
  const first = fx.cup.first ?? [];
  return `${base} · ${first.length === 2 ? t('cup.leg.secondAfter', { home: first[0], away: first[1] }) : t('cup.leg.second')}`;
}
