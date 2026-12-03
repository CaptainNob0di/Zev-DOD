/* Dirt Bike Crew: private crew rooms (see your friends riding in the city) + voice chat.
   - Only people with the 5-character room code can join. No public room list, no text chat.
   - A parent PIN (set on this device, stored hashed) is needed to open crew rooms; it stays unlocked 12 hours.
   - Positions and voice setup messages go through a Supabase Realtime channel (moto-crew-<CODE>).
   - Voice is peer-to-peer WebRTC between people who turned voice on. Nothing is recorded or stored. */
(() => {
'use strict';
const SB_URL = 'https://gfxtobocpqagikouxqmp.supabase.co', SB_KEY = 'sb_publishable_8PIP4hO1s-ghNSu-AhMRUQ_uLxPNFev';
const MAX = 8, PIN_KEY = 'moto_pin_v1', UNLOCK_KEY = 'moto_voice_until';
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }];
const $ = (id) => document.getElementById(id);
const box = $('vBox'), modal = $('mVoice');
const me = Math.random().toString(36).slice(2, 10);
let sb = null, ch = null, room = '', stream = null, muted = false, voiceOn = false, look = null;
const crew = new Map();   // id -> { name, look, s, prev, t, pc, audio, level, muted, pending, voice }

async function sha(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('zev-moto|' + s)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); }
const unlocked = () => +(localStorage.getItem(UNLOCK_KEY) || 0) > Date.now();
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const myName = () => (look && look.rider && look.rider.name) || 'RIDER';
const newCode = () => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let s = ''; for (const x of crypto.getRandomValues(new Uint8Array(5))) s += A[x % A.length]; return s; };
const cleanName = (n) => String(n || 'RIDER').toUpperCase().replace(/[^A-Z0-9 -]/g, '').slice(0, 12) || 'RIDER';

function view(html) { box.innerHTML = html; modal.classList.add('on'); box.querySelectorAll('[data-x]').forEach((b) => (b.onclick = close)); }
function close() { modal.classList.remove('on'); }
modal.addEventListener('click', (e) => { if (e.target === modal) close(); });

