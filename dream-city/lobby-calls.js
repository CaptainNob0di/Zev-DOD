// Use the same WebRTC discovery servers as Perci Moto's crew voice.
const ICE_SERVERS = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  { urls: 'stun:stun.cloudflare.com:3478' },
];
const RING_TIMEOUT = 30000;
const CONNECT_TIMEOUT = 20000;
const MEDIA_OPTIONS = { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } };

export function createLobbyCalls({ self, roster, online, send, changed, notify, ring, allowIncoming, connected }) {
  const supported = Boolean(globalThis.RTCPeerConnection && navigator.mediaDevices?.getUserMedia);
  const recentRings = new Map();
  let call = null;

  function signal(session, action, data = {}) {
    send({ t: 'lobby-call', to: session.peer, id: session.id, action, ...data });
  }

  function finish(session, action, message) {
    if (call !== session || !session) return;
    call = null;
    clearTimeout(session.timer);
    if (action) signal(session, action);
    session.pc?.close();
    session.stream?.getTracks().forEach(track => track.stop());
    if (session.audio) { session.audio.srcObject = null; session.audio.remove(); }
    changed();
    if (message) notify(message);
  }

  function progress(session, phase, timeout, message) {
    clearTimeout(session.timer);
    session.phase = phase;
    if (timeout) session.timer = setTimeout(() => finish(session, 'end', message), timeout);
    changed();
  }

  async function openMic(session) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia(MEDIA_OPTIONS);
      if (call !== session) { stream.getTracks().forEach(track => track.stop()); return false; }
      session.stream = stream;
      return true;
    } catch {
      finish(session, session.incoming ? 'end' : null, 'Microphone unavailable. Check your browser permissions and try again.');
      return false;
    }
  }

  function startConnection(session) {
    const pc = session.pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    for (const track of session.stream.getAudioTracks()) pc.addTrack(track, session.stream);
    pc.onicecandidate = ({ candidate }) => {
      if (call === session && candidate) signal(session, 'ice', { candidate: candidate.toJSON() });
    };
    pc.ontrack = ({ streams, track }) => {
      if (call !== session) return;
      const player = session.audio ||= document.createElement('audio');
      player.autoplay = true;
      player.setAttribute('playsinline', '');
      player.srcObject = streams[0] || new MediaStream([track]);
      document.body.append(player);
      playAudio(session);
    };
    pc.onconnectionstatechange = () => {
      if (call !== session) return;
      if (pc.connectionState === 'connected') {
        if (!session.wasConnected && connected?.(session) === false) { finish(session, 'end'); return; }
        session.wasConnected = true;
        progress(session, 'connected');
      }
      if (pc.connectionState === 'disconnected') progress(session, 'connecting', CONNECT_TIMEOUT, 'Call disconnected.');
      if (pc.connectionState === 'failed') finish(session, 'end', 'Could not connect voice on this network.');
    };
    return pc;
  }

  function playAudio(session) {
    if (!session?.audio) return;
    session.audio.play().then(() => {
      if (call === session && session.audioBlocked) { session.audioBlocked = false; changed(); }
    }).catch(() => {
      if (call === session) { session.audioBlocked = true; changed(); }
    });
  }

  async function dial(peer, facility = false) {
    const player = roster().get(peer);
    if (!supported || !online() || !player?.voiceCall || call) return;
    const session = call = { id: crypto.randomUUID(), peer, name: player.name || 'Rider', candidates: [], facility };
    progress(session, 'mic', RING_TIMEOUT, 'Call canceled.');
    if (!await openMic(session)) return;
    progress(session, 'ringing', RING_TIMEOUT, 'No answer.');
    signal(session, 'ring');
  }

  async function answer() {
    const session = call;
    if (session?.phase !== 'incoming') return;
    progress(session, 'mic', RING_TIMEOUT, 'Call canceled.');
    if (!await openMic(session)) return;
    try {
      startConnection(session);
      progress(session, 'connecting', CONNECT_TIMEOUT, 'Could not connect voice on this network.');
      signal(session, 'accept');
    } catch {
      finish(session, 'end', 'Could not start the call.');
    }
  }

  async function receive(message) {
    const { from, to, id, action } = message;
    const player = roster().get(from);
    if (!online() || to !== self || from === self || !player?.voiceCall ||
        typeof id !== 'string' || !/^[a-z0-9-]{12,64}$/i.test(id)) return;
    if (action === 'ring') {
      if (id === call?.id || Date.now() - (recentRings.get(from) || 0) < 8000) return;
      recentRings.set(from, Date.now());
      if (call || !supported || allowIncoming?.() === false) { signal({ peer: from, id }, 'busy'); return; }
      const session = call = { incoming: true, id, peer: from, name: player.name || 'Rider', candidates: [] };
      progress(session, 'incoming', RING_TIMEOUT, 'Missed call from ' + session.name);
      ring(session.name);
      return;
    }
    const session = call;
    if (!session || session.id !== id || session.peer !== from) return;
    if (action === 'end' || action === 'busy') {
      finish(session, null, action === 'busy' ? session.name + ' is busy.' : 'Call ended.');
      return;
    }
    try {
      if (action === 'accept' && session.phase === 'ringing') {
        const pc = startConnection(session);
        progress(session, 'connecting', CONNECT_TIMEOUT, 'Could not connect voice on this network.');
        await pc.setLocalDescription(await pc.createOffer());
        if (call === session) signal(session, 'offer', { description: pc.localDescription.toJSON() });
      } else if (action === 'ice' && session.pc && message.candidate?.candidate) {
        if (session.pc.remoteDescription) await session.pc.addIceCandidate(message.candidate).catch(() => {});
        else if (session.candidates.length < 32) session.candidates.push(message.candidate);
      } else if (session.phase === 'connecting' && session.pc && message.description?.type === action &&
          action === (session.incoming ? 'offer' : 'answer')) {
        const pc = session.pc;
        await pc.setRemoteDescription(message.description);
        for (const candidate of session.candidates.splice(0)) await pc.addIceCandidate(candidate).catch(() => {});
        if (action === 'offer') {
          await pc.setLocalDescription(await pc.createAnswer());
          if (call === session) signal(session, 'answer', { description: pc.localDescription.toJSON() });
        }
      }
    } catch {
      finish(session, 'end', 'Could not connect the call.');
    }
  }

  function sync() {
    const peers = roster();
    for (const peer of recentRings.keys()) if (!peers.has(peer)) recentRings.delete(peer);
    if (call && (!online() || !peers.has(call.peer))) finish(call, null, 'Call disconnected.');
    else changed();
  }

  function toggleMute() {
    if (call?.phase !== 'connected') return;
    call.muted = !call.muted;
    for (const track of call.stream.getAudioTracks()) track.enabled = !call.muted;
    changed();
  }

  addEventListener('pagehide', () => finish(call, 'end'));
  return {
    supported, dial, answer, receive, sync, toggleMute, playAudio: () => playAudio(call),
    hangUp: () => finish(call, 'end'),
    get active() { return call; },
  };
}
