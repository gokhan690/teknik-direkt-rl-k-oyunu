import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { matchMeta } from '../i18n/cup';
import { Navigate, useNavigate } from 'react-router-dom';
import type { ClubRef, MatchPlayerView } from '../../engine';
import { describeEvent } from '../i18n/commentary';
import { formatRating } from '../i18n/format';
import { gameStore, useGame, useQuery } from '../store';
import { usePrimaryAction } from '../store/ui';
import { Chip, pctClass, PosTag } from '../ui/badges';
import { Button } from '../ui/Button';
import { Diagnosis } from '../ui/Diagnosis';
import { LivePlan, PrePlan } from '../ui/LivePlan';
import { MatchCanvas } from '../ui/MatchCanvas';
import { KeeperCompare, Scoreboard, StatCompare } from '../ui/MatchParts';
import { POS_ROW } from '../ui/Pitch';
import { frameKind, sceneFrames, type Frame } from '../ui/pitchLayout';
import { Sheet } from '../ui/Sheet';
import { Loading, SectionTitle } from '../ui/SubHeader';
import { Segment, Tabs } from '../ui/Tabs';
import { TeamTalk } from '../ui/TeamTalk';

/** Hız kademesi → her adımda oynanan maç saniyesi (adımlar 450 ms arayla atılır). */
const SPEEDS = [
  { value: 1, seconds: 20 },
  { value: 2, seconds: 50 },
  { value: 4, seconds: 140 },
] as const;
const TICK_MS = 450;
const SHOWN_EVENTS = 60;

type Tab = 'feed' | 'stats' | 'diag' | 'lineup';

function rgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.replace('#', ''), 16);
  return Number.isNaN(n) ? [128, 128, 128] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Sahadaki nokta renkleri: iki takımın ana rengi birbirine yakınsa deplasman ikinci rengini giyer. */
function kitColors(clubs: readonly [ClubRef, ClubRef]): [string, string] {
  const [a, b] = [rgb(clubs[0].colors[0]), rgb(clubs[1].colors[0])];
  const far = Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) > 150;
  return [clubs[0].colors[0], far ? clubs[1].colors[0] : clubs[1].colors[1]];
}

function PreMatch() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const home = useQuery('home');
  const tactic = useQuery('tactic');
  const catalog = useQuery('catalog');
  const cmd = useGame((s) => s.cmd);
  const busy = useGame((s) => s.busy);
  const blocked = tactic ? tactic.problems.some((p) => p !== 'unavailable' && p !== 'bench') : true;

  usePrimaryAction({
    label: t('match.start'),
    testId: 'match-start',
    disabled: blocked,
    onClick: () => void cmd('matchStart', {}),
  });

  if (!home || !tactic || !home.next) return <Loading />;
  return (
    <div data-testid="pre-match">
      <Scoreboard clubs={[home.next.home, home.next.away]} score={null} status={matchMeta(t, home.next)} />
      <div className="flex flex-col gap-3 p-3">
        {tactic.problems.length > 0 && (
          <div className="rounded-xl border border-danger/50 bg-danger/10 px-3 py-2 text-sm text-danger" role="alert">
            {tactic.problems.map((problem) => (
              <p key={problem}>{t(`problem.${problem}`)}</p>
            ))}
          </div>
        )}
        <p className="text-sm text-muted">{t('match.preHint')}</p>
        {catalog && <PrePlan view={tactic} catalog={catalog} />}
        <TeamTalk />
        <Button block className="h-12" onClick={() => navigate('/game/squad?tab=tactic')} data-testid="pre-tactic">
          {t('match.toTactic')}
        </Button>
        {tactic.problems.length > 0 && (
          <Button block className="h-12" disabled={busy} onClick={() => void cmd('autoPick', {})} data-testid="pre-autopick">
            {t('tactic.autoPick')}
          </Button>
        )}
        <Button
          block
          className="h-12"
          disabled={busy}
          data-testid="quick-result"
          onClick={() =>
            void (async () => {
              if (blocked && (await cmd('autoPick', {})) === undefined) return;
              if ((await cmd('matchFinish', {})) !== undefined) navigate('/game/report', { replace: true });
            })()
          }
        >
          {t('match.quickResult')}
        </Button>
      </div>
    </div>
  );
}

