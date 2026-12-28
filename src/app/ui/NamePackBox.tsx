import { useRef, useState, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { NameMode } from '../../worker/protocol';
import { formatNumber } from '../i18n/format';
import { useGame } from '../store';
import { Button } from './Button';
import { Segment } from './Tabs';

/** Dosya boyutu üst sınırı (MB): motorun `NAME_PACK_MAX_BYTES` değeriyle aynı olmalıdır (`tests/boundary/isim-dagitim.test.ts` denetler). */
export const NAME_PACK_MAX_MB = 24;

/**
 * Ayarlar: gerçek isimler. Oyunla gelen paket hazırdır; kullanıcı isterse onun yerine kendi dosyasını yükler. Dosya cihazda saklanır, kayıtlara girmez; içerik güvenilmez veridir ve yalnız
 * metin düğümü olarak çizilir (burada hiç görüntülenmez, yalnız sayılar gösterilir). Mod cihaza özgüdür.
 */
export function NamePackBox() {
  const { t } = useTranslation();
  const names = useGame((s) => s.names);
  const busy = useGame((s) => s.busy);
  const loadNamePack = useGame((s) => s.loadNamePack);
  const removeNamePack = useGame((s) => s.removeNamePack);
  const setNameMode = useGame((s) => s.setNameMode);
  const [reading, setReading] = useState(false);
  const [note, setNote] = useState<{ key: string; params?: Record<string, number> } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const n = (value: number) => formatNumber(value);

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setNote(null);
    if (file.size > NAME_PACK_MAX_MB * 1024 * 1024) {
      setNote({ key: 'settings.names.tooLarge', params: { maxMb: NAME_PACK_MAX_MB } });
      return;
    }
    setReading(true);
    let parsed: unknown;
    try {
      parsed = JSON.parse(await file.text());
    } catch {
      setReading(false);
      setNote({ key: 'settings.names.badJson' });
      return;
    }
    const ok = await loadNamePack(parsed);
    setReading(false);
    if (ok) setNote({ key: 'settings.names.loaded' });
  };

  const present = names?.present === true;
  const builtIn = names?.builtIn === true;
  const mode: NameMode = names?.mode ?? 'fiction';
  const counts = names?.counts ?? null;
  const world = names?.world ?? null;
  const pair = (m: { matched: number; present: number }) => `${n(m.matched)}/${n(m.present)}`;

  return (
    <section data-testid="namepack">
      <h2 className="mb-2 text-sm font-semibold text-muted">{t('settings.names.title')}</h2>
      <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-3">
        <p className="text-sm text-muted">{t('settings.names.hint')}</p>

        <div>
          <p className="mb-1 text-sm">{t('settings.names.mode')}</p>
          <Segment
            label={t('settings.names.mode')}
            value={mode}
            onChange={(value: NameMode) => {
              if (value === 'real' && !present) return;
              if (value !== mode) void setNameMode(value);
            }}
            options={[
              { value: 'fiction', label: t('settings.names.modeFiction') },
              { value: 'real', label: t('settings.names.modeReal') },
            ]}
            testId="names-mode"
          />
          {names !== null && !present && <p className="mt-1 text-xs text-muted" data-testid="names-need-pack">{t('settings.names.modeNeedsPack')}</p>}
        </div>

        <div className="text-sm" data-testid="names-status">
          {present ? (
            <>
              <p data-testid={builtIn ? 'names-builtin' : 'names-own'}>{builtIn ? t('settings.names.builtIn') : names!.stamp ? t('settings.names.present', { stamp: names!.stamp }) : t('settings.names.presentNoStamp')}</p>
              {counts && (
                <p className="mt-1 text-muted" data-testid="names-counts">
                  {t(counts.stadiums > 0 ? 'settings.names.counts' : 'settings.names.countsNoStadium', {
                    players: n(counts.players), clubs: n(counts.clubs), coaches: n(counts.coaches), leagues: n(counts.leagues), cups: n(counts.cups), stadiums: n(counts.stadiums),
                  })}
                </p>
              )}
              {counts && counts.skipped > 0 && <p className="mt-1 text-muted">{t('settings.names.skipped', { n: n(counts.skipped) })}</p>}
              {world ? (
                <p className="mt-1 text-muted" data-testid="names-world">
                  {t('settings.names.world', {
                    players: pair(world.players), clubs: pair(world.clubs), coaches: pair(world.coaches), leagues: pair(world.leagues), stadiums: pair(world.stadiums),
                  })}
                </p>
              ) : (
                <p className="mt-1 text-muted">{t('settings.names.noWorld')}</p>
              )}
              <p className="mt-1 text-muted">{t('settings.names.unmatched')}</p>
              <p className="mt-1 text-muted">{t('settings.names.coachNote')}</p>
            </>
          ) : (
            <p>{t(names === null ? 'common.loading' : 'settings.names.none')}</p>
          )}
        </div>

        {note && (
          <p role="status" className="rounded-xl border border-line bg-surface-2 px-3 py-2 text-sm" data-testid="names-note">
            {t(note.key, note.params ?? {})}
          </p>
        )}

        <input
          ref={input}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => void onFile(e)}
          data-testid="names-input"
        />
        <Button block className="h-12" disabled={busy || reading} onClick={() => input.current?.click()} data-testid="names-pick">
          {reading ? t('settings.names.reading') : t('settings.names.pick')}
        </Button>
        {present && !builtIn &&
          (confirm ? (
            <div className="flex flex-col gap-2" data-testid="names-confirm">
              <p className="text-sm">{t('settings.names.removeAsk')}</p>
              <div className="flex gap-2">
                <Button
                  block
                  variant="danger"
                  className="h-12"
                  onClick={() => {
                    setConfirm(false);
                    setNote(null);
                    void removeNamePack();
                  }}
                  data-testid="names-remove-yes"
                >
                  {t('settings.names.removeYes')}
                </Button>
                <Button block className="h-12" onClick={() => setConfirm(false)} data-testid="names-remove-no">
                  {t('settings.names.removeNo')}
                </Button>
              </div>
            </div>
          ) : (
            <Button block variant="danger" className="h-12" disabled={busy} onClick={() => setConfirm(true)} data-testid="names-remove">
              {t('settings.names.remove')}
            </Button>
          ))}
      </div>
    </section>
  );
}
