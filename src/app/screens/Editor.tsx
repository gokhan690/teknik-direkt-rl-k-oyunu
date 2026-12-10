import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { DataPack, PackNation } from '../../engine';
import { isNative, shareFile } from '../native';
import { useGame } from '../store';
import { usePrefs } from '../store/prefs';
import { Button } from '../ui/Button';
import { CheckRow } from '../ui/CheckRow';
import { ListCard, ListRow } from '../ui/ListRow';
import { parseCities, parseList } from '../ui/packText';
import { Screen } from '../ui/Screen';

const inputClass =
  'h-11 w-full min-w-0 rounded-xl border border-line bg-surface px-3 text-[15px] text-ink placeholder:text-muted focus:border-accent focus:outline-none';
const areaClass =
  'min-h-28 w-full rounded-xl border border-line bg-surface p-3 text-[14px] leading-snug text-ink focus:border-accent focus:outline-none';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex min-w-0 flex-1 flex-col gap-1">
      <span className="text-[12px] text-muted">{label}</span>
      {children}
    </label>
  );
}

function NumberField({ label, value, onChange, testId }: { label: string; value: number; onChange: (value: number) => void; testId?: string }) {
  return (
    <Field label={label}>
      <input
        className={inputClass}
        inputMode="decimal"
        value={String(value)}
        onChange={(e) => {
          const n = Number(e.target.value.replace(',', '.'));
          if (Number.isFinite(n)) onChange(n);
        }}
        data-testid={testId}
      />
    </Field>
  );
}

