class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private tone(
    freq: number,
    endFreq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    delay = 0,
  ) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), now + dur);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  private noise(dur: number, vol: number, filterFreq = 900) {
    const ctx = this.ensure();
    if (!ctx) return;
    const size = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, size, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < size; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / size);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.2;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  }

  slash(comboStep = 1) {
    const pitch = comboStep === 3 ? 280 : comboStep === 2 ? 420 : 360;
    this.noise(0.11, 0.09, 1400 + comboStep * 250);
    this.tone(pitch, pitch * 0.38, 0.1, 'triangle', 0.055);
  }

  hit(isCrit = false) {
    if (isCrit) {
      this.tone(680, 220, 0.14, 'square', 0.06);
      this.tone(1120, 880, 0.18, 'triangle', 0.06, 0.02);
    } else {
      this.tone(240, 80, 0.09, 'sawtooth', 0.055);
    }
    this.noise(0.07, isCrit ? 0.11 : 0.06, isCrit ? 2200 : 800);
  }

  block(parry = false) {
    if (parry) {
      this.tone(1240, 620, 0.25, 'triangle', 0.09);
      this.tone(1860, 1420, 0.22, 'sine', 0.07, 0.02);
    } else {
      this.tone(440, 180, 0.12, 'square', 0.055);
    }
  }

  spin() {
    this.noise(0.32, 0.09, 1600);
    this.tone(260, 620, 0.16, 'triangle', 0.06);
    this.tone(620, 220, 0.22, 'triangle', 0.05, 0.14);
  }

  slam() {
    this.noise(0.38, 0.16, 260);
    this.tone(140, 36, 0.36, 'sawtooth', 0.12);
    this.tone(90, 28, 0.4, 'sine', 0.14);
  }

  bolt() {
    this.tone(860, 340, 0.18, 'sine', 0.07);
    this.tone(1280, 520, 0.16, 'triangle', 0.05, 0.02);
  }

  dash() {
    this.noise(0.16, 0.07, 2000);
    this.tone(480, 820, 0.1, 'sine', 0.045);
  }

  coin() {
    this.tone(980, 1320, 0.09, 'sine', 0.045);
    this.tone(1320, 1760, 0.11, 'sine', 0.04, 0.04);
  }

  potion() {
    this.tone(420, 640, 0.14, 'sine', 0.06);
    this.tone(640, 880, 0.18, 'triangle', 0.05, 0.08);
  }

  chest() {
    this.tone(523, 523, 0.12, 'triangle', 0.065, 0);
    this.tone(659, 659, 0.12, 'triangle', 0.065, 0.08);
    this.tone(784, 784, 0.16, 'triangle', 0.07, 0.16);
    this.tone(1046, 1046, 0.28, 'sine', 0.075, 0.24);
  }

  levelUp() {
    [440, 554, 659, 880].forEach((f, idx) => {
      this.tone(f, f * 1.02, 0.22, 'triangle', 0.07, idx * 0.08);
    });
  }

  bossHorn() {
    this.tone(130, 124, 0.65, 'sawtooth', 0.09, 0);
    this.tone(98, 92, 0.8, 'sawtooth', 0.08, 0.12);
    this.tone(195, 185, 0.55, 'triangle', 0.05, 0.22);
  }

  bossDefeat() {
    [392, 523, 659, 784, 1046].forEach((f, idx) => {
      this.tone(f, f * 1.01, 0.34, 'triangle', 0.075, idx * 0.09);
    });
  }

  hatch() {
    this.tone(500, 920, 0.18, 'sine', 0.06);
    this.tone(740, 1240, 0.22, 'triangle', 0.06, 0.1);
  }

  uiClick() {
    this.tone(660, 520, 0.045, 'triangle', 0.03);
  }

  hurt() {
    this.tone(180, 72, 0.18, 'sawtooth', 0.08);
  }

  splash() {
    this.noise(0.42, 0.14, 720);
    this.noise(0.28, 0.09, 1850);
    this.tone(240, 82, 0.24, 'sine', 0.075);
  }
}

export const sfx = new SoundEngine();
