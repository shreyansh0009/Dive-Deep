import { graph } from "../../../lib/graph";
import { loadLibrary } from "../../../lib/library";

/** GET /api/graph?film=<MovieLens id>[&gems=1]: one film and its neighbourhood. */
export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const film = Number(params.get("film"));
  if (!Number.isInteger(film) || film <= 0) {
    return Response.json({ error: "Give a film id." }, { status: 400 });
  }

  const library = loadLibrary();
  const id = library.byMovieId.get(film);
  if (id === undefined) {
    return Response.json({ error: "We couldn't find that film." }, { status: 404 });
  }

  // The data only changes when export.py runs and the server restarts.
  return Response.json(graph(library, id, params.get("gems") === "1"), {
    headers: { "Cache-Control": "public, max-age=3600" },
  });
}
