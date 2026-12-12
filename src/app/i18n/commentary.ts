import type { TFunction } from 'i18next';
import type { CatalogView, ClubRef, MatchEvent } from '../../engine';

export interface CommentaryLine {
  minute: string;
  text: string;
  /** Vurgu: 'goal' | 'card' | 'info' | '' */
  tone: string;
  side: number;
}

const TONES: Record<string, string> = {
  goal: 'goal', ownGoal: 'goal', penalty: 'card', yellow: 'card', red: 'card', secondYellow: 'card', kickoff: 'info',
  halfTime: 'info', secondHalf: 'info', fullTime: 'info', sub: 'info', injury: 'card', coach: 'info',
  normalEnd: 'info', extraStart: 'info', extraHalf: 'info', extraSecond: 'info',
};

export function eventMinute(event: MatchEvent): string {
  return event.a > 0 ? `${event.m}+${event.a}'` : `${event.m}'`;
}

/**
 * Maç olayını anlatım cümlesine çevirir. Motor yalnızca tür ve oyuncu kimliği gönderir; cümle kalıpları
 * çeviri dosyasındadır. Aynı tür için birkaç kalıp vardır, olayın sırasına göre dönüşümlü seçilir.
 */
export function describeEvent(
  t: TFunction, catalog: CatalogView, event: MatchEvent, index: number, names: ReadonlyMap<number, string>,
  clubs: readonly [ClubRef, ClubRef],
): CommentaryLine {
  const kind = catalog.events[event.t] ?? 'attack';
  const isShot = kind === 'goal' || kind === 'shotSaved' || kind === 'shotOff' || kind === 'shotBlocked' || kind === 'post';
  const key =
    kind === 'goal'
      ? `ev.goal.${catalog.shots[event.x] ?? 'close'}`
      : kind === 'entry'
        ? `ev.entry.${catalog.entries[event.x] ?? 'pass'}`
        : kind === 'coach'
          ? `ev.coach.${catalog.coach[event.x] ?? 'cover'}`
          : kind === 'tactic' && event.x > 0
            ? 'ev.planChange'
            : `ev.${kind}`;
  // Olayın koridoru hücum edenin bakışıyla (mutlak bölge ev sahibinin solundan sayılır).
  const lane = event.s === 1 ? 2 - (event.z % 3) : event.z % 3;
  const variants = t(key, { returnObjects: true }) as unknown;
  const list = Array.isArray(variants) ? (variants as string[]) : [];
  const params = {
    p: names.get(event.p) ?? '',
    q: names.get(event.q) ?? '',
    club: clubs[event.s === 1 ? 1 : 0].short,
    other: clubs[event.s === 1 ? 0 : 1].short,
    shot: isShot ? t(`ev.shotKind.${catalog.shots[event.x] ?? 'close'}`) : '',
    flank: kind === 'entry' ? t(`ev.flank.${lane}`) : '',
    // Plan değişikliği olayı: x = plan + 1 (0: plan dışı bir taktik değişikliği).
    plan: kind === 'tactic' && event.x > 0 ? t(`tactic.plan.name.${catalog.plans[event.x - 1] ?? 'balanced'}`) : '',
  };
  let text = list.length > 0 ? t(`${key}.${index % list.length}`, params) : '';
  if (kind === 'goal' && event.q >= 0 && names.has(event.q)) text += ` ${t('ev.assist', params)}`;
  return { minute: eventMinute(event), text, tone: TONES[kind] ?? '', side: event.s };
}
