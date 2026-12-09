"use client";

import { XIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { FilmSearch } from "@/components/search/film-search";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldContent, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { frame } from "@/components/site/chrome";
import { MAX_PICKS, type Card, type Recommendations, type Suggestion } from "@/lib/types";

/** Pick a few films; the two lists come from /api/recommend. Each result opens in the graph. */
export function Several() {
  const [picks, setPicks] = useState<Suggestion[]>([]);
  const [hiddenGems, setHiddenGems] = useState(false);
  const [results, setResults] = useState<Recommendations | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const full = picks.length >= MAX_PICKS;

  function changePicks(next: Suggestion[]) {
    setPicks(next);
    setResults(null);
    setError(false);
  }

  async function find(gems: boolean) {
    setLoading(true);
    setError(false);
    try {
      const response = await fetch("/api/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: picks.map((pick) => pick.id), hiddenGems: gems }),
      });
      if (!response.ok) throw new Error();
      setResults(await response.json());
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className={`${frame} grid gap-x-16 gap-y-12 pt-10 lg:grid-cols-12 lg:pt-16`}>
      <section className="flex flex-col gap-8 lg:col-span-5">
        <h1 className="max-w-[16ch] text-[2.6rem] leading-[1.06] tracking-[-0.015em] md:text-[3.4rem]">
          Name a few films you enjoyed.
        </h1>
        <p className="max-w-[46ch] font-serif text-[1.2rem] leading-relaxed text-foreground/85">
          Add up to {MAX_PICKS}. We look for films close to all of them at once, then you can open any result in
          the graph.
        </p>
        <div className="flex max-w-md flex-col gap-5">
          <FilmSearch
            label="Add a film"
            placeholder={full ? `${MAX_PICKS} films is the limit` : "Add a film by title"}
            disabled={full}
            exclude={(film) => picks.some((pick) => pick.id === film.id)}
            onPick={(film) => changePicks([...picks, film])}
          />
          {picks.length > 0 && (
            <ul aria-label="Your films" className="flex flex-wrap gap-2">
              {picks.map((film) => (
                <li key={film.id} className="flex items-center gap-1 border border-border py-1 pr-1 pl-3 font-serif">
                  {film.title}
                  {film.year && <span className="ml-1 font-sans text-sm text-muted-foreground">{film.year}</span>}
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`Remove ${film.title}`}
                    onClick={() => changePicks(picks.filter((pick) => pick.id !== film.id))}
                  >
                    <XIcon />
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <Field orientation="horizontal">
            <Switch
              id="several-gems"
              checked={hiddenGems}
              onCheckedChange={(checked) => {
                setHiddenGems(checked);
                if (results) find(checked);
              }}
            />
            <FieldContent>
              <FieldLabel htmlFor="several-gems">Hidden gems</FieldLabel>
              <FieldDescription>Leave out the 500 most popular films.</FieldDescription>
            </FieldContent>
          </Field>
          <Button className="w-fit" disabled={!picks.length || loading} onClick={() => find(hiddenGems)}>
            {loading ? "Finding films…" : "Find films"}
          </Button>
        </div>
      </section>

      <section aria-live="polite" className="min-w-0 lg:col-span-7">
        {error && (
          <Alert variant="destructive">
            <AlertTitle>The suggestions didn&apos;t load</AlertTitle>
            <AlertDescription>Check your connection and try again.</AlertDescription>
          </Alert>
        )}
        {!results && !error && (
          <p className="border-b border-foreground pb-3 text-[0.95rem] text-muted-foreground">
            Suggestions appear here.
          </p>
        )}
        {results && (
          <div className="flex flex-col gap-12">
            {results.unscored.length > 0 && (
              <p className="text-sm text-muted-foreground">
                We have no content data for {results.unscored.join(", ")} (common for films after 2013). Viewer
                data still covers {results.unscored.length > 1 ? "them" : "it"}.
              </p>
            )}
            {results.closest.length > 0 && (
              <Results title="Closest in content" note={`Your taste: ${results.taste.join(", ")}`} films={results.closest} />
            )}
            <Results title="Viewers also liked" note="What people with the same favourites enjoyed." films={results.alsoLike} />
          </div>
        )}
      </section>
    </main>
  );
}

function Results({ title, note, films }: { title: string; note: string; films: Card[] }) {
  return (
    <section aria-label={title}>
      <div className="border-b border-foreground pb-2">
        <h2 className="font-sans text-[0.95rem] font-medium">{title}</h2>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">{note}</p>
      <ol className="mt-2">
        {films.map((film, index) => (
          <li key={film.id} className="grid grid-cols-[1.75rem_1fr] gap-3 border-b border-border py-3">
            <span className="pt-0.5 text-sm text-muted-foreground tabular-nums">{index + 1}</span>
            <div className="flex min-w-0 flex-col gap-1">
              <p>
                <Link
                  href={`/?film=${film.movieId}`}
                  className="font-serif text-[1.1rem] underline-offset-4 hover:text-primary hover:underline"
                >
                  {film.title}
                </Link>
                {film.year && <span className="ml-2 text-sm text-muted-foreground">{film.year}</span>}
              </p>
              <p className="text-sm text-muted-foreground">
                {[film.genres.join(", "), film.director && `Directed by ${film.director}`].filter(Boolean).join(". ")}
              </p>
              {film.why.length > 0 && <p className="text-sm">Shares: {film.why.join(", ")}</p>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
