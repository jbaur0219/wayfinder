/* Wayfinder: satellite globe geography trainer. */
(() => {
"use strict";
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const DAY = 864e5, R_EARTH = 6371;
const localDate = (t = Date.now()) => { const d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const fmtKm = d => d < 1 ? "under 1 km" : Math.round(d).toLocaleString() + " km";
const fmtPop = p => p >= 1e6 ? (p / 1e6).toFixed(p >= 1e7 ? 0 : 1) + "M" : Math.round(p / 1e3) + "k";
const plural = (n, w) => n.toLocaleString() + " " + (n === 1 ? w : w.endsWith("y") ? w.slice(0, -1) + "ies" : w + "s");
const reduceMotion = () => S.opt.motion === false || matchMedia("(prefers-reduced-motion: reduce)").matches;
const dur = ms => reduceMotion() ? 0 : ms;
const isPhone = () => innerWidth <= 700;

/* ================= review timing (FSRS) ================= */
// Each place carries its own memory model (fsrs.js, FSRS-7): st + sf = how long the memory lasts, d = how hard it is for you.
// From those, iv = days until you'd have a 90% chance of still knowing it, and dt = when it comes due.
const KEEP = 0.9, MASTERED_DAYS = 21, MAX_DAYS = 180;
const AGAIN = 1, HARD = 2, GOOD = 3, EASY = 4;
const memory = r => ({ stability: r.st, stabilityFast: r.sf, difficulty: r.d });
const round6 = x => +x.toPrecision(6);
const setMemory = (r, m) => { r.st = round6(m.stability); r.sf = round6(m.stabilityFast); r.d = round6(m.difficulty); };
const daysSince = (t, now) => t ? Math.max(0, (now - t) / DAY) : 0;
// Chance you'd still place it right now, 0 to 1.
const recall = (r, now) => FSRS.forgettingCurve(memory(r), daysSince(r.lt, now));
// Days turn over at 4 am, so "tomorrow" means tomorrow morning and not 24 hours from now.
function dayStart(t, plus) { const d = new Date(t - 4 * 36e5); d.setHours(4, 0, 0, 0); d.setDate(d.getDate() + plus); return d.getTime(); }
// Spread places learned together over nearby days. Fixed per place, so the date shown never wobbles.
function spread(id) { let h = 0; for (let i = 0; i < id.length; i++) h = Math.imul(h, 31) + id.charCodeAt(i) | 0; return 0.93 + (h >>> 0) % 1000 / 1000 * 0.14; }
function gradeFor(it, score, ms = Infinity) {
  if (score < 70) return AGAIN;
  if (it.kind !== "city") return ms < 6000 ? EASY : GOOD; // in or out of the shape: only speed shows how well you know it
  return score >= 95 ? EASY : score >= 80 ? GOOD : HARD;
}
function schedule(r, id, grade, now) {
  const gap = daysSince(r.lt, now), before = r.iv || 0;
  setMemory(r, FSRS.step({ memoryState: r.st ? memory(r) : null, elapsedDays: gap, rating: grade }));
  if (grade === AGAIN) { r.iv = 0; r.dt = now + 6e5; return; } // back within the session, or next time you open Review
  // One lucky tap or a cram session can't send a place months away: past 10 days, the wait only grows with time really spent away.
  const cap = Math.min(MAX_DAYS, Math.max(10, before, gap * 6));
  r.iv = Math.max(1, Math.round(Math.min(FSRS.nextInterval(memory(r), KEEP) * spread(id), cap)));
  r.dt = dayStart(now, r.iv);
}
// Progress from the old fixed 1/3/7/21/60-day steps (r.b = step reached): rebuild the memory by replaying that history.
// Counts, scores and dates already set are kept; places right once so far get a real date instead of "a few questions from now".
const OLD_DAYS = [0, 0, 1, 3, 7, 21, 60];
function upgradeRecord(r, id) {
  if (!r || !r.s || r.st) return;
  const b = r.b || 0, now = r.lt || Date.now(); let m = null;
  const step = (rating, days) => { m = FSRS.step({ memoryState: m, elapsedDays: m ? days : 0, rating }); };
  for (let i = 0; i < Math.min(3, r.s - (r.c || 0)); i++) step(AGAIN, 0.005);
  for (let i = 1; i <= b; i++) step(GOOD, OLD_DAYS[i - 1] || 0.005);
  if (!m) step(AGAIN, 0);
  setMemory(r, m);
  r.lt = now; r.iv = b >= 4 ? Math.max(MASTERED_DAYS, OLD_DAYS[b]) : OLD_DAYS[b];
  if (r.ls < 70) { r.dt = now + 6e5; return; }
  if (b < 2 || !r.dt) { r.iv = Math.max(1, Math.round(Math.min(FSRS.nextInterval(m, KEEP) * spread(id), Math.max(10, r.iv)))); r.dt = dayStart(now, r.iv); delete r.dq; }
}
const inDays = n => n <= 1 ? "tomorrow" : n < 14 ? "in " + n + " days" : n < 60 ? "in " + Math.round(n / 7) + " weeks" : "in " + Math.round(n / 30) + " months";

// Physical places (data/nature.json), grouped for the "Nature to include" filter.
const NAT_GROUPS = [["water", "Seas & gulfs"], ["strait", "Straits & canals"], ["river", "Rivers"], ["lake", "Lakes"], ["desert", "Deserts"], ["mountain", "Mountains"], ["island", "Islands"], ["land", "Capes, plains & more"]];
const NAT_GROUP_OF = { Sea: "water", Gulf: "water", Bay: "water", Strait: "strait", Canal: "strait", Channel: "strait", River: "river", Lake: "lake", Desert: "desert", "Mountain range": "mountain", Mountain: "mountain", Volcano: "mountain", Island: "island", "Island group": "island" };
/* ================= saved state (this browser) ================= */
const LS = "wayfinder_sat_v1";
const DEF = () => ({
  v: 4, q: 0, items: {}, days: {}, daily: {}, best: 0, intro: false, mode: "endless",
  set: { kinds: ["city", "region"], countries: [], depth: "all", nat: [] },
  opt: { base: "sat", borders: "quiz", states: "quiz", labels: "auto", line: true, auto: false, colorStudy: true, dots: true, motion: true },
  learn: { les: {}, test: {}, conf: {}, cur: null }
});
let S = DEF();
function loadState(raw) {
  const s = DEF();
  if (!raw || typeof raw !== "object") return s;
  if (raw.items) { s.items = raw.items; for (const id in s.items) upgradeRecord(s.items[id], id); }
  if (raw.days) s.days = raw.days;
  if (raw.q) s.q = raw.q;
  if (raw.daily) s.daily = raw.daily;
  if (raw.best) s.best = raw.best;
  if (raw.intro) s.intro = true;
  if (raw.mode) s.mode = raw.mode;
  if (raw.set) {
    if (Array.isArray(raw.set.kinds)) s.set.kinds = raw.set.kinds.filter(k => ["city", "region", "country", "nature"].includes(k));
    else if (raw.set.kind) s.set.kinds = raw.set.kind === "both" ? ["city", "region"] : [raw.set.kind];
    if (!s.set.kinds.length) s.set.kinds = ["city", "region"];
    if (Array.isArray(raw.set.countries)) s.set.countries = raw.set.countries;
    if (raw.set.depth) s.set.depth = raw.set.depth;
    if (Array.isArray(raw.set.nat)) s.set.nat = raw.set.nat.filter(g => NAT_GROUPS.some(([k]) => k === g));
  }
  if (raw.opt) Object.assign(s.opt, raw.opt);
  // Borders used to be a plain on/off switch that also showed while guessing. Move those saves over once so
  // nothing with borders in it (country lines, state lines, Esri's names layer) shows before a guess.
  if (typeof s.opt.borders === "boolean") {
    s.opt.borders = s.opt.borders ? "quiz" : "off";
    if (s.opt.states === "all") s.opt.states = "quiz";
    if (s.opt.labels === "always") s.opt.labels = "auto";
  }
  if (raw.learn && typeof raw.learn === "object") for (const k of ["les", "test", "conf"]) if (raw.learn[k] && typeof raw.learn[k] === "object") s.learn[k] = raw.learn[k];
  if (raw.learn && raw.learn.cur) s.learn.cur = raw.learn.cur;
  return s;
}
try {
  const raw = localStorage.getItem(LS), old = JSON.parse(raw);
  // Keep one untouched copy of the progress from before adaptive review timing.
  if (old && old.items && Object.values(old.items).some(r => r.s && !r.st)) try { localStorage.setItem(LS + "_before_fsrs", raw); } catch (e) {}
  S = loadState(old);
} catch (e) { console.error(e); }
let saveT = 0;
function save() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) {} }, 150); }
addEventListener("pagehide", () => { try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) {} });

/* ================= map (starts before the data arrives) ================= */
const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services/";
const EMPTY = { type: "FeatureCollection", features: [] };
const ZW = (a, b, c) => ["interpolate", ["linear"], ["zoom"], 1, a, 4, b, 8, c];
const ZL = (a, b, c, d) => ["interpolate", ["exponential", 1.4], ["zoom"], 1, a, 4, b, 8, c, 12, d];
const FADE = (o, far) => ["interpolate", ["linear"], ["zoom"], 9, o, 12.5, far];
const LINE_LAYOUT = { "line-join": "round", "line-cap": "round" };
const STATUS_COLOR = ["match", ["feature-state", "st"], "mastered", "#43d39a", "learning", "#ffc23d", "struggling", "#ff6b57", "rgba(0,0,0,0)"];
const map = new maplibregl.Map({
  container: "map", center: [15, 25], zoom: isPhone() ? 0.9 : 1.6, maxZoom: 18.5,
  pixelRatio: Math.min(devicePixelRatio || 1, 2), attributionControl: { compact: true }, fadeDuration: 120,
  maxTileCacheSize: 400, dragRotate: false, pitchWithRotate: false, touchPitch: false,
  style: {
    version: 8,
    projection: { type: "globe" },
    sky: { "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 1, 5, 1, 7, 0] },
    sources: {
      sat: { type: "raster", tiles: [ESRI + "World_Imagery/MapServer/tile/{z}/{y}/{x}"], tileSize: 256, maxzoom: 19, attribution: "Imagery © Esri, Maxar, Earthstar Geographics" },
      dark: { type: "raster", tiles: [ESRI + "Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"], tileSize: 256, maxzoom: 16, attribution: "Basemap © Esri" },
      ref: { type: "raster", tiles: [ESRI + "Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"], tileSize: 256, maxzoom: 19, attribution: "Labels © Esri" },
      land: { type: "geojson", data: EMPTY, tolerance: 0.3 },
      countries: { type: "geojson", data: EMPTY, promoteId: "id" },
      regions: { type: "geojson", data: EMPTY, promoteId: "id" },
      bline: { type: "geojson", data: EMPTY, tolerance: 0.3 },
      sline: { type: "geojson", data: EMPTY, tolerance: 0.3 },
      cities: { type: "geojson", data: EMPTY, promoteId: "id" },
      hl: { type: "geojson", data: EMPTY },
      lrn: { type: "geojson", data: EMPTY },
      line: { type: "geojson", data: EMPTY },
      spot: { type: "geojson", data: EMPTY }
    },
    layers: [
      { id: "sat", type: "raster", source: "sat", layout: { visibility: S.opt.base === "sat" ? "visible" : "none" } },
      { id: "dark", type: "raster", source: "dark", layout: { visibility: "none" } },
      // Esri's plain tiles have borders and country names baked in, so while guessing (and in lessons) the
      // plain map is drawn from our own coastlines in the same colors.
      { id: "plain-sea", type: "background", layout: { visibility: S.opt.base === "dark" ? "visible" : "none" }, paint: { "background-color": "#222327" } },
      { id: "plain-land", type: "fill", source: "land", layout: { visibility: "none" }, paint: { "fill-color": "#3f3f41" } },
      { id: "prog-region", type: "fill", source: "regions", layout: { visibility: "none" }, paint: { "fill-color": STATUS_COLOR, "fill-opacity": 0.26 } },
      { id: "prog-country", type: "fill", source: "countries", layout: { visibility: "none" }, paint: { "fill-color": STATUS_COLOR, "fill-opacity": 0.22 } },
      // Borders are drawn as shared-edge meshes: each line once, no coastlines (the imagery shows those),
      // over a soft dark casing so they read on snow, desert and city alike. They fade when zoomed in close,
      // where 1:10m data can't follow the imagery street by street.
      { id: "states-case", type: "line", source: "sline", layout: LINE_LAYOUT, paint: { "line-color": "#000", "line-opacity": FADE(0.22, 0.1), "line-blur": 1, "line-width": ZL(1.4, 2.4, 3.6, 4.4) } },
      { id: "countries-case", type: "line", source: "bline", layout: LINE_LAYOUT, paint: { "line-color": "#000", "line-opacity": FADE(0.32, 0.14), "line-blur": 1.2, "line-width": ZL(2.2, 3.4, 4.8, 6) } },
      { id: "states", type: "line", source: "sline", layout: LINE_LAYOUT, paint: { "line-color": "#f4f7fb", "line-opacity": FADE(0.66, 0.32), "line-width": ZL(0.4, 0.8, 1.35, 1.8) } },
      { id: "countries", type: "line", source: "bline", layout: LINE_LAYOUT, paint: { "line-color": "#fff", "line-opacity": FADE(0.95, 0.45), "line-width": ZL(0.7, 1.45, 2.2, 2.8) } },
      { id: "lrn-fill", type: "fill", source: "lrn", filter: ["in", ["geometry-type"], ["literal", ["Polygon", "MultiPolygon"]]], paint: { "fill-color": ["get", "c"], "fill-opacity": ["get", "o"] } },
      { id: "lrn-line", type: "line", source: "lrn", layout: LINE_LAYOUT, paint: { "line-color": ["get", "lc"], "line-opacity": ["get", "lo"], "line-width": ["interpolate", ["linear"], ["zoom"], 1, ["*", ["get", "w"], 0.6], 5, ["get", "w"], 9, ["*", ["get", "w"], 1.5]] } },
      { id: "spot-line", type: "line", source: "spot", layout: { "line-cap": "round" }, paint: { "line-color": "#4de0d0", "line-width": ZW(2, 2.8, 3.6), "line-dasharray": [2, 1.6] } },
      { id: "hl-fill", type: "fill", source: "hl", filter: ["in", ["geometry-type"], ["literal", ["Polygon", "MultiPolygon"]]], paint: { "fill-color": ["get", "c"], "fill-opacity": 0.2 } },
      { id: "hl-line", type: "line", source: "hl", layout: LINE_LAYOUT, paint: { "line-color": ["get", "c"], "line-width": ZW(["*", 2, ["get", "w"]], ["*", 2.6, ["get", "w"]], ["*", 3.4, ["get", "w"]]) } },
      { id: "ref", type: "raster", source: "ref", layout: { visibility: "none" } },
      { id: "line", type: "line", source: "line", layout: { "line-cap": "round" }, paint: { "line-color": "#fff", "line-width": 2.2, "line-dasharray": [1.5, 2] } },
      { id: "dots", type: "circle", source: "cities", layout: { visibility: "none" }, paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, ["case", ["<=", ["get", "tier"], 1], 2.6, 1.4], 5, ["case", ["<=", ["get", "tier"], 2], 4.5, 3], 10, 6],
        "circle-color": ["match", ["feature-state", "st"], "mastered", "#43d39a", "learning", "#ffc23d", "struggling", "#ff6b57", "#ffffff"],
        "circle-stroke-color": "rgba(0,0,0,.6)", "circle-stroke-width": 1 } }
    ]
  }
});
if (matchMedia("(pointer:fine)").matches) map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
map.touchZoomRotate.disableRotation();
map.keyboard.disableRotation && map.keyboard.disableRotation();
map.on("error", () => {});
map.once("load", () => { const a = document.querySelector(".maplibregl-ctrl-attrib"); if (a) a.classList.remove("maplibregl-compact-show"); });
const mapReady = new Promise(r => map.on("load", r));

/* ================= data ================= */
const ITEMS = [], BYID = new Map(), COUNTRY = new Map(), REGIONS_BY_CO = new Map(), CONT = {};
let countryFeatures = [], regionFeatures = [];
const REGION_TIER1 = new Set(["United States", "Canada", "Australia", "Mexico", "Brazil", "India", "China", "Germany", "Japan", "Italy", "Spain", "France"]);
const REGION_TIER2 = new Set(["Argentina", "Russia", "South Africa", "Turkey", "Indonesia", "Poland", "Ukraine", "Austria", "Switzerland", "Netherlands", "Belgium", "Sweden", "Norway", "Portugal", "New Zealand", "Colombia", "Chile", "Peru", "South Korea", "Nigeria", "Egypt", "Pakistan", "Iran", "Philippines", "Czechia"]);
const CONTINENTS = [["Africa", "Africa"], ["Asia", "Asia"], ["Europe", "Europe"], ["North America", "N. America"], ["South America", "S. America"], ["Oceania", "Oceania"]];
const TFIX = { intendancy: "department", commissiary: "department", "captial district": "capital district" };
const slug = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "");
const norm = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function bboxOf(g) { const [[w, s], [e, n]] = d3.geoBounds(g); return [w, s, e, n]; }
const inBox = (b, [x, y]) => y >= b[1] - 0.01 && y <= b[3] + 0.01 && (b[0] <= b[2] ? x >= b[0] - 0.01 && x <= b[2] + 0.01 : x >= b[0] || x <= b[2]);
function boundsLL(b) { let [w, s, e, n] = b; if (w > e) e += 360; return [[w, s], [e, n]]; }
function polysOf(g) { return g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []; }

