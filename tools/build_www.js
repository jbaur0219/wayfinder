// Builds www/ for the iOS app. The app opens the live site (capacitor.config.json server.url), so every
// merge to main reaches the phone with no new TestFlight build. www/ only holds the offline screen
// (server.errorPath) and the start file Capacitor requires.
// Usage: npm run build   (or npm run ios to build, sync and open Xcode)
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const out = path.join(root, "www");

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
for (const f of ["index.html", "offline.html"]) fs.copyFileSync(path.join(__dirname, "app", f), path.join(out, f));
fs.copyFileSync(path.join(root, "icon-180.png"), path.join(out, "icon-180.png"));
console.log("Built www/ (" + fs.readdirSync(out).join(", ") + ")");
