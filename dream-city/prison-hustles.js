// Fictional prison activities: marked-item errands and a no-stakes timing challenge.
export function createPrisonHustles(ctx) {
  const { scene, makePerson, makeMarker, position, yard, custody, allowed, player, watched, notify, credit, caught, save } = ctx;
  const random = ctx.random || Math.random;
  let assets, run = null, cards = null, runCooldown = 0, cardCooldown = 0, strikes = 0;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const near = (point) => player().y < 1.6 && dist(point, player()) < 2.45;
  const holding = () => Boolean(custody()?.yardParcel);
  function setHolding(value) {
    const current = custody();
    if (current && Boolean(current.yardParcel) !== value) { current.yardParcel = value; save(); }
  }
  function setup() {
    if (assets) return assets;
    const map = yard();
    const point = (x, z) => position(map.x0 + x, map.z0 + z);
    const runner = { root: makePerson('Yard runner', '#cf813b'), where: point(25, 20) };
    const shark = { root: makePerson('Card shark', '#ab7549'), where: point(34, 28) };
    const parcel = makeMarker('Yard parcel'), spots = [point(16, 31), point(34, 34), point(44, 25)];
    for (const npc of [runner, shark]) npc.root.position.set(npc.where.x, .35, npc.where.z);
    assets = { runner, shark, parcel, spots, mounted: false };
    return assets;
  }
  function clear(reset) {
    if (assets?.mounted) {
      for (const node of [assets.runner.root, assets.shark.root, assets.parcel]) scene.remove(node);
      assets.mounted = false;
    }
    if (reset) { run = cards = null; runCooldown = cardCooldown = strikes = 0; }
  }
  function marker() {
    if (!assets) return;
    assets.parcel.visible = run?.stage === 'pickup';
    if (assets.parcel.visible) assets.parcel.position.set(run.at.x, .65, run.at.z);
  }
  function strike(reason) {
    if (holding()) setHolding(false);
    strikes++;
    cards = run = null;
    cardCooldown = runCooldown = 20;
    marker();
    caught(reason, strikes >= 2);
  }

  function tick(dt) {
    if (!custody()) { clear(true); return; }
    if (!allowed()) { clear(false); cards = null; return; }
    const a = setup();
    if (!a.mounted) {
      scene.add(a.runner.root, a.shark.root, a.parcel);
      a.mounted = true;
    }
    if (!run && holding()) run = { stage: 'deliver', time: 30 };
    runCooldown = Math.max(0, runCooldown - dt);
    cardCooldown = Math.max(0, cardCooldown - dt);
    if (run) {
      run.time -= dt;
      if (run.time <= 0) {
        setHolding(false);
        run = null;
        runCooldown = 8;
        notify('The yard deal expired.');
      }
    }
    if (cards) {
      cards.t -= dt;
      if (cards.phase === 'wait' && cards.t <= 0) {
        cards.phase = 'go'; cards.t = 1.05;
      } else if (cards.phase === 'go' && cards.t <= 0) {
        cards = null; cardCooldown = 6; notify('Missed the card signal. Try again in a few seconds.');
      }
      if (cards && !near(a.shark.where)) { cards = null; cardCooldown = 6; }
    }
    marker();
    for (const npc of [a.runner, a.shark]) {
      const p = player();
      if (dist(p, npc.where) < 12) npc.root.rotation.y = Math.atan2(p.x - npc.where.x, p.z - npc.where.z);
    }
    a.parcel.rotation.y += dt * 1.5;
  }

  function label() {
    if (!allowed() || !assets) return '';
    const a = assets;
    if (run?.stage === 'pickup' && near(run.at)) return 'PICK UP YARD PARCEL';
    if (near(a.runner.where)) {
      if (holding()) return 'DELIVER PARCEL · $85';
      if (run || cards) return '';
      return runCooldown <= 0 ? 'YARD RUNNER · TAKE A JOB' : '';
    }
    if (near(a.shark.where) && !run && !holding()) {
      if (cards) return cards.phase === 'go' ? 'MATCH NOW · TAP' : 'WAIT FOR THE SIGNAL';
      return cardCooldown <= 0 ? 'CARD SHARK · PLAY FOR $45' : '';
    }
    return '';
  }

  function use() {
    if (!label()) return false;
    const a = assets;
    if (run?.stage === 'pickup' && near(run.at)) {
      if (watched(run.at)) { strike('A guard caught the parcel pickup'); return true; }
      run = { stage: 'deliver', time: 32 };
      setHolding(true);
      marker();
      notify('Parcel picked up. Return to the Yard Runner.');
      return true;
    }
    if (near(a.runner.where)) {
      if (!holding()) {
        const at = a.spots[Math.min(a.spots.length - 1, Math.floor(random() * a.spots.length))];
        run = { stage: 'pickup', at, time: 40 }; marker();
        notify('Yard run: pick up the marked parcel and bring it back.');
      } else if (watched(a.runner.where)) strike('A guard caught the handoff');
      else {
        setHolding(false); run = null; runCooldown = 15;
        credit(85); notify('Yard run complete · +$85 Dream Cash.');
      }
      return true;
    }
    if (!cards) {
      cards = { phase: 'wait', t: 1.1 + random() * 1.1 };
      notify('Wait for MATCH NOW, then tap once.');
    } else if (cards.phase === 'wait') {
      cards = null; cardCooldown = 6; notify('Too early. Try again in a few seconds.');
    } else if (watched(a.shark.where)) strike('A guard broke up the card hustle');
    else {
      cards = null; cardCooldown = 15;
      credit(45); notify('Card hustle won · +$45 Dream Cash.');
    }
    return true;
  }

  function confiscate() {
    if (!holding()) return false;
    custody().yardParcel = false; // The shakedown saves the seizure and penalty together.
    run = null; runCooldown = 15; marker();
    return true;
  }

  return { tick, label, use, confiscate };
}
