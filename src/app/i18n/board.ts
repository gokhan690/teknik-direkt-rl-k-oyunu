import type { TFunction } from 'i18next';
import { cupName, cupStage } from './cup';

/** Motorun "kupayı kazanmak" aşama kodu (`STAGE_WINNER`). */
const WINNER = 100;

export const signed = (value: number): string => (value > 0 ? `+${value}` : String(value));

/** Kıta kupası aşaması: tur kodu ya da şampiyonluk. */
export function boardStage(t: TFunction, code: number): string {
  return code === WINNER ? t('career.stageWinner') : cupStage(t, code);
}

const continental = (t: TFunction, kind: number) => cupName(t, { kind, nationName: '' });

interface Note {
  kind: number;
  a: number;
  b: number;
  c: number;
}

/** Güven değişiminin gerekçesi (`BoardNote` türüne göre). */
export function boardNoteText(t: TFunction, note: Note): string {
  switch (note.kind) {
    case 0:
    case 1: {
      const text = t(`career.note.${note.kind}`, { target: note.a, pos: note.b });
      return note.c > 0 ? t('career.zoneNote', { text, zone: t(`career.zone.${note.c}`) }) : text;
    }
    case 2: {
      const start = Math.floor(note.c / 10);
      const final = note.c % 10;
      const stage = boardStage(t, note.b);
      return t('career.note.2', {
        cup: continental(t, start), goal: boardStage(t, note.a),
        reached: final === start ? stage : t('career.reachedIn', { stage, cup: continental(t, final) }),
      });
    }
    case 4:
      return t(`career.note.4.${note.a}`, { pct: note.b });
    case 6:
      return t(`career.note.6.${note.a === 1 ? 1 : 2}`);
    case 7:
      return t(`career.note.7.${note.a === 1 ? 1 : 0}`);
    case 8:
      return t(`career.note.8.${note.a === 1 ? 1 : 0}`);
    default:
      return t(`career.note.${note.kind}`);
  }
}

/** Sezon sonu değerlendirmesinin (gelen kutusu) satırları: lig, kıta kupası, kupa, bütçe; her biri kendi payıyla. */
export function boardReviewText(t: TFunction, p: Record<string, string | number>): string {
  const num = (key: string) => (typeof p[key] === 'number' ? (p[key] as number) : 0);
  const line = (text: string, delta: number) => `${t('career.noteLine', { text, delta: signed(delta) })}.`;
  const parts = [line(boardNoteText(t, { kind: 1, a: num('target'), b: num('pos'), c: num('zone') }), num('league'))];
  if (num('euro') === 1) {
    parts.push(line(boardNoteText(t, { kind: 2, a: num('goal'), b: num('reached'), c: num('euroCup') * 10 + num('endCup') }), num('europe')));
  }
  if (num('cupBonus') !== 0) parts.push(line(boardNoteText(t, { kind: 3, a: 0, b: 0, c: 0 }), num('cupBonus')));
  if (num('status') >= 0) parts.push(line(boardNoteText(t, { kind: 4, a: num('status'), b: num('pct'), c: 0 }), num('budget')));
  return parts.join(' ');
}
