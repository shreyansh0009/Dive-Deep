"""Try the recommender from the terminal.

uv run python pipeline/recommend.py "Inception" "Arrival"
"""

import sys

import pandas as pd

from evaluate import load_neighbours
from paths import BUILD
from scoring import ALSO_LIKE_ALPHA, CLOSEST_ALPHA, rank, score
from titles import search


def label(catalog: pd.DataFrame, index: int) -> str:
    row = catalog.iloc[index]
    year = "" if pd.isna(row["year"]) else f" ({row['year']})"
    return f"{row['title']}{year}"


def main(queries: list[str]) -> None:
    if not queries:
        raise SystemExit(__doc__)
    catalog = pd.read_parquet(BUILD / "catalog.parquet")
    titles, likes = catalog["title"].tolist(), catalog["likes"].tolist()

    seeds = []
    for query in queries:
        found = search(query, titles, likes, limit=1)
        if not found:
            print(f"not found: {query}")
            continue
        seeds.append(found[0])
        print(f"{query!r} -> {label(catalog, found[0])}")
    if not seeds:
        raise SystemExit("no movies recognised")

    content = load_neighbours("content")
    has_viewers = (BUILD / "collab.npz").exists()
    collab = load_neighbours("collab") if has_viewers else content
    # Before collab.py has run, only the content list is available.
    lists = [("Closest matches", CLOSEST_ALPHA)]
    if has_viewers:
        lists.append(("People who liked these also liked", ALSO_LIKE_ALPHA))
    unscored = ~catalog["has_content"].to_numpy()
    for heading, alpha in lists:
        print(f"\n{heading}")
        scores = score(seeds, content, collab, alpha, len(catalog))
        if heading == "Closest matches":
            scores[unscored] = -1
        for number, index in enumerate(rank(scores, 20), 1):
            print(f"{number:>3}. {label(catalog, index)}")


if __name__ == "__main__":
    main(sys.argv[1:])
