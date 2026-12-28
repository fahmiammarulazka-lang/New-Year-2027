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
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private musicTimer: number | null = null;
  private stepIndex = 0;
  private enabled = false;
  private mode: MusicMode = 'ambient';

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.72;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.42;
      this.musicGain.connect(this.masterGain);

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
    if (this.mode === mode) return;
    this.mode = mode;
    this.stepIndex = 0;
    if (this.enabled) {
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
    this.enabled = true;
    if (this.masterGain) {
      const now = ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.72, now, 0.15);
    }
    this.restartMusicLoop();
  }

  public disable(): void {
    this.enabled = false;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.12);
    }
  }

  private restartMusicLoop(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (!this.enabled) return;

    this.playMusicBeat();
    const intervalMs = this.mode === 'celebration' ? 520 : 1900;
    this.musicTimer = window.setInterval(() => {
      if (this.enabled) {
        this.playMusicBeat();
      }
    }, intervalMs);
  }

  private playMusicBeat(): void {
    const ctx = this.ctx;
    const out = this.musicGain;
    if (!ctx || !out || ctx.state !== 'running') return;

    if (this.mode === 'ambient') {
      this.playAmbientPhrase(ctx, out);
    } else {
      this.playCelebrationPhrase(ctx, out);
    }
    this.stepIndex += 1;
  }

  private playAmbientPhrase(ctx: AudioContext, out: GainNode): void {
    const now = ctx.currentTime;
    const chords = [
      [130.81, 196.0, 246.94, 329.63], // Cmaj7
      [110.0, 164.81, 220.0, 261.63], // Am7
      [146.83, 220.0, 261.63, 329.63], // Dm9
      [98.0, 146.83, 196.0, 246.94], // Gmaj
    ];
    const melody = [523.25, 659.25, 587.33, 783.99, 659.25, 493.88, 523.25, 392.0];

    if (this.stepIndex % 2 === 0) {
      const chord = chords[Math.floor(this.stepIndex / 2) % chords.length];
      chord.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(680, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.045 / chord.length + 0.015, now + 0.9);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 4.1);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(out);
        osc.start(now);
        osc.stop(now + 4.3);
      });
    }

    // Soft celestial bell chime
    const note = melody[this.stepIndex % melody.length];
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(note, now + 0.2);
    gain.gain.setValueAtTime(0.0001, now + 0.2);
    gain.gain.exponentialRampToValueAtTime(0.045, now + 0.26);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.1);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now + 0.2);
    osc.stop(now + 2.2);
  }

  private playCelebrationPhrase(ctx: AudioContext, out: GainNode): void {
    const now = ctx.currentTime;
    const step = this.stepIndex % 16;

    const progression = [
      [261.63, 329.63, 392.0, 523.25], // C
      [196.0, 246.94, 293.66, 392.0], // G
      [220.0, 261.63, 329.63, 440.0], // Am
      [174.61, 220.0, 261.63, 349.23], // F
    ];
    const chord = progression[Math.floor(step / 4) % progression.length];

    // Warm uplifting chord stab on bar downbeats
    if (step % 4 === 0) {
      chord.forEach((freq) => {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1600, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.055, now + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(out);
        osc.start(now);
        osc.stop(now + 1.55);
      });

      // Soft celebratory kick pulse
      const kick = ctx.createOscillator();
      const kGain = ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(125, now);
      kick.frequency.exponentialRampToValueAtTime(42, now + 0.16);
      kGain.gain.setValueAtTime(0.14, now);
      kGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
      kick.connect(kGain);
      kGain.connect(out);
      kick.start(now);
      kick.stop(now + 0.22);
    }

    // Joyful sparkling arpeggio
    const arpFreq = chord[step % chord.length] * (step % 2 === 0 ? 2 : 1);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(arpFreq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.06, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.45);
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
