import { useMediaQuery } from "@mui/material";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { type Region, type World } from "./map";
import {
  edgeFades,
  fitView,
  isClosest,
  isWhole,
  moveView,
  type Place,
  type View,
} from "./view";

const REGION_MS = 550;
const BUTTON_MS = 250;
const BUTTON_FACTOR = 1.6;
// How long the map has to rest before the faces are placed again
const REST_MS = 150;
// A mouse moving less than this while pressed still clicks
const DRAG_PX = 4;

// The visible part of the map, moved by the region tabs, the wheel, dragging,
// two fingers and the zoom buttons.
// It is written to the page without React, so moving doesn't render 249 shapes
// per frame: React only gets the view the map comes to rest on. Until then the
// overlay with the faces is moved along by a transform.
export function useMapView(
  world: World,
  // null after the map was moved by hand
  region: Region | null,
  onRegion: (region: Region | null) => void,
) {
  const stage = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [resting, setResting] = useState<View | null>(null);
  // On the way to a region, the faces would pile up or spread
  const [travelling, setTravelling] = useState(false);
  const still = useMediaQuery("(prefers-reduced-motion: reduce)");

  const live = useRef<View | null>(null);
  const placedFor = useRef<View | null>(null);
  const shownRegion = useRef<Region | null>(null);
  const shownSize = useRef(size);
  const frame = useRef(0);
  const rest = useRef<ReturnType<typeof setTimeout>>(undefined);
  const dragged = useRef(false);

  const whole = size.width > 0 ? fitView(world.views.World, size) : null;

  function write(view: View) {
    live.current = view;
    const element = svg.current!;
    element.setAttribute(
      "viewBox",
      `${view.x} ${view.y} ${view.width} ${view.height}`,
    );
    for (const [edge, fade] of Object.entries(
      edgeFades(view, world.views.World),
    )) {
      element.style.setProperty(`--fade-${edge}`, `${fade}%`);
    }
    const placed = placedFor.current;
    if (placed) {
      const scale = placed.width / view.width;
      const pixels = size.width / view.width;
      const { style } = overlay.current!;
      style.transform = `translate(${(placed.x - view.x) * pixels}px, ${(placed.y - view.y) * pixels}px) scale(${scale})`;
      style.setProperty("--unscale", String(1 / scale));
    }
  }

  function stop() {
    cancelAnimationFrame(frame.current);
    clearTimeout(rest.current);
  }

  function arrive(view: View) {
    write(view);
    setTravelling(false);
    setResting(view);
  }

  function animate(to: View, duration: number) {
    stop();
    const from = live.current!;
    const start = performance.now();
    const step = (now: number) => {
      const progress = still ? 1 : Math.min(1, (now - start) / duration);
      if (progress === 1) {
        arrive(to);
        return;
      }
      const eased = 1 - (1 - Math.max(0, progress)) ** 4;
      const between = (key: keyof View) =>
        from[key] + (to[key] - from[key]) * eased;
      write({
        x: between("x"),
        y: between("y"),
        width: between("width"),
        height: between("height"),
      });
      frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }

  // The tabs follow: none for a view of one's own, World when all is visible
  function leaveRegion(view: View) {
    const next = isWhole(view, whole!) ? "World" : null;
    shownRegion.current = next;
    onRegion(next);
  }

  function moveBy(factor: number, from: Place, to?: Place) {
    if (!live.current || !whole) return;
    stop();
    const view = moveView(
      live.current,
      whole,
      world.views.World,
      factor,
      from,
      to,
    );
    write(view);
    leaveRegion(view);
    rest.current = setTimeout(() => arrive(view), REST_MS);
  }

  function zoom(direction: 1 | -1) {
    if (!live.current || !whole) return;
    const view = moveView(
      live.current,
      whole,
      world.views.World,
      BUTTON_FACTOR ** direction,
      { x: 0.5, y: 0.5 },
    );
    leaveRegion(view);
    animate(view, BUTTON_MS);
  }

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect;
      setSize({ width, height });
    });
    observer.observe(stage.current!);
    return () => observer.disconnect();
  }, []);

  // To the region chosen in the tabs; a resized map keeps showing what it did
  useLayoutEffect(() => {
    if (!whole) return;
    // leaveRegion changed the region itself, the map is already on its way
    if (region === shownRegion.current && size === shownSize.current) return;
    const chosen = region !== shownRegion.current;
    shownRegion.current = region;
    shownSize.current = size;
    if (region && chosen && live.current) {
      setTravelling(true);
      animate(fitView(world.views[region], size), REGION_MS);
    } else {
      stop();
      const { x, y, width, height } = live.current ?? whole;
      const view = region
        ? fitView(world.views[region], size)
        : moveView(
            fitView([x, y, width, height], size),
            whole,
            world.views.World,
            1,
            { x: 0, y: 0 },
          );
      arrive(view);
      // A narrower map can end up showing the whole world
      if (!region) leaveRegion(view);
    }
    // Only a new region or size moves the map
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world, region, size]);

  // The faces were placed for this view, so the overlay is back in its place
  useLayoutEffect(() => {
    if (!resting) return;
    placedFor.current = resting;
    write(live.current!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resting]);

  useEffect(() => stop, []);

  // The listeners below are added once and call the latest render's function
  const latestMoveBy = useRef(moveBy);
  useLayoutEffect(() => {
    latestMoveBy.current = moveBy;
  });

  // Not React's props: those listeners are passive and can't keep the page
  // from scrolling or zooming
  useEffect(() => {
    const element = stage.current!;
    const placeOf = ({ clientX, clientY }: MouseEvent | Touch): Place => {
      const box = element.getBoundingClientRect();
      return {
        x: (clientX - box.left) / box.width,
        y: (clientY - box.top) / box.height,
      };
    };

    // A pinch on a touchpad comes as a wheel with ctrlKey. Without it the
    // wheel scrolls the page.
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const lines = event.deltaMode === WheelEvent.DOM_DELTA_LINE;
      const delta = event.deltaY * (lines ? 33 : 1);
      latestMoveBy.current(
        Math.exp(-Math.max(-40, Math.min(40, delta)) / 100),
        placeOf(event),
      );
    };

    let fingers: { middle: Place; distance: number } | null = null;
    const fingersOf = ({ touches }: TouchEvent) => {
      const [first, second] = [touches[0]!, touches[1]!];
      const [a, b] = [placeOf(first), placeOf(second)];
      return {
        middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        distance: Math.hypot(
          first.clientX - second.clientX,
          first.clientY - second.clientY,
        ),
      };
    };
    const onTouch = (event: TouchEvent) => {
      if (event.touches.length !== 2) {
        fingers = null;
        return;
      }
      if (event.cancelable) event.preventDefault();
      const now = fingersOf(event);
      if (event.type === "touchmove" && fingers) {
        latestMoveBy.current(
          now.distance / (fingers.distance || 1) || 1,
          fingers.middle,
          now.middle,
        );
      }
      fingers = now;
    };

    let last: { x: number; y: number; place: Place } | null = null;
    const onPointerDown = (event: PointerEvent) => {
      dragged.current = false;
      if (event.pointerType === "touch" || event.button !== 0) return;
      if ((event.target as Element).closest("[data-no-drag]")) return;
      last = { x: event.clientX, y: event.clientY, place: placeOf(event) };
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!last) return;
      if (!dragged.current) {
        const moved = Math.hypot(
          event.clientX - last.x,
          event.clientY - last.y,
        );
        if (moved < DRAG_PX) return;
        dragged.current = true;
        element.setPointerCapture(event.pointerId);
        element.dataset.dragging = "true";
      }
      const place = placeOf(event);
      latestMoveBy.current(1, last.place, place);
      last.place = place;
    };
    const onPointerEnd = () => {
      last = null;
      delete element.dataset.dragging;
    };
    // Browsers drag the pictures of the faces themselves otherwise
    const onDragStart = (event: DragEvent) => event.preventDefault();

    const listeners = new AbortController();
    const active = { passive: false, signal: listeners.signal };
    element.addEventListener("wheel", onWheel, active);
    element.addEventListener("touchstart", onTouch, active);
    element.addEventListener("touchmove", onTouch, active);
    element.addEventListener("touchend", onTouch, active);
    element.addEventListener("touchcancel", onTouch, active);
    element.addEventListener("pointerdown", onPointerDown, active);
    element.addEventListener("pointermove", onPointerMove, active);
    element.addEventListener("pointerup", onPointerEnd, active);
    element.addEventListener("pointercancel", onPointerEnd, active);
    element.addEventListener("dragstart", onDragStart, active);
    return () => listeners.abort();
  }, []);

  return {
    stage,
    svg,
    overlay,
    size,
    // Where the faces and outlines belong, null before the first layout
    view: resting,
    travelling,
    zoom,
    canZoomIn: !resting || !whole || !isClosest(resting, whole),
    canZoomOut: Boolean(resting && whole && !isWhole(resting, whole)),
    // The click after a drag is not meant for the country under it
    wasDragged: () => dragged.current,
  };
}
