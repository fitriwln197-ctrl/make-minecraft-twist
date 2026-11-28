// A seeded 32-bit random: one seed grows the same two islands every time, so a screenshot scene
// can be staged again and again and come out frame-for-frame the same.

export function createRandom(seed) {
  let state = (Math.trunc(seed) ^ 0x85ebca6b) >>> 0;

  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  /** A whole number in [min, max], both ends included. */
  next.int = (min, max) => min + Math.floor(next() * (max - min + 1));
  /** An element of `list`. */
  next.pick = (list) => list[Math.floor(next() * list.length)];
  /** A whole number in [-span, span]. */
  next.spread = (span) => next.int(-span, span);
  return next;
}