function buildData(D) {
  Object.assign(CONT, D.cont);
  if (D.borders) D.countries = D.regions = D.borders; // one shared topology since v4 data
  countryFeatures = topojson.feature(D.countries, D.countries.objects.countries).features;
  regionFeatures = topojson.feature(D.regions, D.regions.objects.regions).features;
  const nb = topojson.neighbors(D.countries.objects.countries.geometries);
  countryFeatures.forEach((f, i) => {
    const n = f.properties.n;
    const polys = polysOf(f.geometry).map(c => { const g = { type: "Polygon", coordinates: c }; return { g, a: d3.geoArea(g), c: d3.geoCentroid(g) }; }).sort((a, b) => b.a - a.a);
    const top = polys[0];
    const keep = top ? polys.filter(p => p === top || (p.a >= top.a * 0.06 && d3.geoDistance(p.c, top.c) * R_EARTH < 2200)) : [];
    const main = keep.length ? bboxOf({ type: "MultiPolygon", coordinates: keep.map(p => p.g.coordinates) }) : bboxOf(f);
    const areaKm = d3.geoArea(f) * R_EARTH * R_EARTH;
    const c = { f, n, main, box: bboxOf(f), area: areaKm, cont: CONT[n] || "Other", K: Math.max(60, Math.min(600, Math.sqrt(areaKm) * 0.2)), nb: nb[i].map(j => countryFeatures[j].properties.n) };
    COUNTRY.set(n, c);
    f.properties.id = "k-" + slug(n);
    if (c.cont !== "Antarctica" && c.cont !== "Other") {
      const it = { id: f.properties.id, kind: "country", n, co: n, f, box: c.box, tier: areaKm > 6e5 ? 1 : areaKm > 1.2e5 ? 2 : areaKm > 2e4 ? 3 : 4, small: areaKm < 2.5e4 };
      f.item = it; ITEMS.push(it); BYID.set(it.id, it);
    }
  });
  for (const f of regionFeatures) {
    const co = f.properties.co;
    if (!REGIONS_BY_CO.has(co)) REGIONS_BY_CO.set(co, []);
    REGIONS_BY_CO.get(co).push(f);
    const t = (f.properties.t || "region").toLowerCase();
    const id = "r-" + slug(co) + "-" + slug(f.properties.n);
    f.properties.id = id;
    f.box = bboxOf(f);
    if (BYID.has(id)) { f.item = BYID.get(id); continue; }
    const it = { id, kind: "region", n: f.properties.n, co, t: TFIX[t] || t, f, box: f.box, tier: REGION_TIER1.has(co) ? 1 : REGION_TIER2.has(co) ? 2 : 3 };
    f.item = it; ITEMS.push(it); BYID.set(id, it);
  }
  const rnb = topojson.neighbors(D.regions.objects.regions.geometries);
  regionFeatures.forEach((f, i) => { const it = f.item, s = new Set(it.nb || []); for (const j of rnb[i]) { const o = regionFeatures[j].item; if (o && o !== it) s.add(o); } it.nb = [...s]; });
  const cityFeats = [];
  for (const [n, co, a1, lat, lon, pop, tier, cap] of D.cities) {
    const id = "c-" + slug(co) + "-" + slug(n);
    if (BYID.has(id)) continue;
    const it = { id, kind: "city", n, co, a1, lat, lon, pop, tier, cap };
    ITEMS.push(it); BYID.set(id, it);
    cityFeats.push({ type: "Feature", geometry: { type: "Point", coordinates: [lon, lat] }, properties: { id, tier } });
  }
  return { cityFeats };
}
const countryAt = ll => { for (const f of countryFeatures) if (inBox(COUNTRY.get(f.properties.n).box, ll) && d3.geoContains(f, ll)) return f; return null; };
const regionAt = (ll, co) => { for (const f of (co ? REGIONS_BY_CO.get(co) || [] : regionFeatures)) if (inBox(f.box, ll) && d3.geoContains(f, ll)) return f; return null; };
function distToShape(f, ll) {
  if (!f.verts) { f.verts = []; const walk = c => typeof c[0] === "number" ? f.verts.push(c) : c.forEach(walk); walk(f.geometry.coordinates); }
  let m = Infinity; for (const v of f.verts) { const d = d3.geoDistance(v, ll); if (d < m) m = d; } return m * R_EARTH;
}
// Nature: rivers are lines, peaks and capes are points, the rest are outlines.
let NAT_SETS = [];
function buildNature(N) {
  NAT_SETS = N.sets.map(n => ({ n, items: [] }));
  for (const [n, t, tier, si, hook, geometry] of N.items) {
    const g = NAT_GROUP_OF[t] || "land", id = "n-" + slug(t) + "-" + slug(n), f = { type: "Feature", geometry, properties: { n } };
    const area = geometry.type === "MultiPolygon" ? d3.geoArea(f) * R_EARTH * R_EARTH : 0;
    const it = { id, kind: "nature", n, co: NAT_GROUPS.find(x => x[0] === g)[1], g, t, tier, hook, f, box: bboxOf(f), area, line: geometry.type === "MultiLineString", set: si };
    it.dot = !it.line && area < 3000; // too small to see as a shape from far out
    f.item = it; ITEMS.push(it); BYID.set(id, it); NAT_SETS[si].items.push(it);
  }
}
// Distance in km from a tap to a nature place (0 = inside its outline).
function natDist(it, ll) {
  const g = it.f.geometry;
  if (g.type === "Point") return d3.geoDistance(g.coordinates, ll) * R_EARTH;
  if (!it.line && d3.geoContains(it.f, ll)) return 0;
  const k = Math.cos(ll[1] * Math.PI / 180); let bd = Infinity, bx = 0, by = 0;
  const rel = p => [((p[0] - ll[0] + 540) % 360 - 180) * k, p[1] - ll[1]];
  const run = c => {
    if (typeof c[0][0] !== "number") return c.forEach(run);
    let a = rel(c[0]);
    for (let i = 1; i < c.length; i++) {
      const b = rel(c[i]), dx = b[0] - a[0], dy = b[1] - a[1], q = Math.abs(dx) > 180 * k ? 0 : Math.max(0, Math.min(1, -(a[0] * dx + a[1] * dy) / (dx * dx + dy * dy || 1)));
      const x = a[0] + q * dx, y = a[1] + q * dy, d = x * x + y * y; if (d < bd) { bd = d; bx = x; by = y; }
      a = b;
    }
  };
  run(g.coordinates);
  return d3.geoDistance(ll, [ll[0] + bx / (k || 1), ll[1] + by]) * R_EARTH;
}
const natTol = it => it.line || it.dot ? 35 : 20; // km from the shore, bank or peak that still counts as right on it
function natAt(ll, list) { // the closest of these places to a tap, the smallest one when it is inside several
  let best = null, bd = Infinity;
  for (const it of list) { const d = natDist(it, ll); if (d > (it.line || it.dot ? natTol(it) : 0)) continue; if (d < bd || (d === bd && it.area < best.area)) { bd = d; best = it; } }
  return best;
}
const ptOf = it => it.kind === "city" ? [it.lon, it.lat] : d3.geoCentroid(it.f);

/* ================= map helpers ================= */
const mkEl = (cls, html) => { const d = document.createElement("div"); d.className = cls; if (html) d.innerHTML = html; return d; };
const PIN_SVG = '<svg viewBox="0 0 30 40" width="30" height="40"><path d="M15 39s13-13.4 13-23.5A13 13 0 0 0 2 15.5C2 25.6 15 39 15 39Z" fill="#ff5a36" stroke="#fff" stroke-width="2.5"/><circle cx="15" cy="15.5" r="4.5" fill="#fff"/></svg>';
const G = {
  pin: null, marks: [],
  src(id, data) { const s = map.getSource(id); if (s) s.setData(data); },
  clear() { if (this.pin) this.pin.remove(); this.pin = null; this.marks.forEach(m => m.remove()); this.marks = []; this.src("hl", EMPTY); this.src("line", EMPTY); },
  setPin(ll) {
    if (this.pin) { this.pin.setLngLat(ll); return; }
    this.pin = new maplibregl.Marker({ element: mkEl("pin", PIN_SVG), anchor: "bottom", draggable: true }).setLngLat(ll).addTo(map);
    this.pin.on("dragend", () => { if (Q && !Q.done) { const p = this.pin.getLngLat().wrap(); Q.guess = [p.lng, p.lat]; } });
  },
  mark(ll, label, hint) {
    const el = mkEl("ans", "<span class='dot" + (hint ? " hint" : "") + "'></span>" + (label ? "<span class='tip'>" + esc(label) + "</span>" : ""));
    this.marks.push(new maplibregl.Marker({ element: el, anchor: "left", offset: [-11, 0] }).setLngLat(ll).addTo(map));
  },
  shapes(list) { this.src("hl", { type: "FeatureCollection", features: list.map(([f, c]) => ({ type: "Feature", geometry: f.geometry, properties: { c, w: f.geometry.type === "MultiLineString" ? 1.7 : 1 } })) }); }, // rivers need a bolder line
  line(a, b) {
    if (!S.opt.line) return;
    const ip = d3.geoInterpolate(a, b), pts = []; for (let i = 0; i <= 64; i++) pts.push(ip(i / 64));
    this.src("line", { type: "Feature", geometry: { type: "LineString", coordinates: pts } });
  },
  pad() { const p = isPhone(); const top = $("top").getBoundingClientRect().bottom + 16, bot = innerHeight - $("bar").getBoundingClientRect().top + 16; return { top: Math.max(top, 60), bottom: Math.max(bot, 60), left: p ? 20 : 40, right: p ? 20 : 70 }; },
  fitLL(b, ms = 1300, maxZoom = 16, padOver = null) {
    // On the globe, fitBounds ignores maxZoom, so clamp it here and center the bounds in the open area.
    try {
      const p = Object.assign(this.pad(), padOver), cam = map.cameraForBounds(b, { padding: p });
      if (cam && isFinite(cam.zoom) && cam.zoom > maxZoom) {
        const lb = b instanceof maplibregl.LngLatBounds ? b : new maplibregl.LngLatBounds(b[0], b[1]);
        map.flyTo({ center: lb.getCenter(), zoom: maxZoom, offset: [(p.left - p.right) / 2, (p.top - p.bottom) / 2], duration: dur(ms), essential: true });
        return;
      }
      map.fitBounds(b, { padding: p, duration: dur(ms), maxZoom, essential: true });
    }
    catch (e) { map.fitBounds(b, { duration: dur(ms), maxZoom }); }
  },
  ensure(pts) {
    const bnd = map.getBounds(); if (pts.every(p => bnd.contains(p))) return;
    const lb = new maplibregl.LngLatBounds(pts[0], pts[0]); pts.forEach(p => lb.extend(p));
    this.fitLL(lb, 900, Math.max(map.getZoom(), 3));
  },
  pxPerKm(ll) { const a = map.project(ll), b = map.project([ll.lng + 0.01, ll.lat]); return Math.hypot(b.x - a.x, b.y - a.y) / (1.1132 * Math.cos(ll.lat * Math.PI / 180)); }
};
function vis(id, on) { for (const l of [id, id + "-case"]) if (map.getLayer(l)) map.setLayoutProperty(l, "visibility", on ? "visible" : "none"); }
function filt(id, f) { for (const l of [id, id + "-case"]) if (map.getLayer(l)) map.setFilter(l, f); }
// names: whether place names may show now, which decides between Esri's plain tiles and our blank ones.
let landT = null, landDrawn = false;
function applyBase(names) {
  const plain = S.opt.base === "dark", blank = plain && !names;
  if (blank && !landDrawn && landT) { landDrawn = true; G.src("land", { type: "Feature", properties: {}, geometry: topojson.merge(landT, landT.objects.countries.geometries) }); }
  vis("sat", !plain); vis("dark", plain && !blank); vis("plain-sea", blank); vis("plain-land", blank);
}
function applyLayers() {
  if (!map.getLayer("states")) return;
  if (mode === "learn") return lLayers();
  const open = mode === "study" || !Q || Q.done; // nothing left to give away: borders may show
  vis("countries", S.opt.borders === "all" || (S.opt.borders === "quiz" && open));
  const st = S.opt.states, co = mode === "study" ? null : Q && Q.done && Q.item.kind !== "country" && Q.item.kind !== "nature" ? Q.item.co : null;
  if (st === "off" || (st === "quiz" && mode !== "study" && !co)) vis("states", false);
  else { vis("states", true); filt("states", st === "quiz" && mode !== "study" ? ["==", ["get", "co"], co] : null); }
  const showNames = S.opt.labels === "always" || (S.opt.labels === "auto" && (mode === "study" || (Q && Q.done)));
  vis("ref", showNames); applyBase(showNames);
  const study = mode === "study";
  vis("dots", study && S.opt.dots);
  vis("prog-region", study && S.opt.colorStudy); vis("prog-country", study && S.opt.colorStudy && S.set.kinds.includes("country"));
}
function paintProgress() {
  for (const it of ITEMS) {
    if (it.kind === "nature") continue;
    const src = it.kind === "city" ? "cities" : it.kind === "region" ? "regions" : "countries";
    const st = status(rec(it.id));
    try { map.setFeatureState({ source: src, id: it.id }, { st }); } catch (e) {}
  }
}

/* ================= learning engine ================= */
const rec = id => S.items[id];
const isDue = (r, now) => r && ((r.dq != null && S.q >= r.dq) || (r.dt && now >= r.dt));
function status(r) { if (!r || !r.s) return "new"; if (r.iv >= MASTERED_DAYS) return "mastered"; if (r.ls < 40) return "struggling"; return "learning"; }
const DEPTH = { major: 2, large: 3, all: 9 };
function inScope(it) {
  if (!S.set.kinds.includes(it.kind)) return false;
  if (it.kind === "nature") return (!S.set.nat.length || S.set.nat.includes(it.g)) && (!S.set.countries.length || S.set.kinds.length === 1); // a country filter leaves nature out, unless nature is all you play
  if (S.set.countries.length && !S.set.countries.includes(it.co)) return false;
  if (it.kind === "city" && it.tier > DEPTH[S.set.depth || "all"]) return false;
  return true;
}
const recent = [], rnd = a => a[Math.floor(Math.random() * a.length)];
function weakness(it) { const r = rec(it.id); return (100 - (r.ls ?? 0)) / 20 + r.d - Math.log2(1 + r.iv); }
const isWeak = it => { const r = rec(it.id); return r && r.s && (r.ls < 70 || r.m > 0 && r.iv < 7); };
// Asking again hours after a right answer teaches almost nothing, so weak spots rest for half a day first.
const weakReady = (it, now) => isWeak(it) && (rec(it.id).ls < 70 || now - rec(it.id).lt > DAY / 2);
// Endless only ever asks places you haven't been asked yet, easiest first.
// Spaced review lives in its own Review mode, never mixed in here.
function pickEndless() {
  const pool = ITEMS.filter(inScope); if (!pool.length) return null;
  const notRecent = it => !recent.includes(it.id);
  const unseen = pool.filter(it => !rec(it.id));
  if (unseen.length) {
    const kind = rnd([...new Set(unseen.map(i => i.kind))]), ofKind = unseen.filter(i => i.kind === kind);
    const minTier = Math.min(...ofKind.map(i => i.tier));
    return rnd(ofKind.filter(i => i.tier <= minTier + (Math.random() < 0.25 ? 1 : 0)));
  }
  // Every place here has been asked once: keep going with a random one.
  const fresh = pool.filter(notRecent);
  return rnd(fresh.length ? fresh : pool);
}
const dueList = now => ITEMS.filter(it => inScope(it) && isDue(rec(it.id), now));
// Review: fresh misses first, then whatever you are closest to forgetting, then weak spots.
function pickReview() {
  const now = Date.now(), notRecent = it => !recent.includes(it.id);
  const urgency = r => r.ls < 70 ? -1 : recall(r, now);
  const due = dueList(now).filter(notRecent).map(it => ({ it, u: urgency(rec(it.id)) })).sort((a, b) => a.u - b.u);
  if (due.length) return { it: due[0].it, why: "due" };
  const weak = ITEMS.filter(it => inScope(it) && weakReady(it, now) && notRecent(it)).sort((a, b) => weakness(b) - weakness(a));
  if (weak.length) return { it: rnd(weak.slice(0, 5)), why: "weak" };
  const any = ITEMS.filter(it => inScope(it) && (isDue(rec(it.id), now) || weakReady(it, now)));
  return any.length ? { it: rnd(any), why: "due" } : null;
}
// How many places come due on each of the next n days (index 0 is today, overdue included).
function forecast(pool, n) {
  const out = Array(n).fill(0), t0 = dayStart(Date.now(), 0);
  for (const it of pool) { const r = rec(it.id); if (!r || !r.dt) continue; const d = Math.max(0, Math.round((dayStart(r.dt, 0) - t0) / DAY)); if (d < n) out[d]++; }
  return out;
}
function learn(it, score, grade = gradeFor(it, score)) {
  const now = Date.now(), r = S.items[it.id] || (S.items[it.id] = { s: 0, c: 0, m: 0 });
  schedule(r, it.id, grade, now);
  S.q++; r.s++; r.ls = score; r.lt = now; delete r.dq;
  if (score >= 70) r.c++;
  else { if (score < 40) r.m++; r.dq = S.q + (score < 40 ? 3 : 4); }
  const day = S.days[localDate(now)] || (S.days[localDate(now)] = { n: 0, sum: 0, ok: 0 });
  day.n++; day.sum += score; if (score >= 70) day.ok++;
  recent.push(it.id); if (recent.length > 6) recent.shift();
  save();
}

