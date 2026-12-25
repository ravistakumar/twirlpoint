// A real spinning top: the full equations of a rigid body on a tip that stays in one place.
// It keeps the turning momentum in the room's frame, which is a different road from the formula in physics.js.
const mul = (m, v) => [m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2], m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2], m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function inverse(m) {
  const [a, b, c] = m[0], [d, e, f] = m[1], [g, h, i] = m[2], k = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  return [[(e * i - f * h) / k, (c * h - b * i) / k, (b * f - c * e) / k], [(f * g - d * i) / k, (a * i - c * g) / k, (c * d - a * f) / k], [(d * h - e * g) / k, (b * g - a * h) / k, (a * e - b * d) / k]];
}
export const matrix = ([w, x, y, z]) => [[1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)], [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)], [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]];
const back = (m, v) => [m[0][0] * v[0] + m[1][0] * v[1] + m[2][0] * v[2], m[0][1] * v[0] + m[1][1] * v[1] + m[2][1] * v[2], m[0][2] * v[0] + m[1][2] * v[1] + m[2][2] * v[2]];

// body: { I, com } from build(). rim: points of the outline in metres from the stick, [x, y, height]. drag: slows it down.
export function top(body, { speed, lean = 0, toward = 0, rim = [], drag = null, gravity = 9.81 }) {
  const inv = inverse(body.I), s = { q: [Math.cos(lean / 2), Math.sin(lean / 2) * Math.cos(toward), Math.sin(lean / 2) * Math.sin(toward), 0], L: null, t: 0, hits: 0 };
  s.L = mul(matrix(s.q), mul(body.I, [0, 0, speed]));
  const spring = 45, damp = 0.012;
  function rate(q, L) {
    const R = matrix(q), w = mul(R, mul(inv, back(R, L))), c = mul(R, body.com), T = [-c[1] * gravity, c[0] * gravity, 0]; let hit = 0;
    if (drag) { const a = [R[0][2], R[1][2], R[2][2]], n = w[0] * a[0] + w[1] * a[1] + w[2] * a[2], k = -Math.sign(n) * (drag.air * Math.abs(n) ** 1.5 + drag.tip * Math.min(1, Math.abs(n))); for (let i = 0; i < 3; i++) T[i] += k * a[i] - drag.sway * (w[i] - n * a[i]); }
    for (const p of rim) {
      const z = R[2][0] * p[0] + R[2][1] * p[1] + R[2][2] * p[2]; if (z >= 0) continue;
      const r = [R[0][0] * p[0] + R[0][1] * p[1] + R[0][2] * p[2], R[1][0] * p[0] + R[1][1] * p[1] + R[1][2] * p[2], z], v = cross(w, r), N = Math.max(0, -spring * z - damp * v[2]), g = (-0.25 * N) / (Math.hypot(v[0], v[1]) + 0.02), t = cross(r, [g * v[0], g * v[1], N]);
      for (let i = 0; i < 3; i++) T[i] += t[i]; hit += N;
    }
    return { q: [(-w[0] * q[1] - w[1] * q[2] - w[2] * q[3]) / 2, (w[0] * q[0] + w[1] * q[3] - w[2] * q[2]) / 2, (w[1] * q[0] + w[2] * q[1] - w[0] * q[3]) / 2, (w[2] * q[0] + w[0] * q[2] - w[1] * q[1]) / 2], L: T, w, hit };
  }
  const add = (a, b, k) => a.map((v, i) => v + b[i] * k);
  s.step = (dt) => {
    const a = rate(s.q, s.L), b = rate(add(s.q, a.q, dt / 2), add(s.L, a.L, dt / 2)), c = rate(add(s.q, b.q, dt / 2), add(s.L, b.L, dt / 2)), d = rate(add(s.q, c.q, dt), add(s.L, c.L, dt));
    s.q = s.q.map((v, i) => v + (dt / 6) * (a.q[i] + 2 * b.q[i] + 2 * c.q[i] + d.q[i])); s.L = s.L.map((v, i) => v + (dt / 6) * (a.L[i] + 2 * b.L[i] + 2 * c.L[i] + d.L[i]));
    const n = Math.hypot(...s.q); s.q = s.q.map((v) => v / n); s.t += dt; s.hits = a.hit;
  };
  s.look = () => { const R = matrix(s.q), w = mul(R, mul(inv, back(R, s.L))), n = w[0] * R[0][2] + w[1] * R[1][2] + w[2] * R[2][2]; return { R, w, spin: n, lean: Math.acos(Math.max(-1, Math.min(1, R[2][2]))) }; };
  s.energy = () => { const { R, w } = s.look(), c = mul(R, body.com); return (w[0] * s.L[0] + w[1] * s.L[1] + w[2] * s.L[2]) / 2 + gravity * c[2]; };
  return s;
}
// Air drag on a flat disc (von Kármán's formula for smooth flow, both sides) with a guessed 1.2 for the edges of odd shapes, and a guessed tip.
export const slowing = (radius, weight) => ({ air: 1.2 * 0.5 * 1.2 * radius ** 4 * 3.87 * Math.sqrt(1.5e-5), tip: 0.2 * weight * 4e-4, sway: 0 });
