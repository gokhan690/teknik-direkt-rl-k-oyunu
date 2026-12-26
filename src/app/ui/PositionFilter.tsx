import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import type { CatalogView, PlayerRow } from '../../engine';
import { Button } from './Button';
import { Segment } from './Tabs';

/** Mevki süzgeci: seçilen mevkiler (POS indeksleri, küçükten büyüğe; boş = hepsi) ve oynayabildiklerinin sayılıp sayılmadığı. */
export interface PositionPick {
  positions: readonly number[];
  playable: boolean;
}

export const ANY_POSITION: PositionPick = { positions: [], playable: false };

/** Sahadaki yerleriyle (yukarısı hücum): sol, orta, sağ. Son iki mevki tek satırda. */
const PITCH = ['AML', 'ST', 'AMR', 'ML', 'AMC', 'MR', 'WBL', 'MC', 'WBR', 'DL', 'DM', 'DR'] as const;
const BACK = ['DC', 'GK'] as const;
/** Birden çok mevkili grupların hızlı seçimi (`catalog.posGroup`): bek, orta saha, kanat. */
const QUICK = [2, 3, 4] as const;

/** Liste satırı süzgece uyuyor mu; aramadaki motor süzgeciyle aynı kural (`SearchArgs.positions`). */
export function fitsPositions(row: Pick<PlayerRow, 'positions' | 'also'>, pick: PositionPick): boolean {
  if (pick.positions.length === 0) return true;
  return pick.positions.includes(row.positions[0]!) || (pick.playable && row.also.some((pos) => pick.positions.includes(pos)));
}

/**
 * "Yalnız asıl mevkisi" açıkken listenin sonunda: aynı mevkide oynayabilen kaç oyuncu daha olduğunu yazar, dokununca onları da
 * gösterir. Asıl mevkisi kanat bek ya da kenar orta saha olan oyuncu çok azdır; seçenek burada yazmazsa boş liste yanıltır.
 */
export function PlayableMore({ count, pick, onChange }: { count: number; pick: PositionPick; onChange: (pick: PositionPick) => void }) {
  const { t } = useTranslation();
  if (count <= 0 || pick.playable || pick.positions.length === 0) return null;
  return (
    <div className="px-3 py-3">
      <Button block className="leading-tight" onClick={() => onChange({ ...pick, playable: true })} data-testid="playable-more">
        {t('posFilter.playableMore', { count })}
      </Button>
    </div>
  );
}

/** Süzgeç özetindeki mevki yazısı: bir iki mevki tam adıyla, daha çoğu kısa adlarıyla (şerit iki satırı aşmasın); seçim yoksa null. */
export function positionText(t: TFunction, catalog: CatalogView, pick: PositionPick): string | null {
  if (pick.positions.length === 0) return null;
  const names = pick.positions.length > 2 ? 'pos' : 'posName';
  const list = pick.positions.map((pos) => t(`${names}.${catalog.positions[pos]!}`)).join(', ');
  return pick.playable ? t('posFilter.playableOf', { list }) : list;
}

/** On dört mevki tek tek ve çoklu seçilir; gruplar kısayoldur. Arama, kadro ve gözlem süzgeçleri ortak kullanır (`mainOnly`: yalnız asıl mevki). */
export function PositionFilter({ catalog, value, onChange, mainOnly = false }: {
  catalog: CatalogView;
  value: PositionPick;
  onChange: (value: PositionPick) => void;
  mainOnly?: boolean;
}) {
  const { t } = useTranslation();
  const chosen = new Set(value.positions);
  const pick = (next: Iterable<number>) => onChange({ ...value, positions: [...new Set(next)].sort((a, b) => a - b) });
  const toggle = (list: readonly number[], on: boolean) => pick(on ? [...chosen].filter((p) => !list.includes(p)) : [...chosen, ...list]);

  const button = (key: string) => {
    const pos = catalog.positions.indexOf(key);
    const on = chosen.has(pos);
    return (
      <Button
        key={key}
        variant={on ? 'primary' : 'secondary'}
        aria-pressed={on}
        className="min-w-0 px-1 text-[12px] leading-tight text-balance"
        onClick={() => toggle([pos], on)}
        data-testid={`pos-${key}`}
      >
        {t(`posName.${key}`)}
      </Button>
    );
  };

  return (
    <div data-testid="position-filter">
      <p className="mb-1.5 text-sm text-muted">{t('posFilter.title')}</p>
      <div className="mb-2 grid grid-cols-4 gap-1.5" role="group" aria-label={t('posFilter.quick')}>
        <Button variant={chosen.size === 0 ? 'primary' : 'secondary'} aria-pressed={chosen.size === 0} className="px-1 text-[13px]" onClick={() => pick([])} data-testid="pos-all">
          {t('posFilter.all')}
        </Button>
        {QUICK.map((group) => {
          const list = catalog.posGroup.flatMap((g, pos) => (g === group ? [pos] : []));
          const on = list.every((pos) => chosen.has(pos));
          return (
            <Button key={group} variant={on ? 'primary' : 'secondary'} aria-pressed={on} className="px-1 text-[13px] leading-tight" onClick={() => toggle(list, on)} data-testid={`pos-group-${group}`}>
              {t(`posFilter.group.${group}`)}
            </Button>
          );
        })}
      </div>
      <div className="grid grid-cols-3 gap-1.5">{PITCH.map(button)}</div>
      <div className="mt-1.5 grid grid-cols-2 gap-1.5">{BACK.map(button)}</div>
      {chosen.size > 0 && !mainOnly && (
        <div className="mt-2">
          <Segment
            label={t('posFilter.match')}
            value={value.playable ? 1 : 0}
            onChange={(mode) => onChange({ ...value, playable: mode === 1 })}
            options={[
              { value: 0, label: t('posFilter.main') },
              { value: 1, label: t('posFilter.playable') },
            ]}
            testId="pos-match"
          />
        </div>
      )}
    </div>
  );
}
