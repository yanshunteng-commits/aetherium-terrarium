/**
 * Zero-CDN Microphone Acoustic Resonance Analyzer.
 * Separates broadband breath/blowing (breeze swirl) from tonal humming/claps (chorus resonance).
 */
export interface MicCallbacks {
  onBreath: (strength: number) => void;
  onTone: (pitchNorm: number, energy: number) => void;
  onEnergy: (level: number) => void;
  onStateChange: (active: boolean, message?: string) => void;
}

export class MicResonanceAnalyzer {
  private stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> | null = null;
  private timeData: Float32Array<ArrayBuffer> | null = null;
  private active = false;
  private lastBreathAt = 0;
  private lastToneAt = 0;
  private callbacks: MicCallbacks;

  constructor(callbacks: MicCallbacks) {
    this.callbacks = callbacks;
  }

  isActive(): boolean {
    return this.active;
  }

  async toggle(): Promise<boolean> {
    if (this.active) {
      this.stop();
      return false;
    }
    return this.start();
  }

  async start(): Promise<boolean> {
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      this.callbacks.onStateChange(false, '当前浏览器不支持麦克风声场采样');
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: false,
          autoGainControl: true
        }
      });
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);

      this.stream = stream;
      this.ctx = ctx;
      this.analyser = analyser;
      this.freqData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      this.timeData = new Float32Array(new ArrayBuffer(analyser.fftSize * 4));
      this.active = true;
      this.callbacks.onStateChange(true, '声场共振已开启：轻吹起风，哼唱或拍手触发精灵合唱');
      return true;
    } catch {
      this.callbacks.onStateChange(false, '未获得麦克风权限，可继续用键鼠/触控互动');
      return false;
    }
  }

  stop(): void {
    this.active = false;
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.analyser = null;
    this.callbacks.onEnergy(0);
    this.callbacks.onStateChange(false);
  }

  sample(nowMs: number): void {
    if (!this.active || !this.analyser || !this.freqData || !this.timeData) return;

    this.analyser.getByteFrequencyData(this.freqData);
    this.analyser.getFloatTimeDomainData(this.timeData);

    // RMS energy
    let sumSq = 0;
    let zeroCrossings = 0;
    let prev = this.timeData[0];
    for (let i = 1; i < this.timeData.length; i++) {
      const v = this.timeData[i];
      sumSq += v * v;
      if ((prev >= 0 && v < 0) || (prev < 0 && v >= 0)) zeroCrossings++;
      prev = v;
    }
    const rms = Math.sqrt(sumSq / this.timeData.length);
    const normEnergy = Math.min(1, rms * 5.2);
    this.callbacks.onEnergy(normEnergy);

    if (rms < 0.032) return;

    // Split low/mid tonal band vs high broadband breath band
    const bins = this.freqData.length;
    let lowMidSum = 0;
    let highSum = 0;
    let peakVal = 0;
    let peakIdx = 4;

    for (let i = 3; i < Math.min(bins, 140); i++) {
      const val = this.freqData[i];
      if (i < 48) {
        lowMidSum += val;
        if (val > peakVal) {
          peakVal = val;
          peakIdx = i;
        }
      } else {
        highSum += val;
      }
    }

    const zcr = zeroCrossings / this.timeData.length;
    const isBreath = highSum > lowMidSum * 0.95 && zcr > 0.14;

    if (isBreath && nowMs - this.lastBreathAt > 420) {
      this.lastBreathAt = nowMs;
      this.callbacks.onBreath(Math.min(1.6, normEnergy * 1.45));
    } else if (peakVal > 115 && nowMs - this.lastToneAt > 240) {
      this.lastToneAt = nowMs;
      const pitchNorm = Math.max(0, Math.min(1, (peakIdx - 4) / 42));
      this.callbacks.onTone(pitchNorm, normEnergy);
    }
  }
}
