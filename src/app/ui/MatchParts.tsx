import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { currentLocale } from '../i18n/format';
import type { ClubRef, KeeperLineView, TeamStats } from '../../engine';
import { usePrefs } from '../store/prefs';
import { ClubBadge } from './badges';
import { ChevronIcon } from './icons';
import { matchColors } from './matchColors';

/** Gol bandı: skorun altında kısa süre duran "GOL! 34' Greenwood" satırı (rakibin golü uyarı renginde). */
export interface GoalFlash {
  key: number;
  text: string;
  club: string;
  mine: boolean;
  /** Video hakem kararı (gol değil): bant daha sakin renktedir. */
  check?: boolean;
}

interface ScoreboardProps {
  clubs: readonly [ClubRef, ClubRef];
  score: readonly [number, number] | null;
  status: string;
  /** Üstte tam genişlikte duran maç bilgisi (kupa, tur, hafta). */
  meta?: string;
  /** Durum satırının yanındaki küçük uyarı (maç durduruldu). */
  note?: string | undefined;
  /** İki takımın golcü satırları [ev, deplasman]. */
  goals?: readonly [readonly string[], readonly string[]];
  /** Maç sürüyor: gol satırının yeri gol yokken de ayrılır. */
  live?: boolean;
  flash?: GoalFlash | null;
}

/** Uzun tek sözcük ("Mönchengladbach") ortadan bölünmesin diye küçülür; büyütülmüş yazıda (`tight`) bir kademe daha. */
function nameSize(name: string, tight: boolean): string {
  const longest = Math.max(...name.split(/[\s-]+/).map((w) => w.length));
  const step = (longest >= 15 ? 3 : longest >= 13 ? 2 : longest >= 10 ? 1 : 0) + (tight ? 1 : 0);
  return ['text-[13px]', 'text-[12px]', 'text-[11px]', 'text-[10px]'][Math.min(3, step)]!;
}

/** Skor tabelası: durum satırı, iki kulüp ve skor, altında golcüler. Uzun ad kesilmez, ikinci satıra iner. */
export function Scoreboard({ clubs, score, status, meta, note, goals, live = false, flash }: ScoreboardProps) {
  // Yazı büyütülmüşse satıra daha az yer kalır: ad küçülür, rozet daralır, uzun ad üçüncü satıra inebilir.
  const tight = usePrefs((p) => p.zoom) > 0;
  const badge = tight ? 22 : 28;
  const nameClass = (name: string) => `${tight ? 'line-clamp-3' : 'line-clamp-2'} min-w-0 flex-1 ${nameSize(name, tight)} leading-tight font-medium break-words`;
  const scored = goals !== undefined && goals[0].length + goals[1].length > 0;
  return (
    <div className="relative border-b border-line bg-surface px-2.5 py-2" data-testid="scoreboard">
      {meta !== undefined && <p className="text-center text-[12px] leading-snug text-muted">{meta}</p>}
      <p className="flex items-center justify-center gap-2 text-center text-[12px] leading-snug text-accent">
        <span data-testid="match-status">{status}</span>
        {note !== undefined && (
          <span className="rounded bg-warn/20 px-1.5 text-[11px] font-semibold text-warn" data-testid="match-paused">
            {note}
          </span>
        )}
      </p>
      <div className={`mt-1 flex items-center ${tight ? 'gap-1' : 'gap-2'}`}>
        <span className="flex min-w-0 flex-1 items-center gap-1">
          <ClubBadge club={clubs[0]} size={badge} />
          <span className={nameClass(clubs[0].short)}>{clubs[0].short}</span>
        </span>
        <span className="shrink-0 text-center text-[26px] leading-none font-bold whitespace-nowrap tabular-nums" data-testid="score">
          {score ? `${score[0]} – ${score[1]}` : '–'}
        </span>
        <span className="flex min-w-0 flex-1 items-center gap-1 text-right">
          <span className={nameClass(clubs[1].short)}>{clubs[1].short}</span>
          <ClubBadge club={clubs[1]} size={badge} />
        </span>
      </div>
      {/* Canlı maçta satırın yeri baştan ayrılır: ilk golde saha aşağı kaymaz. */}
      {(scored || live) && goals !== undefined && (
        <div className="mt-1 flex min-h-[15px] gap-3 text-[12px] leading-tight text-muted tabular-nums" data-testid="scorers">
          <p className="min-w-0 flex-1">{goals[0].join(', ')}</p>
          <p className="min-w-0 flex-1 text-right">{goals[1].join(', ')}</p>
        </div>
      )}
      {flash && (
        <div
          key={flash.key}
          role="status"
          className={`absolute inset-x-0 top-full z-10 flex min-h-15 animate-[fade-in_150ms_ease-out] flex-col items-center justify-center px-3 py-2 text-center shadow-lg ${flash.check ? 'bg-surface-2 text-warn' : flash.mine ? 'bg-accent text-on-accent' : 'bg-danger text-bg'}`}
          data-testid={flash.check ? 'var-banner' : 'goal-banner'}
          data-mine={flash.mine ? '1' : '0'}
        >
          <span className="text-xl leading-tight font-bold">{flash.text}</span>
          <span className="text-[13px] leading-tight font-medium">{flash.club}</span>
        </div>
      )}
    </div>
  );
}

interface FoldProps {
  title: string;
  hint?: string | undefined;
  open: boolean;
  onToggle: () => void;
  testId: string;
  /** İçerik çerçevesiz, ekranın tam genişliğinde açılır (saha gibi geniş içerik için). */
  plain?: boolean;
  children: ReactNode;
}

