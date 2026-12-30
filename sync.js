/* Backup and sync. Progress lives on the device first (localStorage), and with an account a copy lives in Firebase so every
   device of that player ends up with the same progress. This file knows two things: how to combine the progress of two devices
   (WFSync.merge), and how to talk to Firebase (WFSync.client). app.js owns the progress itself and the screens.
   Plain fetch calls instead of Firebase's own library: it is three small APIs, and the game must start fast and work offline. */
window.WFSync = (() => {
  "use strict";
  // Public by design: these only say which project to talk to. What anyone may read or write is decided by tools/firebase/database.rules.json.
  const CONFIG = { key: "AIzaSyDN9uQK7xPsLHJW80CYz_FLYOLdeF1G7z8", db: "https://wayfinder-6eb14-default-rtdb.firebaseio.com" };
  const AUTH = "https://identitytoolkit.googleapis.com/v1/accounts:", TOKEN = "https://securetoken.googleapis.com/v1/token";

  /* ---------- combining two devices ----------
     Every merge has three sides: base (what this device and the account agreed on last time), local and remote.
     Counters add up what each side did since base. Anything else goes to whoever changed it, and to the newer one when both did.
     With no base (a device joining for the first time) nothing is thrown away: both sides' progress is put together. */
  const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
  const sorted = v => Array.isArray(v) ? v.map(sorted) : isObj(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v;
  const same = (a, b) => a === b || a != null && b != null && typeof a === "object" && JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
  const copy = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
  const keys = (...os) => [...new Set(os.flatMap(o => Object.keys(o || {})))];
  const count = (joined, b, l, r) => joined ? Math.max(0, (r || 0) + (l || 0) - (b || 0)) : (l || 0) + (r || 0);

  // Settings of this device: where and what to ask, map layers, the open mode. They stay as they are on each device.
  const DEVICE = ["set", "opt", "mode", "intro", "v"];
  // Fields with rules of their own. Everything else, also fields added later, goes through other().
  const KNOWN = ["q", "items", "days", "daily", "match", "best", "learn", "ep"];

  function other(joined, b, l, r) {
    if (same(l, r)) return r;
    if (joined && same(l, b)) return r;
    if (joined && same(r, b)) return l;
    if (l === undefined) return r;
    if (r === undefined) return l;
    if (isObj(l) && isObj(r)) {
      if (typeof l.t === "number" && typeof r.t === "number") return l.t > r.t ? l : r;
      const o = {};
      for (const k of keys(l, r)) { const v = other(joined, isObj(b) ? b[k] : undefined, l[k], r[k]); if (v !== undefined) o[k] = v; }
      return o;
    }
    if (typeof l === "number" && typeof r === "number") return Math.max(l, r);
    return r;
  }
  function mergeItems(joined, b, l, r, q) {
    const out = {}, bi = b.items || {};
    for (const id of keys(r.items, l.items)) {
      const x = l.items[id], y = r.items[id], from = !x || y && (y.lt || 0) >= (x.lt || 0) ? r : l;
      const rec = copy(from === r ? y : x);
      if (x && y && (joined || x.lt !== y.lt || x.s !== y.s)) { // answered on both sides, or on one since
        const o = bi[id] || [0, 0, 0];
        ["s", "c", "m"].forEach((k, i) => { rec[k] = count(joined, o[i], x[k], y[k]); });
        if (x.mt || y.mt) rec.mt = 1;
      }
      if (rec.dq != null) rec.dq = q + rec.dq - (from.q || 0); // "ask again in a few questions" counts from each device's own number of answers
      out[id] = rec;
    }
    return out;
  }
  function mergeDays(joined, kin, b, l, r) {
    const out = {};
    for (const d of keys(r, l)) {
      const x = l[d], y = r[d];
      if (!x || !y || !joined && kin && same(x, y)) { out[d] = copy(y || x); continue; }
      out[d] = {};
      for (const k of keys(y, x)) out[d][k] = count(joined, ((b || {})[d] || {})[k], x[k], y[k]);
    }
    return out;
  }
  // A Daily is played once a day: the device that got further has it.
  function mergeDaily(l, r) {
    const out = {}, n = x => x && x.sc ? x.sc.length : -1;
    for (const d of keys(r, l)) out[d] = copy(n(l[d]) > n(r[d]) ? l[d] : r[d] || l[d]);
    return out;
  }
  function mergeMatch(joined, b, l, r) {
    const id = m => JSON.stringify([m.d, m.ids, m.sc]), had = new Set(r.hist.map(id));
    const hist = [...r.hist, ...l.hist.filter(m => !had.has(id(m)))].map((m, i) => [m, i]).sort((x, y) => x[0].d < y[0].d ? -1 : x[0].d > y[0].d ? 1 : x[1] - y[1]).map(x => copy(x[0])).slice(-300);
    const n = m => m && m.sc ? m.sc.length : -1, open = m => n(m) > 0 && n(m) < m.ids.length;
    let cur;
    if (joined && same(l.cur, b.cur)) cur = r.cur;
    else if (joined && same(r.cur, b.cur)) cur = l.cur;
    else if (l.cur && r.cur && same(l.cur.ids, r.cur.ids)) cur = n(l.cur) > n(r.cur) ? l.cur : r.cur;
    else cur = open(l.cur) || !open(r.cur) ? l.cur || r.cur : r.cur;
    return { cur: copy(cur) || null, hist };
  }
  function mergeLearn(joined, b, l, r) {
    const out = {};
    for (const k of keys(r, l)) if (!["cur", "conf", "test"].includes(k)) out[k] = copy(other(joined, b[k], l[k], r[k]));
    out.test = {};
    for (const k of keys(r.test, l.test)) {
      const x = (l.test || {})[k], y = (r.test || {})[k], t = copy(!x || y && (y.t || 0) >= (x.t || 0) ? y : x);
      if (x && y) t.best = Math.max(x.best || 0, y.best || 0);
      out.test[k] = t;
    }
    // Mix-ups count up with a mistake and down again with a right answer, and are gone at zero.
    out.conf = {};
    for (const a of keys(r.conf, l.conf)) {
      const x = (l.conf || {})[a] || {}, y = (r.conf || {})[a] || {}, z = (b.conf || {})[a] || {}, m = {};
      for (const k of keys(y, x)) { const v = joined ? count(true, z[k], x[k], y[k]) : Math.max(x[k] || 0, y[k] || 0); if (v > 0) m[k] = v; }
      if (Object.keys(m).length) out.conf[a] = m;
    }
    out.cur = l.cur || r.cur || null;
    return out;
  }
  // base is a digest() or null. local and remote are whole states that went through loadState. Neither is changed.
  function merge(base, local, remote) {
    const joined = !!base, b = base || {}, l = local, r = remote, own = {};
    for (const k of DEVICE) if (l[k] !== undefined) own[k] = copy(l[k]);
    // Erasing or importing progress on a synced device starts a new era (ep): it replaces the account's progress instead of joining it.
    if (joined && (l.ep || 0) !== (r.ep || 0)) return { ...copy((l.ep || 0) > (r.ep || 0) ? l : r), ...own };
    // An answer both sides have to the millisecond means one was copied from the other with Export: equal days are then the same day, not two.
    const kin = Object.keys(l.items).some(id => r.items[id] && l.items[id].lt && l.items[id].lt === r.items[id].lt);
    const q = joined ? count(true, b.q, l.q, r.q) : same(l.items, r.items) ? r.q || 0 : count(false, 0, l.q, r.q);
    const out = {
      q, items: mergeItems(joined, b, l, r, q), days: mergeDays(joined, kin, b.days, l.days, r.days), daily: mergeDaily(l.daily, r.daily),
      match: mergeMatch(joined, b.match || {}, l.match, r.match), best: Math.max(l.best || 0, r.best || 0), learn: mergeLearn(joined, b.learn || {}, l.learn, r.learn)
    };
    const ep = Math.max(l.ep || 0, r.ep || 0); if (ep) out.ep = ep;
    for (const k of keys(r, l)) if (!KNOWN.includes(k) && !DEVICE.includes(k)) { const v = other(joined, b[k], l[k], r[k]); if (v !== undefined) out[k] = copy(v); }
    return { ...out, ...own };
  }
  // The part of a state the next merge needs as its base: counters and whatever has no time of its own.
  function digest(s) {
    const d = {};
    for (const k of Object.keys(s)) if (!DEVICE.includes(k)) d[k] = s[k];
    d.items = Object.fromEntries(Object.entries(s.items).map(([id, r]) => [id, [r.s || 0, r.c || 0, r.m || 0]]));
    const { cur, ...learn } = s.learn; d.learn = learn;
    d.match = { cur: s.match.cur, n: s.match.hist.length, last: s.match.hist.slice(-1) };
    d.daily = Object.fromEntries(Object.entries(s.daily).slice(-3).map(([k, x]) => [k, x.sc ? x.sc.length : 0]));
    return copy(d);
  }

  /* ---------- Firebase ---------- */
  class SyncError extends Error { constructor(code) { super(code); this.code = code; } }
  async function call(url, opt = {}) {
    let res;
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 30000);
    try {
      try { res = await fetch(url, { ...opt, signal: stop.signal, cache: "no-store" }); } catch (e) { throw new SyncError("OFFLINE"); }
      let body = null; try { body = await res.json(); } catch (e) { if (res.ok && !stop.signal.aborted) return null; if (stop.signal.aborted) throw new SyncError("OFFLINE"); }
      if (res.ok) return body;
      const m = body && body.error && (body.error.message || body.error) || "HTTP_" + res.status;
      throw new SyncError(res.status >= 500 ? "OFFLINE" : String(m).split(" ")[0] === "Permission" ? "DENIED" : String(m).split(/[ :]/)[0]);
    } finally { clearTimeout(t); }
  }
  const post = (what, body) => call(AUTH + what + "?key=" + CONFIG.key, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

  // app: { get() -> state, set(state), load(raw) -> state, meta() / meta(m), persist(), account() / account(a), ready() -> bool, version, onStatus(s, info) }
  function client(app) {
    let id = null, running = null, again = false, timer = 0, status = "idle", why = "";
    const say = (s, w = "") => { status = s; why = w; app.onStatus(s, w); };
    const signedIn = () => !!app.account();
    function took(r) { id = { t: r.idToken || r.id_token, until: Date.now() + (+(r.expiresIn || r.expires_in) - 120) * 1000 }; }
    async function token() {
      if (id && Date.now() < id.until) return id.t;
      const a = app.account(); if (!a) throw new SyncError("SIGNED_OUT");
      const r = await call(TOKEN + "?key=" + CONFIG.key, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "grant_type=refresh_token&refresh_token=" + encodeURIComponent(a.rt) });
      const now = app.account(); if (!now || now.uid !== a.uid) throw new SyncError("SIGNED_OUT"); // signed out while asking
      took(r); app.account({ ...now, rt: r.refresh_token || a.rt }); return id.t;
    }
    const at = async path => CONFIG.db + "/u/" + app.account().uid + path + ".json?auth=" + await token();
    const LOST = ["TOKEN_EXPIRED", "USER_DISABLED", "INVALID_REFRESH_TOKEN", "INVALID_ID_TOKEN"];

    // The last write may have arrived although its answer never did (a tunnel, a locked phone). Then that is what both sides agree on.
    function settle(h) { const m = app.meta(); if (m.pend && h && String(h.w || "").split(",").includes(m.pend.id)) { app.meta({ ...m, rev: m.pend.rev, base: m.pend.base, pend: null }); app.persist(); } }
    async function round() {
      const uid = app.account().uid;
      const still = () => { const a = app.account(); if (!a || a.uid !== uid) throw new SyncError("SIGNED_OUT"); };
      let h = await call(await at("/h")); still();
      settle(h);
      let m = app.meta();
      if (m.uid !== uid) return "reload"; // another tab switched to a different player
      if (h && (h.v || 0) > app.version) return "update";
      if ((h ? h.rev : 0) !== m.rev || h && !m.base) {
        const all = h ? await call(await at("")) : null; still();
        if (h && !all) return "again";
        if (!app.ready()) return "waiting"; // never change progress under an open round or lesson
        if (all) {
          if ((all.h.v || 0) > app.version) return "update";
          settle(all.h); m = app.meta(); h = all.h;
          const remote = app.load(JSON.parse(all.d));
          const joined = !!m.base;
          app.set(merge(m.base, app.get(), remote), { rev: h.rev, base: digest(remote), pend: null }, joined);
        } else { // the account's copy is gone: ask for a new pass first, which fails when the account itself was deleted
          id = null; await token(); still();
          app.meta({ ...m, rev: 0, base: null, pend: null });
        }
        m = app.meta();
      }
      const s = app.get(), d = digest(s);
      if (m.base && same(d, m.base)) return "done";
      const w = Array.from(crypto.getRandomValues(new Uint8Array(6)), x => x.toString(36).padStart(2, "0")).join(""), rev = m.rev + 1;
      const seen = String(h && h.w || "").split(",").filter(Boolean).slice(-49);
      const data = JSON.stringify(s);
      app.meta({ ...m, pend: { id: w, rev, base: d } }); app.persist();
      try { await call(await at(""), { method: "PUT", body: JSON.stringify({ h: { rev, w: [...seen, w].join(","), v: app.version, t: Date.now() }, d: data }) }); }
      catch (e) { if (e.code === "DENIED") return "again"; throw e; } // another device was faster: take its progress in and try again
      still();
      const now = app.meta(); if (now.pend && now.pend.id === w) { app.meta({ ...now, rev, base: d, pend: null }); app.persist(); }
      return "done";
    }
    async function run() {
      if (!signedIn()) return;
      say("busy");
      try {
        let r = "again";
        for (let i = 0; i < 5 && r === "again"; i++) r = await round();
        if (r === "done") { const a = app.account(); if (a) app.account({ ...a, at: Date.now() }); }
        say(r === "again" ? "error" : r === "done" ? "idle" : r);
      } catch (e) {
        if (e.code === "SIGNED_OUT") return say("idle");
        if (e.code === "Auth") { id = null; return say("error"); } // an expired pass: the next try gets a new one
        if (e.code === "USER_NOT_FOUND") { id = null; app.account(null); app.meta({ uid: null, rev: 0, base: null, pend: null }); app.persist(); return say("gone"); } // deleted on another device
        if (LOST.includes(e.code)) { id = null; const a = app.account(); if (a && e.code !== "INVALID_ID_TOKEN") app.account({ ...a, lost: true }); return say("lost"); }
        if (e.code !== "OFFLINE") console.error("sync", e);
        say(e.code === "OFFLINE" ? "offline" : "error", e.code || "");
      }
    }
    // One sync at a time; asking during one runs it once more afterwards.
    function sync() {
      clearTimeout(timer); timer = 0;
      const a = app.account(); if (!a || a.lost) return Promise.resolve();
      if (running) { again = true; return running; }
      running = (async () => { do { again = false; await run(); } while (again && status !== "offline" && status !== "error"); })().finally(() => { running = null; });
      return running;
    }
    const soon = (ms = 20000) => { if (signedIn() && !timer) timer = setTimeout(sync, ms); };
    async function enter(what, email, password) {
      const r = await post(what, { email, password, returnSecureToken: true });
      took(r); return { uid: r.localId, email: r.email || email, rt: r.refreshToken };
    }
    return {
      sync, soon, status: () => status, signedIn,
      signUp: (e, p) => enter("signUp", e, p), signIn: (e, p) => enter("signInWithPassword", e, p),
      forgot: email => post("sendOobCode", { requestType: "PASSWORD_RESET", email }),
      signOut() { clearTimeout(timer); timer = 0; id = null; app.account(null); say("idle"); },
      // Firebase only deletes an account right after its password was typed, so this signs in again first.
      async remove(password) {
        const a = app.account(), r = await enter("signInWithPassword", a.email, password);
        if (r.uid !== a.uid) throw new SyncError("INVALID_LOGIN_CREDENTIALS");
        clearTimeout(timer); timer = 0; if (running) await running;
        await call(await at(""), { method: "DELETE" });
        await post("delete", { idToken: await token() });
        id = null; app.account(null); say("idle");
      }
    };
  }
  return { merge, digest, client, same, CONFIG, get on() { return !!(CONFIG.key && CONFIG.db); } };
})();
