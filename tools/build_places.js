// Builds data/places.json: smaller towns (as cities of tier 5) and the landmarks in tools/src/sites.js, both used by Match.
// Towns come from GeoNames (CC BY 4.0) as packed in the Python package geonamescache, data/cities1000.json.
// Usage: NODE_PATH=<dir with d3-geo, topojson-client> node tools/build_places.js <cities1000.json>
const fs = require("fs"), path = require("path"), d3 = require("d3-geo"), topo = require("topojson-client");
const D = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "geo.json"), "utf8")), SITES = require("./src/sites.js"), { TOWN_NAME } = require("./src/city_fixes.js");
const G = Object.values(JSON.parse(fs.readFileSync(process.argv[2], "utf8")));
const norm = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const slug = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, ""); // same ids as app.js
const km = (a, b) => d3.geoDistance(a, b) * 6371, r3 = x => Math.round(x * 1000) / 1000;
const feats = k => topo.feature(D.borders, D.borders.objects[k]).features.map(f => ({ f, b: d3.geoBounds(f), n: f.properties.n, co: f.properties.co }));
const COS = feats("countries"), REGS = feats("regions");
const inBox = ([[w, s], [e, n]], [x, y]) => y >= s && y <= n && (w <= e ? x >= w && x <= e : x >= w || x <= e);
const within = (list, ll) => list.find(o => inBox(o.b, ll) && d3.geoContains(o.f, ll));
const shore = (list, ll, max) => { // coastal places can sit just off a simplified shore
  let best = null, bd = max;
  for (const o of list) { const walk = a => typeof a[0] === "number" ? Math.abs(a[1] - ll[1]) < 1 && (d => { if (d < bd) { bd = d; best = o; } })(km(a, ll)) : a.forEach(walk); if (o.f.geometry) walk(o.f.geometry.coordinates); }
  return best;
};
const find = (list, ll, max) => within(list, ll) || shore(list, ll, max);

// Near lookups on a one-degree grid.
const grid = new Map(), cell = (x, y) => Math.floor(x) + "," + Math.floor(y);
const put = ll => { const k = cell(ll[0], ll[1]); grid.has(k) ? grid.get(k).push(ll) : grid.set(k, [ll]); };
const nearest = ll => { let m = 400; const w = Math.min(8, Math.ceil(1 / Math.max(0.12, Math.cos(ll[1] * Math.PI / 180)))); for (let i = -w; i <= w; i++) for (let j = -1; j <= 1; j++) for (const o of grid.get(cell(ll[0] + i, ll[1] + j)) || []) m = Math.min(m, km(o, ll)); return m; };
// Spacing uses the points from before tools/fetch_city_points.py ([lat, lon, old lat, old lon]), so correcting a dot never swaps which towns are in the game.
const POINTS = JSON.parse(fs.readFileSync(path.join(__dirname, "src", "city_points.json"), "utf8"));
D.cities.forEach(c => { const p = POINTS[c[1] + "|" + c[0]]; put(p ? [p[3], p[2]] : [c[4], c[3]]); });

// How well known a town is: the number of names it has in other languages says more than its population.
// Being the main town for a long way around counts too: that is what separates Bangor or Gander from a suburb.
// GeoNames gives some hamlets the population of a bigger place with the same name: a Maku in Bushehr and the train station of Garmsar.
const NOT_IT = new Set([125206, 32723]);
// Nothing but fields, forest or desert there on the satellite map, unknown to OpenStreetMap, or a second copy of a town already in the list.
const GHOST = new Set(["Mongolia|Choyr (Dornogovi)", "North Korea|Songwon", "North Korea|Changam-chon", "Somalia|El Dibir", "DR Congo|Mwene", "DR Congo|Bakwa", "DR Congo|Tshilenge",
  "Nigeria|Chakwama", "Bangladesh|Nagar Naluakot", "Bangladesh|Mohammadpur", "Vietnam|Phước Hòa", "Philippines|Jose Rizal"]);
