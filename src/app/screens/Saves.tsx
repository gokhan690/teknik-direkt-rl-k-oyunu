import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { SlotInfo } from '../../worker/protocol';
import { formatBytes, formatDate, formatTimestamp } from '../i18n/format';
import { isNative, shareFile } from '../native';
import { useGame } from '../store';
import { Button } from '../ui/Button';
import { ListCard, ListRow } from '../ui/ListRow';
import { Screen } from '../ui/Screen';
import { Sheet } from '../ui/Sheet';

/** Baytları dosya olarak indirir. */
function downloadBytes(fileName: string, bytes: Uint8Array): void {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/gzip' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function Saves() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const slots = useGame((s) => s.slots);
  const slotsLoaded = useGame((s) => s.slotsLoaded);
  const busy = useGame((s) => s.busy);
  const hasGame = useGame((s) => s.shell !== null);
  const refreshSlots = useGame((s) => s.refreshSlots);
  const loadGame = useGame((s) => s.loadGame);
  const deleteSlot = useGame((s) => s.deleteSlot);
  const exportSlot = useGame((s) => s.exportSlot);
  const importSave = useGame((s) => s.importSave);
  const setError = useGame((s) => s.setError);

  const [selected, setSelected] = useState<SlotInfo | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void refreshSlots();
  }, [refreshSlots]);

  const closeSheet = () => {
    setSelected(null);
    setConfirmDelete(false);
  };

  const slotName = (slot: SlotInfo) => (slot.kind === 'auto' ? t('saves.auto') : slot.name);

  const onLoad = async (slot: SlotInfo) => {
    closeSheet();
    if (await loadGame(slot.id)) navigate('/game');
  };

  const onExport = async (slot: SlotInfo) => {
    closeSheet();
    const file = await exportSlot(slot.id);
    if (file) {
      if (isNative()) await shareFile(file.fileName, file.bytes, t('saves.export'));
      else downloadBytes(file.fileName, file.bytes);
      setNotice(t('saves.exportDone', { file: file.fileName }));
    }
  };

  const onDelete = async (slot: SlotInfo) => {
    closeSheet();
    await deleteSlot(slot.id);
  };

  const onImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    let bytes: Uint8Array;
    try {
      bytes = new Uint8Array(await file.arrayBuffer());
    } catch {
      setError({ code: 'client.fileRead', params: {} });
      return;
    }
    const slot = await importSave(bytes);
    if (slot) setNotice(t('saves.importDone', { name: slot.name }));
  };

  return (
    <Screen
      title={t('saves.title')}
      backTo={hasGame ? '/game/club' : '/'}
      footer={
        <>
          <input
            ref={fileInput}
            type="file"
            accept=".tdsave,application/gzip,application/json"
            className="hidden"
            onChange={(e) => void onImport(e)}
            data-testid="import-input"
          />
          <Button block className="h-12" disabled={busy} onClick={() => fileInput.current?.click()}>
            {t('saves.import')}
          </Button>
        </>
      }
    >
      {notice !== null && (
        <p role="status" className="mb-3 rounded-xl border border-line bg-surface-2 px-3 py-2 text-sm" data-testid="notice">
          {notice}
        </p>
      )}

      {slotsLoaded && slots.length === 0 ? (
        <div className="pt-10 text-center">
          <p className="font-medium">{t('saves.empty')}</p>
          <p className="mt-2 text-sm text-muted">{t('saves.emptyHint')}</p>
        </div>
      ) : (
        <ListCard>
          {slots.map((slot) => (
            <ListRow
              key={slot.id}
              testId="slot"
              title={slotName(slot)}
              subtitle={`${slot.managerName} · ${formatDate(t, slot.date)}`}
              trailing={formatBytes(slot.sizeBytes, i18n.language)}
              chevron
              onClick={() => setSelected(slot)}
            />
          ))}
        </ListCard>
      )}

      <Sheet open={selected !== null} title={selected ? slotName(selected) : ''} onClose={closeSheet}>
        {selected && (
          <div className="flex flex-col gap-3">
            <div className="text-sm text-muted">
              <p>{`${selected.managerName} · ${formatDate(t, selected.date, 'long')}`}</p>
              {selected.club !== '' && (
                <p>{t('saves.clubLine', { club: selected.club, season: t('common.seasonLong', { from: selected.season, to: (selected.season + 1) % 100 }) })}</p>
              )}
              <p>{t('saves.seed', { seed: selected.seed })}</p>
              <p>{t('saves.updated', { when: formatTimestamp(selected.updatedAt, i18n.language) })}</p>
            </div>
            {confirmDelete ? (
              <>
                <p className="text-sm">{t('saves.deleteConfirm')}</p>
                <Button variant="danger" block className="h-12" onClick={() => void onDelete(selected)} data-testid="slot-delete-confirm">
                  {t('common.delete')}
                </Button>
                <Button block className="h-12" onClick={() => setConfirmDelete(false)}>
                  {t('common.cancel')}
                </Button>
              </>
            ) : (
              <>
                <Button variant="primary" block className="h-12" onClick={() => void onLoad(selected)} data-testid="slot-load">
                  {t('common.load')}
                </Button>
                <Button block className="h-12" onClick={() => void onExport(selected)} data-testid="slot-export">
                  {t('saves.export')}
                </Button>
                <Button variant="danger" block className="h-12" onClick={() => setConfirmDelete(true)} data-testid="slot-delete">
                  {t('common.delete')}
                </Button>
              </>
            )}
          </div>
        )}
      </Sheet>
    </Screen>
  );
}
