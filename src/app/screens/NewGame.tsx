import { useEffect, useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { ClubChoice, WorldPreview } from '../../engine';
import { formatMoney, formatNumber } from '../i18n/format';
import { usePrefs } from '../store/prefs';
import { useGame } from '../store';
import { ClubBadge, Stars } from '../ui/badges';
import { Button } from '../ui/Button';
import { CheckRow } from '../ui/CheckRow';
import { Screen } from '../ui/Screen';
import { Sheet } from '../ui/Sheet';
import { Segment } from '../ui/Tabs';

/** Bir ülkenin oyundaki yeri: kapalı, yalnız kıta kupası rakibi (hafif model), hızlı sonuç, tam motor. */
type LeagueMode = 'off' | 'cups' | 'quick' | 'full';
const MODES = ['off', 'cups', 'quick', 'full'] as const;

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
  const [outcome, setOutcome] = useState<WorldOutcome | null>(null);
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

  // Dünya seçiminin sonucu her değişiklikte motordan yeniden hesaplanır (kulüp sayısı, kıta kupalarının biçimi).
  useEffect(() => {
    if (clubs === null) return;
    let stale = false;
    const all = [...new Set(clubs.map((c) => c.nation))];
    const own = clubs.find((c) => c.id === clubId)?.nation ?? nation;
    const modeOf = (n: number): LeagueMode => (n === own ? 'full' : (modes[n] ?? 'quick'));
    const loaded = all.filter((n) => modeOf(n) === 'quick' || modeOf(n) === 'full');
    const background = all.filter((n) => modeOf(n) === 'cups');
    void (async () => {
      const current = await cmd('previewWorld', { pack, nations: loaded, background, light: pool }, { quiet: true });
      const solo = await cmd('previewWorld', { pack, nations: [own], background: all.filter((n) => n !== own), light: true }, { quiet: true });
      const off = await cmd('previewWorld', { pack, nations: [own], background: [], light: false }, { quiet: true });
      if (!stale && current && solo && off) setOutcome({ current, solo, off });
    })();
    return () => {
      stale = true;
    };
  }, [clubs, clubId, nation, modes, pool, pack, cmd]);

  const onStart = async () => {
    if (clubId === null || clubs === null) return;
    const own = clubs.find((c) => c.id === clubId)!.nation;
    const all = [...new Set(clubs.map((c) => c.nation))];
    const modeOf = (n: number): LeagueMode => (n === own ? 'full' : (modes[n] ?? 'quick'));
    const loaded = all.filter((n) => modeOf(n) === 'quick' || modeOf(n) === 'full');
    const active = all.filter((n) => modeOf(n) === 'full');
    const background = all.filter((n) => modeOf(n) === 'cups');
    if (await newGame(seed, name, clubId, loaded, active, pack, background, pool)) {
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
    const own = clubs.find((c) => c.id === clubId)?.nation ?? nation;
    const modeOf = (n: number): LeagueMode => (n === own ? 'full' : (modes[n] ?? 'quick'));
    const count = (mode: LeagueMode) => nations.filter((n) => modeOf(n.id) === mode).length;
    /** Hazır seçeneğin tek satırlık sonucu: kulüp sayısı ve üç kupanın takım × maç biçimi. */
    const resultLine = (preview: WorldPreview | undefined) => {
      if (!preview) return '';
      if (preview.cups.length === 0) return t('newGame.worldResultNone', { clubs: preview.clubs });
      return t('newGame.worldResult', { clubs: preview.clubs, cups: preview.cups.map((c) => t('newGame.worldResultCup', { teams: c.teams, matches: c.matches })).join(' · ') });
    };
    const current = outcome?.current;
    const europeOn = current ? current.cups.length > 0 : nations.length - count('off') >= EUROPE_MIN_NATIONS;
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
                  className={`min-h-11 truncate rounded-xl border px-2 text-[14px] ${n.id === nation ? 'border-accent bg-accent/10 font-semibold text-accent' : 'border-line bg-surface'}`}
                >
                  {n.name}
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
                          {t(cup.ties > 0 ? 'newGame.worldCupQual' : 'newGame.worldCup', { name: t(`cup.name.${CONT_KINDS[i]!}`), teams: cup.teams, matches: cup.matches, ties: cup.ties })}
                        </li>
                      ))}
                    </ul>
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
                {nations.map((n) => (
                  <div key={n.id} data-testid="world-nation">
                    <p className="mb-1 text-[14px]">
                      {n.name}
                      {n.id === own && <span className="text-muted"> · {t('newGame.worldOwn')}</span>}
                    </p>
                    {n.id !== own && (
                      <Segment
                        label={n.name}
                        value={modeOf(n.id)}
                        onChange={(mode) => setModes((m) => ({ ...m, [n.id]: mode }))}
                        options={MODES.map((value) => ({ value, label: t(`newGame.mode.${value}`) }))}
                      />
                    )}
                  </div>
                ))}
                <Button
                  block
                  className="min-h-12"
                  onClick={() => {
                    setModes(Object.fromEntries(nations.map((n) => [n.id, 'cups' as LeagueMode])));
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
          <p className="rounded-xl bg-accent/15 px-3 py-2 text-[13px] text-accent" data-testid="new-pack">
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
