// The table, the card on its stick, and the blur. It looks from above at any angle, straight down included.
import { faceSvg } from "../core/shape.js";

const INK = "#3b1029", SIDE = 640;
const mix = (a, b, t) => a + (b - a) * t, step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const toLinear = Float32Array.from({ length: 256 }, (_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4)), fromLinear = (v) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const layer = (w, h = w) => Object.assign(document.createElement("canvas"), { width: w, height: h });

// The face as a picture, dots per millimetre and all. `pad` keeps the outline from being cut off at the edge.
export async function face(recipe, shape, art, { plain = false } = {}) {
  const long = Math.max(shape.wide, shape.high), pad = 3, k = SIDE / (long + 2 * pad), w = long + 2 * pad, d = [shape.outer, ...shape.holes].map((l) => `M${l.map((p) => p.map((v) => v.toFixed(2)).join(" ")).join("L")}Z`).join("");
  const body = plain ? `<path d="${d}" fill="#e9dcc3" fill-rule="evenodd"/>` : faceSvg(recipe, shape, art);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIDE}" height="${SIDE}" viewBox="${-pad} ${-pad} ${w} ${w}">${body}<path d="${d}" fill="none" stroke="${INK}" stroke-width="1.1" stroke-linejoin="round"/></svg>`;
  const img = new Image(); img.src = `data:image/svg+xml,${encodeURIComponent(svg)}`; await img.decode();
  const c = layer(SIDE), x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0, SIDE, SIDE); return { c, k, pad };
}
// What the eye sees when it turns fast: for every distance from the stick, the average of all colours on that circle.
// Light adds up, so the average is taken in amounts of light and not in screen numbers.
export function whirl(f, hole, reach) {
  const src = f.c.getContext("2d").getImageData(0, 0, SIDE, SIDE).data, cx = (hole[0] + f.pad) * f.k, cy = (hole[1] + f.pad) * f.k, R = Math.ceil((reach + 2) * f.k), sum = new Float64Array((R + 2) * 5);
  for (let r = 0; r <= R; r++) { const n = Math.max(12, Math.ceil(r * 3)), o = r * 5; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI, x = Math.round(cx + r * Math.cos(a)), y = Math.round(cy + r * Math.sin(a)); sum[o + 4]++; if (x < 0 || y < 0 || x >= SIDE || y >= SIDE) continue; const p = (y * SIDE + x) * 4, al = src[p + 3] / 255; sum[o] += toLinear[src[p]] * al; sum[o + 1] += toLinear[src[p + 1]] * al; sum[o + 2] += toLinear[src[p + 2]] * al; sum[o + 3] += al; } }
  const D = 2 * R + 2, c = layer(D), x = c.getContext("2d"), im = x.createImageData(D, D), ring = Array.from({ length: R + 1 }, (_, r) => { const o = r * 5, a = sum[o + 3]; return a ? [fromLinear(sum[o] / a), fromLinear(sum[o + 1] / a), fromLinear(sum[o + 2] / a), (255 * a) / sum[o + 4]] : [0, 0, 0, 0]; });
  for (let j = 0; j < D; j++) for (let i = 0; i < D; i++) { const r = Math.round(Math.hypot(i - R - 0.5, j - R - 0.5)); if (r <= R) im.data.set(ring[r], (j * D + i) * 4); }
  x.putImageData(im, 0, 0); return { c, k: f.k, mid: R + 0.5, ring };
}

