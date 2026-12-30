import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { CompRef, CupRef, CupRoundView, CupTieView, CupView, RegListView, StatLine, TableRowView, TableView } from '../../engine';
import { cupName, cupRuleDiff, cupStage } from '../i18n/cup';
import { currentLocale, formatMoney, formatRating, formatShortDate } from '../i18n/format';
import { nationName } from '../i18n/nations';
import { Intl } from './Intl';
import { useGame, useQuery, useStale } from '../store';
import { ClubBadge } from '../ui/badges';
import { Button } from '../ui/Button';
import { FixtureRow, FormDots } from '../ui/FixtureRow';
import { Sheet } from '../ui/Sheet';
import { Loading } from '../ui/SubHeader';
import { Segment, Tabs } from '../ui/Tabs';
import { joinName } from '../ui/ShortName';
import { useReturnState } from '../ui/useReturn';

type Tab = 'table' | 'fixtures' | 'stats' | 'intl';
const STAT_KINDS = ['goals', 'assists', 'ratings', 'cleanSheets', 'cards'] as const;
type StatKind = (typeof STAT_KINDS)[number];

interface PickerGroup {
  key: string;
  name: string;
  comps: CompRef[];
  cups: CupRef[];
}

/** Müsabaka seçici: ülkeye göre gruplanmış ligler ve kupalar (alt sayfada). Kupa seçimi adres çubuğuna yazılır. */
function CompPicker({ comps, value, onChange, cup }: { comps: CompRef[]; value: number; onChange: (id: number) => void; cup?: CupRef }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [, setParams] = useSearchParams();
  const cups = useQuery('cups', {}) ?? [];
  if (comps.length < 2 && cups.length === 0) return null;
  const current = comps.find((c) => c.id === value);
  const groups: PickerGroup[] = [];
  const groupOf = (key: string, name: string) => {
    let group = groups.find((g) => g.key === key);
    if (!group) {
      group = { key, name, comps: [], cups: [] };
      groups.push(group);
    }
    return group;
  };
  for (const c of comps) groupOf(`n${c.nation}`, nationName(t, c.nationName)).comps.push(c);
  for (const c of cups) {
    if (c.nation >= 0) groupOf(`n${c.nation}`, nationName(t, c.nationName)).cups.push(c);
  }
  for (const c of cups) {
    if (c.nation < 0) groupOf('cont', t('cup.continental')).cups.push(c);
  }
  const label = cup ? cupName(t, cup) : current ? (groups.length > 1 ? `${nationName(t, current.nationName)} · ${current.name}` : current.name) : t('competition.pick');
  const option = (key: string, text: string, active: boolean, mine: boolean, testId: string, pick: () => void) => (
    <button
      key={key}
      type="button"
      data-testid={testId}
      aria-pressed={active}
      className={`flex min-h-11 items-center justify-between rounded-lg px-3 text-left text-[15px] ${active ? 'bg-accent text-on-accent font-semibold' : 'bg-surface-2'}`}
      onClick={() => {
        setOpen(false);
        pick();
      }}
    >
      <span className="truncate">{text}</span>
      {mine && !active && <span className="ml-2 size-2 shrink-0 rounded-full bg-accent" aria-hidden />}
    </button>
  );
  return (
    <div className="px-3 pt-3">
      <Button className="w-full !justify-between" onClick={() => setOpen(true)} data-testid="comp-picker" aria-label={t('competition.pick')}>
        <span className="truncate">{label}</span>
        <span aria-hidden>▾</span>
      </Button>
      <Sheet open={open} title={t('competition.pick')} onClose={() => setOpen(false)}>
        <div className="flex flex-col gap-3 pb-2">
          {groups.map((group) => (
            <div key={group.key}>
              <div className="px-1 pb-1 text-[11px] font-semibold tracking-wide text-muted uppercase">{group.name}</div>
              <div className="flex flex-col gap-1">
                {group.comps.map((c) =>
                  option(`l${c.id}`, c.name, !cup && c.id === value, false, 'comp-option', () => {
                    setParams({}, { replace: true });
                    onChange(c.id);
                  }),
                )}
                {group.cups.map((c) =>
                  option(`c${c.id}`, cupName(t, c), cup?.id === c.id, c.mine, 'cup-option', () => setParams({ cup: String(c.id) }, { replace: true })),
                )}
              </div>
            </div>
          ))}
        </div>
      </Sheet>
    </div>
  );
}

