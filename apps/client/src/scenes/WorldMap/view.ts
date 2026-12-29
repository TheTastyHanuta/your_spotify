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
// whole world, which the result stays in.
export function moveView(
  view: View,
  whole: View,
  factor: number,
  from: Place,
  to = from,
): View {
  const width = Math.min(
    whole.width,
    Math.max(whole.width / MAX_ZOOM, view.width / factor),
  );
  const height = (width * whole.height) / whole.width;
  // A region at the edge of the world starts out reaching past it. That stays
  // possible, but gets less while zooming out.
  const past =
    view.width < whole.width
      ? Math.min(1, (whole.width - width) / (whole.width - view.width))
      : 0;
  const inside = (axis: "x" | "y", side: "width" | "height", size: number) => {
    const start = whole[axis];
    const end = start + whole[side];
    const before = Math.max(0, start - view[axis]) * past;
    const after = Math.max(0, view[axis] + view[side] - end) * past;
    const wanted = view[axis] + from[axis] * view[side] - to[axis] * size;
    return Math.max(start - before, Math.min(end + after - size, wanted));
  };
  return {
    x: inside("x", "width", width),
    y: inside("y", "height", height),
    width,
    height,
  };
}

export const isWhole = (view: View, whole: View) =>
  view.width > whole.width * 0.999;
export const isClosest = (view: View, whole: View) =>
  view.width < (whole.width / MAX_ZOOM) * 1.001;
