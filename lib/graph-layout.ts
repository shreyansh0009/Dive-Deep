import { forceLink, forceManyBody, forceSimulation, forceX, forceY } from "d3-force";
import type { SimulationLinkDatum, SimulationNodeDatum } from "d3-force";

/** A title box to place; width and height in pixels. */
export type Box = { id: number; width: number; height: number };
export type Point = { x: number; y: number };
export type Placed = Box & Point;

export type Options = {
  /** Space kept between boxes. Must cover the floating motion of two boxes. */
  gapX?: number;
  gapY?: number;
  /** Space kept clear inside the container edges. */
  margin?: number;
  minHeight?: number;
  seed?: number;
};

type SimNode = Box & SimulationNodeDatum;

const TICKS = 300;
const SETTLE_PASSES = 400;

/** Small deterministic random source, so the same film always gets the same layout. */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** How far two boxes (centred at their x, y) overlap on each axis, gaps included. */
function overlap(a: Placed, b: Placed, gapX: number, gapY: number): [number, number] {
  return [
    (a.width + b.width) / 2 + gapX - Math.abs(b.x - a.x),
    (a.height + b.height) / 2 + gapY - Math.abs(b.y - a.y),
  ];
}

/** Force that pushes overlapping rectangles apart along the axis that needs less movement. */
function rectangleCollision(gapX: number, gapY: number) {
  let nodes: SimNode[] = [];
  function force(alpha: number) {
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i] as SimNode & Point;
        const b = nodes[j] as SimNode & Point;
        const [ox, oy] = overlap(a, b, gapX, gapY);
        if (ox <= 0 || oy <= 0) continue;
        const push = Math.max(alpha, 0.3);
        if (ox < oy) {
          const direction = b.x >= a.x ? 1 : -1;
          a.vx = (a.vx ?? 0) - (direction * ox * push) / 2;
          b.vx = (b.vx ?? 0) + (direction * ox * push) / 2;
        } else {
          const direction = b.y >= a.y ? 1 : -1;
          a.vy = (a.vy ?? 0) - (direction * oy * push) / 2;
          b.vy = (b.vy ?? 0) + (direction * oy * push) / 2;
        }
      }
    }
  }
  force.initialize = (initial: SimNode[]) => {
    nodes = initial;
  };
  return force;
}

/** True when any two boxes come closer than the gaps. Used by the tests and as a final check. */
export function anyOverlap(boxes: Placed[], gapX = 0, gapY = 0): boolean {
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const [ox, oy] = overlap(boxes[i], boxes[j], gapX, gapY);
      if (ox > 0.5 && oy > 0.5) return true;
    }
  }
  return false;
}

/**
 * Place the centre box in the middle and the others around it.
 *
 * Stronger links (weights 0..1) pull boxes closer. Boxes never overlap: a force keeps
 * them apart during the simulation, then direct passes clear any overlap left while
 * keeping boxes inside the width. The height grows when the width is too narrow.
 * Returned points are box centres, measured from the container's top-left corner.
 */
