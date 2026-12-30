import { describe, expect, it } from 'vitest';
import { goalPoint, zonePoint, type Frame } from './pitchLayout';
import {
  buildClip, eventBeats, handOver, MAX_BEATS, MOUTH, pickBeats, planScene, poseFor, possession, replayScene, sampleClip, TOUCHLINE, zoneSpot, type Beat, type MotionEvent,
} from './pitchMotion';

const event = (index: number, name: string, extra: Partial<MotionEvent> = {}): MotionEvent => ({ index, name, team: 0, shot: '', zone: 16, p: 9, q: -1, ...extra });
const now: Frame = { zone: 7, side: 0, carrier: -1, kind: '' };
const plan = (events: MotionEvent[], hold = 0, before: Frame | null = null, stepMs = 450) =>
  planScene({ id: 3, events, before, now, stepMs, hold, count: (events.at(-1)?.index ?? -1) + 1 });
/** İki takım, 4-4-2: 0–10 ev sahibi (0 kaleci), 20–30 deplasman (20 kaleci). */
const ROWS = [0, 1, 1, 1, 1, 3, 3, 3, 3, 5, 5];
const dots = [0, 1].flatMap((side) => ROWS.map((row, i) => ({ id: side * 20 + i, side, row, lateral: ((i * 3) % 10) / 10 + 0.05 })));

