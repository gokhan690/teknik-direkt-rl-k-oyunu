import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cueOf, matchSound, topCue, type Cue } from '../audio/matchSound';
import { matchMeta } from '../i18n/cup';
import { Navigate, useNavigate } from 'react-router-dom';
import type { MatchPlayerView, MatchView } from '../../engine';
import { describeEvent, eventMinute, goalSide, isKeyEvent, scorers, scorerText, surname } from '../i18n/commentary';
import { formatRating } from '../i18n/format';
import { teamNames } from '../i18n/nations';
import { gameStore, useGame, useQuery } from '../store';
import { usePrefs, type MatchFeed } from '../store/prefs';
import { usePrimaryAction } from '../store/ui';
import { Chip, pctClass, PosTag } from '../ui/badges';
import { Button } from '../ui/Button';
import { CandidateHead, CandidateRow } from '../ui/CandidateRow';
import { Diagnosis } from '../ui/Diagnosis';
import { LivePlan, PrePlan } from '../ui/LivePlan';
import { matchColors } from '../ui/matchColors';
import { useMatchStage } from '../ui/matchStage';
import { MatchCanvas, type CanvasDot } from '../ui/MatchCanvas';
import { Fold, KeeperCompare, Scoreboard, StatCompare, type GoalFlash } from '../ui/MatchParts';
import { POS_ROW } from '../ui/Pitch';
import type { Scene } from '../ui/pitchMotion';
import { Sheet } from '../ui/Sheet';
import { Loading } from '../ui/SubHeader';
import { Segment, Tabs } from '../ui/Tabs';
import { TeamTalk } from '../ui/TeamTalk';
import { WatchPanel } from '../ui/WatchPanel';
import { WeatherLine } from '../ui/WeatherLine';

/**
 * Hız kademesi → her adımda oynanan maç saniyesi (adımlar 450 ms arayla atılır) ve golde / kurtarışta ve direkte
 * maçın beklediği süre (ms). Bekleme yalnız ekrandadır: motorun adımları ve sonucu değişmez.
 */
const SPEEDS = [
  { value: 1, seconds: 20, goalMs: 2500, nearMs: 1000 },
  { value: 2, seconds: 50, goalMs: 2500, nearMs: 700 },
  { value: 4, seconds: 140, goalMs: 800, nearMs: 0 },
] as const;
/** Oyunun sürdüğü devreler (öbürleri ara ya da maç sonu). */
const IN_PLAY = new Set([0, 1, 3, 6, 8]);
const speedOf = (value: number) => SPEEDS.find((s) => s.value === value) ?? SPEEDS[0];
const TICK_MS = 450;
const SHOWN_EVENTS = 60;
/** Gol bandının ekranda kaldığı süre. */
const BANNER_MS = 1800;
/** Canlı maçta "Hızlı sonuç" onayının açık kaldığı süre. */
const CONFIRM_MS = 3500;
/** Kondisyonu bunun altına düşen oyuncu devre arasında "yorgun" diye yazılır. */
const TIRED_COND = 70;
/** Gol tekrarının süresi (ms): hazırlık, şut ve kısa sevinç, ağır çekim. */
const REPLAY_MS = 4500;
/** Maçı engellemeyen kadro sorunları: motor maçlık yedeği kendisi koyar. */
const SELF_FILLED = new Set(['unavailable', 'bench', 'empty', 'notInSquad']);

type Tab = 'feed' | 'stats' | 'diag' | 'lineup';

/** Değişiklik penceresinin konusu: sahadaki oyuncunun ya da sakatlıktan boş kalan yerin sırası. */
interface SubTarget {
  slot: number;
  pos: number;
  name: string;
  empty: boolean;
}

/** Yönetilen milli takımın son maçının raporu. */
const NATIONAL_REPORT = '/game/report?intl=1';

