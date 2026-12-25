import type { SurfaceType } from './types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private waterfallGain: GainNode | null = null;
  private fireGain: GainNode | null = null;
  private unlocked = false;
  private masterVol = 0.8;
  private sfxVol = 0.85;
  private lastBirdTime = 0;

  unlock() {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVol;
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVol;
      this.sfxGain.connect(this.masterGain);

      this.windGain = this.createNoiseLoop(350, 'bandpass', 0.045, 0.8);
      this.rainGain = this.createNoiseLoop(1800, 'highpass', 0.0, 0.5);
      this.waterfallGain = this.createNoiseLoop(620, 'bandpass', 0.0, 0.45);
      this.fireGain = this.createNoiseLoop(950, 'bandpass', 0.0, 1.4);

      this.unlocked = true;
    } catch {
      // Ignore audio errors on restricted devices
    }
  }

  private createNoiseLoop(freq: number, type: BiquadFilterType, initialGain: number, q: number): GainNode {
    const ctx = this.ctx!;
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;

    const gain = ctx.createGain();
    gain.gain.value = initialGain;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain!);
    src.start();
    return gain;
  }

  setVolumes(master: number, sfx: number) {
    this.masterVol = master;
    this.sfxVol = sfx;
    if (this.masterGain) this.masterGain.gain.value = master;
    if (this.sfxGain) this.sfxGain.gain.value = sfx;
  }

  updateAmbience(time: number, rainIntensity: number, waterfallDist: number, fireDist: number, dayFactor: number) {
    if (!this.ctx || !this.unlocked) return;
    const now = this.ctx.currentTime;
    if (this.windGain) {
      const targetWind = 0.03 + 0.02 * Math.sin(time * 0.25) + rainIntensity * 0.05;
      this.windGain.gain.setTargetAtTime(targetWind, now, 0.25);
    }
    if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(rainIntensity * 0.09, now, 0.3);
    }
    if (this.waterfallGain) {
      const wf = Math.max(0, 1 - waterfallDist / 28);
      this.waterfallGain.gain.setTargetAtTime(wf * wf * 0.14, now, 0.2);
    }
    if (this.fireGain) {
      const ff = Math.max(0, 1 - fireDist / 12);
      this.fireGain.gain.setTargetAtTime(ff * ff * 0.09, now, 0.2);
    }

    // Occasional birds during day, owl at night
    if (time - this.lastBirdTime > 9 + Math.random() * 11) {
      this.lastBirdTime = time;
      if (dayFactor > 0.35 && rainIntensity < 0.4) {
        this.playBirdChirp();
      } else if (dayFactor < 0.2) {
        this.playOwl();
      }
    }
  }

  private playBirdChirp() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const base = 1800 + Math.random() * 700;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.35, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(base * 0.9, now + 0.18);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.025, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  private playOwl() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.45);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.03, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.52);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.55);
  }

  playFootstep(surface: SurfaceType) {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    if (surface === 'wood') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(140 + Math.random() * 25, now);
      osc.frequency.exponentialRampToValueAtTime(65, now + 0.09);
      g.gain.setValueAtTime(0.09, now);
    } else if (surface === 'water') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(260 + Math.random() * 90, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.14);
      g.gain.setValueAtTime(0.06, now);
    } else if (surface === 'gravel') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(190 + Math.random() * 80, now);
      osc.frequency.exponentialRampToValueAtTime(80, now + 0.07);
      g.gain.setValueAtTime(0.025, now);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(95 + Math.random() * 25, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.08);
      g.gain.setValueAtTime(0.07, now);
    }
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playChop() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(185 + Math.random() * 35, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.12);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  playTreeFall() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.55);
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.65);
  }

  playPickup() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.09);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  playBuild() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [160, 220].forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.08);
      g.gain.setValueAtTime(0.14, now + idx * 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.08 + 0.15);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.16);
    });
  }

  playHit() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(80, now + 0.11);
    g.gain.setValueAtTime(0.15, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }
}
