/**
 * Maç sesleri: düdük, tribün uğultusu, gol sevinci ve kaçan pozisyon. Hazır ses dosyası yoktur; hepsi tarayıcıda (Web Audio) üretilir.
 * Ses yalnız canlı maç ekranında çalar, ekrandaki düğmeyle kapanır (`Prefs.matchSound`). Tarayıcı sesi desteklemiyorsa sessizce geçilir.
 */

export type Cue = 'whistle' | 'long' | 'end' | 'goal' | 'conceded' | 'near' | 'check';

const CUES: Record<string, Cue> = {
  kickoff: 'long', secondHalf: 'long', extraStart: 'long', extraSecond: 'long', halfTime: 'end', normalEnd: 'end', extraHalf: 'end', fullTime: 'end',
  penalty: 'long', yellow: 'whistle', red: 'long', secondYellow: 'long', offside: 'whistle', freeKick: 'whistle', var: 'check',
  shotSaved: 'near', post: 'near', penaltyMissed: 'near',
};

/** Önce çalınan: aynı adımda birkaç olay geldiyse yalnız en önemlisinin sesi duyulur. */
const RANK: readonly Cue[] = ['goal', 'conceded', 'end', 'check', 'long', 'near', 'whistle'];

/** Olayın sesi; sessiz olayda null. `mine`: gol kullanıcının hanesine yazıldı. */
export function cueOf(kind: string, mine: boolean): Cue | null {
  if (kind === 'goal' || kind === 'ownGoal') return mine ? 'goal' : 'conceded';
  return CUES[kind] ?? null;
}

/** Aynı adımdaki seslerin en önemlisi. */
export function topCue(cues: readonly (Cue | null)[]): Cue | null {
  return RANK.find((c) => cues.includes(c)) ?? null;
}

/** Ana ses düzeyi: telefonda rahatsız etmeyecek kadar kısık. */
const VOLUME = 0.5;
const CROWD = 0.05;
/** Maç bitince tribünün susması (sn). */
const HUSH_S = 8;

