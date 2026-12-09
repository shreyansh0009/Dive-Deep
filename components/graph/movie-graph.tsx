"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { layout } from "@/lib/graph-layout";
import { cn } from "@/lib/utils";
import type { Graph, NodeKind } from "@/lib/types";
import { scoreText, titleWithYear } from "./format";
import {
  DEPTH,
  DRIFT,
  FADE_MS,
  HOVER_SPEED,
  MOVE_MS,
  drift,
  floatFor,
  numberAt,
  pointAt,
  type Float,
  type Point,
  type Tween,
} from "./motion";

/** A film as the graph needs it. */
export type GraphFilm = { id: number; movieId: number; title: string; year: number | null };

type Item = GraphFilm & {
  kind: "center" | NodeKind;
  score: number;
  width: number;
  height: number;
  leaving: boolean;
};

type Motion = { pos: Tween<Point>; opacity: Tween<number>; float: Float };

type Props = {
  graph: Graph | null;
  /** MovieLens id of the film that should be at the centre. */
  target: number | null;
  /** Catalogue id of the highlighted film. */
  highlight: number | null;
  onHighlight: (id: number | null) => void;
  onOpen: (film: GraphFilm) => void;
  reducedMotion: boolean;
};

/** Box sizes: one set for wide screens, a compact one for phones. */
const SIZES = {
  wide: { font: 15, centerFont: 16, maxText: 180, maxCenterText: 300, padX: 10, height: 30, centerHeight: 34 },
  compact: { font: 13, centerFont: 14, maxText: 120, maxCenterText: 190, padX: 6, height: 26, centerHeight: 30 },
};
/** Below this graph width, boxes use the compact sizes. */
const COMPACT_BELOW = 560;
type Sizes = (typeof SIZES)["wide"];

/**
 * Gaps between boxes at rest: room for two boxes drifting towards each other (DRIFT
 * each) and both growing with depth (half of DEPTH x width on each side), plus 2px.
 * So boxes never touch while floating.
 */
function gaps(sizes: Sizes): { gapX: number; gapY: number } {
  const node = sizes.maxText + 2 * sizes.padX + 4;
  const center = sizes.maxCenterText + 2 * sizes.padX + 4;
  return {
    gapX: 2 * DRIFT + (DEPTH * (node + center)) / 2 + 2,
    gapY: 2 * DRIFT + DEPTH * sizes.centerHeight + 2,
  };
}

function measure(sizes: Sizes): (title: string, center: boolean) => { width: number; height: number } {
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-source-serif") || "serif";
  const context = document.createElement("canvas").getContext("2d");
  return (title, center) => {
    const font = center ? sizes.centerFont : sizes.font;
    let text = title.length * font * 0.55;
    if (context) {
      context.font = `${center ? 600 : 400} ${font}px ${family}`;
      text = context.measureText(title).width;
    }
    const width = Math.ceil(Math.min(text, center ? sizes.maxCenterText : sizes.maxText)) + 2 * sizes.padX + 4;
    return { width, height: center ? sizes.centerHeight : sizes.height };
  };
}

