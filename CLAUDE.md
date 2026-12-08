# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Dive-Deep suggests movies from ones the user already enjoyed. It is for the owner and friends, non-commercial, and built to cost nothing to run.

## Commands

Setup: `uv sync && npm install`

Build the data, in this order (needed before the website works):

```
uv run python pipeline/download.py   # about 2.2 GB into data/raw/
uv run python pipeline/catalog.py
uv run python pipeline/content.py
uv run python pipeline/collab.py     # largest step: inverts an 11k x 11k matrix
uv run python pipeline/evaluate.py   # accuracy table, writes nothing
uv run python pipeline/export.py     # writes data/export/
```

Website: `npm run dev`, `npm run build`, `npm run lint`, `npx tsc --noEmit`. Restart the server after `export.py`; the data is cached in memory.

Try recommendations without the website: `uv run python pipeline/recommend.py "Inception" "Arrival"`

Tests:

```
uv run pytest                                                          # Python
uv run pytest pipeline/tests/test_content.py::test_seeds_are_not_recommended_back
npm test                                                               # TypeScript
npx vitest run lib/recommend.test.ts -t "hidden gems"
```

## Architecture

Python in `pipeline/` runs offline and precomputes each movie's 200 strongest neighbours twice: by **content** (squared correlation of Tag Genome scores) and by **viewers** (EASE weights from MovieLens likes, rating >= 4). The Next.js app only reads `data/export/` and adds those neighbour weights up. There is no database and no Python at run time.

A movie's id everywhere is its row position in `data/build/catalog.parquet`, not the MovieLens id. Ids change if the catalogue is rebuilt.

**Two implementations must stay identical:** `pipeline/scoring.py` with `lib/scoring.ts`, and `search` in `pipeline/titles.py` with `lib/search.ts`. After changing either side, run `uv run python pipeline/make_fixture.py`. Both test suites check the committed `lib/fixtures/parity.json`.

The file formats in `data/export/` are a contract between `pipeline/export.py` and `lib/library.ts` / the `Movie` type in `lib/recommend.ts`.

## Decisions backed by measurement

Check any change to similarity or weighting with `evaluate.py` (recall@20 from 5 revealed likes).

- Neighbour weights use one shared scale. Rescaling each movie to its own best neighbour lowered accuracy.
- "You may also like" is viewers only. Adding content made no measurable difference.
- "Closest matches" is content only, although it predicts likes much worse (about 0.21 against 0.375). Any viewer share filled it with blockbusters.
- "Most popular" alone scores about 0.31, so also read the "niche" column.

## Data limits and licences

- Tag Genome 2021 has no movie newer than early 2014, despite its name. Later popular movies are in the catalogue with `has_content = False` and are recommended from viewer data only.
- MovieLens ratings end in October 2023. No TV shows, little Indian cinema, no posters.
- MovieLens is licensed for research without commercial use; Tag Genome is CC BY-NC 3.0. Keep the credit in the page footer. `data/` is gitignored; do not commit it.
- TMDB is deliberately not used: its API terms restrict use with machine-learning applications.
- The idea comes from MovieDive (moviedive.org). Its terms forbid scraping and reuse, so take no data or code from it.
