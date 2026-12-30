import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { CensusView, ClubChoice, WorldPreview } from '../../engine';
import type { LocalLayerError, LocalLayerInfo, StartVariant } from '../../worker/protocol';
import { cupName } from '../i18n/cup';
import { formatMoney, formatNumber } from '../i18n/format';
import { nationName } from '../i18n/nations';
import { usePrefs } from '../store/prefs';
import { useGame } from '../store';
import { ClubBadge, Stars } from '../ui/badges';
import { Button } from '../ui/Button';
import { CensusBox } from '../ui/CensusBox';
import { CheckRow } from '../ui/CheckRow';
import { Screen } from '../ui/Screen';
import { Sheet } from '../ui/Sheet';
import { Segment } from '../ui/Tabs';

/** Bir ülkenin oyundaki yeri: kapalı, yalnız kıta kupası rakibi (hafif model), hızlı sonuç, tam motor. */
type LeagueMode = 'off' | 'cups' | 'quick' | 'full';
const MODES = ['off', 'cups', 'quick', 'full'] as const;
/** Avrupa dışı ligin seçenekleri: kıta kupası rakibi olamaz. */
const OUTSIDE_MODES = ['off', 'quick', 'full'] as const;

/** Yerel katman ret uyarısı: bilinen neden kodu için özel metin, değilse genel metin (+ kod). Oyuncu alanı özet kimliğidir, ad değil. */
const LAYER_REASONS = new Set(['sure', 'kip-uyusmuyor']);
function layerErrorText(t: TFunction, kip: 'temmuz' | 'guncel', err: LocalLayerError): string {
  const key = LAYER_REASONS.has(err.neden) ? err.neden : 'other';
  const kipLabel = t(kip === 'guncel' ? 'newGame.startCurrent' : 'newGame.startJuly');
  const who = err.oyuncu ? t('newGame.layerError.player', { player: err.oyuncu }) : '';
  return t(`newGame.layerError.${key}`, { kip: kipLabel, code: err.neden, who });
}

const MAX_NAME = 24;
const MAX_SEED = 32;
const SEED_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Okunması ve paylaşılması kolay rastgele tohum: "K7Q2-M9XD". Tohumun kendisi arayüzde üretilir, motor yalnızca kullanır. */
function randomSeed(): string {
  const values = crypto.getRandomValues(new Uint8Array(8));
  let out = '';
  values.forEach((v, i) => {
    if (i === 4) out += '-';
    out += SEED_ALPHABET[v % SEED_ALPHABET.length];
  });
  return out;
}

/** Kıta kupalarının kurulması için oyunda bulunması gereken ülke sayısı (motor: comp/cup.ts, CONT_MIN_NATIONS). */
const EUROPE_MIN_NATIONS = 4;
/** Kıta kupalarının sırası: üst, orta, alt (motor: comp/cup.ts, CUP.contA..contC). */
const CONT_KINDS = [2, 3, 4] as const;

/** Dünya seçiminin sonucu: şimdiki seçim ve iki hazır seçenek (motorun `previewWorld` hesabı). */
interface WorldOutcome {
  current: WorldPreview;
  solo: WorldPreview;
  off: WorldPreview;
}

/** Yeni oyun: önce menajer adı ve dünya tohumu, sonra o tohumdan çıkan kulüplerden biri seçilir. */

/** Seçilen dünya: kulübün ülkesi tam motorla oynanır; öbürleri seçilen kiptedir (seçilmediyse Avrupa hızlı sonuçla açık, Avrupa dışı kapalı). */
function worldOf(clubs: readonly ClubChoice[], clubId: number | null, nation: number, modes: Record<number, LeagueMode>) {
  const all = [...new Set(clubs.map((c) => c.nation))];
  const outside = new Set(clubs.filter((c) => c.outside).map((c) => c.nation));
  const own = clubs.find((c) => c.id === clubId)?.nation ?? nation;
  const modeOf = (n: number): LeagueMode => (n === own ? 'full' : (modes[n] ?? (outside.has(n) ? 'off' : 'quick')));
  return {
    own, outside, modeOf,
    loaded: all.filter((n) => modeOf(n) === 'quick' || modeOf(n) === 'full'),
    active: all.filter((n) => modeOf(n) === 'full'),
    background: all.filter((n) => modeOf(n) === 'cups'),
    /** Kıta kupası rakibi olabilecek öbür ülkeler. */
    rivals: all.filter((n) => n !== own && !outside.has(n)),
  };
}

