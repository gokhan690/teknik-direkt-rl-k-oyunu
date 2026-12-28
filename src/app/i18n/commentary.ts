import type { TFunction } from 'i18next';
import type { CatalogView, ClubRef, MatchEvent } from '../../engine';

export interface CommentaryLine {
  minute: string;
  text: string;
  /** Vurgu: 'goal' | 'card' | 'info' | '' */
  tone: string;
  /** Olayın tarafı; golde golün yazıldığı taraf (kendi kalesine golde rakip). */
  side: number;
}

const TONES: Record<string, string> = {
  goal: 'goal', ownGoal: 'goal', penalty: 'card', yellow: 'card', red: 'card', secondYellow: 'card', kickoff: 'info',
  halfTime: 'info', secondHalf: 'info', fullTime: 'info', sub: 'info', injury: 'card', coach: 'info',
  var: 'card', normalEnd: 'info', extraStart: 'info', extraHalf: 'info', extraSecond: 'info',
};

/** "Önemli anlar" süzgecinde gizlenen sıradan olaylar; listede olmayan (yeni) tür gösterilir. */
const MINOR = new Set(['attack', 'tackle', 'foul', 'entry', 'cover', 'claim']);

export function isKeyEvent(kind: string): boolean {
  return !MINOR.has(kind);
}

/** Golün yazıldığı taraf; gol değilse -1. Kendi kalesine gol rakibin hanesine yazılır. */
export function goalSide(kind: string, side: number): number {
  return kind === 'goal' ? side : kind === 'ownGoal' ? 1 - side : -1;
}

/** Skor tabelasına sığan ad: "Mayson Grinvud" → "Grinvud", "Kevin De Broyne" → "De Broyne", "Neymer Jr" aynen. */
export function surname(full: string): string {
  const [, ...rest] = full.trim().split(/\s+/);
  const last = rest.join(' ');
  return last === '' || /^(jr\.?|j[uú]nior|filho|neto)$/i.test(last) ? full.trim() : last;
}

/** Bir takımın golcüsü: dakikaları sırayla, penaltı ve kendi kalesine işaretiyle. */
export interface Scorer {
  id: number;
  name: string;
  own: boolean;
  goals: { minute: string; pen: boolean }[];
}

/** Olaylardan iki takımın golcü listesi [ev, deplasman]; aynı oyuncunun golleri tek girişte toplanır. */
export function scorers(catalog: Pick<CatalogView, 'events' | 'shots'>, events: readonly MatchEvent[], names: ReadonlyMap<number, string>): [Scorer[], Scorer[]] {
  const out: [Scorer[], Scorer[]] = [[], []];
  for (const event of events) {
    const kind = catalog.events[event.t] ?? '';
    const side = goalSide(kind, event.s);
    if (side < 0) continue;
    const own = kind === 'ownGoal';
    const list = out[side === 1 ? 1 : 0];
    let entry = list.find((s) => s.id === event.p && s.own === own);
    if (!entry) {
      entry = { id: event.p, name: surname(names.get(event.p) ?? ''), own, goals: [] };
      list.push(entry);
    }
    entry.goals.push({ minute: eventMinute(event), pen: !own && catalog.shots[event.x] === 'penalty' });
  }
  return out;
}

/** Golcü satırı: "Grinvud 34', 71' (P)". */
export function scorerText(t: TFunction, scorer: Scorer): string {
  const minutes = scorer.goals.map((g) => `${g.minute}${g.pen ? ` ${t('match.penMark')}` : ''}`).join(', ');
  return `${scorer.name} ${minutes}${scorer.own ? ` ${t('match.ownMark')}` : ''}`;
}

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
          : kind === 'var'
            ? `ev.var.${catalog.videoCalls[event.x] ?? 'goalOff'}`
            : kind === 'tactic' && event.x > 0
              ? 'ev.planChange'
            // Sakatlıktan boşalan yere girenin "çıkanı" yoktur (q = −1).
            : kind === 'sub' && !names.has(event.q)
              ? 'ev.subGap'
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
  return { minute: eventMinute(event), text, tone: TONES[kind] ?? '', side: goalSide(kind, event.s) >= 0 ? goalSide(kind, event.s) : event.s };
}
