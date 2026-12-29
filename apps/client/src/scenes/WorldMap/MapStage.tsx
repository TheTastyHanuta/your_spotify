import { Add, Remove } from "@mui/icons-material";
import clsx from "clsx";
import { CSSProperties, useLayoutEffect, useRef, useState } from "react";

import IdealImage from "../../components/IdealImage";
import { plural } from "../../services/tools";
import {
  countryName,
  outlineOf,
  placeFaces,
  Region,
  shadeOf,
  Shape,
  shareLabel,
  World,
} from "./map";
import { useMapView } from "./useMapView";
import type { Country } from "./WorldMap";

import s from "./index.module.css";

// More faces would cover the small countries of the whole world
const NB_FACES_WORLD = 14;
// Zoomed in, the room on the map is the limit; this one is only a safeguard
const NB_FACES = 60;

interface MapStageProps {
  world: World;
  // null when the map was moved by hand
  region: Region | null;
  onRegion: (region: Region | null) => void;
  // Most played first
  countries: Country[];
  selected: string | undefined;
  hovered: string | null;
  onHover: (country: string | null) => void;
  onSelect: (country: string) => void;
}

// The map itself, filling its parent, which can be zoomed and dragged. The
// shapes are for the mouse and touch
// only: the faces and the list next to it have the same data for the keyboard
// and screen readers.
export default function MapStage({
  world,
  region,
  onRegion,
  countries,
  selected,
  hovered,
  onHover,
  onSelect,
}: MapStageProps) {
  const tip = useRef<HTMLDivElement>(null);
  const pointer = useRef({ x: 0, y: 0 });
  // Not on touch, and not for a country hovered in the list
  const [tipShown, setTipShown] = useState(false);
  const {
    stage,
    svg,
    overlay,
    size,
    view,
    travelling,
    zoom,
    canZoomIn,
    canZoomOut,
    wasDragged,
  } = useMapView(world, region, onRegion);

  const byCode = new Map(
    countries.map((country) => [country.country, country]),
  );
  const topShare = countries[0]?.share ?? 0;
  const colour = (country: Country | undefined) =>
    country &&
    ({
      "--shade": `${10 + 90 * shadeOf(country.share, topShare)}%`,
    } as CSSProperties);
  const outline = (code: string | null | undefined, className: string) => {
    const shape = world.shapes.find(({ id }) => id && id === code);
    return (
      shape &&
      byCode.has(shape.id!) && (
        <Outline
          shape={shape}
          minSize={(view?.height ?? 0) * 0.02}
          colour={colour(byCode.get(shape.id!))}
          className={className}
          hot={hovered === shape.id}
        />
      )
    );
  };

  const faces =
    !view || travelling
      ? []
      : placeFaces(
          countries,
          world.shapes,
          view,
          size,
          canZoomOut ? NB_FACES : NB_FACES_WORLD,
        );
  const tipCountry = tipShown && hovered ? byCode.get(hovered) : undefined;
  // Beside the pointer, inside the window
  const placeTip = () => {
    const { x, y } = pointer.current;
    const { style, offsetWidth, offsetHeight } = tip.current!;
    const left =
      x + 16 + offsetWidth + 8 > window.innerWidth
        ? x - offsetWidth - 16
        : x + 16;
    style.left = `${Math.max(8, left)}px`;
    style.top = `${Math.max(8, Math.min(y + 18, window.innerHeight - offsetHeight - 8))}px`;
  };
  // Its height depends on the country
  useLayoutEffect(placeTip, [tipCountry]);
  const countryAt = (target: EventTarget) =>
    (target as Element).closest<HTMLElement | SVGElement>("[data-country]")
      ?.dataset.country;

  return (
    <div
      ref={stage}
      className={clsx(s.map, canZoomOut && s.movable)}
      onPointerOver={(event) => {
        pointer.current = { x: event.clientX, y: event.clientY };
        onHover(countryAt(event.target) ?? null);
        setTipShown(event.pointerType !== "touch");
      }}
      onPointerMove={(event) => {
        pointer.current = { x: event.clientX, y: event.clientY };
        placeTip();
      }}
      onPointerLeave={() => {
        onHover(null);
        setTipShown(false);
      }}
      onClick={(event) => {
        const country = countryAt(event.target);
        // detail is 0 for a click by keyboard, which never follows a drag
        const afterDrag = event.detail > 0 && wasDragged();
        if (country && !afterDrag) onSelect(country);
      }}>
      <svg
        ref={svg}
        className={s.svg}
        role="img"
        aria-label="World map coloured by each country's share of your plays. The list of countries has the same numbers.">
        {world.shapes.map((shape, index) => {
          const country = shape.id ? byCode.get(shape.id) : undefined;
          return (
            <path
              key={shape.id ?? index}
              d={shape.d}
              className={clsx(
                s.land,
                country && s.played,
                country && hovered === shape.id && s.hot,
              )}
              style={colour(country)}
              data-country={country?.country}
            />
          );
        })}
        {world.shapes.map((shape) => {
          const country = shape.small && shape.id && byCode.get(shape.id);
          return (
            country && (
              <path
                key={country.country}
                d={dot(shape)}
                className={clsx(s.dot, hovered === country.country && s.hot)}
                style={colour(country)}
                data-country={country.country}
              />
            )
          );
        })}
        {/* Drawn after every country, so no neighbour covers half of the line */}
        {outline(selected, s.selectedLine!)}
        {hovered !== selected && outline(hovered, s.hoveredLine!)}
      </svg>
      <div ref={overlay} className={s.overlay}>
        {faces.map((face) => {
          const { share, top } = byCode.get(face.country)!;
          const { artist } = top[0]!;
          return (
            <button
              key={face.country}
              type="button"
              className={clsx(
                "no-button",
                s.face,
                hovered === face.country && s.hot,
              )}
              style={{
                left: face.x - face.radius,
                top: face.y - face.radius,
                width: face.radius * 2,
                height: face.radius * 2,
              }}
              data-country={face.country}
              aria-pressed={selected === face.country}
              aria-label={`${countryName(face.country)}, ${shareLabel(share)} of your plays, most played: ${artist.name}`}>
              <IdealImage images={artist.images} size={face.radius * 2} />
            </button>
          );
        })}
      </div>
      <div className={s.zoom} role="group" aria-label="Zoom" data-no-drag>
        <button
          type="button"
          className={clsx("no-button", s.zoomButton)}
          aria-label="Zoom in"
          aria-disabled={!canZoomIn}
          title="Zoom in (or Ctrl + mouse wheel)"
          onClick={() => zoom(1)}>
          <Add fontSize="small" />
        </button>
        <button
          type="button"
          className={clsx("no-button", s.zoomButton)}
          aria-label="Zoom out"
          aria-disabled={!canZoomOut}
          title="Zoom out (or Ctrl + mouse wheel)"
          onClick={() => zoom(-1)}>
          <Remove fontSize="small" />
        </button>
      </div>
      <div ref={tip} className={clsx(s.tip, tipCountry && s.shown)} aria-hidden>
        {tipCountry && <Tip country={tipCountry} />}
      </div>
    </div>
  );
}

