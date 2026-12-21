// Builds data/geo.json from tools/src (Natural Earth derived) data.
// Usage: NODE_PATH=<dir with d3-geo, topojson-client> node tools/build_data.js <ne_50m_admin_0_countries.geojson>
const fs = require("fs"), path = require("path");
const d3 = require("d3-geo"), topo = require("topojson-client");
const src = p => JSON.parse(fs.readFileSync(path.join(__dirname, "src", p), "utf8"));
const countries = src("countries.json"), regions = src("regions.json"), cities = src("cities.json");
const ne = JSON.parse(fs.readFileSync(process.argv[2], "utf8")).features;
const ALIAS = { "Guinea Bissau": "Africa", "DR Congo": "Africa", "Congo (Brazzaville)": "Africa", "Macau S.A.R": "Asia" };
const contOf = {};
for (const f of ne) { const p = f.properties; let c = p.CONTINENT; if (c === "Seven seas (open ocean)") c = p.REGION_UN === "Americas" ? "South America" : p.REGION_UN; if (c === "Antarctica") c = "Antarctica";
  for (const k of ["NAME","NAME_LONG","ADMIN","NAME_EN","SOVEREIGNT","NAME_SORT","BRK_NAME","GEOUNIT"]) if (p[k] && !(p[k] in contOf)) contOf[p[k]] = c; }
const cont = {};
for (const g of countries.objects.countries.geometries) { const n = g.properties.n; cont[n] = ALIAS[n] || contOf[n] || "Other"; }
// Fix garbled admin-1 names on cities: prefer the region polygon that contains the city.
const regF = topo.feature(regions, regions.objects.regions).features;
const byCo = new Map(); for (const f of regF) { if (!byCo.has(f.properties.co)) byCo.set(f.properties.co, []); byCo.get(f.properties.co).push(f); }
const garbled = s => /\?|[ÐÙ]|[a-z][A-Z]{1}[a-z]/.test(s) && !/^(Mc|Kw|Ha|De|La|Le)/.test(s.replace(/^\W+/, "")) || /^[A-Z][A-Z][a-z]/.test(s);
let fixed = 0, dropped = 0;
for (const c of cities) {
  const list = byCo.get(c[1]);
  if (list) { const f = list.find(f => d3.geoContains(f, [c[4], c[3]])); if (f) { if (f.properties.n !== c[2]) fixed++; c[2] = f.properties.n; continue; } }
  if (c[2] && garbled(c[2])) { c[2] = ""; dropped++; }
}
console.error("a1 fixed", fixed, "dropped", dropped);
fs.writeFileSync(path.join(__dirname, "..", "data", "geo.json"), JSON.stringify({ countries, regions, cities, cont }));
