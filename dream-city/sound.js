/* Dream City soundscape + car radio. Everything is synthesized live with Web Audio (no audio files, all original).
   Outside: traffic rumble, the nearest cars passing with engine + tire noise (panned, doppler), real-sounding horns,
   distant sirens, crowd chatter that grows with people around you, wind, birds by day, crickets at night.
   Inside a shop/home or a car the street is muffled.
   Car radio: four local stations playing generated music that never repeats; a short station jingle between songs. */

const STATIONS = [
  { id: 'block', name: 'DREAM 99.1', tag: 'THE BLOCK', style: 'hiphop', col: '#ffd60a', dj: ['Dream 99 point 1. The Block.', 'You are locked in to The Block, Dream City.', 'Dream 99 one. Keep it right here.'] },
  { id: 'bay', name: 'BAY 102.7', tag: 'SLOW JAMS', style: 'rnb', col: '#ff78c8', dj: ['Bay 102 point 7. Slow jams all night.', 'Smooth sounds on Bay 102 7.', 'This is Bay 102 7, ride easy.'] },
  { id: 'neon', name: 'NEON 104.5', tag: 'NIGHT DRIVE', style: 'synth', col: '#22e6ff', dj: ['Neon 104 point 5. Night drive.', 'Neon 104 5, under the city lights.', 'Keep cruising with Neon 104 5.'] },
  { id: 'mw', name: 'MIDWEST 95.3', tag: 'TRAP RADIO', style: 'trap', col: '#ff4d4d', dj: ['Midwest 95 point 3. Trap radio.', 'Midwest 95 3 turning it up.', 'Midwest 95 3, all gas.'] },
];
export const RADIO_STATIONS = STATIONS;

