"use client";

import type { Graph } from "@/lib/types";

export class MissingFilm extends Error {}

/** Graphs already fetched in this tab, so going back and forth is instant. */
const cache = new Map<string, Graph>();
const pending = new Map<string, Promise<Graph>>();

export const graphKey = (film: number, gems: boolean) => `${film}:${gems ? 1 : 0}`;

export function cachedGraph(key: string | null): Graph | null {
  return key ? (cache.get(key) ?? null) : null;
}

export function loadGraph(film: number, gems: boolean): Promise<Graph> {
  const key = graphKey(film, gems);
  const done = cache.get(key);
  if (done) return Promise.resolve(done);
  let request = pending.get(key);
  if (!request) {
    request = fetch(`/api/graph?film=${film}${gems ? "&gems=1" : ""}`)
      .then(async (response) => {
        if (response.status === 404) throw new MissingFilm();
        if (!response.ok) throw new Error(`graph request failed: ${response.status}`);
        const graph = (await response.json()) as Graph;
        cache.set(key, graph);
        return graph;
      })
      .finally(() => pending.delete(key));
    pending.set(key, request);
  }
  return request;
}

export async function randomFilm(): Promise<number> {
  const response = await fetch("/api/random", { cache: "no-store" });
  if (!response.ok) throw new Error(`random request failed: ${response.status}`);
  return ((await response.json()) as { movieId: number }).movieId;
}
