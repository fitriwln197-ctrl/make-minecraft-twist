// Every sound is a WebAudio bleep made on the spot: short square and triangle tones for digging,
// placing, planting, collecting, flipping, hurting and winning. Nothing is fetched or decoded.
export function createAudio() {
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  let context = null;
  let master = null;

  function wake() {
    try {
      if (!AudioCtor) return null;
      if (!context) {
        context = new AudioCtor();
        master = context.createGain();
        master.gain.value = 0.3;
        master.connect(context.destination);
      }
      if (context.state === 'suspended') context.resume();
      return context;
    } catch {
      return null;
    }
  }

  /** One tone, sliding from `from` to `to` hertz over `seconds`. */
  function tone(from, to, seconds, type, volume, delay = 0) {
    const ctx = wake();
    if (!ctx || !master) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(30, to), start + seconds);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.04);
  }

  return {
    unlock: wake,
    /** A block breaks: a short thud, pitched by what it was. */
    dig(id) {
      const pitch = [0, 150, 130, 190, 210, 240, 170, 300, 200, 0, 0, 90, 260, 110][id] ?? 180;
      tone(pitch, pitch * 0.68, 0.09, 'square', 0.14);
    },
    place() {
      tone(320, 210, 0.07, 'triangle', 0.16);
    },
    plant() {
      tone(500, 780, 0.15, 'triangle', 0.13);
    },
    gem() {
      tone(880, 880, 0.15, 'triangle', 0.15);
      tone(1180, 1180, 0.15, 'triangle', 0.14, 0.07);
      tone(1560, 1560, 0.18, 'triangle', 0.13, 0.14);
    },
    flip() {
      tone(170, 940, 0.32, 'sawtooth', 0.09);
      tone(940, 230, 0.24, 'sine', 0.07, 0.16);
    },
    hurt() {
      tone(220, 70, 0.28, 'sawtooth', 0.16);
    },
    win() {
      [523, 659, 784, 1047].forEach((freq, i) => tone(freq, freq, 0.28, 'triangle', 0.15, i * 0.12));
    },
    lose() {
      [330, 262, 196].forEach((freq, i) => tone(freq, freq * 0.9, 0.32, 'square', 0.12, i * 0.16));
    },
    start() {
      tone(392, 784, 0.18, 'triangle', 0.14);
    },
  };
}
