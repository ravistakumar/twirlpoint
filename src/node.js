// Shared by the command line and the MCP server: check a top and save it as a page and a preview picture.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { parseRecipe } from "./core/recipe.js";
import { decorate } from "./core/shape.js";
import { picture } from "./core/paint.js";
import { judge, brief } from "./core/report.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const version = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).version;
export const fileName = (name) => name.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "top";

export function topPage(recipe) {
  const page = fs.readFileSync(path.join(root, "twirlpoint.html"), "utf8");
  const data = `<script type="application/json" id="top-recipe">${JSON.stringify(recipe).replace(/</g, "\\u003c")}</script>\n`;
  const at = page.lastIndexOf('<script type="module">');
  return page.slice(0, at) + data + page.slice(at);
}

// The card with its balance point, as a PNG file. This is how an AI can look at its own drawing.
export function snapshot(recipe, report = judge(recipe)) {
  const { data, width, height } = picture(report, decorate(recipe, report.shape, report.at ?? [report.shape.wide / 2, report.shape.high / 2]), recipe.color), rows = Buffer.alloc((width * 3 + 1) * height);
  for (let j = 0; j < height; j++) for (let i = 0; i < width * 3; i++) rows[j * (width * 3 + 1) + 1 + i] = Math.round(data[j * width * 3 + i]);
  const chunk = (type, body) => { const b = Buffer.concat([Buffer.from(type), body]), out = Buffer.alloc(b.length + 8); out.writeUInt32BE(body.length); b.copy(out, 4); let crc = 0xffffffff; for (const v of b) { crc ^= v; for (let k = 0; k < 8; k++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1; } out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, b.length + 4); return out; };
  const head = Buffer.alloc(13); head.writeUInt32BE(width); head.writeUInt32BE(height, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(rows)), chunk("IEND", Buffer.alloc(0))]);
}

// One sentence of result, for the command line and for agents.
export const words = (r) => `The balance point is at (${r.balance.join(", ")}). It should stay up from about ${r.slowest_rpm} turns a minute, and we guess that fingers reach ${r.finger_rpm_estimate.join(" to ")}. The card goes ${r.card_height_mm} mm above the tip.${r.coin ? ` A coin (${r.coin.name}) taped on the back at (${r.coin.at.join(", ")}) puts it in balance.` : ""}`;

// Writes <name>.html, and <name>.png if a picture is wanted, once the top will spin. Existing files are
// never replaced: the next top with the same name gets a number.
export function saveTop(input, folder, { withPicture = false, look = false } = {}) {
  const recipe = parseRecipe(input), report = judge(recipe), out = brief(report), png = withPicture || look ? snapshot(recipe, report) : null;
  if (look) Object.defineProperty(out, "png", { value: png, enumerable: false });
  if (!report.works) return out;
  fs.mkdirSync(folder, { recursive: true });
  let base = path.join(folder, fileName(recipe.name));
  for (let i = 2, first = base; fs.existsSync(`${base}.html`) || fs.existsSync(`${base}.png`); i++) base = `${first}-${i}`;
  fs.writeFileSync(`${base}.html`, topPage(recipe), { flag: "wx" });
  if (withPicture) fs.writeFileSync(`${base}.png`, png, { flag: "wx" });
  return Object.defineProperty({ ...out, html: `${base}.html`, ...(withPicture && { picture: `${base}.png` }) }, "png", { value: png, enumerable: false });
}
