// All sound is synthesised live: wind, footsteps and a slow generative score.
let C, out, wind, wf, pad, vol = .7, chord = [130.8, 196, 246.9, 329.6], next = 0, noiseB;
export function start() {
  if (C) { C.resume(); return; } try { C = new (self.AudioContext || self.webkitAudioContext)(); } catch { return; }
  out = C.createGain(); out.gain.value = vol; const comp = C.createDynamicsCompressor(); out.connect(comp).connect(C.destination);
  noiseB = C.createBuffer(1, C.sampleRate * 3, C.sampleRate); const d = noiseB.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = b * .96 + (Math.random() * 2 - 1) * .2; d[i] = b; }
  const s = C.createBufferSource(); s.buffer = noiseB; s.loop = true; wf = C.createBiquadFilter(); wf.type = 'bandpass'; wf.Q.value = .7; wind = C.createGain(); wind.gain.value = 0; s.connect(wf).connect(wind).connect(out); s.start();
  pad = C.createGain(); pad.gain.value = .5; const dl = C.createDelay(2), fb = C.createGain(), lp = C.createBiquadFilter(); dl.delayTime.value = .47; fb.gain.value = .55; lp.frequency.value = 1800; pad.connect(out); pad.connect(dl); dl.connect(lp).connect(fb).connect(dl); fb.connect(out);
}
export const setVol = v => { vol = v; if (out) out.gain.value = v; }, setChord = c => { chord = c; }, mute = m => C && (m ? C.suspend() : C.resume());
function tone(f, t, len, g, type = 'sine', to = out, f2) { const o = C.createOscillator(), a = C.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + len); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + Math.min(.02, len / 4)); a.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(a).connect(to); o.start(t); o.stop(t + len + .05); }
function hit(t, f, len, g, q = 1) { const s = C.createBufferSource(), b = C.createBiquadFilter(), a = C.createGain(); s.buffer = noiseB; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(b).connect(a).connect(out); s.start(t, Math.random() * 2, len + .05); }
export function tick(speed, height, slow) {
  if (!C) return; const t = C.currentTime, w = Math.min(1, speed / 38); wind.gain.setTargetAtTime(.1 + Math.min(.16, height / 1500) + w * w * 1.6, t, .15); wf.frequency.setTargetAtTime((260 + w * 900) * (slow ? .5 : 1), t, .15);
  if (t > next) { next = t + 1.1 + Math.random() * 2.2; const f = chord[Math.random() * chord.length | 0] * [1, 1, 2, 2, 4][Math.random() * 5 | 0]; tone(f, t + .05, 3.5, .06, 'triangle', pad); if (Math.random() < .35) for (const c of chord) tone(c / 2 * (1 + (Math.random() - .5) * .004), t + .05, 7, .035, 'sine', pad); }
}
export function step(k, x = 0) { if (!C) return; const t = C.currentTime; if (k === 'piano') { const s = [0, 2, 4, 5, 7, 9, 11]; const i = Math.max(0, Math.min(13, Math.round((x + 3.9) / .6))); return tone(261.6 * 2 ** ((s[i % 7] + 12 * (i / 7 | 0)) / 12), t, 1.4, .3, 'triangle', pad); } const f = { soft: 300, ice: 2600, jelly: 180, drum: 150 }[k] || 950; hit(t, f * (.9 + Math.random() * .2), .09, k === 'soft' ? .9 : .55, 1.5); }
export const fx = {
  jump() { C && hit(C.currentTime, 700, .14, .5); }, land(v) { if (!C) return; const t = C.currentTime, g = Math.min(1, v / 18); hit(t, 220, .16 + g * .2, .7 + g * 1.4); tone(90, t, .2, g * .5, 'sine', out, 42); },
  bounce() { if (!C) return; const t = C.currentTime; tone(150, t, .45, .4, 'sine', out, 620); }, grab() { C && hit(C.currentTime, 1500, .08, .6); }, glide() { C && hit(C.currentTime, 420, .35, .8, .6); },
  zone() { C && chord.forEach((f, i) => tone(f * 2, C.currentTime + i * .16, 3.2, .13, 'triangle', pad)); }, wipe() { C && tone(1300, C.currentTime, .35, .07, 'sine', out, 1900); }, crack() { C && hit(C.currentTime, 1900, .3, .8, 3); }, win() { if (C) [1, 1.25, 1.5, 2, 2.5, 3, 4].forEach((m, i) => tone(chord[0] * m * 2, C.currentTime + i * .22, 4, .16, 'triangle', pad)); },
};