/* ================= daily 5 ================= */
function seeded(str) { let h = 1779033703 ^ str.length; for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } return () => { h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; }
function dailyItems(date) {
  const r = seeded("wayfinder-" + date), pick = a => a[Math.floor(r() * a.length)];
  const cities = ITEMS.filter(i => i.kind === "city" && i.tier <= 2).sort((a, b) => a.id < b.id ? -1 : 1);
  const regions = ITEMS.filter(i => i.kind === "region" && i.tier <= 2).sort((a, b) => a.id < b.id ? -1 : 1);
  const out = [], used = new Set();
  const take = (pool, n) => { let guard = 0; while (n > 0 && guard++ < 500) { const it = pick(pool); if (used.has(it.co)) continue; used.add(it.co); out.push(it); n--; } };
  take(cities, 3); take(regions, 2);
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
const today = () => localDate();
function dailyState() { const d = today(); return S.daily[d] || (S.daily[d] = { sc: [] }); }
const dailyDone = (d = today()) => S.daily[d] && S.daily[d].sc.length >= 5;
function dailyStreak() { let n = 0, t = Date.now(); if (!dailyDone(localDate(t))) t -= DAY; while (dailyDone(localDate(t))) { n++; t -= DAY; } return n; }
function playStreak() { let n = 0, t = Date.now(); if (!S.days[localDate(t)]) t -= DAY; while (S.days[localDate(t)]) { n++; t -= DAY; } return n; }

/* ================= game ================= */
let mode = "endless", reviewWhy = "due", Q = null, session = { n: 0, sum: 0, streak: 0 }, autoT = 0, DATA_OK = false, dirtyScope = false;
const MODE_NAME = { endless: "Endless", review: "Review", daily: "Daily 5", study: "Study map", learn: "Learn" };
const KIND_WORD = { city: "City", region: "State / province", country: "Country", nature: "Nature" };
// The camera must never hint at the answer while a question is open: each new
// question returns to the same fixed whole-globe view. It never depends on the
// answer, or on the last answer (which is often in the same country).
const HOME = [15, 20], WORLD_ZOOM = () => isPhone() ? 0.9 : 1.6;
function neutralView(ms) {
  const z = WORLD_ZOOM(), c = map.getCenter();
  if (Math.abs(map.getZoom() - z) < 0.05 && Math.abs(c.lat - HOME[1]) < 0.5 && Math.abs(((c.lng - HOME[0] + 540) % 360) - 180) < 0.5) return;
  map.flyTo({ center: HOME, zoom: z, bearing: 0, pitch: 0, duration: dur(ms), essential: true });
}
// After a guess, bring the answer (and your pin) into a useful close view. If you
// were already zoomed in with both on screen, leave the camera alone.
function revealView(pts, it) {
  const bnd = map.getBounds();
  if (map.getZoom() >= 3 && pts.every(p => bnd.contains(p))) return;
  const lb = new maplibregl.LngLatBounds(pts[0], pts[0]); pts.forEach(p => lb.extend(p));
  G.fitLL(lb, 1200, it.kind === "city" ? 8 : it.dot ? 7 : 6);
}
function answerPts(it) {
  if (it.kind === "city") return [[it.lon, it.lat]];
  const [[w, s], [e, n]] = boundsLL(it.box); return [[w, s], [e, n]];
}
// Long, multi-part messages (lesson hooks, facts, memory tips) get a stacked layout on phones:
// text across the full width, buttons in a row underneath, and the text capped at a few lines with
// a "More" toggle so the map stays visible. The open/closed choice sticks across screens.
let msgOpen = false;
function setMsg(html) {
  const m = $("msg"), bar = $("bar");
  m.innerHTML = html;
  bar.classList.toggle("rich", /class='(hook|facts|tipq|spot|spotq|nmq)'/.test(html) || m.textContent.length > 90);
  bar.classList.toggle("long", m.textContent.length > 150);
  fitMsg();
}
function fitMsg() {
  const m = $("msg"), bar = $("bar");
  m.querySelector(".more")?.remove(); m.querySelector(".lastv")?.classList.remove("lastv"); m.removeAttribute("aria-expanded");
  bar.classList.remove("clip", "fold");
  if (!isPhone() || !bar.classList.contains("rich")) return;
  // Folded: the memory hook stays whole, each line of facts shrinks to one line.
  bar.classList.add("fold");
  // With a "Spot it" tip, the facts hide entirely until More.
  const over = el => el.scrollHeight > el.clientHeight + 2;
  if (!over(m) && !m.querySelector(".spot ~ .facts, .nmq ~ .facts") && ![...m.querySelectorAll(".facts")].some(over)) { bar.classList.remove("fold"); return; }
  bar.classList.add("clip");
  if (msgOpen) bar.classList.remove("fold");
  // The toggle sits inline after the last visible line, so it never costs a line of its own.
  const vis = [...m.children].filter(el => el.offsetParent !== null && el.tagName !== "BUTTON");
  // A folded line of facts would clip it, so there it pins to the line's right end instead.
  const last = vis[vis.length - 1] || m, pin = !msgOpen && last.classList.contains("facts");
  if (pin) last.classList.add("lastv");
  (pin ? m : last).insertAdjacentHTML("beforeend", " <span class='more" + (pin ? " pin" : "") + "'>" + (msgOpen ? "Less" : "More") + "</span>");
  m.setAttribute("aria-expanded", msgOpen);
}
function setBar({ msg, go, goOn = true, hint = false, skip = false, score = null }) {
  setMsg(msg);
  $("goBtn").textContent = go; $("goBtn").disabled = !goOn; $("goBtn").hidden = !go;
  $("hintBtn").hidden = !hint; $("hintBtn").disabled = Q && Q.hint;
  $("skipBtn").hidden = !skip;
  if (score == null) $("score").hidden = true;
  else {
    $("score").hidden = false; $("scoreN").textContent = score;
    const col = score >= 70 ? "var(--good)" : score >= 40 ? "var(--mid)" : "var(--bad)";
    const ring = $("ring"); ring.style.stroke = col; ring.style.strokeDashoffset = 157.1;
    requestAnimationFrame(() => requestAnimationFrame(() => { ring.style.strokeDashoffset = 157.1 * (1 - score / 100); }));
  }
}
function showCard(it, tagText, tagCls) {
  $("card").hidden = false; $("searchWrap").hidden = true;
  $("qtag").textContent = tagText; $("qtag").className = "tag " + tagCls; $("qtag").hidden = !tagText;
  $("qkind").textContent = it.kind === "city" ? (it.cap === 1 ? "Capital city" : "City") : it.kind === "region" || it.kind === "nature" ? it.t : "Country";
  $("qname").textContent = it.n;
  $("qsub").textContent = it.kind === "country" ? "Somewhere in " + (COUNTRY.get(it.n).cont) : it.kind === "nature" ? "Anywhere in the world" : it.co;
  const dd = $("dailyDots");
  if (mode === "daily") { const ds = dailyState(); dd.hidden = false; dd.innerHTML = [0, 1, 2, 3, 4].map(i => "<i" + (i < ds.sc.length ? " style='background:" + scoreCol(ds.sc[i]) + "'" : i === ds.sc.length ? " class='cur'" : "") + "></i>").join(""); }
  else dd.hidden = true;
}
const pct = p => Math.round(100 * p) + "%";
const scoreCol = s => s >= 70 ? "var(--good)" : s >= 40 ? "var(--mid)" : "var(--bad)";
function nextQuestion() {
  clearTimeout(autoT);
  G.clear(); spotHide();
  let it;
  if (mode === "daily") {
    const ds = dailyState();
    if (ds.sc.length >= 5) { Q = null; applyLayers(); $("card").hidden = true; setBar({ msg: "<strong>Today's Daily 5 is done.</strong> " + ds.sc.reduce((a, b) => a + b, 0) + " / 500. A new set unlocks at midnight.", go: "See results" }); hud(); return; }
    it = dailyItems(today())[ds.sc.length];
  } else if (mode === "review") { const p = pickReview(); it = p && p.it; if (p) reviewWhy = p.why; }
  else it = pickEndless();
  if (!it) {
    Q = null; $("card").hidden = true; applyLayers();
    setBar(mode === "review"
      ? { msg: "<strong>All caught up.</strong> Nothing is due for review here." + nextUp(), go: "Play Endless" }
      : { msg: "<strong>Nothing to quiz with these settings.</strong> Open the menu to pick what to play.", go: "Open menu" });
    hud(); return;
  }
  Q = { item: it, guess: null, done: false, hint: false, t0: Date.now() };
  const r = rec(it.id);
  if (mode === "daily") showCard(it, "Round " + (dailyState().sc.length + 1) + " of 5", "daily");
  else if (mode === "review") showCard(it, r.ls < 70 ? "Missed last time" : reviewWhy === "weak" ? "Weak spot" : "Review", r.ls < 70 ? "miss" : "rev");
  else showCard(it, !r ? "New" : "", "new");
  setBar({ msg: isPhone() ? "Tap the globe to drop your pin" : "Click the globe to drop your pin. Zoom in for precision.", go: "Guess", goOn: false, hint: true, skip: true });
  applyLayers();
  neutralView(1100);
  hud();
}
function nextUp() {
  const f = forecast(ITEMS.filter(inScope), 60), d = f.findIndex((n, i) => i && n);
  return d > 0 ? " Next up: " + plural(f[d], "place") + " " + inDays(d) + "." : " Places you play come back just before you'd forget them.";
}
function placePin(ll) {
  if (!Q || Q.done) return;
  Q.guess = [ll.lng, ll.lat];
  G.setPin([ll.lng, ll.lat]);
  $("goBtn").disabled = false;
  setMsg("Drag the pin or tap again to move it, then <strong>Guess</strong>.");
}
function scoreFor(it, g) {
  if (it.kind === "nature") { const dist = natDist(it, g), over = dist - natTol(it), K = Math.max(220, Math.min(500, Math.sqrt(it.area) * 0.4)); return { dist, inside: over <= 0, score: over <= 0 ? 100 : Math.round(90 * Math.exp(-over / K)) }; }
  if (it.kind === "city") { const dist = d3.geoDistance(g, [it.lon, it.lat]) * R_EARTH, K = (COUNTRY.get(it.co) || { K: 200 }).K; return { dist, score: Math.round(100 * Math.exp(-Math.max(0, dist - 15) / K)) }; }
  if (it.kind === "region") { const K = (COUNTRY.get(it.co) || { K: 200 }).K, inside = d3.geoContains(it.f, g), dist = inside ? 0 : distToShape(it.f, g); return { dist, inside, score: inside ? 100 : Math.round(60 * Math.exp(-dist / (0.5 * K))) }; }
  const inside = d3.geoContains(it.f, g), dist = inside ? 0 : distToShape(it.f, g);
  if (inside || (it.small && dist < 40)) return { dist, inside: true, score: 100 };
  return { dist, inside: false, score: Math.round(70 * Math.exp(-dist / (it.small ? 250 : 350))) };
}
const WORD = s => s >= 95 ? "Perfect" : s >= 85 ? "Excellent" : s >= 70 ? "Good" : s >= 40 ? "Close" : s > 0 ? "Miss" : "Missed";
function guess(giveUp) {
  if (!Q || Q.done) return;
  const it = Q.item, g = Q.guess;
  let res = giveUp || !g ? { score: 0, dist: null } : scoreFor(it, g);
  if (Q.hint && res.score > 60) res.score = 60;
  Q.done = true; Q.score = res.score;
  learn(it, res.score, gradeFor(it, res.score, Date.now() - Q.t0));
  session.n++; session.sum += res.score; session.streak = res.score >= 70 ? session.streak + 1 : 0;
  if (session.streak > S.best) S.best = session.streak;
  if (mode === "daily") { dailyState().sc.push(res.score); save(); }
  reveal(it, g, res);
}
function reveal(it, g, res) {
  const pts = g ? [g] : [];
  let head;
  if (it.kind === "city") {
    const at = [it.lon, it.lat]; pts.push(at);
    if (g) G.line(g, at);
    G.mark(at, it.n);
    head = res.dist == null ? "<strong>" + esc(it.n) + "</strong> is here" : res.dist < 15 ? "Right on <strong>" + esc(it.n) + "</strong>" : "<strong>" + esc(it.n) + "</strong> is " + fmtKm(res.dist) + " away";
    if (it.a1 && it.a1 !== it.n) head += ", in " + esc(it.a1);
  } else if (it.kind === "nature") {
    const tapped = g && !res.inside ? natAt(g, ITEMS.filter(x => x.kind === "nature" && x.g === it.g && x !== it)) : null;
    G.shapes(tapped ? [[tapped.f, "#ff6b57"], [it.f, "#43d39a"]] : [[it.f, "#43d39a"]]);
    G.mark(labelPt(it), it.n);
    pts.push(...answerPts(it));
    head = res.inside ? "Right on <strong>" + esc(it.n) + "</strong>" : (tapped ? "You picked " + esc(tapped.n) + ". " : "") + "<strong>" + esc(it.n) + "</strong> is " + (res.dist == null ? "highlighted" : fmtKm(res.dist) + " away");
  } else {
    const tapped = g ? (it.kind === "region" ? regionAt(g) : countryAt(g)) : null;
    if (tapped && tapped !== it.f && it.kind === "region" && tapped.properties.co === it.co) noteConfusion(it, tapped.item);
    G.shapes(tapped && tapped !== it.f ? [[tapped, "#ff6b57"], [it.f, "#43d39a"]] : [[it.f, "#43d39a"]]);
    const [[w, s], [e, n]] = boundsLL(it.box); pts.push([w, s], [e, n]);
    if (res.inside) head = "Inside <strong>" + esc(it.n) + "</strong>";
    else {
      head = tapped ? "You picked " + esc(tapped.properties.n) + (it.kind === "region" && tapped.properties.co !== it.co ? " (" + esc(tapped.properties.co) + ")" : "") + ". " : "";
      head += "<strong>" + esc(it.n) + "</strong> is " + (res.dist == null ? "highlighted" : fmtKm(res.dist) + " away");
    }
    if (it.kind === "country" && !g) { /* nothing */ }
  }
  const r = rec(it.id);
  const inRev = mode === "review";
  const next = res.score >= 70 ? "Next review " + inDays(r.iv) + "." : inRev ? "Comes back in a few questions." : "Added to Review.";
  const capped = Q.hint ? " Hint used, max 60." : "";
  const last = mode === "daily" && dailyState().sc.length >= 5;
  if (res.score < 70) pts.push(...spotShow(it));
  setBar({ msg: head + ".<span class='sm'>" + WORD(res.score) + ". " + (mode === "daily" ? "" : next) + capped + "</span>" + (res.score < 70 || it.kind === "nature" ? quizTip(it) : "") + nameHtml(it), go: last ? "See results" : "Next", score: res.score });
  applyLayers();
  revealView(pts, it);
  hud();
  $("goBtn").focus({ preventScroll: true });
  if (S.opt.auto && res.score >= 70 && mode !== "daily") autoT = setTimeout(() => { if (Q && Q.done) nextQuestion(); }, 1800);
}
function useHint() {
  if (!Q || Q.done || Q.hint) return;
  Q.hint = true; $("hintBtn").disabled = true;
  const it = Q.item, c = COUNTRY.get(it.co);
  let txt;
  if (it.kind === "nature") txt = esc(it.hook);
  else if (it.kind === "city") {
    const f = regionAt([it.lon, it.lat], it.co);
    if (f) { G.shapes([[f, "#ffc23d"]]); txt = "It's somewhere in <strong>" + esc(f.properties.n) + "</strong>."; G.fitLL(boundsLL(f.box), 900, 9); }
    else txt = "It's in the <strong>" + compass([it.lon, it.lat], c) + "</strong> of " + esc(it.co) + ".";
  } else if (it.kind === "region") {
    const big = ITEMS.filter(x => x.kind === "city" && x.co === it.co && x.a1 === it.n && norm(x.n) !== norm(it.n)).sort((a, b) => b.pop - a.pop)[0];
    if (big) { G.mark([big.lon, big.lat], big.n, true); txt = "Its largest city is <strong>" + esc(big.n) + "</strong> (marked)."; }
    else txt = "It's in the <strong>" + compass(d3.geoCentroid(it.f), c) + "</strong> of " + esc(it.co) + ".";
  } else {
    const nb = COUNTRY.get(it.n).nb.filter(n => n !== it.n);
    txt = nb.length ? "It borders <strong>" + nb.slice(0, 4).map(esc).join(", ") + "</strong>" + (nb.length > 4 ? " and " + (nb.length - 4) + " more" : "") + "." : "It's an <strong>island nation</strong> with no land borders.";
  }
  setMsg("Hint: " + txt + "<span class='sm'>Max score is now 60.</span>");
}
function compass(p, c) {
  if (!c) return "middle";
  const [[w, s], [e, n]] = boundsLL(c.main); let x = p[0]; if (x < w) x += 360;
  const fx = (x - w) / (e - w || 1), fy = (p[1] - s) / (n - s || 1);
  const ns = fy > 0.62 ? "north" : fy < 0.38 ? "south" : "", ew = fx > 0.62 ? "east" : fx < 0.38 ? "west" : "";
  return ns && ew ? ns + "-" + ew : ns || ew || "middle";
}
function onGo() {
  if (mode === "learn") return lGo();
  if (mode === "study") { if (studySel) studySel.kind === "nature" ? practiceNature(studySel.g) : practiceCountry(studySel.co); return; }
  if (!Q) {
    if (mode === "daily") return dailySummary();
    if (mode === "review") return setMode("endless");
    return openSheet("play");
  }
  if (!Q.done) { if (Q.guess) guess(false); return; }
  if (mode === "daily" && dailyState().sc.length >= 5) { Q = null; G.clear(); $("card").hidden = true; dailySummary(); nextQuestion(); return; }
  nextQuestion();
}
function hud() {
  const now = Date.now(), pool = ITEMS.filter(inScope);
  const due = pool.filter(it => isDue(rec(it.id), now)).length, mastered = pool.filter(it => status(rec(it.id)) === "mastered").length;
  const st = $("streak");
  if (session.streak >= 2 && mode !== "study") { st.hidden = false; st.textContent = "🔥" + session.streak; st.title = session.streak + " good answers in a row"; } else st.hidden = true;
  $("modeName").textContent = MODE_NAME[mode];
  const s = $("stats");
  if (mode === "study" || mode === "learn" || !DATA_OK) { s.hidden = true; return; }
  s.hidden = false;
  s.innerHTML = "<b>" + session.n + "</b> answered · avg <b>" + (session.n ? Math.round(session.sum / session.n) : "–") + "</b><br><b>" + due + "</b> due · <b>" + mastered.toLocaleString() + "</b> of " + pool.length.toLocaleString() + " mastered";
}

/* ================= study ================= */
let studySel = null;
function studyClick(e) {
  const ll = e.lngLat.wrap(), p = [ll.lng, ll.lat];
  let best = null;
  if (S.opt.dots) {
    const b = 14, fs = map.queryRenderedFeatures([[e.point.x - b, e.point.y - b], [e.point.x + b, e.point.y + b]], { layers: ["dots"] });
    let bd = Infinity;
    for (const f of fs) { const q = map.project(f.geometry.coordinates), d = Math.hypot(q.x - e.point.x, q.y - e.point.y); if (d < bd) { bd = d; best = BYID.get(f.properties.id); } }
  } else {
    const k = G.pxPerKm(ll); let bd = Infinity;
    for (const it of ITEMS) if (it.kind === "city") { const d = d3.geoDistance(p, [it.lon, it.lat]) * R_EARTH * k; if (d < bd) { bd = d; best = it; } }
    if (bd > 18) best = null;
  }
  if (!best) { const f = regionAt(p); best = f ? f.item : null; }
  if (!best) { const f = countryAt(p); best = f ? f.item || null : null; }
  if (!best) best = natAt(p, ITEMS.filter(x => x.kind === "nature"));
  studySelect(best, false);
}
function studySelect(it, fly) {
  studySel = it; G.clear();
  if (!it) { setBar({ msg: "<strong>Explore.</strong> Tap any dot, state or country to see what it is, or search above.", go: "" }); return; }
  const r = rec(it.id), st = status(r);
  let t = "<strong>" + esc(it.n) + "</strong> · ";
  if (it.kind === "city") {
    t += (it.cap === 1 ? "capital of " : "city in ") + esc(it.co) + (it.a1 && it.a1 !== it.n ? ", " + esc(it.a1) : "") + (it.pop ? " · " + fmtPop(it.pop) + " people" : "");
    G.mark([it.lon, it.lat], null);
    if (fly) map.flyTo({ center: [it.lon, it.lat], zoom: 10, duration: dur(1800), essential: true });
  } else {
    t += it.kind === "nature" ? esc(it.t.toLowerCase()) + ". " + esc(it.hook) : it.kind === "region" ? esc(it.t) + " of " + esc(it.co) : "country in " + esc(COUNTRY.get(it.n).cont);
    G.shapes([[it.f, "#5cc8ff"]]); if (it.dot) G.mark(cenOf(it), null);
    if (fly) G.fitLL(boundsLL(it.box), 1400, 9);
  }
  t += "<span class='sm'>" + (r && r.s ? "You: " + r.c + " of " + r.s + " right · " + st + " · " + pct(recall(r, Date.now())) + " likely to know it now · " + (isDue(r, Date.now()) ? "due for review" : r.ls < 70 ? "review soon" : "review " + inDays(Math.round((dayStart(r.dt, 0) - dayStart(Date.now(), 0)) / DAY))) : "Not quizzed yet") + "</span>";
  setBar({ msg: t, go: "Quiz " + (it.kind === "nature" ? (it.g === "land" ? "nature" : it.co.toLowerCase()) : it.co.length > 14 ? "this country" : it.co) });
}
function searchItems(q, n = 7) {
  const qn = norm(q.trim()); if (qn.length < 2) return [];
  const sc = i => { const nn = norm(i.n); return (nn === qn ? 8 : nn.startsWith(qn) ? 4 : 0) + (i.kind === "country" ? 3 : i.kind === "city" ? (i.tier <= 2 ? 2 : 1) : 1); };
  return ITEMS.filter(i => norm(i.n).includes(qn)).sort((a, b) => sc(b) - sc(a) || (b.pop || 0) - (a.pop || 0)).slice(0, n);
}
let sresSel = -1;
function renderSearch() {
  const hits = searchItems($("search").value); sresSel = hits.length ? 0 : -1;
  $("sres").innerHTML = hits.map((h, i) => "<button data-id='" + esc(h.id) + "'" + (i === 0 ? " class='kb'" : "") + ">" + esc(h.n) + " <small>" + (h.kind === "city" ? "city" : h.kind === "region" || h.kind === "nature" ? esc(h.t) : "country") + (h.kind !== "country" && h.kind !== "nature" ? ", " + esc(h.co) : "") + "</small></button>").join("");
}
function pickSearch(id) { $("sres").innerHTML = ""; $("search").value = ""; $("search").blur(); studySelect(BYID.get(id), true); }
$("search").addEventListener("input", renderSearch);
$("search").addEventListener("keydown", e => {
  const bs = [...$("sres").querySelectorAll("button")];
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (!bs.length) return; sresSel = (sresSel + (e.key === "ArrowDown" ? 1 : -1) + bs.length) % bs.length; bs.forEach((b, i) => b.classList.toggle("kb", i === sresSel)); }
  else if (e.key === "Enter") { e.preventDefault(); if (bs[sresSel]) pickSearch(bs[sresSel].dataset.id); }
  else if (e.key === "Escape") { $("search").value = ""; $("sres").innerHTML = ""; $("search").blur(); }
});
$("sres").addEventListener("click", e => { const b = e.target.closest("button"); if (b) pickSearch(b.dataset.id); });
function practiceCountry(co) { S.set.countries = [co]; if (!S.set.kinds.some(k => k === "city" || k === "region")) S.set.kinds = ["city", "region"]; save(); setMode("endless"); toast("Practicing " + co); }

function practiceNature(g) { S.set.kinds = ["nature"]; S.set.nat = g ? [g] : []; save(); setMode("endless"); toast("Practicing " + (g ? NAT_GROUPS.find(x => x[0] === g)[1].toLowerCase() : "nature")); }

/* ================= modes ================= */
function setMode(m) {
  if (!DATA_OK) return;
  if (m === "learn") return openSheet("learn");
  clearTimeout(autoT);
  if (mode === "learn") lClear();
  spotHide();
  mode = m; S.mode = m === "daily" ? S.mode : m; save();
  session = { n: 0, sum: 0, streak: 0 };
  if (m === "study") {
    Q = null; G.clear(); $("card").hidden = true; $("searchWrap").hidden = false; $("sres").innerHTML = "";
    paintProgress(); applyLayers(); studySelect(null); hud();
    return;
  }
  $("searchWrap").hidden = true;
  nextQuestion();
  if (m === "daily" && dailyDone()) dailySummary();
}

