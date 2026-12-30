import { useCallback, useState } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import type { RivalAnalysisView, RivalFinding } from '../../engine';
import { formatNumber } from '../i18n/format';
import { useGame, useQuery } from '../store';
import { Button } from './Button';
import { cloneTactic } from './cloneTactic';
import { Sheet } from './Sheet';

/** Yardımcının durumu (engine/views/rivalAnalysis.ts ADVICE): 1 öneri var. */
const ADVICE_SUGGEST = 1;

/** Yüzde ya da maç başına değer: oranlar ×100 saklanır (1,5 gol), paylar yüzde. */
function shown(f: RivalFinding, n: number): string {
  return f.unit === 'rate' ? formatNumber(n / 100, 1) : formatNumber(n);
}

function findingText(t: TFunction, view: RivalAnalysisView, f: RivalFinding): string {
  return t(`rivalAnalysis.finding.${f.key}`, {
    value: shown(f, f.value),
    typical: shown(f, f.typical),
    minute: view.lateFrom,
    name: f.playerName,
    lane: t(`rivalAnalysis.lane.${f.lane}`),
  });
}

/** Dayanak satırı: kaynağa göre (skor, gol, türü yazılı gol, skor durumu, izlenen maç, saha notu). */
function obsText(t: TFunction, f: RivalFinding): string {
  const key = f.source === 'state' ? (f.key === 'leadSlips' ? 'led' : 'trailed') : f.source;
  return t(`rivalAnalysis.obs.${key}`, { matches: formatNumber(f.matches), events: formatNumber(f.events) });
}

/** Önlemin bedeli: büyüklüğü biliniyorsa sayısıyla, bilinmiyorsa yalnız sözle. */
function riskText(t: TFunction, f: RivalFinding): string {
  const params: Record<string, string> = {};
  for (const [k, v] of Object.entries(f.risk.params)) {
    // Binde değer puan (yüzde puanı) olarak yazılır: 30 → 3, 15 → 1,5.
    if (k === 'permille') params.pts = formatNumber(v / 10, v % 10 === 0 ? 0 : 1);
    else params[k] = formatNumber(v);
  }
  return t(`rivalAnalysis.risk.${f.risk.key}`, params);
}

interface FindingCardProps {
  view: RivalAnalysisView;
  f: RivalFinding;
  suggested: boolean;
  canApply: boolean;
  onApply: (f: RivalFinding) => void;
}

function FindingCard({ view, f, suggested, canApply, onApply }: FindingCardProps) {
  const { t } = useTranslation();
  const field = f.measure.field;
  return (
    <article
      className={`flex min-w-0 flex-col gap-1.5 rounded-xl border p-3 break-words ${suggested ? 'border-accent bg-accent/10' : 'border-line bg-surface-2'}`}
      data-testid="rival-finding"
      data-kind={f.key}
      data-source={f.source}
      data-thin={f.thin ? 1 : 0}
    >
      {suggested && (
        <p className="text-[12px] font-semibold text-accent" data-testid="rival-suggest">
          {t('rivalAnalysis.suggest')}
        </p>
      )}
      <p className="text-[14px]">
        {f.thin && <span className="text-warn">{t('rivalAnalysis.tentative')} </span>}
        {findingText(t, view, f)}
      </p>
      <p className={`text-[12px] ${f.thin ? 'text-warn' : 'text-muted'}`} data-testid="rival-finding-obs">
        {obsText(t, f)}
        {f.thin && ` ${t('rivalAnalysis.thin')}`}
      </p>
      <p data-testid="rival-measure">
        {field !== null ? (
          <span className="font-medium">
            {t('rivalAnalysis.measureLine', { setting: t(`tactic.${field}.label`), value: t(`tactic.${field}.${f.measure.value}`) })}
          </span>
        ) : (
          <span className="font-medium">{t('rivalAnalysis.measureAdvice')}</span>
        )}
        <span className="block text-muted">{t(`rivalAnalysis.measure.${f.measure.key}`)}</span>
      </p>
      <p className="text-[12px]" data-testid="rival-risk" data-measured={f.risk.measured ? 1 : 0}>
        <span className="font-medium text-warn">{t('rivalAnalysis.riskLine')}</span> {riskText(t, f)}
      </p>
      {field !== null ? (
        <Button
          variant={suggested ? 'primary' : 'secondary'}
          block
          disabled={f.measure.applied || !canApply}
          onClick={() => onApply(f)}
          data-testid="rival-apply"
          data-field={field}
          data-value={f.measure.value}
        >
          {f.measure.applied ? t('rivalAnalysis.applied') : t(suggested ? 'rivalAnalysis.applySuggest' : 'rivalAnalysis.apply')}
        </Button>
      ) : (
        <p className="text-[12px] text-muted" data-testid="rival-manual">
          {t('rivalAnalysis.manual')}
        </p>
      )}
    </article>
  );
}

/** Rakibin takvim yükü: dinlenme günü, son günlerdeki maç sayısı ve yakındaki kıta kupası maçı. */
function LoadLine({ load }: { load: RivalAnalysisView['load'] }) {
  const { t } = useTranslation();
  if (load.rest < 0 && load.euro === 0) return null;
  return (
    <div className="rounded-xl border border-line bg-surface-2 p-3" data-testid="rival-load">
      <p className="font-medium">{t('rivalAnalysis.load.title')}</p>
      {load.rest >= 0 && (
        <p>{t('rivalAnalysis.load.rest', { rest: load.rest, days: load.days, recent: load.recent, typical: formatNumber(load.typical / 10, 1) })}</p>
      )}
      {load.euro !== 0 && <p className="text-warn">{t(load.euro > 0 ? 'rivalAnalysis.load.euroAfter' : 'rivalAnalysis.load.euroBefore', { count: Math.abs(load.euro) })}</p>}
    </div>
  );
}

