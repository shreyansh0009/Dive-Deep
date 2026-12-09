"""Write data/export/, the only files the website reads.

movies.json     movie details, tag labels and list settings
neighbours.bin  little-endian uint16: content ids, content weights,
                viewer ids, viewer weights (each movies x neighbours)
"""

import json

import numpy as np
import pandas as pd

from display_tags import shown_name
from evaluate import load_neighbours
from paths import BUILD, EXPORT
from scoring import ALSO_LIKE_ALPHA, CLOSEST_ALPHA

TAGS_PER_MOVIE = 30
MIN_STRENGTH = 0.2


def distinctive_tags(genome: np.ndarray, tags: list[str]) -> tuple[list[str], list[list[list[int]]]]:
    """For each movie, the labels that apply to it far more than to an average film."""
    labels = sorted({name for tag in tags if (name := shown_name(tag))})
    label_id = {name: i for i, name in enumerate(labels)}
    excess = genome - genome.mean(axis=0)

    per_movie = []
    for row in excess:
        chosen: dict[int, int] = {}
        for column in np.argsort(-row, kind="stable"):
            value = float(row[column])
            if value < MIN_STRENGTH or len(chosen) >= TAGS_PER_MOVIE:
                break
            name = shown_name(tags[column])
            if name:
                chosen.setdefault(label_id[name], round(min(value, 1.0) * 1000))
        per_movie.append([[tag, strength] for tag, strength in chosen.items()])
    return labels, per_movie


def main() -> None:
    catalog = pd.read_parquet(BUILD / "catalog.parquet")
    genome = np.load(BUILD / "genome.npy")
    tags = json.loads((BUILD / "tags.json").read_text(encoding="utf-8"))
    content, collab = load_neighbours("content"), load_neighbours("collab")

    labels, scored_tags = distinctive_tags(genome, tags)
    rows = np.flatnonzero(catalog["has_content"].to_numpy())
    movie_tags = dict(zip(rows.tolist(), scored_tags))

    movies = [
        {
            # MovieLens id: stable across catalogue rebuilds, so the website's share URLs use it.
            "movieId": int(row.movie_id),
            "title": row.title,
            "year": None if pd.isna(row.year) else int(row.year),
            "genres": list(row.genres),
            "director": row.director,
            "cast": list(row.cast),
            "imdb": row.imdb,
            "likes": int(row.likes),
            "hasContent": bool(row.has_content),
            "tags": movie_tags.get(index, []),
        }
        for index, row in enumerate(catalog.itertuples())
    ]

    EXPORT.mkdir(parents=True, exist_ok=True)
    meta = {
        "neighbours": content[0].shape[1],
        "closestAlpha": CLOSEST_ALPHA,
        "alsoLikeAlpha": ALSO_LIKE_ALPHA,
        "tags": labels,
        "movies": movies,
    }
    (EXPORT / "movies.json").write_text(
        json.dumps(meta, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )
    with (EXPORT / "neighbours.bin").open("wb") as handle:
        for block in (*content, *collab):
            handle.write(block.astype("<u2").tobytes())
    sizes = {p.name: f"{p.stat().st_size / 1e6:.1f} MB" for p in sorted(EXPORT.iterdir())}
    print(f"exported {len(movies)} movies: {sizes}")


if __name__ == "__main__":
    main()
