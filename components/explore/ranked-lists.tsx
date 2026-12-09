"use client";

import { useRef } from "react";
import { cn } from "@/lib/utils";
import type { GraphNode, NodeKind } from "@/lib/types";
import type { GraphFilm } from "@/components/graph/movie-graph";

type Props = {
  nodes: GraphNode[];
  highlight: number | null;
  onHighlight: (id: number | null) => void;
  onOpen: (film: GraphFilm) => void;
};

const LISTS: { kind: NodeKind; title: string; measure: string }[] = [
  { kind: "content", title: "Closest in content", measure: "Content match" },
  { kind: "viewers", title: "Viewers also liked", measure: "Viewer link" },
];

/** The graph's films as two numbered lists. Hover, focus and click act like the boxes. */
export function RankedLists({ nodes, highlight, onHighlight, onOpen }: Props) {
  const pointer = useRef("mouse");

  function choose(node: GraphNode) {
    if (pointer.current === "touch" && highlight !== node.id) {
      onHighlight(node.id);
      return;
    }
    onOpen(node);
  }

  return (
    <div className="grid gap-x-12 gap-y-10 sm:grid-cols-2">
      {LISTS.map(({ kind, title, measure }) => {
        const entries = nodes.filter((node) => node.kind === kind);
        if (!entries.length) return null;
        return (
          <section key={kind} aria-label={title}>
            <div className="flex items-baseline justify-between gap-4 border-b border-foreground pb-2">
              <h3 className="font-sans text-[0.95rem] font-medium">{title}</h3>
              <span className="text-xs text-muted-foreground">{measure}</span>
            </div>
            <ol>
              {entries.map((node) => (
                <li key={node.id} className="border-b border-border">
                  <button
                    type="button"
                    className={cn(
                      "group grid w-full grid-cols-[1.75rem_1fr_auto] items-baseline gap-3 py-2.5 text-left outline-none focus-visible:bg-muted",
                      highlight === node.id && "bg-muted",
                    )}
                    onPointerDown={(event) => {
                      pointer.current = event.pointerType;
                    }}
                    onPointerEnter={(event) => event.pointerType === "mouse" && onHighlight(node.id)}
                    onPointerLeave={(event) => event.pointerType === "mouse" && onHighlight(null)}
                    onFocus={() => onHighlight(node.id)}
                    onBlur={() => onHighlight(null)}
                    onClick={() => choose(node)}
                  >
                    <span className="text-sm text-muted-foreground tabular-nums">{node.rank}</span>
                    <span className="min-w-0">
                      <span
                        className={cn(
                          "font-serif text-[1.05rem] underline-offset-4 group-hover:underline",
                          highlight === node.id && "text-primary",
                        )}
                      >
                        {node.title}
                      </span>
                      {node.year && <span className="ml-2 text-sm text-muted-foreground">{node.year}</span>}
                    </span>
                    <span className="text-sm text-muted-foreground tabular-nums">
                      {kind === "content" ? node.score.toFixed(2) : node.score.toFixed(1)}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </section>
        );
      })}
    </div>
  );
}
