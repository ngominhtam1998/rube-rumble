// Procedural Web Audio API Synthesizer + Adaptive Groove Sequencer for Rube Rumble
// 100% zero external audio files, zero CDN latency, harmonic pentatonic combo scaling.

const PENTATONIC_HZ = [
  261.63, // C4
  293.66, // D4
  329.63, // E4
  392.00, // G4
  440.00, // A4
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.00, // A5
  1046.50, // C6
  1174.66, // D6
  1318.51, // E6
  1567.98, // G6
];

const BASS_PATTERN = [130.81, 0, 130.81, 146.83, 164.81, 0, 196.0, 164.81, 130.81, 0, 196.0, 164.81, 146.83, 0, 110.0, 123.47];
const ARP_PATTERN = [523.25, 659.25, 783.99, 1046.5, 880.0, 783.99, 659.25, 587.33];

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.noiseBuf = null;
    this.userMuted = false;
    this.hostMuted = false;
    this.musicEnabled = true;
    this.intensity = 0; // 0 = menu/build calm, 1 = launch showdown energy
    this.stepTimer = null;
    this.stepIdx = 0;
    this.lastEventTime = new Map();
  }

  get muted() {
    return this.userMuted || this.hostMuted;
  }

  unlock() {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.72;
        this.master.connect(this.ctx.destination);

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = 0.85;
        this.sfxGain.connect(this.master);

        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = 0.22;
        this.musicGain.connect(this.master);

        this._buildNoiseBuffer();
        this._startGroove();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  _buildNoiseBuffer() {
    if (!this.ctx) return;
    const len = Math.floor(this.ctx.sampleRate * 0.45);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let seed = 98765;
    for (let i = 0; i < len; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
      data[i] = ((seed >>> 0) / 4294967296) * 2 - 1;
    }
    this.noiseBuf = buf;
  }

  _syncGain() {
    if (!this.master || !this.ctx) return;
    const target = this.muted ? 0 : 0.72;
    this.master.gain.setTargetAtTime(target, this.ctx.currentTime, 0.02);
  }

  setMuted(muted) {
    this.userMuted = Boolean(muted);
    this._syncGain();
  }

  setHostMuted(muted) {
    this.hostMuted = Boolean(muted);
    this._syncGain();
  }

  setIntensity(level) {
    this.intensity = Math.max(0, Math.min(1, level));
  }

  _canPlay(key, minGapMs = 28) {
    const now = performance.now();
    const prev = this.lastEventTime.get(key) || 0;
    if (now - prev < minGapMs) return false;
    this.lastEventTime.set(key, now);
    return true;
  }

  _noteForCombo(idx = 0) {
    const i = Math.max(0, Math.min(PENTATONIC_HZ.length - 1, idx % PENTATONIC_HZ.length));
    return PENTATONIC_HZ[i];
  }

  _tone(freq, dur, type = 'triangle', vol = 0.22, freqEnd = null, dest = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(dest || this.sfxGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  _noise(dur, filterFreq, vol = 0.2, filterType = 'bandpass', delay = 0) {
    if (!this.ctx || !this.noiseBuf || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.setValueAtTime(filterFreq, t0);
    flt.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.sfxGain);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  _startGroove() {
    if (this.stepTimer) clearInterval(this.stepTimer);
    // 116 BPM sixteenth-ish groove (eighth notes every 258ms)
    this.stepTimer = setInterval(() => {
      if (!this.ctx || this.muted || !this.musicEnabled || this.ctx.state !== 'running') return;
      const step = this.stepIdx % 16;
      this.stepIdx++;
      const bass = BASS_PATTERN[step];
      if (bass > 0) {
        this._tone(bass, 0.21, 'triangle', 0.19 + this.intensity * 0.08, bass * 0.98, this.musicGain);
      }
      if (step % 2 === 1) {
        // Gentle crisp hi-hat tick
        this._noise(0.045, 6200, 0.025 + this.intensity * 0.03, 'highpass');
      }
      if (this.intensity > 0.45 && step % 2 === 0) {
        const arp = ARP_PATTERN[(step / 2) % ARP_PATTERN.length];
        this._tone(arp, 0.14, 'sine', 0.075 * this.intensity, null, this.musicGain);
      }
    }, 255);
  }

  playPlace() {
    this.unlock();
    this._tone(340, 0.08, 'triangle', 0.18, 520);
    this._tone(680, 0.06, 'sine', 0.1, null, null, 0.02);
  }

  playRotate() {
    this.unlock();
    this._tone(520, 0.045, 'sine', 0.12, 620);
  }

  playDelete() {
    this.unlock();
    this._tone(320, 0.09, 'sawtooth', 0.1, 140);
  }

  playClick() {
    this.unlock();
    this._tone(620, 0.04, 'triangle', 0.11, 760);
  }

  playLaunch() {
    this.unlock();
    if (!this._canPlay('launch', 60)) return;
    this._tone(190, 0.14, 'triangle', 0.22, 420);
    this._noise(0.09, 1400, 0.14, 'bandpass');
  }

  playBumper(comboIdx = 0) {
    if (!this._canPlay('bumper', 28)) return;
    const f = this._noteForCombo(comboIdx + 3);
    this._tone(f, 0.22, 'sine', 0.24);
    this._tone(f * 2.0, 0.14, 'triangle', 0.12);
  }

  playSpring(comboIdx = 0) {
    if (!this._canPlay('spring', 35)) return;
    const f = this._noteForCombo(comboIdx + 1) * 0.75;
    this._tone(f, 0.24, 'triangle', 0.24, f * 2.6);
    this._tone(f * 1.5, 0.16, 'sine', 0.14, f * 3.1, null, 0.03);
  }

  playDomino(comboIdx = 0) {
    if (!this._canPlay('domino', 24)) return;
    const f = this._noteForCombo(comboIdx + 2);
    this._tone(f, 0.095, 'triangle', 0.22, f * 0.94);
    this._noise(0.035, 2200, 0.13, 'bandpass');
  }

  playPortal(comboIdx = 0) {
    if (!this._canPlay('portal', 45)) return;
    const f = this._noteForCombo(comboIdx + 4);
    this._tone(f * 0.75, 0.26, 'sine', 0.2, f * 1.5);
    this._tone(f * 1.25, 0.22, 'triangle', 0.14, f * 2.0, null, 0.03);
  }

  playBoost(comboIdx = 0) {
    if (!this._canPlay('boost', 45)) return;
    const f = this._noteForCombo(comboIdx + 5);
    this._tone(f * 0.8, 0.18, 'sawtooth', 0.12, f * 1.8);
    this._noise(0.12, 3200, 0.1, 'bandpass');
  }

  playPrism(comboIdx = 0) {
    if (!this._canPlay('prism', 40)) return;
    const base = this._noteForCombo(comboIdx + 5);
    this._tone(base, 0.24, 'sine', 0.18);
    this._tone(base * 1.25, 0.24, 'sine', 0.15, null, null, 0.035);
    this._tone(base * 1.5, 0.26, 'triangle', 0.14, null, null, 0.07);
  }

  playExplosion() {
    if (!this._canPlay('explosion', 55)) return;
    this._tone(125, 0.36, 'sawtooth', 0.28, 30);
    this._tone(85, 0.42, 'sine', 0.32, 24);
    this._noise(0.32, 420, 0.3, 'lowpass');
  }

  playStar(jackpot = false) {
    const notes = jackpot ? [523.25, 659.25, 783.99, 1046.5, 1318.51] : [587.33, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this._tone(n, jackpot ? 0.34 : 0.22, 'triangle', jackpot ? 0.22 : 0.18, null, null, i * 0.055);
    });
  }

  playGoal() {
    [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => {
      this._tone(n, 0.38, 'triangle', 0.2, null, null, i * 0.06);
    });
  }

  playClink(intensity = 0.5) {
    if (!this._canPlay('clink', 38)) return;
    this._tone(740 + intensity * 260, 0.05, 'sine', 0.07 * intensity, 420);
  }

  playVictory() {
    this.unlock();
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 880.0, 1046.5, 1318.51];
    const times = [0, 0.09, 0.18, 0.28, 0.42, 0.52, 0.64];
    fanfare.forEach((f, i) => {
      this._tone(f, 0.34, 'triangle', 0.2, null, null, times[i]);
    });
  }

  playTick(urgent = false) {
    this._tone(urgent ? 880 : 520, 0.055, 'sine', urgent ? 0.16 : 0.09);
  }

  consumeEvents(events) {
    for (const ev of events) {
      switch (ev.type) {
        case 'launch':
          this.playLaunch();
          break;
        case 'bumper':
          this.playBumper(ev.pitchIdx || 0);
          break;
        case 'spring':
          this.playSpring(ev.pitchIdx || 0);
          break;
        case 'domino':
          this.playDomino(ev.pitchIdx || 0);
          break;
        case 'portal':
          this.playPortal(ev.pitchIdx || 0);
          break;
        case 'boost':
          this.playBoost(ev.pitchIdx || 0);
          break;
        case 'prism':
          this.playPrism(ev.pitchIdx || 0);
          break;
        case 'explosion':
          this.playExplosion();
          break;
        case 'star':
          this.playStar(false);
          break;
        case 'jackpot':
          this.playStar(true);
          break;
        case 'goal':
          this.playGoal();
          break;
        case 'clink':
          this.playClink(ev.intensity ?? 0.5);
          break;
        default:
          break;
      }
    }
  }
}
