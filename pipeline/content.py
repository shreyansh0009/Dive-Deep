"""Content similarity: which movies have the same pattern of tag scores?"""

import numpy as np
import pandas as pd

from paths import BUILD
from scoring import NEIGHBOURS, top_neighbours


def content_similarity(genome: np.ndarray) -> np.ndarray:
    """Pearson correlation between movies, after removing each tag's average.

    Removing the tag average first stops traits that nearly every film has from
    making all films look alike.
    """
    values = genome - genome.mean(axis=0)
    values = values - values.mean(axis=1, keepdims=True)
    norms = np.linalg.norm(values, axis=1, keepdims=True)
    values = values / np.where(norms == 0, 1, norms)
    similarity = values @ values.T
    np.fill_diagonal(similarity, 0)
    return similarity


def content_neighbours(
    genome: np.ndarray, has_content: np.ndarray, k: int = NEIGHBOURS
) -> tuple[np.ndarray, np.ndarray]:
    """Neighbour lists in catalogue ids. Movies without tag scores get all-zero weights.

    The weight is the correlation squared (negatives dropped), which favours close
    matches and tested better than the plain correlation.
    """
    rows = np.flatnonzero(has_content)
    similarity = np.maximum(content_similarity(genome), 0) ** 2
    scored_indices, scored_weights = top_neighbours(similarity, k)
    shape = (len(has_content), scored_indices.shape[1])
    indices = np.zeros(shape, dtype=np.uint16)
    weights = np.zeros(shape, dtype=np.uint16)
    indices[rows] = rows[scored_indices]
    weights[rows] = scored_weights
    return indices, weights


def main() -> None:
    genome = np.load(BUILD / "genome.npy")
    has_content = pd.read_parquet(BUILD / "catalog.parquet")["has_content"].to_numpy()
    indices, weights = content_neighbours(genome, has_content)
    np.savez_compressed(BUILD / "content.npz", indices=indices, weights=weights)
    print(f"content neighbours: {indices.shape}")


if __name__ == "__main__":
    main()
