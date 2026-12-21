import { useTranslation } from 'react-i18next';
import { currentLocale } from '../i18n/format';
import type { ClubRef, KeeperLineView, TeamStats } from '../../engine';
import { ClubBadge } from './badges';

/** Skor tabelası: iki kulüp, skor ve altında durum satırı. */
export function Scoreboard({ clubs, score, status }: { clubs: readonly [ClubRef, ClubRef]; score: readonly [number, number] | null; status: string }) {
  return (
    <div className="border-b border-line bg-surface px-3 py-3" data-testid="scoreboard">
      <div className="flex items-center gap-2">
        <span className="flex min-w-0 flex-1 flex-col items-center gap-1">
          <ClubBadge club={clubs[0]} size={36} />
          <span className="max-w-full truncate text-[13px] font-medium">{clubs[0].short}</span>
        </span>
        <span className="shrink-0 text-center">
          <span className="block text-3xl leading-none font-bold tabular-nums" data-testid="score">
            {score ? `${score[0]} – ${score[1]}` : '–'}
          </span>
          <span className="mt-1 block text-[12px] text-accent" data-testid="match-status">
            {status}
          </span>
        </span>
        <span className="flex min-w-0 flex-1 flex-col items-center gap-1">
          <ClubBadge club={clubs[1]} size={36} />
          <span className="max-w-full truncate text-[13px] font-medium">{clubs[1].short}</span>
        </span>
      </div>
    </div>
  );
}

/** İki takımın istatistik karşılaştırması: değer · ad · değer. */
export function StatCompare({ stats }: { stats: readonly [TeamStats, TeamStats] }) {
  const { t } = useTranslation();
  const [h, a] = stats;
  const possTotal = Math.max(1, h.poss + a.poss);
  const possHome = Math.round((h.poss / possTotal) * 100);
  const pct = (ok: number, all: number) => (all > 0 ? `%${Math.round((ok / all) * 100)}` : '–');
  const xg = (value: number) => value.toLocaleString(currentLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const rows: [string, string | number, string | number, number][] = [
    ['possession', `%${possHome}`, `%${100 - possHome}`, possHome / 100],
    ['shots', h.shots, a.shots, h.shots / Math.max(1, h.shots + a.shots)],
    ['onTarget', h.onTarget, a.onTarget, h.onTarget / Math.max(1, h.onTarget + a.onTarget)],
    ['xg', xg(h.xg), xg(a.xg), h.xg / Math.max(0.01, h.xg + a.xg)],
    ['passAccuracy', pct(h.passOk, h.passes), pct(a.passOk, a.passes), 0.5],
    ['corners', h.corners, a.corners, h.corners / Math.max(1, h.corners + a.corners)],
    ['fouls', h.fouls, a.fouls, h.fouls / Math.max(1, h.fouls + a.fouls)],
    ['offsides', h.offsides, a.offsides, h.offsides / Math.max(1, h.offsides + a.offsides)],
    ['yellows', h.yellows, a.yellows, h.yellows / Math.max(1, h.yellows + a.yellows)],
    ['reds', h.reds, a.reds, h.reds / Math.max(1, h.reds + a.reds)],
  ];
  return (
    <div className="flex flex-col gap-2.5 p-3" data-testid="match-stats">
      {rows.map(([key, home, away, share]) => (
        <div key={key}>
          <div className="flex items-baseline gap-2 text-[14px]">
            <span className="w-14 shrink-0 font-semibold tabular-nums">{home}</span>
            <span className="min-w-0 flex-1 truncate text-center text-[12px] text-muted">{t(`matchStat.${key}`)}</span>
            <span className="w-14 shrink-0 text-right font-semibold tabular-nums">{away}</span>
          </div>
          <div className="mt-1 flex h-1 overflow-hidden rounded-full bg-line">
            <div className="bg-accent" style={{ width: `${Math.round(share * 100)}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Kalecilerin maç satırı (V4.1 M2b): iki kalecinin çıkış, yüksek top, karşı karşıya, dağıtım ve hızlı oyuna sokması. */
export function KeeperCompare({ keeper }: { keeper: readonly [KeeperLineView, KeeperLineView] }) {
  const { t } = useTranslation();
  const [h, a] = keeper;
  const rows: [string, string, string][] = [
    ['out', `${h.outWon}/${h.out}`, `${a.outWon}/${a.out}`],
    ['air', `${h.claim}/${h.punch}/${h.miss}`, `${a.claim}/${a.punch}/${a.miss}`],
    ['one', `${h.oneSaved}/${h.oneFaced}`, `${a.oneSaved}/${a.oneFaced}`],
    ['dist', `${h.short}/${h.long}`, `${a.short}/${a.long}`],
    ['quick', `${h.quick}`, `${a.quick}`],
  ];
  return (
    <section className="flex flex-col gap-2 px-3 pb-3" data-testid="match-keeper">
      <h3 className="text-[12px] font-semibold tracking-wide text-muted uppercase">{t('matchStat.keeper.title')}</h3>
      {rows.map(([key, home, away]) => (
        <div key={key} className="flex items-center gap-2 text-[14px]" data-testid={`match-keeper-${key}`}>
          <span className="w-16 shrink-0 font-semibold tabular-nums">{home}</span>
          <span className="min-w-0 flex-1 text-center text-[12px] leading-tight text-muted">{t(`matchStat.keeper.${key}`)}</span>
          <span className="w-16 shrink-0 text-right font-semibold tabular-nums">{away}</span>
        </div>
      ))}
    </section>
  );
}