/**
 * Rakip analizi (D11): son maçlardan en önemli üç bulgu, dayandığı gözlem, olası önlem ve riski; kalanlar ayrı alt
 * sayfada. Yardımcının önerisi yalnızca işarettir; önlem kullanıcı "uygula"ya basınca olağan `setTactic` komutuyla
 * gider (tek talimat değişir).
 */
function RivalAnalysisBody({ view, onMore }: { view: RivalAnalysisView; onMore: () => void }) {
  const { t } = useTranslation();
  const { canApply, apply } = useApply();
  if (view.matches === 0) {
    return (
      <div className="flex flex-col gap-2 py-2 text-[14px] leading-snug">
        <p data-testid="rival-analysis-none">{t('rivalAnalysis.none', { club: view.opponent.short })}</p>
        <LoadLine load={view.load} />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3 pb-2 text-[13px] leading-snug">
      <p className="text-muted">{t('rivalAnalysis.intro', { count: view.matches })}</p>
      <p className="text-[12px] text-muted" data-testid="rival-sources">
        {t('rivalAnalysis.sources', { detailed: view.detailed, typed: view.typed, notes: view.notes, shown: view.shown })}
      </p>
      <LoadLine load={view.load} />
      {view.findings.length === 0 && <p data-testid="rival-analysis-empty">{t('rivalAnalysis.empty')}</p>}
      {view.findings.map((f, i) => (
        <FindingCard key={f.kind} view={view} f={f} suggested={view.suggest === i} canApply={canApply} onApply={apply} />
      ))}
      {view.findings.length > 0 && (
        <p className={view.advice === ADVICE_SUGGEST ? '' : 'text-muted'} data-testid="rival-advice">
          {t(`rivalAnalysis.advice.${view.advice}`)}
        </p>
      )}
      {view.more.length > 0 && (
        <Button block onClick={onMore} data-testid="rival-more-open" aria-haspopup="dialog">
          {t('rivalAnalysis.moreOpen', { count: view.more.length })}
        </Button>
      )}
      {view.oneOff && <p className="text-warn">{t('rivalAnalysis.oneOff')}</p>}
      <details className="text-[12px] text-muted" data-testid="rival-unavailable">
        <summary className="flex min-h-11 cursor-pointer items-center">{t('rivalAnalysis.unavailableTitle')}</summary>
        <ul className="list-disc pl-5">
          {view.unavailable.map((key) => (
            <li key={key}>{t(`rivalAnalysis.unavailable.${key}`)}</li>
          ))}
        </ul>
      </details>
      <p className="text-[12px] text-muted">{t('rivalAnalysis.note')}</p>
    </div>
  );
}

/** Önlemi uygulamak: yalnızca kullanıcının dokunuşuyla, olağan taktik komutuyla (canlı maçta kapalı). */
function useApply() {
  const tacticView = useQuery('tactic');
  const cmd = useGame((s) => s.cmd);
  const busy = useGame((s) => s.busy);
  const live = useGame((s) => s.shell?.live === true);
  const canApply = !!tacticView && !live && !busy;
  const apply = (f: RivalFinding) => {
    if (!tacticView || live || f.measure.field === null) return;
    const next = cloneTactic(tacticView.tactic);
    const { field, value } = f.measure;
    if (field === 'pieces.def') next.pieces.def = value;
    else if (field === 'pieces.men') next.pieces.men = value;
    else next[field] = value;
    void cmd('setTactic', { tactic: next }, { quiet: true });
  };
  return { canApply, apply };
}

function MoreFindings({ view }: { view: RivalAnalysisView }) {
  const { t } = useTranslation();
  const { canApply, apply } = useApply();
  return (
    <div className="flex flex-col gap-3 pb-2 text-[13px] leading-snug" data-testid="rival-more">
      <p className="text-muted">{t('rivalAnalysis.moreIntro')}</p>
      {view.more.map((f) => (
        <FindingCard key={f.kind} view={view} f={f} suggested={false} canApply={canApply} onApply={apply} />
      ))}
    </div>
  );
}

/** Rakip analizini açan düğme ve alt sayfa (maç önü rakip hoca kartının içinde); öbür bulgular ikinci alt sayfada. */
export function RivalAnalysisButton({ club }: { club: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(false);
  const view = useQuery('rivalAnalysis', undefined, open);
  const close = useCallback(() => {
    setOpen(false);
    setMore(false);
  }, []);
  const back = useCallback(() => setMore(false), []);
  return (
    <>
      <Button block className="mt-2" onClick={() => setOpen(true)} data-testid="rival-analysis-open" aria-haspopup="dialog">
        {t('rivalAnalysis.open')}
      </Button>
      <Sheet open={open && !more} title={t('rivalAnalysis.title', { club })} onClose={close}>
        <div data-testid="rival-analysis">{view && <RivalAnalysisBody view={view} onMore={() => setMore(true)} />}</div>
      </Sheet>
      <Sheet open={open && more} title={t('rivalAnalysis.moreTitle', { club })} onClose={back}>
        {view && <MoreFindings view={view} />}
      </Sheet>
    </>
  );
}
