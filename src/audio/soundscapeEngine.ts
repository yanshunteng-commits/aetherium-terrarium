import type { ScaleKey, SpiritTier } from '../types';
import { SCALES } from '../config/palettes';

/**
 * Pure Web Audio spatial multi-voice acoustic synthesizer (zero external audio files).
 * Features a procedurally generated stereo hall impulse reverb, soft dynamics limiter,
 * stereo panning mapped to 3D spirit X position, and 4 distinct voices for Tiers 1..4.
 */
export class SoundscapeEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private scale: ScaleKey = 'pentatonic';
  private enabled = false;
  private activeVoices = 0;
  private lastNoteStamp = 0;

  isEnabled(): boolean {
    return this.enabled;
  }

  setScale(scale: ScaleKey): void {
    this.scale = scale;
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.008;
    compressor.release.value = 0.22;

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.72;

    const dryGain = ctx.createGain();
    dryGain.gain.value = 0.68;

    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.42;

    // Synthesize lush 2.4s crystal-hall stereo reverb impulse response
    const convolver = ctx.createConvolver();
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * 2.4);
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, 2.75);
        const white = (Math.random() * 2 - 1) * env;
        // Soft lowpass smoothing inside reverb tail for velvet warmth
        lp = lp * 0.62 + white * 0.38;
        data[i] = lp * 0.42;
      }
    }
    convolver.buffer = impulse;

    dryGain.connect(compressor);
    wetGain.connect(convolver);
    convolver.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    this.masterGain = masterGain;
    this.dryGain = dryGain;
    this.wetGain = wetGain;

    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    return ctx;
  }

  unlock(): boolean {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    this.enabled = true;
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0.72, ctx.currentTime, 0.06);
    }
    return true;
  }

  setEnabled(flag: boolean): boolean {
    if (flag) {
      return this.unlock();
    }
    this.enabled = false;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
    }
    return false;
  }

  toggle(): boolean {
    return this.setEnabled(!this.enabled);
  }

  private pickFrequency(tier: SpiritTier, heightNorm: number): number {
    const freqs = SCALES[this.scale].freqs;
    // Lower tiers sing higher sparkles; Tier 4 Resonance Core anchors low harmonies
    let minIdx = 0;
    let maxIdx = freqs.length - 1;
    if (tier === 1) {
      minIdx = Math.floor(freqs.length * 0.55);
    } else if (tier === 2) {
      minIdx = Math.floor(freqs.length * 0.28);
      maxIdx = Math.floor(freqs.length * 0.8);
    } else if (tier === 3) {
      minIdx = Math.floor(freqs.length * 0.35);
      maxIdx = Math.floor(freqs.length * 0.92);
    } else {
      minIdx = 0;
      maxIdx = Math.floor(freqs.length * 0.38);
    }

    const span = Math.max(1, maxIdx - minIdx);
    const idx = Math.min(freqs.length - 1, minIdx + Math.round(Math.max(0, Math.min(1, heightNorm)) * span));
    return freqs[idx];
  }

  playSpiritNote(tier: SpiritTier, heightNorm: number, velocity = 0.6, pan = 0): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.dryGain || !this.wetGain) return;

    const now = ctx.currentTime;
    if (this.activeVoices >= 18 || now - this.lastNoteStamp < 0.025) return;
    this.lastNoteStamp = now;

    const freq = this.pickFrequency(tier, heightNorm);
    const gainLevel = Math.max(0.02, Math.min(0.24, velocity * 0.16));

    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, now);

    const panner = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.value = Math.max(-0.9, Math.min(0.9, pan));
      out.connect(panner);
      panner.connect(this.dryGain);
      panner.connect(this.wetGain);
    } else {
      out.connect(this.dryGain);
      out.connect(this.wetGain);
    }

    this.activeVoices++;
    let stopAt = now + 1.4;

    if (tier === 1) {
      // Celesta / Glass Bell sparkle (fundamental + metallic 2.756x partial)
      const osc = ctx.createOscillator();
      const over = ctx.createOscillator();
      const overGain = ctx.createGain();
      osc.type = 'sine';
      over.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      over.frequency.setValueAtTime(freq * 2.756, now);
      overGain.gain.setValueAtTime(0.24, now);
      overGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

      out.gain.linearRampToValueAtTime(gainLevel * 0.9, now + 0.009);
      out.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);

      osc.connect(out);
      over.connect(overGain);
      overGain.connect(out);
      stopAt = now + 1.2;
      osc.start(now);
      over.start(now);
      osc.stop(stopAt);
      over.stop(stopAt);
    } else if (tier === 2) {
      // Warm Marimba / Mochi Kalimba Pluck
      const osc = ctx.createOscillator();
      const body = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      osc.type = 'triangle';
      body.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      body.frequency.setValueAtTime(freq * 0.5, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(freq * 4.5, now);
      filter.frequency.exponentialRampToValueAtTime(freq * 1.4, now + 0.45);

      const bodyGain = ctx.createGain();
      bodyGain.gain.value = 0.25;

      out.gain.linearRampToValueAtTime(gainLevel * 1.1, now + 0.012);
      out.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);

      osc.connect(filter);
      body.connect(bodyGain);
      bodyGain.connect(filter);
      filter.connect(out);
      stopAt = now + 1.0;
      osc.start(now);
      body.start(now);
      osc.stop(stopAt);
      body.stop(stopAt);
    } else if (tier === 3) {
      // Ethereal Aether Wing Shimmer Chime (gentle fifth harmonic swell)
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const g2 = ctx.createGain();
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 1.498, now); // pure fifth slightly warm
      g2.gain.value = 0.28;

      out.gain.linearRampToValueAtTime(gainLevel * 0.95, now + 0.08);
      out.gain.exponentialRampToValueAtTime(0.0001, now + 2.15);

      osc1.connect(out);
      osc2.connect(g2);
      g2.connect(out);
      stopAt = now + 2.2;
      osc1.start(now);
      osc2.start(now);
      osc1.stop(stopAt);
      osc2.stop(stopAt);
    } else {
      // Tier 4 Resonance Core: Deep Crystal Singing Bowl / Sub Pad
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const osc3 = ctx.createOscillator();
      const g3 = ctx.createGain();
      osc1.type = 'sine';
      osc2.type = 'sine';
      osc3.type = 'sine';
      osc1.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 1.004, now); // warm meditative beating
      osc3.frequency.setValueAtTime(freq * 2.0, now);
      g3.gain.value = 0.22;

      out.gain.linearRampToValueAtTime(gainLevel * 1.05, now + 0.24);
      out.gain.exponentialRampToValueAtTime(0.0001, now + 3.1);

      osc1.connect(out);
      osc2.connect(out);
      osc3.connect(g3);
      g3.connect(out);
      stopAt = now + 3.2;
      osc1.start(now);
      osc2.start(now);
      osc3.start(now);
      osc1.stop(stopAt);
      osc2.stop(stopAt);
      osc3.stop(stopAt);
    }

    const releaseDelayMs = Math.max(100, (stopAt - now) * 1000 + 60);
    window.setTimeout(() => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      out.disconnect();
      panner?.disconnect();
    }, releaseDelayMs);
  }

  /** Shimmering ascending chord when two spirits fuse and evolve */
  playFusionChord(newTier: SpiritTier): void {
    if (!this.enabled) return;
    const steps = newTier === 4 ? [0.15, 0.35, 0.58, 0.82, 0.96] : [0.25, 0.5, 0.78];
    steps.forEach((h, idx) => {
      window.setTimeout(() => {
        this.playSpiritNote(idx === 0 && newTier === 4 ? 4 : newTier, h, 0.75, (idx - 1) * 0.25);
      }, idx * 85);
    });
  }

  /** Soft glowing wind-chime ripple on breeze */
  playBreezeChime(): void {
    if (!this.enabled) return;
    for (let i = 0; i < 4; i++) {
      window.setTimeout(() => {
        this.playSpiritNote(1, 0.35 + i * 0.18, 0.38, -0.5 + i * 0.33);
      }, i * 110);
    }
  }
}
