// The mechanics of a flat top on a stick. Everything in here is in metres, kilograms, seconds and radians.
import { edge, onCard, room, box } from "./geom.js";

export const GRAVITY = 9.81;
const rod = (long, thick, density) => ({ long: long / 1000, r: thick / 2000, mass: Math.PI * (thick / 2000) ** 2 * (long / 1000) * density });
// Lengths and thicknesses are typical ones. The weights are estimates: volume times a usual density for the wood.
export const STICKS = {
  pencil: { label: "short pencil", low: 22, ...rod(80, 7, 600) }, // low: the card has to sit above the sharpened part
  toothpick: { label: "cocktail stick", low: 10, ...rod(65, 2, 650) },
  skewer: { label: "piece of skewer", low: 10, ...rod(80, 3, 700) },
};
export const stick = (kind, long) => { const s = STICKS[kind]; return long ? { ...s, mass: (s.mass * long) / 1000 / s.long, long: long / 1000 } : s; };
// Weight and width as published by the US Mint, the Royal Mint and the European Commission.
export const COINS = {
  "us penny": { mass: 2.5e-3, r: 9.525e-3 }, "us nickel": { mass: 5e-3, r: 10.605e-3 }, "us dime": { mass: 2.268e-3, r: 8.955e-3 }, "us quarter": { mass: 5.67e-3, r: 12.13e-3 },
  "euro 1 cent": { mass: 2.3e-3, r: 8.125e-3 }, "euro 2 cent": { mass: 3.06e-3, r: 9.375e-3 }, "euro 5 cent": { mass: 3.92e-3, r: 10.625e-3 }, "euro 10 cent": { mass: 4.1e-3, r: 9.875e-3 },
  "uk 1p": { mass: 3.56e-3, r: 10.16e-3 }, "uk 2p": { mass: 7.12e-3, r: 12.95e-3 },
};

// Puts card, coin and stick together. Lengths come in as millimetres. `flat` is plate() of the shape, `hole` is where the stick goes.
export function build({ flat, weight, coin = null, stick: s, height, hole = null }) {
  const m = flat.area * 1e-6 * weight, k = m / (flat.area * 1e-6), c = coin?.mass ?? 0, disc = m + c, [cx, cy] = coin?.at ?? [0, 0];
  const at = [(m * flat.at[0] + c * cx) / disc, (m * flat.at[1] + c * cy) / disc], own = coin ? (c * coin.r ** 2) / 4 : 0;
  // Integrals of x², y² and xy over the mass of card and coin, about their common balance point.
  const X = k * flat.xx * 1e-12 + (m * (flat.at[0] - at[0]) ** 2 + c * (cx - at[0]) ** 2) * 1e-6 + own;
  const Y = k * flat.yy * 1e-12 + (m * (flat.at[1] - at[1]) ** 2 + c * (cy - at[1]) ** 2) * 1e-6 + own;
  const Z = k * flat.xy * 1e-12 + (m * (flat.at[0] - at[0]) * (flat.at[1] - at[1]) + c * (cx - at[0]) * (cy - at[1])) * 1e-6;
  const mid = (X + Y) / 2, half = Math.hypot((X - Y) / 2, Z), h = height / 1000, pole = s.mass * (s.long ** 2 / 3 + s.r ** 2 / 4), spin = (s.mass * s.r ** 2) / 2, K = disc * h * h + pole;
  const d = hole ? [(at[0] - hole[0]) / 1000, (at[1] - hole[1]) / 1000] : [0, 0];
  return {
    at, disc, mass: disc + s.mass, X, Y, Z, height: h, pull: GRAVITY * (disc * h + (s.mass * s.long) / 2), // pull: weight times height of the centre of mass
    A: mid - half + K, B: mid + half + K, C: X + Y + spin, // moments about the tip: two for tipping over, one for spinning
    uneven: (mid + half) / Math.max(1e-30, mid - half),
    // For the simulation: the full moments about the tip when the stick may be in the wrong place.
    body: { off: d, com: [disc * d[0], disc * d[1], disc * h + (s.mass * s.long) / 2], I: [[Y + disc * d[1] ** 2 + K, -Z - disc * d[0] * d[1], -disc * d[0] * h], [-Z - disc * d[0] * d[1], X + disc * d[0] ** 2 + K, -disc * d[1] * h], [-disc * d[0] * h, -disc * d[1] * h, X + Y + disc * (d[0] ** 2 + d[1] ** 2) + spin]] },
  };
}