export function createSoundscape() {
  let ac = null, out, amb, ambF, rev, revIn, music, musicF, W, BR, PK;
  const S = { ok: false, station: -1, enabled: true };
  const rnd = (a, b) => a + Math.random() * (b - a);

  function buffers() {
    const mk = (fill, secs = 2) => { const b = ac.createBuffer(1, ac.sampleRate * secs, ac.sampleRate), d = b.getChannelData(0); fill(d); return b; };
    W = mk((d) => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });
    BR = mk((d) => { let l = 0; for (let i = 0; i < d.length; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.5; } });
    PK = mk((d) => { let b0 = 0, b1 = 0, b2 = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b0 = .99765 * b0 + w * .099046; b1 = .963 * b1 + w * .2965164; b2 = .57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * .1848) * .2; } });
  }
  const src = (buf, loop = true) => { const s = ac.createBufferSource(); s.buffer = buf; s.loop = loop; if (loop) s.loopStart = Math.random(); return s; };
  const filt = (type, f, q = 0.7) => { const x = ac.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; };
  const gain = (v) => { const g = ac.createGain(); g.gain.value = v; return g; };
  const pan = (p) => { const n = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(); if (n.pan) n.pan.value = p; return n; };

  function init(ctx) {
    ac = ctx; buffers();
    out = gain(0); out.connect(ac.destination);
    amb = gain(1); ambF = filt('lowpass', 16000); amb.connect(ambF); ambF.connect(out);
    // a small synthetic "street reverb" for far-away sounds
    rev = ac.createConvolver(); const L = ac.sampleRate * 1.6, ir = ac.createBuffer(2, L, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 3); }
    rev.buffer = ir; revIn = gain(1); revIn.connect(rev); const rg = gain(.55); rev.connect(rg); rg.connect(ambF);
    music = gain(0); musicF = filt('lowpass', 7500); const mrev = gain(.18); music.connect(musicF); musicF.connect(out); music.connect(mrev); mrev.connect(rev);
    // ---- beds ----
    const bed = (buf, type, f, q, g) => { const s = src(buf), x = filt(type, f, q), gg = gain(g); s.connect(x); x.connect(gg); gg.connect(amb); s.start(); return gg; };
    S.rumble = bed(BR, 'lowpass', 110, .5, .12); S.hiss = bed(PK, 'highpass', 1600, .5, .035); S.wind = bed(BR, 'bandpass', 380, .4, .0);
    S.babble = [500, 1150, 2500].map((f) => bed(W, 'bandpass', f, 5, 0));
    S.rainBed = bed(PK, 'highpass', 850, .3, 0); S.rainLow = bed(BR, 'lowpass', 500, .4, 0);
    // ---- the 3 nearest moving cars ----
    S.cars = [0, 1, 2].map(() => { const tn = src(PK), tf = filt('bandpass', 700, .8), tg = gain(0), en = ac.createOscillator(), ef = filt('lowpass', 320, 1), eg = gain(0), p = pan(0);
      en.type = 'sawtooth'; en.frequency.value = 50; tn.connect(tf); tf.connect(tg); tg.connect(p); en.connect(ef); ef.connect(eg); eg.connect(p); p.connect(amb); tn.start(); en.start();
      return { tf, tg, en, eg, p, car: null, last: 0 }; });
    S.ok = true; S.t = 0; S.nextHorn = rnd(6, 14); S.nextSiren = rnd(40, 90); S.nextBird = 2; S.nextCricket = 1; S.babT = 0; S.gust = 0;
  }

  /* ---------- one-shot street sounds ---------- */
  function horn(dist = 20, p = 0, long = false) {
    if (!S.ok) return; const t = ac.currentTime, v = Math.max(.004, .11 * Math.pow(1 - Math.min(1, dist / 90), 2)), dur = long ? rnd(.6, 1) : rnd(.18, .32);
    const lp = filt('lowpass', 900 + 2600 * (1 - Math.min(1, dist / 90))), g = gain(0), pp = pan(p); lp.connect(g); g.connect(pp); pp.connect(dist > 40 ? revIn : amb);
    for (const f of [415, 497]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * rnd(.97, 1.03); const bp = filt('bandpass', 1100, 1.2); o.connect(bp); bp.connect(lp); o.start(t); o.stop(t + dur * 2 + .5); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .025); g.gain.setValueAtTime(v, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + .06);
    if (!long && Math.random() < .45) { g.gain.setValueAtTime(0, t + dur + .12); g.gain.linearRampToValueAtTime(v, t + dur + .15); g.gain.setValueAtTime(v, t + dur * 2 + .1); g.gain.linearRampToValueAtTime(0, t + dur * 2 + .16); }
  }
  function siren() {   // a police wail somewhere far off, drifting across
    const t = ac.currentTime, len = rnd(7, 11), o = ac.createOscillator(), lp = filt('lowpass', 1300), g = gain(0), pp = pan(rnd(-.8, .8));
    o.type = 'triangle'; o.connect(lp); lp.connect(g); g.connect(pp); pp.connect(revIn); pp.connect(amb);
    for (let k = 0; k < len / 3.4; k++) { const a = t + k * 3.4; o.frequency.setValueAtTime(640, a); o.frequency.linearRampToValueAtTime(1380, a + 1.5); o.frequency.linearRampToValueAtTime(640, a + 3.4); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.022, t + 2); g.gain.setValueAtTime(.022, t + len - 2.5); g.gain.linearRampToValueAtTime(0, t + len);
    if (pp.pan) pp.pan.linearRampToValueAtTime(rnd(-.8, .8), t + len); o.start(t); o.stop(t + len + .1);
  }
  // thunder: a crack for close strikes, then a long rolling rumble
  function thunder(close = .5) { if (!S.ok) return; const t = ac.currentTime;
    if (close > .7) { const c = src(W, false), hp = filt('highpass', 1200), g = gain(0); c.connect(hp); hp.connect(g); g.connect(amb); g.gain.setValueAtTime(.35 * close, t); g.gain.exponentialRampToValueAtTime(.001, t + .5); c.start(t); c.stop(t + .6); }
    const r = src(BR, false), lp = filt('lowpass', 160 + close * 260, .6), g = gain(0), len = 3.5 + Math.random() * 2.5; r.connect(lp); lp.connect(g); g.connect(amb); g.connect(revIn);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.55 * close + .15, t + .25); for (let k = 1; k < 5; k++) g.gain.linearRampToValueAtTime((.55 * close + .15) * (1 - k / 5) * rnd(.6, 1.2), t + k * len / 5); g.gain.linearRampToValueAtTime(0, t + len);
    lp.frequency.setTargetAtTime(110, t + .4, len / 3); r.start(t, Math.random()); r.stop(t + len + .1); }
  function bird() { const t = ac.currentTime, pp = pan(rnd(-.9, .9)), g = gain(0); g.connect(pp); pp.connect(amb); pp.connect(revIn); const o = ac.createOscillator(); o.type = 'sine'; o.connect(g);
    const n = 2 + Math.floor(Math.random() * 4), base = rnd(2600, 4200); for (let k = 0; k < n; k++) { const a = t + k * rnd(.09, .16); o.frequency.setValueAtTime(base * rnd(.8, 1), a); o.frequency.exponentialRampToValueAtTime(base * rnd(1.2, 1.6), a + .05); g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(.012, a + .01); g.gain.linearRampToValueAtTime(0, a + .07); }
    o.start(t); o.stop(t + n * .17 + .1); }
  function cricket() { const t = ac.currentTime, pp = pan(rnd(-1, 1)), g = gain(0), o = ac.createOscillator(); o.frequency.value = rnd(4300, 4900); o.connect(g); g.connect(pp); pp.connect(amb);
    for (let k = 0; k < 3; k++) { const a = t + k * .045; g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(.006, a + .008); g.gain.linearRampToValueAtTime(0, a + .03); } o.start(t); o.stop(t + .2); }

  /* ---------- radio: generated music ---------- */
  const R = { nextT: 0, step: 0, bar: 0, song: null, duck: 1 };
  const MINOR = [0, 2, 3, 5, 7, 8, 10];
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const deg = (root, d) => root + MINOR[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
  function newSong(style) {
    const P = { hiphop: [[0, 5, 3, 4], [0, 3, 5, 4], [0, 6, 5, 3]], rnb: [[0, 3, 6, 2], [5, 3, 0, 4], [0, 5, 2, 4]], synth: [[0, 5, 2, 6], [0, 6, 5, 4], [5, 6, 0, 0]], trap: [[0, 0, 5, 4], [0, 5, 6, 4], [0, 3, 0, 4]] }[style];
    const bpm = { hiphop: rnd(86, 94), rnb: rnd(66, 76), synth: rnd(100, 112), trap: rnd(136, 146) }[style];
    return { style, bpm, root: 45 + Math.floor(Math.random() * 8), prog: P[Math.floor(Math.random() * P.length)], bars: 24 + Math.floor(Math.random() * 3) * 8, seed: Math.random(), mel: Array.from({ length: 16 }, () => Math.floor(Math.random() * 5)) };
  }
  const nz = (t, dur, type, f, v, dest = music, q = .8) => { const s = src(W, false), x = filt(type, f, q), g = gain(0); s.connect(x); x.connect(g); g.connect(dest); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0005, t + dur); s.start(t, Math.random()); s.stop(t + dur + .05); };
  const tone = (t, f, dur, type, v, cut = 3000, att = .005, dest = music, glide = 0) => { const o = ac.createOscillator(), x = filt('lowpass', cut, .7), g = gain(0); o.type = type; o.frequency.setValueAtTime(f, t); if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + dur * .6); o.connect(x); x.connect(g); g.connect(dest); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + att); g.gain.setTargetAtTime(0, t + Math.max(att, dur * .7), dur * .25); o.start(t); o.stop(t + dur * 1.8 + .1); };
  const kick = (t, v = .9, low = 46) => { const o = ac.createOscillator(), g = gain(0); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(low, t + .11); o.connect(g); g.connect(music); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .42); o.start(t); o.stop(t + .45); };
  const snare = (t, v = .4) => { nz(t, .2, 'highpass', 1400, v); tone(t, 190, .09, 'triangle', v * .5, 2000); };
  const clap = (t, v = .35) => { for (let k = 0; k < 3; k++) nz(t + k * .011, .12, 'bandpass', 1300, v, music, 1.5); };
  const hat = (t, v = .1, open = false) => nz(t, open ? .22 : .045, 'highpass', 7600, v);
  const chord = (t, notes, dur, type, v, cut) => notes.forEach((m, i) => { tone(t, mtof(m), dur, type, v, cut, type === 'sawtooth' ? .25 : .01); if (type === 'sawtooth') tone(t, mtof(m) * 1.006, dur, type, v * .7, cut, .25); });
  const chordOf = (root, d, n = 4, oct = 12) => Array.from({ length: n }, (_, k) => deg(root + oct, d + k * 2));
  function play(t, st) {
    const s = R.song, i = st % 16, bar = R.bar, d = s.prog[bar % s.prog.length], r = s.root, sp = 60 / s.bpm / 4, sw = (i % 2 ? sp * .14 : 0), T = t + sw;
    switch (s.style) {
      case 'hiphop':
        if (i === 0 || i === 10 || (i === 7 && bar % 2)) kick(T, .85); if (i === 4 || i === 12) snare(T, .38); if (i % 2 === 0) hat(T, i % 4 ? .05 : .08);
        if (i === 0) chord(T, chordOf(r, d), sp * 14, 'triangle', .05, 1800); if (i === 6 && bar % 2) chord(T, chordOf(r, d, 3), sp * 2, 'triangle', .04, 2200);
        if (i === 0 || i === 10) tone(T, mtof(deg(r - 12, d)), sp * 5, 'sine', .32, 400); if (Math.random() < .25) nz(T, .02, 'highpass', 3000, .015);   // vinyl crackle
        if (i % 4 === 2 && bar % 4 > 1) tone(T, mtof(deg(r + 24, s.mel[(i + bar) % 16] * 2)), sp * 2, 'sine', .035, 2500);
        break;
      case 'rnb':
        if (i === 0 || i === 9) kick(T, .7, 50); if (i === 4 || i === 12) nz(T, .08, 'bandpass', 1800, .25, music, 2); hat(T, .025);
        if (i === 0) chord(T, chordOf(r, d, 4), sp * 16, 'sawtooth', .022, 1100); if (i === 0 || i === 6 || i === 11) tone(T, mtof(deg(r - 12, d)), sp * 4, 'sine', .3, 300);
        if (i % 2 === 0) tone(T, mtof(chordOf(r + 12, d, 4)[(i / 2 + bar) % 4]), sp * 3, 'triangle', .03, 2400);
        break;
      case 'synth':
        if (i % 4 === 0) kick(T, .8, 48); if (i === 4 || i === 12) { snare(T, .32); nz(T, .5, 'highpass', 900, .06, revIn); } if (i % 4 === 2) hat(T, .06, true);
        tone(T, mtof(deg(r - 12, d) + (i % 2 ? 12 : 0)), sp * .9, 'sawtooth', .07, 700);
        if (i === 0) chord(T, chordOf(r, d, 3), sp * 16, 'sawtooth', .018, 1400);
        tone(T, mtof(chordOf(r + 12, d, 3)[i % 3] + (i % 6 > 2 ? 12 : 0)), sp * .8, 'square', .018, 2000 + 800 * Math.sin(bar));
        break;
      case 'trap':
        if (i === 0 || (i === 7 && bar % 2) || i === 11) { kick(T, .7, 40); tone(T, mtof(deg(r - 12, d)), sp * 7, 'sine', .38, 220, .005, music, i === 11 ? mtof(deg(r - 12, d) - 5) : 0); }
        if (i === 8) clap(T, .35); hat(T, .045); if (bar % 2 && i >= 12) { hat(T + sp / 3, .035); hat(T + sp * 2 / 3, .035); }
        if (i % 4 === 0 && Math.random() < .7) tone(T, mtof(deg(r + 24, s.mel[(i + bar * 3) % 16])), sp * 3, 'sine', .04, 3500);
        if (i === 0 && bar % 4 === 0) chord(T, chordOf(r, d, 3), sp * 30, 'sawtooth', .012, 900);
        break;
    }
  }
  function jingle(t) { [0, 4, 7, 12].forEach((n, k) => tone(t + k * .11, mtof(72 + n), .3, 'sine', .07, 4000)); }
  function scheduleRadio(station, chatty) {
    const st = STATIONS[station]; if (!st) return;
    if (!R.song || R.song.style !== st.style) { R.song = newSong(st.style); R.step = 0; R.bar = 0; R.nextT = ac.currentTime + .08; }
    if (R.nextT < ac.currentTime - .05) R.nextT = ac.currentTime + .05;   // fell behind (tab hidden, slow frame): skip ahead, never pile notes up
    while (R.nextT < ac.currentTime + .6) {
      const sp = 60 / R.song.bpm / 4; play(R.nextT, R.step); R.nextT += sp; R.step++;
      if (R.step % 16 === 0) { R.bar++; if (R.bar >= R.song.bars) {   // song over: jingle, maybe the DJ, then a fresh tune
        jingle(R.nextT); const line = st.dj[Math.floor(Math.random() * st.dj.length)];
        if (chatty && 'speechSynthesis' in window) try { const u = new SpeechSynthesisUtterance(line); u.rate = 1.05; u.pitch = .9; u.volume = .8; speechSynthesis.speak(u); R.duck = 0; setTimeout(() => (R.duck = 1), 2600); } catch (e) {}
        R.song = newSong(st.style); R.step = 0; R.bar = 0; R.nextT += 1.2; } }
    }
  }

  return {
    stations: STATIONS,
    get station() { return S.station; },
    setStation(i) { S.station = i; R.song = null; if (S.ok && i >= 0) jingle(ac.currentTime + .05); },
    horn: (d, p, l) => horn(d, p, l), thunder: (c) => thunder(c),
    tap(dest) { if (out) out.connect(dest); },   // lets a recorder listen in (used by tests/previews)
    // render a station into an OfflineAudioContext (for previews): music only, no street
    preview(ctx, st, secs) { init(ctx); amb.gain.value = 0; out.gain.value = .9; music.gain.value = .55; musicF.frequency.value = 7500; S.station = st; R.song = newSong(STATIONS[st].style); R.step = 0; R.bar = 0; R.nextT = .05;
      while (R.nextT < secs) { play(R.nextT, R.step); R.nextT += 60 / R.song.bpm / 4; R.step++; if (R.step % 16 === 0) R.bar++; } },
    // o: { ctx, on, x, z, yaw, inCar, indoor, night, traffic:[{x,z,speed}], people, beach, chatty }
    update(dt, o) {
      if (!o.ctx) return; if (!S.ok) init(o.ctx); S.t += dt; const k = Math.min(1, dt * 2.5), now = ac.currentTime;
      out.gain.setTargetAtTime(o.on ? .9 : 0, now, .2);
      // muffle the street inside cars and buildings
      const cut = o.indoor ? 650 : o.inCar ? 1100 : 16000, lvl = o.indoor ? .35 : o.inCar ? .6 : 1;
      ambF.frequency.setTargetAtTime(cut, now, .25); amb.gain.setTargetAtTime(lvl, now, .25);
      const day = 1 - Math.min(1, o.night || 0);
      const busy = Math.min(1, (o.traffic || []).filter((c) => Math.hypot(c.x - o.x, c.z - o.z) < 80).length / 6);
      S.rumble.gain.setTargetAtTime(.05 + .05 * day + .06 * busy, now, 1.2); S.hiss.gain.setTargetAtTime(.006 + .01 * day * busy, now, 1.2);
      S.rainBed.gain.setTargetAtTime((o.rain || 0) * .1, now, .8); S.rainLow.gain.setTargetAtTime((o.rain || 0) * .04, now, .8);
      S.gust -= dt; if (S.gust <= 0) { S.gust = rnd(6, 14); S.wind.gain.setTargetAtTime(rnd(0, .03), now, 3); }
      // crowd chatter: syllable-rate flutter in three voice bands, louder with more people
      S.babT -= dt; if (S.babT <= 0) { S.babT = rnd(.09, .2); const base = Math.min(.09, (o.people || 0) * .011) * (o.indoor ? .6 : 1); S.babble.forEach((g, i) => g.gain.setTargetAtTime(base * rnd(.2, 1) * (i === 2 ? .5 : 1), now, .04)); }
      // nearest cars: engine + tires, panned, with a little doppler
      const right = { x: -Math.cos(o.yaw), z: Math.sin(o.yaw) }, near = (o.traffic || []).filter((c) => Math.abs(c.speed) > 1).map((c) => [c, Math.hypot(c.x - o.x, c.z - o.z)]).filter(([, d]) => d < 45).sort((a, b) => a[1] - b[1]).slice(0, 3);
      S.cars.forEach((v, i) => { const e = near[i];
        if (!e) { v.tg.gain.setTargetAtTime(0, now, .3); v.eg.gain.setTargetAtTime(0, now, .3); v.car = null; return; }
        const [c, d] = e, sp = Math.abs(c.speed), vr = v.car === c ? (d - v.last) / Math.max(dt, .001) : 0; v.car = c; v.last = d;
        const fall = Math.pow(1 - d / 45, 2), dop = Math.max(.8, Math.min(1.25, 1 - vr / 60));
        v.tg.gain.setTargetAtTime(Math.min(.3, sp / 18) * fall, now, .08); v.eg.gain.setTargetAtTime(.05 * fall, now, .08);
        v.tf.frequency.setTargetAtTime((380 + sp * 32) * dop, now, .08); v.en.frequency.setTargetAtTime((32 + sp * 2.4) * dop, now, .08);
        if (v.p.pan) v.p.pan.setTargetAtTime(Math.max(-1, Math.min(1, ((c.x - o.x) * right.x + (c.z - o.z) * right.z) / Math.max(d, 1))), now, .08); });
      // occasional one-shots
      if ((S.nextHorn -= dt) <= 0) { S.nextHorn = rnd(9, 26); horn(rnd(35, 90), rnd(-.9, .9), Math.random() < .2); }
      if ((S.nextSiren -= dt) <= 0) { S.nextSiren = rnd(70, 160); if (!o.inCar || S.station < 0) siren(); }
      if (day > .5 && !o.indoor && (S.nextBird -= dt) <= 0) { S.nextBird = rnd(1.5, 5); bird(); }
      if (day < .5 && !o.indoor && (S.nextCricket -= dt) <= 0) { S.nextCricket = rnd(.5, 1.4); cricket(); }
      const station = o.inCar ? S.station : o.roomStation;
      const live = Boolean(STATIONS[station]) && o.on;
      const volume = o.inCar ? .55 : (o.roomRadioVolume ?? .40);
      music.gain.setTargetAtTime(live ? volume * R.duck : 0, now, .18);
      musicF.frequency.setTargetAtTime(live ? 7500 : 300, now, .18);
      R.live = live; R.station = station; R.chatty = o.chatty && o.inCar;
      if (!R.timer) R.timer = setInterval(() => { if (R.live && S.ok) scheduleRadio(R.station, R.chatty); }, 25);
    },
  };
}
