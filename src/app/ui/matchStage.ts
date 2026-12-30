import { useCallback, useEffect, useRef, useState } from 'react';
import type { CatalogView, MatchView } from '../../engine';
import type { Frame } from './pitchLayout';
import { eventBeats, isGoal, isHeld, planScene, replayScene, type MotionEvent, type Scene } from './pitchMotion';

/** Golün ve kurtarış, direk, kaçan penaltı, video hakem kararının sahada oynatıldığı süre (ms). */
export interface Pace {
  goalMs: number;
  nearMs: number;
}

/**
 * Canlı maçın sahnesi: motor bir adımın bütün olaylarını birden verir, saha onları sırayla oynatır. Skor, anlatım, bant ve ses
 * sahadaki anı bekler; `hidden` o ana dek yazılmayan ilk olayın sırasıdır (bekleyen yoksa sonsuz).
 */
export interface Stage {
  match: MatchView | null;
  scene: Scene | null;
  /** Sahnenin başladığı an (`performance.now`): saha ve zamanlayıcılar aynı saati kullanır. */
  startedAt: number;
  /** Bu sahnede oynatılan ilk olayın sırası. */
  from: number;
  hidden: number;
  /** Skor satırının gösterdiği maç: bekleyen sonuç varken bir önceki adımınki. */
  board: MatchView | null;
}

const EMPTY: Stage = { match: null, scene: null, startedAt: 0, from: 0, hidden: Infinity, board: null };

export function motionEvent(catalog: CatalogView, event: MatchView['events'][number], index: number): MotionEvent {
  return {
    index, name: catalog.events[event.t] ?? '', team: event.s, shot: catalog.shots[event.x] ?? '',
    zone: event.z, p: event.p, q: event.q, f: event.f, e: event.e, d: event.d, rp: event.rp, dp: event.dp, l: event.l,
  };
}

/** Topun şimdiki yeri ve sahibi. Sahibi yalnız kayıttan bilinir: bu adımda ya da topun hâlâ durduğu bölgede topla oynayan. */
function ballNow(match: MatchView, catalog: CatalogView, from: number): Frame {
  const { zone, side } = match.ball;
  for (let i = match.events.length - 1; i >= 0; i--) {
    const last = eventBeats(motionEvent(catalog, match.events[i]!, i)).filter((b) => b.frame !== null).at(-1);
    if (!last) continue;
    const frame = last.frame!;
    const known = frame.kind === '' && last.act !== 'cheer' && last.act !== 'rebound' && frame.side === side && (i >= from || frame.zone === zone);
    const playing = match.players.some((p) => p.id === frame.carrier && p.slot >= 0);
    return { zone, side, carrier: known && playing ? frame.carrier : -1, kind: '' };
  }
  return { zone, side, carrier: -1, kind: '' };
}

/** Yeni maç görünümü gelince sıradaki sahne. İlk açılışta (ekrana dönüş) eski olaylar yeniden oynatılmaz. */
export function nextStage(prev: Stage, match: MatchView, catalog: CatalogView, pace: Pace, stepMs: number, at: number): Stage {
  const seen = prev.match?.eventCount ?? -1;
  const first = seen < 0 || match.eventCount < seen;
  const from = first ? match.eventCount : seen;
  const events = match.events.slice(from).map((event, i) => motionEvent(catalog, event, from + i));
  const hold = events.some((e) => isGoal(e.name)) ? pace.goalMs : events.some((e) => isHeld(e.name)) ? pace.nearMs : 0;
  const id = (prev.scene?.id ?? 0) + 1;
  const before = first ? null : (prev.scene?.keys.at(-1)?.frame ?? null);
  const scene = planScene({ id, events, before, now: ballNow(match, catalog, from), stepMs, hold, count: match.eventCount });
  const hidden = events.find((e) => isHeld(e.name))?.index ?? Infinity;
  return { match, scene, startedAt: at, from, hidden, board: hidden === Infinity ? match : (prev.board ?? match) };
}

/** Son golün ağır çekim sahnesi; sahada henüz girmemiş gol (`hidden` ve sonrası) sayılmaz. */
export function lastGoal(match: MatchView, catalog: CatalogView, hidden: number, spanMs: number): Scene | null {
  const seen = match.events.slice(0, hidden);
  return replayScene(seen.map((e, i) => motionEvent(catalog, e, i)), seen.map((e) => e.m + e.a), spanMs);
}

interface StageInput {
  match: MatchView | undefined;
  catalog: CatalogView | undefined;
  pace: Pace;
  stepMs: number;
  /** Olaylar ekranda göründü: bant ve ses. Bekletilmeyenler adım gelir gelmez, bekletilenler sahadaki anında. */
  onShown: (match: MatchView, from: number, to: number) => void;
}

/** Maçın sahnesi ve son golün tekrarı. */
export function useMatchStage({ match, catalog, pace, stepMs, onShown }: StageInput) {
  const [stage, setStage] = useState(EMPTY);
  // Görünüm değişince sahne aynı çizimde kurulur: yeni skor bir an bile görünmez.
  if (match && catalog && match !== stage.match) setStage(nextStage(stage, match, catalog, pace, stepMs, performance.now()));

  const shown = useRef(onShown);
  useEffect(() => {
    shown.current = onShown;
  });
  /** Zamanı gelmemiş açılışlar: sıradaki adım erken gelirse bant ve ses atlanmaz, hemen verilir. */
  const waiting = useRef<{ id: number; run: (() => void)[] }>({ id: 0, run: [] });
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const { scene } = stage;
  useEffect(() => {
    if (!scene || !stage.match) return;
    const { match: view, from, startedAt } = stage;
    const fresh = waiting.current.id !== scene.id;
    if (fresh) {
      waiting.current.run.splice(0).forEach((run) => run());
      waiting.current = { id: scene.id, run: [] };
      const start = scene.reveals.length > 0 ? stage.hidden : view.eventCount;
      if (start > from) shown.current(view, from, start);
      let at = start;
      for (const reveal of scene.reveals) {
        const first = at;
        at = reveal.count;
        waiting.current.run.push(() => {
          shown.current(view, first, reveal.count);
          setStage((s) => (s.scene !== scene ? s : reveal.count >= view.eventCount ? { ...s, hidden: Infinity, board: s.match } : { ...s, hidden: reveal.count }));
        });
      }
    }
    const list = waiting.current.run;
    timers.current = scene.reveals.map((reveal) => setTimeout(() => list.shift()?.(), Math.max(0, startedAt + reveal.at - performance.now())));
    return () => timers.current.splice(0).forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sahne başına bir kez çalışır
  }, [scene]);

  const replayOf = useCallback(
    (spanMs: number): Scene | null => {
      return match && catalog ? lastGoal(match, catalog, stage.hidden, spanMs) : null;
    },
    [match, catalog, stage.hidden],
  );
  return { stage, replayOf };
}
