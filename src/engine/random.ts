/**
 * Integer-only random numbers, identical in every browser.
 * Seed mixing is cyrb128 over UTF-16 code units; the generator is sfc32.
 * Frozen: changing anything here changes every daily deal. Add a new version instead.
 */
export interface Rng {
  /** Next unsigned 32-bit integer. */
  next(): number;
}

export function seededRng(seed: string): Rng {
  let h1 = 1779033703;
  let h2 = 3144134277;
  let h3 = 1013904242;
  let h4 = 2773480762;
  for (let i = 0; i < seed.length; i++) {
    const k = seed.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  let a = (h1 ^ h2 ^ h3 ^ h4) | 0;
  let b = (h2 ^ a) | 0;
  let c = (h3 ^ a) | 0;
  let d = (h4 ^ a) | 0;

  const next = () => {
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return t >>> 0;
  };
  for (let i = 0; i < 12; i++) next();
  return { next };
}

/** Whole number from 0 up to but not including limit, without modulo bias. */
export function below(rng: Rng, limit: number): number {
  const ceiling = 0x100000000 - (0x100000000 % limit);
  for (;;) {
    const value = rng.next();
    if (value < ceiling) return value % limit;
  }
}

/** Uniform Fisher–Yates. Returns a new array. */
export function shuffled<T>(rng: Rng, items: readonly T[]): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = below(rng, i + 1);
    const swap = out[i]!;
    out[i] = out[j]!;
    out[j] = swap;
  }
  return out;
}
