/** ST 2084 inverse EOTF, from cd/m² to a normalized PQ signal. */
export function pq(nits: number) {
  const p = (Math.max(0, Math.min(10000, nits)) / 10000) ** (2610 / 16384)
  return ((3424 / 4096 + (2413 / 128) * p) / (1 + (2392 / 128) * p)) ** (2523 / 32)
}
export const highlights = [100, 203, 400, 600, 800, 1000, 1500, 2000, 4000, 10000]
export const shadows = [0, 0.001, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1]
export const brightness = [100, 203, 400, 600, 1000, 2000, 4000, 10000]
