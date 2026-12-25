// Shapes made of points: area, balance point, moments, crossings, distances, thin places.
// A shape is { outer: [[x, y], ...], holes: [[[x, y], ...], ...] } in millimetres.

// Area, centre and second moments of one closed loop about the origin (Green's theorem). Signed by direction.
export function loop(p) {
  let a = 0, x = 0, y = 0, xx = 0, yy = 0, xy = 0;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [x0, y0] = p[j], [x1, y1] = p[i], c = x0 * y1 - x1 * y0;
    a += c; x += (x0 + x1) * c; y += (y0 + y1) * c;
    xx += (x0 * x0 + x0 * x1 + x1 * x1) * c; yy += (y0 * y0 + y0 * y1 + y1 * y1) * c; xy += (x0 * y1 + 2 * x0 * y0 + 2 * x1 * y1 + x1 * y0) * c;
  }
  return { a: a / 2, x: x / 6, y: y / 6, xx: xx / 12, yy: yy / 12, xy: xy / 24 };
}
// The whole shape: area, balance point, and the integrals of x², y² and xy about that point.
export function plate(shape) {
  const s = { a: 0, x: 0, y: 0, xx: 0, yy: 0, xy: 0 }, [ox, oy] = shape.outer[0]; // measured from a corner of the shape, which keeps the rounding errors small
  for (const [i, l] of [shape.outer, ...shape.holes].entries()) { const m = loop(l.map(([x, y]) => [x - ox, y - oy])), k = Math.sign(m.a) * (i ? -1 : 1); for (const f in s) s[f] += k * m[f]; }
  const x = s.x / s.a, y = s.y / s.a;
  return { area: s.a, at: [x + ox, y + oy], xx: s.xx - s.a * x * x, yy: s.yy - s.a * y * y, xy: s.xy - s.a * x * y };
}
export function within(p, [x, y]) {
  let on = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) on = !on;
  return on;
}
export const onCard = (shape, q) => within(shape.outer, q) && !shape.holes.some((h) => within(h, q));
const nearest = (a, b, q) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l)) : 0; return [a[0] + t * dx, a[1] + t * dy]; };
// The closest point on any edge, and how far it is.
export function edge(shape, q) {
  let best = Infinity, at = null;
  for (const p of [shape.outer, ...shape.holes]) for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const n = nearest(p[j], p[i], q), d = (n[0] - q[0]) ** 2 + (n[1] - q[1]) ** 2; if (d < best) { best = d; at = n; } }
  return { far: Math.sqrt(best), at };
}
// How much card there is around a point: positive on the card, negative off it.
export const room = (shape, q) => edge(shape, q).far * (onCard(shape, q) ? 1 : -1);

const side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
// Where two loops cross each other, or where one loop crosses itself. Null when they don't.
export function crossing(p, q = p) {
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
    for (let j = p === q ? i + 2 : 0; j < q.length; j++) {
      if (p === q && i === 0 && j === q.length - 1) continue;
      const c = q[j], d = q[(j + 1) % q.length];
      if (Math.max(c[0], d[0]) < x0 || Math.min(c[0], d[0]) > x1 || Math.max(c[1], d[1]) < y0 || Math.min(c[1], d[1]) > y1) continue;
      const s = side(a, b, c), t = side(a, b, d), u = side(c, d, a), v = side(c, d, b);
      if (s * t <= 0 && u * v <= 0 && (s || t || u || v)) { const k = s === t ? 0 : s / (s - t); return [c[0] + k * (d[0] - c[0]), c[1] + k * (d[1] - c[1])]; }
    }
  }
  return null;
}
export const box = (p) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const [x, y] of p) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return [a, b, c, d]; };

