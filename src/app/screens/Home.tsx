import { useTranslation } from 'react-i18next';
import type { FixtureView } from '../../engine';
import { matchMeta } from '../i18n/cup';
import { useNavigate } from 'react-router-dom';
import { formatDate, formatMoney } from '../i18n/format';
import { nationName, teamName } from '../i18n/nations';
import { usePrefs } from '../store/prefs';
import { Button } from '../ui/Button';
import { useGame, useQuery } from '../store';
import { ClubBadge } from '../ui/badges';
import { FixtureRow, FormDots, ResultMark, resultOf } from '../ui/FixtureRow';
import { ChevronIcon } from '../ui/icons';
import { InboxList } from '../ui/InboxList';
import { MatchBrief } from '../ui/MatchBrief';
import { Loading, SectionTitle } from '../ui/SubHeader';

function LinkButton({ label, onClick, testId }: { label: string; onClick: () => void; testId?: string }) {
  return (
    <button type="button" onClick={onClick} className="-my-2 flex min-h-11 min-w-11 items-center justify-end gap-0.5 rounded-lg px-1 text-[13px] text-accent active:bg-surface-2" data-testid={testId}>
      {label}
      <ChevronIcon className="size-4" />
    </button>
  );
}

/** Maç kartı: üst bilgi, iki takımın rozeti ve adı. */
function NextCard({ fixture, when, active, onClick, testId }: { fixture: FixtureView; when: string; active: boolean; onClick: () => void; testId: string }) {
  const { t } = useTranslation();
  const side = (club: FixtureView['home']) => (
    <span className="flex min-w-0 flex-1 flex-col items-center gap-1">
      <ClubBadge club={club} size={40} />
      <span className="max-w-full truncate text-[14px] font-medium">{club.short}</span>
    </span>
  );
  return (
    <button type="button" onClick={onClick} className={`w-full rounded-xl border bg-surface p-3 text-left active:bg-surface-2 ${active ? 'border-accent' : 'border-line'}`} data-testid={testId}>
      <p className="mb-2 text-center text-[12px] text-muted">
        {matchMeta(t, fixture)} · {when}
      </p>
      <div className="flex items-center gap-2">
        {side(teamName(t, fixture.home))}
        <span className="shrink-0 text-sm text-muted">{t('home.versus')}</span>
        {side(teamName(t, fixture.away))}
      </div>
    </button>
  );
}

/** Son maç kartının sonuca göre çerçevesi. */
const LAST_TONE: Record<number, string> = { 0: 'border-danger/60 bg-danger/10', 1: 'border-line bg-surface', 3: 'border-good/60 bg-good/10' };

/** Dönemin kapanmasına bu kadar gün kala "Dikkat" satırı çıkar (gelen kutusundaki hatırlatmayla aynı gün: `transfer.closingNotice`). */
const WINDOW_WARN = 7;