// At which speeds does a top with unequal moments spin steadily upright, with its tip staying in one place?
// Seen from the top itself, a small lean (u, v) follows
//   B u'' - (A + B - C) w v' + ((C - A) w² - G) u = 0
//   A v'' + (A + B - C) w u' + ((C - B) w² - G) v = 0
// Trying e^(kt) gives  AB k⁴ + b k² + c = 0.  A lean stays small when both k² are real and negative:
// b > 0, c > 0 and b² > 4ABc. All three are polynomials in w², so their zeros split the speeds into bands.
// For A = B this is the textbook rule  C² w² > 4 A G.  Returns a list of [slowest, fastest].
export function bands(A, B, C, G) {
  const p = C - A, q = C - B, n = A * p + B * q + (A + B - C) ** 2;
  const fb = (s) => n * s - G * (A + B), fc = (s) => (p * s - G) * (q * s - G), ok = (s) => fb(s) > 0 && fc(s) > 0 && fb(s) ** 2 > 4 * A * B * fc(s);
  const a2 = n * n - 4 * A * B * p * q, a1 = -2 * n * G * (A + B) + 4 * A * B * G * (p + q), a0 = G * G * (A - B) ** 2, cuts = [(G * (A + B)) / n, G / p, G / q];
  const d = a1 * a1 - 4 * a2 * a0; if (d >= 0) { const t = -(a1 + (a1 < 0 ? -1 : 1) * Math.sqrt(d)) / 2; cuts.push(t / a2, a0 / t); }
  const z = [0, ...cuts.filter((s) => s > 0 && Number.isFinite(s)).sort((x, y) => x - y)], out = [];
  z.forEach((s, i) => { const e = z[i + 1] ?? Infinity; if (e - s <= s * 1e-9 || !ok(e === Infinity ? s * 2 + 1 : (s + e) / 2)) return; const l = out.at(-1); if (l && s <= l[1] * (1 + 1e-9)) l[1] = e; else out.push([s, e]); });
  return out.map(([s, e]) => [Math.sqrt(s), Math.sqrt(e)]);
}
// Nobody puts a hole in the perfect place. With the balance point a distance d from the stick, the top turns with a lean
//   lean = m d (g + w² h) / |(C - A) w² - G|      (m, h: weight of the card and its height; the same with B the other way)
// This is where weight, whirling and the turning momentum cancel out, seen from the top itself. Per metre of d:
export const tilt = ({ A, B, C, pull, disc, height }, w) => (disc * (GRAVITY + w * w * height)) / Math.min(Math.abs((C - A) * w * w - pull), Math.abs((C - B) * w * w - pull));
// The speeds at which a miss of d metres leans it less than `most`, as [slowest, fastest] bands inside the steady ones.
export function calm(b, d, most) {
  const x = b.disc * d, up = (x * GRAVITY), out = x * b.height; let list = bands(b.A, b.B, b.C, b.pull);
  for (const M of [b.A, b.B]) {
    const p = b.C - M, fast = most * p - out, slow = -most * p - out, ok = []; // w² fast >= most G + up above the whirling speed, w² slow >= up - most G below it
    if (slow >= 0) ok.push([0, Infinity]); else if (most * b.pull > up) ok.push([0, Math.sqrt((most * b.pull - up) / -slow)]);
    if (fast > 0) ok.push([Math.sqrt((most * b.pull + up) / fast), Infinity]);
    list = list.flatMap(([s, e]) => ok.map(([u, v]) => [Math.max(s, u), Math.min(e, v)])).filter(([s, e]) => e > s);
  }
  return list;
}
// The slowest speed from which it is steady all the way up to `top`.
export const slowest = (list, top) => list.find(([s, e]) => s <= top && e >= top)?.[0] ?? list.find(([s]) => s > top)?.[0] ?? Infinity;
export const MISS = 1e-3; // people cut and poke about 1 mm off, we guess. Every check allows for that much.

