import { THREE } from '../games/citykit/citykit.js?v=46';

// Dedicated fields store explicit equipment choices. Legacy outfit fields never equip anything.
export const JEWELRY = [
  { id: 'ch_gold', slot: 'chain', name: 'Gold rope chain', price: 400, visual: { chain: true, cuban: false }, set: { chainV1: 'ch_gold' } }, { id: 'ch_silver', slot: 'chain', name: 'Silver chain', price: 300, visual: { chain: 'silver', cuban: false }, set: { chainV1: 'ch_silver' } },
  { id: 'ch_rose', slot: 'chain', name: 'Rose gold chain', price: 500, visual: { chain: 'rose', cuban: false }, set: { chainV1: 'ch_rose' } }, { id: 'ch_cuban', slot: 'chain', name: 'Cuban link (double)', price: 1800, visual: { chain: 'gold', cuban: true }, set: { chainV1: 'ch_cuban' } },
  { id: 'ch_iced', slot: 'chain', name: 'Iced-out chain + diamond', price: 2500, visual: { chain: 'iced', cuban: true }, set: { chainV1: 'ch_iced' } },
  { id: 'w_gold', slot: 'watch', name: 'Gold watch', price: 600, visual: { watch: 'gold' }, set: { watchV1: 'w_gold' } }, { id: 'w_silver', slot: 'watch', name: 'Silver watch', price: 450, visual: { watch: 'silver' }, set: { watchV1: 'w_silver' } }, { id: 'w_iced', slot: 'watch', name: 'Iced-out watch', price: 3000, visual: { watch: 'iced' }, set: { watchV1: 'w_iced' } },
  { id: 'e_studs', slot: 'ears', name: 'Gold studs', price: 150, visual: { ears: 'studs' }, set: { earsV1: 'e_studs' } }, { id: 'e_hoops', slot: 'ears', name: 'Gold hoops', price: 250, visual: { ears: 'hoops' }, set: { earsV1: 'e_hoops' } }, { id: 'e_dia', slot: 'ears', name: 'Diamond studs', price: 1200, visual: { ears: 'diamonds' }, set: { earsV1: 'e_dia' } },
  { id: 'r_gold', slot: 'rings', name: 'Gold rings', price: 200, visual: { rings: 'gold' }, set: { ringsV1: 'r_gold' } }, { id: 'r_iced', slot: 'rings', name: 'Iced rings', price: 900, visual: { rings: 'iced' }, set: { ringsV1: 'r_iced' } },
  { id: 'g_gold', slot: 'grill', name: 'Gold grill', price: 700, visual: { grill: 'gold' }, set: { grillV1: 'g_gold' } }, { id: 'g_iced', slot: 'grill', name: 'Iced grill', price: 2000, visual: { grill: 'iced' }, set: { grillV1: 'g_iced' } },
];

export const JEWELRY_OFF = Object.fromEntries(JEWELRY.map(({ slot }) => [slot, { [slot + 'V1']: false }]));
export function sanitizePlayerJewelry(look, owned) {
  for (const slot of Object.keys(JEWELRY_OFF)) {
    const field = slot + 'V1', id = look[field];
    if (!owned.includes(id) || !JEWELRY.some(item => item.slot === slot && item.id === id)) delete look[field];
  }
}
// The fixed catalog shares GPU resources across actors and repeated try-ons.
const geometryCache = new Map(), materialCache = new Map();
const colors = { gold: '#ffcc33', silver: '#eef1f6', rose: '#f4a48e', iced: '#e8fbff' };
function geo(type, ...args) {
  const key = [type, ...args].join(':');
  if (!geometryCache.has(key)) {
    const g = new THREE[type](...args);
    g.userData.shared = true;
    geometryCache.set(key, g);
  }
  return geometryCache.get(key);
}
function jm(t) {
  if (!materialCache.has(t)) {
    const color = colors[t] || t;
    materialCache.set(t, new THREE.MeshStandardMaterial({
      color, metalness: 0.55, roughness: 0.22, emissive: color,
      emissiveIntensity: t === 'iced' ? 0.75 : 0.38,
    }));
  }
  return materialCache.get(t);
}
export function addPlayerJewelry(person, look) {
  const items = JEWELRY.filter(({ slot, id }) => look?.[slot + 'V1'] === id);
  if (!items.length) return person;
  person.root.userData.jewelry = items.map(item => item.id);
  const L = Object.assign({}, ...items.map(item => item.visual));
  const { hips, head, arms } = person;
  if (L.chain) { const t = L.chain === true ? 'gold' : L.chain, M = jm(t), cuban = !!L.cuban;
    const ch = new THREE.Mesh(geo('TorusGeometry', 0.155, cuban ? 0.032 : 0.022, 8, 30, Math.PI), M); ch.position.set(0, 0.6, 0.08); ch.rotation.x = Math.PI - 0.62; hips.add(ch);
    const med = t === 'iced' ? new THREE.Mesh(geo('BoxGeometry', 0.1, 0.12, 0.022), M) : new THREE.Mesh(geo('CylinderGeometry', 0.06, 0.06, 0.022, 22), M); if (t !== 'iced') med.rotation.x = Math.PI / 2; else med.rotation.x = -0.12; med.position.set(0, 0.44, 0.2); hips.add(med);
    if (cuban) { const ch2 = new THREE.Mesh(geo('TorusGeometry', 0.13, 0.03, 8, 26, Math.PI), M); ch2.position.set(0, 0.62, 0.07); ch2.rotation.x = Math.PI - 0.75; hips.add(ch2); } }
  for (const [i, { fore }] of arms.entries()) {
    if (L.watch && i === 0) { const w = new THREE.Mesh(geo('CylinderGeometry', 0.072, 0.072, 0.06, 14), jm(L.watch)); w.position.y = -0.27; fore.add(w); const face = new THREE.Mesh(geo('BoxGeometry', 0.06, 0.07, 0.03), jm(L.watch === 'iced' ? 'iced' : '#1a1a22')); face.position.set(0, -0.27, 0.07); fore.add(face); }
    if (L.rings) { const r = new THREE.Mesh(geo('TorusGeometry', 0.06, 0.016, 6, 16), jm(L.rings)); r.rotation.x = Math.PI / 2; r.position.y = -0.4; fore.add(r); }
  }
  if (L.ears) for (const s2 of [-1, 1]) { const e = L.ears === 'hoops' ? new THREE.Mesh(geo('TorusGeometry', 0.035, 0.008, 6, 14), jm('gold')) : new THREE.Mesh(geo('OctahedronGeometry', L.ears === 'diamonds' ? 0.025 : 0.018, 0), jm(L.ears === 'diamonds' ? 'iced' : 'gold')); e.position.set(s2 * 0.158, -0.05, 0.0); if (L.ears === 'hoops') e.rotation.y = Math.PI / 2; head.add(e); }
  if (L.grill) {
    const g = new THREE.Mesh(geo('BoxGeometry', 0.074, 0.014, 0.015), jm(L.grill));
    g.position.set(0, -0.075, 0.145);
    head.add(g);
  }
  return person;
}