/** Beyaz gürültü (iki saniye, döngüyle): tribün sesinin hammaddesi. */
function noiseBuffer(ctx: AudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

export class MatchSound {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  /** Sürekli uğultunun düzeyi: maçta 1, maç bitince söner. */
  private bed: GainNode | null = null;
  private on = false;

  /** Tribün uğultusunu başlatır. Tarayıcı sesi ancak dokunuştan sonra açıyorsa ilk dokunuşta devreye girer. */
  start(): void {
    if (this.on) return;
    this.on = true;
    if (this.ctx === null) {
      const Ctor = typeof window === 'undefined' ? undefined : window.AudioContext;
      if (!Ctor) return;
      try {
        this.ctx = new Ctor();
        this.noise = noiseBuffer(this.ctx);
        this.out = this.ctx.createGain();
        this.out.gain.value = VOLUME;
        this.out.connect(this.ctx.destination);
        this.bed = this.ctx.createGain();
        this.bed.connect(this.out);
        this.crowd(this.ctx, this.bed);
      } catch {
        this.ctx = null;
        return;
      }
    }
    this.bed?.gain.cancelScheduledValues(this.ctx.currentTime);
    this.bed?.gain.setValueAtTime(1, this.ctx.currentTime);
    this.wake();
    document.addEventListener('pointerdown', this.wake);
    document.addEventListener('visibilitychange', this.watch);
  }

  /** Bütün sesleri keser (ekran kapandı, ses kapatıldı). */
  stop(): void {
    this.on = false;
    document.removeEventListener('pointerdown', this.wake);
    document.removeEventListener('visibilitychange', this.watch);
    void this.ctx?.suspend().catch(() => undefined);
  }

  /** Maç bitti: bitiş düdüğü duyulur, uğultu yavaşça söner. Yeni maçta `start` onu geri getirir. */
  hush(): void {
    if (!this.on || this.ctx === null || this.bed === null) return;
    const at = this.ctx.currentTime;
    this.bed.gain.setValueAtTime(1, at);
    this.bed.gain.linearRampToValueAtTime(0, at + HUSH_S);
  }

  play(cue: Cue): void {
    if (!this.on || this.ctx === null || this.ctx.state !== 'running') return;
    const at = this.ctx.currentTime + 0.02;
    if (cue === 'whistle') this.whistle(at, 0.22);
    else if (cue === 'long') this.whistle(at, 0.55);
    else if (cue === 'end') [0, 0.42, 0.84].forEach((d, i) => this.whistle(at + d, i === 2 ? 0.8 : 0.25));
    else if (cue === 'check') this.beeps(at);
    else if (cue === 'goal') this.swell(at, 900, 0.55, 3.2);
    else if (cue === 'conceded') this.swell(at, 420, 0.22, 1.8);
    else this.swell(at, 620, 0.24, 1.1);
  }

  private readonly wake = (): void => {
    // Durum denetlenmez: az önce istenen durdurma henüz işlememişken 'running' görünür, sonra ses kapalı kalırdı.
    if (this.on && !document.hidden) void this.ctx?.resume().catch(() => undefined);
  };

  /** Uygulama arka plana geçince ses durur, dönünce sürer. */
  private readonly watch = (): void => {
    if (document.hidden) void this.ctx?.suspend().catch(() => undefined);
    else this.wake();
  };

  /** Sürekli uğultu: süzülmüş gürültü, yavaş dalgalanan düzeyle. */
  private crowd(ctx: AudioContext, out: AudioNode): void {
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 480;
    band.Q.value = 0.6;
    const gain = ctx.createGain();
    gain.gain.value = CROWD;
    const wave = ctx.createOscillator();
    wave.frequency.value = 0.13;
    const depth = ctx.createGain();
    depth.gain.value = CROWD * 0.35;
    wave.connect(depth).connect(gain.gain);
    source.connect(band).connect(gain).connect(out);
    source.start();
    wave.start();
  }

  /** Hakem düdüğü: birbirine yakın iki tiz ses ve bilyenin titremesi. */
  private whistle(at: number, seconds: number): void {
    const ctx = this.ctx!;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.09, at + 0.02);
    gain.gain.setValueAtTime(0.09, at + seconds - 0.04);
    gain.gain.linearRampToValueAtTime(0, at + seconds);
    const trill = ctx.createOscillator();
    trill.frequency.value = 32;
    const depth = ctx.createGain();
    depth.gain.value = 90;
    trill.connect(depth);
    for (const hz of [2750, 2920]) {
      const tone = ctx.createOscillator();
      tone.frequency.value = hz;
      depth.connect(tone.frequency);
      tone.connect(gain);
      tone.start(at);
      tone.stop(at + seconds);
    }
    gain.connect(this.out!);
    trill.start(at);
    trill.stop(at + seconds);
  }

  /** Tribünün yükselip sönen sesi: gol sevinci, kaçan pozisyonun uğultusu. */
  private swell(at: number, hz: number, level: number, seconds: number): void {
    const ctx = this.ctx!;
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.setValueAtTime(hz * 0.7, at);
    band.frequency.linearRampToValueAtTime(hz, at + seconds * 0.2);
    band.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(level, at + seconds * 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    source.connect(band).connect(gain).connect(this.out!);
    source.start(at);
    source.stop(at + seconds);
  }

  /** Video hakem incelemesi: iki kısa, yumuşak uyarı sesi. */
  private beeps(at: number): void {
    const ctx = this.ctx!;
    [0, 0.2].forEach((delay) => {
      const tone = ctx.createOscillator();
      tone.frequency.value = 740;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, at + delay);
      gain.gain.linearRampToValueAtTime(0.08, at + delay + 0.02);
      gain.gain.linearRampToValueAtTime(0, at + delay + 0.14);
      tone.connect(gain).connect(this.out!);
      tone.start(at + delay);
      tone.stop(at + delay + 0.15);
    });
  }
}

/** Uygulamada tek ses çıkışı vardır. */
export const matchSound = new MatchSound();