describe('2D saha canlandırması', () => {
  it('faul ve kartta top faule uğrayan takımdadır: takımlar bir an ters yere gitmez', () => {
    // Motor faulü kuralı bozan takıma yazar (`p` faulü yapan, `q` faule uğrayan).
    const foul = event(0, 'foul', { team: 1, p: 24, q: 9, zone: 13 });
    const card = event(1, 'yellow', { team: 1, p: 24, zone: 13 });
    const kick = event(2, 'freeKick', { team: 0, p: 7, zone: 13 });
    expect(possession('foul', 1)).toBe(0);
    const scene = plan([foul, card, kick]);
    expect(scene.keys.map((k) => k.frame.side)).toEqual([0, 0, 0, 0]);
    expect(scene.keys[0]!.frame.carrier).toBe(9);
    expect(scene.keys[1]!.mark).toEqual({ kind: 'yellow', player: 24, other: -1 });
    // Kartta top faulün yapıldığı noktada kalır.
    expect(scene.keys[1]!.frame.ball).toEqual(scene.keys[0]!.frame.ball);
  });

  it('şut sonuçları sahada ayrışır: file, kaleci, direk, aut ve blok', () => {
    const last = (name: string, extra: Partial<MotionEvent> = {}) => eventBeats(event(4, name, { shot: 'close', ...extra })).find((b) => b.act !== 'windup')!;
    const goal = last('goal');
    expect(goal.act).toBe('goal');
    expect(goal.frame!.ball!.x).toBeGreaterThan(1);
    expect(Math.abs(goal.frame!.ball!.y - 0.5)).toBeLessThan(MOUTH);
    const saved = last('shotSaved', { q: 20 });
    expect(saved.act).toBe('saved');
    expect(saved.frame!.ball!.x).toBeLessThan(1);
    const post = last('post');
    expect(post.frame!.ball).toEqual({ x: 1, y: expect.closeTo(post.frame!.ball!.y, 5) as number });
    expect(Math.abs(post.frame!.ball!.y - 0.5)).toBeCloseTo(MOUTH, 5);
    expect(eventBeats(event(4, 'post')).map((b) => b.act)).toEqual(['windup', 'post', 'rebound']);
    const wide = last('shotOff');
    expect(Math.abs(wide.frame!.ball!.y - 0.5)).toBeGreaterThan(MOUTH + 0.02);
    const blocked = last('shotBlocked', { q: 22, zone: 13 });
    expect(blocked.frame!.ball!.x).toBeLessThan(0.95);
    // Kaçan penaltı: kaleci yazıldıysa kurtarış, yazılmadıysa aut.
    expect(last('penaltyMissed', { q: 20 }).act).toBe('saved');
    expect(last('penaltyMissed', { q: -1 }).act).toBe('wide');
    // Deplasman sola hücum eder.
    expect(last('goal', { team: 1, zone: 1 }).frame!.ball!.x).toBeLessThan(0);
  });

  it('korner bayraktan, penaltı noktasından kullanılır; santrada herkes kendi yarısındadır', () => {
    expect(eventBeats(event(0, 'corner', { zone: 15 }))[0]!.frame!.ball).toEqual({ x: 1, y: 0 });
    expect(eventBeats(event(0, 'corner', { zone: 2, team: 1 }))[0]!.frame!.ball).toEqual({ x: 0, y: 1 });
    const spot = eventBeats(event(0, 'penalty'))[0]!.frame!.ball!;
    expect(spot).toEqual({ x: expect.closeTo(0.895, 5) as number, y: 0.5 });
    const shot = eventBeats(event(1, 'goal', { shot: 'penalty' }))[0]!;
    expect(shot.frame!.ball).toEqual(spot);
    const clip = buildClip(plan([event(0, 'penalty')]), dots, null);
    // Atan ve iki kaleci dışında kimse ceza sahasında değildir.
    dots.forEach((dot, i) => {
      if (dot.id !== 9 && dot.row > 0) expect(clip.poses[0]![i]!.x).toBeLessThan(0.86);
    });
    const kickoff = buildClip(plan([event(0, 'kickoff', { p: -1, zone: 7 })]), dots, null);
    dots.forEach((dot, i) => (dot.side === 0 ? expect(kickoff.poses[0]![i]!.x).toBeLessThan(0.5) : expect(kickoff.poses[0]![i]!.x).toBeGreaterThan(0.5)));
  });

  it('gol, top fileye girince açılır; kalan süre sevincindir ve bekleme süresi aşılmaz', () => {
    for (const hold of [2500, 800]) {
      const scene = plan([event(5, 'attack'), event(6, 'goal', { shot: 'close' }), event(7, 'sub', { p: 30, q: 24, team: 1 })], hold);
      const net = scene.keys.find((k) => k.act === 'goal')!;
      expect(scene.reveals).toEqual([{ at: net.at, count: 8 }]);
      expect(net.at).toBeGreaterThan(150);
      expect(net.at).toBeLessThan(hold * 0.55);
      expect(scene.keys.at(-2)!.at).toBeCloseTo(hold, 5);
    }
    // Golden sonra oyun, golü yiyen takımın santrasıyla başlar.
    const restart = plan([event(6, 'goal')], 2500).keys.at(-1)!;
    expect(restart.act).toBe('kickoff');
    expect(restart.frame.side).toBe(1);
    expect(restart.frame.ball).toEqual({ x: 0.5, y: 0.5 });
  });

  it('bekletilen iki olay sırayla açılır; bekletilmeyenler önceki açılışla görünür', () => {
    const scene = plan([event(3, 'attack'), event(4, 'shotSaved', { q: 20 }), event(5, 'corner'), event(6, 'goal')], 2500);
    expect(scene.reveals.map((r) => r.count)).toEqual([6, 7]);
    expect(scene.reveals[0]!.at).toBeLessThan(scene.reveals[1]!.at);
    expect(plan([event(3, 'attack')]).reveals).toEqual([]);
  });

  it('kareler sınırlıdır: fazlası olağan akıştan ve baştan atılır, gol ve kart kalır', () => {
    const plain: Beat[] = Array.from({ length: 10 }, (_, i) => ({ index: i, act: '', frame: { zone: i, side: 0, carrier: -1, kind: '' }, weight: 1, lift: 0 }));
    const cut = pickBeats(plain);
    expect(cut).toHaveLength(MAX_BEATS);
    expect(cut.at(-1)!.frame!.zone).toBe(9);
    const mixed = [...eventBeats(event(0, 'goal')), ...plain];
    expect(pickBeats(mixed).filter((b) => b.index === 0 && b.act !== '').map((b) => b.act)).toEqual(['windup', 'goal', 'cheer']);
  });

  it('hareket kesintisizdir ve her hızda hedefe varır', () => {
    const scene = plan([event(0, 'attack', { zone: 13 }), event(1, 'tackle', { team: 1, p: 25, zone: 13 }), event(2, 'attack', { team: 1, p: 29, zone: 4 })]);
    const clip = buildClip(scene, dots, null);
    let last = sampleClip(clip, 0);
    for (let ms = 4; ms <= scene.end; ms += 4) {
      const at = sampleClip(clip, ms);
      at.dots.forEach((p, i) => expect(Math.hypot(p.x - last.dots[i]!.x, p.y - last.dots[i]!.y)).toBeLessThan(0.05));
      last = at;
    }
    scene.keys.forEach((key, k) => {
      const at = sampleClip(clip, key.at - 0.001);
      expect(at.ball.x).toBeCloseTo(key.frame.ball.x, 3);
      at.dots.forEach((p, i) => expect(p.x).toBeCloseTo(clip.poses[k]![i]!.x, 3));
    });
    // Aşma yok: iki an arasında oyuncu, iki yerinin dışına çıkmaz.
    const mid = sampleClip(clip, (scene.keys[1]!.from + scene.keys[1]!.at) / 2);
    mid.dots.forEach((p, i) => {
      const [a, b] = [clip.poses[0]![i]!.x, clip.poses[1]![i]!.x];
      expect(p.x).toBeGreaterThanOrEqual(Math.min(a, b) - 1e-9);
      expect(p.x).toBeLessThanOrEqual(Math.max(a, b) + 1e-9);
    });
  });

  it('sıradaki sahne kaldığı yerden sürer; giren kenardan gelir, çıkan kenara yürür', () => {
    const first = buildClip(plan([event(0, 'attack', { zone: 13 })]), dots, null);
    const start = handOver(first, 200, false);
    const next = [...dots.filter((d) => d.id !== 5), { ...dots[5]!, id: 14 }, dots[5]!];
    const clip = buildClip(plan([event(1, 'sub', { p: 14, q: 5 })], 0, first.scene.keys.at(-1)!.frame), next, start, new Set([5]));
    const at = sampleClip(clip, 0);
    next.forEach((dot, i) => {
      const from = dot.id === 14 ? TOUCHLINE : start.at.get(dot.id)!;
      expect(at.dots[i]!.x).toBeCloseTo(from.x, 6);
      expect(at.dots[i]!.y).toBeCloseTo(from.y, 6);
    });
    const end = sampleClip(clip, clip.scene.end);
    expect(end.dots[next.length - 1]!.y).toBeCloseTo(TOUCHLINE.y, 6);
    expect(clip.scene.keys[0]!.mark).toEqual({ kind: 'sub', player: 14, other: 5 });
  });

  it('çıkan oyuncu çıkış anına kadar oynar, giren o ana kadar kenarda bekler', () => {
    const start = handOver(buildClip(plan([event(0, 'attack', { zone: 13 })]), dots, null), 200, false);
    // Hızlı oynatmada aynı adımda önce gol, sonra golcünün değişikliği gelebilir.
    const next = [...dots.filter((d) => d.id !== 9), { ...dots[9]!, id: 14 }, dots[9]!];
    const scene = plan([event(1, 'goal', { p: 9 }), event(2, 'sub', { p: 14, q: 9 })], 2500);
    const clip = buildClip(scene, next, start, new Set([9]));
    const [goal, sub] = [scene.keys.find((k) => k.act === 'goal')!, scene.keys.find((k) => k.act === 'mark')!];
    const [scorer, fresh] = [next.findIndex((d) => d.id === 9), next.findIndex((d) => d.id === 14)];
    expect(clip.exits.get(9)).toBe(sub.from);
    const shot = sampleClip(clip, goal.from + 1);
    expect(shot.dots[scorer]!.x).toBeGreaterThan(0.75);
    expect(shot.dots[fresh]).toEqual({ x: expect.closeTo(TOUCHLINE.x, 6) as number, y: expect.closeTo(TOUCHLINE.y, 6) as number });
    expect(sampleClip(clip, scene.end).dots[scorer]!.y).toBeCloseTo(TOUCHLINE.y, 6);
    // Kırmızı kart: oyuncu faulünü yapar, kart gösterilince yürür.
    const red = plan([event(3, 'foul', { team: 1, p: 24, q: 9, zone: 13 }), event(4, 'red', { team: 1, p: 24, zone: 13 })]);
    expect(buildClip(red, dots, start, new Set([24])).exits.get(24)).toBe(red.keys.find((k) => k.act === 'mark')!.at);
  });

  it('tekrar, golden önceki değişiklik ve sakatlığı atlar', () => {
    for (const events of [
      [event(0, 'sub', { p: 14, q: 5 }), event(1, 'attack', { zone: 13 }), event(2, 'goal')],
      [event(0, 'attack', { zone: 13 }), event(1, 'injury', { p: 7 }), event(2, 'goal')],
      [event(0, 'injury', { p: 7 }), event(1, 'sub', { p: 14, q: 7 }), event(2, 'goal')],
    ]) {
      const scene = replayScene(events, [30, 30, 30], 4500)!;
      expect(scene.keys.at(-1)!.act).toBe('cheer');
      expect(scene.keys.every((k) => k.mark === undefined)).toBe(true);
    }
  });

  it('direkten dönen topa kimse yürütülmez: sıradaki sahibi kayıttan gelir', () => {
    const scene = plan([event(0, 'attack', { zone: 16, p: 9 }), event(1, 'post', { p: 9 })], 1700);
    const key = scene.keys.find((k) => k.act === 'rebound')!;
    // Topu alan oyuncu topla aynı hizaya, ayağının dibine konur (`approach`).
    const takers = (act: 'rebound' | '') => {
      const near = { ...key, act, frame: { ...key.frame, ball: { x: 0.8, y: 0.42 } } };
      return poseFor(near, dots, 5).filter((p, i) => dots[i]!.side === 0 && Math.hypot(p.x - 0.8, p.y - 0.42) < 0.03).length;
    };
    expect(takers('')).toBe(1);
    expect(takers('rebound')).toBe(0);
  });

  it('hareket azaltmada ara kare yoktur', () => {
    const scene = plan([event(0, 'attack', { zone: 13 }), event(1, 'goal')], 2500);
    const clip = buildClip(scene, dots, null);
    const a = sampleClip(clip, scene.keys[1]!.from + 1, true);
    const b = sampleClip(clip, scene.keys[1]!.at - 1, true);
    expect(a.ball).toEqual(b.ball);
    expect(a.dots).toEqual(b.dots);
    expect(a.height).toBe(0);
  });

  it('top bölgenin dışına çıkmaz; kayıttaki konum varsa oradadır', () => {
    for (let zone = 0; zone < 18; zone++) {
      for (let salt = 0; salt < 40; salt++) {
        const [at, mid] = [zoneSpot(zone, salt), zonePoint(zone)];
        expect(Math.abs(at.x - mid.x)).toBeLessThan(1 / 12);
        expect(Math.abs(at.y - mid.y)).toBeLessThan(1 / 6);
      }
    }
    const won = eventBeats(event(0, 'cover', { team: 1, p: 22, q: 9, zone: 12, e: 16, rp: [700, 500], dp: [860, 480], l: 880 })).at(-1)!;
    expect(won.frame!.ball).toEqual({ x: 0.86, y: 0.48 });
  });

  it('gol tekrarı golü hazırlayan aynı takımın olaylarından ve golden kurulur; skorla ilgisi yoktur', () => {
    const list = [
      event(0, 'attack', { team: 1 }), event(1, 'entry', { team: 0, f: 10, e: 15 }), event(2, 'corner', { team: 0 }), event(3, 'goal', { shot: 'header' }), event(4, 'attack', { team: 1 }),
    ];
    const scene = replayScene(list, [10, 11, 11, 11, 13], 4500)!;
    expect([...new Set(scene.keys.map((k) => k.index))]).toEqual([1, 2, 3]);
    expect(scene.keys.at(-1)!.act).toBe('cheer');
    expect(scene.end).toBeCloseTo(4500, 5);
    expect(scene.reveals).toEqual([]);
    // Bir dakikadan eski olay tekrara girmez; gol yoksa tekrar yoktur.
    expect(replayScene(list, [1, 2, 11, 11, 13], 4500)!.keys[0]!.index).toBe(2);
    expect(replayScene(list.slice(0, 3), [1, 2, 3], 4500)).toBeNull();
    expect(goalPoint(0).x).toBe(1);
  });
});
