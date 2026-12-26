import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { PlayerView } from '../../engine';
import { formatDate, formatMoney } from '../i18n/format';
import { useGame } from '../store';
import { Button } from './Button';
import { DecisionSheet } from './OfferDecision';
import { Sheet } from './Sheet';

/** Çubukta tek satırlık not: düğmeyi kapatan neden, yoksa anlaşmayı zorlaştıran en önemli durum. */
function noteKey(player: PlayerView): string | null {
  const { deal, market } = player;
  if (deal.blocks.length > 0) return deal.blocks[0]!;
  if (deal.action === 'contract' || deal.action === 'offer') {
    if (market?.price?.notForSale) return 'loanOnly';
    if (market && !market.interested) return 'notInterested';
    if (market && market.euro > 0) return `euro${market.euro}`;
  }
  return null;
}

/**
 * Oyuncu ekranının sabit işlem çubuğu: "Devam et" şeridinin hemen üstüne yapışır, sekme değişse de sayfa kaysa da yerinde
 * durur. İşlemi ve düğmenin kapalı olma nedenini motor görünümü verir (`PlayerView.deal`); kapalı düğme gizlenmez.
 */
export function PlayerDealBar({ player, onRenew, onOffer, onPre, onView, onTransfer, onRecall, onRoom }: {
  player: PlayerView;
  onRenew: () => void;
  onOffer: () => void;
  onPre: () => void;
  onView: () => void;
  /** Kendi oyuncumuz: satış ve kiralık listesi, gelen teklifler. */
  onTransfer: () => void;
  /** Kiraya verdiğimiz oyuncu: erken geri çağırma onayı. */
  onRecall: () => void;
  /** Yabancı sınırı dolu: Kadro'yu yabancı süzgeciyle açar. */
  onRoom: () => void;
}) {
  const { t } = useTranslation();
  const { deal, market } = player;
  const { action, blocks, pre } = deal;
  const blocked = blocks.length > 0;
  const main = 'min-w-0 flex-1 px-2 text-[15px] leading-tight';

  let label = '';
  let value = '';
  if (action === 'renew') {
    label = t('player.untilShort');
    value = player.contract ? formatDate(t, player.contract.end) : '–';
  } else if (market && action !== 'option') {
    const closed = market.price?.notForSale != null;
    label = t(!player.club ? 'player.demandShort' : closed ? 'player.clubShort' : 'player.askShort');
    value = closed ? t('player.notForSaleShort') : player.club ? formatMoney(t, market.asking) : t('player.wagePerWeek', { wage: formatMoney(t, market.wageDemand) });
  }

  const note = noteKey(player);
  // İki düğme yan yana gelince sayı düğmelerin üstünde tek satıra iner.
  const pair = action === 'renew' || pre !== null;
  // Kiraya verilen oyuncuda sözleşme ve satış işlemi yapılamaz: çubukta tek işlem, geri çağırma durur.
  const { recall } = player;
  const buttons = {
    renew: (
      <>
        <Button variant="primary" className={main} disabled={blocked} onClick={onRenew} data-testid="renew">{t('player.renew')}</Button>
        <Button className={main} disabled={blocks.includes('loanedOut') || deal.leaves !== undefined} onClick={onTransfer} data-testid="own-transfer">
          {t('player.transferActions')}
          {deal.incoming.length > 0 && (
            <span className="min-w-5 shrink-0 rounded-full bg-danger px-1 text-center text-[12px] leading-5 font-bold text-bg" data-testid="own-offers-count">{deal.incoming.length}</span>
          )}
        </Button>
      </>
    ),
    option: (
      <Button variant="primary" className={main} disabled={blocked} onClick={onOffer} data-testid="buy-option">
        {player.loan && player.loan.option > 0 ? t('player.buyOption', { value: formatMoney(t, player.loan.option) }) : t('player.buyOptionNone')}
      </Button>
    ),
    view: <Button variant="primary" className={main} onClick={onView} data-testid="view-offer">{t('player.viewOffer')}</Button>,
    offer: <Button variant="primary" className={main} disabled={blocked} onClick={onOffer} data-testid="make-offer">{t('player.makeOffer')}</Button>,
    contract: <Button variant="primary" className={main} disabled={blocked} onClick={onOffer} data-testid="make-offer">{t('player.offerContract')}</Button>,
  }[action];

  return (
    <div className="sticky bottom-0 z-10 mt-auto flex flex-col gap-1 border-t border-line bg-surface px-3 py-1.5" data-testid="player-action">
      {pair && value !== '' && (
        <p className="text-[12px] leading-tight text-muted">
          {label} <span className="font-semibold text-ink tabular-nums">{value}</span>
        </p>
      )}
      <div className="flex items-center gap-2">
        {!pair && value !== '' && (
          <p className="min-w-0 max-w-[45%] shrink-0 pr-1 leading-tight">
            <span className="block truncate text-[11px] text-muted">{label}</span>
            <span className="block text-[14px] leading-tight font-semibold tabular-nums">{value}</span>
          </p>
        )}
        {recall ? (
          <Button variant="primary" className={main} disabled={recall.block !== null} onClick={onRecall} data-testid="recall">{t('player.recall.button')}</Button>
        ) : buttons}
        {pre !== null && (
          <Button className={main} disabled={pre.length > 0} onClick={onPre} data-testid="make-pre">{t('player.preShort')}</Button>
        )}
      </div>
      {action === 'offer' && deal.join && !blocked && (
        <p className="text-[12px] leading-tight text-accent" data-testid="player-action-join">{t('player.bar.closedJoin', { date: formatDate(t, deal.join.date) })}</p>
      )}
      {recall && (
        <p className={`text-[12px] leading-tight ${recall.block ? 'text-warn' : 'text-accent'}`} data-testid="recall-note">
          {t(recall.block ? `player.recall.block.${recall.block}` : `player.recall.reason.${recall.reason}`)}
        </p>
      )}
      {note !== null && !recall && (
        <div className="flex items-center gap-2">
          <p className="min-w-0 flex-1 text-[12px] leading-tight text-warn" data-testid="player-action-reason" data-reason={note}>{deal.leaves ? t('player.bar.leaves', { club: deal.leaves.club, date: formatDate(t, deal.leaves.date) }) : t(`player.bar.${note}`)}</p>
          {note === 'foreignFull' && (
            <Button className="shrink-0 px-3 text-[13px]" onClick={onRoom} data-testid="foreign-room">{t('player.bar.foreignRoom')}</Button>
          )}
        </div>
      )}
    </div>
  );
}

