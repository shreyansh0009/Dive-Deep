/** Float, depth and tween maths for the graph, kept apart from React. */

export type Point = { x: number; y: number };

/** Largest drift from a box's resting place, in pixels. The layout gaps must cover twice this. */
export const DRIFT = 4;
/** Depth changes size by at most this fraction either way. */
export const DEPTH = 0.035;
/** Floating speed while something is highlighted, as a share of normal speed. */
export const HOVER_SPEED = 0.15;
export const MOVE_MS = 650;
export const FADE_MS = 320;

export type Float = { fx: [number, number]; fy: [number, number]; fz: number; px: [number, number]; py: [number, number]; pz: number };

function hash(id: number, salt: number): number {
  let h = Math.imul(id ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(salt, 0xc2b2ae35);
  h ^= h >>> 13;
  h = Math.imul(h, 0x27d4eb2f);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Each film floats with its own slow frequencies (0.04 to 0.1 Hz) and phases. */
export function floatFor(id: number): Float {
  const frequency = (salt: number) => 0.04 + 0.06 * hash(id, salt);
  const phase = (salt: number) => 2 * Math.PI * hash(id, salt + 100);
  return {
    fx: [frequency(1), frequency(2)],
    fy: [frequency(3), frequency(4)],
    fz: frequency(5),
    px: [phase(1), phase(2)],
    py: [phase(3), phase(4)],
    pz: phase(5),
  };
}

/** Offset in x and y, and depth from -1 to 1, at a floating clock time in seconds. */
export function drift(float: Float, seconds: number): { dx: number; dy: number; z: number } {
  const wave = (f: number, p: number) => Math.sin(2 * Math.PI * f * seconds + p);
  return {
    dx: DRIFT * (0.65 * wave(float.fx[0], float.px[0]) + 0.35 * wave(float.fx[1], float.px[1])),
    dy: DRIFT * (0.65 * wave(float.fy[0], float.py[0]) + 0.35 * wave(float.fy[1], float.py[1])),
    z: wave(float.fz, float.pz),
  };
}

export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** A value moving from one setting to another over a time span. */
export type Tween<T> = { from: T; to: T; start: number; duration: number };

export function progress(tween: Tween<unknown>, now: number): number {
  if (tween.duration <= 0) return 1;
  return ease(Math.min(1, Math.max(0, (now - tween.start) / tween.duration)));
}

export function pointAt(tween: Tween<Point>, now: number): Point {
  const t = progress(tween, now);
  return { x: tween.from.x + (tween.to.x - tween.from.x) * t, y: tween.from.y + (tween.to.y - tween.from.y) * t };
}

export function numberAt(tween: Tween<number>, now: number): number {
  const t = progress(tween, now);
  return tween.from + (tween.to - tween.from) * t;
}
