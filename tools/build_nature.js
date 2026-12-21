// Builds data/nature.json: rivers, lakes, seas, straits, deserts, ranges, peaks and islands for the Nature quiz.
// Names, lesson sets and hooks come from tools/src/nature.js; shapes come from Natural Earth 10m (public domain),
// https://github.com/nvkelso/natural-earth-vector (geojson folder).
// Usage: NODE_PATH=<dir with d3-geo, topojson-client, topojson-server, topojson-simplify> node tools/build_nature.js <dir with ne_10m_*.geojson>
const fs = require("fs"), path = require("path");
const topoS = require("topojson-server"), topoX = require("topojson-simplify"), topoC = require("topojson-client");
const dir = process.argv[2], SETS = require("./src/nature.js");
const get = (p, k) => p[k] ?? p[k.toUpperCase()];
const load = f => JSON.parse(fs.readFileSync(path.join(dir, "ne_10m_" + f + ".geojson"), "utf8")).features;
const FILES = {
  river: load("rivers_lake_centerlines"), lake: load("lakes"),
  sea: load("geography_marine_polys"), land: load("geography_regions_polys"),
  ground: load("land").concat(load("minor_islands")),
  point: load("geography_regions_points").concat(load("geography_regions_elevation_points"))
};
const FROM = {
  River: ["river"], Canal: ["river", "sea"], Lake: ["lake"], Sea: ["sea"], Gulf: ["sea"], Bay: ["sea"], Strait: ["sea"], Channel: ["sea"],
  Mountain: ["point"], Volcano: ["point"], Cape: ["point"], Waterfall: ["point"]
};
const nameOf = p => get(p, "name_en") || get(p, "name") || "";
const clean = s => s.normalize("NFC").replace(/\s+/g, " ").trim();
const walk = (c, fn) => typeof c[0] === "number" ? fn(c) : c.forEach(x => walk(x, fn));
const within = (g, b) => { let ok = true; walk(g.coordinates, ([x, y]) => { if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) ok = false; }); return ok; };
const parts = g => /^Multi/.test(g.type) ? g.coordinates : [g.coordinates];
function cut(line, b) { // the runs of a line that lie inside a box
  const out = [[]]; for (const p of line) if (p[0] >= b[0] && p[0] <= b[2] && p[1] >= b[1] && p[1] <= b[3]) out[out.length - 1].push(p); else if (out[out.length - 1].length) out.push([]);
  return out.filter(l => l.length > 1);
}
const inRing = (r, [x, y]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
function islandAt(pt) { // smallest piece of land under a point, or the closest shore within about 15 km
  let best = null, bd = 0.15;
  for (const f of FILES.ground) for (const p of parts(f.geometry)) {
    if (inRing(p[0], pt)) return p;
    for (const v of p[0]) { const d = Math.hypot((v[0] - pt[0]) * Math.cos(pt[1] * Math.PI / 180), v[1] - pt[1]); if (d < bd) { bd = d; best = p; } }
  }
  return best;
}
// d3 reads a ring's inside from its direction on the sphere: outer rings clockwise, holes counter-clockwise.
const area2 = r => { let a = 0; for (let i = 0; i < r.length - 1; i++) a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return a; };
const wind = poly => poly.map((r, i) => (area2(r) > 0) === (i === 0) ? r.slice().reverse() : r);
const objects = {}, meta = [], missing = [];
let ki = 0;
for (const [si, set] of SETS.entries()) for (const [n, t, tier, src, hook] of set.items) {
  const key = "n" + ki++;
  let geometry;
  if (Array.isArray(src) && Array.isArray(src[0])) geometry = { type: "MultiPolygon", coordinates: [[src]] };
  else if (Array.isArray(src)) geometry = { type: "Point", coordinates: src };
  else {
    const [names, box] = src.split("@"), all = names.split("|"), want = new Set(all.filter(x => x[0] !== "~").map(clean)), banks = new Set(all.filter(x => x[0] === "~").map(x => clean(x.slice(1))));
    const boxes = box && box.split(";").map(b => b.split(",").map(Number));
    let hits = [];
    for (const f of FROM[t] || ["land", "point"]) { hits = FILES[f].filter(x => x.geometry && want.has(clean(nameOf(x.properties)))); if (hits.length) break; }
    if (!hits.length) { missing.push(n); continue; }
    const got = new Set(hits.map(x => clean(nameOf(x.properties)))); for (const w of want) if (!got.has(w)) console.error("  note:", n, "has no", w);
    if (/Point/.test(hits[0].geometry.type)) geometry = { type: "Point", coordinates: hits[0].geometry.coordinates.slice(0, 2) };
    else if (/Line/.test(hits[0].geometry.type)) {
      let lines = hits.flatMap(x => !boxes || boxes.some(b => within(x.geometry, b)) ? parts(x.geometry) : parts(x.geometry).flatMap(l => cut(l, boxes[0])));
      for (const x of FILES.sea) if (banks.has(clean(nameOf(x.properties)))) lines = lines.concat(parts(x.geometry).map(p => p[0]));
      geometry = { type: "MultiLineString", coordinates: lines };
    } else geometry = { type: "MultiPolygon", coordinates: hits.filter(x => !boxes || boxes.some(b => within(x.geometry, b))).flatMap(x => parts(x.geometry)) };
  }
  if (geometry.type === "Point" && /^Island/.test(t)) { const p = islandAt(geometry.coordinates); if (p) geometry = { type: "MultiPolygon", coordinates: [p] }; else console.error("  note: no land for", n); }
  if (geometry.type === "Point") geometry.coordinates = geometry.coordinates.map(v => +v.toFixed(3));
  objects[key] = { type: "Feature", geometry, properties: {} };
  meta.push({ key, n, t, tier, s: si, h: hook });
}
if (missing.length) { console.error("Missing shapes:", missing.join(", ")); process.exit(1); }
// Simplify per place, so small islands keep their shape while oceans and the Sahara lose detail nobody can see.
const items = meta.map(m => {
  const g = objects[m.key].geometry; let geo = g;
  if (g.type !== "Point") {
    if (g.type === "MultiPolygon" && g.coordinates.length > 1) { // drop specks: islets and slivers under 0.2% of the biggest part
      const a = g.coordinates.map(p => Math.abs(area2(p[0]))), top = Math.max(...a), rank = [...a].sort((x, y) => y - x)[Math.min(39, a.length - 1)];
      g.coordinates = g.coordinates.filter((_, i) => a[i] >= top * 0.002 && a[i] >= rank);
    }
    const T = topoX.presimplify(topoS.topology({ o: g })), pts = T.arcs.reduce((a, r) => a + r.length, 0);
    let span = [999, 999, -999, -999]; walk(g.coordinates, ([x, y]) => { span = [Math.min(span[0], x), Math.min(span[1], y), Math.max(span[2], x), Math.max(span[3], y)]; });
    const dp = Math.max(span[2] - span[0], span[3] - span[1]) < 2 ? 3 : 2; // small places need finer coordinates
    const r = c => typeof c[0] === "number" ? c.map(v => +v.toFixed(dp)) : c.map(r);
    const tidy = ring => ring.filter((p, i) => !i || p[0] !== ring[i - 1][0] || p[1] !== ring[i - 1][1]);
    const poly = g.type === "MultiPolygon";
    // If a shape collapses at this level of detail, allow it more points.
    for (let keep = poly ? 320 : 220; ; keep *= 2) {
      const X = pts > keep ? topoX.simplify(T, topoX.quantile(T, keep / pts)) : T, f = topoC.feature(X, X.objects.o).geometry;
      const coordinates = poly ? r(f.coordinates).map(p => p.map(tidy).filter(q => q.length >= 4 && area2(q))).filter(p => p.length).map(wind) : r(f.coordinates).map(tidy).filter(l => l.length > 1);
      geo = { type: g.type, coordinates };
      if (coordinates.length || keep > pts) break;
    }
    if (!geo.coordinates.length) throw new Error("Lost shape: " + m.n);
  }
  return [m.n, m.t, m.tier, m.s, m.h, geo];
});
const out = path.join(__dirname, "..", "data", "nature.json");
fs.writeFileSync(out, JSON.stringify({ sets: SETS.map(s => s.n), items }));
console.error(items.length + " places in " + SETS.length + " sets, " + Math.round(fs.statSync(out).size / 1024) + " KB");
