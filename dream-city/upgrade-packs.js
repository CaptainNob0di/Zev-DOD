const DAY = 86400000;

export const UPGRADE_PACKS = [
  { id: 'dc_city_start', name: 'City Starter', icon: '🏙️', cash: 1250, cars: ['sedan'], lease: '0', days: 2, coins: 1500, cents: 299,
    desc: '$1,250 Dream Cash, the Cruiser Sedan, and 2 days in Dream Residence Suite 101.' },
  { id: 'dc_torque', name: 'Torque & Tenancy', icon: '🛻', cash: 4000, cars: ['pickup'], lease: '0:1', days: 7, coins: 4000, cents: 699,
    desc: '$4,000 Dream Cash, the Prairie 4×4, and 7 days in Dream Residence Suite 201.' },
  { id: 'dc_penthouse', name: 'Penthouse & Performance', icon: '🏁', cash: 8000, cars: ['sport', 'luxury'], lease: '1:2', days: 7, coins: 8000, cents: 1299,
    desc: '$8,000 Dream Cash, the Neon GT and Monarch Executive, and 7 days in Dream Lofts Suite 301.' },
];

export function applyOwnedPacks(save, owned, now = Date.now()) {
  const ids = new Set(owned.filter(row => row.game === 'dream-city' && row.qty > 0).map(row => row.item));
  const applied = save.upgradePacks ||= {};
  const granted = [];
  for (const pack of UPGRADE_PACKS) {
    if (!ids.has(pack.id) || applied[pack.id]) continue;
    save.cash += pack.cash;
    for (const car of pack.cars) if (!save.cars.includes(car)) save.cars.push(car);
    const life = save.lifeV1 ||= {};
    const leases = life.leases ||= {};
    leases[pack.lease] = Math.max(now, Number(leases[pack.lease]) || 0) + pack.days * DAY;
    applied[pack.id] = true;
    granted.push(pack);
  }
  return granted;
}

export function storeItems(catalog) {
  return UPGRADE_PACKS.flatMap(pack => {
    const row = catalog.find(item => item.id === pack.id && item.game === 'dream-city' && item.once && !item.consumable &&
      item.coins > 0 && item.usd_cents > 0);
    if (!row) return [];
    return [{ id: pack.id, name: pack.name, desc: pack.desc, icon: pack.icon,
      once: true, coins: row.coins, usd: (row.usd_cents / 100).toFixed(2) }];
  });
}
