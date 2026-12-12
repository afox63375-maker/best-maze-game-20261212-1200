// Procedural sound for The Ninth Lantern: every note is an oscillator, so the
// game ships no audio files. A low two-note drone hums under the vault, steps
// tick softly, shards chime, the key rings an arpeggio, and the gate answers
// with a deep bell. Browsers only allow audio after a gesture, so the context
// is created on the first key press or click; M (or the speaker button) mutes.

export class LanternAudio {
  constructor() {
    this.context = null;
    this.master = null;
    this.muted = false;
    this.stepFlip = false;
  }

  /** Create the context on the first user gesture; safe to call repeatedly. */
  wake() {
    if (this.context) {
      if (this.context.state === 'suspended') this.context.resume();
      return;
    }
    const Factory = window.AudioContext || window.webkitAudioContext;
    if (!Factory) return;
    this.context = new Factory();
    this.master = this.context.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.context.destination);
    this.startDrone();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  /** The flooded vault breathing: two detuned sines through a slow swell. */
  startDrone() {
    const ctx = this.context;
    const gain = ctx.createGain();
    gain.gain.value = 0.035;
    const swell = ctx.createOscillator();
    swell.frequency.value = 0.07;
    const swellGain = ctx.createGain();
    swellGain.gain.value = 0.018;
    swell.connect(swellGain);
    swellGain.connect(gain.gain);
    for (const frequency of [73.42, 110.0, 146.83]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = frequency;
      osc.connect(gain);
      osc.start();
    }
    gain.connect(this.master);
    swell.start();
  }

  /** One enveloped note. `when` is seconds from now; `glideTo` bends the pitch. */
  tone(frequency, seconds, type, volume, when, glideTo) {
    if (!this.context || this.muted) return;
    const ctx = this.context;
    const start = ctx.currentTime + (when || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(frequency, start);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, start + seconds);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume || 0.16, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  /** A soft footstep on wet stone, alternating pitch like two feet. */
  step() {
    this.stepFlip = !this.stepFlip;
    this.tone(this.stepFlip ? 196 : 174, 0.07, 'triangle', 0.045);
  }

  bump() {
    this.tone(92, 0.1, 'sine', 0.1, 0, 64);
  }

  shard(found, total) {
    const ladder = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const note = ladder[Math.min(ladder.length - 1, found - 1)] || 523.25;
    this.tone(note, 0.34, 'sine', 0.18);
    this.tone(note * 2, 0.22, 'sine', 0.07);
    if (found === total) this.tone(1318.5, 0.5, 'sine', 0.14, 0.12);
  }

  key() {
    for (const [index, note] of [659.25, 830.61, 987.77, 1318.51].entries()) {
      this.tone(note, 0.42, 'triangle', 0.16, index * 0.09);
    }
  }

  gate() {
    this.tone(98, 1.4, 'sine', 0.3);
    this.tone(196, 1.1, 'sine', 0.16, 0.02);
    this.tone(293.66, 0.9, 'triangle', 0.1, 0.05);
    this.tone(587.33, 0.7, 'sine', 0.08, 0.18);
  }

  hit() {
    this.tone(220, 0.4, 'sawtooth', 0.12, 0, 82);
    this.tone(55, 0.5, 'sine', 0.24);
  }

  wardenNear() {
    this.tone(1174.66, 0.16, 'sine', 0.035, 0, 1108.73);
  }

  clear(stars) {
    const melody = [523.25, 659.25, 783.99, 1046.5];
    melody.forEach((note, index) => this.tone(note, 0.55, 'triangle', 0.16, index * 0.13));
    if (stars >= 3) this.tone(1567.98, 0.8, 'sine', 0.12, 0.55);
  }

  win() {
    const melody = [392, 523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.51];
    melody.forEach((note, index) => this.tone(note, 0.7, 'triangle', 0.16, index * 0.16));
    this.tone(196, 2.2, 'sine', 0.2, 0.1);
  }

  click() {
    this.tone(740, 0.06, 'triangle', 0.08);
  }
}
