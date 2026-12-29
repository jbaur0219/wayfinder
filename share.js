// The picture (and the text) that Share sends for a finished Daily or Match. It never names a city or shows where one is,
// so it spoils nothing for a friend who still has to play. app.js opens the sheet; this file only draws and words it.
const ShareCard = (() => {
  const W = 1080, H = 1350, R = 900, TOP = 850; // the globe's radius, and where its horizon tops out
  const FONT = "-apple-system,BlinkMacSystemFont,'SF Pro Display',Inter,'Segoe UI',Roboto,system-ui,sans-serif";
  const SITE = "jbaur0219.github.io/wayfinder";
  // Which part of the world rises behind the pins: a new one each day. [longitude, latitude] at the globe's center, which is
  // below the picture's edge: what you see is some 30 to 80 degrees north of it.
  const VIEWS = [[14, -6], [-98, -10], [82, -24], [-62, -62], [22, -38], [112, -16], [134, -74], [46, -20], [-82, -28], [108, -44]];
  const HALO = [[0, 74, 158, 214, 1], [0.012, 32, 104, 156, 0.95], [0.04, 16, 68, 116, 0.7], [0.075, 6, 38, 74, 0.4], [0.115, 2, 14, 40, 0]];
  const color = s => s >= 70 ? "#4cd787" : s >= 40 ? "#ffc23d" : "#ff7461"; // --good, --mid, --bad
  const FACES = [[100, "🎯"], [95, "🔥"], [90, "🤩"], [80, "💪"], [70, "👍"], [50, "🤔"], [25, "😬"], [1, "🥶"], [0, "🫠"]];
  const face = r => r.km === null ? "🙈" : FACES.find(f => r.s >= f[0])[1];
  const far = km => km === undefined ? "" : km === null ? "no guess" : km < 1 ? "spot on" : Math.round(km).toLocaleString() + " km";

  // g: { title, day, max, total, streak, seed, rounds: [{ s: points, km: distance, null without a guess, undefined if not kept }] }
  function text(g) {
    return "Wayfinder " + g.title + " 🌍 " + g.day + "\n" + g.rounds.map(r => face(r) + " " + r.s + (far(r.km) && " · " + far(r.km))).join("\n") +
      "\nTotal: " + g.total.toLocaleString() + "/" + g.max.toLocaleString() + (g.streak > 1 ? " · " + g.streak + "-day streak" : "") + "\nhttps://" + SITE + "/";
  }

  // The globe: NASA's Blue Marble from the map's own pack, seen from the side. tile(z, x, y) gives a picture, or nothing.
  const Z = 4, N = 1 << Z, T = 512, RAD = Math.PI / 180;
  async function globe(ctx, [lon0, lat0], tile) {
    const cy = TOP + R, h = H - TOP, sinA = Math.sin(lat0 * RAD), cosA = Math.cos(lat0 * RAD);
    const U = new Float32Array(W * h).fill(-1), V = new Float32Array(W * h), need = new Map();
    for (let j = 0; j < h; j++) for (let i = 0; i < W; i++) {
      const x = (i + 0.5 - W / 2) / R, y = (cy - TOP - j - 0.5) / R, q = 1 - x * x - y * y; if (q <= 0) continue;
      const z = Math.sqrt(q), lat = Math.asin(y * cosA + z * sinA), lon = lon0 * RAD + Math.atan2(x, z * cosA - y * sinA), k = j * W + i;
      const m = Math.log(Math.tan(Math.PI / 4 + Math.min(1.484, Math.max(-1.484, lat)) / 2));
      const u = ((lon / (2 * Math.PI) + 0.5) % 1 + 1) % 1 * N, v = Math.min(N - 1e-3, Math.max(0, (0.5 - m / (2 * Math.PI)) * N));
      U[k] = u; V[k] = v; need.set((v | 0) * N + (u | 0), null);
    }
    const c = document.createElement("canvas"); c.width = c.height = T; const cx = c.getContext("2d", { willReadFrequently: true });
    const got = await Promise.all([...need.keys()].map(async k => [k, await tile(Z, k % N, k / N | 0)]));
    for (const [k, pic] of got) if (pic) { cx.drawImage(pic, 0, 0, T, T); need.set(k, cx.getImageData(0, 0, T, T).data); }
    const out = ctx.createImageData(W, h), o = out.data;
    for (let k = 0; k < U.length; k++) {
      if (U[k] < 0) continue;
      const u = U[k], v = V[k], px = need.get((v | 0) * N + (u | 0)), i = k % W, j = k / W | 0;
      let r = 8, g = 31, b = 90; // open water, for a tile that isn't to be had
      if (px) {
        const a = Math.min(T - 1.001, Math.max(0, (u % 1) * T - 0.5)), d = Math.min(T - 1.001, Math.max(0, (v % 1) * T - 0.5)), a0 = a | 0, d0 = d | 0, fa = a - a0, fd = d - d0, p = (d0 * T + a0) * 4, n = p + T * 4;
        const mix = e => (px[p + e] * (1 - fa) + px[p + 4 + e] * fa) * (1 - fd) + (px[n + e] * (1 - fa) + px[n + 4 + e] * fa) * fd;
        r = mix(0); g = mix(1); b = mix(2);
      }
      const x = (i + 0.5 - W / 2) / R, y = (cy - TOP - j - 0.5) / R, z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
      const haze = Math.pow(1 - z, 3.2) * 0.9, lit = 1.12 - 0.3 * x * x;  // air thickens toward the horizon
      o[k * 4] = r * lit * (1 - haze) + 96 * haze; o[k * 4 + 1] = g * lit * (1 - haze) + 176 * haze; o[k * 4 + 2] = b * lit * (1 - haze) + 228 * haze;
      o[k * 4 + 3] = 255 * Math.min(1, (1 - Math.hypot(x, y)) * R); // a smooth edge
    }
    c.width = W; c.height = h; cx.putImageData(out, 0, 0); ctx.drawImage(c, 0, TOP);
  }

  async function draw(g, tile) {
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const c = cv.getContext("2d"), cx = W / 2, cy = TOP + R;
    const say = (t, x, y, size, weight, fill, align = "left", track = 0) => { c.font = weight + " " + size + "px " + FONT; c.fillStyle = fill; c.textAlign = align; if ("letterSpacing" in c) c.letterSpacing = track + "px"; c.fillText(t, x, y); return c.measureText(t).width; };
    c.fillStyle = "#02081f"; c.fillRect(0, 0, W, H);
    let n = g.seed * 7919 + 17; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 150; i++) {
      const x = rnd() * W, y = rnd() * TOP * 1.15, size = 0.8 + rnd() * 1.5, dim = 0.12 + rnd() * 0.5;
      if (y < 140 || y < 460 && Math.abs(x - cx) < 330) continue; // a star beside a word reads as a full stop
      c.fillStyle = "rgba(214,230,255," + dim.toFixed(2) + ")"; c.beginPath(); c.arc(x, y, size, 0, 7); c.fill();
    }
    const air = c.createRadialGradient(cx, cy, R, cx, cy, R * 1.115);
    for (const [d, r, gg, b, a] of HALO) air.addColorStop(d / 0.115, "rgba(" + r + "," + gg + "," + b + "," + a + ")");
    c.fillStyle = air; c.beginPath(); c.arc(cx, cy, R * 1.115, 0, 7); c.arc(cx, cy, R - 1, 0, 7, true); c.fill();
    await globe(c, VIEWS[g.seed % VIEWS.length], tile);
    const foot = c.createLinearGradient(0, H - 260, 0, H); foot.addColorStop(0, "rgba(2,8,31,0)"); foot.addColorStop(1, "rgba(2,8,31,.88)");
    c.fillStyle = foot; c.fillRect(0, H - 260, W, 260);

    c.textBaseline = "alphabetic";
    c.save(); c.translate(64, 62); c.scale(2.1, 2.1); c.fillStyle = "#ff5a36"; c.fill(new Path2D("M12 31S23 20.4 23 12A11 11 0 0 0 1 12C1 20.4 12 31 12 31Z")); c.fillStyle = "#fff"; c.beginPath(); c.arc(12, 12, 4.2, 0, 7); c.fill(); c.restore();
    say("Wayfinder", 130, 111, 46, 700, "#fff", "left", -1);
    say(g.title + (g.day ? " · " + g.day : ""), W - 64, 109, 38, 500, "#a7bcd8", "right");
    say(g.total.toLocaleString("en-US"), cx, 372, 250, 700, "#fff", "center", -10);
    say("out of " + g.max.toLocaleString("en-US"), cx, 440, 42, 500, "#a7bcd8", "center");

    // Five pins stand on the horizon: the better the guess, the higher the pin. They stand on its rim, not on places.
    g.rounds.forEach((r, i) => {
      const a = (i - (g.rounds.length - 1) / 2) * 11.4 * RAD, sx = Math.sin(a), cs = Math.cos(a), at = d => [cx + sx * d, cy - cs * d];
      const hy = 762 - 1.62 * r.s, [bx, by] = at(R - 5), hx = cx + (i - (g.rounds.length - 1) / 2) * 203, col = color(r.s), rad = 57;
      const glow = c.createRadialGradient(bx, by, 0, bx, by, 34); glow.addColorStop(0, col); glow.addColorStop(1, col + "00");
      c.save(); c.translate(bx, by); c.rotate(a); c.scale(1, 0.42); c.translate(-bx, -by); c.globalAlpha = 0.85; c.fillStyle = glow; c.beginPath(); c.arc(bx, by, 34, 0, 7); c.fill(); c.restore();
      c.strokeStyle = "#fff"; c.lineWidth = 7; c.lineCap = "round"; c.beginPath(); c.moveTo(bx, by); c.lineTo(hx, hy); c.stroke();
      c.save(); c.shadowColor = "rgba(0,0,0,.45)"; c.shadowBlur = 26; c.shadowOffsetY = 8; c.fillStyle = col; c.beginPath(); c.arc(hx, hy, rad, 0, 7); c.fill(); c.restore();
      c.strokeStyle = "#fff"; c.lineWidth = 6; c.beginPath(); c.arc(hx, hy, rad, 0, 7); c.stroke();
      say(String(r.s), hx, hy + 18, 50, 700, "#06121c", "center", -1);
      if (far(r.km)) say(far(r.km), hx, hy - rad - 24, 34, 600, "#dbe7f7", "center");
    });
    say(SITE, 64, H - 58, 32, 500, "#c6d6ea");
    if (g.streak > 1) say(g.streak + "-day streak", W - 64, H - 58, 34, 600, "#fff", "right");
    return cv;
  }
  return { draw, text, W, H };
})();