function PreMatch() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const home = useQuery('home');
  const tactic = useQuery('tactic');
  const catalog = useQuery('catalog');
  const cmd = useGame((s) => s.cmd);
  const busy = useGame((s) => s.busy);
  const shell = useGame((s) => s.shell);
  // Oynayamayanın ve boş yerin yerini motor maç kurulurken doldurur (`matchday.ts fillForMatch`); kalıcı 11'e dokunulmaz.
  const fixable = tactic ? tactic.problems.filter((p) => !SELF_FILLED.has(p)) : [];
  const blocked = !tactic || fixable.length > 0;

  usePrimaryAction({
    label: t('match.start'),
    testId: 'match-start',
    disabled: blocked,
    onClick: () => void cmd('matchStart', {}),
  });

  // Önbellekteki ana ekran bir önceki maçı gösteriyor olabilir (hazırlık maçından resmî maça geçerken): bugünün maçı beklenir.
  // Milli maç gününde maç, taktik ve hava yönetilen milli takımındır.
  const intl = shell?.pending === 'intl';
  const day = intl ? home?.national : home?.next && { fixture: home.next, weather: home.weather, video: home.video };
  if (!tactic || !day || day.fixture.date.dayNumber !== shell?.date.dayNumber || (tactic.national !== null) !== intl) return <Loading />;
  const next = day.fixture;
  // Yerine kimin oynadığı satır satır yazılıyorsa genel "sakat ya da cezalı var" uyarısı tekrarlanmaz.
  const problems = tactic.problems.filter((p) => p !== 'unavailable' || tactic.swaps.length === 0);
  return (
    <div data-testid="pre-match">
      <Scoreboard clubs={teamNames(t, [next.home, next.away])} score={null} status={matchMeta(t, next)} />
      <div className="flex flex-col gap-3 p-3">
        {tactic.swaps.length > 0 && (
          <div className="rounded-xl border border-warn/60 bg-warn/10 px-3 py-2 text-sm leading-snug" role="alert" data-testid="lineup-swaps">
            {tactic.swaps.map((s) => (
              <p key={s.out}>{t(`match.swap.${s.reason}`, { out: s.outName, in: s.inName })}</p>
            ))}
            <Button className="mt-2" block onClick={() => navigate('/game/squad?tab=tactic')} data-testid="swaps-tactic">
              {t('match.swapFix')}
            </Button>
          </div>
        )}
        {problems.length > 0 && (
          <div className="rounded-xl border border-danger/50 bg-danger/10 px-3 py-2 text-sm text-danger" role="alert">
            {problems.map((problem) => (
              <p key={problem}>{t(`problem.${problem}`)}</p>
            ))}
          </div>
        )}
        {intl && (
          <Button block className="h-12" onClick={() => navigate('/game/national')} data-testid="pre-national">
            {t('match.toNational')}
          </Button>
        )}
        {next.friendly && (
          <p className="text-sm text-muted" data-testid="friendly-note">
            {t('match.friendlyNote')}
          </p>
        )}
        {catalog && <WeatherLine weather={day.weather} video={day.video} catalog={catalog} />}
        <p className="text-sm text-muted">{t('match.preHint')}</p>
        {catalog && <PrePlan view={tactic} catalog={catalog} />}
        {catalog && <WatchPanel catalog={catalog} />}
        {!intl && <TeamTalk />}
        <Button block className="h-12" onClick={() => navigate('/game/squad?tab=tactic')} data-testid="pre-tactic">
          {t('match.toTactic')}
        </Button>
        {tactic.problems.some((p) => p !== 'unavailable') && (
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
              if ((await cmd('matchFinish', {})) !== undefined) navigate(intl ? NATIONAL_REPORT : '/game/report', { replace: true });
            })()
          }
        >
          {t('match.quickResult')}
        </Button>
      </div>
    </div>
  );
}

/** Sahadaki oyuncular (2D sahanın noktaları). */
function dotsOf(match: MatchView): CanvasDot[] {
  return match.players
    .filter((p) => p.slot >= 0)
    .map((p) => ({ id: p.id, name: surname(p.name), side: p.side, row: POS_ROW[p.pos] ?? 3, lateral: p.x, spot: p.spot }));
}

