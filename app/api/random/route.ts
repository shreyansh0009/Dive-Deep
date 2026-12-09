import { loadLibrary } from "../../../lib/library";
import { mostLiked } from "../../../lib/recommend";

/** Films well known enough to be a good starting point. */
const POOL = 3000;
let pool: number[] | undefined;

/** GET /api/random: the MovieLens id of a film to start from. */
export function GET() {
  const library = loadLibrary();
  pool ??= mostLiked(library.movies, POOL);
  const id = pool[Math.floor(Math.random() * pool.length)];
  return Response.json({ movieId: library.movies[id].movieId }, { headers: { "Cache-Control": "no-store" } });
}
