import { describe, expect, it } from "vitest";
import { anyOverlap, layout, type Box } from "./graph-layout";

// A centre and 24 neighbours of realistic title widths, all linked to the centre,
// plus a few links between neighbours.
const center: Box = { id: 0, width: 260, height: 32 };
const boxes: Box[] = Array.from({ length: 24 }, (_, index) => ({
  id: index + 1,
  width: 70 + ((index * 37) % 120),
  height: 30,
}));
const edges: [number, number, number][] = [
  ...boxes.map((box, index): [number, number, number] => [0, box.id, 1 - index / 30]),
  [1, 2, 0.8],
  [3, 9, 0.5],
  [10, 20, 0.3],
];

describe("layout", () => {
  for (const width of [720, 360]) {
    it(`keeps every box apart, inside ${width}px, with the centre in the middle`, () => {
      const { placed, height } = layout(center, boxes, edges, width);
      expect(placed).toHaveLength(25);
      expect(anyOverlap(placed, 14, 10)).toBe(false);
      for (const box of placed) {
        expect(box.x - box.width / 2).toBeGreaterThanOrEqual(11.5);
        expect(box.x + box.width / 2).toBeLessThanOrEqual(width - 11.5);
        expect(box.y - box.height / 2).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height / 2).toBeLessThanOrEqual(height);
      }
      expect(placed[0]).toMatchObject({ id: 0, x: width / 2, y: height / 2 });
    });
  }

  it("grows taller when the width is narrow", () => {
    expect(layout(center, boxes, edges, 360).height).toBeGreaterThan(layout(center, boxes, edges, 720).height);
  });

  it("packs compact boxes on a phone into a block, not a single column", () => {
    const small: Box[] = boxes.map((box) => ({ ...box, width: Math.round(box.width * 0.7), height: 26 }));
    const { height } = layout({ ...center, width: 120 }, small, edges, 350, { gapX: 14, gapY: 9 });
    expect(height).toBeLessThan(800);
  });

  it("gives the same film the same layout every time", () => {
    expect(layout(center, boxes, edges, 720)).toEqual(layout(center, boxes, edges, 720));
  });
});
