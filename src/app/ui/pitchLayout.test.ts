import { describe, expect, it } from 'vitest';
import {
  attackingSide, BLOCK_SHIFT, dotTarget, entryFrames, frameKind, goalPoint, MAX_FRAMES, replayShape, sceneFrames, spotPoint, spotTarget,
  trimFrames, zonePoint, type Frame,
} from './pitchLayout';

describe('pitchLayout', () => {
  it('bölgeleri saha içine, ev sahibinin kalesinden başlayarak yerleştirir', () => {
    expect(zonePoint(0).x).toBeLessThan(zonePoint(17).x);
    expect(zonePoint(0).y).toBeLessThan(zonePoint(2).y);
    for (let z = -3; z < 22; z++) {
      const p = zonePoint(z);
      expect(p.x).toBeGreaterThan(0);
      expect(p.x).toBeLessThan(1);
      expect(p.y).toBeGreaterThan(0);
      expect(p.y).toBeLessThan(1);
    }
    expect(goalPoint(0).x).toBe(1);
    expect(goalPoint(1).x).toBe(0);
  });

  it('bütün noktalar her top konumunda saha içinde kalır; iki taraf ayna simetriktir', () => {
    for (let z = 0; z < 18; z++) {
      const ball = zonePoint(z);
      const mirror = { x: 1 - ball.x, y: 1 - ball.y };
      for (let row = 0; row <= 5; row++) {
        for (const lateral of [0, 0.5, 1]) {
          const home = dotTarget({ side: 0, row, lateral }, ball, 0);
          const away = dotTarget({ side: 1, row, lateral }, mirror, 1);
          expect(home.x).toBeGreaterThan(0);
          expect(home.x).toBeLessThan(1);
          expect(home.y).toBeGreaterThan(0);
          expect(home.y).toBeLessThan(1);
          expect(away.x).toBeCloseTo(1 - home.x, 10);
          expect(away.y).toBeCloseTo(1 - home.y, 10);
        }
      }
    }
  });

  it('takım bloğu topla birlikte ileri kayar; kaleci kalesinde kalır; hatlar sırasını korur', () => {
    const back = zonePoint(1);
    const front = zonePoint(16);
    const dc = { side: 0, row: 1, lateral: 0.36 };
    expect(dotTarget(dc, front, 0).x).toBeGreaterThan(dotTarget(dc, back, 0).x + 0.15);
    const gk = { side: 0, row: 0, lateral: 0.5 };
    expect(dotTarget(gk, front, 0).x).toBeLessThan(0.1);
    const mid = zonePoint(7);
    const far = 0.9;
    expect(dotTarget({ side: 0, row: 5, lateral: far }, mid, 0).x).toBeGreaterThan(dotTarget({ side: 0, row: 3, lateral: far }, mid, 0).x);
    expect(dotTarget({ side: 0, row: 3, lateral: far }, mid, 0).x).toBeGreaterThan(dotTarget({ side: 0, row: 1, lateral: far }, mid, 0).x);
  });

  it('olay türlerini sınıflar, sahada gösterilmeyenleri eler ve kare sayısını sınırlar', () => {
    expect(frameKind('goal')).toBe('goal');
    expect(frameKind('shotSaved')).toBe('shot');
    expect(frameKind('yellow')).toBe('foul');
    expect(frameKind('attack')).toBe('');
    expect(frameKind('cover')).toBe('');
    expect(frameKind('claim')).toBe('');
    expect(frameKind('sub')).toBeNull();
    expect(frameKind('halfTime')).toBeNull();
    const frames: Frame[] = Array.from({ length: 10 }, (_, i) => ({ zone: i, side: 0, carrier: -1, kind: '' }));
    const cut = trimFrames(frames);
    expect(cut).toHaveLength(MAX_FRAMES);
    expect(cut[cut.length - 1]!.zone).toBe(9);
  });

  it('giriş tekrarını yalnızca kaydedilen bölgelerden kurar; kayıt yoksa nokta üretmez', () => {
    // Deplasman (taraf 1) sola hücum eder: giriş bölgesi ev sahibinin ceza sahası bandındadır (bant 0).
    expect(attackingSide(1)).toBe(1);
    expect(attackingSide(16)).toBe(0);
    const shape = replayShape({ zone: 0, from: 7, to: 0, shot: true });
    expect(shape.side).toBe(1);
    expect(shape.from).toEqual(zonePoint(7));
    expect(shape.to).toEqual(zonePoint(0));
    expect(shape.goal).toEqual(goalPoint(1));
    // Şutla bitmeyen pozisyonda kaleye çizgi yoktur.
    expect(replayShape({ zone: 0, from: 7, to: 0, shot: false }).goal).toBeNull();
    // Konum kaydedilmediyse çizilecek nokta da yoktur (uydurma konum yok).
    expect(replayShape({ zone: 0, shot: true })).toEqual({ side: 1, from: null, to: null, goal: null });
    // Aynı bölgede başlayıp biten hamle üst üste binmez: varış kaleye doğru kayar.
    const same = replayShape({ zone: 16, from: 16, to: 16, shot: false });
    expect(same.to!.x).toBeGreaterThan(same.from!.x);
    expect(same.to!.y).toBe(same.from!.y);
  });

  it('2B sahada giriş, kaydedilen çıkış bölgesinden varış bölgesine oynatılır', () => {
    expect(entryFrames({ zone: 16, side: 0, runner: 9, passer: 8, from: 10, to: 16 })).toEqual([
      { zone: 10, side: 0, carrier: 8, kind: '' },
      { zone: 16, side: 0, carrier: 9, kind: '' },
    ]);
    // Dripling: pası veren yok, top taşıyanla başlar.
    expect(entryFrames({ zone: 15, side: 0, runner: 9, passer: -1, from: 12, to: 15 })[0]).toEqual({ zone: 12, side: 0, carrier: 9, kind: '' });
    // Kayıt yoksa tek kare: olayın kendi bölgesi.
    expect(entryFrames({ zone: 16, side: 0, runner: 9, passer: 8 })).toEqual([{ zone: 16, side: 0, carrier: 9, kind: '' }]);
  });
});

