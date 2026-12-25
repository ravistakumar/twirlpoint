// The pages for the printer, in real millimetres. Everything stays inside 190 x 257 mm, which fits both A4 and Letter.
import { cutPath, faceSvg } from "../core/shape.js";

const n = (v) => Math.round(v * 100) / 100, INK = "#111", esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const cross = ([x, y], r) => `<g stroke-linecap="butt"><circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="#fff" stroke="${INK}" stroke-width=".25"/><path d="M${n(x - r - 5)} ${n(y)}H${n(x + r + 5)}M${n(x)} ${n(y - r - 5)}V${n(y + r + 5)}" stroke="#fff" stroke-width=".9"/><path d="M${n(x - r - 5)} ${n(y)}H${n(x + r + 5)}M${n(x)} ${n(y - r - 5)}V${n(y + r + 5)}" stroke="${INK}" stroke-width=".25"/></g>`;
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${n(w)}mm" height="${n(h)}mm" viewBox="0 0 ${n(w)} ${n(h)}">${body}</svg>`;

// How the pieces fit: next to each other, above each other, or on two pages.
export function plan(shape, room = [190, 180]) {
  const { wide: w, high: h } = shape; if (2 * w + 6 <= room[0]) return "beside"; if (2 * h + 14 <= room[1]) return "above"; return "two";
}
export function sheets(recipe, report, art) {
  const { shape, at, height, top } = report, { wide: w, high: h } = shape, r = top.stick.r * 1000, d = cutPath(shape), m = 0.4, big = r > 2;
  const front = svg(w + 2 * m, h + 2 * m, `<g transform="translate(${m} ${m})">${faceSvg(recipe, shape, art, "cp")}<path d="${d}" fill="none" stroke="${INK}" stroke-width=".35"/>${cross(at, r)}</g>`);
  // The back is the same shape seen from below, so it is mirrored.
  const c = report.coin, q = c && [w - c.at[0], c.at[1]], coinName = c && c.name.replace("us ", "US ").replace("uk ", "UK ");
  const back = svg(w + 2 * m, h + 2 * m, `<g transform="translate(${m} ${m})"><path d="${d}" transform="translate(${n(w)} 0) scale(-1 1)" fill="#fff" fill-rule="evenodd" stroke="${INK}" stroke-width=".35"/>${cross([w - at[0], at[1]], r)}${c ? `<circle cx="${n(q[0])}" cy="${n(q[1])}" r="${n(c.r * 1000)}" fill="none" stroke="${INK}" stroke-width=".4" stroke-dasharray="1.6 1.2"/><text x="${n(q[0])}" y="${n(q[1] + 1.2)}" text-anchor="middle" font-size="3.4" font-weight="700">${esc(coinName)}</text>` : ""}</g>`);
  const what = { pencil: "pencil", toothpick: "cocktail stick", skewer: "piece of wooden skewer" }[recipe.stick], L = top.stick.long * 1000, cone = big ? 18 : 6;
  // The stick in its real size, lying down, so people can hold theirs against it.
  const gauge = svg(L + 8, 27, `<g transform="translate(4 13)" stroke="${INK}" stroke-width=".3" stroke-linejoin="round"><path d="M0 0L${cone} ${-r}H${L}V${r}H${cone}Z" fill="#fff"/>${big ? `<path d="M0 0L4 ${-r * 0.22}V${r * 0.22}Z" fill="${INK}"/><path d="M${cone} ${-r}V${r}M${cone} ${-r * 0.35}H${L}M${cone} ${r * 0.35}H${L}" fill="none"/>` : ""}<path d="M${height} -11V11" stroke-width="${n(Math.max(1, recipe.layers * 0.5))}"/><path d="M0 4.5V12M0 10.5H${n(height - 1)}" fill="none"/><text x="${n(height / 2)}" y="9.4" text-anchor="middle" font-size="3.2" stroke="none" font-weight="700">${height} mm</text><g font-size="3.2" stroke="none"><text x="${n(height + 2.5)}" y="-8.8">picture side</text><text x="${n(height + 2.5)}" y="-5">this way →</text></g></g>`);
  const short = big ? "pencil" : "stick", pinned = "Push a pin through", turn = "printed sides out";
  const glue = recipe.layers === 1 ? [`${pinned} both crosses to line the paper shapes up. Glue them onto the front and back of one piece of cereal box, ${turn}. Cut it out.`]
    : ["Glue both paper shapes onto cereal box and cut them out.", `${recipe.layers > 2 ? `Trace and cut ${recipe.layers === 3 ? "a plain one" : "two plain ones"} for the middle. ` : ""}${pinned} the crosses to line everything up, then glue, ${turn}.`];
  const steps = ["Check that the line marked 5 cm is right. If not, print again at 100%.", ...glue, `Lay the card on the eraser. Push the pin through the exact middle of the cross, then widen the hole with the tip of your ${short} until it just fits.`,
    ...(c ? [`Tape a ${esc(coinName)} on the back, exactly on the dashed circle. Keep the tape off the hole.`] : []), `Push the ${short} through, picture side up, until the card sits ${height} mm above the tip. Tape it if it slips.`,
    "Pinch the top end, twist fast and let go on a smooth table. Falls at once? Check that the hole is within 2 mm of the middle, the card is flat and the stick is straight."];
  const list = [`${recipe.layers} layer${recipe.layers > 1 ? "s" : ""} of cereal box`, "glue", "scissors", "a pin", "an eraser", big ? `a pencil about ${Math.round(L)} mm long (a used one, or one cut shorter)` : `a ${what}, ${Math.round(L)} mm long, with its top end cut flat`, "tape", ...(c ? [`a ${esc(coinName)}`] : [])];
  const need = `<p class="need"><b>You need:</b> ${list.join(", ")}. <b>An adult cuts the stick and makes the hole.</b> Pins and sticks are sharp${c ? ", and a small child can swallow a coin" : ""}.</p>`;
  const foot = `<div class="foot"><ol>${steps.map((s) => `<li>${s}</li>`).join("")}</ol><div class="gauge">${need}<b>Real size</b>${gauge}<p class="rule"><i></i>This line must be 5 cm.</p></div></div>`, head = `<header><b>${esc(recipe.name)}</b><span>twirlpoint: worked out by computer, not yet tested in paper</span></header>`;
  const box = (x, label) => `<figure>${x}<figcaption>${label}</figcaption></figure>`, F = box(front, "Front"), B = box(back, "Back (a mirror image, so that both sides match)"), how = plan(shape);
  return how === "two" ? `<section>${head}<div class="pieces">${F}</div>${foot}</section><section>${head}<div class="pieces">${B}</div></section>` : `<section>${head}<div class="pieces ${how}">${F}${B}</div>${foot}</section>`;
}