// How fast fingers can start it. We found no measurements for tops like these, so this is an ESTIMATE:
// a fingertip slides over the stick no faster than `speed`, and gives no more than `work`.
const HANDS = { easy: { speed: 0.25, work: 0.02 }, good: { speed: 0.6, work: 0.06 } };
export const fingers = (how, C, r) => 1 / Math.hypot(r / HANDS[how].speed, 1 / Math.sqrt((2 * HANDS[how].work) / C));
export const rpm = (w) => (w * 30) / Math.PI;

// Tries every height for the card on the stick, or only the one that was asked for, and keeps the best:
// slow enough for an easy twist and then as forgiving as possible, or else simply the slowest.
export function solve({ flat, reach, weight, coin, stick: s, height = null }) {
  const most = Math.min(45, s.long * 1000 * 0.6), least = Math.min(most, Math.max(s.low, reach * 0.2)); let best = null;
  for (let h = height ?? Math.ceil(least); h <= (height ?? most); h++) {
    // It touches the table at `touch`. Starting upright it swings to twice the steady lean, so that may be half as much.
    const b = build({ flat, weight, coin, stick: s, height: h }), good = fingers("good", b.C, s.r), touch = Math.atan(h / reach), need = slowest(calm(b, MISS, touch / 2), good);
    const easy = fingers("easy", b.C, s.r), miss = (touch / 2 / tilt(b, good)) * 1000, rank = need <= easy ? 10 + Math.min(4, miss) - need / easy : -need / good;
    if (!best || rank > best.rank) best = { ...b, mm: h, need, good, easy, touch, miss, rank };
  }
  return best;
}
export const reach = (shape, [x, y]) => Math.max(...shape.outer.map((p) => Math.hypot(p[0] - x, p[1] - y)));
export const collar = (s) => s.r * 1000 + 5; // mm of card wanted around the middle of the stick: its radius and 5 mm more (an estimate)

// Where to tape a coin so that the balance point lands on the card. Balance: M (new - old) = coin (coin's place - new).
export function coinFix({ shape, flat, weight, coin, stick: s, height }) {
  const b = box(shape.outer), m = flat.area * 1e-6 * weight, r = coin.r * 1000, need = collar(s), found = [];
  const step = Math.max(2, Math.max(b[2] - b[0], b[3] - b[1]) / 60), test = (at) => {
    if (!onCard(shape, at) || edge(shape, at).far < r + 1) return null;
    const t = [0, 1].map((i) => (m * flat.at[i] + coin.mass * at[i]) / (m + coin.mass)); if (Math.hypot(t[0] - at[0], t[1] - at[1]) < r + s.r * 1000 + 2) return null;
    const spare = room(shape, t) - need; return spare < 0 ? null : { at, t, spare };
  };
  for (let x = b[0]; x <= b[2]; x += step) for (let y = b[1]; y <= b[3]; y += step) { const f = test([x, y]); if (f) found.push(f); }
  // Of the places with enough card around the stick, take the one that spins most easily.
  let best = null;
  for (const f of found) {
    const w = solve({ flat, reach: reach(shape, f.t), weight, coin: { ...coin, at: f.at }, stick: s, height }), score = -w.rank - Math.min(6, f.spare) * 0.02;
    if (!best || score < best.score) best = { ...f, score };
  }
  return best && best.score < Infinity ? { ...coin, at: best.at.map((v) => Math.round(v * 10) / 10) } : null;
}
