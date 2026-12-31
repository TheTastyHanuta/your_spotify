// The part of the world the map shows, in the units of world.json, and how it
// moves

export interface View {
  x: number;
  y: number;
  width: number;
  height: number;
}
interface Size {
  width: number;
  height: number;
}
// A place on the map's element, from 0 to 1 in both directions
export interface Place {
  x: number;
  y: number;
}

// Past this the simplified borders look angular
const MAX_ZOOM = 6;
// How far the middle of the view may move per unit zoomed in: 0.5 would stop
// at the edges of the whole view, below 1.03 the Americas would not fit
const ROAM = 1.5;
// In percent of the map's element
const MAX_FADE = 5;

// Widens a region to the shape of the map's element, so both show the same
export function fitView(region: number[], { width, height }: Size): View {
  const [x, y, regionWidth, regionHeight] = region as [
    number,
    number,
    number,
    number,
  ];
  const scale = Math.min(width / regionWidth, height / regionHeight);
  return {
    x: x + (regionWidth - width / scale) / 2,
    y: y + (regionHeight - height / scale) / 2,
    width: width / scale,
    height: height / scale,
  };
}

// Zooms by a factor and brings what is at `from` to `to`: the same place for a
// wheel, factor 1 for a drag, both for two fingers. whole is the view of the
// whole world, where zooming out ends. The middle of the view stays over the
// world, so every coast can be brought there.
export function moveView(
  view: View,
  whole: View,
  world: number[],
  factor: number,
  from: Place,
  to = from,
): View {
  const width = Math.min(
    whole.width,
    Math.max(whole.width / MAX_ZOOM, view.width / factor),
  );
  // In this order it is exactly whole.height at the whole world
  const height = (width / whole.width) * whole.height;
  const start = (axis: "x" | "y", side: "width" | "height", size: number) => {
    const middle = whole[axis] + whole[side] / 2;
    const reach = Math.min(
      world[side === "width" ? 2 : 3]! / 2,
      (whole[side] - size) * ROAM,
    );
    const wanted =
      view[axis] + from[axis] * view[side] + (0.5 - to[axis]) * size;
    return (
      Math.max(middle - reach, Math.min(middle + reach, wanted)) - size / 2
    );
  };
  return {
    x: start("x", "width", width),
    y: start("y", "height", height),
    width,
    height,
  };
}

// How deep each edge of the map fades out, in percent: as much as is cut off
// there, so an edge of the world in view stays clear
export function edgeFades(view: View, world: number[]) {
  const [x, y, width, height] = world as [number, number, number, number];
  const fade = (cut: number, size: number) =>
    Math.max(0, Math.min(MAX_FADE, (cut / size) * 100));
  return {
    left: fade(view.x - x, view.width),
    right: fade(x + width - view.x - view.width, view.width),
    top: fade(view.y - y, view.height),
    bottom: fade(y + height - view.y - view.height, view.height),
  };
}

export const isWhole = (view: View, whole: View) =>
  view.width > whole.width * 0.999;
export const isClosest = (view: View, whole: View) =>
  view.width < (whole.width / MAX_ZOOM) * 1.001;
