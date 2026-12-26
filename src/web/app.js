import { parseRecipe, RecipeError } from "../core/recipe.js";
import { decorate, faceSvg, cutPath } from "../core/shape.js";
import { judge } from "../core/report.js";
import { STICKS, COINS, build, reach, rpm, collar } from "../core/physics.js";
import { onCard } from "../core/geom.js";
import { top, slowing } from "../core/sim.js";
import { chatPrompt, changePrompt, fixPrompt } from "../core/prompt.js";
import { stage, face, whirl } from "./stage.js";
import { sheets } from "./sheet.js";
import { wake, mute, isMuted, hum, clack, poke, score } from "./sound.js";
import { fromDrawing } from "../core/draw.js";
import { copyNow, send, shelfOf, chatTrip } from "./trip.js";
import { EXAMPLES } from "./examples.js";

const $ = (id) => document.getElementById(id), canvas = $("stage"), view = stage(canvas), online = location.protocol.startsWith("http"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
let cur = null, failed = null, problems = [], link = "", busy = 0;
let mode = "spin", up = 0, hole = [0, 0], blurs = null, sim = null, poses = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]]], spin = 0, down = null, guess = null, wait = 0, hold = 0, first = true, quiet = 0, seen = false;

function toast(message) { $("toast").textContent = message; $("toast").classList.add("on"); clearTimeout(toast.timer); toast.timer = setTimeout(() => $("toast").classList.remove("on"), 3200); }
const mine = shelfOf("twirlpoint");
// The same problem in words for people. Your AI gets the exact one, with places and numbers.
const plain = (p) => p.startsWith("The balance point is") ? `${p.includes("no card there") ? "The balance point is next to the card, so there is nothing to push the stick through." : "The balance point is so close to the edge that the stick would tear out."} ${p.includes('add "coin"') ? "Your AI can add a coin or change the shape. You can also pick a coin yourself in step 3." : "Your AI can change the shape."}`
  : p.startsWith("The outline crosses itself") ? "The outline crosses itself, so nobody could cut it out." : p.startsWith("There is a thin neck") ? "One part is so thin that it would flop or tear." : /^(It has to turn|It would wobble)/.test(p) ? "Fingers are probably too slow to keep this one up. Another stick or another size may help." : p;
