// Checks the cities-first courses in learn-data.js against the data: every city, island part, river and line stop must
// exist, and no city may be taught twice. Run it after renaming a city or editing WF_CITY_FIRST.
const fs = require("fs"), path = require("path"), at = f => path.join(__dirname, "..", f), json = f => JSON.parse(fs.readFileSync(at(f)));
global.window = {}; require(at("learn-data.js"));
const slug = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "");
const geo = json("data/geo.json"), cities = geo.cities.concat(json("data/places.json").towns), nature = JSON.stringify(json("data/nature.json"));
let bad = 0; const fail = m => { bad++; console.log(m); };
for (const [co, D] of Object.entries(window.WF_CITY_FIRST)) {
  const here = new Set(cities.filter(c => c[1] === co).map(c => slug(c[0]))), seen = new Set();
  const regs = geo.borders.objects.regions.geometries.filter(g => g.properties.co === co).map(g => g.properties.n.replace(/ Prefecture$/, ""));
  for (const [g, , cs, line] of D.groups) {
    for (const [n] of cs) { if (!here.has(slug(n))) fail(`${co}, ${g}: no city ${n}`); if (seen.has(n)) fail(`${co}: ${n} is taught twice`); seen.add(n); }
    if (typeof line === "string" && !nature.includes(`["${line}","River"`)) fail(`${co}, ${g}: no river ${line}`);
    if (Array.isArray(line)) for (const n of line) if (typeof n === "string" && !here.has(slug(n))) fail(`${co}, ${g}: no stop ${n}`);
  }
  if (D.isles) {
    const used = D.isles[2].flatMap(i => i[2]);
    for (const r of used) if (!regs.includes(r)) fail(`${co}: no region ${r}`);
    for (const r of regs) if (!used.includes(r)) fail(`${co}: ${r} is on no island`);
  }
  console.log(`${co}: ${seen.size} cities in ${D.groups.length} lessons`);
}
process.exit(bad ? 1 : 0);
