"""Write lib/fixtures/parity.json: made-up neighbour lists plus Python's answers.

Both test suites check it, so the Python and TypeScript scoring cannot drift
apart. Uses no real data, so it is safe to commit.
"""

import json

import numpy as np

from paths import ROOT
from scoring import rank, score, top_neighbours
from titles import search

FIXTURE = ROOT / "lib" / "fixtures" / "parity.json"
COUNT, K = 60, 15


def build() -> dict:
    rng = np.random.default_rng(5)
    content = top_neighbours(rng.random((COUNT, COUNT)), k=K)
    collab = top_neighbours(rng.random((COUNT, COUNT)), k=K)

    cases = []
    for seeds, alpha in [([3], 1.0), ([3, 17, 42], 0.0), ([8, 9], 0.4)]:
        scores = score(seeds, content, collab, alpha, COUNT)
        cases.append({"seeds": seeds, "alpha": alpha, "top": rank(scores, 20)})

    titles = ["Alien Nation", "Aliens", "Alien", "Amélie", "The Matrix", "Matrix of Evil", "L'Avventura"]
    likes = [10, 500, 400, 50, 900, 5, 20]
    queries = ["alien", "amelie", "matrix", "the matrix", "l'av", "zzz", " "]

    def pack(neighbours):
        indices, weights = neighbours
        return {"k": K, "indices": indices.ravel().tolist(), "weights": weights.ravel().tolist()}

    return {
        "count": COUNT,
        "content": pack(content),
        "collab": pack(collab),
        "cases": cases,
        "search": {
            "titles": titles,
            "likes": likes,
            "cases": [{"query": q, "ids": search(q, titles, likes)} for q in queries],
        },
    }


def main() -> None:
    FIXTURE.parent.mkdir(parents=True, exist_ok=True)
    FIXTURE.write_text(json.dumps(build(), separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"wrote {FIXTURE.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
