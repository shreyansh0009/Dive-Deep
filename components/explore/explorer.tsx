"use client";

import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { MovieGraph, type GraphFilm } from "@/components/graph/movie-graph";
import { FilmSearch } from "@/components/search/film-search";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Field, FieldContent, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { frame } from "@/components/site/chrome";
import { Details } from "./details";
import { MissingFilm, cachedGraph, graphKey, loadGraph, randomFilm } from "./graph-data";
import { RankedLists } from "./ranked-lists";
import { useReducedMotion } from "./use-reduced-motion";

type Crumb = { movieId: number; title: string };

/** Crumbs shown before the rest collapse into an ellipsis. */
const CRUMBS = 4;
const PREFETCH_MS = 150;

const href = (film: number, gems: boolean) => `/?film=${film}${gems ? "&gems=1" : ""}`;

export function Explorer() {
  const router = useRouter();
  const params = useSearchParams();
  const film = Number(params.get("film")) || null;
  const gems = params.get("gems") === "1";
  const key = film ? graphKey(film, gems) : null;
  const reducedMotion = useReducedMotion();

  const [, setVersion] = useState(0);
  const [failure, setFailure] = useState<{ key: string; missing: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [highlight, setHighlight] = useState<number | null>(null);
  const [trail, setTrail] = useState<Crumb[]>([]);
  const [trailAt, setTrailAt] = useState<number | null>(null);
  const prefetch = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const graph = cachedGraph(key);
  const failed = failure !== null && failure.key === (key ?? "") ? failure : null;

  // Fetch the graph in the URL, or pick a film when there is none.
  useEffect(() => {
    let cancelled = false;
    if (film === null) {
      randomFilm()
        .then((movieId) => !cancelled && router.replace(href(movieId, gems), { scroll: false }))
        .catch(() => !cancelled && setFailure({ key: "", missing: false }));
    } else if (!cachedGraph(graphKey(film, gems))) {
      loadGraph(film, gems)
        .then(() => !cancelled && setVersion((version) => version + 1))
        .catch((error) => !cancelled && setFailure({ key: graphKey(film, gems), missing: error instanceof MissingFilm }));
    }
    return () => {
      cancelled = true;
    };
  }, [film, gems, attempt, router]);

  // The trail of films visited: going back to one cuts the trail there.
  if (graph && trailAt !== graph.center.movieId) {
    const { movieId, title } = graph.center;
    const index = trail.findIndex((crumb) => crumb.movieId === movieId);
    setTrailAt(movieId);
    setTrail(index >= 0 ? trail.slice(0, index + 1) : [...trail, { movieId, title }]);
  }

  function open(target: GraphFilm | { movieId: number }) {
    clearTimeout(prefetch.current);
    setHighlight(null);
    router.push(href(target.movieId, gems), { scroll: false });
  }

  function highlightFilm(id: number | null) {
    setHighlight(id);
    clearTimeout(prefetch.current);
    const node = graph?.nodes.find((entry) => entry.id === id);
    if (node) prefetch.current = setTimeout(() => loadGraph(node.movieId, gems).catch(() => {}), PREFETCH_MS);
  }

  async function anotherFilm() {
    try {
      open({ movieId: await randomFilm() });
    } catch {
      setFailure({ key: key ?? "", missing: false });
    }
  }

  const loading = film !== null && !graph && !failed;
  const shownTrail = trail.length > CRUMBS ? trail.slice(-CRUMBS) : trail;

  return (
    <main className={`${frame} grid gap-x-16 gap-y-12 pt-10 lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:pt-16`}>
      <section className="flex flex-col gap-8 lg:col-span-5">
        <h1 className="max-w-[16ch] text-[2.6rem] leading-[1.06] tracking-[-0.015em] md:text-[3.4rem]">
          Start with a film you love. See what lives around it.
        </h1>
        <p className="max-w-[46ch] font-serif text-[1.2rem] leading-relaxed text-foreground/85">
          Dive Deep maps films two ways: by the words thousands of viewers use to describe them, and by which
          films the same people loved. Search for a title, then follow any film in the graph to move the map.
        </p>
        <div className="flex max-w-md flex-col gap-5">
          <FilmSearch label="Find a film" placeholder="Find a film by title" onPick={open} />
          <Field orientation="horizontal">
            <Switch
              id="hidden-gems"
              checked={gems}
              onCheckedChange={(checked) => {
                if (film) router.replace(href(film, checked), { scroll: false });
              }}
            />
            <FieldContent>
              <FieldLabel htmlFor="hidden-gems">Hidden gems</FieldLabel>
              <FieldDescription>Leave out the 500 most popular films.</FieldDescription>
            </FieldContent>
          </Field>
        </div>
      </section>

      <section className="min-w-0 lg:col-span-7 lg:col-start-6 lg:row-span-2 lg:row-start-1" aria-label="Graph">
        <div className="flex items-baseline justify-between gap-6 border-b border-foreground pb-3">
          <h2 className="min-w-0 truncate font-sans text-[0.95rem] font-normal">
            Around{" "}
            {graph ? (
              <span className="font-serif text-[1.15rem]">{graph.center.title}</span>
            ) : (
              <span className="text-muted-foreground">…</span>
            )}
          </h2>
          <button
            type="button"
            onClick={anotherFilm}
            className="shrink-0 text-[0.95rem] underline decoration-border underline-offset-[6px] transition-colors hover:decoration-foreground"
          >
            Another film
          </button>
        </div>

        <div className="flex min-h-12 flex-wrap items-center gap-x-4 gap-y-1 py-2">
          {trail.length > 1 && (
            <Button variant="ghost" size="sm" onClick={() => router.back()} className="-ml-2">
              <ArrowLeftIcon data-icon="inline-start" />
              Back
            </Button>
          )}
          {trail.length > 1 && (
            <Breadcrumb className="min-w-0">
              <BreadcrumbList>
                {trail.length > CRUMBS && (
                  <>
                    <BreadcrumbItem>
                      <BreadcrumbEllipsis />
                    </BreadcrumbItem>
                    <BreadcrumbSeparator />
                  </>
                )}
                {shownTrail.map((crumb, index) => (
                  <BreadcrumbItem key={crumb.movieId} className="max-w-[14rem]">
                    {index === shownTrail.length - 1 ? (
                      <BreadcrumbPage className="truncate">{crumb.title}</BreadcrumbPage>
                    ) : (
                      <>
                        <BreadcrumbLink
                          className="truncate"
                          render={<Link href={href(crumb.movieId, gems)} scroll={false} />}
                        >
                          {crumb.title}
                        </BreadcrumbLink>
                      </>
                    )}
                    {index < shownTrail.length - 1 && <BreadcrumbSeparator />}
                  </BreadcrumbItem>
                ))}
              </BreadcrumbList>
            </Breadcrumb>
          )}
          <p aria-live="polite" className="ml-auto text-sm text-muted-foreground">
            {loading && trail.length > 0 ? "Loading neighbours…" : ""}
          </p>
        </div>

        {failed ? (
          <Alert variant="destructive" className="my-10">
            <AlertTitle>{failed.missing ? "We couldn't find that film" : "The graph didn't load"}</AlertTitle>
            <AlertDescription>
              {failed.missing
                ? "The link may be from an older version of the data. Search for the title instead."
                : "Check your connection and try again."}
            </AlertDescription>
            <AlertAction>
              <Button
                size="sm"
                variant="outline"
                onClick={() => (failed.missing ? anotherFilm() : setAttempt((value) => value + 1))}
              >
                {failed.missing ? "Another film" : "Try again"}
              </Button>
            </AlertAction>
          </Alert>
        ) : (
          <div className="relative">
            <MovieGraph
              graph={graph}
              target={film}
              highlight={highlight}
              onHighlight={highlightFilm}
              onOpen={open}
              reducedMotion={reducedMotion}
            />
            {loading && trail.length === 0 && <GraphSkeleton />}
          </div>
        )}

        <Separator className="mt-4" />
        <p className="mt-4 max-w-[68ch] text-sm leading-relaxed text-muted-foreground">
          Each line joins two films that sit close together, by how viewers describe them or by the people who
          loved both. Heavier lines mean stronger links. Point at a title to see its score, and click it to move
          it to the centre.
        </p>

        <div className="mt-12">
          {graph ? (
            <RankedLists nodes={graph.nodes} highlight={highlight} onHighlight={highlightFilm} onOpen={open} />
          ) : (
            !failed && <ListSkeleton />
          )}
        </div>
      </section>

      <div className="flex flex-col gap-8 lg:col-span-5 lg:self-start">
        <Separator />
        <Details film={failed ? null : graph?.center ?? null} />
      </div>
    </main>
  );
}

function GraphSkeleton() {
  const spots = [
    [50, 50, 30],
    [22, 22, 20],
    [70, 18, 22],
    [80, 45, 18],
    [18, 62, 24],
    [62, 78, 20],
    [35, 85, 16],
    [84, 74, 14],
  ];
  return (
    <div className="absolute inset-0" aria-label="Loading the graph" role="status">
      {spots.map(([left, top, width]) => (
        <Skeleton
          key={`${left}-${top}`}
          className="absolute h-[30px] -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${left}%`, top: `${top}%`, width: `${width}%` }}
        />
      ))}
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="grid gap-12 sm:grid-cols-2" aria-hidden>
      {[0, 1].map((column) => (
        <div key={column} className="flex flex-col gap-3">
          <Skeleton className="h-5 w-1/2" />
          {Array.from({ length: 6 }, (_, row) => (
            <Skeleton key={row} className="h-6 w-full" />
          ))}
        </div>
      ))}
    </div>
  );
}
