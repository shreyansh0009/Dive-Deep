import { ArrowUpRightIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import type { Details as Film } from "@/lib/types";

/** What the data says about the film at the centre. Nothing here is made up. */
export function Details({ film }: { film: Film | null }) {
  if (!film) {
    return (
      <div className="flex flex-col gap-3" aria-hidden>
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    );
  }

  const rows: [string, string][] = [
    ["Year", film.year ? String(film.year) : ""],
    ["Genres", film.genres.join(", ")],
    ["Directed by", film.director],
    ["Starring", film.cast.join(", ")],
    ["Described as", film.tags.join(", ")],
  ];

  return (
    <section aria-labelledby="details-title" className="flex flex-col gap-5">
      <h2 id="details-title" className="text-[1.9rem] leading-tight">
        {film.title}
      </h2>
      <dl className="grid grid-cols-[7.5rem_1fr] gap-x-4 gap-y-2.5 text-[0.95rem] leading-snug">
        {rows
          .filter(([, value]) => value)
          .map(([term, value]) => (
            <div key={term} className="contents">
              <dt className="text-muted-foreground">{term}</dt>
              <dd>{value}</dd>
            </div>
          ))}
      </dl>
      {!film.hasContent && (
        <p className="max-w-prose text-sm text-muted-foreground">
          This film is newer than our content data, which stops in early 2014. Its neighbours come from
          viewers only.
        </p>
      )}
      {film.imdb && (
        <a
          href={`https://www.imdb.com/title/${film.imdb}/`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex w-fit items-center gap-1 text-[0.95rem] underline decoration-primary underline-offset-[6px] hover:text-primary"
        >
          See it on IMDb
          <ArrowUpRightIcon aria-hidden size={16} />
        </a>
      )}
    </section>
  );
}
