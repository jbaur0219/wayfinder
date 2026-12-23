// Checks daily-data.js against the city data: every city exists under that exact name, none is listed twice, and none
// needs its state to tell it apart, such as "Portland (Maine)" (the question only shows the city and its country).
// Usage: node tools/check_daily.js
const fs = require("fs"), path = require("path"), root = path.join(__dirname, "..");
const read = f => JSON.parse(fs.readFileSync(path.join(root, "data", f), "utf8"));
global.window = {}; require("../daily-data.js");
const slug = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, ""); // same ids as app.js
const ids = new Set([...read("geo.json").cities, ...read("places.json").towns].map(([n, co]) => slug(co) + "|" + slug(n))), seen = new Map(), bad = [];
window.WF_DAILY.rounds.forEach((round, i) => {
  let n = 0;
  for (const co in round) for (const name of round[co].split(", ")) {
    const id = slug(co) + "|" + slug(name), at = name + ", " + co + " (round " + (i + 1) + ")"; n++;
    if (!ids.has(id)) bad.push("not in the data: " + at);
    if (seen.has(id)) bad.push("listed twice: " + at + " and round " + seen.get(id));
    if (name.includes("(")) bad.push("needs its state: " + at);
    seen.set(id, i + 1);
  }
  console.log("Round " + (i + 1) + ": " + n + " cities, " + Object.keys(round).length + " countries");
});
bad.forEach(b => console.error(b));
process.exit(bad.length ? 1 : 0);
