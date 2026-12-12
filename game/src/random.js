// A small seeded random number generator (mulberry32). The same seed always
// builds the same vault, which is what makes the screenshot scenes repeatable
// and lets a player retry a level against the exact maze that beat them.

export function createRandom(seed) {
  let a = (seed | 0) || 1;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An integer in [0, bound) from a seeded random source. */
export function nextInt(random, bound) {
  return Math.floor(random() * bound);
}

/** A shuffled copy of `items`, shuffled by the seeded source (Fisher-Yates). */
export function shuffled(random, items) {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = nextInt(random, i + 1);
    const held = out[i];
    out[i] = out[j];
    out[j] = held;
  }
  return out;
}

/** Pick one item from a non-empty list with the seeded source. */
export function pick(random, items) {
  return items[nextInt(random, items.length)];
}
