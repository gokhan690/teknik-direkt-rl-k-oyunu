import type { TFunction } from 'i18next';

const STAGES = new Set([1, 2, 4, 8, 16, 32]);

/** Kupanın adı: ulusal kupalarda ülke adıyla, kıta kupalarında sabit. */
export function cupName(t: TFunction, cup: { kind: number; nationName: string }): string {
  return t(`cup.name.${cup.kind}`, { nation: cup.nationName });
}

/** Tur adı: 0 grup aşaması, -1 ön eleme, aksi halde turdaki eşleşme sayısı (1 final, 2 yarı final …). */
export function cupStage(t: TFunction, left: number): string {
  if (left === 0) return t('cup.stage.group');
  if (left < 0) return t('cup.stage.prelim');
  return STAGES.has(left) ? t(`cup.stage.${left}`) : t('cup.stage.other');
}

interface Meta {
  comp: string;
  round: number;
  cup: { kind: number; nationName: string; left: number } | null;
}

/** Maçın üst bilgisi: "Lig · 5. hafta" ya da "Kupa · Çeyrek final". */
export function matchMeta(t: TFunction, fx: Meta): string {
  if (fx.cup) return `${cupName(t, fx.cup)} · ${cupStage(t, fx.cup.left)}`;
  return t('home.nextMeta', { comp: fx.comp, round: fx.round });
}