describe('pitchLayout — motor konumları ve kritik an kareleri', () => {
  const back = { side: 0, row: 1, lateral: 0.1, spot: { atk: [420, 120], def: [150, 150] } };

  it('oyuncu topa sahipken hücum, değilken savunma konumunda durur; blok topla en çok BLOCK_SHIFT/2 kayar', () => {
    const mid = { x: 0.5, y: 0.5 };
    expect(spotTarget(back, mid, 0).x).toBeCloseTo(0.42, 6);
    expect(spotTarget(back, mid, 1).x).toBeCloseTo(0.15, 6);
    const far = spotTarget(back, { x: 1, y: 0.5 }, 0);
    expect(far.x - 0.42).toBeCloseTo(BLOCK_SHIFT / 2, 6);
    // Konum kaydı yoksa eski diziliş yaklaşımı.
    const plain = { side: 0, row: 1, lateral: 0.1 };
    expect(spotTarget(plain, mid, 0)).toEqual(dotTarget(plain, mid, 0));
    expect(spotPoint([1000, 0])).toEqual({ x: 0.99, y: 0.02 });
  });

  it('giriş: koşan ve eşleşen savunmacı kayıttaki yerinde başlar, savunmacı markaj çizgisiyle bağlanır ve hat taşınır', () => {
    const frames = sceneFrames({ name: 'entry', kind: '', side: 0, zone: 15, p: 9, q: 8, f: 10, e: 15, d: 33, rp: [600, 150], dp: [820, 170], l: 870 });
    expect(frames).toHaveLength(2);
    expect(frames[0]!.moves).toEqual([{ id: 9, at: spotPoint([600, 150]) }, { id: 33, at: spotPoint([820, 170]) }]);
    expect(frames[0]!.line).toBeCloseTo(0.87, 6);
    expect(frames[0]!.link).toEqual([33, 9]);
    // Son karede top ve koşan varış bölgesinde (taşıyan), savunmacı kayıttaki yerinde kalır.
    expect(frames[1]).toMatchObject({ zone: 15, carrier: 9 });
    expect(frames[1]!.moves).toEqual([{ id: 33, at: spotPoint([820, 170]) }]);
  });

  it('kayıt yoksa oyuncu yerleştirilmez ve hat çizilmez', () => {
    const frames = sceneFrames({ name: 'entry', kind: '', side: 0, zone: 15, p: 9, q: 8 });
    expect(frames).toEqual([{ zone: 15, side: 0, carrier: 9, kind: '' }]);
    expect(sceneFrames({ name: 'offside', kind: 'offside', side: 1, zone: 1, p: 9, q: -1 })).toEqual([{ zone: 1, side: 1, carrier: -1, kind: 'offside' }]);
  });

  it('kademe: top kesen savunmacıya geçer; ofsayt: koşan ve hat; kaleci çıkışı: kaleci topun indiği bölgeye', () => {
    const cover = sceneFrames({ name: 'cover', kind: '', side: 1, zone: 12, p: 40, q: 9, e: 16, rp: [700, 500], dp: [860, 480], l: 880 });
    expect(cover).toHaveLength(2);
    expect(cover[0]!.side).toBe(0);
    expect(cover[1]).toMatchObject({ side: 1, carrier: 40, ball: spotPoint([860, 480]) });
    const off = sceneFrames({ name: 'offside', kind: 'offside', side: 0, zone: 16, p: 9, q: -1, rp: [900, 500], l: 880 });
    expect(off[0]).toMatchObject({ kind: 'offside', line: 0.88, moves: [{ id: 9, at: spotPoint([900, 500]) }] });
    const claim = sceneFrames({ name: 'claim', kind: '', side: 1, zone: 13, p: 50, q: 9, e: 16, dp: [920, 500] });
    expect(claim[0]).toMatchObject({ zone: 16, carrier: 50, moves: [{ id: 50, at: zonePoint(16) }] });
    expect(frameKind('offside')).toBe('offside');
  });
});