function TieRow({ tie, userClub }: { tie: CupTieView; userClub: number }) {
  const { t } = useTranslation();
  const side = (club: CupTieView['home'], right: boolean) => {
    const won = tie.winner === club.id;
    return (
      <span className={`flex min-w-0 flex-1 items-center gap-1.5 ${right ? '' : 'flex-row-reverse'}`}>
        <ClubBadge club={club} size={20} />
        <span className={`truncate text-[14px] ${club.id === userClub ? 'text-accent' : ''} ${won ? 'font-semibold' : tie.played ? 'text-muted' : ''}`}>{club.short}</span>
      </span>
    );
  };
  return (
    <li className="flex min-h-12 items-center gap-2 px-3" data-testid="cup-tie">
      {side(tie.home, false)}
      <span className="flex w-20 shrink-0 flex-col items-center">
        {tie.agg.length === 2 ? (
          <span className="text-[15px] font-bold tabular-nums" data-testid="cup-agg">
            {tie.agg[0]} – {tie.agg[1]}
          </span>
        ) : tie.played ? (
          <span className="text-[15px] font-bold tabular-nums">
            {tie.hg} – {tie.ag}
          </span>
        ) : (
          <span className="text-[12px] text-muted">{t('home.versus')}</span>
        )}
        {tie.second && tie.played && (
          <span className="text-[10px] text-muted tabular-nums">
            {tie.second.played ? t('cup.legScores', { h1: tie.hg, a1: tie.ag, h2: tie.second.hg, a2: tie.second.ag }) : t('cup.leg.first')}
          </span>
        )}
        {tie.extra.length === 2 && <span className="text-[10px] text-muted" data-testid="cup-extra">{t('tie.short.extra')}</span>}
        {tie.pens.length === 2 && <span className="text-[10px] text-muted">{t('cup.pens', { home: tie.pens[0], away: tie.pens[1] })}</span>}
      </span>
      {side(tie.away, true)}
    </li>
  );
}

/**
 * Kayıt listesi (kıta kupası ya da lig listesi; V4.1 / A1.2, D9.1): listedekiler ve listesiz oynayabilen gençler
 * oynar. Yetişmiş oyuncu kotası varsa satırda oyuncunun yetişme düzeyi, başlıkta kotanın durumu görünür; kotayı
 * bozacak ekleme motor tarafından reddedilir ve nedeni gösterilir. `phase`: kıta kupasında lig aşaması var mı (yoksa
 * açıklama lig aşamasından söz etmez).
 */