function open() {
  if (room) return roomView();
  if (!localStorage.getItem(PIN_KEY)) return setupView();
  if (!unlocked()) return pinView();
  lobbyView();
}
function setupView(err) {
  view(`<h2>PARENT SETUP</h2><p class="muted">Grown-ups: make a 4-digit PIN. Kids need it to open crew rooms and voice chat. It stays unlocked for 12 hours, then asks again.</p>
    <input id="p1" type="password" inputmode="numeric" maxlength="4" placeholder="NEW PIN" autocomplete="off"><input id="p2" type="password" inputmode="numeric" maxlength="4" placeholder="PIN AGAIN" autocomplete="off">
    <div class="err">${err || ''}</div><button class="btn" id="pSave">SAVE PIN</button><button class="btn alt sm" data-x>NOT NOW</button>`);
  $('pSave').onclick = async () => { const a = $('p1').value, b = $('p2').value; if (!/^\d{4}$/.test(a)) return setupView('Use 4 numbers.'); if (a !== b) return setupView("Those didn't match."); localStorage.setItem(PIN_KEY, await sha(a)); localStorage.setItem(UNLOCK_KEY, String(Date.now() + 12 * 3600e3)); lobbyView(); };
}
function pinView(err) {
  view(`<h2>ASK A GROWN-UP</h2><p class="muted">Crew rooms need the parent PIN.</p><input id="pin" type="password" inputmode="numeric" maxlength="4" placeholder="PARENT PIN" autocomplete="off"><div class="err">${err || ''}</div>
    <button class="btn" id="pGo">UNLOCK FOR 12 HOURS</button><button class="btn alt sm" data-x>CANCEL</button>`);
  $('pGo').onclick = async () => { if ((await sha($('pin').value)) !== localStorage.getItem(PIN_KEY)) return pinView('Wrong PIN.'); localStorage.setItem(UNLOCK_KEY, String(Date.now() + 12 * 3600e3)); lobbyView(); };
}
function lobbyView(err) {
  view(`<h2>CREW ROOM</h2><p class="muted">Ride the city with family and friends and talk while you ride. Only share your code with people you know. Nothing is recorded.</p>
    <button class="btn" id="vNew">START A CREW</button><div class="lab">OR JOIN WITH A CODE</div>
    <input id="vCode" type="text" maxlength="5" placeholder="CODE" autocomplete="off" autocapitalize="characters" style="text-transform:uppercase;letter-spacing:6px"><div class="err">${err || ''}</div>
    <button class="btn cy" id="vJoin">JOIN</button><div class="row"><button class="btn alt sm" data-x>CLOSE</button><button class="btn alt sm" id="vLock">PARENT: LOCK</button><button class="btn alt sm" id="vPin">CHANGE PIN</button></div>`);
  $('vNew').onclick = () => join(newCode());
  $('vJoin').onclick = () => { const c = $('vCode').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length !== 5) return lobbyView('Codes have 5 letters/numbers.'); join(c); };
  $('vLock').onclick = () => { localStorage.removeItem(UNLOCK_KEY); close(); };
  $('vPin').onclick = () => pinChange();
}
function pinChange(err) {
  view(`<h2>CHANGE PIN</h2><input id="old" type="password" inputmode="numeric" maxlength="4" placeholder="OLD PIN"><input id="n1" type="password" inputmode="numeric" maxlength="4" placeholder="NEW PIN"><div class="err">${err || ''}</div><button class="btn" id="cGo">SAVE</button><button class="btn alt sm" data-x>CANCEL</button>`);
  $('cGo').onclick = async () => { if ((await sha($('old').value)) !== localStorage.getItem(PIN_KEY)) return pinChange('Old PIN is wrong.'); if (!/^\d{4}$/.test($('n1').value)) return pinChange('Use 4 numbers.'); localStorage.setItem(PIN_KEY, await sha($('n1').value)); lobbyView(); };
}
function roomView(err) {
  const list = [...crew.values()].map((p) => `<li>${esc(p.name)}${p.voice ? ' · voice on' : ''}${p.muted ? ' (muted)' : ''}</li>`).join('');
  view(`<h2>YOUR CREW</h2><div class="code">${room}</div><p class="muted">Tell your crew this code. ${crew.size + 1} of ${MAX} riding. Friends show up in the city with their names over their heads.</p>
    <ul style="text-align:left;margin:0;padding-left:20px"><li><b>${esc(myName())} (you)</b>${voiceOn ? ' · voice on' : ''}</li>${list}</ul><div class="err">${err || ''}</div>
    <div class="row">${voiceOn ? `<button class="btn ${muted ? '' : 'cy'}" id="vM">${muted ? 'UNMUTE' : 'MUTE'}</button><button class="btn alt" id="vOff">VOICE OFF</button>` : '<button class="btn cy" id="vOn">TURN ON VOICE</button>'}</div>
    <div class="row"><button class="btn gr" data-x>KEEP RIDING</button><button class="btn red" id="vLeave">LEAVE CREW</button></div>
    <p class="muted" style="font-size:11px">Voice works best when everyone is on Wi-Fi.</p>`);
  if ($('vM')) $('vM').onclick = () => { toggleMute(); roomView(); };
  if ($('vOff')) $('vOff').onclick = () => { voiceStop(); roomView(); };
  if ($('vOn')) $('vOn').onclick = async () => { const e = await voiceStart(); roomView(e); };
  $('vLeave').onclick = () => { leave(); close(); };
}

