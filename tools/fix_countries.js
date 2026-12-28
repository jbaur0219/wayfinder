// Gives the countries in tools/src/borders.json their right names (COUNTRY_NAME in tools/src/city_fixes.js) and joins the outlines of
// Somaliland to Somalia and Northern Cyprus to Cyprus. Does nothing where that is done already.
// Run it after tools/build_borders.js and tools/redraw_regions.js, then run tools/build_data.js and tools/build_places.js.
// Usage: NODE_PATH=<dir with d3-geo, topojson-client> node tools/fix_countries.js
const fs = require("fs"), path = require("path"), { geoDistance, geoArea } = require("d3-geo"), { mergeArcs, feature } = require("topojson-client");
const { COUNTRY_NAME } = require("./src/city_fixes.js"), file = path.join(__dirname, "src", "borders.json");
const T = JSON.parse(fs.readFileSync(file, "utf8")), list = T.objects.countries.geometries, get = n => list.find(g => g.properties.n === n);
const drop = g => list.splice(list.indexOf(g), 1), km2 = g => Math.round(geoArea(feature(T, g)) * 6371 ** 2);
const done = [];

const land = get("Somaliland");
if (land) { const g = get("Somalia"); Object.assign(g, mergeArcs(T, [g, land])); drop(land); done.push("Somalia " + km2(g) + " km2"); }

// The UN buffer zone lies between the two halves of Cyprus and belongs to neither outline, so they share no line that could be
// melted away. Go once around the island instead: the north's coast, the southeast corner, then the south's coast.
const north = get("N. Cyprus");
if (north) {
  const g = get("Cyprus"), rings = x => feature(T, x).geometry, ring = r => r.slice(0, -1);
  const N = ring(rings(north).coordinates[0]), [S, E] = rings(g).coordinates.map(p => ring(p[0])).sort((a, b) => b.length - a.length);
  const near = (r, p) => r.reduce((m, q, i) => geoDistance(q, p) < geoDistance(r[m], p) ? i : m, 0);
  const walk = (r, from, to) => { const out = []; for (let i = near(r, from), end = near(r, to); ; i = (i + 1) % r.length) { out.push(r[i]); if (i === end) return out; } }; // all rings run clockwise
  const coast = [...walk(N, [32.795, 35.127], [34.012, 35.064]), ...walk(E, [34.021, 35.057], [33.8, 35.039]), ...walk(S, [33.703, 34.988], [32.806, 35.094])];
  const { scale, translate } = T.transform, grid = [...coast, coast[0]].map(p => p.map((v, k) => Math.round((v - translate[k]) / scale[k])));
  T.arcs.push(grid.map((p, i) => i ? [p[0] - grid[i - 1][0], p[1] - grid[i - 1][1]] : p));
  delete g.arcs; Object.assign(g, { type: "Polygon", arcs: [[T.arcs.length - 1]] }); drop(north); done.push("Cyprus " + km2(g) + " km2");
}

for (const g of list) { const n = COUNTRY_NAME[g.properties.n]; if (n) { done.push(g.properties.n + " > " + n); g.properties.n = n; } }
if (new Set(list.map(g => g.properties.n)).size !== list.length) throw new Error("two countries with one name");
if (done.length) fs.writeFileSync(file, JSON.stringify(T));
console.error(done.length ? done.join("\n") : "nothing to do");
