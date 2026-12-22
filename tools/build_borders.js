// Rebuilds the shapes in tools/src/countries.json and tools/src/regions.json from Natural Earth 1:10m data,
// keeping every place's name, id and grouping exactly as before (so saved progress still matches).
// Countries and states are simplified together in ONE topology, so a state line that is also a national
// border is the very same line, and lines never cross or double up.
// Usage: NODE_PATH=<dir with mapshaper, d3-geo, topojson-client> node tools/build_borders.js \
//          <ne_10m_admin_0_countries.geojson> <ne_10m_admin_1_states_provinces.geojson>
// Then run tools/redraw_regions.js (puts the newer provinces back) and tools/build_data.js to refresh data/geo.json.
const fs = require("fs"), path = require("path"), os = require("os");
const d3 = require("d3-geo"), topo = require("topojson-client"), mapshaper = require("mapshaper");
const SRC = path.join(__dirname, "src");
const read = p => JSON.parse(fs.readFileSync(p, "utf8"));
// The names, grouping and order come from the original curated files (kept in tools/src/orig/).
const oldC = read(path.join(SRC, "orig", "countries.json")), oldR = read(path.join(SRC, "orig", "regions.json"));
const ne0 = read(process.argv[2]).features, ne1 = read(process.argv[3]).features;

// Detail kept: vertices closer than this (in metres, measured along the shape) are merged.
const KEEP_M = +(process.env.KEEP_M || 220);

/* ---- countries: match each old country to the 10m feature(s) with the same name ---- */
const oldCF = topo.feature(oldC, oldC.objects.countries).features;
const NAMEKEYS = ["NAME", "NAME_LONG", "ADMIN", "NAME_EN", "GEOUNIT", "BRK_NAME", "NAME_SORT", "SOVEREIGNT", "FORMAL_EN"];
const byName = new Map();
for (const k of NAMEKEYS) for (const f of ne0) { const v = f.properties[k]; if (v && !byName.has(v)) byName.set(v, f); }
byName.set("Macau S.A.R", ne0.find(f => f.properties.ADMIN === "Macao S.A.R"));
const labelPt = f => { const p = f.properties; return [p.LABEL_X ?? p.longitude, p.LABEL_Y ?? p.latitude]; };
const usedNE0 = new Set(), countryOut = [];
let cMiss = 0;
for (const f of oldCF) {
  const n = f.properties.n;
  let m = byName.get(n);
  if (!m || usedNE0.has(m)) m = ne0.find(g => !usedNE0.has(g) && d3.geoContains(f, labelPt(g)));
  if (!m) { cMiss++; console.error("country kept at old detail:", n); countryOut.push({ type: "Feature", properties: { n }, geometry: f.geometry }); continue; }
  usedNE0.add(m);
  countryOut.push({ type: "Feature", properties: { n }, geometry: m.geometry });
}

/* ---- regions: give each 10m state/province to the old region that holds it, then dissolve ---- */
const oldRF = topo.feature(oldR, oldR.objects.regions).features;
oldRF.forEach((f, i) => { f.idx = i; f.bb = d3.geoBounds(f); });
const cosOf = new Set(oldRF.map(f => f.properties.co));
const inBB = (b, [x, y]) => y >= b[0][1] - 0.2 && y <= b[1][1] + 0.2 && (b[0][0] <= b[1][0] ? x >= b[0][0] - 0.2 && x <= b[1][0] + 0.2 : true);
// Which old country does each 10m admin name map to? Vote by containment.
const coVote = new Map();
function holder(pt, list) { for (const f of list) if (inBB(f.bb, pt) && d3.geoContains(f, pt)) return f; return null; }
function nearest(pt, list) {
  let best = null, bd = Infinity;
  for (const f of list) { const walk = c => typeof c[0] === "number" ? (d => { if (d < bd) { bd = d; best = f; } })(d3.geoDistance(c, pt)) : c.forEach(walk); walk(f.geometry.coordinates); }
  return { f: best, km: bd * 6371 };
}
function samplePts(g) {
  // label point first, then a spread of interior-ish points (vertex midpoints pulled toward the centroid)
  const pts = [], c = d3.geoCentroid(g); const p = g.properties || {};
  if (p.longitude != null) pts.push([p.longitude, p.latitude]);
  pts.push(c);
  return pts;
}
const assign = new Map(); // old region idx -> [NE geometries]
const regionCands = new Map(); for (const f of oldRF) { const co = f.properties.co; if (!regionCands.has(co)) regionCands.set(co, []); regionCands.get(co).push(f); }
const ne1ByAdmin = new Map(); for (const g of ne1) { const a = g.properties.admin; if (!ne1ByAdmin.has(a)) ne1ByAdmin.set(a, []); ne1ByAdmin.get(a).push(g); }
for (const [admin, list] of ne1ByAdmin) {
  const votes = {};
  for (const g of list) { const h = holder([g.properties.longitude, g.properties.latitude], oldRF); if (h) votes[h.properties.co] = (votes[h.properties.co] || 0) + 1; }
  const best = Object.entries(votes).sort((a, b) => b[1] - a[1])[0];
  if (best && best[1] >= Math.max(1, list.length * 0.5)) coVote.set(admin, best[0]);
}
// Small islands the coarse originals missed, given to the region they belong to.
const EXTRA = { "Philippines|Camiguin": "Northern Mindanao", "Philippines|Batanes": "Cagayan Valley" };
let rMiss = 0;
for (const [admin, co] of coVote) {
  const cands = regionCands.get(co);
  for (const g of ne1ByAdmin.get(admin)) {
    // An adm1_code match wins; otherwise the old region holding the label point / centroid; otherwise the nearest.
    const code = g.properties.adm1_code;
    let h = EXTRA[admin + "|" + g.properties.name] ? cands.find(f => f.properties.n === EXTRA[admin + "|" + g.properties.name]) : null;
    if (!h) h = cands.find(f => f.properties.k && f.properties.k.endsWith("|" + code));
    if (!h) for (const pt of samplePts(g)) { h = holder(pt, cands); if (h) break; }
    if (!h) { // vote with the shape's own vertices: coarse old outlines still cover most of a real part
      const votes = new Map(); let i = 0;
      const walk = c => typeof c[0] === "number" ? (i++ % 7 === 0 && (f => f && votes.set(f, (votes.get(f) || 0) + 1))(holder(c, cands))) : c.forEach(walk);
      walk(g.geometry.coordinates);
      const top = [...votes].sort((a, b) => b[1] - a[1])[0]; if (top) h = top[0];
    }
    if (!h) { const nn = nearest([g.properties.longitude, g.properties.latitude], cands); if (nn.km < 5) h = nn.f; }
    if (!h) { rMiss++; console.error("  left out (not in the curated set):", admin, g.properties.name); continue; }
    if (!assign.has(h.idx)) assign.set(h.idx, []);
    assign.get(h.idx).push(g.geometry);
  }
}
// Places whose 10m admin-1 sits under another country (e.g. Crimea): take any 10m part whose label point it holds.
for (const f of oldRF) if (!assign.has(f.idx)) {
  const parts = ne1.filter(g => d3.geoContains(f, [g.properties.longitude, g.properties.latitude]));
  if (parts.length) assign.set(f.idx, parts.map(g => g.geometry));
}
for (const co of cosOf) if (![...coVote.values()].includes(co)) console.error("no 10m admin-1 for", co);
const regionOut = [];
for (const f of oldRF) {
  const geoms = assign.get(f.idx);
  if (!geoms) { console.error("region kept at old detail:", f.properties.co, f.properties.n); regionOut.push({ type: "Feature", properties: { ...f.properties, rid: f.idx }, geometry: f.geometry }); continue; }
  for (const g of geoms) regionOut.push({ type: "Feature", properties: { ...f.properties, rid: f.idx }, geometry: g });
}
console.error(`countries: ${oldCF.length - cMiss}/${oldCF.length} at 10m; regions: ${assign.size}/${oldRF.length} at 10m (${rMiss} tiny parts unmatched)`);

