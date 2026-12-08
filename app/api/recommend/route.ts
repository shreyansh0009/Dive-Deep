import { loadLibrary } from "../../../lib/library";
import { recommend } from "../../../lib/recommend";
import { MAX_PICKS } from "../../../lib/types";

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const { ids, hiddenGems } = (body ?? {}) as { ids?: unknown; hiddenGems?: unknown };
  const library = loadLibrary();

  const valid =
    Array.isArray(ids) &&
    ids.length > 0 &&
    ids.length <= MAX_PICKS &&
    ids.every((id) => Number.isInteger(id) && id >= 0 && id < library.movies.length);
  if (!valid) {
    return Response.json({ error: `Pick between 1 and ${MAX_PICKS} movies.` }, { status: 400 });
  }

  return Response.json(recommend(library, [...new Set(ids as number[])], hiddenGems === true));
}
