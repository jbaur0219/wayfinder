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

/* ================= saved state (this browser) ================= */
const LS = "wayfinder_sat_v1";
const DEF = () => ({
  v: 3, q: 0, items: {}, days: {}, daily: {}, best: 0, intro: false, mode: "endless",
  set: { kinds: ["city", "region"], countries: [], depth: "all" },
  opt: { base: "sat", borders: true, states: "quiz", labels: "auto", line: true, auto: false, colorStudy: true, dots: true, motion: true }
});
let S = DEF();
function loadState(raw) {
  const s = DEF();
  if (!raw || typeof raw !== "object") return s;
  if (raw.items) s.items = raw.items;
  if (raw.days) s.days = raw.days;
  if (raw.q) s.q = raw.q;
  if (raw.daily) s.daily = raw.daily;
  if (raw.best) s.best = raw.best;
  if (raw.intro) s.intro = true;
  if (raw.mode) s.mode = raw.mode;
  if (raw.set) {
    if (Array.isArray(raw.set.kinds)) s.set.kinds = raw.set.kinds.filter(k => ["city", "region", "country"].includes(k));
    else if (raw.set.kind) s.set.kinds = raw.set.kind === "both" ? ["city", "region"] : [raw.set.kind];
    if (!s.set.kinds.length) s.set.kinds = ["city", "region"];
    if (Array.isArray(raw.set.countries)) s.set.countries = raw.set.countries;
    if (raw.set.depth) s.set.depth = raw.set.depth;
  }
  if (raw.opt) Object.assign(s.opt, raw.opt);
  return s;
}
try { S = loadState(JSON.parse(localStorage.getItem(LS))); } catch (e) {}
let saveT = 0;
function save() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) {} }, 150); }
addEventListener("pagehide", () => { try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) {} });

/* ================= map (starts before the data arrives) ================= */
const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services/";
const EMPTY = { type: "FeatureCollection", features: [] };
const ZW = (a, b, c) => ["interpolate", ["linear"], ["zoom"], 1, a, 4, b, 8, c];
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
      countries: { type: "geojson", data: EMPTY, promoteId: "id" },
      regions: { type: "geojson", data: EMPTY, promoteId: "id" },
      cities: { type: "geojson", data: EMPTY, promoteId: "id" },
      hl: { type: "geojson", data: EMPTY },
      line: { type: "geojson", data: EMPTY }
    },
    layers: [
      { id: "sat", type: "raster", source: "sat", layout: { visibility: S.opt.base === "sat" ? "visible" : "none" } },
      { id: "dark", type: "raster", source: "dark", layout: { visibility: S.opt.base === "dark" ? "visible" : "none" } },
      { id: "prog-region", type: "fill", source: "regions", layout: { visibility: "none" }, paint: { "fill-color": STATUS_COLOR, "fill-opacity": 0.26 } },
      { id: "prog-country", type: "fill", source: "countries", layout: { visibility: "none" }, paint: { "fill-color": STATUS_COLOR, "fill-opacity": 0.22 } },
      { id: "states", type: "line", source: "regions", paint: { "line-color": "#fff", "line-opacity": 0.55, "line-width": ZW(0.35, 0.8, 1.5) } },
      { id: "countries", type: "line", source: "countries", paint: { "line-color": "#fff", "line-opacity": 0.85, "line-width": ZW(0.7, 1.3, 2.2) } },
      { id: "hl-fill", type: "fill", source: "hl", paint: { "fill-color": ["get", "c"], "fill-opacity": 0.2 } },
      { id: "hl-line", type: "line", source: "hl", paint: { "line-color": ["get", "c"], "line-width": ZW(2, 2.6, 3.4) } },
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
const CONT_VIEW = { "Africa": [[-22, -37], [55, 38]], "Asia": [[25, -11], [150, 56]], "Europe": [[-25, 34], [45, 71]], "North America": [[-168, 6], [-52, 72]], "South America": [[-84, -56], [-33, 13]], "Oceania": [[110, -48], [180, 2]] };
const TFIX = { intendancy: "department", commissiary: "department", "captial district": "capital district" };
const slug = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "");
const norm = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function bboxOf(g) { const [[w, s], [e, n]] = d3.geoBounds(g); return [w, s, e, n]; }
const inBox = (b, [x, y]) => y >= b[1] - 0.01 && y <= b[3] + 0.01 && (b[0] <= b[2] ? x >= b[0] - 0.01 && x <= b[2] + 0.01 : x >= b[0] || x <= b[2]);
function boundsLL(b) { let [w, s, e, n] = b; if (w > e) e += 360; return [[w, s], [e, n]]; }
function polysOf(g) { return g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []; }

