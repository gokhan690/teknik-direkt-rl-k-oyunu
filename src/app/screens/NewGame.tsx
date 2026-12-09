import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useGame } from '../store';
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

export function NewGame() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const newGame = useGame((s) => s.newGame);
  const busy = useGame((s) => s.busy);
  const [name, setName] = useState('');
  const [seed, setSeed] = useState(randomSeed);
  const [problem, setProblem] = useState<'name' | 'seed' | null>(null);
  const nameId = useId();
  const seedId = useId();
  const formId = useId();

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (name.trim() === '') return setProblem('name');
    if (seed.trim() === '') return setProblem('seed');
    setProblem(null);
    if (await newGame(seed, name)) {
      // Kayıtların tarayıcı tarafından kendiliğinden silinmemesi için kalıcı depolama istenir.
      void navigator.storage?.persist?.();
      navigate('/game', { replace: true });
    }
  };

  const inputClass =
    'h-12 w-full rounded-xl border border-line bg-surface px-3 text-base text-ink placeholder:text-muted focus:border-accent focus:outline-none';

  return (
    <Screen
      title={t('newGame.title')}
      backTo="/"
      footer={
        <Button type="submit" form={formId} variant="primary" block className="h-12" disabled={busy} data-testid="start-game">
          {busy ? t('common.working') : t('newGame.start')}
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
