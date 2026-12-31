import { describe, expect, test } from "vitest";

import {
  edgeFades,
  fitView,
  isClosest,
  isWhole,
  moveView,
  type View,
} from "./view";
import data from "./world.json";

const whole = { x: 0, y: 0, width: 1000, height: 500 };
const world = [0, 0, 1000, 500];
const middle = { x: 0.5, y: 0.5 };
const rounded = (view: View) =>
  Object.values(view).map((value) => Math.round(value * 10) / 10);

test("a region is widened to the shape of the map, around its middle", () => {
  expect(
    fitView([100, 100, 100, 100], { width: 800, height: 400 }),
  ).toStrictEqual({ x: 50, y: 100, width: 200, height: 100 });
  expect(
    fitView([100, 100, 100, 100], { width: 400, height: 800 }),
  ).toStrictEqual({ x: 100, y: 50, width: 100, height: 200 });
});

describe("moveView", () => {
  test("zooms at the pointer: what is under it stays there", () => {
    const at = { x: 0.25, y: 0.5 };
    const view = moveView(whole, whole, world, 2, at);
    expect(view).toStrictEqual({ x: 125, y: 125, width: 500, height: 250 });
    expect(view.x + at.x * view.width).toBe(250);
  });

  test("a drag moves the map with the pointer", () => {
    const view = { x: 200, y: 100, width: 500, height: 250 };
    expect(
      rounded(moveView(view, whole, world, 1, middle, { x: 0.6, y: 0.4 })),
    ).toStrictEqual([150, 125, 500, 250]);
  });

  test("two fingers zoom and move at once", () => {
    const view = moveView(whole, whole, world, 2, middle, { x: 0.4, y: 0.5 });
    expect(rounded(view)).toStrictEqual([300, 125, 500, 250]);
  });

  test("stops at the whole world and at the closest zoom", () => {
    const close = moveView(whole, whole, world, 1000, middle);
    expect([isClosest(close, whole), isWhole(close, whole)]).toStrictEqual([
      true,
      false,
    ]);
    const back = moveView(close, whole, world, 0.0001, { x: 0.9, y: 0.1 });
    expect(back).toStrictEqual(whole);
    expect(isWhole(back, whole)).toBe(true);
  });

  test("the whole world is as high as before after zooming, at any width", () => {
    // 1218 left a rounding error once
    const all = fitView(data.views.World, { width: 1218, height: 580 });
    const close = moveView(all, all, data.views.World, 6, middle);
    const back = moveView(close, all, data.views.World, 0.01, middle);
    expect(back.height).toBe(all.height);
  });

  test("every coast can be dragged to the middle, but not further", () => {
    const view = { x: 0, y: 0, width: 500, height: 250 };
    const drag = (x: number, y: number) =>
      rounded(moveView(view, whole, world, 1, middle, { x, y }));
    expect(drag(9, 9)).toStrictEqual([-250, -125, 500, 250]);
    expect(drag(-9, -9)).toStrictEqual([750, 375, 500, 250]);
  });

  test("the sea beside the world on a wide map does not count as world", () => {
    const wide = { x: -500, y: 0, width: 2000, height: 500 };
    const view = { x: 0, y: 0, width: 400, height: 100 };
    expect(moveView(view, wide, world, 1, middle, { x: 9, y: 0.5 }).x).toBe(
      -200,
    );
  });

  test("the room past the edge shrinks to none on the way out", () => {
    const view = { x: -250, y: 50, width: 500, height: 250 };
    const out = [0.6, 0.55, 0.5].map(
      (factor) => moveView(view, whole, world, factor, middle).x,
    );
    expect(out.map(Math.round)).toStrictEqual([-167, -91, 0]);
  });

  test.each([
    [1160, 580],
    [2350, 580],
    [900, 570],
    [390, 250],
  ])("no region jumps when dragged, at %i x %i", (width, height) => {
    const size = { width, height };
    const all = fitView(data.views.World, size);
    for (const region of Object.values(data.views)) {
      const view = fitView(region, size);
      const moved = moveView(view, all, data.views.World, 1, middle);
      expect(moved.x).toBeCloseTo(view.x);
      expect(moved.y).toBeCloseTo(view.y);
    }
  });
});

describe("edgeFades", () => {
  test("the whole world has no fades, also with sea around it", () => {
    const none = { left: 0, right: 0, top: 0, bottom: 0 };
    expect(edgeFades(whole, world)).toStrictEqual(none);
    expect(
      edgeFades({ x: -100, y: -50, width: 1200, height: 600 }, world),
    ).toStrictEqual(none);
  });

  test("only edges that cut something off fade, by as much as they cut", () => {
    expect(
      edgeFades({ x: 5, y: 0, width: 500, height: 250 }, world),
    ).toStrictEqual({ left: 1, right: 5, top: 0, bottom: 5 });
    // Wider than the world, but not as high
    expect(
      edgeFades({ x: -100, y: 100, width: 1200, height: 300 }, world),
    ).toStrictEqual({ left: 0, right: 0, top: 5, bottom: 5 });
  });
});
