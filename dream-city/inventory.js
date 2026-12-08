export const stack = value => Math.max(0, Math.floor(Number(value) || 0));
const disabled = condition => condition ? 'disabled' : '';

export function transferCount(source, destination, capacity, batch = Infinity) {
  return Math.max(0, Math.min(source, capacity - destination, batch));
}

export function createInventory(ctx) {
  const { SAVE, ck, save, toast } = ctx;
  const medkit = { id: 'medkit', name: 'First aid kit', icon: '✚', kind: 'aid' };
  const weapons = ck.WEAPONS.flatMap((w, i) => [
    { id: 'gun-' + w.id, key: w.id, name: w.name, icon: w.icon, kind: 'weapon', i, w },
    { id: 'ammo-' + w.id, key: w.id, name: w.name + ' rounds', icon: '▥', kind: 'ammo', w },
  ]);
  const wardrobe = ctx.clothes.map(it => ({
    ...it, id: 'ward-' + it.id, key: it.id, icon: it.slot === 'top' ? '👕' : it.slot === 'cap' ? '🧢' : '◇', kind: 'ward',
  }));
  const products = (ctx.products || []).map(product => ({ ...product, id: 'product-' + product.id, kind: 'product' }));
  const items = [medkit, ...weapons, ...wardrobe, ...products];
  const accepts = (store, item) => store.kind === 'safe'
    ? ['product', 'weapon', 'ammo'].includes(item.kind) : item.kind !== 'product';
  const catalog = new Map(items.map(item => [item.id, item]));

  const data = () => {
    const inv = SAVE.inventoryV1 ||= {};
    inv.trunks ||= {};
    inv.apartments ||= {};
    inv.safes ||= {};
    inv.drops ||= [];
    inv.medkits = Math.min(5, stack(inv.medkits));
    return inv;
  };
  const stored = (box, item) => {
    if (item.kind === 'weapon') return box.guns?.[item.key] ? 1 : 0;
    if (item.kind === 'ward') return box.ward?.[item.key] ? 1 : 0;
    if (item.kind === 'aid') return stack(box.medkits);
    if (item.kind === 'product') return stack(box.products?.[item.id]?.qty);
    return stack(box[item.key]);
  };
  const storeAmmo = box => weapons.reduce((sum, item) => sum + (item.kind === 'ammo' ? stored(box, item) : 0), 0);
  const carried = item => {
    if (item.kind === 'weapon') return SAVE.guns2[item.key] ? 1 : 0;
    if (item.kind === 'ward') return item.price > 0 && SAVE.ward.includes(item.key) ? 1 : 0;
    if (item.kind === 'aid') return data().medkits;
    if (item.kind === 'product') return stack(item.count());
    return SAVE.guns2[item.key] ? stack(ck.AMMO[item.key].res) : 0;
  };
  const capacity = item => item.kind === 'product' ? item.limit : item.kind === 'aid' ? 5 : item.kind === 'ammo' ? ck.reserveLimit(item.w) : 1;
  const stashSpace = (box, item) => {
    if (item.kind === 'product') return 240 - stored(box, item);
    if (item.kind === 'ammo') return 240 - storeAmmo(box);
    if (item.kind === 'aid') return 12 - stored(box, item);
    if (item.kind === 'weapon' && Object.keys(box.guns || {}).length >= 5) return 0;
    if (item.kind === 'ward' && wardrobe.filter(entry => stored(box, entry)).length >= 12) return 0;
    return 1 - stored(box, item);
  };

  function remove(item, qty) {
    if (item.kind === 'product') return item.remove(qty);
    if (item.kind === 'aid') data().medkits -= qty;
    if (item.kind === 'ammo') ck.AMMO[item.key].res -= qty;
    if (item.kind === 'ward') {
      SAVE.ward = SAVE.ward.filter(id => id !== item.key);
      if (ctx.wearing(item)) ctx.unequipWard(item.slot);
    }
    if (item.kind === 'weapon') {
      const mag = stack(ck.AMMO[item.key].mag), res = stack(ck.AMMO[item.key].res);
      delete SAVE.guns2[item.key];
      ck.AMMO[item.key] = { mag: 0, res: 0 };
      ck.pickWeapon(ck.K.w === item.i ? -1 : ck.K.w);
      return { mag, res };
    }
    return { qty };
  }

  function receive(item, packet) {
    if (item.kind === 'product') item.receive(packet);
    if (item.kind === 'aid') data().medkits += packet.qty;
    if (item.kind === 'ammo') ck.AMMO[item.key].res += packet.qty;
    if (item.kind === 'ward') SAVE.ward.push(item.key);
    if (item.kind === 'weapon') {
      SAVE.guns2[item.key] = true;
      ck.AMMO[item.key] = { mag: Math.min(stack(packet.mag), item.w.mag), res: Math.min(stack(packet.res), ck.reserveLimit(item.w)) };
      ck.pickWeapon(ck.K.w);
    }
  }

  function into(box, item, qty, packet) {
    if (item.kind === 'aid') box.medkits = stored(box, item) + qty;
    if (item.kind === 'ammo') box[item.key] = stored(box, item) + qty;
    if (item.kind === 'ward') (box.ward ||= {})[item.key] = true;
    if (item.kind === 'weapon') (box.guns ||= {})[item.key] = packet;
    if (item.kind === 'product') {
      const products = box.products ||= {}, previous = products[item.id];
      const total = stored(box, item) + qty;
      const quality = packet.quality === undefined ? undefined :
        ((previous?.quality ?? packet.quality) * (total - qty) + packet.quality * qty) / total;
      products[item.id] = { qty: total, quality };
    }
  }

  function from(box, item, qty) {
    if (item.kind === 'product') {
      const entry = box.products[item.id];
      entry.qty -= qty;
      if (!entry.qty) delete box.products[item.id];
      return { qty, quality: entry.quality };
    }
    if (item.kind === 'aid') box.medkits -= qty;
    if (item.kind === 'ammo') box[item.key] -= qty;
    if (item.kind === 'ward') delete box.ward[item.key];
    if (item.kind === 'weapon') {
      const packet = box.guns[item.key];
      delete box.guns[item.key];
      return packet;
    }
    return { qty };
  }

  const ready = () => ctx.ready() && ck.K.reload <= 0;
  const stackBatch = item => item.kind === 'ammo' ? 30 : item.kind === 'product' ? 10 : item.kind === 'aid' ? 5 : 1;
  function persist() {
    SAVE.ammo2 = ck.AMMO;
    save();
  }

  function action(code) {
    if (!ready()) return;
    const [op, id] = code.split(':');
    const item = catalog.get(id);
    const inv = data();
    if (op === 'unequip') {
      ck.pickWeapon(-1);
      inv.equipped = null;
    } else if (op === 'remove') {
      ctx.unequipWard(id);
    } else if (op === 'buy') {
      if (!ctx.nearArms() || inv.medkits >= 5 || SAVE.cash < 30) return;
      SAVE.cash -= 30;
      inv.medkits++;
      ctx.paintCash();
      toast('First aid kit purchased');
    } else if (op === 'heal') {
      if (!inv.medkits || ck.K.hp >= 100) return;
      inv.medkits--;
      ck.K.hp = Math.min(100, ck.K.hp + 35);
      toast('First aid used');
    } else if (op === 'equip') {
      if (!item || !carried(item)) return;
      if (item.kind === 'weapon') {
        ck.pickWeapon(item.i);
        inv.equipped = item.key;
      } else if (item.kind === 'ward') ctx.equipWard(item);
      else if (item.kind === 'aid') return action('heal');
      else return;
    } else if (op === 'take' || op === 'store') {
      const store = ctx.storage();
      if (!store || !item || !accepts(store, item) || (item.kind === 'ammo' && !SAVE.guns2[item.key])) return;
      const { box } = store;
      const take = op === 'take';
      const qty = take
        ? transferCount(stored(box, item), carried(item), capacity(item), stackBatch(item))
        : transferCount(carried(item), 0, stashSpace(box, item), stackBatch(item));
      if (!qty) return;
      if (take) receive(item, from(box, item, qty));
      else into(box, item, qty, remove(item, qty));
      toast(item.name + (take ? ' retrieved' : ' stored'));
    } else if (op === 'drop') {
      if (!item || item.kind === 'product' || !carried(item) || inv.drops.length >= 32) return;
      const qty = Math.min(carried(item), stackBatch(item));
      const at = ctx.dropPoint();
      const packet = remove(item, qty);
      inv.drops.push({ ...at, id: crypto.randomUUID(), item: item.id, qty, packet });
      ctx.syncDrops();
      toast(item.name + ' dropped');
    } else return;
    persist();
  }

  function pickup(drop) {
    const inv = data(), index = inv.drops.indexOf(drop), item = catalog.get(drop?.item);
    if (!ready() || index < 0 || !item || item.kind === 'product' || (item.kind === 'ammo' && !SAVE.guns2[item.key])) return false;
    const qty = transferCount(stack(drop.qty), carried(item), capacity(item));
    if (!qty) return false;
    receive(item, item.kind === 'weapon' ? drop.packet : { qty });
    drop.qty -= qty;
    if (!drop.qty) inv.drops.splice(index, 1);
    ctx.syncDrops();
    persist();
    toast('Picked up ' + item.name + (qty > 1 ? ' ×' + qty : ''));
    return true;
  }

  function html() {
    const inv = data(), store = ctx.storage(), available = ready();
    const equip = ck.WEAPONS[ck.K.w]?.name || 'Unarmed';
    const button = (op, name, off = false) => '<button class="pbtn" data-inv="' + op + '" ' + disabled(!available || off) + '>' + name + '</button>';
    const equipment = [...new Set(ctx.clothes.map(item => item.slot))].map(slot => {
      const name = ctx.clothes.find(item => item.slot === slot && ctx.wearing(item))?.name;
      return name ? '<div><small>' + slot + '</small><b>' + name + '</b>' +
        (ctx.removable(slot) ? button('remove:' + slot, 'REMOVE') : '') + '</div>' : '';
    }).join('');
    const card = (item, qty, zone) => {
      const bag = zone === 'pack';
      const canTake = !bag && carried(item) < capacity(item) && (item.kind !== 'ammo' || !!SAVE.guns2[item.key]);
      return '<section class="pcard dcInvItem"><button class="dcGrip" type="button" data-drag="' + zone + ':' + item.id + '" ' +
        disabled(!available) + ' aria-label="Move ' + item.name + '"><span>' + item.icon + '</span><b>' + item.name +
        '</b><small>×' + qty + '</small></button>' +
        (bag && item.kind === 'weapon' ? '<small>Loaded ' + ck.AMMO[item.key].mag + '/' + item.w.mag + '</small>' : '') +
        '<div class="prow">' + (bag
          ? (['weapon', 'aid', 'ward'].includes(item.kind) ? button('equip:' + item.id, item.kind === 'aid' ? 'USE' : 'EQUIP', item.kind === 'aid' && ck.K.hp >= 100) : '') +
            (store && accepts(store, item) ? button('store:' + item.id, 'STORE', stashSpace(store.box, item) <= 0) : '') +
            (item.kind !== 'product' ? button('drop:' + item.id, 'DROP', inv.drops.length >= 32) : '')
          : button('take:' + item.id, 'TAKE', !canTake)) + '</div></section>';
    };
    const grid = (zone, contents) => '<div class="dcInvGrid" data-zone="' + zone + '">' + (contents || '<small>Empty</small>') + '</div>';
    const pack = items.filter(item => carried(item)).map(item => card(item, carried(item), 'pack')).join('');
    const contents = store ? items.filter(item => accepts(store, item) && stored(store.box, item)).map(item => card(item, stored(store.box, item), 'stash')).join('') : '';
    return '<h4>INVENTORY</h4><div class="pcard" data-zone="equipment"><small>Equipment</small><b>' + equip + '</b><small>' +
      Math.ceil(ck.K.hp) + ' health · ' + Math.ceil(ck.K.sh) + ' armor</small><div class="prow">' + button('unequip', 'FISTS') +
      button('heal', 'USE FIRST AID', !inv.medkits || ck.K.hp >= 100) + '</div>' +
      (equipment ? '<details class="dcWard"><summary>Worn items</summary><div class="dcSlots">' + equipment + '</div></details>' : '') +
      '</div><h4>BACKPACK</h4>' + grid('pack', pack) +
      '<div class="pcard dcDrop" data-zone="ground"><small>Drag here to drop a stack</small></div>' +
      '<h4>' + (store?.name || 'STORAGE') + '</h4>' +
      (store ? '<small>' + storeAmmo(store.box) + '/240 reserve rounds stored</small>' +
        (store.kind === 'safe' ? '<div class="pcard"><small>Private storage for weapons, ammunition, and product. Up to 240 units of each product.</small></div>' : '') +
        grid('stash', contents) : '<div class="pcard"><small>Open your apartment safe, stand at your storage cabinet, or stand beside your parked vehicle.</small></div>') +
      '<div class="pcard"><small>First aid restores up to 35 health. Buy at the Dream Arms counter.</small>' +
      button('buy', 'BUY FIRST AID · $30', !ctx.nearArms() || inv.medkits >= 5 || SAVE.cash < 30) + '</div>';
  }

  function bind(screen, render) {
    screen.querySelectorAll('[data-inv]').forEach(button => button.onclick = () => {
      action(button.dataset.inv);
      render();
    });
    for (const grip of screen.querySelectorAll('[data-drag]')) {
      let drag, frame;
      const highlight = () => {
        if (!drag?.active) return;
        const bounds = screen.getBoundingClientRect();
        if (drag.y < bounds.top + 30) screen.scrollTop -= 7;
        if (drag.y > bounds.bottom - 30) screen.scrollTop += 7;
        const zone = document.elementFromPoint(drag.x, drag.y)?.closest('[data-zone]');
        if (zone !== drag.zone) {
          drag.zone?.classList.remove('dcOver');
          zone?.classList.add('dcOver');
          drag.zone = zone;
        }
        frame = requestAnimationFrame(highlight);
      };
      const cancel = () => {
        cancelAnimationFrame(frame);
        drag?.zone?.classList.remove('dcOver');
        drag = null;
      };
      grip.onpointerdown = event => {
        if (event.button !== 0) return;
        grip.setPointerCapture(event.pointerId);
        drag = { x: event.clientX, y: event.clientY };
      };
      grip.onpointermove = event => {
        if (!drag) return;
        if (!drag.active && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 7) return;
        drag.x = event.clientX;
        drag.y = event.clientY;
        if (!drag.active) {
          drag.active = true;
          highlight();
        }
      };
      grip.onpointercancel = cancel;
      grip.onlostpointercapture = cancel;
      grip.onpointerup = event => {
        const zone = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-zone]')?.dataset.zone;
        const active = drag?.active;
        cancel();
        if (!active) return;
        const [origin, id] = grip.dataset.drag.split(':');
        const op = origin === 'pack' ? { stash: 'store', equipment: 'equip', ground: 'drop' }[zone] : zone === 'pack' ? 'take' : '';
        if (op) {
          action(op + ':' + id);
          render();
        }
      };
    }
  }

  return { data, html, bind, pickup, catalog };
}
