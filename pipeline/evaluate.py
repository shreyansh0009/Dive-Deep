"""Measure accuracy on held-out users.

For each user we reveal 5 movies they liked, ask for 20 recommendations and see
how many of their other liked movies appear. The "niche" columns repeat the test
ignoring the most popular movies, where guessing hits does not help.
"""

import numpy as np
import pandas as pd

from paths import BUILD
from scoring import ALSO_LIKE_ALPHA, CLOSEST_ALPHA, rank, score

SEEDS_PER_USER = 5
MIN_LIKES = 15
TOP = 20
BLOCKBUSTERS = 200
ALPHAS = [round(float(a), 2) for a in np.arange(0, 1.01, 0.05)]


def holdout_cases(likes: pd.DataFrame, limit: int, seed: int = 7) -> list[tuple[list[int], set[int]]]:
    """(revealed movies, hidden movies) for up to `limit` users."""
    rng = np.random.default_rng(seed)
    grouped = [g.to_numpy() for _, g in likes.groupby("user")["item"] if len(g) >= MIN_LIKES]
    chosen = rng.permutation(len(grouped))[:limit]
    cases = []
    for position in chosen:
        items = rng.permutation(grouped[position]).tolist()
        cases.append((items[:SEEDS_PER_USER], set(items[SEEDS_PER_USER:])))
    return cases


def metrics(recommended: list[int], relevant: set[int]) -> tuple[float, float]:
    discounts = 1 / np.log2(np.arange(2, TOP + 2))
    gains = np.array([1.0 if item in relevant else 0.0 for item in recommended[:TOP]])
    possible = min(TOP, len(relevant))
    recall = gains.sum() / possible
    ndcg = (gains * discounts[: len(gains)]).sum() / discounts[:possible].sum()
    return float(recall), float(ndcg)


def evaluate(cases, content, collab, alpha: float, count: int) -> tuple[float, float]:
    results = [
        metrics(rank(score(seeds, content, collab, alpha, count), TOP), relevant)
        for seeds, relevant in cases
    ]
    recall, ndcg = np.mean(results, axis=0)
    return float(recall), float(ndcg)


def niche(cases, content, collab, alpha: float, count: int, blockbusters: set[int]) -> float:
    """recall@20 when the most popular movies are neither recommended nor counted."""
    results = []
    for seeds, relevant in cases:
        wanted = relevant - blockbusters
        if wanted:
            scores = score(seeds, content, collab, alpha, count)
            scores[list(blockbusters)] = -1
            results.append(metrics(rank(scores, TOP), wanted)[0])
    return float(np.mean(results))


def load_neighbours(name: str) -> tuple[np.ndarray, np.ndarray]:
    stored = np.load(BUILD / f"{name}.npz")
    return stored["indices"], stored["weights"]


def main() -> None:
    catalog = pd.read_parquet(BUILD / "catalog.parquet")
    likes = pd.read_parquet(BUILD / "likes.parquet")
    count = len(catalog)
    content, collab = load_neighbours("content"), load_neighbours("collab")

    validation = holdout_cases(likes[likes["split"] == 1], limit=2000)
    tuned = {a: evaluate(validation, content, collab, a, count)[0] for a in ALPHAS}
    print("validation recall@20 by content weight:")
    print("  " + "  ".join(f"{a:.2f}={r:.3f}" for a, r in tuned.items()))

    test = holdout_cases(likes[likes["split"] == 2], limit=5000)
    popular = np.argsort(-catalog["likes"].to_numpy(), kind="stable").tolist()
    blockbusters = set(popular[:BLOCKBUSTERS])
    popular_results = [
        metrics([i for i in popular if i not in set(seeds)][:TOP], relevant) for seeds, relevant in test
    ]
    niche_popular = [
        metrics(
            [i for i in popular[BLOCKBUSTERS:] if i not in set(seeds)][:TOP], relevant - blockbusters
        )[0]
        for seeds, relevant in test
        if relevant - blockbusters
    ]
    table = {
        "most popular": (*(float(v) for v in np.mean(popular_results, axis=0)), float(np.mean(niche_popular)))
    }
    for name, alpha in [
        ("Closest matches list", CLOSEST_ALPHA),
        ("You may also like list", ALSO_LIKE_ALPHA),
    ]:
        table[name] = (
            *evaluate(test, content, collab, alpha, count),
            niche(test, content, collab, alpha, count, blockbusters),
        )

    print(f"\ntest users: {len(test)}")
    print(f"{'method':<24}{'recall@20':>10}{'ndcg@20':>10}{'niche recall@20':>18}")
    for name, (recall, ndcg, niche_recall) in table.items():
        print(f"{name:<24}{recall:>10.3f}{ndcg:>10.3f}{niche_recall:>18.3f}")


if __name__ == "__main__":
    main()
