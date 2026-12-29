// The World map's maths: names, shares, colours and where the faces go

import { type View } from "./view";

const names = new Intl.DisplayNames("en", { type: "region" });
export const countryName = (code: string) => names.of(code) ?? code;

export type Region =
  | "World"
  | "Europe"
  | "Americas"
  | "Asia"
  | "Africa"
  | "Oceania";
export interface Shape {
  id: string | null;
  // Empty for places the atlas counts to another country
  d: string;
  // Where the country's face goes
  at: number[];
  // Too small to see, shown as a dot
  small: boolean;
}
// world.json, written by scripts/generateWorldMap.mjs
export interface World {
  shapes: Shape[];
  // x, y, width and height
  views: Record<Region, number[]>;
}

// Shares are percentages, small countries keep a decimal
export function shareLabel(share: number) {
  if (share < 0.1) return "<0.1%";
  return `${share < 9.95 ? share.toFixed(1) : Math.round(share)}%`;
}

// From 0 at 0.05% to 1 at the top country's share, on a log scale: in even
// steps every country but the first would look the same
const LOWEST = 0.05;
export const shadeOf = (share: number, topShare: number) =>
  Math.min(
    1,
    Math.max(
      0,
      Math.log(share / LOWEST) /
        Math.log(Math.max(topShare, 2 * LOWEST) / LOWEST),
    ),
  );

// The scale's labels, leaving room for the top share at its end
export const scaleTicks = (topShare: number) =>
  [0.1, 1, 10]
    .map((share) => ({ share, at: shadeOf(share, topShare) }))
    .filter(({ at }) => at < 0.8);

// The parts of a shape worth an outline: around tiny islands it would only
// make a blob. The biggest part always counts.
export function outlineOf(d: string, minSize: number) {
  const parts = (d.match(/M[^M]*/g) ?? []).map((part) => {
    const numbers = part.match(/-?[\d.]+/g)?.map(Number) ?? [];
    const spread = (values: number[]) =>
      Math.max(...values) - Math.min(...values);
    return {
      part,
      size: Math.max(
        spread(numbers.filter((_, i) => i % 2 === 0)),
        spread(numbers.filter((_, i) => i % 2 === 1)),
      ),
    };
  });
  const biggest = Math.max(...parts.map(({ size }) => size));
  return parts
    .filter(({ size }) => size >= Math.min(minSize, biggest))
    .map(({ part }) => part)
    .join("");
}

export interface Face {
  country: string;
  x: number;
  y: number;
  radius: number;
}

// The faces in pixels of a map of this size, for countries sorted by share.
// The biggest come first, on their own country or a little beside it; one
// without room is left out and shows up when zoomed in.
export function placeFaces(
  countries: { country: string; share: number }[],
  shapes: Shape[],
  view: View,
  { width, height }: { width: number; height: number },
  max: number,
) {
  const scale = width / view.width;
  const points = new Map(shapes.map((shape) => [shape.id, shape.at]));
  const faceScale = Math.max(0.62, Math.min(1, width / 1150));
  const faces: Face[] = [];
  for (const { country, share } of countries) {
    const at = points.get(country);
    if (faces.length === max) break;
    if (!at) continue;
    const centre = {
      x: (at[0]! - view.x) * scale,
      y: (at[1]! - view.y) * scale,
    };
    const radius = (10 + Math.sqrt(share) * 3.6) * faceScale;
    if (
      centre.x < radius + 20 ||
      centre.x > width - radius - 20 ||
      centre.y < radius + 14 ||
      centre.y > height - radius - 14
    ) {
      continue;
    }
    const spot = spotsAround(centre, radius * 0.8).find(({ x, y }) =>
      faces.every(
        (face) =>
          Math.hypot(face.x - x, face.y - y) >= face.radius + radius + 5,
      ),
    );
    if (spot) {
      faces.push({ country, ...spot, radius });
    }
  }
  return faces;
}

// The point itself, then rings of 12 points around it, 3 pixels apart
function spotsAround({ x, y }: { x: number; y: number }, distance: number) {
  const spots = [{ x, y }];
  for (let ring = 3; ring <= distance; ring += 3) {
    for (let i = 0; i < 12; i += 1) {
      const angle = (i * Math.PI) / 6;
      spots.push({
        x: x + Math.cos(angle) * ring,
        y: y + Math.sin(angle) * ring,
      });
    }
  }
  return spots;
}