async function client() {
  if (sb) return sb;
  if (!window.supabase) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  sb = window.supabase.createClient(SB_URL, SB_KEY, { realtime: { params: { eventsPerSecond: 20 } } }); return sb;
}
async function join(code) {
  view('<h2>CONNECTING…</h2>');
  try { await client(); } catch (e) { return lobbyView("Couldn't reach the crew server. Check your internet."); }
  room = code;
  ch = sb.channel('moto-crew-' + code, { config: { broadcast: { self: false, ack: false } } });
  ch.on('broadcast', { event: 'm' }, ({ payload }) => onMsg(payload));
  ch.subscribe((st) => {
    if (st === 'SUBSCRIBED') { send({ t: 'hi', name: myName(), look }); bar(); roomView(); }
    else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') { leave(); lobbyView("Couldn't open the crew. Try again."); }
  });
  meter();
}
function send(m) { if (ch) ch.send({ type: 'broadcast', event: 'm', payload: Object.assign({ from: me }, m) }); }
function member(id, name) {
  let p = crew.get(id);
  if (!p) { if (crew.size >= MAX - 1) return null; p = { name: 'RIDER', look: null, s: null, prev: null, t: 0, pc: null, audio: null, level: 0, muted: false, pending: [], voice: false }; crew.set(id, p); }
  if (name) p.name = cleanName(name);
  return p;
}
async function onMsg(m) {
  if (!m || m.from === me || (m.to && m.to !== me)) return;
  try {
    if (m.t === 'hi' || m.t === 'here') {
      const p = member(m.from, m.name); if (!p) return; if (m.look) p.look = m.look;
      if (m.t === 'hi') { send({ t: 'here', to: m.from, name: myName(), look, voice: voiceOn }); if (window.MOTO) window.MOTO.toast(p.name + ' JOINED THE CREW'); }
      if (m.voice) { p.voice = true; if (voiceOn) rtc(m.from); }
      bar();
    } else if (m.t === 'look') { const p = member(m.from, m.name); if (p) p.look = m.look; }
    else if (m.t === 'p') { const p = member(m.from); if (!p) return; p.prev = p.s; p.s = m.s; p.t = performance.now(); }
    else if (m.t === 'von') { const p = member(m.from); if (!p) return; p.voice = true; if (voiceOn) { send({ t: 'von', to: m.from }); rtc(m.from); } bar(); }
    else if (m.t === 'voff') { const p = crew.get(m.from); if (p) { p.voice = false; closeRtc(p); bar(); } }
    else if (m.t === 'offer') { const p = member(m.from); if (!p || !voiceOn) return; const pc = rtc(m.from, true); await pc.setRemoteDescription(m.sdp); const a = await pc.createAnswer(); await pc.setLocalDescription(a); send({ t: 'answer', to: m.from, sdp: pc.localDescription }); for (const c of p.pending.splice(0)) await pc.addIceCandidate(c).catch(() => {}); }
    else if (m.t === 'answer') { const p = crew.get(m.from); if (!p || !p.pc) return; await p.pc.setRemoteDescription(m.sdp); for (const c of p.pending.splice(0)) await p.pc.addIceCandidate(c).catch(() => {}); }
    else if (m.t === 'ice') { const p = crew.get(m.from); if (!p || !p.pc) return; if (p.pc.remoteDescription) await p.pc.addIceCandidate(m.c).catch(() => {}); else p.pending.push(m.c); }
    else if (m.t === 'mute') { const p = crew.get(m.from); if (p) { p.muted = !!m.on; bar(); } }
    else if (m.t === 'bye') drop(m.from);
  } catch (e) { console.warn('crew', e); }
}
function rtc(id, answering) {
  const p = crew.get(id); if (!p || !stream) return null;
  if (p.pc) return p.pc;
  const pc = new RTCPeerConnection({ iceServers: ICE }); p.pc = pc;
  stream.getTracks().forEach((t) => pc.addTrack(t, stream));
  pc.onicecandidate = (e) => { if (e.candidate) send({ t: 'ice', to: id, c: e.candidate }); };
  pc.ontrack = (e) => { if (!p.audio) { p.audio = new Audio(); p.audio.autoplay = true; p.audio.setAttribute('playsinline', ''); document.body.appendChild(p.audio); } p.audio.srcObject = e.streams[0]; p.audio.play().catch(() => {}); watchLevel(p, e.streams[0]); };
  pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') closeRtc(p); bar(); };
  if (!answering && me < id) pc.createOffer().then((o) => pc.setLocalDescription(o)).then(() => send({ t: 'offer', to: id, sdp: pc.localDescription }));
  return pc;
}
function closeRtc(p) { if (p.pc) { try { p.pc.close(); } catch (e) {} p.pc = null; } if (p.audio) { p.audio.srcObject = null; p.audio.remove(); p.audio = null; } p.pending = []; }
async function voiceStart() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.RTCPeerConnection) return "This browser can't do voice. Try Safari or Chrome.";
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false }); }
  catch (e) { return 'Microphone was blocked. Turn it on in your browser settings.'; }
  voiceOn = true; muted = false; send({ t: 'von' });
  for (const [id, p] of crew) if (p.voice) rtc(id);
  bar(); return '';
}
function voiceStop() { send({ t: 'voff' }); for (const p of crew.values()) closeRtc(p); if (stream) stream.getTracks().forEach((t) => t.stop()); stream = null; voiceOn = false; bar(); }
function drop(id) { const p = crew.get(id); if (!p) return; closeRtc(p); crew.delete(id); if (window.MOTO) window.MOTO.toast(p.name + ' LEFT'); bar(); }
function leave() {
  if (voiceOn) voiceStop(); send({ t: 'bye' }); for (const id of [...crew.keys()]) drop(id);
  if (ch) { try { sb.removeChannel(ch); } catch (e) {} } ch = null; room = ''; bar();
}
function toggleMute() { if (!voiceOn) return open(); muted = !muted; stream.getAudioTracks().forEach((t) => (t.enabled = !muted)); send({ t: 'mute', on: muted }); bar(); }

