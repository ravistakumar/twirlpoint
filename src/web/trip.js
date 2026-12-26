// The trip to a chatbot and back: one tap out, one tap home, and nothing lost on the way.
// Everything is kept in this browser only. Private windows and blocked storage just forget.
const $ = (id) => document.getElementById(id);
const flat = (t) => String(t).replace(/\s+/g, " ").trim();
export function shelfOf(app) {
  const name = `${app}:mine`, get = (k, or) => { try { return JSON.parse(localStorage.getItem(k)) ?? or; } catch { return or; } }, set = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* the visitor's browser keeps nothing */ } };
  const list = () => { const l = get(name, []); return Array.isArray(l) ? l.filter((r) => r && typeof r === "object") : []; };
  return {
    list, keep(r) { const s = JSON.stringify(r); set(name, [r, ...list().filter((o) => JSON.stringify(o) !== s)].slice(0, 12)); },
    clear() { for (const k of ["mine", "wish", "away", "sent"]) set(`${app}:${k}`, null); },
    get wish() { const w = get(`${app}:wish`, ""); return typeof w === "string" ? w.slice(0, 600) : ""; }, set wish(v) { set(`${app}:wish`, v || null); },
    // The start of the last request, so that it is never mistaken for the answer, even after a refresh.
    get sent() { const t = get(`${app}:sent`, ""); return typeof t === "string" ? t : ""; }, set sent(t) { set(`${app}:sent`, flat(t).slice(0, 60) || null); },
    // A trip is forgotten after an hour, so an old one never greets a new visit.
    get away() { return Date.now() - Number(get(`${app}:away`, 0)) < 36e5; }, set away(on) { set(`${app}:away`, on ? Date.now() : null); },
  };
}

// Copies during the tap itself. A new tab opens at once after it, and by then it would be too late.
export function copyNow(text) {
  const t = document.createElement("textarea"), was = document.activeElement; t.value = text; t.readOnly = true; t.style.cssText = "position:fixed;top:0;opacity:0;font-size:16px"; document.body.append(t); t.select(); t.setSelectionRange(0, text.length);
  let ok = false; try { ok = document.execCommand("copy"); } catch { /* tried below */ } t.remove(); was?.focus?.({ preventScroll: true });
  if (ok) return Promise.resolve(true); return navigator.clipboard ? navigator.clipboard.writeText(text).then(() => true, () => false) : Promise.resolve(false);
}

export function trip({ shelf, request, answer, say }) {
  let sent = ""; const own = (t) => { const s = sent || shelf.sent; return !!s && flat(t).startsWith(s) && (say("That's your request, not the answer. Send it to your AI, then copy what it says."), true); }, canPaste = !!navigator.clipboard?.readText, bar = $("back");
  const wait = (on) => { shelf.away = on; document.body.classList.toggle("away", on); bar.hidden = !on; $("paste").hidden = !canPaste; };
  const leave = async (text) => { shelf.sent = text; sent = flat(text).slice(0, 60); const ok = await copyNow(text); if (ok) wait(true); say(ok ? "Copied. Paste it into the chat and send it." : "Your browser didn't allow copying."); };
  document.querySelectorAll("[data-chat]").forEach((a) => a.addEventListener("click", () => leave(request())));
  $("copy").onclick = () => leave(request());
  $("wish").value = shelf.wish; $("wish").addEventListener("input", () => { shelf.wish = $("wish").value; });
  const byHand = (why) => { say(why); $("answer").scrollIntoView({ block: "center" }); $("answer").focus({ preventScroll: true }); };
  for (const b of document.querySelectorAll("[data-paste]")) b.onclick = async () => {
    if (!canPaste) { byHand("Hold your finger in the box, then choose Paste."); return; }
    let text; try { text = await navigator.clipboard.readText(); } catch { byHand("Paste it into this box."); return; }
    if (!text.trim()) { say("Nothing is copied yet. Copy your AI's answer first."); return; }
    if (own(text)) return;
    answer(text);
  };
  $("later").onclick = () => wait(false);
  if (shelf.away) wait(true);
  return { home: () => wait(false), leave, own };
}

// The phone's own share menu where there is one, and a copied link everywhere else.
export async function send({ title, url, text, copied, say }) {
  if (url && navigator.share && matchMedia("(pointer: coarse)").matches) { try { await navigator.share({ title, url }); return; } catch (e) { if (e.name === "AbortError") return; } }
  say((await copyNow(url || text)) ? copied : "Your browser didn't allow copying.");
}
