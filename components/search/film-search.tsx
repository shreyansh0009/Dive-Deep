"use client";

import { SearchIcon } from "lucide-react";
import { useId } from "react";
import { cn } from "@/lib/utils";
import type { Suggestion } from "@/lib/types";
import { useFilmSearch } from "./use-film-search";

type Props = {
  label: string;
  placeholder: string;
  onPick: (film: Suggestion) => void;
  exclude?: (film: Suggestion) => boolean;
  disabled?: boolean;
  id?: string;
};

/** A title search box with a suggestion list that shows each film's year. */
export function FilmSearch({ label, placeholder, onPick, exclude, disabled, id }: Props) {
  const { query, setQuery, options, active, setActive, pick, onKeyDown } = useFilmSearch(onPick, exclude);
  const listId = useId();
  const inputId = useId();

  return (
    <div className="relative">
      <label htmlFor={id ?? inputId} className="sr-only">
        {label}
      </label>
      <SearchIcon
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-0 -translate-y-1/2 text-muted-foreground"
        size={18}
      />
      <input
        id={id ?? inputId}
        type="text"
        role="combobox"
        autoComplete="off"
        aria-expanded={options.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={options.length ? `${listId}-${active}` : undefined}
        placeholder={placeholder}
        value={query}
        disabled={disabled}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={onKeyDown}
        className="h-12 w-full border-b border-foreground bg-transparent pl-7 font-serif text-lg outline-none placeholder:text-muted-foreground focus-visible:border-primary disabled:opacity-50"
      />
      <ul
        id={listId}
        role="listbox"
        aria-label="Suggestions"
        className={cn(
          "absolute inset-x-0 top-full z-20 border border-t-0 border-border bg-popover shadow-[0_12px_24px_-12px_rgb(0_0_0/0.18)]",
          !options.length && "hidden",
        )}
      >
        {options.map((film, index) => (
          <li
            key={film.id}
            id={`${listId}-${index}`}
            role="option"
            aria-selected={index === active}
            onMouseEnter={() => setActive(index)}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => pick(film)}
            className="flex cursor-pointer items-baseline justify-between gap-4 px-3 py-2 aria-selected:bg-muted"
          >
            <span className="truncate font-serif text-[1.05rem]">{film.title}</span>
            <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{film.year ?? ""}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
