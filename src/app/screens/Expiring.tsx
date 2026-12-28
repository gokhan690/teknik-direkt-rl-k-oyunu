import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { CatalogView, ExpiringRow } from '../../engine';
import { formatDate, formatMoney } from '../i18n/format';
import { useGame, useQuery } from '../store';
import { Chip, OvrBadge, PosCell } from '../ui/badges';
import { Button } from '../ui/Button';
import { ContractForm } from '../ui/ContractForm';
import { Sheet } from '../ui/Sheet';
import { joinName } from '../ui/ShortName';
import { Loading, SubHeader } from '../ui/SubHeader';

/** Yenileme görüşmesi alt sayfası: oyuncu ekranı ve biten sözleşmeler listesi ortak kullanır. */
export function RenewSheet({ playerId, onClose, onRenewed }: { playerId: number | null; onClose: () => void; onRenewed: () => void }) {
  const { t } = useTranslation();
  const cmd = useGame((s) => s.cmd);
  const player = useQuery('player', { id: playerId ?? 0 }, playerId !== null);
  return (
    <Sheet open={playerId !== null} title={player ? `${t('player.renew')} · ${joinName(player.first, player.last)}` : t('player.renew')} onClose={onClose}>
      {playerId !== null && !player && <Loading />}
      {playerId !== null && player?.renewal && (
        <ContractForm
          key={playerId}
          initial={player.renewal.ask}
          demand={player.renewal.demand}
          low={player.renewal.wageLow}
          byRole={player.renewal.byRole}
          value={player.value}
          submitLabel={t('contract.propose')}
          onSubmit={(terms) => cmd('renewContract', { playerId, terms }, { quiet: true })}
          cost={{ player: playerId }}
          onAccepted={onRenewed}
          onWalkedAway={onClose}
        />
      )}
    </Sheet>
  );
}

/** Bırakma: beklemek bedelsizdir; hemen göndermenin fesih bedeli gösterilir ve ayrıca onaylanır. */
function ReleaseSheet({ row, onClose, onReleased }: { row: ExpiringRow | null; onClose: () => void; onReleased: () => void }) {
  const { t } = useTranslation();
  const cmd = useGame((s) => s.cmd);
  const busy = useGame((s) => s.busy);
  const player = useQuery('player', { id: row?.player.id ?? 0 }, row !== null);
  const name = row ? joinName(row.player.first, row.player.last) : '';
  return (
    <Sheet open={row !== null} title={name} onClose={onClose}>
      {row && (
        <div className="flex flex-col gap-3 pb-2" data-testid="expiring-release-sheet">
          <p className="text-[15px] leading-snug">{t('expiring.wait', { date: formatDate(t, row.end) })}</p>
          <Button variant="primary" block className="h-12" onClick={onClose} data-testid="expiring-release-wait">
            {t('expiring.waitButton')}
          </Button>
          {player?.renewal && (
            <>
              <p className="text-[13px] leading-snug text-muted">{t('expiring.releaseHint', { cost: formatMoney(t, player.renewal.releaseCost) })}</p>
              <Button
                variant="danger"
                block
                className="h-12"
                disabled={busy}
                onClick={() => void cmd('releasePlayer', { playerId: row.player.id }).then((result) => { if (result !== undefined) onReleased(); })}
                data-testid="expiring-release-now"
              >
                {t('expiring.releaseNow', { cost: formatMoney(t, player.renewal.releaseCost) })}
              </Button>
            </>
          )}
        </div>
      )}
    </Sheet>
  );
}

