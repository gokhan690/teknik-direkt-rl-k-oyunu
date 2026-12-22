import { useTranslation } from 'react-i18next';
import type { ClubRef, CupTag } from '../../engine';

/**
 * Turu belirleyen eleme maçının ayrıştırılmış sonucu: normal süre, uzatma, ilk maç ve toplam skor, penaltılar ve
 * turu geçen takım ayrı satırlarda. İlk maçta, grup maçında ve sıradan lig maçında hiçbir şey çizmez.
 */
export function TieNote({ cup, clubs, userSide }: { cup: CupTag | null; clubs: readonly [ClubRef, ClubRef]; userSide: number }) {
  const { t } = useTranslation();
  const tie = cup?.tie;
  if (!cup || !tie) return null;
  const pair = (list: readonly number[]) => ({ home: list[0], away: list[1] });
  const lines: string[] = [];
  if (tie.extra.length === 2) {
    lines.push(t('tie.normal', pair(tie.normal)));
    lines.push(t('tie.extra', pair(tie.extra)));
  }
  if (cup.leg === 2 && cup.first.length === 2) lines.push(`${t('tie.first', pair(cup.first))} · ${t('tie.agg', pair(tie.agg))}`);
  if (tie.pens.length === 2) lines.push(t('tie.pens', pair(tie.pens)));
  const winner = clubs[tie.winner === 1 ? 1 : 0];
  return (
    <div className="border-b border-line bg-surface px-3 py-2 text-center text-[12px] leading-snug" data-testid="tie-note">
      {lines.map((line) => (
        <p key={line} className="text-muted tabular-nums">
          {line}
        </p>
      ))}
      <p className={`font-semibold ${tie.winner === userSide ? 'text-accent' : ''}`} data-testid="tie-winner">
        {t(cup.left === 1 ? 'tie.champion' : 'tie.through', { club: winner.short })} · {t(`tie.by.${tie.by}`)}
      </p>
    </div>
  );
}
