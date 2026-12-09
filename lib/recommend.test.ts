import { describe, expect, it } from "vitest";
import { recommend, type Library, type Movie } from "./recommend";

function movie(title: string, tags: [number, number][]): Movie {
  return { movieId: title.length * 100, title, year: 2000, genres: [], director: "", cast: [], imdb: null, likes: 1, hasContent: true, tags };
}

// Movie 0 is the pick. Content points to 1, viewers point to 2.
const library: Library = {
  movies: [movie("Pick", [[0, 900], [1, 400]]), movie("Similar", [[0, 600]]), movie("Loved", [[2, 800]])],
  tags: ["space", "slow", "romance"],
  content: { k: 2, indices: [1, 2, 0, 2, 0, 1], weights: [1000, 100, 1000, 0, 1000, 0] },
  collab: { k: 2, indices: [2, 1, 0, 2, 0, 1], weights: [1000, 100, 1000, 0, 1000, 0] },
  closestAlpha: 1,
  alsoLikeAlpha: 0,
};

describe("recommend", () => {
  const result = recommend(library, [0], false);

  it("never returns the pick, and does not repeat a movie across lists", () => {
    const ids = [...result.closest, ...result.alsoLike].map((card) => card.id);
    expect(ids).not.toContain(0);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has no closest matches when no pick has content scores", () => {
    const movies = library.movies.map((entry, id) => (id === 0 ? { ...entry, hasContent: false } : entry));
    const unscored = recommend({ ...library, movies }, [0], false);
    expect(unscored.closest).toEqual([]);
    expect(unscored.unscored).toEqual(["Pick"]);
    expect(unscored.alsoLike.length).toBeGreaterThan(0);
  });

  it("leaves out the most liked movies when hidden gems is on", () => {
    const movies = library.movies.map((entry, id) => (id === 1 ? { ...entry, likes: 99 } : entry));
    const gems = recommend({ ...library, movies, blockbusters: 1 }, [0], true);
    expect([...gems.closest, ...gems.alsoLike].map((card) => card.title)).toEqual(["Loved"]);
  });

  it("carries each list's score and the MovieLens id", () => {
    const short = recommend(library, [0], false, { listSize: 1 });
    expect(short.closest).toMatchObject([{ title: "Similar", movieId: 700, score: 1 }]);
    expect(short.alsoLike).toMatchObject([{ title: "Loved", score: 1 }]);
  });

  it("lengthens the viewer list when there are no closest matches", () => {
    const movies = library.movies.map((entry, id) => (id === 0 ? { ...entry, hasContent: false } : entry));
    const alone = recommend({ ...library, movies }, [0], false, { listSize: 1, aloneSize: 2 });
    expect(alone.alsoLike.map((card) => card.title)).toEqual(["Loved", "Similar"]);
  });

  it("explains taste and shared descriptions", () => {
    expect(result.taste).toEqual(["space", "slow"]);
    expect(result.closest[0]).toMatchObject({ title: "Similar", why: ["space"] });
  });
});