const chatter = () => typeof failed === "string" && !/\{\s*["\u201c\u201d]/.test(failed); // ordinary chat text, not a recipe
function trouble(title, list, { fixable = true } = {}) {
  $("print").textContent = list.length && failed && cur?.report.top && !cur.lost && cur.recipe.name ? `Print “${cur?.recipe.name}” instead` : "Print it"; problems = list; $("fix").hidden = !fixable; $("fix").textContent = chatter() ? "Copy my request again" : "Copy a fix request"; $("trouble").hidden = !list.length; $("trouble").querySelector("h3").textContent = title;
  const easy = list.map(plain), fill = (ul, l) => ul.replaceChildren(...l.map((p) => Object.assign(document.createElement("li"), { textContent: p }))), [short, full] = $("trouble").querySelectorAll("ul");
  fill(short, easy); fill(full, list); $("trouble").querySelector("details").hidden = !fixable || easy.every((p, i) => p === list[i]);
}

// ---- The top on the table. ----
const right = () => cur?.report.at, off = () => Math.hypot(hole[0] - right()[0], hole[1] - right()[1]), playable = () => cur?.report.top && !cur.lost, mm = (v) => (v < 1 ? "less than 1" : String(Math.round(v)));
const secs = (t) => (t < 1 ? "less than a second" : `${t.toFixed(t < 10 ? 1 : 0)} seconds`);
function body() { const { report: r } = cur; return build({ flat: r.flat, weight: r.top.weight, coin: r.top.coin, stick: r.top.stick, height: r.height, hole }); }
function flick(power = 1) {
  if (!playable()) return; hold = 0; if (mode === "place") { mode = "spin"; wait = calm ? 0 : 0.55; flick.next = power; words(); return; } flick.next = 0; wait = 0;
  const { report: r } = cur, b = body(), far = reach(r.shape, hole), each = Math.ceil(r.shape.outer.length / 48);
  blurs = { avg: whirl(cur.face, hole, far), avgBack: whirl(cur.back, hole, far), shade: whirl(cur.dark, hole, far) };
  const rim = r.shape.outer.filter((_, i) => i % each === 0).map(([x, y]) => [(x - hole[0]) / 1000, (y - hole[1]) / 1000, r.height / 1000]);
  sim = top(b.body, { speed: -power * r.top.good, lean: 0.03, toward: 1, rim, drag: slowing((far / 1000) * 0.8, b.mass * 9.81) }); sim.good = r.top.good; down = null; quiet = 0; words();
}
function stopTop() { sim = null; spin = 0; hum(0); }
function flat() { stopTop(); hold = wait = flick.next = 0; mode = "place"; down = null; }
const label = (el, text) => { if (el.textContent !== text) el.textContent = text; };
// The coin that would solve it, when the balance point has no card around it.
const penny = () => (cur?.lost && cur.report.problems.length === 1 ? cur.report.problems[0].match(/add "coin": "([^"]+)"/)?.[1] : null);
function words() {
  document.body.classList.toggle("place", mode === "place"); $("printit").hidden = !playable() || mode === "place" || $("print").disabled; if (!cur) return; const { recipe, report: r } = cur, say = (t, l) => { label($("title"), t); label($("line"), l); }, buttons = (a, b) => { label($("go"), a ?? ""); label($("other"), b ?? ""); $("go").hidden = !a; $("other").hidden = !b; };
  if (!playable()) { say(r.top ? (onCard(r.shape, r.at) ? "The balance point is on the edge" : "No card at the balance point") : "This outline needs a fix", penny() ? "One coin, taped in the right place, moves it. Or let your AI change the shape." : "Your AI can fix that. Copy the request and paste it into the same chat."); if (penny()) buttons("Try it with a coin", "Copy a fix request"); else buttons("Copy a fix request", null); return; }
  if (mode === "place" && !guess) { say("Where would you put the pencil?".replace("pencil", noun()), "Tap the spot where it would balance."); buttons(null, "Just show me"); return; }
  if (mode === "place") { const d = off(); say(d < 0.05 ? (guess.shown ? "Here is the spot" : "In the right spot") : guess.at && hole[0] === guess.at[0] && hole[1] === guess.at[1] ? `${d < 2 ? "Bullseye! " : ""}${mm(d)} mm off: ${guess.points} out of 100` : `${mm(d)} mm off`, d < 0.05 ? "This is the exact balance point." : `The green cross is the balance point. Drag the ${noun()}, or see what happens.`); buttons(d < 0.05 ? "Spin it" : "Spin it there", d < 0.05 ? null : "Move it to the right spot"); return; }
  const wrong = off() > 0.05;
  if (down !== null) { say(`Down after ${secs(down)}`, wrong ? `The ${noun()} is ${mm(off())} mm off.` : r.level === "no" ? "This one can't stay up. The fix request says why." : guess ? "That is as long as this one goes. Spin it again?" : "Swipe to spin it again. Would you have found the spot?"); buttons(wrong ? "Try the right spot" : "Spin it", wrong ? "Move it myself" : "Guess the spot"); return; }
  if (first) say(`This ${cur.key ?? "shape"} is a spinning top`, "Almost any shape can be, if the pencil goes in the right spot."); else say(recipe.name, recipe.line);
  buttons(sim ? "Spin again" : "Spin it", "Guess the spot");
}
const noun = () => ({ pencil: "pencil", toothpick: "stick", skewer: "stick" })[cur.recipe.stick];
function fix() { hole = [...right()]; }
$("go").onclick = () => { if (cur && !playable()) { if (penny()) change({ coin: penny() }); else $("fix").click(); return; } wake(); if (mode === "spin" && down !== null && off() > 0.05) fix(); flick(1); };
$("other").onclick = () => {
  if (cur && !playable()) { $("fix").click(); return; }
  wake(); if (mode === "place" && !guess) { guess = { shown: true }; fix(); poke(); }
  else if (mode === "place") { fix(); poke(); }
  else { if (guess || off() > 0.05) { flat(); guess ??= { shown: true }; } else { flat(); } }
  words();
};
function put(at, begin) {
  const { report: r } = cur; if (!onCard(r.shape, at)) { if (begin) toast("There is no card there."); return false; }
  if (!guess) { hole = at; const d = off(), points = Math.round(100 * Math.exp(-Math.max(0, d - 1) / (0.14 * cur.recipe.size))); guess = { at: [...at], points }; poke(); score(points); words(); return false; }
  hole = at; if (off() < 2.5) fix(); if (begin) poke(); words(); return true;
}
let grab = null;
canvas.addEventListener("pointerdown", (e) => {
  if (!playable() || e.button) return; wake(); const b = canvas.getBoundingClientRect(), p = [e.clientX - b.left, e.clientY - b.top];
  if (mode === "place") { grab = put(view.where(...p), true) ? { drag: true } : null; } else grab = { x: e.clientX, t: performance.now(), trail: [[e.clientX, performance.now()]] };
  if (grab) canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", (e) => { if (!grab) return; if (grab.drag) { const b = canvas.getBoundingClientRect(); put(view.where(e.clientX - b.left, e.clientY - b.top)); } else { grab.trail.push([e.clientX, performance.now()]); if (grab.trail.length > 6) grab.trail.shift(); } });
canvas.addEventListener("pointerup", (e) => {
  if (grab?.trail) { const [x, t] = grab.trail[0], far = e.clientX - grab.x, v = (e.clientX - x) / Math.max(8, performance.now() - t); if (Math.abs(far) < 8 || mode !== "spin") { if (Math.abs(far) < 8) flick(1); } else flick(Math.sign(far) * Math.max(0.12, Math.min(1.15, Math.abs(v) / 1.3))); } grab = null;
});
canvas.addEventListener("pointercancel", () => { grab = null; });
canvas.addEventListener("keydown", (e) => {
  if (!playable()) return; const s = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[e.key], hit = e.key === " " || e.key === "Enter"; if (!s && !hit) return; if (s && mode !== "place") return; e.preventDefault(); wake();
  if (hit) { if (mode === "place" && !guess) put(aim ?? nearCard(), true); else $("go").click(); return; }
  if (!guess) { const a = aim ?? nearCard(), q = [a[0] + s[0], a[1] + s[1]]; if (onCard(cur.report.shape, q)) aim = q; else aim = a; } else { const q = [hole[0] + s[0], hole[1] + s[1]]; if (onCard(cur.report.shape, q)) { hole = q; words(); } }
});
let aim = null; // the keyboard's place before the guess
const nearCard = () => { const { shape } = cur.report, m = [shape.wide / 2, shape.high / 2]; for (let r = 0; r < 90; r += 3) for (let a = 0; a < 6.2; a += 0.5) { const q = [m[0] + r * Math.cos(a), m[1] + r * Math.sin(a)]; if (onCard(shape, q)) return q; } return right(); };

// Lines and crosses on the card, only when seen from above.
function marks(x, at, k, dpr) {
  if (!cur || up < 0.9) return; const { report: r } = cur, plus = (q, color, w = 9) => { const [a, b] = at(q), s = w * dpr; for (const [c, l] of [["#fff", 5], [color, 2.5]]) { x.strokeStyle = c; x.lineWidth = l * dpr; x.lineCap = "round"; x.beginPath(); x.moveTo(a - s, b); x.lineTo(a + s, b); x.moveTo(a, b - s); x.lineTo(a, b + s); x.stroke(); } };
  if (r.coin) { const [a, b] = at(r.coin.at); x.setLineDash([5 * dpr, 4 * dpr]); x.strokeStyle = "#3b1029"; x.lineWidth = 2 * dpr; x.beginPath(); x.arc(a, b, r.coin.r * 1000 * k, 0, 7); x.stroke(); x.setLineDash([]); x.fillStyle = "#3b1029"; x.font = `700 ${Math.min(13 * dpr, r.coin.r * 620 * k)}px system-ui`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("coin", a, b + r.coin.r * 550 * k); }
  if (r.top && cur.lost) { const [a, b] = at(r.at); x.strokeStyle = "#cf1a56"; x.lineWidth = 3 * dpr; x.beginPath(); x.arc(a, b, collar(r.top.stick) * k, 0, 7); x.stroke(); plus(r.at, "#cf1a56", 12); }
  if (guess && off() > 0.05) { const [a, b] = at(hole), [c, d] = at(right()); x.setLineDash([6 * dpr, 6 * dpr]); x.strokeStyle = "#3b1029"; x.lineWidth = 2.5 * dpr; x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); x.setLineDash([]); plus(right(), "#0b7a5a", 13); }
  if (!guess && aim && mode === "place") plus(aim, "#3b1029");
}

let last = 0, bang = 0, slow = 16; // slow: how long a picture takes here, in milliseconds. Weak devices get fewer and smaller ones.
function tick(now) {
  const before = last, dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; slow += (Math.min(200, dt * 1000) - slow) * 0.05; const real = Math.min(0.3, (now - before) / 1000 || 0); if (hold > 0 && (hold -= real) <= 0) wait = 0.42; const goal = mode === "place" || hold > 0 ? 1 : 0;
  if (up !== goal) up = calm ? goal : goal > up ? Math.min(1, up + dt * 1.9) : Math.max(0, up - dt * 1.9);
  if (wait > 0 && (wait -= real) <= 0) flick(flick.next); else if (mode === "spin" && flick.next && wait <= 0 && hold <= 0) { const p = flick.next; flick.next = 0; if (!sim) flick(p); }
  if (sim && !document.hidden) {
    const n = Math.max(1, Math.round(dt / 2.5e-4)), h = dt / n, l0 = sim.look(), many = calm ? 1 : Math.max(1, Math.min(slow > 30 ? 5 : 12, Math.ceil((Math.abs(l0.spin) * dt) / 0.13))); poses = [];
    if (h > 0) for (let i = 0; i < n; i++) { sim.step(h); if (Math.floor(((i + 1) * many) / n) > Math.floor((i * many) / n)) poses.push(sim.look().R); if (sim.hits > 0.03 && down === null) { down = sim.t; first = false; words(); } bang = Math.max(bang, sim.hits); }
    const l = sim.look(); if (!poses.length) poses = [l.R]; spin = l.spin; hum(down === null ? spin : 0); if (bang > 0.05 && now - (tick.clack ?? 0) > 60) { clack(bang * 1.5); tick.clack = now; } bang *= 0.3;
    if (down !== null) { quiet = Math.hypot(...l.w) < 1.2 ? quiet + dt : 0; if (quiet > 0.25 || sim.t > down + 6) stopTop(); }
  } else if (mode === "place" && !sim) { // come to rest, flat and facing the reader
    const R = poses.at(-1), a = Math.atan2(R[1][0], R[0][0]) * Math.max(0, 1 - dt * 9), k = Math.max(0, 1 - dt * 9), t = [R[0][2] * k, R[1][2] * k], g = Math.abs(a) < 0.004 && Math.hypot(...t) < 0.004 ? 0 : 1; poses = [upright(g * a, g * t[0], g * t[1])];
  }
  if (cur) {
    const w = canvas.clientWidth, h = canvas.clientHeight, narrow = innerWidth <= 820, head = $("words").offsetTop + $("words").offsetHeight; const below = narrow ? Math.max(118, head) : head; tick.head = !tick.head || Math.abs(below - tick.head) < 2 ? below : tick.head + (below - tick.head) * Math.min(1, dt * 6);
    view.draw({ up: up * up * (3 - 2 * up), poses, spin, calm, light: slow > 40, area: narrow ? [12, tick.head, w - 12, h - 168] : [30, Math.min(tick.head + 8, h * 0.32), w - 30, h - 170], hole: mode === "place" && !guess ? tick.mid ?? hole : hole, stick: !!cur.report.top && !cur.lost && (mode === "spin" || !!guess || up < 0.5), avg: blurs?.avg, avgBack: blurs?.avgBack, shade: blurs?.shade, marks });
    const show = sim && down === null; $("meter").style.visibility = show ? "visible" : "hidden"; if (show && now - (tick.meter ?? 0) > 140) { tick.meter = now; $("meter").querySelector("b").textContent = Math.round(rpm(Math.abs(spin)) / 10) * 10; $("meter").querySelector("span").textContent = "turns a minute, simulated"; }
  }
  requestAnimationFrame(tick);
}
// A pose turned by `a` with its stick leaning a little.
function upright(a, tx, ty) { const tz = Math.sqrt(Math.max(0, 1 - tx * tx - ty * ty)), z = [tx, ty, tz], x0 = [Math.cos(a), Math.sin(a), 0], d = x0[0] * tx + x0[1] * ty, x1 = [x0[0] - d * tx, x0[1] - d * ty, -d * tz], l = Math.hypot(...x1), x = x1.map((v) => v / l), y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]]; return [0, 1, 2].map((i) => [x[i], y[i], z[i]]); }

// ---- Opening a recipe. ----
async function open(input, { key = null, shared = false, keep = false } = {}) {
  let recipe, report, art, pics;
  try { recipe = parseRecipe(input); report = judge(recipe); } catch (e) {
    if (!(e instanceof RecipeError)) console.error(e); failed = shared ? null : input;
    trouble(chatter() ? "That isn't a top yet" : "This recipe needs a fix first", e instanceof RecipeError ? e.problems : ["twirlpoint couldn't draw this. Ask your AI for a simpler shape."], { fixable: !shared }); return false;
  }
  const job = ++busy, centre = [report.shape.wide / 2, report.shape.high / 2];
  if (Number.isFinite(report.shape.scale) && report.shape.wide > 0) { art = decorate(recipe, report.shape, report.at ?? centre); const plain = await face(recipe, report.shape, art, { plain: true }); pics = { face: await face(recipe, report.shape, art), back: plain, dark: shadow(plain) }; }
  if (job !== busy) return true; if (!pics) { failed = shared ? null : input; trouble("This recipe needs a fix first", report.problems, { fixable: !shared }); return false; }
  const lost = !report.top || report.problems.some((p) => p.startsWith("The balance point is"));
  cur = { recipe, report, art, lost, key, ...pics }; failed = null; link = ""; aim = null; guess = null; blurs = null; stopTop(); down = null; hole = [...(report.at ?? centre)]; tick.mid = centre; poses = [upright(0, 0, 0)];
  const t = report.top ?? { stick: { ...STICKS[recipe.stick] } }; view.load({ shape: report.shape, face: pics.face, back: pics.back, dark: pics.dark, stick: { ...t.stick, kind: recipe.stick }, height: report.height ?? 20, reach: reach(report.shape, hole) });
  const far = reach(report.shape, hole); blurs = { avg: whirl(pics.face, hole, far), avgBack: whirl(pics.back, hole, far), shade: whirl(pics.dark, hole, far) };
  for (const b of $("shelf").children) if (!keep) b.setAttribute("aria-current", String(b.dataset.key === key)); document.title = `${recipe.name}, a twirlpoint top`; canvas.setAttribute("aria-label", `${recipe.name}: a spinning top on a table. Press Enter to spin it.`);
  trouble(!report.works ? "It won't spin yet" : "", report.problems, { fixable: true }); mode = playable() ? "spin" : "place"; tell(); makeLink(); words(); flick.next = 0; wait = hold = 0; if (playable() && !calm) { flick.next = 1; if (first) { up = 0; wait = 1.6; } else { hold = 0.9; up = 1; } } return true;
}
const shadow = (f) => { const c = Object.assign(document.createElement("canvas"), { width: f.c.width, height: f.c.height }), x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(f.c, 0, 0); x.globalCompositeOperation = "source-in"; x.fillStyle = "#6d2443"; x.fillRect(0, 0, c.width, c.height); return { ...f, c }; };
const round = (v) => Math.round(v / 10) * 10;
function tell() {
  const { recipe, report: r } = cur; $("stick").value = recipe.stick; $("layers").value = String(recipe.layers); $("coinbox").hidden = !(recipe.coin || cur.lost); $("coin").value = r.coin ? recipe.coin : recipe.coin ?? "";
  $("print").disabled = !r.top || cur.lost;
  $("facts").textContent = !r.top || cur.lost ? !r.top ? "Printing works once the outline is fixed." : "Printing works once there is card at the balance point. If you have a coin, pick it here: one coin may be enough." : `${{ easy: "We think an easy twist will do.", twist: "We think this one needs a good, fast twist.", no: "Fingers are probably too slow for this one." }[r.level]} Worked out by computer, not yet tested in paper.${recipe.stick === "pencil" ? " No short pencil? Pick the skewer." : ""}`;
  $("how").hidden = !r.top || cur.lost; $("how").querySelector("p").textContent = !$("how").hidden && Number.isFinite(r.rpm.need) ? `In our calculation it stays up above ${round(r.rpm.need)} turns a minute, even with the hole 1 mm off. Our guess is that fingers reach ${round(r.rpm.easy)} to ${round(r.rpm.good)}.` : "In our calculation it falls at every speed that fingers are likely to reach.";
}
for (const [k, s] of Object.entries(STICKS)) $("stick").append(new Option(`${s.label} (${Math.round(s.long * 1000)} mm)`, k));
for (const n of [1, 2, 3, 4]) $("layers").append(new Option(`${n} layer${n > 1 ? "s" : ""} of cereal box`, n));
$("coin").append(new Option("none", "")); for (const k of Object.keys(COINS)) $("coin").append(new Option(k.replace(/^u[sk]/, (c) => c.toUpperCase()), k));
const change = (part) => { if (!cur) return; const { stick_length, height, ...r } = cur.recipe, key = cur.key; first = false; open({ ...r, ...part }, { key, keep: true }); };
$("stick").onchange = () => change({ stick: $("stick").value }); $("layers").onchange = () => change({ layers: Number($("layers").value), card: 300 }); $("coin").onchange = () => change({ coin: $("coin").value || undefined });

const which = () => document.querySelector("[name=mode]:checked").value, hints = { new: "Our dog Biscuit, fast asleep", change: "Give it a tiny hat and make it look guilty" };
document.querySelectorAll("[name=mode]").forEach((r) => (r.onchange = () => { $("wish").placeholder = hints[which()]; })); $("wish").placeholder = hints.new;
const request = () => which() === "change" && cur ? changePrompt($("wish").value, cur.recipe) : chatPrompt($("wish").value);
const travel = chatTrip({ still: true, shelf: mine, say: toast, request, answer: async (t) => { $("answer").value = t; await readAnswer(); if (problems.length) $("trouble").scrollIntoView({ block: "center" }); } });
$("fix").onclick = () => travel.leave(chatter() ? request() : fixPrompt(problems, failed ?? cur?.recipe ?? ""));
let typing;
async function readAnswer() {
  if (!$("answer").value.trim()) { failed = null; trouble("", []); return; } if (travel.own($("answer").value)) return; first = false;
  if (await open($("answer").value)) { history.replaceState(null, "", location.pathname + location.search); if (innerWidth <= 820) scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" }); if (failed === null) { travel.home(!problems.length); if (problems.length) toast("Almost. Copy the fix request for your AI."); else keepIt(); } }
}
$("answer").addEventListener("paste", () => setTimeout(readAnswer));
$("answer").addEventListener("input", (e) => { clearTimeout(typing); if (e.inputType !== "insertFromPaste") typing = setTimeout(readAnswer, 700); });
const SVG = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="${d}"/></svg>`, ON = SVG("M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"), OFF = SVG("m17 9 5 6m0-6-5 6");
$("sound").innerHTML = ON;
$("sound").onclick = () => { const m = !isMuted(); wake(); mute(m); $("sound").innerHTML = m ? OFF : ON; $("sound").setAttribute("aria-label", m ? "Turn the sound on" : "Turn the sound off"); };
$("printit").onclick = $("print").onclick = () => { if (!cur || $("print").disabled) return; $("paper").innerHTML = sheets(cur.recipe, cur.report, cur.art); print(); };

// A link holds the whole recipe after the #, which browsers never send to a server.
const squeeze = async (stream, bytes) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
async function pack(data) { const z = await squeeze(new CompressionStream("deflate-raw"), new TextEncoder().encode(JSON.stringify(data))); let s = ""; for (const b of z) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
async function unpack(s) {
  const bytes = Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)), reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader(), decoder = new TextDecoder(); let out = "";
  for (let part; !(part = await reader.read()).done;) { out += decoder.decode(part.value, { stream: true }); if (out.length > 60000) { reader.cancel(); throw new Error("too long"); } }
  return out + decoder.decode();
}
// The link is made as soon as a top opens, because Safari only allows copying right at the click.
function makeLink() { const r = cur.recipe; if (online) pack(r).then((z) => { if (r === cur.recipe) link = `${location.origin}${location.pathname}#top=${z}`; }, () => {}); }
$("share").onclick = () => { if (cur) send({ title: `${cur.recipe.name}, a paper spinning top`, url: link, text: JSON.stringify(cur.recipe, null, 2), say: toast, copied: link ? "Link copied. Can they find the spot?" : "Copied. Your friend can paste it into step 2." }); };
const brokenLink = () => trouble("This link is broken", ["Part of the link is missing. Ask for it again, or start a new top."], { fixable: false });
async function fromLink() {
  if (!location.hash.startsWith("#top=")) return false; const m = location.hash.match(/^#top=([\w-]+)$/) ?? [];
  try { if (!m[1] || m[1].length > 20000) throw new Error("too long"); first = false; return await open(JSON.parse(await unpack(m[1])), { shared: true }); } catch { brokenLink(); return false; }
}
addEventListener("hashchange", fromLink);

// Draw your own comes first, then what you made, then the examples.
function chip(key, raw) {
  const r = parseRecipe(raw), j = judge(r), s = j.shape, b = document.createElement("button"), m = Math.max(s.wide, s.high), id = `x${key}`; b.dataset.key = key; b.setAttribute("aria-label", r.name); b.title = r.name;
  b.innerHTML = `<svg viewBox="${(s.wide - m) / 2 - 2} ${(s.high - m) / 2 - 2} ${m + 4} ${m + 4}">${faceSvg(r, s, decorate(r, s, j.at ?? [s.wide / 2, s.high / 2]), id)}<path d="${cutPath(s)}" fill="none" stroke="#3b1029" stroke-width="2.5" stroke-linejoin="round"/></svg>`;
  b.onclick = () => { wake(); first = false; history.replaceState(null, "", location.pathname + location.search); $("answer").value = ""; open(raw, { key }); if (innerWidth <= 820) scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" }); }; return b;
}
const examples = Object.entries(EXAMPLES).map(([key, raw]) => chip(key, raw)), pen = Object.assign(document.createElement("button"), { id: "pen", innerHTML: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1.2-4.8L16.4 4 20 7.6 8.8 18.8z"/></svg><span>Draw yours</span>' });
function chips() {
  const own = mine.list().flatMap((r, i) => { try { return [chip(`mine${i}`, r)]; } catch { return []; } }); $("forget").hidden = !own.length && !mine.wish;
  $("shelf").replaceChildren(pen, ...own, ...examples); for (const b of $("shelf").children) b.setAttribute("aria-current", String(!!cur && b.dataset.key === cur.key));
}
function keepIt() { mine.keep(cur.recipe); cur.key = "mine0"; chips(); $("shelf").scrollLeft = 0; }
$("forget").onclick = () => { mine.clear(); $("wish").value = ""; travel.home(); if (cur?.key?.startsWith("mine")) cur.key = null; chips(); $("answer").value = ""; failed = null; trouble("", []); if (!(cur?.key in EXAMPLES)) document.querySelector("#shelf [data-key]").click(); /* yours leaves the screen too */ travel.clean(); toast("Forgotten. Nothing of yours is kept here now."); };

// ---- Drawing one with a finger. ----
const INKS = { orange: "#f58a42", green: "#4fb286", blue: "#5aa9e6", yellow: "#ffd23f", purple: "#a77bd8", red: "#e8574a" }, pad = $("pad"); let ink = INKS.orange, trace = null;
for (const [name, c] of Object.entries(INKS)) { const l = document.createElement("label"), i = Object.assign(document.createElement("input"), { type: "radio", name: "ink", checked: c === ink }); i.setAttribute("aria-label", name); i.onchange = () => { ink = c; sketch(); }; l.style.setProperty("--ink-now", c); l.append(i, document.createElement("i")); $("inks").append(l); }
function sketch() {
  const d = devicePixelRatio || 1, w = pad.clientWidth, h = pad.clientHeight, x = pad.getContext("2d"); if (pad.width !== Math.round(w * d) || pad.height !== Math.round(h * d)) { pad.width = Math.round(w * d); pad.height = Math.round(h * d); } x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); if (!trace?.length) return;
  x.beginPath(); for (const p of trace) x.lineTo(...p); x.fillStyle = `${ink}66`; x.fill(); x.lineWidth = 9; x.lineCap = x.lineJoin = "round"; x.strokeStyle = ink; x.stroke();
}
function drawing(on) { $("draw").hidden = !on; trace = null; for (const e of [document.querySelector("main"), $("panel")]) e.inert = on; $("drawhint").textContent = "A cloud, a fish, your nose. Lift your finger and it spins."; if (on) { sketch(); $("nodraw").focus({ preventScroll: true }); } else pen.focus({ preventScroll: true }); }
pen.onclick = () => { wake(); drawing(true); }; $("nodraw").onclick = () => drawing(false); $("draw").addEventListener("keydown", (e) => { if (e.key === "Escape") drawing(false); }); addEventListener("resize", () => { if (!$("draw").hidden) sketch(); });
const dot = (e) => { const b = pad.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
pad.addEventListener("pointerdown", (e) => { if (e.button || !e.isPrimary) return; pad.setPointerCapture(e.pointerId); trace = [dot(e)]; trace.id = e.pointerId; sketch(); });
pad.addEventListener("pointermove", (e) => { if (trace?.id !== e.pointerId) return; for (const m of e.getCoalescedEvents?.() ?? [e]) { const p = dot(m), q = trace.at(-1); if (trace.length < 3000 && Math.hypot(p[0] - q[0], p[1] - q[1]) > 2) trace.push(p); } sketch(); });
pad.addEventListener("pointercancel", () => { trace = null; sketch(); });
pad.addEventListener("pointerup", async (e) => {
  if (trace?.id !== e.pointerId) return; const xs = trace.map((p) => p[0]), ys = trace.map((p) => p[1]), big = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)), r = big > 50 ? fromDrawing(trace, { color: ink }) : null; trace.id = null;
  if (!r) { trace = null; sketch(); $("drawhint").textContent = "A bit bigger, please. Keep your finger down all the way around."; return; }
  if (!spins(r)) { trace = null; sketch(); $("drawhint").textContent = "Too thin to spin. Try it fatter, with room for a pencil in the middle."; return; }
  made(r);
});
// Good, or good once one coin is taped on.
const spins = (r) => { try { const j = judge(parseRecipe(r)); return j.works || (j.top && j.problems.length === 1 && j.problems[0].includes('add "coin"')); } catch { return false; } };
$("anyshape").onclick = () => { for (let k = 0; k < 20; k++) { const n = 2 + Math.floor(Math.random() * 5), a = 0.15 + Math.random() * 0.25, b = Math.random() * 0.15, t = Math.random() * 6, r = fromDrawing(Array.from({ length: 90 }, (_, i) => { const w = (i / 90) * 2 * Math.PI, d = 1 + a * Math.sin(n * w + t) + b * Math.sin(3 * w); return [100 * d * Math.cos(w), 100 * d * Math.sin(w)]; }), { color: ink }); if (r && spins(r)) { made({ ...r, name: "A surprise", line: "Nobody ordered this shape." }); return; } } };
async function made(r) {
  first = false; drawing(false); history.replaceState(null, "", location.pathname + location.search); $("answer").value = ""; await open(r); if (cur && failed === null) { keepIt(); if (playable() && !calm) hold = 1.5; scrollTo({ top: 0 }); }
}
chips();
const given = $("top-recipe"); // set when an AI agent saved this page with a top inside
if (!(await fromLink())) { const [key, r] = Object.entries(EXAMPLES)[0]; if (given) first = false; if (!(given && (await open(given.textContent, { shared: true })))) await open(r, { key }); if (location.hash.startsWith("#top=")) brokenLink(); }
requestAnimationFrame(tick);
window.twirlpoint = { get state() { return { mode, up, hole, down, spin, guess, sim, report: cur?.report }; }, where: (q) => { const [cx, cy, k] = view.box; return [cx + (q[0] - hole[0]) * k, cy + (q[1] - hole[1]) * k]; } };
