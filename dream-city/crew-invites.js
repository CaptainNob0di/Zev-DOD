// Crew invites travel through the current multiplayer lobby. Only accepting locally changes a save.
export const CREW_INVITE_MS = 90000;
const COOLDOWN_MS = 60000;
const MAX_INBOX = 6;
export const escapeCrewText = (value) => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
const crewName = (value) => {
  const name = typeof value === 'string' ? value.trim().toUpperCase().slice(0, 18) : '';
  return name.startsWith('SOLO-') ? '' : name;
};
const token = (value) => typeof value === 'string' && /^[a-zA-Z0-9_.-]{1,80}$/.test(value);
const playerName = (p) => typeof p?.name === 'string' ? (p.name.trim().slice(0, 18) || 'Rider') : 'Rider';

export function createCrewInvites({ self, roster, currentCrew, online, send, joinCrew, notify, changed, now = Date.now,
  makeId = () => globalThis.crypto?.randomUUID?.() || `invite-${Date.now()}-${Math.random().toString(36).slice(2)}` }) {
  const inbox = new Map(), sent = new Map(), cooldowns = new Map(), seen = new Map();
  const peer = (id) => roster().get(id);
  const my = () => crewName(currentCrew());
  const say = (text) => { notify(text); return false; };
  function purge() {
    const t = now();
    let updated = false;
    for (const [id, m] of inbox) if (m.expires <= t || crewName(peer(m.from)?.crew) !== m.crew || m.crew === my()) {
      inbox.delete(id);
      updated = true;
    }
    for (const [id, m] of sent) if (m.expires <= t || m.crew !== my() || !peer(id)) {
      sent.delete(id);
      updated = true;
    }
    for (const [id, t0] of cooldowns) if (t0 <= t) cooldowns.delete(id);
    for (const [id, t0] of seen) if (t0 <= t) seen.delete(id);
    return updated;
  }

  function invite(to) {
    purge();
    if (!online()) return say('Join the live city lobby to send an invite.');
    const crew = my(), p = peer(to), t = now();
    if (!crew) return say('Set a crew name before inviting players.');
    if (!token(to) || to === self || !p) return say('That player is no longer in the lobby.');
    if (crewName(p.crew) === crew) return say('That player is already in your crew.');
    if (sent.has(to) || cooldowns.has(to)) return say('Give that player a moment before inviting again.');
    const id = makeId();
    sent.set(to, { id, crew, expires: t + CREW_INVITE_MS });
    cooldowns.set(to, t + COOLDOWN_MS);
    send({ t: 'crew-invite', to, id, crew, sentAt: t });
    notify(`Crew invite sent to ${playerName(p)}.`);
    changed();
    return true;
  }

  function receive(m) {
    if (!m || m.to !== self || m.from === self || !token(m.from) || !token(m.id) || !online()) return false;
    purge();
    const t = now(), p = peer(m.from);
    if (!p) return false;
    if (m.t === 'crew-invite') {
      const crew = crewName(m.crew);
      const key = m.from + ':' + m.id;
      if (!crew || crew === my() || crew !== crewName(p.crew) ||
          !Number.isFinite(m.sentAt) || m.sentAt <= t - CREW_INVITE_MS || m.sentAt > t + 30000 ||
          seen.has(key) || seen.size >= 120 || inbox.size >= MAX_INBOX || inbox.has(m.from)) return false;
      inbox.set(m.from, { from: m.from, id: m.id, crew, expires: Math.min(t + CREW_INVITE_MS, m.sentAt + CREW_INVITE_MS) });
      seen.set(key, t + CREW_INVITE_MS + 30000);
      notify(`${playerName(p)} invited you to ${crew}. Open Phone → Crew.`);
    } else if (m.t === 'crew-invite-reply') {
      const out = sent.get(m.from);
      if (!out || out.id !== m.id || typeof m.accepted !== 'boolean') return false;
      sent.delete(m.from);
      notify(`${playerName(p)} ${m.accepted ? 'accepted' : 'declined'} your crew invite.`);
    } else return false;
    changed();
    return true;
  }

  function respond(from, accept) {
    const pending = inbox.get(from);
    purge();
    const m = inbox.get(from);
    if (!pending || !m || !online()) {
      changed();
      return say('That crew invite is no longer available.');
    }
    const p = peer(from);
    inbox.delete(from);
    if (accept) {
      joinCrew(m.crew, p.col);
      notify(`You joined ${m.crew}.`);
    } else notify(`Declined ${playerName(p)}’s invite.`);
    send({ t: 'crew-invite-reply', to: from, id: m.id, accepted: Boolean(accept) });
    changed();
    return true;
  }

  function view() {
    purge();
    const current = my();
    const available = [...roster()].filter(([id, p]) => token(id) && id !== self && (!current || crewName(p.crew) !== current));
    const rows = [...inbox.values()].map(m => {
      const text = current ? `Accept to leave ${escapeCrewText(current)} and join ${escapeCrewText(m.crew)}.` : `Accept to join ${escapeCrewText(m.crew)}.`;
      return `<div class="pcard"><b>${escapeCrewText(playerName(peer(m.from)))} invited you</b><small>${text}</small><div class="prow">
        <button class="pbtn yes" data-crew-accept="${m.from}">ACCEPT</button><button class="pbtn no" data-crew-decline="${m.from}">DECLINE</button>
      </div></div>`;
    }).join('');
    const playerRows = available.map(([id, p]) => {
      const onHold = sent.has(id) || cooldowns.has(id);
      return `<div class="pfr"><div><b>${escapeCrewText(playerName(p))}</b><small>${escapeCrewText(crewName(p.crew) || 'Solo')}</small></div>
        <button class="pbtn yes" data-crew-invite="${id}"${onHold ? ' disabled' : ''}>${sent.has(id) ? 'INVITED' : onHold ? 'WAIT' : 'INVITE'}</button></div>`;
    }).join('');
    const list = !online() ? 'Join the live city lobby to invite players.' : !current
      ? 'Set your crew name in Menu → Crew before inviting players.' : playerRows || 'No other players to invite in this lobby.';
    return `<h4>CREW INVITES${inbox.size ? ' · ' + inbox.size : ''}</h4>${rows || '<div class="pfoot">No pending invites.</div>'}
      <h4>INVITE A PLAYER</h4><div class="pcard">${list}</div>`;
  }

  function mount(el) {
    if (!el) return;
    const html = view();
    if (el._crewInviteHTML === html) return;
    el._crewInviteHTML = html;
    el.innerHTML = html;
    for (const b of el.querySelectorAll('[data-crew-invite]')) b.onclick = () => invite(b.dataset.crewInvite);
    for (const b of el.querySelectorAll('[data-crew-accept]')) b.onclick = () => respond(b.dataset.crewAccept, true);
    for (const b of el.querySelectorAll('[data-crew-decline]')) b.onclick = () => respond(b.dataset.crewDecline, false);
  }

  return { invite, receive, respond, mount, view, count: () => { purge(); return inbox.size; } };
}
