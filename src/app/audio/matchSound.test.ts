import { describe, expect, it, vi } from 'vitest';
import { cueOf, MatchSound, topCue } from './matchSound';

describe('maç sesleri', () => {
  it('golün sesi kimin attığına göre değişir, sıradan olay sessizdir', () => {
    expect(cueOf('goal', true)).toBe('goal');
    expect(cueOf('goal', false)).toBe('conceded');
    expect(cueOf('ownGoal', true)).toBe('goal');
    expect(cueOf('kickoff', false)).toBe('long');
    expect(cueOf('fullTime', false)).toBe('end');
    expect(cueOf('var', false)).toBe('check');
    expect(cueOf('post', false)).toBe('near');
    for (const kind of ['attack', 'tackle', 'entry', 'foul', 'corner', 'sub']) expect(cueOf(kind, true)).toBeNull();
  });

  it('aynı adımda birkaç olay varsa yalnız en önemlisi duyulur', () => {
    expect(topCue([null, 'whistle', 'goal', 'long'])).toBe('goal');
    expect(topCue(['whistle', 'near'])).toBe('near');
    expect(topCue([null, null])).toBeNull();
    expect(topCue([])).toBeNull();
  });

  it('durdurulup hemen açılınca yeniden çalar; maç bitince uğultu söner, yeni maçta geri gelir', () => {
    const param = () => ({ value: 0, log: [] as [string, number][], setValueAtTime(v: number) { this.log.push(['set', v]); }, linearRampToValueAtTime(v: number) { this.log.push(['ramp', v]); }, cancelScheduledValues() { this.log.push(['cancel', 0]); } });
    const gains: { gain: ReturnType<typeof param> }[] = [];
    const calls: string[] = [];
    const node = () => ({ connect: (to: unknown) => to, start: () => undefined, frequency: param(), Q: param(), gain: param() });
    class Fake {
      state = 'running';
      currentTime = 0;
      sampleRate = 10;
      destination = {};
      createBuffer = () => ({ getChannelData: () => new Float32Array(20) });
      createBufferSource = node;
      createBiquadFilter = node;
      createOscillator = node;
      createGain = () => { const g = node(); gains.push(g); return g; };
      suspend = () => { calls.push('suspend'); return Promise.resolve(); };
      resume = () => { calls.push('resume'); return Promise.resolve(); };
    }
    const events = { addEventListener: () => undefined, removeEventListener: () => undefined };
    vi.stubGlobal('window', { AudioContext: Fake });
    vi.stubGlobal('document', { ...events, hidden: false });
    try {
      const sound = new MatchSound();
      sound.start();
      // Durdurma isteği henüz işlememişken (durum hâlâ 'running') açılırsa da devam isteği gider.
      sound.stop();
      sound.start();
      expect(calls).toEqual(['resume', 'suspend', 'resume']);
      const bed = gains[1]!.gain;
      sound.hush();
      expect(bed.log.at(-1)).toEqual(['ramp', 0]);
      sound.stop();
      sound.start();
      expect(bed.log.slice(-2)).toEqual([['cancel', 0], ['set', 1]]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('sesi desteklemeyen ortamda hata vermez', () => {
    const sound = new MatchSound();
    expect(() => {
      sound.start();
      sound.play('goal');
    }).not.toThrow();
  });
});
