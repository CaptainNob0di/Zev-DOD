export const KICKS_RULES = Object.freeze({
  stockLimit: 200, supplyLimit: 100, deliveryKits: 30, deliveryCost: 240, deliveryMs: 35000,
  batchSize: 5, teamHire: 1500, teamUnlock: 900, teamPerPair: 4, teamBatchMs: 36000,
  retailPerPair: 44, cashierPerSale: 6, maxAwayMs: 7200000,
});

const stages = ['CUT UPPERS', 'STITCH UPPERS', 'PRESS SOLES & BOX'];
const integer = (n) => Math.max(0, Math.floor(Number(n) || 0));
const ok = (message, details = {}) => ({ ok: true, message, ...details });
const fail = (message) => ({ ok: false, message });

export function createKicksBusiness({ SAVE, getOperation, isOpen, crew, save, now = Date.now }) {
  const rules = KICKS_RULES;
  const shop = () => getOperation();
  function ledger(o) {
    if (!o.workshop || typeof o.workshop !== 'object' || Array.isArray(o.workshop)) o.workshop = {};
    return o.workshop;
  }
  const staffed = (w) => !!w.cashier && w.cashier === crew();
  const room = (o, w) => Math.max(0, Math.floor(rules.stockLimit - o.stock - (w.manual?.pairs || 0) - (w.teamJob?.pairs || 0)));
  const batch = (o, w) => Math.min(rules.batchSize, integer(o.sup), room(o, w));
  const allowed = () => { const o = shop(); return o && isOpen(o) ? o : null; };

  function status() {
    const o = shop();
    if (!o) return null;
    const w = ledger(o), time = now();
    return { stock: integer(o.stock), supplies: integer(o.sup), produced: integer(w.produced), sold: integer(w.sold), wages: integer(w.wages),
      team: !!w.team, active: !!w.team && !w.teamPaused, cashier: staffed(w), pending: !!w.delivery,
      deliveryMs: w.delivery ? Math.max(0, w.delivery.at - time) : 0,
      teamMs: w.teamJob ? Math.max(0, w.teamJob.at - (w.teamJob.pausedAt ?? time)) : 0,
      manual: w.manual ? { pairs: w.manual.pairs, stage: w.manual.stage, title: stages[w.manual.stage] } : null,
      canOrder: !w.delivery && o.sup + rules.deliveryKits <= rules.supplyLimit && SAVE.cash >= rules.deliveryCost,
      canHire: !w.team && o.earned >= rules.teamUnlock && SAVE.cash >= rules.teamHire,
    };
  }

  function order() {
    const o = allowed(); if (!o) return fail('The shop is closed. Take back your district to reopen it.');
    const w = ledger(o);
    if (w.delivery) return fail('You already have a supply order in progress.');
    if (o.sup + rules.deliveryKits > rules.supplyLimit) return fail('Use more materials before ordering another shipment.');
    if (SAVE.cash < rules.deliveryCost) return fail(`You need $${rules.deliveryCost} to order supplies.`);
    SAVE.cash -= rules.deliveryCost;
    w.delivery = { at: now() + rules.deliveryMs, kits: rules.deliveryKits };
    save();
    return ok(`Order placed · ${rules.deliveryKits} kits. Collect the shipment at the receiving desk in 35s.`);
  }

  function receive() {
    const o = allowed(); if (!o) return fail('The shop is closed.');
    const w = ledger(o);
    if (!w.delivery) return fail('Order material kits from Phone → Kicks.');
    if (w.delivery.at > now()) return fail(`Shipment arrives in ${Math.ceil((w.delivery.at - now()) / 1000)}s.`);
    const count = w.delivery.kits;
    if (o.sup + count > rules.supplyLimit) return fail('Make room on the material shelves before accepting the shipment.');
    o.sup += count;
    delete w.delivery;
    save();
    return ok(`${count} kits delivered to the basement workshop.`);
  }

  function setCashier() {
    const o = allowed(); if (!o) return fail('The shop is closed.');
    const w = ledger(o);
    if (staffed(w)) {
      delete w.cashier;
      save();
      return ok('Crew cashier recalled. You’re running the register.');
    }
    if (!crew()) return fail('Name your crew before assigning a cashier.');
    w.cashier = crew();
    save();
    return ok(`Crew member assigned to the register · $${rules.cashierPerSale} per receipt.`);
  }

  function hire() {
    const o = allowed(); if (!o) return fail('The shop is closed.');
    const w = ledger(o);
    if (w.team) return fail('You already employ a workshop team.');
    if (o.earned < rules.teamUnlock) return fail(`Earn $${rules.teamUnlock} from the shop before hiring a team.`);
    if (SAVE.cash < rules.teamHire) return fail(`You need $${rules.teamHire} to hire the workshop team.`);
    SAVE.cash -= rules.teamHire;
    w.team = true;
    save();
    return ok('Workshop team hired. They will start when kits, shelf space, and wages are available.');
  }

  function toggleTeam() {
    const o = allowed(); if (!o) return fail('The shop is closed.');
    const w = ledger(o);
    if (!w.team) return fail('Hire a team first.');
    w.teamPaused = !w.teamPaused;
    advance();
    save();
    return ok(w.teamPaused ? 'Workshop team paused. Their unfinished batch is saved.' : 'Workshop team is back on shift.');
  }

  function beginStage(stage) {
    const o = allowed(); if (!o) return fail('The shop is closed.');
    const w = ledger(o);
    if (!w.manual) {
      if (stage !== 0) return fail('Start at the cutting table first.');
      const pairs = batch(o, w);
      if (!pairs) return fail(integer(o.sup) ? 'Sell pairs to free up stock space.' : 'Order and collect supply kits first.');
      o.sup -= pairs;
      w.manual = { stage: 0, pairs };
      save();
    }
    if (stage !== w.manual.stage) return fail(`Next station · ${stages[w.manual.stage]}.`);
    return ok(stages[stage], { pairs: w.manual.pairs });
  }

  function produce(o, w, pairs) {
    o.stock += pairs;
    o.heat += pairs * .25;
    w.produced = integer(w.produced) + pairs;
  }

  function finishStage(stage) {
    const o = allowed(); if (!o) return fail('The shop is closed.');
    const w = ledger(o), job = w.manual;
    if (!job || stage !== job.stage) return fail('Use the station for your current batch.');
    if (++job.stage === stages.length) {
      produce(o, w, job.pairs);
      delete w.manual;
      save();
      return ok(`${job.pairs} pairs boxed and moved to the retail stockroom.`);
    }
    save();
    return ok(`Batch ready for ${stages[job.stage].toLowerCase()}.`);
  }

  function advance() {
    const o = shop();
    if (!o?.workshop?.team) return false;
    const w = ledger(o), time = now();
    let job = w.teamJob, changed = false;
    if (!isOpen(o) || w.teamPaused) {
      if (job && job.pausedAt === undefined) { job.pausedAt = time; save(); }
      return false;
    }
    if (job?.pausedAt !== undefined) {
      job.at += Math.max(0, time - job.pausedAt);
      delete job.pausedAt;
      changed = true;
    }
    function fund(start) {
      const count = Math.min(batch(o, w), Math.floor(SAVE.cash / rules.teamPerPair));
      if (count <= 0) return;
      const wages = count * rules.teamPerPair;
      SAVE.cash -= wages;
      o.sup -= count;
      w.wages = integer(w.wages) + wages;
      job = w.teamJob = { pairs: count, at: start + rules.teamBatchMs };
      changed = true;
    }
    while (job && job.at <= time) {
      const completed = job;
      produce(o, w, completed.pairs);
      delete w.teamJob;
      job = null;
      changed = true;
      fund(Math.max(completed.at, time - rules.maxAwayMs));
    }
    if (!job) fund(time);
    if (changed) save();
    return changed;
  }

  function checkout(requested, crewSale = false) {
    const o = allowed(); if (!o) return fail('The shop is closed.');
    const w = ledger(o);
    if (crewSale && !staffed(w)) return fail('Assign a crew cashier first.');
    const pairs = Math.min(integer(requested), integer(o.stock));
    if (!pairs) return fail('The shelves are empty. Make more shoes downstairs.');
    const wages = crewSale ? rules.cashierPerSale : 0, amount = pairs * rules.retailPerPair - wages;
    o.stock -= pairs;
    o.earned = (Number(o.earned) || 0) + amount;
    o.heat += pairs * .65;
    w.sold = integer(w.sold) + pairs;
    w.wages = integer(w.wages) + wages;
    SAVE.cash += amount;
    save();
    return ok(`${pairs} ${pairs === 1 ? 'pair' : 'pairs'} sold · +$${amount}${wages ? ' after cashier pay' : ''}.`, { amount, pairs });
  }

  return { status, order, receive, setCashier, hire, toggleTeam, beginStage, finishStage, advance, checkout };
}
