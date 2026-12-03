// Apex Drift GP — all sound is synthesized with WebAudio: no audio files.
// Engine hum follows speed, skids are filtered noise, and the countdown,
// checkpoint and finish cues are short oscillator phrases.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.skidSrc = null;
    this.skidGain = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      // Engine: two detuned saws through a low-pass filter.
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 60;
      const osc2 = this.ctx.createOscillator();
      osc2.type = 'square';
      osc2.frequency.value = 30;
      const g2 = this.ctx.createGain();
      g2.gain.value = 0.4;
      this.engineOsc.connect(filter);
      osc2.connect(g2);
      g2.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.ctx.destination);
      this.engineOsc.start();
      osc2.start();
      this.osc2 = osc2;
      // Skid: looped white noise through a band-pass filter.
      const len = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.skidSrc = this.ctx.createBufferSource();
      this.skidSrc.buffer = buf;
      this.skidSrc.loop = true;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1100;
      bp.Q.value = 0.8;
      this.skidGain = this.ctx.createGain();
      this.skidGain.gain.value = 0;
      this.skidSrc.connect(bp);
      bp.connect(this.skidGain);
      this.skidGain.connect(this.ctx.destination);
      this.skidSrc.start();
    } catch {
      this.ctx = null;
      return false;
    }
    return true;
  }

  setEngine(speedRatio, boosting) {
    if (!this.ctx || this.muted) return;
    const rpm = 55 + speedRatio * 165 + (boosting ? 30 : 0);
    this.engineOsc.frequency.setTargetAtTime(rpm, this.ctx.currentTime, 0.05);
    this.osc2.frequency.setTargetAtTime(rpm / 2, this.ctx.currentTime, 0.05);
    this.engineGain.gain.setTargetAtTime(0.05 + speedRatio * 0.075, this.ctx.currentTime, 0.1);
  }

  setSkid(amount) {
    if (!this.ctx || this.muted) return;
    this.skidGain.gain.setTargetAtTime(Math.min(0.12, amount * 0.12), this.ctx.currentTime, 0.05);
  }

  idle() {
    if (!this.ctx) return;
    this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
    this.skidGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
  }

  beep(freq, dur = 0.12, type = 'sine', vol = 0.18) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start(t);
    o.stop(t + dur);
  }

  count(final) {
    this.beep(final ? 880 : 440, final ? 0.35 : 0.14, 'square', 0.16);
  }

  checkpoint() {
    this.beep(660, 0.1, 'sine', 0.14);
    setTimeout(() => this.beep(990, 0.14, 'sine', 0.14), 90);
  }

  fanfare() {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.beep(f, 0.22, 'triangle', 0.18), i * 130));
  }

  thud() {
    this.beep(90, 0.18, 'sawtooth', 0.22);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.idle();
    return this.muted;
  }
}