// Squared distance to the nearest zero, for a whole grid (Felzenszwalb and Huttenlocher's method, one line at a time).
function sweep(f, n, out) {
  const v = new Int32Array(n), z = new Float64Array(n + 1); let k = 0; z[0] = -Infinity; z[1] = Infinity;
  for (let q = 1; q < n; q++) { let s; do { const r = v[k]; s = (f[q] + q * q - f[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = Infinity; }
  for (let q = 0, i = 0; q < n; q++) { while (z[i + 1] < q) i++; out[q] = (q - v[i]) ** 2 + f[v[i]]; }
}
function distances(zero, w, h) {
  const d = new Float64Array(w * h), far = (w + h) ** 2, n = Math.max(w, h), f = new Float64Array(n), o = new Float64Array(n);
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = zero[y * w + x] ? 0 : far; sweep(f, h, o); for (let y = 0; y < h; y++) d[y * w + x] = o[y]; }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = d[y * w + x]; sweep(f, w, o); for (let x = 0; x < w; x++) d[y * w + x] = Math.sqrt(o[x]); }
  return d;
}
// Fills a grid of `step` mm squares with 1 where there is card.
export function grid(shape, step) {
  const b = box(shape.outer), w = Math.ceil((b[2] - b[0]) / step) + 4, h = Math.ceil((b[3] - b[1]) / step) + 4, on = new Uint8Array(w * h), x0 = b[0] - 1.5 * step, y0 = b[1] - 1.5 * step;
  for (let j = 0; j < h; j++) {
    const y = y0 + j * step, xs = [];
    for (const p of [shape.outer, ...shape.holes]) for (let i = 0, k = p.length - 1; i < p.length; k = i++) if (p[i][1] > y !== p[k][1] > y) xs.push(((p[k][0] - p[i][0]) * (y - p[i][1])) / (p[k][1] - p[i][1]) + p[i][0]);
    xs.sort((a, c) => a - c);
    for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(0, Math.ceil((xs[i] - x0) / step)); x <= (xs[i + 1] - x0) / step && x < w; x++) on[j * w + x] = 1;
  }
  return { on, w, h, at: (k) => [x0 + (k % w) * step, y0 + Math.floor(k / w) * step] };
}
// Looks for a neck narrower than `wide` mm that joins two pieces of real size. Shaves the shape until such necks part.
export function neck(shape, wide, piece = 60) {
  const step = Math.max(0.4, Math.min(0.7, Math.sqrt(plate(shape).area) / 120)), g = grid(shape, step), { on, w, h } = g, off = on.map((v) => 1 - v), d = distances(off, w, h), r = wide / 2 / step + 0.5, id = new Int32Array(w * h), sizes = [0];
  for (let k = 0; k < on.length; k++) if (d[k] > r && !id[k]) {
    const n = sizes.length, todo = [k]; id[k] = n; let c = 0;
    while (todo.length) { const q = todo.pop(); c++; for (const m of [q - 1, q + 1, q - w, q + w, q - w - 1, q - w + 1, q + w - 1, q + w + 1]) if (d[m] > r && !id[m]) { id[m] = n; todo.push(m); } }
    sizes.push(c);
  }
  const big = sizes.map((c, i) => [c * step * step, i]).filter(([a, i]) => i && a > piece).sort((a, b) => b[0] - a[0]);
  if (big.length < 2) return null;
  // Grow the largest piece through ever thinner card until it reaches another one. The neck is the first place on the way that is as thin as the way ever gets.
  const best = new Float64Array(w * h).fill(-1), todo = Array.from({ length: Math.ceil(r) * 4 + 4 }, () => []), from = new Int32Array(w * h).fill(-1), level = (v) => Math.min(todo.length - 1, Math.max(0, Math.floor(v * 4)));
  for (let k = 0; k < id.length; k++) if (id[k] === big[0][1]) { best[k] = r; todo[level(r)].push(k); }
  for (let l = todo.length - 1; l >= 0; l--) for (let q; (q = todo[l].pop()) !== undefined;) {
    if (id[q] && id[q] !== big[0][1] && big.some(([, i]) => i === id[q])) { let thin = q; for (let m = q; m >= 0; m = from[m]) if (best[m] <= best[q] + 0.3) thin = m; return { at: g.at(thin), wide: Math.max(step, 2 * (d[thin] - 0.5) * step) }; }
    for (const m of [q - 1, q + 1, q - w, q + w]) if (on[m] && best[m] < 0) { best[m] = Math.min(best[q], d[m]); from[m] = q; const t = Math.min(l, level(best[m])); todo[t].push(m); }
  }
  return null;
}

// ---- Curves become short straight lines. ----
const bez = (a, b, c, d, n, out) => { for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; out.push([u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0], u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1]]); } };
// A smooth line through points. A point with a third value "corner" stays sharp.
export function smooth(points, closed = true, n = 12) {
  const m = points.length, at = (i) => points[((i % m) + m) % m], sharp = (i) => at(i)[2] === "corner" || (!closed && (i <= 0 || i >= m - 1)), out = [[at(0)[0], at(0)[1]]], far = (a, b) => Math.sqrt(Math.hypot(a[0] - b[0], a[1] - b[1])) || 1e-6;
  // The slope at a point, for a centripetal spline: it never makes loops of its own inside a piece.
  const pull = (i, d) => { if (sharp(i)) return null; const a = at(i - 1), b = at(i), c = at(i + 1), p = far(a, b), q = far(b, c); return [0, 1].map((k) => ((b[k] - a[k]) / p - (c[k] - a[k]) / (p + q) + (c[k] - b[k]) / q) * d / 3); };
  for (let i = 0; i < (closed ? m : m - 1); i++) {
    const a = at(i), b = at(i + 1), l = far(a, b), s = pull(i, l), e = pull(i + 1, l);
    if (!s && !e) { out.push([b[0], b[1]]); continue; }
    const c1 = s && [a[0] + s[0], a[1] + s[1]], c2 = e && [b[0] - e[0], b[1] - e[1]];
    bez(a, c1 ?? [(a[0] * 2 + c2[0]) / 3, (a[1] * 2 + c2[1]) / 3], c2 ?? [(b[0] * 2 + c1[0]) / 3, (b[1] * 2 + c1[1]) / 3], b, n, out);
  }
  if (closed) out.pop();
  return out;
}
export const ellipse = ([x, y], rx, ry, turn = 0, n = 64) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI, c = Math.cos(turn), s = Math.sin(turn), u = rx * Math.cos(a), v = ry * Math.sin(a); return [x + u * c - v * s, y + u * s + v * c]; });

