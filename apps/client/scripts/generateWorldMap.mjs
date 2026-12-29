// Writes the World map's shapes (src/scenes/WorldMap/world.json).
//
// Only needed to change the map, so its packages are not dependencies of the
// app. Copy this file into an empty folder and run there:
//   npm install world-atlas@2.0.2 d3-geo@3.1.2 topojson-client@3.1.0 \
//     topojson-simplify@3.0.3 i18n-iso-countries@7.14.0
//   node generateWorldMap.mjs path/to/world.json
//
// The borders are Natural Earth's (public domain), packaged by world-atlas (ISC).

import fs from "node:fs";
import { createRequire } from "node:module";

import { geoCentroid, geoContains, geoPath, geoProjection } from "d3-geo";
import { feature, mergeArcs } from "topojson-client";
import { presimplify, simplify } from "topojson-simplify";

const require = createRequire(import.meta.url);
const iso = require("i18n-iso-countries");
const world = simplify(
  presimplify(structuredClone(require("world-atlas/countries-50m.json"))),
  0.06,
);

// The atlas draws Crimea as part of Russia; here it belongs to Ukraine. Merged
// by arcs, so no line is left between Crimea and the mainland.
const countries = world.objects.countries.geometries;
const russia = countries.find((country) => country.id === "643");
const ukraine = countries.find((country) => country.id === "804");
const crimea = russia.arcs.filter((arcs) =>
  geoContains(feature(world, { type: "Polygon", arcs }), [34.1, 45.2]),
);
if (crimea.length !== 1) {
  throw new Error(`Expected Crimea once in Russia, found ${crimea.length}`);
}
russia.arcs = russia.arcs.filter((arcs) => !crimea.includes(arcs));
Object.assign(
  ukraine,
  mergeArcs(world, [{ ...ukraine }, { type: "Polygon", arcs: crimea[0] }]),
);

// Without Antarctica
const shapes = feature(world, world.objects.countries).features.filter(
  (shape) => shape.id !== "010" && shape.geometry,
);
const collection = { type: "FeatureCollection", features: shapes };

// Miller, turned by 11 degrees so the edge runs through the Bering Strait and
// Russia stays whole
const projection = geoProjection((lambda, phi) => [
  lambda,
  1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * phi)),
])
  .rotate([-11, 0])
  .fitWidth(1000, collection);
const path = geoPath(projection).digits(1);
const round = (values) => values.map((value) => +value.toFixed(1));

// The atlas gives these no ISO number
const NAMED = { Kosovo: "XK", "N. Cyprus": "CY", Somaliland: "SO" };
// Where the face goes when the middle of the shape is off (overseas areas,
// Alaska, Siberia)
const FACE_AT = {
  US: [-98, 39],
  FR: [2.5, 46.6],
  NO: [9, 61.5],
  CA: [-106, 57],
  RU: [55, 58],
  NZ: [172, -42],
  NL: [5.5, 52.2],
  CL: [-71, -33],
  ES: [-4, 40],
  PT: [-8, 39.5],
};
// Have their own country code, but the atlas counts them to another country or
// leaves them out: only a dot
const DOTS = {
  BQ: [-68.3, 12.2],
  CC: [96.8, -12.2],
  CX: [105.6, -10.5],
  GF: [-53, 4],
  GI: [-5.35, 36.14],
  GP: [-61.5, 16.2],
  MQ: [-61, 14.65],
  RE: [55.5, -21.1],
  SJ: [16, 78.5],
  TK: [-171.8, -9.2],
  TV: [179.2, -8.5],
  YT: [45.2, -12.8],
};

// Biggest first, so a country made of several shapes gets its face on the
// biggest one
const map = new Map();
for (const shape of shapes.sort((a, b) => path.area(b) - path.area(a))) {
  const id =
    iso.numericToAlpha2(shape.id) ?? NAMED[shape.properties.name] ?? null;
  const d = path(shape);
  if (!d) {
    continue;
  }
  const known = id && map.get(id);
  if (known) {
    known.d += d;
    continue;
  }
  map.set(id ?? shape, {
    id,
    d,
    at: round(projection(FACE_AT[id] ?? geoCentroid(shape))),
    // Too small to see, shown as a dot
    small: path.area(shape) < 9,
  });
}
for (const [id, at] of Object.entries(DOTS)) {
  if (map.has(id)) {
    throw new Error(`${id} has a shape`);
  }
  map.set(id, { id, d: "", at: round(projection(at)), small: true });
}

const box = (west, east, south, north) => {
  const points = [];
  for (let i = 0; i <= 20; i++) {
    for (let k = 0; k <= 20; k++) {
      points.push(
        projection([
          west + ((east - west) * i) / 20,
          south + ((north - south) * k) / 20,
        ]),
      );
    }
  }
  const xs = points.map((point) => point[0]);
  const ys = points.map((point) => point[1]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return round([x, y, Math.max(...xs) - x, Math.max(...ys) - y]);
};
const [[, top], [, bottom]] = path.bounds(collection);
const views = {
  World: round([0, top, 1000, bottom - top]),
  Europe: box(-23, 42, 35, 69),
  Americas: box(-140, -36, -54, 62),
  Asia: box(30, 145, -9, 54),
  Africa: box(-18, 50, -34, 36),
  Oceania: box(112, 178, -46, -8),
};

fs.writeFileSync(
  process.argv[2],
  `${JSON.stringify({ shapes: [...map.values()], views })}\n`,
);
