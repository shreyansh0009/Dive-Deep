export type Suggestion = {
  /** Row position in the catalogue; changes when the catalogue is rebuilt. */
  id: number;
  /** MovieLens id; stable, used in URLs. */
  movieId: number;
  title: string;
  year: number | null;
};

export type Card = Suggestion & {
  genres: string[];
  director: string;
  cast: string[];
  imdb: string | null;
  /** Descriptions this movie shares with the picks. */
  why: string[];
  /** The list's score for this movie: for one pick, its neighbour weight on the shared scale. */
  score: number;
};

export type Recommendations = {
  taste: string[];
  /** Picks we have no content scores for (mostly films after 2013). */
  unscored: string[];
  closest: Card[];
  alsoLike: Card[];
};

/** Which list put a film in the graph. */
export type NodeKind = "content" | "viewers";

export type GraphNode = Card & { kind: NodeKind; rank: number };

export type Details = Suggestion & {
  genres: string[];
  director: string;
  cast: string[];
  imdb: string | null;
  hasContent: boolean;
  /** The film's strongest Tag Genome descriptions. */
  tags: string[];
};

export type Graph = {
  center: Details;
  nodes: GraphNode[];
  /** [a, b, weight]: a and b are catalogue ids, either the centre or a node. */
  edges: [number, number, number][];
};

export const MAX_PICKS = 10;
