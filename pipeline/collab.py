"""Viewer similarity with EASE (Steck, 2019, "Embarrassingly Shallow Autoencoders").

row i of the weight matrix = how much liking movie i points to each other movie.
The ridge strength is chosen on validation users.
"""

import numpy as np
import pandas as pd
from scipy import linalg, sparse

from evaluate import evaluate, holdout_cases
from paths import BUILD
from scoring import top_neighbours

# Recall was still creeping up at the largest value, by less than 0.01 per doubling.
LAMBDAS = [1000.0, 2000.0, 4000.0, 8000.0]


def ease(gram: np.ndarray, strength: float) -> np.ndarray:
    """Closed-form EASE weights from the item co-occurrence matrix.

    weights[i, j] is how much liking movie i counts towards movie j.
    """
    regularised = gram.copy()
    regularised[np.diag_indices_from(regularised)] += strength
    inverse = linalg.inv(regularised, overwrite_a=True)
    weights = inverse / -np.diag(inverse)
    np.fill_diagonal(weights, 0)
    return weights


def viewer_neighbours(weights: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """EASE weights are small, so scale them until a typical best neighbour is about 1."""
    return top_neighbours(weights, gain=1 / float(np.median(weights.max(axis=1))))


def gram_matrix(users: np.ndarray, items: np.ndarray, count: int) -> np.ndarray:
    _, rows = np.unique(users, return_inverse=True)
    matrix = sparse.csr_matrix(
        (np.ones(len(items), dtype=np.float64), (rows, items)), shape=(rows.max() + 1, count)
    )
    return (matrix.T @ matrix).toarray()


def main() -> None:
    catalog = pd.read_parquet(BUILD / "catalog.parquet")
    likes = pd.read_parquet(BUILD / "likes.parquet")
    count = len(catalog)

    train = likes[likes["split"] == 0]
    gram = gram_matrix(train["user"].to_numpy(), train["item"].to_numpy(), count)
    cases = holdout_cases(likes[likes["split"] == 1], limit=2000)

    best = None
    for strength in LAMBDAS:
        neighbours = viewer_neighbours(ease(gram, strength))
        recall, ndcg = evaluate(cases, neighbours, neighbours, alpha=0.0, count=count)
        print(f"lambda {strength:>6.0f}: validation recall@20 {recall:.4f}, ndcg@20 {ndcg:.4f}")
        if best is None or recall > best[0]:
            best = (recall, strength, neighbours)

    _, strength, (indices, weights) = best
    np.savez_compressed(BUILD / "collab.npz", indices=indices, weights=weights)
    print(f"kept lambda {strength:.0f}")


if __name__ == "__main__":
    main()
