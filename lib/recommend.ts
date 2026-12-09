import { rank, score, type Neighbours } from "./scoring";
import type { Card, Recommendations } from "./types";

/** One entry of data/export/movies.json, written by pipeline/export.py. */
export type Movie = {
  /** MovieLens id. Stable across catalogue rebuilds, unlike the row position. */
  movieId: number;
  title: string;
  year: number | null;
  genres: string[];
  director: string;
  cast: string[];
  imdb: string | null;
  likes: number;
  /** False for movies newer than the content data; only viewer data covers them. */
  hasContent: boolean;
  /** [tag id, strength 0..1000], the movie's most distinctive descriptions. */
  tags: [number, number][];
};

export type Library = {
  movies: Movie[];
  tags: string[];
  content: Neighbours;
  collab: Neighbours;
  /** Content weight for each of the two result lists. */
  closestAlpha: number;
  alsoLikeAlpha: number;
  /** Override for tests; defaults to BLOCKBUSTERS. */
  blockbusters?: number;
};

export type Options = {
  /** Length of each list. Defaults to LIST_SIZE. */
  listSize?: number;
  /** Length of "you may also like" when there are no closest matches. Defaults to listSize. */
  aloneSize?: number;
};

const LIST_SIZE = 12;
const TASTE_SIZE = 8;
const WHY_SIZE = 3;
/** "Hidden gems" leaves out this many of the most liked movies. */
export const BLOCKBUSTERS = 500;

function tasteProfile(library: Library, seeds: number[]): Map<number, number> {
  const profile = new Map<number, number>();
  for (const seed of seeds) {
    for (const [tag, strength] of library.movies[seed].tags) {
      profile.set(tag, (profile.get(tag) ?? 0) + strength / seeds.length);
    }
  }
  return profile;
}

export function card(library: Library, id: number, taste: Map<number, number>, value: number): Card {
  const { movieId, title, year, genres, director, cast, imdb, tags } = library.movies[id];
  const why = tags
    .map(([tag, strength]) => [tag, Math.min(strength, taste.get(tag) ?? 0)] as const)
    .filter(([, shared]) => shared > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, WHY_SIZE)
    .map(([tag]) => library.tags[tag]);
  return { id, movieId, title, year, genres, director, cast, imdb, why, score: value };
}

export function mostLiked(movies: Movie[], count: number): number[] {
  return movies
    .map((_, id) => id)
    .sort((a, b) => movies[b].likes - movies[a].likes || a - b)
    .slice(0, count);
}

export function recommend(
  library: Library,
  seeds: number[],
  hiddenGems: boolean,
  options: Options = {},
): Recommendations {
  const { movies, content, collab } = library;
  const size = options.listSize ?? LIST_SIZE;
  const hidden = new Set(hiddenGems ? mostLiked(movies, library.blockbusters ?? BLOCKBUSTERS) : []);
  const list = (alpha: number, skip: Iterable<number>, limit: number) => {
    const scores = score(seeds, content, collab, alpha, movies.length);
    const ids = rank(scores, limit, new Set([...hidden, ...skip]));
    return ids.map((id) => [id, scores[id]] as const);
  };

  // "Closest" means closest in content, so it needs content scores on both sides.
  const unscored = new Set(movies.flatMap((movie, id) => (movie.hasContent ? [] : [id])));
  const closest = seeds.some((seed) => movies[seed].hasContent)
    ? list(library.closestAlpha, unscored, size)
    : [];
  const alsoLikeSize = closest.length ? size : (options.aloneSize ?? size);
  const alsoLike = list(
    library.alsoLikeAlpha,
    closest.map(([id]) => id),
    alsoLikeSize,
  );
  const taste = tasteProfile(library, seeds);

  return {
    unscored: seeds.filter((seed) => !movies[seed].hasContent).map((seed) => movies[seed].title),
    taste: [...taste]
      .sort((a, b) => b[1] - a[1])
      .slice(0, TASTE_SIZE)
      .map(([tag]) => library.tags[tag]),
    closest: closest.map(([id, value]) => card(library, id, taste, value)),
    alsoLike: alsoLike.map(([id, value]) => card(library, id, taste, value)),
  };
}
