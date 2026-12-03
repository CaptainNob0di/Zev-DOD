/* Dirt Bike Crew: ONE online city lobby (up to 15 riders) + proximity voice chat.
   - Press PLAY and you join the city lobby automatically. Everyone in it rides the same city and sees each other.
   - Max 15 riders. If it's full you ride solo and the game keeps trying to get you in.
   - Who's in the lobby comes from Supabase Realtime presence (channel moto-lobby-1); positions go over broadcast.
   - Voice is optional, needs the parent PIN, and is proximity based: you only connect to (and hear) riders
     within about FAR metres. Any rider can be muted from the lobby list. Nothing is recorded or stored. No text chat. */
(() => {
'use strict';
const SB_URL = 'https://gfxtobocpqagikouxqmp.supabase.co', SB_KEY = 'sb_publishable_8PIP4hO1s-ghNSu-AhMRUQ_uLxPNFev';
const LOBBY = 'moto-lobby-1', MAX = 15, PIN_KEY = 'moto_pin_v1', UNLOCK_KEY = 'moto_voice_until', NEAR = 18, FAR = 70;
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }];
const $ = (id) => document.getElementById(id);
const box = $('vBox'), modal = $('mVoice');
const me = Math.random().toString(36).slice(2, 10);
let sb = null, ch = null, inLobby = false, joining = false, full = false, retryT = null, joinedAt = 0;
let synced = false, stream = null, muted = false, voiceOn = false, look = null, myPos = null, actx = null, total = 0;
const crew = new Map();   // id -> { name, look, s, t, pc, audio, level, muted, pending, voice, blocked }

/* SHA-256. Uses the browser's crypto when the page is secure (https); on plain http, crypto.subtle does not exist,
   so a small built-in version gives the same result (a PIN saved either way still matches). */