function RegList({ list, phase = true }: { list: RegListView; phase?: boolean }) {
  const { t } = useTranslation();
  const cmd = useGame((g) => g.cmd);
  const [open, setOpen] = useState(false);
  const league = list.kind === 0;
  const command = league ? 'setLeagueList' : 'setEuroList';
  return (
    <section className="mt-3" data-testid={league ? 'league-list' : 'euro-list'}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex min-h-11 w-full items-center justify-between border-y border-line bg-bg px-3 text-left text-[13px]"
      >
        <span className="font-semibold">{t(league ? 'reg.leagueTitle' : 'cup.list.title', { count: list.count, max: list.max })}</span>
        <span className="text-accent">{t(open ? 'cup.list.hide' : 'cup.list.show')}</span>
      </button>
      <p className="px-3 pt-2 text-[12px] leading-snug text-muted">
        {league
          ? t(list.open ? 'reg.leagueHintOpen' : 'reg.leagueHintClosed', { max: list.max, year: list.youthYear })
          : t(!list.open ? 'cup.list.hintClosed' : phase ? 'cup.list.hintOpen' : 'cup.list.hintRegion', { max: list.max, age: list.youthAge, year: list.youthYear })}
      </p>
      {list.local > 0 && (
        <p className={`px-3 pt-1 text-[12px] leading-snug ${list.count > list.cap ? 'text-danger' : 'text-muted'}`} data-testid="reg-quota">
          {t(list.clubMin > 0 ? 'reg.quota' : 'reg.quotaNoClub', { club: list.clubTrained, assoc: list.assocTrained, local: list.local, clubMin: list.clubMin, cap: list.cap })}
        </p>
      )}
      {open && (
        <ul className="mt-1 divide-y divide-line">
          {list.players.map((p) => (
            <li key={p.id} className="flex min-h-11 items-center gap-2 px-3" data-testid={league ? 'league-list-row' : 'euro-list-row'}>
              <span className="w-7 shrink-0 text-center text-[13px] font-semibold tabular-nums">{p.ovr}</span>
              <span className="min-w-0 flex-1 truncate text-[15px]">
                {joinName(p.first, p.last)}
                <span className="ml-1 text-[12px] text-muted">{p.age}</span>
                {list.local > 0 && p.trained > 0 && (
                  <span className="ml-1 text-[11px] text-sky" data-testid="reg-trained">
                    {t(`reg.trainedShort.${p.trained}`)}
                  </span>
                )}
              </span>
              {p.youth && !p.listed ? (
                <span className="shrink-0 text-[12px] text-muted">{t('cup.list.youth')}</span>
              ) : (
                <button
                  type="button"
                  disabled={!list.open}
                  aria-pressed={p.listed}
                  aria-label={t('reg.toggleAria', { name: joinName(p.first, p.last), state: t(p.listed ? 'cup.list.on' : 'cup.list.off') })}
                  onClick={() => void cmd(command, { playerId: p.id, on: !p.listed })}
                  className={`flex min-h-11 shrink-0 items-center rounded-lg px-2 text-[13px] ${p.listed ? 'text-accent' : 'text-muted'} disabled:opacity-50`}
                  data-testid={league ? 'league-list-toggle' : 'euro-list-toggle'}
                >
                  {t(p.listed ? 'cup.list.on' : 'cup.list.off')}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {list.local > 0 && open && <p className="px-3 py-2 text-[11px] leading-snug text-muted">{t('reg.legend')}</p>}
    </section>
  );
}

function RoundSection({ round, userClub }: { round: CupRoundView; userClub: number }) {
  const { t } = useTranslation();
  // İki yollu ön elemede şampiyonlar yolu ile lig yolunun eşleşmeleri ayrı başlık altında durur.
  const paths = [['champions', round.ties.slice(0, round.path)], ['league', round.ties.slice(round.path)]].filter(([, ties]) => ties!.length > 0) as [string, CupRoundView['ties']][];
  return (
    <section className="mt-3" data-testid="cup-round">
      <div className="flex h-8 items-center justify-between border-y border-line bg-bg px-3 text-[11px] text-muted">
        <span className="font-semibold">
          {cupStage(t, round.left)}
          {round.legs === 2 && <span className="ml-1 font-normal">· {t('cup.twoLegs')}</span>}
        </span>
        <span>{formatShortDate(t, round.date)}</span>
      </div>
      {round.ties.length === 0 ? (
        <p className="px-3 py-3 text-[13px] text-muted">
          {round.enter && <span className="font-semibold text-accent" data-testid="cup-enter">{t('cup.enter')} </span>}
          {t('cup.notDrawn')}
        </p>
      ) : (
        paths.map(([key, ties]) => (
          <Fragment key={key}>
            {round.path > 0 && <p className="px-3 pt-2 text-[11px] text-muted" data-testid="cup-path">{t(`cup.path.${key}`)}</p>}
            <ul className="divide-y divide-line">
              {ties.map((tie) => (
                <TieRow key={tie.fixture} tie={tie} userClub={userClub} />
              ))}
            </ul>
          </Fragment>
        ))
      )}
    </section>
  );
}

/** Kıta kupalarının oyundaki kapsamı: ülkeler, oynanan turlar ve eksik temsil edilen ülkeler. */
function CoverageBlock({ coverage }: { coverage: NonNullable<CupView['rules']['coverage']> }) {
  const { t } = useTranslation();
  return (
    <section className="flex flex-col gap-1 border-t border-line pt-2 text-[12px] leading-snug text-muted" data-testid="cup-coverage">
      <p className="text-[13px] font-semibold text-ink">{t('cup.rules.coverage.title')}</p>
      <p>{t('cup.rules.coverage.nations', { nations: coverage.nations, present: coverage.present })}</p>
      {coverage.absent > 0 && <p>{t('cup.rules.coverage.absent', { n: coverage.absent })}</p>}
      {coverage.cups.map((c) => (
        <div key={c.kind} data-testid="cup-coverage-cup">
          <p>
            {t(c.qualTies > 0 ? 'cup.rules.coverage.cupPlay' : 'cup.rules.coverage.noQual', {
              cup: cupName(t, { kind: c.kind, nationName: '' }), ties: c.qualTies, teams: c.teams, rounds: c.rounds,
            })}
          </p>
          {c.pre.length > 0 && (
            <p data-testid="cup-coverage-pre">
              {t('cup.rules.coverage.pre', { cup: cupName(t, { kind: c.kind, nationName: '' }), count: c.pre.length, ties: c.pre.reduce((a, b) => a + b, 0) })}
            </p>
          )}
          {c.drawn > 0 && (
            <p data-testid="cup-coverage-quick">{t('cup.rules.coverage.quick', { cup: cupName(t, { kind: c.kind, nationName: '' }), quick: c.quick, total: c.drawn })}</p>
          )}
        </div>
      ))}
      <p>{t('cup.rules.coverage.simulatedPre')}</p>
      {coverage.short.length > 0 ? (
        <>
          <p className="font-semibold">{t('cup.rules.coverage.shortTitle')}</p>
          <ul data-testid="cup-coverage-short">
            {coverage.short.map((s) => (
              <li key={s.nation}>{t('cup.rules.coverage.short', { nation: nationName(t, s.name), rank: s.rank, want: s.want, got: s.got })}</li>
            ))}
          </ul>
        </>
      ) : (
        <p>{t('cup.rules.coverage.allFilled')}</p>
      )}
    </section>
  );
}

/** Kupanın o sezonki kuralları: her başlığın oyundaki değeri. */
function CupRulesSheet({ view, open, onClose }: { view: CupView; open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const name = cupName(t, view.cup);
  const money = (amount: number | undefined) => formatMoney(t, amount ?? 0);
  const text = (row: CupView['rules']['rows'][number]): string => {
    const v = row.values;
    switch (row.key) {
      case 'decider':
        return t(`cup.rules.value.decider.${row.variant}${v.legs === 2 ? 2 : 1}`);
      case 'subs':
        return [t('cup.rules.value.subs.plain', { subs: v.subs, bench: v.bench }), (v.extra ?? 0) > 0 ? t('cup.rules.value.subs.extra', { extra: v.extra }) : ''].filter(Boolean).join(' ');
      case 'bans':
        return [
          (v.yellow ?? 0) > 0 ? t('cup.rules.value.bans.yellow', { yellow: v.yellow }) : t('cup.rules.value.bans.noYellow'),
          t('cup.rules.value.bans.red', { second: v.second, direct: v.direct }),
          v.wipeQual === 1 ? t('cup.rules.value.bans.wipeQual') : '',
          (v.wipeTies ?? 0) > 0 ? t('cup.rules.value.bans.wipeTies', { ties: v.wipeTies }) : '',
          t(v.carry === 1 ? 'cup.rules.value.bans.carryYes' : 'cup.rules.value.bans.carryNo'),
        ].filter(Boolean).join(' ');
      case 'prize':
        return t(`cup.rules.value.prize.${row.variant}`, Object.fromEntries(Object.entries(v).map(([key, amount]) => [key, money(amount)])));
      default:
        return t(`cup.rules.value.${row.key}.${row.variant}`, v);
    }
  };
  return (
    <Sheet open={open} title={t('cup.rules.title', { cup: name })} onClose={onClose}>
      <div className="flex flex-col gap-3 pb-2" data-testid="cup-rules-sheet">
        <p className="text-[12px] leading-snug text-muted">{t('cup.rules.hint')}</p>
        <ul className="flex flex-col divide-y divide-line">
          {view.rules.rows.map((row) => (
            <li key={row.key} className="py-2" data-testid="cup-rule-row">
              <p className="text-[13px] font-semibold">{t(`cup.rules.head.${row.key}`)}</p>
              <p className="text-[13px] leading-snug text-muted">{text(row)}</p>
              {cupRuleDiff(t, row) !== null && (
                <p className="pt-0.5 text-[12px] leading-snug text-muted" data-testid="cup-rule-diff" data-rule={row.key}>
                  {cupRuleDiff(t, row)}
                </p>
              )}
            </li>
          ))}
        </ul>
        {view.rules.coverage && <CoverageBlock coverage={view.rules.coverage} />}
      </div>
    </Sheet>
  );
}

/** Kupa görünümü: ön eleme, gruplar ya da lig aşaması (varsa) ve eleme turları. */
function CupScreen({ id, onComp }: { id: number; onComp: (id: number) => void }) {
  const { t } = useTranslation();
  const view = useQuery('cup', { id });
  const table = useQuery('table', {});
  const [rules, setRules] = useState(false);
  if (!view || !table) return <Loading />;
  return (
    <div data-testid="cup-view">
      <CompPicker comps={table.comps} value={table.comp.id} onChange={onComp} cup={view.cup} />
      {view.winner && (
        <p className={`mx-3 mt-3 rounded-xl px-3 py-2 text-[15px] font-semibold ${view.winner.id === view.userClub ? 'bg-accent/15 text-accent' : 'bg-surface-2'}`} data-testid="cup-winner">
          {t('cup.winner', { club: view.winner.name })}
        </p>
      )}
      {view.list && <RegList list={view.list} phase={view.phase} />}
      {view.pre.map((round, j) => (
        <RoundSection key={`pre${j}`} round={round} userClub={view.userClub} />
      ))}
      {view.qual && <RoundSection round={view.qual} userClub={view.userClub} />}
      {view.phase && view.groups.length === 0 && (
        <p className="px-3 pt-3 text-[12px] leading-snug text-muted" data-testid="cup-phase-wait">
          {t('cup.phaseWait', { matches: view.phaseMatches })}
        </p>
      )}
      {view.groups.length > 0 && (
        <p className="px-3 pt-3 text-[12px] leading-snug text-muted">
          {view.phase ? t(view.playoff > 0 ? 'cup.phaseHint' : 'cup.tableHint', { matches: view.phaseMatches, direct: view.advance, playoff: view.playoff }) : t('cup.groupHint', { count: view.advance })}
        </p>
      )}
      {view.groups.map((group, g) => (
        <section key={g} className="mt-3" data-testid="cup-group">
          <div className="flex h-8 items-center gap-2 border-y border-line bg-bg px-3 text-[11px] text-muted">
            <span className="min-w-0 flex-1 font-semibold">{view.phase ? t('cup.stage.league') : t('cup.group', { letter: String.fromCharCode(65 + g) })}</span>
            <span className="w-7 shrink-0 text-center">{t('cols.played')}</span>
            <span className="w-9 shrink-0 text-center">{t('cols.goalDiff')}</span>
            <span className="w-8 shrink-0 text-center">{t('cols.points')}</span>
          </div>
          <ul className="divide-y divide-line">
            {group.rows.map((row, i) => (
              <li
                key={row.club.id}
                className={`flex min-h-11 items-center gap-2 border-l-4 py-1 pr-3 pl-2 ${i < view.advance ? 'border-l-good' : i < view.advance + view.playoff ? 'border-l-good/40' : 'border-l-transparent'} ${row.club.id === view.userClub ? 'bg-accent/10' : ''}`}
              >
                <ClubBadge club={row.club} size={22} />
                <span className={`min-w-0 flex-1 truncate text-[15px] ${row.club.id === view.userClub ? 'font-semibold' : ''}`}>{row.club.short}</span>
                <span className="w-7 shrink-0 text-center text-[13px] tabular-nums">{row.p}</span>
                <span className="w-9 shrink-0 text-center text-[13px] tabular-nums">{row.gf - row.ga > 0 ? `+${row.gf - row.ga}` : row.gf - row.ga}</span>
                <span className="w-8 shrink-0 text-center text-[15px] font-bold tabular-nums">{row.pts}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {view.rounds.map((round, r) => (
        <RoundSection key={r} round={round} userClub={view.userClub} />
      ))}
      {view.ranking.length > 0 && (
        <section className="mt-3" data-testid="nation-ranking">
          <div className="flex h-8 items-center gap-2 border-y border-line bg-bg px-3 text-[11px] text-muted">
            <span className="w-6 shrink-0 text-center">#</span>
            <span className="min-w-0 flex-1 font-semibold">{t('cup.ranking')}</span>
            <span className="w-14 shrink-0 text-right">{t('cup.rankLast')}</span>
            <span className="w-14 shrink-0 text-right">{t('cup.rankTotal')}</span>
          </div>
          <ul className="divide-y divide-line">
            {view.ranking.map((row, i) => (
              <li key={row.nation} className="flex min-h-11 items-center gap-2 px-3" data-testid="nation-rank-row">
                <span className="w-6 shrink-0 text-center text-[13px] text-muted tabular-nums">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate text-[15px]">{nationName(t, row.name)}</span>
                <span className="w-14 shrink-0 text-right text-[13px] tabular-nums">{(row.last / 100).toLocaleString(currentLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                <span className="w-14 shrink-0 text-right text-[15px] font-bold tabular-nums">{(row.total / 100).toLocaleString(currentLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </li>
            ))}
          </ul>
          <p className="px-3 pt-2 text-[12px] leading-snug text-muted">{t('cup.rankingHint')}</p>
        </section>
      )}
      <div className="px-3 pt-3">
        <Button block className="h-11" onClick={() => setRules(true)} data-testid="cup-rules-open">
          {t('cup.rules.open')}
        </Button>
      </div>
      <CupRulesSheet view={view} open={rules} onClose={() => setRules(false)} />
      <div className="h-4" />
    </div>
  );
}

/** Ligin o sezonki kuralları: her başlığın oyundaki değeri. */
function RulesSheet({ view, open, onClose }: { view: TableView; open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const r = view.rules;
  const none = t('competition.rules.none');
  const clubs = (count: number) => (count > 0 ? t('competition.rules.clubs', { count }) : none);
  // Başlık sırası motorla aynıdır: eşitlik, düşme, yükselme, play-off, yabancı, değişiklik, kayıt listesi, kart cezası.
  const rows: [string, string][] = [
    ['tie', t(`competition.tie.${view.tie}`)],
    ['down', clubs(view.relegated)],
    ['up', clubs(view.promoted)],
    ['playoff', view.relPlayoff > 0 ? t('competition.rules.relPlayoffValue') : view.playoffVsUpper ? t('competition.rules.playoffVsUpperValue') : view.conf ? t('competition.rules.titleValue', { count: view.conf.title, total: view.conf.title * 2 }) : clubs(view.playoff)],
    ['foreign', r.foreign > 0 ? t('competition.rules.foreignValue', { count: r.foreign }) : t('competition.rules.foreignNone')],
    ['subs', t('competition.rules.subsValue', { subs: r.subs, bench: r.bench })],
    ['list', r.regList ? t('competition.rules.listRegValue', { count: r.squadMax, max: r.regList.max, local: r.regList.local }) : t('competition.rules.listValue', { count: r.squadMax })],
    ['bans', `${t('competition.rules.bansValue', { count: r.yellowLimit })} ${t('competition.rules.redValue', { second: r.redBan[0], direct: r.redBan[1] })} ${t(r.carryRed ? 'competition.rules.carryYes' : 'competition.rules.carryNo')}`],
  ];
  return (
    <Sheet open={open} title={t('competition.rules.title', { comp: view.comp.name })} onClose={onClose}>
      <div className="flex flex-col gap-3 pb-2" data-testid="rules-sheet">
        <p className="text-[12px] leading-snug text-muted">{t('competition.rules.hint')}</p>
        <ul className="flex flex-col divide-y divide-line">
          {rows.map(([key, value]) => (
            <li key={key} className="py-2" data-testid="rule-row">
              <p className="text-[13px] font-semibold">{t(`competition.rules.head.${key}`)}</p>
              <p className="text-[13px] leading-snug text-muted">{value}</p>
            </li>
          ))}
        </ul>
        {(r.notes.length > 0 || (r.realClubs > 0 && r.realClubs !== view.rows.length)) && (
          <div data-testid="rule-notes">
            <p className="mb-1 text-[13px] font-semibold">{t('competition.rules.notesTitle')}</p>
            <ul className="flex list-disc flex-col gap-1 pl-5 text-[12px] leading-snug text-muted">
              {r.realClubs > 0 && r.realClubs !== view.rows.length && !r.notes.includes('clubs20') && (
                <li>{t('competition.rules.realClubs', { real: r.realClubs, game: view.rows.length })}</li>
              )}
              {r.notes.map((note) => (
                <li key={note}>{t(`competition.rules.note.${note}`, { real: r.realClubs, game: view.rows.length })}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Sheet>
  );
}

function Table({ comp, onComp }: { comp: number | undefined; onComp: (id: number) => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const args = comp === undefined ? {} : { comp };
  const view = useQuery('table', args);
  const stale = useStale('table', args);
  const [open, setOpen] = useState<{ row: TableRowView; pos: number } | null>(null);
  const [rules, setRules] = useState(false);
  /** İki konferanslı ligde açık tablo (0, 1 konferans, 2 genel); seçilmediyse kulübün konferansı. */
  const [group, setGroup] = useState<number | null>(null);
  if (!view) return <Loading />;
  // İki konferanslı lig: önce kulübün (yoksa ilk) konferansı, istenirse öbürü ya da genel tablo.
  const own = view.conf?.clubs.findIndex((list) => list.includes(view.userClub)) ?? -1;
  const side = group ?? Math.max(0, own);
  const conf = view.conf && side < 2 ? { clubs: view.conf.clubs[side]!, title: view.conf.title } : null;
  const shown = conf ? conf.clubs.map((id) => view.rows.find((r) => r.club.id === id)!) : view.rows;
  return (
    <>
      <CompPicker comps={view.comps} value={view.comp.id} onChange={onComp} />
      {view.conf && (
        <div className="px-3 pt-2">
          <Segment
            label={t('competition.conf.label')}
            value={String(side)}
            onChange={(v) => setGroup(Number(v))}
            options={['0', '1', '2'].map((value) => ({ value, label: t(`competition.conf.${value}`) }))}
            testId="table-conf"
          />
        </div>
      )}
      <p className="px-3 py-2 text-[12px] text-muted">{t('competition.progress', { played: view.played, rounds: view.rounds })}</p>
      <div className="flex h-8 items-center gap-2 border-y border-line bg-bg px-3 text-[11px] text-muted">
        <span className="w-6 shrink-0 text-center">#</span>
        <span className="min-w-0 flex-1">{t('cols.club')}</span>
        <span className="w-7 shrink-0 text-center">{t('cols.played')}</span>
        <span className="w-9 shrink-0 text-center">{t('cols.goalDiff')}</span>
        <span className="w-8 shrink-0 text-center">{t('cols.points')}</span>
      </div>
      <ul className="divide-y divide-line" data-testid="league-table" aria-busy={stale}>
        {shown.map((row, i) => {
          const pos = i + 1;
          const zone = conf ? (pos <= conf.title ? 'border-l-sky' : 'border-l-transparent') : pos <= view.promoted ? 'border-l-good' : pos <= view.promoted + view.playoff ? 'border-l-sky' : pos > view.rows.length - view.relegated ? 'border-l-danger' : pos > view.rows.length - view.relegated - view.relPlayoff ? 'border-l-warn' : 'border-l-transparent';
          const own = row.club.id === view.userClub;
          return (
            <li key={row.club.id}>
              <button
                type="button"
                onClick={() => setOpen({ row, pos })}
                className={`flex min-h-11 w-full items-center gap-2 border-l-4 py-1 pr-3 pl-2 text-left active:bg-surface-2 ${zone} ${own ? 'bg-accent/10' : ''}`}
                data-testid={own ? 'table-row-own' : 'table-row'}
              >
                <span className="w-6 shrink-0 text-center text-[13px] text-muted tabular-nums">{pos}</span>
                <ClubBadge club={row.club} size={22} />
                <span className={`min-w-0 flex-1 truncate text-[15px] ${own ? 'font-semibold' : ''}`}>{row.club.short}</span>
                <span className="w-7 shrink-0 text-center text-[13px] tabular-nums">
                  {row.p}
                  {row.inHand > 0 && (
                    <sup className="text-[9px] text-warn" data-testid="table-inhand">
                      <span aria-hidden="true">*</span>
                      <span className="sr-only">{t('competition.inHand', { count: row.inHand })}</span>
                    </sup>
                  )}
                </span>
                <span className="w-9 shrink-0 text-center text-[13px] tabular-nums">{row.gf - row.ga > 0 ? `+${row.gf - row.ga}` : row.gf - row.ga}</span>
                <span className="w-8 shrink-0 text-center text-[15px] font-bold tabular-nums">
                  {row.pts}
                  {row.ded > 0 && (
                    <sup className="text-[9px] font-normal text-danger" data-testid="table-deducted">
                      <span aria-hidden="true">−{row.ded}</span>
                      <span className="sr-only">{t('competition.deducted', { count: row.ded })}</span>
                    </sup>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="flex flex-wrap gap-x-4 gap-y-1 px-3 py-3 text-[11px] text-muted">
        {view.promoted > 0 && (
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-1 rounded bg-good" />
            {t('competition.zoneUp')}
          </span>
        )}
        {conf && (
          <span className="flex items-center gap-1.5" data-testid="zone-title">
            <span className="h-3 w-1 rounded bg-sky" />
            {t('competition.zoneTitle')}
          </span>
        )}
        {view.playoff > 0 && (
          <span className="flex items-center gap-1.5" data-testid="zone-playoff">
            <span className="h-3 w-1 rounded bg-sky" />
            {t('competition.zonePlayoff')}
          </span>
        )}
        {view.relPlayoff > 0 && (
          <span className="flex items-center gap-1.5" data-testid="zone-rel-playoff">
            <span className="h-3 w-1 rounded bg-warn" />
            {t('competition.zoneRelPlayoff')}
          </span>
        )}
        {view.relegated > 0 && (
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-1 rounded bg-danger" />
            {t('competition.zoneDown')}
          </span>
        )}
        {view.rows.some((r) => r.inHand > 0) && <span className="w-full" data-testid="table-inhand-note">{t('competition.inHandNote')}</span>}
        <span className="w-full" data-testid="table-tiebreak">{t(`competition.tie.${view.tie}`)}</span>
      </p>
      {view.list && <RegList list={view.list} />}
      <div className="px-3 pb-3">
        <Button block className="h-11" onClick={() => setRules(true)} data-testid="rules-open">
          {t('competition.rules.open')}
        </Button>
      </div>
      <RulesSheet view={view} open={rules} onClose={() => setRules(false)} />
      <Sheet open={open !== null} title={open ? t('competition.rowTitle', { pos: open.pos, club: open.row.club.name }) : ''} onClose={() => setOpen(null)}>
        {open && (
          <div className="flex flex-col gap-3 pb-2">
            <div className="grid grid-cols-4 gap-2 text-center">
              {(
                [
                  ['played', open.row.p],
                  ['won', open.row.w],
                  ['drawn', open.row.d],
                  ['lost', open.row.l],
                  ['goalsFor', open.row.gf],
                  ['goalsAgainst', open.row.ga],
                  ['goalDiffLong', open.row.gf - open.row.ga],
                  ['pointsLong', open.row.pts],
                ] as const
              ).map(([key, value]) => (
                <div key={key} className="rounded-xl border border-line bg-surface-2 px-1 py-2">
                  <p className="text-base font-semibold tabular-nums">{value}</p>
                  <p className="truncate text-[11px] text-muted">{t(`cols.${key}`)}</p>
                </div>
              ))}
            </div>
            {open.row.ded > 0 && <p className="text-[13px] text-danger">{t('competition.deducted', { count: open.row.ded })}</p>}
            {open.row.inHand > 0 && <p className="text-[13px] text-warn">{t('competition.inHand', { count: open.row.inHand })}</p>}
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted">{t('competition.form')}</span>
              <FormDots form={open.row.form} />
            </div>
            <Button variant="primary" block className="h-12" onClick={() => navigate(`/game/club/${open.row.club.id}`)} data-testid="go-club">
              {t('competition.goClub')}
            </Button>
          </div>
        )}
      </Sheet>
    </>
  );
}

function Fixtures({ comp, onComp }: { comp: number | undefined; onComp: (id: number) => void }) {
  const { t } = useTranslation();
  const [mode, setMode] = useReturnState<'club' | 'round'>('fixtures/mode', 'club');
  const [round, setRound] = useReturnState<number | null>('fixtures/round', null);
  const mine = useQuery('fixtures', {}, mode === 'club');
  const table = useQuery('table', comp === undefined ? {} : { comp }, mode === 'round');
  const compId = table?.comp.id;
  const currentRound = round ?? Math.min(table?.rounds ?? 1, (table?.played ?? 0) + 1);
  const week = useQuery('fixtures', { comp: compId ?? 0, round: currentRound }, mode === 'round' && compId !== undefined);
  const view = mode === 'club' ? mine : week;

  return (
    <>
      <div className="px-3 pt-3">
        <Segment
          label={t('competition.fixtureMode')}
          value={mode}
          onChange={setMode}
          options={[
            { value: 'club', label: t('competition.myFixtures') },
            { value: 'round', label: t('competition.byRound') },
          ]}
          testId="fixture-mode"
        />
      </div>
      {mode === 'round' && table && (
        <>
          <CompPicker
            comps={table.comps}
            value={table.comp.id}
            onChange={(id) => {
              setRound(null);
              onComp(id);
            }}
          />
          <div className="flex items-center gap-2 px-3 pt-3">
            <Button className="w-12 px-0" disabled={currentRound <= 1} onClick={() => setRound(currentRound - 1)} aria-label={t('competition.prevRound')}>
              ‹
            </Button>
            <p className="min-w-0 flex-1 text-center text-[15px] font-semibold" data-testid="round-label">
              {t('competition.round', { round: currentRound })}
            </p>
            <Button className="w-12 px-0" disabled={currentRound >= table.rounds} onClick={() => setRound(currentRound + 1)} aria-label={t('competition.nextRound')}>
              ›
            </Button>
          </div>
        </>
      )}
      {!view ? (
        <Loading />
      ) : (
        <ul className="mt-2 divide-y divide-line border-t border-line" data-testid="fixture-list">
          {view.list.map((fixture) => (
            <li key={fixture.id}>
              <FixtureRow fixture={fixture} userClub={view.userClub} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Stats({ comp, onComp }: { comp: number | undefined; onComp: (id: number) => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const view = useQuery('stats', comp === undefined ? {} : { comp });
  const [kind, setKind] = useReturnState<StatKind>('stats/kind', 'goals');
  if (!view) return <Loading />;
  const lines: StatLine[] = view[kind];
  return (
    <>
      <CompPicker comps={view.comps} value={view.comp.id} onChange={onComp} />
      <div className="px-3 pt-3">
        <Segment label={t('competition.statKind')} value={kind} onChange={setKind} options={STAT_KINDS.map((value) => ({ value, label: t(`competition.stats.${value}`) }))} testId="stat-kind" />
      </div>
      {lines.length === 0 ? (
        <p className="px-4 py-8 text-center text-muted">{t('competition.noStats')}</p>
      ) : (
        <ul className="mt-2 divide-y divide-line border-t border-line" data-testid="stat-list">
          {lines.map((line, i) => (
            <li key={line.player}>
              <button type="button" className="flex min-h-12 w-full items-center gap-2 px-3 text-left active:bg-surface-2" onClick={() => navigate(`/game/player/${line.player}`)}>
                <span className="w-6 shrink-0 text-center text-[13px] text-muted tabular-nums">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px]">{line.name}</span>
                  <span className="block truncate text-[12px] text-muted">
                    {line.clubs.length > 0 ? line.clubs.map((c) => c.short).join(' / ') : '–'} · {t('competition.apps', { count: line.apps })}
                  </span>
                </span>
                <span className="shrink-0 text-base font-bold tabular-nums">{kind === 'ratings' ? formatRating(line.value) : line.value}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** Müsabaka sekmesi: puan durumu, fikstür ve istatistikler. */
export function Competition() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const [tab, setTab] = useReturnState<Tab>('comp/tab', params.get('tab') === 'intl' ? 'intl' : 'table');
  const [comp, setComp] = useReturnState<number | undefined>('comp/id', undefined);
  const cup = params.get('cup');
  if (cup !== null && /^\d+$/.test(cup)) {
    return (
      <div className="flex min-h-full flex-col">
        <CupScreen id={Number(cup)} onComp={setComp} />
      </div>
    );
  }
  return (
    <div className="flex min-h-full flex-col">
      <Tabs
        label={t('tabs.competition')}
        value={tab}
        onChange={setTab}
        options={[
          { value: 'table', label: t('competition.tab.table') },
          { value: 'fixtures', label: t('competition.tab.fixtures') },
          { value: 'stats', label: t('competition.tab.stats') },
          { value: 'intl', label: t('competition.tab.intl') },
        ]}
      />
      {tab === 'table' && <Table comp={comp} onComp={setComp} />}
      {tab === 'fixtures' && <Fixtures comp={comp} onComp={setComp} />}
      {tab === 'stats' && <Stats comp={comp} onComp={setComp} />}
      {tab === 'intl' && <Intl />}
    </div>
  );
}
