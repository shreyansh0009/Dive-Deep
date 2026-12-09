import { loadLibrary } from "../../../lib/library";
import { search } from "../../../lib/search";
import type { Suggestion } from "../../../lib/types";

export function GET(request: Request) {
  const query = (new URL(request.url).searchParams.get("q") ?? "").slice(0, 100);
  const library = loadLibrary();
  const results: Suggestion[] = search(query, library.names, library.likes).map((id) => ({
    id,
    movieId: library.movies[id].movieId,
    title: library.movies[id].title,
    year: library.movies[id].year,
  }));
  return Response.json(results);
}