function LiveMatch() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const match = useQuery('match', {});
  const catalog = useQuery('catalog');
  const cmd = useGame((s) => s.cmd);
  const busy = useGame((s) => s.busy);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<number>(1);
  const [tab, setTab] = useState<Tab>('feed');
  const [subOut, setSubOut] = useState<MatchPlayerView | null>(null);
  const stepping = useRef(false);

  const period = match?.period ?? 0;
  const running = playing && (period === 0 || period === 1 || period === 3 || period === 6 || period === 8);
  // Aralar: devre arası (2), uzatma öncesi (5), uzatma arası (7). Sonraki devreyi kullanıcı başlatır.
  const resumeKey = period === 2 ? 'match.secondHalf' : period === 5 ? 'match.extraStart' : period === 7 ? 'match.extraSecond' : null;

  // Maç saati: aralıklarla motoru bir adım ilerletir. Aralarda ve maç sonunda kendiliğinden durur.
  useEffect(() => {
    if (!running) return;
    const seconds = SPEEDS.find((s) => s.value === speed)?.seconds ?? 20;
    const timer = setInterval(() => {
      if (stepping.current) return;
      stepping.current = true;
      void gameStore
        .getState()
        .cmd('matchStep', { seconds }, { quiet: true })
        .then((result) => {
          stepping.current = false;
          if (result === undefined) setPlaying(false);
        });
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [running, speed]);

  const finish = async () => {
    setPlaying(false);
    if ((await cmd('matchFinish', {})) !== undefined) navigate('/game/report', { replace: true });
  };

  usePrimaryAction(
    period === 4
      ? { label: t('match.finish'), testId: 'match-finish', onClick: () => void finish() }
      : resumeKey !== null
        ? {
            label: t(resumeKey),
            testId: period === 2 ? 'match-second-half' : 'match-extra',
            onClick: () => void cmd('matchStep', { seconds: 1 }, { quiet: true }).then(() => setPlaying(true)),
          }
        : { label: t(playing ? 'match.pause' : 'match.resume'), testId: 'match-toggle', onClick: () => setPlaying(!playing) },
  );

  const names = useMemo(() => new Map((match?.players ?? []).map((p) => [p.id, p.name])), [match]);
  const pitch = useMemo(() => {
    if (!match || !catalog) return null;
    const dots = match.players
      .filter((p) => p.slot >= 0)
      .map((p) => ({ id: p.id, side: p.side, row: POS_ROW[p.pos] ?? 3, lateral: p.x, spot: p.spot }));
    const events: (Frame & { index: number })[] = [];
    match.events.forEach((event, index) => {
      const kind = frameKind(catalog.events[event.t] ?? '');
      // Kendi kalesine gol: top, olayın tarafının kendi kalesine gider.
      const own = catalog.events[event.t] === 'ownGoal';
      if (kind === null) return;
      const side = own ? 1 - event.s : event.s;
      // Giriş, kademe, ofsayt ve kaleci çıkışı motorun kaydettiği konumlarla oynatılır (teşhisteki tekrarla aynı kayıt).
      const frames = sceneFrames({ name: catalog.events[event.t] ?? '', kind, side, zone: event.z, p: event.p, q: event.q, f: event.f, e: event.e, d: event.d, rp: event.rp, dp: event.dp, l: event.l });
      for (const frame of frames) events.push({ index, ...frame });
    });
    const now: Frame = { zone: match.ball.zone, side: match.ball.side, carrier: -1, kind: '' };
    return { dots, events, now, colors: kitColors(match.clubs) };
  }, [match, catalog]);
  if (!match || !catalog || !pitch) return <Loading />;

  // Toplam skor (rövanşta ilk maçla birlikte): turu belirleyen maçta eşitse uzatma ve penaltılar gelir.
  // Toplam skoru motor verir (`match.agg`); ekranda maçın skoruyla ayrı satırda durur.
  const first = match.cup && match.cup.leg === 2 && match.cup.first.length === 2 && match.agg.length === 2 ? match.cup.first : null;
  const agg = match.agg;
  const status =
    period === 4
      ? match.toPens
        ? t('match.toPens')
        : t(match.reg.length === 2 ? 'match.afterExtra' : 'match.fullTime')
      : period === 2
        ? t('match.halfTime')
        : period === 5
          ? t('match.normalEnd')
          : period === 7
            ? t('match.extraBreak')
            : period === 0
          ? t('match.aboutToStart')
          : match.added > 0
            ? `${match.minute}+${match.added}'`
            : `${match.minute}'`;

  const shownFrom = Math.max(0, match.events.length - SHOWN_EVENTS);
  const feed = match.events.slice(shownFrom).map((event, i) => describeEvent(t, catalog, event, shownFrom + i, names, match.clubs)).reverse();
  const mine = match.players.filter((p) => p.side === match.userSide);
  const onPitch = mine.filter((p) => p.slot >= 0).sort((a, b) => a.slot - b.slot);
  // Yedekler: çıkan oyuncunun mevkisine, sonra hattına uyanlar öne gelir.
  const fit = (p: MatchPlayerView) =>
    subOut === null ? 0 : p.pos === subOut.pos ? 0 : catalog.posLine[p.pos] === catalog.posLine[subOut.pos] ? 1 : 2;
  const bench = mine.filter((p) => p.slot === -1).sort((a, b) => fit(a) - fit(b));
  const canSub = match.subsLeft > 0 && period !== 4;

  return (
    <div data-testid="live-match">
      <Scoreboard clubs={match.clubs} score={match.score} status={status} />
      {(first || match.reg.length === 2 || (match.decider && period !== 4)) && (
        <div className="border-b border-line bg-surface px-3 py-1.5 text-center text-[12px] leading-snug text-muted tabular-nums" data-testid="tie-live">
          {first && <p>{t('tie.live.first', { home: first[0], away: first[1], aggHome: agg[0], aggAway: agg[1] })}</p>}
          {first && period !== 4 && (
            <p className={match.through < 0 ? '' : match.lead > 0 ? 'font-semibold text-accent' : 'font-semibold text-warn'} data-testid="tie-through">
              {match.through < 0 ? t('tie.live.level') : t('tie.live.through', { club: match.clubs[match.through]!.name })}
            </p>
          )}
          {match.reg.length === 2 && <p>{t('tie.live.normal', { home: match.reg[0], away: match.reg[1] })}</p>}
          {match.decider && period !== 4 && match.reg.length === 0 && <p>{t('tie.live.decider')}</p>}
        </div>
      )}
      <div className="flex items-center gap-2 px-3 pt-3">
        <div className="min-w-0 flex-1">
          <Segment
            label={t('match.speed')}
            value={speed}
            onChange={setSpeed}
            testId="match-speed"
            options={SPEEDS.map((s) => ({ value: s.value, label: t('match.speedValue', { value: s.value }) }))}
          />
        </div>
        <Button className="shrink-0 px-3" disabled={busy || period === 4} onClick={() => void finish()} data-testid="quick-result">
          {t('match.quickResult')}
        </Button>
      </div>
      {period === 2 && (
        <div className="px-3 pt-3">
          <TeamTalk />
        </div>
      )}
      {period === 2 && tab !== 'lineup' && (
        <div className="px-3 pt-3">
          <LivePlan match={match} catalog={catalog} compact />
        </div>
      )}
      <div className="mt-3">
        <Tabs
          label={t('match.sections')}
          value={tab}
          onChange={setTab}
          options={[
            { value: 'feed', label: t('match.tab.feed') },
            { value: 'stats', label: t('match.tab.stats') },
            { value: 'diag', label: t('match.tab.diag'), badge: match.diagnosis.alert ? match.diagnosis.alert.count : 0 },
            { value: 'lineup', label: t('match.tab.lineup') },
          ]}
        />
      </div>

      {tab === 'feed' && (
        <div className="px-2 pt-2">
          <MatchCanvas
            dots={pitch.dots}
            events={pitch.events}
            count={match.eventCount}
            now={pitch.now}
            stepMs={TICK_MS}
            colors={pitch.colors}
            label={t('match.pitchLabel', { home: match.clubs[0].short, away: match.clubs[1].short })}
          />
        </div>
      )}
      {tab === 'feed' && (
        <ol className="divide-y divide-line" data-testid="commentary" aria-live="polite">
          {feed.map((line, i) => (
            <li key={feed.length - i} className={`flex gap-2 px-3 py-2 ${line.tone === 'goal' ? 'bg-accent/10' : ''}`}>
              <span className="w-11 shrink-0 text-[13px] text-muted tabular-nums">{line.minute}</span>
              <span
                className={`min-w-0 flex-1 text-[14px] leading-snug ${line.tone === 'goal' ? 'font-semibold text-accent' : line.tone === 'card' ? 'text-warn' : line.tone === 'info' ? 'text-muted' : ''}`}
              >
                {line.text}
              </span>
            </li>
          ))}
          {feed.length === 0 && <li className="px-3 py-6 text-center text-muted">{t('match.aboutToStart')}</li>}
        </ol>
      )}

      {tab === 'stats' && (
        <>
          <StatCompare stats={match.stats} />
          {match.keeper && <KeeperCompare keeper={match.keeper} />}
        </>
      )}

      {tab === 'diag' && (
        <>
          {match.rival && (
            <div className="px-3 pt-3 text-[13px] leading-snug" data-testid="rival-coach">
              <p className="font-semibold">{t('match.rival', { name: match.rival.name })}</p>
              <p className="text-muted">
                {[t(`coach.risk.${match.rival.coach[0]}`), t(`coach.patience.${match.rival.coach[1]}`), t(`coach.adapt.${match.rival.coach[2]}`)].join(' · ')}
              </p>
            </div>
          )}
          <Diagnosis diag={match.diagnosis} names={names} catalog={catalog} title={period === 2 ? t('diag.halfTime') : undefined} />
        </>
      )}

      {tab === 'lineup' && (
        <div className="flex flex-col gap-4 p-3">
          <LivePlan match={match} catalog={catalog} />
          <div>
            <p className="mb-1 text-[13px] text-muted">{t('tactic.mentality.label')}</p>
            <Segment
              label={t('tactic.mentality.label')}
              value={match.tactic.mentality}
              testId="match-mentality"
              onChange={(value) => void cmd('matchTactic', { tactic: { ...match.tactic, mentality: value } }, { quiet: true })}
              options={[1, 2, 3, 4, 5].map((value) => ({ value, label: t(`tactic.mentality.${value}`) }))}
            />
          </div>
          <div>
            <p className="mb-1 text-[13px] text-muted">{t('tactic.flank.label')}</p>
            <Segment
              label={t('tactic.flank.label')}
              value={match.tactic.flank}
              testId="match-flank"
              onChange={(value) => void cmd('matchTactic', { tactic: { ...match.tactic, flank: value } }, { quiet: true })}
              options={[0, 1, 2].map((value) => ({ value, label: t(`tactic.flank.${value}`) }))}
            />
          </div>
          <div>
            <p className="mb-1 text-[13px] text-muted">{t('tactic.guard.label')}</p>
            <Segment
              label={t('tactic.guard.label')}
              value={match.tactic.guard}
              testId="match-guard"
              onChange={(value) => void cmd('matchTactic', { tactic: { ...match.tactic, guard: value } }, { quiet: true })}
              options={[0, 1, 2].map((value) => ({ value, label: t(`tactic.guard.${value}`) }))}
            />
          </div>
          <section>
            <SectionTitle trailing={<span className="text-[12px] text-muted">{t('match.subsLeft', { count: match.subsLeft })}</span>}>{t('match.onPitch')}</SectionTitle>
            <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
              {onPitch.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    disabled={period === 4}
                    onClick={() => setSubOut(p)}
                    className="flex min-h-12 w-full items-center gap-2 px-3 text-left active:bg-surface-2"
                    data-testid="pitch-player"
                  >
                    <PosTag pos={catalog.positions[p.pos]!} line={catalog.posLine[p.pos]!} />
                    <span className="min-w-0 flex-1 truncate text-[15px]">{p.name}</span>
                    {p.goals > 0 && <Chip tone="accent">{t('match.goals', { count: p.goals })}</Chip>}
                    {p.yellow > 0 && <Chip tone="warn">{t('match.yellow')}</Chip>}
                    {p.injured && <Chip tone="danger">{t('match.injured')}</Chip>}
                    <span className={`w-8 shrink-0 text-center text-[13px] tabular-nums ${pctClass(p.cond)}`}>{p.cond}</span>
                    <span className="w-8 shrink-0 text-center text-[13px] font-semibold tabular-nums">{formatRating(p.rating)}</span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[12px] text-muted">{t('match.subHint')}</p>
          </section>
        </div>
      )}

      <Sheet open={subOut !== null} title={subOut ? t('match.subFor', { name: subOut.name }) : ''} onClose={() => setSubOut(null)}>
        {subOut && subOut.slot > 0 && match.tactic.slots[subOut.slot] && (
          <div className="mb-3">
            <p className="mb-1 text-[13px] text-muted">{t('tactic.dutyLabel')}</p>
            <Segment
              label={t('tactic.dutyLabel')}
              value={match.tactic.slots[subOut.slot]!.duty}
              testId="match-duty"
              onChange={(value) => {
                const slots = match.tactic.slots.map((s, i) => (i === subOut.slot ? { ...s, duty: value } : s));
                void cmd('matchTactic', { tactic: { ...match.tactic, slots } }, { quiet: true });
              }}
              options={([0, 1, 2] as const).map((value) => ({ value, label: t(`tactic.duty.${value}`) }))}
            />
          </div>
        )}
        <ul className="mb-2 divide-y divide-line overflow-hidden rounded-xl border border-line">
          {(canSub ? bench : []).map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className="flex min-h-12 w-full items-center gap-2 px-3 text-left active:bg-surface-2"
                data-testid="sub-candidate"
                onClick={() => {
                  if (subOut) void cmd('matchSub', { outSlot: subOut.slot, inPlayerId: p.id }, { quiet: true });
                  setSubOut(null);
                }}
              >
                <PosTag pos={catalog.positions[p.pos]!} line={catalog.posLine[p.pos]!} />
                <span className="min-w-0 flex-1 truncate text-[15px]">{p.name}</span>
                <span className={`text-[13px] tabular-nums ${pctClass(p.cond)}`}>{p.cond}</span>
              </button>
            </li>
          ))}
          {(!canSub || bench.length === 0) && <li className="px-3 py-4 text-center text-muted">{t('match.noBench')}</li>}
        </ul>
      </Sheet>
    </div>
  );
}

/** Maç ekranı: maç günü önizlemesi, canlı anlatım (hız ayarlı) ve hızlı sonuç. */
export function Match() {
  const shell = useGame((s) => s.shell);
  if (!shell) return null;
  if (shell.pending !== 'match') return <Navigate to="/game/report" replace />;
  return shell.live ? <LiveMatch /> : <PreMatch />;
}
