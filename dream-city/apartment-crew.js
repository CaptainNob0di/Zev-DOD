// Apartment posts are cosmetic, local actors. They never join combat, traffic, or collision lists.
const slots = ['inside', 'outside'];
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

export function createApartmentCrew({
  SAVE, save, homes, player, leaseEnd, crew, color, unitHere, levelY, groundAt,
  clearAt, makePerson, attach, remove, pose, notify, now = Date.now,
}) {
  const actors = new Map();
  const byKey = new Map(homes.flatMap(home => home.units.map(unit => [unit.key, { home, unit }])));
  const crewName = () => String(crew() || '').trim();
  const crewColor = () => {
    const c = color();
    return typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c : '#cdad56';
  };
  function data() {
    const d = SAVE.apartmentCrewV1;
    if (d && typeof d === 'object' && !Array.isArray(d)) return d;
    return (SAVE.apartmentCrewV1 = {});
  }
  function valid(post, time) {
    const entry = post && byKey.get(post.key);
    return entry && post.crew && post.crew === crewName() && post.until > time && leaseEnd(entry.unit) > time ? entry : null;
  }
  function atPost(home, unit, slot) {
    if (slot === 'inside') {
      const y = levelY(unit.floor);
      const offsets = unit.side
        ? [[unit.side * 3.45, 0.8], [unit.side * 4.2, -2.5], [unit.side * 5, 0.7]]
        : [[3.45, .6], [-3.45, .6], [3.8, -2.25]];
      return offsets.map(([dx, dz]) => ({ x: home.x + dx, y, z: home.z + dz, yaw: dx > 0 ? -.65 : .65 }))
        .find(clearAt) || null;
    }
    const offsets = [[2.65, 10.18], [-2.65, 10.18], [3.8, 12.45], [-3.8, 12.45]];
    return offsets.map(([dx, dz]) => ({ x: home.x + dx, y: groundAt(home.x + dx, home.z + dz), z: home.z + dz, yaw: 0 }))
      .find(clearAt) || null;
  }
  function clearActor(slot) {
    const actor = actors.get(slot);
    if (!actor) return;
    remove(actor.p.root);
    actors.delete(slot);
  }
  function tick(dt = 0) {
    const time = now(), tint = crewColor(), d = SAVE.apartmentCrewV1;
    let dirty = false;
    for (const slot of slots) {
      const post = d && own(d, slot) ? d[slot] : null;
      const entry = valid(post, time);
      if (!entry) {
        clearActor(slot);
        if (post) { delete d[slot]; dirty = true; }
        continue;
      }
      const { home, unit } = entry;
      const visible = slot === 'inside'
        ? unitHere(home)?.key === unit.key
        : Math.hypot(home.x - player.x, home.entryZ - player.z) < 36 && player.y < levelY(1) + .4;
      let actor = actors.get(slot);
      if (actor && (actor.key !== unit.key || actor.tint !== tint)) { clearActor(slot); actor = null; }
      if (!visible) { if (actor) actor.p.root.visible = false; continue; }
      if (!actor) {
        const at = atPost(home, unit, slot);
        if (!at) continue;
        const p = makePerson({
          skin: slot === 'inside' ? 2 : 4,
          hair: slot === 'inside' ? 'twists' : 'fade',
          top: slot === 'inside' ? 'hoodie' : 'jacket', topCol: tint,
          topCol2: '#22252b', pants: '#22252b', shoes: '#e5e3db',
        });
        p.root.position.set(at.x, at.y, at.z);
        p.root.rotation.y = at.yaw;
        p.root.userData.apartmentCrew = { slot, leaseKey: unit.key };
        attach(p.root);
        actor = { p, key: unit.key, tint };
        actors.set(slot, actor);
      }
      actor.p.root.visible = true;
      if (dt > 0) pose(actor.p, dt);
    }
    if (dirty) save();
  }
  function html(home, unit) {
    const time = now();
    if (leaseEnd(unit) <= time) return '';
    if (!crewName()) return '<small class="dcCrewPosts">Join or start a crew to station members here.</small>';
    const d = SAVE.apartmentCrewV1 || {};
    return '<div class="prow dcCrewPosts">' + slots.map(slot => {
      const current = valid(d[slot], time)?.unit.key === unit.key;
      const label = current ? 'RECALL ' : 'POST ';
      return '<button class="pbtn" data-life="aptcrew:' + home.index + ':' + unit.i + ':' + slot +
        '" aria-pressed="' + current + '">' + label + slot.toUpperCase() + '</button>';
    }).join('') + '</div>';
  }
  function action(code) {
    const parsed = /^aptcrew:(\d+):(\d+):(inside|outside)$/.exec(code);
    if (!parsed) return false;
    const [, h, u, slot] = parsed;
    const home = homes.find(item => item.index === Number(h)), unit = home?.units.find(item => item.i === Number(u));
    const until = unit ? leaseEnd(unit) : 0, time = now(), name = crewName();
    if (!unit || until <= time) { notify('Rent this apartment first'); return true; }
    if (!name) { notify('Join or start a crew first'); return true; }
    const d = data();
    if (valid(d[slot], time)?.unit.key === unit.key) {
      delete d[slot];
      clearActor(slot);
      notify('Crew member recalled');
    } else {
      if (!atPost(home, unit, slot)) { notify('No clear spot for this post'); return true; }
      d[slot] = { key: unit.key, crew: name, until };
      clearActor(slot);
      notify('Crew member posted ' + slot);
    }
    save();
    tick();
    return true;
  }
  function onLeasePaid(unit, previousExpiry, nextExpiry) {
    const time = now();
    const d = SAVE.apartmentCrewV1;
    if (!d) return;
    for (const slot of slots) {
      const post = d[slot];
      if (post?.key !== unit.key) continue;
      if (previousExpiry > time && post.until > time && post.crew === crewName()) post.until = nextExpiry;
      else { delete d[slot]; clearActor(slot); }
    }
  }
  return { html, action, onLeasePaid, tick };
}