/** Veri paketi editörü: ülke, lig ve ad havuzlarını düzenler; paket doğrulanır, dışa/içe aktarılır, yeni oyunda kullanılır. */
export function Editor() {
  const { t } = useTranslation();
  const cmd = useGame((s) => s.cmd);
  const busy = useGame((s) => s.busy);
  const setError = useGame((s) => s.setError);
  const saved = usePrefs((p) => p.pack);
  const usePack = usePrefs((p) => p.usePack);
  const setPrefs = usePrefs((p) => p.set);
  const setPack = usePrefs((p) => p.setPack);
  const [pack, setDraft] = useState<DataPack | null>(saved);
  const [open, setOpen] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (pack !== null) return;
    let alive = true;
    void cmd('defaultPack', {}).then((base) => {
      if (alive && base) setDraft({ ...structuredClone(base), id: 'custom', name: t('editor.defaultName') });
    });
    return () => {
      alive = false;
    };
  }, [pack, cmd, t]);

  if (pack === null) return <Screen title={t('editor.title')} backTo="/">{null}</Screen>;

  const change = (next: DataPack) => {
    setDraft(next);
    setDirty(true);
    setNotice(null);
  };
  const changeNation = (index: number, patch: Partial<PackNation>) =>
    change({ ...pack, nations: pack.nations.map((n, i) => (i === index ? { ...n, ...patch } : n)) });

  const check = async (candidate: unknown): Promise<boolean> => {
    const stats = await cmd('checkPack', { pack: candidate });
    if (!stats) return false;
    setNotice(t('editor.valid', { nations: stats.playable, leagues: stats.leagues, clubs: stats.clubs }));
    return true;
  };
  const onSave = async () => {
    if (await check(pack)) {
      setPack(pack);
      setPrefs({ usePack: true });
      setDirty(false);
    }
  };
  const onExport = async () => {
    const bytes = new TextEncoder().encode(JSON.stringify(pack, null, 1));
    const fileName = `${pack.id}.tdpack.json`;
    if (isNative()) return shareFile(fileName, bytes, t('editor.export'));
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };
  const onImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    let raw: unknown;
    try {
      raw = JSON.parse(await file.text());
    } catch {
      setError({ code: 'pack.invalid', params: { path: 'JSON' } });
      return;
    }
    if (await check(raw)) {
      setDraft(raw as DataPack);
      setOpen(null);
      setDirty(true);
    }
  };
  const onReset = () => {
    setPack(null);
    setDraft(null);
    setOpen(null);
    setDirty(false);
    setNotice(t('editor.resetDone'));
  };

  const nation = open === null ? null : (pack.nations[open] ?? null);
  const footer = (
    <div className="flex gap-2">
      {nation && (
        <Button className="h-12 shrink-0" onClick={() => setOpen(null)} data-testid="editor-back">
          {t('common.back')}
        </Button>
      )}
      <Button variant="primary" block className="h-12" disabled={busy || !dirty} onClick={() => void onSave()} data-testid="editor-save">
        {t('editor.save')}
      </Button>
    </div>
  );

  if (nation && open !== null) {
    return (
      <Screen title={nation.name} footer={footer}>
        <div className="flex flex-col gap-4" data-testid="editor-nation">
          {notice && <p role="status" className="rounded-xl bg-accent/15 px-3 py-2 text-[13px] text-accent" data-testid="editor-notice">{notice}</p>}
          <div className="flex gap-2">
            <Field label={t('editor.nationName')}>
              <input className={inputClass} value={nation.name} maxLength={60} onChange={(e) => changeNation(open, { name: e.target.value })} data-testid="editor-nation-name" />
            </Field>
            <div className="w-20 shrink-0">
              <Field label={t('editor.code')}>
                <input className={inputClass} value={nation.code} maxLength={3} onChange={(e) => changeNation(open, { code: e.target.value.toUpperCase() })} />
              </Field>
            </div>
          </div>
          <div className="flex items-end gap-2">
            <NumberField label={t('editor.wealth')} value={nation.wealth} onChange={(wealth) => changeNation(open, { wealth })} />
            <NumberField label={t('editor.foreignLimit')} value={nation.foreignLimit} onChange={(v) => changeNation(open, { foreignLimit: Math.round(v) })} />
          </div>
          {nation.leagues.map((league, li) => {
            const patch = (p: Partial<typeof league>) => changeNation(open, { leagues: nation.leagues.map((l, i) => (i === li ? { ...l, ...p } : l)) });
            return (
              <section key={li} className="flex flex-col gap-2 rounded-xl border border-line bg-surface-2 p-3" data-testid="editor-league">
                <h2 className="text-[13px] font-semibold text-muted">{t('editor.tier', { tier: li + 1 })}</h2>
                <div className="flex gap-2">
                  <Field label={t('editor.leagueName')}>
                    <input className={inputClass} value={league.name} maxLength={60} onChange={(e) => patch({ name: e.target.value })} data-testid="editor-league-name" />
                  </Field>
                  <div className="w-24 shrink-0">
                    <Field label={t('editor.leagueShort')}>
                      <input className={inputClass} value={league.short} maxLength={8} onChange={(e) => patch({ short: e.target.value })} />
                    </Field>
                  </div>
                </div>
                <div className="flex items-end gap-2">
                  <NumberField label={t('editor.clubs')} value={league.clubs} onChange={(v) => patch({ clubs: Math.round(v) })} testId="editor-league-clubs" />
                  <NumberField label={t('editor.repTop')} value={league.repTop} onChange={(v) => patch({ repTop: Math.round(v) })} />
                  <NumberField label={t('editor.repBottom')} value={league.repBottom} onChange={(v) => patch({ repBottom: Math.round(v) })} />
                </div>
              </section>
            );
          })}
          <Field label={t('editor.clubWords', { count: nation.clubWords.length })}>
            <textarea className={areaClass} defaultValue={nation.clubWords.join(', ')} onBlur={(e) => changeNation(open, { clubWords: parseList(e.target.value) })} data-testid="editor-words" />
          </Field>
          <Field label={t('editor.cities', { count: nation.cities.length })}>
            <textarea
              className={areaClass}
              defaultValue={nation.cities.map((c) => `${c.name}; ${c.pop}`).join('\n')}
              onBlur={(e) => changeNation(open, { cities: parseCities(e.target.value) })}
            />
          </Field>
          <Field label={t('editor.firstNames', { count: nation.firstNames.length })}>
            <textarea className={areaClass} defaultValue={nation.firstNames.join(', ')} onBlur={(e) => changeNation(open, { firstNames: parseList(e.target.value) })} />
          </Field>
          <Field label={t('editor.lastNames', { count: nation.lastNames.length })}>
            <textarea className={areaClass} defaultValue={nation.lastNames.join(', ')} onBlur={(e) => changeNation(open, { lastNames: parseList(e.target.value) })} />
          </Field>
          <p className="text-[12px] leading-snug text-muted">{t('editor.fictionNote')}</p>
        </div>
      </Screen>
    );
  }

  return (
    <Screen title={t('editor.title')} backTo="/" footer={footer}>
      <div className="flex flex-col gap-4" data-testid="editor">
        <p className="text-[13px] leading-snug text-muted">{t('editor.intro')}</p>
        {notice && <p role="status" className="rounded-xl bg-accent/15 px-3 py-2 text-[13px] text-accent" data-testid="editor-notice">{notice}</p>}
        <Field label={t('editor.packName')}>
          <input className={inputClass} value={pack.name} maxLength={60} onChange={(e) => change({ ...pack, name: e.target.value })} data-testid="editor-pack-name" />
        </Field>
        <CheckRow checked={usePack && saved !== null} onChange={(checked) => setPrefs({ usePack: checked && saved !== null })} testId="editor-use">
          {t('editor.use')}
        </CheckRow>
        <ListCard>
          {pack.nations.map((n, i) => (
            <ListRow
              key={i}
              title={n.name}
              subtitle={t('editor.nationLine', { leagues: n.leagues.length, clubs: n.leagues.reduce((sum, l) => sum + l.clubs, 0) })}
              onClick={() => setOpen(i)}
              chevron
              testId="editor-nation-row"
            />
          ))}
        </ListCard>
        <div className="flex gap-2">
          <Button block className="h-12" onClick={() => void onExport()} data-testid="editor-export">
            {t('editor.export')}
          </Button>
          <Button block className="h-12" onClick={() => fileInput.current?.click()}>
            {t('editor.import')}
          </Button>
        </div>
        <input ref={fileInput} type="file" accept=".json,application/json" className="hidden" onChange={(e) => void onImport(e)} data-testid="editor-import" />
        <Button block className="h-12" disabled={saved === null && !dirty} onClick={onReset} data-testid="editor-reset">
          {t('editor.reset')}
        </Button>
      </div>
    </Screen>
  );
}
