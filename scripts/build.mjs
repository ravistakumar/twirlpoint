// Joins the source modules into one HTML file that works offline, and refreshes the agent skill.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GUIDE, EXAMPLE } from "../src/core/prompt.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const ORDER = ["cat", "pizza", "dino", "egg", "banana", "guitar", "sock", "italy"];
const virtual = { "src/web/examples.js": `export const EXAMPLES = {${ORDER.filter((k) => fs.existsSync(path.join(root, `examples/${k}.json`))).map((k) => `${JSON.stringify(k)}: ${JSON.stringify(JSON.parse(read(`examples/${k}.json`)))}`).join(",\n")}};` };

// Every module becomes a function that returns its exports, so names never clash.
function bundle(entry) {
  const ids = new Map(), out = [];
  const visit = (file) => {
    if (ids.has(file)) return ids.get(file);
    const id = `m${ids.size}`; ids.set(file, id);
    const names = [];
    let code = (virtual[file] ?? read(file)).replace(/^import\s*\{([^}]*)\}\s*from\s*"([^"]+)";?[ \t]*$/gm, (_, list, from) =>
      `const {${list.replace(/\s+as\s+/g, ": ")}} = ${visit(path.posix.join(path.posix.dirname(file), from))};`);
    if (/^import /m.test(code)) throw new Error(`unsupported import in ${file}`);
    code = code.replace(/^export\s+(const|let|class|async function|function\*?)\s+([\w$]+)/gm, (_, kind, name) => { names.push(name); return `${kind} ${name}`; });
    if (/^export\s+let /m.test(virtual[file] ?? read(file))) throw new Error(`"export let" would be frozen at its first value in ${file}`);
    if (/^export /m.test(code) || /^(const|let) [\w$]+ = [^;{(\n]*, [\w$]+ = /m.test(code.split("\n").filter((l) => names.some((n) => l.startsWith(`const ${n} =`))).join("\n"))) throw new Error(`unsupported export in ${file}`);
    out.push(`// ${file}\nconst ${id} = await (async () => {\n${code}\nreturn { ${names.join(", ")} };\n})();`);
    return id;
  };
  visit(entry);
  return out.join("\n");
}

const script = bundle("src/web/app.js").replace(/<\/script/gi, "<\\/script");
const html = read("src/web/index.html").replace("/*STYLE*/", () => read("src/web/style.css")).replace("/*SCRIPT*/", () => script);
const skill = `---
name: twirlpoint
description: Turn any flat shape (a cat, a guitar, a country, a letter) into a printable paper spinning top with the pencil hole at its exact balance point. Use when someone asks for a spinning top, a paper toy that spins, a craft or science activity about balance and centre of gravity, or where the balance point of a shape is.
license: MIT
---

# twirlpoint

You draw the outline of a shape in a JSON recipe. The twirlpoint program finds the balance point, checks that the shape will spin on a pencil or stick, and makes a page to play with and print. Don't work out the balance point yourself.

## Steps

1. Write the recipe to a file such as \`top.json\`, following the guide below.
2. Run \`node <twirlpoint folder>/bin/twirlpoint.mjs make top.json --picture\`. The twirlpoint folder is two levels above this file.
3. If it lists problems, fix the recipe and run it again.
4. With \`--picture\` it also saves a PNG of the card with the balance point marked. Look at it if you can. Fix anything that looks wrong or that people wouldn't recognise.
5. Give the user the HTML page. Tell them to print it at 100%, glue it onto cereal-box card, cut it out, and push the pencil through the cross.

## Recipe guide

${GUIDE}

## Example

\`\`\`json
${EXAMPLE}
\`\`\`
`;
const front = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>twirlpoint: almost any shape can be a spinning top</title>
<meta property="og:title" content="Where would you put the pencil?">
<meta property="og:description" content="Almost any shape can be a spinning top, if the pencil goes in the right spot. Guess it, spin it, print it. Free, works with any chatbot.">
<meta property="og:type" content="website">
<meta property="og:image" content="https://ravistakumar.github.io/twirlpoint/docs/page.png">
<meta name="twitter:card" content="summary_large_image">
<script>location.replace("twirlpoint.html" + location.hash)</script>
<a href="twirlpoint.html">Open twirlpoint</a>
</html>
`;
const files = { "twirlpoint.html": html, "index.html": front, "skills/twirlpoint/SKILL.md": skill };
let stale = 0;
for (const [f, body] of Object.entries(files)) {
  const old = fs.existsSync(path.join(root, f)) ? read(f) : null;
  if (process.argv.includes("--check")) { if (old !== body) { console.error(`${f} is out of date. Run: npm run build`); stale = 1; } }
  else { fs.writeFileSync(path.join(root, f), body); console.log(`${f}  ${(body.length / 1024).toFixed(0)} KB`); }
}
process.exitCode = stale;