// Reads the "d" of an SVG path. Gives a list of lines, each { points, closed }, or a sentence that says what is wrong.
export function svgPath(d) {
  if (d.length > 20000) return "is far too long.";
  if (/[^\sMLHVCSQTAZmlhvcsqtazeE\d.,+-]/.test(d)) return "has letters that are not SVG path commands.";
  const bits = d.match(/[MLHVCSQTAZmlhvcsqtaz]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? [], need = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 }, lines = [];
  let p = [0, 0], cmd = "", ctl = null, was = "", line = null, start = p, i = 0, made = 0;
  const begin = () => { if (!line) { line = { points: [[...p]], closed: false }; lines.push(line); } };
  while (i < bits.length) {
    if (/[a-z]/i.test(bits[i]) && !/^[-+.\d]/.test(bits[i])) cmd = bits[i++]; else if (!cmd || /z/i.test(cmd)) return "should start with M and have a command before its numbers.";
    const C = cmd.toUpperCase(), rel = cmd !== C, v = bits.slice(i, i + need[C]).map(Number); i += need[C];
    if (v.length < need[C] || v.some((x) => !Number.isFinite(x) || Math.abs(x) > 1e6)) return `has a "${cmd}" with too few numbers, or wild ones.`;
    const o = rel ? p : [0, 0], q = (k) => [v[k] + o[0], v[k + 1] + o[1]];
    if (C === "M") { p = q(0); start = p; line = null; begin(); cmd = rel ? "l" : "L"; }
    else if (C === "Z") { if (line) line.closed = true; line = null; p = start; }
    else {
      begin(); const out = line.points, from = p;
      if (C === "L") p = q(0); else if (C === "H") p = [v[0] + o[0], p[1]]; else if (C === "V") p = [p[0], v[0] + o[1]];
      if ("LHV".includes(C)) out.push(p);
      if (C === "C" || C === "S") { const a = C === "C" ? q(0) : /[CS]/.test(was) ? [2 * p[0] - ctl[0], 2 * p[1] - ctl[1]] : p, k = C === "C" ? 2 : 0; ctl = q(k); p = q(k + 2); bez(from, a, ctl, p, 16, out); }
      if (C === "Q" || C === "T") { ctl = C === "Q" ? q(0) : /[QT]/.test(was) ? [2 * p[0] - ctl[0], 2 * p[1] - ctl[1]] : p; p = q(C === "Q" ? 2 : 0); bez(from, [0, 1].map((k) => (from[k] + 2 * ctl[k]) / 3), [0, 1].map((k) => (p[k] + 2 * ctl[k]) / 3), p, 16, out); }
      if (C === "A") { p = q(5); arc(from, p, v, out); }
      if ((made = made + 1) > 1500) return "has too many pieces. Keep it under 1500.";
    }
    was = C;
  }
  return lines;
}
// An SVG arc, from the formulas in the SVG standard.
function arc(a, b, [rx0, ry0, tilt, large, way], out) {
  let rx = Math.abs(rx0), ry = Math.abs(ry0); if (!rx || !ry || (a[0] === b[0] && a[1] === b[1])) { out.push(b); return; }
  const f = (tilt * Math.PI) / 180, c = Math.cos(f), s = Math.sin(f), dx = (a[0] - b[0]) / 2, dy = (a[1] - b[1]) / 2, x = c * dx + s * dy, y = c * dy - s * dx, l = (x / rx) ** 2 + (y / ry) ** 2;
  if (l > 1) { rx *= Math.sqrt(l); ry *= Math.sqrt(l); }
  const k = Math.sqrt(Math.max(0, (rx * ry) ** 2 / ((rx * y) ** 2 + (ry * x) ** 2) - 1)) * (!!large === !!way ? -1 : 1), u = (k * rx * y) / ry, v = (-k * ry * x) / rx, cx = c * u - s * v + (a[0] + b[0]) / 2, cy = s * u + c * v + (a[1] + b[1]) / 2;
  const t0 = Math.atan2((y - v) / ry, (x - u) / rx); let t = Math.atan2((-y - v) / ry, (-x - u) / rx) - t0; if (way && t < 0) t += 2 * Math.PI; if (!way && t > 0) t -= 2 * Math.PI;
  const n = Math.max(4, Math.ceil(Math.abs(t) / 0.1)); for (let i = 1; i <= n; i++) { const q = t0 + (t * i) / n, e = rx * Math.cos(q), g = ry * Math.sin(q); out.push(i === n ? b : [cx + c * e - s * g, cy + s * e + c * g]); }
}
