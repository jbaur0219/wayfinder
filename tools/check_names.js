// Checks the corrected city names (CITY_NAME and TOWN_NAME in tools/src/city_fixes.js): the data has the right name and not the old one, no two
// places share an id, and app.js carries saved progress over to every new id. Usage: node tools/check_names.js
const fs = require("fs"), path = require("path"), root = path.join(__dirname, ".."), read = f => fs.readFileSync(path.join(root, f), "utf8");
const { CITY_NAME, TOWN_NAME } = require("./src/city_fixes.js"), rows = [...JSON.parse(read("data/geo.json")).cities, ...JSON.parse(read("data/places.json")).towns];
const slug = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, ""), idOf = (co, n) => "c-" + slug(co) + "-" + slug(n); // same ids as app.js
const app = read("app.js"), RENAMED = new Function(app.slice(app.indexOf("const RENAMED = {"), app.indexOf("// Countries that got a clearer name")) + "return RENAMED;")();
const names = new Set(rows.map(r => r[1] + "|" + r[0])), ids = new Set(), bad = [];
for (const r of rows) { const id = idOf(r[1], r[0]); if (ids.has(id)) bad.push("two places share the id " + id); ids.add(id); }
for (const table of [CITY_NAME, TOWN_NAME]) for (const co in table) for (const [a, b] of Object.entries(table[co])) {
  if (!names.has(co + "|" + b)) bad.push("not in the data: " + co + "|" + b);
  if (names.has(co + "|" + a)) bad.push("still in the data: " + co + "|" + a);
  if (idOf(co, a) !== idOf(co, b) && RENAMED[idOf(co, a)] !== idOf(co, b)) bad.push("missing from RENAMED_CITIES in app.js: " + co + "|" + a);
}
for (const id in RENAMED) if (id.startsWith("c-")) { if (!ids.has(RENAMED[id])) bad.push("RENAMED leads nowhere: " + id); if (ids.has(id)) bad.push("RENAMED moves a place that still exists: " + id); }
console.log(rows.length + " cities and towns, " + Object.keys(RENAMED).length + " renamed ids");
bad.forEach(b => console.error(b));
process.exit(bad.length ? 1 : 0);
