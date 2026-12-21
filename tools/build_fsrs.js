// Builds fsrs.js: the FSRS-7 memory model from ts-fsrs (MIT) as one small plain script, so the site needs no build step.
// Only needed when upgrading ts-fsrs. Usage, from an empty scratch folder outside the repo:
//   npm i ts-fsrs@6.0.1 esbuild && node <repo>/tools/build_fsrs.js
const fs = require("fs"), path = require("path"), { createRequire } = require("module");
const cwd = process.cwd(), req = createRequire(path.join(cwd, "x.js"));
const dir = path.join(cwd, "node_modules/ts-fsrs"), version = JSON.parse(fs.readFileSync(path.join(dir, "package.json"))).version;
const license = fs.readFileSync(path.join(dir, "LICENSE"), "utf8").trim();
const out = req("esbuild").buildSync({
  stdin: { contents: 'import { FSRS7Model, FSRS7_DEFAULT_WEIGHTS } from "ts-fsrs/models/fsrs-7"; window.FSRS = FSRS7Model.create({ config: { weights: FSRS7_DEFAULT_WEIGHTS } });', resolveDir: cwd },
  bundle: true, minify: true, format: "iife", write: false
}).outputFiles[0].text;
fs.writeFileSync(path.join(__dirname, "../fsrs.js"), "/*! FSRS-7 memory model from ts-fsrs " + version + " (https://github.com/open-spaced-repetition/ts-fsrs). Built by tools/build_fsrs.js.\n" + license + "\n*/\n" + out);