export function layout(
  center: Box,
  boxes: Box[],
  edges: [number, number, number][],
  width: number,
  options: Options = {},
): { placed: Placed[]; height: number } {
  const { gapX = 14, gapY = 10, margin = 12, minHeight = 480, seed = center.id + 1 } = options;
  const nodes: SimNode[] = [
    { ...center, fx: 0, fy: 0 },
    ...boxes.filter((box) => box.id !== center.id).map((box) => ({ ...box })),
  ];
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const links: (SimulationLinkDatum<SimNode> & { weight: number; toCenter: boolean })[] = edges
    .filter(([a, b]) => byId.has(a) && byId.has(b) && a !== b)
    .map(([a, b, weight]) => ({
      source: a,
      target: b,
      weight,
      toCenter: a === center.id || b === center.id,
    }));

  const wide = Math.max(1, Math.min(2, width / Math.max(minHeight, 1)));
  const simulation = forceSimulation(nodes)
    .randomSource(mulberry32(seed))
    .force(
      "link",
      forceLink<SimNode, (typeof links)[number]>(links)
        .id((node) => node.id)
        .distance((link) => (link.toCenter ? 120 + 170 * (1 - link.weight) : 70 + 120 * (1 - link.weight)))
        .strength((link) => (link.toCenter ? 0.35 : 0.12 * link.weight)),
    )
    .force("charge", forceManyBody<SimNode>().strength(-260).distanceMax(420))
    .force("x", forceX<SimNode>(0).strength(0.04 / wide))
    .force("y", forceY<SimNode>(0).strength(0.04 * wide))
    .force("collide", rectangleCollision(gapX, gapY))
    // Keep boxes inside the width while the forces work, so a narrow screen packs them
    // into a taller block instead of a single column.
    .force("bounds", () => {
      const half = width / 2 - margin;
      for (const node of nodes) {
        if (node.fx !== undefined && node.fx !== null) continue;
        const limit = Math.max(0, half - node.width / 2);
        if ((node.x ?? 0) > limit) node.x = limit;
        if ((node.x ?? 0) < -limit) node.x = -limit;
      }
    })
    .stop();
  simulation.tick(TICKS);

  const placed: Placed[] = nodes.map((node) => ({
    id: node.id,
    width: node.width,
    height: node.height,
    x: node.id === center.id ? 0 : (node.x ?? 0),
    y: node.id === center.id ? 0 : (node.y ?? 0),
  }));

  // Spread or shrink positions (not boxes) so the widest point just fits the width.
  const half = width / 2 - margin;
  const fits = placed
    .filter((box) => Math.abs(box.x) > 1)
    .map((box) => (half - box.width / 2) / Math.abs(box.x));
  const scale = Math.min(1.6, ...fits.filter((value) => value > 0));
  if (Number.isFinite(scale)) {
    for (const box of placed) {
      box.x *= scale;
      box.y *= scale;
    }
  }

  // Clear what is left: push apart, keep inside the width, never move the centre.
  for (let pass = 0; pass < SETTLE_PASSES; pass++) {
    let moved = false;
    for (const box of placed) {
      if (box.id === center.id) continue;
      const limit = Math.max(0, half - box.width / 2);
      const clamped = Math.max(-limit, Math.min(limit, box.x));
      if (clamped !== box.x) {
        box.x = clamped;
        moved = true;
      }
    }
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i];
        const b = placed[j];
        const [ox, oy] = overlap(a, b, gapX, gapY);
        if (ox <= 0 || oy <= 0) continue;
        moved = true;
        const aFixed = a.id === center.id;
        const bFixed = b.id === center.id;
        const shareA = aFixed ? 0 : bFixed ? 1 : 0.5;
        const shareB = 1 - shareA;
        // Prefer vertical moves when the boxes are pinned at the sides.
        const atSide = (box: Placed) => Math.abs(box.x) >= half - box.width / 2 - 0.5;
        const horizontal = ox < oy && !(atSide(a) && atSide(b));
        if (horizontal) {
          const direction = b.x >= a.x ? 1 : -1;
          a.x -= direction * (ox + 0.5) * shareA;
          b.x += direction * (ox + 0.5) * shareB;
        } else {
          const direction = b.y > a.y || (b.y === a.y && b.id > a.id) ? 1 : -1;
          a.y -= direction * (oy + 0.5) * shareA;
          b.y += direction * (oy + 0.5) * shareB;
        }
      }
    }
    if (!moved) break;
  }

  // The centre stays in the middle, so the height covers the furthest box either way.
  const reach = Math.max(...placed.map((box) => Math.abs(box.y) + box.height / 2));
  const height = Math.max(minHeight, Math.ceil(2 * (reach + margin)));
  for (const box of placed) {
    box.x += width / 2;
    box.y += height / 2;
  }
  return { placed, height };
}