export function NewGame() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const newGame = useGame((s) => s.newGame);
  const cmd = useGame((s) => s.cmd);
  const busy = useGame((s) => s.busy);
  const customPack = usePrefs((p) => (p.usePack ? p.pack : null));
  const pack = customPack ?? undefined;
  const [name, setName] = useState('');
  const [seed, setSeed] = useState(randomSeed);
  const [problem, setProblem] = useState<'name' | 'seed' | null>(null);
  const [clubs, setClubs] = useState<ClubChoice[] | null>(null);
  const [clubId, setClubId] = useState<number | null>(null);
  const [nation, setNation] = useState(0);
  const [modes, setModes] = useState<Record<number, LeagueMode>>({});
  const [worldOpen, setWorldOpen] = useState(false);
  /** Kıta havuzu (ligi olmayan Avrupa ülkelerinin kupa kulüpleri) açık mı. */
  const [pool, setPool] = useState(true);
  const [realCalendar, setRealCalendar] = useState(false);
  const [outcome, setOutcome] = useState<WorldOutcome | null>(null);
  /** Seçilen dünyanın sayımı (motorun `worldCensus`'u, Worker'da kurulan dünyadan); hesaplanırken 'loading'. */
  const [census, setCensus] = useState<CensusView | 'loading' | null>(null);
  // Güncel kadro oyunla gelir ve varsa varsayılan başlangıçtır; yüklenemezse seçici görünmez, 1 Temmuz kurulur. Kullanıcının kendi düzenlediği
  // paketle varsayılan 1 Temmuz'dur: güncel kadro onun yaptığı kulüp değişikliklerini ezmesin (isterse yine seçer).
  const [layers, setLayers] = useState<LocalLayerInfo>({ temmuz: false, guncel: false });
  const [start, setStart] = useState<StartVariant>('temmuz');
  const [censusOpen, setCensusOpen] = useState(false);
  /** "Başla"ya basıldı: sırası gelmemiş sayım artık istenmez (yoksa oyunun ilk ekranı onun bitmesini beklerdi). */
  const starting = useRef(false);
  const [retry, setRetry] = useState(0);
  const nameId = useId();
  const seedId = useId();
  const formId = useId();

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (name.trim() === '') return setProblem('name');
    if (seed.trim() === '') return setProblem('seed');
    setProblem(null);
    const list = await cmd('previewClubs', { seed, pack });
    if (list) {
      setClubs(list);
      setClubId(null);
      setNation(list[0]?.nation ?? 0);
      setModes({});
      setPool(true);
    }
  };

  useEffect(() => {
    let stale = false;
    void cmd('localLayers', {}, { quiet: true }).then((info) => {
      if (stale || !info) return;
      setLayers(info);
      setStart(info.guncel && pack === undefined ? 'guncel' : 'temmuz');
    });
    return () => {
      stale = true;
    };
  }, [cmd, pack]);

  // Dünya seçiminin sonucu her değişiklikte motordan yeniden hesaplanır (kulüp sayısı, kıta kupalarının biçimi).
  useEffect(() => {
    if (clubs === null) return;
    let stale = false;
    const { own, loaded, background, rivals } = worldOf(clubs, clubId, nation, modes);
    void (async () => {
      const current = await cmd('previewWorld', { pack, nations: loaded, background, light: pool }, { quiet: true });
      const solo = await cmd('previewWorld', { pack, nations: [own], background: rivals, light: true }, { quiet: true });
      const off = await cmd('previewWorld', { pack, nations: [own], background: [], light: false }, { quiet: true });
      if (!stale && current && solo && off) setOutcome({ current, solo, off });
    })();
    return () => {
      stale = true;
    };
  }, [clubs, clubId, nation, modes, pool, pack, cmd]);

  // Dünya sayımı (V4 A1): seçilen kulüp ve dünya seçenekleriyle Worker'da dünya kurulur ve oyundaki veri ekranının
  // sayımıyla sayılır. Kurulum (altı ülke + kıta havuzu) bir saniyeye yaklaşabildiği için ekranı bekletmez: seçim
  // durulunca istenir, sonuç gelene dek "hesaplanıyor" görünür, bayatlayan yanıt atılır.
  useEffect(() => {
    if (clubs === null || clubId === null) {
      setCensus(null);
      return;
    }
    let stale = false;
    setCensus('loading');
    // Kulüp seçiliyken ülke sekmesi (`nation`) dünyayı değiştirmez.
    const { loaded, active, background } = worldOf(clubs, clubId, 0, modes);
    const args = {
      // Ad da gider: kurulan dünya saklanır, "Başla" onu yeniden kurmadan açar.
      seed, managerName: name, clubId, pack, light: pool, realCalendar,
      nations: loaded, active, background,
      start: layers.guncel ? start : undefined,
    };
    const timer = setTimeout(() => {
      if (starting.current) return;
      void cmd('previewCensus', args, { quiet: true }).then((view) => {
        if (!stale) setCensus(view ?? null);
      });
    }, 300);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [clubs, clubId, modes, pool, realCalendar, seed, name, pack, layers.guncel, start, retry, cmd]);

  const onStart = async () => {
    if (clubId === null || clubs === null) return;
    const { loaded, active, background } = worldOf(clubs, clubId, nation, modes);
    starting.current = true;
    const ok = await newGame(seed, name, clubId, loaded, active, pack, background, pool, realCalendar, layers.guncel ? start : undefined);
    starting.current = false;
    if (!ok) setRetry((n) => n + 1);
    else {
      // Kayıtların tarayıcı tarafından kendiliğinden silinmemesi için kalıcı depolama istenir.
      void navigator.storage?.persist?.();
      navigate('/game', { replace: true });
    }
  };

  const inputClass =
    'h-12 w-full rounded-xl border border-line bg-surface px-3 text-base text-ink placeholder:text-muted focus:border-accent focus:outline-none';

  if (clubs !== null) {
    const nations = [...new Map(clubs.map((c) => [c.nation, { id: c.nation, code: c.nationCode, name: c.nationName }])).values()];
    const inNation = clubs.filter((c) => c.nation === nation);
    const tiers = [...new Set(inNation.map((c) => c.tier))].sort((a, b) => a - b);
    const { own, outside, modeOf } = worldOf(clubs, clubId, nation, modes);
    const count = (mode: LeagueMode) => nations.filter((n) => modeOf(n.id) === mode).length;
    /** Kıta kupaları yalnız Avrupa ülkeleriyle kurulur. */
    const europe = nations.filter((n) => !outside.has(n.id));
    /** Hazır seçeneğin tek satırlık sonucu: kulüp sayısı ve üç kupanın takım × maç biçimi. */
    const resultLine = (preview: WorldPreview | undefined) => {
      if (!preview) return '';
      if (preview.cups.length === 0) return t('newGame.worldResultNone', { clubs: preview.clubs });
      return t('newGame.worldResult', { clubs: preview.clubs, cups: preview.cups.map((c) => t('newGame.worldResultCup', { teams: c.teams, matches: c.matches })).join(' · ') });
    };
    const current = outcome?.current;
    const europeOn = current ? current.cups.length > 0 : europe.filter((n) => modeOf(n.id) !== 'off').length >= EUROPE_MIN_NATIONS;
    return (
      <Screen
        title={t('newGame.pickClub')}
        footer={
          <div className="flex gap-2">
            <Button className="h-12 shrink-0" onClick={() => setClubs(null)} data-testid="pick-back">
              {t('common.back')}
            </Button>
            <Button variant="primary" block className="h-12" disabled={busy || clubId === null} onClick={() => void onStart()} data-testid="start-game">
              {busy ? t('common.working') : t('newGame.start')}
            </Button>
          </div>
        }
      >
        <p className="mb-3 text-sm text-muted">{t('newGame.pickHint')}</p>
        {(layers.guncel || layers.temmuz) && (
          <div className="mb-3" data-testid="start-variants">
            {layers.guncel && (
              <Segment
                label={t('newGame.startVariant')}
                value={start}
                onChange={setStart}
                options={[{ value: 'temmuz', label: t('newGame.startJuly') }, { value: 'guncel', label: t('newGame.startCurrent') }]}
                testId="start-variant"
              />
            )}
            {(start === 'guncel' || layers.temmuz) && (
              <p className="mt-1.5 text-[13px] leading-snug text-muted" data-testid="start-variant-hint">
                {t(start === 'guncel' ? 'newGame.startCurrentHint' : 'newGame.startLocalHint')}
              </p>
            )}
          </div>
        )}
        {([['temmuz', layers.temmuzHata], ['guncel', layers.guncelHata]] as const).map(([kip, err]) =>
          err ? (
            <p key={kip} className="mb-3 break-words rounded-md border border-warn/40 px-3 py-2 text-[13px] leading-snug text-warn" role="alert" data-testid={`layer-error-${kip}`}>
              {layerErrorText(t, kip, err)}
            </p>
          ) : null,
        )}
        {nations.length > 1 && (
          <>
            <div className="mb-3 grid grid-cols-3 gap-2" role="radiogroup" aria-label={t('newGame.nation')} data-testid="nation-choices">
              {nations.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  role="radio"
                  aria-checked={n.id === nation}
                  onClick={() => setNation(n.id)}
                  data-testid="nation-choice"
                  className={`min-h-11 rounded-xl border px-2 py-1 text-[14px] leading-tight ${n.id === nation ? 'border-accent bg-accent/10 font-semibold text-accent' : 'border-line bg-surface'}`}
                >
                  {nationName(t, n.name)}
                </button>
              ))}
            </div>
            <Button block className="mb-4 h-12" onClick={() => setWorldOpen(true)} data-testid="world-open">
              {t(count('cups') > 0 ? 'newGame.worldButtonCups' : 'newGame.worldButton', { full: count('full'), quick: count('quick'), cups: count('cups') })}
            </Button>
            <Sheet open={worldOpen} title={t('newGame.worldTitle')} onClose={() => setWorldOpen(false)}>
              <div className="flex flex-col gap-3 pb-2">
                <p className="text-[13px] leading-snug text-muted">{t('newGame.worldHint')}</p>
                <div className="rounded-xl bg-surface-2 px-3 py-2 text-[13px] leading-snug" data-testid="world-europe">
                  <p>{t(europeOn ? 'newGame.worldEuropeOn' : 'newGame.worldEuropeOff', { min: EUROPE_MIN_NATIONS })}</p>
                  {current && current.cups.length > 0 && (
                    <ul className="mt-1 text-muted">
                      {current.cups.map((cup, i) => (
                        <li key={CONT_KINDS[i]} data-testid="world-cup">
                          {t(cup.ties > 0 ? 'newGame.worldCupQual' : 'newGame.worldCup', { name: cupName(t, { kind: CONT_KINDS[i]!, nationName: '' }), teams: cup.teams, matches: cup.matches, ties: cup.ties })}
                        </li>
                      ))}
                    </ul>
                  )}
                  {current && current.regions.length > 0 && (
                    <>
                      <p className="mt-1">{t('newGame.worldRegions')}</p>
                      <ul className="text-muted">
                        {current.regions.map((r) => (
                          <li key={r.kind} data-testid="world-region">{t('newGame.worldRegion', { name: cupName(t, { kind: r.kind, nationName: '' }), teams: r.teams, pool: r.pool })}</li>
                        ))}
                      </ul>
                    </>
                  )}
                  {current && <p className="mt-1 text-muted" data-testid="world-clubs">{t('newGame.worldClubs', { clubs: current.clubs })}</p>}
                </div>
                {current && current.poolNations > 0 && (
                  <div>
                    <CheckRow checked={pool} onChange={setPool} testId="world-pool">
                      {t('newGame.worldPool', { nations: current.poolNations, clubs: current.poolClubs })}
                    </CheckRow>
                    <p className="text-[13px] leading-snug text-muted">{t('newGame.worldPoolHint')}</p>
                  </div>
                )}
                <div>
                  <CheckRow checked={realCalendar} onChange={setRealCalendar} testId="world-real-calendar">
                    {t('newGame.realCalendar')}
                  </CheckRow>
                  <p className="text-[13px] leading-snug text-muted">{t('newGame.realCalendarHint')}</p>
                </div>
                {[europe, nations.filter((n) => outside.has(n.id))].map((group, k) =>
                  group.length === 0 ? null : (
                    <div key={k} className="flex flex-col gap-3" data-testid={k === 0 ? 'world-europe-nations' : 'world-outside-nations'}>
                      {k === 1 && (
                        <div>
                          <p className="text-sm font-semibold">{t('newGame.outsideTitle')}</p>
                          <p className="text-[13px] leading-snug text-muted">{t('newGame.outsideHint')}</p>
                        </div>
                      )}
                      {group.map((n) => (
                        <div key={n.id} data-testid="world-nation">
                          <p className="mb-1 text-[14px]">
                            {nationName(t, n.name)}
                            {n.id === own && <span className="text-muted"> · {t('newGame.worldOwn')}</span>}
                          </p>
                          {n.id !== own && (
                            <Segment
                              label={nationName(t, n.name)}
                              value={modeOf(n.id)}
                              onChange={(mode) => setModes((m) => ({ ...m, [n.id]: mode }))}
                              options={(k === 1 ? OUTSIDE_MODES : MODES).map((value) => ({ value, label: t(`newGame.mode.${value}`) }))}
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  ),
                )}
                <Button
                  block
                  className="min-h-12"
                  onClick={() => {
                    setModes(Object.fromEntries(nations.map((n) => [n.id, (outside.has(n.id) ? 'off' : 'cups') as LeagueMode])));
                    setPool(true);
                  }}
                  data-testid="world-solo"
                >
                  {t('newGame.worldSolo')}
                </Button>
                <p className="-mt-2 text-[13px] leading-snug text-muted" data-testid="world-solo-result">{resultLine(outcome?.solo)}</p>
                <Button
                  block
                  className="min-h-12"
                  onClick={() => {
                    setModes(Object.fromEntries(nations.map((n) => [n.id, 'off' as LeagueMode])));
                    setPool(false);
                  }}
                  data-testid="world-off"
                >
                  {t('newGame.worldOff')}
                </Button>
                <p className="-mt-2 text-[13px] leading-snug text-muted" data-testid="world-off-result">{resultLine(outcome?.off)}</p>
                <Button variant="primary" block className="h-12" onClick={() => setWorldOpen(false)} data-testid="world-done">
                  {t('common.apply')}
                </Button>
              </div>
            </Sheet>
          </>
        )}
        <div className="mb-4 rounded-xl border border-line bg-surface px-3 py-2" data-testid="new-census">
          <p className="text-sm font-semibold text-muted">{t('club.data.census.title')}</p>
          {census === null && <p className="text-[13px] leading-snug text-muted" data-testid="new-census-hint">{t('newGame.census.pickClub')}</p>}
          {census === 'loading' && <p className="text-[13px] leading-snug text-muted" data-testid="new-census-loading">{t('newGame.census.loading')}</p>}
          {census !== null && census !== 'loading' && (
            <div className="flex items-center gap-2">
              <p className="min-w-0 flex-1 text-[13px] leading-snug" data-testid="new-census-summary">
                {t('newGame.census.summary', { inWorld: formatNumber(census.inWorld), pack: formatNumber(census.pack), total: formatNumber(census.total) })}
              </p>
              <Button className="min-h-11 shrink-0" onClick={() => setCensusOpen(true)} data-testid="new-census-open">
                {t('newGame.census.open')}
              </Button>
            </div>
          )}
        </div>
        <Sheet open={censusOpen && census !== null && census !== 'loading'} title={t('club.data.census.title')} onClose={() => setCensusOpen(false)}>
          <div className="flex flex-col gap-3 pb-2" data-testid="new-census-box">
            <p className="text-[13px] leading-snug text-muted">{t('newGame.census.hint')}</p>
            {census !== null && census !== 'loading' && <CensusBox census={census} />}
            <Button variant="primary" block className="h-12" onClick={() => setCensusOpen(false)} data-testid="new-census-done">
              {t('common.close')}
            </Button>
          </div>
        </Sheet>
        {tiers.map((tier) => {
          const list = inNation.filter((c) => c.tier === tier).sort((a, b) => b.rep - a.rep || a.id - b.id);
          return (
            <section key={tier} className="mb-5">
              <h2 className="mb-2 text-sm font-semibold text-muted">{list[0]?.compName}</h2>
              <div className="flex flex-col gap-2">
                {list.map((club) => {
                  const selected = club.id === clubId;
                  return (
                    <button
                      key={club.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setClubId(club.id)}
                      data-testid="club-choice"
                      className={`flex min-h-14 items-center gap-3 rounded-xl border px-3 py-2 text-left ${selected ? 'border-accent bg-accent/10' : 'border-line bg-surface active:bg-surface-2'}`}
                    >
                      <ClubBadge club={{ colors: club.colors, code: '' }} size={32} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-medium" data-testid="club-choice-name">{club.name}</span>
                        <span className="block truncate text-[12px] text-muted">
                          {t('newGame.clubMeta', { city: club.city, stadium: formatNumber(club.stadium), balance: formatMoney(t, club.balance) })}
                        </span>
                        {club.longDebt > 0 && (
                          <span className="block truncate text-[12px] text-warn" data-testid="club-choice-debt">
                            {t('newGame.clubDebt', { amount: formatMoney(t, club.longDebt) })}
                          </span>
                        )}
                      </span>
                      <Stars half={Math.max(1, Math.min(10, Math.round(club.rep / 1000)))} />
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </Screen>
    );
  }

  return (
    <Screen
      title={t('newGame.title')}
      backTo="/"
      footer={
        <Button type="submit" form={formId} variant="primary" block className="h-12" disabled={busy} data-testid="to-clubs">
          {busy ? t('common.working') : t('newGame.next')}
        </Button>
      }
    >
      <form id={formId} onSubmit={(e) => void onSubmit(e)} className="flex flex-col gap-5" noValidate>
        {customPack && (
          <p className="rounded-xl bg-good/15 px-3 py-2 text-[13px] text-good" data-testid="new-pack">
            {t('newGame.pack', { name: customPack.name })}
          </p>
        )}
        <div>
          <label htmlFor={nameId} className="mb-1.5 block text-sm text-muted">
            {t('newGame.managerName')}
          </label>
          <input
            id={nameId}
            className={inputClass}
            value={name}
            maxLength={MAX_NAME}
            autoComplete="off"
            enterKeyHint="done"
            placeholder={t('newGame.managerPlaceholder')}
            aria-invalid={problem === 'name'}
            onChange={(e) => setName(e.target.value)}
            data-testid="manager-name"
          />
          {problem === 'name' && <p className="mt-1.5 text-sm text-danger">{t('newGame.nameRequired')}</p>}
        </div>

        <div>
          <label htmlFor={seedId} className="mb-1.5 block text-sm text-muted">
            {t('newGame.seed')}
          </label>
          <div className="flex gap-2">
            <input
              id={seedId}
              className={`${inputClass} min-w-0 flex-1 font-mono`}
              value={seed}
              maxLength={MAX_SEED}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              aria-invalid={problem === 'seed'}
              onChange={(e) => setSeed(e.target.value)}
              data-testid="seed"
            />
            <Button className="h-12 shrink-0" onClick={() => setSeed(randomSeed())}>
              {t('newGame.randomSeed')}
            </Button>
          </div>
          {problem === 'seed' && <p className="mt-1.5 text-sm text-danger">{t('newGame.seedRequired')}</p>}
          <p className="mt-2 text-sm text-muted">{t('newGame.seedHint')}</p>
        </div>
      </form>
    </Screen>
  );
}
