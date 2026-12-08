// Tiny WebAudio synth sounds. Silent until the first user gesture.
export class Sound {
  constructor() {
    this.ctx = null;
  }

  ensure() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    } catch (e) { /* audio unavailable — play silent */ }
  }

  _tone(freq, dur, type = 'sine', vol = 0.15, slideTo = null) {
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur);
    } catch (e) { /* ignore */ }
  }

  _noise(dur, vol = 0.2, filterFreq = 1200) {
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(filter).connect(gain).connect(this.ctx.destination);
      src.start(t);
    } catch (e) { /* ignore */ }
  }

  kick(power = 0.5) { this._tone(140 + power * 60, 0.09, 'triangle', 0.22, 70); this._noise(0.06, 0.1, 900); }
  pass() { this._tone(220, 0.07, 'triangle', 0.14, 140); }
  bounce() { this._tone(90, 0.05, 'sine', 0.08, 60); }
  whistle(times = 1) {
    if (!this.ctx) return;
    for (let i = 0; i < times; i++) {
      setTimeout(() => this._tone(2300, 0.28, 'square', 0.06), i * 340);
    }
  }
  cheer() { this._noise(1.4, 0.22, 900); this._tone(520, 0.5, 'sine', 0.05, 780); }
  click() { this._tone(660, 0.05, 'sine', 0.1); }
}