function sha256js(str) {
  const m = new TextEncoder().encode(str), l = m.length, K = [], H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  for (let n = 2, c = 0; c < 64; n++) { let p = true; for (let d = 2; d * d <= n; d++) if (n % d === 0) { p = false; break; } if (p) { K[c++] = (Math.cbrt(n) % 1) * 4294967296 | 0; } }
  const nb = ((l + 9 + 63) >> 6) << 6, w = new Uint8Array(nb); w.set(m); w[l] = 0x80;
  const dv = new DataView(w.buffer); dv.setUint32(nb - 4, (l * 8) >>> 0); dv.setUint32(nb - 8, Math.floor(l * 8 / 4294967296));
  const R = (x, n) => (x >>> n) | (x << (32 - n)), W = new Array(64);
  for (let o = 0; o < nb; o += 64) {
    for (let t = 0; t < 16; t++) W[t] = dv.getUint32(o + t * 4);
    for (let t = 16; t < 64; t++) { const a = W[t - 15], b = W[t - 2]; W[t] = (W[t - 16] + (R(a, 7) ^ R(a, 18) ^ (a >>> 3)) + W[t - 7] + (R(b, 17) ^ R(b, 19) ^ (b >>> 10))) | 0; }
    let [a, b, c, d, e, f, g, h] = H;
    for (let t = 0; t < 64; t++) { const t1 = (h + (R(e, 6) ^ R(e, 11) ^ R(e, 25)) + ((e & f) ^ (~e & g)) + K[t] + W[t]) | 0, t2 = ((R(a, 2) ^ R(a, 13) ^ R(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0; h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0; }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0; H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
  }
  return H.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
}
async function sha(s) {
  const text = 'zev-moto|' + s;
  try { if (window.crypto && crypto.subtle) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); } } catch (e) {}
  return sha256js(text);
}
const unlocked = () => +(localStorage.getItem(UNLOCK_KEY) || 0) > Date.now();
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cleanName = (n) => String(n || 'RIDER').toUpperCase().replace(/[^A-Z0-9 -]/g, '').slice(0, 12) || 'RIDER';
const myName = () => cleanName(look && look.rider && look.rider.name);
const toast = (t) => window.MOTO && window.MOTO.toast(t);

function view(html) { box.innerHTML = html; modal.classList.add('on'); box.querySelectorAll('[data-x]').forEach((b) => (b.onclick = close)); }
function close() { modal.classList.remove('on'); }
modal.addEventListener('click', (e) => { if (e.target === modal) close(); });

/* ---------- screens ---------- */
function open() { lobbyView(); }
function lobbyView(err) {
  const list = [...crew.entries()].map(([id, p]) => `<li style="display:flex;align-items:center;gap:8px;margin:4px 0"><span style="flex:1">${esc(p.name)}${p.voice ? ' 🎙' : ''}${p.muted ? ' (mic off)' : ''}</span>${p.voice ? `<button class="btn alt sm" data-b="${id}" style="margin:0;padding:4px 10px">${p.blocked ? 'UNMUTE' : 'MUTE'}</button>` : ''}</li>`).join('');
  const status = full ? `<p class="err">The lobby is full (${MAX}/${MAX}). You're riding solo. We'll get you in as soon as a spot opens.</p>`
    : !inLobby ? `<p class="muted">${joining ? 'Connecting to the city…' : 'Not connected. Press RECONNECT.'}</p>` : '';
  view(`<h2>CITY LOBBY</h2><div class="code" style="letter-spacing:2px">${inLobby ? crew.size + 1 : 0}/${MAX}</div>
    <p class="muted">Everyone in the lobby rides the same city. Riders show up with their names over their heads.</p>${status}
    <ul style="text-align:left;margin:0;padding-left:20px;max-height:34vh;overflow:auto">${inLobby ? `<li><b>${esc(myName())} (you)</b>${voiceOn ? ' 🎙' : ''}</li>` : ''}${list}</ul><div class="err">${err || ''}</div>
    <div class="row">${voiceOn ? `<button class="btn ${muted ? '' : 'cy'}" id="vM">${muted ? 'UNMUTE MIC' : 'MUTE MIC'}</button><button class="btn alt" id="vOff">VOICE OFF</button>` : `<button class="btn cy" id="vOn"${inLobby ? '' : ' disabled'}>TURN ON VOICE</button>`}</div>
    <div class="row"><button class="btn gr" data-x>KEEP RIDING</button>${inLobby || joining ? '' : '<button class="btn" id="vRe">RECONNECT</button>'}</div>
    <p class="muted" style="font-size:11px">Voice needs a parent PIN. It's proximity chat: you only hear riders close to you (fades out after about 70 m). Tap MUTE next to anyone you don't want to hear. Headphones stop echo.</p>
    <div class="row"><button class="btn alt sm" id="vLock">PARENT: LOCK VOICE</button><button class="btn alt sm" id="vPin">${localStorage.getItem(PIN_KEY) ? 'CHANGE PIN' : 'SET PARENT PIN'}</button></div>`);
  box.querySelectorAll('[data-b]').forEach((b) => (b.onclick = () => { const p = crew.get(b.dataset.b); if (p) { p.blocked = !p.blocked; meterOnce(); } lobbyView(); }));
  if ($('vM')) $('vM').onclick = () => { toggleMute(); lobbyView(); };
  if ($('vOff')) $('vOff').onclick = () => { voiceStop(); lobbyView(); };
  if ($('vOn')) $('vOn').onclick = () => gate(async () => { const e = await voiceStart(); lobbyView(e); });
  if ($('vRe')) $('vRe').onclick = () => { joinLobby(); lobbyView(); };
  $('vLock').onclick = () => { localStorage.removeItem(UNLOCK_KEY); if (voiceOn) voiceStop(); lobbyView(); };
  $('vPin').onclick = () => (localStorage.getItem(PIN_KEY) ? pinChange() : setupView(null, lobbyView));
}
function gate(next) { if (!localStorage.getItem(PIN_KEY)) return setupView(null, next); if (!unlocked()) return pinView(null, next); next(); }
function setupView(err, next) {
  view(`<h2>PARENT SETUP</h2><p class="muted">Grown-ups: make a 4-digit PIN. Kids need it to turn on voice chat. It stays unlocked for 12 hours, then asks again.</p>
    <input id="p1" type="password" inputmode="numeric" maxlength="4" placeholder="NEW PIN" autocomplete="off"><input id="p2" type="password" inputmode="numeric" maxlength="4" placeholder="PIN AGAIN" autocomplete="off">
    <div class="err">${err || ''}</div><button class="btn" id="pSave">SAVE PIN</button><button class="btn alt sm" id="pBack">NOT NOW</button>`);
  $('pBack').onclick = () => lobbyView();
  $('pSave').onclick = async () => { const a = $('p1').value, b = $('p2').value; if (!/^\d{4}$/.test(a)) return setupView('Use 4 numbers.', next); if (a !== b) return setupView("Those didn't match.", next); localStorage.setItem(PIN_KEY, await sha(a)); localStorage.setItem(UNLOCK_KEY, String(Date.now() + 12 * 3600e3)); (next || lobbyView)(); };
}
function pinView(err, next) {
  view(`<h2>ASK A GROWN-UP</h2><p class="muted">Voice chat needs the parent PIN.</p><input id="pin" type="password" inputmode="numeric" maxlength="4" placeholder="PARENT PIN" autocomplete="off"><div class="err">${err || ''}</div>
    <button class="btn" id="pGo">UNLOCK FOR 12 HOURS</button><button class="btn alt sm" id="pBack">CANCEL</button>`);
  $('pBack').onclick = () => lobbyView();
  $('pGo').onclick = async () => { if ((await sha($('pin').value)) !== localStorage.getItem(PIN_KEY)) return pinView('Wrong PIN.', next); localStorage.setItem(UNLOCK_KEY, String(Date.now() + 12 * 3600e3)); next(); };
}
function pinChange(err) {
  view(`<h2>CHANGE PIN</h2><input id="old" type="password" inputmode="numeric" maxlength="4" placeholder="OLD PIN"><input id="n1" type="password" inputmode="numeric" maxlength="4" placeholder="NEW PIN"><div class="err">${err || ''}</div><button class="btn" id="cGo">SAVE</button><button class="btn alt sm" id="pBack">CANCEL</button>`);
  $('pBack').onclick = () => lobbyView();
  $('cGo').onclick = async () => { if ((await sha($('old').value)) !== localStorage.getItem(PIN_KEY)) return pinChange('Old PIN is wrong.'); if (!/^\d{4}$/.test($('n1').value)) return pinChange('Use 4 numbers.'); localStorage.setItem(PIN_KEY, await sha($('n1').value)); lobbyView(); };
}

/* ---------- lobby connection ---------- */
async function client() {
  if (sb) return sb;
  if (!window.supabase) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  sb = window.supabase.createClient(SB_URL, SB_KEY, { realtime: { params: { eventsPerSecond: 20 } } }); return sb;
}
const meta = () => ({ name: myName(), look, voice: voiceOn, at: joinedAt });
async function joinLobby() {
  if (ch || joining) return; joining = true; full = false; clearTimeout(retryT); bar();
  try { await client(); } catch (e) { joining = false; bar(); retryT = setTimeout(joinLobby, 15000); return; }
  joinedAt = Date.now(); synced = false;
  ch = sb.channel(LOBBY, { config: { broadcast: { self: false, ack: false }, presence: { key: me } } });
  ch.on('broadcast', { event: 'm' }, ({ payload }) => onMsg(payload));
  ch.on('presence', { event: 'sync' }, sync);
  ch.subscribe(async (st) => {
    if (st === 'SUBSCRIBED') { joining = false; inLobby = true; await ch.track(meta()); bar(); loop(); }
    else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT' || st === 'CLOSED') { if (ch) { const was = inLobby; drop(); if (was || joining) { joining = false; retryT = setTimeout(joinLobby, 5000); } } }
  });
}
function retrack() { if (ch && inLobby) ch.track(meta()).catch(() => {}); }
function sync() {
  const st = ch ? ch.presenceState() : {};
  const all = Object.entries(st).map(([id, arr]) => Object.assign({ id }, arr[arr.length - 1] || {})).sort((a, b) => (a.at || 0) - (b.at || 0) || (a.id < b.id ? -1 : 1));
  total = all.length;
  const ok = all.slice(0, MAX), mine = ok.some((x) => x.id === me);
  if (!mine && all.some((x) => x.id === me)) {   // lobby full: step out and keep trying
    leaveLobby(false); full = true; bar(); toast(`LOBBY FULL (${MAX}/${MAX}) · RIDING SOLO`); retryT = setTimeout(joinLobby, 30000); return;
  }
  const keep = new Set();
  for (const x of ok) {
    if (x.id === me) continue; keep.add(x.id);
    let p = crew.get(x.id);
    if (!p) { p = { name: 'RIDER', look: null, s: null, t: 0, pc: null, audio: null, level: 0, muted: false, pending: [], voice: false, blocked: false }; crew.set(x.id, p); if (synced) toast(cleanName(x.name) + ' JOINED THE CITY'); if (myPos) send({ t: 'p', s: myPos, to: x.id }); }
    p.name = cleanName(x.name); if (x.look) p.look = x.look;
    const v = !!x.voice; if (p.voice && !v) closeRtc(p); p.voice = v;
  }
  for (const id of [...crew.keys()]) if (!keep.has(id)) gone(id, true);
  if (!synced && inLobby) { synced = true; toast(ok.length > 1 ? `CITY LOBBY · ${ok.length}/${MAX} RIDING` : 'CITY LOBBY · YOU\'RE FIRST HERE'); }
  bar(); if (modal.classList.contains('on') && box.querySelector('h2') && box.querySelector('h2').textContent === 'CITY LOBBY') lobbyView();
}
function send(m) { if (ch && inLobby) ch.send({ type: 'broadcast', event: 'm', payload: Object.assign({ from: me }, m) }); }
async function onMsg(m) {
  if (!m || m.from === me || (m.to && m.to !== me)) return;
  const p = crew.get(m.from); if (!p) return;   // only riders inside the 15-player lobby
  try {
    if (m.t === 'p') { p.s = m.s; p.t = performance.now(); }
    else if (m.t === 'offer') { if (!voiceOn || !p.voice) return; const pc = rtc(m.from, true); if (!pc) return; await pc.setRemoteDescription(m.sdp); const a = await pc.createAnswer(); await pc.setLocalDescription(a); send({ t: 'answer', to: m.from, sdp: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } }); for (const c of p.pending.splice(0)) await pc.addIceCandidate(c).catch(() => {}); }
    else if (m.t === 'answer') { if (!p.pc) return; await p.pc.setRemoteDescription(m.sdp); for (const c of p.pending.splice(0)) await p.pc.addIceCandidate(c).catch(() => {}); }
    else if (m.t === 'ice') { if (!p.pc) return; if (p.pc.remoteDescription) await p.pc.addIceCandidate(m.c).catch(() => {}); else p.pending.push(m.c); }
    else if (m.t === 'hang') closeRtc(p);
    else if (m.t === 'mute') { p.muted = !!m.on; bar(); }
    else if (m.t === 'ring') { if (p.call) { send({ t: 'busy', to: m.from }); return; } p.call = 'in'; evt('ring', m.from, p.name); }
    else if (m.t === 'pickup') { if (p.call === 'out') { p.call = 'on'; evt('on', m.from, p.name); } }
    else if (m.t === 'endcall' || m.t === 'busy') { const was = p.call; p.call = null; evt(m.t === 'busy' ? 'busy' : was === 'in' ? 'missed' : 'ended', m.from, p.name); }
  } catch (e) { console.warn('lobby', e); }
}
function gone(id, quiet) { const p = crew.get(id); if (!p) return; closeRtc(p); crew.delete(id); if (!quiet || inLobby) toast(p.name + ' LEFT'); }
function drop() { for (const id of [...crew.keys()]) { const p = crew.get(id); closeRtc(p); crew.delete(id); } if (ch) { try { sb.removeChannel(ch); } catch (e) {} } ch = null; inLobby = false; bar(); }
function leaveLobby(keepVoiceStream) { if (voiceOn && !keepVoiceStream) voiceStop(); clearTimeout(retryT); if (ch) { try { ch.untrack(); } catch (e) {} } drop(); full = false; }

