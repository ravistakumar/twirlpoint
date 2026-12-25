// A small painter for places without a browser: fills shapes into a plain picture. Used for the preview an AI looks at.
export function canvas(width, height, color) {
  const data = new Float32Array(width * height * 3), rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), S = 4;
  const [r, g, b] = rgb(color); for (let i = 0; i < data.length; i += 3) { data[i] = r; data[i + 1] = g; data[i + 2] = b; }
  // How much of each dot a set of loops covers. Loops are filled by the winding rule or, for card with holes, the even-odd rule.
  function cover(loops, evenodd = false) {
    const out = new Float32Array(width * height);
    for (let y = 0; y < height * S; y++) {
      const cy = (y + 0.5) / S, xs = [];
      for (const l of loops) for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const a = l[j], c = l[i]; if (a[1] > cy !== c[1] > cy) xs.push([a[0] + ((cy - a[1]) * (c[0] - a[0])) / (c[1] - a[1]), a[1] < c[1] ? 1 : -1]); }
      xs.sort((p, q) => p[0] - q[0]);
      let n = 0; const row = (y / S | 0) * width;
      for (let i = 0; i + 1 < xs.length; i++) {
        n += evenodd ? 1 : xs[i][1]; if (evenodd ? !(n & 1) : !n) continue;
        const a = Math.max(0, xs[i][0]), e = Math.min(width, xs[i + 1][0]); for (let x = Math.floor(a); x < e; x++) out[row + x] += (Math.min(e, x + 1) - Math.max(a, x)) / S;
      }
    }
    return out;
  }
  // A line as one small loop for each piece, all turning the same way.
  function stroke(p, w) {
    const loops = [], r = w / 2, m = Math.max(8, Math.min(20, Math.ceil(r * 2)));
    p.forEach(([x, y], i) => { loops.push(Array.from({ length: m }, (_, k) => [x + r * Math.cos((k / m) * 2 * Math.PI), y + r * Math.sin((k / m) * 2 * Math.PI)])); if (!i) return; const [u, v] = p[i - 1], l = Math.hypot(x - u, y - v); if (!l) return; const a = (-(y - v) / l) * r, b = ((x - u) / l) * r; loops.push([[u - a, v - b], [x - a, y - b], [x + a, y + b], [u + a, v + b]]); });
    return loops;
  }
  function put(mask, color, clip = null, strength = 1) { const c = rgb(color); for (let i = 0; i < mask.length; i++) { const k = Math.min(1, mask[i]) * (clip ? Math.min(1, clip[i]) : 1) * strength; if (k) for (let j = 0; j < 3; j++) data[i * 3 + j] += (c[j] - data[i * 3 + j]) * k; } }
  return { width, height, data, cover, stroke, put };
}
// The card as it will look, with its balance point, its cutting line and the coin.
export function picture(report, art, color, size = 640) {
  const { shape } = report, k = (size - 80) / Math.max(shape.wide, shape.high), ox = (size - shape.wide * k) / 2, oy = (size - shape.high * k) / 2, to = (l) => l.map(([x, y]) => [x * k + ox, y * k + oy]), c = canvas(size, size, "#eef4ee"), all = [shape.outer, ...shape.holes].map(to), card = c.cover(all, true);
  c.put(card, color); for (const a of art) c.put(c.cover(a.loops ? a.loops.map(to) : c.stroke(to(a.line), a.width * k)), a.color, card);
  for (const l of all) c.put(c.cover(c.stroke([...l, l[0]], 2)), "#26352f");
  const ring = ([x, y], r, w, color) => c.put(c.cover(c.stroke(Array.from({ length: 49 }, (_, i) => [x + r * Math.cos((i / 48) * 2 * Math.PI), y + r * Math.sin((i / 48) * 2 * Math.PI)]), w)), color);
  if (report.coin) { const [q] = to([report.coin.at]); ring(q, report.coin.r * 1000 * k, 3, "#26352f"); }
  if (report.at) { const [[x, y]] = to([report.at]), dot = (r, col) => c.put(c.cover(c.stroke([[x, y], [x, y]], r * 2)), col); dot(15, "#ffffff"); dot(12, report.works ? "#0b6b4f" : "#d3202a"); for (const [a, b] of [[34, 0], [0, 34]]) { c.put(c.cover(c.stroke([[x - a, y - b], [x + a, y + b]], 5)), "#ffffff"); c.put(c.cover(c.stroke([[x - a, y - b], [x + a, y + b]], 2.5)), report.works ? "#0b6b4f" : "#d3202a"); } dot(4, "#ffffff"); }
  return c;
}
