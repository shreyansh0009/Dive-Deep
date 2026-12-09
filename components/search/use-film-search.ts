"use client";

import { useEffect, useState, type KeyboardEvent } from "react";
import type { Suggestion } from "@/lib/types";

/**
 * Title suggestions for what is typed, with arrow-key selection.
 * Waits 150 ms after the last keystroke and cancels outdated requests.
 */
export function useFilmSearch(onPick: (film: Suggestion) => void, exclude: (film: Suggestion) => boolean = () => false) {
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<{ query: string; items: Suggestion[] }>({ query: "", items: [] });
  const [active, setActive] = useState(0);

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
  const options = found.query === query && query.trim() ? found.items.filter((item) => !exclude(item)) : [];

  function pick(film: Suggestion) {
    onPick(film);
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
      pick(options[active] ?? options[0]);
    }
  }

  return { query, setQuery, options, active, setActive, pick, onKeyDown };
}