function Row({ row, catalog, loaned, onRenew, onOption, onRelease }: {
  row: ExpiringRow;
  catalog: CatalogView;
  /** Başka kulüpte kiralık: dönene kadar görüşme yapılamaz. */
  loaned: boolean;
  onRenew: () => void;
  onOption: () => void;
  onRelease: () => void;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const busy = useGame((s) => s.busy);
  const p = row.player;
  const open = !row.leaving && !loaned;
  const note = row.leaving ? 'leaving' : loaned ? 'loaned' : row.cooldown ? 'cooldown' : null;
  return (
    <li className="rounded-xl border border-line bg-surface" data-testid="expiring-row">
      <button
        type="button"
        onClick={() => navigate(`/game/player/${p.id}`)}
        className="flex min-h-14 w-full items-center gap-2 px-3 pt-2 text-left active:bg-surface-2"
        data-testid="expiring-player"
      >
        <PosCell pos={p.positions[0]!} also={p.also} catalog={catalog} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold">{joinName(p.first, p.last)}</span>
          <span className="line-clamp-2 text-[12px] leading-tight text-muted">{t(loaned ? 'expiring.aboutLoaned' : 'expiring.about', { age: p.age, role: t(`squadRole.${row.role}`), rank: row.rank })}</span>
        </span>
        <OvrBadge value={p.ovr} hi={p.ovrHi} />
      </button>
      <p className="flex items-baseline justify-between gap-2 px-3 pt-1 pb-2 text-[13px] tabular-nums">
        <span className="shrink-0 text-muted">{t('expiring.wage')}</span>
        <span className="min-w-0 text-right" data-testid="expiring-wage">
          {t('expiring.wageStep', { wage: formatMoney(t, row.wage), demand: formatMoney(t, row.demand) })}
        </span>
      </p>
      {note !== null && (
        <p className="flex items-start gap-2 px-3 pb-2 text-[12px] leading-snug text-warn" data-testid="expiring-note" data-kind={note}>
          <Chip tone="warn">{t(`expiring.chip.${note}`)}</Chip>
          <span className="min-w-0">{t(`expiring.note.${note}`)}</span>
        </p>
      )}
      {open && (
        <div className="flex gap-2 px-3 pb-3">
          <Button variant="primary" className="min-w-0 flex-1 px-2 text-[15px]" disabled={row.cooldown || busy} onClick={onRenew} data-testid="expiring-renew">
            {t('expiring.renew')}
          </Button>
          {row.option > 0 && (
            <Button className="min-w-0 flex-1 px-2 text-[15px]" disabled={busy} onClick={onOption} data-testid="expiring-option">
              {t('expiring.option', { count: row.option })}
            </Button>
          )}
          <Button className="shrink-0 px-4 text-[15px]" disabled={busy} onClick={onRelease} data-testid="expiring-release">
            {t('expiring.release')}
          </Button>
        </div>
      )}
    </li>
  );
}

/** Biten sözleşmeler: sözleşmesi bu sezon biten oyuncular güç sırasıyla; hiçbiri kendiliğinden yenilenmez. */
export function Expiring() {
  const { t } = useTranslation();
  const view = useQuery('expiring', {});
  const catalog = useQuery('catalog');
  const clubId = useGame((s) => s.shell?.club.id);
  const cmd = useGame((s) => s.cmd);
  const [renewId, setRenewId] = useState<number | null>(null);
  const [releaseId, setReleaseId] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const nameOf = (id: number | null) => {
    const row = view?.rows.find((r) => r.player.id === id);
    return row ? joinName(row.player.first, row.player.last) : '';
  };

  return (
    <div className="pb-4" data-testid="expiring">
      <SubHeader title={t('expiring.title')} />
      {!view || !catalog ? (
        <Loading />
      ) : (
        <div className="flex flex-col gap-3 p-3">
          {notice !== null && (
            // Liste kaydırılmışken de sonuç görünsün: bildirim başlığın altında durur.
            <div className="sticky top-14 z-10 rounded-xl bg-bg">
              <p role="status" className="rounded-xl border border-accent/50 bg-accent/10 px-3 py-2 text-sm" data-testid="expiring-notice">
                {notice}
              </p>
            </div>
          )}
          {view.rows.length === 0 ? (
            <p className="px-4 py-8 text-center text-muted" data-testid="expiring-empty">{t('expiring.empty')}</p>
          ) : (
            <>
              <div className={`rounded-xl border px-3 py-2 ${view.after < view.squad ? 'border-warn/50 bg-warn/10' : 'border-line bg-surface'}`} data-testid="expiring-summary">
                {view.after < view.squad && <p className="mb-0.5 text-[15px] font-semibold">{t('expiring.summary', { squad: view.squad, after: view.after })}</p>}
                {view.after < view.squad && view.back > 0 && <p className="text-[12px] leading-snug text-muted" data-testid="expiring-back">{t('expiring.back', { count: view.back })}</p>}
                {view.after < view.squad && view.gone > 0 && <p className="text-[12px] leading-snug text-muted" data-testid="expiring-gone">{t('expiring.gone', { count: view.gone })}</p>}
                <p className="text-[12px] leading-snug text-muted">{t('expiring.hint')}</p>
              </div>
              <ul className="flex flex-col gap-2">
                {view.rows.map((row) => (
                  <Row
                    key={row.player.id}
                    row={row}
                    catalog={catalog}
                    loaned={row.player.club?.id !== clubId}
                    onRenew={() => { setNotice(null); setRenewId(row.player.id); }}
                    onOption={() => {
                      const name = joinName(row.player.first, row.player.last);
                      void cmd('extendOption', { playerId: row.player.id }).then((r) => { if (r !== undefined) setNotice(t('expiring.optionUsed', { name, count: row.option })); });
                    }}
                    onRelease={() => { setNotice(null); setReleaseId(row.player.id); }}
                  />
                ))}
              </ul>
            </>
          )}
        </div>
      )}
      <RenewSheet
        playerId={renewId}
        onClose={() => setRenewId(null)}
        onRenewed={() => {
          setNotice(t('expiring.renewed', { name: nameOf(renewId) }));
          setRenewId(null);
        }}
      />
      <ReleaseSheet
        row={view?.rows.find((r) => r.player.id === releaseId) ?? null}
        onClose={() => setReleaseId(null)}
        onReleased={() => {
          setNotice(t('expiring.released', { name: nameOf(releaseId) }));
          setReleaseId(null);
        }}
      />
    </div>
  );
}
