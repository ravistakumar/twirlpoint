// A small MCP server over standard input and output: one JSON message per line.
// It speaks the stateless 2026-07-28 revision and the older ones that start with "initialize".
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { RecipeError } from "./core/recipe.js";
import { GUIDE, EXAMPLE } from "./core/prompt.js";
import { saveTop, words, version } from "./node.js";

const MODERN = ["2026-07-28"], LEGACY = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const KEY = "io.modelcontextprotocol/";
const serverInfo = { name: "twirlpoint", version };
const instructions = "Turns any flat shape into a printable spinning top: finds the exact balance point, draws the hole for a pencil there, and checks that it will spin. Call top_guide once to learn the recipe format, write a recipe, then call make_top. It returns a preview picture with the balance point marked: look at it, and improve the shape if something looks wrong.";
const DAY = 86400000;

export const TOOLS = [
  {
    name: "top_guide", title: "How to design a spinning top",
    description: "Returns the recipe format for make_top, with an example. Read it before writing the first recipe.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "make_top", title: "Make a spinning top from any shape",
    description: "Finds the balance point of a flat shape, checks that it will spin on a pencil or stick, and saves an HTML page to play with and print. Returns the file path and a preview picture of the shape with its balance point, or what has to change. Never replaces an existing file.",
    inputSchema: {
      type: "object",
      properties: {
        recipe: { type: "object", description: "The recipe: { name, line, outline: [[x, y], ...], size, color, art: [...] }. See top_guide.", properties: { name: { type: "string" }, line: { type: "string" }, outline: { type: ["array", "string"] }, mirror: { type: "boolean" }, size: { type: "number" }, color: { type: "string" }, art: { type: "array", items: { type: "object" } }, holes: { type: "array", items: { type: "object" } }, stick: { type: "string" }, coin: { type: "string" } } },
        folder: { type: "string", description: "Absolute path of the folder to save in. Default: a folder called twirlpoint in the user's home folder." },
      },
      required: ["recipe"], additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
];

const say = (text, isError = false) => ({ content: [{ type: "text", text }], isError });
const withPicture = (answer, png) => { answer.content.push({ type: "image", data: png.toString("base64"), mimeType: "image/png" }); return answer; };
const list = (l) => l.map((x) => `- ${x}`).join("\n");
function call(name, args) {
  if (name === "top_guide") return say(`${GUIDE}\n\nEXAMPLE\n${EXAMPLE}`);
  const folder = args?.folder ?? path.join(os.homedir(), "twirlpoint");
  if (/^[\\/]{2}/.test(folder)) return say('"folder" should be on this computer, not a network address.', true); // on Windows, opening one signs in to that server
  if (typeof folder !== "string" || !path.isAbsolute(folder)) return say('"folder" should be an absolute path.', true);
  try {
    const r = saveTop(args?.recipe, folder, { look: true });
    if (!r.works) return withPicture(say(`It won't spin yet. Change the recipe and call make_top again:\n${list(r.problems)}\nThis is the shape now${r.balance ? ", with its balance point in red" : ""}:`, true), r.png);
    return withPicture(say(`${r.name} is ready. ${words(r)}\nPage to play with and print: ${r.html}\nThis is the card. The green cross is the balance point, where the stick goes${r.coin ? ", and the circle is where the coin is taped on the back" : ""}:`), r.png);
  } catch (e) {
    if (e instanceof RecipeError) return say(`The recipe has mistakes. Fix them and call make_top again:\n${list(e.problems)}`, true);
    if (e.code) return say(`The page couldn't be saved in ${folder}: ${e.message}`, true);
    throw e;
  }
}

// Returns the reply to one message, or null when none is due.
export function handle(m) {
  const id = m?.id, fail = (code, message, data) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message, ...(data && { data }) } });
  if (!m || typeof m !== "object" || Array.isArray(m) || m.jsonrpc !== "2.0") return fail(-32600, "Invalid request");
  if (typeof m.method !== "string" || id === undefined) return null; // a notification, or a reply we never asked for
  const asked = m.params?._meta?.[`${KEY}protocolVersion`], modern = asked !== undefined || m.method === "server/discover";
  if (modern && !MODERN.includes(asked)) {
    return asked === undefined ? fail(-32602, `Missing _meta["${KEY}protocolVersion"]`) : fail(-32022, "Unsupported protocol version", { supported: [...MODERN, ...LEGACY], requested: asked });
  }
  if (modern && typeof m.params._meta[`${KEY}clientCapabilities`] !== "object") return fail(-32602, `Missing _meta["${KEY}clientCapabilities"]`);
  const reply = (result, cache) => ({ jsonrpc: "2.0", id, result: modern ? { resultType: "complete", ...result, ...(cache && { ttlMs: DAY, cacheScope: "public" }), _meta: { [`${KEY}serverInfo`]: serverInfo } } : result });
  switch (m.method) {
    case "server/discover": return reply({ supportedVersions: [...MODERN, ...LEGACY], capabilities: { tools: {} }, instructions }, true);
    case "initialize": return reply({ protocolVersion: LEGACY.includes(m.params?.protocolVersion) ? m.params.protocolVersion : LEGACY[0], capabilities: { tools: {} }, serverInfo, instructions });
    case "ping": return reply({});
    case "tools/list": return reply({ tools: TOOLS }, true);
    case "tools/call":
      if (!TOOLS.some((t) => t.name === m.params?.name)) return fail(-32602, `Unknown tool: ${m.params?.name}`);
      try { return reply(call(m.params.name, m.params.arguments)); } catch (e) { console.error(e); return fail(-32603, "twirlpoint failed on this recipe. Try a simpler one."); }
    default: return fail(-32601, `Unknown method: ${m.method}`);
  }
}

export function serve() {
  readline.createInterface({ input: process.stdin }).on("line", (line) => {
    if (!line.trim()) return;
    let message;
    try { message = JSON.parse(line); } catch { process.stdout.write('{"jsonrpc":"2.0","id":null,"error":{"code":-32700,"message":"Parse error"}}\n'); return; }
    const reply = handle(message);
    if (reply) process.stdout.write(`${JSON.stringify(reply)}\n`);
  });
}
