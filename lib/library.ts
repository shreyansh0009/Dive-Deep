import { readFileSync } from "node:fs";
import path from "node:path";
import type { Library, Movie } from "./recommend";
import { normalise } from "./search";

type Exported = {
  neighbours: number;
  closestAlpha: number;
  alsoLikeAlpha: number;
  tags: string[];
  movies: Movie[];
};

type Loaded = Library & {
  names: string[];
  likes: number[];
  /** MovieLens id to catalogue row. */
  byMovieId: Map<number, number>;
};

let cached: Loaded | undefined;

/** Server only. Reads the files written by pipeline/export.py once per process. */
export function loadLibrary(): Loaded {
  if (cached) return cached;

  const folder = path.join(process.cwd(), "data", "export");
  let meta: Exported;
  let bytes: Buffer;
  try {
    meta = JSON.parse(readFileSync(path.join(folder, "movies.json"), "utf8")) as Exported;
    bytes = readFileSync(path.join(folder, "neighbours.bin"));
  } catch (cause) {
    throw new Error("Movie data is missing. Build it with the pipeline (see CLAUDE.md).", { cause });
  }

  // neighbours.bin: content indices, content weights, collab indices, collab weights.
  const size = meta.movies.length * meta.neighbours;
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  if (buffer.byteLength !== size * 4 * Uint16Array.BYTES_PER_ELEMENT) {
    throw new Error("neighbours.bin does not match movies.json. Run pipeline/export.py again.");
  }
  const block = (position: number) => new Uint16Array(buffer, position * size * 2, size);
  const byMovieId = new Map(meta.movies.map((movie, id) => [movie.movieId, id]));
  if (byMovieId.size !== meta.movies.length) {
    throw new Error("movies.json has no MovieLens ids. Run pipeline/export.py again.");
  }

  cached = {
    movies: meta.movies,
    tags: meta.tags,
    closestAlpha: meta.closestAlpha,
    alsoLikeAlpha: meta.alsoLikeAlpha,
    content: { k: meta.neighbours, indices: block(0), weights: block(1) },
    collab: { k: meta.neighbours, indices: block(2), weights: block(3) },
    names: meta.movies.map((movie) => normalise(movie.title)),
    likes: meta.movies.map((movie) => movie.likes),
    byMovieId,
  };
  return cached;
}
