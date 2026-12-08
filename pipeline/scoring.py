"""Neighbour lists and the blended score.

`lib/scoring.ts` reimplements `score` for the website. Change both together, then
run `uv run python pipeline/make_fixture.py` to refresh the parity fixture.
"""

import numpy as np

NEIGHBOURS = 200
SCALE = 1000
MAX_WEIGHT = np.iinfo(np.uint16).max
# Content weight behind each list on the website. "Closest matches" is content
# only: even a 10% viewer share filled it with blockbusters, although that predicts
# likes better (see evaluate.py). "You may also like" is the accurate viewer list;
# adding content to it made no measurable difference.
CLOSEST_ALPHA = 1.0
ALSO_LIKE_ALPHA = 0.0


def top_neighbours(
    similarity: np.ndarray, k: int = NEIGHBOURS, gain: float = 1.0
) -> tuple[np.ndarray, np.ndarray]:
    """Keep each movie's k strongest neighbours.

    Weights are stored as integers: similarity * gain * SCALE, negatives as 0.
    One gain applies to every movie, so a pick with weak links counts for less.
    Rescaling each movie to its own best neighbour measurably hurt accuracy.
    """
    count = similarity.shape[0]
    k = min(k, count - 1)
    indices = np.zeros((count, k), dtype=np.uint16)
    weights = np.zeros((count, k), dtype=np.uint16)
    for row in range(count):
        values = similarity[row].copy()
        values[row] = -np.inf
        best = np.argpartition(-values, k - 1)[:k]
        best = best[np.lexsort((best, -values[best]))]
        indices[row] = best
        weights[row] = np.minimum(np.rint(np.maximum(values[best], 0) * gain * SCALE), MAX_WEIGHT)
    return indices, weights


def score(
    seeds: list[int],
    content: tuple[np.ndarray, np.ndarray],
    collab: tuple[np.ndarray, np.ndarray],
    alpha: float,
    count: int,
) -> np.ndarray:
    """Score every movie against the seeds. alpha=1 is content only, 0 viewers only.

    Seeds score -1 so they are never recommended back.
    """
    content_sum = np.zeros(count)
    collab_sum = np.zeros(count)
    for seed in seeds:
        for total, (indices, weights) in ((content_sum, content), (collab_sum, collab)):
            total[indices[seed]] += weights[seed]
    result = (alpha * content_sum + (1 - alpha) * collab_sum) / (SCALE * len(seeds))
    result[list(seeds)] = -1
    return result


def rank(scores: np.ndarray, limit: int) -> list[int]:
    """Indices of the best positive scores, ties broken by lower index."""
    positive = np.flatnonzero(scores > 0)
    order = np.lexsort((positive, -scores[positive]))
    return positive[order][:limit].tolist()
