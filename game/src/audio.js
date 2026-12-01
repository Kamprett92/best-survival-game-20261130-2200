// Sound, synthesised with plain WebAudio: no audio files, no network, just small
// oscillators and noise. Everything is guarded, so a browser without audio (or a
// screenshot run with no user gesture) plays silent instead of throwing.
export function createAudio() {
  let context = null;
  let enabled = true;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  /** Call from the first user gesture: browsers only let sound start after one. */
  function unlock() {
    const ctx = ensure();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(frequency, seconds, type, volume, slideTo) {
    if (!enabled) return;
    const ctx = ensure();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = type || 'sine';
      oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
      if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), ctx.currentTime + seconds);
      gain.gain.setValueAtTime(volume || 0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start();
      oscillator.stop(ctx.currentTime + seconds);
    } catch {
      // A sound that cannot play is never worth breaking the game over.
    }
  }

  function noise(seconds, volume, lowpass) {
    if (!enabled) return;
    const ctx = ensure();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass || 1200;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(volume || 0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
      source.connect(filter).connect(gain).connect(ctx.destination);
      source.start();
    } catch {
      // As above: silence beats a crash.
    }
  }

  return {
    unlock,
    setEnabled(value) {
      enabled = value;
    },
    /** An axe chop: a short woody thock. */
    chop() {
      noise(0.09, 0.2, 900);
      tone(140, 0.08, 'triangle', 0.1, 70);
    },
    /** A rock chip: a bright tick. */
    chip() {
      tone(950, 0.06, 'square', 0.05, 500);
      noise(0.05, 0.1, 2500);
    },
    /** A berry picked: a soft pop. */
    pick() {
      tone(520, 0.1, 'sine', 0.12, 880);
    },
    /** Something built: a warm two-note knock. */
    build() {
      tone(220, 0.12, 'triangle', 0.14);
      setTimeout(() => tone(330, 0.16, 'triangle', 0.14), 110);
    },
    /** A berry eaten: a small gulp. */
    eat() {
      tone(300, 0.09, 'sine', 0.12, 180);
    },
    /** Hurt: a low thud. */
    hurt() {
      tone(110, 0.22, 'sawtooth', 0.14, 55);
    },
    /** A wolf's howl as night falls: a long rising sine. */
    howl() {
      tone(420, 1.1, 'sine', 0.07, 780);
      setTimeout(() => tone(620, 0.9, 'sine', 0.05, 420), 350);
    },
    /** Dawn breaks: a short rising chime. */
    dawn() {
      tone(392, 0.14, 'sine', 0.1);
      setTimeout(() => tone(523, 0.2, 'sine', 0.1), 130);
    },
    /** A wolf driven off: a falling yelp. */
    yelp() {
      tone(700, 0.25, 'sawtooth', 0.08, 240);
    },
  };
}