// A point: its size comes from the line width, which zooming doesn't change
const dot = ({ at: [x, y] }: Shape) => `M${x},${y}h0.01`;

function Outline({
  shape,
  minSize,
  colour,
  className,
  hot,
}: {
  shape: Shape;
  minSize: number;
  colour: CSSProperties | undefined;
  className: string;
  hot: boolean;
}) {
  return shape.small ? (
    <g className={className}>
      <path d={dot(shape)} className={s.ring} />
      <path
        d={dot(shape)}
        className={clsx(s.dot, hot && s.hot)}
        style={colour}
      />
    </g>
  ) : (
    <path d={outlineOf(shape.d, minSize)} className={clsx(s.line, className)} />
  );
}

function Tip({ country }: { country: Country }) {
  return (
    <>
      <div className={s.tipTitle}>
        <span>{countryName(country.country)}</span>
        <span className="num">{shareLabel(country.share)}</span>
      </div>
      <div className={s.tipMeta}>
        {plural(country.artists, "artist")} ·{" "}
        <span className="num">{country.plays.toLocaleString()}</span>{" "}
        {country.plays === 1 ? "play" : "plays"}
      </div>
      {country.top.slice(0, 3).map(({ artist }) => (
        <div key={artist.id} className={s.tipArtist}>
          <IdealImage images={artist.images} size={24} className={s.avatar} />
          <span className={s.ellipsis}>{artist.name}</span>
        </div>
      ))}
    </>
  );
}
