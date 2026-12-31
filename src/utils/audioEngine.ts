import type { MusicConfig, MusicTrackId } from '../shared/types';

export type FireworkShape =
  | 'sphere'
  | 'star'
  | 'spiral'
  | 'heart'
  | 'ring'
  | 'flower'
  | 'lightning';

type MusicMode = 'ambient' | 'celebration';

class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicDelay: DelayNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private musicTimer: number | null = null;
  private previewTimer: number | null = null;
  private celebrationBedTimer: number | null = null;
  private previewStep = 0;
  private previewTrackId: MusicTrackId | null = null;
  private stepIndex = 0;
  private enabled = false;
  private mode: MusicMode = 'ambient';
  private musicConfig: MusicConfig = {
    enabled: true,
    trackId: 'cosmic_anthem',
  };

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.78;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.46;
      this.musicGain.connect(this.masterGain);

      // Gentle celestial stereo-like echo trail for falling sky plucks
      this.musicDelay = this.ctx.createDelay(1.0);
      this.musicDelay.delayTime.value = 0.36;
      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 2200;
      const feedback = this.ctx.createGain();
      feedback.gain.value = 0.34;
      this.musicDelay.connect(delayFilter);
      delayFilter.connect(feedback);
      feedback.connect(this.musicDelay);
      delayFilter.connect(this.musicGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.65;
      this.sfxGain.connect(this.masterGain);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setMode(mode: MusicMode): void {
    const prev = this.mode;
    if (prev === mode) return;
    this.mode = mode;
    this.stepIndex = 0;
    if (mode === 'celebration') {
      if (this.enabled) {
        this.playCelebrationSoundback();
        this.startCelebrationBed();
      }
    } else {
      this.stopCelebrationBed();
    }
    if (this.enabled) {
      this.restartMusicLoop();
    }
  }

  public setMusicConfig(config: MusicConfig): void {
    const changed =
      this.musicConfig.enabled !== config.enabled ||
      this.musicConfig.trackId !== config.trackId;
    this.musicConfig = { ...config };
    if (changed && this.enabled) {
      this.stepIndex = 0;
      this.restartMusicLoop();
    }
  }

  public async toggle(): Promise<boolean> {
    if (this.enabled) {
      this.disable();
      return false;
    }
    await this.enable();
    return this.enabled;
  }

  public async enable(): Promise<void> {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return;
      }
    }
    this.stopPreview();
    this.enabled = true;
    if (this.masterGain) {
      const now = ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.78, now, 0.14);
    }
    this.restartMusicLoop();
  }

  public disable(): void {
    this.enabled = false;
    this.stopCelebrationBed();
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx && this.masterGain && this.previewTimer === null) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.12);
    }
  }

  /**
   * Previews the epic celebration soundback (crowd cheer/applause, triumphant brass fanfare,
   * and sparkling New Year bell cascade) from the admin settings panel.
   */
  public async previewSoundback(): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return false;
      }
    }
    this.stopPreview();
    if (this.masterGain) {
      const now = ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.82, now, 0.08);
    }
    this.playCelebrationSoundbackInternal(ctx, 1.0);
    return true;
  }

  public async previewTrack(trackId: MusicTrackId): Promise<boolean> {
    if (this.previewTrackId === trackId) {
      this.stopPreview();
      return false;
    }
    const ctx = this.ensureContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return false;
      }
    }
    this.stopPreview();
    if (this.masterGain) {
      const now = ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.78, now, 0.08);
    }
    this.previewTrackId = trackId;
    this.previewStep = 0;

    const tick = () => {
      if (!this.ctx || !this.musicGain || this.ctx.state !== 'running') return;
      if (this.previewTrackId === 'cosmic_anthem') {
        this.playCosmicBacksoundStep(this.ctx, this.musicGain, this.previewStep, 'ambient');
      }
      this.previewStep += 1;
    };
    tick();
    this.previewTimer = window.setInterval(tick, 272); // ~110 BPM eighth-note drive
    return true;
  }

  public stopPreview(): void {
    if (this.previewTimer !== null) {
      window.clearInterval(this.previewTimer);
      this.previewTimer = null;
    }
    this.previewTrackId = null;
    if (!this.enabled && this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.1);
    }
  }

  private restartMusicLoop(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (!this.enabled || !this.musicConfig.enabled) return;

    this.playMusicBeat();
    const intervalMs = this.mode === 'celebration' ? 250 : 272; // 120 BPM celebration / 110 BPM epic countdown
    this.musicTimer = window.setInterval(() => {
      if (this.enabled && this.musicConfig.enabled) {
        this.playMusicBeat();
      }
    }, intervalMs);
  }

  private playMusicBeat(): void {
    const ctx = this.ctx;
    const out = this.musicGain;
    if (!ctx || !out || ctx.state !== 'running' || !this.musicConfig.enabled) return;

    if (this.musicConfig.trackId === 'cosmic_anthem') {
      this.playCosmicBacksoundStep(ctx, out, this.stepIndex, this.mode);
    }
    this.stepIndex += 1;
  }

  /**
   * "Backsound Perayaan Kosmik" — epic cinematic Web Audio anthem in D minor -> F -> Bb -> C.
   * Built with wide detuned analog pads, deep sub-bass warmth, driving muted eighth-note
   * ostinato pulse, atmospheric shimmer swells, and euphoric festival energy during celebration.
   */
  private playCosmicBacksoundStep(
    ctx: AudioContext,
    out: GainNode,
    rawStep: number,
    mode: MusicMode
  ): void {
    const now = ctx.currentTime;
    const step = rawStep % 32; // 4 bars x 8 eighth-notes
    const bar = Math.floor(step / 8); // 0..3
    const beat = step % 8; // 0..7
    const isCeleb = mode === 'celebration';
    const barDur = isCeleb ? 2.0 : 2.18;

    // Epic trailer/anthem progression: Dm9 -> Fmaj7 -> Bbadd9 -> Csus4/C
    const bassRoots = [73.42, 87.31, 58.27, 65.41]; // D2, F2, Bb1, C2
    const padChords: number[][] = [
      [146.83, 220.0, 261.63, 329.63], // Dm7(9)
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [116.54, 174.61, 220.0, 293.66], // Bbmaj7
      [130.81, 196.0, 261.63, 329.63], // Cadd
    ];

    // Driving warm synth ostinato bass/mid pulse (classic cinematic build)
    const ostinatoPattern: number[][] = [
      [146.83, 220.0, 146.83, 261.63, 146.83, 220.0, 293.66, 220.0],
      [174.61, 220.0, 174.61, 261.63, 174.61, 220.0, 329.63, 261.63],
      [116.54, 174.61, 116.54, 220.0, 116.54, 174.61, 293.66, 220.0],
      [130.81, 196.0, 130.81, 261.63, 130.81, 196.0, 329.63, 261.63],
    ];

    // High atmospheric shimmer notes on wide offbeats
    const shimmerNotes = [587.33, 659.25, 698.46, 523.25];

    // 1. Lush wide cosmic pad + deep sub-bass on bar downbeat
    if (beat === 0) {
      padChords[bar].forEach((freq, idx) => {
        const oscA = ctx.createOscillator();
        const oscB = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        oscA.type = idx === 0 ? 'sawtooth' : 'triangle';
        oscB.type = 'sawtooth';
        oscA.frequency.setValueAtTime(freq, now);
        oscB.frequency.setValueAtTime(freq, now);
        oscA.detune.setValueAtTime(idx % 2 === 0 ? -7 : 7, now);
        oscB.detune.setValueAtTime(idx % 2 === 0 ? 6 : -6, now);

        filter.type = 'lowpass';
        filter.Q.value = 1.6;
        filter.frequency.setValueAtTime(isCeleb ? 780 : 340, now);
        filter.frequency.exponentialRampToValueAtTime(isCeleb ? 2450 : 1280, now + barDur * 0.65);
        filter.frequency.exponentialRampToValueAtTime(isCeleb ? 1400 : 480, now + barDur * 1.15);

        const peak = (isCeleb ? 0.044 : 0.032) / (idx === 0 ? 1 : 1.18);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(peak, now + 0.35);
        gain.gain.exponentialRampToValueAtTime(peak * 0.85, now + barDur * 0.78);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + barDur * 1.25);

        oscA.connect(filter);
        oscB.connect(filter);
        filter.connect(gain);
        gain.connect(out);
        if (this.musicDelay && isCeleb) {
          gain.connect(this.musicDelay);
        }

        oscA.start(now);
        oscB.start(now);
        oscA.stop(now + barDur * 1.3);
        oscB.stop(now + barDur * 1.3);
      });

      // Rich deep sub-bass foundation
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(bassRoots[bar], now);
      subGain.gain.setValueAtTime(0.0001, now);
      subGain.gain.exponentialRampToValueAtTime(isCeleb ? 0.22 : 0.16, now + 0.14);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + barDur * 1.05);
      sub.connect(subGain);
      subGain.connect(out);
      sub.start(now);
      sub.stop(now + barDur * 1.1);
    }

    // 2. Driving muted cinematic synth ostinato (steady momentum)
    const pulseFreq = ostinatoPattern[bar][beat];
    const osc = ctx.createOscillator();
    const pFilter = ctx.createBiquadFilter();
    const pGain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(pulseFreq, now);

    pFilter.type = 'lowpass';
    pFilter.Q.value = 2.4;
    const accent = beat === 0 || beat === 3 || beat === 6;
    pFilter.frequency.setValueAtTime(
      isCeleb ? (accent ? 2300 : 1200) : accent ? 1150 : 620,
      now
    );
    pFilter.frequency.exponentialRampToValueAtTime(220, now + 0.2);

    pGain.gain.setValueAtTime(0.0001, now);
    pGain.gain.exponentialRampToValueAtTime(
      isCeleb ? (accent ? 0.068 : 0.04) : accent ? 0.048 : 0.026,
      now + 0.012
    );
    pGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    osc.connect(pFilter);
    pFilter.connect(pGain);
    pGain.connect(out);
    if (this.musicDelay && accent) {
      pGain.connect(this.musicDelay);
    }
    osc.start(now);
    osc.stop(now + 0.24);

    // 3. Cinematic low drum / festival kick
    const shouldKick = isCeleb ? beat % 2 === 0 : beat === 0 || beat === 4;
    if (shouldKick) {
      const kick = ctx.createOscillator();
      const kGain = ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(isCeleb ? 132 : 98, now);
      kick.frequency.exponentialRampToValueAtTime(isCeleb ? 38 : 34, now + (isCeleb ? 0.16 : 0.24));
      kGain.gain.setValueAtTime(isCeleb ? 0.2 : 0.12, now);
      kGain.gain.exponentialRampToValueAtTime(0.0001, now + (isCeleb ? 0.21 : 0.3));
      kick.connect(kGain);
      kGain.connect(out);
      kick.start(now);
      kick.stop(now + (isCeleb ? 0.24 : 0.32));
    }

    // 4. Crisp air hi-hat shimmer in celebration mode
    if (isCeleb && this.noiseBuffer && beat % 2 === 1) {
      const hat = ctx.createBufferSource();
      hat.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 6800;
      const hGain = ctx.createGain();
      hGain.gain.setValueAtTime(0.0001, now);
      hGain.gain.exponentialRampToValueAtTime(0.024, now + 0.004);
      hGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
      hat.connect(hp);
      hp.connect(hGain);
      hGain.connect(out);
      hat.start(now);
      hat.stop(now + 0.085);
    }

    // 5. Sweeping starlight high chime accent once per bar
    if (beat === 4 || (isCeleb && beat === 0)) {
      const star = ctx.createOscillator();
      const sGain = ctx.createGain();
      star.type = 'sine';
      star.frequency.setValueAtTime(shimmerNotes[bar] * (isCeleb && beat === 0 ? 2 : 1), now);
      sGain.gain.setValueAtTime(0.0001, now);
      sGain.gain.exponentialRampToValueAtTime(isCeleb ? 0.048 : 0.032, now + 0.035);
      sGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);
      star.connect(sGain);
      sGain.connect(out);
      if (this.musicDelay) {
        sGain.connect(this.musicDelay);
      }
      star.start(now);
      star.stop(now + 1.42);
    }
  }

  public playRocketWhistle(): void {
    if (!this.enabled || !this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const startFreq = 460 + Math.random() * 260;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(startFreq * 2.15, now + 0.34);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.04, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.42);
  }

  /**
   * Grand celebration soundback bed: warm applause/cheer crowd swell, triumphant brass fanfare,
   * and shimmering golden New Year chime cascade.
   */
  public playCelebrationSoundback(): void {
    if (!this.enabled || !this.ctx || !this.sfxGain || !this.noiseBuffer || this.ctx.state !== 'running') {
      return;
    }
    this.playCelebrationSoundbackInternal(this.ctx, 1.0);
  }

  private startCelebrationBed(): void {
    this.stopCelebrationBed();
    if (!this.enabled) return;
    this.celebrationBedTimer = window.setInterval(() => {
      if (!this.enabled || this.mode !== 'celebration' || !this.ctx || this.ctx.state !== 'running') {
        return;
      }
      this.playApplauseSwell(this.ctx, 0.34, 3.6);
    }, 3900);
  }

  private stopCelebrationBed(): void {
    if (this.celebrationBedTimer !== null) {
      window.clearInterval(this.celebrationBedTimer);
      this.celebrationBedTimer = null;
    }
  }

  private playApplauseSwell(ctx: AudioContext, level: number, durationSec: number): void {
    if (!this.sfxGain || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Two offset band-passed noise layers recreate a wide cheering crowd & applause wash
    const layers = [
      { freq: 950, q: 0.7, delay: 0.0, peak: 0.18 * level },
      { freq: 2150, q: 0.9, delay: 0.08, peak: 0.14 * level },
      { freq: 580, q: 1.4, delay: 0.04, peak: 0.11 * level },
    ];
    for (const layer of layers) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(layer.freq, now + layer.delay);
      filter.frequency.linearRampToValueAtTime(layer.freq * 1.18, now + layer.delay + durationSec * 0.4);
      filter.frequency.linearRampToValueAtTime(layer.freq * 0.92, now + layer.delay + durationSec);
      filter.Q.value = layer.q;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now + layer.delay);
      gain.gain.exponentialRampToValueAtTime(layer.peak, now + layer.delay + 0.55);
      gain.gain.exponentialRampToValueAtTime(layer.peak * 0.72, now + layer.delay + durationSec * 0.72);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + layer.delay + durationSec);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      src.start(now + layer.delay);
      src.stop(now + layer.delay + durationSec + 0.1);
    }

    // Subtle clapping transients
    const clapCount = Math.floor(durationSec * 9);
    for (let i = 0; i < clapCount; i++) {
      const t = now + 0.1 + Math.random() * (durationSec - 0.3);
      const pop = ctx.createBufferSource();
      pop.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1400 + Math.random() * 1400;
      bp.Q.value = 2.2;
      const pg = ctx.createGain();
      pg.gain.setValueAtTime(0.0001, t);
      pg.gain.exponentialRampToValueAtTime((0.025 + Math.random() * 0.03) * level, t + 0.005);
      pg.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
      pop.connect(bp);
      bp.connect(pg);
      pg.connect(this.sfxGain);
      pop.start(t);
      pop.stop(t + 0.065);
    }
  }

  private playCelebrationSoundbackInternal(ctx: AudioContext, level: number): void {
    if (!this.sfxGain || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // 1. Crowd cheer & applause wave
    this.playApplauseSwell(ctx, 1.0 * level, 5.2);

    // 2. Triumphant New Year brass fanfare progression (A major soaring fifths -> bright chord)
    const fanfareEvents: Array<{ t: number; dur: number; notes: number[]; vol: number }> = [
      { t: 0.05, dur: 0.38, notes: [440, 554.37], vol: 0.09 },
      { t: 0.42, dur: 0.38, notes: [554.37, 659.25], vol: 0.1 },
      { t: 0.78, dur: 0.44, notes: [659.25, 880], vol: 0.11 },
      { t: 1.22, dur: 2.8, notes: [220, 440, 554.37, 659.25, 880], vol: 0.13 },
    ];

    for (const ev of fanfareEvents) {
      ev.notes.forEach((freq) => {
        const osc = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc2.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + ev.t);
        osc2.frequency.setValueAtTime(freq * 1.004, now + ev.t);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(650, now + ev.t);
        filter.frequency.exponentialRampToValueAtTime(2800, now + ev.t + 0.18);
        filter.frequency.exponentialRampToValueAtTime(1100, now + ev.t + ev.dur);

        gain.gain.setValueAtTime(0.0001, now + ev.t);
        gain.gain.exponentialRampToValueAtTime((ev.vol / ev.notes.length) * level * 2.2, now + ev.t + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + ev.t + ev.dur);

        osc.connect(filter);
        osc2.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxGain!);
        osc.start(now + ev.t);
        osc2.start(now + ev.t);
        osc.stop(now + ev.t + ev.dur + 0.08);
        osc2.stop(now + ev.t + ev.dur + 0.08);
      });
    }

    // 3. Golden sparkling bell chime cascade
    const bells = [880, 987.77, 1108.73, 1318.51, 1479.98, 1760];
    bells.forEach((freq, idx) => {
      const t = now + 0.28 + idx * 0.14;
      const bell = ctx.createOscillator();
      const bg = ctx.createGain();
      bell.type = 'sine';
      bell.frequency.setValueAtTime(freq, t);
      bg.gain.setValueAtTime(0.0001, t);
      bg.gain.exponentialRampToValueAtTime(0.075 * level, t + 0.015);
      bg.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
      bell.connect(bg);
      bg.connect(this.sfxGain!);
      if (this.musicDelay) {
        bg.connect(this.musicDelay);
      }
      bell.start(t);
      bell.stop(t + 1.65);
    });
  }

  /**
   * Dramatic rising-pitch countdown tick for the final 10 -> 1 seconds,
   * climbing in pitch and tension right into the DUARRR supernova boom.
   */
  public playFinalCountdownTick(secondsLeft: number): void {
    if (!this.enabled || !this.ctx || !this.sfxGain || this.ctx.state !== 'running') {
      return;
    }
    const clamped = Math.min(10, Math.max(1, Math.round(secondsLeft)));
    const urgency = (10 - clamped) / 9; // 0 at 10s -> 1 at 1s
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Musical ascending tension notes (D4 -> A5)
    const freqs = [293.66, 329.63, 349.23, 392.0, 440.0, 493.88, 554.37, 659.25, 783.99, 880.0];
    const baseFreq = freqs[10 - clamped] ?? 440;

    // Crisp metallic clock chime ping
    const ping = ctx.createOscillator();
    const pGain = ctx.createGain();
    ping.type = 'triangle';
    ping.frequency.setValueAtTime(baseFreq, now);
    ping.frequency.exponentialRampToValueAtTime(baseFreq * 1.03, now + 0.16);
    pGain.gain.setValueAtTime(0.0001, now);
    pGain.gain.exponentialRampToValueAtTime(0.18 + urgency * 0.14, now + 0.01);
    pGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28 + urgency * 0.12);
    ping.connect(pGain);
    pGain.connect(this.sfxGain);
    if (this.musicDelay) {
      pGain.connect(this.musicDelay);
    }
    ping.start(now);
    ping.stop(now + 0.45);

    // Tight cinematic heartbeat sub-pulse growing stronger near 1
    const sub = ctx.createOscillator();
    const sGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(92 + urgency * 48, now);
    sub.frequency.exponentialRampToValueAtTime(36, now + 0.22);
    sGain.gain.setValueAtTime(0.22 + urgency * 0.22, now);
    sGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
    sub.connect(sGain);
    sGain.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 0.28);

    // High crystalline tick transient
    if (this.noiseBuffer) {
      const click = ctx.createBufferSource();
      click.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2200 + urgency * 2400, now);
      bp.Q.value = 3.2;
      const cGain = ctx.createGain();
      cGain.gain.setValueAtTime(0.0001, now);
      cGain.gain.exponentialRampToValueAtTime(0.12 + urgency * 0.08, now + 0.004);
      cGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
      click.connect(bp);
      bp.connect(cGain);
      cGain.connect(this.sfxGain);
      click.start(now);
      click.stop(now + 0.06);
    }
  }

  public playSupernovaBoom(): void {
    if (!this.enabled || !this.ctx || !this.sfxGain || !this.noiseBuffer || this.ctx.state !== 'running') {
      return;
    }
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Massive sub-bass shockwave drop
    const boom = ctx.createOscillator();
    const bGain = ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(145, now);
    boom.frequency.exponentialRampToValueAtTime(24, now + 1.35);
    bGain.gain.setValueAtTime(0.65, now);
    bGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.55);
    boom.connect(bGain);
    bGain.connect(this.sfxGain);
    boom.start(now);
    boom.stop(now + 1.65);

    // Wide roaring thunderous noise wash
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3200, now);
    filter.frequency.exponentialRampToValueAtTime(160, now + 1.8);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.55, now);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.sfxGain);
    noise.start(now);
    noise.stop(now + 2.0);

    // Layer triumphant celebration soundback directly after BOOM
    window.setTimeout(() => {
      if (this.enabled && this.ctx && this.ctx.state === 'running') {
        this.playCelebrationSoundbackInternal(this.ctx, 0.9);
      }
    }, 180);
  }

  public playFireworkBurst(shape: FireworkShape, intensity: number = 1): void {
    if (
      !this.enabled ||
      !this.ctx ||
      !this.sfxGain ||
      !this.noiseBuffer ||
      this.ctx.state !== 'running'
    ) {
      return;
    }

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const vol = Math.min(1, Math.max(0.25, intensity));

    // Deep resonant boom
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    const basePitch = shape === 'lightning' ? 160 : shape === 'sphere' ? 112 : 96;
    sub.frequency.setValueAtTime(basePitch + Math.random() * 28, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.42);

    subGain.gain.setValueAtTime(0.32 * vol, now);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);

    sub.connect(subGain);
    subGain.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 0.52);

    // Filtered noise burst with echo-like tail
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = shape === 'lightning' ? 'bandpass' : 'lowpass';
    filter.frequency.setValueAtTime(
      shape === 'lightning' ? 2400 : shape === 'heart' ? 1200 : 1800,
      now
    );
    filter.frequency.exponentialRampToValueAtTime(220, now + 0.72);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.28 * vol, now);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.78);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.sfxGain);
    noise.start(now);
    noise.stop(now + 0.85);

    // Sparkling crackling pops
    const crackleCount = shape === 'flower' || shape === 'spiral' ? 5 : 3;
    for (let i = 0; i < crackleCount; i++) {
      const delay = 0.08 + Math.random() * 0.34;
      const pop = ctx.createBufferSource();
      pop.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(2800 + Math.random() * 2400, now + delay);

      const pGain = ctx.createGain();
      pGain.gain.setValueAtTime(0.085 * vol, now + delay);
      pGain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.065);

      pop.connect(hp);
      hp.connect(pGain);
      pGain.connect(this.sfxGain);
      pop.start(now + delay);
      pop.stop(now + delay + 0.075);
    }
  }
}

export const audioEngine = new AudioEngine();