/* ================= UI: sheet ================= */
let tab = "play";
function openSheet(t) {
  if (t) tab = t;
  $("sheet").classList.add("open"); $("scrim").classList.toggle("on", isPhone());
  closeLayers();
  renderTabs();
}
function closeSheet() {
  if (!$("sheet").classList.contains("open")) return;
  $("sheet").classList.remove("open"); $("scrim").classList.remove("on");
  if (courseCam && mode !== "learn") map.flyTo({ ...courseCam, duration: dur(900), essential: true });
  courseFlown = null; courseCam = null;
  if (dirtyScope) { dirtyScope = false; if (mode === "endless" || mode === "review") nextQuestion(); else if (mode === "study") { paintProgress(); applyLayers(); } }
}
function renderTabs() {
  document.querySelectorAll("#tabs button").forEach(b => b.classList.toggle("on", b.dataset.t === tab));
  ["play", "learn", "progress", "settings"].forEach(t => $("pane-" + t).hidden = t !== tab);
  ({ play: renderPlay, learn: renderLearn, progress: renderProgress, settings: renderSettings })[tab]();
}
$("tabs").addEventListener("click", e => { const b = e.target.closest("button"); if (b) { tab = b.dataset.t; renderTabs(); } });
$("menuBtn").addEventListener("click", () => $("sheet").classList.contains("open") ? closeSheet() : openSheet());
$("closeSheet").addEventListener("click", closeSheet);
$("scrim").addEventListener("click", closeSheet);
(() => { // swipe the sheet down to close on phones
  let y0 = null, dy = 0; const sh = $("sheet");
  sh.addEventListener("touchstart", e => { if (!isPhone()) return; const pane = e.target.closest(".pane"); if (pane && pane.scrollTop > 0) return; y0 = e.touches[0].clientY; dy = 0; }, { passive: true });
  sh.addEventListener("touchmove", e => { if (y0 == null) return; dy = e.touches[0].clientY - y0; if (dy > 0) { sh.style.transition = "none"; sh.style.transform = "translateY(" + dy + "px)"; } }, { passive: true });
  sh.addEventListener("touchend", () => { if (y0 == null) return; sh.style.transition = ""; sh.style.transform = ""; if (dy > 90) closeSheet(); y0 = null; });
})();
const ICON = {
  endless: '<svg class="ic" viewBox="0 0 24 24"><path d="M18.2 8.2a5 5 0 1 1 0 7.6L12 12 5.8 8.2a5 5 0 1 0 0 7.6L12 12"/></svg>',
  review: '<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg>',
  daily: '<svg class="ic" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/></svg>',
  study: '<svg class="ic" viewBox="0 0 24 24"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2ZM9 4v14M15 6v14"/></svg>',
  learn: '<svg class="ic" viewBox="0 0 24 24"><path d="M2 8l10-5 10 5-10 5L2 8Z"/><path d="M6 10.5V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-5.5M22 8v6"/></svg>'
};
function countsByCountry() {
  const m = new Map();
  for (const it of ITEMS) {
    if (it.kind === "nature" || !S.set.kinds.includes(it.kind) || (it.kind === "city" && it.tier > DEPTH[S.set.depth || "all"])) continue;
    const o = m.get(it.co) || { n: 0, mastered: 0 }; o.n++; if (status(rec(it.id)) === "mastered") o.mastered++; m.set(it.co, o);
  }
  return m;
}
let cfilter = "";
function renderPlay() {
  const now = Date.now(), dueN = dueList(now).length, weakN = ITEMS.filter(it => inScope(it) && weakReady(it, now) && !isDue(rec(it.id), now)).length;
  const dd = dailyDone(), ds = S.daily[today()];
  const kindCount = k => k === "nature" ? ITEMS.filter(it => it.kind === k && (!S.set.nat.length || S.set.nat.includes(it.g))).length : ITEMS.filter(it => it.kind === k && (k !== "city" || it.tier <= DEPTH[S.set.depth || "all"]) && (!S.set.countries.length || S.set.countries.includes(it.co))).length;
  const counts = countsByCountry();
  const sel = new Set(S.set.countries);
  const contOn = c => { const all = [...counts.keys()].filter(co => COUNTRY.get(co) && COUNTRY.get(co).cont === c); return all.length && all.length === sel.size && all.every(co => sel.has(co)); };
  const list = [...counts].filter(([co]) => norm(co).includes(norm(cfilter))).sort((a, b) => (sel.has(b[0]) - sel.has(a[0])) || b[1].n - a[1].n);
  const scopeN = ITEMS.filter(inScope).length;
  $("pane-play").innerHTML =
    "<h4>Mode</h4><div class='modes'>" +
    mbtn("endless", "Endless", "Only places you haven't been asked yet. No reviews. Never ends.") +
    mbtn("review", "Review", dueN ? "<em>" + dueN + "</em> due now" + (weakN ? ", plus " + weakN + " more weak " + (weakN === 1 ? "spot" : "spots") : "") + "." : weakN ? "Nothing due. Drill your <em>" + weakN + "</em> weak " + (weakN === 1 ? "spot" : "spots") + "." : "Places come back here just before you'd forget them.") +
    mbtn("daily", "Daily 5", dd ? "Done today: <em>" + ds.sc.reduce((a, b) => a + b, 0) + "</em>/500. See results." : "Same 5 places for everyone today. Score out of 500.") +
    mbtn("study", "Study map", "Explore with names on. Your progress is colored in.") +
    "<button class='mode learnmode' data-m='learn'><b>" + ICON.learn + "Learn</b><span>Guided lessons: memory tricks, neighbors and a fill-the-map test for every country.</span></button>" +
    "</div>" +
    "<h4>Quiz me on</h4><div class='toggles' id='kindTogs'>" +
    ["city", "region", "country"].concat(NAT_SETS.length ? "nature" : []).map(k => "<button class='tog" + (S.set.kinds.includes(k) ? " on" : "") + "' data-k='" + k + "'>" + { city: "Cities", region: "States & provinces", country: "Countries", nature: "Nature" }[k] + " <small>" + kindCount(k).toLocaleString() + "</small></button>").join("") + "</div>" +
    (S.set.kinds.includes("city") ? "<h4>Cities to include</h4><div class='seg' id='depthSeg'>" + [["major", "Major only"], ["large", "Large"], ["all", "All 2,600"]].map(([v, l]) => "<button data-v='" + v + "'" + ((S.set.depth || "all") === v ? " class='on'" : "") + ">" + l + "</button>").join("") + "</div>" : "") +
    (S.set.kinds.includes("nature") && NAT_SETS.length ? "<h4>Nature to include</h4><div class='toggles' id='natTogs'><button class='tog" + (!S.set.nat.length ? " on" : "") + "' data-g='*'>All</button>" + NAT_GROUPS.map(([g, l]) => "<button class='tog" + (S.set.nat.includes(g) ? " on" : "") + "' data-g='" + g + "'>" + l.replace("&", "&amp;") + "</button>").join("") + "</div>" + (sel.size && S.set.kinds.length > 1 ? "<p class='muted'>Nature is left out while specific countries are picked below.</p>" : "") : "") +
    "<h4>Where</h4><div class='toggles' id='contTogs'><button class='tog" + (!sel.size ? " on" : "") + "' data-c='*'>Whole world</button>" +
    CONTINENTS.map(([c, l]) => "<button class='tog" + (contOn(c) ? " on" : "") + "' data-c='" + c + "'>" + l + "</button>").join("") + "</div>" +
    "<label class='field' style='margin-top:10px'><svg class='ic' viewBox='0 0 24 24'><circle cx='11' cy='11' r='7'/><path d='m20 20-3.5-3.5'/></svg><input id='cfilter' type='search' placeholder='Find a country' value='" + esc(cfilter) + "' autocomplete='off'></label>" +
    "<div class='clist' id='clist'>" + list.map(([co, o]) => "<button class='citem" + (sel.has(co) ? " on" : "") + "' data-co='" + esc(co) + "'><span class='ck'></span><span class='nm'>" + esc(co) + "<span class='minibar'><i style='width:" + Math.round(100 * o.mastered / o.n) + "%'></i></span></span><span class='ct'>" + o.n + "</span></button>").join("") + "</div>" +
    "<div class='scopeline'><span>" + (sel.size ? plural(sel.size, "country") + " · " : "Whole world · ") + plural(scopeN, "place") + "</span>" + (sel.size ? "<button class='link' id='clearScope'>Clear</button>" : "") + "</div>" +
    "<button class='go big' id='playBtn'>" + (mode === "study" ? "Start quiz" : "Play") + "</button>";
  const cf = $("cfilter"); cf.addEventListener("input", () => { cfilter = cf.value; const pos = cf.selectionStart; renderPlay(); const n = $("cfilter"); n.focus(); n.setSelectionRange(pos, pos); });
}
const mbtn = (m, t, d) => "<button class='mode" + (mode === m ? " on" : "") + "' data-m='" + m + "'><b>" + ICON[m] + t + "</b><span>" + d + "</span></button>";
$("pane-play").addEventListener("click", e => {
  const t = e.target;
  const mb = t.closest(".mode"); if (mb) { const m = mb.dataset.m; if (m === "learn") { tab = "learn"; renderTabs(); return; } dirtyScope = false; closeSheet(); setMode(m); return; }
  const kb = t.closest("#kindTogs .tog"); if (kb) { const k = kb.dataset.k, ks = S.set.kinds; const i = ks.indexOf(k); if (i >= 0) { if (ks.length > 1) ks.splice(i, 1); else return toast("Pick at least one"); } else ks.push(k); scopeChanged(); return; }
  const nb = t.closest("#natTogs .tog"); if (nb) { const g = nb.dataset.g, l = S.set.nat, i = l.indexOf(g); if (g === "*") S.set.nat = []; else if (i >= 0) l.splice(i, 1); else l.push(g); scopeChanged(); return; }
  const db = t.closest("#depthSeg button"); if (db) { S.set.depth = db.dataset.v; scopeChanged(); return; }
  const cb = t.closest("#contTogs .tog"); if (cb) { const c = cb.dataset.c; if (c === "*") S.set.countries = []; else { const counts = countsByCountry(); S.set.countries = [...counts.keys()].filter(co => COUNTRY.get(co) && COUNTRY.get(co).cont === c); } scopeChanged(); return; }
  const ci = t.closest(".citem"); if (ci) { const co = ci.dataset.co, l = S.set.countries, i = l.indexOf(co); if (i >= 0) l.splice(i, 1); else l.push(co); scopeChanged(); return; }
  if (t.closest("#clearScope")) { S.set.countries = []; scopeChanged(); return; }
  if (t.closest("#playBtn")) { closeSheet(); if (mode === "study" || mode === "daily") setMode("endless"); return; }
});
function scopeChanged() { save(); dirtyScope = true; const sc = $("clist") ? $("clist").scrollTop : 0; renderPlay(); if ($("clist")) $("clist").scrollTop = sc; hud(); }

function renderProgress() {
  const cnt = { mastered: 0, learning: 0, struggling: 0, new: 0 };
  const pool = ITEMS.filter(it => S.set.kinds.includes(it.kind));
  pool.forEach(it => cnt[status(rec(it.id))]++);
  const td = S.days[today()] || { n: 0, sum: 0 };
  const total = Object.values(S.days).reduce((a, d) => a + d.n, 0);
  const bars = []; for (let i = 13; i >= 0; i--) { const d = S.days[localDate(Date.now() - i * DAY)]; bars.push(d || { n: 0, sum: 0 }); }
  const now = Date.now(), seen = pool.map(it => rec(it.id)).filter(r => r && r.s);
  const known = seen.reduce((a, r) => a + recall(r, now), 0), coming = forecast(pool, 14), maxC = Math.max(10, ...coming);
  const week = coming.slice(0, 7).reduce((a, b) => a + b, 0);
  const maxN = Math.max(10, ...bars.map(b => b.n));
  const byCo = new Map();
  for (const it of pool) { const o = byCo.get(it.co) || { co: it.co, n: 0, s: 0, m: 0 }; o.n++; const r = rec(it.id); if (r && r.s) { o.s++; if (status(r) === "mastered") o.m++; } byCo.set(it.co, o); }
  const natRows = NAT_GROUPS.map(([g, l]) => Object.assign({ g }, byCo.get(l))).filter(o => o.s);
  const coRows = [...byCo.values()].filter(o => o.s && COUNTRY.has(o.co)).sort((a, b) => b.s - a.s).slice(0, 25);
  const weak = pool.filter(isWeak).sort((a, b) => weakness(b) - weakness(a)).slice(0, 15);
  const kinds = S.set.kinds.map(k => ({ city: "cities", region: "states", country: "countries", nature: "nature" })[k]).join(", ");
  $("pane-progress").innerHTML =
    "<h4>Your " + esc(kinds) + "</h4><div class='tiles'>" +
    tile(cnt.mastered, "Mastered", "var(--good)") + tile(cnt.learning, "Learning", "var(--mid)") + tile(cnt.struggling, "Struggling", "var(--bad)") + tile(cnt.new, "Not seen", "var(--dim)") + "</div>" +
    (seen.length ? "<h4>Your memory right now</h4><div class='tiles tiles2'>" + tile(pct(known / seen.length), "Still remembered") + tile(seen.filter(r => isDue(r, now)).length, "Due now") + tile(week, "Due this week") + "</div>" +
      "<h4>Reviews coming up</h4><div class='chart'>" + coming.map((n, i) => "<i title='" + plural(n, "review") + " " + (i ? inDays(i) : "today") + "' style='height:" + Math.max(3, 100 * n / maxC) + "%;background:" + (n ? "var(--blue)" : "var(--raise)") + "'></i>").join("") + "</div><div class='chartx'><span>Today</span><span>In 2 weeks</span></div>" : "") +
    "<h4>Activity</h4>" +
    "<div class='tiles tiles2' style='margin-top:0'>" + tile(playStreak(), "Day streak") + tile(td.n, "Today") + tile(td.n ? Math.round(td.sum / td.n) : "–", "Today's avg") + "</div>" +
    "<div class='tiles tiles2'>" + tile(total, "All answers") + tile(S.best, "Best run") + tile(dailyStreak(), "Daily streak") + "</div>" +
    "<h4>Last 14 days</h4><div class='chart'>" + bars.map(b => "<i title='" + b.n + " answers" + (b.n ? ", avg " + Math.round(b.sum / b.n) : "") + "' style='height:" + Math.max(3, 100 * b.n / maxN) + "%;background:" + (b.n ? scoreCol(b.sum / b.n) : "var(--raise)") + "'></i>").join("") + "</div><div class='chartx'><span>2 weeks ago</span><span>Today</span></div>" +
    "<h4>Weakest places</h4>" + (weak.length ? weak.map(it => { const r = rec(it.id); return "<button class='prow' data-study='" + esc(it.id) + "'><span class='nm'>" + esc(it.n) + " <small>" + (it.kind === "country" ? "country" : esc(it.co)) + "</small></span><em>" + r.c + " of " + r.s + " right</em></button>"; }).join("") + "<button class='ghost big' id='drillWeak'>Review now</button>" : "<p class='muted'>Nothing missed yet.</p>") +
    (natRows.length ? "<h4>Nature</h4>" + natRows.map(o => "<button class='prow' data-nat='" + o.g + "'><span class='nm'>" + esc(o.co) + "<span class='minibar'><i style='width:" + Math.round(100 * o.m / o.n) + "%'></i></span></span><em>" + o.m + " / " + o.n + " mastered</em></button>").join("") : "") +
    "<h4>By country</h4>" + (coRows.length ? coRows.map(o => "<button class='prow' data-co='" + esc(o.co) + "'><span class='nm'>" + esc(o.co) + "<span class='minibar'><i style='width:" + Math.round(100 * o.m / o.n) + "%'></i></span></span><em>" + o.m + " / " + o.n + " mastered</em></button>").join("") + "<p class='muted'>Tap a country to practice just that country.</p>" : "<p class='muted'>Play a few rounds and your countries show up here.</p>");
}
const tile = (v, l, c) => "<div class='tile'><b" + (c ? " style='color:" + c + "'" : "") + ">" + (typeof v === "number" ? v.toLocaleString() : v) + "</b><span>" + l + "</span></div>";
$("pane-progress").addEventListener("click", e => {
  const s = e.target.closest("[data-study]"); if (s) { closeSheet(); setMode("study"); studySelect(BYID.get(s.dataset.study), true); return; }
  const ng = e.target.closest("[data-nat]"); if (ng) { closeSheet(); practiceNature(ng.dataset.nat); return; }
  const c = e.target.closest("[data-co]"); if (c) { closeSheet(); practiceCountry(c.dataset.co); return; }
  if (e.target.closest("#drillWeak")) { closeSheet(); setMode("review"); }
});

let resetArm = 0;
function renderSettings() {
  const sw = (k, l, sub) => "<div class='row'><span class='lbl'>" + l + (sub ? "<small>" + sub + "</small>" : "") + "</span><button class='sw" + (S.opt[k] ? " on" : "") + "' data-o='" + k + "' role='switch' aria-checked='" + !!S.opt[k] + "' aria-label='" + esc(l) + "'></button></div>";
  $("pane-settings").innerHTML =
    "<h4>Gameplay</h4>" +
    sw("auto", "Auto-advance", "Move on by itself after a good answer") +
    sw("line", "Distance line", "Draw a line from your pin to the answer") +
    sw("motion", "Map animations", "Fly between places instead of jumping") +
    "<h4>Map</h4><p class='muted' style='margin:0'>Borders, place names and imagery are in the layers button at the top right.</p>" +
    "<h4>Keyboard</h4><div class='kbd'><kbd>Enter</kbd><span>Guess, then next</span><kbd>H</kbd><span>Hint</span><kbd>S</kbd><span>Show me the answer</span><kbd>R</kbd><span>Recenter</span><kbd>L</kbd><span>Map layers</span><kbd>M</kbd><span>Menu</span><kbd>1-4</kbd><span>Endless, Review, Daily 5, Study</span><kbd>/</kbd><span>Search (Study map)</span></div>" +
    "<h4>Your data</h4><p class='muted' style='margin:0 0 8px'>Progress is saved in this browser. Export it to move to another device.</p>" +
    "<div class='btnrow' style='margin-top:0'><button class='ghost' id='expBtn'>Export</button><button class='ghost' id='impBtn'>Import</button><button class='ghost danger' id='resetBtn'>" + (Date.now() - resetArm < 4000 ? "Tap again to erase" : "Reset") + "</button></div><input type='file' id='impFile' accept='application/json,.json' hidden>" +
    "<h4>About</h4><p class='muted'>Every place has its own review schedule, set by how close and how quick your answers are and how long you remembered it. It comes back when you have about a 90% chance of still knowing it: easy places wait weeks or months, tricky ones return the next day, misses return within a few questions. A place is mastered once it can wait 3 weeks or more. Timing by FSRS.</p>" +
    "<p class='muted'>Imagery and names © Esri, Maxar, Earthstar Geographics. Borders and places from Natural Earth. Globe by MapLibre.</p>" +
    "<button class='ghost big' id='introBtn'>Show the welcome tips</button>";
}
$("pane-settings").addEventListener("click", e => {
  const s = e.target.closest("[data-o]"); if (s) { S.opt[s.dataset.o] = !S.opt[s.dataset.o]; save(); renderSettings(); if (s.dataset.o === "line" && !S.opt.line) G.src("line", EMPTY); return; }
  if (e.target.closest("#expBtn")) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: "application/json" })); a.download = "wayfinder-progress-" + today() + ".json"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); return; }
  if (e.target.closest("#impBtn")) { $("impFile").click(); return; }
  if (e.target.closest("#resetBtn")) { if (Date.now() - resetArm < 4000) { const o = S.opt; S = DEF(); S.opt = o; S.intro = true; save(); resetArm = 0; renderSettings(); toast("Progress erased"); hud(); } else { resetArm = Date.now(); renderSettings(); } return; }
  if (e.target.closest("#introBtn")) { closeSheet(); intro(); }
});
$("pane-settings").addEventListener("change", e => {
  if (e.target.id !== "impFile" || !e.target.files[0]) return;
  e.target.files[0].text().then(t => { const raw = JSON.parse(t); if (!raw || !raw.items) throw 0; S = loadState(raw); save(); toast("Progress imported: " + Object.keys(S.items).length + " places"); renderSettings(); hud(); applyLayers(); })
    .catch(() => toast("That file isn't a Wayfinder export"));
});

/* ================= UI: layers popover ================= */
function renderLayers() {
  const seg = (k, opts) => "<div class='seg' data-k='" + k + "'>" + opts.map(([v, l]) => "<button data-v='" + v + "'" + (S.opt[k] === v ? " class='on'" : "") + ">" + l + "</button>").join("") + "</div>";
  const sw = (k, l) => "<div class='row'><span class='lbl'>" + l + "</span><button class='sw" + (S.opt[k] ? " on" : "") + "' data-o='" + k + "' role='switch' aria-checked='" + !!S.opt[k] + "' aria-label='" + l + "'></button></div>";
  $("layers").innerHTML =
    "<h4>Map style</h4><div class='basemaps'>" +
    "<button class='bm" + (S.opt.base === "sat" ? " on" : "") + "' data-b='sat'><i style='background-image:url(" + ESRI + "World_Imagery/MapServer/tile/3/3/4)'></i><span>Satellite</span></button>" +
    "<button class='bm" + (S.opt.base === "dark" ? " on" : "") + "' data-b='dark'><i style='background-image:url(" + ESRI + "Canvas/World_Dark_Gray_Base/MapServer/tile/3/3/4)'></i><span>Plain</span></button></div>" +
    "<h4>Country borders</h4>" + seg("borders", [["off", "Off"], ["quiz", "After guess"], ["all", "Always"]]) +
    "<h4>State & province lines</h4>" + seg("states", [["off", "Off"], ["quiz", "After guess"], ["all", "Always"]]) +
    "<h4>Place names</h4>" + seg("labels", [["auto", "After guess"], ["always", "Always"], ["off", "Off"]]) +
    "<h4>Study map</h4>" + sw("dots", "City dots") + sw("colorStudy", "Color by my progress");
}
function openLayers() { renderLayers(); $("layers").classList.remove("closed"); if (isPhone()) closeSheet(); }
function closeLayers() { $("layers").classList.add("closed"); }
$("layersBtn").addEventListener("click", e => { e.stopPropagation(); $("layers").classList.contains("closed") ? openLayers() : closeLayers(); });
$("layers").addEventListener("click", e => {
  e.stopPropagation();
  const b = e.target.closest(".bm"); if (b) S.opt.base = b.dataset.b;
  const s = e.target.closest(".seg button"); if (s) S.opt[s.parentNode.dataset.k] = s.dataset.v;
  const o = e.target.closest("[data-o]"); if (o) S.opt[o.dataset.o] = !S.opt[o.dataset.o];
  if (b || s || o) { save(); renderLayers(); applyLayers(); if (o && mode === "study") paintProgress(); }
});
document.addEventListener("pointerdown", e => { if (!$("layers").classList.contains("closed") && !e.target.closest("#layers,#layersBtn")) closeLayers(); });

