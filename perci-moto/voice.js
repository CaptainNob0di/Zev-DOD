/* Dirt Bike Crew voice chat: private rooms for family and friends.
   - Only people with the 5-letter room code can join. There is no public room list.
   - A parent PIN (set on this device) is needed to turn voice on; it stays on for 12 hours, then asks again.
   - Audio goes straight between devices (WebRTC). Nothing is recorded or stored.
   - Supabase Realtime is only used to pass the "hello / offer / answer" setup messages. */
(() => {
'use strict';
const SB_URL = 'https://gfxtobocpqagikouxqmp.supabase.co', SB_KEY = 'sb_publishable_8PIP4hO1s-ghNSu-AhMRUQ_uLxPNFev';
const MAX = 6, PIN_KEY = 'moto_pin_v1', UNLOCK_KEY = 'moto_voice_until', ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }];
const $ = (id) => document.getElementById(id);
const box = $('vBox'), modal = $('mVoice');
const me = Math.random().toString(36).slice(2, 10);
let sb = null, ch = null, room = '', stream = null, muted = false;
const peers = new Map();   // id -> { pc, name, audio, level, muted, pending: [] }

async function sha(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('zev-moto|' + s)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); }
const unlocked = () => +(localStorage.getItem(UNLOCK_KEY) || 0) > Date.now();
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const myName = () => (window.MOTO ? window.MOTO.riderName() : 'RIDER');
const newCode = () => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let s = ''; const r = crypto.getRandomValues(new Uint8Array(5)); for (const x of r) s += A[x % A.length]; return s; };

function view(html) { box.innerHTML = html; modal.classList.add('on'); }
function close() { modal.classList.remove('on'); }
modal.addEventListener('click', (e) => { if (e.target === modal) close(); });

function open() {
  if (!window.RTCPeerConnection || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return view('<h2>VOICE CHAT</h2><p>This browser can\'t do voice chat. Try Safari or Chrome.</p><button class="btn" data-x>OK</button>'), wire();
  if (room) return roomView();
  if (!localStorage.getItem(PIN_KEY)) return setupView();
  if (!unlocked()) return pinView();
  lobbyView();
}
function wire() { box.querySelectorAll('[data-x]').forEach((b) => (b.onclick = close)); }
function setupView(err) {
  view(`<h2>PARENT SETUP</h2><p class="muted">Grown-ups: make a 4-digit PIN. Kids need it to turn voice chat on. It stays on for 12 hours, then asks again.</p>
    <input id="p1" type="password" inputmode="numeric" maxlength="4" placeholder="NEW PIN" autocomplete="off"><input id="p2" type="password" inputmode="numeric" maxlength="4" placeholder="PIN AGAIN" autocomplete="off">
    <div class="err">${err || ''}</div><button class="btn" id="pSave">SAVE PIN</button><button class="btn alt sm" data-x>NOT NOW</button>`);
  wire(); $('pSave').onclick = async () => { const a = $('p1').value, b = $('p2').value; if (!/^\d{4}$/.test(a)) return setupView('Use 4 numbers.'); if (a !== b) return setupView("Those didn't match."); localStorage.setItem(PIN_KEY, await sha(a)); localStorage.setItem(UNLOCK_KEY, String(Date.now() + 12 * 3600e3)); lobbyView(); };
}
function pinView(err) {
  view(`<h2>ASK A GROWN-UP</h2><p class="muted">Voice chat needs the parent PIN.</p><input id="pin" type="password" inputmode="numeric" maxlength="4" placeholder="PARENT PIN" autocomplete="off"><div class="err">${err || ''}</div>
    <button class="btn" id="pGo">UNLOCK FOR 12 HOURS</button><button class="btn alt sm" data-x>CANCEL</button>`);
  wire(); $('pGo').onclick = async () => { if ((await sha($('pin').value)) !== localStorage.getItem(PIN_KEY)) return pinView('Wrong PIN.'); localStorage.setItem(UNLOCK_KEY, String(Date.now() + 12 * 3600e3)); lobbyView(); };
}
function lobbyView(err) {
  view(`<h2>VOICE CHAT</h2><p class="muted">Talk with your crew while you ride. Only share your room code with family and friends you know. Nothing is recorded.</p>
    <button class="btn" id="vNew">START A ROOM</button><div class="lab">OR JOIN WITH A CODE</div>
    <input id="vCode" type="text" maxlength="5" placeholder="CODE" autocomplete="off" autocapitalize="characters" style="text-transform:uppercase;letter-spacing:6px"><div class="err">${err || ''}</div>
    <button class="btn cy" id="vJoin">JOIN</button><div class="row"><button class="btn alt sm" data-x>CLOSE</button><button class="btn alt sm" id="vLock">PARENT: LOCK VOICE</button><button class="btn alt sm" id="vPin">CHANGE PIN</button></div>`);
  wire();
  $('vNew').onclick = () => join(newCode());
  $('vJoin').onclick = () => { const c = $('vCode').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length !== 5) return lobbyView('Codes have 5 letters/numbers.'); join(c); };
  $('vLock').onclick = () => { localStorage.removeItem(UNLOCK_KEY); close(); };
  $('vPin').onclick = () => pinChange();
}
function pinChange(err) {
  view(`<h2>CHANGE PIN</h2><input id="old" type="password" inputmode="numeric" maxlength="4" placeholder="OLD PIN"><input id="n1" type="password" inputmode="numeric" maxlength="4" placeholder="NEW PIN"><div class="err">${err || ''}</div><button class="btn" id="cGo">SAVE</button><button class="btn alt sm" data-x>CANCEL</button>`);
  wire(); $('cGo').onclick = async () => { if ((await sha($('old').value)) !== localStorage.getItem(PIN_KEY)) return pinChange('Old PIN is wrong.'); if (!/^\d{4}$/.test($('n1').value)) return pinChange('Use 4 numbers.'); localStorage.setItem(PIN_KEY, await sha($('n1').value)); lobbyView(); };
}
function roomView() {
  const list = [...peers.values()].map((p) => `<li>${esc(p.name)}${p.muted ? ' (muted)' : ''}${p.state && p.state !== 'connected' ? ' · connecting…' : ''}</li>`).join('');
  view(`<h2>YOUR ROOM</h2><div class="code">${room}</div><p class="muted">Tell your crew this code. ${peers.size + 1} of ${MAX} in the room.</p>
    <ul style="text-align:left;margin:0;padding-left:20px"><li><b>${esc(myName())} (you)</b>${muted ? ' (muted)' : ''}</li>${list}</ul>
    <div class="row"><button class="btn ${muted ? '' : 'cy'}" id="vM">${muted ? 'UNMUTE' : 'MUTE'}</button><button class="btn red" id="vLeave">LEAVE</button></div><button class="btn alt sm" data-x>KEEP RIDING</button>
    <p class="muted" style="font-size:11px">If someone stays on "connecting", try both being on Wi-Fi.</p>`);
  wire(); $('vM').onclick = () => { toggleMute(); roomView(); }; $('vLeave').onclick = () => { leave(); close(); };
}

