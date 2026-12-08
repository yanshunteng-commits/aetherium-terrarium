import type { ScaleKey, SpiritTier } from '../types';
import { SCALES } from '../config/palettes';
import { DEFAULT_VOICE_PACK } from '../assets/voicePack';

type VoiceCategory = 'raccoonTaunts' | 'raccoonDust' | 'thanosRage' | 'thanosSnap';

/**
 * Pure Web Audio Pedro-Bounce + Zako Synthesizer + Real Embedded Douyin-Style Voice Pack
 * (decoded AudioBuffers from embedded MP3s, plus 1-click user custom MP3/M4A/WAV override).
 */
export class SoundscapeEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;
  private scale: ScaleKey = 'pedro';
  private enabled = false;
  private voiceEnabled = true;
  private activeVoices = 0;
  private lastNoteStamp = 0;
  private lastVoicePlayAt = 0;
  private beatStep = 0;
  private noiseBuffer: AudioBuffer | null = null;

  // Decoded real MP3 voice buffers
  private voiceBuffers: Record<VoiceCategory, AudioBuffer[]> = {
    raccoonTaunts: [],
    raccoonDust: [],
    thanosRage: [],
    thanosSnap: []
  };
  private voiceCursors: Record<VoiceCategory, number> = {
    raccoonTaunts: 0,
    raccoonDust: 0,
    thanosRage: 0,
    thanosSnap: 0
  };
  private customBuffers: { raccoon: AudioBuffer | null; thanos: AudioBuffer | null } = {
    raccoon: null,
    thanos: null
  };
  private customNames: { raccoon: string; thanos: string } = {
    raccoon: '牢二视频声线 · 少年痞气小浣熊（4 条）',
    thanos: '牢二视频声线 · 低沉磁性灭霸（4 条）'
  };
  private decodingStarted = false;
  private currentVoiceNode: AudioBufferSourceNode | null = null;

  isEnabled(): boolean {
    return this.enabled;
  }

  isVoiceEnabled(): boolean {
    return this.voiceEnabled;
  }

  getVoiceLabel(faction: 'raccoon' | 'thanos'): string {
    return this.customNames[faction];
  }

  setScale(scale: ScaleKey): void {
    this.scale = scale;
  }

  setVoiceEnabled(flag: boolean): boolean {
    this.voiceEnabled = flag;
    if (!flag) {
      this.stopActiveVoice();
    } else if (this.enabled) {
      this.playVoiceClip('raccoonTaunts', 0, true);
    }
    return this.voiceEnabled;
  }

  toggleVoice(): boolean {
    return this.setVoiceEnabled(!this.voiceEnabled);
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return this.ctx;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 16;
    compressor.ratio.value = 4.5;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.2;

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.82;

    const dryGain = ctx.createGain();
    dryGain.gain.value = 0.65;

    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.30;

    const voiceGain = ctx.createGain();
    voiceGain.gain.value = 1.05;

    // Crisp noise buffer for finger snap crack & hi-hats
    const nLen = Math.floor(ctx.sampleRate * 0.5);
    const nBuf = ctx.createBuffer(1, nLen, ctx.sampleRate);
    const nData = nBuf.getChannelData(0);
    for (let i = 0; i < nLen; i++) nData[i] = Math.random() * 2 - 1;
    this.noiseBuffer = nBuf;

    // 1.8s stereo reverb
    const convolver = ctx.createConvolver();
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * 1.8);
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const white = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.8);
        lp = lp * 0.58 + white * 0.42;
        data[i] = lp * 0.36;
      }
    }
    convolver.buffer = impulse;

    dryGain.connect(compressor);
    wetGain.connect(convolver);
    convolver.connect(compressor);
    voiceGain.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    this.masterGain = masterGain;
    this.dryGain = dryGain;
    this.wetGain = wetGain;
    this.voiceGain = voiceGain;

    if (ctx.state === 'suspended') void ctx.resume();
    this.preloadEmbeddedVoices(ctx);
    return ctx;
  }

  private async decodeDataUri(ctx: AudioContext, dataUri: string): Promise<AudioBuffer | null> {
    try {
      const b64 = dataUri.split(',')[1];
      if (!b64) return null;
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return await ctx.decodeAudioData(bytes.buffer.slice(0));
    } catch {
      return null;
    }
  }

  private preloadEmbeddedVoices(ctx: AudioContext): void {
    if (this.decodingStarted) return;
    this.decodingStarted = true;

    const categories: VoiceCategory[] = ['raccoonTaunts', 'raccoonDust', 'thanosRage', 'thanosSnap'];
    categories.forEach((cat) => {
      const uris = DEFAULT_VOICE_PACK[cat];
      uris.forEach((uri) => {
        void this.decodeDataUri(ctx, uri).then((buf) => {
          if (buf) this.voiceBuffers[cat].push(buf);
        });
      });
    });
  }

  async setCustomVoiceFile(faction: 'raccoon' | 'thanos', file: File): Promise<string> {
    const ctx = this.ensureContext();
    if (!ctx) throw new Error('浏览器不支持音频解码');
    const arrBuf = await file.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrBuf.slice(0));
    this.customBuffers[faction] = decoded;
    this.customNames[faction] = `已替换：${file.name.slice(0, 22)}`;
    // Preview immediately!
    this.enabled = true;
    this.voiceEnabled = true;
    this.playVoiceClip(faction === 'raccoon' ? 'raccoonTaunts' : 'thanosRage', 0, true);
    return this.customNames[faction];
  }

  resetCustomVoices(): void {
    this.customBuffers.raccoon = null;
    this.customBuffers.thanos = null;
    this.customNames.raccoon = '牢二视频声线 · 少年痞气小浣熊（4 条）';
    this.customNames.thanos = '牢二视频声线 · 低沉磁性灭霸（4 条）';
  }

  private stopActiveVoice(): void {
    if (this.currentVoiceNode) {
      try {
        this.currentVoiceNode.stop();
        this.currentVoiceNode.disconnect();
      } catch {
        // Already ended
      }
      this.currentVoiceNode = null;
    }
  }

  playVoiceClip(category: VoiceCategory, pan = 0, force = false): void {
    if (!this.enabled || !this.voiceEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.voiceGain) return;

    const nowMs = performance.now();
    const cooldown = category === 'thanosSnap' || category === 'raccoonDust' ? 200 : 1450;
    if (!force && nowMs - this.lastVoicePlayAt < cooldown) return;

    const isRaccoon = category === 'raccoonTaunts' || category === 'raccoonDust';
    let buffer: AudioBuffer | null = isRaccoon ? this.customBuffers.raccoon : this.customBuffers.thanos;

    if (!buffer) {
      const list = this.voiceBuffers[category];
      if (!list || list.length === 0) return;
      const idx = this.voiceCursors[category] % list.length;
      this.voiceCursors[category]++;
      buffer = list[idx];
    }

    this.lastVoicePlayAt = nowMs;
    this.stopActiveVoice();

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const panner = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.value = Math.max(-0.75, Math.min(0.75, pan));
      src.connect(panner);
      panner.connect(this.voiceGain);
    } else {
      src.connect(this.voiceGain);
    }

    this.currentVoiceNode = src;
    src.onended = () => {
      if (this.currentVoiceNode === src) this.currentVoiceNode = null;
      panner?.disconnect();
    };
    src.start(ctx.currentTime);
  }

  unlock(): boolean {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    this.enabled = true;
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0.82, ctx.currentTime, 0.05);
    }
    return true;
  }

  setEnabled(flag: boolean): boolean {
    if (flag) return this.unlock();
    this.enabled = false;
    this.stopActiveVoice();
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.06);
    }
    return false;
  }

  toggle(): boolean {
    return this.setEnabled(!this.enabled);
  }

  private pickFrequency(tier: SpiritTier, heightNorm: number): number {
    const freqs = SCALES[this.scale].freqs;
    let minIdx = 0;
    let maxIdx = freqs.length - 1;
    if (tier === 1) minIdx = Math.floor(freqs.length * 0.52);
    else if (tier === 2) {
      minIdx = Math.floor(freqs.length * 0.36);
      maxIdx = Math.floor(freqs.length * 0.88);
    } else if (tier === 3) {
      minIdx = Math.floor(freqs.length * 0.1);
      maxIdx = Math.floor(freqs.length * 0.52);
    } else {
      minIdx = 0;
      maxIdx = Math.floor(freqs.length * 0.34);
    }
    const span = Math.max(1, maxIdx - minIdx);
    const idx = Math.min(freqs.length - 1, minIdx + Math.round(Math.max(0, Math.min(1, heightNorm)) * span));
    return freqs[idx];
  }

  playBeatPulse(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.dryGain) return;

    const now = ctx.currentTime;
    const step = this.beatStep++ % 8;

    if (this.scale === 'pedro' || this.scale === 'zako') {
      if (step % 2 === 0) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(148, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.13);
        g.gain.setValueAtTime(0.19, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.connect(g);
        g.connect(this.dryGain);
        osc.start(now);
        osc.stop(now + 0.17);
      } else if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 6800;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.055, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        src.connect(hp);
        hp.connect(g);
        g.connect(this.dryGain);
        src.start(now);
        src.stop(now + 0.07);
      }

      const bassPattern = [146.83, 293.66, 174.61, 349.23, 196.0, 392.0, 164.81, 329.63];
      const bf = bassPattern[step] * (this.scale === 'zako' ? 1.122 : 1.0);
      const bOsc = ctx.createOscillator();
      const bFilt = ctx.createBiquadFilter();
      const bGain = ctx.createGain();
      bOsc.type = 'sawtooth';
      bOsc.frequency.setValueAtTime(bf, now);
      bFilt.type = 'lowpass';
      bFilt.frequency.setValueAtTime(880, now);
      bFilt.frequency.exponentialRampToValueAtTime(220, now + 0.16);
      bGain.gain.setValueAtTime(0.065, now);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      bOsc.connect(bFilt);
      bFilt.connect(bGain);
      bGain.connect(this.dryGain);
      bOsc.start(now);
      bOsc.stop(now + 0.19);
    }
  }

  playSpiritNote(tier: SpiritTier, heightNorm: number, velocity = 0.6, pan = 0): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.dryGain || !this.wetGain) return;

    const now = ctx.currentTime;
    if (this.activeVoices >= 18 || now - this.lastNoteStamp < 0.025) return;
    this.lastNoteStamp = now;

    const freq = this.pickFrequency(tier, heightNorm);
    const gainLevel = Math.max(0.02, Math.min(0.2, velocity * 0.15));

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
    let stopAt = now + 0.85;

    if (tier === 1 || tier === 2) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      osc.type = this.scale === 'luminous' ? 'sine' : tier === 2 ? 'square' : 'triangle';
      osc.frequency.setValueAtTime(freq * (tier === 2 ? 0.94 : 1.0), now);
      if (tier === 2) {
        osc.frequency.linearRampToValueAtTime(freq * 1.18, now + 0.07);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.96, now + 0.22);
      }
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(freq * 4.2, now);
      filter.frequency.exponentialRampToValueAtTime(freq * 1.3, now + 0.35);

      out.gain.linearRampToValueAtTime(gainLevel * 0.8, now + 0.012);
      out.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);

      osc.connect(filter);
      filter.connect(out);
      stopAt = now + 0.6;
      osc.start(now);
      osc.stop(stopAt);
    } else if (tier === 3) {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 0.5, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(720, now);
      filter.frequency.exponentialRampToValueAtTime(220, now + 0.65);

      out.gain.linearRampToValueAtTime(gainLevel * 0.9, now + 0.03);
      out.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(out);
      stopAt = now + 0.9;
      osc1.start(now);
      osc2.start(now);
      osc1.stop(stopAt);
      osc2.stop(stopAt);
    } else {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const osc3 = ctx.createOscillator();
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc3.type = 'sine';
      osc1.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 1.5, now);
      osc3.frequency.setValueAtTime(freq * 2.005, now);

      out.gain.linearRampToValueAtTime(gainLevel * 0.85, now + 0.12);
      out.gain.exponentialRampToValueAtTime(0.0001, now + 2.0);

      osc1.connect(out);
      osc2.connect(out);
      osc3.connect(out);
      stopAt = now + 2.05;
      osc1.start(now);
      osc2.start(now);
      osc3.start(now);
      osc1.stop(stopAt);
      osc2.stop(stopAt);
      osc3.stop(stopAt);
    }

    window.setTimeout(() => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      out.disconnect();
      panner?.disconnect();
    }, (stopAt - now) * 1000 + 60);
  }

  playTauntChirp(pan = 0, forceVoice = false): void {
    this.playSpiritNote(2, 0.72, 0.72, pan);
    window.setTimeout(() => this.playSpiritNote(2, 0.88, 0.65, pan), 115);
    this.playVoiceClip('raccoonTaunts', pan, forceVoice);
  }

  playThanosRageVoice(pan = 0, forceVoice = false): void {
    this.playVoiceClip('thanosRage', pan, forceVoice);
  }

  playInfinitySnap(): void {
    this.playVoiceClip('thanosSnap', 0, true);
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.dryGain || !this.wetGain) return;

    const now = ctx.currentTime;
    const snapTime = now + 0.28;

    if (this.noiseBuffer) {
      const snapSrc = ctx.createBufferSource();
      snapSrc.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2600, snapTime);
      bp.Q.value = 2.4;
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.001, snapTime);
      sg.gain.linearRampToValueAtTime(0.95, snapTime + 0.004);
      sg.gain.exponentialRampToValueAtTime(0.001, snapTime + 0.085);
      snapSrc.connect(bp);
      bp.connect(sg);
      sg.connect(this.dryGain);
      sg.connect(this.wetGain);
      snapSrc.start(snapTime);
      snapSrc.stop(snapTime + 0.1);
    }

    const click = ctx.createOscillator();
    const cg = ctx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(1650, snapTime);
    click.frequency.exponentialRampToValueAtTime(240, snapTime + 0.045);
    cg.gain.setValueAtTime(0.55, snapTime);
    cg.gain.exponentialRampToValueAtTime(0.001, snapTime + 0.055);
    click.connect(cg);
    cg.connect(this.dryGain);
    click.start(snapTime);
    click.stop(snapTime + 0.06);

    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(118, snapTime + 0.02);
    sub.frequency.exponentialRampToValueAtTime(34, snapTime + 1.4);
    subG.gain.setValueAtTime(0.001, snapTime);
    subG.gain.linearRampToValueAtTime(0.62, snapTime + 0.04);
    subG.gain.exponentialRampToValueAtTime(0.0001, snapTime + 1.85);
    sub.connect(subG);
    subG.connect(this.dryGain);
    subG.connect(this.wetGain);
    sub.start(snapTime);
    sub.stop(snapTime + 1.9);

    const stoneFreqs = [261.63, 329.63, 392.0, 523.25, 659.25, 987.77];
    stoneFreqs.forEach((f, idx) => {
      const t = snapTime + 0.05 + idx * 0.055;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.1, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
      o.connect(g);
      g.connect(this.wetGain!);
      o.start(t);
      o.stop(t + 1.65);
    });

    // Follow up with tragic comedic raccoon dusting cry!
    window.setTimeout(() => {
      this.playVoiceClip('raccoonDust', 0.25, true);
    }, 1550);
  }

  playFusionChord(newTier: SpiritTier): void {
    if (!this.enabled) return;
    const steps = newTier === 4 ? [0.15, 0.35, 0.58, 0.82, 0.96] : [0.25, 0.52, 0.8];
    steps.forEach((h, idx) => {
      window.setTimeout(() => {
        this.playSpiritNote(newTier, h, 0.7, (idx - 1) * 0.25);
      }, idx * 75);
    });
  }

  playBreezeChime(): void {
    if (!this.enabled) return;
    for (let i = 0; i < 4; i++) {
      window.setTimeout(() => {
        this.playSpiritNote(1, 0.35 + i * 0.18, 0.4, -0.5 + i * 0.33);
      }, i * 100);
    }
  }
}
