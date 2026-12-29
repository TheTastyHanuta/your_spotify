import { describe, expect, test } from "vitest";

import {
  countryName,
  outlineOf,
  placeFaces,
  scaleTicks,
  shadeOf,
  shareLabel,
  type World,
} from "./map";
import worldJson from "./world.json";

const world: World = worldJson;

test("shares keep a decimal below 10%", () => {
  expect([43.4, 9.96, 9.94, 0.1, 0.09].map(shareLabel)).toStrictEqual([
    "43%",
    "10%",
    "9.9%",
    "0.1%",
    "<0.1%",
  ]);
});

describe("colour scale", () => {
  test("goes from 0.05% to the top country, in equal steps per factor", () => {
    expect(shadeOf(0.01, 50)).toBe(0);
    expect(shadeOf(0.05, 50)).toBe(0);
    expect(shadeOf(0.5, 50)).toBeCloseTo(1 / 3);
    expect(shadeOf(5, 50)).toBeCloseTo(2 / 3);
    expect(shadeOf(50, 50)).toBe(1);
  });

  test("the top country has the full colour, however small its share", () => {
    expect(shadeOf(0.3, 0.3)).toBeCloseTo(1);
    expect(shadeOf(0.01, 0.01)).toBe(0);
  });

  test("labels too close to the top share are left out", () => {
    const shares = (top: number) => scaleTicks(top).map(({ share }) => share);
    expect(shares(43)).toStrictEqual([0.1, 1, 10]);
    expect(shares(17)).toStrictEqual([0.1, 1]);
    expect(shares(0.5)).toStrictEqual([0.1]);
  });
});

test("outlines leave out tiny islands but always keep the biggest part", () => {
  const mainland = "M0,0L10,0L10,10Z";
  const island = "M20,20L21,20L21,21Z";
  expect(outlineOf(mainland + island, 5)).toBe(mainland);
  expect(outlineOf(island, 5)).toBe(island);
});

describe("placeFaces", () => {
  const view = { x: 0, y: 0, width: 100, height: 100 };
  const size = { width: 1000, height: 1000 };
  const shape = (id: string, x: number, y: number) => ({
    id,
    d: "",
    at: [x, y],
    small: true,
  });
  const place = (shapes: ReturnType<typeof shape>[], max = 10) =>
    placeFaces(
      shapes.map(({ id }) => ({ country: id, share: 1 })),
      shapes,
      view,
      size,
      max,
    );

  test("on their country when there is room", () => {
    expect(
      place([shape("A", 20, 20), shape("B", 80, 50)]).map(
        ({ country, x, y }) => [country, x, y],
      ),
    ).toStrictEqual([
      ["A", 200, 200],
      ["B", 800, 500],
    ]);
  });

  test("moved a little when another is too close, left out without room", () => {
    const [first, second, ...rest] = place([
      shape("A", 50, 50),
      shape("B", 52, 50),
      shape("C", 50, 50),
    ]);
    expect(second!.country).toBe("B");
    expect(
      Math.hypot(first!.x - second!.x, first!.y - second!.y),
    ).toBeGreaterThanOrEqual(first!.radius + second!.radius + 5);
    expect(rest).toStrictEqual([]);
  });

  test("none cut off at the edge, on unknown countries or past the limit", () => {
    expect(place([shape("A", 1, 50)])).toStrictEqual([]);
    expect(
      placeFaces([{ country: "XX", share: 1 }], [], view, size, 10),
    ).toStrictEqual([]);
    expect(place([shape("A", 20, 20), shape("B", 80, 50)], 1)).toHaveLength(1);
  });

  test("follow the part of the map that is shown", () => {
    const [face] = placeFaces(
      [{ country: "A", share: 1 }],
      [shape("A", 50, 50)],
      { x: 40, y: 45, width: 20, height: 20 },
      size,
      10,
    );
    expect([face!.x, face!.y]).toStrictEqual([500, 250]);
  });
});

test("every country is on the map once, with a name", () => {
  const ids = world.shapes.flatMap(({ id }) => id ?? []);
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids.filter((id) => countryName(id) === id)).toStrictEqual([]);
});
