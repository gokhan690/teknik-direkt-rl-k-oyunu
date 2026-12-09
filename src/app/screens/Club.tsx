import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useGame } from '../store';
import { Button } from '../ui/Button';
import { ListCard, ListRow } from '../ui/ListRow';

export function Club() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const shell = useGame((s) => s.shell);
  const debug = useGame((s) => s.debug);
  const busy = useGame((s) => s.busy);
  const saveGame = useGame((s) => s.saveGame);
  const closeGame = useGame((s) => s.closeGame);
  const wantDebug = useGame((s) => s.wantDebug);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    void wantDebug();
  }, [wantDebug]);

  if (!shell) return null;

  const onSave = async () => {
    const slot = await saveGame();
    if (slot) setNotice(t('club.saved', { name: slot.name }));
  };

  const onMenu = async () => {
    await closeGame();
    navigate('/', { replace: true });
  };

  return (
    <div className="flex flex-col gap-5 p-4">
      <section>
        <h2 className="mb-2 text-sm font-semibold text-muted">{t('club.saveSection')}</h2>
        <div className="flex flex-col gap-3">
          {notice !== null && (
            <p role="status" className="rounded-xl border border-line bg-surface-2 px-3 py-2 text-sm" data-testid="notice">
              {notice}
            </p>
          )}
          <Button variant="secondary" block className="h-12" disabled={busy} onClick={() => void onSave()} data-testid="save-new">
            {t('club.saveNew')}
          </Button>
          <Button block className="h-12" onClick={() => navigate('/saves')} data-testid="manage-saves">
            {t('club.manageSaves')}
          </Button>
          <Button block className="h-12" disabled={busy} onClick={() => void onMenu()} data-testid="to-menu">
            {t('club.toMenu')}
          </Button>
          <p className="text-center text-xs text-muted">{t('club.toMenuHint')}</p>
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-muted">{t('club.diagnostics')}</h2>
        <ListCard>
          <ListRow title={t('club.seed')} trailing={<span className="font-mono" data-testid="seed-value">{shell.seed}</span>} />
          <ListRow
            title={t('club.stateHash')}
            subtitle={
              <span className="font-mono text-xs" data-testid="state-hash">
                {debug?.stateHash ?? '…'}
              </span>
            }
          />
          <ListRow title={t('club.schema')} trailing={debug ? `v${debug.schemaVersion}` : '…'} />
          <ListRow title={t('club.engine')} trailing={debug?.engineVersion ?? '…'} />
          <ListRow title={t('club.queued')} trailing={debug?.queuedEvents ?? '…'} />
        </ListCard>
        <p className="mt-2 text-xs text-muted">{t('club.hashHint')}</p>
      </section>
    </div>
  );
}
