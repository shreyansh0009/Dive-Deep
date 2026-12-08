import { describe, expect, it } from "vitest";
import fixture from "./fixtures/parity.json";
import { rank, score } from "./scoring";
import { normalise, search } from "./search";

describe("matches the Python pipeline", () => {
  it.each(fixture.cases)("ranks seeds $seeds the same way", ({ seeds, alpha, top }) => {
    const scores = score(seeds, fixture.content, fixture.collab, alpha, fixture.count);
    expect(rank(scores, 20)).toEqual(top);
  });

  it.each(fixture.search.cases)("searches '$query' the same way", ({ query, ids }) => {
    const { titles, likes } = fixture.search;
    expect(search(query, titles.map(normalise), likes)).toEqual(ids);
  });
});
