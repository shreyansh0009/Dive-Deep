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
uv run python pipeline/collab.py     # largest step: inverts an 11k x 11k matrix once per ridge strength
uv run python pipeline/evaluate.py   # accuracy table, writes nothing
uv run python pipeline/export.py     # writes data/export/
```

The pipeline scripts import each other as top-level modules (`from scoring import ...`; pytest gets this from `pythonpath = ["pipeline"]` in `pyproject.toml`), so run them as `python pipeline/x.py`, not with `-m`. `evaluate.py` is also a library: `collab.py` and `export.py` import `holdout_cases`, `evaluate` and `load_neighbours` from it.

Website: `npm run dev`, `npm run build`, `npm run lint`, `npx tsc --noEmit`. Restart the server after `export.py`; the data is cached in memory.

Try recommendations without the website: `uv run python pipeline/recommend.py "Inception" "Arrival"`

Tests (they use made-up data, so no download is needed):

```
uv run pytest                                                          # Python
uv run pytest pipeline/tests/test_content.py::test_seeds_are_not_recommended_back
npm test                                                               # TypeScript
npx vitest run lib/recommend.test.ts -t "hidden gems"
```

## Architecture

Python in `pipeline/` runs offline and precomputes each movie's 200 strongest neighbours twice: by **content** (squared correlation of Tag Genome scores) and by **viewers** (EASE weights from MovieLens likes, rating >= 4). The Next.js app only reads `data/export/` and adds those neighbour weights up. There is no database and no Python at run time. The website is Next.js 16 (App Router, React 19). API routes, all reading the data through `lib/library.ts`: `search`, `graph` (`?film=<MovieLens id>[&gems=1]`), `random`, and `recommend` (at most `MAX_PICKS` = 10 picks, in `lib/types.ts`, used by `/several`).

The home page centres one film in a graph (`components/explore/explorer.tsx`). `lib/graph.ts` builds it from `recommend()` with one pick: 12 content + 12 viewer neighbours, plus each neighbour's 2 strongest links to the others. Content and viewer weights have very different ranges (about 0.3-0.5 against 5-35 for popular films), so line weights are scaled per measure within each graph; the real scores stay on the nodes and are what the tooltip and lists show. `lib/graph-layout.ts` (d3-force, 2D) places boxes; its gaps must cover the float in `components/graph/motion.ts` (`DRIFT`, `DEPTH`) so boxes never touch. `components/graph/movie-graph.tsx` animates with one `requestAnimationFrame` loop that writes to the DOM through refs; React only handles structure and highlight data attributes. Share URLs use the MovieLens id, which survives catalogue rebuilds.

Styling: Tailwind v4 and shadcn/ui (`components.json`, Base UI, `base-nova` style; add components with `npx shadcn@latest add <name>` into `components/ui/`). The light editorial theme lives in the shadcn tokens in `app/globals.css`: white, black, grey rules, `--primary` #A31F1A as the only accent, `--radius` 0, plus `--graph-line` and `--tooltip`. Fonts are Source Serif 4 (headings, titles) and Inter (UI) from `next/font/google`. A `next dev` started before a new file existed may serve CSS without that file's Tailwind classes; restart it.

A movie's id everywhere is its row position in `data/build/catalog.parquet`, not the MovieLens id. Ids change if the catalogue is rebuilt.

`catalog.py` holds out whole users: split 0 is training, 1 is validation (picks the EASE ridge strength in `collab.py` and drives the content-weight sweep in `evaluate.py`), 2 is test (the `evaluate.py` table). A movie's `likes` (popularity, search order, hidden gems) counts training users only.

**Two implementations must stay identical:** `pipeline/scoring.py` with `lib/scoring.ts`, and `normalise` / `search` in `pipeline/titles.py` with `lib/search.ts` (the TypeScript side gets titles already normalised by `lib/library.ts`). After changing either side, run `uv run python pipeline/make_fixture.py`. Both test suites check the committed `lib/fixtures/parity.json`.

The file formats in `data/export/` are a contract between `pipeline/export.py` and `lib/library.ts` / the `Movie` type in `lib/recommend.ts`. Each movie carries its MovieLens `movieId`; `lib/library.ts` refuses an export without it. Neighbour ids and weights are `uint16` (in `data/build/*.npz` and `neighbours.bin`), so the catalogue must stay under 65,536 movies and a weight (similarity × gain × `SCALE` 1000) is capped at 65,535. `lib/library.ts` refuses a `neighbours.bin` whose size does not match `movies.json`.

Some settings live in Python but take effect on the website only after `export.py`: the list weights `CLOSEST_ALPHA` / `ALSO_LIKE_ALPHA` in `pipeline/scoring.py` (carried in `movies.json`), and the tag labels hidden or merged by `pipeline/display_tags.py` (display only, similarity still uses every tag).

The rules for building the two lists (hidden gems, no movie in both, "why" labels) are in `lib/recommend.ts`, outside the parity check. `evaluate.py` measures raw scores, so it does not see changes there, and `pipeline/recommend.py` applies only some of those rules.

## Decisions backed by measurement

Check any change to similarity or weighting with `evaluate.py` (recall@20 from 5 revealed likes).

- Neighbour weights use one shared scale. Rescaling each movie to its own best neighbour lowered accuracy.
- "You may also like" is viewers only. Adding content made no measurable difference.
- "Closest matches" is content only, although it predicts likes much worse (about 0.21 against 0.375). Any viewer share filled it with blockbusters.
- "Most popular" alone scores about 0.31, so also read the "niche" column. It leaves out the top 200 movies; the website's "Hidden gems" leaves out 500 (`BLOCKBUSTERS` in `lib/recommend.ts`, also written into the label in `app/page.tsx`).

## Data limits and licences

- Tag Genome 2021 has no movie newer than early 2014, despite its name. Later popular movies are in the catalogue with `has_content = False` and are recommended from viewer data only.
- MovieLens ratings end in October 2023. No TV shows, little Indian cinema, no posters.
- MovieLens is licensed for research without commercial use; Tag Genome is CC BY-NC 3.0. Keep the credit in the page footer. `data/` is gitignored; do not commit it.
- TMDB is deliberately not used: its API terms restrict use with machine-learning applications.
- The idea comes from MovieDive (moviedive.org). Its terms forbid scraping and reuse, so take no data or code from it.