/* ================= UI: misc ================= */
let toastT = 0;
function toast(t) { const el = $("toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("on"), 2200); }
function modal(html) { $("modalBox").innerHTML = html; $("modal").hidden = false; }
function closeModal() { $("modal").hidden = true; }
$("modal").addEventListener("click", e => { if (e.target === $("modal") || e.target.closest("[data-close]")) closeModal(); });
function intro() {
  modal("<h2>Welcome to Wayfinder</h2><p>Learn where the world's cities, states and countries are, on a real satellite globe.</p>" +
    "<div class='steps'><div><b class='n'>1</b><span>A place name appears at the top. <strong>Tap the globe</strong> where you think it is, then press <strong>Guess</strong>. Pinch or scroll to zoom in for precision.</span></div>" +
    "<div><b class='n'>2</b><span>You score up to 100. Misses come back within a few questions; places you know come back just before you'd forget them, until they're <strong>mastered</strong>.</span></div>" +
    "<div><b class='n'>3</b><span>Open the <strong>menu</strong> (top left) to switch modes or pick countries. The <strong>layers</strong> button (top right) toggles borders and names.</span></div></div>" +
    "<div class='btnrow'><button class='go' data-close>Let's go</button></div>");
  S.intro = true; save();
}
function dailySummary() {
  const ds = S.daily[today()]; if (!ds || ds.sc.length < 5) return;
  const items = dailyItems(today()), total = ds.sc.reduce((a, b) => a + b, 0);
  const emo = ds.sc.map(s => s >= 90 ? "🟩" : s >= 70 ? "🟢" : s >= 40 ? "🟨" : "🟥").join("");
  const share = "Wayfinder Daily 5 · " + new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" }) + "\n" + emo + " " + total + "/500\n" + location.href.split(/[?#]/)[0];
  modal("<h2>Daily 5 · " + total + " / 500</h2><p>" + (total >= 450 ? "Outstanding." : total >= 350 ? "Strong round." : total >= 250 ? "Solid. The misses are queued for review." : "The misses are queued in Review.") + " Daily streak: <strong>" + dailyStreak() + "</strong>.</p>" +
    "<div class='emo'>" + emo + "</div><table class='dsum'>" + items.map((it, i) => "<tr><td>" + esc(it.n) + " <span class='muted'>" + esc(it.co) + "</span></td><td style='color:" + scoreCol(ds.sc[i]) + "'>" + ds.sc[i] + "</td></tr>").join("") + "</table>" +
    "<p class='muted'>New places at midnight.</p><div class='btnrow'><button class='ghost' id='shareBtn'>Share</button><button class='go' data-close id='keepBtn'>Keep playing</button></div>");
  $("shareBtn").onclick = async () => { try { if (navigator.share) await navigator.share({ text: share }); else { await navigator.clipboard.writeText(share); toast("Copied to clipboard"); } } catch (e) {} };
  $("keepBtn").onclick = () => { closeModal(); setMode(S.mode && S.mode !== "daily" ? S.mode : "endless"); };
}
$("goBtn").addEventListener("click", onGo);
$("hintBtn").addEventListener("click", useHint);
$("skipBtn").addEventListener("click", () => { if (mode === "learn") return lSkip(); if (Q && !Q.done) guess(true); });
$("backBtn").addEventListener("click", () => lBack());
$("cardX").addEventListener("click", () => lExit());
$("recenterBtn").addEventListener("click", recenter);
function recenter() {
  if (mode === "learn") return lFit(900);
  if (mode === "study") { if (studySel) studySelect(studySel, true); else map.flyTo({ center: [15, 25], zoom: isPhone() ? 0.9 : 1.6, duration: dur(1200) }); return; }
  if (!Q) return;
  if (!Q.done) return neutralView(900);
  const pts = answerPts(Q.item).concat(Q.guess ? [Q.guess] : []);
  const lb = new maplibregl.LngLatBounds(pts[0], pts[0]); pts.forEach(p => lb.extend(p));
  G.fitLL(lb, 900, Q.item.kind === "city" ? 9 : Q.item.dot ? 7 : 6);
}
map.on("click", e => {
  closeLayers();
  if (!DATA_OK) return;
  if (mode === "study") return studyClick(e);
  if (mode === "learn") return lTap(e);
  placePin(e.lngLat.wrap());
});
document.addEventListener("keydown", e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
  if (e.key === "Escape") { if (!$("modal").hidden) closeModal(); else if (!$("layers").classList.contains("closed")) closeLayers(); else closeSheet(); return; }
  if (typing) return;
  if (!$("modal").hidden) { if (e.key === "Enter") { e.preventDefault(); const b = $("modalBox").querySelector(".go"); if (b) b.click(); } return; }
  const k = e.key.toLowerCase();
  if (e.key === "Enter" || e.key === " ") { if (e.target.tagName === "BUTTON" && e.target !== $("goBtn")) return; e.preventDefault(); if (!$("goBtn").disabled && !$("goBtn").hidden) onGo(); }
  else if (k === "h") useHint();
  else if (k === "s") { if (mode === "learn") lSkip(); else if (Q && !Q.done) guess(true); }
  else if ((e.key === "ArrowLeft" || e.key === "Backspace") && mode === "learn") lBack();
  else if (k === "r") recenter();
  else if (k === "l") $("layers").classList.contains("closed") ? openLayers() : closeLayers();
  else if (k === "m") $("sheet").classList.contains("open") ? closeSheet() : openSheet();
  else if ("1234".includes(k) && k) { closeSheet(); setMode(["endless", "review", "daily", "study"][+k - 1]); }
  else if (k === "/" && mode === "study") { e.preventDefault(); $("search").focus(); }
});
addEventListener("resize", () => { if (!isPhone()) $("scrim").classList.remove("on"); fitMsg(); });

/* ================= learn: courses ================= */
// Learning method: small groups of neighbors (chunking), anchor first then each new place by what it
// touches (relational encoding), a memory hook per place, then Meet -> Find (recognition) -> Recall
// (free recall, interleaved with earlier groups) -> spaced review in Review mode. Mix-ups are tracked and drilled.
const LEARN = window.WF_LEARN || {};
const TYPE_WORD = { France: "region", Italy: "region", Spain: "region", Philippines: "region", "New Zealand": "region", Poland: "province", Japan: "prefecture", Canada: "province", Vietnam: "province", Norway: "county", Ukraine: "oblast", Russia: "region", India: "state", China: "province", Colombia: "department", Peru: "region", Chile: "region", Indonesia: "province", Kazakhstan: "region", Mongolia: "province", Belgium: "province", Pakistan: "province", Venezuela: "state", "South Korea": "province", Portugal: "district", Ethiopia: "region", "DR Congo": "province", Mexico: "state", Brazil: "state", Australia: "state" };
const COURSES = new Map(), LCOL = ["#5cc8ff", "#ffc23d", "#ff7ab6", "#8be36b", "#b49cff", "#ff9a4d", "#4de0d0", "#f0e86a", "#7fa8ff"];
const pl = w => w.endsWith("y") && !/[aeiou]y$/.test(w) ? w.slice(0, -1) + "ies" : w + "s";
const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);
const short = n => n.replace(/ (Prefecture|Voivodeship|State|Region|Province|Oblast|Department|Governorate|Departament)$/, "").replace(/^Free Hanseatic /, "");
const gdist = (a, b) => d3.geoDistance(a, b) * R_EARTH;
const cenOf = it => it.cen || (it.cen = it.kind === "city" ? [it.lon, it.lat] : d3.geoCentroid(it.f));
const areaOf = it => it.area || (it.area = d3.geoArea(it.f) * R_EARTH * R_EARTH);
function dir8(a, b) { // direction of b as seen from a
  const dx = (b[0] - a[0] + 540) % 360 - 180, dy = b[1] - a[1];
  const ang = (Math.atan2(dx * Math.cos((a[1] + b[1]) * Math.PI / 360), dy) * 180 / Math.PI + 360) % 360;
  return ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"][Math.round(ang / 45) % 8];
}
function where(p, box, name) { const c = compass(p, { main: box }); return c === "middle" ? "in the middle of " + name : "in the " + c + " of " + name; }
function labelPt(it) { // a point inside the main polygon, for labels
  if (it.lp) return it.lp;
  if (it.kind === "city") return (it.lp = [it.lon, it.lat]);
  if (it.line) { const c = cenOf(it); return (it.lp = it.f.geometry.coordinates.flat().reduce((a, b) => d3.geoDistance(b, c) < d3.geoDistance(a, c) ? b : a)); } // the point on the river closest to its middle
  if (it.kind === "nature" && it.dot) return (it.lp = cenOf(it));
  const polys = polysOf(it.f.geometry).map(c => ({ type: "Polygon", coordinates: c }));
  const big = polys.sort((a, b) => d3.geoArea(b) - d3.geoArea(a))[0] || it.f.geometry;
  const c = d3.geoCentroid(big);
  if (d3.geoContains(big, c)) return (it.lp = c);
  const [w, s, e, n] = bboxOf(big), ring = big.coordinates ? big.coordinates[0] : [];
  let best = c, bd = -1;
  for (let i = 1; i < 16; i++) for (let j = 1; j < 16; j++) {
    const p = [w + (e - w) * i / 16, s + (n - s) * j / 16]; if (!d3.geoContains(big, p)) continue;
    let m = Infinity; for (let k = 0; k < ring.length; k += 2) { const d = Math.hypot(ring[k][0] - p[0], ring[k][1] - p[1]); if (d < m) m = d; }
    if (m > bd) { bd = m; best = p; }
  }
  return (it.lp = best);
}
const regionsOf = co => (REGIONS_BY_CO.get(co) || []).map(f => f.item).filter((it, i, a) => it && a.indexOf(it) === i);
const regionByName = (co, n) => BYID.get("r-" + slug(co) + "-" + slug(n));
function typeWord(co) {
  if (TYPE_WORD[co]) return TYPE_WORD[co];
  const c = {}; for (const it of regionsOf(co)) { const t = it.t.split("|")[0]; c[t] = (c[t] || 0) + 1; }
  return Object.keys(c).sort((a, b) => c[b] - c[a])[0] || "region";
}
function bfsOrder(items) {
  if (!items.length) return [];
  const set = new Set(items), out = [], seen = new Set();
  const start = [...items].sort((a, b) => areaOf(b) - areaOf(a))[0];
  const q = [start]; seen.add(start);
  while (q.length) { const it = q.shift(); out.push(it); for (const n of [...(it.nb || [])].filter(n => set.has(n) && !seen.has(n)).sort((a, b) => areaOf(b) - areaOf(a))) { seen.add(n); q.push(n); } }
  return out.concat(items.filter(i => !seen.has(i)).sort((a, b) => areaOf(b) - areaOf(a)));
}
function kcluster(regs, k, depth = 0) {
  if (depth > 4 || regs.length <= 8) return [regs];
  const seeds = [[...regs].sort((a, b) => areaOf(b) - areaOf(a))[0]];
  while (seeds.length < k) { let best = null, bd = -1; for (const r of regs) { const d = Math.min(...seeds.map(s => gdist(cenOf(s), cenOf(r)))); if (d > bd) { bd = d; best = r; } } seeds.push(best); }
  let C = seeds.map(cenOf), asg = [];
  for (let n = 0; n < 12; n++) {
    asg = regs.map(r => { let j = 0, m = Infinity; C.forEach((c, i) => { const d = gdist(c, cenOf(r)); if (d < m) { m = d; j = i; } }); return j; });
    C = C.map((c, j) => { const m = regs.filter((r, i) => asg[i] === j); return m.length ? d3.geoCentroid({ type: "MultiPoint", coordinates: m.map(cenOf) }) : c; });
  }
  let out = C.map((c, j) => regs.filter((r, i) => asg[i] === j)).filter(x => x.length);
  if (out.length === 1) { const s2 = [...regs].sort((a, b) => cenOf(a)[0] - cenOf(b)[0]), h = Math.ceil(s2.length / 2); out = [s2.slice(0, h), s2.slice(h)]; }
  out = out.flatMap(cl => cl.length > 8 ? kcluster(cl, Math.ceil(cl.length / 6), depth + 1) : [cl]);
  for (let guard = 0; guard < 10; guard++) { // fold tiny groups into their nearest neighbor group
    const i = out.findIndex(cl => cl.length < 3 && out.length > 1); if (i < 0) break;
    const cl = out[i], c = d3.geoCentroid({ type: "MultiPoint", coordinates: cl.map(cenOf) });
    let j = -1, m = Infinity; out.forEach((o, x) => { if (x === i || o.length + cl.length > 9) return; const d = gdist(c, d3.geoCentroid({ type: "MultiPoint", coordinates: o.map(cenOf) })); if (d < m) { m = d; j = x; } });
    if (j < 0) break; out[j] = out[j].concat(cl); out.splice(i, 1);
  }
  return out;
}
function autoGroups(co, regs) {
  const c = COUNTRY.get(co), box = c ? c.main : [-180, -90, 180, 90], tw = typeWord(co);
  if (regs.length <= 8) { const items = bfsOrder(regs); return [{ name: "All of " + co, tip: "Start with " + items[0].n + ", the biggest, then add the rest one at a time. Each new one touches one you already have.", items }]; }
  let cls = kcluster(regs, Math.max(2, Math.round(regs.length / 5.5)));
  const capCity = ITEMS.find(i => i.kind === "city" && i.co === co && i.cap === 1);
  const capReg = capCity && regs.find(r => r.n === capCity.a1);
  const gc = cl => d3.geoCentroid({ type: "MultiPoint", coordinates: cl.map(cenOf) });
  let cur = cls.find(cl => capReg && cl.includes(capReg)) || cls.sort((a, b) => b.length - a.length)[0];
  const ordered = [];
  while (cur) { ordered.push(cur); const p = gc(cur); cur = cls.filter(x => !ordered.includes(x)).sort((a, b) => gdist(p, gc(a)) - gdist(p, gc(b)))[0]; }
  const used = {};
  return ordered.map(cl => {
    const items = bfsOrder(cl), w = compass(gc(cl), { main: box }), base = w === "middle" ? "Central" : cap1(w);
    used[base] = (used[base] || 0) + 1;
    return { base, items, tip: "Anchor on " + items[0].n + ", the biggest " + tw + " here, " + where(gc(cl), box, co) + ". Then add the others one at a time: each touches one you already know, so learn it by direction (\"just north of...\")." };
  }).map(g => (g.name = used[g.base] > 1 ? g.base + ": around " + short(g.items[0].n) : g.base, g));
}
function course(co) {
  if (COURSES.has(co)) return COURSES.get(co);
  const H = LEARN[co], regs = regionsOf(co), tw = typeWord(co);
  const hooks = new Map();
  let groups;
  if (H) {
    groups = H.groups.map(([name, tip, rs]) => ({ name, tip, items: rs.map(([n, h]) => { const it = regionByName(co, n); if (it) hooks.set(it.id, h); return it; }).filter(Boolean) }));
    const inG = new Set(groups.flatMap(g => g.items)), rest = regs.filter(r => !inG.has(r));
    if (rest.length) groups.push({ name: "The rest", tip: "", items: bfsOrder(rest) });
  } else groups = autoGroups(co, regs);
  const order = new Map(); groups.forEach((g, gi) => g.items.forEach((it, k) => order.set(it.id, gi * 100 + k)));
  for (const g of groups) {
    const names = new Set(g.items.map(i => i.n));
    const cs = ITEMS.filter(c => c.kind === "city" && c.co === co && names.has(c.a1));
    const rank = c => (c.cap === 1 ? 3e9 : 0) + c.pop * (c.cap === 2 ? 1.6 : 1);
    g.cities = cs.filter(c => c.cap || c.tier <= 3).sort((a, b) => rank(b) - rank(a)).slice(0, Math.min(8, Math.max(4, g.items.length + 1)));
    g.cities.sort((a, b) => b.pop - a.pop);
  }
  const n = regs.length, sizes = groups.map(g => g.items.length);
  const intro = H ? H.intro : co + " has " + n + " " + pl(tw) + ". Instead of all " + n + " at once, you'll learn " + groups.length + " groups of " + Math.min(...sizes) + " to " + Math.max(...sizes) + " neighbors, starting " + (groups[0].items.some(i => ITEMS.some(c => c.kind === "city" && c.cap === 1 && c.co === co && c.a1 === i.n)) ? "around the capital" : "with the biggest") + ". Learn each " + tw + " by what it touches and where it sits: a place you can describe (\"west of X, on the coast\") is a place you can find.";
  const C = { co, hand: !!H, intro, tw, groups, hooks, order, n };
  COURSES.set(co, C); return C;
}
function groupOf(it) {
  const C = course(it.co);
  const gi = it.kind === "city" ? C.groups.findIndex(g => g.items.some(r => r.n === it.a1)) : C.groups.findIndex(g => g.items.includes(it));
  return { C, gi };
}
function relHook(C, it) { // "Just north of X": relate to a neighbor learned earlier in the course
  const o = C.order.get(it.id);
  const prev = (it.nb || []).filter(n => n.co === it.co && C.order.get(n.id) < o).sort((a, b) => C.order.get(a.id) - C.order.get(b.id))[0];
  if (prev) return "Just " + dir8(labelPt(prev), labelPt(it)) + " of " + prev.n;
  const regs = regionsOf(it.co).sort((a, b) => areaOf(b) - areaOf(a)), r = regs.indexOf(it) + 1;
  return r === 1 ? "The biggest " + C.tw + " in " + it.co : r <= 3 ? "The " + ["", "", "2nd", "3rd"][r] + " biggest " + C.tw + " in " + it.co : "";
}
function regionInfo(it) {
  const C = course(it.co), c = COUNTRY.get(it.co);
  const rel = relHook(C, it), pos = cap1(where(labelPt(it), c ? c.main : it.box, it.co));
  const capC = ITEMS.find(x => x.kind === "city" && x.co === it.co && x.a1 === it.n && x.cap === 1) || ITEMS.find(x => x.kind === "city" && x.co === it.co && x.a1 === it.n && x.cap === 2);
  const big = ITEMS.filter(x => x.kind === "city" && x.co === it.co && x.a1 === it.n).sort((a, b) => b.pop - a.pop)[0];
  const same = (it.nb || []).filter(n => n.co === it.co).sort((a, b) => (C.order.get(a.id) || 0) - (C.order.get(b.id) || 0)).map(n => short(n.n));
  const abroad = [...new Set((it.nb || []).filter(n => n.co !== it.co).map(n => n.co))];
  const facts = [];
  if (capC && norm(capC.n) !== norm(it.n)) facts.push((capC.cap === 1 ? "National capital: " : "Capital: ") + capC.n.replace(/\s+/g, " "));
  if (big && big !== capC && norm(big.n) !== norm(it.n)) facts.push("Biggest city: " + big.n.replace(/\s+/g, " "));
  if (same.length) facts.push("Touches " + same.slice(0, 6).join(", ") + (same.length > 6 ? " +" + (same.length - 6) : ""));
  if (abroad.length) facts.push("Borders " + abroad.join(", "));
  const hook = C.hooks.get(it.id);
  return { hook: hook || (rel ? rel + ". " + pos + "." : pos + "."), rel: hook && rel ? rel + "." : "", facts };
}
function cityInfo(it) {
  const st = it.a1 && regionByName(it.co, it.a1), c = COUNTRY.get(it.co);
  const bigger = ITEMS.filter(x => x.kind === "city" && x.co === it.co && x.pop > it.pop && x !== it && (x.tier <= 2 || x.cap)).sort((a, b) => gdist([a.lon, a.lat], [it.lon, it.lat]) - gdist([b.lon, b.lat], [it.lon, it.lat]))[0];
  const hook = st ? cap1(where([it.lon, it.lat], st.box, st.n)) : cap1(where([it.lon, it.lat], c ? c.main : [it.lon - 1, it.lat - 1, it.lon + 1, it.lat + 1], it.co));
  const rel = bigger ? Math.round(gdist([bigger.lon, bigger.lat], [it.lon, it.lat]) / 10) * 10 + " km " + dir8([bigger.lon, bigger.lat], [it.lon, it.lat]) + " of " + bigger.n.replace(/\s+/g, " ") : "The biggest city in " + it.co;
  const facts = [it.cap === 1 ? "Capital of " + it.co : it.cap === 2 && it.a1 ? "Capital of " + it.a1 : "", it.pop ? fmtPop(it.pop) + " people" : ""].filter(Boolean);
  return { hook: hook + ".", rel: rel + ".", facts };
}
const infoOf = it => it.kind === "nature" ? { hook: it.hook, rel: "", facts: [it.t] } : it.kind === "city" ? cityInfo(it) : regionInfo(it);
const lessonKey = (co, g, k) => co + "|" + g.name + "|" + k;
const lessonRec = (co, g, k) => S.learn.les[lessonKey(co, g, k)];
function nextLesson(co) {
  const C = course(co);
  let gi = C.groups.findIndex(g => !lessonRec(co, g, "r"));
  if (gi >= 0) return { co, gi, kind: "r" };
  const t = S.learn.test[co];
  if (!t || t.best < 90) return { co, kind: "test" };
  gi = C.groups.findIndex(g => g.cities.length && !lessonRec(co, g, "c"));
  return gi >= 0 ? { co, gi, kind: "c" } : null;
}
function confPairs() {
  const out = [];
  for (const [a, m] of Object.entries(S.learn.conf)) for (const [b, n] of Object.entries(m)) { const A = BYID.get(a), B = BYID.get(b); if (A && B) out.push({ a: A, b: B, n }); }
  const merged = new Map();
  for (const p of out) { const k = [p.a.id, p.b.id].sort().join("~"), o = merged.get(k); if (o) o.n += p.n; else merged.set(k, p); }
  return [...merged.values()].filter(p => p.n > 0).sort((x, y) => y.n - x.n);
}
function noteConfusion(target, tapped) {
  if (!target || !tapped || target === tapped || target.kind !== "region" || tapped.kind !== "region") return;
  const m = S.learn.conf[target.id] || (S.learn.conf[target.id] = {});
  m[tapped.id] = (m[tapped.id] || 0) + 1; save();
}
function clearConfusion(target) { // a correct first-try answer weakens its mix-ups
  const m = S.learn.conf[target.id]; if (!m) return;
  for (const k in m) { m[k] = Math.max(0, m[k] - 1); if (!m[k]) delete m[k]; }
  if (!Object.keys(m).length) delete S.learn.conf[target.id];
}