/* ---------- proximity voice (peer-to-peer, only with riders nearby) ---------- */
function rtc(id, answering) {
  const p = crew.get(id); if (!p || !stream) return null;
  if (p.pc) return p.pc;
  const pc = new RTCPeerConnection({ iceServers: ICE }); p.pc = pc;
  stream.getTracks().forEach((t) => pc.addTrack(t, stream));
  pc.onicecandidate = (e) => { if (e.candidate) send({ t: 'ice', to: id, c: e.candidate.toJSON() }); };
  pc.ontrack = (e) => attachAudio(p, e.streams[0] || new MediaStream([e.track]));
  pc.onconnectionstatechange = () => { p.state = pc.connectionState; if (pc.connectionState === 'failed' && p.pc === pc) closeRtc(p); bar(); };
  if (!answering && me < id) pc.createOffer().then((o) => pc.setLocalDescription(o)).then(() => send({ t: 'offer', to: id, sdp: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } })).catch(() => {});
  return pc;
}
function attachAudio(p, s) {
  // a muted <audio> keeps the remote stream flowing (Chrome needs it); the sound itself goes through a gain node we can fade
  if (!p.audio) { p.audio = new Audio(); p.audio.autoplay = true; p.audio.setAttribute('playsinline', ''); p.audio.muted = true; document.body.appendChild(p.audio); }
  p.audio.srcObject = s; p.audio.play().catch(() => {});
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state !== 'running') actx.resume().catch(() => {});
    if (p.src) { try { p.src.disconnect(); } catch (e) {} }
    p.src = actx.createMediaStreamSource(s); p.gain = p.gain || actx.createGain(); p.an = actx.createAnalyser(); p.an.fftSize = 256; p.buf = new Uint8Array(256);
    p.src.connect(p.an); p.src.connect(p.gain); p.gain.connect(actx.destination); p.gain.gain.value = volFor(p);
  } catch (e) { p.audio.muted = false; p.gain = null; }
}
function distTo(p) { if (!myPos || !p.s) return 9999; return Math.hypot(p.s.x - myPos.x, p.s.z - myPos.z, (p.s.y || 0) - (myPos.y || 0)); }
function volFor(p) { if (p.blocked) return 0; if (p.call === 'on') return 1;   // on a phone call you hear them anywhere in the city
  const d = distTo(p); return d <= NEAR ? 1 : d >= FAR ? 0 : 1 - (d - NEAR) / (FAR - NEAR); }