async function client() {
  if (sb) return sb;
  if (!window.supabase) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  sb = window.supabase.createClient(SB_URL, SB_KEY, { realtime: { params: { eventsPerSecond: 20 } } }); return sb;
}
async function join(code) {
  view('<h2>CONNECTING…</h2><p class="muted">Allow the microphone when your phone asks.</p>');
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false }); }
  catch (e) { return lobbyView('Microphone was blocked. Turn it on in your browser settings.'); }
  try { await client(); } catch (e) { stopStream(); return lobbyView("Couldn't reach the voice server. Check your internet."); }
  room = code; muted = false;
  ch = sb.channel('moto-voice-' + code, { config: { broadcast: { self: false, ack: false } } });
  ch.on('broadcast', { event: 'sig' }, ({ payload }) => onSig(payload));
  ch.subscribe((st) => { if (st === 'SUBSCRIBED') { send({ t: 'hello', name: myName() }); bar(); roomView(); if (window.MOTO) window.MOTO.refreshMic(); } else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') { leave(); lobbyView("Couldn't open the room. Try again."); } });
  meter();
}
function send(m) { if (ch) ch.send({ type: 'broadcast', event: 'sig', payload: Object.assign({ from: me }, m) }); }
function peer(id, name) {
  let p = peers.get(id); if (p) { if (name) p.name = name; return p; }
  if (peers.size >= MAX - 1) return null;
  const pc = new RTCPeerConnection({ iceServers: ICE });
  p = { pc, name: name || 'RIDER', audio: null, level: 0, muted: false, pending: [], state: 'new' }; peers.set(id, p);
  stream.getTracks().forEach((t) => pc.addTrack(t, stream));
  pc.onicecandidate = (e) => { if (e.candidate) send({ t: 'ice', to: id, c: e.candidate }); };
  pc.ontrack = (e) => { if (!p.audio) { p.audio = new Audio(); p.audio.autoplay = true; p.audio.setAttribute('playsinline', ''); document.body.appendChild(p.audio); } p.audio.srcObject = e.streams[0]; p.audio.play().catch(() => {}); watchLevel(p, e.streams[0]); };
  pc.onconnectionstatechange = () => { p.state = pc.connectionState; if (pc.connectionState === 'connected' && window.MOTO) window.MOTO.toast(p.name + ' JOINED VOICE'); if (pc.connectionState === 'failed' || pc.connectionState === 'closed') drop(id); bar(); };
  bar(); return p;
}
async function offer(id) { const p = peers.get(id); if (!p) return; const o = await p.pc.createOffer(); await p.pc.setLocalDescription(o); send({ t: 'offer', to: id, sdp: p.pc.localDescription, name: myName() }); }
async function onSig(m) {
  if (!m || m.from === me || (m.to && m.to !== me) || !stream) return;
  try {
    if (m.t === 'hello' || m.t === 'here') {
      const p = peer(m.from, m.name); if (!p) return;
      if (m.t === 'hello') send({ t: 'here', to: m.from, name: myName() });
      if (me < m.from && p.pc.signalingState === 'stable' && !p.pc.remoteDescription) offer(m.from);
    } else if (m.t === 'offer') {
      const p = peer(m.from, m.name); if (!p) return;
      await p.pc.setRemoteDescription(m.sdp); const a = await p.pc.createAnswer(); await p.pc.setLocalDescription(a); send({ t: 'answer', to: m.from, sdp: p.pc.localDescription, name: myName() });
      for (const c of p.pending.splice(0)) await p.pc.addIceCandidate(c).catch(() => {});
    } else if (m.t === 'answer') {
      const p = peers.get(m.from); if (!p) return; await p.pc.setRemoteDescription(m.sdp); for (const c of p.pending.splice(0)) await p.pc.addIceCandidate(c).catch(() => {});
    } else if (m.t === 'ice') {
      const p = peers.get(m.from); if (!p) return; if (p.pc.remoteDescription) await p.pc.addIceCandidate(m.c).catch(() => {}); else p.pending.push(m.c);
    } else if (m.t === 'mute') { const p = peers.get(m.from); if (p) { p.muted = !!m.on; bar(); } }
    else if (m.t === 'bye') drop(m.from);
  } catch (e) { console.warn('voice', e); }
}
function drop(id) { const p = peers.get(id); if (!p) return; try { p.pc.close(); } catch (e) {} if (p.audio) { p.audio.srcObject = null; p.audio.remove(); } peers.delete(id); bar(); }
function stopStream() { if (stream) stream.getTracks().forEach((t) => t.stop()); stream = null; }
function leave() {
  send({ t: 'bye' }); for (const id of [...peers.keys()]) drop(id);
  if (ch) { try { sb.removeChannel(ch); } catch (e) {} } ch = null; room = ''; stopStream(); bar(); if (window.MOTO) window.MOTO.refreshMic();
}
function toggleMute() { if (!stream) return; muted = !muted; stream.getAudioTracks().forEach((t) => (t.enabled = !muted)); send({ t: 'mute', on: muted }); bar(); }

// who's talking: a tiny level meter per voice
let actx = null; const meters = [];
function watchLevel(p, s) { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); const src = actx.createMediaStreamSource(s), an = actx.createAnalyser(); an.fftSize = 256; src.connect(an); meters.push({ p, an, buf: new Uint8Array(an.fftSize) }); } catch (e) {} }
function meter() { if (!room) return; for (const m of meters) { m.an.getByteTimeDomainData(m.buf); let v = 0; for (const x of m.buf) v = Math.max(v, Math.abs(x - 128)); m.p.level = v; } document.querySelectorAll('#vcWho span[data-id]').forEach((el) => { const p = peers.get(el.dataset.id); el.classList.toggle('talk', !!p && p.level > 12 && !p.muted); }); setTimeout(meter, 150); }
function bar() {
  const vc = $('vc'); vc.classList.toggle('on', !!room); if (!room) return;
  $('vcRoom').textContent = room;
  $('vcWho').innerHTML = [...peers.entries()].map(([id, p]) => `<span data-id="${id}" class="${p.muted ? 'muted' : ''}">${esc(p.name)}</span>`).join('') || '<span>waiting for crew…</span>';
  $('vcMute').textContent = muted ? 'OFF' : 'MIC'; $('vcMute').classList.toggle('on', !muted);
  const hm = $('hMic'); if (hm) { hm.textContent = muted ? 'OFF' : 'MIC'; hm.classList.toggle('on', !muted); }
}
$('vcMute').onclick = toggleMute; $('vcOpen').onclick = () => open();
addEventListener('pagehide', () => { if (room) send({ t: 'bye' }); });

window.VOICE = { open, inRoom: () => !!room, toggleMute };
})();
