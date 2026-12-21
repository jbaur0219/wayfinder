// Compares every city and drawn region in data/geo.json with GeoNames and lists the ones worth a look. Changes nothing.
// Usage: npm i --prefix <dir> cities.json all-the-cities d3-geo topojson-client && NODE_PATH=<dir>/node_modules node tools/check_cities.js
// Expected leftovers: local spellings, second-level names (UK, Taiwan), and capitals of new provinces that all-the-cities (older data) doesn't know yet.
const path = require("path"), d3 = require("d3-geo"), topo = require("topojson-client");
const { cities, borders } = require(path.join(__dirname, "..", "data", "geo.json"));
const gn = require("cities.json"), a1 = new Map(require("cities.json/admin1.json").map(x => [x.code, x.name]));
const seats = require("all-the-cities").filter(c => /^PPL[AC]$/.test(c.featureCode));
const plain = s => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/ı/g, "i").replace(/đ/g, "d").replace(/ł/g, "l").replace(/[^a-z]/g, "");
const km = (lat, lon, c) => d3.geoDistance([+c.lng, +c.lat], [lon, lat]) * 6371;
const cell = (a, b) => Math.floor(a) + "," + Math.floor(b), grid = new Map();
for (const c of gn) { const k = cell(c.lat, c.lng); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(c); }
const found = cities.map(([n, co, st, lat, lon, , , cap]) => {
  const near = [];
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const c of grid.get(cell(lat + i, lon + j)) || []) { const d = km(lat, lon, c); if (d < 40) near.push([d, c]); }
  near.sort((a, b) => a[0] - b[0]);
  const hit = near.find(([, c]) => plain(c.name) === plain(n)) || near[0];
  return { n, co, st, lat, lon, cap, d: hit && hit[0], g: hit && hit[1], a: hit ? a1.get(hit[1].country + "." + hit[1].admin1) || "" : "" };
});
// GeoNames and our map spell states differently, so learn the usual pairing and flag cities that break it.
const pair = {};
for (const f of found) if (f.g) { const p = pair[f.co + "|" + f.a] || (pair[f.co + "|" + f.a] = {}); p[f.st] = (p[f.st] || 0) + 1; }
for (const f of found) {
  const where = f.co + " | " + f.n + " | ";
  if (!f.g) { console.log("NOTHING THERE", where + f.lat + "," + f.lon); continue; }
  const p = pair[f.co + "|" + f.a], x = plain(f.st), y = plain(f.a);
  if (f.st && !(x && y && (x.includes(y) || y.includes(x))) && !(p[f.st] > 1 && p[f.st] === Math.max(...Object.values(p)))) console.log("REGION", where + "ours: " + f.st + " | GeoNames: " + f.a);
  if (f.d > 12 && plain(f.g.name) === plain(f.n)) console.log("FAR", where + Math.round(f.d) + " km from GeoNames");
  if (f.cap === 2 && !seats.some(s => d3.geoDistance(s.loc.coordinates, [f.lon, f.lat]) * 6371 < 16)) console.log("NOT A CAPITAL?", where + f.st);
}
// Regions drawn under another region's name: look at which GeoNames state most of the towns inside belong to.
const regions = topo.feature(borders, borders.objects.regions).features, names = {};
for (const f of regions) (names[f.properties.co] || (names[f.properties.co] = new Set())).add(plain(f.properties.n));
for (const f of regions) {
  const [[w, s], [e, n]] = d3.geoBounds(f), tally = {};
  for (let la = Math.floor(s); la <= n; la++) for (let lo = Math.floor(w), k = 0; k <= 360; k++, lo = lo === 179 ? -180 : lo + 1) {
    const l = grid.get(la + "," + lo) || [], step = Math.ceil(l.length / 40) || 1;
    for (let i = 0; i < l.length; i += step) if (d3.geoContains(f, [+l[i].lng, +l[i].lat])) { const a = a1.get(l[i].country + "." + l[i].admin1) || ""; tally[a] = (tally[a] || 0) + 1; }
    if (lo === Math.floor(e)) break;
  }
  const top = Object.keys(tally).sort((a, b) => tally[b] - tally[a])[0] || "", x = plain(f.properties.n), y = plain(top).replace(/(province|state|department|region|governorate|oblast)$/, "");
  if (y && !x.includes(y) && !y.includes(x)) console.log(names[f.properties.co].has(y) ? "SWAPPED?" : "REGION NAME", f.properties.co + " | " + f.properties.n + " | GeoNames: " + top);
}