export function MovieGraph({ graph, target, highlight, onHighlight, onOpen, reducedMotion }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const boxes = useRef(new Map<number, HTMLDivElement>());
  const lines = useRef(new Map<string, SVGLineElement>());
  const motions = useRef(new Map<number, Motion>());
  const sizes = useRef(new Map<number, { width: number; height: number }>());
  const current = useRef(new Map<number, Point & { scale: number }>());
  const itemsRef = useRef<Item[]>([]);
  const shown = useRef<{ graph: Graph; width: number } | null>(null);
  const highlightRef = useRef<number | null>(null);
  const reducedRef = useRef(reducedMotion);
  const pointer = useRef("mouse");
  const heightRef = useRef(480);

  const [items, setItems] = useState<Item[]>([]);
  const [edges, setEdges] = useState<Graph["edges"]>([]);
  const [height, setHeight] = useState(480);
  const [width, setWidth] = useState(0);
  const [shownCenter, setShownCenter] = useState<number | null>(null);
  const [linesReady, setLinesReady] = useState(false);

  useEffect(() => {
    highlightRef.current = highlight;
    reducedRef.current = reducedMotion;
  }, [highlight, reducedMotion]);

  // Width of the drawing area.
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const next = Math.round(entry.contentRect.width);
      setWidth((previous) => (Math.abs(previous - next) > 1 ? next : previous));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // A film was chosen: while its graph loads, slide it to the centre and fade the rest.
  useEffect(() => {
    const now = performance.now();
    const showing = shown.current?.graph.center.movieId;
    if (target === null || target === showing) return;
    const centre = { x: (container.current?.clientWidth ?? 0) / 2, y: heightRef.current / 2 };
    const reduced = reducedRef.current;
    for (const item of itemsRef.current) {
      const motion = motions.current.get(item.id);
      if (!motion) continue;
      const from = current.current.get(item.id) ?? pointAt(motion.pos, now);
      const here = { x: from.x, y: from.y };
      if (item.movieId === target && !item.leaving) {
        motion.pos = { from: here, to: centre, start: now, duration: reduced ? 0 : MOVE_MS };
      } else {
        motion.pos = { from: here, to: here, start: now, duration: 0 };
        motion.opacity = { from: numberAt(motion.opacity, now), to: 0, start: now, duration: FADE_MS };
      }
    }
  }, [target]);

  // The graph for the target arrived (or the width changed): lay it out and move there.
  useEffect(() => {
    if (!graph || graph.center.movieId !== target || width <= 0) return;
    if (shown.current?.graph === graph && shown.current.width === width) return;
    let cancelled = false;
    const resized = shown.current?.graph === graph;

    (async () => {
      await document.fonts.ready;
      if (cancelled) return;
      const metrics = width < COMPACT_BELOW ? SIZES.compact : SIZES.wide;
      const size = measure(metrics);
      const center = { ...graph.center, ...size(graph.center.title, true) };
      const nodes = graph.nodes.map((node) => ({ ...node, ...size(node.title, false) }));
      const result = layout(center, nodes, graph.edges, width, {
        ...gaps(metrics),
        minHeight: width < COMPACT_BELOW ? 360 : 480,
      });
      const place = new Map(result.placed.map((box) => [box.id, { x: box.x, y: box.y }]));
      const centre = { x: width / 2, y: result.height / 2 };
      const now = performance.now();
      const reduced = reducedRef.current;
      const move = reduced ? 0 : resized ? 300 : MOVE_MS;

      const next: Item[] = [
        { ...center, kind: "center", score: 1, leaving: false },
        ...nodes.map((node) => ({ ...node, leaving: false })),
      ];
      const keep = new Set(next.map((item) => item.id));
      for (const item of next) {
        const to = place.get(item.id) ?? centre;
        const motion = motions.current.get(item.id);
        sizes.current.set(item.id, { width: item.width, height: item.height });
        if (motion) {
          const at = current.current.get(item.id) ?? pointAt(motion.pos, now);
          motion.pos = { from: { x: at.x, y: at.y }, to, start: now, duration: move };
          motion.opacity = { from: numberAt(motion.opacity, now), to: 1, start: now, duration: FADE_MS };
        } else {
          const from = { x: centre.x + (to.x - centre.x) * 0.55, y: centre.y + (to.y - centre.y) * 0.55 };
          motions.current.set(item.id, {
            pos: { from: reduced ? to : from, to, start: now, duration: move },
            opacity: { from: 0, to: 1, start: now + (reduced ? 0 : move * 0.35), duration: FADE_MS * 1.5 },
            float: floatFor(item.id),
          });
        }
      }
      const leaving = itemsRef.current
        .filter((item) => !keep.has(item.id))
        .map((item) => {
          const motion = motions.current.get(item.id);
          if (motion) motion.opacity = { from: numberAt(motion.opacity, now), to: 0, start: now, duration: FADE_MS };
          return { ...item, leaving: true };
        });

      shown.current = { graph, width };
      heightRef.current = result.height;
      itemsRef.current = [...next, ...leaving];
      setItems(itemsRef.current);
      setEdges(graph.edges);
      setHeight(result.height);
      setShownCenter(graph.center.movieId);
      setLinesReady(resized || reduced);

      if (!resized && !reduced) setTimeout(() => !cancelled && setLinesReady(true), move * 0.6);
      setTimeout(() => {
        if (cancelled) return;
        for (const item of leaving) {
          if (itemsRef.current.find((entry) => entry.id === item.id)?.leaving) motions.current.delete(item.id);
        }
        itemsRef.current = itemsRef.current.filter((item) => !item.leaving);
        setItems(itemsRef.current);
      }, FADE_MS + 50);
    })();

    return () => {
      cancelled = true;
    };
  }, [graph, target, width]);

  // One animation loop: tweens, floating and depth, lines and tooltip follow.
  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    let clock = 0;
    let speed = 1;
    const loop = (time: number) => {
      const seconds = Math.min(0.1, Math.max(0, (time - last) / 1000));
      last = time;
      const goal = reducedRef.current ? 0 : highlightRef.current !== null ? HOVER_SPEED : 1;
      speed += (goal - speed) * Math.min(1, seconds * 5);
      clock += seconds * speed;
      const now = performance.now();

      for (const [id, element] of boxes.current) {
        const motion = motions.current.get(id);
        const size = sizes.current.get(id);
        if (!motion || !size) continue;
        const base = pointAt(motion.pos, now);
        const offset = reducedRef.current ? { dx: 0, dy: 0, z: 0 } : drift(motion.float, clock);
        const scale = 1 + DEPTH * offset.z;
        const x = base.x + offset.dx;
        const y = base.y + offset.dy;
        current.current.set(id, { x, y, scale });
        element.style.transform = `translate3d(${(x - size.width / 2).toFixed(2)}px, ${(y - size.height / 2).toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
        element.style.opacity = numberAt(motion.opacity, now).toFixed(3);
      }
      for (const [key, line] of lines.current) {
        const [a, b] = key.split("-").map(Number);
        const from = current.current.get(a);
        const to = current.current.get(b);
        if (!from || !to) continue;
        line.setAttribute("x1", from.x.toFixed(2));
        line.setAttribute("y1", from.y.toFixed(2));
        line.setAttribute("x2", to.x.toFixed(2));
        line.setAttribute("y2", to.y.toFixed(2));
      }
      const focus = highlightRef.current;
      const spot = focus !== null ? current.current.get(focus) : undefined;
      const size = focus !== null ? sizes.current.get(focus) : undefined;
      if (tip.current && spot && size) {
        const below = spot.y > heightRef.current / 2 + 1;
        const edge = (size.height * spot.scale) / 2 + 10;
        const top = below ? spot.y + edge : spot.y - edge;
        tip.current.style.transform = `translate3d(${spot.x.toFixed(1)}px, ${top.toFixed(1)}px, 0) translate(-50%, ${below ? "0" : "-100%"})`;
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, []);

  const compact = width > 0 && width < COMPACT_BELOW;
  const centerId = items.find((item) => item.kind === "center" && !item.leaving)?.id ?? null;
  const loadingCenter = shownCenter !== target;
  const near = useMemo(() => {
    if (highlight === null) return null;
    const set = new Set([highlight]);
    if (centerId !== null) set.add(centerId);
    for (const [a, b] of edges) {
      if (a === highlight) set.add(b);
      if (b === highlight) set.add(a);
    }
    return set;
  }, [highlight, edges, centerId]);
  // Lines of the highlighted film are drawn last, so they sit on top.
  const ordered = useMemo(
    () =>
      highlight === null
        ? edges
        : [...edges].sort((p, q) => Number(p[0] === highlight || p[1] === highlight) - Number(q[0] === highlight || q[1] === highlight)),
    [edges, highlight],
  );
  const highlighted = items.find((item) => item.id === highlight && !item.leaving);

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    pointer.current = event.pointerType;
    if (event.target === event.currentTarget || (event.target as Element).tagName === "svg") onHighlight(null);
  }

  function choose(item: Item) {
    if (item.leaving) return;
    // On touch the first tap highlights and the second opens.
    if (pointer.current === "touch" && highlight !== item.id) {
      onHighlight(item.id);
      return;
    }
    if (item.kind === "center" || loadingCenter) return;
    onOpen(item);
  }

  return (
    <div
      ref={container}
      className="graph relative w-full touch-manipulation"
      data-active={highlight !== null ? "" : undefined}
      style={{ height, transition: reducedMotion ? undefined : "height 500ms ease" }}
      onPointerDown={onPointerDown}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          onHighlight(null);
          (document.activeElement as HTMLElement | null)?.blur();
        }
      }}
    >
      <svg
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          width: "100%",
          height: "100%",
          overflow: "visible",
          opacity: linesReady && !loadingCenter ? 1 : 0,
          transition: reducedMotion ? undefined : "opacity 300ms ease",
        }}
      >
        {ordered.map(([a, b, weight]) => {
          const key = `${a}-${b}`;
          const hot = highlight !== null && (a === highlight || b === highlight);
          return (
            <line
              key={key}
              ref={(element) => {
                if (element) lines.current.set(key, element);
                else lines.current.delete(key);
              }}
              className="graph-edge"
              data-hot={hot ? "" : undefined}
              stroke="var(--graph-line)"
              strokeWidth={0.5 + 2.8 * weight ** 1.5}
              strokeOpacity={0.35 + 0.65 * weight}
              strokeLinecap="round"
            />
          );
        })}
      </svg>

      {items.map((item) => {
        const isCenter = item.kind === "center" || (loadingCenter && item.movieId === target && !item.leaving);
        const label = isCenter
          ? `${titleWithYear(item.title, item.year)}, the film at the centre`
          : `${titleWithYear(item.title, item.year)}. ${scoreText(item.kind as NodeKind, item.score)}. Open its neighbours.`;
        return (
          <div
            key={item.id}
            ref={(element) => {
              if (element) boxes.current.set(item.id, element);
              else boxes.current.delete(item.id);
            }}
            className="absolute top-0 left-0 will-change-transform"
            style={{ width: item.width, height: item.height, opacity: 0, pointerEvents: item.leaving ? "none" : undefined }}
            aria-hidden={item.leaving || undefined}
          >
            <button
              type="button"
              tabIndex={item.leaving ? -1 : undefined}
              aria-label={label}
              aria-current={isCenter ? "true" : undefined}
              className={cn(
                "graph-node flex size-full items-center justify-center border font-serif whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                compact ? "px-1.5" : "px-2.5",
                isCenter
                  ? cn("cursor-default border-primary bg-primary font-semibold text-primary-foreground", compact ? "text-sm" : "text-base")
                  : cn(
                      "cursor-pointer border-border bg-background text-foreground data-hot:border-primary",
                      compact ? "text-[13px]" : "text-[15px]",
                    ),
              )}
              data-near={near === null || near.has(item.id) || isCenter ? "" : undefined}
              data-hot={highlight === item.id && !isCenter ? "" : undefined}
              onPointerEnter={(event) => event.pointerType === "mouse" && onHighlight(item.id)}
              onPointerLeave={(event) => event.pointerType === "mouse" && onHighlight(null)}
              onFocus={() => onHighlight(item.id)}
              onBlur={() => onHighlight(null)}
              onClick={() => choose(item)}
            >
              <span className="block truncate">{item.title}</span>
            </button>
          </div>
        );
      })}

      <div
        ref={tip}
        role="tooltip"
        className={cn(
          "pointer-events-none absolute top-0 left-0 z-10 w-max max-w-72 bg-tooltip px-3 py-2 text-[13px] leading-snug text-tooltip-foreground shadow-md",
          !highlighted && "hidden",
        )}
      >
        {highlighted && (
          <>
            <p className="font-serif text-[15px] font-semibold">{titleWithYear(highlighted.title, highlighted.year)}</p>
            <p className="text-white/75">
              {highlighted.kind === "center"
                ? "The film at the centre"
                : scoreText(highlighted.kind, highlighted.score)}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
