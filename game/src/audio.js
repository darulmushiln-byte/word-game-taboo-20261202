// TABOO TILES sound: a small in-code WebAudio manager. No audio files,
// no network -- every sound is a synthesized oscillator or filtered
// noise burst, routed through one master gain so the mute button and
// the M key silence everything at once. The context is created lazily
// on the first user gesture (browser autoplay policy).

export const AudioManager = {
  ctx: null,
  master: null,
  muted: false,

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
  },

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  },

  // One oscillator note: frequency, length in seconds, wave shape,
  // volume, and an optional slide to a second frequency.
  tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const start = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), start + dur);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(vol, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  },

  // A short burst of filtered noise (used for the taboo buzz).
  noise(dur, freq = 800, vol = 0.25, delay = 0) {
    if (!this.ctx || this.muted) return;
    const start = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(start);
  },

  click() { this.tone(660, 0.06, 'square', 0.08); },
  pick() { this.tone(520, 0.07, 'triangle', 0.12, 780); },
  unpick() { this.tone(420, 0.06, 'triangle', 0.08, 300); },
  // Two-note accept chime, rising.
  accept() {
    this.tone(523.25, 0.12, 'sine', 0.2);
    this.tone(783.99, 0.22, 'sine', 0.2, null, 0.09);
  },
  // Dull thud for a word that is not in the list.
  reject() { this.tone(180, 0.16, 'triangle', 0.16, 120); },
  // The taboo detonation: a harsh descending sawtooth buzz plus noise.
  taboo() {
    this.tone(220, 0.35, 'sawtooth', 0.22, 55);
    this.noise(0.3, 500, 0.2);
  },
  roundClear() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.18, null, i * 0.09));
  },
  lifeLost() { this.tone(330, 0.3, 'sine', 0.18, 110); },
  win() {
    [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5].forEach((f, i) =>
      this.tone(f, 0.22, 'triangle', 0.18, null, i * 0.11));
  },
  lose() {
    [392, 329.63, 261.63, 196].forEach((f, i) => this.tone(f, 0.3, 'sine', 0.16, null, i * 0.16));
  },
};
