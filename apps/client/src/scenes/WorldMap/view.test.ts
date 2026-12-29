import { describe, expect, test } from "vitest";

import { fitView, isClosest, isWhole, moveView, type View } from "./view";

const whole = { x: 0, y: 0, width: 1000, height: 500 };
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
    const view = moveView(whole, whole, 2, at);
    expect(view).toStrictEqual({ x: 125, y: 125, width: 500, height: 250 });
    expect(view.x + at.x * view.width).toBe(250);
  });

  test("a drag moves the map with the pointer", () => {
    const view = { x: 200, y: 100, width: 500, height: 250 };
    expect(
      rounded(moveView(view, whole, 1, middle, { x: 0.6, y: 0.4 })),
    ).toStrictEqual([150, 125, 500, 250]);
  });

  test("two fingers zoom and move at once", () => {
    const view = moveView(whole, whole, 2, middle, { x: 0.4, y: 0.5 });
    expect(rounded(view)).toStrictEqual([300, 125, 500, 250]);
  });

  test("stops at the whole world and at the closest zoom", () => {
    const close = moveView(whole, whole, 1000, middle);
    expect([isClosest(close, whole), isWhole(close, whole)]).toStrictEqual([
      true,
      false,
    ]);
    const back = moveView(close, whole, 0.0001, { x: 0.9, y: 0.1 });
    expect(back).toStrictEqual(whole);
    expect(isWhole(back, whole)).toBe(true);
  });

  test("cannot be dragged past the edge of the world", () => {
    const view = { x: 0, y: 0, width: 500, height: 250 };
    expect(moveView(view, whole, 1, middle, { x: 0.9, y: 0.9 })).toStrictEqual(
      view,
    );
  });

  test("a region reaching past the edge does not jump, and ends at the whole world", () => {
    const view = { x: -100, y: 50, width: 800, height: 400 };
    expect(moveView(view, whole, 1, middle, { x: 0.51, y: 0.5 }).x).toBe(-100);
    expect(rounded(moveView(view, whole, 0.9, middle))[0]).toBeCloseTo(
      -55.6,
      0,
    );
    expect(moveView(view, whole, 0.5, middle)).toStrictEqual(whole);
  });
});