/** Kendi oyuncumuzun transfer işlemleri: gelen teklifler, satış listesi, kiralık listesi. */
export function OwnTransferSheet({ player, open, onClose }: { player: PlayerView; open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const cmd = useGame((s) => s.cmd);
  const busy = useGame((s) => s.busy);
  const [deciding, setDeciding] = useState<readonly number[] | null>(null);
  const closeDecision = useCallback(() => setDeciding(null), []);
  const { incoming } = player.deal;
  return (
    <>
      <Sheet open={open} title={t('player.transferActions')} onClose={onClose}>
        <div className="flex flex-col gap-2 pb-2" data-testid="own-transfer-sheet">
          {incoming.length > 0 ? (
            <Button
              variant="primary"
              block
              className="h-12"
              onClick={() => {
                setDeciding(incoming);
                onClose();
              }}
              data-testid="own-offers"
            >
              {t('player.incomingOffers', { count: incoming.length })}
            </Button>
          ) : (
            <p className="text-[14px] text-muted" data-testid="own-offers-none">{t('player.noIncoming')}</p>
          )}
          <Button block className="h-12" disabled={busy} onClick={() => void cmd('setListed', { playerId: player.id, listed: !player.listed }, { quiet: true })} data-testid="sheet-listed">
            {t(player.listed ? 'player.unlist' : 'player.list')}
          </Button>
          <Button block className="h-12" disabled={busy} onClick={() => void cmd('setForLoan', { playerId: player.id, on: !player.forLoan }, { quiet: true })} data-testid="sheet-for-loan">
            {t(player.forLoan ? 'player.unlistLoan' : 'player.listLoan')}
          </Button>
          <Button block className="h-12" disabled={busy} aria-pressed={player.keep} onClick={() => void cmd('setKeep', { playerId: player.id, on: !player.keep }, { quiet: true })} data-testid="sheet-keep">
            {t(player.keep ? 'player.unkeep' : 'player.setKeep')}
          </Button>
          <p className="text-[12px] leading-snug text-muted">{t('player.keepHint')}</p>
          {player.deal.settled && <p className="text-[12px] leading-snug text-muted" data-testid="own-settling">{t('player.settling', { date: formatDate(t, player.deal.settled) })}</p>}
        </div>
      </Sheet>
      {deciding !== null && <DecisionSheet first={deciding} onClose={closeDecision} />}
    </>
  );
}
