// Every sound is made here from plain waves and noise. There are no audio files.
let ctx = null, out = null, whirr = null, muted = false;
export const isMuted = () => muted;
export function mute(v) { muted = v; if (out) out.gain.value = v ? 0 : 0.8; }
export function wake() {
  if (!ctx) {
    ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = muted ? 0 : 0.8; out.connect(ctx.destination);
    const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0, l = 0; i < d.length; i++) d[i] = l = l * 0.6 + (Math.random() * 2 - 1) * 0.4;
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), o = ctx.createOscillator(), og = ctx.createGain(), pulse = ctx.createGain(); n.buffer = b; n.loop = true; f.type = "bandpass"; f.Q.value = 1.4; g.gain.value = 0; pulse.gain.value = 0.7; og.gain.value = 0.3; o.frequency.value = 1;
    o.connect(og).connect(pulse.gain); n.connect(f).connect(pulse).connect(g).connect(out); n.start(); o.start(); whirr = { f, g, o, b };
  }
  if (ctx.state === "suspended") ctx.resume();
}
// The hum of a top: it beats once a turn, and gets lower and softer as it slows down.
export function hum(speed) { if (!ctx) return; const t = ctx.currentTime, w = Math.abs(speed); whirr.f.frequency.setTargetAtTime(140 + w * 7, t, 0.05); whirr.o.frequency.setTargetAtTime(Math.max(0.5, w / 6.283), t, 0.05); whirr.g.gain.setTargetAtTime(Math.min(0.5, w / 190), t, 0.06); }
export function clack(loud) { if (!ctx) return; const t = ctx.currentTime, n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = whirr.b; f.type = "bandpass"; f.frequency.value = 900 + Math.random() * 900; f.Q.value = 3; g.gain.setValueAtTime(Math.min(0.9, loud), t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.07); n.connect(f).connect(g).connect(out); n.start(t, Math.random()); n.stop(t + 0.08); }
function tone(f, loud, long, wait = 0, to = f) { const t = ctx.currentTime + wait, o = ctx.createOscillator(), g = ctx.createGain(); o.type = "triangle"; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + long * 0.8); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + long); o.connect(g).connect(out); o.start(t); o.stop(t + long); }
export function poke() { if (ctx) tone(240, 0.35, 0.12, 0, 120); }
export function score(points) { if (!ctx) return; if (points >= 90) [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 0.7, 0.1 + i * 0.08)); else if (points >= 55) [440, 554].forEach((f, i) => tone(f, 0.25, 0.4, 0.1 + i * 0.1)); else tone(300, 0.3, 0.6, 0.1, 110); }