/* ================= learn: landmark tips ("Spot it") ================= */
// Hand-written tips (spot-data.js) for finding a place by what you can see on the satellite map.
// Shown in Meet, after a miss (lessons and quiz) and in landmark tours, with teal markers on the map.
const SPOT = window.WF_SPOT || {}, SPOT_BY = new Map();
function spotIndex() {
  if (SPOT_BY.size || !BYID.size) return;
  const put = (id, t) => { if (BYID.has(id)) SPOT_BY.set(id, t); };
  for (const [co, o] of Object.entries(SPOT.regions || {})) for (const [n, t] of Object.entries(o)) put("r-" + slug(co) + "-" + slug(n), t);
  for (const [n, t] of Object.entries(SPOT.countries || {})) put("k-" + slug(n), t);
  for (const [co, o] of Object.entries(SPOT.cities || {})) for (const [n, t] of Object.entries(o)) put("c-" + slug(co) + "-" + slug(n), t);
}
const spotOf = it => { spotIndex(); return (it && SPOT_BY.get(it.id)) || null; };
const spotItems = test => { spotIndex(); return [...SPOT_BY.keys()].map(id => BYID.get(id)).filter(it => it && test(it)); };
// Name clues (names-data.js): what a place's name means, when the meaning helps you place it.
const NAMES = window.WF_NAMES || {}, NAME_BY = new Map();
function nameIndex() {
  if (NAME_BY.size || !BYID.size) return;
  const put = (id, t) => { if (BYID.has(id)) NAME_BY.set(id, t); };
  for (const [co, o] of Object.entries(NAMES.regions || {})) for (const [n, t] of Object.entries(o)) put("r-" + slug(co) + "-" + slug(n), t);
  for (const [co, o] of Object.entries(NAMES.cities || {})) for (const [n, t] of Object.entries(o)) put("c-" + slug(co) + "-" + slug(n), t);
}
// An entry is its text, or [text, marks] with spot-style marks (a river or lake the name refers to).
const nameTip = it => { nameIndex(); const t = it && NAME_BY.get(it.id); return t ? (Array.isArray(t) ? t : [t, []]) : null; };
const nameOf = it => (nameTip(it) || [null])[0];
const nameHtml = (it, cls = "nmq") => { const s = nameOf(it); return s ? "<span class='" + cls + "'><b>Name:</b> " + esc(s) + "</span>" : ""; };
// Places a Name decoder covers, in its order (states first, then the cities it lists).
const decoderItems = d => (d.places || []).map(([co, n]) => BYID.get("r-" + slug(co) + "-" + slug(n)) || BYID.get("c-" + slug(co) + "-" + slug(n))).filter(Boolean);
const nameRegions = co => regionsOf(co).filter(nameOf).sort((a, b) => (course(co).order.get(a.id) ?? 1e9) - (course(co).order.get(b.id) ?? 1e9));
const spotHtml = (it, cls = "spot") => { const s = spotOf(it); return s ? "<span class='" + cls + "'><b>Spot it:</b> " + esc(s[0]) + "</span>" : ""; };
let spotMarks = [];
function spotHide() { spotMarks.forEach(m => m.remove()); spotMarks = []; G.src("spot", EMPTY); }
function spotShow(it, s = spotOf(it)) { // draws the landmarks; returns their points so the camera can include them
  spotHide();
  if (!s || !s[1]) return [];
  const pts = [], lines = [];
  const add = (ll, text) => { const el = mkEl("lm", "<i></i><span>" + esc(text) + "</span>"); spotMarks.push(new maplibregl.Marker({ element: el, anchor: "left", offset: [-6, 0] }).setLngLat(ll).addTo(map)); };
  for (const m of s[1]) {
    if (typeof m[0] === "string") {
      const cs = m[1]; lines.push({ type: "Feature", geometry: { type: "LineString", coordinates: cs }, properties: {} });
      const a = cs[0], b = cs[cs.length - 1]; add([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], m[0]); pts.push(...cs);
    } else { add([m[0], m[1]], m[2]); pts.push([m[0], m[1]]); }
  }
  G.src("spot", { type: "FeatureCollection", features: lines });
  return pts;
}
const SPOT_CONTS = ["North America", "South America", "Europe", "Africa", "Asia", "Oceania"];
function spotTourItems(spec) {
  if (spec.cities) return spotItems(it => it.kind === "city").sort((a, b) => a.co.localeCompare(b.co) || b.pop - a.pop);
  if (spec.cont) return spotItems(it => it.kind === "country" && (COUNTRY.get(it.n) || {}).cont === spec.cont).sort((a, b) => cenOf(a)[0] - cenOf(b)[0]);
  const C = course(spec.co);
  return spotItems(it => it.kind === "region" && it.co === spec.co).sort((a, b) => (C.order.get(a.id) ?? 1e9) - (C.order.get(b.id) ?? 1e9));
}

/* ================= learn: the Learn tab ================= */
let learnCo = null, learnFilter = "", courseFlown = null, courseCam = null; // the course the globe last flew to, and the view it left
const METHOD = [
  ["Small groups, not lists.", "You hold about 4 to 7 new things at once, so every country is split into named groups of neighbors."],
  ["Anchor, then neighbors.", "Each group starts with its biggest or best-known place. Every next one is learned by what it touches: \"Vermont is just west of New Hampshire.\""],
  ["A picture for each shape.", "Michigan is a mitten, Oklahoma a frying pan, Italy a boot. The stranger the picture, the better it sticks."],
  ["Say the sequence.", "Rows and coastlines become chains: Washington, Oregon, California down the coast. Short phrases lock the order in."],
  ["Test early.", "Trying to recall, even when you miss, builds memory faster than rereading. Each lesson goes Meet, Find (outlines on), Recall (outlines off)."],
  ["Mix in old groups.", "Recall slips in places from earlier groups, so you learn to tell them apart, not just repeat the last few."],
  ["Fix mix-ups directly.", "Wayfinder notices which places you confuse and drills them side by side."],
  ["Use landmarks.", "Borders often follow things you can see from above: rivers, lakes, coasts, ruler-straight survey lines. Spot it tips point them out with teal markers, so you find the place by looking, not guessing."],
  ["Hang cities on states.", "Learn the states first, then place each city inside its state and relative to a bigger city nearby."],
  ["Review right before you forget.", "Learned places come back in Review after 1, 3, 7, 21 and 60 days."]
];
const natKey = ni => "~nature|" + NAT_SETS[ni].n;
function lessonLabel(spec) {
  if (spec.kind === "nat") return NAT_SETS[spec.ni].n;
  if (spec.kind === "test") return "Map test";
  const C = course(spec.co), g = C.groups[spec.gi];
  return g.name + (spec.kind === "c" ? " cities" : "");
}
function renderLearn() {
  const P = $("pane-learn");
  if (learnCo && COUNTRY.has(learnCo)) return renderCourse(P, learnCo);
  learnCo = null;
  const cur = S.learn.cur && COUNTRY.has(S.learn.cur) ? S.learn.cur : "United States";
  const nx = nextLesson(cur);
  const pairs = confPairs().slice(0, 5);
  const cos = [...REGIONS_BY_CO.keys()].filter(co => regionsOf(co).length >= 3);
  const prog = co => { const C = COURSES.get(co); const done = Object.keys(S.learn.les).filter(k => k.startsWith(co + "|") && k.endsWith("|r")).length; return { done, total: C ? C.groups.length : 0 }; };
  const masteredIn = co => { const rs = regionsOf(co); return [rs.filter(r => status(rec(r.id)) === "mastered").length, rs.length]; };
  const started = co => Object.keys(S.learn.les).some(k => k.startsWith(co + "|")) || S.learn.test[co];
  cos.forEach(co => course(co));
  const list = cos.filter(co => norm(co).includes(norm(learnFilter))).sort((a, b) => (!!started(b) - !!started(a)) || (!!LEARN[b] - !!LEARN[a]) || (REGION_TIER1.has(b) - REGION_TIER1.has(a)) || regionsOf(b).length - regionsOf(a).length);
  P.innerHTML =
    "<div class='lnext'><small>" + (nx ? "Up next · " + esc(cur) : esc(cur) + " complete") + "</small><b>" + (nx ? esc(lessonLabel(nx)) : "Every lesson done") + "</b><span>" +
    (nx ? (nx.kind === "test" ? "Fill in all " + course(cur).n + " " + pl(course(cur).tw) + " from memory." : nx.kind === "c" ? course(cur).groups[nx.gi].cities.length + " cities, placed inside the " + pl(course(cur).tw) + " you know" : course(cur).groups[nx.gi].items.length + " " + pl(course(cur).tw) + " · Meet, Find, Recall · about 3 min") : "Pick another country below, or catch up in Review.") + "</span>" +
    (nx ? "<button class='go' id='lStartNext'>Start lesson</button>" : "") + "</div>" +
    "<div class='btnrow' style='margin-top:8px'><button class='ghost' data-open='" + esc(cur) + "'>Open " + esc(cur.length > 16 ? "course" : cur) + "</button><button class='ghost' id='lTestCur'>Map test</button></div>" +
    (pairs.length ? "<h4>Your mix-ups</h4>" + pairs.map(p => "<div class='mix'><span>" + esc(short(p.a.n)) + " ↔ " + esc(short(p.b.n)) + " <small class='muted'>" + esc(p.a.co) + "</small></span><em>" + p.n + "×</em></div>").join("") + "<button class='go big' id='lMix' style='margin-top:10px'>Drill my mix-ups</button>" : "") +
    natSection() + spotSection() + nameSection() +
    "<h4>How to actually memorize places</h4><details class='method'><summary>The method behind every lesson</summary><ol>" + METHOD.map(([a, b]) => "<li><b>" + a + "</b> " + b + "</li>").join("") + "</ol></details>" +
    "<h4>Courses</h4><label class='field'><svg class='ic' viewBox='0 0 24 24'><circle cx='11' cy='11' r='7'/><path d='m20 20-3.5-3.5'/></svg><input id='lfilter' type='search' placeholder='Find a country' value='" + esc(learnFilter) + "' autocomplete='off'></label>" +
    "<div style='margin-top:4px'>" + list.map(co => { const p = prog(co), [m, n] = masteredIn(co), t = S.learn.test[co]; return "<button class='crow' data-open='" + esc(co) + "'><span class='nm'>" + esc(co) + (LEARN[co] ? "<span class='badge'>Guide</span>" : "") + "<small>" + n + " " + pl(course(co).tw) + " · " + p.done + " of " + p.total + " lessons" + (t ? " · test best " + t.best + "%" : "") + "</small><span class='minibar'><i style='width:" + Math.round(100 * m / n) + "%'></i></span></span><em>" + (m ? m + " mastered" : "") + "</em></button>"; }).join("") + "</div>" +
    "<p class='muted'>Courses marked Guide have hand-written memory tricks. The rest use generated groups and directions.</p>";
  const lf = $("lfilter"); lf.addEventListener("input", () => { learnFilter = lf.value; const pos = lf.selectionStart; renderLearn(); const n = $("lfilter"); n.focus(); n.setSelectionRange(pos, pos); });
  P._nx = nx; P._cur = cur;
}
function nameSection() {
  const ds = (NAMES.decoders || []).map((d, i) => [d, i, decoderItems(d).length]).filter(x => x[2]);
  if (!ds.length) return "";
  return "<h4>Name decoder</h4><p class='muted' style='margin-top:-2px'>Many names spell out where they are: Uttar Pradesh is the Northern Province, Hebei is North of the River. Learn the word parts once and they place dozens of states for you.</p>" +
    "<div class='chips'>" + ds.map(([d, i, n]) => "<button class='chip nmchip' data-names='" + i + "'>" + esc(d.t) + " <em>" + n + "</em></button>").join("") + "</div>";
}
function natSection() {
  if (!NAT_SETS.length) return "";
  const done = NAT_SETS.filter((x, i) => S.learn.les[natKey(i)]).length, nx = Math.max(0, NAT_SETS.findIndex((x, i) => !S.learn.les[natKey(i)]));
  return "<h4>Rivers, seas and mountains</h4><p class='muted' style='margin-top:-2px'>Straits, deserts, islands and the rest of the physical map, with a memory line for each.</p>" +
    "<div class='btnrow' style='margin-top:0'><button class='ghost' data-natset='" + nx + "'>" + (done ? "Next: " : "Start with ") + esc(NAT_SETS[nx].n) + "</button></div>" +
    "<details class='method' style='margin-top:8px'><summary>All " + NAT_SETS.length + " lessons" + (done ? " · " + done + " done" : "") + "</summary><div class='chips' style='margin-top:10px'>" + NAT_SETS.map((x, i) => { const d = S.learn.les[natKey(i)]; return "<button class='chip' data-natset='" + i + "'>" + esc(x.n) + " <em>" + (d ? d.acc + "%" : x.items.length) + "</em></button>"; }).join("") + "</div></details>";
}
function spotSection() {
  const chip = (attrs, label, n) => n ? "<button class='chip' " + attrs + ">" + esc(label) + " <em>" + n + "</em></button>" : "";
  const regCos = Object.keys(SPOT.regions || {}).filter(co => COUNTRY.has(co));
  return "<h4>Landmark tricks</h4><p class='muted' style='margin-top:-2px'>Where a border follows something you can see from above, like a river, a lake or a ruler-straight line. Take a tour, and the same tips pop up whenever you miss one.</p>" +
    "<div class='chips'>" + regCos.map(co => chip("data-tour-co='" + esc(co) + "'", co, spotTourItems({ co }).length)).join("") + "</div>" +
    "<div class='chips'>" + SPOT_CONTS.map(c => chip("data-tour-cont='" + esc(c) + "'", "Countries: " + c, spotTourItems({ cont: c }).length)).join("") + chip("data-tour-cities", "Cities", spotTourItems({ cities: true }).length) + "</div>";
}
function renderCourse(P, co) {
  if (courseFlown !== co && mode !== "learn") {
    // remember the game's view so closing the sheet without a lesson puts it back (no free hint for the live question)
    if (!courseCam) courseCam = { center: map.getCenter(), zoom: map.getZoom() };
    courseFlown = co; const c = COUNTRY.get(co); if (c) G.fitLL(boundsLL(c.main), 1400, 6, isPhone() ? null : { left: $("sheet").offsetLeft + $("sheet").offsetWidth + 30 }); }
  const C = course(co), nx = nextLesson(co), t = S.learn.test[co];
  const rs = regionsOf(co), m = rs.filter(r => status(rec(r.id)) === "mastered").length;
  const done = C.groups.filter(g => lessonRec(co, g, "r")).length;
  P.innerHTML = "<button class='back' id='lBack'><svg class='ic' viewBox='0 0 24 24'><path d='M15 18l-6-6 6-6'/></svg>All courses</button>" +
    "<h2 class='ctitle'>" + esc(co) + (C.hand ? "<span class='badge'>Guide</span>" : "") + "</h2><p class='intro'>" + esc(C.intro) + "</p>" +
    "<div class='tiles tiles2' style='margin-top:12px'>" + tile(done + "/" + C.groups.length, "Lessons") + tile(m + "/" + rs.length, "Mastered") + tile(t ? t.best + "%" : "–", "Test best") + "</div>" +
    (() => { const n = spotTourItems({ co }).length; return n ? "<button class='spotbtn' data-tour-co='" + esc(co) + "'><i></i>Landmark tour <em>" + n + " tips</em></button>" : ""; })() +
    (() => { const n = nameRegions(co).length; return n ? "<button class='spotbtn nmbtn' data-names-co='" + esc(co) + "'><i></i>What the names mean <em>" + n + " " + (n === 1 ? "name" : "names") + "</em></button>" : ""; })() +
    "<h4>Lessons</h4>" + C.groups.map((g, gi) => {
      const r = lessonRec(co, g, "r"), c = lessonRec(co, g, "c"), up = nx && nx.gi === gi && nx.kind !== "test";
      return "<div class='lesson" + (up ? " nextup" : "") + "'><div class='lh'><span class='num" + (r ? " done" : "") + "'>" + (r ? "✓" : gi + 1) + "</span><span class='lt'>" + esc(g.name) + "<small>" + g.items.map(i => esc(short(i.n))).join(", ") + "</small></span></div>" +
        "<div class='lb'><button data-les='" + gi + "' data-k='r'" + (up && nx.kind === "r" ? " class='pri'" : "") + ">" + cap1(pl(C.tw)) + " <em>" + (r ? r.acc + "%" : g.items.length) + "</em></button>" +
        (g.cities.length ? "<button data-les='" + gi + "' data-k='c'" + (up && nx.kind === "c" ? " class='pri'" : "") + ">Cities <em>" + (c ? c.acc + "%" : g.cities.length) + "</em></button>" : "") + "</div></div>";
    }).join("") +
    "<h4>Check yourself</h4><div class='btnrow' style='margin-top:0'><button class='" + (nx && nx.kind === "test" ? "go" : "ghost") + "' id='lTest'>Map test · all " + rs.length + "</button><button class='ghost' id='lPractice'>Practice in Endless</button></div>" +
    "<p class='muted'>The map test asks for every " + esc(C.tw) + " in random order and fills the map in as you go. Aim for 90% on the first try.</p>";
  P.scrollTop = 0;
}
$("pane-learn").addEventListener("click", e => {
  const t = e.target, P = $("pane-learn");
  const op = t.closest("[data-open]"); if (op) { learnCo = op.dataset.open; renderLearn(); P.scrollTop = 0; return; }
  if (t.closest("#lBack")) { learnCo = null; renderLearn(); return; }
  if (t.closest("#lStartNext")) { closeSheet(); startLesson(P._nx); return; }
  if (t.closest("#lTestCur")) { closeSheet(); startLesson({ co: P._cur, kind: "test" }); return; }
  if (t.closest("#lMix")) { closeSheet(); startLesson({ kind: "mix" }); return; }
  const nt = t.closest("[data-names],[data-names-co]");
  if (nt) { closeSheet(); startLesson(nt.dataset.namesCo ? { kind: "names", co: nt.dataset.namesCo } : { kind: "names", di: +nt.dataset.names }); return; }
  const ns = t.closest("[data-natset]"); if (ns) return startLesson({ kind: "nat", ni: +ns.dataset.natset });
  const tr = t.closest("[data-tour-co],[data-tour-cont],[data-tour-cities]");
  if (tr) { closeSheet(); startLesson(tr.dataset.tourCo ? { kind: "spot", co: tr.dataset.tourCo } : tr.dataset.tourCont ? { kind: "spot", cont: tr.dataset.tourCont } : { kind: "spot", cities: true }); return; }
  const l = t.closest("[data-les]"); if (l) { closeSheet(); startLesson({ co: learnCo, gi: +l.dataset.les, kind: l.dataset.k }); return; }
  if (t.closest("#lTest")) { closeSheet(); startLesson({ co: learnCo, kind: "test" }); return; }
  if (t.closest("#lPractice")) { closeSheet(); S.set.countries = [learnCo]; if (!S.set.kinds.includes("region")) S.set.kinds.push("region"); save(); setMode("endless"); toast("Practicing " + learnCo); }
});

