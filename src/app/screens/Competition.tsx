import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { CompRef, CupRef, CupRoundView, CupTieView, EuroListView, StatLine, TableRowView, TableView } from '../../engine';
import { cupName, cupStage } from '../i18n/cup';
import { currentLocale, formatRating, formatShortDate } from '../i18n/format';
import { Intl } from './Intl';
import { useGame, useQuery } from '../store';
import { ClubBadge } from '../ui/badges';
import { Button } from '../ui/Button';
import { FixtureRow, FormDots } from '../ui/FixtureRow';
import { Sheet } from '../ui/Sheet';
import { Loading } from '../ui/SubHeader';
import { Segment, Tabs } from '../ui/Tabs';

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
  for (const c of comps) groupOf(`n${c.nation}`, c.nationName).comps.push(c);
  for (const c of cups) {
    if (c.nation >= 0) groupOf(`n${c.nation}`, c.nationName).cups.push(c);
  }
  for (const c of cups) {
    if (c.nation < 0) groupOf('cont', t('cup.continental')).cups.push(c);
  }
  const label = cup ? cupName(t, cup) : current ? (groups.length > 1 ? `${current.nationName} · ${current.name}` : current.name) : t('competition.pick');
  const option = (key: string, text: string, active: boolean, mine: boolean, testId: string, pick: () => void) => (
    <button
      key={key}
      type="button"
      data-testid={testId}
      aria-pressed={active}
      className={`flex min-h-11 items-center justify-between rounded-lg px-3 text-left text-[15px] ${active ? 'bg-accent text-bg font-semibold' : 'bg-surface-2'}`}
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

/** Kıta kupası listesi: lig aşamasından itibaren yalnızca listedekiler ve genç oyuncular oynar. */
function EuroList({ list }: { list: EuroListView }) {
  const { t } = useTranslation();
  const cmd = useGame((g) => g.cmd);
  const [open, setOpen] = useState(false);
  return (
    <section className="mt-3" data-testid="euro-list">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex min-h-11 w-full items-center justify-between border-y border-line bg-bg px-3 text-left text-[13px]"
      >
        <span className="font-semibold">{t('cup.list.title', { count: list.count, max: list.max })}</span>
        <span className="text-accent">{t(open ? 'cup.list.hide' : 'cup.list.show')}</span>
      </button>
      <p className="px-3 pt-2 text-[12px] leading-snug text-muted">{t(list.open ? 'cup.list.hintOpen' : 'cup.list.hintClosed', { max: list.max, age: list.youthAge, year: list.youthYear })}</p>
      {open && (
        <ul className="mt-1 divide-y divide-line">
          {list.players.map((p) => (
            <li key={p.id} className="flex min-h-11 items-center gap-2 px-3" data-testid="euro-list-row">
              <span className="w-7 shrink-0 text-center text-[13px] font-semibold tabular-nums">{p.ovr}</span>
              <span className="min-w-0 flex-1 truncate text-[15px]">
                {p.first} {p.last}
                <span className="ml-1 text-[12px] text-muted">{p.age}</span>
              </span>
              {p.youth && !p.listed ? (
                <span className="shrink-0 text-[12px] text-muted">{t('cup.list.youth')}</span>
              ) : (
                <button
                  type="button"
                  disabled={!list.open}
                  aria-pressed={p.listed}
                  onClick={() => void cmd('setEuroList', { playerId: p.id, on: !p.listed })}
                  className={`flex min-h-11 shrink-0 items-center rounded-lg px-2 text-[13px] ${p.listed ? 'text-accent' : 'text-muted'} disabled:opacity-50`}
                  data-testid="euro-list-toggle"
                >
                  {t(p.listed ? 'cup.list.on' : 'cup.list.off')}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function RoundSection({ round, userClub }: { round: CupRoundView; userClub: number }) {
  const { t } = useTranslation();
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
        <p className="px-3 py-3 text-[13px] text-muted">{t('cup.notDrawn')}</p>
      ) : (
        <ul className="divide-y divide-line">
          {round.ties.map((tie) => (
            <TieRow key={tie.fixture} tie={tie} userClub={userClub} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** Kupa görünümü: ön eleme, gruplar ya da lig aşaması (varsa) ve eleme turları. */
function CupScreen({ id, onComp }: { id: number; onComp: (id: number) => void }) {
  const { t } = useTranslation();
  const view = useQuery('cup', { id });
  const table = useQuery('table', {});
  if (!view || !table) return <Loading />;
  return (
    <div data-testid="cup-view">
      <CompPicker comps={table.comps} value={table.comp.id} onChange={onComp} cup={view.cup} />
      {view.winner && (
        <p className="mx-3 mt-3 rounded-xl bg-accent/15 px-3 py-2 text-[15px] font-semibold text-accent" data-testid="cup-winner">
          {t('cup.winner', { club: view.winner.name })}
        </p>
      )}
      {view.list && <EuroList list={view.list} />}
      {view.qual && <RoundSection round={view.qual} userClub={view.userClub} />}
      {view.phase && view.groups.length === 0 && (
        <p className="px-3 pt-3 text-[12px] leading-snug text-muted" data-testid="cup-phase-wait">
          {t('cup.phaseWait', { matches: view.phaseMatches })}
        </p>
      )}
      {view.groups.length > 0 && (
        <p className="px-3 pt-3 text-[12px] leading-snug text-muted">
          {view.phase ? t('cup.phaseHint', { matches: view.phaseMatches, direct: view.advance, playoff: view.playoff }) : t('cup.groupHint', { count: view.advance })}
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
                className={`flex min-h-11 items-center gap-2 border-l-4 py-1 pr-3 pl-2 ${i < view.advance ? 'border-l-accent' : i < view.advance + view.playoff ? 'border-l-accent/40' : 'border-l-transparent'} ${row.club.id === view.userClub ? 'bg-accent/10' : ''}`}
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
                <span className="min-w-0 flex-1 truncate text-[15px]">{row.name}</span>
                <span className="w-14 shrink-0 text-right text-[13px] tabular-nums">{(row.last / 100).toLocaleString(currentLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                <span className="w-14 shrink-0 text-right text-[15px] font-bold tabular-nums">{(row.total / 100).toLocaleString(currentLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </li>
            ))}
          </ul>
          <p className="px-3 pt-2 text-[12px] leading-snug text-muted">{t('cup.rankingHint')}</p>
        </section>
      )}
      <div className="h-4" />
    </div>
  );
}

const RULE_STATUS = ['sourced', 'guess', 'unreached'] as const;
const RULE_STATUS_CLASS = ['text-accent', 'text-warn', 'text-danger'] as const;

/** Ligin o sezonki kuralları: her başlığın oyundaki değeri ve kaynaktan doğrulanıp doğrulanmadığı. */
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
    ['playoff', view.relPlayoff > 0 ? t('competition.rules.relPlayoffValue') : view.playoffVsUpper ? t('competition.rules.playoffVsUpperValue') : clubs(view.playoff)],
    ['foreign', r.foreign > 0 ? t('competition.rules.foreignValue', { count: r.foreign }) : t('competition.rules.foreignNone')],
    ['subs', t('competition.rules.subsValue', { subs: r.subs, bench: r.bench })],
    ['list', t('competition.rules.listValue', { count: r.squadMax })],
    ['bans', `${t('competition.rules.bansValue', { count: r.yellowLimit })} ${t('competition.rules.redValue', { second: r.redBan[0], direct: r.redBan[1] })} ${t(r.carryRed ? 'competition.rules.carryYes' : 'competition.rules.carryNo')}`],
  ];
  return (
    <Sheet open={open} title={t('competition.rules.title', { comp: view.comp.name })} onClose={onClose}>
      <div className="flex flex-col gap-3 pb-2" data-testid="rules-sheet">
        <p className="text-[12px] leading-snug text-muted">{t('competition.rules.hint')}</p>
        <ul className="flex flex-col divide-y divide-line">
          {rows.map(([key, value], i) => {
            const status = Math.min(2, Math.max(0, r.status[i] ?? 1));
            return (
              <li key={key} className="py-2" data-testid="rule-row">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 text-[13px] font-semibold">{t(`competition.rules.head.${key}`)}</span>
                  <span className={`shrink-0 text-[11px] font-semibold ${RULE_STATUS_CLASS[status]}`} data-testid="rule-status">
                    {t(`competition.rules.status.${RULE_STATUS[status]}`)}
                  </span>
                </div>
                <p className="text-[13px] leading-snug text-muted">{value}</p>
              </li>
            );
          })}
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
        <p className="text-[12px] leading-snug text-muted" data-testid="rule-source">
          {r.source ? t('competition.rules.source', { source: r.source, date: r.date }) : t('competition.rules.noSource')}
        </p>
      </div>
    </Sheet>
  );
}

function Table({ comp, onComp }: { comp: number | undefined; onComp: (id: number) => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const view = useQuery('table', comp === undefined ? {} : { comp });
  const [open, setOpen] = useState<{ row: TableRowView; pos: number } | null>(null);
  const [rules, setRules] = useState(false);
  if (!view) return <Loading />;
  return (
    <>
      <CompPicker comps={view.comps} value={view.comp.id} onChange={onComp} />
      <p className="px-3 py-2 text-[12px] text-muted">{t('competition.progress', { played: view.played, rounds: view.rounds })}</p>
      <div className="flex h-8 items-center gap-2 border-y border-line bg-bg px-3 text-[11px] text-muted">
        <span className="w-6 shrink-0 text-center">#</span>
        <span className="min-w-0 flex-1">{t('cols.club')}</span>
        <span className="w-7 shrink-0 text-center">{t('cols.played')}</span>
        <span className="w-9 shrink-0 text-center">{t('cols.goalDiff')}</span>
        <span className="w-8 shrink-0 text-center">{t('cols.points')}</span>
      </div>
      <ul className="divide-y divide-line" data-testid="league-table">
        {view.rows.map((row, i) => {
          const pos = i + 1;
          const zone = pos <= view.promoted ? 'border-l-accent' : pos <= view.promoted + view.playoff ? 'border-l-sky' : pos > view.rows.length - view.relegated ? 'border-l-danger' : pos > view.rows.length - view.relegated - view.relPlayoff ? 'border-l-warn' : 'border-l-transparent';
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
                <span className="w-7 shrink-0 text-center text-[13px] tabular-nums">{row.p}</span>
                <span className="w-9 shrink-0 text-center text-[13px] tabular-nums">{row.gf - row.ga > 0 ? `+${row.gf - row.ga}` : row.gf - row.ga}</span>
                <span className="w-8 shrink-0 text-center text-[15px] font-bold tabular-nums">{row.pts}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="flex flex-wrap gap-x-4 gap-y-1 px-3 py-3 text-[11px] text-muted">
        {view.promoted > 0 && (
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-1 rounded bg-accent" />
            {t('competition.zoneUp')}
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
        <span className="w-full" data-testid="table-tiebreak">{t(`competition.tie.${view.tie}`)}</span>
      </p>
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
  const [mode, setMode] = useState<'club' | 'round'>('club');
  const [round, setRound] = useState<number | null>(null);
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
  const [kind, setKind] = useState<StatKind>('goals');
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
  const [tab, setTab] = useState<Tab>(params.get('tab') === 'intl' ? 'intl' : 'table');
  const [comp, setComp] = useState<number | undefined>(undefined);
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
