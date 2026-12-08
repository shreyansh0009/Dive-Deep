"use client";

import { useState } from "react";
import { MoviePicker } from "./MoviePicker";
import type { Card, Recommendations, Suggestion } from "../lib/types";

function Cards({ heading, note, movies }: { heading: string; note: string; movies: Card[] }) {
  return (
    <section>
      <h2>{heading}</h2>
      <p className="note">{note}</p>
      <ol className="cards">
        {movies.map((movie) => (
          <li key={movie.id}>
            <h3>
              {movie.title} <span>{movie.year}</span>
            </h3>
            <p className="note">{movie.genres.join(" · ")}</p>
            {movie.director && <p>Directed by {movie.director}</p>}
            {movie.cast.length > 0 && <p className="note">{movie.cast.join(", ")}</p>}
            {movie.why.length > 0 && <p className="why">Why: {movie.why.join(", ")}</p>}
            {movie.imdb && (
              <a href={`https://www.imdb.com/title/${movie.imdb}/`} target="_blank" rel="noreferrer">
                IMDb ↗
              </a>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

export default function Home() {
  const [picks, setPicks] = useState<Suggestion[]>([]);
  const [hiddenGems, setHiddenGems] = useState(false);
  const [results, setResults] = useState<Recommendations | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function changePicks(next: Suggestion[]) {
    setPicks(next);
    setResults(null);
    setError("");
  }

  async function find(gems: boolean) {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: picks.map((pick) => pick.id), hiddenGems: gems }),
      });
      if (!response.ok) throw new Error();
      setResults(await response.json());
    } catch {
      setError("Could not get suggestions. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main>
      <header>
        <h1>Dive Deep</h1>
        <p>Name a few movies you enjoyed. We find what to watch next.</p>
      </header>

      <MoviePicker picks={picks} onChange={changePicks} />

      <div className="actions">
        <button type="button" disabled={!picks.length || loading} onClick={() => find(hiddenGems)}>
          {loading ? "Searching…" : "Find my interest"}
        </button>
        <label>
          <input
            type="checkbox"
            checked={hiddenGems}
            onChange={(event) => {
              setHiddenGems(event.target.checked);
              if (results) find(event.target.checked);
            }}
          />
          Hidden gems (leave out the 500 most popular movies)
        </label>
      </div>
      {error && <p role="alert">{error}</p>}

      {results && (
        <div aria-live="polite">
          {results.unscored.length > 0 && (
            <p className="note notice">
              We have no content data for {results.unscored.join(", ")} (common for films after 2013). Viewer
              data still covers {results.unscored.length > 1 ? "them" : "it"}.
            </p>
          )}
          {results.closest.length > 0 && (
            <>
              <section>
                <h2>Your taste</h2>
                <ul className="taste">
                  {results.taste.map((tag) => (
                    <li key={tag}>{tag}</li>
                  ))}
                </ul>
              </section>
              <Cards
                heading="Closest matches"
                note="Movies that feel like your picks."
                movies={results.closest}
              />
            </>
          )}
          <Cards
            heading="You may also like"
            note="What people with similar favourites enjoyed."
            movies={results.alsoLike}
          />
        </div>
      )}

      <footer>
        Data: <a href="https://grouplens.org/datasets/movielens/">MovieLens 32M and Tag Genome 2021</a> by
        GroupLens and collaborators (Harper &amp; Konstan 2015; Kotkov et al. 2021; Vig et al. 2012). Tag
        Genome is licensed CC BY-NC 3.0. Non-commercial use only. Not endorsed by GroupLens or the University
        of Minnesota.
      </footer>
    </main>
  );
}