/* ================= learn: running a lesson ================= */
let L = null, lMarks = [], lTimer = 0;
const STEP_NAME = { meet: "Meet", find: "Find", recall: "Recall", test: "Map test" };
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function startLesson(spec) {
  if (!DATA_OK || !spec) return;
  closeSheet(); closeLayers();
  clearTimeout(autoT); clearTimeout(lTimer);
  if (mode !== "learn") L_prevMode = mode === "daily" ? (S.mode || "endless") : mode;
  Q = null; G.clear(); lClear(true);
  mode = "learn"; studySel = null; session = { n: 0, sum: 0, streak: 0 };
  $("searchWrap").hidden = true;
  let items, title, sub, steps, C = null, g = null, review = [], screens = null;
  if (spec.kind === "mix") {
    const pairs = confPairs().slice(0, 4); if (!pairs.length) return toast("No mix-ups yet");
    items = [...new Set(pairs.flatMap(p => [p.a, p.b]))];
    title = "Mix-ups"; sub = "Tell them apart"; steps = ["meet", "find", "recall"];
    screens = pairs.map(p => ({ pair: p }));
  } else if (spec.kind === "test") {
    C = course(spec.co); items = shuffle(regionsOf(spec.co)); title = spec.co; sub = "Map test"; steps = ["test"];
  } else if (spec.kind === "spot") {
    if (spec.co) C = course(spec.co);
    items = spotTourItems(spec); title = "Landmark tour"; sub = spec.co || (spec.cont ? "Countries · " + spec.cont : "Cities"); steps = ["meet"];
  } else if (spec.kind === "names") {
    const d = spec.co ? null : (NAMES.decoders || [])[spec.di]; if (!spec.co && !d) return;
    if (spec.co) C = course(spec.co);
    items = spec.co ? nameRegions(spec.co) : decoderItems(d); title = "Name decoder"; sub = spec.co || d.lang; steps = ["meet"];
  } else if (spec.kind === "nat") {
    const set = NAT_SETS[spec.ni]; if (!set) return;
    items = spec.items || set.items; title = set.n; sub = spec.items ? "Your misses" : "Nature"; steps = ["meet", "find", "recall"];
  } else if (spec.kind === "miss") {
    C = course(spec.co); items = spec.items; title = "Your misses"; sub = spec.co; steps = ["meet", "find", "recall"];
  } else {
    C = course(spec.co); g = C.groups[spec.gi]; if (!g) return;
    items = spec.kind === "c" ? g.cities : g.items; title = g.name + (spec.kind === "c" ? " cities" : ""); sub = spec.co; steps = ["meet", "find", "recall"];
    // interleave up to 3 places from earlier finished groups into Recall
    const earlier = C.groups.slice(0, spec.gi).filter(x => lessonRec(spec.co, x, spec.kind));
    review = shuffle(earlier.flatMap(x => spec.kind === "c" ? x.cities : x.items)).slice(0, 3);
  }
  if (!items.length) return toast("Nothing to learn here yet");
  if (spec.co) { S.learn.cur = spec.co; save(); }
  L = { spec, C, g, items, review, title, sub, steps, si: -1, screens, isCity: items[0].kind === "city", isCountry: items[0].kind === "country" || items[0].kind === "nature", tour: spec.kind === "spot" || spec.kind === "names", names: spec.kind === "names", co: spec.co || null, t0: Date.now(), first: new Map(), misses: [] };
  $("bar").classList.add("lrn"); $("card").classList.add("lrn"); $("cardX").hidden = false;
  lNextStep();
}
let L_prevMode = "endless";
function lClear(keepMode) {
  clearTimeout(lTimer);
  lMarks.forEach(m => m.remove()); lMarks = []; spotHide();
  G.src("lrn", EMPTY);
  $("bar").classList.remove("lrn"); $("card").classList.remove("lrn"); $("cardX").hidden = true; $("backBtn").hidden = true;
  $("skipBtn").querySelector(".t").textContent = "Show me"; G.src("line", EMPTY);
  if (!keepMode) L = null;
}
function lExit() {
  if (!L) return;
  const co = L.co; L = null; lClear();
  setMode(L_prevMode && L_prevMode !== "learn" ? L_prevMode : "endless");
  if (co) learnCo = co;
  openSheet("learn");
}
function lNextStep() {
  L.si++;
  if (L.si >= L.steps.length) return lFinish();
  L.step = L.steps[L.si];
  if (L.step === "meet") {
    L.screens = L.screens && L.screens[0] && L.screens[0].pair ? L.screens : [{ overview: true }].concat(L.items.map(it => ({ it })));
    if (L.spec.kind === "miss") L.screens = L.items.map(it => ({ it }));
    L.mi = 0; return lMeet();
  }
  L.queue = L.step === "recall" ? shuffle(L.items.concat(L.review)) : shuffle(L.items);
  L.first = new Map(); L.misses = [];
  L.total = L.queue.length; L.done = new Set(); L.fb = null; L.cur = null;
  if (L.step === "test") L.t0 = Date.now();
  lFit(1100);
  lAsk();
}
function lFitBounds() {
  const pts = [];
  const add = it => { if (it.kind === "city") pts.push([it.lon, it.lat]); else { const [[w, s], [e, n]] = boundsLL(it.box); pts.push([w, s], [e, n]); } };
  if (L.isCity && L.step === "recall") { L.items.concat(L.review).forEach(c => { add(c); const st = regionByName(c.co, c.a1); if (st) add(st); }); }
  else if (L.step === "test" || L.step === "recall") {
    const cos = [...new Set(L.items.concat(L.review).map(i => i.co))];
    cos.forEach(co => { const c = COUNTRY.get(co); if (c) { const [[w, s], [e, n]] = boundsLL(c.main); pts.push([w, s], [e, n]); } });
    if (L.step === "recall") L.items.concat(L.review).forEach(add);
  } else if (L.step === "meet" && L.screens[L.mi] && L.screens[L.mi].pair) { const p = L.screens[L.mi].pair; add(p.a); add(p.b); }
  else {
    L.items.forEach(add);
    if (L.isCity) L.items.forEach(c => { const st = regionByName(c.co, c.a1); if (st) add(st); });
  }
  const lb = new maplibregl.LngLatBounds(pts[0], pts[0]); pts.forEach(p => lb.extend(p));
  return lb;
}
function lFit(ms) { if (!L) return; G.fitLL(lFitBounds(), ms, L.isCity ? 10 : 8); }
function lLayers() {
  ["ref", "dots", "prog-region", "prog-country"].forEach(id => vis(id, false));
  applyBase(false); vis("countries", S.opt.borders !== "off");
  const cityClose = L && L.isCity && L.step === "meet" && L.screens && L.screens[L.mi] && L.screens[L.mi].it; // zoomed into one city: the simplified state lines would cut through it
  const showLines = L && !L.isCountry && !cityClose && (L.step === "meet" || L.step === "find" || L.step === "test" || (L.isCity && L.step === "recall"));
  vis("lrn-fill", !cityClose); vis("lrn-line", !cityClose);
  if (showLines && L.co) { vis("states", true); filt("states", ["==", ["get", "co"], L.co]); }
  else if (showLines) { vis("states", true); filt("states", null); }
  else vis("states", false);
}
function lSetMarks(list) {
  lMarks.forEach(m => m.remove()); lMarks = [];
  for (const m of list) {
    let el;
    if (m.dot) { el = mkEl("cd" + (m.cls ? " " + m.cls : ""), "<i></i>" + (m.text ? "<span>" + esc(m.text) + "</span>" : "")); lMarks.push(new maplibregl.Marker({ element: el, anchor: "left", offset: [-7, 0] }).setLngLat(m.ll).addTo(map)); }
    else { el = mkEl("lbl" + (m.cls ? " " + m.cls : ""), esc(m.text)); const mk = new maplibregl.Marker({ element: el, anchor: "center" }).setLngLat(m.ll).addTo(map); mk._lbl = true; lMarks.push(mk); }
  }
  declutter();
}
// Keep lesson labels from piling on top of each other: city dots stay put; place names slide just above or
// below their spot, highlighted ones first, and a label with no free room hides until you zoom in.
function declutter() {
  const box = el => el.getBoundingClientRect(), placed = [], pad = 3;
  const hit = r => placed.some(q => r.left < q.right + pad && r.right > q.left - pad && r.top < q.bottom + pad && r.bottom > q.top - pad);
  for (const m of lMarks) if (!m._lbl) placed.push(box(m.getElement()));
  const lbls = lMarks.filter(m => m._lbl).sort((a, b) => (/chip|lg/.test(b.getElement().className) ? 1 : 0) - (/chip|lg/.test(a.getElement().className) ? 1 : 0));
  for (const m of lbls) { m.setOffset([0, 0]); m.getElement().style.visibility = ""; }
  for (const m of lbls) {
    const el = m.getElement(), r0 = box(el), h = r0.height + 2;
    let ok = false;
    for (const dy of [0, -h, h, -2 * h, 2 * h]) {
      const r = { left: r0.left, right: r0.right, top: r0.top + dy, bottom: r0.bottom + dy };
      if (!hit(r)) { m.setOffset([0, dy]); placed.push(r); ok = true; break; }
    }
    if (!ok) el.style.visibility = "hidden";
  }
}
map.on("moveend", () => { if (lMarks.length) declutter(); });
function lShapes(list) { // [item, fill color, fill opacity, line color, line width]
  G.src("lrn", { type: "FeatureCollection", features: list.map(([it, c, o, lc, w, lo]) => ({ type: "Feature", geometry: it.f.geometry, properties: { c, o, lc: lc || c, w: w || 2, lo: lo == null ? 0.95 : lo } })) });
}
function lCard(name, tagText) {
  $("card").hidden = false;
  $("qtag").textContent = tagText; $("qtag").className = "tag lrn";
  $("qkind").textContent = L.title; $("qkind").className = "tag";
  $("qname").textContent = name;
  $("qsub").textContent = L.sub;
  const dd = $("dailyDots");
  if (L.steps.length > 1) { dd.hidden = false; dd.innerHTML = L.steps.map((s, i) => "<i title='" + STEP_NAME[s] + "'" + (i < L.si ? " style='background:var(--good)'" : i === L.si ? " class='cur'" : "") + "></i>").join(""); }
  else dd.hidden = true;
}
function lBar({ msg, go, back = false, skip = null }) {
  setBar({ msg, go, goOn: !!go });
  $("backBtn").hidden = !back;
  if (skip) { $("skipBtn").hidden = false; $("skipBtn").querySelector(".t").textContent = skip; }
  hud();
}
function infoHtml(it, opts = {}) {
  const inf = infoOf(it);
  return "<span class='hook'>" + esc(inf.hook) + "</span>" + spotHtml(it) + nameHtml(it) + (opts.noFacts ? "" : "<span class='facts'>" + [inf.rel].concat(inf.facts).filter(Boolean).map(esc).join(" · ") + "</span>");
}
/* --- Meet: preview the whole group, then each place with its hook --- */
function lMeet() {
  const sc = L.screens[L.mi], n = L.screens.length;
  const ofItems = L.items;
  const colorOf = it => LCOL[ofItems.indexOf(it) % LCOL.length];
  const metUpTo = sc.overview ? ofItems.length : sc.it ? ofItems.indexOf(sc.it) + 1 : 0;
  let shapes = [], marks = [];
  if (sc.pair) {
    const { a, b } = sc.pair;
    shapes = [[a, "#5cc8ff", 0.45, "#5cc8ff", 3], [b, "#ffc23d", 0.45, "#ffc23d", 3]];
    marks = [{ ll: labelPt(a), text: short(a.n), cls: "lg chip" }, { ll: labelPt(b), text: short(b.n), cls: "lg chip" }];
    const d = dir8(labelPt(b), labelPt(a)), ia = infoOf(a), ib = infoOf(b);
    lCard(short(a.n) + " vs " + short(b.n), "Mix-up " + (L.mi + 1) + " of " + n);
    lBar({ msg: "<strong>" + esc(a.n) + "</strong> is the one to the <strong>" + d + "</strong>." + "<span class='facts'><b style='color:#5cc8ff'>" + esc(short(a.n)) + ":</b> " + esc(ia.hook) + "</span><span class='facts'><b style='color:#ffc23d'>" + esc(short(b.n)) + ":</b> " + esc(ib.hook) + "</span>", go: L.mi < n - 1 ? "Next" : "Practice", back: L.mi > 0 });
    lShapes(shapes); lSetMarks(marks); applyLayers(); G.fitLL(lFitBounds(), 1000, 8); return;
  }
  if (L.tour) return lTour(sc, n);
  if (L.isCity) {
    const it = sc.it;
    const st = it && regionByName(it.co, it.a1);
    const states = [...new Set(ofItems.map(c => regionByName(c.co, c.a1)).filter(Boolean))];
    shapes = states.map(s => [s, "#ffffff", s === st ? 0.16 : 0.04, s === st ? "#c9b8ff" : "#ffffff", s === st ? 3 : 1, s === st ? 1 : 0.4]);
    marks = states.map(s => ({ ll: labelPt(s), text: short(s.n), cls: s === st ? "chip" : "" }));
    ofItems.slice(0, metUpTo).forEach(c => marks.push({ dot: true, ll: [c.lon, c.lat], text: c.n.replace(/\s+/g, " "), cls: c === it ? "cur" : "" }));
  } else {
    shapes = ofItems.map((it, i) => i < metUpTo ? [it, colorOf(it), sc.it === it ? 0.5 : 0.22, sc.it === it ? "#ffffff" : colorOf(it), sc.it === it ? 3.2 : 1.6] : [it, "#ffffff", 0.05, "#ffffff", 1, 0.5]);
    marks = ofItems.slice(0, metUpTo).map(it => it.dot && sc.it === it ? { dot: true, ll: cenOf(it), text: it.n, cls: "cur" } : { ll: labelPt(it), text: short(it.n), cls: sc.it === it ? "lg chip" : "" });
    ofItems.slice(0, metUpTo).forEach(it => { if (it.dot && sc.it !== it) marks.push({ dot: true, ll: cenOf(it) }); });
  }
  lShapes(shapes); lSetMarks(marks); applyLayers();
  if (sc.overview) {
    lCard(L.title, "Meet");
    const known = L.C ? L.C.groups.slice(0, L.spec.gi).filter(x => lessonRec(L.co, x, "r")).length : 0;
    lBar({ msg: "<strong>" + ofItems.length + " " + (L.isCity ? "cities" : pl(L.C ? L.C.tw : "place")) + " in this lesson.</strong>" + (L.g && L.g.tip ? "<span class='hook'>" + esc(L.g.tip) + "</span>" : "") + (L.isCity ? "<span class='facts'>Each city is placed inside its " + esc(L.C.tw) + " and measured from a bigger city nearby.</span>" : known ? "<span class='facts'>Recall will also mix in places from earlier groups.</span>" : ""), go: "Meet them", skip: "Skip to practice" });
  } else {
    const it = sc.it;
    lCard(it.n.replace(/\s+/g, " "), "Meet " + L.mi + " of " + (n - 1));
    lBar({ msg: infoHtml(it), go: L.mi < n - 1 ? "Next" : "Start practice", back: L.mi > 0, skip: "Skip to practice" });
  }
  if (sc.it) spotShow(sc.it); else spotHide();
  if (sc.it) lFlyToPlace(sc.it);
  else G.fitLL(lFitBounds(), 1000, L.isCity ? 9 : 8);
}
// Meet takes you to the place it is talking about: a state is framed with a ring of its
// neighbors around it, a city is flown in close enough to see it on the satellite, with
// its state outline around it when the state is small enough to fit.
function lFlyToPlace(it) {
  if (it.kind === "city") {
    const st = regionByName(it.co, it.a1), lb = new maplibregl.LngLatBounds([it.lon, it.lat], [it.lon, it.lat]);
    if (st) { const [[w, s], [e, n]] = boundsLL(st.box); lb.extend([w, s]).extend([e, n]); }
    let z = 8;
    try { const cam = map.cameraForBounds(lb, { padding: G.pad() }); if (cam && isFinite(cam.zoom)) z = cam.zoom; } catch (e) {}
    z = Math.min(9, Math.max(isPhone() ? 7.5 : 8, z));
    return lFlyTo([it.lon, it.lat], z, 1400);
  }
  const [[w, s], [e, n]] = boundsLL(it.box), mx = Math.max((e - w) * 0.45, 0.4), my = Math.max((n - s) * 0.45, 0.3);
  const lb = new maplibregl.LngLatBounds([w - mx, Math.max(-85, s - my)], [e + mx, Math.min(85, n + my)]);
  G.fitLL(lb, 1300, it.kind === "nature" ? 6.5 : 8);
}
// flyTo that keeps the target centered in the open area between the card and the bar.
function lFlyTo(center, zoom, ms) {
  const p = G.pad();
  map.flyTo({ center, zoom, offset: [(p.left - p.right) / 2, (p.top - p.bottom) / 2], duration: dur(ms), essential: true });
}
/* --- Landmark tour: one place per screen, zoomed to it and its landmarks --- */
function lTour(sc, n) {
  if (sc.overview) {
    spotHide(); lShapes([]); lSetMarks([]); applyLayers();
    lCard(L.title, L.sub);
    if (L.names) {
      const d = L.co ? null : (NAMES.decoders || [])[L.spec.di];
      lCard(d ? d.t : "What the names mean", "Overview");
      lBar({ msg: d ? "<strong>" + L.items.length + " places, " + esc(d.lang) + "</strong><span class='hook gloss'>" + d.parts.map(([w, m]) => "<b>" + esc(w) + "</b> = " + esc(m)).join("<i>·</i>") + "</span><span class='facts'>Learn these word parts, then watch how each name gives its position away.</span>"
        : "<strong>" + L.items.length + " names in " + esc(L.co) + " that mean something.</strong><span class='hook'>Read each name as a sentence (North of the River, Land of Five Rivers) and it points you to the right spot.</span><span class='facts'>The meaning also shows after every guess on these places.</span>", go: "Start" });
      G.fitLL(lFitBounds(), 1000, 6); return;
    }
    lBar({ msg: "<strong>" + L.items.length + " places you can find by a landmark.</strong><span class='hook'>For each one, look for the teal markers: the river, lake, coast or straight line that tells you where it starts.</span><span class='facts'>These tips also show up whenever you miss one of these places.</span>", go: "Start tour" });
    G.fitLL(lFitBounds(), 1000, 6); return;
  }
  const it = sc.it, nm = it.n.replace(/\s+/g, " ");
  let shapes = [], marks = [];
  if (it.kind === "city") {
    const st = regionByName(it.co, it.a1);
    if (st) { shapes.push([st, "#ffffff", 0.08, "#c9b8ff", 2.4, 0.9]); }
    marks.push({ dot: true, ll: [it.lon, it.lat], text: nm, cls: "cur" });
  } else {
    shapes.push([it, L.names ? "#ffc23d" : "#4de0d0", 0.2, "#ffffff", 3]);
    marks.push({ ll: labelPt(it), text: short(nm), cls: "lg chip" });
  }
  lShapes(shapes); lSetMarks(marks); applyLayers();
  lCard(nm, (L.names ? "Name " : "Tip ") + L.mi + " of " + (n - 1));
  const s = spotOf(it), sub = it.kind === "city" ? (it.a1 && it.a1 !== it.n ? it.a1 + ", " : "") + it.co : it.kind === "region" ? it.co : (COUNTRY.get(it.n) || {}).cont || "";
  const shape = it.kind === "region" && L.C && L.C.hooks.get(it.id);
  $("qsub").textContent = sub;
  lBar({ msg: "<span class='hook'>" + esc(L.names ? nameOf(it) || "" : s ? s[0] : "") + "</span>" + (shape ? "<span class='facts'><b>Shape:</b> " + esc(shape) + "</span>" : ""), go: L.mi < n - 1 ? "Next" : "Finish", back: L.mi > 1 });
  const pts = answerPts(it).concat(L.names ? spotShow(it, nameTip(it)) : spotShow(it));
  const lb = new maplibregl.LngLatBounds(pts[0], pts[0]); pts.forEach(p => lb.extend(p));
  G.fitLL(lb, 1100, it.kind === "city" ? 10 : it.kind === "region" ? 7.5 : 6.5);
}
/* --- Find / Recall / Test --- */
function lAsk() {
  clearTimeout(lTimer); spotHide();
  L.fb = null;
  if (!L.queue.length) return lNextStep();
  const it = L.cur = L.queue.shift();
  const isRev = L.review.includes(it);
  const k = L.done.size + 1, tot = L.total;
  lCard(it.n.replace(/\s+/g, " "), STEP_NAME[L.step] + " " + Math.min(k, tot) + " of " + tot + (isRev ? " · review" : ""));
  const wide = it.kind === "nature" && (b => (b[1][0] - b[0][0]) > 110)(lFitBounds().toArray()); // more than one side of the globe shows at once
  const how = L.step === "find" ? (L.isCity ? "Tap its dot." : it.kind === "nature" ? "Tap it among the highlighted places." : "Tap it among the outlined areas.") : L.step === "test" ? "Tap it on the map." : L.isCity ? "No dots now. Tap where it is." : "No outlines now. Tap where it is.";
  lBar({ msg: "<strong>" + how + (wide ? " Spin the globe if you need to." : "") + "</strong><span class='sm'>" + (L.step === "find" ? "Recognize it first; recall comes next." : L.step === "test" ? "First-try answers count. Misses come back at the end." : isRev ? "From an earlier group: keeps old ones fresh." : "Wrong answers come back after two more.") + "</span>", go: "", skip: "Show me" });
  lDraw();
}
function lDraw() {
  const shapes = [], marks = [];
  const okIt = it => L.done.has(it.id);
  if (L.isCity) {
    const states = [...new Set(L.items.map(c => regionByName(c.co, c.a1)).filter(Boolean))];
    if (L.step === "find") states.forEach(s => shapes.push([s, "#ffffff", 0.03, "#ffffff", 1, 0.35]));
    for (const c of L.items.concat(L.review)) {
      if (okIt(c)) marks.push({ dot: true, ll: [c.lon, c.lat], text: c.n.replace(/\s+/g, " "), cls: "ok" });
      else if (L.step === "find") marks.push({ dot: true, ll: [c.lon, c.lat] });
    }
    if (L.fb) {
      const { it, tapped, guess } = L.fb;
      marks.push({ dot: true, ll: [it.lon, it.lat], text: it.n.replace(/\s+/g, " "), cls: "cur" });
      if (tapped && tapped !== it) marks.push({ dot: true, ll: [tapped.lon, tapped.lat], text: tapped.n.replace(/\s+/g, " "), cls: "bad" });
      const st = regionByName(it.co, it.a1); if (st) shapes.push([st, "#c9b8ff", 0.12, "#c9b8ff", 2.5]);
      if (guess) G.line(guess, [it.lon, it.lat]);
    }
  } else {
    const pool = L.step === "test" ? L.items : L.items.concat(L.review);
    for (const it of pool) {
      if (okIt(it)) shapes.push([it, "#43d39a", 0.32, "#43d39a", 1.4]);
      else if (L.step === "find") shapes.push([it, "#ffffff", 0.07, "#ffffff", 1.8]);
    }
    pool.filter(okIt).forEach(it => marks.push({ ll: labelPt(it), text: short(it.n), cls: "ok" }));
    if (L.step === "find") pool.filter(it => it.dot && !okIt(it)).forEach(it => marks.push({ dot: true, ll: cenOf(it) }));
    if (L.fb) {
      const { it, tapped } = L.fb;
      if (tapped && tapped !== it) { shapes.push([tapped, "#ff6b57", 0.4, "#ff6b57", 2.5]); marks.push({ ll: labelPt(tapped), text: short(tapped.n), cls: "bad chip" }); }
      shapes.push([it, "#ffc23d", 0.5, "#ffffff", 3]); marks.push({ ll: labelPt(it), text: short(it.n), cls: "lg chip" });
    }
  }
  lShapes(shapes); lSetMarks(marks); applyLayers();
}
function lTap(e) {
  if (!L) return;
  if (L.step === "meet") return;
  if (!L.cur || L.fb || L.wait) return;
  const ll = e.lngLat.wrap(), p = [ll.lng, ll.lat], it = L.cur, k = G.pxPerKm(ll);
  let ok = false, tapped = null;
  if (L.isCity) {
    const pool = L.items.concat(L.review);
    if (L.step === "find") {
      let bd = Infinity; for (const c of pool) { if (L.done.has(c.id) && c !== it) continue; const q = map.project([c.lon, c.lat]), d = Math.hypot(q.x - e.point.x, q.y - e.point.y); if (d < bd) { bd = d; tapped = c; } }
      if (bd > 34) return toast("Tap one of the dots");
      ok = tapped === it;
    } else {
      const dist = gdist(p, [it.lon, it.lat]), K = (COUNTRY.get(it.co) || { K: 200 }).K;
      ok = dist <= Math.max(25, 15 + 0.16 * K) || dist * k < 16;
      L.lastDist = dist;
      if (!ok) { tapped = pool.filter(c => c !== it).sort((a, b) => gdist(p, [a.lon, a.lat]) - gdist(p, [b.lon, b.lat]))[0]; if (tapped && gdist(p, [tapped.lon, tapped.lat]) > 60) tapped = null; }
    }
  } else {
    const nat = it.kind === "nature";
    const near = f => nat ? natDist(f.item, p) * k < (f.item.line || f.item.dot ? 24 : 9) : d3.geoContains(f, p) || distToShape(f, p) * k < 9;
    if (L.step === "find") {
      tapped = nat ? L.items.filter(x => near(x.f)).sort((a, b) => natDist(a, p) - natDist(b, p) || a.area - b.area)[0] : L.items.find(x => d3.geoContains(x.f, p)) || L.items.find(x => near(x.f));
      if (!tapped) return toast(nat ? "Tap one of the highlighted places" : "Tap one of the outlined areas");
      ok = tapped === it;
    } else if (nat) {
      ok = near(it.f) || natDist(it, p) <= natTol(it);
      if (!ok) tapped = natAt(p, NAT_SETS[L.spec.ni].items.filter(x => x !== it));
    } else {
      ok = near(it.f);
      if (!ok) { const f = regionAt(p, L.co); tapped = f ? f.item : null; if (!tapped && !L.co) { const f2 = regionAt(p); tapped = f2 ? f2.item : null; } }
    }
  }
  lAnswer(ok, tapped, p);
}
function lAnswer(ok, tapped, guessPt) {
  const it = L.cur, first = !L.first.has(it.id);
  if (first) {
    L.first.set(it.id, ok);
    if (!ok) L.misses.push(it);
    if (L.step === "recall" || L.step === "test") learn(it, ok ? 100 : 15, ok ? GOOD : AGAIN);
    if (ok && L.step !== "find") clearConfusion(it);
  }
  if (!ok && tapped) noteConfusion(it, tapped);
  G.src("line", EMPTY);
  if (ok) {
    L.done.add(it.id);
    lDraw();
    const msgs = ["Yes.", "Got it.", "Right.", "Nice.", "Exactly."];
    setBar({ msg: "<strong style='color:var(--good)'>" + rnd(msgs) + "</strong> " + esc(it.n.replace(/\s+/g, " ")) + (L.isCity && L.lastDist != null && L.step !== "find" ? " <span class='muted'>(" + fmtKm(L.lastDist) + " off)</span>" : ""), go: "" });
    L.wait = true;
    lTimer = setTimeout(() => { L && (L.wait = false, lAsk()); }, dur(650) || 250);
    return;
  }
  // wrong: show both, explain, and bring it back soon
  L.fb = { it, tapped, guess: L.isCity && L.step !== "find" ? guessPt : null };
  L.queue.splice(Math.min(2, L.queue.length), 0, it);
  lDraw();
  const inf = infoOf(it);
  let head;
  if (!tapped && !guessPt) head = "<strong>" + esc(it.n) + "</strong> is highlighted.";
  else if (L.isCity) head = (tapped ? "That's near <strong>" + esc(tapped.n.replace(/\s+/g, " ")) + "</strong>. " : "") + "<strong>" + esc(it.n.replace(/\s+/g, " ")) + "</strong> is " + (guessPt ? fmtKm(gdist(guessPt, [it.lon, it.lat])) + " away" : "here") + ".";
  else head = tapped ? "That's <strong>" + esc(tapped.n) + "</strong>. " + esc(short(it.n)) + " is the highlighted one, " + dir8(labelPt(tapped), labelPt(it)) + " of it." : (it.kind === "nature" ? "Not quite" : "That's outside " + esc(L.co || "the area")) + ". <strong>" + esc(it.n) + "</strong> is highlighted.";
  const sp = spotShow(it);
  setBar({ msg: head + (sp.length ? spotHtml(it, "tipq spotq") : "<span class='tipq'><b>Remember:</b> " + esc(inf.hook) + (L.isCity ? " " + esc(inf.rel) : !tapped && inf.rel ? " " + esc(inf.rel) : "") + "</span>") + nameHtml(it), go: "Got it" });
  G.ensure(answerPts(it).concat(guessPt && L.isCity ? [guessPt] : [], sp));
}
let L_lastCo = null;
function lGo() {
  if (!L) return lExitTo(L_lastCo);
  if (L.step === "meet") { if (L.mi < L.screens.length - 1) { L.mi++; lMeet(); } else lNextStep(); return; }
  if (L.fb) { L.fb = null; G.src("line", EMPTY); lAsk(); }
}
function lBack() { if (L && L.step === "meet" && L.mi > 0) { L.mi--; lMeet(); } }
function lSkip() {
  if (!L) return;
  if (L.step === "meet") return lNextStep();
  if (L.cur && !L.fb && !L.wait) lAnswer(false, null, null);
}
function lFinish() {
  const sp = L.spec, final = L.steps[L.steps.length - 1];
  const assessed = [...L.first.entries()];
  const right = assessed.filter(([, ok]) => ok).length, acc = assessed.length ? Math.round(100 * right / assessed.length) : 100;
  const secs = Math.round((Date.now() - L.t0) / 1000), misses = L.misses.filter((x, i, a) => a.indexOf(x) === i);
  let title, body = "", next = null;
  if (sp.kind === "spot" || sp.kind === "names") {
    const spec = L.spec, co = L.co, n = L.items.length; L_lastCo = co;
    lClear(); L = null; $("card").hidden = true;
    setBar({ msg: "<strong>Tour done.</strong> Pick what's next.", go: "Next" });
    modal((sp.kind === "names" ? "<h2>Name tour done</h2><p>" + n + " names decoded. The meaning shows again after every guess on these places, and in their lessons.</p>" :
      "<h2>Landmark tour done</h2><p>" + n + " landmark tricks. You'll see them again, with the markers, whenever you miss one of these places.</p>") +
      "<div class='btnrow'><button class='ghost' id='lmAgain'>Again</button><button class='go' id='lmDone'>Done</button></div>");
    $("lmAgain").onclick = () => { closeModal(); startLesson(spec); };
    $("lmDone").onclick = () => { closeModal(); lExitTo(co); };
    return;
  }
  if (sp.kind === "test") {
    const t = S.learn.test[sp.co] || { best: 0 }; const isBest = acc > (t.best || 0);
    S.learn.test[sp.co] = { best: Math.max(acc, t.best || 0), last: acc, t: Date.now(), secs };
    title = "Map test · " + acc + "%";
    body = "<p>" + right + " of " + assessed.length + " on the first try in " + Math.floor(secs / 60) + ":" + String(secs % 60).padStart(2, "0") + "." + (isBest && t.best ? " New best." : "") + (acc >= 90 ? " That's mastery. Keep it with Review." : " Aim for 90%.") + "</p>";
  } else {
    if (sp.kind === "nat" && !sp.items) S.learn.les[natKey(sp.ni)] = { t: Date.now(), acc };
    if (L.g) S.learn.les[lessonKey(sp.co, L.g, sp.kind)] = { t: Date.now(), acc };
    title = (sp.kind === "mix" ? "Mix-ups drilled" : esc(L.title) + " learned") + " · " + acc + "%";
    body = "<p>" + (final === "recall" ? "Recall: " + right + " of " + assessed.length + " on the first try." : "") + " These come back in Review, so they stick.</p>";
  }
  save();
  if (sp.co) { next = nextLesson(sp.co); }
  if (sp.kind === "nat") { const ni = NAT_SETS.findIndex((x, i) => !S.learn.les[natKey(i)]); if (ni >= 0) next = { kind: "nat", ni }; }
  const res = "<div class='res'>" + tile(acc + "%", "First try") + tile(misses.length, "Missed") + tile(Math.floor(secs / 60) + ":" + String(secs % 60).padStart(2, "0"), "Time") + "</div>";
  const missList = misses.length ? "<p class='mlist'>To work on: " + misses.slice(0, 12).map(m => "<b>" + esc(short(m.n)) + "</b>").join(", ") + (misses.length > 12 ? " and " + (misses.length - 12) + " more" : "") + "</p>" : "";
  const spec = L.spec, missItems = misses, co = L.co; L_lastCo = co;
  lClear(); L = null;
  $("card").hidden = true;
  setBar({ msg: "<strong>Lesson done.</strong> Pick what's next.", go: "Next" });
  modal("<h2>" + title + "</h2>" + body + res + missList +
    "<div class='btnrow'>" + (missItems.length && spec.kind !== "mix" ? "<button class='ghost' id='lmMiss'>" + (missItems.length === 1 ? "Learn the one I missed" : "Learn my " + missItems.length + " misses") + "</button>" : "<button class='ghost' id='lmAgain'>Again</button>") +
    (next ? "<button class='go' id='lmNext'>Next: " + esc(next.kind === "test" ? "map test" : lessonLabel(next)) + "</button>" : "<button class='go' id='lmDone'>Done</button>") + "</div>" +
    "<div class='btnrow' style='margin-top:8px'><button class='ghost' id='lmCourse'>Back to course</button></div>");
  const go = s => { closeModal(); startLesson(s); };
  if ($("lmMiss")) $("lmMiss").onclick = () => go(spec.kind === "nat" ? { kind: "nat", ni: spec.ni, items: missItems } : { co, kind: "miss", items: missItems });
  if ($("lmAgain")) $("lmAgain").onclick = () => go(spec);
  if ($("lmNext")) $("lmNext").onclick = () => go(next);
  const toCourse = () => { closeModal(); lExitTo(co); };
  $("lmCourse").onclick = toCourse;
  if ($("lmDone")) $("lmDone").onclick = toCourse;
}
function lExitTo(co) { lClear(); setMode(L_prevMode && L_prevMode !== "learn" ? L_prevMode : "endless"); learnCo = co || null; openSheet("learn"); }
// In the regular quiz: after a miss, show the memory hook and a way into the right lesson.
function quizTip(it) {
  if (it.kind === "nature") return "<span class='tipq'><b>Remember:</b> " + esc(it.hook) + " <button class='link' data-learn='" + esc(it.id) + "'>Learn this set</button></span>";
  if (it.kind === "country") return spotHtml(it, "tipq spotq");
  try {
    const inf = infoOf(it);
    const txt = it.kind === "city" ? inf.hook + " " + inf.rel : inf.hook;
    return (spotOf(it) ? spotHtml(it, "tipq spotq").replace(/<\/span>$/, "") : "<span class='tipq'><b>Remember:</b> " + esc(txt)) + (groupOf(it).gi >= 0 ? " <button class='link' data-learn='" + esc(it.id) + "'>Learn this area</button>" : "") + "</span>";
  } catch (e) { return ""; }
}
$("msg").addEventListener("click", e => {
  const b = e.target.closest("[data-learn]");
  if (!b) { if ($("bar").classList.contains("clip")) { msgOpen = !msgOpen; fitMsg(); } return; }
  const it = BYID.get(b.dataset.learn); if (!it) return;
  if (it.kind === "nature") return startLesson({ kind: "nat", ni: it.set });
  const { gi } = groupOf(it);
  if (gi >= 0) startLesson({ co: it.co, gi, kind: it.kind === "city" ? "c" : "r" });
});