function buildData(D) {
  Object.assign(CONT, D.cont);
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
  shapes(list) { this.src("hl", { type: "FeatureCollection", features: list.map(([f, c]) => ({ type: "Feature", geometry: f.geometry, properties: { c } })) }); },
  line(a, b) {
    if (!S.opt.line) return;
    const ip = d3.geoInterpolate(a, b), pts = []; for (let i = 0; i <= 64; i++) pts.push(ip(i / 64));
    this.src("line", { type: "Feature", geometry: { type: "LineString", coordinates: pts } });
  },
  pad() { const p = isPhone(); const top = $("top").getBoundingClientRect().bottom + 16, bot = innerHeight - $("bar").getBoundingClientRect().top + 16; return { top: Math.max(top, 60), bottom: Math.max(bot, 60), left: p ? 20 : 40, right: p ? 20 : 70 }; },
  fitLL(b, ms = 1300, maxZoom = 16) {
    try { map.fitBounds(b, { padding: this.pad(), duration: dur(ms), maxZoom, essential: true }); }
    catch (e) { map.fitBounds(b, { duration: dur(ms), maxZoom }); }
  },
  ensure(pts) {
    const bnd = map.getBounds(); if (pts.every(p => bnd.contains(p))) return;
    const lb = new maplibregl.LngLatBounds(pts[0], pts[0]); pts.forEach(p => lb.extend(p));
    this.fitLL(lb, 900, Math.max(map.getZoom(), 3));
  },
  pxPerKm(ll) { const a = map.project(ll), b = map.project([ll.lng + 0.01, ll.lat]); return Math.hypot(b.x - a.x, b.y - a.y) / (1.1132 * Math.cos(ll.lat * Math.PI / 180)); }
};
function vis(id, on) { if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", on ? "visible" : "none"); }
function applyLayers() {
  if (!map.getLayer("states")) return;
  vis("sat", S.opt.base === "sat"); vis("dark", S.opt.base === "dark");
  vis("countries", S.opt.borders);
  const st = S.opt.states, co = mode === "study" ? null : Q && Q.item.kind !== "country" ? Q.item.co : null;
  if (st === "off" || (st === "quiz" && mode !== "study" && !co)) vis("states", false);
  else { vis("states", true); map.setFilter("states", st === "quiz" && mode !== "study" ? ["==", ["get", "co"], co] : null); }
  const showNames = S.opt.labels === "always" || (S.opt.labels === "auto" && (mode === "study" || (Q && Q.done)));
  vis("ref", showNames);
  const study = mode === "study";
  vis("dots", study && S.opt.dots);
  vis("prog-region", study && S.opt.colorStudy); vis("prog-country", study && S.opt.colorStudy && S.set.kinds.includes("country"));
}
function paintProgress() {
  for (const it of ITEMS) {
    const src = it.kind === "city" ? "cities" : it.kind === "region" ? "regions" : "countries";
    const st = status(rec(it.id));
    try { map.setFeatureState({ source: src, id: it.id }, { st }); } catch (e) {}
  }
}

/* ================= learning engine ================= */
const DAYS_FOR_BOX = [0, 0, 1, 3, 7, 21, 60];
const rec = id => S.items[id];
const isDue = (r, now) => r && ((r.dq != null && S.q >= r.dq) || (r.dt && now >= r.dt));
function status(r) { if (!r || !r.s) return "new"; if (r.b >= 4) return "mastered"; if (r.ls < 40 && r.b === 0) return "struggling"; return "learning"; }
const DEPTH = { major: 2, large: 3, all: 9 };
function inScope(it) {
  if (!S.set.kinds.includes(it.kind)) return false;
  if (S.set.countries.length && !S.set.countries.includes(it.co)) return false;
  if (it.kind === "city" && it.tier > DEPTH[S.set.depth || "all"]) return false;
  return true;
}
const recent = [], rnd = a => a[Math.floor(Math.random() * a.length)];
function weakness(it) { const r = rec(it.id); return (r.m || 0) * 2 - (r.c || 0) + (100 - (r.ls ?? 0)) / 25 - r.b; }
const isWeak = it => { const r = rec(it.id); return r && r.s && (r.m > 0 && r.b < 4 || r.ls < 70); };
function pickEndless() {
  const now = Date.now(), pool = ITEMS.filter(inScope); if (!pool.length) return null;
  const notRecent = it => !recent.includes(it.id);
  const due = pool.filter(it => isDue(rec(it.id), now) && notRecent(it)).sort((a, b) => rec(a.id).b - rec(b.id).b || (rec(a.id).dq ?? 1e12) - (rec(b.id).dq ?? 1e12));
  const learning = pool.filter(it => { const r = rec(it.id); return r && r.b < 2; }).length;
  const unseen = pool.filter(it => !rec(it.id));
  if (due.length && (Math.random() < 0.7 || !unseen.length || learning >= 10)) return due[0];
  if (unseen.length && learning < 10) {
    const kind = rnd([...new Set(unseen.map(i => i.kind))]), ofKind = unseen.filter(i => i.kind === kind);
    const minTier = Math.min(...ofKind.map(i => i.tier));
    return rnd(ofKind.filter(i => i.tier <= minTier + (Math.random() < 0.25 ? 1 : 0)));
  }
  const seen = pool.filter(it => rec(it.id) && notRecent(it)).sort((a, b) => weakness(b) - weakness(a));
  return seen.length ? rnd(seen.slice(0, 8)) : rnd(pool.filter(notRecent).length ? pool.filter(notRecent) : pool);
}
function pickWeak() {
  const pool = ITEMS.filter(it => inScope(it) && isWeak(it) && !recent.includes(it.id));
  if (!pool.length) return ITEMS.some(it => inScope(it) && isWeak(it)) ? pickEndless() : null;
  pool.sort((a, b) => weakness(b) - weakness(a)); return rnd(pool.slice(0, 5));
}
function learn(it, score) {
  const now = Date.now(), r = S.items[it.id] || (S.items[it.id] = { s: 0, c: 0, m: 0, b: 0 });
  S.q++; r.s++; r.ls = score; r.lt = now; delete r.dq; delete r.dt;
  if (score >= 70) { r.c++; r.b = Math.min(r.b + 1, 6); if (r.b === 1) r.dq = S.q + 7; else r.dt = now + DAYS_FOR_BOX[r.b] * DAY - 3600e3; }
  else if (score >= 40) { r.b = Math.max(r.b - 1, 0); r.dq = S.q + 4; }
  else { r.m++; r.b = 0; r.dq = S.q + 3; }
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
let mode = "endless", Q = null, session = { n: 0, sum: 0, streak: 0 }, autoT = 0, DATA_OK = false, dirtyScope = false;
const MODE_NAME = { endless: "Endless", weak: "Weak spots", daily: "Daily 5", study: "Study map" };
const KIND_WORD = { city: "City", region: "State / province", country: "Country" };
function framing(it) {
  if (it.kind === "country") { const c = COUNTRY.get(it.n); return CONT_VIEW[c.cont] || boundsLL(c.main); }
  const c = COUNTRY.get(it.co);
  let [[w, s], [e, n]] = c ? boundsLL(c.main) : [[it.lon - 5, it.lat - 5], [it.lon + 5, it.lat + 5]];
  if (it.kind === "region") { const [[w2, s2], [e2, n2]] = boundsLL(it.box); w = Math.min(w, w2); s = Math.min(s, s2); e = Math.max(e, e2); n = Math.max(n, n2); }
  else { w = Math.min(w, it.lon); e = Math.max(e, it.lon); s = Math.min(s, it.lat); n = Math.max(n, it.lat); }
  const MIN = 8;
  if (e - w < MIN) { const m = (w + e) / 2; w = m - MIN / 2; e = m + MIN / 2; }
  if (n - s < MIN * 0.6) { const m = (s + n) / 2; s = m - MIN * 0.3; n = m + MIN * 0.3; }
  return [[w, s], [e, n]];
}
function setBar({ msg, go, goOn = true, hint = false, skip = false, score = null }) {
  $("msg").innerHTML = msg;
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
  $("qtag").textContent = tagText; $("qtag").className = "tag " + tagCls;
  $("qkind").textContent = it.kind === "city" ? (it.cap === 1 ? "Capital city" : "City") : it.kind === "region" ? it.t : "Country";
  $("qname").textContent = it.n;
  $("qsub").textContent = it.kind === "country" ? "Somewhere in " + (COUNTRY.get(it.n).cont) : it.co;
  const dd = $("dailyDots");
  if (mode === "daily") { const ds = dailyState(); dd.hidden = false; dd.innerHTML = [0, 1, 2, 3, 4].map(i => "<i" + (i < ds.sc.length ? " style='background:" + scoreCol(ds.sc[i]) + "'" : i === ds.sc.length ? " class='cur'" : "") + "></i>").join(""); }
  else dd.hidden = true;
}
const scoreCol = s => s >= 70 ? "var(--good)" : s >= 40 ? "var(--mid)" : "var(--bad)";
function nextQuestion() {
  clearTimeout(autoT);
  G.clear();
  let it;
  if (mode === "daily") {
    const ds = dailyState();
    if (ds.sc.length >= 5) { Q = null; applyLayers(); $("card").hidden = true; setBar({ msg: "<strong>Today's Daily 5 is done.</strong> " + ds.sc.reduce((a, b) => a + b, 0) + " / 500. A new set unlocks at midnight.", go: "See results" }); hud(); return; }
    it = dailyItems(today())[ds.sc.length];
  } else it = mode === "weak" ? pickWeak() : pickEndless();
  if (!it) {
    Q = null; $("card").hidden = true; applyLayers();
    setBar(mode === "weak"
      ? { msg: "<strong>No weak spots here.</strong> Places you miss in Endless collect here for extra practice.", go: "Play Endless" }
      : { msg: "<strong>Nothing to quiz with these settings.</strong> Open the menu to pick what to play.", go: "Open menu" });
    hud(); return;
  }
  Q = { item: it, guess: null, done: false, hint: false };
  const r = rec(it.id);
  if (mode === "daily") showCard(it, "Round " + (dailyState().sc.length + 1) + " of 5", "daily");
  else showCard(it, !r ? "New" : r.m && r.b === 0 ? "Missed before" : "Review", !r ? "new" : r.m && r.b === 0 ? "miss" : "rev");
  setBar({ msg: isPhone() ? "Tap the globe to drop your pin" : "Click the globe to drop your pin. Zoom in for precision.", go: "Guess", goOn: false, hint: true, skip: true });
  applyLayers();
  G.fitLL(framing(it), 1300, it.kind === "country" ? 4 : 9);
  hud();
}
function placePin(ll) {
  if (!Q || Q.done) return;
  Q.guess = [ll.lng, ll.lat];
  G.setPin([ll.lng, ll.lat]);
  $("goBtn").disabled = false;
  $("msg").innerHTML = "Drag the pin or tap again to move it, then <strong>Guess</strong>.";
}
function scoreFor(it, g) {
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
  learn(it, res.score);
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
  } else {
    const tapped = g ? (it.kind === "region" ? regionAt(g) : countryAt(g)) : null;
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
  const next = res.score >= 70 ? (r.b >= 2 ? "Next review in " + plural(DAYS_FOR_BOX[r.b], "day") + "." : "Comes back once more soon.") : "Comes back in a few questions.";
  const capped = Q.hint ? " Hint used, max 60." : "";
  const last = mode === "daily" && dailyState().sc.length >= 5;
  setBar({ msg: head + ".<span class='sm'>" + WORD(res.score) + ". " + (mode === "daily" ? "" : next) + capped + "</span>", go: last ? "See results" : "Next", score: res.score });
  applyLayers();
  G.ensure(pts);
  hud();
  $("goBtn").focus({ preventScroll: true });
  if (S.opt.auto && res.score >= 70 && mode !== "daily") autoT = setTimeout(() => { if (Q && Q.done) nextQuestion(); }, 1800);
}
function useHint() {
  if (!Q || Q.done || Q.hint) return;
  Q.hint = true; $("hintBtn").disabled = true;
  const it = Q.item, c = COUNTRY.get(it.co);
  let txt;
  if (it.kind === "city") {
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
  $("msg").innerHTML = "Hint: " + txt + "<span class='sm'>Max score is now 60.</span>";
}
function compass(p, c) {
  if (!c) return "middle";
  const [[w, s], [e, n]] = boundsLL(c.main); let x = p[0]; if (x < w) x += 360;
  const fx = (x - w) / (e - w || 1), fy = (p[1] - s) / (n - s || 1);
  const ns = fy > 0.62 ? "north" : fy < 0.38 ? "south" : "", ew = fx > 0.62 ? "east" : fx < 0.38 ? "west" : "";
  return ns && ew ? ns + "-" + ew : ns || ew || "middle";
}
function onGo() {
  if (mode === "study") { if (studySel) practiceCountry(studySel.co); return; }
  if (!Q) {
    if (mode === "daily") return dailySummary();
    if (mode === "weak") return setMode("endless");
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
  if (mode === "study" || !DATA_OK) { s.hidden = true; return; }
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
    t += it.kind === "region" ? esc(it.t) + " of " + esc(it.co) : "country in " + esc(COUNTRY.get(it.n).cont);
    G.shapes([[it.f, "#5cc8ff"]]);
    if (fly) G.fitLL(boundsLL(it.box), 1400, 9);
  }
  t += "<span class='sm'>" + (r && r.s ? "You: " + r.c + " of " + r.s + " right · " + st : "Not quizzed yet") + "</span>";
  setBar({ msg: t, go: "Quiz " + (it.co.length > 14 ? "this country" : it.co) });
}
function searchItems(q, n = 7) {
  const qn = norm(q.trim()); if (qn.length < 2) return [];
  const sc = i => { const nn = norm(i.n); return (nn === qn ? 8 : nn.startsWith(qn) ? 4 : 0) + (i.kind === "country" ? 3 : i.kind === "city" ? (i.tier <= 2 ? 2 : 1) : 1); };
  return ITEMS.filter(i => norm(i.n).includes(qn)).sort((a, b) => sc(b) - sc(a) || (b.pop || 0) - (a.pop || 0)).slice(0, n);
}
let sresSel = -1;
function renderSearch() {
  const hits = searchItems($("search").value); sresSel = hits.length ? 0 : -1;
  $("sres").innerHTML = hits.map((h, i) => "<button data-id='" + esc(h.id) + "'" + (i === 0 ? " class='kb'" : "") + ">" + esc(h.n) + " <small>" + (h.kind === "city" ? "city" : h.kind === "region" ? esc(h.t) : "country") + (h.kind !== "country" ? ", " + esc(h.co) : "") + "</small></button>").join("");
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
function practiceCountry(co) { S.set.countries = [co]; if (!S.set.kinds.some(k => k !== "country")) S.set.kinds = ["city", "region"]; save(); setMode("endless"); toast("Practicing " + co); }

/* ================= modes ================= */
function setMode(m) {
  if (!DATA_OK) return;
  clearTimeout(autoT);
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
  if (dirtyScope) { dirtyScope = false; if (mode === "endless" || mode === "weak") nextQuestion(); else if (mode === "study") { paintProgress(); applyLayers(); } }
}
function renderTabs() {
  document.querySelectorAll("#tabs button").forEach(b => b.classList.toggle("on", b.dataset.t === tab));
  ["play", "progress", "settings"].forEach(t => $("pane-" + t).hidden = t !== tab);
  ({ play: renderPlay, progress: renderProgress, settings: renderSettings })[tab]();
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
  weak: '<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg>',
  daily: '<svg class="ic" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/></svg>',
  study: '<svg class="ic" viewBox="0 0 24 24"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2ZM9 4v14M15 6v14"/></svg>'
};
function countsByCountry() {
  const m = new Map();
  for (const it of ITEMS) {
    if (!S.set.kinds.includes(it.kind) || (it.kind === "city" && it.tier > DEPTH[S.set.depth || "all"])) continue;
    const o = m.get(it.co) || { n: 0, mastered: 0 }; o.n++; if (status(rec(it.id)) === "mastered") o.mastered++; m.set(it.co, o);
  }
  return m;
}
let cfilter = "";
function renderPlay() {
  const weakN = ITEMS.filter(it => inScope(it) && isWeak(it)).length;
  const dd = dailyDone(), ds = S.daily[today()];
  const kindCount = k => ITEMS.filter(it => it.kind === k && (k !== "city" || it.tier <= DEPTH[S.set.depth || "all"]) && (!S.set.countries.length || S.set.countries.includes(it.co))).length;
  const counts = countsByCountry();
  const sel = new Set(S.set.countries);
  const contOn = c => { const all = [...counts.keys()].filter(co => COUNTRY.get(co) && COUNTRY.get(co).cont === c); return all.length && all.length === sel.size && all.every(co => sel.has(co)); };
  const list = [...counts].filter(([co]) => norm(co).includes(norm(cfilter))).sort((a, b) => (sel.has(b[0]) - sel.has(a[0])) || b[1].n - a[1].n);
  const scopeN = ITEMS.filter(inScope).length;
  $("pane-play").innerHTML =
    "<h4>Mode</h4><div class='modes'>" +
    mbtn("endless", "Endless", "New places mixed with ones due for review. Never ends.") +
    mbtn("weak", "Weak spots", weakN ? "<em>" + weakN + "</em> " + (weakN === 1 ? "place" : "places") + " you've missed or scored low on." : "Places you miss collect here.") +
    mbtn("daily", "Daily 5", dd ? "Done today: <em>" + ds.sc.reduce((a, b) => a + b, 0) + "</em>/500. See results." : "Same 5 places for everyone today. Score out of 500.") +
    mbtn("study", "Study map", "Explore with names on. Your progress is colored in.") +
    "</div>" +
    "<h4>Quiz me on</h4><div class='toggles' id='kindTogs'>" +
    ["city", "region", "country"].map(k => "<button class='tog" + (S.set.kinds.includes(k) ? " on" : "") + "' data-k='" + k + "'>" + { city: "Cities", region: "States & provinces", country: "Countries" }[k] + " <small>" + kindCount(k).toLocaleString() + "</small></button>").join("") + "</div>" +
    (S.set.kinds.includes("city") ? "<h4>Cities to include</h4><div class='seg' id='depthSeg'>" + [["major", "Major only"], ["large", "Large"], ["all", "All 2,600"]].map(([v, l]) => "<button data-v='" + v + "'" + ((S.set.depth || "all") === v ? " class='on'" : "") + ">" + l + "</button>").join("") + "</div>" : "") +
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
  const mb = t.closest(".mode"); if (mb) { const m = mb.dataset.m; dirtyScope = false; closeSheet(); setMode(m); return; }
  const kb = t.closest("#kindTogs .tog"); if (kb) { const k = kb.dataset.k, ks = S.set.kinds; const i = ks.indexOf(k); if (i >= 0) { if (ks.length > 1) ks.splice(i, 1); else return toast("Pick at least one"); } else ks.push(k); scopeChanged(); return; }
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
  const maxN = Math.max(10, ...bars.map(b => b.n));
  const byCo = new Map();
  for (const it of pool) { const o = byCo.get(it.co) || { co: it.co, n: 0, s: 0, m: 0 }; o.n++; const r = rec(it.id); if (r && r.s) { o.s++; if (status(r) === "mastered") o.m++; } byCo.set(it.co, o); }
  const coRows = [...byCo.values()].filter(o => o.s).sort((a, b) => b.s - a.s).slice(0, 25);
  const weak = pool.filter(isWeak).sort((a, b) => weakness(b) - weakness(a)).slice(0, 15);
  const kinds = S.set.kinds.map(k => ({ city: "cities", region: "states", country: "countries" })[k]).join(", ");
  $("pane-progress").innerHTML =
    "<h4>Your " + esc(kinds) + "</h4><div class='tiles'>" +
    tile(cnt.mastered, "Mastered", "var(--good)") + tile(cnt.learning, "Learning", "var(--mid)") + tile(cnt.struggling, "Struggling", "var(--bad)") + tile(cnt.new, "Not seen", "var(--dim)") + "</div>" +
    "<div class='tiles tiles2'>" + tile(playStreak(), "Day streak") + tile(td.n, "Today") + tile(td.n ? Math.round(td.sum / td.n) : "–", "Today's avg") + "</div>" +
    "<div class='tiles tiles2'>" + tile(total, "All answers") + tile(S.best, "Best run") + tile(dailyStreak(), "Daily streak") + "</div>" +
    "<h4>Last 14 days</h4><div class='chart'>" + bars.map(b => "<i title='" + b.n + " answers" + (b.n ? ", avg " + Math.round(b.sum / b.n) : "") + "' style='height:" + Math.max(3, 100 * b.n / maxN) + "%;background:" + (b.n ? scoreCol(b.sum / b.n) : "var(--raise)") + "'></i>").join("") + "</div><div class='chartx'><span>2 weeks ago</span><span>Today</span></div>" +
    "<h4>Weakest places</h4>" + (weak.length ? weak.map(it => { const r = rec(it.id); return "<button class='prow' data-study='" + esc(it.id) + "'><span class='nm'>" + esc(it.n) + " <small>" + (it.kind === "country" ? "country" : esc(it.co)) + "</small></span><em>" + r.c + " of " + r.s + " right</em></button>"; }).join("") + "<button class='ghost big' id='drillWeak'>Drill weak spots</button>" : "<p class='muted'>Nothing missed yet.</p>") +
    "<h4>By country</h4>" + (coRows.length ? coRows.map(o => "<button class='prow' data-co='" + esc(o.co) + "'><span class='nm'>" + esc(o.co) + "<span class='minibar'><i style='width:" + Math.round(100 * o.m / o.n) + "%'></i></span></span><em>" + o.m + " / " + o.n + " mastered</em></button>").join("") + "<p class='muted'>Tap a country to practice just that country.</p>" : "<p class='muted'>Play a few rounds and your countries show up here.</p>");
}
const tile = (v, l, c) => "<div class='tile'><b" + (c ? " style='color:" + c + "'" : "") + ">" + (typeof v === "number" ? v.toLocaleString() : v) + "</b><span>" + l + "</span></div>";
$("pane-progress").addEventListener("click", e => {
  const s = e.target.closest("[data-study]"); if (s) { closeSheet(); setMode("study"); studySelect(BYID.get(s.dataset.study), true); return; }
  const c = e.target.closest("[data-co]"); if (c) { closeSheet(); practiceCountry(c.dataset.co); return; }
  if (e.target.closest("#drillWeak")) { closeSheet(); setMode("weak"); }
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
    "<h4>Keyboard</h4><div class='kbd'><kbd>Enter</kbd><span>Guess, then next</span><kbd>H</kbd><span>Hint</span><kbd>S</kbd><span>Show me the answer</span><kbd>R</kbd><span>Recenter</span><kbd>L</kbd><span>Map layers</span><kbd>M</kbd><span>Menu</span><kbd>1-4</kbd><span>Endless, Weak spots, Daily 5, Study</span><kbd>/</kbd><span>Search (Study map)</span></div>" +
    "<h4>Your data</h4><p class='muted' style='margin:0 0 8px'>Progress is saved in this browser. Export it to move to another device.</p>" +
    "<div class='btnrow' style='margin-top:0'><button class='ghost' id='expBtn'>Export</button><button class='ghost' id='impBtn'>Import</button><button class='ghost danger' id='resetBtn'>" + (Date.now() - resetArm < 4000 ? "Tap again to erase" : "Reset") + "</button></div><input type='file' id='impFile' accept='application/json,.json' hidden>" +
    "<h4>About</h4><p class='muted'>Missed places return within a few questions. Places you get right come back after 1, 3, 7, 21 and 60 days. Four correct reviews in a row marks a place mastered.</p>" +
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
    sw("borders", "Country borders") +
    "<h4>State & province lines</h4>" + seg("states", [["off", "Off"], ["quiz", "Current country"], ["all", "All"]]) +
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
    "<div><b class='n'>2</b><span>You score up to 100. Misses come back within a few questions; places you know come back days later, until they're <strong>mastered</strong>.</span></div>" +
    "<div><b class='n'>3</b><span>Open the <strong>menu</strong> (top left) to switch modes or pick countries. The <strong>layers</strong> button (top right) toggles borders and names.</span></div></div>" +
    "<div class='btnrow'><button class='go' data-close>Let's go</button></div>");
  S.intro = true; save();
}
function dailySummary() {
  const ds = S.daily[today()]; if (!ds || ds.sc.length < 5) return;
  const items = dailyItems(today()), total = ds.sc.reduce((a, b) => a + b, 0);
  const emo = ds.sc.map(s => s >= 90 ? "🟩" : s >= 70 ? "🟢" : s >= 40 ? "🟨" : "🟥").join("");
  const share = "Wayfinder Daily 5 · " + new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" }) + "\n" + emo + " " + total + "/500\n" + location.href.split(/[?#]/)[0];
  modal("<h2>Daily 5 · " + total + " / 500</h2><p>" + (total >= 450 ? "Outstanding." : total >= 350 ? "Strong round." : total >= 250 ? "Solid. The misses are queued for review." : "The misses are queued for review in Endless.") + " Daily streak: <strong>" + dailyStreak() + "</strong>.</p>" +
    "<div class='emo'>" + emo + "</div><table class='dsum'>" + items.map((it, i) => "<tr><td>" + esc(it.n) + " <span class='muted'>" + esc(it.co) + "</span></td><td style='color:" + scoreCol(ds.sc[i]) + "'>" + ds.sc[i] + "</td></tr>").join("") + "</table>" +
    "<p class='muted'>New places at midnight.</p><div class='btnrow'><button class='ghost' id='shareBtn'>Share</button><button class='go' data-close id='keepBtn'>Keep playing</button></div>");
  $("shareBtn").onclick = async () => { try { if (navigator.share) await navigator.share({ text: share }); else { await navigator.clipboard.writeText(share); toast("Copied to clipboard"); } } catch (e) {} };
  $("keepBtn").onclick = () => { closeModal(); setMode(S.mode && S.mode !== "daily" ? S.mode : "endless"); };
}
$("goBtn").addEventListener("click", onGo);
$("hintBtn").addEventListener("click", useHint);
$("skipBtn").addEventListener("click", () => { if (Q && !Q.done) guess(true); });
$("recenterBtn").addEventListener("click", recenter);
function recenter() {
  if (mode === "study") { if (studySel) studySelect(studySel, true); else map.flyTo({ center: [15, 25], zoom: isPhone() ? 0.9 : 1.6, duration: dur(1200) }); return; }
  if (Q) G.fitLL(framing(Q.item), 900, Q.item.kind === "country" ? 4 : 9);
}
map.on("click", e => {
  closeLayers();
  if (!DATA_OK) return;
  if (mode === "study") return studyClick(e);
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
  else if (k === "s") { if (Q && !Q.done) guess(true); }
  else if (k === "r") recenter();
  else if (k === "l") $("layers").classList.contains("closed") ? openLayers() : closeLayers();
  else if (k === "m") $("sheet").classList.contains("open") ? closeSheet() : openSheet();
  else if ("1234".includes(k) && k) { closeSheet(); setMode(["endless", "weak", "daily", "study"][+k - 1]); }
  else if (k === "/" && mode === "study") { e.preventDefault(); $("search").focus(); }
});
addEventListener("resize", () => { if (!isPhone()) $("scrim").classList.remove("on"); });

/* ================= boot ================= */
if ("serviceWorker" in navigator && location.protocol === "https:") addEventListener("load", () => navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch(() => {}));
/* Live updates: GitHub Pages lets browsers (and the iPhone app's web view) cache files for 10 minutes, so ask
   the server directly whether index.html or app.js changed. Opening the app on a stale copy reloads at once,
   coming back to it reloads, and mid-game a small button offers it. */
if (location.protocol === "https:") (() => {
  const js = document.querySelector('script[src*="app.js"]');
  const files = ["./", js ? js.getAttribute("src") : "app.js"], seen = {};
  const tagOf = r => r.ok && (r.headers.get("etag") || r.headers.get("last-modified"));
  let stale = false;
  const check = async () => {
    for (const f of files) {
      try {
        const tag = tagOf(await fetch(f, { method: "HEAD", cache: "no-store" }));
        if (!tag) continue;
        if (!(f in seen)) seen[f] = tag; else if (seen[f] !== tag) stale = true;
      } catch (e) {}
    }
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
    for (const f of files) { try { const t = tagOf(await fetch(f, { cache: "force-cache" })); if (t) seen[f] = t; } catch (e) {} }
    const key = "wayfinder_fresh_reload", last = +sessionStorage.getItem(key) || 0;
    if (await check() && Date.now() - last > 30000) { sessionStorage.setItem(key, Date.now()); reload(); }
  })();
  document.addEventListener("visibilitychange", async () => { if (!document.hidden && await check()) reload(); });
  setInterval(async () => { if (!document.hidden && await check()) $("updBtn").hidden = false; }, 60000);
})();
const dataP = fetch("data/geo.json?v=3").then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
Promise.all([dataP, mapReady]).then(([D]) => {
  const { cityFeats } = buildData(D);
  G.src("countries", { type: "FeatureCollection", features: countryFeatures.map(f => ({ type: "Feature", geometry: f.geometry, properties: { id: f.properties.id } })) });
  G.src("regions", { type: "FeatureCollection", features: regionFeatures.map(f => ({ type: "Feature", geometry: f.geometry, properties: { id: f.properties.id, co: f.properties.co } })) });
  G.src("cities", { type: "FeatureCollection", features: cityFeats });
  DATA_OK = true;
  S.set.countries = S.set.countries.filter(co => COUNTRY.has(co));
  const params = new URLSearchParams(location.search), pm = params.get("mode");
  setMode(MODE_NAME[pm] ? pm : MODE_NAME[S.mode] && S.mode !== "daily" ? S.mode : "endless");
  if (!S.intro) intro();
}).catch(err => {
  console.error(err);
  setBar({ msg: "<strong>Couldn't load the map data.</strong> Check your connection and reload.", go: "Reload" });
  $("goBtn").onclick = () => location.reload();
});
})();
