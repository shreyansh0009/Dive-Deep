"""Build the movie list, the tag score table and the table of liked movies.

The catalogue is every movie with Tag Genome scores, plus popular movies without
them (the genome stops in early 2014). A movie's position in catalog.parquet is
its id everywhere else in the project. genome.npy has one row per movie with
`has_content`, in catalogue order.
"""

import json

import numpy as np
import pandas as pd

from paths import BUILD, GENOME_DIR, ML_DIR
from titles import parse_title

LIKE_THRESHOLD = 4.0
MIN_RATINGS_WITHOUT_CONTENT = 200
HOLDOUT_USERS = 10_000  # each for validation and test
SEED = 13


def read_json_lines(path) -> list[dict]:
    with path.open(encoding="utf-8") as handle:
        return [json.loads(line) for line in handle if line.strip()]


def load_genome() -> tuple[np.ndarray, list[int], list[str]]:
    """Return (movies x tags scores, MovieLens movie ids, tag names)."""
    scores = pd.read_csv(GENOME_DIR / "scores" / "tagdl.csv")
    table = scores.pivot_table(index="item_id", columns="tag", values="score")
    gaps = int(table.isna().sum().sum())
    if gaps > table.size * 0.001:
        raise SystemExit(f"Tag Genome table has {gaps} gaps; the file looks incomplete")
    if gaps:
        # The published file lacks a handful of scores. The tag average is neutral.
        print(f"filling {gaps} missing score(s) with the tag average")
        table = table.fillna(table.mean())
    return table.to_numpy(dtype=np.float32), table.index.tolist(), [str(t) for t in table.columns]


def split_users(users: np.ndarray) -> np.ndarray:
    """0 = train, 1 = validation, 2 = test. Whole users are held out."""
    unique = np.unique(users)
    shuffled = np.random.default_rng(SEED).permutation(unique)
    holdout = min(HOLDOUT_USERS, len(unique) // 10)
    split_of = np.zeros(unique.max() + 1, dtype=np.int8)
    split_of[shuffled[:holdout]] = 1
    split_of[shuffled[holdout : 2 * holdout]] = 2
    return split_of[users]


def main() -> None:
    BUILD.mkdir(parents=True, exist_ok=True)

    genome, movie_ids, tags = load_genome()
    print(f"tag genome: {genome.shape[0]} movies x {genome.shape[1]} tags")

    movies = pd.read_csv(ML_DIR / "movies.csv").set_index("movieId")
    links = pd.read_csv(ML_DIR / "links.csv", dtype={"imdbId": str}).set_index("movieId")
    metadata = {row["item_id"]: row for row in read_json_lines(GENOME_DIR / "raw" / "metadata.json")}

    keep = [i for i, movie_id in enumerate(movie_ids) if movie_id in movies.index]
    if len(keep) < len(movie_ids):
        print(f"dropping {len(movie_ids) - len(keep)} movies missing from MovieLens 32M")
    genome = genome[keep]
    scored = [movie_ids[i] for i in keep]

    ratings = pd.read_csv(
        ML_DIR / "ratings.csv",
        usecols=["userId", "movieId", "rating"],
        dtype={"userId": np.int32, "movieId": np.int32, "rating": np.float32},
    )
    rating_counts = ratings["movieId"].value_counts()
    popular = rating_counts[rating_counts >= MIN_RATINGS_WITHOUT_CONTENT].index
    movie_ids = sorted(set(scored) | (set(popular) & set(movies.index)))
    has_content = np.isin(movie_ids, scored)
    print(f"added {int((~has_content).sum())} popular movies that have no tag scores")

    liked = ratings.loc[ratings["rating"] >= LIKE_THRESHOLD, ["userId", "movieId"]]
    del ratings

    position = pd.Series(np.arange(len(movie_ids), dtype=np.int32), index=movie_ids)
    liked = liked[liked["movieId"].isin(position.index)]
    likes = pd.DataFrame(
        {"user": liked["userId"].to_numpy(), "item": position.loc[liked["movieId"]].to_numpy()}
    )
    likes["split"] = split_users(likes["user"].to_numpy())

    # Popularity comes from training users only, so tests stay honest.
    like_counts = np.bincount(likes.loc[likes["split"] == 0, "item"], minlength=len(movie_ids))

    rows = []
    for index, movie_id in enumerate(movie_ids):
        title, year = parse_title(movies.at[movie_id, "title"])
        info = metadata.get(movie_id, {})
        genres = movies.at[movie_id, "genres"]
        imdb = links.at[movie_id, "imdbId"] if movie_id in links.index else None
        rows.append(
            {
                "movie_id": movie_id,
                "title": title,
                "year": year,
                "genres": [] if genres == "(no genres listed)" else genres.split("|"),
                "director": (info.get("directedBy") or "").strip(),
                "cast": [n.strip() for n in (info.get("starring") or "").split(",") if n.strip()][:3],
                "imdb": f"tt{imdb}" if isinstance(imdb, str) else None,
                "likes": int(like_counts[index]),
                "has_content": bool(has_content[index]),
            }
        )

    catalog = pd.DataFrame(rows)
    catalog["year"] = catalog["year"].astype("Int64")
    catalog.to_parquet(BUILD / "catalog.parquet")
    np.save(BUILD / "genome.npy", genome)
    (BUILD / "tags.json").write_text(json.dumps(tags), encoding="utf-8")
    likes.to_parquet(BUILD / "likes.parquet")
    print(f"catalogue: {len(catalog)} movies, {len(likes):,} likes from {likes['user'].nunique():,} users")


if __name__ == "__main__":
    main()