const byCC = new Map();
for (const c of G) {
  if (NOT_IT.has(c.geonameid)) continue;
  c.ll = [c.longitude, c.latitude]; c.alt = c.alternatenames.filter(Boolean).length; c.far = nearest(c.ll);
  if (c.far < 18 || (c.alt < 8 && c.population < 150000 && c.far < 390)) continue; // suburbs and places nobody would ask
  if (/[0-9]|raion|district|township|municipality|county|subdistrict/i.test(c.name)) continue;
  c.fame = Math.min(c.alt, 45) / 10 + 1.25 * Math.log10(Math.max(300, c.population)) + 2.2 * Math.log10(Math.min(c.far, 300));
  byCC.has(c.countrycode) ? byCC.get(c.countrycode).push(c) : byCC.set(c.countrycode, [c]);
}
// GeoNames spells these countries with scholarly dots and dashes (Aţ Ţafīlah); plain letters read better.
const LATIN = new Set("AE AF BH DJ DZ EG ER ET IN IQ IR JO KW LB LK LY MA MR NP OM PK PS QA SA SD SO SY TN YE AZ GE AM KG TJ TM UZ KZ MN BT BD MV CN KP KR JP RU BY UA".split(" "));
// GeoNames country code to our country name: whatever most of its best-known towns fall in. A town just over a simplified border keeps its real country.
const CO_OF = new Map();
for (const [cc, list] of byCC) { const m = {}; for (const c of [...list].sort((a, b) => b.fame - a.fame).slice(0, 40)) { const o = within(COS, c.ll); if (o) m[o.n] = (m[o.n] || 0) + 1; } const top = Object.entries(m).sort((a, b) => b[1] - a[1])[0]; if (top) CO_OF.set(cc, COS.find(o => o.n === top[0])); }
CO_OF.set("SX", COS.find(o => o.n === "Sint Maarten")); // the simplified line across the island puts Philipsburg on the French side
const sameAsSite = (name, ll) => SITES.some(s => km([s[5], s[4]], ll) < 15 && (norm(s[0]).includes(norm(name)) || norm(name).includes(norm(s[0]))));
const have = new Set(D.cities.map(c => slug(c[1]) + "|" + slug(c[0]))), towns = [];
for (const [cc, list] of byCC) {
  if (cc === "BQ" || cc === "EH") continue; // places our map files under a faraway or disputed country
  // MapTap asks about a US place on more than half of all days.
  const quota = Math.round(3 + (cc === "US" ? 3 : 1.7) * Math.sqrt(list.length)), got = []; let n = 0;
  list.sort((a, b) => b.fame - a.fame);
  for (const c of list) {
    if (n >= quota) break;
    if (got.some(o => km(o.ll, c.ll) < 30)) continue;
    const at = find(COS, c.ll, 30), co = CO_OF.get(cc) || at;
    if (!at || !co || sameAsSite(c.name, c.ll) || (cc === "UA" && at.n !== "Ukraine")) continue;
    const regs = REGS.filter(o => o.co === co.n), a1 = regs.length ? find(regs, c.ll, 25) : null;
    let name = (LATIN.has(cc) ? c.name.normalize("NFD").replace(/[\u0300-\u036f‘’ʻʼ`]/g, "") : c.name).normalize("NFC").replace(/\s+/g, " ").trim();
    if (have.has(slug(co.n) + "|" + slug(name))) { if (!a1 || a1.n === name) continue; name += " (" + a1.n + ")"; if (have.has(slug(co.n) + "|" + slug(name))) continue; }
    have.add(slug(co.n) + "|" + slug(name)); got.push(c); n++;
    towns.push([name, co.n, a1 ? a1.n : "", r3(c.latitude), r3(c.longitude), c.population, 5, 0]);
  }
}
// Japan and Russia are learned by cities (WF_CITY_FIRST in learn-data.js), so they get every city of 50,000 people that isn't a
// suburb: MapTap ends on places like Tsuruoka. These GeoNames entries are boroughs, old names or a name on the wrong city.
const MORE = { JP: "Japan", RU: "Russia" }, NOT_CITY = new Set(["Shinagawa", "Suginami", "Okinawa", "Donetsk", "Pushkin", "Berezovskiy", "Youkaichi", "Kokubu-matsuki", "Zelenograd", "Kolpino", "Novaya Balakhna", "Minamirinkan", "Furukawa", "Adler", "Krasnaya Glinka", "Kurortnyy"]);
const METRO = [[139.2, 35.2, 140.35, 36.15], [135.1, 34.25, 135.85, 34.95], [36.8, 55.2, 38.5, 56.3]]; // Tokyo, Osaka, Moscow: suburb after suburb
const USUAL = { Kanonjicho: "Kanonji", "Imaricho-ko": "Imari", "Vyshny Volochek": "Vyshny Volochyok", "Aizu-Wakamatsu": "Aizuwakamatsu" }, REGION_IS = { Nakatsu: "Ōita Prefecture" };
for (const cc in MORE) {
  const co = MORE[cc], regs = REGS.filter(o => o.co === co), near = towns.filter(t => t[1] === co).map(t => [t[4], t[3]]);
  for (const c of G.filter(c => c.countrycode === cc && c.population >= 50000).sort((a, b) => b.population - a.population)) {
    const ll = [c.longitude, c.latitude], gap = METRO.some(b => inBox([[b[0], b[1]], [b[2], b[3]]], ll)) ? 27 : 18;
    if (NOT_CITY.has(c.name) || nearest(ll) < gap || near.some(o => km(o, ll) < gap)) continue;
    let name = c.name.normalize("NFD").replace(/[\u0300-\u036f‘’ʻʼ`]/g, "").normalize("NFC").replace(/-shi$/, "").replace(/[yi]y\b/g, "y"); name = USUAL[name] || name;
    const id = slug(co) + "|" + slug(name);
    if (have.has(id)) continue;
    const a1 = find(regs, ll, 25); have.add(id); near.push(ll);
    towns.push([name, co, REGION_IS[name] || (a1 ? a1.n : ""), r3(c.latitude), r3(c.longitude), c.population, 5, 0]);
  }
}
for (const co in TOWN_NAME) for (const n in TOWN_NAME[co]) {
  const t = towns.find(t => t[1] === co && t[0] === n), id = slug(co) + "|" + slug(TOWN_NAME[co][n]);
  if (!t) throw new Error("city_fixes.js: no such town: " + co + "|" + n);
  if (id !== slug(co) + "|" + slug(n) && have.has(id)) throw new Error("two places called " + id);
  t[0] = TOWN_NAME[co][n]; have.add(id);
}
for (let i = towns.length - 1; i >= 0; i--) {
  const k = towns[i][1] + "|" + towns[i][0], p = POINTS[k];
  if (GHOST.delete(k)) towns.splice(i, 1);
  else if (p) [towns[i][3], towns[i][4]] = p;
}
if (GHOST.size) throw new Error("no such town: " + [...GHOST].join(", "));
// Right place, but the simplified map has no shape there, or draws it as part of a neighbor or of France.
const OK = new Set(["Rock of Gibraltar", "Iwo Jima", "Banda Islands", "Victoria Falls", "Dry Tortugas", "Great Blue Hole", "Mount Pelée", "Guiana Space Centre", "Devil's Island", "Iguazu Falls", "Fernando de Noronha", "Bikini Atoll", "Battle of Tarawa", "Pitcairn"]);
let bad = 0;
const sites = SITES.map(([n, co, t, tier, lat, lon, hook]) => {
  const at = find(COS, [lon, lat], 60);
  if ((!at || at.n !== co) && !OK.has(n)) { bad++; console.error("site not in its country:", n, "|", co, "| map says", at && at.n); }
  return [n, co, t, tier, lat, lon, hook];
});
if (bad) process.exitCode = 1;
console.error(towns.length, "towns,", sites.length, "sites");
fs.writeFileSync(path.join(__dirname, "..", "data", "places.json"), JSON.stringify({ towns, sites }));