function LiveMatch() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const raw = useQuery('match', {});
  // Milli maçta takım adı ülke adıdır: etkin dile çevrilir.
  const match = useMemo(() => raw && { ...raw, clubs: teamNames(t, raw.clubs) }, [raw, t]);
  const catalog = useQuery('catalog');
  const cmd = useGame((s) => s.cmd);
  const busy = useGame((s) => s.busy);
  const [playing, setPlaying] = useState(true);
  const speed = usePrefs((s) => s.matchSpeed);
  const feedMode = usePrefs((s) => s.matchFeed);
  const sound = usePrefs((s) => s.matchSound);
  const setPrefs = usePrefs((s) => s.set);
  const [tab, setTab] = useState<Tab>('feed');
  const [subOut, setSubOut] = useState<SubTarget | null>(null);
  const [planOpen, setPlanOpen] = useState(false);
  const [planSheet, setPlanSheet] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [flash, setFlash] = useState<GoalFlash | null>(null);
  const stepping = useRef(false);
  /** Son golün ağır çekim tekrarı oynarken maç bekler. */
  const [replay, setReplay] = useState<{ scene: Scene; dots: readonly CanvasDot[] } | null>(null);
  /** Gol olduğunda sahada olanlar: golcü sonra oyundan çıksa da tekrarda yerindedir. */
  const goalDots = useRef<readonly CanvasDot[] | null>(null);

  // Yeni olaylar sahada anı gelince görünür: golde bant ve ses top fileye girince gelir.
  const onShown = (view: MatchView, from: number, to: number) => {
    if (!catalog) return;
    const cues: (Cue | null)[] = [];
    view.events.slice(from, to).forEach((event, i) => {
      const kind = catalog.events[event.t] ?? '';
      const side = goalSide(kind, event.s);
      cues.push(cueOf(kind, side === view.userSide));
      if (kind === 'var') {
        setFlash({ key: from + i, text: t(`match.varBanner.${catalog.videoCalls[event.x] ?? 'goalOff'}`), club: view.clubs[event.s === 1 ? 1 : 0].short, mine: false, check: true });
      }
      if (side >= 0) {
        goalDots.current = dotsOf(view);
        const mark = kind === 'ownGoal' ? ` ${t('match.ownMark')}` : catalog.shots[event.x] === 'penalty' ? ` ${t('match.penMark')}` : '';
        const scorer = view.players.find((p) => p.id === event.p);
        setFlash({
          key: from + i,
          text: `${t('match.goalBanner', { minute: eventMinute(event), name: surname(scorer?.name ?? '') })}${mark}`,
          club: view.clubs[side === 1 ? 1 : 0].short,
          mine: side === view.userSide,
        });
      }
    });
    const cue = topCue(cues);
    if (cue) matchSound.play(cue);
  };
  const { stage, replayOf } = useMatchStage({ match: match ?? undefined, catalog, pace: speedOf(speed), stepMs: TICK_MS, onShown });
  /** Golden / kurtarıştan sonra maçın beklediği an (performance.now); o ana dek adım atılmaz. */
  const holdUntil = useRef(0);
  useEffect(() => {
    holdUntil.current = stage.scene && stage.scene.hold > 0 ? stage.startedAt + stage.scene.hold : 0;
  }, [stage.scene, stage.startedAt]);

  const inPlay = match !== undefined && match !== null && IN_PLAY.has(match.period);
  // Ekrandaki devre: son dakikada gelen gol sahada oynanmadan ara özeti ya da "maç bitti" yazılmaz.
  const board = stage.board ?? match;
  const period = board?.period ?? 0;
  // Değişiklik ya da diziliş penceresi açıkken ve tekrar oynarken saat durur; kapanınca kendiliğinden sürer.
  const running = playing && inPlay && subOut === null && !planSheet && replay === null;
  // Aralar: devre arası (2), uzatma öncesi (5), uzatma arası (7). Sonraki devreyi kullanıcı başlatır.
  const resumeKey = period === 2 ? 'match.secondHalf' : period === 5 ? 'match.extraStart' : period === 7 ? 'match.extraSecond' : null;

  const onBreak = resumeKey !== null;

  // Maç saati: aralıklarla motoru bir adım ilerletir. Aralarda ve maç sonunda kendiliğinden durur.
  useEffect(() => {
    if (!running) return;
    const { seconds } = speedOf(speed);
    const timer = setInterval(() => {
      // Uygulama arkadayken maç bekler: görülmeyen adım atılmaz.
      if (stepping.current || document.hidden || performance.now() < holdUntil.current) return;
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

  // Tribün sesi maç duraklatılınca ve ekrandan çıkınca susar; devre arasında sürer (bitiş düdüğü yarıda kesilmesin). Gol sahadayken
  // duraklatılırsa sevinci bant kalkana kadar duyulur.
  const audible = sound && match !== undefined && match !== null && (playing || !inPlay || stage.hidden !== Infinity || flash !== null);
  useEffect(() => {
    if (!audible) return;
    matchSound.start();
    return () => matchSound.stop();
  }, [audible]);
  useEffect(() => {
    if (audible && period === 4) matchSound.hush();
  }, [audible, period]);

  const names = useMemo(() => new Map((match?.players ?? []).map((p) => [p.id, p.name])), [match]);

  useEffect(() => {
    if (flash === null) return;
    // Bant yalnız ekran görünürken eskir: uygulamaya dönünce gol yine okunur.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const arm = () => {
      clearTimeout(timer);
      if (!document.hidden) timer = setTimeout(() => setFlash(null), BANNER_MS);
    };
    arm();
    document.addEventListener('visibilitychange', arm);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', arm);
    };
  }, [flash]);
  useEffect(() => {
    if (!confirming) return;
    const timer = setTimeout(() => setConfirming(false), CONFIRM_MS);
    return () => clearTimeout(timer);
  }, [confirming]);
  // Ara gelince ara özeti (skor, istatistik, konuşma, plan) en baştan görünür.
  useEffect(() => {
    if (!onBreak) return;
    setTab('feed');
    // Diziliş penceresi sekmeyle birlikte kapanır: ikinci yarıda saat onun yüzünden durmasın.
    setPlanSheet(false);
    setReplay(null);
    document.getElementById('game-main')?.scrollTo(0, 0);
  }, [onBreak]);

  /** Değişiklik sekmesine geçince maç bir kez durur; kullanıcı sekmedeyken de sürdürebilir. */
  const openTab = (next: Tab) => {
    if (next === 'lineup' && tab !== 'lineup' && inPlay) setPlaying(false);
    setReplay(null);
    setTab(next);
  };

  const finish = async () => {
    setPlaying(false);
    if ((await cmd('matchFinish', {})) !== undefined) navigate(match?.intl ? NATIONAL_REPORT : '/game/report', { replace: true });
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
        : { label: t(playing ? 'match.pause' : 'match.resume'), testId: 'match-toggle', onClick: () => setPlaying(!playing), ...(playing ? { icon: 'pause' as const } : {}) },
  );

  const pitch = useMemo(() => (match ? { dots: dotsOf(match), colors: matchColors(match.clubs) } : null), [match]);
  if (!match || !catalog || !pitch || !board || !stage.scene) return <Loading />;

  // Toplam skor (rövanşta ilk maçla birlikte): turu belirleyen maçta eşitse uzatma ve penaltılar gelir.
  // Toplam skoru motor verir (`match.agg`); ekranda maçın skoruyla ayrı satırda durur.
  const first = match.cup && match.cup.leg === 2 && match.cup.first.length === 2 && match.agg.length === 2 ? match.cup.first : null;
  const agg = board.agg;
  // Sahada henüz oynanmayan golleri skor da anlatım da yazmaz.
  const seen = match.events.slice(0, stage.hidden);
  const score = [...match.score] as [number, number];
  for (const event of match.events.slice(seen.length)) {
    const side = goalSide(catalog.events[event.t] ?? '', event.s);
    if (side === 0 || side === 1) score[side]--;
  }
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
          : board.added > 0
            ? `${board.minute}+${board.added}'`
            : `${board.minute}'`;

  // Süzgeç son olaylar kesilmeden önce uygulanır: "Önemli anlar"da da son 60 satır kalır.
  const feed = seen
    .map((event, index) => ({ event, index }))
    .filter(({ event }) => feedMode === 'all' || isKeyEvent(catalog.events[event.t] ?? ''))
    .slice(-SHOWN_EVENTS)
    .map(({ event, index }) => ({ index, ...describeEvent(t, catalog, event, index, names, match.clubs) }))
    .reverse();
  const [homeGoals, awayGoals] = scorers(catalog, seen, names);
  const goals = [homeGoals.map((s) => scorerText(t, s)), awayGoals.map((s) => scorerText(t, s))] as const;
  // Golcü rozeti ve maç puanı da sahadaki anı bekler; yer, kart ve sakatlık günceldir (değişiklik onlara göre yapılır).
  const shownBefore = new Map(board === match ? [] : board.players.map((p) => [p.id, p] as const));
  const mine = match.players
    .filter((p) => p.side === match.userSide)
    .map((p) => {
      const was = shownBefore.get(p.id);
      return was ? { ...p, goals: was.goals, rating: was.rating } : p;
    });
  const onPitch = mine.filter((p) => p.slot >= 0).sort((a, b) => a.slot - b.slot);
  // Yedekler: önce o mevkiye uyanlar, uygunluk eşitse o mevkideki gücü yüksek olan. Saha oyuncusu çıkarken kaleci sona iner.
  const at = (p: MatchPlayerView) => ({ ovr: p.at?.ovr[subOut?.pos ?? 0] ?? 0, fam: p.at?.fam[subOut?.pos ?? 0] ?? 0 });
  const wrongLine = (p: MatchPlayerView) => (subOut !== null && (p.pos === 0) !== (subOut.pos === 0) ? 1 : 0);
  const bench = mine
    .filter((p) => p.slot === -1)
    .sort((a, b) => wrongLine(a) - wrongLine(b) || at(b).fam - at(a).fam || at(b).ovr - at(a).ovr || a.id - b.id);
  const canSub = match.subsLeft > 0 && period !== 4;

  // Devre arası uyarıları: sakat, yorgun ve sarı kartlı oyuncular (en çok üç ad).
  const listed = (players: MatchPlayerView[], text: (p: MatchPlayerView) => string = (p) => surname(p.name)): string => {
    const list = players.slice(0, 3).map(text).join(', ');
    return players.length > 3 ? t('match.more', { list, count: players.length - 3 }) : list;
  };
  const hurt = onPitch.filter((p) => p.injured);
  const tired = onPitch.filter((p) => !p.injured && p.cond < TIRED_COND).sort((a, b) => a.cond - b.cond);
  const booked = onPitch.filter((p) => p.yellow > 0);
  const paused = inPlay && !playing;

  const quickButton = (
    <Button
      className={`w-21 shrink-0 px-1! leading-tight ${confirming ? 'border-danger/60 text-[12px] font-semibold' : 'text-[13px]'}`}
      variant={confirming ? 'danger' : 'secondary'}
      disabled={busy || period === 4}
      onClick={() => {
        if (!confirming) setConfirming(true);
        else void finish();
      }}
      data-testid="quick-result"
    >
      {t(confirming ? 'match.quickConfirm' : 'match.quickResult')}
    </Button>
  );
  const filterButton = (
    <button
      type="button"
      onClick={() => setPrefs({ matchFeed: (feedMode === 'all' ? 'key' : 'all') satisfies MatchFeed })}
      className="flex min-h-11 min-w-22 flex-1 flex-col items-center justify-center rounded-xl border border-line bg-surface-2 px-1 leading-tight active:bg-line"
      data-testid="feed-filter"
      data-mode={feedMode}
    >
      <span className="text-[11px] text-muted">{t('match.feedLabel')}</span>
      <span className="text-[13px] font-medium">{t(`match.feedMode.${feedMode}`)}</span>
    </button>
  );

  return (
    <div data-testid="live-match">
      <Scoreboard clubs={match.clubs} score={score} status={status} note={paused ? t('match.paused') : undefined} goals={goals} live flash={flash} />
      {(first || board.reg.length === 2 || (match.decider && period !== 4)) && (
        <div className="border-b border-line bg-surface px-3 py-1.5 text-center text-[12px] leading-snug text-muted tabular-nums" data-testid="tie-live">
          {first && <p>{t('tie.live.first', { home: first[0], away: first[1], aggHome: agg[0], aggAway: agg[1] })}</p>}
          {first && period !== 4 && (
            <p className={board.through < 0 ? '' : board.lead > 0 ? 'font-semibold text-good' : 'font-semibold text-warn'} data-testid="tie-through">
              {board.through < 0 ? t(match.noExtra || board.reg.length === 2 ? 'tie.live.levelPens' : 'tie.live.level') : t('tie.live.through', { club: match.clubs[board.through]!.name })}
            </p>
          )}
          {board.reg.length === 2 && <p>{t('tie.live.normal', { home: board.reg[0], away: board.reg[1] })}</p>}
          {match.decider && period !== 4 && board.reg.length === 0 && <p>{t(match.noExtra ? 'tie.live.deciderPens' : 'tie.live.decider')}</p>}
        </div>
      )}
      {match.vacant.map((v) => {
        const name = names.get(v.player);
        return (
          <div key={v.slot} className="flex items-center gap-2 border-b border-danger/50 bg-danger/15 px-3 py-2" role="alert" data-testid="vacant-spot">
            <p className="min-w-0 flex-1 text-[14px] leading-snug font-medium">
              {name ? t('match.vacantTitle', { name: surname(name) }) : t('match.vacantUnknown')} ({t(`pos.${catalog.positions[v.pos]!}`)})
            </p>
            <Button
              variant="primary"
              className="shrink-0 px-3 text-[14px]"
              onClick={() => setSubOut({ slot: v.slot, pos: v.pos, name: name ?? t(`posName.${catalog.positions[v.pos]!}`), empty: true })}
              data-testid="vacant-fill"
            >
              {t('match.vacantFill')}
            </Button>
          </div>
        );
      })}
      {!onBreak && (
        <div className="flex flex-wrap items-center gap-1.5 px-3 pt-2">
          <div className="w-37">
            <Segment
              label={t('match.speed')}
              value={speed}
              onChange={(value) => setPrefs({ matchSpeed: value })}
              testId="match-speed"
              options={SPEEDS.map((s) => ({ value: s.value as number, label: t('match.speedValue', { value: s.value }) }))}
            />
          </div>
          {filterButton}
          {quickButton}
        </div>
      )}
      <div className="mt-1">
        <Tabs
          label={t('match.sections')}
          value={tab}
          onChange={openTab}
          options={[
            { value: 'feed', label: t(onBreak ? 'match.tab.break' : 'match.tab.feed') },
            { value: 'stats', label: t('match.tab.stats') },
            { value: 'diag', label: t('match.tab.diag'), badge: board.diagnosis.alert ? board.diagnosis.alert.count : 0 },
            { value: 'lineup', label: t('match.tab.lineup') },
          ]}
        />
      </div>

      {tab === 'feed' && onBreak && (
        <div className="flex flex-col gap-2 px-3 pb-3" data-testid="break-summary">
          <div className="-mx-3 -mb-3">
            <StatCompare stats={match.stats} clubs={match.clubs} only={['possession', 'shots', 'onTarget', 'xg']} />
          </div>
          {hurt.length + tired.length + booked.length > 0 && (
            <button
              type="button"
              onClick={() => openTab('lineup')}
              className="flex min-h-11 w-full items-center gap-2 rounded-xl border border-warn/60 bg-warn/10 px-3 py-1.5 text-left text-[13px] leading-snug"
              data-testid="break-warning"
            >
              <span className="min-w-0 flex-1">
                {hurt.length > 0 && <span className="block text-danger">{t('match.hurt', { list: listed(hurt) })}</span>}
                {tired.length > 0 && <span className="block">{t('match.tired', { list: listed(tired, (p) => `${surname(p.name)} ${p.cond}`) })}</span>}
                {booked.length > 0 && <span className="block text-warn">{t('match.booked', { list: listed(booked) })}</span>}
              </span>
              <span className="shrink-0 font-semibold">{t('match.toSubs')} ›</span>
            </button>
          )}
          {period === 2 && !match.intl && <TeamTalk compact />}
          <LivePlan match={match} catalog={catalog} compact />
          <div className="flex justify-end gap-1.5">
            {filterButton}
            {quickButton}
          </div>
        </div>
      )}
      {tab === 'feed' && !onBreak && (
        <div className="px-2 pt-2">
          <div className="relative">
            <MatchCanvas
              dots={pitch.dots}
              scene={stage.scene}
              startedAt={stage.startedAt}
              running={running}
              replay={replay}
              onReplayEnd={() => setReplay(null)}
              colors={pitch.colors}
              codes={[match.clubs[0].code, match.clubs[1].code]}
              label={t('match.pitchLabel', { home: match.clubs[0].short, away: match.clubs[1].short })}
              videoTag={t('match.videoTag')}
              weather={catalog.weathers[match.weather] ?? 'clear'}
            />
            {replay && (
              <span className="pointer-events-none absolute top-1.5 left-1/2 -translate-x-1/2 rounded bg-bg/85 px-2 py-0.5 text-[12px] font-bold text-warn" data-testid="replay-tag">
                {t('match.replayTag')}
              </span>
            )}
          </div>
          <div className="flex min-h-9 items-center gap-1 px-1">
            <div className="min-w-0 flex-1">
              <WeatherLine weather={match.weather} video={match.video} catalog={catalog} brief />
            </div>
            {homeGoals.length + awayGoals.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const scene = replay ? null : replayOf(REPLAY_MS);
                  setReplay(scene && { scene, dots: goalDots.current ?? pitch.dots });
                }}
                className="-my-1.5 flex h-11 shrink-0 items-center gap-1 rounded-xl px-2 text-[13px] font-semibold text-accent active:bg-surface-2"
                aria-label={t(replay ? 'match.replayStop' : 'match.replayGoal')}
                data-testid="goal-replay"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v4.5h4.5" />
                </svg>
                {t(replay ? 'match.replayStop' : 'match.replayTag')}
              </button>
            )}
            <button
              type="button"
              role="switch"
              aria-checked={sound}
              aria-label={t('match.sound')}
              onClick={() => setPrefs({ matchSound: !sound })}
              className="-my-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted active:bg-surface-2"
              data-testid="match-sound"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M4 10v4h3l5 4V6L7 10H4Z" />
                <path d={sound ? 'M15.5 9.5a4 4 0 0 1 0 5M18 7a8 8 0 0 1 0 10' : 'm16 10 4 4M20 10l-4 4'} />
              </svg>
            </button>
          </div>
        </div>
      )}
      {tab === 'feed' && (
        <ol className="divide-y divide-line" data-testid="commentary" aria-live="polite">
          {feed.map((line) => {
            const goal = line.tone === 'goal';
            const against = goal && line.side !== match.userSide;
            return (
              <li key={line.index} className={`flex gap-1.5 px-3 py-1 ${goal ? (against ? 'bg-danger/15' : 'bg-accent/15') : ''}`}>
                <span className={`${match.reg.length === 2 ? 'w-11' : 'w-9'} shrink-0 text-[12px] leading-snug text-muted tabular-nums`}>{line.minute}</span>
                <span
                  className={`min-w-0 flex-1 text-[14px] leading-snug ${goal ? `font-semibold ${against ? 'text-danger' : 'text-accent'}` : line.tone === 'card' ? 'text-warn' : line.tone === 'info' ? 'text-muted' : ''}`}
                >
                  {line.text}
                </span>
              </li>
            );
          })}
          {feed.length === 0 && <li className="px-3 py-6 text-center text-muted">{t('match.aboutToStart')}</li>}
        </ol>
      )}

      {tab === 'stats' && (
        <>
          <StatCompare stats={board.stats} clubs={match.clubs} />
          {board.keeper && <KeeperCompare keeper={board.keeper} />}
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
          <Diagnosis diag={board.diagnosis} names={names} catalog={catalog} title={period === 2 ? t('diag.halfTime') : undefined} />
        </>
      )}

      {tab === 'lineup' && (
        <div className="flex flex-col gap-3 p-3">
          {paused && (
            <p className="rounded-xl bg-warn/15 px-3 py-2 text-[13px] leading-snug text-warn" role="status" data-testid="paused-note">
              {t('match.pausedHint')}
            </p>
          )}
          <section>
            <div className="mb-1 flex items-baseline gap-2">
              <h2 className="min-w-0 flex-1 text-[15px] font-semibold" data-testid="subs-left">
                {t('match.subsLeft', { count: match.subsLeft })}
              </h2>
              <span className="w-8 shrink-0 text-center text-[11px] text-muted">{t('cols.cond')}</span>
              <span className="mr-3 w-8 shrink-0 text-center text-[11px] text-muted">{t('cols.rating')}</span>
            </div>
            <p className="mb-2 text-[12px] text-muted">{t('match.subHint')}</p>
            <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
              {onPitch.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    disabled={period === 4}
                    onClick={() => setSubOut({ slot: p.slot, pos: p.pos, name: p.name, empty: false })}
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
          </section>
          <Fold
            title={t('match.planFold')}
            hint={match.cover.pending ? t('match.coverPending') : undefined}
            open={planOpen}
            onToggle={() => setPlanOpen(!planOpen)}
            testId="plan-fold"
            plain
          >
            <div className="flex flex-col gap-4">
              <LivePlan match={match} catalog={catalog} onSheet={setPlanSheet} />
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
            </div>
          </Fold>
        </div>
      )}

      <Sheet open={subOut !== null} title={subOut ? t('match.subFor', { name: subOut.name }) : ''} onClose={() => setSubOut(null)}>
        {subOut && !subOut.empty && subOut.slot > 0 && match.tactic.slots[subOut.slot] && (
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
              options={([0, 1, 2] as const).map((value) => ({ value, label: t(`duty.${value}`) }))}
            />
          </div>
        )}
        {subOut && canSub && bench.length > 0 && <CandidateHead pos={subOut.pos} catalog={catalog} />}
        <ul className="mb-2 divide-y divide-line overflow-hidden rounded-xl border border-line">
          {(canSub ? bench : []).map((p) => (
            <CandidateRow
              key={p.id}
              name={p.name}
              bestPos={p.pos}
              fam={at(p).fam}
              cond={p.cond}
              ovr={at(p).ovr}
              catalog={catalog}
              testId="sub-candidate"
              onPick={() => {
                if (subOut) void cmd('matchSub', { outSlot: subOut.slot, inPlayerId: p.id }, { quiet: true });
                setSubOut(null);
              }}
            />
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
  // Maç bitince hangi rapora gidileceği ekran açılırken bellidir (kulübün ya da milli takımın maçı).
  const [intl] = useState(shell?.pending === 'intl');
  if (!shell) return null;
  if (shell.pending !== 'match' && shell.pending !== 'intl') return <Navigate to={intl ? NATIONAL_REPORT : '/game/report'} replace />;
  return shell.live ? <LiveMatch /> : <PreMatch />;
}