function closeRtc(p) { if (!p) return; if (p.pc) { try { p.pc.close(); } catch (e) {} p.pc = null; } if (p.src) { try { p.src.disconnect(); } catch (e) {} p.src = null; } if (p.gain) { try { p.gain.disconnect(); } catch (e) {} p.gain = null; } if (p.audio) { p.audio.srcObject = null; p.audio.remove(); p.audio = null; } p.pending = []; p.level = 0; }
async function voiceStart() {
  if (!inLobby) return 'Join the lobby first.';
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.RTCPeerConnection) return "This browser can't do voice. Try Safari or Chrome.";
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false }); }
  catch (e) { return 'Microphone was blocked. Turn it on in your browser settings.'; }
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); } catch (e) {}
  voiceOn = true; muted = false; retrack(); bar(); return '';
}
function voiceStop() { for (const [id, p] of crew) if (p.pc) { send({ t: 'hang', to: id }); closeRtc(p); } if (stream) stream.getTracks().forEach((t) => t.stop()); stream = null; voiceOn = false; retrack(); bar(); }
function toggleMute() { if (!voiceOn) return lobbyView(); muted = !muted; stream.getAudioTracks().forEach((t) => (t.enabled = !muted)); send({ t: 'mute', on: muted }); bar(); }

// connect voice only to riders within range (keeps a 15-rider lobby light), hang up when they ride away
function meterOnce() {
  for (const [id, p] of crew) {
    const d = distTo(p);
    if (voiceOn && p.voice && !p.blocked) { if ((d < FAR + 15 || p.call === 'on') && !p.pc) rtc(id); else if (d > FAR + 45 && p.call !== 'on' && p.pc) { send({ t: 'hang', to: id }); closeRtc(p); } }
    else if (p.pc && (p.blocked || !voiceOn)) { send({ t: 'hang', to: id }); closeRtc(p); }
    const v = volFor(p); p.vol = v;
    if (p.gain && actx) p.gain.gain.setTargetAtTime(v, actx.currentTime, 0.15); else if (p.audio && !p.gain) p.audio.volume = v;
    if (p.an) { p.an.getByteTimeDomainData(p.buf); let lv = 0; for (const x of p.buf) lv = Math.max(lv, Math.abs(x - 128)); p.level = lv; }
  }
  document.querySelectorAll('#vcWho span[data-id]').forEach((el) => { const p = crew.get(el.dataset.id); if (!p) return; el.classList.toggle('talk', p.level > 10 && !p.muted && p.vol > 0.05); });
}
let looping = false;
function loop() { if (looping) return; looping = true; const tick = () => { if (!inLobby) { looping = false; return; } meterOnce(); setTimeout(tick, 200); }; tick(); }

