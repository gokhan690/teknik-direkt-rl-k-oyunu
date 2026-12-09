import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { ClubChoice } from '../../engine';
import { formatMoney } from '../i18n/format';
import { useGame } from '../store';
import { ClubBadge, Stars } from '../ui/badges';
import { Button } from '../ui/Button';
import { Screen } from '../ui/Screen';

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

/** Yeni oyun: önce menajer adı ve dünya tohumu, sonra o tohumdan çıkan kulüplerden biri seçilir. */
export function NewGame() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const newGame = useGame((s) => s.newGame);
  const cmd = useGame((s) => s.cmd);
  const busy = useGame((s) => s.busy);
  const [name, setName] = useState('');
  const [seed, setSeed] = useState(randomSeed);
  const [problem, setProblem] = useState<'name' | 'seed' | null>(null);
  const [clubs, setClubs] = useState<ClubChoice[] | null>(null);
  const [clubId, setClubId] = useState<number | null>(null);
  const nameId = useId();
  const seedId = useId();
  const formId = useId();

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (name.trim() === '') return setProblem('name');
    if (seed.trim() === '') return setProblem('seed');
    setProblem(null);
    const list = await cmd('previewClubs', { seed });
    if (list) {
      setClubs(list);
      setClubId(null);
    }
  };

  const onStart = async () => {
    if (clubId === null) return;
    if (await newGame(seed, name, clubId)) {
      // Kayıtların tarayıcı tarafından kendiliğinden silinmemesi için kalıcı depolama istenir.
      void navigator.storage?.persist?.();
      navigate('/game', { replace: true });
    }
  };

  const inputClass =
    'h-12 w-full rounded-xl border border-line bg-surface px-3 text-base text-ink placeholder:text-muted focus:border-accent focus:outline-none';

  if (clubs !== null) {
    const tiers = [...new Set(clubs.map((c) => c.tier))].sort((a, b) => a - b);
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
        {tiers.map((tier) => {
          const list = clubs.filter((c) => c.tier === tier).sort((a, b) => b.rep - a.rep || a.id - b.id);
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
                          {t('newGame.clubMeta', { city: club.city, stadium: club.stadium.toLocaleString('tr'), balance: formatMoney(t, club.balance) })}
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
