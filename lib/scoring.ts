// Mirror of pipeline/scoring.py. Change both together, then run
// `uv run python pipeline/make_fixture.py` to refresh the parity fixture.

export const SCALE = 1000;

/** `count * k` values, one row of k neighbours per movie. */
export type Neighbours = {
  k: number;
  indices: ArrayLike<number>;
  weights: ArrayLike<number>;
};

export function score(
  seeds: number[],
  content: Neighbours,
  collab: Neighbours,
  alpha: number,
  count: number,
): Float64Array {
  const contentSum = new Float64Array(count);
  const collabSum = new Float64Array(count);
  const sources = [
    [contentSum, content],
    [collabSum, collab],
  ] as const;

  for (const seed of seeds) {
    for (const [total, { k, indices, weights }] of sources) {
      for (let at = seed * k; at < (seed + 1) * k; at++) {
        total[indices[at]] += weights[at];
      }
    }
  }

  const result = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    result[i] = (alpha * contentSum[i] + (1 - alpha) * collabSum[i]) / (SCALE * seeds.length);
  }
  for (const seed of seeds) result[seed] = -1;
  return result;
}

/** Indices of the best positive scores, ties broken by lower index. */
export function rank(scores: Float64Array, limit: number, skip: Set<number> = new Set()): number[] {
  const positive: number[] = [];
  for (let i = 0; i < scores.length; i++) {
    if (scores[i] > 0 && !skip.has(i)) positive.push(i);
  }
  positive.sort((a, b) => scores[b] - scores[a] || a - b);
  return positive.slice(0, limit);
}