let actx = null; const meters = [];
function watchLevel(p, s) { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); const src = actx.createMediaStreamSource(s), an = actx.createAnalyser(); an.fftSize = 256; src.connect(an); meters.push({ p, an, buf: new Uint8Array(an.fftSize) }); } catch (e) {} }
function meter() { if (!room) return; for (const m of meters) { m.an.getByteTimeDomainData(m.buf); let v = 0; for (const x of m.buf) v = Math.max(v, Math.abs(x - 128)); m.p.level = v; } document.querySelectorAll('#vcWho span[data-id]').forEach((el) => { const p = crew.get(el.dataset.id); el.classList.toggle('talk', !!p && p.level > 12 && !p.muted); }); setTimeout(meter, 150); }
function bar() {
  const vc = $('vc'); vc.classList.toggle('on', !!room); if (!room) return;
  $('vcRoom').textContent = room;
  $('vcWho').innerHTML = [...crew.entries()].map(([id, p]) => `<span data-id="${id}">${esc(p.name)}</span>`).join('') || '<span>waiting for crew…</span>';
  $('vcMute').textContent = !voiceOn ? 'TALK' : muted ? 'OFF' : 'MIC'; $('vcMute').classList.toggle('on', voiceOn && !muted);
}
$('vcMute').onclick = () => (voiceOn ? toggleMute() : roomView());
$('vcOpen').onclick = () => open();
addEventListener('pagehide', () => { if (room) send({ t: 'bye' }); });

let lastSend = 0;
window.CREW = {
  open, inRoom: () => !!room,
  setLook(l) { look = l; if (room) send({ t: 'look', name: myName(), look }); },
  sendPos(s) { const now = performance.now(); if (!room || now - lastSend < 110) return; lastSend = now; send({ t: 'p', s }); },
  others: () => crew,
};
})();