/* ---------- little lobby bar ---------- */
function bar() {
  const vc = $('vc'); vc.classList.toggle('on', inLobby || full || joining);
  $('vcRoom').textContent = full ? 'FULL' : joining ? '…' : inLobby ? `${crew.size + 1}/${MAX}` : 'OFF';
  const talking = [...crew.entries()].filter(([, p]) => p.voice && p.vol > 0.05).slice(0, 4);
  $('vcWho').innerHTML = inLobby ? (talking.map(([id, p]) => `<span data-id="${id}">${esc(p.name)}</span>`).join('') || `<span>${crew.size ? crew.size + ' RIDING' : 'CITY LOBBY'}</span>`) : full ? '<span>RIDING SOLO</span>' : '';
  $('vcMute').textContent = !voiceOn ? 'TALK' : muted ? 'OFF' : 'MIC'; $('vcMute').classList.toggle('on', voiceOn && !muted);
}
setInterval(() => { if (inLobby) bar(); }, 1500);
$('vcMute').onclick = () => (voiceOn ? toggleMute() : lobbyView());
$('vcOpen').onclick = () => open();
addEventListener('pagehide', () => { if (ch) try { ch.untrack(); } catch (e) {} });

/* ---------- phone calls: ring a rider anywhere in the lobby; when they answer you hear each other at full volume ---------- */
let onEvt = null; const evt = (type, id, name) => { if (onEvt) try { onEvt(type, id, name); } catch (e) {} };
function call(id) { const p = crew.get(id); if (!p) return 'gone'; if (!voiceOn) return 'voice'; if (p.call) return p.call; p.call = 'out'; send({ t: 'ring', to: id }); clearTimeout(p.ringT); p.ringT = setTimeout(() => { if (p.call === 'out') { p.call = null; send({ t: 'endcall', to: id }); evt('noanswer', id, p.name); } }, 25000); return 'ringing'; }
function answer(id) { const p = crew.get(id); if (!p || p.call !== 'in') return 'gone'; if (!voiceOn) return 'voice'; p.call = 'on'; send({ t: 'pickup', to: id }); evt('on', id, p.name); return 'on'; }
function hangup(id) { const p = crew.get(id); if (!p) return; const was = p.call; p.call = null; clearTimeout(p.ringT); send({ t: 'endcall', to: id }); evt(was === 'in' ? 'declined' : 'ended', id, p.name); }
let lastSend = 0, lastS = null;
window.CREW = {
  open, joinLobby, leaveLobby: () => leaveLobby(false), inRoom: () => inLobby,
  setLook(l) { look = l; retrack(); },
  sendPos(s) {   // ~6x a second while moving, every 2s when parked (keeps Realtime traffic low for a full lobby)
    myPos = s; if (!inLobby) return; const now = performance.now(), moving = !lastS || Math.abs(s.sp) > 0.3 || Math.hypot(s.x - lastS.x, s.z - lastS.z, s.y - lastS.y) > 0.2;
    if (now - lastSend < (moving ? 160 : 2000)) return; lastSend = now; lastS = s; send({ t: 'p', s });
  },
  near: (p) => (p ? volFor(p) : 0),
  _debug: () => ({ inLobby, full, total, riders: [...crew.values()].map((p) => ({ name: p.name, voice: p.voice, state: p.pc && p.pc.connectionState, level: p.level, vol: p.vol, dist: Math.round(distTo(p)) })) }),
  others: () => crew,
  call, answer, hangup, onEvent: (f) => (onEvt = f),
  riders: () => [...crew.entries()].map(([id, p]) => ({ id, name: p.name, voice: p.voice, call: p.call || null, muted: p.muted, blocked: p.blocked, dist: Math.round(distTo(p)), talking: p.level > 10 && !p.muted && (p.vol || 0) > 0.05 })),
  status: () => ({ inLobby, full, joining, count: inLobby ? crew.size + 1 : 0, max: MAX, voiceOn, muted }),
  voice: () => (voiceOn ? voiceStop() : gate(async () => { const e = await voiceStart(); if (e) toast(e); })), mute: () => toggleMute(),
  block: (id) => { const p = crew.get(id); if (p) { p.blocked = !p.blocked; if (p.blocked && p.call) hangup(id); } },
};
})();
