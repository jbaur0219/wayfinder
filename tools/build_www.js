// Builds www/ for the iOS app: copies the site and swaps the CDN scripts for local copies
// from node_modules, so the app opens without jsdelivr. Map tiles still come from Esri.
// Usage: npm run build   (or npm run ios to build, sync and open Xcode)
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const out = path.join(root, "www");
const nm = path.join(root, "node_modules");

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, "vendor"), { recursive: true });

for (const f of ["app.js", "learn-data.js", "manifest.webmanifest", "icon.svg", "icon-180.png", "icon-512.png"]) {
  fs.copyFileSync(path.join(root, f), path.join(out, f));
}
fs.cpSync(path.join(root, "data"), path.join(out, "data"), { recursive: true });

const vendor = [
  ["maplibre-gl@5.19.0/dist/maplibre-gl.js", "maplibre-gl/dist/maplibre-gl.js"],
  ["maplibre-gl@5.19.0/dist/maplibre-gl.css", "maplibre-gl/dist/maplibre-gl.css"],
  ["d3-array@3.2.4/dist/d3-array.min.js", "d3-array/dist/d3-array.min.js"],
  ["d3-geo@3.1.1/dist/d3-geo.min.js", "d3-geo/dist/d3-geo.min.js"],
  ["topojson-client@3.1.0/dist/topojson-client.min.js", "topojson-client/dist/topojson-client.min.js"],
];

let html = fs.readFileSync(path.join(root, "index.html"), "utf8");
for (const [cdn, local] of vendor) {
  const url = "https://cdn.jsdelivr.net/npm/" + cdn;
  if (!html.includes(url)) throw new Error("index.html no longer references " + url + "; update tools/build_www.js");
  const name = path.basename(local);
  fs.copyFileSync(path.join(nm, local), path.join(out, "vendor", name));
  html = html.split(url).join("vendor/" + name);
}
html = html.replace('<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>\n', "");
fs.writeFileSync(path.join(out, "index.html"), html);
console.log("Built www/ (" + fs.readdirSync(out).length + " entries)");
