// Turns one line drawn with a finger into an outline that can be cut out: no crossings, no thin bits, and a face.
import { within } from "./geom.js";

const N = 100, THICK = 5; // the drawing is worked out on a grid of N squares; every part ends up at least twice THICK wide
const near = ([x, y], [ax, ay], [bx, by]) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0; return Math.hypot(x - ax - t * dx, y - ay - t * dy); };
// The same number of steps all the way around, whatever the speed of the finger.
function even(p, n) {
  const l = [...p, p[0]], far = [0]; for (let i = 1; i < l.length; i++) far.push(far[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]));
  const out = []; for (let k = 0, i = 1; k < n; k++) { const d = (far.at(-1) * k) / n; while (i < l.length - 1 && far[i] < d) i++; const s = far[i] - far[i - 1], t = s ? (d - far[i - 1]) / s : 0; out.push([l[i - 1][0] + (l[i][0] - l[i - 1][0]) * t, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * t]); }
  return out;
}
// Walks around the edge of the filled squares, keeping them on the right.
function edge(on, x, y) {
  const way = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], out = [], sx = x, sy = y; let d = 0;
  for (let i = 0; i < N * N; i++) { out.push([x, y]); let k = 0; for (d = (d + 6) % 8; k < 8 && !on(x + way[d][0], y + way[d][1]); k++) d = (d + 1) % 8; if (k === 8) break; x += way[d][0]; y += way[d][1]; if (x === sx && y === sy && i > 2) break; }
  return out;
}

export function fromDrawing(line, { name = "", color = "#f58a42" } = {}) {
  const p = (Array.isArray(line) ? line : []).filter((q) => Array.isArray(q) && q.every(Number.isFinite)), xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), left = Math.min(...xs), up = Math.min(...ys), big = Math.max(Math.max(...xs) - left, Math.max(...ys) - up);
  if (p.length < 6 || !(big > 0)) return null;
  const s = (N - 2 * THICK - 6) / big, q = even(p.map(([x, y]) => [(x - left) * s + THICK + 3, (y - up) * s + THICK + 3]), 160), full = new Uint8Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (within(q, [x, y]) || q.some((a, i) => near([x, y], a, q[(i + 1) % q.length]) < THICK)) full[y * N + x] = 1;
  const start = full.indexOf(1), on = (x, y) => x >= 0 && y >= 0 && x < N && y < N && full[y * N + x] === 1; if (start < 0) return null;
  let round = even(edge(on, start % N, Math.floor(start / N)), 240);
  for (let k = 0; k < 6; k++) round = round.map((a, i) => { const b = round.at(i - 1), c = round[(i + 1) % round.length]; return [(a[0] * 2 + b[0] + c[0]) / 4, (a[1] * 2 + b[1] + c[1]) / 4]; });
  const outline = even(round, 60).map((a) => a.map((v) => Math.round(v * 10) / 10));
  // The face goes where there is room for it, rather high than low.
  let best = null; const rim = even(round, 90);
  for (let y = 4; y < N; y += 3) for (let x = 4; x < N; x += 3) if (within(round, [x, y])) { const room = Math.min(...rim.map((r) => Math.hypot(r[0] - x, r[1] - y))), score = Math.min(room, 17) - y * 0.12; if (room > THICK * 0.8 && (!best || score > best.score)) best = { x, y, room, score }; }
  const art = [];
  if (best) { const r = Math.min(8, best.room * 0.42), { x, y } = best; for (const side of [-1, 1]) art.push({ shape: "circle", at: [x + side * r * 1.15, y - r * 0.4], r, color: "#ffffff" }, { shape: "circle", at: [x + side * r * 0.95, y - r * 0.3], r: r * 0.45, color: "#1c2b26" }); art.push({ shape: "line", points: [[x - r * 0.8, y + r * 1.15], [x, y + r * 1.6], [x + r * 0.8, y + r * 1.15]], width: Math.max(0.8, r * 0.24), color: "#1c2b26" }); }
  return { name: name.trim() || "My own top", line: "Drawn by hand in one go.", outline, size: 100, color, art };
}
