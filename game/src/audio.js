// Starlight Salvage — synthesised sound. One job: every beep, boom and
// chime is built from WebAudio oscillators and filtered noise at run time;
// no audio files, no network. Mute is a single flag the main loop owns.
export function createAudio() {
  let context = null;
  let muted = false;
  let master = null;

  /** Lazily create the context on first user gesture (browsers demand it). */
  function ensure() {
    if (context !== null) return context;
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (!AC) return null;
    context = new AC();
    master = context.createGain();
    master.gain.value = 0.5;
    master.connect(context.destination);
    return context;
  }

  /** A short oscillator blip: frequency slides from `from` to `to`. */
  function blip({ from, to, seconds, type = 'sine', volume = 0.22, when = 0 }) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx || ctx.state === 'suspended') {
      if (ctx) void ctx.resume();
      if (!ctx || ctx.state === 'suspended') return;
    }
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(1, from), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + seconds);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  /** A burst of filtered noise, for explosions and impacts. */
  function noise({ seconds, volume = 0.4, frequency = 900, when = 0 }) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx || ctx.state === 'suspended') {
      if (ctx) void ctx.resume();
      if (!ctx || ctx.state === 'suspended') return;
    }
    const t0 = ctx.currentTime + when;
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = frequency;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t0);
  }

  return {
    /** Call from any user gesture so the context is allowed to start. */
    unlock() {
      ensure();
    },
    setMuted(value) {
      muted = value;
    },
    isMuted() {
      return muted;
    },
    /** Salvage pickup: pitch climbs with the combo multiplier. */
    pickup(combo) {
      const base = 520 + Math.min(combo, 8) * 70;
      blip({ from: base, to: base * 1.6, seconds: 0.12, type: 'sine', volume: 0.22 });
      blip({ from: base * 2, to: base * 2.4, seconds: 0.09, type: 'triangle', volume: 0.1, when: 0.03 });
    },
    /** Tractor surge pulse. */
    pulse() {
      blip({ from: 220, to: 660, seconds: 0.18, type: 'sawtooth', volume: 0.08 });
    },
    /** Near miss: a quick high tick. */
    nearMiss() {
      blip({ from: 1400, to: 1900, seconds: 0.07, type: 'square', volume: 0.08 });
    },
    /** Hull hit: thud plus noise. */
    hit() {
      noise({ seconds: 0.35, volume: 0.45, frequency: 700 });
      blip({ from: 160, to: 40, seconds: 0.3, type: 'sawtooth', volume: 0.25 });
    },
    /** Shield absorbs a hit: glassy shimmer, no life lost. */
    shieldBreak() {
      blip({ from: 900, to: 300, seconds: 0.25, type: 'triangle', volume: 0.2 });
      blip({ from: 1200, to: 500, seconds: 0.2, type: 'sine', volume: 0.14, when: 0.05 });
    },
    /** Shield or repair pickup. */
    powerup() {
      blip({ from: 660, to: 660, seconds: 0.09, type: 'sine', volume: 0.18 });
      blip({ from: 880, to: 880, seconds: 0.09, type: 'sine', volume: 0.18, when: 0.09 });
      blip({ from: 1320, to: 1320, seconds: 0.14, type: 'sine', volume: 0.18, when: 0.18 });
    },
    /** Wave cleared: a rising three-note arpeggio. */
    waveClear() {
      const notes = [523, 659, 784, 1047];
      notes.forEach((note, i) => blip({ from: note, to: note, seconds: 0.16, type: 'triangle', volume: 0.2, when: i * 0.09 }));
    },
    /** Game over: a slow descending line. */
    gameOver() {
      const notes = [392, 330, 262, 196];
      notes.forEach((note, i) => blip({ from: note, to: note * 0.94, seconds: 0.3, type: 'sawtooth', volume: 0.14, when: i * 0.22 }));
    },
    /** Title-screen launch blip. */
    start() {
      blip({ from: 330, to: 990, seconds: 0.22, type: 'triangle', volume: 0.2 });
    },
  };
}
