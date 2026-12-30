// Replaces outdated provinces in tools/src/borders.json with the current ones in tools/src/new_regions.json
// (made by tools/fetch_new_regions.py). Only the lines inside those countries change: coasts and national borders stay
// Natural Earth's, still shared with the neighbors, and every other country keeps its exact shapes and order.
// Countries that already have the new regions are skipped (to redo one, start from a fresh borders.json). Run it after tools/build_borders.js, then run tools/build_data.js.
// Usage: NODE_PATH=<dir with mapshaper, d3-geo, topojson-client> node tools/redraw_regions.js
const fs = require("fs"), path = require("path"), os = require("os");
const mapshaper = require("mapshaper"), { mergeArcs, feature } = require("topojson-client"), { geoArea } = require("d3-geo");
const file = path.join(__dirname, "src", "borders.json"), fresh = path.join(__dirname, "src", "new_regions.json");
const KEEP = new Set(["Norway|Svalbard", "Norway|Bouvet Island"]); // not counties, so not in the new list, but still on the map (Jan Mayen isn't in any county either)
// Regions that became part of a neighbor whole, so our own two outlines only need to be joined.
const JOINED = {
  "Pakistan|Federally Administered Tribal Areas": "Pakistan|Khyber Pakhtunkhwa", // since May 2018
  "South Korea|Gwangju": "South Korea|South Jeolla" // since 1 July 2026; REGION_NAME in city_fixes.js gives the two their new name
};
const id = p => p.co + "|" + p.n;
const old = JSON.parse(fs.readFileSync(file, "utf8")), now = JSON.parse(fs.readFileSync(fresh, "utf8")).features;
let joined = 0;
for (const from in JOINED) {
  const list = old.objects.regions.geometries, a = list.findIndex(g => id(g.properties) === from), b = list.find(g => id(g.properties) === JOINED[from]);
  if (a < 0) continue;
  Object.assign(b, mergeArcs(old, [list[a], b])); list.splice(a, 1); joined++;
}
const names = (list, co) => list.filter(p => p.co === co && !KEEP.has(id(p))).map(p => p.n).sort().join("|");
const redrawn = [...new Set(now.map(f => f.properties.co))].filter(co => names(now.map(f => f.properties), co) !== names(old.objects.regions.geometries.map(g => g.properties), co));
if (!redrawn.length) {
  if (joined) fs.writeFileSync(file, JSON.stringify(old));
  console.error("every country already has its new regions" + (joined ? "; " + joined + " joined to a neighbor" : "")); process.exit(0);
}

const topo = JSON.parse(JSON.stringify(old)), regs = topo.objects.regions.geometries;
const isOld = g => redrawn.includes(g.properties.co) && !KEEP.has(id(g.properties));
topo.objects.regions.geometries = regs.filter(g => !isOld(g));
redrawn.forEach((co, i) => { topo.objects["base" + i] = { type: "GeometryCollection", geometries: regs.filter(g => isOld(g) && g.properties.co === co) }; });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "redraw-"));
fs.writeFileSync(path.join(tmp, "borders.json"), JSON.stringify(topo));
redrawn.forEach((co, i) => fs.writeFileSync(path.join(tmp, "new" + i + ".json"), JSON.stringify({ type: "FeatureCollection", features: now.filter(f => f.properties.co === co) })));
// The two sources draw coasts a little apart, so a province across a strait can end up with a crumb of the far shore, which would
// make the two "touch" in lessons. Parts under 3 km2 that lie against another region go to that region.
function giveCrumbs(t, regs) {
  const parts = g => g.type === "Polygon" ? [g.arcs] : g.arcs, km2 = p => geoArea(feature(t, { type: "Polygon", arcs: p })) * 6371 ** 2;
  const lines = arcs => new Set(arcs.flat(Infinity).map(a => a < 0 ? ~a : a));
  for (const g of regs) for (const p of parts(g)) {
    if (parts(g).length < 2 || km2(p) >= 3) continue;
    const edge = lines(p), to = regs.find(o => o !== g && o.properties.co === g.properties.co && [...lines(o.arcs)].some(a => edge.has(a)));
    if (!to) continue;
    Object.assign(g, { type: "MultiPolygon", arcs: parts(g).filter(x => x !== p) });
    Object.assign(to, mergeArcs(t, [{ type: "Polygon", arcs: p }, to]));
  }
}
const news = redrawn.map((_, i) => "new" + i);
const OUT = "format=topojson quantization=200000";
// First melt each country's old regions into one outline, so none of their inner lines are left to cross the new ones.
const melt = `-i ${tmp}/borders.json ${news.map((n, i) => `-dissolve2 target=base${i}`).join(" ")} -o ${tmp}/melted.json target=* ${OUT}`;
const cut = [
  `-i ${tmp}/melted.json ${news.map(n => `${tmp}/${n}.json`).join(" ")} combine-files`,
  ...news.map((n, i) => `-clip base${i} target=${n} -filter-islands min-area=2km2 target=${n}`),
  `-merge-layers force target=regions,${news.join(",")} name=regions`,
  `-o ${tmp}/out.json target=countries,regions ${OUT}`
].join(" ");
mapshaper.runCommands(melt).then(() => mapshaper.runCommands(cut)).then(() => {
  const t = JSON.parse(fs.readFileSync(path.join(tmp, "out.json"), "utf8"));
  if (JSON.stringify(t.transform) !== JSON.stringify(old.transform)) throw new Error("the map grid moved");
  // Vatican City is smaller than the cut can handle: give it back its old line.
  for (const g of old.objects.countries.geometries) {
    const lost = t.objects.countries.geometries.find(x => x.properties.n === g.properties.n);
    if (lost.type) continue;
    const back = a => Array.isArray(a) ? a.map(back) : a < 0 ? ~back(~a) : t.arcs.push(old.arcs[a]) - 1;
    Object.assign(lost, { type: g.type, arcs: back(g.arcs) });
  }
  giveCrumbs(t, t.objects.regions.geometries.filter(g => redrawn.includes(g.properties.co)));
  // Same order as before, with each redrawn country's regions where its old ones began.
  const at = new Map(); regs.forEach((g, i) => { const k = isOld(g) ? g.properties.co : id(g.properties); if (!at.has(k)) at.set(k, i); });
  const isNew = new Set(now.filter(f => redrawn.includes(f.properties.co)).map(f => id(f.properties)));
  const pos = g => at.get(isNew.has(id(g.properties)) ? g.properties.co : id(g.properties));
  const got = t.objects.regions.geometries;
  got.sort((a, b) => pos(a) - pos(b) || a.properties.n.localeCompare(b.properties.n, "en"));
  const missing = [...isNew].filter(k => !got.some(g => g.type && id(g.properties) === k));
  for (const g of got) if (id(g.properties) === "Norway|Bouvet Island") g.properties.t = "Territory"; // untyped in Natural Earth
  if (missing.length) throw new Error("lost in the cut: " + missing.join(", "));
  const corder = new Map(old.objects.countries.geometries.map((g, i) => [g.properties.n, i]));
  t.objects.countries.geometries.sort((a, b) => corder.get(a.properties.n) - corder.get(b.properties.n));
  fs.writeFileSync(file, JSON.stringify(t));
  console.error(redrawn.join(", ") + ": " + isNew.size + " regions; " + fs.statSync(file).size + " bytes");
}).finally(() => fs.rmSync(tmp, { recursive: true, force: true })).catch(e => { console.error(e); process.exit(1); });