/** Ana sayfa: sıradaki maç, dikkat isteyen işler, maç hazırlığı (kapalı satır), puan durumu özeti, son maç ve gelen kutusu. */
export function Home() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const shell = useGame((s) => s.shell);
  const home = useQuery('home');
  const press = useQuery('press');
  const guideSeen = usePrefs((p) => p.guideSeen);
  const setPrefs = usePrefs((p) => p.set);
  if (!shell) return null;
  if (!home) return <Loading />;

  const matchDay = shell.pending === 'match';
  const lastResult = home.last ? resultOf(home.last, shell.club.id) : 1;
  const alerts: { key: string; text: string; to: string; tone: string }[] = [];
  if (home.nationalOffer) {
    alerts.push({ key: 'national', text: t('home.nationalOffer', { nation: nationName(t, home.nationalOffer.nation), count: home.nationalOffer.days }), to: '/game/national', tone: 'text-accent' });
  }
  // Milli maç gününde taktik ekranı milli takımındır: kulüp taktiğinin uyarıları maçtan sonra yine görünür.
  const clubTactic = home.national === null;
  for (const problem of clubTactic ? home.problems : []) {
    // Oynayamayanın yerini maçta motor doldurur: bu yalnız hatırlatmadır.
    alerts.push({ key: `p-${problem}`, text: t(`problem.${problem}`), to: '/game/squad?tab=tactic', tone: problem === 'unavailable' ? 'text-warn' : 'text-danger' });
  }
  if (home.leftOut && clubTactic) {
    const { name, ovr, pos, xiName, xiOvr } = home.leftOut;
    alerts.push({ key: 'left-out', text: t('home.leftOut', { name, ovr, pos: t(`pos.${pos}`), xiName, xiOvr }), to: '/game/squad?tab=tactic', tone: 'text-warn' });
  }
  if (shell.decisions > 0) alerts.push({ key: 'offers', text: t('home.decisions', { count: shell.decisions }), to: '/game/transfers?tab=offers', tone: 'text-warn' });
  if (home.expiring > 0) alerts.push({ key: 'expiring', text: t('home.expiring', { count: home.expiring }), to: '/game/expiring', tone: 'text-warn' });
  if (home.windowDays >= 0 && home.windowDays <= WINDOW_WARN) {
    alerts.push({ key: 'window', text: home.windowDays === 0 ? t('home.windowLast') : t('home.windowDays', { count: home.windowDays }), to: '/game/transfers', tone: 'text-warn' });
  }
  if (home.injured > 0) alerts.push({ key: 'injured', text: t('home.injured', { count: home.injured }), to: '/game/squad', tone: 'text-muted' });
  if (home.suspended > 0) alerts.push({ key: 'suspended', text: t('home.suspended', { count: home.suspended }), to: '/game/squad', tone: 'text-muted' });
  if (home.lowCondition > 0 && clubTactic) alerts.push({ key: 'tired', text: t('home.lowCondition', { count: home.lowCondition }), to: '/game/squad?tab=tactic', tone: 'text-muted' });
  if (home.wageBill > home.wageBudget) alerts.push({ key: 'wage', text: t('home.overWageBudget'), to: '/game/club?tab=finance', tone: 'text-warn' });

  return (
    <div className="flex flex-col gap-5 p-3" data-testid="home">
      {!guideSeen && (
        <section className="rounded-xl border border-accent bg-surface p-3" data-testid="guide">
          <h2 className="text-[15px] font-semibold">{t('guide.title')}</h2>
          <ol className="mt-2 flex list-decimal flex-col gap-1.5 pl-5 text-[13px] leading-snug text-muted">
            {[0, 1, 2, 3].map((i) => (
              <li key={i}>{t(`guide.steps.${i}`)}</li>
            ))}
          </ol>
          <Button block className="mt-3 h-11" onClick={() => setPrefs({ guideSeen: true })} data-testid="guide-close">
            {t('guide.close')}
          </Button>
        </section>
      )}
      {home.national && (
        <section>
          <SectionTitle>{t('home.national')}</SectionTitle>
          <NextCard fixture={home.national.fixture} when={t('home.today')} active onClick={() => navigate('/game/match')} testId="national-day" />
        </section>
      )}
      <section>
        <SectionTitle>{t(matchDay ? 'home.matchDay' : 'home.nextMatch')}</SectionTitle>
        {home.next ? (
          <NextCard
            fixture={home.next}
            when={home.nextIn <= 0 ? t('home.today') : home.nextIn === 1 ? t('home.tomorrow') : formatDate(t, home.next.date)}
            active={matchDay}
            onClick={() => navigate(matchDay ? '/game/match' : '/game/competition')}
            testId="next-match"
          />
        ) : (
          <p className="rounded-xl border border-line bg-surface p-3 text-center text-sm text-muted">{t('home.noMatch')}</p>
        )}
      </section>

      {alerts.length > 0 && (
        <section>
          <SectionTitle>{t('home.attention')}</SectionTitle>
          <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface" data-testid="alerts">
            {alerts.map((alert) => (
              <button key={alert.key} type="button" onClick={() => navigate(alert.to)} className="flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left active:bg-surface-2">
                <span className={`min-w-0 flex-1 text-[14px] leading-snug ${alert.tone}`}>{alert.text}</span>
                <ChevronIcon className="size-4 shrink-0 text-muted" />
              </button>
            ))}
          </div>
        </section>
      )}

      {!shell.live && home.national === null && <MatchBrief />}

      {press && press.topics.length > 0 && !shell.live && (
        <button
          type="button"
          onClick={() => navigate('/game/press')}
          className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-line bg-surface px-3 text-left active:bg-surface-2"
          data-testid="press-open"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-medium">{t('press.title')}</span>
            <span className="block truncate text-[12px] text-muted">{t(`press.card.${press.phase}`)}</span>
          </span>
          <ChevronIcon className="size-4 shrink-0 text-muted" />
        </button>
      )}

      <section>
        <SectionTitle trailing={<LinkButton label={t('home.fullTable')} onClick={() => navigate('/game/competition')} testId="to-table" />}>
          {home.conf
            ? t('home.tableTitleConf', { conf: t(`competition.conf.${home.conf.side}`), confPos: home.conf.pos, pos: home.pos })
            : t('home.tableTitle', { comp: home.comp, pos: home.pos })}
        </SectionTitle>
        <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          {home.table.map((row, i) => {
            const own = row.club.id === shell.club.id;
            return (
              <div key={row.club.id} className={`flex min-h-10 items-center gap-2 px-3 ${own ? 'bg-accent/10' : ''}`}>
                <span className="w-6 shrink-0 text-center text-[13px] text-muted tabular-nums">{home.tableFrom + i}</span>
                <ClubBadge club={row.club} size={20} />
                <span className={`line-clamp-2 min-w-0 flex-1 text-[14px] leading-tight ${own ? 'font-semibold' : ''}`}>{row.club.short}</span>
                <FormDots form={row.form} small />
                <span className="w-7 shrink-0 text-center text-[13px] text-muted tabular-nums">{row.p}</span>
                <span className="w-8 shrink-0 text-center text-[14px] font-bold tabular-nums">
                  {row.pts}
                  {row.ded > 0 && (
                    <sup className="text-[9px] font-normal text-danger">
                      <span aria-hidden="true">−{row.ded}</span>
                      <span className="sr-only">{t('competition.deducted', { count: row.ded })}</span>
                    </sup>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {home.last && (
        <section data-testid="last-match">
          <SectionTitle trailing={<ResultMark result={lastResult} />}>{t('home.lastMatch')}</SectionTitle>
          <div className={`overflow-hidden rounded-xl border ${LAST_TONE[lastResult]}`}>
            <FixtureRow fixture={home.last} userClub={shell.club.id} onClick={() => navigate('/game/report')} />
          </div>
        </section>
      )}

      <section>
        <SectionTitle>{t('home.finance')}</SectionTitle>
        <div className="grid grid-cols-3 gap-2 text-center">
          {(
            [
              ['balance', formatMoney(t, home.balance)],
              ['transferBudget', formatMoney(t, home.transferBudget)],
              ['wageRoom', formatMoney(t, home.wageBudget - home.wageBill)],
            ] as const
          ).map(([key, value]) => (
            <div key={key} className="rounded-xl border border-line bg-surface px-1 py-2">
              <p className="truncate text-[14px] font-semibold tabular-nums">{value}</p>
              <p className="text-[11px] leading-tight text-balance text-muted">{t(`home.${key}`)}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <SectionTitle
          trailing={<LinkButton label={shell.unread > 0 ? t('home.unread', { count: shell.unread }) : t('home.allInbox')} onClick={() => navigate('/game/inbox')} testId="to-inbox" />}
        >
          {t('home.inbox')}
        </SectionTitle>
        {home.inbox.length === 0 ? <p className="text-sm text-muted">{t('home.empty')}</p> : <InboxList items={home.inbox} />}
      </section>
    </div>
  );
}