/** Dokununca açılan bölüm: uzun içerik kapalı tek satırda durur. */
export function Fold({ title, hint, open, onToggle, testId, plain = false, children }: FoldProps) {
  return (
    <section className={plain ? '' : 'overflow-hidden rounded-xl border border-line bg-surface'}>
      <button type="button" className={`flex min-h-12 w-full items-center gap-2 px-3 text-left active:bg-surface-2 ${plain ? 'rounded-xl border border-line bg-surface' : ''}`} aria-expanded={open} onClick={onToggle} data-testid={testId}>
        <span className="min-w-0 flex-1 text-[15px] font-medium">
          {title}
          {hint !== undefined && <span className="block text-[12px] font-normal text-warn">{hint}</span>}
        </span>
        <ChevronIcon className={`size-5 shrink-0 text-muted ${open ? '-rotate-90' : 'rotate-90'}`} />
      </button>
      {open && <div className={plain ? 'pt-3' : 'border-t border-line p-3'}>{children}</div>}
    </section>
  );
}

const STAT_KEYS = ['possession', 'shots', 'onTarget', 'xg', 'passAccuracy', 'corners', 'fouls', 'offsides', 'yellows', 'reds'] as const;
export type StatKey = (typeof STAT_KEYS)[number];

interface StatRow {
  home: string | number;
  away: string | number;
  /** Çubuk uzunlukları (0..1). `own`: iki takımın kendi yüzdesi, ayrı iki çubukta; değilse toplamdan pay. */
  bars: [number, number];
  own?: boolean;
}

const shareOf = (h: number, a: number): [number, number] => (h + a > 0 ? [h / (h + a), a / (h + a)] : [0, 0]);

/** İstatistik satırları: toplamı paylaşılanlarda pay, pas isabetinde her takımın kendi yüzdesi. */
export function statRow(key: StatKey, h: TeamStats, a: TeamStats, locale: string): StatRow {
  const pct = (value: number) => (locale.startsWith('tr') ? `%${value}` : `${value}%`);
  switch (key) {
    case 'possession': {
      const home = Math.round((h.poss / Math.max(1, h.poss + a.poss)) * 100);
      const none = h.poss + a.poss === 0;
      return none ? { home: '–', away: '–', bars: [0, 0] } : { home: pct(home), away: pct(100 - home), bars: [home / 100, 1 - home / 100] };
    }
    case 'passAccuracy': {
      const rate = (s: TeamStats) => (s.passes > 0 ? s.passOk / s.passes : 0);
      const text = (s: TeamStats) => (s.passes > 0 ? pct(Math.round(rate(s) * 100)) : '–');
      return { home: text(h), away: text(a), bars: [rate(h), rate(a)], own: true };
    }
    case 'xg': {
      const text = (value: number) => value.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      return { home: text(h.xg), away: text(a.xg), bars: shareOf(h.xg, a.xg) };
    }
    default:
      return { home: h[key], away: a[key], bars: shareOf(h[key], a[key]) };
  }
}

/** İki takımın istatistik karşılaştırması: değer · ad · değer, altında iki kulübün rengiyle çubuk. */
export function StatCompare({ stats, clubs, only }: { stats: readonly [TeamStats, TeamStats]; clubs: readonly [ClubRef, ClubRef]; only?: readonly StatKey[] }) {
  const { t } = useTranslation();
  const colors = matchColors(clubs);
  const [h, a] = stats;
  return (
    <div className={`flex flex-col p-3 ${only ? 'gap-1.5' : 'gap-2.5'}`} data-testid="match-stats">
      {!only && (
        <div className="flex items-center justify-between gap-3 text-[13px] font-medium">
          {clubs.map((club, i) => (
            <span key={club.id} className={`flex min-w-0 items-center gap-1.5 ${i === 1 ? 'flex-row-reverse text-right' : ''}`}>
              <span className="size-3 shrink-0 rounded-full" style={{ background: colors[i] }} aria-hidden="true" />
              <span className="min-w-0">{club.short}</span>
            </span>
          ))}
        </div>
      )}
      {(only ?? STAT_KEYS).map((key) => {
        const row = statRow(key, h, a, currentLocale());
        const width = (v: number) => ({ width: `${Math.round(v * 1000) / 10}%` });
        return (
          <div key={key} data-testid={`stat-${key}`}>
            <div className="flex items-baseline gap-2 text-[14px] leading-tight">
              <span className="w-14 shrink-0 font-semibold tabular-nums">{row.home}</span>
              <span className="min-w-0 flex-1 text-center text-[12px] text-muted">{t(`matchStat.${key}`)}</span>
              <span className="w-14 shrink-0 text-right font-semibold tabular-nums">{row.away}</span>
            </div>
            {row.own ? (
              <div className="mt-1 flex h-1.5 gap-1">
                <div className="flex flex-1 justify-end overflow-hidden rounded-full bg-line">
                  <div className="rounded-full" style={{ ...width(row.bars[0]), background: colors[0] }} data-bar="home" />
                </div>
                <div className="flex flex-1 overflow-hidden rounded-full bg-line">
                  <div className="rounded-full" style={{ ...width(row.bars[1]), background: colors[1] }} data-bar="away" />
                </div>
              </div>
            ) : (
              <div className="mt-1 flex h-1.5 justify-between overflow-hidden rounded-full bg-line">
                <div style={{ ...width(row.bars[0]), background: colors[0] }} className={row.bars[0] > 0 && row.bars[1] > 0 ? 'border-r-2 border-bg' : ''} data-bar="home" />
                <div style={{ ...width(row.bars[1]), background: colors[1] }} data-bar="away" />
              </div>
            )}
          </div>
        );
      })}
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
