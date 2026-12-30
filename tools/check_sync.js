// Checks sync.js: several devices play, go offline, lose answers from the server and race each other, and in the end
// every device must have exactly what was played, once. Usage: node tools/check_sync.js [rounds]
const assert = require("assert");
global.window = {}; require("../sync.js");
const { merge, client, same, CONFIG } = window.WFSync;
CONFIG.key = "k"; CONFIG.db = "https://db";
const clone = v => JSON.parse(JSON.stringify(v));
const DEF = () => ({ v: 6, q: 0, items: {}, days: {}, daily: {}, match: { cur: null, hist: [] }, best: 0, intro: false, mode: "endless", set: { a: 1 }, opt: { b: 1 }, learn: { les: {}, test: {}, conf: {}, cur: null } });
let seed = 1; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(R() * a.length)];

// A stand-in for Firebase with the same rule as database.rules.json (each write must be exactly one revision on), which sometimes drops a request or its answer.
let store = null, flaky = 0, puts = 0;
global.fetch = async (url, opt) => {
  const ok = (b, s = 200) => ({ ok: s < 300, status: s, json: async () => clone(b) });
  await new Promise(r => setTimeout(r, R() * 3));
  if (url.includes("securetoken")) return ok({ id_token: "t", refresh_token: "r", expires_in: "3600" });
  if (R() < flaky) throw new Error("lost request");
  let res;
  if (opt.method === "PUT") {
    puts++; const b = JSON.parse(opt.body);
    if (b.h.rev !== (store ? store.h.rev : 0) + 1) res = ok({ error: "Permission denied" }, 401); else { store = b; res = ok(b); }
  } else res = ok(url.includes("/h.json") ? store && store.h : store);
  if (R() < flaky) throw new Error("lost answer");
  return res;
};
let clock = 1e12;
function device() {
  const D = { S: DEF(), m: { uid: "u", rev: 0, base: null, pend: null }, acc: { uid: "u", rt: "r" }, busy: false };
  const boot = () => { D.c = client({ version: 6, ready: () => !D.busy, get: () => D.S, load: s => ({ ...DEF(), ...s }), set: (s, m) => { D.S = s; D.m = { ...D.m, ...m }; }, meta: m => m ? (D.m = m) : D.m, account: a => a === undefined ? D.acc : (D.acc = a), persist: () => { D.disk = clone({ S: D.S, m: D.m }); }, onStatus: s => { D.status = s; } }); };
  D.crash = () => { if (D.disk) { D.disk.S = clone(D.S); D.m = clone(D.m); } boot(); };
  boot(); return D;
}
function play(D, total) {
  const id = pick(["a", "b", "c", "d", "e", "f"]), day = pick(["2026-01-01", "2026-01-02"]), S = D.S, r = S.items[id] || (S.items[id] = { s: 0, c: 0, m: 0 }), good = R() < .6;
  clock += 1000; S.q++; r.s++; good ? r.c++ : r.m++; r.lt = clock; r.ls = good ? 90 : 20; delete r.dq; if (!good) r.dq = S.q + 3;
  const d = S.days[day] || (S.days[day] = { n: 0, sum: 0, ok: 0 }); d.n++; d.sum += r.ls; if (good) d.ok++;
  const t = total.items[id] || (total.items[id] = { s: 0, c: 0, m: 0 }); t.s++; good ? t.c++ : t.m++; t.lt = clock; t.ls = r.ls;
  total.q++; const w = total.days[day] || (total.days[day] = { n: 0, sum: 0, ok: 0 }); w.n++; w.sum += r.ls; if (good) w.ok++;
  if (R() < .1) { const k = "US|" + pick(["x", "y"]); S.learn.les[k] = { t: clock, acc: clock % 97 }; total.les[k] = S.learn.les[k]; }
  if (R() < .1) { const h = { d: day, t: clock / 1000 % 1000, ids: ["a"], sc: [clock / 1000] }; S.match.hist.push(h); total.hist++; }
  if (R() < .1) { S.train = S.train || { steps: {} }; const k = pick(["s1", "s2"]); S.train.steps[k] = { t: clock, done: true, n: clock % 7 }; total.train[k] = S.train.steps[k]; } // a field sync.js knows nothing about
}
(async () => {
  const rounds = +process.argv[2] || 150;
  for (let g = 0; g < rounds; g++) {
    store = null; const n = 2 + Math.floor(R() * 2), all = Array.from({ length: n }, device), total = { q: 0, items: {}, days: {}, les: {}, hist: 0, train: {} };
    flaky = 0.2;
    for (const D of all) for (let i = 0; i < 5; i++) play(D, total); // everyone has progress before joining
    for (let i = 0; i < 60; i++) {
      const D = pick(all), x = R();
      if (x < .6) play(D, total);
      else if (x < .85) { const p = D.c.sync(); if (R() < .5) play(D, total); if (R() < .3) all.forEach(o => o !== D && R() < .5 && o.c.sync()); if (R() < .5) await p; }
      else if (x < .92) D.busy = !D.busy;
      else { await D.c.sync(); D.crash(); }
    }
    flaky = 0; for (const D of all) { D.busy = false; await D.c.sync(); }
    for (let k = 0; k < 3; k++) for (const D of all) await D.c.sync();
    for (const D of all) {
      const S = D.S, msg = "game " + g;
      assert.equal(D.status, "idle", msg); assert.equal(S.q, total.q, msg); assert.deepEqual(clone(S.days), total.days, msg);
      for (const id in total.items) for (const k of ["s", "c", "m", "lt", "ls"]) assert.equal(S.items[id][k], total.items[id][k], msg + " " + id + "." + k);
      for (const id in S.items) if (S.items[id].dq != null) assert(S.items[id].dq - S.q <= 3, msg + " dq");
      for (const k in total.les) assert.deepEqual(S.learn.les[k], total.les[k], msg);
      assert.equal(S.match.hist.length, total.hist, msg); assert.deepEqual((S.train || { steps: {} }).steps, total.train, msg);
    }
  }
  // Copied progress (export, then import on the other device) isn't counted twice when the two first join.
  const A = device(), t = { q: 0, items: {}, days: {}, les: {}, hist: 0, train: {} }; for (let i = 0; i < 20; i++) play(A, t);
  const m = merge(null, clone(A.S), clone(A.S)); for (const k of ["q", "items", "days"]) assert(same(m[k], A.S[k]), k);
  // Erasing on one synced device erases on the other, but not on one that joins later with its own progress.
  store = null; const B = device(), C = device(); await A.c.sync(); await B.c.sync(); B.S = { ...DEF(), ep: 5 }; await B.c.sync(); await A.c.sync();
  assert.equal(Object.keys(A.S.items).length, 0); play(C, t); await C.c.sync(); await A.c.sync(); assert.equal(Object.keys(A.S.items).length, 1);
  // The same Daily on two devices: the one that got further counts. Settings stay with the device.
  const x = DEF(), y = DEF(); x.daily.d = { sc: [1, 2] }; y.daily.d = { sc: [9, 9, 9] }; x.opt = { b: 7 }; const z = merge(null, x, y); assert.equal(z.daily.d.sc.length, 3); assert.equal(z.opt.b, 7);
  console.log("sync ok: " + rounds + " games, " + puts + " writes");
})().catch(e => { console.error(e); process.exit(1); });
