export type Suggestion = {
  id: number;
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
};

export type Recommendations = {
  taste: string[];
  /** Picks we have no content scores for (mostly films after 2013). */
  unscored: string[];
  closest: Card[];
  alsoLike: Card[];
};

export const MAX_PICKS = 10;
