import { describe, expect, it } from "vitest";
import { graph, link } from "./graph";
import type { Library, Movie } from "./recommend";

function movie(movieId: number, title: string, tags: [number, number][] = []): Movie {
  const base = { genres: [], director: "", cast: [], imdb: null, likes: 1, hasContent: true };
  return { movieId, title, year: 2000, ...base, tags };
}

// Film 0 is the centre. Content links it to 1 and 2, viewers to 3.
// Among the neighbours: 1-2 strongly by content, 2-3 too weakly to draw.
const library: Library = {
  movies: [
    movie(10, "Centre", [[0, 900], [1, 300]]),
    movie(11, "Twin"),
    movie(12, "Cousin"),
    movie(13, "Crowd pleaser"),
  ],
  tags: ["space", "slow"],
  // k = 3 neighbours per film, rows in film order.
  content: {
    k: 3,
    indices: [1, 2, 3, 2, 0, 3, 1, 0, 3, 0, 1, 2],
    weights: [1000, 200, 0, 500, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  collab: {
    k: 3,
    indices: [3, 1, 2, 0, 2, 3, 3, 0, 1, 0, 1, 2],
    weights: [800, 0, 0, 0, 0, 0, 30, 0, 0, 0, 0, 0],
  },
  closestAlpha: 1,
  alsoLikeAlpha: 0,
};

describe("graph", () => {
  const result = graph(library, 0, false);

  it("puts the content list first, then the viewer list, each ranked from 1", () => {
    expect(result.nodes.map((node) => [node.title, node.kind, node.rank])).toEqual([
      ["Twin", "content", 1],
      ["Cousin", "content", 2],
      ["Crowd pleaser", "viewers", 1],
    ]);
  });

  it("keeps real scores on nodes and scales each measure's lines to its strongest centre link", () => {
    expect(result.nodes.map((node) => node.score)).toEqual([1, 0.2, 0.8]);
    expect(result.edges.filter(([a]) => a === 0)).toEqual([
      [0, 1, 1],
      [0, 2, 0.2],
      [0, 3, 1],
    ]);
  });

  it("links neighbours by their strongest stored weight, once, and drops weak links", () => {
    expect(result.edges.filter(([a]) => a !== 0)).toEqual([[1, 2, 0.5]]);
    expect(link(library, 2, 3)).toEqual({ content: 0, viewers: 0.03 });
  });

  it("describes the centre with its MovieLens id and strongest tags", () => {
    expect(result.center).toMatchObject({ id: 0, movieId: 10, title: "Centre", tags: ["space", "slow"] });
  });
});