/* ================= boot ================= */
if (/[?&]debug\b/.test(location.search)) window.__wf = { map, BYID, labelPt, startLesson, openSheet, course, lAsk, nextQuestion, get Q() { return Q; }, set Q(v) { Q = v; }, get L() { return L; }, get S() { return S; } };
if ("serviceWorker" in navigator && location.protocol === "https:") addEventListener("load", () => navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch(() => {}));
/* Live updates: GitHub Pages lets browsers (and the iPhone app's web view) cache files for 10 minutes, so ask
   the server directly whether index.html or app.js changed. Opening the app on a stale copy reloads at once,
   coming back to it reloads, and mid-game a small button offers it. */
if (location.protocol === "https:") (() => {
  // The script URLs exactly as index.html loads them (with any ?v=), so the cache checks below match them.
  const src = n => { const el = document.querySelector('script[src*="' + n + '"]'); return el ? el.getAttribute("src") : n; };
  const files = ["./", src("app.js"), src("fsrs.js"), src("learn-data.js"), src("spot-data.js"), src("names-data.js")], seen = {};
  const tagOf = r => r.ok && (r.headers.get("etag") || r.headers.get("last-modified"));
  let stale = false;
  const check = async (list = files) => {
    await Promise.all(list.map(async f => {
      try {
        const tag = tagOf(await fetch(f, { method: "HEAD", cache: "no-store" }));
        if (!tag) return;
        if (!(f in seen)) seen[f] = tag; else if (seen[f] !== tag) stale = true;
      } catch (e) {}
    }));
    return stale;
  };
  // Refill the browser cache with the new files first, so the reload can't pick up the old copies again.
  const reload = async () => {
    save();
    $("updBtn").hidden = true;
    try { await Promise.all(files.map(f => fetch(f, { cache: "reload" }))); } catch (e) {}
    location.reload();
  };
  $("updBtn").onclick = reload;
  (async () => {
    // Tags of the copies this page was actually built from (what the cache holds), then compare with the server.
    await Promise.all(files.map(async f => { try { const t = tagOf(await fetch(f, { cache: "force-cache" })); if (t) seen[f] = t; } catch (e) {} }));
    const key = "wayfinder_fresh_reload", last = +sessionStorage.getItem(key) || 0;
    if (await check() && Date.now() - last > 30000) { sessionStorage.setItem(key, Date.now()); reload(); }
  })();
  document.addEventListener("visibilitychange", async () => { if (!document.hidden && await check()) reload(); });
  // GitHub Pages gives every file a new tag on each deploy, so one tiny request for the page itself is enough here.
  setInterval(async () => { if (!document.hidden && (stale || await check(["./"]))) $("updBtn").hidden = false; }, 10000);
})();
const natP = fetch("data/nature.json?v=1").then(r => r.ok ? r.json() : null).catch(() => null); // the app works without it
const dataP = fetch("data/geo.json?v=4").then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
Promise.all([dataP, mapReady, natP]).then(([D, , N]) => {
  const { cityFeats } = buildData(D);
  if (N) buildNature(N);
  else { S.set.kinds = S.set.kinds.filter(k => k !== "nature"); if (!S.set.kinds.length) S.set.kinds = ["city", "region"]; }
  G.src("countries", { type: "FeatureCollection", features: countryFeatures.map(f => ({ type: "Feature", geometry: f.geometry, properties: { id: f.properties.id } })) });
  G.src("regions", { type: "FeatureCollection", features: regionFeatures.map(f => ({ type: "Feature", geometry: f.geometry, properties: { id: f.properties.id, co: f.properties.co } })) });
  G.src("cities", { type: "FeatureCollection", features: cityFeats });
  const T = D.borders || D.regions, cObj = (D.borders || D.countries).objects.countries, rObj = T.objects.regions;
  G.src("bline", { type: "Feature", properties: {}, geometry: topojson.mesh(D.borders || D.countries, cObj, (a, b) => a !== b) });
  G.src("sline", { type: "FeatureCollection", features: [...REGIONS_BY_CO.keys()].map(co => ({ type: "Feature", properties: { co }, geometry: topojson.mesh(T, rObj, (a, b) => a !== b && a.properties.co === co && b.properties.co === co) })) });
  landT = D.borders || D.countries;
  DATA_OK = true;
  S.set.countries = S.set.countries.filter(co => COUNTRY.has(co));
  if (S.mode === "weak") S.mode = "review";
  const params = new URLSearchParams(location.search), pm = params.get("mode") === "weak" ? "review" : params.get("mode");
  setMode(MODE_NAME[pm] ? pm : MODE_NAME[S.mode] && S.mode !== "daily" ? S.mode : "endless");
  if (!S.intro) intro();
}).catch(err => {
  console.error(err);
  setBar({ msg: "<strong>Couldn't load the map data.</strong> Check your connection and reload.", go: "Reload" });
  $("goBtn").onclick = () => location.reload();
});
})();
