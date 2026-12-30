// Builds data/geo.json from tools/src (Natural Earth derived) data.
// Usage: NODE_PATH=<dir with d3-geo, topojson-client> node tools/build_data.js <ne_50m_admin_0_countries.geojson>
const fs = require("fs"), path = require("path");
const d3 = require("d3-geo"), topo = require("topojson-client");
const src = p => JSON.parse(fs.readFileSync(path.join(__dirname, "src", p), "utf8"));
// borders.json is one topology with two objects (countries, regions) made by tools/build_borders.js.
const borders = src("borders.json"), countries = borders, regions = borders, cities = src("cities.json");
// Hand-checked corrections (country names, wrong provinces, false capitals, ghost cities): see tools/src/city_fixes.js.
const FIX = require("./src/city_fixes.js");
for (const c of cities) c[1] = FIX.COUNTRY_NAME[c[1]] || c[1];
const ne = JSON.parse(fs.readFileSync(process.argv[2], "utf8")).features;
// Overseas parts share their country's SOVEREIGNT and can come first in the file, so the UK and Denmark need naming.
const ALIAS = { "United Kingdom": "Europe", "Denmark": "Europe", "DR Congo": "Africa", "Republic of the Congo": "Africa", "Macau": "Asia",
  "Siachen Glacier": "Other" }; // a disputed glacier: on the map, but nothing to ask or pick
const contOf = {};
for (const f of ne) { const p = f.properties; let c = p.CONTINENT; if (c === "Seven seas (open ocean)") c = p.REGION_UN === "Americas" ? "South America" : p.REGION_UN; if (c === "Antarctica") c = "Antarctica";
  for (const k of ["NAME","NAME_LONG","ADMIN","NAME_EN","SOVEREIGNT","NAME_SORT","BRK_NAME","GEOUNIT"]) if (p[k] && !(p[k] in contOf)) contOf[p[k]] = c; }
const cont = {};
const neName = Object.fromEntries(Object.entries(FIX.COUNTRY_NAME).map(([was, n]) => [n, contOf[n] ? n : was])); // Natural Earth has some under the old name only
for (const g of countries.objects.countries.geometries) { const n = g.properties.n; if (n in FIX.COUNTRY_NAME) throw new Error("run tools/fix_countries.js first"); cont[n] = ALIAS[n] || contOf[neName[n] || n] || "Other"; }
// Fix garbled admin-1 names on cities: prefer the region polygon that contains the city.
const regF = topo.feature(regions, regions.objects.regions).features;
const byCo = new Map(); for (const f of regF) { if (!byCo.has(f.properties.co)) byCo.set(f.properties.co, []); byCo.get(f.properties.co).push(f); }
const garbled = s => /\?|[ÐÙ]|[a-z][A-Z]{1}[a-z]/.test(s) && !/^(Mc|Kw|Ha|De|La|Le)/.test(s.replace(/^\W+/, "")) || /^[A-Z][A-Z][a-z]/.test(s);
const keyOf = c => c[1] + "|" + c[0], used = new Set();
const fixFor = (table, k) => k in table ? (used.add(k), table[k]) : undefined;
for (const g of regions.objects.regions.geometries) { const p = g.properties, k = p.co + "|" + p.n, n = fixFor(FIX.REGION_NAME, k); if (n) p.n = n; }
for (const { properties: p } of regions.objects.regions.geometries) { const one = fixFor(FIX.REGION_TYPE, p.co + "|" + p.n), all = fixFor(FIX.REGION_TYPE, p.co + "|" + p.t); p.t = one || all || p.t; if (!p.t) throw new Error("no kind for " + p.co + "|" + p.n); }
for (let i = cities.length - 1; i >= 0; i--) { const row = fixFor(FIX.ROW, keyOf(cities[i])); if (row === null) cities.splice(i, 1); else if (row) cities[i] = row; }
cities.push(...FIX.ADD);
for (const c of cities) { const n = (FIX.CITY_NAME[c[1]] || {})[c[0]]; if (n) { used.add(keyOf(c)); c[0] = n; } } // from here on every table uses the right name
for (const co in FIX.CITY_NAME) for (const n in FIX.CITY_NAME[co]) if (!used.has(co + "|" + n)) throw new Error("city_fixes.js: no such city: " + co + "|" + n);
const rowKeys = new Set([...Object.values(FIX.ROW), ...FIX.ADD].filter(Boolean).map(keyOf));
const notCap = new Set(FIX.NOT_CAPITAL), isCap = new Set(FIX.CAPITAL), isNat = new Set(FIX.NATIONAL);
for (const c of cities) {
  const k = keyOf(c), at = fixFor(FIX.MOVE, k);
  if (at) [c[3], c[4]] = at;
  if (notCap.has(k)) { c[7] = 0; used.add(k); }
  if (isCap.has(k)) { c[7] = 2; used.add(k); }
  if (isNat.has(k)) { c[7] = 1; used.add(k); }
}
let fixed = 0, dropped = 0;
for (const c of cities) {
  const list = byCo.get(c[1]), a1 = fixFor(FIX.REGION, keyOf(c));
  if (a1 !== undefined) { c[2] = a1; continue; }
  if (rowKeys.has(keyOf(c))) continue;
  if (list) {
    let f = list.find(f => d3.geoContains(f, [c[4], c[3]]));
    if (!f && c[2] && !garbled(c[2])) continue; // off a simplified shore: keep the source's own name
    if (!f) { // unnamed coastal cities can sit just off a simplified shore: take the nearest region within 25 km
      let bd = 25 / 6371;
      for (const g of list) { const walk = a => typeof a[0] === "number" ? (d => { if (d < bd) { bd = d; f = g; } })(d3.geoDistance(a, [c[4], c[3]])) : a.forEach(walk); walk(g.geometry.coordinates); }
    }
    if (f) { if (f.properties.n !== c[2]) fixed++; c[2] = f.properties.n; continue; }
  }
  if (c[2] && garbled(c[2])) { c[2] = ""; dropped++; }
}
for (const k of [...Object.keys(FIX.REGION), ...FIX.NOT_CAPITAL, ...FIX.CAPITAL, ...FIX.NATIONAL, ...Object.keys(FIX.ROW), ...Object.keys(FIX.MOVE), ...Object.keys(FIX.REGION_NAME), ...Object.keys(FIX.REGION_TYPE)]) if (!used.has(k)) throw new Error("city_fixes.js: no such place: " + k);
// Last, so states keep the names checked above: put every dot on the city itself (tools/fetch_city_points.py).
const POINTS = src("city_points.json");
for (const c of cities) { const p = POINTS[keyOf(c)]; if (p) [c[3], c[4]] = p; }
console.error("a1 fixed", fixed, "dropped", dropped);
fs.writeFileSync(path.join(__dirname, "..", "data", "geo.json"), JSON.stringify({ borders, cities, cont }));
