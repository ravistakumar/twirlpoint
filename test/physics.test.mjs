// Every answer here is compared with one that comes from somewhere else: a textbook formula, a count of many small dots,
// or a simulation of the full equations of motion that never uses the formula it is testing.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { plate, ellipse, crossing, neck, room, onCard, smooth, svgPath, loop } from "../src/core/geom.js";
import { build, bands, calm, tilt, slowest, solve, MISS, coinFix, fingers, stick, reach, COINS, collar } from "../src/core/physics.js";
import { top } from "../src/core/sim.js";
import { parseRecipe } from "../src/core/recipe.js";
import { measure } from "../src/core/shape.js";
import { judge } from "../src/core/report.js";

const near = (a, b, tol = 1e-6, what = "") => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${what} ${a} is not ${b}`);
const solid = (outer, holes = []) => ({ outer, holes });

test("triangle: balance point at a third, moments b h³/36 and h b³/48", () => {
  const p = plate(solid([[10, 20], [40, 20], [25, 68]])); // 30 wide, 48 high, equal sides
  near(p.area, 720); near(p.at[0], 25); near(p.at[1], 36); near(p.yy, (30 * 48 ** 3) / 36); near(p.xx, (48 * 30 ** 3) / 48); near(p.xy, 0, 1e-6);
});
test("half disc: balance point 4r/3π from the flat side", () => {
  const r = 40, p = plate(solid(Array.from({ length: 2001 }, (_, i) => [r * Math.cos((i / 2000) * Math.PI), r * Math.sin((i / 2000) * Math.PI)])));
  near(p.at[0], 0, 1e-6); near(p.at[1], (4 * r) / (3 * Math.PI), 1e-5); near(p.area, (Math.PI * r * r) / 2, 1e-5); near(p.xx, (Math.PI * r ** 4) / 8, 1e-5); near(p.yy, (Math.PI / 8 - 8 / (9 * Math.PI)) * r ** 4, 1e-5);
});
test("L shape: put together by hand from two rectangles, whichever way round it is drawn", () => {
  const l = [[0, 0], [60, 0], [60, 20], [20, 20], [20, 80], [0, 80]]; // 60 x 20 and 20 x 60
  for (const q of [l, [...l].reverse()]) { const p = plate(solid(q)); near(p.area, 2400); near(p.at[0], 20); near(p.at[1], 30); near(p.xy, 1200 * (30 - 20) * (10 - 30) + 1200 * (10 - 20) * (50 - 30)); near(p.xx, (20 * 60 ** 3) / 12 + (60 * 20 ** 3) / 12 + 1200 * 100 * 2); }
});
test("a hole pulls the balance point away from it", () => {
  const p = plate(solid(ellipse([0, 0], 40, 40, 0, 4000), [ellipse([20, 0], 10, 10, 0, 4000)])); // -r² d / (R² - r²)
  near(p.at[0], (-100 * 20) / (1600 - 100), 1e-5); near(p.area, Math.PI * 1500, 1e-5);
  near(p.xx, (Math.PI / 4) * (40 ** 4 - 10 ** 4) - Math.PI * 100 * 400 - p.area * p.at[0] ** 2, 1e-5);
});
test("a tilted oval far from the middle of the page keeps its moments", () => {
  const p = plate(solid(ellipse([5000, -7000], 50, 20, 0.5, 4000))), X = (Math.PI * 50 ** 3 * 20) / 4, Y = (Math.PI * 50 * 20 ** 3) / 4, c = Math.cos(0.5) ** 2, s = 1 - c;
  near(p.at[0], 5000, 1e-9); near(p.xx, X * c + Y * s, 1e-5); near(p.yy, X * s + Y * c, 1e-5); near(p.xy, (X - Y) * Math.sin(0.5) * Math.cos(0.5), 1e-5);
});
const names = fs.readdirSync(new URL("../examples", import.meta.url)).filter((f) => f.endsWith(".json")), examples = names.map((f) => [f, parseRecipe(fs.readFileSync(new URL(`../examples/${f}`, import.meta.url), "utf8"))]);
// Cuts the card into small dots, with the coin as dots of its own, and simply adds them up.
function dots(shape, step, weight, coin) {
  const out = []; for (let x = step / 2; x < shape.wide; x += step) for (let y = step / 2; y < shape.high; y += step) if (onCard(shape, [x, y])) out.push([x, y, step * step * 1e-6 * weight]);
  if (coin) { const l = []; for (let a = -1; a <= 1; a += 0.04) for (let b = -1; b <= 1; b += 0.04) if (a * a + b * b < 1) l.push([a, b]); for (const [a, b] of l) out.push([coin.at[0] + a * coin.r * 1000, coin.at[1] + b * coin.r * 1000, coin.mass / l.length]); }
  return out;
}
test("examples: adding up thousands of dots of card, and the coin, gives the same balance point and moments", () => {
  for (const [f, recipe] of examples) {
    const r = judge(recipe); assert.deepEqual(r.problems, [], f);
    const d = dots(r.shape, 0.5, r.top.weight, r.coin), m = d.reduce((n, p) => n + p[2], 0), at = [0, 1].map((i) => d.reduce((n, p) => n + p[i] * p[2], 0) / m);
    assert.ok(Math.hypot(at[0] - r.at[0], at[1] - r.at[1]) < 0.1, `${f}: ${at} and ${r.at}`); near(m, r.top.disc, 5e-3, f);
    const X = d.reduce((n, p) => n + p[2] * (p[0] - at[0]) ** 2, 0) * 1e-6, Y = d.reduce((n, p) => n + p[2] * (p[1] - at[1]) ** 2, 0) * 1e-6;
    assert.ok(Math.abs(X / r.top.X - 1) < 0.01 && Math.abs(Y / r.top.Y - 1) < 0.01, f);
    assert.ok(room(r.shape, r.at) >= collar(r.top.stick) - 0.01, f);
  }
});
test("the banana really needs its coin", () => {
  const banana = examples.find(([f]) => f === "banana.json")[1], r = judge({ ...banana, coin: undefined });
  assert.equal(r.works, false); assert.match(r.problems[0], /balance point is at .*"coin": "us penny"/); assert.ok(judge(banana).coin);
});

test("a round top: the same slowest speed as the textbook rule C²w² = 4 A G", () => {
  for (const [A, C, G] of [[1e-5, 5e-6, 1.5e-3], [3e-6, 5e-6, 8e-4], [2e-6, 3.9e-6, 1e-3]]) { const b = bands(A, A, C, G); near(b[0][0], (2 * Math.sqrt(A * G)) / C, 1e-9); assert.equal(b.at(-1)[1], Infinity); }
});
test("the simulation keeps energy and upright momentum, as nature does", () => {
  const flat = plate(solid(ellipse([0, 0], 50, 30))), b = build({ flat, weight: 0.76, stick: stick("pencil"), height: 25 }), s = top(b.body, { speed: 90, lean: 0.3 }), e = s.energy(), l = s.L[2];
  for (let i = 0; i < 8000; i++) s.step(2.5e-4);
  near(s.energy() / e, 1, 1e-6); near(s.L[2] / l, 1, 1e-6);
});
// How far a hair's breadth of lean has grown after a while.
const grows = (body, speed, turns = 60) => { const s = top(body, { speed, lean: 1e-5, toward: 0.7 }), dt = Math.min(5e-4, 0.05 / speed); let most = 0; for (let t = 0; t < Math.min(4, (turns * 2 * Math.PI) / speed + 1); t += dt) { s.step(dt); most = Math.max(most, s.look().lean); if (most > 0.01) break; } return most / 1e-5; };
test("unequal moments: the formula and the simulated top agree about which speeds are steady", () => {
  let checked = 0, bad = 0, rand = 7; const r = () => (rand = (rand * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 24; i++) {
    const a = 30 + r() * 40, f = plate(solid(ellipse([0, 0], a, a * (0.3 + r() * 0.7)))), b = build({ flat: f, weight: 0.4 + r() * 0.8, stick: stick(["pencil", "toothpick", "skewer"][i % 3]), height: 10 + Math.round(r() * 30) }), list = bands(b.A, b.B, b.C, b.pull);
    const speeds = new Set([20, 60, 150]); for (const l of list) for (const v of l) if (Number.isFinite(v) && v > 0) { speeds.add(v * 0.93); speeds.add(v * 1.07); }
    for (const w of speeds) {
      if (list.some((l) => l.some((v) => Math.abs(w / v - 1) < 0.05))) continue; // right at the border it grows too slowly to see
      const steady = list.some(([s, e]) => w > s && w < e), g = grows(b.body, w); checked++;
      if (steady !== g < 60) { bad++; console.log({ i, w, list, steady, g }); }
    }
  }
  assert.ok(checked > 80, String(checked)); assert.equal(bad, 0);
});
test("examples: steady just above the slowest speed, over they go below it", () => {
  for (const [f, recipe] of examples) { const { top: t } = judge(recipe); assert.ok(grows(t.body, t.need * 1.08) < 60, f); assert.ok(grows(t.body, t.need * 0.85) > 500, f); }
});
test("the stick in the wrong place makes it lean", () => {
  const { top: t, flat } = judge(examples.find(([f]) => f === "cat.json")[1]), worst = (off) => { const b = build({ flat, weight: t.weight, stick: t.stick, height: t.mm, hole: [t.at[0] + off, t.at[1]] }), s = top(b.body, { speed: t.good }); let m = 0; for (let i = 0; i < 6000; i++) { s.step(2.5e-4); m = Math.max(m, s.look().lean); } return m; };
  assert.ok(worst(0) < 1e-9); assert.ok(worst(1) > 0.01); assert.ok(worst(8) > 3 * worst(1));
});
test("coin: found for a crescent that has no card at its balance point", () => {
  const moon = solid([...Array.from({ length: 60 }, (_, i) => { const a = 0.6 + (i / 59) * (2 * Math.PI - 1.2); return [60 + 55 * Math.cos(a), 60 + 55 * Math.sin(a)]; }), ...Array.from({ length: 60 }, (_, i) => { const a = 2 * Math.PI - 0.9 - (i / 59) * (2 * Math.PI - 1.8); return [74 + 32 * Math.cos(a), 60 + 32 * Math.sin(a)]; })]), flat = plate(moon);
  assert.equal(crossing(moon.outer), null); assert.ok(!onCard(moon, flat.at));
  const s = stick("toothpick"), c = coinFix({ shape: moon, flat, weight: 0.76, coin: COINS["us nickel"], stick: s, height: null });
  assert.ok(c && room(moon, c.at) >= c.r * 1000); const b = build({ flat, weight: 0.76, coin: c, stick: s, height: 20 }); assert.ok(room(moon, b.at) >= collar(s));
  const m = flat.area * 1e-6 * 0.76; for (const i of [0, 1]) near(m * (flat.at[i] - b.at[i]), c.mass * (b.at[i] - c.at[i]), 1e-9); // a seesaw in balance
});
test("fingers: heavier and thicker means slower", () => { assert.ok(fingers("good", 1e-5, 1e-3) < fingers("good", 1e-6, 1e-3)); assert.ok(fingers("good", 1e-6, 3.5e-3) < fingers("good", 1e-6, 1e-3)); assert.ok(fingers("easy", 1e-6, 1e-3) < fingers("good", 1e-6, 1e-3)); });
test("the height it picks is the best one", () => {
  const flat = plate(solid(ellipse([0, 0], 50, 22))), s = stick("skewer"), get = (height) => solve({ flat, reach: 50, weight: 0.76, coin: null, stick: s, height }), best = get(null);
  assert.ok(best.need <= best.easy); for (let h = 10; h <= 45; h++) { const o = get(h); assert.ok(o.need > o.easy || Math.min(4, o.miss) <= Math.min(4, best.miss) + 1, `${h}`); }
});
test("the slowest speed is the start of the band that fingers reach", () => { assert.equal(slowest([[10, 20], [30, Infinity]], 100), 30); assert.equal(slowest([[10, Infinity]], 5), 10); assert.equal(slowest([[10, 40]], 100), Infinity); assert.equal(slowest([], 100), Infinity); });
test("a stick in the wrong place: the simulated top keeps exactly the lean that the formula gives", () => {
  const times = (m, v) => m.map((r) => r.reduce((n, a, i) => n + a * v[i], 0)); let checked = 0;
  for (const [a, b, kind, height, w] of [[45, 45, "pencil", 25, 110], [50, 30, "pencil", 22, 130], [50, 30, "toothpick", 10, 120], [60, 45, "skewer", 12, 100]]) for (const axis of [0, 1]) {
    const flat = plate(solid(ellipse([0, 0], a, b))), d = 1e-4, hole = axis ? [0, -d * 1000] : [-d * 1000, 0], t = build({ flat, weight: 0.76, stick: stick(kind), height, hole }), M = axis ? t.X + t.A - Math.min(t.X, t.Y) : t.Y + t.A - Math.min(t.X, t.Y);
    // The lean along this axis, with its sign, and a start that turns about the upright line and not about the stick.
    const u = (-t.disc * d * (9.81 + w * w * height / 1000)) / ((t.C - M) * w * w - t.pull); assert.ok(Math.abs(u) <= tilt(t, w) * d * 1.0001);
    if (!bands(t.A, t.B, t.C, t.pull).some(([s, e]) => w > s && w < e)) continue;
    const s = top(t.body, { speed: w, lean: Math.abs(u), toward: axis ? (u > 0 ? 0 : Math.PI) : u > 0 ? -Math.PI / 2 : Math.PI / 2 }), R = s.look().R, up = [R[2][0], R[2][1], R[2][2]]; s.L = times(R, times(t.body.I, up.map((v) => v * w)));
    assert.ok(Math.abs(up[axis] / u - 1) < 1e-3); let lo = 9, hi = 0; for (let i = 0; i < 4000; i++) { s.step(2.5e-4); const l = s.look().lean; lo = Math.min(lo, l); hi = Math.max(hi, l); }
    assert.ok(lo > Math.abs(u) * 0.97 && hi < Math.abs(u) * 1.03, `${a}x${b} ${kind} axis ${axis}: ${u}, ${lo} to ${hi}`); checked++;
  }
  assert.ok(checked >= 6, String(checked));
});
test("examples: with the hole 1 mm off in any direction they stay off the table at finger speed, and at the slowest speed", () => {
  for (const [f, recipe] of examples) { const { top: t, flat, coin } = judge(recipe); for (const w of [t.good, t.need * 1.03]) for (let a = 0; a < 6; a++) { const b = build({ flat, weight: t.weight, coin, stick: t.stick, height: t.mm, hole: [t.at[0] + MISS * 1000 * Math.cos(a), t.at[1] + MISS * 1000 * Math.sin(a)] }), s = top(b.body, { speed: w }); let m = 0; for (let i = 0; i < 6000; i++) { s.step(2.5e-4); m = Math.max(m, s.look().lean); } assert.ok(m < t.touch * 1.05, `${f} at ${w}: ${m} of ${t.touch}`); } }
});

test("crossings, necks and curves", () => {
  assert.ok(crossing([[0, 0], [10, 10], [10, 0], [0, 10]])); assert.equal(crossing(ellipse([0, 0], 9, 5)), null);
  const bone = (w) => solid([[0, 0], [30, 0], [30, 15 - w / 2], [60, 15 - w / 2], [60, 0], [90, 0], [90, 30], [60, 30], [60, 15 + w / 2], [30, 15 + w / 2], [30, 30], [0, 30]]);
  const n = neck(bone(3), 5); assert.ok(Math.abs(n.wide - 3) < 0.8, String(n.wide)); assert.ok(n.at[0] > 26 && n.at[0] < 64 && Math.abs(n.at[1] - 15) < 2, String(n.at)); assert.equal(neck(bone(7), 5), null);
  const p = svgPath("M10 0a10 10 0 0 1 0 20 10 10 0 1 1 0-20z")[0].points; near(Math.abs(loop(p).a), Math.PI * 100, 2e-3); for (const q of p) near(Math.hypot(q[0] - 10, q[1] - 10), 10, 1e-9);
  near(Math.abs(loop(svgPath("M0 0H10V5h-10Z")[0].points).a), 50); near(Math.abs(loop(svgPath("M0 0Q10 20 20 0Z")[0].points).a), (2 / 3) * 20 * 10, 5e-3);
  assert.equal(smooth([[0, 0, "corner"], [9, 0, "corner"], [9, 9, "corner"]]).length, 3); assert.ok(smooth([[0, 0], [9, 0], [9, 9]]).some((q) => q[0] === 9 && q[1] === 0));
});