/* ---- drop specks: islets under MIN_KM2 go, unless they are most of a place (Maldives, Tuvalu...) ---- */
const MIN_KM2 = +(process.env.MIN_KM2 || 12);
function trim(f) {
  const g = f.geometry; if (!g || g.type !== "MultiPolygon") return f;
  const parts = g.coordinates.map(c => ({ c, a: d3.geoArea({ type: "Polygon", coordinates: c }) * 6371 * 6371 }));
  const big = Math.max(...parts.map(p => p.a));
  const keep = parts.filter(p => p.a >= MIN_KM2 || p.a >= big * 0.5);
  return { ...f, geometry: { type: "MultiPolygon", coordinates: keep.map(p => p.c) } };
}
countryOut.forEach((f, i) => countryOut[i] = trim(f));
regionOut.forEach((f, i) => regionOut[i] = trim(f));

/* ---- one shared topology, simplified once, then split back into the two files ---- */
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "borders-")); fs.mkdirSync(path.join(tmp, "out"));
fs.writeFileSync(path.join(tmp, "countries.json"), JSON.stringify({ type: "FeatureCollection", features: countryOut }));
fs.writeFileSync(path.join(tmp, "regions.json"), JSON.stringify({ type: "FeatureCollection", features: regionOut }));
const cmd = [
  `-i ${tmp}/countries.json ${tmp}/regions.json combine-files snap`,
  `-dissolve2 rid copy-fields=n,co,t,k target=regions`,
  (process.env.PCT ? `-simplify ${process.env.PCT}% keep-shapes target=*` : `-simplify interval=${KEEP_M} keep-shapes target=*`),
  `-o ${tmp}/out/geo.json format=topojson quantization=${+(process.env.QUANT || 200000)}`
].join(" ");
mapshaper.runCommands(cmd).then(() => {
  // One topology holds both layers (shared arcs are stored once). countries.json carries it;
  // regions.json is now just a pointer kept for tools that expect the old file.
  const t = read(path.join(tmp, "out", "geo.json"));
  for (const g of t.objects.regions.geometries) delete g.properties.rid;
  const c = t, r = t;
  // keep the old order so ids and neighbour lists come out the same
  const order = new Map(oldRF.map((f, i) => [f.properties.k, i]));
  r.objects.regions.geometries.sort((a, b) => order.get(a.properties.k) - order.get(b.properties.k));
  const corder = new Map(oldCF.map((f, i) => [f.properties.n, i]));
  c.objects.countries.geometries.sort((a, b) => corder.get(a.properties.n) - corder.get(b.properties.n));
  fs.writeFileSync(path.join(SRC, "borders.json"), JSON.stringify(t));
  for (const f of ["countries.json", "regions.json"]) fs.rmSync(path.join(SRC, f), { force: true });
  console.error("vertices", t.arcs.reduce((s, a) => s + a.length, 0), "bytes", fs.statSync(path.join(SRC, "borders.json")).size);
  fs.rmSync(tmp, { recursive: true, force: true });
}).catch(e => { console.error(e); process.exit(1); });
