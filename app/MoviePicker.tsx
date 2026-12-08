"use client";

import { useEffect, useId, useState, type KeyboardEvent } from "react";
import { MAX_PICKS, type Suggestion } from "../lib/types";

type Props = {
  picks: Suggestion[];
  onChange: (picks: Suggestion[]) => void;
};

export function MoviePicker({ picks, onChange }: Props) {
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<{ query: string; items: Suggestion[] }>({ query: "", items: [] });
  const [active, setActive] = useState(0);
  const listId = useId();
  const full = picks.length >= MAX_PICKS;

  useEffect(() => {
    if (!query.trim()) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`, {
          signal: controller.signal,
        });
        if (!response.ok) return;
        setFound({ query, items: await response.json() });
        setActive(0);
      } catch {
        // A newer keystroke aborted this request.
      }
    }, 150);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  // Only show suggestions that answer what is typed right now.
  const options =
    found.query === query ? found.items.filter((item) => !picks.some((pick) => pick.id === item.id)) : [];

  function add(movie: Suggestion) {
    onChange([...picks, movie]);
    setQuery("");
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") setQuery("");
    if (!options.length) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((active + step + options.length) % options.length);
    }
    if (event.key === "Enter") {
      event.preventDefault();
      add(options[active] ?? options[0]);
    }
  }

  return (
    <div className="picker">
      <input
        type="text"
        role="combobox"
        aria-label="Search for a movie you enjoyed"
        aria-expanded={options.length > 0}
        aria-controls={listId}
        aria-activedescendant={options.length ? `${listId}-${active}` : undefined}
        placeholder={full ? `${MAX_PICKS} movies is the limit` : "Type a movie you enjoyed…"}
        value={query}
        disabled={full}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={onKeyDown}
      />
      <ul id={listId} role="listbox" className="suggestions">
        {options.map((movie, index) => (
          <li
            key={movie.id}
            id={`${listId}-${index}`}
            role="option"
            aria-selected={index === active}
            onMouseEnter={() => setActive(index)}
            onClick={() => add(movie)}
          >
            {movie.title} <span>{movie.year}</span>
          </li>
        ))}
      </ul>
      <ul className="picks" aria-label="Your picks">
        {picks.map((movie) => (
          <li key={movie.id}>
            {movie.title} <span>{movie.year}</span>
            <button
              type="button"
              aria-label={`Remove ${movie.title}`}
              onClick={() => onChange(picks.filter((pick) => pick.id !== movie.id))}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