export function stage(canvas) {
  const x = canvas.getContext("2d"), soft = layer(2), sx = soft.getContext("2d");
  let top = null;
  const api = { load(t) { top = { ...t, around: Math.max(...t.shape.outer.map((p) => Math.hypot(p[0] - t.shape.wide / 2, p[1] - t.shape.high / 2))) }; }, draw };
  // v: { up: 0 spinning view .. 1 seen from straight above, poses: [rotation matrices], spin, area: [x0, y0, x1, y1], hole, marks }
  function draw(v) {
    const dpr = Math.min(2, devicePixelRatio || 1) * (v.light ? 0.6 : 1), W = Math.round(canvas.clientWidth * dpr), H = Math.round(canvas.clientHeight * dpr); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; soft.width = W; soft.height = H; }
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H); if (!top) return;
    if (Math.min(v.area[2] - v.area[0], v.area[3] - v.area[1]) < 60) return; // hidden, as it is while printing
    const [x0, y0, x1, y1] = v.area.map((n) => n * dpr), w = x1 - x0, h = y1 - y0, tilt = mix(0.62, Math.PI / 2, v.up), se = Math.sin(tilt), ce = Math.cos(tilt), { shape, reach, stick, height } = top, hole = v.hole;
    const tall = stick.long * 1000 * Math.cos(0.62) + 5, wide = reach + 24, kSpin = Math.min(w / (2 * wide), h / (tall + wide * Math.sin(0.62) + 5)), kFlat = Math.min(w / (shape.wide + 26), h / (2 * (top.around + 9))), k = mix(kSpin, kFlat, v.up);
    const cx = (x0 + x1) / 2 + mix(0, (hole[0] - shape.wide / 2) * k, v.up), cy = mix((y0 + y1) / 2 + ((tall - wide * Math.sin(0.62) - 5) / 2) * kSpin, (y0 + y1) / 2 + (hole[1] - shape.high / 2) * k + height * ce * k, v.up);
    const put = ([a, b, c]) => [cx + k * a, cy + k * (b * se - c * ce)];
    // The table.
    const tx = mix(cx, (x0 + x1) / 2, v.up), ty = mix(cy, (y0 + y1) / 2, v.up), big = mix(wide, top.around + 9, v.up) * k, oval = (r) => { x.beginPath(); x.ellipse(tx, ty, r, r * se, 0, 0, 7); };
    x.save(); x.translate(0, 13 * dpr * ce); x.fillStyle = "#a83f63"; oval(big); x.fill(); x.restore();
    x.fillStyle = "#fff4e0"; oval(big); x.fill(); x.lineWidth = Math.max(1, 0.7 * k); x.strokeStyle = "#f3cdbb"; for (const r of [0.86, 0.6, 0.34]) { oval(big * r); x.stroke(); }
    const pose = v.poses.at(-1), n = v.poses.length, blur = v.calm ? Number(Math.abs(v.spin) > 8) : step(22, 75, Math.abs(v.spin));
    // Draws a picture lying on the card (or `z` mm along the stick) turned by the matrix R.
    // A shadow is the same picture with every point moved along the light, down onto the table.
    const LX = 0.42, LY = 0.16;
    const lay = (g, R, img, ik, ox, oy, z, onTable = false) => {
      const col = (i) => (onTable ? [R[0][i] + R[2][i] * LX, R[1][i] + R[2][i] * LY, 0] : [R[0][i], R[1][i], R[2][i]]), u = col(0), w1 = col(1), o = col(2).map((c) => c * z), [px, py] = put(o), s = k / ik, a = s * u[0], b = s * (u[1] * se - u[2] * ce), c = s * w1[0], d = s * (w1[1] * se - w1[2] * ce);
      g.setTransform(a, b, c, d, px - a * ox - c * oy, py - b * ox - d * oy); g.drawImage(img, 0, 0);
    };
    const fx = (hole[0] + top.face.pad) * top.face.k, fy = (hole[1] + top.face.pad) * top.face.k, shows = pose[2][2] * se - (-pose[1][2]) * ce > 0;
    // One picture of the card: many sharp ones on top of each other for slow turning, the average for fast.
    const card = (img, avg, z, flat, strength) => {
      const sharp = 1 - blur * (v.calm ? 1 : 0.86);
      sx.setTransform(1, 0, 0, 1, 0, 0); sx.globalAlpha = 1; sx.globalCompositeOperation = "source-over"; sx.clearRect(0, 0, soft.width, soft.height); sx.globalCompositeOperation = n > 1 || blur ? "lighter" : "source-over"; sx.globalAlpha = sharp / n;
      for (const R of v.poses) lay(sx, R, img, top.face.k, fx, fy, z, flat);
      if (blur > 0) { sx.globalAlpha = 1 - sharp; lay(sx, pose, avg.c, avg.k, avg.mid, avg.mid, z, flat); }
      sx.globalAlpha = 1; x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = strength; x.drawImage(soft, 0, 0); x.globalAlpha = 1;
    };
    card(top.dark.c, v.shade, mix(height, Math.min(height, 12), v.up), true, 0.17);
    const long = stick.long * 1000, axis = (z) => put([pose[0][2] * z, pose[1][2] * z, pose[2][2] * z]);
    if (v.up < 0.98 && v.stick !== false) pole(0, height);
    card(top.dark.c, v.shade, height - 1.6, false, 1); if (shows) card(top.face.c, v.avg, height, false, 1); else card(top.back.c, v.avgBack, height, false, 1);
    if (v.stick !== false) pole(height, long);
    if (v.marks) v.marks(x, (q) => put([q[0] - hole[0], q[1] - hole[1], height]), k, dpr);

    function pole(a, b) {
      const p = axis(a), q = axis(b), l = Math.hypot(q[0] - p[0], q[1] - p[1]), u = l > 0.01 ? [(q[0] - p[0]) / l, (q[1] - p[1]) / l] : [0, -1], m = [-u[1], u[0]], r = stick.r * 1000 * k, pencil = stick.kind === "pencil", cone = pencil ? 18 : 6;
      const wide = (z) => (pencil ? Math.min(1, 0.06 + z / cone) : Math.min(1, 0.15 + z / cone)) * r, quad = (z0, z1, s0, s1, color) => { if (z1 <= z0) return; const A = axis(z0), B = axis(z1), w0 = wide(z0), w1 = wide(z1); x.fillStyle = color; x.beginPath(); x.moveTo(A[0] + m[0] * w0 * s0, A[1] + m[1] * w0 * s0); x.lineTo(B[0] + m[0] * w1 * s0, B[1] + m[1] * w1 * s0); x.lineTo(B[0] + m[0] * w1 * s1, B[1] + m[1] * w1 * s1); x.lineTo(A[0] + m[0] * w0 * s1, A[1] + m[1] * w0 * s1); x.fill(); };
      const bands = pencil ? [[0, 4, ["#3b1029", "#3b1029", "#3b1029"]], [4, cone, ["#f3d3a4", "#e8bf87", "#d9a968"]], [cone, long, ["#1aa27c", "#0b7a5a", "#075842"]]] : [[0, cone, ["#efd0a0", "#dcb57c", "#c49a60"]], [cone, long - cone, ["#efd0a0", "#dcb57c", "#c49a60"]], [long - cone, long, ["#efd0a0", "#dcb57c", "#c49a60"]]];
      for (const [z0, z1, c] of bands) [[-1, -0.3], [-0.3, 0.4], [0.4, 1]].forEach(([s0, s1], i) => quad(Math.max(a, z0), Math.min(b, z1), s0, s1, c[i]));
      if (b === long && (pencil || v.up > 0.9)) { const s = Math.abs(pose[2][2] * se - pose[1][2] * -ce); x.save(); x.translate(q[0], q[1]); x.rotate(Math.atan2(m[1], m[0])); x.scale(1, Math.max(0.02, s)); x.fillStyle = "#e8bf87"; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); x.lineWidth = r * 0.18; x.strokeStyle = "#0b7a5a"; x.stroke(); x.fillStyle = INK; x.beginPath(); x.arc(0, 0, r * 0.32, 0, 7); x.fill(); x.restore(); }
    }
    api.where = (px, py) => { const a = (px * dpr - cx) / k, b = (py * dpr - cy) / k; return [a + hole[0], (b + height * ce) / se + hole[1]]; }; // from a place on the screen to a place on the card
    api.box = [cx / dpr, cy / dpr, k / dpr];
  }
  return api;
}
