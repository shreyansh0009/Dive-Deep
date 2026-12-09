import { recommend, type Library } from "./recommend";
import { SCALE, type Neighbours } from "./scoring";
import type { Details, Graph, GraphNode } from "./types";

/** Each of the two lists; together about two dozen films around the centre. */
export const LIST_SIZE = 12;
/** Links kept from each neighbour to other neighbours, strongest first. */
export const LINKS_PER_NODE = 2;
/** Links between neighbours weaker than this (on the 0..1 drawing scale) are not drawn. */
export const MIN_LINK = 0.25;
const DETAIL_TAGS = 6;

/** Stored weight from a to b, or 0 when b is not among a's neighbours. */
function stored({ k, indices, weights }: Neighbours, a: number, b: number): number {
  for (let at = a * k; at < (a + 1) * k; at++) {
    if (indices[at] === b) return weights[at];
  }
  return 0;
}

/** Link between two films by each measure, the stronger direction, in score units. */
export function link(library: Library, a: number, b: number): { content: number; viewers: number } {
  const { content, collab } = library;
  return {
    content: Math.max(stored(content, a, b), stored(content, b, a)) / SCALE,
    viewers: Math.max(stored(collab, a, b), stored(collab, b, a)) / SCALE,
  };
}

export function details(library: Library, id: number): Details {
  const { movieId, title, year, genres, director, cast, imdb, hasContent, tags } = library.movies[id];
  return {
    id,
    movieId,
    title,
    year,
    genres,
    director,
    cast,
    imdb,
    hasContent,
    tags: [...tags]
      .sort((a, b) => b[1] - a[1])
      .slice(0, DETAIL_TAGS)
      .map(([tag]) => library.tags[tag]),
  };
}

/**
 * One film, the films the two lists put next to it, and the links among them.
 *
 * Edge weights are for drawing only, 0..1: each measure is divided by the strongest
 * centre link of that measure in this graph. Content and viewer weights sit on very
 * different ranges for popular films, so raw weights would make content lines vanish.
 * The real scores stay on the nodes.
 */
export function graph(library: Library, center: number, hiddenGems: boolean): Graph {
  const lists = recommend(library, [center], hiddenGems, {
    listSize: LIST_SIZE,
    aloneSize: LIST_SIZE * 2,
  });
  const nodes: GraphNode[] = [
    ...lists.closest.map((card, index) => ({ ...card, kind: "content" as const, rank: index + 1 })),
    ...lists.alsoLike.map((card, index) => ({ ...card, kind: "viewers" as const, rank: index + 1 })),
  ];

  const strongest = (kind: GraphNode["kind"]) =>
    Math.max(0, ...nodes.filter((node) => node.kind === kind).map((node) => node.score)) || 1;
  const top = { content: strongest("content"), viewers: strongest("viewers") };
  const strength = ({ content, viewers }: ReturnType<typeof link>) =>
    Math.min(1, Math.max(content / top.content, viewers / top.viewers));

  const edges: Graph["edges"] = nodes.map((node) => [
    center,
    node.id,
    Math.min(1, node.score / top[node.kind]),
  ]);
  const kept = new Set<string>();
  for (const node of nodes) {
    const links = nodes
      .filter((other) => other.id !== node.id)
      .map((other) => [other.id, strength(link(library, node.id, other.id))] as const)
      .filter(([, weight]) => weight >= MIN_LINK)
      .sort((a, b) => b[1] - a[1] || a[0] - b[0])
      .slice(0, LINKS_PER_NODE);
    for (const [other, weight] of links) {
      const [a, b] = node.id < other ? [node.id, other] : [other, node.id];
      const key = `${a}-${b}`;
      if (kept.has(key)) continue;
      kept.add(key);
      edges.push([a, b, weight]);
    }
  }

  return { center: details(library, center), nodes, edges };
}
